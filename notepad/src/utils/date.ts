import { CalendarItem } from '../types';

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(key: string, delta: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function formatLongDate(key: string): string {
  return parseDateKey(key).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(key: string): string {
  return parseDateKey(key).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatTime12(hhmm?: string): string {
  if (!hhmm) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeUpdated(iso: string): string {
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  if (Number.isNaN(diffMs)) return '';
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getRelativeDayLabel(key: string): string {
  const t = parseDateKey(todayKey());
  const target = parseDateKey(key);
  const diff = Math.round((target.getTime() - t.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1) return `In ${diff} days`;
  return `${Math.abs(diff)} days ago`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Check if a calendar item occurs on a given YYYY-MM-DD (handles yearly repeating birthdays). */
export function itemOccursOnDate(item: CalendarItem, dateKey: string): boolean {
  if (item.type === 'birthday') {
    const [, bm, bd] = item.date.split('-');
    const [ty, tm, td] = dateKey.split('-');
    if (bm === tm && bd === td) return true;
    // Handle Feb 29 birthdays on non-leap years (celebrate on Feb 28)
    if (bm === '02' && bd === '29' && !isLeapYear(Number(ty)) && tm === '02' && td === '28') {
      return true;
    }
    return false;
  }
  return item.date === dateKey;
}

export function getItemsForDate(items: CalendarItem[], dateKey: string): CalendarItem[] {
  return items
    .filter((item) => itemOccursOnDate(item, dateKey))
    .sort((a, b) => {
      const order = { birthday: 0, event: 1, task: 2 };
      if (order[a.type] !== order[b.type]) return order[a.type] - order[b.type];
      if (a.type === 'event' && b.type === 'event') {
        return (a.time || '99:99').localeCompare(b.time || '99:99');
      }
      return a.title.localeCompare(b.title);
    });
}

export interface UpcomingItem {
  item: CalendarItem;
  dateKey: string;
  daysAway: number;
  label: string;
  ageTurning?: number;
}

/** Birthdays and Events occurring within the next `windowDays` days (default 3: today + 1, 2, 3). */
export function getUpcomingReminders(items: CalendarItem[], windowDays = 3): UpcomingItem[] {
  const base = todayKey();
  const result: UpcomingItem[] = [];

  for (let offset = 0; offset <= windowDays; offset++) {
    const dk = addDays(base, offset);
    const year = Number(dk.slice(0, 4));
    for (const item of items) {
      if (item.type === 'task') continue;
      if (!itemOccursOnDate(item, dk)) continue;
      const prefix = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : `In ${offset} days`;
      const ageTurning =
        item.type === 'birthday' && item.birthYear && item.birthYear > 1900 && item.birthYear <= year
          ? year - item.birthYear
          : undefined;
      result.push({
        item,
        dateKey: dk,
        daysAway: offset,
        label: prefix,
        ageTurning,
      });
    }
  }

  return result.sort((a, b) => {
    if (a.daysAway !== b.daysAway) return a.daysAway - b.daysAway;
    if (a.item.type === 'birthday' && b.item.type !== 'birthday') return -1;
    if (a.item.type !== 'birthday' && b.item.type === 'birthday') return 1;
    return (a.item.time || '99:99').localeCompare(b.item.time || '99:99');
  });
}

export function getMonthGridDays(year: number, monthIndex: number): Array<{ dateKey: string; day: number; inCurrentMonth: boolean }> {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const cells: Array<{ dateKey: string; day: number; inCurrentMonth: boolean }> = [];

  // Leading days from previous month
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const d = new Date(year, monthIndex - 1, day);
    cells.push({ dateKey: toDateKey(d), day, inCurrentMonth: false });
  }

  // Current month
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ dateKey: toDateKey(new Date(year, monthIndex, day)), day, inCurrentMonth: true });
  }

  // Trailing days to complete 5 or 6 full rows
  const totalCells = cells.length <= 35 ? 35 : 42;
  let nextDay = 1;
  while (cells.length < totalCells) {
    const d = new Date(year, monthIndex + 1, nextDay);
    cells.push({ dateKey: toDateKey(d), day: nextDay, inCurrentMonth: false });
    nextDay++;
  }

  return cells;
}

export function daysLeftInTrash(deletedAtIso: string, maxDays = 30): number {
  const deletedMs = new Date(deletedAtIso).getTime();
  if (Number.isNaN(deletedMs)) return maxDays;
  const elapsedDays = (Date.now() - deletedMs) / 86400000;
  return Math.max(0, Math.ceil(maxDays - elapsedDays));
}
