import { AppData, AppSettings, CalendarItem, DiaryEntry, Note } from '../types';
import { addDays, todayKey } from './date';

export const STORAGE_KEY = 'stillpage_v1';
const CURRENT_VERSION = 1;
const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function makeId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'paper',
  speechLang: 'en-IN',
  notificationsEnabled: false,
  sidebarCollapsed: false,
  diaryPinHash: null,
  notifiedKeys: [],
};

function createSeedData(): AppData {
  const now = new Date();
  const isoNow = now.toISOString();
  const isoHourAgo = new Date(now.getTime() - 75 * 60000).toISOString();
  const isoYesterday = new Date(now.getTime() - 26 * 3600000).toISOString();
  const today = todayKey();
  const tomorrow = addDays(today, 1);
  const inTwoDays = addDays(today, 2);
  const yesterday = addDays(today, -1);

  const notes: Note[] = [
    {
      id: makeId(),
      title: 'Welcome to Stillpage',
      content:
        '<h1>A quiet room for your thoughts</h1>' +
        '<p>Write freely without clutter. Everything saves automatically on this device and works offline.</p>' +
        '<h2>Things to try</h2>' +
        '<div class="todo-item" data-checked="true"><input type="checkbox" contenteditable="false" checked /><span class="todo-text">Switch between Pure Light, Warm Paper, Soft Sage, and Minimal Dark themes</span></div>' +
        '<div class="todo-item" data-checked="false"><input type="checkbox" contenteditable="false" /><span class="todo-text">Press <strong>Ctrl+Shift+F</strong> to enter distraction-free Focus Mode</span></div>' +
        '<div class="todo-item" data-checked="false"><input type="checkbox" contenteditable="false" /><span class="todo-text">Tap the Mic icon to dictate in English (en-IN) or Malayalam (ml-IN)</span></div>' +
        '<div class="todo-item" data-checked="false"><input type="checkbox" contenteditable="false" /><span class="todo-text">Set a 4-digit privacy PIN for your Daily Diary in Settings</span></div>',
      tag: 'personal',
      pinned: true,
      createdAt: isoYesterday,
      updatedAt: isoNow,
      deletedAt: null,
    },
    {
      id: makeId(),
      title: 'Weekly Focus & Priorities',
      content:
        '<p>Keep the week light and intentional—three clear outcomes beat fifteen half-finished tasks.</p>' +
        '<ul><li>Finalize layout notes for the upcoming project review</li><li>Reply to pending messages before noon</li><li>Take a quiet evening walk without phone</li></ul>',
      tag: 'work',
      pinned: false,
      createdAt: isoYesterday,
      updatedAt: isoHourAgo,
      deletedAt: null,
    },
    {
      id: makeId(),
      title: 'Reading & Idea Fragments',
      content:
        '<h2>Design calm</h2>' +
        '<p><em>"Good tools recede into the background until only the thought remains."</em></p>' +
        '<p>Collect small observations, book passages, or Malayalam voice notes here whenever inspiration arrives.</p>',
      tag: 'ideas',
      pinned: false,
      createdAt: isoYesterday,
      updatedAt: isoYesterday,
      deletedAt: null,
    },
  ];

  const diary: Record<string, DiaryEntry> = {
    [yesterday]: {
      date: yesterday,
      mood: 'calm',
      content:
        '<p>A slower, grounded day. Spent twenty quiet minutes in the morning organizing notes with warm coffee and soft rain outside.</p>' +
        '<p>Grateful for small routines that bring stillness back into busy weeks.</p>',
      createdAt: isoYesterday,
      updatedAt: isoYesterday,
    },
  };

  const calendar: CalendarItem[] = [
    {
      id: makeId(),
      type: 'task',
      title: 'Review weekly notes & priorities',
      date: today,
      completed: false,
      createdAt: isoNow,
    },
    {
      id: makeId(),
      type: 'event',
      title: 'Evening catch-up call',
      date: tomorrow,
      time: '18:30',
      note: 'Quick check-in about weekend plans',
      createdAt: isoNow,
    },
    {
      id: makeId(),
      type: 'birthday',
      title: "Arjun's Birthday",
      date: inTwoDays,
      birthYear: 1998,
      note: 'Pick up a book or coffee beans',
      createdAt: isoNow,
    },
  ];

  return {
    version: CURRENT_VERSION,
    initialized: true,
    notes,
    diary,
    calendar,
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Auto-clean trashed notes older than 30 days. */
export function pruneExpiredTrash(notes: Note[]): { notes: Note[]; prunedCount: number } {
  const cutoff = Date.now() - TRASH_RETENTION_MS;
  let prunedCount = 0;
  const kept = notes.filter((n) => {
    if (!n.deletedAt) return true;
    const ms = new Date(n.deletedAt).getTime();
    if (Number.isNaN(ms)) return true;
    if (ms < cutoff) {
      prunedCount++;
      return false;
    }
    return true;
  });
  return { notes: kept, prunedCount };
}

export function loadAppData(): { data: AppData; prunedCount: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      saveAppData(seed);
      return { data: seed, prunedCount: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const rawNotes = Array.isArray(parsed.notes) ? parsed.notes : [];
    const { notes, prunedCount } = pruneExpiredTrash(rawNotes);

    const data: AppData = {
      version: CURRENT_VERSION,
      initialized: true,
      notes,
      diary: parsed.diary && typeof parsed.diary === 'object' ? parsed.diary : {},
      calendar: Array.isArray(parsed.calendar) ? parsed.calendar : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
    };
    if (prunedCount > 0) {
      saveAppData(data);
    }
    return { data, prunedCount };
  } catch {
    const seed = createSeedData();
    return { data: seed, prunedCount: 0 };
  }
}

export function saveAppData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function exportBackupJson(data: AppData): void {
  const payload = {
    app: 'Stillpage',
    exportedAt: new Date().toISOString(),
    version: CURRENT_VERSION,
    data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stillpage-backup-${todayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface BackupSummary {
  data: AppData;
  noteCount: number;
  trashCount: number;
  diaryCount: number;
  calendarCount: number;
  exportedAt?: string;
}

export function parseAndValidateBackup(rawJson: string): BackupSummary {
  const parsed = JSON.parse(rawJson);
  const candidate = parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed;

  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Backup file does not contain valid Stillpage data.');
  }
  if (!Array.isArray(candidate.notes) || !Array.isArray(candidate.calendar)) {
    throw new Error('Backup file is missing notes or calendar records.');
  }
  if (!candidate.diary || typeof candidate.diary !== 'object') {
    throw new Error('Backup file is missing daily diary records.');
  }

  const notes: Note[] = candidate.notes.filter(
    (n: unknown): n is Note =>
      Boolean(n && typeof n === 'object' && typeof (n as Note).id === 'string' && typeof (n as Note).content === 'string')
  );
  const calendar: CalendarItem[] = candidate.calendar.filter(
    (c: unknown): c is CalendarItem =>
      Boolean(c && typeof c === 'object' && typeof (c as CalendarItem).id === 'string' && typeof (c as CalendarItem).title === 'string')
  );

  const validDiary: Record<string, DiaryEntry> = {};
  for (const [k, v] of Object.entries(candidate.diary)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v && typeof v === 'object') {
      const entry = v as DiaryEntry;
      validDiary[k] = {
        date: k,
        content: typeof entry.content === 'string' ? entry.content : '',
        mood: entry.mood ?? null,
        createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString(),
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
      };
    }
  }

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(candidate.settings && typeof candidate.settings === 'object' ? candidate.settings : {}),
  };

  const { notes: cleanedNotes } = pruneExpiredTrash(notes);
  const data: AppData = {
    version: CURRENT_VERSION,
    initialized: true,
    notes: cleanedNotes,
    diary: validDiary,
    calendar,
    settings,
  };

  return {
    data,
    noteCount: cleanedNotes.filter((n) => !n.deletedAt).length,
    trashCount: cleanedNotes.filter((n) => Boolean(n.deletedAt)).length,
    diaryCount: Object.keys(validDiary).length,
    calendarCount: calendar.length,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
  };
}
