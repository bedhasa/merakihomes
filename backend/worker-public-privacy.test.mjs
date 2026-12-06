// Public professionals endpoints and the live-sharing payload must show a worker only as a display name plus badges.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';
import { verifyWorkerForTests } from './test-support/workers.mjs';
import { WORKER_PHONE, assertNoPrivateData } from './test-support/privacy.mjs';

const SERVICE_ID = 'premium_home_cleaning';
const FAYDA = '123456789012';
const WORKER_PASSWORD = 'WorkerPassword123!';
const SENSITIVE_EXTRAS = [FAYDA, 'hash-of-fayda', 'v1:x:y:z'];

const post = (base, path, body, headers = {}) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

async function fixture(t) {
  process.env.SESSION_SECRET = 'test-session-secret-for-worker-public-privacy-32b!';
  process.env.FIELD_ENCRYPTION_KEY = '11'.repeat(32);
  process.env.FIELD_HASH_KEY = '22'.repeat(32);
  process.env.PRIVATE_UPLOAD_DIR = mkdtempSync(join(tmpdir(), 'meraki-public-privacy-'));
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true, skipMigrations: ['023'] });
  const salt = randomBytes(16);
  const passwordHash = `scrypt$${salt.toString('hex')}$${scryptSync(WORKER_PASSWORD, salt, 64).toString('hex')}`;
  const worker = (
    await db.query(
      `INSERT INTO workers(full_name,first_name,fathers_name,grandfathers_name,phone,date_of_birth,address_subcity,
         emergency_name,guarantor_name,bio,bio_am,operational_status,eligibility_status,service_area,base_rate,rate_currency,is_demo,
         fayda_number_encrypted,fayda_number_hash,fayda_last4,latitude,longitude,location_sharing_enabled,location_updated_at)
       VALUES('Tigist Alemu Bekele','Tigist','Alemu','Bekele',$1,'1990-04-05','Bole',
         'Emergency Person','Guarantor Person','Careful and punctual','','active','eligible','Bole',400,'ETB',false,
         'v1:x:y:z','hash-of-fayda','9012',9.01,38.75,true,now()) RETURNING id`,
      [WORKER_PHONE],
    )
  ).rows[0];
  await db.query('INSERT INTO worker_auth(worker_id,phone,password_hash) VALUES($1,$2,$3)', [worker.id, WORKER_PHONE, passwordHash]);
  await db.query(
    "INSERT INTO worker_services(worker_id,service_id,qualification_status,qualification_name) VALUES($1,$2,'verified','Home cleaning')",
    [worker.id, SERVICE_ID],
  );
  await db.query(
    "INSERT INTO worker_skills(worker_id,skill_id,verification_status,verified_at) SELECT $1,skill_id,'verified',now() FROM service_skill_requirements WHERE service_id=$2 AND is_mandatory",
    [worker.id, SERVICE_ID],
  );
  await verifyWorkerForTests(db, worker.id);
  const server = createServer(createApp({ pool, translateCatalogue: async () => null }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    server.close();
    await db.close();
  });
  return { db, base: `http://127.0.0.1:${server.address().port}`, workerId: worker.id };
}

test('nearby list and professional detail show only the display name and no private data', async (t) => {
  const { base, db, workerId } = await fixture(t);
  const requested = new Date(Date.now() + 2 * 86_400_000);
  requested.setUTCHours(6, 0, 0, 0);
  await db.query(
    "INSERT INTO worker_availability(worker_id,weekday,start_time,end_time) SELECT $1,d,'00:00','23:59' FROM generate_series(0,6) d",
    [workerId],
  );
  const query = new URLSearchParams({
    latitude: '9',
    longitude: '38.75',
    radiusKm: '5',
    serviceId: SERVICE_ID,
    requestedStart: requested.toISOString(),
  });
  const nearby = await fetch(`${base}/api/professionals/nearby?${query}`);
  assert.equal(nearby.status, 200);
  const nearbyText = await nearby.text();
  const people = JSON.parse(nearbyText).professionals;
  assert.equal(people.length, 1, nearbyText);
  assert.equal(people[0].id, workerId);
  assert.equal(people[0].name, 'Tigist A.');
  assert.equal(people[0].badges.faydaVerified, true);
  assertNoPrivateData(nearbyText, 'nearby', SENSITIVE_EXTRAS);

  const detail = await fetch(`${base}/api/professionals/${workerId}`);
  assert.equal(detail.status, 200);
  const detailText = await detail.text();
  const professional = JSON.parse(detailText).professional;
  assert.equal(professional.name, 'Tigist A.');
  assert.equal(professional.badges.policeClearance, true);
  assertNoPrivateData(detailText, 'professional detail', SENSITIVE_EXTRAS);
  for (const key of ['phone', 'faydaNumber', 'faydaLast4', 'guarantorName', 'dateOfBirth', 'address', 'emergencyName']) {
    assert.equal(key in professional, false, `detail exposes ${key}`);
    assert.equal(key in people[0], false, `nearby exposes ${key}`);
  }
});

test('live-sharing payloads carry the worker display name only', async (t) => {
  const { base, db, workerId } = await fixture(t);
  const login = await post(base, '/api/professionals/auth/login', { phone: WORKER_PHONE, password: WORKER_PASSWORD });
  assert.equal(login.status, 200);
  const workerHeaders = { Authorization: `Bearer ${(await login.json()).accessToken}` };
  const registered = await post(base, '/api/mobile/auth/register', {
    name: 'Tracking Customer',
    email: 'privacy-tracking@example.test',
    phone: '+251911111111',
    password: 'CustomerPassword123!',
  });
  assert.equal(registered.status, 201);
  const { customer, accessToken } = await registered.json();
  const customerHeaders = { Authorization: `Bearer ${accessToken}` };
  const booking = (
    await db.query(
      `INSERT INTO bookings(reference,customer_id,service_id,service_name_snapshot,status,booking_source,selection_method,customer_name_snapshot,customer_phone_snapshot,address_snapshot,neighborhood,requested_start,estimated_duration_minutes,currency)
       VALUES('MRK-PRIVACY-0001',$1,$2,'Premium Home Cleaning','confirmed','mobile_app','operations_selected','Tracking Customer','+251911111111','Bole Home','Bole',$3,60,'ETB') RETURNING id`,
      [customer.id, SERVICE_ID, new Date(Date.now() + 86_400_000)],
    )
  ).rows[0];
  const item = (
    await db.query(
      `INSERT INTO booking_items(booking_id,item_number,service_id,item_status,estimated_duration_minutes,service_name_snapshot,pricing_model_snapshot,currency)
       VALUES($1,1,$2,'confirmed',60,'Premium Home Cleaning','quotation','ETB') RETURNING id`,
      [booking.id, SERVICE_ID],
    )
  ).rows[0];
  await db.query(
    "INSERT INTO booking_assignments(booking_id,booking_item_id,worker_id,assignment_status) VALUES($1,$2,$3,'confirmed')",
    [booking.id, item.id, workerId],
  );

  const consent = await post(base, `/api/bookings/${booking.id}/location-sharing/consent`, { decision: 'grant', workerId }, customerHeaders);
  assert.equal(consent.status, 200);
  const consentText = await consent.text();
  assert.equal(JSON.parse(consentText).session.workerName, 'Tigist A.');
  assertNoPrivateData(consentText, 'consent response');

  const state = await fetch(`${base}/api/bookings/${booking.id}/location-sharing`, { headers: customerHeaders });
  assert.equal(state.status, 200);
  const stateText = await state.text();
  const body = JSON.parse(stateText);
  assert.equal(body.sessions[0].workerName, 'Tigist A.');
  assert.equal(body.assignedProfessionals[0].name, 'Tigist A.');
  assertNoPrivateData(stateText, 'location-sharing state');
});
