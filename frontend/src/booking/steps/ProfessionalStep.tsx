import React from 'react';
import { useTranslations } from 'next-intl';
import { CalendarClock, Check, LoaderCircle, UserX } from 'lucide-react';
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
  /** Back to the date and time, when nobody is free at the chosen one. */
  onTryAnotherTime: () => void;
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
  onTryAnotherTime,
  error,
}) => {
  const t = useTranslations('booking');
  const free = workers.filter((worker) => worker.availability === 'available');
  const noneFree = !workerLoading && (workerError || free.length === 0);

  const card = (value: ProfessionalChoice, title: string, body: React.ReactNode) => {
    const selected = choice === value;
    return (
      <label
        className={`relative flex cursor-pointer gap-3 rounded-2xl border bg-white p-4 shadow-sm transition-colors has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-[#D4A853] has-[input:focus-visible]:ring-offset-2 motion-reduce:transition-none dark:bg-[#14283b] sm:p-5 ${selected ? 'booking-selected border-[#D4A853] ring-2 ring-[#D4A853]/25' : 'border-[#e9e4da] hover:border-[#D4A853]/70 dark:border-slate-700'}`}
      >
        <input
          type="radio"
          name="booking-professional"
          value={value}
          checked={selected}
          onChange={() => onChoice(value)}
          className="sr-only"
        />
        <span
          aria-hidden="true"
          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? 'booking-check border-[#102A43] bg-[#102A43] text-white dark:border-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]' : 'border-slate-300 text-transparent dark:border-slate-500'}`}
        >
          <Check size={12} />
        </span>
        <span className="min-w-0">
          <span className="block text-base font-semibold text-[#102A43] dark:text-white">{title}</span>
          <span className="mt-1 block text-sm leading-6 text-slate-700 dark:text-slate-300">{body}</span>
        </span>
      </label>
    );
  };

  /**
   * "I'll pick a professional" when there is nobody to pick: plainly unavailable (no fill, dashed edge, no
   * check circle, nothing that reacts to a hover), with a way to go back and choose another time.
   */
  const unavailablePick = (
    <div className="flex gap-3 rounded-2xl border border-dashed border-slate-300 p-4 dark:border-slate-600 sm:p-5">
      <input
        id="booking-pro-pick"
        type="radio"
        name="booking-professional"
        value="customer_selected"
        checked={false}
        disabled
        aria-describedby="booking-pro-pick-why"
        className="sr-only"
      />
      <UserX size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" />
      <div className="min-w-0">
        <label htmlFor="booking-pro-pick" className="block text-base font-semibold text-slate-500">
          {t('worker.pickTitle')}
        </label>
        <p id="booking-pro-pick-why" className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
          {workerError ? t('worker.listUnavailable') : t('worker.noneFree')}
        </p>
        {!workerError && (
          <button
            type="button"
            onClick={onTryAnotherTime}
            className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-[#102A43] underline decoration-[#D4A853] decoration-2 underline-offset-4 hover:decoration-[#102A43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-[#edca7d]"
          >
            <CalendarClock size={16} aria-hidden="true" />
            {t('worker.tryAnotherTime')}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div>
      <StepHeading>{t('steps.professional')}</StepHeading>
      <fieldset className="mt-4">
        <legend className="sr-only">{t('worker.legend')}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {card('meraki_matched', t('worker.matchTitle'), t('worker.matchBody'))}
          {noneFree ? unavailablePick : card('customer_selected', t('worker.pickTitle'), t('worker.pickBody'))}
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
