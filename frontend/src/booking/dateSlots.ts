/**
 * Day and time-slot rules for the booking date-and-time picker. Pure, so they can be unit tested.
 *
 * A visit time is the string the old `datetime-local` input produced, `YYYY-MM-DDTHH:mm`. `new Date()`
 * reads that shape as local time, which is how RequestFlow turns it into `requestedStart`, so every
 * comparison here uses the same local reading.
 */

export const SLOT_FIRST_MINUTES = 7 * 60;
export const SLOT_LAST_MINUTES = 18 * 60;
export const SLOT_STEP_MINUTES = 30;
export const BOOKING_DAYS = 14;
/** A slot must start at least this far ahead, so the request is still in the future when it is sent. */
export const SLOT_LEAD_MINUTES = 15;

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day as `YYYY-MM-DD`. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight of a `YYYY-MM-DD` day. */
export function parseDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

/** The bookable days, starting today. */
export function bookingDays(now: Date, count = BOOKING_DAYS): string[] {
  const cursor = parseDay(dayKey(now));
  const days: string[] = [];
  for (let i = 0; i < count; i++) {
    days.push(dayKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

/** Start times as `HH:mm`, from the first to the last slot inclusive. */
export function slotTimes(
  first = SLOT_FIRST_MINUTES,
  last = SLOT_LAST_MINUTES,
  step = SLOT_STEP_MINUTES,
): string[] {
  const times: string[] = [];
  for (let minutes = first; minutes <= last; minutes += step)
    times.push(`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
  return times;
}

export const toVisitAt = (day: string, time: string) => `${day}T${time}`;

export function splitVisitAt(visitAt: string): { day: string; time: string } | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(visitAt);
  return match ? { day: match[1], time: match[2] } : null;
}

/** Local start of a slot. */
export function slotStart(day: string, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const start = parseDay(day);
  start.setHours(hours, minutes, 0, 0);
  return start;
}

export function isSlotOpen(day: string, time: string, now: Date, leadMinutes = SLOT_LEAD_MINUTES): boolean {
  return slotStart(day, time).getTime() >= now.getTime() + leadMinutes * 60_000;
}

/** The first day that still has an open slot; today drops out once its last slot has passed. */
export function firstOpenDay(days: string[], times: string[], now: Date): string {
  return days.find((day) => times.some((time) => isSlotOpen(day, time, now))) ?? days[0];
}

/** Whole days from today to `day` (0 for today, 1 for tomorrow). */
export function dayOffset(day: string, now: Date): number {
  return Math.round((parseDay(day).getTime() - parseDay(dayKey(now)).getTime()) / 86_400_000);
}

/** True when the visit time is well formed and still ahead of `now`. */
export function isFutureVisit(visitAt: string, now: Date): boolean {
  const parts = splitVisitAt(visitAt);
  return parts !== null && slotStart(parts.day, parts.time).getTime() > now.getTime();
}

/** Morning slots start before noon; the rest are afternoon. */
export function groupSlots(times: string[]): { morning: string[]; afternoon: string[] } {
  return {
    morning: times.filter((time) => time < '12:00'),
    afternoon: times.filter((time) => time >= '12:00'),
  };
}

export type Part = 'morning' | 'afternoon';

/**
 * Which group of times to show: a part the customer tapped, else the part holding the chosen time, else the
 * morning while it still has open times today, else the afternoon.
 */
export function activePartFor(o: {
  chosenTime: string;
  manual: Part | null;
  morningOpen: boolean;
  afternoonOpen: boolean;
  partFor: (time: string) => Part;
}): Part {
  if (o.manual) return o.manual;
  if (o.chosenTime) return o.partFor(o.chosenTime);
  return o.morningOpen || !o.afternoonOpen ? 'morning' : 'afternoon';
}
