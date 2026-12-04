import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './index.mjs';

function poolFor(db) {
  return {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
}

async function count(db, table) {
  return Number((await db.query(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);
}

test('full migration leaves an empty catalogue and keeps accounts', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await migrate(poolFor(db), { skipBtreeGist: true });
  assert.equal(await count(db, 'services'), 0);
  assert.equal(await count(db, 'service_categories'), 0);
  assert.equal(await count(db, 'bookings'), 0);
  assert.ok((await count(db, 'staff_roles')) > 0);
});

test('skipping 023 keeps the legacy services under the legacy category', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await migrate(poolFor(db), { skipBtreeGist: true, skipMigrations: ['023'] });
  const service = await db.query("SELECT category_id FROM services WHERE id='premium_home_cleaning'");
  assert.equal(service.rows[0].category_id, 'legacy');
  const recorded = await db.query("SELECT 1 FROM schema_migrations WHERE version='023'");
  assert.equal(recorded.rowCount, 0);
});

test('a service without a category is rejected', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await migrate(poolFor(db), { skipBtreeGist: true, skipMigrations: ['023'] });
  await assert.rejects(
    db.query(
      "INSERT INTO services(id,name,pricing_type,base_price,unit,estimated_duration_minutes) VALUES('no_category','No category','fixed',1,'visit',30)",
    ),
    (error) => error.code === '23502',
  );
});

test('Amharic columns are NOT NULL with an empty-string default on all three tables', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await migrate(poolFor(db), { skipBtreeGist: true, skipMigrations: ['023'] });
  const { rows } = await db.query(
    `SELECT table_name, column_name, is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema = current_schema()
       AND table_name IN ('service_categories','services','service_packages')
       AND column_name IN ('name_am','description_am')
     ORDER BY table_name, column_name`,
  );
  assert.equal(rows.length, 6);
  for (const row of rows) {
    const label = `${row.table_name}.${row.column_name}`;
    assert.equal(row.is_nullable, 'NO', `${label} must be NOT NULL`);
    assert.ok(String(row.column_default).includes("''"), `${label} must default to ''`);
  }
});

test('migration 023 removes services and bookings but keeps customers, workers and staff roles', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const pool = poolFor(db);
  await migrate(pool, { skipBtreeGist: true, skipMigrations: ['023'] });
  await db.query(
    "INSERT INTO customers(id,full_name) VALUES('00000000-0000-0000-0000-0000000000c1','Test Customer')",
  );
  await db.query(
    "INSERT INTO workers(id,full_name) VALUES('00000000-0000-0000-0000-0000000000a1','Test Worker')",
  );
  await db.query(
    `INSERT INTO bookings(reference,customer_id,service_id,service_name_snapshot,selection_method,
       customer_name_snapshot,customer_phone_snapshot,address_snapshot,neighborhood,requested_start,
       estimated_duration_minutes,currency)
     VALUES('MH-TEST-1','00000000-0000-0000-0000-0000000000c1','premium_home_cleaning','Premium Home Cleaning',
       'customer_selected','Test Customer','+251900000000','Bole','Bole',now(),120,'USD')`,
  );
  const customerId = '00000000-0000-0000-0000-0000000000c1';
  const bookingId = (await db.query("SELECT id FROM bookings WHERE reference='MH-TEST-1'")).rows[0].id;
  // notifications have no FK to bookings: one booking notification (with a delivery) and one account notification.
  const bookingNotification = (
    await db.query(
      `INSERT INTO notifications(recipient,channel,template,related_entity,recipient_type,recipient_id,event,category,entity_type,entity_id)
       VALUES('customer:c1','in_app','booking.requested',$1,'customer',$2,'booking.requested','booking','booking',$3) RETURNING id`,
      [`booking:${bookingId}`, customerId, bookingId],
    )
  ).rows[0].id;
  await db.query("INSERT INTO notification_deliveries(notification_id,channel) VALUES($1,'email')", [
    bookingNotification,
  ]);
  await db.query(
    `INSERT INTO notifications(recipient,channel,template,related_entity,recipient_type,recipient_id,event,category,entity_type,entity_id)
     VALUES('customer:c1','in_app','account.welcome','customer:c1','customer',$1::uuid,'account.welcome','account','customer',$1::text)`,
    [customerId],
  );
  assert.equal(await count(db, 'bookings'), 1);
  assert.equal(await count(db, 'notifications'), 2);
  assert.equal(await count(db, 'notification_deliveries'), 1);
  assert.ok((await count(db, 'services')) > 0);

  await migrate(pool, { skipBtreeGist: true });

  assert.equal(await count(db, 'bookings'), 0);
  assert.equal(await count(db, 'services'), 0);
  assert.equal(await count(db, 'service_categories'), 0);
  assert.equal(await count(db, 'notification_deliveries'), 0);
  const remaining = await db.query('SELECT category FROM notifications');
  assert.deepEqual(
    remaining.rows.map((row) => row.category),
    ['account'],
  );
  assert.equal(await count(db, 'customers'), 1);
  assert.equal(await count(db, 'workers'), 1);
  assert.ok((await count(db, 'staff_roles')) > 0);
  const recorded = await db.query("SELECT 1 FROM schema_migrations WHERE version='023'");
  assert.equal(recorded.rowCount, 1);
});
