import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';
import { displayName, toPublicTrust } from './worker-trust.mjs';
import { verifyWorkerForTests } from './test-support/workers.mjs';

const SERVICE_ID = 'handyman_plumbing';
const PHONE = '251911998877';

async function fixture(t) {
  process.env.SESSION_SECRET = 'test-session-secret-for-worker-trust-32-bytes!!';
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true, skipMigrations: ['023'] });
  await db.query('DELETE FROM service_skill_requirements WHERE service_id=$1', [SERVICE_ID]);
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
       VALUES('Tigist Alemu Bekele','Tigist','Alemu','Bekele',$1,'1990-04-05','Bole','Emergency Person','Guarantor Person',
         'Careful and punctual','','active','eligible','Bole',400) RETURNING id`,
      [PHONE],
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
  return { base, db, worker };
}

const requestedStart = () => new Date(Date.now() + 2 * 86_400_000).toISOString();

async function listings(base) {
  const list = await fetch(`${base}/api/workers?serviceId=${SERVICE_ID}`);
  assert.equal(list.status, 200);
  const query = new URLSearchParams({ serviceId: SERVICE_ID, requestedStart: requestedStart(), durationMinutes: '60' });
  const eligible = await fetch(`${base}/api/workers/eligible?${query}`);
  assert.equal(eligible.status, 200);
  return { list: await list.json(), eligible: await eligible.json() };
}

test('unverified eligible worker is not offered to clients', async (t) => {
  const { base, worker } = await fixture(t);
  const { list, eligible } = await listings(base);
  assert.equal(list.workers.some((w) => w.id === worker.id), false);
  assert.equal(eligible.workers.some((w) => w.id === worker.id), false);
});

test('verified worker is offered with trust badges and display name', async (t) => {
  const { base, db, worker } = await fixture(t);
  await verifyWorkerForTests(db, worker.id);
  const { list, eligible } = await listings(base);
  for (const body of [list, eligible]) {
    const match = body.workers.find((w) => w.id === worker.id);
    assert.ok(match, 'verified worker should be listed');
    assert.equal(match.name, 'Tigist A.');
    assert.equal(match.badges.faydaVerified, true);
    assert.equal(match.badges.policeClearance, true);
    assert.equal(match.bio, 'Careful and punctual');
    assert.equal(match.serviceArea, 'Bole');
    assert.equal(match.baseRate, 400);
  }
});

test('police clearance valid through its expiry day only', async (t) => {
  const { base, db, worker } = await fixture(t);
  const today = (await db.query('SELECT CURRENT_DATE::text AS d')).rows[0].d;
  await verifyWorkerForTests(db, worker.id, { policeExpiresOn: today });
  let { list, eligible } = await listings(base);
  assert.ok(list.workers.some((w) => w.id === worker.id), 'valid on its expiry day');
  assert.ok(eligible.workers.some((w) => w.id === worker.id));

  const yesterday = (await db.query("SELECT (CURRENT_DATE - 1)::text AS d")).rows[0].d;
  await db.query('UPDATE worker_documents SET expires_at=$1 WHERE worker_id=$2', [yesterday, worker.id]);
  ({ list, eligible } = await listings(base));
  assert.equal(list.workers.some((w) => w.id === worker.id), false);
  assert.equal(eligible.workers.some((w) => w.id === worker.id), false);
});

test('public payload never contains private fields', async (t) => {
  const { base, db, worker } = await fixture(t);
  await verifyWorkerForTests(db, worker.id);
  await db.query("UPDATE workers SET fayda_last4='4321' WHERE id=$1", [worker.id]);
  const { list, eligible } = await listings(base);
  for (const body of [list, eligible]) {
    assert.ok(body.workers.some((w) => w.id === worker.id));
    const json = JSON.stringify(body);
    for (const secret of [PHONE, 'date_of_birth', 'dateOfBirth', 'guarantor_name', 'emergency', 'Bekele', 'address_', 'Guarantor Person', 'Alemu Bekele']) {
      assert.equal(json.includes(secret), false, `payload leaked ${secret}`);
    }
    // The only Fayda mention allowed is the boolean badge.
    assert.equal(json.replaceAll('faydaVerified', '').toLowerCase().includes('fayda'), false, 'only the faydaVerified badge');
    assert.equal(json.includes('4321'), false);
  }
});

test('display name for legacy names', () => {
  assert.equal(displayName({ fullName: 'Hana Bekele' }), 'Hana B.');
  assert.equal(displayName({ fullName: 'Hana' }), 'Hana');
  assert.equal(displayName({ fullName: '' }), '');
  assert.equal(displayName({ firstName: 'Tigist', fathersName: 'Alemu', fullName: 'Tigist Alemu Bekele' }), 'Tigist A.');
});

test('Amharic bio falls back to English', () => {
  assert.equal(toPublicTrust({ bio: 'Hi', bioAm: '' }, 'am').bio, 'Hi');
  assert.equal(toPublicTrust({ bio: 'Hi', bioAm: 'ሰላም' }, 'am').bio, 'ሰላም');
  assert.equal(toPublicTrust({ bio: 'Hi', bioAm: 'ሰላም' }, 'en').bio, 'Hi');
});
