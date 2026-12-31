import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppData,
  AppSettings,
  CalendarItem,
  DiaryEntry,
  NavTab,
  Note,
  SpeechLang,
  THEME_META,
  ThemeId,
} from './types';
import { loadAppData, makeId, saveAppData } from './utils/storage';
import { getUpcomingReminders, todayKey } from './utils/date';
import { checkAndNotifyUpcoming } from './utils/notifications';
import { useToast } from './hooks/useToast';
import { Sidebar } from './components/Sidebar';
import { NotesView } from './components/NotesView';
import { CalendarView } from './components/CalendarView';
import { DiaryView } from './components/DiaryView';
import { TrashView } from './components/TrashView';
import { SettingsModal } from './components/SettingsModal';
import { QuickAddSheet } from './components/QuickAddSheet';
import { ToastContainer } from './components/ToastContainer';

export function App() {
  const initialLoad = useMemo(() => loadAppData(), []);
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [activeTab, setActiveTab] = useState<NavTab>('notes');

  const initialActiveNotes = initialLoad.data.notes
    .filter((n) => !n.deletedAt)
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    () => (window.innerWidth >= 768 ? initialActiveNotes[0]?.id ?? null : null)
  );
  const [selectedCalDate, setSelectedCalDate] = useState<string>(todayKey);
  const [selectedDiaryDate, setSelectedDiaryDate] = useState<string>(todayKey);
  const [diaryUnlocked, setDiaryUnlocked] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [autoVoiceToken, setAutoVoiceToken] = useState(0);
  const [calendarAddToken, setCalendarAddToken] = useState(0);
  const [focusActive, setFocusActive] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const { toasts, showToast, dismissToast } = useToast();
  const saveTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  // Sync theme attribute & browser chrome theme-color
  useEffect(() => {
    const theme = data.settings.theme;
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META[theme].metaColor);
  }, [data.settings.theme]);

  // Notify if expired Trash items (>30 days) were auto-cleaned on startup
  useEffect(() => {
    if (initialLoad.prunedCount > 0) {
      showToast(
        `Cleaned ${initialLoad.prunedCount} expired ${
          initialLoad.prunedCount === 1 ? 'note' : 'notes'
        } older than 30 days from Trash.`,
        { kind: 'info' }
      );
    }
  }, [initialLoad.prunedCount, showToast]);

  // Track online/offline state
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Debounced auto-save to localStorage with subtle "Saved" indicator
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const ok = saveAppData(data);
      if (ok) {
        setSaveState('saved');
      } else {
        setSaveState('idle');
        showToast('Storage is full. Export a JSON backup and clear unused notes.', {
          kind: 'error',
        });
      }
    }, 280);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [data, showToast]);

  // Check & emit optional browser notifications for upcoming events/birthdays
  useEffect(() => {
    if (!data.settings.notificationsEnabled) return;
    const runCheck = () => {
      setData((prev) => {
        const nextKeys = checkAndNotifyUpcoming(
          prev.calendar,
          prev.settings.notificationsEnabled,
          prev.settings.notifiedKeys
        );
        if (nextKeys.length === prev.settings.notifiedKeys.length &&
            nextKeys.every((k, i) => k === prev.settings.notifiedKeys[i])) {
          return prev;
        }
        return {
          ...prev,
          settings: { ...prev.settings, notifiedKeys: nextKeys },
        };
      });
    };
    runCheck();
    const interval = window.setInterval(runCheck, 30 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [data.settings.notificationsEnabled, data.calendar.length]);

  const activeNotes = useMemo(() => data.notes.filter((n) => !n.deletedAt), [data.notes]);
  const trashedNotes = useMemo(() => data.notes.filter((n) => Boolean(n.deletedAt)), [data.notes]);
  const upcomingItems = useMemo(() => getUpcomingReminders(data.calendar, 3), [data.calendar]);

  const handleNotify = useCallback(
    (message: string, kind: 'info' | 'success' | 'error' = 'info') => {
      showToast(message, { kind });
    },
    [showToast]
  );

  // Re-lock Daily Diary automatically whenever user navigates away from the tab
  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      if (activeTab === 'diary' && tab !== 'diary' && data.settings.diaryPinHash) {
        setDiaryUnlocked(false);
      }
      setActiveTab(tab);
    },
    [activeTab, data.settings.diaryPinHash]
  );

  // Settings handlers
  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    if ('diaryPinHash' in patch && patch.diaryPinHash === null) {
      setDiaryUnlocked(true);
    }
    if ('diaryPinHash' in patch && patch.diaryPinHash) {
      setDiaryUnlocked(true); // keep current session open right after setting
    }
  }, []);

  const handleChangeTheme = useCallback(
    (theme: ThemeId) => handleUpdateSettings({ theme }),
    [handleUpdateSettings]
  );

  const handleSpeechLangChange = useCallback(
    (speechLang: SpeechLang) => handleUpdateSettings({ speechLang }),
    [handleUpdateSettings]
  );

  // Notes handlers
  const handleCreateNote = useCallback((startVoice = false) => {
    const now = new Date().toISOString();
    const newNote: Note = {
      id: makeId(),
      title: '',
      content: '',
      tag: null,
      pinned: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    setData((prev) => ({ ...prev, notes: [newNote, ...prev.notes] }));
    setSelectedNoteId(newNote.id);
    setActiveTab('notes');
    if (startVoice) {
      setAutoVoiceToken((t) => t + 1);
    }
  }, []);

  const handleUpdateNote = useCallback(
    (id: string, patch: Partial<Pick<Note, 'title' | 'content' | 'tag' | 'pinned'>>) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now } : n)),
      }));
    },
    []
  );

  const handleDeleteNote = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      const target = data.notes.find((n) => n.id === id);
      setData((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === id ? { ...n, deletedAt: now, pinned: false } : n)),
      }));

      // Select next available note on desktop
      if (selectedNoteId === id) {
        const next = activeNotes.find((n) => n.id !== id);
        setSelectedNoteId(window.innerWidth >= 768 ? next?.id ?? null : null);
      }

      showToast(
        `Moved "${target?.title.trim() || 'Untitled note'}" to Trash.`,
        {
          kind: 'info',
          actionLabel: 'Undo',
          onAction: () => {
            setData((prev) => ({
              ...prev,
              notes: prev.notes.map((n) => (n.id === id ? { ...n, deletedAt: null } : n)),
            }));
            setSelectedNoteId(id);
          },
        }
      );
    },
    [activeNotes, data.notes, selectedNoteId, showToast]
  );

  const handleRestoreNote = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, deletedAt: null, updatedAt: new Date().toISOString() } : n
        ),
      }));
      showToast('Note restored to Notes.', { kind: 'success' });
    },
    [showToast]
  );

  const handleDeleteForever = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      showToast('Note permanently deleted.', { kind: 'info' });
    },
    [showToast]
  );

  const handleEmptyTrash = useCallback(() => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => !n.deletedAt),
    }));
    showToast('Trash emptied.', { kind: 'info' });
  }, [showToast]);

  // Calendar handlers
  const handleOpenCalendarDate = useCallback((dateKey: string) => {
    setSelectedCalDate(dateKey);
    handleSelectTab('calendar');
  }, [handleSelectTab]);

  const handleAddCalendarItem = useCallback(
    (item: Omit<CalendarItem, 'id' | 'createdAt'>) => {
      const created: CalendarItem = {
        ...item,
        id: makeId(),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({ ...prev, calendar: [...prev.calendar, created] }));
      showToast(`Added ${item.type}: ${item.title}`, { kind: 'success' });
    },
    [showToast]
  );

  const handleToggleCalendarTask = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      calendar: prev.calendar.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }));
  }, []);

  const handleDeleteCalendarItem = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        calendar: prev.calendar.filter((item) => item.id !== id),
      }));
      showToast('Calendar item removed.', { kind: 'info' });
    },
    [showToast]
  );

  // Diary handlers
  const handleUpdateDiary = useCallback(
    (dateKey: string, patch: Partial<Pick<DiaryEntry, 'content' | 'mood'>>) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const existing = prev.diary[dateKey];
        const nextEntry: DiaryEntry = existing
          ? { ...existing, ...patch, updatedAt: now }
          : {
              date: dateKey,
              content: patch.content ?? '',
              mood: patch.mood ?? null,
              createdAt: now,
              updatedAt: now,
            };
        return {
          ...prev,
          diary: { ...prev.diary, [dateKey]: nextEntry },
        };
      });
    },
    []
  );

  // Backup restore handler
  const handleRestoreBackup = useCallback(
    (restored: AppData) => {
      setData(restored);
      saveAppData(restored);
      setDiaryUnlocked(false);
      const firstActive = restored.notes.find((n) => !n.deletedAt);
      setSelectedNoteId(window.innerWidth >= 768 ? firstActive?.id ?? null : null);
      showToast('Backup restored successfully.', { kind: 'success' });
    },
    [showToast]
  );

  return (
    <div
      className="flex h-dvh w-full overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Hide navigation cleanly in Focus Mode */}
      {!focusActive && (
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          collapsed={data.settings.sidebarCollapsed}
          onToggleCollapse={() =>
            handleUpdateSettings({ sidebarCollapsed: !data.settings.sidebarCollapsed })
          }
          theme={data.settings.theme}
          onChangeTheme={handleChangeTheme}
          onOpenSettings={() => setSettingsOpen(true)}
          trashCount={trashedNotes.length}
          diaryLocked={Boolean(data.settings.diaryPinHash && !diaryUnlocked)}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
          onQuickVoice={() => handleCreateNote(true)}
          isOffline={isOffline}
        />
      )}

      {/* Main Content View */}
      <div className="flex-1 flex min-w-0 h-full overflow-hidden">
        {activeTab === 'notes' && (
          <NotesView
            notes={activeNotes}
            selectedNoteId={selectedNoteId}
            onSelectNote={setSelectedNoteId}
            onCreateNote={() => handleCreateNote(false)}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            saveState={saveState}
            speechLang={data.settings.speechLang}
            onSpeechLangChange={handleSpeechLangChange}
            onNotify={handleNotify}
            upcomingItems={upcomingItems}
            onOpenCalendarDate={handleOpenCalendarDate}
            autoStartVoiceToken={autoVoiceToken}
            focusActive={focusActive}
            onFocusModeChange={setFocusActive}
            onOpenTrash={() => handleSelectTab('trash')}
            onOpenSettings={() => setSettingsOpen(true)}
            trashCount={trashedNotes.length}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            items={data.calendar}
            selectedDate={selectedCalDate}
            onSelectDate={setSelectedCalDate}
            onAddItem={handleAddCalendarItem}
            onToggleTask={handleToggleCalendarTask}
            onDeleteItem={handleDeleteCalendarItem}
            upcomingItems={upcomingItems}
            onOpenSettings={() => setSettingsOpen(true)}
            autoFocusAddToken={calendarAddToken}
          />
        )}

        {activeTab === 'diary' && (
          <DiaryView
            entries={data.diary}
            selectedDate={selectedDiaryDate}
            onSelectDate={setSelectedDiaryDate}
            onUpdateEntry={handleUpdateDiary}
            saveState={saveState}
            speechLang={data.settings.speechLang}
            onSpeechLangChange={handleSpeechLangChange}
            onNotify={handleNotify}
            pinHash={data.settings.diaryPinHash}
            unlocked={diaryUnlocked}
            onUnlock={() => setDiaryUnlocked(true)}
            onLockNow={() => setDiaryUnlocked(false)}
            onOpenSettings={() => setSettingsOpen(true)}
            onFocusModeChange={setFocusActive}
          />
        )}

        {activeTab === 'trash' && (
          <TrashView
            notes={trashedNotes}
            onRestore={handleRestoreNote}
            onDeleteForever={handleDeleteForever}
            onEmptyTrash={handleEmptyTrash}
          />
        )}
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        data={data}
        onUpdateSettings={handleUpdateSettings}
        onRestoreBackup={handleRestoreBackup}
        onNotify={handleNotify}
      />

      <QuickAddSheet
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onNewNote={() => handleCreateNote(false)}
        onVoiceNote={() => handleCreateNote(true)}
        onNewEvent={() => {
          setSelectedCalDate(todayKey());
          setActiveTab('calendar');
          setCalendarAddToken((t) => t + 1);
        }}
        onTodayDiary={() => {
          setSelectedDiaryDate(todayKey());
          handleSelectTab('diary');
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
