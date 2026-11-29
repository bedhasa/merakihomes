'use client';

import { useMessages } from 'next-intl';
import { defaultNotificationLabels, type NotificationLabels } from '@shared/notifications/labels';

/** The `notifications.ui` catalog in the active locale, for the shared notification components. */
export function useNotificationLabels(): NotificationLabels {
  const messages = useMessages() as { notifications?: { ui?: NotificationLabels } };
  return messages.notifications?.ui ?? defaultNotificationLabels;
}
