import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Star, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getWorkerPublicProfile, type PublicWorkerProfile, type PublicWorkerReview } from '@shared/api';
import { WorkerTrustCard } from '@shared/workers/WorkerTrustCard';
import { useTrustLabels } from './useTrustLabels';
import { useFormatters } from '../i18n/useFormatters';

type Props = {
  workerId: string;
  open: boolean;
  onClose: () => void;
  /** When given, the panel offers a "Choose <name>" button. */
  onChoose?: () => void;
  /** True when this worker is already the selected one. */
  chosen: boolean;
};

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const MAX_REVIEWS = 5;

/**
 * Slide-over on desktop, bottom sheet on mobile. Loads the public profile when opened.
 * Esc closes it, focus moves in and returns to the trigger, and the page behind does not scroll.
 */
export const WorkerProfilePanel: React.FC<Props> = ({ workerId, open, onClose, onChoose, chosen }) => {
  const t = useTranslations('booking.worker');
  const labels = useTrustLabels();
  const { formatDate } = useFormatters();
  const panelRef = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<{
    worker: PublicWorkerProfile;
    reviews: PublicWorkerReview[];
  } | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [entered, setEntered] = useState(false);

  // Load the profile each time the panel opens for a worker.
  useEffect(() => {
    if (!open) return;
    let live = true;
    setState('loading');
    setProfile(null);
    getWorkerPublicProfile(workerId)
      .then((result) => {
        if (!live) return;
        setProfile(result);
        setState('ready');
      })
      .catch(() => {
        if (live) setState('error');
      });
    return () => {
      live = false;
    };
  }, [open, workerId]);

  // Focus in, restore focus to the trigger, and lock page scroll while open.
  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => {
      setEntered(true);
      panelRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      setEntered(false);
      trigger?.focus();
    };
  }, [open]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return event.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [onClose],
  );

  if (!open || typeof document === 'undefined') return null;

  const worker = profile?.worker;
  const reviews = (profile?.reviews ?? []).slice(0, MAX_REVIEWS);

  return createPortal(
    <div className="fixed inset-0 z-[90]" onKeyDown={onKeyDown}>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 bg-[#102A43]/50 transition-opacity duration-200 motion-reduce:transition-none ${entered ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={worker?.name ?? t('profileLoading')}
        tabIndex={-1}
        className={`absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl outline-none transition-transform duration-300 ease-out motion-reduce:transition-none sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[28rem] sm:rounded-none sm:rounded-l-2xl ${entered ? 'translate-x-0 translate-y-0' : 'translate-y-full sm:translate-x-full sm:translate-y-0'}`}
      >
        <div className="flex justify-end border-b border-slate-200 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('profileClose')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#102A43] hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {state === 'loading' && (
            <p role="status" className="text-sm text-slate-600">
              {t('profileLoading')}
            </p>
          )}
          {state === 'error' && (
            <p
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              {t('profileError')}
            </p>
          )}
          {state === 'ready' && worker && (
            <div className="space-y-5">
              <WorkerTrustCard
                size="full"
                worker={worker}
                labels={labels}
                action={
                  onChoose ? (
                    <button
                      type="button"
                      disabled={chosen}
                      onClick={() => {
                        onChoose();
                        onClose();
                      }}
                      className="meraki-button w-full disabled:cursor-default disabled:opacity-70"
                    >
                      {chosen ? t('chosen') : t('choose', { name: worker.name })}
                    </button>
                  ) : undefined
                }
              />
              {worker.skills.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold text-[#102A43]">{t('profileServices')}</h3>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {worker.skills.map((skill) => (
                      <li
                        key={skill}
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
                      >
                        {skill}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section>
                <h3 className="text-sm font-semibold text-[#102A43]">{t('reviewsTitle')}</h3>
                {reviews.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-600">{t('noReviews')}</p>
                ) : (
                  <ul className="mt-2 space-y-3">
                    {reviews.map((review, index) => (
                      <li
                        key={`${review.submittedAt}-${index}`}
                        className="rounded-xl border border-slate-200 p-3"
                      >
                        <p className="flex items-center gap-1 text-xs text-slate-600">
                          <Star aria-hidden="true" className="h-3.5 w-3.5 fill-[#D4A853] text-[#D4A853]" />
                          <span>{review.rating}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(review.submittedAt, { month: 'long', year: 'numeric' })}</span>
                        </p>
                        {review.comment && (
                          <p className="mt-1.5 text-sm leading-6 text-slate-700">{review.comment}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default WorkerProfilePanel;
