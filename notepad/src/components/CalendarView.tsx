import React, { useEffect, useMemo, useState } from 'react';
import {
  Cake,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { CalendarItem, CalendarItemType } from '../types';
import {
  UpcomingItem,
  formatLongDate,
  formatMonthYear,
  formatTime12,
  getItemsForDate,
  getMonthGridDays,
  getRelativeDayLabel,
  parseDateKey,
  todayKey,
} from '../utils/date';
import { UpcomingBanner } from './UpcomingBanner';

interface CalendarViewProps {
  items: CalendarItem[];
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onAddItem: (item: Omit<CalendarItem, 'id' | 'createdAt'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteItem: (id: string) => void;
  upcomingItems: UpcomingItem[];
  onOpenSettings: () => void;
  autoFocusAddToken?: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  items,
  selectedDate,
  onSelectDate,
  onAddItem,
  onToggleTask,
  onDeleteItem,
  upcomingItems,
  onOpenSettings,
  autoFocusAddToken,
}) => {
  const initial = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Quick add form state
  const [itemType, setItemType] = useState<CalendarItemType>('event');
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [note, setNote] = useState('');

  // Keep calendar month synced when jumping to a date externally (e.g. Upcoming banner)
  useEffect(() => {
    const d = parseDateKey(selectedDate);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }, [selectedDate]);

  useEffect(() => {
    if (autoFocusAddToken && autoFocusAddToken > 0) {
      setMobileSheetOpen(true);
    }
  }, [autoFocusAddToken]);

  const today = todayKey();
  const gridDays = useMemo(() => getMonthGridDays(viewYear, viewMonth), [viewYear, viewMonth]);
  const selectedItems = useMemo(
    () => getItemsForDate(items, selectedDate),
    [items, selectedDate]
  );

  // Precompute dot indicators per visible date cell
  const dotsByDate = useMemo(() => {
    const map: Record<string, { event: boolean; task: boolean; birthday: boolean }> = {};
    for (const cell of gridDays) {
      const dayItems = getItemsForDate(items, cell.dateKey);
      if (dayItems.length > 0) {
        map[cell.dateKey] = {
          event: dayItems.some((i) => i.type === 'event'),
          task: dayItems.some((i) => i.type === 'task'),
          birthday: dayItems.some((i) => i.type === 'birthday'),
        };
      }
    }
    return map;
  }, [gridDays, items]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const tk = todayKey();
    const d = parseDateKey(tk);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    onSelectDate(tk);
  };

  const handleDateClick = (dateKey: string) => {
    onSelectDate(dateKey);
    setMobileSheetOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const parsedYear = Number(birthYear);
    onAddItem({
      type: itemType,
      title: trimmed,
      date: selectedDate,
      time: itemType === 'event' && time ? time : undefined,
      completed: itemType === 'task' ? false : undefined,
      birthYear:
        itemType === 'birthday' && !Number.isNaN(parsedYear) && parsedYear > 1900 && parsedYear <= new Date().getFullYear()
          ? parsedYear
          : undefined,
      note: note.trim() || undefined,
    });

    setTitle('');
    setTime('');
    setBirthYear('');
    setNote('');
  };

  const renderDayPanelContent = () => {
    const selYear = Number(selectedDate.slice(0, 4));
    return (
      <div className="flex flex-col h-full">
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
          <div>
            <span
              className="text-[11px] uppercase tracking-wider font-medium"
              style={{ color: 'var(--accent)' }}
            >
              {getRelativeDayLabel(selectedDate)}
            </span>
            <h2
              className="text-lg font-medium tracking-tight mt-0.5"
              style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
            >
              {formatLongDate(selectedDate)}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setMobileSheetOpen(false)}
            className="lg:hidden p-1.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Close day panel"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scheduled items list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {selectedItems.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Nothing scheduled for this day.
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-faint)' }}>
                Add an event, task, or yearly birthday below.
              </p>
            </div>
          ) : (
            selectedItems.map((item) => {
              const isBirthday = item.type === 'birthday';
              const isTask = item.type === 'task';
              const dotColor = isBirthday
                ? 'var(--cal-birthday)'
                : isTask
                ? 'var(--cal-task)'
                : 'var(--cal-event)';
              const bgTint = isBirthday
                ? 'var(--cal-birthday-bg)'
                : isTask
                ? 'var(--cal-task-bg)'
                : 'var(--cal-event-bg)';
              const age =
                isBirthday && item.birthYear && item.birthYear <= selYear
                  ? selYear - item.birthYear
                  : undefined;

              return (
                <div
                  key={item.id}
                  className="group flex items-start gap-3 p-3 rounded-xl border transition-colors"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                  }}
                >
                  {isTask ? (
                    <button
                      type="button"
                      onClick={() => onToggleTask(item.id)}
                      className="mt-0.5 w-4.5 h-4.5 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: item.completed ? 'var(--cal-task)' : 'transparent',
                        borderColor: item.completed ? 'var(--cal-task)' : 'var(--border-strong)',
                        color: '#FFFFFF',
                      }}
                      aria-label={item.completed ? 'Mark task incomplete' : 'Mark task complete'}
                    >
                      {item.completed && <Check size={12} strokeWidth={2.5} />}
                    </button>
                  ) : (
                    <span
                      className="mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: bgTint, color: dotColor }}
                    >
                      {isBirthday ? <Cake size={13} /> : <CalendarIcon size={13} />}
                    </span>
                  )}

                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-sm font-medium leading-snug ${
                        isTask && item.completed ? 'line-through opacity-50' : ''
                      }`}
                      style={{ color: 'var(--text)' }}
                    >
                      {item.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 flex-wrap text-[11px]" style={{ color: 'var(--text-faint)' }}>
                      <span className="capitalize" style={{ color: dotColor }}>
                        {item.type}
                      </span>
                      {item.type === 'event' && item.time && (
                        <span className="tabular-nums">· {formatTime12(item.time)}</span>
                      )}
                      {isBirthday && (
                        <span>· Repeats yearly{age ? ` · Turning ${age}` : ''}</span>
                      )}
                    </div>
                    {item.note && (
                      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {item.note}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    className="p-1 rounded-md opacity-40 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                    style={{ color: 'var(--danger)' }}
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Quick add form */}
        <form
          onSubmit={handleSubmit}
          className="px-5 py-4 border-t space-y-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
            {(['event', 'task', 'birthday'] as CalendarItemType[]).map((t) => {
              const active = itemType === t;
              const dot =
                t === 'event' ? 'var(--cal-event)' : t === 'task' ? 'var(--cal-task)' : 'var(--cal-birthday)';
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setItemType(t)}
                  className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                    color: active ? 'var(--text)' : 'var(--text-muted)',
                    boxShadow: active ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dot }} />
                  {t}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              itemType === 'birthday'
                ? "Person's name (e.g. Arjun's Birthday)"
                : itemType === 'task'
                ? 'Task description…'
                : 'Event title…'
            }
            className="w-full h-9 px-3 rounded-xl border text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
            required
          />

          <div className="flex items-center gap-2">
            {itemType === 'event' && (
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="h-9 px-2.5 rounded-xl border text-xs outline-none tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
                aria-label="Event time"
              />
            )}
            {itemType === 'birthday' && (
              <input
                type="number"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="Birth year (opt.)"
                min={1901}
                max={new Date().getFullYear()}
                className="w-36 h-9 px-2.5 rounded-xl border text-xs outline-none tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
                aria-label="Birth year"
              />
            )}
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Short note (optional)"
              className="flex-1 min-w-0 h-9 px-3 rounded-xl border text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={!title.trim()}
            className="w-full h-9 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 disabled:opacity-45 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
          >
            <Plus size={14} />
            Add {itemType}
          </button>
        </form>
      </div>
    );
  };

  return (
    <div className="flex flex-1 min-w-0 h-full overflow-hidden">
      {/* Calendar Grid Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto px-4 md:px-8 py-5 md:py-7 pb-28 md:pb-8">
        <div className="max-w-4xl w-full mx-auto space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <h1
                className="text-2xl md:text-3xl font-medium tracking-tight"
                style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
              >
                {formatMonthYear(viewYear, viewMonth)}
              </h1>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goToday}
                className="h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                Today
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--text-muted)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--text-muted)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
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

          {/* Upcoming Banner */}
          {upcomingItems.length > 0 && (
            <UpcomingBanner items={upcomingItems} onSelectDate={handleDateClick} />
          )}

          {/* Monthly Grid */}
          <div
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
          >
            {/* Weekday headers */}
            <div
              className="grid grid-cols-7 border-b"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
            >
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-[11px] uppercase tracking-wider font-medium"
                  style={{ color: 'var(--text-faint)' }}
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7">
              {gridDays.map((cell, idx) => {
                const isToday = cell.dateKey === today;
                const isSelected = cell.dateKey === selectedDate;
                const dots = dotsByDate[cell.dateKey];
                const isLastRow = idx >= gridDays.length - 7;
                const isRightCol = (idx + 1) % 7 === 0;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => handleDateClick(cell.dateKey)}
                    className={`relative flex flex-col items-center justify-start pt-2.5 pb-2.5 min-h-[68px] sm:min-h-[84px] transition-colors cursor-pointer ${
                      !isLastRow ? 'border-b' : ''
                    } ${!isRightCol ? 'border-r' : ''}`}
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: isSelected
                        ? 'var(--accent-soft)'
                        : cell.inCurrentMonth
                        ? 'transparent'
                        : 'color-mix(in srgb, var(--bg-subtle) 55%, transparent)',
                    }}
                    aria-label={`${formatLongDate(cell.dateKey)}${dots ? ', has scheduled items' : ''}`}
                    aria-pressed={isSelected}
                  >
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs sm:text-sm tabular-nums transition-colors ${
                        isToday ? 'font-semibold' : cell.inCurrentMonth ? 'font-medium' : 'opacity-40'
                      }`}
                      style={{
                        backgroundColor: isToday ? 'var(--accent)' : 'transparent',
                        color: isToday ? 'var(--accent-text)' : 'var(--text)',
                      }}
                    >
                      {cell.day}
                    </span>

                    {/* Color-coded dots */}
                    <div className="mt-auto pt-1.5 flex items-center gap-1 min-h-[10px]">
                      {dots?.event && (
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: 'var(--cal-event)' }}
                          title="Event"
                        />
                      )}
                      {dots?.task && (
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: 'var(--cal-task)' }}
                          title="Task"
                        />
                      )}
                      {dots?.birthday && (
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: 'var(--cal-birthday)' }}
                          title="Birthday"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Minimal Legend */}
          <div className="flex items-center gap-5 text-xs px-1" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--cal-event)' }} />
              Events
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--cal-task)' }} />
              Tasks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--cal-birthday)' }} />
              Birthdays (yearly)
            </span>
          </div>
        </div>
      </div>

      {/* Desktop Right Side Panel */}
      <aside
        className="hidden lg:flex flex-col w-88 xl:w-96 shrink-0 h-full border-l overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border)',
        }}
        aria-label="Selected day details"
      >
        {renderDayPanelContent()}
      </aside>

      {/* Mobile Modal Sheet */}
      {mobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[75] flex items-end justify-center"
          style={{ backgroundColor: 'rgba(18,18,16,0.38)', backdropFilter: 'blur(3px)' }}
          onClick={() => setMobileSheetOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-fade-up w-full max-h-[85dvh] rounded-t-3xl border-t overflow-hidden flex flex-col"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-lg)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {renderDayPanelContent()}
          </div>
        </div>
      )}
    </div>
  );
};
