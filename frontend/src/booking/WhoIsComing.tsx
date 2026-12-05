import React from 'react';
import { useTranslations } from 'next-intl';
import type { BookingWorker } from '@shared/api';
import { WorkerTrustCard } from '@shared/workers/WorkerTrustCard';
import { useTrustLabels } from './useTrustLabels';

const CLOSED_STATUSES = ['completed', 'cancelled'];

/** True while a booking can still get a professional assigned or visit the home. */
export const isActiveBooking = (status: string) => !CLOSED_STATUSES.includes(status);

/**
 * "Who's coming" for a booking: a trust card per worker. `preferred` means the client asked for
 * that person and operations has not confirmed yet. With no workers on an active booking we say
 * we'll show who is coming once someone is assigned.
 */
export const WhoIsComing: React.FC<{ workers?: BookingWorker[]; status: string }> = ({ workers, status }) => {
  const t = useTranslations('booking.worker');
  const labels = useTrustLabels();
  const list = workers ?? [];
  if (list.length === 0 && !isActiveBooking(status)) return null;
  return (
    <section aria-label={t('whoIsComing')} className="w-full">
      <h3 className="text-sm font-semibold text-[#102A43]">{t('whoIsComing')}</h3>
      {list.length === 0 ? (
        <p className="mt-2 text-sm leading-6 text-slate-600">{t('assignedSoon')}</p>
      ) : (
        <ul className="mt-2 grid gap-3 sm:grid-cols-2">
          {list.map((worker) => (
            <li key={worker.workerId}>
              <WorkerTrustCard
                worker={{
                  ...worker.trust,
                  name: worker.name,
                  photoUrl: worker.photoUrl || null,
                  rating: worker.rating,
                  reviewCount: worker.reviewCount,
                }}
                labels={labels}
                action={
                  worker.status === 'preferred' ? (
                    <p className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {t('requested')}
                    </p>
                  ) : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
