import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Text, View } from 'react-native';
import { api, ApiError, postJson } from '../src/lib/api';
import { useAuth } from '../src/context/AuthContext';
import { Button, C, Card, ErrorBanner, Field, Page, Title } from '../src/components/ui';

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  email: z.union([z.literal(''), z.email()]).optional(),
  message: z.string().trim().min(5, 'Please write at least 5 characters.').max(3000),
});
type Values = z.infer<typeof schema>;
export default function ContactScreen() {
  const { customer } = useAuth();
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: customer?.name || '', email: customer?.email || '', phone: '', message: '' },
  });
  const submit = handleSubmit(async (value) => {
    setError('');
    try {
      await api('/contact', postJson(value), false);
      setSent(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not send the message.');
    }
  });
  return (
    <Page>
      <Title subtitle="Messages are sent to the Meraki Services support inbox.">Contact & support</Title>
      {sent ? (
        <Card>
          <Text style={{ fontSize: 17, color: C.navy, fontWeight: '900' }}>Message received</Text>
          <Text style={{ fontSize: 12, color: C.slate, lineHeight: 19 }}>
            Your contact request was recorded. A team member can follow up using the details you provided.
          </Text>
        </Card>
      ) : (
        <Card>
          <ErrorBanner message={error} />
          <Controller
            control={control}
            name="name"
            render={({ field: f }) => (
              <Field
                label="Your name"
                value={f.value}
                onChangeText={f.onChange}
                error={errors.name?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="phone"
            render={({ field: f }) => (
              <Field
                label="Phone number"
                value={f.value}
                onChangeText={f.onChange}
                keyboardType="phone-pad"
                error={errors.phone?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="email"
            render={({ field: f }) => (
              <Field
                label="Email (optional)"
                value={f.value || ''}
                onChangeText={f.onChange}
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="message"
            render={({ field: f }) => (
              <Field
                label="How can we help?"
                value={f.value}
                onChangeText={f.onChange}
                multiline
                maxLength={3000}
                error={errors.message?.message}
              />
            )}
          />
          <Button title="Send to support" onPress={submit} loading={isSubmitting} />
        </Card>
      )}
    </Page>
  );
}
