import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';
import { assertFieldKeys, decryptField, encryptField, hashField, normalizeFayda } from './field-crypto.mjs';
import { createPrivateStorage } from './private-storage.mjs';

function withEnv(overrides, fn) {
  const saved = {};
  for (const key of Object.keys(overrides)) saved[key] = process.env[key];
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

async function prepareRecorded024WithoutWorkerProfileSchema(t, setup = async () => {}) {
  const db = new PGlite();
  t.after(() => db.close());
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, {
    skipBtreeGist: true,
    skipMigrations: ['024', '032', '033', '034', '035', '036'],
  });
  await setup(db);
  await db.query("INSERT INTO schema_migrations(version) VALUES('024')");
  return { db, pool };
}

test('encrypts and decrypts a Fayda number with a fresh IV each time', () => {
  const a = encryptField('123456789012');
  const b = encryptField('123456789012');
  assert.notEqual(a, b);
  assert.match(a, /^v1:[^:]+:[^:]+:[^:]+$/);
  assert.equal(decryptField(a), '123456789012');
  assert.equal(decryptField(b), '123456789012');
  const [version, iv, tag, ciphertext] = a.split(':');
  const flipped = (ciphertext[0] === 'A' ? 'B' : 'A') + ciphertext.slice(1);
  assert.throws(() => decryptField([version, iv, tag, flipped].join(':')));
});

test('normalizes Fayda input', () => {
  assert.equal(normalizeFayda('1234 5678-9012'), '123456789012');
  assert.equal(normalizeFayda('1234567890123456'), '1234567890123456');
  assert.equal(normalizeFayda('12345'), null);
  assert.equal(normalizeFayda('12345678901a'), null);
});

test('hash is stable and key-dependent', () => {
  const first = hashField('123456789012');
  assert.equal(hashField('123456789012'), first);
  assert.match(first, /^[0-9a-f]{64}$/);
  const other = withEnv({ FIELD_HASH_KEY: 'b'.repeat(64) }, () => hashField('123456789012'));
  assert.notEqual(other, first);
});

test('refuses production without keys', () => {
  withEnv({ NODE_ENV: 'production', FIELD_ENCRYPTION_KEY: undefined, FIELD_HASH_KEY: undefined }, () => {
    assert.throws(() => assertFieldKeys(), /FIELD_ENCRYPTION_KEY and FIELD_HASH_KEY are required in production/);
  });
  withEnv({ NODE_ENV: 'production', FIELD_ENCRYPTION_KEY: 'a'.repeat(64), FIELD_HASH_KEY: undefined }, () => {
    assert.throws(() => assertFieldKeys());
  });
  withEnv({ NODE_ENV: 'production', FIELD_ENCRYPTION_KEY: 'a'.repeat(64), FIELD_HASH_KEY: 'b'.repeat(64) }, () => {
    assert.doesNotThrow(() => assertFieldKeys());
  });
});

test('a truncated GCM tag fails to decrypt', () => {
  const [version, iv, tag, ciphertext] = encryptField('123456789012').split(':');
  assert.equal(Buffer.from(tag, 'base64').length, 16);
  const short = Buffer.from(tag, 'base64').subarray(0, 4).toString('base64');
  assert.throws(() => decryptField([version, iv, short, ciphertext].join(':')), /authentication tag/i);
  const long = Buffer.concat([Buffer.from(tag, 'base64'), Buffer.from([0])]).toString('base64');
  assert.throws(() => decryptField([version, iv, long, ciphertext].join(':')), /authentication tag/i);
});

test('malformed field keys are rejected at startup with a clear error', () => {
  const good = { FIELD_ENCRYPTION_KEY: 'a'.repeat(64), FIELD_HASH_KEY: 'b'.repeat(64) };
  withEnv(good, () => assert.doesNotThrow(() => assertFieldKeys()));
  withEnv({ ...good, FIELD_ENCRYPTION_KEY: 'not-a-key' }, () => {
    assert.throws(() => assertFieldKeys(), /FIELD_ENCRYPTION_KEY must be 32 bytes/);
  });
  withEnv({ ...good, FIELD_HASH_KEY: 'abcd' }, () => {
    assert.throws(() => assertFieldKeys(), /FIELD_HASH_KEY must be 32 bytes/);
  });
  withEnv({ FIELD_ENCRYPTION_KEY: undefined, FIELD_HASH_KEY: undefined, NODE_ENV: 'test' }, () => {
    assert.doesNotThrow(() => assertFieldKeys());
  });
});

test('createApp refuses a private upload dir that is, or sits inside, the public upload dir', () => {
  const pool = { query: async () => ({ rows: [] }), connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) };
  const publicDir = mkdtempSync(join(tmpdir(), 'public-uploads-'));
  const keys = { FIELD_ENCRYPTION_KEY: 'a'.repeat(64), FIELD_HASH_KEY: 'b'.repeat(64) };
  for (const privateDir of [publicDir, join(publicDir, 'private'), join(publicDir, '..', basename(publicDir))]) {
    withEnv({ ...keys, UPLOAD_DIR: publicDir, PRIVATE_UPLOAD_DIR: privateDir }, () => {
      assert.throws(() => createApp({ pool, translateCatalogue: async () => null }), /PRIVATE_UPLOAD_DIR must not be/);
    });
  }
  const separate = mkdtempSync(join(tmpdir(), 'private-uploads-'));
  withEnv({ ...keys, UPLOAD_DIR: publicDir, PRIVATE_UPLOAD_DIR: separate, SESSION_SECRET: 'test-session-secret-for-foundation-guard-32!' }, () => {
    assert.doesNotThrow(() => createApp({ pool, translateCatalogue: async () => null }));
  });
});

test('private storage writes outside the public upload dir and rejects bad keys', () => {
  const dir = mkdtempSync(join(tmpdir(), 'private-'));
  const storage = createPrivateStorage({ dir });
  const key = storage.save(Buffer.from('x'), '.pdf');
  assert.match(key, /^[0-9a-f-]{36}\.pdf$/);
  assert.equal(existsSync(join(dir, key)), true);
  assert.equal(storage.exists(key), true);
  assert.ok(storage.open(key));
  storage.open(key).destroy();
  assert.equal(storage.open('../index.mjs'), null);
  assert.equal(storage.open('nope.pdf'), null);
  assert.equal(storage.exists('../index.mjs'), false);
  assert.throws(() => storage.save(Buffer.from('x'), '.exe'));
});

test('migration adds worker profile columns and Fayda uniqueness', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true });
  const insert = (name, hash) =>
    db.query('INSERT INTO workers(full_name, fayda_number_hash) VALUES($1,$2)', [name, hash]);
  await insert('One', 'abc');
  await assert.rejects(insert('Two', 'abc'), (error) => error.code === '23505');
  await insert('Three', null);
  await insert('Four', null);
  const worker = (await db.query("SELECT id, bio, languages, gender FROM workers WHERE full_name='Three'")).rows[0];
  assert.equal(worker.bio, '');
  assert.deepEqual(worker.languages, []);
  assert.equal(worker.gender, null);
  await assert.rejects(
    db.query("UPDATE workers SET bio=repeat('x',401) WHERE id=$1", [worker.id]),
    (error) => error.code === '23514',
  );
  await assert.rejects(
    db.query("UPDATE workers SET gender='other' WHERE id=$1", [worker.id]),
    (error) => error.code === '23514',
  );
  const file = (
    await db.query(
      "INSERT INTO file_attachments(storage_key, original_filename, mime_type, size_bytes, uploaded_by_worker) VALUES('k.pdf','k.pdf','application/pdf',1,$1) RETURNING id",
      [worker.id],
    )
  ).rows[0];
  const insertDoc = (type) =>
    db.query('INSERT INTO worker_documents(worker_id,file_id,document_type) VALUES($1,$2,$3)', [
      worker.id,
      file.id,
      type,
    ]);
  await insertDoc('police_clearance');
  await assert.rejects(insertDoc('passport'), (error) => error.code === '23514');
  await db.query("INSERT INTO worker_work_history(worker_id, role) VALUES($1,'Housekeeper')", [worker.id]);
  await db.query("INSERT INTO worker_trainings(worker_id, name, year) VALUES($1,'First aid',2024)", [worker.id]);
  await assert.rejects(
    db.query("INSERT INTO worker_trainings(worker_id, name, year) VALUES($1,'Old',1900)", [worker.id]),
    (error) => error.code === '23514',
  );
});

test('migration 038 repairs worker profiles when migration 024 is recorded but its schema is absent', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };

  await migrate(pool, {
    skipBtreeGist: true,
    skipMigrations: ['024', '032', '033', '034', '035', '036'],
  });
  const worker = (
    await db.query("INSERT INTO workers(full_name) VALUES('Preserved worker') RETURNING id")
  ).rows[0];
  const file = (
    await db.query(
      "INSERT INTO file_attachments(storage_key,original_filename,mime_type,size_bytes,uploaded_by_worker) VALUES('profile-repair.pdf','profile-repair.pdf','application/pdf',1,$1) RETURNING id",
      [worker.id],
    )
  ).rows[0];
  const document = (
    await db.query(
      "INSERT INTO worker_documents(worker_id,file_id,document_type) VALUES($1,$2,'police_clearance') RETURNING id",
      [worker.id, file.id],
    )
  ).rows[0];

  // Model the reported inconsistency in this disposable database only.
  await db.query("INSERT INTO schema_migrations(version) VALUES('024')");
  await migrate(pool, { skipBtreeGist: true });

  const repairedWorker = (
    await db.query('SELECT first_name,bio,languages FROM workers WHERE id=$1', [worker.id])
  ).rows[0];
  assert.deepEqual(repairedWorker, { first_name: '', bio: '', languages: [] });
  const repairedDocument = (
    await db.query('SELECT issued_on,review_reason FROM worker_documents WHERE id=$1', [document.id])
  ).rows[0];
  assert.deepEqual(repairedDocument, { issued_on: null, review_reason: '' });

  const expectedColumns = [
    ['workers', 'first_name'], ['workers', 'fathers_name'], ['workers', 'grandfathers_name'],
    ['workers', 'gender'], ['workers', 'date_of_birth'], ['workers', 'phone'],
    ['workers', 'address_subcity'], ['workers', 'address_woreda'], ['workers', 'address_kebele'],
    ['workers', 'address_house_number'], ['workers', 'education_level'], ['workers', 'years_experience'],
    ['workers', 'languages'], ['workers', 'languages_other'], ['workers', 'live_arrangement'],
    ['workers', 'work_schedule'], ['workers', 'emergency_name'], ['workers', 'emergency_relationship'],
    ['workers', 'emergency_phone'], ['workers', 'guarantor_name'], ['workers', 'guarantor_relationship'],
    ['workers', 'guarantor_phone'], ['workers', 'guarantor_address'], ['workers', 'bio'],
    ['workers', 'bio_am'], ['workers', 'fayda_number_encrypted'], ['workers', 'fayda_number_hash'],
    ['workers', 'fayda_last4'], ['workers', 'fayda_verified_at'], ['workers', 'fayda_verified_by'],
    ['workers', 'consent_recorded_at'], ['workers', 'consent_recorded_by'], ['workers', 'agreement_signed_on'],
    ['worker_documents', 'issued_on'], ['worker_documents', 'review_reason'],
  ];
  const presentColumns = (
    await db.query(
      "SELECT c.table_name,c.column_name FROM information_schema.columns c JOIN unnest($1::text[],$2::text[]) expected(table_name,column_name) USING(table_name,column_name) WHERE c.table_schema='public'",
      [expectedColumns.map(([table]) => table), expectedColumns.map(([, column]) => column)],
    )
  ).rows;
  assert.equal(presentColumns.length, expectedColumns.length);

  const expectedRelations = ['worker_work_history', 'worker_trainings'];
  const relations = (
    await db.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name=ANY($1::text[])",
      [expectedRelations],
    )
  ).rows.map((row) => row.table_name);
  assert.deepEqual(relations.sort(), expectedRelations.sort());
  const indexNames = (
    await db.query(
      "SELECT indexname FROM pg_indexes WHERE schemaname='public' AND indexname=ANY($1::text[]) ORDER BY indexname",
      [['workers_fayda_hash_unique', 'idx_worker_work_history_worker', 'idx_worker_trainings_worker']],
    )
  ).rows.map((row) => row.indexname);
  assert.deepEqual(indexNames, [
    'idx_worker_trainings_worker', 'idx_worker_work_history_worker', 'workers_fayda_hash_unique',
  ]);
  const constraint = (
    await db.query(
      "SELECT pg_get_constraintdef(oid,true) AS definition FROM pg_constraint WHERE conrelid='worker_documents'::regclass AND conname='worker_documents_type_check'",
    )
  ).rows[0];
  assert.match(constraint.definition, /police_clearance/);
  assert.equal((await db.query('SELECT count(*)::int AS count FROM workers')).rows[0].count, 1);
  assert.equal((await db.query('SELECT count(*)::int AS count FROM worker_documents')).rows[0].count, 1);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 1);

  // Running the repair again is a no-op and does not duplicate migration history.
  await migrate(pool, { skipBtreeGist: true });
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 1);
});

test('migration 038 rejects a same-name worker column with the wrong type and rolls back', async (t) => {
  const { db, pool } = await prepareRecorded024WithoutWorkerProfileSchema(t, (db) =>
    db.query('ALTER TABLE workers ADD COLUMN first_name INTEGER'),
  );

  await assert.rejects(migrate(pool, { skipBtreeGist: true }), /missing or conflicting definitions: workers\.first_name/);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 0);
  assert.equal((await db.query("SELECT udt_name FROM information_schema.columns WHERE table_schema='public' AND table_name='workers' AND column_name='first_name'")).rows[0].udt_name, 'int4');
  assert.equal((await db.query("SELECT to_regclass('public.worker_work_history') AS relation")).rows[0].relation, null);
});

test('migration 038 rejects a same-name worker column with the wrong default', async (t) => {
  const { db, pool } = await prepareRecorded024WithoutWorkerProfileSchema(t, (db) =>
    db.query("ALTER TABLE workers ADD COLUMN first_name TEXT NOT NULL DEFAULT 'unexpected'"),
  );

  await assert.rejects(migrate(pool, { skipBtreeGist: true }), /missing or conflicting definitions: workers\.first_name/);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 0);
  assert.equal((await db.query("SELECT column_default FROM information_schema.columns WHERE table_schema='public' AND table_name='workers' AND column_name='first_name'")).rows[0].column_default, "'unexpected'::text");
});

test('migration 038 rejects a same-name Fayda index with the wrong uniqueness and predicate', async (t) => {
  const { db, pool } = await prepareRecorded024WithoutWorkerProfileSchema(t, async (db) => {
    await db.query('ALTER TABLE workers ADD COLUMN fayda_number_hash TEXT');
    await db.query('CREATE INDEX workers_fayda_hash_unique ON workers(fayda_number_hash)');
  });

  await assert.rejects(migrate(pool, { skipBtreeGist: true }), /indexes have missing or conflicting definitions: workers_fayda_hash_unique/);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 0);
  assert.equal((await db.query("SELECT indisunique FROM pg_index WHERE indexrelid='public.workers_fayda_hash_unique'::regclass")).rows[0].indisunique, false);
});

test('migration 038 rejects a same-name work-history table with an incorrect column type', async (t) => {
  const { db, pool } = await prepareRecorded024WithoutWorkerProfileSchema(t, (db) =>
    db.query('CREATE TABLE worker_work_history(worker_id UUID, display_order INT, role INT)'),
  );

  await assert.rejects(migrate(pool, { skipBtreeGist: true }), /missing or conflicting definitions: .*worker_work_history\.role/);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 0);
  assert.equal((await db.query("SELECT udt_name FROM information_schema.columns WHERE table_schema='public' AND table_name='worker_work_history' AND column_name='role'")).rows[0].udt_name, 'int4');
});

test('migration 038 rejects an existing document-type check with a conflicting definition', async (t) => {
  const { db, pool } = await prepareRecorded024WithoutWorkerProfileSchema(t, (db) =>
    db.query("ALTER TABLE worker_documents ADD CONSTRAINT worker_documents_type_check CHECK(document_type IN ('police_clearance'))"),
  );

  await assert.rejects(migrate(pool, { skipBtreeGist: true }), /unexpected definition/);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 0);
});

test('migration 038 rejects a same-name worker check constraint with a conflicting definition', async (t) => {
  const { db, pool } = await prepareRecorded024WithoutWorkerProfileSchema(t, async (db) => {
    await db.query('ALTER TABLE workers ADD COLUMN gender TEXT');
    await db.query('ALTER TABLE workers ADD CONSTRAINT workers_gender_check CHECK(gender IS NOT NULL)');
  });

  await assert.rejects(migrate(pool, { skipBtreeGist: true }), /check constraints have missing or conflicting definitions: .*workers_gender_check/);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 0);
});

test('migration 038 rejects an existing worker-history foreign key with the wrong delete behavior', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, {
    skipBtreeGist: true,
    skipMigrations: ['032', '033', '034', '035', '036'],
  });
  await db.query('ALTER TABLE worker_work_history DROP CONSTRAINT worker_work_history_worker_id_fkey');
  await db.query('ALTER TABLE worker_work_history ADD CONSTRAINT worker_work_history_worker_id_fkey FOREIGN KEY(worker_id) REFERENCES workers(id) ON DELETE CASCADE');

  await assert.rejects(migrate(pool, { skipBtreeGist: true }), /foreign keys have missing or conflicting definitions: .*worker_work_history_worker_id_fkey/);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version='038'")).rows[0].count, 0);
  assert.equal((await db.query("SELECT confdeltype FROM pg_constraint WHERE conname='worker_work_history_worker_id_fkey'")).rows[0].confdeltype, 'c');
});
