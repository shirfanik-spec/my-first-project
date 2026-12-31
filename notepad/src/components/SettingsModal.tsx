import React, { useRef, useState } from 'react';
import {
  Bell,
  Download,
  Lock,
  Mic,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { AppData, AppSettings, SpeechLang, THEME_META, ThemeId } from '../types';
import {
  BackupSummary,
  exportBackupJson,
  parseAndValidateBackup,
} from '../utils/storage';
import { hashPin } from '../utils/crypto';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendNotification,
} from '../utils/notifications';
import { ConfirmModal } from './ConfirmModal';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  data: AppData;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRestoreBackup: (data: AppData) => void;
  onNotify: (message: string, kind?: 'info' | 'success' | 'error') => void;
}

const THEME_ORDER: ThemeId[] = ['light', 'paper', 'sage', 'dark'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  data,
  onUpdateSettings,
  onRestoreBackup,
  onNotify,
}) => {
  const { settings } = data;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupSummary | null>(null);

  // Diary PIN inline workflow
  const [pinMode, setPinMode] = useState<'idle' | 'set' | 'change' | 'disable'>('idle');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');

  if (!open) return null;

  const perm = getNotificationPermission();
  const activeNotesCount = data.notes.filter((n) => !n.deletedAt).length;
  const trashCount = data.notes.filter((n) => Boolean(n.deletedAt)).length;
  const diaryCount = Object.keys(data.diary).length;

  const resetPinForm = () => {
    setPinMode('idle');
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinError('');
  };

  const handleToggleNotifications = async () => {
    if (settings.notificationsEnabled) {
      onUpdateSettings({ notificationsEnabled: false });
      onNotify('Upcoming reminders turned off.', 'info');
      return;
    }
    const result = await requestNotificationPermission();
    if (result === 'granted') {
      onUpdateSettings({ notificationsEnabled: true });
      onNotify('Upcoming reminders enabled.', 'success');
    } else if (result === 'unsupported') {
      onNotify('Browser notifications are not supported here.', 'error');
    } else {
      onNotify('Notification permission denied. Enable it in browser settings.', 'error');
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');

    if (pinMode === 'change' || pinMode === 'disable') {
      if (!/^\d{4}$/.test(currentPin)) {
        setPinError('Enter your current 4-digit PIN.');
        return;
      }
      const curHash = await hashPin(currentPin);
      if (curHash !== settings.diaryPinHash) {
        setPinError('Current PIN is incorrect.');
        return;
      }
    }

    if (pinMode === 'disable') {
      onUpdateSettings({ diaryPinHash: null });
      resetPinForm();
      onNotify('Daily Diary PIN lock disabled.', 'info');
      return;
    }

    if (!/^\d{4}$/.test(newPin)) {
      setPinError('New PIN must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('PIN entries do not match.');
      return;
    }

    const digest = await hashPin(newPin);
    onUpdateSettings({ diaryPinHash: digest });
    resetPinForm();
    onNotify(
      pinMode === 'set' ? 'Daily Diary PIN lock enabled.' : 'Daily Diary PIN updated.',
      'success'
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const summary = parseAndValidateBackup(String(reader.result || ''));
        setPendingBackup(summary);
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'Invalid backup JSON file.',
          'error'
        );
      }
    };
    reader.onerror = () => {
      onNotify('Could not read the selected file.', 'error');
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-0 sm:p-6"
      style={{ backgroundColor: 'rgba(18, 18, 16, 0.4)', backdropFilter: 'blur(4px)' }}
      onClick={() => {
        resetPinForm();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="animate-fade-up w-full h-full sm:h-auto sm:max-h-[88dvh] sm:max-w-xl sm:rounded-2xl border flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <h2
            id="settings-title"
            className="text-xl font-medium tracking-tight"
            style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={() => {
              resetPinForm();
              onClose();
            }}
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
          {/* 1. Theme Selector */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                Appearance
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Choose a calm surface for writing. Saved automatically on this device.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {THEME_ORDER.map((id) => {
                const meta = THEME_META[id];
                const selected = settings.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: id })}
                    className="flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: selected ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <span
                      className="w-9 h-9 rounded-lg border flex flex-col justify-between p-1.5 shrink-0"
                      style={{
                        backgroundColor: meta.swatchBg,
                        borderColor: id === 'dark' ? '#3D4047' : 'rgba(0,0,0,0.12)',
                      }}
                    >
                      <span
                        className="w-4 h-1 rounded-full"
                        style={{ backgroundColor: meta.swatchInk, opacity: 0.7 }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full self-end"
                        style={{ backgroundColor: meta.swatchAccent }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate" style={{ color: 'var(--text)' }}>
                        {meta.label}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text-faint)' }}>
                        {meta.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Voice-to-Text Language */}
          <section className="space-y-3 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Mic size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                <div>
                  <h3 className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                    Voice dictation language
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Default language used by the editor microphone button.
                  </p>
                </div>
              </div>
              <div
                className="flex p-0.5 rounded-lg border shrink-0"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
              >
                {([
                  { id: 'en-IN', label: 'EN' },
                  { id: 'ml-IN', label: 'ML' },
                ] as Array<{ id: SpeechLang; label: string }>).map((lang) => {
                  const active = settings.speechLang === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => onUpdateSettings({ speechLang: lang.id })}
                      className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                        color: active ? 'var(--text)' : 'var(--text-muted)',
                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Browser Notification Reminders */}
          <section className="space-y-3 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Bell size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                <div>
                  <h3 className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                    Upcoming reminders
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Optional browser notifications for events and birthdays today or tomorrow.
                    {perm === 'denied' && ' (Blocked in browser settings.)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.notificationsEnabled}
                onClick={() => void handleToggleNotifications()}
                className="relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer"
                style={{
                  backgroundColor: settings.notificationsEnabled
                    ? 'var(--accent)'
                    : 'var(--border-strong)',
                }}
                aria-label="Toggle upcoming reminders"
              >
                <span
                  className="block w-4.5 h-4.5 rounded-full bg-white transition-transform shadow-sm"
                  style={{
                    transform: settings.notificationsEnabled
                      ? 'translateX(22px)'
                      : 'translateX(3px)',
                  }}
                />
              </button>
            </div>
            {settings.notificationsEnabled && perm === 'granted' && (
              <button
                type="button"
                onClick={() => {
                  const ok = sendNotification(
                    'Stillpage reminder',
                    'Browser notifications are working quietly.',
                    'stillpage-test'
                  );
                  onNotify(
                    ok ? 'Test notification sent.' : 'Could not show notification.',
                    ok ? 'success' : 'error'
                  );
                }}
                className="ml-6 text-xs font-medium underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                Send test notification
              </button>
            )}
          </section>

          {/* 4. Daily Diary Privacy Lock (4-digit PIN) */}
          <section className="space-y-3 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-start gap-2.5">
                {settings.diaryPinHash ? (
                  <ShieldCheck size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
                ) : (
                  <Lock size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                )}
                <div>
                  <h3 className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                    Daily Diary PIN lock
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {settings.diaryPinHash
                      ? 'A 4-digit PIN is required whenever you open Daily Diary.'
                      : 'Protect personal reflections with an optional 4-digit PIN.'}
                  </p>
                </div>
              </div>

              {pinMode === 'idle' && (
                <div className="flex items-center gap-2 ml-6 sm:ml-0">
                  {settings.diaryPinHash ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPinMode('change')}
                        className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                      >
                        Change PIN
                      </button>
                      <button
                        type="button"
                        onClick={() => setPinMode('disable')}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                      >
                        Disable
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPinMode('set')}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                    >
                      Set PIN
                    </button>
                  )}
                </div>
              )}
            </div>

            {pinMode !== 'idle' && (
              <form
                onSubmit={(e) => void handlePinSubmit(e)}
                className="ml-6 p-4 rounded-xl border space-y-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="text-xs font-medium" style={{ color: 'var(--text)' }}>
                  {pinMode === 'set'
                    ? 'Create a 4-digit PIN'
                    : pinMode === 'change'
                    ? 'Change your 4-digit PIN'
                    : 'Enter current PIN to disable lock'}
                </div>

                {(pinMode === 'change' || pinMode === 'disable') && (
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Current 4-digit PIN"
                    className="w-full h-9 px-3 rounded-lg border text-sm tracking-widest outline-none"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                )}

                {pinMode !== 'disable' && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="New PIN"
                      className="w-full h-9 px-3 rounded-lg border text-sm tracking-widest outline-none"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Confirm PIN"
                      className="w-full h-9 px-3 rounded-lg border text-sm tracking-widest outline-none"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    />
                  </div>
                )}

                {pinError && (
                  <p className="text-xs" style={{ color: 'var(--danger)' }}>
                    {pinError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetPinForm}
                    className="px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: pinMode === 'disable' ? 'var(--danger)' : 'var(--accent)',
                      color: pinMode === 'disable' ? '#FFFFFF' : 'var(--accent-text)',
                    }}
                  >
                    {pinMode === 'disable' ? 'Disable lock' : 'Save PIN'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* 5. Backup & Restore */}
          <section className="space-y-3 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
            <div>
              <h3 className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                Backup &amp; Restore
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Everything lives privately on this device ({activeNotesCount} notes ·{' '}
                {diaryCount} diary entries · {data.calendar.length} calendar items
                {trashCount > 0 ? ` · ${trashCount} in Trash` : ''}).
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  exportBackupJson(data);
                  onNotify('Backup downloaded as JSON.', 'success');
                }}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              >
                <Download size={14} />
                Export Backup (JSON)
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-muted)',
                }}
              >
                <Upload size={14} />
                Import Backup (JSON)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Import backup JSON file"
              />
            </div>
          </section>
        </div>
      </div>

      {/* Confirm Restore Dialog */}
      <ConfirmModal
        open={pendingBackup !== null}
        title="Restore from backup?"
        description={
          pendingBackup
            ? `This will replace your current data with ${pendingBackup.noteCount} notes, ${pendingBackup.diaryCount} diary entries, ${pendingBackup.calendarCount} calendar items${
                pendingBackup.trashCount > 0 ? `, and ${pendingBackup.trashCount} trashed notes` : ''
              }.`
            : ''
        }
        confirmLabel="Restore backup"
        onConfirm={() => {
          if (pendingBackup) {
            onRestoreBackup(pendingBackup.data);
            setPendingBackup(null);
            onClose();
          }
        }}
        onCancel={() => setPendingBackup(null)}
      />
    </div>
  );
};
