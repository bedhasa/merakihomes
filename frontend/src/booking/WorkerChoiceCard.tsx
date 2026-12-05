import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { EligibleWorker } from '@shared/api';
import { WorkerTrustCard } from '@shared/workers/WorkerTrustCard';
import { WorkerProfilePanel } from './WorkerProfilePanel';
import { useTrustLabels } from './useTrustLabels';
import { useFormatters } from '../i18n/useFormatters';

type Props = {
  worker: EligibleWorker;
  selected: boolean;
  onSelect: () => void;
};

/** One bookable worker in the booking step: compact trust card, availability, choose button and profile link. */
export const WorkerChoiceCard: React.FC<Props> = ({ worker, selected, onSelect }) => {
  const t = useTranslations('booking');
  const labels = useTrustLabels();
  const { formatNumber } = useFormatters();
  const [profileOpen, setProfileOpen] = useState(false);
  const available = worker.availability === 'available';
  const availabilityLabel = available
    ? t('worker.available')
    : worker.availability === 'busy'
      ? t('worker.busy')
      : t('worker.needsConfirmation');
  const availabilityColor = available
    ? 'text-emerald-800'
    : worker.availability === 'busy'
      ? 'text-red-700'
      : 'text-amber-800';

  return (
    <div>
      <div
        className={`rounded-2xl transition ${selected ? 'ring-2 ring-[#D4A853] ring-offset-2 ring-offset-[#F7F8FA]' : ''}`}
      >
        <WorkerTrustCard
          worker={worker}
          labels={labels}
          action={
            <div className="space-y-3">
              <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold">
                <span className={availabilityColor}>{availabilityLabel}</span>
                {worker.isDemo && <span className="font-medium text-slate-500">· {t('worker.demo')}</span>}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!available}
                  aria-pressed={selected}
                  onClick={onSelect}
                  className={`inline-flex min-h-11 items-center justify-center rounded-md border px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${selected ? 'border-[#102A43] bg-[#102A43] text-white' : 'border-slate-300 bg-white text-[#102A43] hover:border-[#D4A853]'}`}
                >
                  {selected ? t('worker.chosen') : t('worker.choose', { name: worker.name })}
                </button>
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-[#8C6A2F] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
                >
                  {t('worker.viewProfile')}
                </button>
              </div>
            </div>
          }
        />
      </div>
      <details className="px-1 pt-2 text-xs text-slate-500">
        <summary className="cursor-pointer font-medium text-[#8C6A2F]">{t('worker.details')}</summary>
        <span className="mt-2 block leading-5">
          {[
            worker.skills.join(', '),
            worker.serviceArea,
            worker.distanceKm === null
              ? t('worker.distanceUnavailable')
              : t('worker.distanceKm', { km: formatNumber(worker.distanceKm, { maximumFractionDigits: 1 }) }),
            worker.baseRate === null
              ? t('worker.rateNotConfigured')
              : t('worker.rate', {
                  amount: formatNumber(worker.baseRate),
                  currency: worker.rateCurrency ?? '',
                }),
          ].join(' · ')}
        </span>
      </details>
      <WorkerProfilePanel
        workerId={worker.id}
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onChoose={available ? onSelect : undefined}
        chosen={selected}
      />
    </div>
  );
};
