import React, { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ApiError, lookupBooking, PublicBookingPhoneResult, PublicBookingStatus, PublicBookingLookup } from '@shared/api';
import { useApiErrorMessage } from './useApiErrorMessage';
import { translateDynamic } from './translateDynamic';
import { useFormatters } from '../i18n/useFormatters';
import { isActiveBooking, visibleWorkers, WhoIsComing } from './WhoIsComing';
import { CalendarDays, CircleAlert, Clock3, Hash, Phone, X } from 'lucide-react';
import { PrimaryButton } from '../components/PrimaryButton';

const TrackingCard: React.FC<{
  booking: PublicBookingPhoneResult;
  onViewDetails: () => void;
}> = ({ booking, onViewDetails }) => {
  const t = useTranslations('booking');
  const { formatDateTime } = useFormatters();
  const statusLabel = translateDynamic(t, `status.${booking.status}`, booking.status);
  return (
    <article className="rounded-2xl border border-[#e9e4da] bg-white p-5 shadow-sm transition hover:border-[#D4A853]/70 hover:shadow-md dark:border-slate-700 dark:bg-[#14283b] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">{booking.reference}</p>
          <h2 className="mt-2 text-lg font-bold text-[#102A43] dark:text-white">{booking.serviceName}</h2>
        </div>
        <span className="rounded-full bg-[#D4A853]/15 px-3 py-1.5 text-xs font-bold text-[#76571F] dark:text-[#edca7d]">{statusLabel}</span>
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <CalendarDays size={15} className="shrink-0 text-[#80601f] dark:text-[#edca7d]" />
        {formatDateTime(booking.requestedStart)}
      </p>
      <button type="button" onClick={onViewDetails} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#102A43] px-4 text-sm font-semibold text-white transition hover:bg-[#173b5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43] dark:hover:bg-[#e3bd70]">
        {t('track.viewDetails')}
      </button>
    </article>
  );
};

const BookingDetailsModal: React.FC<{
  summary: PublicBookingPhoneResult;
  booking: PublicBookingStatus | null;
  busy: boolean;
  error: string;
  onClose: () => void;
}> = ({ summary, booking, busy, error, onClose }) => {
  const t = useTranslations('booking');
  const { formatDateTime, formatMoney } = useFormatters();
  const status = booking?.status ?? summary.status;
  const statusLabel = translateDynamic(t, `status.${status}`, status);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  const details = [
    { label: t('track.packageLabel'), value: booking?.packageName || t('summary.toBeConfirmed') },
    { label: t('track.addressLabel'), value: [booking?.address, booking?.neighborhood, booking?.nearbyLandmark].filter(Boolean).join(', ') || '—' },
    ...(booking?.totalAmount !== undefined ? [{ label: t('track.totalLabel'), value: formatMoney(booking.totalAmount, booking.currency || 'ETB') }] : []),
    ...(booking?.amountPaid !== undefined ? [{ label: t('track.paidLabel'), value: formatMoney(booking.amountPaid, booking.currency || 'ETB') }] : []),
    ...(booking?.remainingBalance !== undefined ? [{ label: t('track.balanceLabel'), value: formatMoney(booking.remainingBalance, booking.currency || 'ETB') }] : []),
    ...(booking?.paymentStatus ? [{ label: t('track.payment'), value: translateDynamic(t, `payStatus.${booking.paymentStatus}`, booking.paymentStatus.replaceAll('_', ' ')) }] : []),
  ];

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#061427]/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="tracking-detail-title" className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[1.75rem] border border-[#e9e4da] bg-[#FBF9F4] p-5 text-[#102A43] shadow-2xl dark:border-slate-700 dark:bg-[#102337] dark:text-white sm:max-w-xl sm:rounded-[1.75rem] sm:p-7">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#80601f] dark:text-[#edca7d]">{t('track.detailsEyebrow')}</p>
            <h2 id="tracking-detail-title" className="mt-2 text-xl font-bold">{summary.serviceName}</h2>
            <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">{summary.reference}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('track.closeDetails')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:border-slate-600 dark:bg-[#14283b] dark:text-slate-200 dark:hover:bg-white/10"><X size={18}/></button>
        </header>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 dark:bg-[#14283b]">
          <span className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><CalendarDays size={16} className="text-[#80601f] dark:text-[#edca7d]"/>{formatDateTime(summary.requestedStart)}</span>
          <span className="rounded-full bg-[#D4A853]/15 px-3 py-1.5 text-xs font-bold text-[#76571F] dark:text-[#edca7d]">{statusLabel}</span>
        </div>
        {busy && <p role="status" className="mt-5 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><Clock3 size={16} className="animate-pulse text-[#80601f] dark:text-[#edca7d]"/>{t('track.loadingDetails')}</p>}
        {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"><CircleAlert size={17} className="mt-0.5 shrink-0"/>{error}</p>}
        {!busy && booking && <>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            {details.map((detail) => <div key={detail.label} className="min-w-0 rounded-xl border border-[#e9e4da] bg-white p-4 dark:border-slate-700 dark:bg-[#14283b]"><dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{detail.label}</dt><dd className="mt-1 break-words text-sm font-semibold text-[#102A43] dark:text-white">{detail.value}</dd></div>)}
          </dl>
          {(isActiveBooking(booking.status) || visibleWorkers(booking.workers, booking.status).length > 0) && <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-700"><WhoIsComing workers={booking.workers} status={booking.status}/></div>}
          {booking.status === 'pending' && <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-slate-300">{t('track.pendingNote')}</p>}
        </>}
        <button type="button" onClick={onClose} className="mt-6 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102A43] transition hover:bg-slate-50 dark:border-slate-600 dark:bg-[#14283b] dark:text-white dark:hover:bg-white/10">{t('track.closeDetails')}</button>
      </section>
    </div>
  );
};

/** Guest booking lookup. Customers can search with one identifier at a time. */
export const RequestStatusLookup: React.FC<{ initialReference?: string }> = ({ initialReference = '' }) => {
  const t = useTranslations('booking');
  const errorMessage = useApiErrorMessage();
  const [mode, setMode] = useState<'reference' | 'phone'>('reference');
  const [reference, setReference] = useState(initialReference);
  const [phone, setPhone] = useState('');
  const [results, setResults] = useState<PublicBookingLookup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [detailSummary, setDetailSummary] = useState<PublicBookingPhoneResult | null>(null);
  const [detail, setDetail] = useState<PublicBookingStatus | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailError, setDetailError] = useState('');

  const changeMode = (nextMode: 'reference' | 'phone') => {
    setMode(nextMode);
    setResults(null);
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResults(null);
    try {
      setResults(mode === 'reference'
        ? await lookupBooking({ mode: 'reference', reference })
        : await lookupBooking({ mode: 'phone', phone }));
    } catch (err) {
      setError(errorMessage(err instanceof ApiError ? err : null, t('track.error')));
    } finally {
      setBusy(false);
    }
  };

  const openDetails = async (summary: PublicBookingPhoneResult, fullBooking?: PublicBookingStatus) => {
    setDetailSummary(summary);
    setDetailError('');
    setDetail(fullBooking || null);
    if (fullBooking) {
      setDetailBusy(false);
      return;
    }
    setDetailBusy(true);
    try {
      const response = await lookupBooking({ mode: 'reference', reference: summary.reference });
      setDetail(response.booking);
    } catch (err) {
      setDetailError(errorMessage(err instanceof ApiError ? err : null, t('track.error')));
    } finally {
      setDetailBusy(false);
    }
  };

  const closeDetails = useCallback(() => {
    setDetailSummary(null);
    setDetail(null);
    setDetailError('');
  }, []);

  const fieldClass = 'mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-[15px] text-[#102A43] outline-none transition focus:border-[#102A43] focus:ring-2 focus:ring-[#D4A853]/40 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white';
  const referenceResult = results?.mode === 'reference' ? results.booking : null;
  const resultBookings: PublicBookingPhoneResult[] = results?.mode === 'phone' ? results.bookings : referenceResult ? [referenceResult] : [];

  return (
    <main className="min-h-[75vh] bg-[#FBF9F4] px-4 py-8 text-[#102A43] transition-colors dark:bg-[#0b1724] dark:text-white sm:px-6 sm:py-12">
      <section className="mx-auto max-w-5xl">
        <div className="rounded-[2rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-8">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-[#80601f] dark:text-[#edca7d]"><span className="h-0.5 w-8 bg-[#D4A853]"/>{t('track.eyebrow')}</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#102A43] dark:text-white sm:text-4xl">{t('track.title')}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">{t('track.intro')}</p>

          <form onSubmit={submit} className="mt-7 rounded-2xl bg-[#FBF9F4] p-4 dark:bg-[#0b1724] sm:p-5">
            <div className="grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800" role="group" aria-label={t('track.lookupMethod')}>
              <button type="button" aria-pressed={mode === 'reference'} onClick={() => changeMode('reference')} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${mode === 'reference' ? 'bg-white text-[#102A43] shadow-sm dark:bg-[#1b354c] dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}><Hash size={16}/>{t('track.byReference')}</button>
              <button type="button" aria-pressed={mode === 'phone'} onClick={() => changeMode('phone')} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${mode === 'phone' ? 'bg-white text-[#102A43] shadow-sm dark:bg-[#1b354c] dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}><Phone size={16}/>{t('track.byPhone')}</button>
            </div>
            <label className="mt-5 block text-sm font-semibold text-[#334155] dark:text-slate-200">
              {mode === 'reference' ? t('track.referenceLabel') : t('track.phoneLabel')}
              <input required value={mode === 'reference' ? reference : phone} onChange={(event) => mode === 'reference' ? setReference(event.target.value) : setPhone(event.target.value)} type={mode === 'reference' ? 'text' : 'tel'} autoComplete={mode === 'reference' ? 'off' : 'tel'} autoCapitalize={mode === 'reference' ? 'characters' : 'none'} placeholder={mode === 'reference' ? t('track.referencePlaceholder') : t('track.phonePlaceholder')} className={fieldClass}/>
            </label>
            <div className="mt-4"><PrimaryButton type="submit" loading={busy} loadingLabel={t('track.checking')}>{t('track.find')}</PrimaryButton></div>
          </form>

          {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"><CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true"/><span>{error}</span></p>}
          {results && <section className="mt-7" aria-live="polite"><div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#80601f] dark:text-[#edca7d]">{t('track.resultsEyebrow')}</p><h2 className="mt-1 text-xl font-bold">{t('track.resultsTitle')}</h2></div><span className="rounded-full bg-[#D4A853]/15 px-3 py-1 text-xs font-bold text-[#76571F] dark:text-[#edca7d]">{resultBookings.length}</span></div><div className="grid gap-3 md:grid-cols-2">{resultBookings.map((booking) => <TrackingCard key={booking.reference} booking={booking} onViewDetails={() => void openDetails(booking, referenceResult || undefined)}/>)}</div></section>}
        </div>
      </section>
      {detailSummary && <BookingDetailsModal summary={detailSummary} booking={detail} busy={detailBusy} error={detailError} onClose={closeDetails}/>}
    </main>
  );
};
