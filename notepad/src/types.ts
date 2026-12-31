export type ThemeId = 'light' | 'paper' | 'sage' | 'dark';

export type NavTab = 'notes' | 'calendar' | 'diary' | 'trash';

export type NoteTag = 'work' | 'personal' | 'ideas' | 'important';

export type SpeechLang = 'en-IN' | 'ml-IN';

export type MoodId = 'calm' | 'happy' | 'neutral' | 'tired' | 'stressed';

export type CalendarItemType = 'event' | 'task' | 'birthday';

export interface Note {
  id: string;
  title: string;
  content: string; // HTML from RichEditor
  tag: NoteTag | null;
  pinned: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  deletedAt: string | null; // ISO when in Trash
}

export interface DiaryEntry {
  date: string; // YYYY-MM-DD (primary key)
  content: string; // HTML from RichEditor
  mood: MoodId | null;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface CalendarItem {
  id: string;
  type: CalendarItemType;
  title: string;
  date: string; // YYYY-MM-DD (for birthdays, original date or any year; repeats yearly on MM-DD)
  time?: string; // HH:MM (for events)
  completed?: boolean; // for tasks
  note?: string; // optional short note
  birthYear?: number; // optional for birthdays
  createdAt: string;
}

export interface AppSettings {
  theme: ThemeId;
  speechLang: SpeechLang;
  notificationsEnabled: boolean;
  sidebarCollapsed: boolean;
  diaryPinHash: string | null; // SHA-256 hex (salted)
  notifiedKeys: string[]; // tracks "YYYY-MM-DD:itemId" so reminders don't repeat same day
}

export interface AppData {
  version: number;
  initialized: boolean;
  notes: Note[];
  diary: Record<string, DiaryEntry>;
  calendar: CalendarItem[];
  settings: AppSettings;
}

export interface ToastItem {
  id: string;
  message: string;
  kind?: 'info' | 'success' | 'error';
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

export const TAG_META: Record<
  NoteTag,
  { label: string; bgVar: string; fgVar: string; dot: string }
> = {
  work: {
    label: 'Work',
    bgVar: 'var(--tag-work-bg)',
    fgVar: 'var(--tag-work-fg)',
    dot: 'var(--tag-work-fg)',
  },
  personal: {
    label: 'Personal',
    bgVar: 'var(--tag-personal-bg)',
    fgVar: 'var(--tag-personal-fg)',
    dot: 'var(--tag-personal-fg)',
  },
  ideas: {
    label: 'Ideas',
    bgVar: 'var(--tag-ideas-bg)',
    fgVar: 'var(--tag-ideas-fg)',
    dot: 'var(--tag-ideas-fg)',
  },
  important: {
    label: 'Important',
    bgVar: 'var(--tag-important-bg)',
    fgVar: 'var(--tag-important-fg)',
    dot: 'var(--tag-important-fg)',
  },
};

export const THEME_META: Record<
  ThemeId,
  { label: string; description: string; swatchBg: string; swatchCard: string; swatchInk: string; swatchAccent: string; metaColor: string }
> = {
  light: {
    label: 'Pure Light',
    description: 'Crisp gallery white',
    swatchBg: '#FFFFFF',
    swatchCard: '#F8F8F7',
    swatchInk: '#1A1A18',
    swatchAccent: '#2C3A42',
    metaColor: '#F8F8F7',
  },
  paper: {
    label: 'Warm Paper',
    description: 'Soft beige sepia',
    swatchBg: '#F6F1E7',
    swatchCard: '#EFE8DA',
    swatchInk: '#2E271E',
    swatchAccent: '#825236',
    metaColor: '#EFE8DA',
  },
  sage: {
    label: 'Soft Sage',
    description: 'Muted green-grey',
    swatchBg: '#EFF3EF',
    swatchCard: '#E4EBE5',
    swatchInk: '#1F2A24',
    swatchAccent: '#355C4B',
    metaColor: '#E4EBE5',
  },
  dark: {
    label: 'Minimal Dark',
    description: 'Calm deep charcoal',
    swatchBg: '#191A1C',
    swatchCard: '#141517',
    swatchInk: '#E6E6E2',
    swatchAccent: '#C9A96E',
    metaColor: '#141517',
  },
};

export const MOOD_META: Record<
  MoodId,
  { label: string; color: string }
> = {
  calm: { label: 'Calm', color: '#5A819E' },
  happy: { label: 'Happy', color: '#C28C3C' },
  neutral: { label: 'Neutral', color: '#8A8982' },
  tired: { label: 'Tired', color: '#6F7A94' },
  stressed: { label: 'Stressed', color: '#BA6259' },
};
