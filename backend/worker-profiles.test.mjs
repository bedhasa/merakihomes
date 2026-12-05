import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes, scryptSync } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';
import { addWorkerDocument } from './test-support/workers.mjs';

process.env.FIELD_ENCRYPTION_KEY = 'a1'.repeat(32);
process.env.FIELD_HASH_KEY = 'b2'.repeat(32);

const SERVICE_ID = 'handyman_plumbing';
const FAYDA = '123456789012';

const isoDate = (offsetDays) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
const yearsAgo = (years) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  d.setUTCDate(d.getUTCDate() - 2);
  return d.toISOString().slice(0, 10);
};

async function fixture(t) {
  process.env.SESSION_SECRET = 'test-session-secret-for-worker-profiles-32-bytes!';
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true, skipMigrations: ['023'] });
  await db.query('DELETE FROM service_skill_requirements WHERE service_id=$1', [SERVICE_ID]);
  const salt = randomBytes(16);
  const hash = `scrypt$${salt.toString('hex')}$${scryptSync('StaffPassword123!', salt, 64).toString('hex')}`;
  await db.query('INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES($1,$2,$3,$4),($5,$6,$3,$7)', [
    'Demo Admin',
    'admin@example.test',
    hash,
    'admin',
    'Ops Person',
    'ops@example.test',
    'operations',
  ]);
  const server = createServer(createApp({ pool, translateCatalogue: async () => null }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.close();
    await db.close();
  });
  const signIn = async (email) => {
    const login = await fetch(`${base}/api/management/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'StaffPassword123!' }),
    });
    return { 'Content-Type': 'application/json', Cookie: login.headers.get('set-cookie').split(';')[0] };
  };
  const auth = await signIn('admin@example.test');
  const opsAuth = await signIn('ops@example.test');
  const call = async (method, path, body, headers = auth) => {
    const res = await fetch(`${base}/api/management${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, text, json: text ? JSON.parse(text) : null, headers: res.headers };
  };
  const createWorker = async (name = 'Placeholder Worker') => {
    const res = await call('POST', '/workers', {
      name,
      serviceArea: 'Bole',
      baseRate: 400,
      currency: 'ETB',
      status: 'unavailable',
      eligibility: 'pending_review',
      serviceIds: [SERVICE_ID],
    });
    assert.equal(res.status, 201);
    const id = res.json.worker.id;
    for (let weekday = 0; weekday < 7; weekday += 1) {
      await db.query(
        "INSERT INTO worker_availability(worker_id,weekday,start_time,end_time) VALUES($1,$2,'00:00','23:59')",
        [id, weekday],
      );
    }
    const code = (await db.query('SELECT worker_code FROM workers WHERE id=$1', [id])).rows[0].worker_code;
    return { id, code };
  };
  const profileBody = (overrides = {}) => ({
    firstName: 'Tigist',
    fathersName: 'Alemu',
    grandfathersName: 'Bekele',
    gender: 'female',
    dateOfBirth: yearsAgo(30),
    phone: '+251911998877',
    addressSubcity: 'Bole',
    languages: ['am', 'en'],
    bio: 'Careful and punctual.',
    ...overrides,
  });
  return { base, db, auth, opsAuth, call, createWorker, profileBody };
}

test('saves identity and CV, derives full name, rejects under-18', async (t) => {
  const { call, createWorker, profileBody } = await fixture(t);
  const worker = await createWorker();
  const young = await call('PUT', `/workers/${worker.id}/profile`, profileBody({ dateOfBirth: yearsAgo(17) }));
  assert.equal(young.status, 400);
  assert.equal(young.json.error.fields.dateOfBirth, 'Workers must be 18 or older.');
  const saved = await call('PUT', `/workers/${worker.id}/profile`, profileBody());
  assert.equal(saved.status, 200);
  const got = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(got.status, 200);
  assert.equal(got.json.profile.fullName, 'Tigist Alemu Bekele');
  assert.equal(got.json.profile.firstName, 'Tigist');
  assert.deepEqual(got.json.profile.languages, ['am', 'en']);
  assert.equal(got.json.profile.dateOfBirth, yearsAgo(30));
  assert.equal(got.json.checklist.adult, true);
  assert.equal(got.json.checklist.services, true);
  assert.equal(got.json.bookable, false);
  assert.equal(got.json.trust.name, 'Tigist A.');
});

test('profile validation and access rules', async (t) => {
  const { base, call, createWorker, profileBody, opsAuth } = await fixture(t);
  const worker = await createWorker();
  const bad = await call(
    'PUT',
    `/workers/${worker.id}/profile`,
    profileBody({ firstName: '', languages: ['am', 'fr'], bio: 'x'.repeat(401), phone: 'abc', languagesOther: 'y'.repeat(81) }),
  );
  assert.equal(bad.status, 400);
  assert.ok(bad.json.error.fields.firstName);
  assert.ok(bad.json.error.fields.languages);
  assert.ok(bad.json.error.fields.bio);
  assert.ok(bad.json.error.fields.phone);
  assert.ok(bad.json.error.fields.languagesOther);
  assert.equal((await call('GET', `/workers/${worker.id}/profile`, undefined, opsAuth)).status, 200);
  assert.equal((await call('GET', '/workers/00000000-0000-4000-8000-000000000000/profile')).status, 404);
  const unknown = await call('PUT', '/workers/00000000-0000-4000-8000-000000000000/profile', profileBody());
  assert.equal(unknown.status, 404);
  assert.equal(unknown.json.error.message, 'Professional not found.');
  const signedOut = await fetch(`${base}/api/management/workers/${worker.id}/profile`);
  assert.equal(signedOut.status, 401);
  const signedOutWrite = await fetch(`${base}/api/management/workers/${worker.id}/fayda`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ number: FAYDA }),
  });
  assert.equal(signedOutWrite.status, 401);
});

test('work history and trainings replace all rows with validation', async (t) => {
  const { db, call, createWorker } = await fixture(t);
  const worker = await createWorker();
  const other = await createWorker();
  const badHistory = await call('PUT', `/workers/${worker.id}/work-history`, {
    entries: [{ role: '' }, { role: 'Cook', startedOn: '2022-05-01', endedOn: '2021-01-01' }],
  });
  assert.equal(badHistory.status, 400);
  const history = await call('PUT', `/workers/${worker.id}/work-history`, {
    entries: [
      { role: 'Housekeeper', employer: 'Family A', startedOn: '2019-01-01', endedOn: '2021-06-30', refereeName: 'Abebe', refereePhone: '0911223344' },
      { role: 'Cook' },
    ],
  });
  assert.equal(history.status, 200);
  assert.equal(history.json.workHistory.length, 2);
  await call('PUT', `/workers/${worker.id}/work-history`, { entries: [{ role: 'Nanny' }] });
  const rows = (await db.query('SELECT role FROM worker_work_history WHERE worker_id=$1', [worker.id])).rows;
  assert.deepEqual(rows.map((r) => r.role), ['Nanny']);

  const certificate = await addWorkerDocument(db, worker.id, 'training_certificate', { status: 'pending' });
  const foreign = await addWorkerDocument(db, other.id, 'training_certificate', { status: 'pending' });
  const wrongOwner = await call('PUT', `/workers/${worker.id}/trainings`, {
    entries: [{ name: 'First aid', year: 2023, documentId: foreign }],
  });
  assert.equal(wrongOwner.status, 400);
  const trainings = await call('PUT', `/workers/${worker.id}/trainings`, {
    entries: [{ name: 'First aid', issuer: 'Red Cross', year: 2023, documentId: certificate }, { name: 'Cooking' }],
  });
  assert.equal(trainings.status, 200);
  const got = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(got.json.trainings.length, 2);
  assert.equal(got.json.workHistory.length, 1);
  assert.equal(got.json.documents.some((d) => d.type === 'training_certificate'), true);
  assert.equal(JSON.stringify(got.json.documents).includes('storage'), false);
});

test('Fayda: normalised, masked, duplicate blocked', async (t) => {
  const { call, createWorker } = await fixture(t);
  const first = await createWorker();
  const second = await createWorker();
  const invalid = await call('PUT', `/workers/${first.id}/fayda`, { number: '12345' });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.json.error.fields.number, 'Enter the 12-digit FIN or 16-digit FAN from the Fayda card.');
  const set = await call('PUT', `/workers/${first.id}/fayda`, { number: '1234 5678 9012' });
  assert.equal(set.status, 200);
  assert.equal(set.text.includes(FAYDA), false);
  const got = await call('GET', `/workers/${first.id}/profile`);
  assert.equal(got.json.profile.faydaLast4, '9012');
  assert.equal(got.json.checklist.faydaNumber, true);
  assert.equal(got.text.includes(FAYDA), false);
  assert.equal(got.text.includes('1234 5678 9012'), false);
  const dup = await call('PUT', `/workers/${second.id}/fayda`, { number: FAYDA });
  assert.equal(dup.status, 409);
  assert.equal(dup.json.error.code, 'FAYDA_DUPLICATE');
  assert.ok(dup.json.error.message.includes(first.code));
  assert.equal(dup.text.includes(FAYDA), false);
});

test('reveal returns the number and is audited', async (t) => {
  const { db, call, createWorker } = await fixture(t);
  const worker = await createWorker();
  const none = await call('POST', `/workers/${worker.id}/fayda/reveal`);
  assert.equal(none.status, 404);
  await call('PUT', `/workers/${worker.id}/fayda`, { number: '1234-5678-9012' });
  const reveal = await call('POST', `/workers/${worker.id}/fayda/reveal`);
  assert.equal(reveal.status, 200);
  assert.equal(reveal.json.number, FAYDA);
  assert.equal(reveal.headers.get('cache-control'), 'no-store');
  const revealed = await db.query("SELECT actor FROM audit_logs WHERE action='worker.fayda_revealed' AND entity_id=$1", [worker.id]);
  assert.equal(revealed.rows.length, 1);
  assert.equal(revealed.rows[0].actor, 'admin@example.test');
  const setRow = (await db.query("SELECT metadata FROM audit_logs WHERE action='worker.fayda_set' AND entity_id=$1", [worker.id])).rows[0];
  const metadata = JSON.stringify(setRow.metadata);
  assert.ok(metadata.includes('9012'));
  assert.equal(metadata.includes(FAYDA), false);
  const everything = JSON.stringify((await db.query('SELECT * FROM audit_logs')).rows);
  assert.equal(everything.includes(FAYDA), false);
});

test('changing the number clears verification', async (t) => {
  const { db, call, createWorker } = await fixture(t);
  const worker = await createWorker();
  const notReady = await call('POST', `/workers/${worker.id}/fayda/verify`);
  assert.equal(notReady.status, 409);
  assert.equal(notReady.json.error.code, 'FAYDA_NOT_READY');
  await call('PUT', `/workers/${worker.id}/fayda`, { number: FAYDA });
  const noCard = await call('POST', `/workers/${worker.id}/fayda/verify`);
  assert.equal(noCard.status, 409);
  await addWorkerDocument(db, worker.id, 'fayda_front', { status: 'rejected' });
  assert.equal((await call('POST', `/workers/${worker.id}/fayda/verify`)).status, 409);
  await addWorkerDocument(db, worker.id, 'fayda_front', { status: 'pending' });
  const verified = await call('POST', `/workers/${worker.id}/fayda/verify`);
  assert.equal(verified.status, 200);
  let got = await call('GET', `/workers/${worker.id}/profile`);
  assert.ok(got.json.profile.faydaVerifiedAt);
  assert.equal(got.json.profile.faydaVerifiedBy, 'Demo Admin');
  assert.equal(got.json.checklist.faydaVerified, true);
  assert.equal((await db.query("SELECT 1 FROM audit_logs WHERE action='worker.fayda_verified' AND entity_id=$1", [worker.id])).rows.length, 1);
  await call('PUT', `/workers/${worker.id}/fayda`, { number: '9999 8888 7777' });
  got = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(got.json.profile.faydaVerifiedAt, null);
  assert.equal(got.json.profile.faydaVerifiedBy, null);
  assert.equal(got.json.profile.faydaLast4, '7777');
});

test('make-bookable lists what is missing, then succeeds', async (t) => {
  const { base, db, call, createWorker, profileBody } = await fixture(t);
  const worker = await createWorker();
  const missing = await call('POST', `/workers/${worker.id}/make-bookable`);
  assert.equal(missing.status, 409);
  assert.equal(missing.json.error.code, 'WORKER_NOT_READY');
  for (const key of ['consent', 'faydaVerified', 'policeClearance']) {
    assert.ok(missing.json.error.fields[key], `${key} should be listed`);
  }
  const pendingClearance = await addWorkerDocument(db, worker.id, 'police_clearance', { status: 'pending', expiresOn: isoDate(300) });
  let got = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(got.json.checklist.policeClearance, 'pending');
  await db.query("UPDATE worker_documents SET review_status='approved', expires_at=$2 WHERE id=$1", [pendingClearance, isoDate(-3)]);
  got = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(got.json.checklist.policeClearance, 'expired');
  await db.query('UPDATE worker_documents SET expires_at=$2 WHERE id=$1', [pendingClearance, isoDate(300)]);

  assert.equal((await call('PUT', `/workers/${worker.id}/profile`, profileBody())).status, 200);
  assert.equal((await call('PUT', `/workers/${worker.id}/fayda`, { number: FAYDA })).status, 200);
  await addWorkerDocument(db, worker.id, 'fayda_front');
  assert.equal((await call('POST', `/workers/${worker.id}/fayda/verify`)).status, 200);
  const badConsent = await call('POST', `/workers/${worker.id}/consent`, { agreementSignedOn: 'not-a-date' });
  assert.equal(badConsent.status, 400);
  const consent = await call('POST', `/workers/${worker.id}/consent`, { agreementSignedOn: '2026-11-30' });
  assert.equal(consent.status, 200);
  got = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(got.json.profile.consentRecordedBy, 'Demo Admin');
  assert.equal(got.json.profile.agreementSignedOn, '2026-11-30');
  assert.equal(got.json.checklist.policeClearance, 'valid');
  assert.equal(got.json.checklist.policeExpiresOn, isoDate(300));

  const before = await fetch(`${base}/api/workers?serviceId=${SERVICE_ID}`).then((r) => r.json());
  assert.equal(before.workers.some((w) => w.id === worker.id), false);
  const done = await call('POST', `/workers/${worker.id}/make-bookable`);
  assert.equal(done.status, 200);
  const after = await fetch(`${base}/api/workers?serviceId=${SERVICE_ID}`).then((r) => r.json());
  assert.equal(after.workers.some((w) => w.id === worker.id), true);
  got = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(got.json.bookable, true);
  assert.equal(got.json.profile.eligibility, 'eligible');
  assert.equal(got.json.profile.status, 'active');
  for (const action of ['worker.consent_recorded', 'worker.made_bookable', 'worker.profile_updated']) {
    assert.ok((await db.query('SELECT 1 FROM audit_logs WHERE action=$1 AND entity_id=$2', [action, worker.id])).rows.length >= 1, action);
  }
});

test('legacy PATCH cannot flip eligibility without checks', async (t) => {
  const { db, call, createWorker } = await fixture(t);
  const worker = await createWorker();
  const patch = (eligibility) =>
    call('PATCH', `/workers/${worker.id}`, {
      name: 'Placeholder Worker',
      serviceArea: 'Bole',
      photoUrl: '',
      baseRate: 400,
      currency: 'ETB',
      status: 'active',
      eligibility,
      serviceIds: [SERVICE_ID],
    });
  const blocked = await patch('eligible');
  assert.equal(blocked.status, 400);
  assert.equal(blocked.json.error.fields.eligibility, 'Complete the checklist before making this worker bookable.');
  assert.equal((await db.query('SELECT eligibility_status FROM workers WHERE id=$1', [worker.id])).rows[0].eligibility_status, 'pending_review');
  assert.equal((await patch('restricted')).status, 200);
});

test('list shows warnings without Fayda data', async (t) => {
  const { db, call, createWorker } = await fixture(t);
  const bare = await createWorker();
  const expiring = await createWorker();
  await db.query(
    "UPDATE workers SET consent_recorded_at=now(),fayda_number_hash='x',fayda_number_encrypted='y',fayda_last4='9012',fayda_verified_at=now() WHERE id=$1",
    [expiring.id],
  );
  await addWorkerDocument(db, expiring.id, 'police_clearance', { status: 'approved', expiresOn: isoDate(10) });
  const list = await call('GET', '/workers');
  assert.equal(list.status, 200);
  const rowFor = (id) => list.json.workers.find((w) => w.id === id);
  assert.deepEqual(rowFor(expiring.id).warnings, ['police_expiring']);
  assert.equal(rowFor(expiring.id).bookable, false);
  assert.equal(typeof rowFor(expiring.id).activeAssignments, 'number');
  assert.deepEqual(rowFor(bare.id).warnings, ['no_consent', 'fayda_missing', 'police_missing']);
  const stripped = list.text.replace(/"(fayda_missing|fayda_unverified)"/g, '');
  assert.equal(/fayda/i.test(stripped), false);
  assert.equal(list.text.includes('9012'), false);
});

test('create cannot make a worker bookable', async (t) => {
  const { call, db } = await fixture(t);
  const res = await call('POST', '/workers', {
    name: 'Direct Eligible',
    serviceArea: 'Bole',
    baseRate: 400,
    currency: 'ETB',
    status: 'active',
    eligibility: 'eligible',
    serviceIds: [SERVICE_ID],
  });
  assert.equal(res.status, 400);
  assert.equal(res.json.error.fields.eligibility, 'Complete the checklist before making this worker bookable.');
  assert.equal((await db.query("SELECT 1 FROM workers WHERE full_name='Direct Eligible'")).rows.length, 0);
});

test('make-bookable does not lift a suspension', async (t) => {
  const { db, call, createWorker, profileBody } = await fixture(t);
  const worker = await createWorker();
  assert.equal((await call('PUT', `/workers/${worker.id}/profile`, profileBody())).status, 200);
  await addWorkerDocument(db, worker.id, 'fayda_front');
  await call('PUT', `/workers/${worker.id}/fayda`, { number: FAYDA });
  await call('POST', `/workers/${worker.id}/fayda/verify`);
  await call('POST', `/workers/${worker.id}/consent`, {});
  await addWorkerDocument(db, worker.id, 'police_clearance', { expiresOn: isoDate(300) });
  for (const [column, value] of [
    ['operational_status', 'suspended'],
    ['eligibility_status', 'suspended'],
    ['eligibility_status', 'restricted'],
  ]) {
    await db.query("UPDATE workers SET operational_status='unavailable',eligibility_status='pending_review' WHERE id=$1", [worker.id]);
    await db.query(`UPDATE workers SET ${column}=$2 WHERE id=$1`, [worker.id, value]);
    const res = await call('POST', `/workers/${worker.id}/make-bookable`);
    assert.equal(res.status, 409, `${column}=${value}`);
    assert.equal(res.json.error.code, 'WORKER_SUSPENDED');
    assert.equal(res.json.error.message, 'This worker is suspended. Reactivate them before making them bookable.');
  }
  await db.query("UPDATE workers SET operational_status='unavailable',eligibility_status='pending_review' WHERE id=$1", [worker.id]);
  assert.equal((await call('POST', `/workers/${worker.id}/make-bookable`)).status, 200);
});

async function makeBookableWorker({ db, call, createWorker, profileBody }) {
  const worker = await createWorker();
  assert.equal((await call('PUT', `/workers/${worker.id}/profile`, profileBody())).status, 200);
  assert.equal((await call('PUT', `/workers/${worker.id}/fayda`, { number: FAYDA })).status, 200);
  const front = await addWorkerDocument(db, worker.id, 'fayda_front', { status: 'pending' });
  assert.equal((await call('POST', `/workers/${worker.id}/fayda/verify`)).status, 200);
  assert.equal((await call('POST', `/workers/${worker.id}/consent`, {})).status, 200);
  await addWorkerDocument(db, worker.id, 'police_clearance', { expiresOn: isoDate(300) });
  await db.query("UPDATE worker_services SET qualification_status='verified' WHERE worker_id=$1", [worker.id]);
  assert.equal((await call('POST', `/workers/${worker.id}/make-bookable`)).status, 200);
  return { worker, front };
}

test('rejecting the only Fayda card scan revokes the verification', async (t) => {
  const f = await fixture(t);
  const { base, db, call } = f;
  const { worker, front } = await makeBookableWorker(f);
  const before = await fetch(`${base}/api/workers/${worker.id}/profile`);
  assert.equal(before.status, 200);
  assert.equal((await before.json()).worker.badges.faydaVerified, true);

  const rejected = await call('PATCH', `/workers/${worker.id}/documents/${front}`, { status: 'rejected', reason: 'Photo is blurry' });
  assert.equal(rejected.status, 200);

  const row = (await db.query('SELECT fayda_verified_at,fayda_verified_by FROM workers WHERE id=$1', [worker.id])).rows[0];
  assert.equal(row.fayda_verified_at, null);
  assert.equal(row.fayda_verified_by, null);
  const profile = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(profile.json.checklist.faydaVerified, false);
  assert.equal(profile.json.bookable, false);
  assert.equal((await fetch(`${base}/api/workers/${worker.id}/profile`)).status, 404);
  const audit = (await db.query("SELECT reason,metadata FROM audit_logs WHERE action='worker.fayda_unverified' AND entity_id=$1", [worker.id])).rows;
  assert.equal(audit.length, 1);
  assert.match(JSON.stringify(audit[0]), /fayda_front rejected/);
});

test('rejecting one Fayda scan keeps the verification while another valid scan remains', async (t) => {
  const f = await fixture(t);
  const { db, call } = f;
  const { worker, front } = await makeBookableWorker(f);
  await addWorkerDocument(db, worker.id, 'fayda_front', { status: 'approved' });
  assert.equal((await call('PATCH', `/workers/${worker.id}/documents/${front}`, { status: 'rejected', reason: 'Old scan' })).status, 200);
  const row = (await db.query('SELECT fayda_verified_at FROM workers WHERE id=$1', [worker.id])).rows[0];
  assert.ok(row.fayda_verified_at, 'still verified');
  const profile = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(profile.json.bookable, true);
  assert.equal(
    (await db.query("SELECT 1 FROM audit_logs WHERE action='worker.fayda_unverified' AND entity_id=$1", [worker.id])).rows.length,
    0,
  );
});

test('workers without working hours get an informational no_working_hours warning that does not block make-bookable', async (t) => {
  const f = await fixture(t);
  const { db, call, createWorker } = f;
  const { worker } = await makeBookableWorker(f);
  const list = await call('GET', '/workers');
  const rowFor = (id) => list.json.workers.find((w) => w.id === id);
  assert.equal(rowFor(worker.id).bookable, true);
  assert.deepEqual(rowFor(worker.id).warnings, [], 'a worker with hours has no warning');

  await db.query('DELETE FROM worker_availability WHERE worker_id=$1', [worker.id]);
  const without = await call('GET', '/workers');
  assert.deepEqual(without.json.workers.find((w) => w.id === worker.id).warnings, ['no_working_hours']);
  assert.equal(without.json.workers.find((w) => w.id === worker.id).bookable, true, 'the bookability rule is unchanged');
  const profile = await call('GET', `/workers/${worker.id}/profile`);
  assert.equal(profile.json.checklist.workingHours, false);
  assert.equal(profile.json.bookable, true);

  // Making a worker bookable is still possible without hours.
  const fresh = await createWorker();
  await db.query('DELETE FROM worker_availability WHERE worker_id=$1', [fresh.id]);
  assert.equal((await call('PUT', `/workers/${fresh.id}/profile`, f.profileBody())).status, 200);
  assert.equal((await call('PUT', `/workers/${fresh.id}/fayda`, { number: '210987654321' })).status, 200);
  await addWorkerDocument(db, fresh.id, 'fayda_front');
  assert.equal((await call('POST', `/workers/${fresh.id}/fayda/verify`)).status, 200);
  assert.equal((await call('POST', `/workers/${fresh.id}/consent`, {})).status, 200);
  await addWorkerDocument(db, fresh.id, 'police_clearance', { expiresOn: isoDate(300) });
  await db.query("UPDATE worker_services SET qualification_status='verified' WHERE worker_id=$1", [fresh.id]);
  assert.equal((await call('POST', `/workers/${fresh.id}/make-bookable`)).status, 200);
  const after = await call('GET', '/workers');
  assert.deepEqual(after.json.workers.find((w) => w.id === fresh.id).warnings, ['no_working_hours']);
});
