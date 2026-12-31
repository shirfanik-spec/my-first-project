import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPin } from '../utils/crypto';

interface PinLockProps {
  expectedHash: string;
  onUnlock: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];

export const PinLock: React.FC<PinLockProps> = ({ expectedHash, onUnlock }) => {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);

  const verify = useCallback(
    async (pin: string) => {
      setChecking(true);
      const digest = await hashPin(pin);
      setChecking(false);
      if (digest === expectedHash) {
        onUnlock();
      } else {
        setError(true);
        window.setTimeout(() => {
          setDigits('');
          setError(false);
        }, 480);
      }
    },
    [expectedHash, onUnlock]
  );

  const pressDigit = useCallback(
    (d: string) => {
      if (checking || error) return;
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          void verify(next);
        }
        return next;
      });
    },
    [checking, error, verify]
  );

  const pressBackspace = useCallback(() => {
    if (checking || error) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [checking, error]);

  // Allow typing digits on hardware keyboard
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        pressDigit(e.key);
      } else if (e.key === 'Backspace') {
        pressBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pressBackspace, pressDigit]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 pb-28 md:pb-8 select-none">
      <div className="w-full max-w-xs text-center space-y-6">
        <div className="space-y-2">
          <div
            className="mx-auto w-12 h-12 rounded-2xl border flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--accent)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <Lock size={20} strokeWidth={1.75} />
          </div>
          <h1
            className="text-xl font-medium tracking-tight"
            style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
          >
            Daily Diary is locked
          </h1>
          <p className="text-xs" style={{ color: error ? 'var(--danger)' : 'var(--text-muted)' }}>
            {error ? 'Incorrect PIN. Please try again.' : 'Enter your 4-digit PIN to continue.'}
          </p>
        </div>

        {/* 4 PIN dot indicators */}
        <div
          className={`flex items-center justify-center gap-4 py-1 ${error ? 'animate-shake' : ''}`}
          aria-label={`PIN progress: ${digits.length} of 4 digits entered`}
        >
          {[0, 1, 2, 3].map((i) => {
            const filled = i < digits.length;
            return (
              <span
                key={i}
                className="w-3.5 h-3.5 rounded-full border transition-all duration-150"
                style={{
                  backgroundColor: error
                    ? 'var(--danger)'
                    : filled
                    ? 'var(--accent)'
                    : 'transparent',
                  borderColor: error
                    ? 'var(--danger)'
                    : filled
                    ? 'var(--accent)'
                    : 'var(--border-strong)',
                  transform: filled ? 'scale(1.12)' : 'scale(1)',
                }}
              />
            );
          })}
        </div>

        {/* Minimal Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto">
          {KEYS.map((k, idx) => {
            if (k === '') return <div key={`empty-${idx}`} />;
            if (k === 'back') {
              return (
                <button
                  key="back"
                  type="button"
                  onClick={pressBackspace}
                  className="h-14 w-14 mx-auto rounded-full flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Backspace"
                >
                  <Delete size={19} />
                </button>
              );
            }
            return (
              <button
                key={k}
                type="button"
                onClick={() => pressDigit(k)}
                className="h-14 w-14 mx-auto rounded-full border text-lg font-medium transition-all active:scale-95 hover:opacity-85 cursor-pointer tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
