import { ApiError } from '@shared/api';
import type { WorkerLanguage, WorkerProfile, WorkerProfileInput } from '@shared/api';

// Shared form state, validation and dirty helpers for the worker tabs.

export const SUBCITIES = [
  'Addis Ketema',
  'Akaky Kaliti',
  'Arada',
  'Bole',
  'Gullele',
  'Kirkos',
  'Kolfe Keranio',
  'Lemi Kura',
  'Lideta',
  'Nifas Silk-Lafto',
  'Yeka',
];

export const EDUCATION_LEVELS = [
  'No formal schooling',
  'Primary (grades 1 to 8)',
  'Secondary (grades 9 to 12)',
  'Vocational or TVET',
  'Diploma',
  'Degree',
];

export const LANGUAGE_OPTIONS: Array<[WorkerLanguage, string]> = [
  ['am', 'Amharic'],
  ['om', 'Afaan Oromo'],
  ['ti', 'Tigrinya'],
  ['en', 'English'],
];

export const ARRANGEMENT_OPTIONS: Array<[string, string]> = [
  ['', 'Not set'],
  ['live_in', 'Live-in'],
  ['live_out', 'Live-out'],
  ['either', 'Live-in or live-out'],
];
export const SCHEDULE_OPTIONS: Array<[string, string]> = [
  ['', 'Not set'],
  ['full_time', 'Full-time'],
  ['part_time', 'Part-time'],
  ['either', 'Full-time or part-time'],
];

export const BIO_LIMIT = 400;
// Same shape the API accepts for phone numbers.
const PHONE_PATTERN = /^\+?\d[\d\s()-]{6,18}$/;

export const isoToday = () => new Date().toISOString().slice(0, 10);
export function adultCutoff(): string {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - 18);
  return d.toISOString().slice(0, 10);
}

/** Dirty means the form no longer matches what was last saved. */
export const isDirty = (form: unknown, initial: unknown) => JSON.stringify(form) !== JSON.stringify(initial);

/** Field errors from the API, keyed like the form. Anything else becomes the form-level message. */
export const apiFieldErrors = (e: unknown): Record<string, string> =>
  e instanceof ApiError && e.fields ? e.fields : {};

export const joinNames = (first: string, father: string, grandfather: string) =>
  [first, father, grandfather]
    .map((n) => n.trim())
    .filter(Boolean)
    .join(' ');

/* ---------- Identity ---------- */

export type IdentityForm = {
  firstName: string;
  fathersName: string;
  grandfathersName: string;
  gender: '' | 'female' | 'male';
  dateOfBirth: string;
  phone: string;
  addressSubcity: string;
  addressWoreda: string;
  addressKebele: string;
  addressHouseNumber: string;
  educationLevel: string;
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
  consentGiven: boolean;
  agreementSignedOn: string;
};

export const identityFormOf = (p: WorkerProfile): IdentityForm => ({
  firstName: p.firstName,
  fathersName: p.fathersName,
  grandfathersName: p.grandfathersName,
  gender: p.gender ?? '',
  dateOfBirth: p.dateOfBirth ?? '',
  phone: p.phone,
  addressSubcity: p.addressSubcity,
  addressWoreda: p.addressWoreda,
  addressKebele: p.addressKebele,
  addressHouseNumber: p.addressHouseNumber,
  educationLevel: p.educationLevel,
  emergencyName: p.emergencyName,
  emergencyRelationship: p.emergencyRelationship,
  emergencyPhone: p.emergencyPhone,
  consentGiven: Boolean(p.consentRecordedAt),
  agreementSignedOn: p.agreementSignedOn ?? '',
});

/** The part of the identity form that goes to PUT /profile. */
export const identityPayload = (f: IdentityForm): Partial<WorkerProfileInput> => ({
  firstName: f.firstName.trim(),
  fathersName: f.fathersName.trim(),
  grandfathersName: f.grandfathersName.trim(),
  gender: f.gender || null,
  dateOfBirth: f.dateOfBirth || null,
  phone: f.phone.trim(),
  addressSubcity: f.addressSubcity,
  addressWoreda: f.addressWoreda.trim(),
  addressKebele: f.addressKebele.trim(),
  addressHouseNumber: f.addressHouseNumber.trim(),
  educationLevel: f.educationLevel,
  emergencyName: f.emergencyName.trim(),
  emergencyRelationship: f.emergencyRelationship.trim(),
  emergencyPhone: f.emergencyPhone.trim(),
});

function validateNamesAndContact(
  f: Pick<IdentityForm, 'firstName' | 'fathersName' | 'dateOfBirth' | 'phone'>,
  errors: Record<string, string>,
) {
  if (!f.firstName.trim()) errors.firstName = 'Enter the first name.';
  if (!f.fathersName.trim()) errors.fathersName = "Enter the father's name.";
  if (f.dateOfBirth && f.dateOfBirth > adultCutoff()) errors.dateOfBirth = 'Workers must be 18 or older.';
  if (f.phone.trim() && !PHONE_PATTERN.test(f.phone.trim())) errors.phone = 'Enter a valid phone number.';
}

export function validateIdentity(f: IdentityForm): Record<string, string> {
  const errors: Record<string, string> = {};
  validateNamesAndContact(f, errors);
  if (f.emergencyPhone.trim() && !PHONE_PATTERN.test(f.emergencyPhone.trim()))
    errors.emergencyPhone = 'Enter a valid phone number.';
  if (f.agreementSignedOn && f.agreementSignedOn > isoToday())
    errors.agreementSignedOn = 'The agreement date cannot be in the future.';
  return errors;
}

/** Add worker panel: the minimum to start. */
export type NewWorkerForm = {
  firstName: string;
  fathersName: string;
  grandfathersName: string;
  gender: '' | 'female' | 'male';
  dateOfBirth: string;
  phone: string;
  serviceIds: string[];
};
export const emptyNewWorker = (): NewWorkerForm => ({
  firstName: '',
  fathersName: '',
  grandfathersName: '',
  gender: '',
  dateOfBirth: '',
  phone: '',
  serviceIds: [],
});
export function validateNewWorker(f: NewWorkerForm): Record<string, string> {
  const errors: Record<string, string> = {};
  validateNamesAndContact(f, errors);
  return errors;
}

/* ---------- Profile ---------- */

export type ProfileForm = {
  bio: string;
  bioAm: string;
  yearsExperience: string;
  languages: WorkerLanguage[];
  languagesOther: string;
  liveArrangement: string;
  workSchedule: string;
  photoUrl: string;
  serviceArea: string;
  baseRate: string;
  currency: 'ETB' | 'USD';
  status: string;
  eligibility: string;
  serviceIds: string[];
};

export const profileFormOf = (
  p: WorkerProfile,
  w: { baseRate: number | null; currency: string | null },
  serviceIds: string[],
): ProfileForm => ({
  bio: p.bio,
  bioAm: p.bioAm,
  yearsExperience: p.yearsExperience == null ? '' : String(p.yearsExperience),
  languages: [...p.languages],
  languagesOther: p.languagesOther,
  liveArrangement: p.liveArrangement ?? '',
  workSchedule: p.workSchedule ?? '',
  photoUrl: p.photoUrl,
  serviceArea: p.serviceArea,
  baseRate: w.baseRate == null ? '' : String(w.baseRate),
  currency: w.currency === 'USD' ? 'USD' : 'ETB',
  status: p.status,
  eligibility: p.eligibility,
  serviceIds: [...serviceIds].sort(),
});

export function validateProfile(f: ProfileForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if (f.bio.length > BIO_LIMIT) errors.bio = `Use ${BIO_LIMIT} characters or fewer.`;
  if (f.bioAm.length > BIO_LIMIT) errors.bioAm = `Use ${BIO_LIMIT} characters or fewer.`;
  if (f.yearsExperience.trim() !== '') {
    const years = Number(f.yearsExperience);
    if (!Number.isInteger(years) || years < 0 || years > 60) errors.yearsExperience = 'Enter a whole number from 0 to 60.';
  }
  if (f.languagesOther.length > 80) errors.languagesOther = 'Use 80 characters or fewer.';
  if (f.serviceArea.length > 160) errors.serviceArea = 'Use 160 characters or fewer.';
  if (f.baseRate.trim() !== '' && !(Number(f.baseRate) >= 0)) errors.baseRate = 'Enter a rate of 0 or more, or leave it blank.';
  return errors;
}

/** The public-profile part of the profile form that goes to PUT /profile. */
export const profilePayload = (f: ProfileForm): Partial<WorkerProfileInput> => ({
  bio: f.bio.trim(),
  bioAm: f.bioAm.trim(),
  yearsExperience: f.yearsExperience.trim() === '' ? null : Number(f.yearsExperience),
  languages: f.languages,
  languagesOther: f.languagesOther.trim(),
  liveArrangement: (f.liveArrangement || null) as WorkerProfileInput['liveArrangement'],
  workSchedule: (f.workSchedule || null) as WorkerProfileInput['workSchedule'],
  photoUrl: f.photoUrl.trim(),
  serviceArea: f.serviceArea.trim(),
});

/* ---------- Guarantor ---------- */

export type GuarantorForm = {
  guarantorName: string;
  guarantorRelationship: string;
  guarantorPhone: string;
  guarantorAddress: string;
};

export const guarantorFormOf = (p: WorkerProfile): GuarantorForm => ({
  guarantorName: p.guarantorName,
  guarantorRelationship: p.guarantorRelationship,
  guarantorPhone: p.guarantorPhone,
  guarantorAddress: p.guarantorAddress,
});

export const guarantorPayload = (f: GuarantorForm): Partial<WorkerProfileInput> => ({
  guarantorName: f.guarantorName.trim(),
  guarantorRelationship: f.guarantorRelationship.trim(),
  guarantorPhone: f.guarantorPhone.trim(),
  guarantorAddress: f.guarantorAddress.trim(),
});

export function validateGuarantor(f: GuarantorForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if (f.guarantorName.trim().length > 120) errors.guarantorName = 'Use 120 characters or fewer.';
  if (f.guarantorRelationship.trim().length > 60) errors.guarantorRelationship = 'Use 60 characters or fewer.';
  if (f.guarantorAddress.trim().length > 200) errors.guarantorAddress = 'Use 200 characters or fewer.';
  if (f.guarantorPhone.trim() && !PHONE_PATTERN.test(f.guarantorPhone.trim()))
    errors.guarantorPhone = 'Enter a valid phone number.';
  return errors;
}
