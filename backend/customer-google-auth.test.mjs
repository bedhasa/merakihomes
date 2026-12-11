import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';

async function fixture(t, profiles, { forceGoogleConflict = false } = {}) {
  process.env.SESSION_SECRET = 'test-session-secret-for-google-auth-suite-32-bytes';
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({
      query: (...args) => {
        if (forceGoogleConflict && /^\s*INSERT INTO customer_google_auth/i.test(args[0])) {
          const error = new Error('unique conflict');
          error.code = '23505';
          throw error;
        }
        return db.query(...args);
      },
      release() {},
    }),
  };
  await migrate(pool, { skipBtreeGist: true });
  const notifications = {
    transports: { email: { send: async () => ({ skipped: true }) } },
    remembered: [],
    welcomed: [],
    rememberLocale: async (...args) => {
      notifications.remembered.push(args);
    },
    enqueue: async (_client, key, payload) => {
      notifications.welcomed.push({ key, payload });
    },
    registerRoutes: () => {},
  };
  const verifier = {
    verifyIdToken: async ({ idToken, audience }) => {
      assert.equal(audience, 'test-google-client-id');
      if (!(idToken in profiles)) throw new Error('invalid token');
      const profile = profiles[idToken];
      return { getPayload: () => profile };
    },
  };
  const server = createServer(createApp({ pool, notifications, googleTokenVerifier: verifier }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.close();
    await db.close();
  });
  return { base, db, notifications };
}

const post = (base, credential) =>
  fetch(`${base}/api/customers/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
const register = (base, email) =>
  fetch(`${base}/api/customers/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Existing Customer',
      email,
      phone: '+251 911 222 333',
      password: 'ExistingPassword123',
    }),
  });

test('Google authentication verifies ID tokens and requires verified email', async (t) => {
  const { base } = await fixture(t, {
    valid: { sub: 'google-1', email: 'valid@gmail.com', email_verified: true, name: 'Valid User' },
    unverified: { sub: 'google-2', email: 'unverified@gmail.com', email_verified: false, name: 'Unverified' },
  });
  assert.equal((await post(base, 'bad-token')).status, 401);
  const missing = await post(base, 'valid');
  assert.equal(missing.status, 200);
  const unverified = await post(base, 'unverified');
  assert.equal(unverified.status, 401);
  assert.equal((await unverified.json()).error.code, 'AUTH_GOOGLE_EMAIL_UNVERIFIED');
});

test('Google creates a customer with locale and account welcome notification', async (t) => {
  const { base, db, notifications } = await fixture(t, {
    new: { sub: 'google-new', email: 'newuser@gmail.com', email_verified: true, name: 'New Google User' },
  });
  const response = await fetch(`${base}/api/customers/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Locale': 'am' },
    body: JSON.stringify({ credential: 'new' }),
  });
  assert.equal(response.status, 200);
  const { customer } = await response.json();
  assert.equal(customer.name, 'New Google User');
  assert.equal(customer.email, 'newuser@gmail.com');
  assert.ok(response.headers.get('set-cookie')?.includes('meraki_customer_session='));
  assert.equal(
    (
      await db.query('SELECT count(*)::int AS count FROM customer_google_auth WHERE customer_id=$1', [
        customer.id,
      ])
    ).rows[0].count,
    1,
  );
  assert.equal(
    (await db.query('SELECT password_hash FROM customer_auth WHERE customer_id=$1', [customer.id])).rows[0]
      .password_hash,
    null,
  );
  assert.equal(notifications.welcomed.filter((event) => event.key === 'account.welcome').length, 1);
  assert.ok(
    notifications.remembered.some(
      (args) => args[1] === 'customer' && args[2] === customer.id && args[3] === 'am',
    ),
  );
});

test('Google links existing accounts only for Gmail or hosted-domain identities', async (t) => {
  const { base, db } = await fixture(t, {
    blocked: { sub: 'google-blocked', email: 'local@example.test', email_verified: true },
    allowed: { sub: 'google-allowed', email: 'gmail@gmail.com', email_verified: true },
  });
  assert.equal((await register(base, 'local@example.test')).status, 201);
  const blocked = await post(base, 'blocked');
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).error.code, 'AUTH_GOOGLE_LINK_REQUIRES_PASSWORD');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM customer_google_auth')).rows[0].count, 0);

  assert.equal((await register(base, 'gmail@gmail.com')).status, 201);
  const linked = await post(base, 'allowed');
  assert.equal(linked.status, 200);
  assert.equal(
    (
      await db.query(
        'SELECT google_subject FROM customer_google_auth g JOIN customer_auth a ON a.customer_id=g.customer_id WHERE a.email=$1',
        ['gmail@gmail.com'],
      )
    ).rows[0].google_subject,
    'google-allowed',
  );
});

test('inactive customer Google accounts are rejected', async (t) => {
  const { base, db } = await fixture(t, {
    inactive: { sub: 'google-inactive', email: 'inactive@gmail.com', email_verified: true },
  });
  const customer = (
    await db.query(
      "INSERT INTO customers(full_name,account_status) VALUES('Inactive','inactive') RETURNING id",
    )
  ).rows[0];
  await db.query('INSERT INTO customer_auth(customer_id,email,password_hash) VALUES($1,$2,NULL)', [
    customer.id,
    'inactive@gmail.com',
  ]);
  await db.query('INSERT INTO customer_google_auth(customer_id,google_subject) VALUES($1,$2)', [
    customer.id,
    'google-inactive',
  ]);
  const result = await post(base, 'inactive');
  assert.equal(result.status, 403);
});

test('Google unique conflicts return a controlled conflict response', async (t) => {
  const { base, db } = await fixture(
    t,
    {
      conflict: { sub: 'google-conflict', email: 'conflict@gmail.com', email_verified: true },
    },
    { forceGoogleConflict: true },
  );
  const result = await post(base, 'conflict');
  assert.equal(result.status, 409);
  assert.equal((await result.json()).error.code, 'AUTH_GOOGLE_CONFLICT');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM customers')).rows[0].count, 0);
});
