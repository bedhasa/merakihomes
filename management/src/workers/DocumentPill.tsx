import React from 'react';
import type { WorkerDocumentStatus } from '@shared/api';

const STYLE: Record<WorkerDocumentStatus, { label: string; className: string }> = {
  pending: { label: 'Awaiting review', className: 'bg-amber-50 text-amber-800' },
  approved: { label: 'Approved', className: 'bg-emerald-50 text-emerald-800' },
  rejected: { label: 'Rejected', className: 'bg-red-50 text-red-800' },
  expired: { label: 'Expired', className: 'bg-slate-100 text-slate-700' },
};

export const DocumentPill: React.FC<{ status: WorkerDocumentStatus }> = ({ status }) => {
  const s = STYLE[status] ?? STYLE.pending;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${s.className}`}>{s.label}</span>;
};
