import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { Note, NoteTag, SpeechLang, TAG_META } from '../types';
import { UpcomingItem, formatRelativeUpdated } from '../utils/date';
import { htmlToPlainText } from '../utils/html';
import { RichEditor } from './RichEditor';
import { UpcomingBanner } from './UpcomingBanner';

interface NotesViewProps {
  notes: Note[];
  selectedNoteId: string | null;
  onSelectNote: (id: string | null) => void;
  onCreateNote: () => void;
  onUpdateNote: (id: string, patch: Partial<Pick<Note, 'title' | 'content' | 'tag' | 'pinned'>>) => void;
  onDeleteNote: (id: string) => void;
  saveState: 'idle' | 'saving' | 'saved';
  speechLang: SpeechLang;
  onSpeechLangChange: (lang: SpeechLang) => void;
  onNotify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  upcomingItems: UpcomingItem[];
  onOpenCalendarDate: (dateKey: string) => void;
  autoStartVoiceToken?: number;
  focusActive?: boolean;
  onFocusModeChange?: (active: boolean) => void;
  onOpenTrash: () => void;
  onOpenSettings: () => void;
  trashCount: number;
}

const TAG_ORDER: NoteTag[] = ['work', 'personal', 'ideas', 'important'];

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  saveState,
  speechLang,
  onSpeechLangChange,
  onNotify,
  upcomingItems,
  onOpenCalendarDate,
  autoStartVoiceToken,
  focusActive = false,
  onFocusModeChange,
  onOpenTrash,
  onOpenSettings,
  trashCount,
}) => {
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<NoteTag | 'all' | 'pinned'>('all');
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || null,
    [notes, selectedNoteId]
  );

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (activeTag === 'pinned' && !n.pinned) return false;
        if (activeTag !== 'all' && activeTag !== 'pinned' && n.tag !== activeTag) return false;
        if (!q) return true;
        const plain = htmlToPlainText(n.content).toLowerCase();
        const tagLabel = n.tag ? TAG_META[n.tag].label.toLowerCase() : '';
        return (
          n.title.toLowerCase().includes(q) ||
          plain.includes(q) ||
          tagLabel.includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [activeTag, notes, search]);

  const pinnedNotes = useMemo(() => filteredNotes.filter((n) => n.pinned), [filteredNotes]);
  const otherNotes = useMemo(() => filteredNotes.filter((n) => !n.pinned), [filteredNotes]);

  const renderNoteCard = (note: Note) => {
    const active = note.id === selectedNoteId;
    const preview = htmlToPlainText(note.content);
    const tagInfo = note.tag ? TAG_META[note.tag] : null;

    return (
      <button
        key={note.id}
        type="button"
        onClick={() => onSelectNote(note.id)}
        className="group w-full text-left px-3.5 py-3 rounded-xl border transition-colors cursor-pointer"
        style={{
          backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
          borderColor: active ? 'var(--border-strong)' : 'transparent',
          boxShadow: active ? 'var(--shadow-sm)' : 'none',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="text-[14px] font-medium truncate" style={{ color: 'var(--text)' }}>
            {note.title.trim() || 'Untitled note'}
          </div>
          {note.pinned && (
            <Pin size={12} className="shrink-0 mt-1 opacity-65" style={{ color: 'var(--accent)' }} />
          )}
        </div>
        <p
          className="mt-1 text-xs leading-relaxed line-clamp-2"
          style={{ color: 'var(--text-muted)' }}
        >
          {preview || 'No additional text'}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {tagInfo && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium"
                style={{
                  backgroundColor: tagInfo.bgVar,
                  color: tagInfo.fgVar,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: tagInfo.dot }}
                />
                {tagInfo.label}
              </span>
            )}
          </div>
          <span className="text-[11px] shrink-0" style={{ color: 'var(--text-faint)' }}>
            {formatRelativeUpdated(note.updatedAt)}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-1 min-w-0 h-full overflow-hidden">
      {/* Notes List Pane (hidden on mobile when a note is open, or in Focus Mode) */}
      <section
        className={`${
          selectedNote ? 'hidden md:flex' : 'flex'
        } ${
          focusActive ? '!hidden' : ''
        } flex-col w-full md:w-76 lg:w-82 shrink-0 h-full border-r overflow-hidden`}
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border)',
        }}
        aria-label="Notes list"
      >
        {/* List Header */}
        <div className="px-4 pt-4 pb-3 space-y-3">
          <div className="flex items-center justify-between">
            <h1
              className="text-xl font-medium tracking-tight"
              style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
            >
              Notes
            </h1>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onOpenTrash}
                className="md:hidden relative inline-flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Open Trash"
              >
                <Trash2 size={16} />
                {trashCount > 0 && (
                  <span
                    className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Open Settings"
              >
                <Settings size={16} />
              </button>
              <button
                type="button"
                onClick={onCreateNote}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium transition-opacity hover:opacity-90 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
              >
                <Plus size={14} />
                New
              </button>
            </div>
          </div>

          {/* Mobile Upcoming Banner in list view */}
          {!bannerDismissed && upcomingItems.length > 0 && (
            <div className="md:hidden">
              <UpcomingBanner
                items={upcomingItems}
                onSelectDate={onOpenCalendarDate}
                onDismiss={() => setBannerDismissed(true)}
              />
            </div>
          )}

          {/* Instant Search Bar */}
          <div
            className="flex items-center gap-2 px-3 h-9 rounded-xl border transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
            }}
          >
            <Search size={14} className="shrink-0" style={{ color: 'var(--text-faint)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:opacity-60"
              style={{ color: 'var(--text)' }}
              aria-label="Search notes"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-0.5 rounded opacity-55 hover:opacity-100 cursor-pointer"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Minimal Tag Filters */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTag('all')}
              className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTag === 'all' ? 'var(--accent)' : 'transparent',
                color: activeTag === 'all' ? 'var(--accent-text)' : 'var(--text-muted)',
              }}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setActiveTag('pinned')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTag === 'pinned' ? 'var(--accent)' : 'transparent',
                color: activeTag === 'pinned' ? 'var(--accent-text)' : 'var(--text-muted)',
              }}
            >
              <Pin size={10} />
              Pinned
            </button>
            {TAG_ORDER.map((tag) => {
              const info = TAG_META[tag];
              const isSelected = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(isSelected ? 'all' : tag)}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? info.bgVar : 'transparent',
                    color: isSelected ? info.fgVar : 'var(--text-muted)',
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: info.dot }}
                  />
                  {info.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes Scroll Area */}
        <div className="flex-1 overflow-y-auto px-2.5 pb-24 md:pb-6 space-y-1">
          {filteredNotes.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {search || activeTag !== 'all'
                  ? 'No matching notes found.'
                  : 'Your desk is quiet.'}
              </p>
              {!search && activeTag === 'all' && (
                <button
                  type="button"
                  onClick={onCreateNote}
                  className="mt-3 text-xs font-medium underline underline-offset-4 cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Create your first note
                </button>
              )}
            </div>
          ) : (
            <>
              {pinnedNotes.length > 0 && (
                <div className="space-y-0.5">
                  <div
                    className="px-3 pt-2 pb-1 text-[10.5px] uppercase tracking-wider font-medium"
                    style={{ color: 'var(--text-faint)' }}
                  >
                    Pinned
                  </div>
                  {pinnedNotes.map(renderNoteCard)}
                </div>
              )}
              {otherNotes.length > 0 && (
                <div className="space-y-0.5">
                  {pinnedNotes.length > 0 && (
                    <div
                      className="px-3 pt-3 pb-1 text-[10.5px] uppercase tracking-wider font-medium"
                      style={{ color: 'var(--text-faint)' }}
                    >
                      All notes
                    </div>
                  )}
                  {otherNotes.map(renderNoteCard)}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Main Editor Pane */}
      <main
        className={`${
          selectedNote ? 'flex' : 'hidden md:flex'
        } flex-col flex-1 min-w-0 h-full overflow-hidden`}
        style={{ backgroundColor: 'var(--bg)' }}
      >
        {/* Desktop Upcoming Banner above editor */}
        {!bannerDismissed && upcomingItems.length > 0 && !focusActive && (
          <div className="hidden md:block px-6 pt-3 pb-1 shrink-0">
            <UpcomingBanner
              items={upcomingItems}
              onSelectDate={onOpenCalendarDate}
              onDismiss={() => setBannerDismissed(true)}
            />
          </div>
        )}

        {selectedNote ? (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Mobile back bar with Save, Pin, and Trash */}
            <div
              className="md:hidden flex items-center justify-between px-3 h-12 border-b shrink-0"
              style={{ borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                onClick={() => onSelectNote(null)}
                className="inline-flex items-center gap-1 text-sm cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <ChevronLeft size={18} />
                Notes
              </button>
              <div className="flex items-center gap-1">
                <span className="text-xs mr-1.5" style={{ color: 'var(--text-faint)' }}>
                  {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : ''}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNote(selectedNote.id, { pinned: !selectedNote.pinned })
                  }
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer"
                  style={{
                    backgroundColor: selectedNote.pinned ? 'var(--accent-soft)' : 'transparent',
                    color: selectedNote.pinned ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                  aria-label={selectedNote.pinned ? 'Unpin note' : 'Pin to top'}
                >
                  <Pin size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNote(selectedNote.id)}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Move note to Trash"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            <RichEditor
              docId={selectedNote.id}
              initialHtml={selectedNote.content}
              placeholder="Write a thought, outline, or checklist…"
              speechLang={speechLang}
              onSpeechLangChange={onSpeechLangChange}
              onChange={(html) => onUpdateNote(selectedNote.id, { content: html })}
              onNotify={onNotify}
              saveState={saveState}
              autoStartVoiceToken={autoStartVoiceToken}
              onFocusModeChange={onFocusModeChange}
              extraToolbarActions={
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNote(selectedNote.id, { pinned: !selectedNote.pinned })
                    }
                    className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer"
                    style={{
                      backgroundColor: selectedNote.pinned ? 'var(--accent-soft)' : 'transparent',
                      color: selectedNote.pinned ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                    title={selectedNote.pinned ? 'Unpin note' : 'Pin to top'}
                    aria-label={selectedNote.pinned ? 'Unpin note' : 'Pin to top'}
                  >
                    <Pin size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(selectedNote.id)}
                    className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:opacity-100 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    title="Move to Trash"
                    aria-label="Move note to Trash"
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              }
              documentHeader={
                <div className="space-y-3 pb-2">
                  <input
                    type="text"
                    value={selectedNote.title}
                    onChange={(e) =>
                      onUpdateNote(selectedNote.id, { title: e.target.value })
                    }
                    placeholder="Untitled note"
                    className="w-full bg-transparent text-2xl sm:text-3xl font-medium tracking-tight outline-none placeholder:opacity-35"
                    style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
                    aria-label="Note title"
                  />
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {TAG_ORDER.map((tag) => {
                        const info = TAG_META[tag];
                        const active = selectedNote.tag === tag;
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              onUpdateNote(selectedNote.id, { tag: active ? null : tag })
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer"
                            style={{
                              backgroundColor: active ? info.bgVar : 'transparent',
                              borderColor: active ? info.bgVar : 'var(--border)',
                              color: active ? info.fgVar : 'var(--text-faint)',
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: info.dot, opacity: active ? 1 : 0.65 }}
                            />
                            {info.label}
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[11px]" style={{ color: 'var(--text-faint)' }}>
                      Updated {formatRelativeUpdated(selectedNote.updatedAt)}
                    </span>
                  </div>
                </div>
              }
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p
              className="text-lg"
              style={{ fontFamily: 'var(--font-serif)', color: 'var(--text-muted)' }}
            >
              Select a note or begin a blank page.
            </p>
            <button
              type="button"
              onClick={onCreateNote}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              <Plus size={15} />
              New note
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
