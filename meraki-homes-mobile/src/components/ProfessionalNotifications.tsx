import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { C, Card } from './ui';
import { notificationsApi } from '../lib/notifications';

/** Latest notifications for the signed-in professional (job assignments, account updates). */
export function ProfessionalNotifications({ professionalId }: { professionalId: string }) {
  const client = useQueryClient();
  const key = ['notifications', 'professional', professionalId];
  const feed = useQuery({
    queryKey: key,
    queryFn: () => notificationsApi.feed('professional'),
    refetchInterval: 60_000,
  });
  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead('professional', id),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  const items = feed.data?.notifications.slice(0, 5) ?? [];
  return (
    <Card style={{ gap: 8 }}>
      <Text style={{ color: C.navy, fontWeight: '900', fontSize: 14 }}>
        Notifications{feed.data?.unreadCount ? ` (${feed.data.unreadCount} new)` : ''}
      </Text>
      {!items.length ? (
        <Text style={{ color: C.slate, fontSize: 12 }}>
          {feed.isError ? 'Notifications could not be loaded.' : 'New job assignments will appear here.'}
        </Text>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.readAt ? '' : 'Unread. '}${item.title}`}
            onPress={() => !item.readAt && markRead.mutate(item.id)}
            style={{ flexDirection: 'row', gap: 8 }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                marginTop: 5,
                backgroundColor: item.readAt ? 'transparent' : C.gold,
              }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: item.readAt ? '600' : '800', fontSize: 13 }}>
                {item.title}
              </Text>
              {item.body ? <Text style={{ color: C.slate, fontSize: 12 }}>{item.body}</Text> : null}
            </View>
          </Pressable>
        ))
      )}
    </Card>
  );
}
