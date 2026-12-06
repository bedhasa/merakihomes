import React, { useEffect, useMemo, useState } from 'react';
import { saveWorkerProfile, WorkerProfileDetail } from '@shared/api';
import { errorText, Field, inputClass, SaveBar, secondaryButton, toast, useUnsavedChanges } from '../catalogue/kit';
import {
  apiFieldErrors,
  GuarantorForm,
  guarantorFormOf,
  guarantorPayload,
  isDirty,
  validateGuarantor,
} from './workerForm';
import { formatDate, NAMES_NEEDED_MESSAGE } from './workerLabels';
import { DocumentPill } from './DocumentPill';
import { focusFirstError, FormError, Section } from './workerUi';

const FIELD_ORDER = ['guarantorName', 'guarantorRelationship', 'guarantorPhone', 'guarantorAddress'];

export const GuarantorTab: React.FC<{
  workerId: string;
  detail: WorkerProfileDetail;
  onOpenDocuments: () => void;
  onChanged: () => Promise<void>;
}> = ({ workerId, detail, onOpenDocuments, onChanged }) => {
  const initialKey = JSON.stringify(guarantorFormOf(detail.profile));
  const initial = useMemo<GuarantorForm>(() => JSON.parse(initialKey), [initialKey]);
  const [form, setForm] = useState<GuarantorForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setForm(initial), [initial]);
  const dirty = isDirty(form, initial);
  useUnsavedChanges(dirty);

  // The newest letter that was not rejected tells staff where things stand; a rejected-only history says so.
  const letters = detail.documents.filter((d) => d.type === 'guarantee_letter');
  const letter = letters.find((d) => d.status !== 'rejected') ?? letters[0];
  const hasName = Boolean(initial.guarantorName.trim());
  // Workers created before the Identity tab have no first or father's name, and the server refuses any profile save without them.
  const namesMissing = !detail.profile.firstName.trim() || !detail.profile.fathersName.trim();

  const change = (patch: Partial<GuarantorForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };
  const text = (key: keyof GuarantorForm) => ({
    id: `guarantor-${key}`,
    value: form[key],
    'aria-invalid': Boolean(errors[key]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change({ [key]: e.target.value } as Partial<GuarantorForm>),
    className: inputClass,
  });

  const save = async () => {
    const found = validateGuarantor(form);
    setErrors(found);
    setFormError('');
    if (namesMissing) {
      setFormError(NAMES_NEEDED_MESSAGE);
      return;
    }
    if (Object.keys(found).length) {
      focusFirstError(found, FIELD_ORDER, 'guarantor');
      return;
    }
    setBusy(true);
    try {
      await saveWorkerProfile(workerId, guarantorPayload(form));
    } catch (e) {
      const fields = apiFieldErrors(e);
      setErrors(fields);
      setFormError(fields.firstName || fields.fathersName ? NAMES_NEEDED_MESSAGE : errorText(e));
      focusFirstError(fields, FIELD_ORDER, 'guarantor');
      setBusy(false);
      return;
    }
    toast('Changes saved');
    try {
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <FormError message={formError} />
      {namesMissing && !formError ? (
        <p data-testid="names-needed" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {NAMES_NEEDED_MESSAGE}
        </p>
      ) : null}

      <Section
        id="guarantor-details"
        title="Guarantor"
        description="The person who vouches for this worker. Staff only: clients never see these details, only that a guarantor is on file."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name" htmlFor="guarantor-guarantorName" error={errors.guarantorName}>
            <input {...text('guarantorName')} autoComplete="off" />
          </Field>
          <Field label="Relationship" htmlFor="guarantor-guarantorRelationship" error={errors.guarantorRelationship}>
            <input {...text('guarantorRelationship')} autoComplete="off" placeholder="e.g. Uncle" />
          </Field>
          <Field label="Phone" htmlFor="guarantor-guarantorPhone" error={errors.guarantorPhone}>
            <input {...text('guarantorPhone')} type="tel" autoComplete="off" placeholder="0911 000 000" />
          </Field>
          <Field label="Address" htmlFor="guarantor-guarantorAddress" error={errors.guarantorAddress} className="sm:col-span-3">
            <input {...text('guarantorAddress')} autoComplete="off" />
          </Field>
        </div>
      </Section>

      <Section
        id="guarantor-letter"
        title="Guarantee letter"
        description="Clients see “Guarantor on file” once a name is saved and the signed letter is approved."
      >
        <div className="flex flex-wrap items-center gap-3">
          {letter ? (
            <>
              <DocumentPill status={letter.status} />
              <p className="text-sm text-slate-600">
                {letter.originalFilename}, uploaded {formatDate(letter.createdAt)}
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-600">No guarantee letter uploaded yet.</p>
          )}
          <button type="button" onClick={onOpenDocuments} className={secondaryButton}>
            {letter ? 'Open in Documents' : 'Upload in Documents'}
          </button>
        </div>
        {letter?.status === 'rejected' && letter.reviewReason ? (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Rejected: {letter.reviewReason}</p>
        ) : null}
        {!hasName ? (
          <p className="mt-3 text-sm text-amber-800">Save the guarantor&apos;s name too. The badge needs both.</p>
        ) : null}
      </Section>

      <SaveBar visible={dirty} busy={busy} onDiscard={() => setForm(initial)} onSave={() => void save()} />
    </div>
  );
};
