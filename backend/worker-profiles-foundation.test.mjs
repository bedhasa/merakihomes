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
