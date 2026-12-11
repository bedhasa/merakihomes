import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ChevronUp, LoaderCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PrimaryButton } from '../components/PrimaryButton';

export type SummaryData = {
  serviceName?: string;
  packageName?: string;
  /** Rows for what has been chosen so far, in step order. */
  rows: Array<{ key: string; label: string; value: string }>;
  price?: string | null;
};

export type ActionProps = {
  step: number;
  onBack: () => void;
  onNext: () => void;
  onSubmit: () => void;
  nextDisabled: boolean;
  submitting: boolean;
  /** A reason to wait (packages loading) or a send failure, shown beside the button. Field errors sit under their fields. */
  status: { tone: 'wait' | 'error'; text: string } | null;
};

const backClass =
  'inline-flex min-h-12 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-black/5 hover:text-[#102A43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] motion-reduce:transition-none dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white';

/** Back and Continue (or Send on the last step), with the step's error and the request-only note. */
const FlowActions: React.FC<ActionProps & { layout: 'panel' | 'bar' }> = ({
  step,
  onBack,
  onNext,
  onSubmit,
  nextDisabled,
  submitting,
  status,
  layout,
}) => {
  const t = useTranslations('booking');
  const last = step === 4;
  const primary = last ? (
    <PrimaryButton onClick={onSubmit} loading={submitting} loadingLabel={t('sending')} className="flex-1">
      {t('sendRequest')}
    </PrimaryButton>
  ) : (
    <PrimaryButton onClick={onNext} disabled={nextDisabled} className="flex-1">
      {t('continue')}
    </PrimaryButton>
  );
  const back = (
    <button type="button" onClick={onBack} className={backClass}>
      <ArrowLeft size={16} aria-hidden="true" />
      {step === 1 ? t('backToServices') : t('back')}
    </button>
  );
  return (
    <div className={layout === 'panel' ? 'space-y-3' : 'space-y-2'}>
      <p
        role={status?.tone === 'error' ? 'alert' : 'status'}
        className={
          status
            ? status.tone === 'error'
              ? 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800'
              : 'flex items-center gap-2 text-sm text-slate-700'
            : 'sr-only'
        }
      >
        {status?.tone === 'wait' && (
          <LoaderCircle size={15} className="shrink-0 animate-spin text-[#8C6A2F] motion-reduce:animate-none" aria-hidden="true" />
        )}
        {status?.text}
      </p>
      {last && <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">{t('summary.requestOnly')}</p>}
      {layout === 'panel' ? (
        <>
          <div className="flex">{primary}</div>
          <div className="-ml-3">{back}</div>
        </>
      ) : (
        <div className="flex items-center gap-2">
          {step > 1 && back}
          {primary}
        </div>
      )}
    </div>
  );
};

const Rows: React.FC<{ data: SummaryData }> = ({ data }) => (
  <dl className="space-y-3">
    {data.rows.map((row) => (
      <div key={row.key}>
        <dt className="text-xs text-slate-500">{row.label}</dt>
        <dd className="mt-0.5 text-sm text-[#102A43] [overflow-wrap:anywhere] dark:text-white">{row.value}</dd>
      </div>
    ))}
  </dl>
);

/** Desktop: a quiet sticky side panel with what has been chosen so far, the price and the actions. */
export const SummaryPanel: React.FC<{ data: SummaryData; actions: ActionProps }> = ({ data, actions }) => {
  const t = useTranslations('booking');
  // The review step shows the full summary in the page, so the panel keeps only the price and Send.
  const compact = actions.step === 4;
  return (
    <section aria-label={t('summary.ariaLabel')} className="rounded-2xl border border-[#e9e4da] bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-[#14283b]">
      <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('summary.title')}</h2>
      {data.serviceName ? (
        <>
          {!compact && (
            <>
              <p className="mt-3 text-lg font-semibold leading-snug text-[#102A43] dark:text-white">{data.serviceName}</p>
              {data.packageName && <p className="text-sm text-slate-600 dark:text-slate-300">{data.packageName}</p>}
              {data.rows.length > 0 && (
                <div className="mt-5">
                  <Rows data={data} />
                </div>
              )}
            </>
          )}
          {data.price && (
            <div
              className={`flex items-baseline justify-between gap-3 ${compact ? 'mt-3' : 'mt-5 border-t border-slate-200 pt-4 dark:border-slate-700'}`}
            >
              <span className="text-sm text-slate-600 dark:text-slate-300">{t('summary.estimatedPrice')}</span>
              <span className="text-right text-lg font-bold tabular-nums text-[#80601f] dark:text-[#edca7d]">{data.price}</span>
            </div>
          )}
        </>
      ) : (
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{t('summary.empty')}</p>
      )}
      <div className="mt-6">
        <FlowActions {...actions} layout="panel" />
      </div>
    </section>
  );
};

/**
 * Mobile and tablet: one sticky bar at the bottom with a one-line summary (tap for details) and the actions.
 * It is sticky, not fixed, so at the end of the page it takes its own space and never covers content.
 * The viewport space it covers is published as --meraki-bottom-bar so the chat button can sit above it.
 */
export const MobileSummaryBar: React.FC<{ data: SummaryData; actions: ActionProps }> = ({ data, actions }) => {
  const t = useTranslations('booking');
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const barRef = useRef<HTMLDivElement>(null);
  const compact = actions.step === 4;
  const expandable = !compact && Boolean(data.serviceName) && data.rows.length > 0;

  // How much of the viewport bottom the bar takes: its height while stuck, more once the footer pushes it up.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const root = document.documentElement;
    let frame = 0;
    const publish = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const covered = bar.offsetHeight ? Math.max(0, window.innerHeight - bar.getBoundingClientRect().top) : 0;
        root.style.setProperty('--meraki-bottom-bar', `${Math.round(covered)}px`);
      });
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(bar);
    // The page growing under a still bar (packages loading, a step change) moves it too, without any scroll.
    if (bar.parentElement) observer?.observe(bar.parentElement);
    window.addEventListener('scroll', publish, { passive: true });
    window.addEventListener('resize', publish);
    publish();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', publish);
      window.removeEventListener('resize', publish);
      root.style.removeProperty('--meraki-bottom-bar');
    };
  }, []);

  useEffect(() => {
    if (!expandable) setOpen(false);
  }, [expandable]);

  const line = data.serviceName ? (
    <>
      <span className="min-w-0 flex-1 truncate text-left">
        <span className="font-semibold text-[#102A43] dark:text-white">{data.serviceName}</span>
        {data.packageName && <span className="text-slate-600 dark:text-slate-300"> {data.packageName}</span>}
      </span>
      {data.price && (
        <span className="shrink-0 font-bold tabular-nums text-[#80601f] dark:text-[#edca7d]">{data.price}</span>
      )}
    </>
  ) : (
    <span className="text-slate-600 dark:text-slate-300">{t('summary.empty')}</span>
  );

  return (
    <div
      ref={barRef}
      className="sticky bottom-0 z-40 -mx-4 mt-8 border-t border-slate-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_20px_-12px_rgba(16,42,67,0.25)] backdrop-blur-lg dark:border-slate-700 dark:bg-[#102337]/95 sm:-mx-6 sm:px-6 lg:hidden"
    >
      {open && expandable && (
        <div id={detailsId} className="max-h-[45vh] overflow-y-auto border-b border-slate-200 pb-3 pt-2 dark:border-slate-700">
          <Rows data={data} />
        </div>
      )}
      {!compact &&
        (expandable ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen((v) => !v)}
            className="flex min-h-10 w-full items-center gap-3 rounded-md text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
          >
            <span className="sr-only">{open ? t('summary.hideDetails') : t('summary.showDetails')}</span>
            {line}
            <ChevronUp
              size={16}
              aria-hidden="true"
              className={`shrink-0 text-slate-500 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
            />
          </button>
        ) : (
          <p className="flex min-h-10 items-center gap-3 text-sm">{line}</p>
        ))}
      <div className="pt-1">
        <FlowActions {...actions} layout="bar" />
      </div>
    </div>
  );
};
