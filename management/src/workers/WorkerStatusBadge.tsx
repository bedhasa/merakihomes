import React from 'react';
import { WORKER_STATE_LABELS, WorkerState } from './workerLabels';

const TONES: Record<WorkerState, { pill: string; dot: string }> = {
  bookable: { pill: 'bg-emerald-50 text-emerald-800', dot: 'bg-emerald-600' },
  pending: { pill: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  not_bookable: { pill: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
  suspended: { pill: 'bg-red-50 text-red-800', dot: 'bg-red-600' },
};

export const WorkerStatusBadge: React.FC<{ state: WorkerState }> = ({ state }) => (
  <span
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[state].pill}`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${TONES[state].dot}`} aria-hidden />
    {WORKER_STATE_LABELS[state]}
  </span>
);
