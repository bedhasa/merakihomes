import React from 'react';
import { ManagementWorkerDetail } from '@shared/api';
import { EmptyState, plural } from '../catalogue/kit';
import { Section } from './workerUi';

type History = Array<{ reference: string; serviceName: string; status: string; startsAt: string | null }>;

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Not scheduled';

export const BookingsTab: React.FC<{ history: History; worker: ManagementWorkerDetail }> = ({ history, worker }) => (
  <Section
    id="bookings-heading"
    title="Recent assignments"
    description={`${plural(worker.activeAssignments ?? 0, 'active assignment')} right now. The last 20 are listed.`}
  >
    {history.length ? (
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {history.map((h) => (
          <li
            key={`${h.reference}-${h.serviceName}-${h.startsAt}`}
            className="grid gap-x-4 gap-y-1 px-4 py-3 text-sm sm:grid-cols-[130px_minmax(0,1fr)_170px_110px] sm:items-center"
          >
            <span className="font-mono text-xs font-semibold text-[#142B4A]">{h.reference}</span>
            <span className="text-slate-800">{h.serviceName}</span>
            <span className="text-slate-500">{when(h.startsAt)}</span>
            <span className="capitalize text-slate-600">{h.status.replace(/_/g, ' ')}</span>
          </li>
        ))}
      </ul>
    ) : (
      <EmptyState title="No assignment history yet" body="Bookings this worker is assigned to will be listed here." />
    )}
  </Section>
);
