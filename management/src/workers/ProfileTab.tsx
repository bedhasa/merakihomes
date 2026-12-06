import React, { useEffect, useMemo, useState } from 'react';
import {
  ManagementService,
  ManagementWorkerDetail,
  saveManagementWorker,
  saveWorkerProfile,
  WorkerProfileDetail,
} from '@shared/api';
import { WorkerTrustCard } from '@shared/workers/WorkerTrustCard';
import { ImageUploadField } from '../ImageUploadField';
import {
  errorText,
  Field,
  inputClass,
  SaveBar,
  textareaClass,
  toast,
  useUnsavedChanges,
} from '../catalogue/kit';
import {
  apiFieldErrors,
  ARRANGEMENT_OPTIONS,
  BIO_LIMIT,
  isDirty,
  LANGUAGE_OPTIONS,
  ProfileForm,
  profileFormOf,
  profilePayload,
  SCHEDULE_OPTIONS,
  validateProfile,
} from './workerForm';
import { NAMES_NEEDED_MESSAGE, TRUST_LABELS } from './workerLabels';
import { focusFirstError, FormError, Section } from './workerUi';

const FIELD_ORDER = ['bio', 'bioAm', 'yearsExperience', 'languagesOther', 'serviceArea', 'baseRate', 'eligibility'];

const Counter: React.FC<{ length: number }> = ({ length }) => (
  <span className={length > BIO_LIMIT ? 'font-semibold text-red-700' : ''}>
    {length}/{BIO_LIMIT}
  </span>
);

export const ProfileTab: React.FC<{
  workerId: string;
  detail: WorkerProfileDetail;
  worker: ManagementWorkerDetail;
  serviceIds: string[];
  services: ManagementService[];
  onChanged: () => Promise<void>;
}> = ({ workerId, detail, worker, serviceIds, services, onChanged }) => {
  const { profile, trust } = detail;
  const initialKey = JSON.stringify(profileFormOf(profile, worker, serviceIds));
  const initial = useMemo<ProfileForm>(() => JSON.parse(initialKey), [initialKey]);
  const [form, setForm] = useState<ProfileForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => setForm(initial), [initial]);
  const dirty = isDirty(form, initial);
  useUnsavedChanges(dirty);

  const change = (patch: Partial<ProfileForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };
  const toggle = <K extends 'languages' | 'serviceIds'>(key: K, value: ProfileForm[K][number], on: boolean) =>
    change({
      [key]: on
        ? [...(form[key] as string[]), value as string]
        : (form[key] as string[]).filter((v) => v !== value),
    } as Partial<ProfileForm>);

  const save = async () => {
    const found = validateProfile(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) {
      focusFirstError(found, FIELD_ORDER, 'profile');
      return;
    }
    setBusy(true);
    try {
      // The legacy route validates status and eligibility, so it goes first: if it refuses, nothing else changed.
      await saveManagementWorker(workerId, {
        name: profile.fullName || worker.name,
        serviceArea: form.serviceArea.trim(),
        photoUrl: form.photoUrl.trim(),
        baseRate: form.baseRate.trim() === '' ? null : Number(form.baseRate),
        currency: form.currency,
        status: form.status,
        eligibility: form.eligibility,
        serviceIds: form.serviceIds,
      });
      await saveWorkerProfile(workerId, profilePayload(form));
      toast('Changes saved');
      await onChanged();
    } catch (e) {
      const fields = apiFieldErrors(e);
      setErrors(fields);
      setFormError(
        fields.firstName || fields.fathersName
          ? NAMES_NEEDED_MESSAGE
          : errorText(e),
      );
      focusFirstError(fields, FIELD_ORDER, 'profile');
    } finally {
      setBusy(false);
    }
  };

  const previewYears = form.yearsExperience.trim() === '' ? null : Number(form.yearsExperience);
  const preview = {
    ...trust,
    name: trust.name || profile.fullName || worker.name,
    photoUrl: form.photoUrl.trim() || null,
    rating: worker.rating == null ? null : Number(worker.rating),
    reviewCount: worker.reviewCount,
    bio: form.bio.trim(),
    yearsExperience: previewYears !== null && Number.isFinite(previewYears) ? previewYears : null,
    languages: form.languages,
    languagesOther: form.languagesOther.trim(),
    liveArrangement: (form.liveArrangement || null) as 'live_in' | 'live_out' | 'either' | null,
    workSchedule: (form.workSchedule || null) as 'full_time' | 'part_time' | 'either' | null,
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <FormError message={formError} />

        <Section
          id="profile-public"
          title="Public profile"
          description="Clients see these details on their booking. Keep them short and factual."
        >
          <div className="space-y-5">
            <Field label="Bio (English)" htmlFor="profile-bio" error={errors.bio} hint={<Counter length={form.bio.length} />}>
              <textarea
                id="profile-bio"
                rows={4}
                value={form.bio}
                aria-invalid={Boolean(errors.bio)}
                onChange={(e) => change({ bio: e.target.value })}
                className={textareaClass}
              />
            </Field>
            <Field
              label="Bio (Amharic)"
              htmlFor="profile-bioAm"
              error={errors.bioAm}
              optional
              hint={<Counter length={form.bioAm.length} />}
            >
              <textarea
                id="profile-bioAm"
                rows={4}
                lang="am"
                value={form.bioAm}
                aria-invalid={Boolean(errors.bioAm)}
                onChange={(e) => change({ bioAm: e.target.value })}
                className={textareaClass}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Years of experience" htmlFor="profile-yearsExperience" error={errors.yearsExperience}>
                <input
                  id="profile-yearsExperience"
                  type="number"
                  min={0}
                  max={60}
                  inputMode="numeric"
                  value={form.yearsExperience}
                  aria-invalid={Boolean(errors.yearsExperience)}
                  onChange={(e) => change({ yearsExperience: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Live-in or live-out" htmlFor="profile-liveArrangement" error={errors.liveArrangement}>
                <select
                  id="profile-liveArrangement"
                  value={form.liveArrangement}
                  onChange={(e) => change({ liveArrangement: e.target.value })}
                  className={inputClass}
                >
                  {ARRANGEMENT_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Work schedule" htmlFor="profile-workSchedule" error={errors.workSchedule}>
                <select
                  id="profile-workSchedule"
                  value={form.workSchedule}
                  onChange={(e) => change({ workSchedule: e.target.value })}
                  className={inputClass}
                >
                  {SCHEDULE_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <fieldset>
              <legend className="text-[13px] font-semibold text-slate-800">Languages</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGUAGE_OPTIONS.map(([code, label]) => (
                  <label
                    key={code}
                    className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={form.languages.includes(code)}
                      onChange={(e) => toggle('languages', code, e.target.checked)}
                      className="h-4 w-4 accent-[#142B4A]"
                    />
                    {label}
                  </label>
                ))}
              </div>
              {errors.languages ? <p className="mt-1.5 text-xs font-medium text-red-700">{errors.languages}</p> : null}
            </fieldset>
            <Field label="Other languages" htmlFor="profile-languagesOther" error={errors.languagesOther} optional>
              <input
                id="profile-languagesOther"
                value={form.languagesOther}
                aria-invalid={Boolean(errors.languagesOther)}
                onChange={(e) => change({ languagesOther: e.target.value })}
                className={inputClass}
              />
            </Field>
            <ImageUploadField
              label="Profile photo"
              value={form.photoUrl}
              onChange={(photoUrl) => change({ photoUrl })}
              onBusyChange={setUploading}
              error={errors.photoUrl}
            />
          </div>
        </Section>

        <Section id="profile-work" title="Work and services">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px_90px]">
            <Field label="Service area" htmlFor="profile-serviceArea" error={errors.serviceArea} optional>
              <input
                id="profile-serviceArea"
                value={form.serviceArea}
                aria-invalid={Boolean(errors.serviceArea)}
                onChange={(e) => change({ serviceArea: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Starting rate" htmlFor="profile-baseRate" error={errors.baseRate} optional>
              <input
                id="profile-baseRate"
                type="number"
                min={0}
                inputMode="decimal"
                value={form.baseRate}
                aria-invalid={Boolean(errors.baseRate)}
                onChange={(e) => change({ baseRate: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Currency" htmlFor="profile-currency">
              <select
                id="profile-currency"
                value={form.currency}
                onChange={(e) => change({ currency: e.target.value as 'ETB' | 'USD' })}
                className={inputClass}
              >
                <option value="ETB">ETB</option>
                <option value="USD">USD</option>
              </select>
            </Field>
          </div>
          <fieldset className="mt-5">
            <legend className="text-[13px] font-semibold text-slate-800">Assigned services</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {services.map((s) => (
                <label
                  key={s.id}
                  className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={form.serviceIds.includes(s.id)}
                    onChange={(e) => toggle('serviceIds', s.id, e.target.checked)}
                    className="h-4 w-4 accent-[#142B4A]"
                  />
                  {s.name}
                </label>
              ))}
            </div>
          </fieldset>
        </Section>

        <Section id="profile-status" title="Availability">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status" htmlFor="profile-status-select">
              <select
                id="profile-status-select"
                value={form.status}
                onChange={(e) => change({ status: e.target.value })}
                className={inputClass}
              >
                <option value="active">Active</option>
                <option value="unavailable">Unavailable</option>
                <option value="inactive">Inactive</option>
                {/* Suspend and Reactivate are the only ways to change a suspension. */}
                {initial.status === 'suspended' ? <option value="suspended">Suspended</option> : null}
              </select>
            </Field>
            <Field
              label="Eligibility"
              htmlFor="profile-eligibility"
              error={errors.eligibility}
              hint="Use Make bookable at the top of the page to make this worker eligible, and Suspend or Reactivate to change a suspension."
            >
              <select
                id="profile-eligibility"
                value={form.eligibility}
                aria-invalid={Boolean(errors.eligibility)}
                onChange={(e) => change({ eligibility: e.target.value })}
                className={inputClass}
              >
                <option value="pending_review">Pending review</option>
                {initial.eligibility === 'eligible' ? <option value="eligible">Eligible</option> : null}
                <option value="restricted">Restricted</option>
                {initial.eligibility === 'suspended' ? <option value="suspended">Suspended</option> : null}
              </select>
            </Field>
          </div>
        </Section>
      </div>

      <aside className="min-w-0">
        <div className="space-y-3 [overflow-wrap:anywhere] lg:sticky lg:top-24">
          <h2 className="text-[13px] font-semibold text-slate-800">What clients see</h2>
          <WorkerTrustCard worker={preview} labels={TRUST_LABELS} size="full" />
          <p className="text-xs leading-5 text-slate-500">
            Updates as you type. The display name, badges and job count come from the saved record.
          </p>
        </div>
      </aside>

      <div className="lg:col-span-2">
        <SaveBar visible={dirty} busy={busy || uploading} onDiscard={() => setForm(initial)} onSave={() => void save()} />
      </div>
    </div>
  );
};
