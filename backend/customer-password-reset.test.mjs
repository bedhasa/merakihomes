import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';

async function fixture(t, emailSend = async () => ({ providerReference: 'test-mail' }), { passwordResetFetch } = {}) {
  process.env.SESSION_SECRET = 'test-session-secret-for-password-reset-suite-32-bytes';
  process.env.APP_URL = 'https://meraki.example';
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true });
  const notifications = {
    transports: { email: { send: emailSend } },
    rememberLocale: async () => {},
    enqueue: async (_client, key, payload) => {
      notifications.events.push({ key, payload });
    },
    registerRoutes: () => {},
    events: [],
  };
  const appOptions = { pool, notifications };
  if (emailSend) appOptions.passwordResetEmailSend = emailSend;
  if (passwordResetFetch) appOptions.passwordResetFetch = passwordResetFetch;
  const server = createServer(createApp(appOptions));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.close();
    await db.close();
  });
  return { base, db, notifications };
}

const post = (base, path, body) =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const requestReset = (base, email) => post(base, '/api/customers/password-reset/request', { email });

async function register(base, email = 'reset@example.test') {
  return post(base, '/api/customers/register', {
    name: 'Reset Customer',
    email,
    phone: '+251 911 222 333',
    password: 'OldCustomerPassword1',
  });
}

test('password reset is generic, stores only a hash, expires in 30 minutes, and invalidates web and mobile sessions', async (t) => {
  let token;
  const { base, db } = await fixture(t, async ({ to, text }) => {
    assert.equal(to, 'reset@example.test');
    token = /reset-password\?token=([A-Za-z0-9_-]{43})/.exec(text)?.[1];
    assert.ok(token);
    return { providerReference: 'accepted' };
  });
  const registered = await register(base);
  assert.equal(registered.status, 201);
  const oldCookie = registered.headers.get('set-cookie').split(';')[0];
  const mobileLogin = await post(base, '/api/mobile/auth/login', {
    email: 'reset@example.test',
    password: 'OldCustomerPassword1',
  });
  const mobileToken = (await mobileLogin.json()).accessToken;
  const oldMeCookie = await fetch(`${base}/api/customers/me`, { headers: { Cookie: oldCookie } });
  const oldMeMobile = await fetch(`${base}/api/customers/me`, {
    headers: { Authorization: `Bearer ${mobileToken}` },
  });
  assert.equal(oldMeCookie.status, 200);
  assert.equal(oldMeMobile.status, 200);

  const unknown = await requestReset(base, 'unknown@example.test');
  const known = await requestReset(base, 'reset@example.test');
  assert.equal(unknown.status, 202);
  assert.equal(known.status, 202);
  assert.deepEqual(await unknown.json(), await known.json());
  const stored = (await db.query('SELECT token_hash,expires_at,created_at FROM customer_password_resets'))
    .rows[0];
  assert.equal(stored.token_hash, createHash('sha256').update(token).digest('hex'));
  assert.equal(stored.token_hash.includes(token), false);
  assert.ok(new Date(stored.expires_at).getTime() - Date.now() > 29 * 60_000);
  assert.ok(new Date(stored.expires_at).getTime() - Date.now() <= 30 * 60_000);
  assert.equal(
    (
      await db.query(
        `SELECT count(*)::int AS count FROM notifications
    WHERE concat_ws(' ',body,action_url,data::text) LIKE $1`,
        [`%${token}%`],
      )
    ).rows[0].count,
    0,
  );
  assert.equal(
    (
      await db.query(
        `SELECT count(*)::int AS count FROM audit_logs
    WHERE concat_ws(' ',reason,metadata::text) LIKE $1`,
        [`%${token}%`],
      )
    ).rows[0].count,
    0,
  );

  const completed = await post(base, '/api/customers/password-reset/complete', {
    token,
    password: 'NewCustomerPassword1',
    confirmPassword: 'NewCustomerPassword1',
  });
  assert.equal(completed.status, 200);
  assert.equal((await fetch(`${base}/api/customers/me`, { headers: { Cookie: oldCookie } })).status, 401);
  assert.equal(
    (await fetch(`${base}/api/customers/me`, { headers: { Authorization: `Bearer ${mobileToken}` } })).status,
    401,
  );
  const newLogin = await post(base, '/api/customers/login', {
    email: 'reset@example.test',
    password: 'NewCustomerPassword1',
  });
  assert.equal(newLogin.status, 200);
  assert.equal(
    (await db.query('SELECT session_version FROM customer_auth WHERE email=$1', ['reset@example.test']))
      .rows[0].session_version,
    1,
  );
});

test('password reset rejects invalid, mismatched, short, expired, and reused tokens', async (t) => {
  let tokens = [];
  const { base, db } = await fixture(t, async ({ text }) => {
    const token = /reset-password\?token=([A-Za-z0-9_-]{43})/.exec(text)?.[1];
    tokens.push(token);
    return { providerReference: 'accepted' };
  });
  await register(base);
  assert.equal(
    (
      await post(base, '/api/customers/password-reset/complete', {
        token: 'bad',
        password: 'LongPassword123',
        confirmPassword: 'LongPassword123',
      })
    ).status,
    400,
  );
  await requestReset(base, 'reset@example.test');
  const mismatch = await post(base, '/api/customers/password-reset/complete', {
    token: tokens[0],
    password: 'LongPassword123',
    confirmPassword: 'DifferentLongPassword123',
  });
  assert.equal(mismatch.status, 400);
  const short = await post(base, '/api/customers/password-reset/complete', {
    token: tokens[0],
    password: 'short',
    confirmPassword: 'short',
  });
  assert.equal(short.status, 400);
  await db.query("UPDATE customer_password_resets SET expires_at=now()-interval '1 second'");
  const expired = await post(base, '/api/customers/password-reset/complete', {
    token: tokens[0],
    password: 'LongPassword123',
    confirmPassword: 'LongPassword123',
  });
  assert.equal(expired.status, 400);
  await db.query("UPDATE customer_password_resets SET created_at=now()-interval '2 minutes'");
  await requestReset(base, 'reset@example.test');
  const completed = await post(base, '/api/customers/password-reset/complete', {
    token: tokens[1],
    password: 'NewPasswordLong123',
    confirmPassword: 'NewPasswordLong123',
  });
  assert.equal(completed.status, 200);
  const reused = await post(base, '/api/customers/password-reset/complete', {
    token: tokens[1],
    password: 'AnotherPasswordLong123',
    confirmPassword: 'AnotherPasswordLong123',
  });
  assert.equal(reused.status, 400);
});

test('failed and skipped direct email delivery remove the reset record and expose no provider error', async (t) => {
  let mode = 'throw',
    providerToken;
  const { base, db } = await fixture(t, async ({ text }) => {
    providerToken = /reset-password\?token=([A-Za-z0-9_-]{43})/.exec(text)?.[1];
    if (mode === 'throw') throw new Error(`sensitive provider response ${providerToken}`);
    return { skipped: true, reason: 'not configured' };
  });
  await register(base);
  const thrown = await requestReset(base, 'reset@example.test');
  assert.equal(thrown.status, 202);
  assert.equal(JSON.stringify(await thrown.json()).includes(providerToken), false);
  assert.equal(
    (await db.query('SELECT count(*)::int AS count FROM customer_password_resets')).rows[0].count,
    0,
  );
  mode = 'skipped';
  const skipped = await requestReset(base, 'reset@example.test');
  assert.equal(skipped.status, 202);
  assert.equal(
    (await db.query('SELECT count(*)::int AS count FROM customer_password_resets')).rows[0].count,
    0,
  );
});

test('password reset removes its token when the configured email provider has a network failure', async (t) => {
  const { createResendApiTransport } = await import('./notifications/channels/email.mjs');
  const providerError = new Error('simulated provider failure containing a sensitive reset URL');
  const transport = createResendApiTransport(
    { RESEND_API_KEY: 're_test_key', PASSWORD_RESET_FROM_EMAIL: 'Meraki Services <reset@example.test>' },
    { fetchImpl: async () => { throw providerError; } },
  );
  const { base, db } = await fixture(t, (message) => transport.send(message));
  await register(base);

  const result = await requestReset(base, 'reset@example.test');
  assert.equal(result.status, 202);
  assert.deepEqual(await result.json(), {
    message: 'If an active password account matches that email, a reset link will be sent.',
  });
  assert.equal(
    (await db.query('SELECT count(*)::int AS count FROM customer_password_resets')).rows[0].count,
    0,
  );
});

test('password reset uses the saved Resend configuration when present', async (t) => {
  const oldApiKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.PASSWORD_RESET_FROM_EMAIL;
  process.env.RESEND_API_KEY = 're_test_key';
  process.env.PASSWORD_RESET_FROM_EMAIL = 'Meraki Services <reset@example.test>';
  t.after(() => {
    if (oldApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = oldApiKey;
    if (oldFrom === undefined) delete process.env.PASSWORD_RESET_FROM_EMAIL;
    else process.env.PASSWORD_RESET_FROM_EMAIL = oldFrom;
  });

  const calls = [];
  const { base, db } = await fixture(t, null, {
    passwordResetFetch: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ id: 'resend-test-message' }), { status: 200 });
    },
  });
  await register(base);

  const response = await requestReset(base, 'reset@example.test');
  assert.equal(response.status, 202);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].init.method, 'POST');
  const message = JSON.parse(calls[0].init.body);
  assert.equal(message.from, 'Meraki Services <reset@example.test>');
  assert.deepEqual(message.to, ['reset@example.test']);
  assert.match(message.text, /reset-password\?token=[A-Za-z0-9_-]{43}/);
  assert.equal(
    (await db.query('SELECT count(*)::int AS count FROM customer_password_resets')).rows[0].count,
    1,
  );
});

test('Google-only accounts receive generic reset response without a reset email', async (t) => {
  let sends = 0;
  const { base, db } = await fixture(t, async () => {
    sends++;
    return { providerReference: 'unexpected' };
  });
  await db
    .query("INSERT INTO customers(full_name) VALUES('Google Only') RETURNING id")
    .then(async ({ rows }) => {
      await db.query('INSERT INTO customer_auth(customer_id,email,password_hash) VALUES($1,$2,NULL)', [
        rows[0].id,
        'google@example.test',
      ]);
    });
  const result = await requestReset(base, 'google@example.test');
  assert.equal(result.status, 202);
  assert.equal(sends, 0);
  assert.equal(
    (await db.query('SELECT count(*)::int AS count FROM customer_password_resets')).rows[0].count,
    0,
  );
});

test('password reset cooldown and concurrent requests send only one email per customer', async (t) => {
  let sends = 0;
  const { base, db } = await fixture(t, async () => {
    sends++;
    await new Promise((resolve) => setTimeout(resolve, 30));
    return { providerReference: 'accepted' };
  });
  await register(base);
  const results = await Promise.all([
    requestReset(base, 'reset@example.test'),
    requestReset(base, 'reset@example.test'),
  ]);
  assert.deepEqual(
    results.map((x) => x.status),
    [202, 202],
  );
  assert.equal(sends, 1);
  assert.equal(
    (await db.query('SELECT count(*)::int AS count FROM customer_password_resets')).rows[0].count,
    1,
  );
  assert.equal((await requestReset(base, 'reset@example.test')).status, 202);
  assert.equal(sends, 1);
});

test('reset request rate limits by caller and reports missing app URL configuration', async (t) => {
  const { base } = await fixture(t);
  const previous = process.env.APP_URL;
  delete process.env.APP_URL;
  const notConfigured = await requestReset(base, 'unknown@example.test');
  assert.equal(notConfigured.status, 503);
  process.env.APP_URL = previous;
  for (let i = 0; i < 4; i++) assert.equal((await requestReset(base, 'unknown@example.test')).status, 202);
  assert.equal((await requestReset(base, 'unknown@example.test')).status, 429);
});
