import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormatters } from '../i18n/useFormatters';
import {
  bookingDays,
  dayOffset,
  firstOpenDay,
  activePartFor,
  groupSlots,
  isSlotOpen,
  parseDay,
  slotStart,
  slotTimes,
  splitVisitAt,
  toVisitAt,
  type Part,
} from './dateSlots';
import { FieldError, errorId } from './steps/StepHeading';

type Props = {
  visitAt: string;
  onChange: (visitAt: string) => void;
  /** The translated error under the picker, after Continue. */
  error?: string;
};

/** "Tuesday, December 8 at 10:00" in the active locale, for any `YYYY-MM-DDTHH:mm` visit string. */
export function useVisitLabel() {
  const t = useTranslations('booking.when');
  const { formatDate } = useFormatters();
  return (visitAt: string) => {
    const parts = splitVisitAt(visitAt);
    if (!parts) return '';
    const start = slotStart(parts.day, parts.time);
    return t('chosen', {
      date: formatDate(start, { weekday: 'long', day: 'numeric', month: 'long' }),
      time: formatTime(start, formatDate),
    });
  };
}

const formatTime = (date: Date, formatDate: ReturnType<typeof useFormatters>['formatDate']) =>
  formatDate(date, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Moves focus between the enabled buttons of a group with the arrow keys, Home and End. */
function arrowNavigation(columns: number) {
  return (event: React.KeyboardEvent<HTMLElement>) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const step = event.key === 'ArrowUp' || event.key === 'ArrowDown' ? columns : 1;
    const target =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
            ? index - step
            : index + step;
    const next = buttons[Math.max(0, Math.min(buttons.length - 1, target))];
    if (!next) return;
    event.preventDefault();
    next.focus({ preventScroll: false });
  };
}

const SLOT_COLUMNS = 5;

/**
 * Days in one scrolling row, seven in view with arrows for the next week; then a Morning/Afternoon
 * switch that shows one group of times at a time.
 */
export const DateTimePicker: React.FC<Props> = ({ visitAt, onChange, error }) => {
  const t = useTranslations('booking.when');
  const { formatDate } = useFormatters();
  const visitLabel = useVisitLabel();
  // Re-read the clock every minute so slots close while the page is open.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const times = useMemo(() => slotTimes(), []);
  const groups = useMemo(() => groupSlots(times), [times]);
  const today = now.toDateString();
  const days = useMemo(() => bookingDays(now), [today]);
  const chosen = splitVisitAt(visitAt);
  const [day, setDay] = useState(() =>
    chosen && days.includes(chosen.day) ? chosen.day : firstOpenDay(days, times, now),
  );
  const activeDay = days.includes(day) ? day : firstOpenDay(days, times, now);
  const chosenTime = chosen?.day === activeDay ? chosen.time : '';
  const openIn = (list: string[], value = activeDay) => list.some((time) => isSlotOpen(value, time, now));
  const dayHasOpenSlot = (value: string) => openIn(times, value);
  const partFor = (time: string): Part => (groups.morning.includes(time) ? 'morning' : 'afternoon');
  // The switch follows the chosen time, so its slot is always in view (on load, after a draft restore, after
  // a day change). Only a tap on Morning or Afternoon overrides that, until the chosen time changes.
  const [manualPart, setManualPart] = useState<{ part: Part; visitAt: string } | null>(null);
  const activePart: Part = activePartFor({
    chosenTime,
    manual: manualPart && manualPart.visitAt === visitAt ? manualPart.part : null,
    morningOpen: openIn(groups.morning),
    afternoonOpen: openIn(groups.afternoon),
    partFor,
  });
  const list = groups[activePart];

  const stripRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const readEdges = () => {
    const strip = stripRef.current;
    if (!strip) return;
    setEdges({
      start: strip.scrollLeft <= 4,
      end: strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4,
    });
  };
  useEffect(() => {
    // Bring the chosen day into view when the step opens (it may be in the second week).
    const strip = stripRef.current;
    const selected = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && selected && selected.offsetLeft + selected.offsetWidth > strip.clientWidth)
      strip.scrollLeft = selected.offsetLeft - 4;
    readEdges();
  }, []);
  const page = (direction: 1 | -1) => {
    const strip = stripRef.current;
    if (!strip) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollBy({ left: direction * strip.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
  };

  const chooseDay = (next: string) => {
    setDay(next);
    // Keep the same time on the new day when it is still open there.
    if (chosen && chosen.day !== next) onChange(isSlotOpen(next, chosen.time, now) ? toVisitAt(next, chosen.time) : '');
  };

  const arrowClass =
    'grid h-9 w-9 place-items-center rounded-full border border-slate-300 bg-white text-[#102A43] transition-colors hover:border-[#102A43]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] disabled:cursor-default disabled:border-slate-200 disabled:text-slate-300 motion-reduce:transition-none dark:border-slate-600 dark:bg-[#14283b] dark:text-white dark:disabled:border-slate-700';

  return (
    <section aria-labelledby="booking-when-title" data-field="visit" aria-describedby={errorId('visit')}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="booking-when-title" className="text-base font-semibold text-[#102A43] dark:text-white">
          {t('title')}
        </h2>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => page(-1)} disabled={edges.start} aria-label={t('earlier')} className={arrowClass}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => page(1)} disabled={edges.end} aria-label={t('later')} className={arrowClass}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={stripRef}
        role="group"
        aria-label={t('dayLegend')}
        onScroll={readEdges}
        onKeyDown={arrowNavigation(1)}
        style={{ gridAutoColumns: 'calc((100% - 2.25rem) / 7)' }}
        className="mt-3 grid snap-x snap-mandatory grid-flow-col gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {days.map((value) => {
          const date = parseDay(value);
          const selected = value === activeDay;
          const open = dayHasOpenSlot(value);
          const isToday = dayOffset(value, now) === 0;
          const weekday = isToday ? t('today') : formatDate(date, { weekday: 'short' });
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selected}
              disabled={!open}
              tabIndex={selected ? 0 : -1}
              aria-label={`${isToday ? `${t('today')}, ` : ''}${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}${open ? '' : `, ${t('noTimesLeft')}`}`}
              onClick={() => chooseDay(value)}
              className={`booking-day-chip flex h-[4.25rem] snap-start flex-col items-center justify-center rounded-lg border text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-1 disabled:cursor-not-allowed motion-reduce:transition-none ${selected ? 'booking-pill border-[#102A43] bg-[#102A43] text-white dark:border-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]' : open ? 'border-slate-200 bg-white text-[#102A43] hover:border-[#102A43]/50 dark:border-slate-600 dark:bg-[#14283b] dark:text-white' : 'border-transparent bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}
            >
              <span className={`max-w-full truncate px-0.5 text-[11px] font-medium ${selected ? 'text-white/80 dark:text-[#102A43]/80' : 'text-slate-600 dark:text-slate-300'}`}>
                {weekday}
              </span>
              <span className="text-lg font-semibold leading-tight tabular-nums">{formatDate(date, { day: 'numeric' })}</span>
              <span className={`max-w-full truncate px-0.5 text-[11px] ${selected ? 'text-white/80 dark:text-[#102A43]/80' : 'text-slate-600 dark:text-slate-300'}`}>
                {formatDate(date, { month: 'short' })}
              </span>
            </button>
          );
        })}
      </div>

      <div role="group" aria-label={t('partLegend')} className="booking-segment mt-4 inline-flex rounded-lg bg-slate-100 p-1">
        {(['morning', 'afternoon'] as const).map((value) => {
          const available = openIn(groups[value]);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={activePart === value}
              disabled={!available}
              onClick={() => setManualPart({ part: value, visitAt })}
              className={`min-h-9 rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] disabled:cursor-not-allowed disabled:text-slate-400 motion-reduce:transition-none ${activePart === value ? 'booking-segment-on bg-white text-[#102A43] shadow-sm dark:bg-[#14283b] dark:text-white' : 'text-slate-600 hover:text-[#102A43] dark:text-slate-300 dark:hover:text-white'}`}
            >
              {t(value)}
            </button>
          );
        })}
      </div>

      <div
        role="group"
        aria-label={t(activePart)}
        onKeyDown={arrowNavigation(SLOT_COLUMNS)}
        className="mt-3 grid grid-cols-5 gap-1.5"
      >
        {list.map((time) => {
          const open = isSlotOpen(activeDay, time, now);
          const selected = time === chosenTime;
          // One Tab stop per group: the chosen slot, or the group's first open slot; arrows move within it.
          const tabStop = list.includes(chosenTime) ? selected : time === list.find((slot) => isSlotOpen(activeDay, slot, now));
          return (
            <button
              key={time}
              type="button"
              aria-pressed={selected}
              disabled={!open}
              tabIndex={tabStop ? 0 : -1}
              data-autofocus={tabStop || undefined}
              onClick={() => onChange(toVisitAt(activeDay, time))}
              className={`booking-slot h-10 rounded-lg border text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-1 disabled:cursor-not-allowed motion-reduce:transition-none ${selected ? 'booking-pill border-[#102A43] bg-[#102A43] font-semibold text-white dark:border-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]' : open ? 'border-slate-200 bg-white font-medium text-[#102A43] hover:border-[#102A43]/50 dark:border-slate-600 dark:bg-[#14283b] dark:text-white' : 'border-transparent bg-slate-100 text-slate-400 line-through decoration-slate-300 dark:bg-slate-800 dark:text-slate-500'}`}
            >
              {formatTime(slotStart(activeDay, time), formatDate)}
            </button>
          );
        })}
      </div>

      <p aria-live="polite" className="mt-3 flex items-center gap-2 text-sm">
        <CalendarCheck size={17} aria-hidden="true" className={chosenTime ? 'text-[#8C6A2F]' : 'text-slate-400'} />
        {/* Read back only a time whose slot is on the day in view; never a time the customer cannot see picked. */}
        {chosenTime ? (
          <span className="font-semibold text-[#102A43] dark:text-white">{visitLabel(visitAt)}</span>
        ) : (
          <span className="text-slate-600 dark:text-slate-300">{t('none')}</span>
        )}
      </p>
      <FieldError field="visit" message={error} />
    </section>
  );
};
