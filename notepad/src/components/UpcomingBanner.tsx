import React from 'react';
import { Cake, Calendar, ChevronRight, X } from 'lucide-react';
import { UpcomingItem, formatTime12 } from '../utils/date';

interface UpcomingBannerProps {
  items: UpcomingItem[];
  onSelectDate: (dateKey: string) => void;
  onDismiss?: () => void;
}

export const UpcomingBanner: React.FC<UpcomingBannerProps> = ({
  items,
  onSelectDate,
  onDismiss,
}) => {
  if (items.length === 0) return null;

  return (
    <div
      className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs transition-colors"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border)',
      }}
      role="region"
      aria-label="Upcoming events and birthdays"
    >
      <div className="flex-1 flex items-center gap-x-4 gap-y-1.5 flex-wrap min-w-0">
        {items.slice(0, 3).map((entry) => {
          const isBirthday = entry.item.type === 'birthday';
          const dotColor = isBirthday ? 'var(--cal-birthday)' : 'var(--cal-event)';
          const Icon = isBirthday ? Cake : Calendar;
          return (
            <button
              key={`${entry.item.id}-${entry.dateKey}`}
              type="button"
              onClick={() => onSelectDate(entry.dateKey)}
              className="inline-flex items-center gap-1.5 text-left hover:opacity-80 transition-opacity cursor-pointer max-w-full"
              style={{ color: 'var(--text)' }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: dotColor }}
              />
              <Icon size={12} className="shrink-0 opacity-70" style={{ color: dotColor }} />
              <span className="font-medium shrink-0" style={{ color: 'var(--text-muted)' }}>
                {entry.label}:
              </span>
              <span className="truncate font-medium">{entry.item.title}</span>
              {!isBirthday && entry.item.time && (
                <span className="shrink-0 tabular-nums" style={{ color: 'var(--text-faint)' }}>
                  · {formatTime12(entry.item.time)}
                </span>
              )}
              <ChevronRight size={12} className="shrink-0 opacity-40" />
            </button>
          );
        })}
        {items.length > 3 && (
          <button
            type="button"
            onClick={() => onSelectDate(items[3].dateKey)}
            className="text-[11px] font-medium hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-faint)' }}
          >
            +{items.length - 3} more
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded-md opacity-50 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
          aria-label="Hide upcoming banner"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
};
