import type { WorkerDocument, WorkerDocumentStatus, WorkerDocumentType } from '@shared/api';
import { daysUntil } from './workerLabels';

export const DOCUMENT_TYPES: WorkerDocumentType[] = [
  'fayda_front',
  'fayda_back',
  'police_clearance',
  'medical_certificate',
  'guarantee_letter',
  'broker_agreement',
  'training_certificate',
];

export const DOCUMENT_TYPE_LABELS: Record<WorkerDocumentType, string> = {
  fayda_front: 'Fayda ID, front',
  fayda_back: 'Fayda ID, back',
  police_clearance: 'Police clearance',
  medical_certificate: 'Medical certificate',
  guarantee_letter: 'Guarantee letter',
  broker_agreement: 'Broker agreement',
  training_certificate: 'Training certificate',
};

/** These expire, so approving one needs the date it stops being valid. Matches the API. */
export const NEEDS_EXPIRY: WorkerDocumentType[] = ['police_clearance', 'medical_certificate'];

export const ACCEPTED_FILES = 'image/jpeg,image/png,image/webp,application/pdf';
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** An approved document past its expiry date reads as expired, whatever the stored status says. */
export function effectiveStatus(d: Pick<WorkerDocument, 'status' | 'expiresOn'>): WorkerDocumentStatus {
  if (d.status === 'approved' && d.expiresOn && daysUntil(d.expiresOn) < 0) return 'expired';
  return d.status;
}

/** "expires in 9 days", "expires today" or "expired"; null when the document has no expiry date. */
export function expiryText(expiresOn: string | null): string | null {
  if (!expiresOn) return null;
  const days = daysUntil(expiresOn);
  if (days < 0) return 'expired';
  if (days === 0) return 'expires today';
  return `expires in ${days} ${days === 1 ? 'day' : 'days'}`;
}
