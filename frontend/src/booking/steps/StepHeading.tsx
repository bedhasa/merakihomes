import React from 'react';
import { CircleAlert } from 'lucide-react';

/** The page heading for the current step. RequestFlow moves focus here when the step changes. */
export const StepHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h1
    id="booking-step-title"
    tabIndex={-1}
    className="meraki-heading text-2xl tracking-tight text-[#102A43] focus:outline-none dark:text-white sm:text-3xl"
  >
    {children}
  </h1>
);

export const fieldClass =
  'mt-1.5 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-[15px] font-normal text-slate-800 outline-none transition-colors placeholder:text-slate-500 focus:border-[#102A43] focus:ring-2 focus:ring-[#D4A853]/50 aria-[invalid=true]:border-red-600 aria-[invalid=true]:focus:ring-red-600/25 motion-reduce:transition-none dark:border-slate-600 dark:bg-[#0b1724] dark:text-white dark:placeholder:text-slate-400';

export const labelClass = 'block text-sm font-medium text-[#334155] dark:text-slate-200';

/** The id of a field's error message, for `aria-describedby`. */
export const errorId = (field: string) => `booking-error-${field.replace(/[^\w-]/g, '-')}`;

/**
 * A field's error message. The element is always there, so a message that appears is announced
 * politely; it is empty until the customer has left the field or pressed Continue.
 */
export const FieldError: React.FC<{ field: string; message?: string; className?: string }> = ({
  field,
  message,
  className = '',
}) => (
  <p
    id={errorId(field)}
    aria-live="polite"
    className={message ? `mt-1.5 flex items-start gap-1.5 text-sm leading-5 text-red-700 ${className}` : 'sr-only'}
  >
    {message ? (
      <>
        <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </>
    ) : null}
  </p>
);
