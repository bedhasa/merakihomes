import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './index.mjs';
import { seedDemo } from './seed-demo.mjs';
import { BOOKABLE_SQL } from './worker-trust.mjs';

function poolFor(db) {
  return {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
}

const SERVICE_IDS = [
  'child_care',
  'cloth_washing',
  'home_cleaning',
  'home_security_guard',
  'maid_full_time',
  'maid_part_time',
];

async function count(db, table) {
  return Number((await db.query(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);
}

test('demo seed fills the new catalogue and is idempotent', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const pool = poolFor(db);
  await migrate(pool, { skipBtreeGist: true });
  assert.equal(await count(db, 'services'), 0);

  const first = await seedDemo(pool);
  const snapshot = async () => ({
    categories: (await db.query('SELECT count(*)::int AS n FROM service_categories WHERE is_active')).rows[0].n,
    services: await count(db, 'services'),
    packages: await count(db, 'service_packages'),
    workers: await count(db, 'workers'),
    workerServices: await count(db, 'worker_services'),
  });
  const afterFirst = await snapshot();
  assert.equal(afterFirst.categories, 7);
  assert.equal(afterFirst.services, 6);
  assert.ok(first.active_packages >= 6);

  const second = await seedDemo(pool);
  assert.deepEqual(await snapshot(), afterFirst);
  assert.deepEqual(second, first);

  const services = await db.query('SELECT id, category_id, is_active FROM services ORDER BY id');
  assert.deepEqual(
    services.rows.map((row) => row.id),
    SERVICE_IDS,
  );
  assert.ok(services.rows.every((row) => row.is_active));

  const withoutPackages = await db.query(
    `SELECT s.id FROM services s
     WHERE NOT EXISTS (SELECT 1 FROM service_packages p WHERE p.service_id = s.id AND p.is_active)`,
  );
  assert.deepEqual(withoutPackages.rows, []);

  const categories = await db.query('SELECT id, name, name_am, is_active FROM service_categories ORDER BY display_order');
  const activeCategoryIds = categories.rows.filter((row) => row.is_active).map((row) => row.id);
  assert.deepEqual(activeCategoryIds, ['cleaning', 'maid', 'home_maintenance', 'security', 'family_care', 'caretaker', 'cooking']);
  assert.equal(categories.rows.find((row) => row.id === 'legacy').is_active, false);
  assert.equal(categories.rows[0].name_am, 'ጽዳት');
  assert.ok(categories.rows.filter((row) => ['cleaning', 'maid', 'security', 'caretaker'].includes(row.id)).every((row) => row.name_am));

  const byId = Object.fromEntries(services.rows.map((row) => [row.id, row.category_id]));
  assert.equal(byId.home_cleaning, 'cleaning');
  assert.equal(byId.maid_part_time, 'maid');
  assert.equal(byId.home_security_guard, 'security');
  assert.equal(byId.child_care, 'caretaker');

  const amharic = await db.query("SELECT name_am FROM services WHERE id='home_cleaning'");
  assert.equal(amharic.rows[0].name_am, 'የቤት ጽዳት');
  const packagesAm = await db.query("SELECT 1 FROM service_packages WHERE name_am = ''");
  assert.equal(packagesAm.rowCount, 0);

  const qualifications = await db.query('SELECT DISTINCT service_id FROM worker_services');
  assert.ok(qualifications.rows.length > 0);
  assert.ok(qualifications.rows.every((row) => SERVICE_IDS.includes(row.service_id)));
});

test('demo workers are bookable after seeding', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const pool = poolFor(db);
  await migrate(pool, { skipBtreeGist: true });
  await seedDemo(pool);
  await seedDemo(pool);

  const demo = Number((await db.query('SELECT count(*) AS n FROM workers WHERE is_demo')).rows[0].n);
  assert.equal(demo, 10);
  const bookable = await db.query(`SELECT w.worker_code FROM workers w WHERE w.is_demo AND ${BOOKABLE_SQL}`);
  assert.equal(bookable.rowCount, demo);

  const clearances = await db.query(
    `SELECT worker_id, count(*)::int AS n FROM worker_documents WHERE document_type='police_clearance' GROUP BY worker_id`,
  );
  assert.equal(clearances.rowCount, demo);
  assert.ok(clearances.rows.every((row) => row.n === 1));

  const files = await db.query(
    `SELECT f.visibility, f.storage_key FROM file_attachments f JOIN worker_documents d ON d.file_id=f.id`,
  );
  assert.equal(files.rowCount, demo);
  assert.ok(files.rows.every((row) => row.visibility === 'private' && /^demo-DEMO-W\d+\.pdf$/.test(row.storage_key)));

  const profile = await db.query(
    `SELECT first_name, fathers_name, full_name, languages, bio, years_experience, fayda_last4, fayda_number_encrypted, fayda_number_hash
     FROM workers WHERE worker_code='DEMO-W001'`,
  );
  const row = profile.rows[0];
  assert.equal(row.first_name, 'Abebe');
  assert.equal(row.fathers_name, 'Bekele');
  assert.deepEqual(row.languages, ['am', 'en']);
  assert.ok(row.bio.length > 0 && row.bio.length <= 400);
  assert.ok(row.years_experience >= 2 && row.years_experience <= 8);
  assert.equal(row.fayda_last4, '0000');
  assert.equal(row.fayda_number_encrypted, null);
  assert.equal(row.fayda_number_hash, null);
});
