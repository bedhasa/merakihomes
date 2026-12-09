/**
 * The booking draft kept in sessionStorage, so a reload, a visit to another page or the browser's Back
 * button never loses what the customer typed. sessionStorage, not localStorage: this is personal data
 * and the phone may be shared, so the draft ends with the tab. Pure parts only; RequestFlow does the I/O.
 */
import { isBookingStep, type BookingStep } from './request';
import { isFutureVisit } from './dateSlots';

export const DRAFT_KEY = 'meraki.bookingDraft.v1';

export type LocationMethod = 'manual' | 'search' | 'map';

export type BookingDraft = {
  step: BookingStep;
  serviceId: string;
  packageId: string;
  answers: Record<string, string>;
  details: string;
  visitAt: string;
  area: string;
  /** The optional nearest known landmark. */
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  locationMethod: LocationMethod;
  workerMode: 'meraki_matched' | 'customer_selected';
  preferredWorkerId: string;
  name: string;
  phone: string;
  email: string;
};

export const EMPTY_DRAFT: BookingDraft = {
  step: 1,
  serviceId: '',
  packageId: '',
  answers: {},
  details: '',
  visitAt: '',
  area: '',
  landmark: '',
  latitude: null,
  longitude: null,
  locationMethod: 'manual',
  workerMode: 'meraki_matched',
  preferredWorkerId: '',
  name: '',
  phone: '',
  email: '',
};

export function serializeDraft(draft: BookingDraft): string {
  return JSON.stringify({ v: 1, ...draft });
}

const text = (value: unknown, max = 1000) => (typeof value === 'string' ? value.slice(0, max) : '');
const coordinate = (value: unknown, limit: number) =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit ? value : null;

/** Reads a stored draft, keeping only well-formed fields. Anything unreadable gives null. */
export function parseDraft(raw: string | null): BookingDraft | null {
  if (!raw) return null;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || data.v !== 1) return null;
  const answers: Record<string, string> = {};
  if (data.answers && typeof data.answers === 'object' && !Array.isArray(data.answers))
    for (const [key, value] of Object.entries(data.answers as Record<string, unknown>))
      if (typeof value === 'string') answers[key.slice(0, 80)] = value.slice(0, 300);
  let latitude = coordinate(data.latitude, 90);
  let longitude = coordinate(data.longitude, 180);
  if (latitude === null || longitude === null) latitude = longitude = null;
  const method = data.locationMethod;
  return {
    step: isBookingStep(data.step) ? data.step : 1,
    serviceId: text(data.serviceId, 80),
    packageId: text(data.packageId, 80),
    answers,
    details: text(data.details),
    visitAt: text(data.visitAt, 16),
    area: text(data.area, 120),
    // Older drafts kept a street address apart from the landmark; both now read as the landmark.
    landmark: [text(data.address, 300).trim(), text(data.landmark, 160).trim()].filter(Boolean).join(', ').slice(0, 160),
    latitude,
    longitude,
    locationMethod: method === 'search' || method === 'map' ? method : 'manual',
    workerMode: data.workerMode === 'customer_selected' ? 'customer_selected' : 'meraki_matched',
    preferredWorkerId: text(data.preferredWorkerId, 80),
    name: text(data.name, 120),
    phone: text(data.phone, 40),
    email: text(data.email, 254),
  };
}

type RestoreOptions = {
  /** `?service=` and `?package=` from a "Book now" link: a fresh choice that replaces the draft's service. */
  presetServiceId?: string | null;
  presetPackageId?: string | null;
  now: Date;
};

/**
 * Starts the form from a stored draft and the link the customer arrived with. A link that names a
 * different service starts that service afresh but keeps the time, address and contact details.
 * A time that has passed is dropped, and so is a chosen professional, who was only free at that time.
 */
export function restoreDraft(stored: BookingDraft | null, options: RestoreOptions): BookingDraft {
  const draft: BookingDraft = { ...EMPTY_DRAFT, ...(stored ?? {}) };
  const preset = options.presetServiceId || '';
  if (preset && preset !== draft.serviceId) {
    draft.serviceId = preset;
    draft.packageId = options.presetPackageId || '';
    draft.answers = {};
    draft.details = '';
    draft.workerMode = 'meraki_matched';
    draft.preferredWorkerId = '';
    draft.step = 1;
  } else if (preset && options.presetPackageId) {
    draft.packageId = options.presetPackageId;
    // A package chosen from its service detail is a fresh booking intent: reopen step one with it selected.
    draft.step = 1;
  }
  if (draft.visitAt && !isFutureVisit(draft.visitAt, options.now)) {
    draft.visitAt = '';
    draft.preferredWorkerId = '';
  }
  return draft;
}

/** Drops a stored service that is no longer in the catalogue, with everything that depended on it. */
export function dropMissingService(draft: BookingDraft, serviceIds: string[]): BookingDraft {
  if (!draft.serviceId || serviceIds.includes(draft.serviceId)) return draft;
  return {
    ...draft,
    serviceId: '',
    packageId: '',
    answers: {},
    details: '',
    workerMode: 'meraki_matched',
    preferredWorkerId: '',
    step: 1,
  };
}

/** The step named in a URL's `?step=`, or null when it is missing or not a step. */
export function stepFromSearch(search: string): BookingStep | null {
  const value = Number(new URLSearchParams(search).get('step'));
  return isBookingStep(value) ? value : null;
}
