import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { TrustCardLabels } from '@shared/workers/WorkerTrustCard';
import { useFormatters } from '../i18n/useFormatters';

/** Labels for the shared trust card, from `booking.worker.*` in the active locale. */
export function useTrustLabels(): TrustCardLabels {
  const t = useTranslations('booking.worker');
  const { locale, formatNumber, formatDate } = useFormatters();
  return useMemo(
    () => ({
      faydaVerified: t('badgeFayda'),
      policeClearance: t('badgePolice'),
      guarantor: t('badgeGuarantor'),
      medical: t('badgeMedical'),
      yearsExperience: (count) => t('years', { count }),
      languages: {
        am: t('languages.am'),
        om: t('languages.om'),
        ti: t('languages.ti'),
        en: t('languages.en'),
      },
      noReviews: t('noReviews'),
      rating: (rating, reviewCount) => t('rating', { rating, count: formatNumber(reviewCount) }),
      jobsCompleted: (count) => t('jobs', { count }),
      memberSince: (iso) => t('memberSince', { date: formatDate(iso, { month: 'long', year: 'numeric' }) }),
      liveArrangement: {
        live_in: t('arrangement.live_in'),
        live_out: t('arrangement.live_out'),
        either: t('arrangement.either'),
      },
      workSchedule: {
        full_time: t('schedule.full_time'),
        part_time: t('schedule.part_time'),
        either: t('schedule.either'),
      },
    }),
    // formatNumber/formatDate are rebuilt every render but only depend on `locale`.
    [t, locale],
  );
}
