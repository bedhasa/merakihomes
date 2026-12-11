import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CustomerAccount } from '@shared/api';
import type { BookingStep } from '../request';
import { emailError, isValidContact } from '../validation';
import { FieldError, StepHeading, errorId, fieldClass, labelClass } from './StepHeading';

export type ReviewRow = {
  key: string;
  label: string;
  value: React.ReactNode;
  /** The step that owns this row; omitted for rows the customer cannot change here. */
  editStep?: BookingStep;
};

type Props = {
  account: CustomerAccount | null;
  name: string;
  onName: (value: string) => void;
  phone: string;
  onPhone: (value: string) => void;
  email: string;
  onEmail: (value: string) => void;
  /** Open the contact fields, e.g. after a failed send. */
  forceContactFields: boolean;
  rows: ReviewRow[];
  onEdit: (step: BookingStep) => void;
  showNotes: boolean;
  notes: string;
  onNotes: (value: string) => void;
  /** Translated messages keyed by field: name, phone, email. */
  errors: Record<string, string | undefined>;
  onBlur: (field: 'name' | 'phone' | 'email') => void;
};

/** "Abebe B." from the account's first and last name. */
const shortName = (account: CustomerAccount, fallback: string) => {
  const first = account.firstName.trim();
  const last = account.lastName.trim();
  if (!first) return fallback;
  return last ? `${first} ${Array.from(last)[0]}.` : first;
};

/** Step 4: contact details first, then the summary with Edit links, then anything else for the team. */
export const ReviewStep: React.FC<Props> = ({
  account,
  name,
  onName,
  phone,
  onPhone,
  email,
  onEmail,
  forceContactFields,
  rows,
  onEdit,
  showNotes,
  notes,
  onNotes,
  errors,
  onBlur,
}) => {
  const t = useTranslations('booking');
  // A signed-in customer whose saved details are complete sees one line; "Change" reveals the fields.
  const [editingContact, setEditingContact] = useState(false);
  const compact =
    Boolean(account) && isValidContact(name, phone) && !emailError(email) && !editingContact && !forceContactFields;

  return (
    <div>
      <StepHeading>{t('steps.reviewSend')}</StepHeading>

      <section aria-labelledby="booking-contact-title" className="mt-6">
        <h2 id="booking-contact-title" className="text-lg font-semibold text-[#102A43] dark:text-white">
          {t('review.contactTitle')}
        </h2>
        {compact ? (
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-slate-700 dark:text-slate-300">
            <span>
              {t.rich('review.bookingAs', {
                name: account ? shortName(account, name) : name,
                phone,
                b: (chunks) => <strong className="font-semibold text-[#102A43] dark:text-white">{chunks}</strong>,
              })}
            </span>
            <button
              type="button"
              onClick={() => setEditingContact(true)}
              className="rounded-sm font-semibold text-[#8C6A2F] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
            >
              {t('review.change')}
            </button>
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="booking-name" className={labelClass}>
                {t('form.name')} <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <input
                id="booking-name"
                data-field="name"
                autoComplete="name"
                value={name}
                maxLength={120}
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errorId('name')}
                onChange={(e) => onName(e.target.value)}
                onBlur={() => onBlur('name')}
                className={fieldClass}
              />
              <FieldError field="name" message={errors.name} />
            </div>
            <div>
              <label htmlFor="booking-phone" className={labelClass}>
                {t('form.phone')} <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <input
                id="booking-phone"
                data-field="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                maxLength={40}
                aria-required="true"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errorId('phone')}
                onChange={(e) => onPhone(e.target.value)}
                onBlur={() => onBlur('phone')}
                placeholder={t('form.phonePlaceholder')}
                className={fieldClass}
              />
              <FieldError field="phone" message={errors.phone} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="booking-email" className={labelClass}>
                {t('form.email')} <span className="font-normal text-slate-600 dark:text-slate-400">{t('form.optional')}</span>
              </label>
              <input
                id="booking-email"
                data-field="email"
                type="email"
                autoComplete="email"
                value={email}
                maxLength={254}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errorId('email')}
                onChange={(e) => onEmail(e.target.value)}
                onBlur={() => onBlur('email')}
                className={fieldClass}
              />
              <FieldError field="email" message={errors.email} />
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="booking-review-title" className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-700">
        <h2 id="booking-review-title" className="text-lg font-semibold text-[#102A43] dark:text-white">
          {t('summary.title')}
        </h2>
        <dl className="mt-2 divide-y divide-slate-200 dark:divide-slate-700">
          {rows.map((row) => (
            <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-4 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
              <dt className="text-sm leading-5 text-slate-500 dark:text-slate-400">{row.label}</dt>
              <dd className="col-start-1 row-start-2 min-w-0 text-sm leading-5 text-[#102A43] [overflow-wrap:anywhere] dark:text-white sm:col-start-2 sm:row-start-1">
                {row.value}
              </dd>
              {row.editStep ? (
                <dd className="col-start-2 row-span-2 row-start-1 self-start sm:col-start-3 sm:row-span-1">
                  <button
                    type="button"
                    onClick={() => onEdit(row.editStep!)}
                    className="rounded-sm text-sm font-semibold leading-5 text-[#8C6A2F] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
                  >
                    {t('review.edit')}
                    <span className="sr-only"> {row.label}</span>
                  </button>
                </dd>
              ) : null}
            </div>
          ))}
        </dl>
      </section>

      {showNotes && (
        <label className={`${labelClass} mt-6`}>
          {t('review.notesLabel')} <span className="font-normal text-slate-600 dark:text-slate-400">{t('form.optional')}</span>
          <textarea
            value={notes}
            onChange={(e) => onNotes(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={t('review.notesPlaceholder')}
            className={`${fieldClass} h-auto py-3`}
          />
        </label>
      )}
    </div>
  );
};
