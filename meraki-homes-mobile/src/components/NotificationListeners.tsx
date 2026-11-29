import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { queryClient } from '../lib/query';
import { routeForNotification } from '../lib/notifications';
import { installNotificationHandler } from '../lib/push';

/** Refreshes the feed when a push arrives and opens the related screen when one is tapped. */
export function NotificationListeners() {
  const router = useRouter();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    installNotificationHandler();
    const open = (data: Record<string, unknown> | undefined) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      const route = routeForNotification({
        actionUrl: typeof data?.actionUrl === 'string' ? data.actionUrl : null,
        entityType: typeof data?.entityType === 'string' ? data.entityType : null,
        reference: typeof data?.reference === 'string' ? data.reference : null,
      });
      if (route) router.push(route as never);
    };
    const received = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    const tapped = Notifications.addNotificationResponseReceivedListener((response) =>
      open(response.notification.request.content.data as Record<string, unknown>),
    );
    // App opened from a killed state by tapping a notification.
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      open(response.notification.request.content.data as Record<string, unknown>);
      // Handle a cold-start tap once, not on every later launch.
      void Notifications.clearLastNotificationResponseAsync?.();
    });
    return () => {
      received.remove();
      tapped.remove();
    };
  }, [router]);
  return null;
}
