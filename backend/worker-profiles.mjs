// Admin API for worker profiles: identity and CV, Fayda national ID, consent and bookability.
// The Fayda number is stored encrypted and is only ever returned by the audited reveal route.
import { decryptField, encryptField, hashField, normalizeFayda } from './field-crypto.mjs';
import { BOOKABLE_SQL, TRUST_COLUMNS_SQL, toPublicTrust } from './worker-trust.mjs';

const NOT_FOUND = 'Professional not found.';
const LANGUAGE_CODES = ['am', 'om', 'ti', 'en'];
const FAYDA_FORMAT_MESSAGE = 'Enter the 12-digit FIN or 16-digit FAN from the Fayda card.';
const NOT_BOOKABLE_MESSAGE = 'Complete the checklist before making this worker bookable.';
const MAX_ENTRIES = 20;

// [camelCase key, column, max length]. Free-text identity and CV fields.
const TEXT_FIELDS = [
  ['firstName', 'first_name', 60],
  ['fathersName', 'fathers_name', 60],
  ['grandfathersName', 'grandfathers_name', 60],
  ['phone', 'phone', 30],
  ['addressSubcity', 'address_subcity', 80],
  ['addressWoreda', 'address_woreda', 80],
  ['addressKebele', 'address_kebele', 80],
  ['addressHouseNumber', 'address_house_number', 40],
  ['educationLevel', 'education_level', 80],
  ['languagesOther', 'languages_other', 80],
  ['emergencyName', 'emergency_name', 120],
  ['emergencyRelationship', 'emergency_relationship', 60],
  ['emergencyPhone', 'emergency_phone', 30],
  ['guarantorName', 'guarantor_name', 120],
  ['guarantorRelationship', 'guarantor_relationship', 60],
  ['guarantorPhone', 'guarantor_phone', 30],
  ['guarantorAddress', 'guarantor_address', 200],
  ['bio', 'bio', 400],
  ['bioAm', 'bio_am', 400],
  ['photoUrl', 'photo_url', 1000],
  ['serviceArea', 'service_area', 160],
];
const PHONE_KEYS = ['phone', 'emergencyPhone', 'guarantorPhone'];
const PROFILE_KEYS = [
  ...TEXT_FIELDS.map(([key]) => key),
  'gender',
  'dateOfBirth',
  'yearsExperience',
  'languages',
  'liveArrangement',
  'workSchedule',
];

const POLICE_VALID = `d.document_type='police_clearance' AND d.review_status='approved' AND d.expires_at>=CURRENT_DATE`;
const POLICE_STATE_SQL = `CASE
  WHEN EXISTS(SELECT 1 FROM worker_documents d WHERE d.worker_id=w.id AND ${POLICE_VALID}) THEN 'valid'
  WHEN EXISTS(SELECT 1 FROM worker_documents d WHERE d.worker_id=w.id AND d.document_type='police_clearance' AND d.review_status='pending') THEN 'pending'
  WHEN EXISTS(SELECT 1 FROM worker_documents d WHERE d.worker_id=w.id AND d.document_type='police_clearance' AND d.review_status IN ('approved','expired')) THEN 'expired'
  ELSE 'missing' END`;
const POLICE_EXPIRES_SQL = `(SELECT max(d.expires_at) FROM worker_documents d WHERE d.worker_id=w.id AND d.document_type='police_clearance' AND d.review_status='approved')`;
const CHECKLIST_SQL = `(w.consent_recorded_at IS NOT NULL) AS consent,
  (w.fayda_number_hash IS NOT NULL) AS "faydaNumber",
  (w.fayda_verified_at IS NOT NULL) AS "faydaVerified",
  ${POLICE_STATE_SQL} AS "policeClearance",
  to_char(${POLICE_EXPIRES_SQL},'YYYY-MM-DD') AS "policeExpiresOn",
  (w.date_of_birth IS NOT NULL AND w.date_of_birth <= (CURRENT_DATE - INTERVAL '18 years')::date) AS adult,
  EXISTS(SELECT 1 FROM worker_services ws WHERE ws.worker_id=w.id AND ws.qualification_status='verified') AS services`;

// Warning codes for the staff list. Deliberately codes only: no Fayda data leaves the server in a list.
export const WORKER_WARNINGS_SQL = `array_remove(ARRAY[
  CASE WHEN w.consent_recorded_at IS NULL THEN 'no_consent' END,
  CASE WHEN w.fayda_number_hash IS NULL THEN 'fayda_missing' END,
  CASE WHEN w.fayda_number_hash IS NOT NULL AND w.fayda_verified_at IS NULL THEN 'fayda_unverified' END,
  CASE ${POLICE_STATE_SQL} WHEN 'missing' THEN 'police_missing' WHEN 'pending' THEN 'police_pending' WHEN 'expired' THEN 'police_expired' END,
  CASE WHEN ${POLICE_STATE_SQL}='valid' AND ${POLICE_EXPIRES_SQL} <= CURRENT_DATE + 30 THEN 'police_expiring' END
]::text[], NULL) AS warnings`;
export const WORKER_BOOKABLE_LIST_SQL = `(w.operational_status='active' AND w.eligibility_status='eligible' AND ${BOOKABLE_SQL}) AS bookable`;

const MISSING_MESSAGES = {
  consent: 'Record the worker consent.',
  faydaNumber: 'Add the Fayda number.',
  faydaVerified: 'Verify the Fayda ID.',
  policeClearance: 'Upload an approved police clearance that has not expired.',
  adult: 'Add a date of birth showing the worker is 18 or older.',
  services: 'Assign at least one verified service.',
};

export async function loadChecklist(db, workerId) {
  const { rows } = await db.query(`SELECT ${CHECKLIST_SQL} FROM workers w WHERE w.id=$1`, [workerId]);
  return rows[0] ?? null;
}

// Names of checklist items that still block making the worker bookable.
export function missingChecklistItems(checklist) {
  return Object.keys(MISSING_MESSAGES).filter((key) =>
    key === 'policeClearance' ? checklist.policeClearance !== 'valid' : !checklist[key],
  );
}

export function missingChecklistFields(checklist) {
  return Object.fromEntries(missingChecklistItems(checklist).map((key) => [key, MISSING_MESSAGES[key]]));
}

function parseIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function adultCutoffIso() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - 18);
  return date.toISOString().slice(0, 10);
}

const cleanText = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');

export function registerWorkerProfileRoutes(app, { pool, staffAuth, apiError, asyncRoute, phonePattern }) {
  const base = '/api/management/workers/:id';

  async function withTransaction(fn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  const audit = (db, req, action, workerId, reason, metadata = {}) =>
    db.query(
      "INSERT INTO audit_logs(actor,action,entity_type,entity_id,reason,metadata) VALUES($1,$2,'worker',$3,$4,$5::jsonb)",
      [req.staff.email, action, workerId, reason, JSON.stringify(metadata)],
    );

  const workerExists = async (id) =>
    Boolean((await pool.query('SELECT 1 FROM workers WHERE id=$1', [id])).rows[0]);

  async function loadProfile(db, id) {
    const columns = TEXT_FIELDS.map(([key, column]) => `w.${column} AS "${key}"`).join(',');
    return (
      await db.query(
        `SELECT w.id,w.worker_code AS "workerCode",w.full_name AS "fullName",${columns},
          w.gender,to_char(w.date_of_birth,'YYYY-MM-DD') AS "dateOfBirth",w.years_experience AS "yearsExperience",
          w.languages,w.live_arrangement AS "liveArrangement",w.work_schedule AS "workSchedule",
          w.fayda_last4 AS "faydaLast4",w.fayda_verified_at AS "faydaVerifiedAt",fv.full_name AS "faydaVerifiedBy",
          w.consent_recorded_at AS "consentRecordedAt",cr.full_name AS "consentRecordedBy",
          to_char(w.agreement_signed_on,'YYYY-MM-DD') AS "agreementSignedOn",
          w.operational_status AS status,w.eligibility_status AS eligibility,
          (w.operational_status='active' AND w.eligibility_status='eligible' AND ${BOOKABLE_SQL}) AS bookable
         FROM workers w
         LEFT JOIN staff_users fv ON fv.id=w.fayda_verified_by
         LEFT JOIN staff_users cr ON cr.id=w.consent_recorded_by
         WHERE w.id=$1`,
        [id],
      )
    ).rows[0];
  }

  // Returns { values, fields }; fields is non-empty when validation failed.
  function validateProfile(input) {
    const fields = {};
    const values = {};
    for (const [key, , max] of TEXT_FIELDS) {
      const raw = input[key];
      if (raw !== undefined && raw !== null && typeof raw !== 'string') {
        fields[key] = 'Enter text for this field.';
        continue;
      }
      const text = String(raw ?? '').trim();
      if (text.length > max) fields[key] = `Use ${max} characters or fewer.`;
      values[key] = text;
    }
    for (const key of ['firstName', 'fathersName']) if (!values[key]) fields[key] ??= 'This field is required.';
    if (values.bio.length > 400) fields.bio = 'Use 400 characters or fewer.';
    if (values.bioAm.length > 400) fields.bioAm = 'Use 400 characters or fewer.';
    for (const key of PHONE_KEYS)
      if (values[key] && !phonePattern.test(values[key])) fields[key] ??= 'Enter a valid phone number.';

    const gender = input.gender === '' ? null : input.gender;
    if (gender !== undefined && gender !== null && !['female', 'male'].includes(gender))
      fields.gender = 'Choose female or male.';
    values.gender = gender ?? null;

    const dob = input.dateOfBirth === '' ? null : input.dateOfBirth;
    if (dob === undefined || dob === null) values.dateOfBirth = null;
    else if (parseIsoDate(dob) === null) fields.dateOfBirth = 'Enter a valid date of birth.';
    else if (dob > adultCutoffIso()) fields.dateOfBirth = 'Workers must be 18 or older.';
    else values.dateOfBirth = dob;

    const years = input.yearsExperience === '' ? null : input.yearsExperience;
    if (years === undefined || years === null) values.yearsExperience = null;
    else if (!Number.isInteger(Number(years)) || Number(years) < 0 || Number(years) > 60)
      fields.yearsExperience = 'Enter a whole number from 0 to 60.';
    else values.yearsExperience = Number(years);

    const languages = input.languages ?? [];
    if (!Array.isArray(languages) || languages.some((code) => !LANGUAGE_CODES.includes(code)))
      fields.languages = 'Choose from Amharic, Oromo, Tigrinya and English.';
    else values.languages = [...new Set(languages)];

    for (const [key, allowed, message] of [
      ['liveArrangement', ['live_in', 'live_out', 'either'], 'Choose a live-in or live-out option.'],
      ['workSchedule', ['full_time', 'part_time', 'either'], 'Choose a work schedule.'],
    ]) {
      const value = input[key] === '' ? null : input[key];
      if (value !== undefined && value !== null && !allowed.includes(value)) fields[key] = message;
      values[key] = value ?? null;
    }
    return { values, fields };
  }

  function validateDateRange(entry, prefix, fields) {
    for (const key of ['startedOn', 'endedOn']) {
      const value = entry[key] === '' ? null : entry[key];
      if (value !== undefined && value !== null && parseIsoDate(value) === null)
        fields[`${prefix}.${key}`] = 'Enter a valid date.';
    }
    if (!fields[`${prefix}.startedOn`] && !fields[`${prefix}.endedOn`] && entry.startedOn && entry.endedOn && entry.endedOn < entry.startedOn)
      fields[`${prefix}.endedOn`] = 'The end date cannot be before the start date.';
  }

  const listWorkHistory = async (db, id) =>
    (
      await db.query(
        `SELECT id,role,employer,to_char(started_on,'YYYY-MM-DD') AS "startedOn",to_char(ended_on,'YYYY-MM-DD') AS "endedOn",referee_name AS "refereeName",referee_phone AS "refereePhone" FROM worker_work_history WHERE worker_id=$1 ORDER BY display_order,created_at`,
        [id],
      )
    ).rows;
  const listTrainings = async (db, id) =>
    (
      await db.query(
        `SELECT id,name,issuer,year,document_id AS "documentId" FROM worker_trainings WHERE worker_id=$1 ORDER BY display_order`,
        [id],
      )
    ).rows;

  app.get(
    `${base}/profile`,
    staffAuth('workers.read'),
    asyncRoute(async (req, res) => {
      const profile = await loadProfile(pool, req.params.id);
      if (!profile) return apiError(res, 404, NOT_FOUND);
      const { bookable, ...rest } = profile;
      const checklist = await loadChecklist(pool, req.params.id);
      const documents = (
        await pool.query(
          `SELECT d.id,d.document_type AS type,d.review_status AS status,to_char(d.issued_on,'YYYY-MM-DD') AS "issuedOn",to_char(d.expires_at,'YYYY-MM-DD') AS "expiresOn",d.review_reason AS "reviewReason",d.reviewed_at AS "reviewedAt",d.created_at AS "createdAt",f.original_filename AS filename,f.mime_type AS "mimeType" FROM worker_documents d JOIN file_attachments f ON f.id=d.file_id WHERE d.worker_id=$1 ORDER BY d.created_at DESC`,
          [req.params.id],
        )
      ).rows;
      const trustRow = (await pool.query(`SELECT ${TRUST_COLUMNS_SQL} FROM workers w WHERE w.id=$1`, [req.params.id])).rows[0];
      res.json({
        profile: rest,
        workHistory: await listWorkHistory(pool, req.params.id),
        trainings: await listTrainings(pool, req.params.id),
        documents,
        checklist,
        bookable,
        trust: toPublicTrust(trustRow, res.locals?.uiLocale || 'en'),
      });
    }),
  );

  app.put(
    `${base}/profile`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      const current = await loadProfile(pool, req.params.id);
      if (!current) return apiError(res, 404, NOT_FOUND);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const merged = {};
      for (const key of PROFILE_KEYS) merged[key] = body[key] !== undefined ? body[key] : current[key];
      const { values, fields } = validateProfile(merged);
      if (Object.keys(fields).length) return apiError(res, 400, 'Check the highlighted profile fields.', fields);
      const fullName = cleanText(`${values.firstName} ${values.fathersName} ${values.grandfathersName}`);
      const changed = PROFILE_KEYS.filter((key) => JSON.stringify(values[key] ?? null) !== JSON.stringify(current[key] ?? null));
      await withTransaction(async (client) => {
        const textSets = TEXT_FIELDS.map(([, column], index) => `${column}=$${index + 3}`);
        const offset = TEXT_FIELDS.length + 3;
        await client.query(
          `UPDATE workers SET full_name=$2,${textSets.join(',')},gender=$${offset},date_of_birth=$${offset + 1},years_experience=$${offset + 2},languages=$${offset + 3},live_arrangement=$${offset + 4},work_schedule=$${offset + 5},updated_at=now() WHERE id=$1`,
          [
            req.params.id,
            fullName,
            ...TEXT_FIELDS.map(([key]) => values[key]),
            values.gender,
            values.dateOfBirth,
            values.yearsExperience,
            values.languages,
            values.liveArrangement,
            values.workSchedule,
          ],
        );
        await audit(client, req, 'worker.profile_updated', req.params.id, 'Worker profile updated', { fields: changed });
      });
      res.json({ ok: true });
    }),
  );

  app.put(
    `${base}/work-history`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      if (!(await workerExists(req.params.id))) return apiError(res, 404, NOT_FOUND);
      const entries = req.body?.entries;
      if (!Array.isArray(entries) || entries.length > MAX_ENTRIES)
        return apiError(res, 400, `Send up to ${MAX_ENTRIES} work history entries.`, { entries: `Send up to ${MAX_ENTRIES} entries.` });
      const fields = {};
      const clean = entries.map((entry, index) => {
        const item = entry && typeof entry === 'object' ? entry : {};
        const prefix = `entries.${index}`;
        const text = (key, max) => {
          const value = String(item[key] ?? '').trim();
          if (value.length > max) fields[`${prefix}.${key}`] = `Use ${max} characters or fewer.`;
          return value;
        };
        const role = text('role', 120);
        if (!role) fields[`${prefix}.role`] ??= 'This field is required.';
        const refereePhone = text('refereePhone', 30);
        if (refereePhone && !phonePattern.test(refereePhone)) fields[`${prefix}.refereePhone`] = 'Enter a valid phone number.';
        validateDateRange(item, prefix, fields);
        return {
          role,
          employer: text('employer', 120),
          startedOn: item.startedOn || null,
          endedOn: item.endedOn || null,
          refereeName: text('refereeName', 120),
          refereePhone,
        };
      });
      if (Object.keys(fields).length) return apiError(res, 400, 'Check the work history entries.', fields);
      await withTransaction(async (client) => {
        await client.query('DELETE FROM worker_work_history WHERE worker_id=$1', [req.params.id]);
        for (const [index, entry] of clean.entries())
          await client.query(
            'INSERT INTO worker_work_history(worker_id,role,employer,started_on,ended_on,referee_name,referee_phone,display_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
            [req.params.id, entry.role, entry.employer, entry.startedOn, entry.endedOn, entry.refereeName, entry.refereePhone, index],
          );
        await audit(client, req, 'worker.profile_updated', req.params.id, 'Worker work history updated', {
          section: 'work_history',
          count: clean.length,
        });
      });
      res.json({ workHistory: await listWorkHistory(pool, req.params.id) });
    }),
  );

  app.put(
    `${base}/trainings`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      if (!(await workerExists(req.params.id))) return apiError(res, 404, NOT_FOUND);
      const entries = req.body?.entries;
      if (!Array.isArray(entries) || entries.length > MAX_ENTRIES)
        return apiError(res, 400, `Send up to ${MAX_ENTRIES} trainings.`, { entries: `Send up to ${MAX_ENTRIES} entries.` });
      const certificates = new Set(
        (
          await pool.query("SELECT id FROM worker_documents WHERE worker_id=$1 AND document_type='training_certificate'", [req.params.id])
        ).rows.map((row) => row.id),
      );
      const fields = {};
      const clean = entries.map((entry, index) => {
        const item = entry && typeof entry === 'object' ? entry : {};
        const prefix = `entries.${index}`;
        const name = String(item.name ?? '').trim();
        const issuer = String(item.issuer ?? '').trim();
        if (!name) fields[`${prefix}.name`] = 'This field is required.';
        if (name.length > 120) fields[`${prefix}.name`] = 'Use 120 characters or fewer.';
        if (issuer.length > 120) fields[`${prefix}.issuer`] = 'Use 120 characters or fewer.';
        const year = item.year === undefined || item.year === null || item.year === '' ? null : Number(item.year);
        if (year !== null && (!Number.isInteger(year) || year < 1950 || year > 2100))
          fields[`${prefix}.year`] = 'Enter a year between 1950 and 2100.';
        const documentId = item.documentId || null;
        if (documentId && !certificates.has(documentId))
          fields[`${prefix}.documentId`] = 'Choose a training certificate uploaded for this worker.';
        return { name, issuer, year, documentId };
      });
      if (Object.keys(fields).length) return apiError(res, 400, 'Check the training entries.', fields);
      await withTransaction(async (client) => {
        await client.query('DELETE FROM worker_trainings WHERE worker_id=$1', [req.params.id]);
        for (const [index, entry] of clean.entries())
          await client.query(
            'INSERT INTO worker_trainings(worker_id,name,issuer,year,document_id,display_order) VALUES($1,$2,$3,$4,$5,$6)',
            [req.params.id, entry.name, entry.issuer, entry.year, entry.documentId, index],
          );
        await audit(client, req, 'worker.profile_updated', req.params.id, 'Worker trainings updated', {
          section: 'trainings',
          count: clean.length,
        });
      });
      res.json({ trainings: await listTrainings(pool, req.params.id) });
    }),
  );

  app.put(
    `${base}/fayda`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      if (!(await workerExists(req.params.id))) return apiError(res, 404, NOT_FOUND);
      const number = normalizeFayda(req.body?.number);
      if (!number) return apiError(res, 400, FAYDA_FORMAT_MESSAGE, { number: FAYDA_FORMAT_MESSAGE });
      const hash = hashField(number);
      const duplicate = async () => {
        const owner = (
          await pool.query('SELECT worker_code FROM workers WHERE fayda_number_hash=$1 AND id<>$2', [hash, req.params.id])
        ).rows[0];
        return owner
          ? apiError(res, 409, `This Fayda number is already registered to ${owner.worker_code || 'another worker'}.`, null, 'FAYDA_DUPLICATE')
          : null;
      };
      if (await duplicate()) return;
      const last4 = number.slice(-4);
      try {
        await withTransaction(async (client) => {
          await client.query(
            'UPDATE workers SET fayda_number_encrypted=$2,fayda_number_hash=$3,fayda_last4=$4,fayda_verified_at=NULL,fayda_verified_by=NULL,updated_at=now() WHERE id=$1',
            [req.params.id, encryptField(number), hash, last4],
          );
          await audit(client, req, 'worker.fayda_set', req.params.id, 'Fayda number recorded', { last4 });
        });
      } catch (error) {
        if (error?.code === '23505' && (await duplicate())) return;
        throw error;
      }
      res.json({ ok: true, faydaLast4: last4 });
    }),
  );

  app.post(
    `${base}/fayda/verify`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      const worker = (await pool.query('SELECT fayda_number_hash,fayda_last4 FROM workers WHERE id=$1', [req.params.id])).rows[0];
      if (!worker) return apiError(res, 404, NOT_FOUND);
      const card = (
        await pool.query(
          "SELECT 1 FROM worker_documents WHERE worker_id=$1 AND document_type='fayda_front' AND review_status<>'rejected' LIMIT 1",
          [req.params.id],
        )
      ).rows[0];
      if (!worker.fayda_number_hash || !card)
        return apiError(res, 409, 'Add the Fayda number and upload the front of the card before verifying.', null, 'FAYDA_NOT_READY');
      await withTransaction(async (client) => {
        await client.query('UPDATE workers SET fayda_verified_at=now(),fayda_verified_by=$2,updated_at=now() WHERE id=$1', [
          req.params.id,
          req.staff.id,
        ]);
        await audit(client, req, 'worker.fayda_verified', req.params.id, 'Fayda ID verified', { last4: worker.fayda_last4 });
      });
      res.json({ ok: true });
    }),
  );

  app.post(
    `${base}/fayda/reveal`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      const worker = (await pool.query('SELECT fayda_number_encrypted FROM workers WHERE id=$1', [req.params.id])).rows[0];
      if (!worker) return apiError(res, 404, NOT_FOUND);
      if (!worker.fayda_number_encrypted) return apiError(res, 404, 'No Fayda number is on file for this worker.', null, 'FAYDA_MISSING');
      const number = decryptField(worker.fayda_number_encrypted);
      // Audit first: if the log cannot be written the number is not released.
      await audit(pool, req, 'worker.fayda_revealed', req.params.id, 'Fayda number revealed to staff');
      res.setHeader('Cache-Control', 'no-store');
      res.json({ number });
    }),
  );

  app.post(
    `${base}/consent`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      if (!(await workerExists(req.params.id))) return apiError(res, 404, NOT_FOUND);
      const given = req.body?.agreementSignedOn;
      const signedOn = given === undefined || given === null || given === '' ? null : parseIsoDate(given);
      if (given && (signedOn === null || signedOn > todayIso()))
        return apiError(res, 400, 'Enter a valid agreement date that is not in the future.', {
          agreementSignedOn: 'Enter a valid date that is not in the future.',
        });
      await withTransaction(async (client) => {
        await client.query(
          'UPDATE workers SET consent_recorded_at=now(),consent_recorded_by=$2,agreement_signed_on=COALESCE($3::date,agreement_signed_on),updated_at=now() WHERE id=$1',
          [req.params.id, req.staff.id, signedOn],
        );
        await audit(client, req, 'worker.consent_recorded', req.params.id, 'Worker consent recorded', { agreementSignedOn: signedOn });
      });
      res.json({ ok: true });
    }),
  );

  app.post(
    `${base}/make-bookable`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      const checklist = await loadChecklist(pool, req.params.id);
      if (!checklist) return apiError(res, 404, NOT_FOUND);
      const state = (
        await pool.query('SELECT operational_status,eligibility_status FROM workers WHERE id=$1', [req.params.id])
      ).rows[0];
      if (
        state.operational_status === 'suspended' ||
        ['suspended', 'restricted'].includes(state.eligibility_status)
      )
        return apiError(
          res,
          409,
          'This worker is suspended. Reactivate them before making them bookable.',
          null,
          'WORKER_SUSPENDED',
        );
      if (missingChecklistItems(checklist).length)
        return apiError(res, 409, NOT_BOOKABLE_MESSAGE, missingChecklistFields(checklist), 'WORKER_NOT_READY');
      await withTransaction(async (client) => {
        await client.query("UPDATE workers SET eligibility_status='eligible',operational_status='active',updated_at=now() WHERE id=$1", [
          req.params.id,
        ]);
        await audit(client, req, 'worker.made_bookable', req.params.id, 'Worker made bookable');
      });
      res.json({ ok: true });
    }),
  );
}

export { NOT_BOOKABLE_MESSAGE };
