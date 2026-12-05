import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes, scryptSync } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';

process.env.FIELD_ENCRYPTION_KEY = 'a1'.repeat(32);
process.env.FIELD_HASH_KEY = 'b2'.repeat(32);

const SERVICE_ID = 'handyman_plumbing';
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('1 0 obj<<>>endobj\n%%EOF\n')]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const isoDate = (offsetDays) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

async function fixture(t) {
  process.env.SESSION_SECRET = 'test-session-secret-for-worker-documents-32-bytes!';
  const dir = await mkdtemp(join(tmpdir(), 'meraki-private-'));
  process.env.PRIVATE_UPLOAD_DIR = dir;
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true, skipMigrations: ['023'] });
  await db.query('DELETE FROM service_skill_requirements WHERE service_id=$1', [SERVICE_ID]);
  const salt = randomBytes(16);
  const hash = `scrypt$${salt.toString('hex')}$${scryptSync('StaffPassword123!', salt, 64).toString('hex')}`;
  await db.query('INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES($1,$2,$3,$4)', [
    'Demo Admin',
    'admin@example.test',
    hash,
    'admin',
  ]);
  const server = createServer(createApp({ pool, translateCatalogue: async () => null }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.close();
    await db.close();
    await rm(dir, { recursive: true, force: true });
  });
  const login = await fetch(`${base}/api/management/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.test', password: 'StaffPassword123!' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const call = async (method, path, body) => {
    const res = await fetch(`${base}/api/management${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  };
  const upload = async (workerId, body, { type = 'police_clearance', mime = 'application/pdf', name = 'scan.pdf', extra = {}, withCookie = true } = {}) => {
    const res = await fetch(`${base}/api/management/workers/${workerId}/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': mime,
        'X-Filename': encodeURIComponent(name),
        'X-Document-Type': type,
        ...(withCookie ? { Cookie: cookie } : {}),
        ...extra,
      },
      body,
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  };
  const getFile = (workerId, documentId, withCookie = true) =>
    fetch(`${base}/api/management/workers/${workerId}/documents/${documentId}/file`, {
      headers: withCookie ? { Cookie: cookie } : {},
    });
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
    return res.json.worker.id;
  };
  return { base, db, dir, call, upload, getFile, createWorker };
}

test('uploads a private PDF and streams it only to staff', async (t) => {
  const { base, dir, db, upload, getFile, createWorker } = await fixture(t);
  const workerId = await createWorker();
  const created = await upload(workerId, PDF, { extra: { 'X-Issued-On': isoDate(-5), 'X-Expires-On': isoDate(300) } });
  assert.equal(created.status, 201);
  const doc = created.json.document;
  assert.equal(doc.type, 'police_clearance');
  assert.equal(doc.status, 'pending');
  assert.equal(doc.originalFilename, 'scan.pdf');
  assert.equal(doc.mimeType, 'application/pdf');
  assert.equal(doc.sizeBytes, PDF.length);
  assert.equal(doc.expiresOn, isoDate(300));
  assert.equal(JSON.stringify(created.json).includes('storage'), false);

  const stored = (await db.query('SELECT f.storage_key,f.visibility,f.uploaded_by_staff FROM file_attachments f JOIN worker_documents d ON d.file_id=f.id WHERE d.id=$1', [doc.id])).rows[0];
  assert.equal(stored.visibility, 'private');
  assert.ok(stored.uploaded_by_staff);

  const res = await getFile(workerId, doc.id);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  assert.match(res.headers.get('content-disposition'), /^inline; filename="scan\.pdf"/);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), PDF);

  assert.equal((await getFile(workerId, doc.id, false)).status, 401);
  assert.equal((await upload(workerId, PDF, { withCookie: false })).status, 401);
  assert.equal((await fetch(`${base}/api/uploads/${stored.storage_key}`)).status, 404);
  assert.equal((await readdir(dir)).length, 1);
});

test('rejects lying or oversized uploads and writes nothing', async (t) => {
  const { dir, db, upload, createWorker } = await fixture(t);
  const workerId = await createWorker();
  assert.equal((await upload(workerId, JPEG, { mime: 'application/pdf' })).status, 400);
  assert.equal((await upload(workerId, PDF, { mime: 'image/png', name: 'x.png' })).status, 400);
  assert.equal((await upload(workerId, Buffer.alloc(0))).status, 400);
  assert.equal((await upload(workerId, PDF, { mime: 'text/plain' })).status, 400);
  const huge = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024 + 1 - PDF.length)]);
  assert.equal(huge.length, 10 * 1024 * 1024 + 1);
  assert.ok([400, 413].includes((await upload(workerId, huge)).status));
  const passport = await upload(workerId, PDF, { type: 'passport' });
  assert.equal(passport.status, 400);
  assert.ok(passport.json.error.fields.documentType);
  const badDate = await upload(workerId, PDF, { extra: { 'X-Expires-On': '2026-13-45' } });
  assert.equal(badDate.status, 400);
  assert.ok(badDate.json.error.fields.expiresOn);
  assert.equal((await upload('00000000-0000-4000-8000-000000000000', PDF)).status, 404);
  assert.deepEqual(await readdir(dir), []);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM worker_documents')).rows[0].n, 0);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM file_attachments')).rows[0].n, 0);
});

test("another worker's document id is 404 and not audited", async (t) => {
  const { db, call, upload, getFile, createWorker } = await fixture(t);
  const workerA = await createWorker('Worker A');
  const workerB = await createWorker('Worker B');
  const { json } = await upload(workerA, PDF);
  const documentId = json.document.id;
  assert.equal((await getFile(workerB, documentId)).status, 404);
  const patch = await call('PATCH', `/workers/${workerB}/documents/${documentId}`, { status: 'rejected', reason: 'No' });
  assert.equal(patch.status, 404);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM audit_logs WHERE action IN ('worker.document_viewed','worker.document_reviewed')")).rows[0].n, 0);
  assert.equal((await db.query('SELECT review_status FROM worker_documents WHERE id=$1', [documentId])).rows[0].review_status, 'pending');
});

test('a missing file on disk is a clear 404', async (t) => {
  const { db, upload, getFile, createWorker } = await fixture(t);
  const workerId = await createWorker();
  const { json } = await upload(workerId, PDF);
  await db.query("UPDATE file_attachments SET storage_key='11111111-1111-4111-8111-111111111111.pdf'");
  const res = await getFile(workerId, json.document.id);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.message, 'The file is no longer available. Upload it again.');
});

test('approving a police clearance needs an expiry date and makes the badge appear', async (t) => {
  const { db, call, upload, createWorker } = await fixture(t);
  const workerId = await createWorker();
  const { json } = await upload(workerId, PDF);
  const documentId = json.document.id;
  const missing = await call('PATCH', `/workers/${workerId}/documents/${documentId}`, { status: 'approved' });
  assert.equal(missing.status, 400);
  assert.ok(missing.json.error.fields.expiresOn);
  let profile = await call('GET', `/workers/${workerId}/profile`);
  assert.equal(profile.json.checklist.policeClearance, 'pending');

  const ok = await call('PATCH', `/workers/${workerId}/documents/${documentId}`, { status: 'approved', expiresOn: isoDate(200), issuedOn: isoDate(-10), reason: 'Checked at source' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.document.status, 'approved');
  assert.equal(ok.json.document.expiresOn, isoDate(200));
  assert.equal(ok.json.document.reviewedBy, 'Demo Admin');
  profile = await call('GET', `/workers/${workerId}/profile`);
  assert.equal(profile.json.checklist.policeClearance, 'valid');
  assert.equal(profile.json.documents[0].originalFilename, 'scan.pdf');
  assert.equal(profile.json.documents[0].sizeBytes, PDF.length);
  assert.equal(profile.json.documents[0].reviewedBy, 'Demo Admin');

  const history = (await db.query('SELECT from_status,to_status,reason FROM worker_document_history WHERE document_id=$1', [documentId])).rows;
  assert.deepEqual(history, [{ from_status: 'pending', to_status: 'approved', reason: 'Checked at source' }]);
  const audit = (await db.query("SELECT actor,metadata FROM audit_logs WHERE action='worker.document_reviewed'")).rows;
  assert.equal(audit.length, 1);
  assert.equal(audit[0].actor, 'admin@example.test');
});

test('review validates status and dates; other types need no expiry', async (t) => {
  const { call, upload, createWorker } = await fixture(t);
  const workerId = await createWorker();
  const letter = (await upload(workerId, JPEG, { type: 'guarantee_letter', mime: 'image/jpeg', name: 'g.jpg' })).json.document.id;
  assert.equal((await call('PATCH', `/workers/${workerId}/documents/${letter}`, { status: 'pending' })).status, 400);
  assert.equal((await call('PATCH', `/workers/${workerId}/documents/${letter}`, { status: 'approved', expiresOn: 'soon' })).status, 400);
  assert.equal((await call('PATCH', `/workers/${workerId}/documents/${letter}`, { status: 'approved' })).status, 200);
  const medical = (await upload(workerId, PDF, { type: 'medical_certificate' })).json.document.id;
  assert.equal((await call('PATCH', `/workers/${workerId}/documents/${medical}`, { status: 'approved' })).status, 400);
  const rejected = await call('PATCH', `/workers/${workerId}/documents/${medical}`, { status: 'rejected', reason: 'Unreadable' });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.json.document.reviewReason, 'Unreadable');
  assert.equal((await call('PATCH', `/workers/${workerId}/documents/00000000-0000-4000-8000-000000000000`, { status: 'rejected' })).status, 404);
});

test('viewing is audited', async (t) => {
  const { db, upload, getFile, createWorker } = await fixture(t);
  const workerId = await createWorker();
  const { json } = await upload(workerId, PDF, { name: 'Tigist "ID" ስም.pdf' });
  const res = await getFile(workerId, json.document.id);
  assert.equal(res.status, 200);
  assert.doesNotMatch(res.headers.get('content-disposition'), /[ሀ-፿]|""/);
  await res.arrayBuffer();
  const rows = (await db.query("SELECT actor,entity_type,entity_id,metadata FROM audit_logs WHERE action='worker.document_viewed'")).rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].actor, 'admin@example.test');
  assert.equal(rows[0].entity_id, workerId);
  assert.equal(rows[0].metadata.documentId, json.document.id);
  const uploaded = (await db.query("SELECT metadata FROM audit_logs WHERE action='worker.document_uploaded'")).rows;
  assert.equal(uploaded.length, 1);
  assert.equal(uploaded[0].metadata.type, 'police_clearance');
});

test('CORS preflight allows the document upload headers', async (t) => {
  const { base, createWorker } = await fixture(t);
  const workerId = await createWorker();
  const res = await fetch(`${base}/api/management/workers/${workerId}/documents`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:8081',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'x-document-type,x-issued-on,x-expires-on,x-filename,content-type',
    },
  });
  assert.equal(res.status, 204);
  const allowed = res.headers.get('access-control-allow-headers').toLowerCase().split(',');
  for (const header of ['x-document-type', 'x-issued-on', 'x-expires-on', 'x-filename', 'content-type'])
    assert.ok(allowed.includes(header), `${header} is allowed`);
});
