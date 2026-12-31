import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastItem } from '../types';
import { makeId } from '../utils/storage';

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Record<string, number>>({});

  const dismissToast = useCallback((id: string) => {
    if (timersRef.current[id]) {
      window.clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      options?: {
        kind?: ToastItem['kind'];
        actionLabel?: string;
        onAction?: () => void;
        duration?: number;
      }
    ) => {
      const id = makeId();
      const duration = options?.duration ?? (options?.actionLabel ? 5500 : 3200);
      const item: ToastItem = {
        id,
        message,
        kind: options?.kind ?? 'info',
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
        duration,
      };
      setToasts((prev) => [...prev.slice(-2), item]);
      timersRef.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, duration);
      return id;
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return { toasts, showToast, dismissToast };
}
