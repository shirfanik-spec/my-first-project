import { CalendarItem } from '../types';
import { formatTime12, getUpcomingReminders, todayKey } from './date';

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendNotification(title: string, body: string, tag?: string): boolean {
  if (!notificationsSupported() || Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      tag,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}

/** Checks upcoming events/birthdays (today and tomorrow) and emits deduped browser notifications. */
export function checkAndNotifyUpcoming(
  items: CalendarItem[],
  enabled: boolean,
  alreadyNotified: string[]
): string[] {
  if (!enabled || !notificationsSupported() || Notification.permission !== 'granted') {
    return alreadyNotified;
  }

  const today = todayKey();
  const upcoming = getUpcomingReminders(items, 1); // notify for today & tomorrow
  const nextKeys = alreadyNotified.filter((k) => k.startsWith(`${today}:`));

  for (const entry of upcoming) {
    const dedupeKey = `${today}:${entry.item.id}:${entry.daysAway}`;
    if (nextKeys.includes(dedupeKey)) continue;

    const when = entry.daysAway === 0 ? 'Today' : 'Tomorrow';
    const detail =
      entry.item.type === 'birthday'
        ? entry.ageTurning
          ? `${when}'s birthday · Turning ${entry.ageTurning}`
          : `${when}'s birthday`
        : entry.item.time
        ? `${when} at ${formatTime12(entry.item.time)}`
        : when;

    const sent = sendNotification(`Stillpage · ${entry.item.title}`, detail, dedupeKey);
    if (sent) {
      nextKeys.push(dedupeKey);
    }
  }

  return nextKeys;
}
