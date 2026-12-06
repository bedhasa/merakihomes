import React, { useRef, useState } from 'react';
import { ExternalLink, Upload } from 'lucide-react';
import { uploadWorkerDocument, WorkerDocument, WorkerDocumentType, WorkerProfileDetail, workerDocumentFileUrl } from '@shared/api';
import { EmptyState, errorText, Field, inputClass, primaryButton, secondaryButton, toast, useUnsavedChanges } from '../catalogue/kit';
import { DocumentPill } from './DocumentPill';
import { DocumentReviewDialog, ReviewAction } from './DocumentReviewDialog';
import {
  ACCEPTED_FILES,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPES,
  effectiveStatus,
  expiryText,
  formatSize,
  MAX_FILE_BYTES,
  NEEDS_EXPIRY,
} from './documentLabels';
import { apiFieldErrors, isoToday } from './workerForm';
import { formatDate } from './workerLabels';
import { FormError, Section } from './workerUi';

const FILE_TYPES = ACCEPTED_FILES.split(',');
const FIELD_ORDER = ['documentType', 'issuedOn', 'expiresOn', 'file'];
const FIELD_IDS: Record<string, string> = {
  documentType: 'upload-type',
  issuedOn: 'upload-issuedOn',
  expiresOn: 'upload-expiresOn',
  file: 'upload-file',
};

const actionButton = `${secondaryButton} min-h-9 px-2.5 text-xs`;
const cell = 'flex items-start justify-between gap-3 py-1.5 xl:table-cell xl:px-3 xl:py-3 xl:align-top';
const label = 'shrink-0 text-xs font-semibold text-slate-500 xl:hidden';

export const DocumentsTab: React.FC<{ workerId: string; detail: WorkerProfileDetail; onChanged: () => Promise<void> }> = ({
  workerId,
  detail,
  onChanged,
}) => {
  const [type, setType] = useState<WorkerDocumentType | ''>('');
  const [issuedOn, setIssuedOn] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<ReviewAction | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // A chosen file that has not been uploaded yet would be lost on leaving, so guard it like a form.
  useUnsavedChanges(Boolean(file));

  const documents = [...detail.documents].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const clearError = (key: string) => setErrors((prev) => ({ ...prev, [key]: '' }));

  const pickFile = (picked: File | null) => {
    setFile(picked);
    clearError('file');
    if (!picked) return;
    if (!FILE_TYPES.includes(picked.type)) setErrors((p) => ({ ...p, file: 'Upload a JPEG, PNG, WebP or PDF file.' }));
    else if (picked.size > MAX_FILE_BYTES) setErrors((p) => ({ ...p, file: 'Files must be 10 MB or smaller.' }));
    else if (picked.size === 0) setErrors((p) => ({ ...p, file: 'The file is empty.' }));
  };

  const validate = (): Record<string, string> => {
    const found: Record<string, string> = {};
    if (!type) found.documentType = 'Choose what kind of document this is.';
    if (issuedOn && issuedOn > isoToday()) found.issuedOn = 'The issue date cannot be in the future.';
    if (issuedOn && expiresOn && expiresOn < issuedOn) found.expiresOn = 'The expiry date cannot be before the issue date.';
    if (!file) found.file = 'Choose a file to upload.';
    else if (!FILE_TYPES.includes(file.type)) found.file = 'Upload a JPEG, PNG, WebP or PDF file.';
    else if (file.size > MAX_FILE_BYTES) found.file = 'Files must be 10 MB or smaller.';
    else if (file.size === 0) found.file = 'The file is empty.';
    return found;
  };

  const focusFirst = (found: Record<string, string>) => {
    const key = FIELD_ORDER.find((k) => found[k]);
    if (key) document.getElementById(FIELD_IDS[key])?.focus();
  };

  const upload = async () => {
    const found = validate();
    setErrors(found);
    setFormError('');
    if (Object.values(found).some(Boolean) || !type || !file) {
      focusFirst(found);
      return;
    }
    setBusy(true);
    try {
      await uploadWorkerDocument(workerId, file, {
        type,
        ...(issuedOn ? { issuedOn } : {}),
        ...(expiresOn ? { expiresOn } : {}),
      });
    } catch (e) {
      const fields = apiFieldErrors(e);
      setErrors(fields);
      setFormError(errorText(e));
      focusFirst(fields);
      setBusy(false);
      return;
    }
    toast('Document uploaded');
    setType('');
    setIssuedOn('');
    setExpiresOn('');
    setFile(null);
    setFileKey((k) => k + 1);
    try {
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  const expiryHint = type && NEEDS_EXPIRY.includes(type) ? 'Needed before this document can be approved.' : 'Leave blank if it does not expire.';

  return (
    <div className="space-y-5">
      <Section
        id="documents-upload"
        title="Upload a document"
        description="Private: only staff can open these files. Each time a file is opened it is logged."
      >
        <FormError message={formError} />
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${formError ? 'mt-4' : ''}`}>
          <Field label="Type" htmlFor="upload-type" error={errors.documentType}>
            <select
              id="upload-type"
              value={type}
              aria-invalid={Boolean(errors.documentType)}
              onChange={(e) => {
                setType(e.target.value as WorkerDocumentType | '');
                clearError('documentType');
              }}
              className={inputClass}
            >
              <option value="">Choose a type</option>
              {DOCUMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOCUMENT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Issued on" htmlFor="upload-issuedOn" error={errors.issuedOn} optional>
            <input
              id="upload-issuedOn"
              type="date"
              value={issuedOn}
              max={isoToday()}
              aria-invalid={Boolean(errors.issuedOn)}
              onChange={(e) => {
                setIssuedOn(e.target.value);
                clearError('issuedOn');
              }}
              className={inputClass}
            />
          </Field>
          <Field label="Expires on" htmlFor="upload-expiresOn" error={errors.expiresOn} optional hint={expiryHint}>
            <input
              id="upload-expiresOn"
              type="date"
              value={expiresOn}
              min={issuedOn || undefined}
              aria-invalid={Boolean(errors.expiresOn)}
              onChange={(e) => {
                setExpiresOn(e.target.value);
                clearError('expiresOn');
              }}
              className={inputClass}
            />
          </Field>
          <Field label="File" htmlFor="upload-file" error={errors.file} hint="JPEG, PNG, WebP or PDF. Up to 10 MB.">
            <input
              key={fileKey}
              ref={fileInput}
              id="upload-file"
              type="file"
              accept={ACCEPTED_FILES}
              aria-invalid={Boolean(errors.file)}
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              className={`${inputClass} h-auto py-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700`}
            />
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy} onClick={() => void upload()} className={primaryButton}>
            <Upload size={16} aria-hidden />
            {busy ? 'Uploading…' : 'Upload document'}
          </button>
          {file && !errors.file ? (
            <p className="text-sm text-slate-500">
              {file.name} ({formatSize(file.size)})
            </p>
          ) : null}
        </div>
      </Section>

      <Section id="documents-list" title="Documents" description="Newest first. Approve or reject each one after checking the file.">
        {documents.length === 0 ? (
          <EmptyState title="No documents yet" body="Upload the Fayda card front, a police clearance and the guarantee letter to get started." />
        ) : (
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="block w-full text-left text-sm xl:table">
              <thead className="hidden bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 xl:table-header-group">
                <tr>
                  <th scope="col" className="px-3 py-2.5">Type</th>
                  <th scope="col" className="px-3 py-2.5">Status</th>
                  <th scope="col" className="px-3 py-2.5">Expiry</th>
                  <th scope="col" className="px-3 py-2.5">Uploaded</th>
                  <th scope="col" className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-slate-100 xl:table-row-group">
                {documents.map((d) => (
                  <DocumentRow key={d.id} workerId={workerId} doc={d} onReview={setReview} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <DocumentReviewDialog workerId={workerId} action={review} onClose={() => setReview(null)} onDone={onChanged} />
    </div>
  );
};

const DocumentRow: React.FC<{ workerId: string; doc: WorkerDocument; onReview: (a: ReviewAction) => void }> = ({
  workerId,
  doc,
  onReview,
}) => {
  const status = effectiveStatus(doc);
  const expiry = expiryText(doc.expiresOn);
  const name = DOCUMENT_TYPE_LABELS[doc.type];
  return (
    <tr className="block px-4 py-3 xl:table-row xl:px-0 xl:py-0">
      <td className={cell}>
        <span className={label}>Type</span>
        <span className="text-right xl:text-left">
          <span className="block font-semibold text-slate-800">{name}</span>
          <span className="block break-all text-xs text-slate-500">{doc.originalFilename}</span>
          <span className="block whitespace-nowrap text-xs text-slate-500">{formatSize(doc.sizeBytes)}</span>
        </span>
      </td>
      <td className={cell}>
        <span className={label}>Status</span>
        <span className="text-right xl:text-left">
          <DocumentPill status={status} />
          {doc.status === 'rejected' && doc.reviewReason ? (
            <span className="mt-1.5 block max-w-xs text-xs leading-5 text-red-800">Reason: {doc.reviewReason}</span>
          ) : null}
          {doc.reviewedBy && doc.status !== 'pending' ? (
            <span className="mt-1 block text-xs text-slate-500">
              By {doc.reviewedBy}
              {doc.reviewedAt ? ` on ${formatDate(doc.reviewedAt)}` : ''}
            </span>
          ) : null}
        </span>
      </td>
      <td className={cell}>
        <span className={label}>Expiry</span>
        <span className="text-right xl:text-left">
          {doc.expiresOn ? (
            <>
              <span className="block text-slate-800">{formatDate(doc.expiresOn)}</span>
              <span className={`block text-xs ${expiry === 'expired' ? 'font-semibold text-red-700' : 'text-slate-500'}`}>{expiry}</span>
            </>
          ) : (
            <span className="text-slate-500">No expiry</span>
          )}
        </span>
      </td>
      <td className={cell}>
        <span className={label}>Uploaded</span>
        <span className="whitespace-nowrap text-slate-800">{formatDate(doc.createdAt)}</span>
      </td>
      <td className={cell}>
        <span className={label}>Actions</span>
        <span className="flex flex-wrap justify-end gap-2 xl:justify-start">
          <a
            href={workerDocumentFileUrl(workerId, doc.id)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${name}, ${doc.originalFilename}`}
            className={actionButton}
          >
            <ExternalLink size={14} aria-hidden />
            View
          </a>
          {doc.status !== 'approved' ? (
            <button type="button" aria-label={`Approve ${name}`} onClick={() => onReview({ mode: 'approve', doc })} className={actionButton}>
              Approve
            </button>
          ) : null}
          {doc.status !== 'rejected' ? (
            <button type="button" aria-label={`Reject ${name}`} onClick={() => onReview({ mode: 'reject', doc })} className={actionButton}>
              Reject
            </button>
          ) : null}
        </span>
      </td>
    </tr>
  );
};
