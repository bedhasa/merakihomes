import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import {
  ApiError,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationAudience,
} from '../api';
import { defaultNotificationLabels, relativeTime, type NotificationLabels } from './labels';

type Props = {
  audience: NotificationAudience;
  locale?: string;
  labels?: NotificationLabels;
  /** Called with the notification's in-app path (e.g. /my-account/bookings) after it is marked read. */
  onNavigate?: (path: string) => void;
  /** Colour of the bell button: `dark` for navy headers, `light` for white ones. */
  tone?: 'dark' | 'light';
  pollMs?: number;
};

/**
 * Header bell with unread badge and a dropdown feed. Renders nothing when the visitor is not
 * signed in for `audience` (the unread-count request returns 401), so it can be placed in any header.
 */
export const NotificationBell: React.FC<Props> = ({
  audience,
  locale = 'en',
  labels = defaultNotificationLabels,
  onNavigate,
  tone = 'dark',
  pollMs = 60_000,
}) => {
  const [signedIn, setSignedIn] = useState(false);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const refreshCount = useCallback(async () => {
    try {
      setUnread(await getUnreadNotificationCount(audience));
      setSignedIn(true);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setSignedIn(false);
    }
  }, [audience]);

  useEffect(() => {
    void refreshCount();
    const onFocus = () => document.visibilityState === 'visible' && void refreshCount();
    const timer = window.setInterval(
      () => document.visibilityState === 'visible' && void refreshCount(),
      pollMs,
    );
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refreshCount, pollMs]);

  const load = useCallback(
    async (before: string | null) => {
      setLoading(true);
      setError(false);
      try {
        const feed = await listNotifications(audience, { before, limit: 15 });
        setItems((current) => (before ? [...current, ...feed.notifications] : feed.notifications));
        setCursor(feed.nextCursor);
        setUnread(feed.unreadCount);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [audience],
  );

  useEffect(() => {
    if (!open) return;
    void load(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open, load]);

  const openItem = async (item: AppNotification) => {
    if (!item.readAt) {
      try {
        const result = await markNotificationRead(audience, item.id);
        setUnread(result.unreadCount);
        setItems((current) => current.map((n) => (n.id === item.id ? result.notification : n)));
      } catch {
        // Navigation still happens; the item stays unread until the next refresh.
      }
    }
    if (item.actionUrl && onNavigate) {
      setOpen(false);
      onNavigate(item.actionUrl);
    }
  };

  const markAll = async () => {
    try {
      await markAllNotificationsRead(audience);
      const now = new Date().toISOString();
      setItems((current) => current.map((n) => ({ ...n, readAt: n.readAt ?? now })));
      setUnread(0);
    } catch {
      setError(true);
    }
  };

  if (!signedIn) return null;

  const buttonTone =
    tone === 'dark'
      ? 'text-white/80 hover:bg-white/10 hover:text-white'
      : 'text-slate-600 hover:bg-slate-100';

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? labels.close : labels.open}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative inline-flex min-h-10 min-w-10 items-center justify-center rounded-sm p-2 ${buttonTone}`}
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-[#D4A853] px-1 text-[10px] font-bold leading-[18px] text-[#102A43]">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={labels.title}
          className="fixed inset-x-4 top-16 z-50 max-h-[70vh] overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-700 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-[#102A43]">{labels.title}</h2>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAll()}
                  className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium text-[#102A43] hover:bg-slate-100"
                >
                  <CheckCheck size={14} /> {labels.markAllRead}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={labels.close}
                className="rounded-sm p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
          </div>
          <div className="max-h-[calc(70vh-3.25rem)] overflow-y-auto">
            {error && (
              <p role="alert" className="px-4 py-3 text-sm text-red-700">
                {labels.loadError}
              </p>
            )}
            {!error && !loading && items.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-slate-500">{labels.empty}</p>
            )}
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void openItem(item)}
                    className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50 ${item.readAt ? '' : 'bg-[#D4A853]/10'}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt ? 'bg-transparent' : 'bg-[#D4A853]'}`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#102A43]">
                        {!item.readAt && <span className="sr-only">{labels.unreadLabel}: </span>}
                        {item.title}
                      </span>
                      {item.body && <span className="mt-0.5 block text-sm text-slate-600">{item.body}</span>}
                      <span className="mt-1 block text-xs text-slate-400">
                        {relativeTime(item.createdAt, locale)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {cursor && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void load(cursor)}
                className="w-full border-t border-slate-100 px-4 py-3 text-sm font-medium text-[#102A43] hover:bg-slate-50 disabled:opacity-60"
              >
                {labels.loadMore}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
