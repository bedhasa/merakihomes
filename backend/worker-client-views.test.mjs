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

const SERVICE_ID = 'handyman_plumbing';
const CUSTOMER_PHONE = '+251 911 333 444';
const STAFF_EMAIL = 'client-views-admin@example.test';
const STAFF_PASSWORD = 'StaffPassword123!';

const hashPassword = (password) => {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
};
const post = (base, path, body, headers = {}) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
const daysFromNow = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

async function fixture(t, { verified = true } = {}) {
  process.env.SESSION_SECRET = 'test-session-secret-for-worker-client-views-32b!!';
  process.env.FIELD_ENCRYPTION_KEY = '11'.repeat(32);
  process.env.FIELD_HASH_KEY = '22'.repeat(32);
  process.env.PRIVATE_UPLOAD_DIR = mkdtempSync(join(tmpdir(), 'meraki-client-views-'));
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true, skipMigrations: ['023'] });
  await db.query('DELETE FROM service_skill_requirements WHERE service_id=$1', [SERVICE_ID]);
  await db.query('INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES($1,$2,$3,$4)', [
    'Client Views Admin',
    STAFF_EMAIL,
    hashPassword(STAFF_PASSWORD),
    'admin',
  ]);
  const server = createServer(createApp({ pool, translateCatalogue: async () => null }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    server.close();
    await db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const worker = (
    await db.query(
      `INSERT INTO workers(full_name,first_name,fathers_name,grandfathers_name,phone,date_of_birth,address_subcity,
         emergency_name,guarantor_name,bio,bio_am,operational_status,eligibility_status,service_area,base_rate)
       VALUES('Tigist Alemu Bekele','Tigist','Alemu','Bekele',$1,'1990-04-05','Bole',
         'Emergency Person','Guarantor Person','Careful and punctual','','active','eligible','Bole',400) RETURNING id`,
      [WORKER_PHONE],
    )
  ).rows[0];
  await db.query(
    "INSERT INTO worker_services(worker_id,service_id,qualification_status,qualification_name) VALUES($1,$2,'verified','Plumbing')",
    [worker.id, SERVICE_ID],
  );
  for (let weekday = 0; weekday < 7; weekday += 1) {
    await db.query(
      "INSERT INTO worker_availability(worker_id,weekday,start_time,end_time) VALUES($1,$2,'00:00','23:59')",
      [worker.id, weekday],
    );
  }
  if (verified) await verifyWorkerForTests(db, worker.id);

  const registered = await post(base, '/api/mobile/auth/register', {
    name: 'Secret Customer Name',
    email: 'client-views@example.test',
    phone: CUSTOMER_PHONE,
    password: 'MobilePassword123',
  });
  assert.equal(registered.status, 201);
  const { customer, accessToken } = await registered.json();
  const customerAuth = { Authorization: `Bearer ${accessToken}` };
  const login = await post(base, '/api/management/auth/login', { email: STAFF_EMAIL, password: STAFF_PASSWORD });
  const staffHeaders = { Cookie: login.headers.get('set-cookie').split(';')[0] };

  async function book(overrides = {}, startInDays = 2) {
    const res = await post(
      base,
      '/api/bookings',
      {
        serviceId: SERVICE_ID,
        name: 'Secret Customer Name',
        phone: CUSTOMER_PHONE,
        email: 'client-views@example.test',
        neighborhood: 'Bole',
        address: 'House 4 near the clinic',
        requestedStart: daysFromNow(startInDays),
        details: 'Leaking tap',
        ...overrides,
      },
      customerAuth,
    );
    assert.equal(res.status, 201, await res.clone().text());
    const created = (await res.json()).booking;
    await db.query("UPDATE bookings SET location_review_status='resolved' WHERE id=$1", [created.id]);
    return created;
  }
  const detail = async (reference) => {
    const res = await fetch(`${base}/api/customers/me/bookings/${reference}`, { headers: customerAuth });
    assert.equal(res.status, 200);
    return { text: await res.clone().text(), body: await res.json() };
  };
  const list = async () => {
    const res = await fetch(`${base}/api/customers/me/bookings`, { headers: customerAuth });
    assert.equal(res.status, 200);
    return { text: await res.clone().text(), body: await res.json() };
  };
  const lookup = async (reference) => {
    const res = await post(base, '/api/bookings/lookup', { mode: 'reference', reference, phone: CUSTOMER_PHONE });
    assert.equal(res.status, 200);
    return { text: await res.clone().text(), body: await res.json() };
  };
  return { base, db, worker, customer, customerAuth, staffHeaders, book, detail, list, lookup };
}

test('customer sees their own pick as preferred, never Meraki\'s suggestion', async (t) => {
  const { db, worker, book, detail, list } = await fixture(t);
  const picked = await book({ workerSelectionMode: 'customer_selected', preferredWorkerId: worker.id });
  const { body } = await detail(picked.reference);
  assert.equal(body.items[0].workers.length, 1);
  const shown = body.items[0].workers[0];
  assert.equal(shown.workerId, worker.id);
  assert.equal(shown.name, 'Tigist A.');
  assert.equal(shown.status, 'preferred');
  assert.equal(shown.trust.badges.faydaVerified, true);
  assert.equal(shown.trust.badges.policeClearance, true);
  assert.equal(shown.trust.name, 'Tigist A.');

  const matched = await book({ workerSelectionMode: 'meraki_matched' }, 4);
  assert.equal('suggestedWorkerId' in matched, false, 'the submission response does not reveal the suggested worker');
  assert.equal(JSON.stringify(matched).includes(worker.id), false);
  const stored = (await db.query('SELECT suggested_worker_id FROM bookings WHERE reference=$1', [matched.reference]))
    .rows[0];
  assert.equal(stored.suggested_worker_id, worker.id, 'Meraki stored its suggestion');
  const second = await detail(matched.reference);
  assert.deepEqual(second.body.items[0].workers, []);

  const mine = await list();
  const byRef = Object.fromEntries(mine.body.bookings.map((b) => [b.reference, b]));
  assert.equal(byRef[picked.reference].workers.length, 1);
  assert.equal(byRef[picked.reference].workers[0].status, 'preferred');
  assert.equal(byRef[picked.reference].workers[0].name, 'Tigist A.');
  assert.deepEqual(byRef[matched.reference].workers, []);
});

test('assigned worker appears in detail, list and guest lookup with display name', async (t) => {
  const { base, worker, staffHeaders, book, detail, list, lookup } = await fixture(t);
  const booking = await book({ workerSelectionMode: 'meraki_matched' });
  const assigned = await post(
    base,
    `/api/management/bookings/${booking.id}/assignments`,
    { workerId: worker.id, reason: 'Best match for the job' },
    staffHeaders,
  );
  assert.equal(assigned.status, 201, await assigned.clone().text());

  const d = await detail(booking.reference);
  assert.equal(d.body.items[0].workers.length, 1);
  assert.equal(d.body.items[0].workers[0].name, 'Tigist A.');
  assert.equal(d.body.items[0].workers[0].status, 'assigned');
  assert.equal(d.body.items[0].workers[0].trust.badges.faydaVerified, true);
  for (const key of ['workerId', 'name', 'photoUrl', 'isDemo', 'rating', 'reviewCount', 'skills', 'status', 'startsAt']) {
    assert.ok(key in d.body.items[0].workers[0], `detail worker keeps ${key}`);
  }

  const l = await list();
  const row = l.body.bookings.find((b) => b.reference === booking.reference);
  assert.equal(row.workers.length, 1);
  assert.equal(row.workers[0].name, 'Tigist A.');
  assert.equal(row.workers[0].status, 'assigned');
  assert.equal(row.workers[0].trust.name, 'Tigist A.');

  const g = await lookup(booking.reference);
  assert.equal(g.body.booking.workers.length, 1);
  assert.equal(g.body.booking.workers[0].name, 'Tigist A.');
  assert.equal(g.body.booking.workers[0].trust.badges.policeClearance, true);

  assertNoPrivateData(d.text, 'detail');
  assertNoPrivateData(l.text, 'list');
  assertNoPrivateData(g.text, 'lookup');
});

test('guest lookup shows only the customer-selected pick before assignment', async (t) => {
  const { worker, book, lookup } = await fixture(t);
  const picked = await book({ workerSelectionMode: 'customer_selected', preferredWorkerId: worker.id });
  const matched = await book({ workerSelectionMode: 'meraki_matched' }, 4);
  const a = await lookup(picked.reference);
  assert.equal(a.body.booking.workers.length, 1);
  assert.equal(a.body.booking.workers[0].status, 'preferred');
  const b = await lookup(matched.reference);
  assert.deepEqual(b.body.booking.workers, []);
});

test('public profile only for bookable workers, with published reviews and no reviewer names', async (t) => {
  const { base, db, worker, customer, book } = await fixture(t, { verified: false });
  assert.equal((await fetch(`${base}/api/workers/${worker.id}/profile`)).status, 404);
  assert.equal((await fetch(`${base}/api/workers/not-a-uuid/profile`)).status, 404);
  await verifyWorkerForTests(db, worker.id);

  const booking = await book();
  const item = (await db.query('SELECT id FROM booking_items WHERE booking_id=$1', [booking.id])).rows[0];
  const other = (await db.query("INSERT INTO customers(full_name) VALUES('Other Reviewer Person') RETURNING id")).rows[0];
  await db.query(
    "INSERT INTO booking_item_reviews(booking_item_id,customer_id,worker_id,rating,comment,publication_status) VALUES($1,$2,$3,5,'Excellent plumber','approved')",
    [item.id, customer.id, worker.id],
  );
  await db.query(
    "INSERT INTO booking_item_reviews(booking_item_id,customer_id,worker_id,rating,comment,publication_status) VALUES($1,$2,$3,1,'Not yet moderated','pending')",
    [item.id, other.id, worker.id],
  );

  const res = await fetch(`${base}/api/workers/${worker.id}/profile`);
  assert.equal(res.status, 200);
  const text = await res.clone().text();
  const body = await res.json();
  assert.equal(body.worker.id, worker.id);
  assert.equal(body.worker.name, 'Tigist A.');
  assert.equal(body.worker.badges.faydaVerified, true);
  assert.equal(body.worker.serviceArea, 'Bole');
  assert.deepEqual(body.worker.skills, ['Plumbing']);
  assert.equal(body.reviews.length, 1);
  assert.deepEqual(Object.keys(body.reviews[0]).sort(), ['comment', 'rating', 'submittedAt']);
  assert.equal(body.reviews[0].comment, 'Excellent plumber');
  for (const hidden of ['Secret Customer Name', 'Other Reviewer Person', 'Not yet moderated']) {
    assert.equal(text.includes(hidden), false, `profile leaked ${hidden}`);
  }
  assertNoPrivateData(text, 'profile');
});

test('worker-assigned notification uses the display name', async (t) => {
  const { base, db, worker, staffHeaders, book } = await fixture(t);
  const booking = await book({ workerSelectionMode: 'meraki_matched' });
  const assigned = await post(
    base,
    `/api/management/bookings/${booking.id}/assignments`,
    { workerId: worker.id, reason: 'Best match for the job' },
    staffHeaders,
  );
  assert.equal(assigned.status, 201, await assigned.clone().text());
  const { rows } = await db.query("SELECT data,title,body FROM notifications WHERE event='booking.worker_assigned'");
  assert.ok(rows.length > 0, 'a worker_assigned notification was queued');
  for (const row of rows) {
    assert.equal(row.data.worker, 'Tigist A.');
    assert.equal(JSON.stringify(row).includes('Bekele'), false);
  }
});

test('customer proposals and approvals show the proposed worker by display name only', async (t) => {
  const { base, db, worker, customerAuth, staffHeaders, book } = await fixture(t);
  const booking = await book({ workerSelectionMode: 'meraki_matched' });
  const item = (await db.query('SELECT id FROM booking_items WHERE booking_id=$1', [booking.id])).rows[0];
  const proposed = await post(
    base,
    `/api/management/bookings/${booking.id}/items/${item.id}/worker-proposals`,
    { workerId: worker.id, reason: 'A better fit for this job' },
    staffHeaders,
  );
  assert.equal(proposed.status, 201, await proposed.clone().text());

  const proposalsRes = await fetch(`${base}/api/customers/me/booking-proposals`, { headers: customerAuth });
  assert.equal(proposalsRes.status, 200);
  const proposalsText = await proposalsRes.clone().text();
  const proposals = (await proposalsRes.json()).proposals;
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].proposedWorkerName, 'Tigist A.');
  assertNoPrivateData(proposalsText, 'booking-proposals');

  const approvalsRes = await fetch(`${base}/api/customers/me/approvals`, { headers: customerAuth });
  assert.equal(approvalsRes.status, 200);
  const approvalsText = await approvalsRes.clone().text();
  const approvals = (await approvalsRes.json()).approvals;
  assert.equal(approvals.find((a) => a.kind === 'worker').workerName, 'Tigist A.');
  assertNoPrivateData(approvalsText, 'approvals');
});

test('worker-change proposals only accept a bookable worker with a verified service', async (t) => {
  const { base, db, worker, staffHeaders, book } = await fixture(t);
  const booking = await book({ workerSelectionMode: 'meraki_matched' });
  const item = (await db.query('SELECT id FROM booking_items WHERE booking_id=$1', [booking.id])).rows[0];
  const propose = (workerId) =>
    post(
      base,
      `/api/management/bookings/${booking.id}/items/${item.id}/worker-proposals`,
      { workerId, reason: 'A better fit for this job' },
      staffHeaders,
    );
  const insertWorker = async (name, { serviceStatus = 'verified' } = {}) => {
    const row = (
      await db.query(
        `INSERT INTO workers(full_name,first_name,fathers_name,operational_status,eligibility_status,service_area,base_rate)
         VALUES($1,$2,'Girma','active','eligible','Bole',400) RETURNING id`,
        [`${name} Girma`, name],
      )
    ).rows[0];
    await db.query(
      "INSERT INTO worker_services(worker_id,service_id,qualification_status,qualification_name) VALUES($1,$2,$3,'Plumbing')",
      [row.id, SERVICE_ID, serviceStatus],
    );
    return row.id;
  };

  const unverified = await insertWorker('Hana');
  const refused = await propose(unverified);
  assert.equal(refused.status, 409);
  const refusedBody = await refused.json();
  assert.equal(refusedBody.error.code, 'WORKER_NOT_BOOKABLE');
  assert.equal(refusedBody.error.message, 'Complete the checklist before making this worker bookable.');

  const noService = await insertWorker('Meron', { serviceStatus: 'pending' });
  await verifyWorkerForTests(db, noService);
  assert.equal((await propose(noService)).status, 409);

  const suspended = await insertWorker('Selam');
  await verifyWorkerForTests(db, suspended);
  await db.query("UPDATE workers SET operational_status='suspended' WHERE id=$1", [suspended]);
  assert.equal((await propose(suspended)).status, 409);

  assert.equal((await propose('not-a-uuid')).status, 400);
  assert.equal(
    (await db.query('SELECT 1 FROM booking_change_proposals WHERE booking_item_id=$1', [item.id])).rows.length,
    0,
    'no proposal was stored for a refused worker',
  );
  const accepted = await propose(worker.id);
  assert.equal(accepted.status, 201, await accepted.clone().text());
});
