import { notifications } from '../locales/en.json';

/** UI strings for the shared notification components (the `notifications.ui` catalog namespace). */
export type NotificationLabels = typeof notifications.ui;

/** English defaults, used by the English-only management portal. The web app passes next-intl strings. */
export const defaultNotificationLabels: NotificationLabels = notifications.ui;

/** "5 min ago" style label, falling back to a date for anything older than a week. */
export function relativeTime(iso: string, locale: string, now = Date.now()): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  const seconds = Math.round((time - now) / 1000);
  const abs = Math.abs(seconds);
  const intlLocale = locale === 'am' ? 'am-ET' : 'en-US';
  const rtf = new Intl.RelativeTimeFormat(intlLocale, { numeric: 'auto' });
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), 'hour');
  if (abs < 604_800) return rtf.format(Math.round(seconds / 86_400), 'day');
  return new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium' }).format(new Date(time));
}
