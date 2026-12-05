import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { lookupBooking, type PublicBookingStatus } from '@shared/api';
import type { Booking } from '@shared/types';
import { Link } from '../i18n/navigation';
import { WhoIsComing } from './WhoIsComing';
import { PrimaryButton } from '../components/PrimaryButton';

type Props = {
  booking: Booking;
  serviceName: string;
  whenLabel: string;
  phone: string;
  signedIn: boolean;
  demoPayments: boolean;
  onPayNow: () => void;
};

/** What the customer sees right after sending: calm confirmation first, payment as an option after it. */
export const BookingConfirmation: React.FC<Props> = ({
  booking,
  serviceName,
  whenLabel,
  phone,
  signedIn,
  demoPayments,
  onPayNow,
}) => {
  const t = useTranslations('booking');
  const [copied, setCopied] = useState(false);
  const [payLater, setPayLater] = useState(false);
  const [status, setStatus] = useState<PublicBookingStatus | null | 'failed'>(null);

  // The same lookup the tracking page uses; it tells us whether a requested professional is attached yet.
  useEffect(() => {
    let live = true;
    lookupBooking({ reference: booking.id, phone })
      .then((result) => {
        if (live) setStatus(result.booking);
      })
      .catch(() => {
        if (live) setStatus('failed');
      });
    return () => {
      live = false;
    };
  }, [booking.id, phone]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = () => {
    navigator.clipboard
      ?.writeText(booking.id)
      .then(() => setCopied(true))
      .catch(() => {});
  };

  const trackHref = signedIn ? '/my-account/bookings' : `/booking/${encodeURIComponent(booking.id)}`;

  return (
    <div id="customer-request" className="bg-[#F7F8FA] px-4 py-10 sm:px-6 sm:py-14">
      <section aria-labelledby="booking-sent-title" className="mx-auto max-w-xl">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#D4A853]/20 text-[#102A43]">
          <Check size={22} aria-hidden="true" />
        </span>
        <h1
          id="booking-sent-title"
          className="mt-5 text-2xl font-semibold tracking-tight text-[#102A43] sm:text-3xl"
        >
          {t('confirm.title')}
        </h1>
        <p className="mt-2 text-base leading-7 text-slate-700">
          {t('confirm.lead', { service: serviceName, when: whenLabel })}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">{t('confirm.reference')}</p>
            <p className="font-mono text-base font-semibold tracking-wide text-[#102A43]">{booking.id}</p>
          </div>
          <button
            type="button"
            onClick={copy}
            className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-medium text-[#102A43] transition-colors hover:border-[#102A43]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] motion-reduce:transition-none"
          >
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied ? t('confirm.copied') : t('confirm.copy')}
          </button>
          <span className="sr-only" aria-live="polite">
            {copied ? t('confirm.copied') : ''}
          </span>
        </div>

        <h2 className="mt-8 text-base font-semibold text-[#102A43]">{t('confirm.nextTitle')}</h2>
        <ol className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
          {[t('confirm.next1'), t('confirm.next2', { phone }), t('confirm.next3')].map((line, index) => (
            <li key={index} className="flex gap-3">
              <span aria-hidden="true" className="w-4 shrink-0 font-semibold tabular-nums text-[#8C6A2F]">
                {index + 1}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>

        {status !== null && (
          <div className="mt-8 border-t border-slate-200 pt-6">
            <WhoIsComing
              workers={status === 'failed' ? [] : status.workers}
              status={status === 'failed' ? 'requested' : status.status}
            />
          </div>
        )}

        <div className="mt-8 border-t border-slate-200 pt-6">
          {demoPayments && !payLater ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <PrimaryButton onClick={onPayNow}>{t('confirm.payNow')}</PrimaryButton>
              <button
                type="button"
                onClick={() => setPayLater(true)}
                className="rounded-sm text-sm font-medium text-slate-600 underline underline-offset-4 hover:text-[#102A43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
              >
                {t('confirm.payLater')}
              </button>
            </div>
          ) : (
            <p className="text-sm leading-6 text-slate-600">
              {demoPayments ? t('confirm.payLaterNote') : t('received.paymentByTeam')}
            </p>
          )}
          {/* One main action: "Pay now" while it is offered, otherwise tracking takes the main button. */}
          <Link
            href={trackHref}
            className={
              demoPayments && !payLater
                ? 'mt-5 inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-[#102A43] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]'
                : 'btn-primary mt-5'
            }
          >
            {t('confirm.track')}
          </Link>
        </div>
      </section>
    </div>
  );
};
