import React, { useEffect, useMemo, useState } from 'react';
import { recordWorkerConsent, saveWorkerProfile, WorkerProfileDetail } from '@shared/api';
import { errorText, Field, inputClass, SaveBar, toast, useUnsavedChanges } from '../catalogue/kit';
import { FaydaBlock } from './FaydaBlock';
import { ProfessionalSignIn } from './ProfessionalSignIn';
import {
  adultCutoff,
  apiFieldErrors,
  EDUCATION_LEVELS,
  IdentityForm,
  identityFormOf,
  identityPayload,
  isDirty,
  isoToday,
  SUBCITIES,
  validateIdentity,
} from './workerForm';
import { formatDate } from './workerLabels';
import { focusFirstError, FormError, Section } from './workerUi';

const FIELD_ORDER = [
  'firstName',
  'fathersName',
  'grandfathersName',
  'gender',
  'dateOfBirth',
  'phone',
  'addressSubcity',
  'addressWoreda',
  'addressKebele',
  'addressHouseNumber',
  'educationLevel',
  'emergencyName',
  'emergencyRelationship',
  'emergencyPhone',
  'agreementSignedOn',
];

const CONSENT_TEXT = 'Worker consents to Meraki Services keeping this information and publishing the public profile.';

/** A select that keeps a saved value visible even when it is not one of the standard options. */
const OptionsWith: React.FC<{ options: string[]; current: string }> = ({ options, current }) => (
  <>
    <option value="">Not set</option>
    {current && !options.includes(current) ? <option value={current}>{current}</option> : null}
    {options.map((o) => (
      <option key={o} value={o}>
        {o}
      </option>
    ))}
  </>
);

export const IdentityTab: React.FC<{
  workerId: string;
  detail: WorkerProfileDetail;
  signInPhone: string | null;
  onChanged: () => Promise<void>;
}> = ({ workerId, detail, signInPhone, onChanged }) => {
  const { profile } = detail;
  const initialKey = JSON.stringify(identityFormOf(profile));
  const initial = useMemo<IdentityForm>(() => JSON.parse(initialKey), [initialKey]);
  const [form, setForm] = useState<IdentityForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setForm(initial), [initial]);
  const dirty = isDirty(form, initial);
  useUnsavedChanges(dirty);

  const consentRecorded = Boolean(profile.consentRecordedAt);
  const hasFrontScan = detail.documents.some((d) => d.type === 'fayda_front' && d.status !== 'rejected');

  const change = (patch: Partial<IdentityForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };
  const text = (key: keyof IdentityForm) => ({
    id: `identity-${key}`,
    value: form[key] as string,
    'aria-invalid': Boolean(errors[key]),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      change({ [key]: e.target.value } as Partial<IdentityForm>),
    className: inputClass,
  });

  const save = async () => {
    const found = validateIdentity(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) {
      focusFirstError(found, FIELD_ORDER, 'identity');
      return;
    }
    setBusy(true);
    try {
      await saveWorkerProfile(workerId, identityPayload(form));
    } catch (e) {
      const fields = apiFieldErrors(e);
      setErrors(fields);
      setFormError(errorText(e));
      focusFirstError(fields, FIELD_ORDER, 'identity');
      setBusy(false);
      return;
    }
    try {
      const dateChanged = Boolean(form.agreementSignedOn) && form.agreementSignedOn !== (profile.agreementSignedOn ?? '');
      if (form.consentGiven && (!consentRecorded || dateChanged))
        await recordWorkerConsent(workerId, form.agreementSignedOn || undefined);
    } catch (e) {
      // The identity fields are saved; only the consent record failed, so keep the form as it is.
      setErrors(apiFieldErrors(e));
      setFormError(errorText(e));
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

      <Section id="identity-legal" title="Legal identity" description="As written on the Fayda card. Clients only ever see a short display name.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="First name" htmlFor="identity-firstName" error={errors.firstName}>
            <input {...text('firstName')} autoComplete="off" />
          </Field>
          <Field label="Father's name" htmlFor="identity-fathersName" error={errors.fathersName}>
            <input {...text('fathersName')} autoComplete="off" />
          </Field>
          <Field label="Grandfather's name" htmlFor="identity-grandfathersName" error={errors.grandfathersName} optional>
            <input {...text('grandfathersName')} autoComplete="off" />
          </Field>
          <Field label="Gender" htmlFor="identity-gender" error={errors.gender}>
            <select {...text('gender')}>
              <option value="">Not set</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </Field>
          <Field label="Date of birth" htmlFor="identity-dateOfBirth" error={errors.dateOfBirth} hint="Must be 18 or older.">
            <input {...text('dateOfBirth')} type="date" max={adultCutoff()} />
          </Field>
          <Field label="Phone" htmlFor="identity-phone" error={errors.phone}>
            <input {...text('phone')} type="tel" autoComplete="off" placeholder="0911 000 000" />
          </Field>
        </div>
      </Section>

      <Section id="identity-address" title="Address and education">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Sub-city" htmlFor="identity-addressSubcity" error={errors.addressSubcity}>
            <select {...text('addressSubcity')}>
              <OptionsWith options={SUBCITIES} current={form.addressSubcity} />
            </select>
          </Field>
          <Field label="Woreda" htmlFor="identity-addressWoreda" error={errors.addressWoreda}>
            <input {...text('addressWoreda')} autoComplete="off" />
          </Field>
          <Field label="Kebele" htmlFor="identity-addressKebele" error={errors.addressKebele}>
            <input {...text('addressKebele')} autoComplete="off" />
          </Field>
          <Field label="House number" htmlFor="identity-addressHouseNumber" error={errors.addressHouseNumber} optional>
            <input {...text('addressHouseNumber')} autoComplete="off" />
          </Field>
          <Field label="Education level" htmlFor="identity-educationLevel" error={errors.educationLevel} optional className="sm:col-span-2">
            <select {...text('educationLevel')}>
              <OptionsWith options={EDUCATION_LEVELS} current={form.educationLevel} />
            </select>
          </Field>
        </div>
      </Section>

      <Section id="identity-emergency" title="Emergency contact" description="Someone to call if something happens during a job. Staff only.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name" htmlFor="identity-emergencyName" error={errors.emergencyName}>
            <input {...text('emergencyName')} autoComplete="off" />
          </Field>
          <Field label="Relationship" htmlFor="identity-emergencyRelationship" error={errors.emergencyRelationship}>
            <input {...text('emergencyRelationship')} autoComplete="off" placeholder="e.g. Sister" />
          </Field>
          <Field label="Phone" htmlFor="identity-emergencyPhone" error={errors.emergencyPhone}>
            <input {...text('emergencyPhone')} type="tel" autoComplete="off" />
          </Field>
        </div>
      </Section>

      <FaydaBlock
        workerId={workerId}
        last4={profile.faydaLast4}
        verifiedAt={profile.faydaVerifiedAt}
        verifiedBy={profile.faydaVerifiedBy}
        hasFrontScan={hasFrontScan}
        onChanged={onChanged}
      />

      <Section id="identity-consent" title="Consent" description="Required before the worker can be made bookable. Saved with the rest of this tab.">
        <label className="flex items-start gap-3 text-sm leading-6 text-slate-800">
          <input
            type="checkbox"
            id="identity-consentGiven"
            checked={form.consentGiven}
            disabled={consentRecorded}
            onChange={(e) => change({ consentGiven: e.target.checked })}
            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#142B4A]"
          />
          <span>{CONSENT_TEXT}</span>
        </label>
        {consentRecorded ? (
          <p className="mt-2 pl-7 text-sm text-slate-500">
            Recorded{profile.consentRecordedBy ? ` by ${profile.consentRecordedBy}` : ''} on {formatDate(profile.consentRecordedAt)}.
          </p>
        ) : null}
        <div className="mt-4 max-w-xs">
          <Field
            label="Agreement signed on"
            htmlFor="identity-agreementSignedOn"
            error={errors.agreementSignedOn}
            optional
            hint={consentRecorded ? 'Changing the date records consent again under your name.' : 'The date on the signed broker agreement.'}
          >
            <input {...text('agreementSignedOn')} type="date" max={isoToday()} disabled={!form.consentGiven} />
          </Field>
        </div>
      </Section>

      <ProfessionalSignIn workerId={workerId} currentPhone={signInPhone} onSaved={() => void onChanged()} />

      <SaveBar visible={dirty} busy={busy} onDiscard={() => setForm(initial)} onSave={() => void save()} />
    </div>
  );
};
