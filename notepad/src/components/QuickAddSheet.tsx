import React from 'react';
import { BookOpen, CalendarPlus, FilePlus2, Mic, X } from 'lucide-react';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  onNewNote: () => void;
  onVoiceNote: () => void;
  onNewEvent: () => void;
  onTodayDiary: () => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  onClose,
  onNewNote,
  onVoiceNote,
  onNewEvent,
  onTodayDiary,
}) => {
  if (!open) return null;

  const actions = [
    { label: 'New note', desc: 'Open a blank page', icon: FilePlus2, onClick: onNewNote },
    { label: 'Voice note', desc: 'Dictate in EN or ML', icon: Mic, onClick: onVoiceNote },
    { label: 'Add to calendar', desc: 'Event, task, or birthday', icon: CalendarPlus, onClick: onNewEvent },
    { label: "Today's diary", desc: 'Capture a daily reflection', icon: BookOpen, onClick: onTodayDiary },
  ];

  return (
    <div
      className="md:hidden fixed inset-0 z-[80] flex items-end justify-center"
      style={{ backgroundColor: 'rgba(18,18,16,0.34)', backdropFilter: 'blur(3px)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick add menu"
    >
      <div
        className="animate-fade-up w-full rounded-t-3xl border-t px-4 pt-4 pb-8"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-2 mb-3">
          <h3 className="text-sm font-medium" style={{ color: 'var(--text)' }}>
            Quick add
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Close quick add"
          >
            <X size={16} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={() => {
                  onClose();
                  action.onClick();
                }}
                className="flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-colors active:scale-[0.98] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                }}
              >
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Icon size={16} />
                </span>
                <div>
                  <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                    {action.label}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-faint)' }}>
                    {action.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
