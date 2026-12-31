import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  CheckSquare,
  Expand,
  Heading1,
  Heading2,
  Italic,
  List,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Shrink,
} from 'lucide-react';
import { SpeechLang } from '../types';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useFocusMode } from '../hooks/useFocusMode';
import {
  getWordAndCharCounts,
  isHtmlEffectivelyEmpty,
  stripInterimSpans,
} from '../utils/html';

interface RichEditorProps {
  /** Unique key representing the document being edited (e.g. note id or diary date). */
  docId: string;
  initialHtml: string;
  placeholder?: string;
  speechLang: SpeechLang;
  onSpeechLangChange: (lang: SpeechLang) => void;
  onChange: (html: string) => void;
  onNotify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  /** Optional header rendered above the writing surface (inside the Focus column too). */
  documentHeader?: React.ReactNode;
  /** Optional subtle save indicator text / state rendered in the toolbar. */
  saveState?: 'idle' | 'saving' | 'saved';
  /** Optional Serif typography mode (nice for Daily Diary). */
  serif?: boolean;
  /** Trigger voice dictation immediately when mounted/changed (e.g. Quick Voice Note). */
  autoStartVoiceToken?: number;
  /** Optional callback to notify parent when Focus Mode changes. */
  onFocusModeChange?: (active: boolean) => void;
  /** Optional extra trailing controls on toolbar (e.g. Pin, Delete, Lock). */
  extraToolbarActions?: React.ReactNode;
}

interface ActiveFormats {
  h1: boolean;
  h2: boolean;
  bold: boolean;
  italic: boolean;
  ul: boolean;
  todo: boolean;
}

function createTodoElement(initialText = ''): HTMLDivElement {
  const row = document.createElement('div');
  row.className = 'todo-item';
  row.setAttribute('data-checked', 'false');

  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.setAttribute('contenteditable', 'false');

  const span = document.createElement('span');
  span.className = 'todo-text';
  if (initialText) {
    span.textContent = initialText;
  } else {
    span.appendChild(document.createElement('br'));
  }

  row.appendChild(cb);
  row.appendChild(span);
  return row;
}

function placeCursorAtStart(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.setStart(el, 0);
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

function placeCursorAtEnd(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

export const RichEditor: React.FC<RichEditorProps> = ({
  docId,
  initialHtml,
  placeholder = 'Start writing…',
  speechLang,
  onSpeechLangChange,
  onChange,
  onNotify,
  documentHeader,
  saveState = 'idle',
  serif = false,
  autoStartVoiceToken,
  onFocusModeChange,
  extraToolbarActions,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastRangeRef = useRef<Range | null>(null);
  const interimSpanRef = useRef<HTMLSpanElement | null>(null);
  const lastAutoVoiceRef = useRef<number | undefined>(undefined);

  const [htmlSnapshot, setHtmlSnapshot] = useState(initialHtml);
  const [formats, setFormats] = useState<ActiveFormats>({
    h1: false,
    h2: false,
    bold: false,
    italic: false,
    ul: false,
    todo: false,
  });

  const focus = useFocusMode({
    onFullscreenError: (msg) => onNotify(msg, 'info'),
  });

  useEffect(() => {
    onFocusModeChange?.(focus.isFocusMode);
    return () => {
      if (focus.isFocusMode) {
        onFocusModeChange?.(false);
      }
    };
  }, [focus.isFocusMode, onFocusModeChange]);

  // Hydrate contentEditable only when switching documents
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = initialHtml || '';
    // Ensure checkboxes match data-checked attribute visually
    el.querySelectorAll('.todo-item').forEach((item) => {
      const cb = item.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
      if (cb) {
        cb.checked = item.getAttribute('data-checked') === 'true';
      }
    });
    setHtmlSnapshot(initialHtml || '');
    lastRangeRef.current = null;
    interimSpanRef.current = null;
  }, [docId]); // eslint-disable-line react-hooks/exhaustive-deps

  const isEmpty = useMemo(() => isHtmlEffectivelyEmpty(htmlSnapshot), [htmlSnapshot]);
  const counts = useMemo(() => getWordAndCharCounts(htmlSnapshot), [htmlSnapshot]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    // Persist checked state as HTML attribute so innerHTML keeps it intact
    el.querySelectorAll('.todo-item').forEach((item) => {
      const cb = item.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
      if (cb) {
        const checked = cb.checked;
        item.setAttribute('data-checked', checked ? 'true' : 'false');
        if (checked) cb.setAttribute('checked', '');
        else cb.removeAttribute('checked');
      }
    });
    const clean = stripInterimSpans(el.innerHTML);
    setHtmlSnapshot(el.innerHTML);
    onChange(clean);
  }, [onChange]);

  const getClosestTodoItem = useCallback((node: Node | null): HTMLElement | null => {
    let cur: Node | null = node;
    const editor = editorRef.current;
    while (cur && cur !== editor) {
      if (cur instanceof HTMLElement && cur.classList.contains('todo-item')) {
        return cur;
      }
      cur = cur.parentNode;
    }
    return null;
  }, []);

  const updateActiveFormats = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    // Save range for voice dictation insertion
    lastRangeRef.current = range.cloneRange();

    let block = '';
    try {
      block = (document.queryCommandValue('formatBlock') || '').toLowerCase();
    } catch {
      block = '';
    }

    const insideTodo = Boolean(getClosestTodoItem(range.startContainer));
    let bold = false;
    let italic = false;
    let ul = false;
    try {
      bold = document.queryCommandState('bold');
      italic = document.queryCommandState('italic');
      ul = document.queryCommandState('insertUnorderedList');
    } catch {
      // ignore unsupported queryCommandState
    }

    setFormats({
      h1: block === 'h1',
      h2: block === 'h2',
      bold,
      italic,
      ul,
      todo: insideTodo,
    });
  }, [getClosestTodoItem]);

  useEffect(() => {
    document.addEventListener('selectionchange', updateActiveFormats);
    return () => document.removeEventListener('selectionchange', updateActiveFormats);
  }, [updateActiveFormats]);

  // --- Live speech-to-text DOM insertion at exact cursor position ---

  const ensureSpeechRange = useCallback((): Range | null => {
    const el = editorRef.current;
    if (!el) return null;

    if (lastRangeRef.current && el.contains(lastRangeRef.current.commonAncestorContainer)) {
      return lastRangeRef.current;
    }
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const r = sel.getRangeAt(0);
      if (el.contains(r.commonAncestorContainer)) {
        lastRangeRef.current = r.cloneRange();
        return lastRangeRef.current;
      }
    }
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    lastRangeRef.current = range;
    return range;
  }, []);

  const clearInterimSpan = useCallback(() => {
    const span = interimSpanRef.current;
    if (span && span.parentNode) {
      const next = document.createRange();
      next.setStartBefore(span);
      next.collapse(true);
      span.parentNode.removeChild(span);
      lastRangeRef.current = next;
    }
    interimSpanRef.current = null;
  }, []);

  const handleInterimSpeech = useCallback(
    (text: string) => {
      const el = editorRef.current;
      if (!el) return;

      if (!text.trim()) {
        clearInterimSpan();
        return;
      }

      if (interimSpanRef.current && el.contains(interimSpanRef.current)) {
        interimSpanRef.current.textContent = text;
        setHtmlSnapshot(el.innerHTML);
        return;
      }

      const range = ensureSpeechRange();
      if (!range) return;

      const span = document.createElement('span');
      span.className = 'speech-interim';
      span.setAttribute('data-interim', 'true');
      span.textContent = text;

      range.deleteContents();
      range.insertNode(span);
      interimSpanRef.current = span;
      setHtmlSnapshot(el.innerHTML);
    },
    [clearInterimSpan, ensureSpeechRange]
  );

  const handleFinalSpeech = useCallback(
    (text: string) => {
      const el = editorRef.current;
      if (!el) return;

      const trimmed = text.trim();
      if (!trimmed) return;

      const existingSpan = interimSpanRef.current;
      let targetRange: Range | null = null;

      if (existingSpan && existingSpan.parentNode) {
        targetRange = document.createRange();
        targetRange.setStartBefore(existingSpan);
        targetRange.setEndAfter(existingSpan);
        targetRange.deleteContents();
        interimSpanRef.current = null;
      } else {
        targetRange = ensureSpeechRange();
      }

      if (!targetRange) return;

      // Determine smart leading space
      let needsLeadingSpace = false;
      if (targetRange.startContainer.nodeType === Node.TEXT_NODE) {
        const before = (targetRange.startContainer.textContent || '').slice(
          0,
          targetRange.startOffset
        );
        if (before.length > 0 && !/\s$/.test(before)) {
          needsLeadingSpace = true;
        }
      } else if (targetRange.startOffset > 0) {
        const prev = targetRange.startContainer.childNodes[targetRange.startOffset - 1];
        if (prev && prev.textContent && !/\s$/.test(prev.textContent)) {
          needsLeadingSpace = true;
        }
      }

      const node = document.createTextNode(`${needsLeadingSpace ? ' ' : ''}${trimmed} `);
      targetRange.deleteContents();
      targetRange.insertNode(node);

      const after = document.createRange();
      after.setStartAfter(node);
      after.collapse(true);
      lastRangeRef.current = after;

      const sel = window.getSelection();
      if (sel && document.activeElement === el) {
        sel.removeAllRanges();
        sel.addRange(after);
      }

      emitChange();
    },
    [emitChange, ensureSpeechRange]
  );

  const speech = useSpeechRecognition({
    lang: speechLang,
    onInterim: handleInterimSpeech,
    onFinal: handleFinalSpeech,
    onEndClean: clearInterimSpan,
    onErrorToast: (msg) => onNotify(msg, 'error'),
  });

  // Stop active voice recording when switching documents
  const prevDocIdRef = useRef(docId);
  useEffect(() => {
    if (prevDocIdRef.current !== docId) {
      prevDocIdRef.current = docId;
      if (speech.isListening) {
        speech.stop();
      }
    }
  }, [docId, speech]);

  // Auto-start voice capture when triggered via mobile Quick Add Voice button
  useEffect(() => {
    if (
      autoStartVoiceToken !== undefined &&
      autoStartVoiceToken > 0 &&
      lastAutoVoiceRef.current !== autoStartVoiceToken
    ) {
      lastAutoVoiceRef.current = autoStartVoiceToken;
      editorRef.current?.focus();
      speech.start();
    }
  }, [autoStartVoiceToken, speech]);

  // --- Formatting actions ---

  const focusEditorPreserveRange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus();
      if (lastRangeRef.current && el.contains(lastRangeRef.current.commonAncestorContainer)) {
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(lastRangeRef.current);
      }
    }
  }, []);

  const toggleHeading = useCallback(
    (tag: 'h1' | 'h2') => {
      focusEditorPreserveRange();
      const current = (document.queryCommandValue('formatBlock') || '').toLowerCase();
      document.execCommand('formatBlock', false, current === tag ? 'div' : tag);
      emitChange();
      updateActiveFormats();
    },
    [emitChange, focusEditorPreserveRange, updateActiveFormats]
  );

  const execInline = useCallback(
    (cmd: 'bold' | 'italic' | 'insertUnorderedList') => {
      focusEditorPreserveRange();
      document.execCommand(cmd, false);
      emitChange();
      updateActiveFormats();
    },
    [emitChange, focusEditorPreserveRange, updateActiveFormats]
  );

  const toggleTodo = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    focusEditorPreserveRange();

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      const todo = createTodoElement();
      el.appendChild(todo);
      placeCursorAtStart(todo.querySelector('.todo-text') as HTMLElement);
      emitChange();
      updateActiveFormats();
      return;
    }

    const range = sel.getRangeAt(0);
    const existingTodo = getClosestTodoItem(range.startContainer);

    if (existingTodo) {
      // Unwrap todo back to plain block
      const text = existingTodo.querySelector('.todo-text')?.textContent || '';
      const p = document.createElement('div');
      if (text) p.textContent = text;
      else p.appendChild(document.createElement('br'));
      existingTodo.replaceWith(p);
      placeCursorAtEnd(p);
    } else {
      // Grab selected text or current line text
      let block: Node | null = range.startContainer;
      while (block && block.parentNode !== el && block !== el) {
        block = block.parentNode;
      }

      if (block && block !== el && block instanceof HTMLElement && !['UL', 'OL'].includes(block.tagName)) {
        const text = block.textContent || '';
        const todo = createTodoElement(text);
        block.replaceWith(todo);
        placeCursorAtEnd(todo.querySelector('.todo-text') as HTMLElement);
      } else {
        const todo = createTodoElement(range.toString());
        range.deleteContents();
        range.insertNode(todo);
        placeCursorAtEnd(todo.querySelector('.todo-text') as HTMLElement);
      }
    }

    emitChange();
    updateActiveFormats();
  }, [emitChange, focusEditorPreserveRange, getClosestTodoItem, updateActiveFormats]);

  // Handle Enter & Backspace cleanly inside To-Do items + auto-hide chrome on typing
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (focus.isFocusMode && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        focus.hideChromeNow();
      } else if (focus.isFocusMode && (e.key === 'Enter' || e.key === 'Backspace')) {
        focus.hideChromeNow();
      }

      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const todoItem = getClosestTodoItem(sel.getRangeAt(0).startContainer);
      if (!todoItem) return;

      const textSpan = todoItem.querySelector('.todo-text') as HTMLElement | null;
      const text = (textSpan?.textContent || '').replace(/\u200B/g, '');

      if (e.key === 'Enter') {
        e.preventDefault();
        if (text.trim() === '') {
          // Exit checklist on empty Enter
          const p = document.createElement('div');
          p.appendChild(document.createElement('br'));
          todoItem.replaceWith(p);
          placeCursorAtStart(p);
        } else {
          const nextTodo = createTodoElement();
          todoItem.after(nextTodo);
          placeCursorAtStart(nextTodo.querySelector('.todo-text') as HTMLElement);
        }
        emitChange();
      } else if (e.key === 'Backspace' && text.length === 0) {
        e.preventDefault();
        const p = document.createElement('div');
        p.appendChild(document.createElement('br'));
        todoItem.replaceWith(p);
        placeCursorAtStart(p);
        emitChange();
      }
    },
    [emitChange, focus, getClosestTodoItem]
  );

  // Clean plain-text paste to keep calm typography consistent
  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const plain = e.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, plain);
      emitChange();
    },
    [emitChange]
  );

  // Handle checkbox clicks inside contentEditable
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      if (target instanceof HTMLInputElement && target.type === 'checkbox') {
        const todo = target.closest('.todo-item');
        if (todo) {
          todo.setAttribute('data-checked', target.checked ? 'true' : 'false');
          if (target.checked) target.setAttribute('checked', '');
          else target.removeAttribute('checked');
          emitChange();
        }
      }
      updateActiveFormats();
    },
    [emitChange, updateActiveFormats]
  );

  const toggleSpeechLang = useCallback(() => {
    const next: SpeechLang = speechLang === 'en-IN' ? 'ml-IN' : 'en-IN';
    onSpeechLangChange(next);
  }, [onSpeechLangChange, speechLang]);

  const toolbarBtnClass = (active = false) =>
    `inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer ${
      active ? 'font-semibold' : 'hover:opacity-100'
    }`;

  const toolbarBtnStyle = (active = false): React.CSSProperties => ({
    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
    color: active ? 'var(--accent)' : 'var(--text-muted)',
  });

  const renderToolbar = (inFocus: boolean) => (
    <div
      className={`flex items-center justify-between gap-2 flex-wrap ${
        inFocus
          ? 'px-3 py-2 rounded-2xl border backdrop-blur-md'
          : 'px-4 md:px-6 py-2 border-b'
      }`}
      style={{
        backgroundColor: inFocus ? 'color-mix(in srgb, var(--bg-elevated) 88%, transparent)' : 'transparent',
        borderColor: 'var(--border)',
        boxShadow: inFocus ? 'var(--shadow-md)' : 'none',
      }}
      onMouseEnter={() => inFocus && focus.setChromeHover(true)}
      onMouseLeave={() => inFocus && focus.setChromeHover(false)}
    >
      <div className="flex items-center gap-0.5 flex-wrap">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleHeading('h1')}
          className={toolbarBtnClass(formats.h1)}
          style={toolbarBtnStyle(formats.h1)}
          title="Heading 1"
          aria-label="Heading 1"
        >
          <Heading1 size={16} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleHeading('h2')}
          className={toolbarBtnClass(formats.h2)}
          style={toolbarBtnStyle(formats.h2)}
          title="Heading 2"
          aria-label="Heading 2"
        >
          <Heading2 size={16} />
        </button>

        <span className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--border)' }} />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execInline('bold')}
          className={toolbarBtnClass(formats.bold)}
          style={toolbarBtnStyle(formats.bold)}
          title="Bold"
          aria-label="Bold"
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execInline('italic')}
          className={toolbarBtnClass(formats.italic)}
          style={toolbarBtnStyle(formats.italic)}
          title="Italic"
          aria-label="Italic"
        >
          <Italic size={15} />
        </button>

        <span className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--border)' }} />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execInline('insertUnorderedList')}
          className={toolbarBtnClass(formats.ul)}
          style={toolbarBtnStyle(formats.ul)}
          title="Bullet list"
          aria-label="Bullet list"
        >
          <List size={16} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleTodo}
          className={toolbarBtnClass(formats.todo)}
          style={toolbarBtnStyle(formats.todo)}
          title="To-do checklist"
          aria-label="To-do checklist"
        >
          <CheckSquare size={15} />
        </button>

        <span className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--border)' }} />

        {/* Voice-to-Text button + quick EN / ML language toggle */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={speech.toggle}
          className="relative inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
          style={{
            backgroundColor: speech.isListening ? 'var(--danger-soft)' : 'transparent',
            color: speech.isListening ? 'var(--danger)' : 'var(--text-muted)',
          }}
          title={
            speech.isListening
              ? 'Stop voice dictation'
              : `Voice dictation (${speechLang === 'en-IN' ? 'English · en-IN' : 'Malayalam · ml-IN'})`
          }
          aria-label={speech.isListening ? 'Stop voice dictation' : 'Start voice dictation'}
        >
          {speech.isListening && (
            <span
              className="absolute left-2 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full recording-ping"
              style={{ backgroundColor: 'var(--danger)' }}
            />
          )}
          {speech.isListening ? (
            <MicOff size={14} className="relative z-10" />
          ) : (
            <Mic size={15} />
          )}
          {speech.isListening && <span className="relative z-10 hidden sm:inline">Listening</span>}
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleSpeechLang}
          className="inline-flex items-center h-7 px-2 rounded-md text-[11px] font-medium border transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-muted)',
          }}
          title={`Dictation language: ${speechLang === 'en-IN' ? 'English (en-IN)' : 'Malayalam (ml-IN)'}. Click to switch.`}
          aria-label="Toggle dictation language between English and Malayalam"
        >
          {speechLang === 'en-IN' ? 'EN' : 'ML'}
        </button>
      </div>

      <div className="flex items-center gap-1">
        {!inFocus && saveState !== 'idle' && (
          <span
            className="hidden sm:inline-flex items-center gap-1 text-xs mr-1.5 transition-opacity"
            style={{ color: saveState === 'saved' ? 'var(--text-faint)' : 'var(--text-muted)' }}
          >
            {saveState === 'saved' && <Check size={12} />}
            {saveState === 'saving' ? 'Saving…' : 'Saved'}
          </span>
        )}

        {!inFocus && extraToolbarActions}

        {/* Focus / Zen Mode toggle */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={focus.toggleFocus}
          className={toolbarBtnClass(focus.isFocusMode)}
          style={toolbarBtnStyle(focus.isFocusMode)}
          title={focus.isFocusMode ? 'Exit Focus Mode (Esc)' : 'Focus Mode (Ctrl+Shift+F)'}
          aria-label={focus.isFocusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
        >
          {focus.isFocusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        {/* True Browser Fullscreen toggle */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => void focus.toggleBrowserFullscreen()}
          className={toolbarBtnClass(focus.isBrowserFullscreen)}
          style={toolbarBtnStyle(focus.isBrowserFullscreen)}
          title={focus.isBrowserFullscreen ? 'Exit Browser Fullscreen' : 'True Fullscreen + Focus'}
          aria-label={focus.isBrowserFullscreen ? 'Exit Browser Fullscreen' : 'Enter Browser Fullscreen'}
        >
          {focus.isBrowserFullscreen ? <Shrink size={15} /> : <Expand size={15} />}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={`flex flex-col h-full min-h-0 ${
        focus.isFocusMode ? 'focus-zen-surface' : 'relative'
      }`}
      style={{ backgroundColor: 'var(--bg)' }}
      onMouseMove={focus.isFocusMode ? focus.revealChrome : undefined}
      onTouchStart={focus.isFocusMode ? focus.revealChrome : undefined}
      onClick={focus.isFocusMode ? focus.revealChrome : undefined}
    >
      {/* Normal mode pinned toolbar */}
      {!focus.isFocusMode && renderToolbar(false)}

      {/* Focus mode floating toolbar & exit pill (auto-hides while typing) */}
      {focus.isFocusMode && (
        <div
          className={`fixed top-4 inset-x-0 z-[70] flex items-center justify-center px-4 pointer-events-none chrome-transition ${
            focus.chromeVisible ? 'opacity-100 translate-y-0' : 'chrome-hidden'
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-2 max-w-full">
            {renderToolbar(true)}
            <button
              type="button"
              onClick={() => void focus.exitFocus()}
              onMouseEnter={() => focus.setChromeHover(true)}
              onMouseLeave={() => focus.setChromeHover(false)}
              className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-2xl border text-xs font-medium backdrop-blur-md transition-opacity hover:opacity-85 cursor-pointer shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 88%, transparent)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              Exit
              <kbd
                className="text-[10px] px-1.5 py-0.5 rounded border"
                style={{ borderColor: 'var(--border)', color: 'var(--text-faint)' }}
              >
                Esc
              </kbd>
            </button>
          </div>
        </div>
      )}

      {/* Subtle recording banner right below toolbar when listening */}
      {speech.isListening && !focus.isFocusMode && (
        <div
          className="px-4 md:px-6 py-1.5 border-b flex items-center gap-2 text-xs"
          style={{
            backgroundColor: 'var(--danger-soft)',
            borderColor: 'var(--border)',
            color: 'var(--danger)',
          }}
        >
          <span
            className="w-2 h-2 rounded-full recording-ping"
            style={{ backgroundColor: 'var(--danger)' }}
          />
          <span>
            Listening · {speechLang === 'en-IN' ? 'English (en-IN)' : 'മലയാളം (ml-IN)'} — speak to insert at cursor
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={speech.stop}
            className="ml-auto underline underline-offset-2 cursor-pointer"
          >
            Stop
          </button>
        </div>
      )}

      {/* Scrollable writing surface */}
      <div
        className={`flex-1 overflow-y-auto ${
          focus.isFocusMode ? 'px-5 sm:px-8 pt-20 pb-24' : 'px-4 md:px-8 py-6 pb-28 md:pb-16'
        }`}
      >
        <div
          className={`mx-auto w-full ${
            focus.isFocusMode ? 'max-w-[720px]' : 'max-w-[740px]'
          }`}
        >
          {documentHeader && <div className="mb-4">{documentHeader}</div>}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            data-placeholder={placeholder}
            data-serif={serif ? 'true' : 'false'}
            className={`still-editor ${isEmpty ? 'is-empty' : ''}`}
            spellCheck
            onInput={() => {
              emitChange();
              if (focus.isFocusMode) {
                focus.hideChromeNow();
              }
            }}
            onKeyDown={handleKeyDown}
            onKeyUp={updateActiveFormats}
            onMouseUp={updateActiveFormats}
            onPaste={handlePaste}
            onClick={handleClick}
            onBlur={() => {
              const el = editorRef.current;
              const sel = window.getSelection();
              if (el && sel && sel.rangeCount > 0) {
                const r = sel.getRangeAt(0);
                if (el.contains(r.commonAncestorContainer)) {
                  lastRangeRef.current = r.cloneRange();
                }
              }
            }}
            aria-label="Document editor"
            role="textbox"
            aria-multiline="true"
          />
        </div>
      </div>

      {/* Subtle footer word/char count in normal mode */}
      {!focus.isFocusMode && (
        <div
          className="hidden md:flex items-center justify-between px-6 py-2 border-t text-[11px]"
          style={{ borderColor: 'var(--border)', color: 'var(--text-faint)' }}
        >
          <span>
            {counts.words} {counts.words === 1 ? 'word' : 'words'} · {counts.chars}{' '}
            {counts.chars === 1 ? 'char' : 'chars'}
          </span>
          <span>
            Dictation: {speechLang === 'en-IN' ? 'English (en-IN)' : 'Malayalam (ml-IN)'} · Focus:{' '}
            Ctrl+Shift+F
          </span>
        </div>
      )}

      {/* Focus mode persistent bottom-corner word/char count & quick Mic button */}
      {focus.isFocusMode && (
        <div className="fixed bottom-4 inset-x-4 z-[70] flex items-center justify-between pointer-events-none">
          <div
            className="pointer-events-auto px-3 py-1.5 rounded-full border text-[11px] backdrop-blur-sm tabular-nums"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 72%, transparent)',
              borderColor: 'var(--border)',
              color: 'var(--text-faint)',
            }}
          >
            {counts.words} {counts.words === 1 ? 'word' : 'words'} · {counts.chars}{' '}
            {counts.chars === 1 ? 'char' : 'chars'}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {saveState === 'saved' && (
              <span
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px]"
                style={{ color: 'var(--text-faint)' }}
              >
                <Check size={11} />
                Saved
              </span>
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={toggleSpeechLang}
              className="h-8 px-2.5 rounded-full border text-[11px] font-medium backdrop-blur-sm transition-colors cursor-pointer"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 80%, transparent)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
              }}
              title="Switch speech language"
            >
              {speechLang === 'en-IN' ? 'EN' : 'ML'}
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={speech.toggle}
              className="relative flex items-center justify-center w-9 h-9 rounded-full border backdrop-blur-sm transition-colors cursor-pointer"
              style={{
                backgroundColor: speech.isListening
                  ? 'var(--danger-soft)'
                  : 'color-mix(in srgb, var(--bg-elevated) 85%, transparent)',
                borderColor: speech.isListening ? 'var(--danger)' : 'var(--border)',
                color: speech.isListening ? 'var(--danger)' : 'var(--text-muted)',
                boxShadow: 'var(--shadow-sm)',
              }}
              title={speech.isListening ? 'Stop dictation' : 'Quick voice dictation'}
              aria-label={speech.isListening ? 'Stop dictation' : 'Quick voice dictation'}
            >
              {speech.isListening && (
                <span
                  className="absolute inset-0 rounded-full recording-ping"
                  style={{ border: '2px solid var(--danger)' }}
                />
              )}
              {speech.isListening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
