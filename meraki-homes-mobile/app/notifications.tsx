import React from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Button, C, Card, Empty, Loading, Page, Title } from '../src/components/ui';
import { useAuth } from '../src/context/AuthContext';
import {
  notificationsApi,
  routeForNotification,
  type AppNotification,
  type NotificationPreference,
} from '../src/lib/notifications';

const categoryLabels: Record<NotificationPreference['category'], string> = {
  booking: 'Booking updates',
  proposal: 'Proposals that need your decision',
  payment: 'Payments and receipts',
  account: 'Account and security',
  ops: 'Operations alerts',
};

function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days} d ago` : new Date(iso).toLocaleDateString();
}

export default function NotificationsScreen() {
  const { customer } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const feed = useInfiniteQuery({
    queryKey: ['notifications', 'customer', 'feed'],
    queryFn: ({ pageParam }) => notificationsApi.feed('customer', pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: !!customer,
  });
  const refreshAll = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });
  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead('customer', id),
    onSuccess: refreshAll,
  });
  const markAll = useMutation({
    mutationFn: () => notificationsApi.markAllRead('customer'),
    onSuccess: refreshAll,
  });

  const open = (item: AppNotification) => {
    if (!item.readAt) markRead.mutate(item.id);
    const route = routeForNotification({
      actionUrl: item.actionUrl,
      entityType: item.entityType,
      reference: typeof item.data?.reference === 'string' ? item.data.reference : null,
    });
    if (route) router.push(route as never);
  };

  const items = feed.data?.pages.flatMap((page) => page.notifications) ?? [];
  const unread = feed.data?.pages[0]?.unreadCount ?? 0;

  return (
    <Page>
      <Title subtitle="Updates about your bookings, proposals and payments.">Notifications</Title>
      {!customer ? (
        <Empty
          title="Sign in to view notifications"
          body="Account notifications are private to registered customers."
          action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
        />
      ) : feed.isLoading ? (
        <Loading />
      ) : feed.isError ? (
        <Empty
          title="Could not load notifications"
          body="Retry after checking the API connection."
          action={<Button title="Retry" variant="outline" onPress={() => void feed.refetch()} />}
        />
      ) : (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button title="Refresh" variant="outline" onPress={() => void feed.refetch()} />
            </View>
            {unread > 0 ? (
              <View style={{ flex: 1 }}>
                <Button
                  title={`Mark all read (${unread})`}
                  variant="outline"
                  disabled={markAll.isPending}
                  onPress={() => markAll.mutate()}
                />
              </View>
            ) : null}
          </View>
          {!items.length ? (
            <Empty
              title="No notifications yet"
              body="Booking confirmations, proposals and payment receipts will appear here."
            />
          ) : (
            items.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.readAt ? '' : 'Unread. '}${item.title}`}
                onPress={() => open(item)}
              >
                <Card style={item.readAt ? undefined : { borderColor: C.gold, backgroundColor: '#FBF6EA' }}>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        marginTop: 6,
                        backgroundColor: item.readAt ? 'transparent' : C.gold,
                      }}
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={{ color: C.navy, fontWeight: '900' }}>{item.title}</Text>
                      {item.body ? <Text style={{ color: C.slate, fontSize: 13 }}>{item.body}</Text> : null}
                      <Text style={{ color: C.muted, fontSize: 11 }}>{timeAgo(item.createdAt)}</Text>
                    </View>
                  </View>
                </Card>
              </Pressable>
            ))
          )}
          {feed.hasNextPage ? (
            <Button
              title="Load more"
              variant="outline"
              disabled={feed.isFetchingNextPage}
              onPress={() => void feed.fetchNextPage()}
            />
          ) : null}
          <PreferencesCard />
        </View>
      )}
    </Page>
  );
}

function PreferencesCard() {
  const queryClient = useQueryClient();
  const prefs = useQuery({
    queryKey: ['notifications', 'customer', 'preferences'],
    queryFn: () => notificationsApi.preferences('customer'),
  });
  const update = useMutation({
    mutationFn: (input: { category: string; channel: 'email' | 'push'; enabled: boolean }) =>
      notificationsApi.updatePreference('customer', input.category, input.channel, input.enabled),
    onSuccess: (rows) => queryClient.setQueryData(['notifications', 'customer', 'preferences'], rows),
  });
  if (!prefs.data) return null;
  return (
    <Card>
      <Text style={{ fontWeight: '900', color: C.navy }}>Notification preferences</Text>
      <Text style={{ color: C.slate, fontSize: 12 }}>
        Choose how we reach you. In-app notifications are always on.
      </Text>
      {prefs.data.map((p) => (
        <View key={p.category} style={{ gap: 6, paddingTop: 8 }}>
          <Text style={{ color: C.ink, fontWeight: '700' }}>
            {categoryLabels[p.category]}
            {p.locked ? <Text style={{ color: C.muted, fontWeight: '400' }}> · Always on</Text> : null}
          </Text>
          {(['email', 'push'] as const).map((channel) => (
            <View
              key={channel}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <Text style={{ color: C.slate }}>{channel === 'email' ? 'Email' : 'Push'}</Text>
              <Switch
                accessibilityLabel={`${categoryLabels[p.category]}: ${channel}`}
                value={p[channel]}
                disabled={p.locked || update.isPending}
                trackColor={{ true: C.navy, false: C.border }}
                onValueChange={(enabled) => update.mutate({ category: p.category, channel, enabled })}
              />
            </View>
          ))}
        </View>
      ))}
      {update.isError ? (
        <Text style={{ color: C.red, fontSize: 12 }}>Preferences could not be saved. Please try again.</Text>
      ) : null}
    </Card>
  );
}
