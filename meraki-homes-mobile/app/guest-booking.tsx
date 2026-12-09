import React, { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { api, ApiError, postJson } from '../src/lib/api';
import { Button, C, Card, Chip, ErrorBanner, Field, Page, Title } from '../src/components/ui';

const schema = z.object({ reference: z.string().trim(), phone: z.string().trim() }).superRefine((value, ctx) => {
  const hasReference = Boolean(value.reference);
  const hasPhone = Boolean(value.phone);
  if (hasReference === hasPhone) {
    ctx.addIssue({
      code: 'custom',
      path: [hasPhone ? 'phone' : 'reference'],
      message: hasPhone ? 'Use either the reference or phone number.' : 'Enter a reference or phone number.',
    });
  } else if (hasReference && !/^MRK-[A-Z0-9]{12}$/i.test(value.reference)) {
    ctx.addIssue({ code: 'custom', path: ['reference'], message: 'Enter the reference shown after booking.' });
  } else if (hasPhone && (value.phone.replace(/\D/g, '').length < 7 || value.phone.replace(/\D/g, '').length > 15)) {
    ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Enter a valid phone number.' });
  }
});
type Values = z.infer<typeof schema>;
type LookupBooking = {
  reference: string;
  status: string;
  serviceName: string;
  requestedStart: string;
  createdAt: string;
  totalAmount?: number | string | null;
  currency?: string;
  amountPaid?: number | string;
  remainingBalance?: number | string;
  packageName?: string | null;
  address?: string;
  neighborhood?: string;
  nearbyLandmark?: string;
};
type Result = { mode?: 'reference' | 'phone'; booking?: LookupBooking; bookings?: LookupBooking[] };

export default function GuestBookingScreen() {
  const params = useLocalSearchParams<{ reference?: string; phone?: string }>();
  const [mode, setMode] = useState<'reference' | 'phone'>(params.phone ? 'phone' : 'reference');
  const [results, setResults] = useState<LookupBooking[]>([]);
  const [error, setError] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { reference: params.reference || '', phone: '' },
  });

  const lookup = useCallback(async (values: Values) => {
    setError('');
    setResults([]);
    setLookupBusy(true);
    const reference = values.reference.trim().toUpperCase();
    const phone = values.phone.trim();
    const lookupMode = reference ? 'reference' : 'phone';
    try {
      const data = await api<Result>(
        '/bookings/lookup',
        postJson(lookupMode === 'reference' ? { mode: lookupMode, reference } : { mode: lookupMode, phone }),
        false,
      );
      const found = data.booking ? [data.booking] : data.bookings || [];
      if (found.length) setResults(found);
      else setError('No booking matched. Check the information and try again.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not find that request. Try again.');
    } finally {
      setLookupBusy(false);
    }
  }, []);

  useEffect(() => {
    if (params.reference) {
      setMode('reference');
      reset({ reference: params.reference.toUpperCase(), phone: '' });
      void lookup({ reference: params.reference, phone: '' });
    } else if (params.phone) {
      setMode('phone');
      reset({ reference: '', phone: params.phone });
      void lookup({ reference: '', phone: params.phone });
    }
  }, [params.reference, params.phone, reset, lookup]);

  const submit = handleSubmit(lookup);
  const switchMode = (next: 'reference' | 'phone') => {
    setMode(next);
    setResults([]);
    setError('');
    clearErrors();
    reset({ reference: '', phone: '' });
  };

  return (
    <Page>
      <Title subtitle="Track a request with either its reference or the phone number used to book.">
        Track a booking
      </Title>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip title="Reference number" active={mode === 'reference'} onPress={() => switchMode('reference')} />
        <Chip title="Phone number" active={mode === 'phone'} onPress={() => switchMode('phone')} />
      </View>
      {error ? <ErrorBanner message={error} /> : null}
      <Card>
        {mode === 'reference' ? (
          <Controller
            control={control}
            name="reference"
            render={({ field: f }) => (
              <Field
                label="Booking reference"
                value={f.value}
                onChangeText={(value) => f.onChange(value.toUpperCase())}
                autoCapitalize="characters"
                placeholder="MRK-XXXXXXXXXXXX"
                error={errors.reference?.message}
              />
            )}
          />
        ) : (
          <Controller
            control={control}
            name="phone"
            render={({ field: f }) => (
              <Field
                label="Phone number used when booking"
                value={f.value}
                onChangeText={f.onChange}
                keyboardType="phone-pad"
                placeholder="+251…"
                error={errors.phone?.message}
              />
            )}
          />
        )}
        <Button title="Find booking" onPress={submit} loading={isSubmitting || lookupBusy} />
      </Card>
      {results.map((booking) => (
        <Card key={booking.reference}>
          <Text style={{ fontSize: 10, color: C.muted, fontWeight: '800' }}>{booking.reference}</Text>
          <Text style={{ fontSize: 16, color: C.navy, fontWeight: '900' }}>{booking.serviceName}</Text>
          {booking.packageName ? <Text style={{ fontSize: 12, color: C.slate }}>Package · {booking.packageName}</Text> : null}
          <Text style={{ fontSize: 12, color: C.slate }}>Status · {booking.status.replaceAll('_', ' ')}</Text>
          <Text style={{ fontSize: 12, color: C.slate }}>
            Preferred visit · {new Date(booking.requestedStart).toLocaleString()}
          </Text>
          {booking.currency ? (
            <>
              <Text style={{ fontSize: 12, color: C.slate }}>
                Estimate · {booking.totalAmount == null ? 'Quote after review' : `${Number(booking.totalAmount).toLocaleString()} ${booking.currency}`}
              </Text>
              <Text style={{ fontSize: 12, color: C.slate }}>
                Paid · {Number(booking.amountPaid || 0).toLocaleString()} {booking.currency} · Remaining · {Number(booking.remainingBalance || 0).toLocaleString()} {booking.currency}
              </Text>
            </>
          ) : null}
          {booking.address || booking.neighborhood || booking.nearbyLandmark ? (
            <Text style={{ fontSize: 12, color: C.slate }}>
              Service location · {[booking.address, booking.neighborhood, booking.nearbyLandmark].filter(Boolean).join(', ')}
            </Text>
          ) : null}
          <Text style={{ fontSize: 11, color: C.muted, lineHeight: 17 }}>
            This guest view shows request status and payment summary. Sign in to view full booking history and service updates.
          </Text>
        </Card>
      ))}
    </Page>
  );
}
