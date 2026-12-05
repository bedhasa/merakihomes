/**
 * Field rules for the booking form. Pure, so they can be unit tested. Each rule returns a message key
 * under `booking.validation.*`, or null when the value is fine.
 */

/** The phone rule the API applies to every booking (backend/index.mjs `phonePattern`). */
export const API_PHONE_PATTERN = /^\+?\d[\d\s()-]{6,18}$/;
const API_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ValidationKey =
  | 'name'
  | 'phone'
  | 'email'
  | 'landmark'
  | 'area'
  | 'service'
  | 'package'
  | 'answer'
  | 'answerChoice'
  | 'time'
  | 'timePassed'
  | 'worker';

/** At least two letters, in any script (Ethiopic syllables count as letters). */
export function nameError(value: string): ValidationKey | null {
  const letters = value.trim().match(/\p{L}/gu)?.length ?? 0;
  return letters >= 2 && value.trim().length <= 120 ? null : 'name';
}

const compactPhone = (value: string) => value.trim().replace(/[\s()-]/g, '');

/**
 * Ethiopian mobile numbers: 09XXXXXXXX, 07XXXXXXXX, +2519XXXXXXXX or +2517XXXXXXXX (with or without spaces).
 * A number with another country code (a relative abroad booking for family) falls back to the API's rule.
 */
export function isValidPhone(value: string): boolean {
  const phone = compactPhone(value);
  if (!API_PHONE_PATTERN.test(value.trim())) return false;
  if (/^0[79]\d{8}$/.test(phone)) return true;
  if (/^\+?251[79]\d{8}$/.test(phone)) return true;
  return /^\+(?!251)\d{7,15}$/.test(phone);
}

export function phoneError(value: string): ValidationKey | null {
  return isValidPhone(value) ? null : 'phone';
}

/** Optional; when filled in it must look like an address the API accepts. */
export function emailError(value: string): ValidationKey | null {
  const email = value.trim();
  if (!email) return null;
  return email.length <= 254 && API_EMAIL_PATTERN.test(email) ? null : 'email';
}

/** The nearest known landmark is optional; it only has a length limit (the API's own limit for landmarks). */
export const LANDMARK_MAX = 160;

export function landmarkError(value: string): ValidationKey | null {
  return value.trim().length <= LANDMARK_MAX ? null : 'landmark';
}

/** The API's address rule (backend/index.mjs): 3 to 300 characters after trimming. */
const API_ADDRESS_MIN = 3;

/**
 * The `address` the API requires, built from what the customer gave: the landmark when there is one, otherwise
 * the area's name. A landmark too short on its own ("12") goes after the area, so the address always passes.
 */
export function addressForApi(landmark: string, area: string): string {
  const near = landmark.trim().slice(0, LANDMARK_MAX);
  const place = area.trim();
  let address = near.length >= API_ADDRESS_MIN ? near : [place, near].filter(Boolean).join(', ');
  // Every known area name is long enough; this only guards a future short one.
  if (address.length < API_ADDRESS_MIN) address = `${address} area`.trim();
  return address;
}

export function isValidContact(name: string, phone: string): boolean {
  return nameError(name) === null && phoneError(phone) === null;
}
