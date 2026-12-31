import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'error'
            ? AlertCircle
            : toast.kind === 'success'
            ? CheckCircle2
            : Info;

        return (
          <div
            key={toast.id}
            className="animate-fade-up pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: toast.kind === 'error' ? 'var(--danger)' : 'var(--border-strong)',
              boxShadow: 'var(--shadow-md)',
              color: 'var(--text)',
            }}
          >
            <Icon
              size={16}
              className="shrink-0"
              style={{
                color:
                  toast.kind === 'error'
                    ? 'var(--danger)'
                    : toast.kind === 'success'
                    ? 'var(--success)'
                    : 'var(--text-muted)',
              }}
            />
            <span className="flex-1 leading-snug">{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  onDismiss(toast.id);
                }}
                className="shrink-0 px-2 py-0.5 rounded-md text-xs font-medium transition-colors hover:opacity-80 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="shrink-0 p-0.5 rounded-md opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
