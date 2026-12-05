import type { BookingWorker } from '@shared/api';

export const CLOSED_STATUSES = ['completed', 'cancelled', 'rejected'];

/** True while a booking can still get a professional assigned or visit the home. */
export const isActiveBooking = (status: string) => !CLOSED_STATUSES.includes(status);

/**
 * Which workers to show for a booking. A closed booking never shows a worker the client only asked for
 * ('preferred'). A completed booking still shows who came; cancelled and rejected ones show nobody.
 */
export function visibleWorkers(workers: BookingWorker[] | undefined, status: string): BookingWorker[] {
  const list = workers ?? [];
  if (isActiveBooking(status)) return list;
  if (status !== 'completed') return [];
  return list.filter((worker) => worker.status !== 'preferred');
}
