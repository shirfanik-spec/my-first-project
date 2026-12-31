import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  Lock,
  Minus,
  Moon,
  Settings,
  Sun,
  Wind,
} from 'lucide-react';
import { DiaryEntry, MOOD_META, MoodId, SpeechLang } from '../types';
import {
  addDays,
  formatLongDate,
  formatMonthYear,
  formatTimestamp,
  getMonthGridDays,
  getRelativeDayLabel,
  parseDateKey,
  todayKey,
} from '../utils/date';
import { isHtmlEffectivelyEmpty } from '../utils/html';
import { RichEditor } from './RichEditor';
import { PinLock } from './PinLock';

interface DiaryViewProps {
  entries: Record<string, DiaryEntry>;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onUpdateEntry: (dateKey: string, patch: Partial<Pick<DiaryEntry, 'content' | 'mood'>>) => void;
  saveState: 'idle' | 'saving' | 'saved';
  speechLang: SpeechLang;
  onSpeechLangChange: (lang: SpeechLang) => void;
  onNotify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  pinHash: string | null;
  unlocked: boolean;
  onUnlock: () => void;
  onLockNow: () => void;
  onOpenSettings: () => void;
  onFocusModeChange?: (active: boolean) => void;
}

const MOOD_LIST: Array<{ id: MoodId; icon: typeof Wind }> = [
  { id: 'calm', icon: Wind },
  { id: 'happy', icon: Sun },
  { id: 'neutral', icon: Minus },
  { id: 'tired', icon: Moon },
  { id: 'stressed', icon: CloudLightning },
];

export const DiaryView: React.FC<DiaryViewProps> = ({
  entries,
  selectedDate,
  onSelectDate,
  onUpdateEntry,
  saveState,
  speechLang,
  onSpeechLangChange,
  onNotify,
  pinHash,
  unlocked,
  onUnlock,
  onLockNow,
  onOpenSettings,
  onFocusModeChange,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const selDateObj = parseDateKey(selectedDate);
  const [pickerYear, setPickerYear] = useState(selDateObj.getFullYear());
  const [pickerMonth, setPickerMonth] = useState(selDateObj.getMonth());

  useEffect(() => {
    const d = parseDateKey(selectedDate);
    setPickerYear(d.getFullYear());
    setPickerMonth(d.getMonth());
  }, [selectedDate]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [pickerOpen]);

  const pickerDays = useMemo(
    () => getMonthGridDays(pickerYear, pickerMonth),
    [pickerMonth, pickerYear]
  );

  // Privacy Lock gate
  if (pinHash && !unlocked) {
    return <PinLock expectedHash={pinHash} onUnlock={onUnlock} />;
  }

  const today = todayKey();
  const entry = entries[selectedDate];
  const isToday = selectedDate === today;

  const entryDates = Object.keys(entries).filter((k) => {
    const e = entries[k];
    return e && (!isHtmlEffectivelyEmpty(e.content) || e.mood !== null);
  });

  const timestampLine = entry
    ? `Started ${formatTimestamp(entry.createdAt)}${
        entry.updatedAt !== entry.createdAt
          ? ` · Updated ${formatTimestamp(entry.updatedAt)}`
          : ''
      }`
    : `New entry · ${new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      })}`;

  return (
    <div className="flex flex-col flex-1 min-w-0 h-full overflow-hidden">
      {/* Top navigation strip for date-wise browsing */}
      <div
        className="flex items-center justify-between gap-2 px-4 md:px-6 h-14 border-b shrink-0"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectDate(addDays(selectedDate, -1))}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-muted)',
            }}
            aria-label="Previous day"
          >
            <ChevronLeft size={15} />
          </button>

          {/* Custom Date Picker Popover */}
          <div className="relative" ref={pickerRef}>
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text)',
              }}
              aria-expanded={pickerOpen}
              aria-label="Pick diary date"
            >
              <Calendar size={13} style={{ color: 'var(--text-muted)' }} />
              <span className="truncate">{getRelativeDayLabel(selectedDate)}</span>
              <span className="hidden sm:inline" style={{ color: 'var(--text-faint)' }}>
                · {parseDateKey(selectedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </span>
            </button>

            {pickerOpen && (
              <div
                className="animate-fade-up absolute left-0 mt-2 z-50 w-72 rounded-2xl border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border)',
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (pickerMonth === 0) {
                        setPickerYear((y) => y - 1);
                        setPickerMonth(11);
                      } else {
                        setPickerMonth((m) => m - 1);
                      }
                    }}
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Previous month"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <span className="text-xs font-medium" style={{ color: 'var(--text)' }}>
                    {formatMonthYear(pickerYear, pickerMonth)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (pickerMonth === 11) {
                        setPickerYear((y) => y + 1);
                        setPickerMonth(0);
                      } else {
                        setPickerMonth((m) => m + 1);
                      }
                    }}
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Next month"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-7 mb-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <div
                      key={`${d}-${i}`}
                      className="text-center text-[10px] font-medium py-1"
                      style={{ color: 'var(--text-faint)' }}
                    >
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5">
                  {pickerDays.map((cell) => {
                    const hasEntry = entryDates.includes(cell.dateKey);
                    const mood = entries[cell.dateKey]?.mood;
                    const selected = cell.dateKey === selectedDate;
                    const isCellToday = cell.dateKey === today;
                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() => {
                          onSelectDate(cell.dateKey);
                          setPickerOpen(false);
                        }}
                        className="relative flex flex-col items-center justify-center h-8 rounded-lg text-xs tabular-nums transition-colors cursor-pointer"
                        style={{
                          backgroundColor: selected ? 'var(--accent)' : 'transparent',
                          color: selected
                            ? 'var(--accent-text)'
                            : cell.inCurrentMonth
                            ? 'var(--text)'
                            : 'var(--text-faint)',
                          fontWeight: isCellToday ? 600 : 400,
                          opacity: cell.inCurrentMonth || selected ? 1 : 0.45,
                        }}
                      >
                        {cell.day}
                        {hasEntry && (
                          <span
                            className="absolute bottom-0.5 w-1 h-1 rounded-full"
                            style={{
                              backgroundColor: selected
                                ? 'var(--accent-text)'
                                : mood
                                ? MOOD_META[mood].color
                                : 'var(--accent)',
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 pt-2 border-t flex items-center justify-between text-[11px]" style={{ borderColor: 'var(--border)' }}>
                  <span style={{ color: 'var(--text-faint)' }}>
                    {entryDates.length} {entryDates.length === 1 ? 'entry' : 'entries'} saved
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDate(today);
                      setPickerOpen(false);
                    }}
                    className="font-medium cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    Jump to today
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectDate(addDays(selectedDate, 1))}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-muted)',
            }}
            aria-label="Next day"
          >
            <ChevronRight size={15} />
          </button>

          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className="hidden sm:inline-flex h-8 px-2.5 items-center rounded-lg text-xs font-medium transition-colors cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              Today
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {pinHash && (
            <button
              type="button"
              onClick={onLockNow}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-muted)',
              }}
              title="Lock Daily Diary"
            >
              <Lock size={13} />
              <span className="hidden sm:inline">Lock</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="md:hidden w-8 h-8 inline-flex items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Settings"
          >
            <Settings size={16} />
          </button>
        </div>
      </div>

      {/* Reusable RichEditor with Voice-to-Text + Distraction-Free Focus Mode */}
      <div className="flex-1 min-h-0 flex flex-col">
        <RichEditor
          docId={`diary-${selectedDate}`}
          initialHtml={entry?.content || ''}
          placeholder={
            isToday
              ? 'How did today feel? Write or speak freely…'
              : 'No entry written on this day yet.'
          }
          serif
          speechLang={speechLang}
          onSpeechLangChange={onSpeechLangChange}
          onChange={(html) => onUpdateEntry(selectedDate, { content: html })}
          onNotify={onNotify}
          saveState={saveState}
          onFocusModeChange={onFocusModeChange}
          documentHeader={
            <div className="space-y-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h1
                  className="text-2xl sm:text-3xl font-medium tracking-tight"
                  style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
                >
                  {formatLongDate(selectedDate)}
                </h1>
                <p className="mt-1 text-xs tabular-nums" style={{ color: 'var(--text-faint)' }}>
                  {timestampLine}
                </p>
              </div>

              {/* Minimal Mood Tracker */}
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[11px] uppercase tracking-wider font-medium mr-1"
                  style={{ color: 'var(--text-faint)' }}
                >
                  Mood
                </span>
                {MOOD_LIST.map(({ id, icon: Icon }) => {
                  const meta = MOOD_META[id];
                  const active = entry?.mood === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        onUpdateEntry(selectedDate, { mood: active ? null : id })
                      }
                      aria-pressed={active}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs transition-all cursor-pointer"
                      style={{
                        borderColor: active ? meta.color : 'var(--border)',
                        backgroundColor: active
                          ? `color-mix(in srgb, ${meta.color} 14%, transparent)`
                          : 'transparent',
                        color: active ? 'var(--text)' : 'var(--text-muted)',
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full transition-transform"
                        style={{
                          backgroundColor: meta.color,
                          transform: active ? 'scale(1.15)' : 'scale(0.9)',
                          opacity: active ? 1 : 0.65,
                        }}
                      />
                      <Icon size={12} style={{ color: meta.color, opacity: active ? 1 : 0.75 }} />
                      <span className="font-medium text-[11.5px]">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
};
