import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './index.mjs';
import { seedDemo } from './seed-demo.mjs';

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
    categories: await count(db, 'service_categories'),
    services: await count(db, 'services'),
    packages: await count(db, 'service_packages'),
    workers: await count(db, 'workers'),
    workerServices: await count(db, 'worker_services'),
  });
  const afterFirst = await snapshot();
  assert.equal(afterFirst.categories, 4);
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

  const categories = await db.query('SELECT id, name, name_am FROM service_categories ORDER BY display_order');
  assert.deepEqual(
    categories.rows.map((row) => row.id),
    ['cleaning', 'maid', 'security', 'caretaker'],
  );
  assert.equal(categories.rows[0].name_am, 'ጽዳት');
  assert.ok(categories.rows.every((row) => row.name_am));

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
