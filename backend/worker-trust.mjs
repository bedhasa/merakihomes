// Bookability and the public trust payload.
// Clients only ever see a display name ("Tigist A.") and verification badges, never private data.

const POLICE_CLEARANCE_VALID_SQL = `EXISTS(SELECT 1 FROM worker_documents d WHERE d.worker_id=w.id AND d.document_type='police_clearance' AND d.review_status='approved' AND d.expires_at>=CURRENT_DATE)`;

// SQL boolean over alias `w`: a worker is bookable only when fully verified.
export const BOOKABLE_SQL = `w.consent_recorded_at IS NOT NULL AND w.fayda_verified_at IS NOT NULL AND ${POLICE_CLEARANCE_VALID_SQL}`;

// Select list over alias `w`; only these columns are ever read for the public trust card.
export const TRUST_COLUMNS_SQL = `w.first_name AS "firstName",w.fathers_name AS "fathersName",w.full_name AS "fullName",w.bio AS "bio",w.bio_am AS "bioAm",w.years_experience AS "yearsExperience",w.languages AS "languages",w.languages_other AS "languagesOther",w.live_arrangement AS "liveArrangement",w.work_schedule AS "workSchedule",
  (w.fayda_verified_at IS NOT NULL) AS "faydaVerified",
  ${POLICE_CLEARANCE_VALID_SQL} AS "policeClearance",
  (w.guarantor_name<>'' AND EXISTS(SELECT 1 FROM worker_documents d WHERE d.worker_id=w.id AND d.document_type='guarantee_letter' AND d.review_status='approved')) AS "guarantor",
  EXISTS(SELECT 1 FROM worker_documents d WHERE d.worker_id=w.id AND d.document_type='medical_certificate' AND d.review_status='approved' AND (d.expires_at IS NULL OR d.expires_at>=CURRENT_DATE)) AS "medical",
  (SELECT count(*)::int FROM booking_assignments ba WHERE ba.worker_id=w.id AND ba.assignment_status='completed') AS "jobsCompleted",
  w.created_at AS "memberSince"`;

export function displayName({ firstName, fathersName, fullName } = {}) {
  const first = String(firstName ?? '').trim();
  const father = String(fathersName ?? '').trim();
  if (first) return father ? `${first} ${[...father][0].toUpperCase()}.` : first;
  const parts = String(fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${[...parts[1]][0].toUpperCase()}.`;
}

export function toPublicTrust(row, locale = 'en') {
  return {
    name: displayName(row),
    bio: locale === 'am' && row.bioAm ? row.bioAm : row.bio,
    yearsExperience: row.yearsExperience,
    languages: row.languages,
    languagesOther: row.languagesOther,
    liveArrangement: row.liveArrangement,
    workSchedule: row.workSchedule,
    badges: {
      faydaVerified: Boolean(row.faydaVerified),
      policeClearance: Boolean(row.policeClearance),
      guarantor: Boolean(row.guarantor),
      medical: Boolean(row.medical),
    },
    jobsCompleted: row.jobsCompleted,
    memberSince: row.memberSince,
  };
}
