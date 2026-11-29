import { api, postJson } from './api';
import { professionalApi } from './professionalApi';

export type AppNotification = {
  id: string;
  event: string;
  category: 'booking' | 'proposal' | 'payment' | 'account' | 'ops';
  title: string;
  body: string;
  data: Record<string, unknown>;
  actionUrl: string | null;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
};
export type NotificationFeed = {
  notifications: AppNotification[];
  unreadCount: number;
  nextCursor: string | null;
};
export type NotificationPreference = {
  category: AppNotification['category'];
  locked: boolean;
  email: boolean;
  push: boolean;
};

/** The same feed API serves customers and professionals; only the base path and client differ. */
type Audience = 'customer' | 'professional';

function call<T>(audience: Audience, path: string, init: RequestInit = {}) {
  return audience === 'customer'
    ? api<T>(`/customers/me${path}`, init)
    : professionalApi<T>(`/professionals/me${path}`, init);
}

export const notificationsApi = {
  feed: (audience: Audience, before?: string | null) =>
    call<NotificationFeed>(
      audience,
      `/notifications?limit=20${before ? `&before=${encodeURIComponent(before)}` : ''}`,
    ),
  unreadCount: async (audience: Audience) =>
    (await call<{ unreadCount: number }>(audience, '/notifications/unread-count')).unreadCount,
  markRead: (audience: Audience, id: string) =>
    call<{ notification: AppNotification; unreadCount: number }>(
      audience,
      `/notifications/${encodeURIComponent(id)}/read`,
      postJson({}),
    ),
  markAllRead: (audience: Audience) => call(audience, '/notifications/read-all', postJson({})),
  preferences: async (audience: Audience) =>
    (await call<{ preferences: NotificationPreference[] }>(audience, '/notification-preferences'))
      .preferences,
  updatePreference: async (
    audience: Audience,
    category: string,
    channel: 'email' | 'push',
    enabled: boolean,
  ) =>
    (
      await call<{ preferences: NotificationPreference[] }>(audience, '/notification-preferences', {
        method: 'PUT',
        body: JSON.stringify({ preferences: [{ category, channel, enabled }] }),
      })
    ).preferences,
  registerDevice: (audience: Audience, token: string, platform: 'android' | 'ios') =>
    call(audience, '/push-devices', postJson({ token, platform })),
  unregisterDevice: (audience: Audience, token: string) =>
    call(audience, '/push-devices', { method: 'DELETE', body: JSON.stringify({ token }) }),
};

/**
 * Maps a notification (or push payload) to an app route. Paths stored by the backend are web paths
 * (e.g. /my-account/bookings); the app opens the matching native screen instead.
 */
export function routeForNotification(input: {
  actionUrl?: string | null;
  entityType?: string | null;
  reference?: string | null;
}): string | null {
  const path = input.actionUrl || '';
  if (path.startsWith('/professional')) return '/professional';
  if (input.entityType === 'booking' && input.reference)
    return `/booking-details/${encodeURIComponent(input.reference)}`;
  if (path.startsWith('/my-account/bookings')) return '/(tabs)/bookings';
  if (path.startsWith('/my-account')) return '/(tabs)/profile';
  return null;
}
