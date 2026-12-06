import type { TrustCardLabels } from '@shared/workers/WorkerTrustCard';

// English-only text for the worker screens. The admin portal is not translated today.

export type WorkerState = 'bookable' | 'pending' | 'not_bookable' | 'suspended';

export const WORKER_STATE_LABELS: Record<WorkerState, string> = {
  bookable: 'Bookable',
  pending: 'Pending review',
  not_bookable: 'Not bookable',
  suspended: 'Suspended',
};

/** One state per worker, in the order that matters to staff: suspended, then bookable, then pending review. */
export function workerStateOf(w: { status: string; eligibility: string; bookable: boolean }): WorkerState {
  if (w.status === 'suspended' || w.eligibility === 'suspended') return 'suspended';
  if (w.bookable) return 'bookable';
  if (w.eligibility === 'pending_review') return 'pending';
  return 'not_bookable';
}

/** Shown when a worker has no first name or father's name yet (workers created before the Identity tab). */
export const NAMES_NEEDED_MESSAGE =
  "Add the worker's first name and father's name on the Identity tab, then save here again.";

// Warning codes come from GET /api/management/workers. They carry no Fayda data.
const WARNING_TEXT: Record<string, string> = {
  no_consent: 'Consent not recorded',
  fayda_missing: 'Fayda number missing',
  fayda_unverified: 'Fayda ID not verified',
  police_missing: 'Police clearance missing',
  police_pending: 'Police clearance awaiting review',
  police_expired: 'Police clearance expired',
  // The list gives the code only, not the date; the worker page shows the exact expiry.
  police_expiring: 'Police clearance expires within 30 days',
  no_working_hours: 'Working hours not set',
};

export const warningText = (code: string) => WARNING_TEXT[code] ?? code.replace(/_/g, ' ');

/** The text for the Checks column: the first warning, or what to do next when there are none. */
export function checksText(w: { warnings: string[]; bookable: boolean; activeAssignments?: number }, state: WorkerState) {
  if (w.warnings.length) {
    const [first] = w.warnings;
    const more = w.warnings.length > 1 ? ` (+${w.warnings.length - 1} more)` : '';
    const live =
      /expired|expiring/.test(first) && (w.activeAssignments ?? 0) > 0
        ? `. ${w.activeAssignments} active ${w.activeAssignments === 1 ? 'job' : 'jobs'}`
        : '';
    return `${warningText(first)}${more}${live}`;
  }
  if (state === 'bookable') return 'All checks complete';
  if (state === 'suspended') return 'Suspended';
  return 'Checks complete. Ready to make bookable.';
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const daysUntil = (isoDate: string): number => {
  const target = new Date(`${isoDate}T00:00:00`).getTime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today.getTime()) / 86_400_000);
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const TRUST_LABELS: TrustCardLabels = {
  faydaVerified: 'Fayda ID verified',
  policeClearance: 'Police clearance checked',
  guarantor: 'Guarantor on file',
  medical: 'Medical certificate',
  yearsExperience: (years) => `${count(years, 'year', 'years')} experience`,
  languages: { am: 'Amharic', om: 'Afaan Oromo', ti: 'Tigrinya', en: 'English' },
  noReviews: 'no verified reviews',
  rating: (rating, reviewCount) => `${rating.toFixed(1)} (${count(reviewCount, 'review', 'reviews')})`,
  jobsCompleted: (n) => `${count(n, 'job', 'jobs')} completed`,
  memberSince: (iso) => `Member since ${new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`,
  liveArrangement: { live_in: 'Live-in', live_out: 'Live-out', either: 'Live-in or live-out' },
  workSchedule: { full_time: 'Full-time', part_time: 'Part-time', either: 'Full-time or part-time' },
};
