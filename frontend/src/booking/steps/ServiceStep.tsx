import React, { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Clock3, LoaderCircle, Sparkles } from 'lucide-react';
import type { CatalogueService, ServicePackage, ServiceQuestion } from '@shared/types';
import { groupByCategory } from '@shared/utils/catalogue';
import { useFormatters } from '../../i18n/useFormatters';
import { isAnswerableQuestion } from '../request';
import { FieldError, StepHeading, errorId, fieldClass, labelClass } from './StepHeading';

type Props = {
  services: CatalogueService[];
  servicesState: 'loading' | 'ready' | 'error';
  serviceId: string;
  onServiceChange: (serviceId: string) => void;
  packages: ServicePackage[];
  packagesState: 'idle' | 'loading' | 'ready' | 'error';
  packageId: string;
  onPackageChange: (packageId: string) => void;
  packageMessage: string;
  onRetry: () => void;
  details: string;
  onDetailsChange: (value: string) => void;
  questions: ServiceQuestion[];
  answers: Record<string, string>;
  onAnswer: (key: string, value: string) => void;
  onAnswerBlur: (key: string) => void;
  /** `?category=` from a category page's "Book now": the tab to open when no service is chosen yet. */
  initialCategoryId?: string | null;
  /** Translated messages keyed by field: service, package, answer:<key>. */
  errors: Record<string, string | undefined>;
};

/** "~2 h" for whole hours, "~90 min" otherwise. */
function useDuration() {
  const t = useTranslations('booking.package');
  return (minutes: number) =>
    minutes >= 60 && minutes % 60 === 0 ? t('hours', { count: minutes / 60 }) : t('minutes', { count: minutes });
}

/**
 * Step 1: category tabs, that category's services as compact rows, and the chosen service's packages
 * beside them on desktop (under the chosen row on phones). Questions, when a service has any, follow the package.
 */
export const ServiceStep: React.FC<Props> = (props) => {
  const { services, servicesState, serviceId, initialCategoryId, errors } = props;
  const t = useTranslations('booking');
  const groups = useMemo(() => groupByCategory(services), [services]);
  const selectedCategory = services.find((s) => s.id === serviceId)?.category.id;
  const [tab, setTab] = useState<string | null>(null);
  const activeId =
    (tab && groups.some((g) => g.category.id === tab) && tab) ||
    selectedCategory ||
    (initialCategoryId && groups.some((g) => g.category.id === initialCategoryId) ? initialCategoryId : null) ||
    groups[0]?.category.id;
  const active = groups.find((g) => g.category.id === activeId);
  const selectedHere = active?.services.some((service) => service.id === serviceId) ?? false;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onTabKey = (event: React.KeyboardEvent, index: number) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 };
    let next = index;
    if (event.key in keys) next = (index + keys[event.key] + groups.length) % groups.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = groups.length - 1;
    else return;
    event.preventDefault();
    const id = groups[next].category.id;
    setTab(id);
    tabRefs.current[id]?.focus();
  };

  if (servicesState !== 'ready' || groups.length === 0)
    return (
      <div>
        <StepHeading>{t('steps.service')}</StepHeading>
        <div className="mt-5">
          {servicesState === 'loading' ? (
            <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
              <LoaderCircle size={16} className="animate-spin text-[#8C6A2F]" aria-hidden="true" />
              {t('package.loadingServices')}
            </p>
          ) : (
            <p role="alert" className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 dark:border-slate-700 dark:bg-[#14283b] dark:text-slate-200">
              {servicesState === 'error' ? t('package.servicesError') : t('package.noServices')}
            </p>
          )}
        </div>
      </div>
    );

  return (
    <div>
      <StepHeading>{t('steps.service')}</StepHeading>

      <div
        role="tablist"
        aria-label={t('package.categories')}
        className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {groups.map((group, index) => {
          const selected = group.category.id === activeId;
          const hasChoice = group.services.some((s) => s.id === serviceId);
          return (
            <button
              key={group.category.id}
              ref={(el) => {
                tabRefs.current[group.category.id] = el;
              }}
              type="button"
              role="tab"
              id={`booking-tab-${group.category.id}`}
              aria-selected={selected}
              aria-controls="booking-service-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(group.category.id)}
              onKeyDown={(event) => onTabKey(event, index)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 motion-reduce:transition-none ${selected ? 'booking-tab-active border-[#102A43] bg-[#102A43] text-white dark:border-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]' : 'border-slate-300 bg-white text-[#102A43] hover:border-[#102A43]/50 dark:border-slate-600 dark:bg-[#14283b] dark:text-slate-100 dark:hover:border-[#D4A853]'}`}
            >
              {group.category.name}
              {hasChoice && !selected && <Check size={14} aria-hidden="true" className="text-[#8C6A2F]" />}
            </button>
          );
        })}
      </div>
      <FieldError field="service" message={errors.service} />

      <div
        id="booking-service-panel"
        role="tabpanel"
        aria-labelledby={`booking-tab-${activeId}`}
        className="mt-4 space-y-4"
      >
        <ul data-field="service" aria-describedby={errorId('service')} className="space-y-2">
          {active?.services.map((service) => (
            <li key={service.id}>
              <ServiceRow service={service} selected={service.id === serviceId} onSelect={props.onServiceChange} />
            </li>
          ))}
        </ul>
        {selectedHere ? (
          <PackagePanel {...props} />
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white/70 px-5 py-6 text-sm leading-6 text-slate-600 dark:border-slate-600 dark:bg-[#14283b]/60 dark:text-slate-300">
            {t('package.pickServiceFirst')}
          </p>
        )}
      </div>
    </div>
  );
};

const ServiceRow: React.FC<{
  service: CatalogueService;
  selected: boolean;
  onSelect: (id: string) => void;
}> = ({ service, selected, onSelect }) => {
  const t = useTranslations('booking.package');
  const { formatFromPrice } = useFormatters();
  const duration = useDuration();
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(service.id)}
      className={`flex w-full items-center gap-3 rounded-2xl border bg-white p-3 pr-4 text-left shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 motion-reduce:transition-none dark:bg-[#14283b] ${selected ? 'border-[#D4A853] ring-2 ring-[#D4A853]/25' : 'border-[#e9e4da] hover:-translate-y-0.5 hover:border-[#D4A853]/70 dark:border-slate-700 dark:hover:border-[#D4A853]/70'}`}
    >
      {service.image ? (
        <img src={service.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
      ) : (
        <span aria-hidden="true" className="h-12 w-12 shrink-0 rounded-lg bg-[#D4A853]/20" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-[#102A43] dark:text-white">{service.name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-slate-600 dark:text-slate-300">
          <span className="font-medium text-[#7A5A22]">
            {service.fromPrice ? t('from', { price: formatFromPrice(service.fromPrice) ?? '' }) : t('customQuote')}
          </span>
          {service.durationMinutes > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock3 size={13} aria-hidden="true" />
              {duration(service.durationMinutes)}
            </span>
          )}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${selected ? 'booking-check border-[#102A43] bg-[#102A43] text-white' : 'border-slate-300 text-transparent'}`}
      >
        <Check size={14} />
      </span>
    </button>
  );
};

/** The chosen service's packages (or its description box when it has none), then its questions. */
const PackagePanel: React.FC<Props> = ({
  services,
  serviceId,
  packages,
  packagesState,
  packageId,
  onPackageChange,
  packageMessage,
  onRetry,
  details,
  onDetailsChange,
  questions,
  answers,
  onAnswer,
  onAnswerBlur,
  errors,
}) => {
  const t = useTranslations('booking');
  const tCommon = useTranslations('common');
  const { formatMoney, formatFromPrice } = useFormatters();
  const duration = useDuration();
  const service = services.find((s) => s.id === serviceId);
  const answerable = questions.filter(isAnswerableQuestion);
  const ready = packagesState === 'ready';
  const showQuestions = answerable.length > 0 && ready && (packages.length === 0 || Boolean(packageId));

  return (
    <section aria-label={t('package.packageOptions')} className="rounded-2xl border border-[#e9e4da] bg-[#f5f2eb] p-3 shadow-sm dark:border-slate-700 dark:bg-[#0f2133] sm:p-4">
      {packagesState === 'loading' || packagesState === 'idle' ? (
        <p role="status" className="flex items-center gap-2 py-2 text-sm text-slate-600 dark:text-slate-300">
          <LoaderCircle size={15} className="animate-spin text-[#8C6A2F]" aria-hidden="true" />
          {t('package.loadingPackages')}
        </p>
      ) : packagesState === 'error' ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700 dark:text-slate-200">
          <span role="alert">{packageMessage || t('package.verifyFailed')}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-10 font-semibold text-[#102A43] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-[#edca7d]"
          >
            {tCommon('retry')}
          </button>
        </div>
      ) : packages.length > 0 ? (
        <>
          <div className="mb-3 flex items-start justify-between gap-3"><div><p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#80601f] dark:text-[#edca7d]">{t('package.packageOptions')}</p><h2 className="mt-1 text-base font-bold text-[#102A43] dark:text-white">{t('package.choosePackage')}</h2></div><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#D4A853]/20 text-[#80601f] dark:text-[#edca7d]"><Sparkles size={17}/></span></div>
          {packageMessage && <p className="mt-1 text-sm text-amber-900">{packageMessage}</p>}
          <FieldError field="package" message={errors.package} />
          <div data-field="package" role="group" aria-label={t('package.choosePackage')} aria-describedby={errorId('package')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {packages.map((option) => {
              const selected = option.id === packageId;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onPackageChange(option.id)}
                  className={`group relative flex min-h-44 w-full flex-col rounded-2xl border bg-white p-4 text-left shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 motion-reduce:transition-none dark:bg-[#14283b] ${selected ? 'booking-selected border-[#D4A853] ring-2 ring-[#D4A853]/30 shadow-md shadow-[#D4A853]/10' : 'border-[#e9e4da] hover:-translate-y-0.5 hover:border-[#D4A853]/80 dark:border-slate-700'}`}
                >
                  <span className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border ${selected ? 'booking-check border-[#102A43] bg-[#102A43] text-white dark:border-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]' : 'border-slate-300 text-transparent dark:border-slate-500'}`}
                    >
                      <Check size={12} />
                    </span>
                    <span className="min-w-0 flex-1 text-base font-bold leading-snug text-[#102A43] dark:text-white">{option.name}</span>
                    {option.image ? <img src={option.image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover" /> : null}
                  </span>
                  {option.description && <span className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600 dark:text-slate-300">{option.description}</span>}
                  <span className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-700"><span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"><Clock3 size={14} aria-hidden="true" />{duration(option.durationMinutes)}</span><span className="text-right text-lg font-bold tabular-nums text-[#80601f] dark:text-[#edca7d]">{formatMoney(option.basePrice, option.currency)}</span></span>
                  {option.features?.length ? <span className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600 dark:text-slate-300">{option.features.join(' · ')}</span> : null}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <label className={labelClass} htmlFor="booking-request-description">
          {t('package.requestDescription')}
          {service?.fromPrice && (
            <span className="ml-2 font-normal text-slate-600 dark:text-slate-300">
              {t('package.from', { price: formatFromPrice(service.fromPrice) ?? '' })}
            </span>
          )}
          <textarea
            id="booking-request-description"
            value={details}
            onChange={(event) => onDetailsChange(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={t('package.descriptionPlaceholder')}
            className={`${fieldClass} h-auto py-3`}
          />
        </label>
      )}

      {showQuestions && (
        <fieldset className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700">
          <legend className="sr-only">{t('details.title')}</legend>
          <p aria-hidden="true" className="text-sm font-semibold text-[#102A43] dark:text-white">
            {t('details.title')}
          </p>
          <div className="mt-2 space-y-3">
            {answerable.map((q) => (
              <QuestionField
                key={q.key}
                question={q}
                value={answers[q.key] || ''}
                onAnswer={onAnswer}
                onBlur={() => onAnswerBlur(q.key)}
                error={errors[`answer:${q.key}`]}
              />
            ))}
          </div>
        </fieldset>
      )}
    </section>
  );
};

const QuestionField: React.FC<{
  question: ServiceQuestion;
  value: string;
  onAnswer: (key: string, value: string) => void;
  onBlur: () => void;
  error?: string;
}> = ({ question: q, value, onAnswer, onBlur, error }) => {
  const t = useTranslations('booking');
  const field = `answer:${q.key}`;
  const id = `booking-answer-${q.key.replace(/[^\w-]/g, '-')}`;
  const common = {
    id,
    'data-field': field,
    value,
    required: q.required,
    onBlur,
    'aria-invalid': Boolean(error),
    'aria-describedby': errorId(field),
    className: fieldClass,
  };
  const choices =
    q.answerType === 'yes_no'
      ? [
          { value: 'yes', label: t('form.yes') },
          { value: 'no', label: t('form.no') },
        ]
      : q.options;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {q.label}{' '}
        {q.required ? (
          <span className="text-red-700" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="font-normal text-slate-600">{t('form.optional')}</span>
        )}
      </label>
      {q.answerType === 'select' || q.answerType === 'yes_no' ? (
        <select {...common} onChange={(e) => onAnswer(q.key, e.target.value)}>
          <option value="">{q.required ? t('form.chooseOption') : t('form.chooseIfKnown')}</option>
          {choices.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={q.answerType === 'number' ? 'number' : 'text'}
          inputMode={q.answerType === 'number' ? 'decimal' : undefined}
          maxLength={300}
          onChange={(e) => onAnswer(q.key, e.target.value)}
        />
      )}
      <FieldError field={field} message={error} />
    </div>
  );
};
