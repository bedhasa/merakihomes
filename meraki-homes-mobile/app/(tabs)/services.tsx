import React, { useMemo, useState } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import type { Service } from '../../src/lib/types';
import { fromPriceLabel } from '../../src/lib/price';
import { C, Empty, Field, Loading, Page, Title, Card, Button } from '../../src/components/ui';
import { mobileCategoryGroups } from '../../src/lib/mobileCategories';

export default function ServicesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(params.category || null);
  const query = useQuery({
    queryKey: ['services'],
    queryFn: () => api<{ services: Service[] }>('/services', {}, false),
  });
  const groups = useMemo(() => mobileCategoryGroups(query.data?.services || []), [query.data]);
  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    return (categoryId ? groups.filter((group) => group.id === categoryId) : groups)
      .flatMap((group) => group.services)
      .filter((service) => !text || `${service.name} ${service.description}`.toLowerCase().includes(text));
  }, [groups, categoryId, search]);
  const selectedCategory = groups.find((group) => group.id === categoryId);
  return (
    <Page>
      <Title subtitle="Explore our home services by category. Choose a service to see details and pricing.">
        Service catalogue
      </Title>
      {selectedCategory ? (
        <Pressable
          onPress={() => {
            setCategoryId(null);
            router.setParams({ category: undefined });
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Feather name="arrow-left" size={16} color={C.navy} />
          <Text style={{ color: C.navy, fontSize: 13, fontWeight: '800' }}>All categories</Text>
        </Pressable>
      ) : null}
      <Field
        label="Search services"
        value={search}
        onChangeText={setSearch}
        placeholder="Cleaning, gardening, repairs…"
        returnKeyType="search"
      />
      {!selectedCategory && !search.trim() ? (
        <View style={{ gap: 10 }}>
          {query.isLoading ? <Loading /> : query.isError ? (
            <Empty
              title="Catalogue unavailable"
              body="The app could not reach the service catalogue."
              action={<Button title="Retry" variant="outline" onPress={() => void query.refetch()} />}
            />
          ) : groups.map((group) => (
            <Pressable key={group.id} onPress={() => setCategoryId(group.id)}>
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                <ImageBackground
                  source={group.record?.image || group.services[0]?.image
                    ? { uri: group.record?.image || group.services[0]?.image || undefined }
                    : undefined}
                  resizeMode="cover"
                  style={{ height: 142, justifyContent: 'flex-end', backgroundColor: C.navy }}
                >
                  <View style={{ ...({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const), backgroundColor: 'rgba(4,24,43,0.42)' }} />
                  <View style={{ padding: 14, gap: 4 }}>
                    <Text style={{ color: C.white, fontSize: 18, fontWeight: '900' }}>{group.label}</Text>
                    <Text numberOfLines={2} style={{ color: '#F2F5F7', fontSize: 12, lineHeight: 18 }}>{group.record?.description || `${group.services.length} home services`}</Text>
                    <Text style={{ color: '#FFE0A0', fontSize: 11, fontWeight: '800' }}>{group.services.length} services  ·  View services  ›</Text>
                  </View>
                </ImageBackground>
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}
      {selectedCategory ? (
        <Title subtitle={selectedCategory.record?.description || `${selectedCategory.services.length} available services`}>
          {selectedCategory.label}
        </Title>
      ) : null}
      {selectedCategory || search.trim() ? <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Feather name="search" size={15} color={C.muted} />
        <Text style={{ fontSize: 11, color: C.muted }}>{filtered.length} available services</Text>
      </View>
      {query.isLoading ? (
        <Loading />
      ) : query.isError ? (
        <Empty
          title="Catalogue unavailable"
          body="The app could not reach the service catalogue."
          action={<Button title="Retry" variant="outline" onPress={() => void query.refetch()} />}
        />
      ) : filtered.length === 0 ? (
        <Empty
          title={search.trim() ? 'No matching services' : 'No services listed yet'}
          body={
            search.trim()
              ? 'Try another search or clear the field.'
              : 'There are no active services in this category right now.'
          }
        />
      ) : (
        <View style={{ gap: 12 }}>
          {filtered.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => router.push({ pathname: '/service/[id]', params: { id: s.id } })}
            >
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                {s.image ? (
                  <Image
                    source={{ uri: s.image }}
                    style={{ width: '100%', height: 150, backgroundColor: C.canvas }}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={{ padding: 15, gap: 7 }}>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: C.navy }}>{s.name}</Text>
                  <Text style={{ fontSize: 12, color: C.slate, lineHeight: 18 }}>{s.description}</Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Text style={{ color: '#7B5804', fontSize: 12, fontWeight: '800', flex: 1 }}>
                      {fromPriceLabel(s, 'Price after scope review')}
                    </Text>
                    <Text style={{ color: C.muted, fontSize: 11 }}>{s.durationMinutes} min</Text>
                  </View>
                  <Text style={{ color: C.muted, fontSize: 11 }}>
                    {(s.reviewsCount ?? 0) > 0 && s.rating != null
                      ? `★ ${s.rating.toFixed(1)} · ${s.reviewsCount} reviews`
                      : 'New · No reviews yet'}
                  </Text>
                  <Button
                    title="View service"
                    onPress={() => router.push({ pathname: '/service/[id]', params: { id: s.id } })}
                    variant="outline"
                  />
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
      </> : null}
    </Page>
  );
}
