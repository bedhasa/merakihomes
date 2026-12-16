import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { notificationsApi } from '../lib/notifications';
import { useAuth } from '../context/AuthContext';
import { C } from './ui';

const merakiLogo = require('../../assets/meraki-services-logo.png');

export function BrandHeader({ showBack = false }: { showBack?: boolean }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { customer } = useAuth();
  const unread = useQuery({
    queryKey: ['notifications', 'customer', 'unread'],
    queryFn: () => notificationsApi.unreadCount('customer'),
    enabled: !!customer,
    refetchInterval: 60_000,
  }).data;
  const unreadCount = customer ? (unread ?? 0) : 0;
  return (
    <View style={s.wrap}>
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={s.back}
          onPress={() => router.back()}
        >
          <Feather name="arrow-left" color={C.navy} size={19} />
        </Pressable>
      ) : null}
      <View style={s.brand}>
        <Image
          source={merakiLogo}
          style={[s.logo, { width: Math.min(178, Math.max(112, width - 184)), aspectRatio: 2078 / 757 }]}
          resizeMode="contain"
          accessibilityLabel="Meraki Services"
        />
      </View>
      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          style={s.bell}
          onPress={() => router.push('/notifications')}
        >
          <Feather name="bell" color={C.navy} size={20} />
          {unreadCount > 0 ? (
            <View style={s.badge}>
              <Text style={s.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={customer ? 'Your profile' : 'Profile and sign in'}
          style={s.profileRing}
          onPress={() => router.push('/(tabs)/profile')}
        >
          <View style={s.avatar}>
            <Feather name="user" color={C.navy} size={18} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    height: 72,
    backgroundColor: C.white,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderColor: '#EEF0F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 7,
  },
  back: {
    width: 34,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#F1F3F5',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  logo: { height: undefined, maxWidth: '100%', flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bell: {
    width: 39,
    height: 39,
    borderRadius: 20,
    backgroundColor: '#F1F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 1,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: C.navy, fontSize: 10, fontWeight: '900' },
  profileRing: {
    width: 43,
    height: 43,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#D9C9A2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 18,
    backgroundColor: '#F4F1E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
