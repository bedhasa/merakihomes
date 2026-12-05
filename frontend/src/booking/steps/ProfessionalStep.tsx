import React from 'react';
import { useTranslations } from 'next-intl';
import { Check, LoaderCircle } from 'lucide-react';
import type { EligibleWorker } from '@shared/api';
import { WorkerChoiceCard } from '../WorkerChoiceCard';
import { FieldError, StepHeading, errorId } from './StepHeading';

/** The two choices a customer has. `operations_review` is internal: RequestFlow sends it only as a fallback. */
export type ProfessionalChoice = 'meraki_matched' | 'customer_selected';

type Props = {
  workers: EligibleWorker[];
  workerLoading: boolean;
  workerError: boolean;
  choice: ProfessionalChoice;
  preferredWorkerId: string;
  onChoice: (choice: ProfessionalChoice) => void;
  onChooseWorker: (workerId: string) => void;
  error?: string;
};

/**
 * Step 3: "Choose for me" (the default, nothing else to do) or "I'll pick a professional", which is the
 * only way to see the professionals' trust cards.
 */
export const ProfessionalStep: React.FC<Props> = ({
  workers,
  workerLoading,
  workerError,
  choice,
  preferredWorkerId,
  onChoice,
  onChooseWorker,
  error,
}) => {
  const t = useTranslations('booking');
  const free = workers.filter((worker) => worker.availability === 'available');
  const noneFree = !workerLoading && (workerError || free.length === 0);

  const card = (value: ProfessionalChoice, title: string, body: React.ReactNode, disabled = false) => {
    const selected = choice === value;
    return (
      <label
        className={`relative flex gap-3 rounded-xl border bg-white p-4 transition-colors has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-[#D4A853] has-[input:focus-visible]:ring-offset-2 motion-reduce:transition-none sm:p-5 ${disabled ? 'cursor-not-allowed border-slate-200' : 'cursor-pointer'} ${selected ? 'booking-selected border-[#102A43] ring-1 ring-[#102A43]' : disabled ? '' : 'border-slate-200 hover:border-[#102A43]/40'}`}
      >
        <input
          type="radio"
          name="booking-professional"
          value={value}
          checked={selected}
          disabled={disabled}
          onChange={() => onChoice(value)}
          className="sr-only"
        />
        <span
          aria-hidden="true"
          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? 'booking-check border-[#102A43] bg-[#102A43] text-white' : 'border-slate-300 text-transparent'}`}
        >
          <Check size={12} />
        </span>
        <span className="min-w-0">
          <span className={`block text-base font-semibold ${disabled ? 'text-slate-500' : 'text-[#102A43]'}`}>{title}</span>
          <span className="mt-1 block text-sm leading-6 text-slate-700">{body}</span>
        </span>
      </label>
    );
  };

  return (
    <div>
      <StepHeading>{t('steps.professional')}</StepHeading>
      <fieldset className="mt-4">
        <legend className="sr-only">{t('worker.legend')}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {card('meraki_matched', t('worker.matchTitle'), t('worker.matchBody'))}
          {card(
            'customer_selected',
            t('worker.pickTitle'),
            noneFree ? (workerError ? t('worker.listUnavailable') : t('worker.noneFree')) : t('worker.pickBody'),
            noneFree,
          )}
        </div>
      </fieldset>

      {choice === 'customer_selected' && (
        <section aria-label={t('worker.listLabel')} data-field="worker" aria-describedby={errorId('worker')} className="mt-6">
          <FieldError field="worker" message={error} className="mb-3" />
          {workerLoading ? (
            <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
              <LoaderCircle size={16} className="animate-spin text-[#8C6A2F] motion-reduce:animate-none" aria-hidden="true" />
              {t('worker.checking')}
            </p>
          ) : (
            <div className="space-y-3">
              {free.map((worker) => (
                <WorkerChoiceCard
                  key={worker.id}
                  worker={worker}
                  selected={preferredWorkerId === worker.id}
                  onSelect={() => onChooseWorker(worker.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
