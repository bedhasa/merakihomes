import React, { useEffect, useState } from 'react';
import { ApiError, reviewWorkerDocument, WorkerDocument } from '@shared/api';
import { ConfirmDialog } from '../ConfirmDialog';
import { errorText, Field, inputClass, textareaClass, toast } from '../catalogue/kit';
import { DOCUMENT_TYPE_LABELS, NEEDS_EXPIRY } from './documentLabels';
import { isoToday } from './workerForm';

export type ReviewAction = { mode: 'approve' | 'reject'; doc: WorkerDocument };

/** Approve asks for an expiry date when the type needs one; reject asks for a reason. */
export const DocumentReviewDialog: React.FC<{
  workerId: string;
  action: ReviewAction | null;
  onClose: () => void;
  onDone: () => Promise<void>;
}> = ({ workerId, action, onClose, onDone }) => {
  const [expiresOn, setExpiresOn] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setExpiresOn(action?.doc.expiresOn ?? '');
    setReason('');
    setError('');
  }, [action]);

  if (!action) return null;

  const { mode, doc } = action;
  const label = DOCUMENT_TYPE_LABELS[doc.type];
  const needsExpiry = mode === 'approve' && NEEDS_EXPIRY.includes(doc.type);
  const trimmed = reason.trim();
  const invalid = mode === 'reject' ? !trimmed : needsExpiry && !expiresOn;

  const confirm = async () => {
    if (mode === 'reject' && trimmed.length > 500) {
      setError('Use 500 characters or fewer.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (mode === 'approve')
        await reviewWorkerDocument(workerId, doc.id, {
          status: 'approved',
          ...(expiresOn ? { expiresOn } : {}),
        });
      else await reviewWorkerDocument(workerId, doc.id, { status: 'rejected', reason: trimmed });
      toast(mode === 'approve' ? `${label} approved` : `${label} rejected`);
      onClose();
      await onDone();
    } catch (e) {
      const fields = e instanceof ApiError ? e.fields : undefined;
      setError(fields?.expiresOn || fields?.reason || errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      title={mode === 'approve' ? `Approve ${label.toLowerCase()}?` : `Reject ${label.toLowerCase()}?`}
      body={
        mode === 'approve'
          ? needsExpiry
            ? 'Check the document, then enter the date it expires. The worker stops being bookable after that date.'
            : 'Check the document before approving it.'
          : 'The reason is kept with the document so the next person knows what to fix.'
      }
      confirmLabel={mode === 'approve' ? 'Approve' : 'Reject document'}
      danger={mode === 'reject'}
      busy={busy}
      busyLabel={mode === 'approve' ? 'Approving…' : 'Rejecting…'}
      confirmDisabled={invalid}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <div className="mt-4">
        {mode === 'approve' && (needsExpiry || doc.expiresOn) ? (
          <Field label="Expiry date" htmlFor="review-expiresOn" optional={!needsExpiry} error={error}>
            <input
              id="review-expiresOn"
              type="date"
              value={expiresOn}
              min={doc.issuedOn || undefined}
              aria-invalid={Boolean(error)}
              onChange={(e) => {
                setExpiresOn(e.target.value);
                setError('');
              }}
              className={inputClass}
            />
            {needsExpiry && expiresOn && expiresOn < isoToday() ? (
              <p className="mt-1.5 text-xs text-amber-800">This date has passed, so the worker will not count as cleared.</p>
            ) : null}
          </Field>
        ) : null}
        {mode === 'reject' ? (
          <Field label="Reason" htmlFor="review-reason" error={error}>
            <textarea
              id="review-reason"
              rows={3}
              value={reason}
              maxLength={500}
              aria-invalid={Boolean(error)}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder="e.g. The photo is blurry. Please upload a clearer scan."
              className={textareaClass}
            />
          </Field>
        ) : null}
        {mode === 'approve' && !(needsExpiry || doc.expiresOn) && error ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        ) : null}
      </div>
    </ConfirmDialog>
  );
};
