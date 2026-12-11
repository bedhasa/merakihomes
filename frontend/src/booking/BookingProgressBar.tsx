import React from 'react';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { BOOKING_STEPS, type BookingStep } from './request';

interface BookingProgressBarProps {
  currentStep: number;
  /** Called with a completed step when the customer wants to go back to it. */
  onStepClick?: (step: BookingStep) => void;
}

/** The one progress indicator in the booking flow: four labelled segments. Completed steps are links back. */
export const BookingProgressBar: React.FC<BookingProgressBarProps> = ({ currentStep, onStepClick }) => {
  const t = useTranslations('booking');
  const displayStep = Math.max(1, Math.min(currentStep, BOOKING_STEPS.length));

  return (
    <nav aria-label={t('progressAria')}>
      <ol className="grid grid-cols-4 gap-2 sm:gap-3">
        {BOOKING_STEPS.map((key, index) => {
          const num = (index + 1) as BookingStep;
          const completed = displayStep > num;
          const active = displayStep === num;
          const content = (
            <>
              <span
                aria-hidden="true"
                className={`block h-1 rounded-full transition-colors duration-200 motion-reduce:transition-none ${completed ? 'booking-step-done bg-[#102A43] dark:bg-[#D4A853]' : active ? 'bg-[#D4A853]' : 'booking-step-todo bg-slate-200 dark:bg-slate-700'}`}
              />
              <span
                className={`mt-2 flex items-start gap-1.5 text-xs leading-tight sm:text-sm ${active ? 'font-semibold text-[#102A43] dark:text-white' : completed ? 'font-medium text-slate-700 dark:text-slate-200' : 'text-slate-500 dark:text-slate-400'}`}
              >
                <span aria-hidden="true" className="hidden shrink-0 tabular-nums sm:inline">
                  {completed ? <Check size={14} className="mt-0.5" /> : num}
                </span>
                <span>{t(`steps.${key}`)}</span>
                {completed && <span className="sr-only">{t('completed')}</span>}
              </span>
            </>
          );
          return (
            <li key={key} aria-current={active ? 'step' : undefined} className="min-w-0">
              {completed && onStepClick ? (
                <button
                  type="button"
                  onClick={() => onStepClick(num)}
                  className="group block w-full rounded-sm pb-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-4"
                >
                  {content}
                </button>
              ) : (
                <div className="pb-1">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
