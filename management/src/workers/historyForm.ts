import type { Training, WorkHistoryEntry } from '@shared/api';

// Form state for the Work history tab: work entries and trainings, each a repeatable row.

export const MAX_ROWS = 20;
// Same shape the API accepts for phone numbers.
const PHONE_PATTERN = /^\+?\d[\d\s()-]{6,18}$/;

/** A row keeps a client-only uid so reordering does not shuffle what is typed into the inputs. */
export type Row<T> = T & { uid: string };
export type HistoryRow = Row<{
  role: string;
  employer: string;
  startedOn: string;
  endedOn: string;
  refereeName: string;
  refereePhone: string;
}>;
export type TrainingRow = Row<{ name: string; issuer: string; year: string; documentId: string }>;

let seq = 0;
const uid = () => `row-${++seq}`;

export const emptyHistoryRow = (): HistoryRow => ({
  uid: uid(),
  role: '',
  employer: '',
  startedOn: '',
  endedOn: '',
  refereeName: '',
  refereePhone: '',
});
export const emptyTrainingRow = (): TrainingRow => ({ uid: uid(), name: '', issuer: '', year: '', documentId: '' });

export const historyRowsOf = (entries: WorkHistoryEntry[]): HistoryRow[] =>
  entries.map((e) => ({
    uid: uid(),
    role: e.role,
    employer: e.employer,
    startedOn: e.startedOn ?? '',
    endedOn: e.endedOn ?? '',
    refereeName: e.refereeName,
    refereePhone: e.refereePhone,
  }));
export const trainingRowsOf = (entries: Training[]): TrainingRow[] =>
  entries.map((t) => ({
    uid: uid(),
    name: t.name,
    issuer: t.issuer,
    year: t.year == null ? '' : String(t.year),
    documentId: t.documentId ?? '',
  }));

/** What the rows hold, without the client-only uid. Used for the dirty check. */
export const withoutUid = <T extends { uid: string }>(rows: T[]) => rows.map(({ uid: _uid, ...rest }) => rest);

export const historyPayload = (rows: HistoryRow[]): WorkHistoryEntry[] =>
  rows.map((r) => ({
    role: r.role.trim(),
    employer: r.employer.trim(),
    startedOn: r.startedOn || null,
    endedOn: r.endedOn || null,
    refereeName: r.refereeName.trim(),
    refereePhone: r.refereePhone.trim(),
  }));
export const trainingPayload = (rows: TrainingRow[]): Training[] =>
  rows.map((r) => ({
    name: r.name.trim(),
    issuer: r.issuer.trim(),
    year: r.year.trim() === '' ? null : Number(r.year),
    documentId: r.documentId || null,
  }));

/** Errors are keyed like the API's: `entries.<index>.<field>`. */
export function validateHistory(rows: HistoryRow[]): Record<string, string> {
  const errors: Record<string, string> = {};
  rows.forEach((r, i) => {
    const key = (field: string) => `entries.${i}.${field}`;
    if (!r.role.trim()) errors[key('role')] = 'Enter the role.';
    else if (r.role.trim().length > 120) errors[key('role')] = 'Use 120 characters or fewer.';
    if (r.employer.trim().length > 120) errors[key('employer')] = 'Use 120 characters or fewer.';
    if (r.refereeName.trim().length > 120) errors[key('refereeName')] = 'Use 120 characters or fewer.';
    if (r.refereePhone.trim() && !PHONE_PATTERN.test(r.refereePhone.trim()))
      errors[key('refereePhone')] = 'Enter a valid phone number.';
    if (r.startedOn && r.endedOn && r.endedOn < r.startedOn)
      errors[key('endedOn')] = 'The end date cannot be before the start date.';
  });
  return errors;
}

export function validateTrainings(rows: TrainingRow[]): Record<string, string> {
  const errors: Record<string, string> = {};
  rows.forEach((r, i) => {
    const key = (field: string) => `entries.${i}.${field}`;
    if (!r.name.trim()) errors[key('name')] = 'Enter the training name.';
    else if (r.name.trim().length > 120) errors[key('name')] = 'Use 120 characters or fewer.';
    if (r.issuer.trim().length > 120) errors[key('issuer')] = 'Use 120 characters or fewer.';
    if (r.year.trim() !== '') {
      const year = Number(r.year);
      if (!Number.isInteger(year) || year < 1950 || year > 2100) errors[key('year')] = 'Enter a year between 1950 and 2100.';
    }
  });
  return errors;
}

/** Moves one row up or down, or returns the same array when it cannot move. */
export function moveRow<T>(rows: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= rows.length) return rows;
  const next = [...rows];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
