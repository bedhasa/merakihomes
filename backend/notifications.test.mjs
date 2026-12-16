// Centralized notification service: feed rows, transactional outbox, delivery worker, preferences,
// push devices and per-recipient scoping. Uses in-memory transports instead of SMTP / FCM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes, scryptSync } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';
import { createMemoryTransports, createNotificationService } from './notifications/index.mjs';
import { backoffSeconds } from './notifications/worker.mjs';
import { renderText } from './notifications/templates.mjs';
import { EVENTS } from './notifications/events.mjs';

const hashPassword = (password) => {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
};
const send =
  (method) =>
  (base, path, body, headers = {}) =>
    fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
const post = send('POST');
const put = send('PUT');
const patch = send('PATCH');
const del = send('DELETE');
const get = (base, path, headers = {}) => fetch(base + path, { headers });
const quietLogger = { info() {}, warn() {}, error() {} };
const cookieOf = (response) => response.headers.get('set-cookie').split(';')[0];

async function fixture(t, env = {}) {
  process.env.SESSION_SECRET = 'test-session-secret-for-notification-tests-32-bytes';
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true, skipMigrations: ['023'] });
  const password = 'StaffPassword123!';
  await db.query('INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES($1,$2,$3,$4)', [
    'Ops Admin',
    'ops@example.test',
    hashPassword(password),
    'admin',
  ]);
  const transports = createMemoryTransports();
  const notifications = createNotificationService({
    pool,
    transports,
    env: { APP_URL: 'https://meraki.test', NEXT_PUBLIC_MANAGEMENT_URL: 'https://ops.meraki.test', ...env },
    logger: quietLogger,
    strict: true,
  });
  const server = createServer(createApp({ pool, notifications, translateCatalogue: async () => null }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await notifications.stopWorker();
    server.close();
    await db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = await post(base, '/api/management/auth/login', { email: 'ops@example.test', password });
  return { base, db, pool, transports, notifications, staffHeaders: { Cookie: cookieOf(login) } };
}

async function registerCustomer(base, { email = 'amina@example.test', name = 'Amina Bekele', locale } = {}) {
  const response = await post(
    base,
    '/api/customers/register',
    { name, email, phone: '+251 911 555 666', password: 'CustomerPass123!' },
    locale ? { 'X-Locale': locale } : {},
  );
  assert.equal(response.status, 201);
  const { customer } = await response.json();
  return { customer, headers: { Cookie: cookieOf(response) } };
}

const bookingRequest = (overrides = {}) => ({
  serviceId: 'handyman_plumbing',
  name: 'Guest Customer',
  phone: '+251 911 222 333',
  neighborhood: 'Bole',
  address: 'House 4 near the clinic',
  requestedStart: new Date(Date.now() + 86_400_000).toISOString(),
  details: 'Leaking tap',
  ...overrides,
});

test('every catalog event has English and Amharic text', () => {
  for (const event of Object.values(EVENTS)) {
    for (const locale of ['en', 'am']) {
      const { title, body } = renderText(event, { reference: 'MRK-1', service: 'Plumbing' }, locale);
      assert.ok(title && title !== event.key, `${event.key} title (${locale})`);
      assert.ok(body, `${event.key} body (${locale})`);
    }
  }
});

test('registration writes a welcome feed item and an email the worker delivers', async (t) => {
  const { base, db, transports, notifications } = await fixture(t);
  const { customer, headers } = await registerCustomer(base);

  const feed = await get(base, '/api/customers/me/notifications', headers).then((r) => r.json());
  assert.equal(feed.unreadCount, 1);
  assert.equal(feed.notifications[0].event, 'account.welcome');
  assert.equal(feed.notifications[0].title, 'Welcome to Meraki Services');
  assert.equal(feed.notifications[0].actionUrl, '/my-account');

  const queued = await db.query(
    `SELECT d.channel, d.delivery_status, d.recipient_address FROM notification_deliveries d
       JOIN notifications n ON n.id = d.notification_id WHERE n.recipient_id = $1`,
    [customer.id],
  );
  assert.deepEqual(queued.rows, [
    { channel: 'email', delivery_status: 'queued', recipient_address: 'amina@example.test' },
  ]);

  const counts = await notifications.dispatchOnce();
  assert.equal(counts.sent, 1);
  assert.equal(transports.sent.email.length, 1);
  const email = transports.sent.email[0];
  assert.equal(email.to, 'amina@example.test');
  assert.equal(email.subject, 'Welcome to Meraki Services');
  assert.match(email.text, /Hello Amina Bekele,/);
  assert.match(email.html, /https:\/\/meraki\.test\/my-account/);
  const sent = await db.query('SELECT delivery_status, sent_at FROM notification_deliveries');
  assert.equal(sent.rows[0].delivery_status, 'sent');
  assert.ok(sent.rows[0].sent_at);

  const id = feed.notifications[0].id;
  const read = await post(base, `/api/customers/me/notifications/${id}/read`, {}, headers).then((r) =>
    r.json(),
  );
  assert.ok(read.notification.readAt);
  assert.equal(read.unreadCount, 0);
});

test('a guest booking emails the guest and alerts operations staff in-app and by email', async (t) => {
  const { base, db, transports, notifications, staffHeaders } = await fixture(t);
  const created = await post(base, '/api/bookings', bookingRequest({ email: 'Guest@Example.test' }));
  assert.equal(created.status, 201);
  const { booking } = await created.json();

  const rows = await db.query(
    `SELECT n.recipient_type, n.event, n.status, d.channel, d.recipient_address
       FROM notifications n LEFT JOIN notification_deliveries d ON d.notification_id = n.id
      ORDER BY n.recipient_type, d.channel`,
  );
  assert.deepEqual(
    rows.rows.map((r) => [r.recipient_type, r.event, r.status, r.channel, r.recipient_address]),
    [
      ['guest', 'booking.received', 'skipped', 'email', 'guest@example.test'],
      ['staff', 'ops.booking_received', 'delivered', 'email', 'ops@example.test'],
    ],
  );

  await notifications.dispatchOnce();
  const guestEmail = transports.sent.email.find((m) => m.to === 'guest@example.test');
  assert.equal(guestEmail.subject, `We received your booking ${booking.reference}`);
  assert.match(guestEmail.html, /https:\/\/meraki\.test\/track-booking/);
  const staffEmail = transports.sent.email.find((m) => m.to === 'ops@example.test');
  assert.match(staffEmail.html, /https:\/\/ops\.meraki\.test\/bookings/);

  const staffFeed = await get(base, '/api/management/me/notifications', staffHeaders).then((r) => r.json());
  assert.equal(staffFeed.notifications.length, 1);
  assert.equal(staffFeed.notifications[0].title, `New booking ${booking.reference}`);
  assert.equal(staffFeed.notifications[0].body, `Guest Customer requested ${booking.serviceName}.`);
});

test('notifications use the recipient language stored from their requests', async (t) => {
  const { base, db } = await fixture(t);
  const { customer, headers } = await registerCustomer(base, { locale: 'am' });
  const stored = await db.query('SELECT preferred_locale FROM customers WHERE id=$1', [customer.id]);
  assert.equal(stored.rows[0].preferred_locale, 'am');
  const feed = await get(base, '/api/customers/me/notifications', headers).then((r) => r.json());
  assert.equal(feed.notifications[0].title, 'ወደ Meraki Services እንኳን በደህና መጡ');

  // A later sign-in without an explicit UI locale (the mobile app) keeps the stored language.
  await post(base, '/api/mobile/auth/login', { email: 'amina@example.test', password: 'CustomerPass123!' });
  const kept = await db.query('SELECT preferred_locale FROM customers WHERE id=$1', [customer.id]);
  assert.equal(kept.rows[0].preferred_locale, 'am');
});

test('enqueue inside a rolled-back transaction leaves no feed or outbox rows', async (t) => {
  const { db, pool, notifications } = await fixture(t);
  const client = await pool.connect();
  await client.query('BEGIN');
  const ids = await notifications.enqueue(client, 'ops.contact_received', {
    to: [{ type: 'staff', permission: 'contacts.read' }],
    data: { name: 'Visitor' },
  });
  assert.equal(ids.length, 1);
  await client.query('ROLLBACK');
  const counts = await db.query(
    'SELECT (SELECT count(*) FROM notifications)::int AS n, (SELECT count(*) FROM notification_deliveries)::int AS d',
  );
  assert.deepEqual(counts.rows[0], { n: 0, d: 0 });
});

test('failed sends retry with backoff and are marked failed after the maximum attempts', async (t) => {
  const { base, db, transports, notifications } = await fixture(t, { NOTIFICATIONS_MAX_ATTEMPTS: '2' });
  await registerCustomer(base);
  transports.failNext('email', 2);

  assert.deepEqual(await notifications.dispatchOnce(), { sent: 0, skipped: 0, retry: 1, failed: 0 });
  let row = (
    await db.query(
      `SELECT delivery_status, attempts, error_message,
              extract(epoch FROM next_attempt_at - now())::int AS wait FROM notification_deliveries`,
    )
  ).rows[0];
  assert.equal(row.delivery_status, 'queued');
  assert.equal(row.attempts, 1);
  assert.match(row.error_message, /Simulated email failure/);
  assert.ok(row.wait > backoffSeconds(1) - 5, 'retry is scheduled after the first backoff');

  // Not due yet: nothing is claimed.
  assert.deepEqual(await notifications.dispatchOnce(), { sent: 0, skipped: 0, retry: 0, failed: 0 });

  await db.query('UPDATE notification_deliveries SET next_attempt_at = now()');
  assert.deepEqual(await notifications.dispatchOnce(), { sent: 0, skipped: 0, retry: 0, failed: 1 });
  row = (await db.query('SELECT delivery_status, attempts FROM notification_deliveries')).rows[0];
  assert.deepEqual(row, { delivery_status: 'failed', attempts: 2 });
  assert.equal(transports.sent.email.length, 0);
});

test('preferences turn off optional email but never in-app or action-required proposals', async (t) => {
  const { base, db, notifications } = await fixture(t);
  const { customer, headers } = await registerCustomer(base);

  const initial = await get(base, '/api/customers/me/notification-preferences', headers).then((r) =>
    r.json(),
  );
  assert.deepEqual(
    initial.preferences.map((p) => [p.category, p.email, p.push, p.locked]),
    [
      ['booking', true, true, false],
      ['proposal', true, true, true],
      ['payment', true, true, false],
      ['account', true, true, true],
    ],
  );

  const locked = await put(
    base,
    '/api/customers/me/notification-preferences',
    { preferences: [{ category: 'proposal', channel: 'email', enabled: false }] },
    headers,
  );
  assert.equal(locked.status, 400);
  assert.equal((await locked.json()).error.code, 'NOTIFICATION_PREFERENCES_INVALID');

  const saved = await put(
    base,
    '/api/customers/me/notification-preferences',
    { preferences: [{ category: 'booking', channel: 'email', enabled: false }] },
    headers,
  ).then((r) => r.json());
  assert.equal(saved.preferences.find((p) => p.category === 'booking').email, false);

  const created = await post(base, '/api/bookings', bookingRequest({ email: 'amina@example.test' }), headers);
  const { booking } = await created.json();
  const bookingRow = (await db.query('SELECT id FROM bookings WHERE reference=$1', [booking.reference]))
    .rows[0];

  await notifications.enqueue(db, 'proposal.price', {
    to: [{ type: 'booking', bookingId: bookingRow.id }],
    data: { reference: booking.reference, service: 'Plumbing', amount: 1500, currency: 'ETB' },
  });

  const rows = await db.query(
    `SELECT n.event, array_remove(array_agg(d.channel ORDER BY d.channel), NULL) AS channels
       FROM notifications n LEFT JOIN notification_deliveries d ON d.notification_id = n.id
      WHERE n.recipient_id = $1 GROUP BY n.event ORDER BY n.event`,
    [customer.id],
  );
  assert.deepEqual(
    rows.rows.map((r) => [r.event, r.channels]),
    [
      ['account.welcome', ['email']],
      ['booking.received', []],
      ['proposal.price', ['email']],
    ],
  );
});

test('feed, read and read-all are scoped to the signed-in recipient', async (t) => {
  const { base, staffHeaders } = await fixture(t);
  const a = await registerCustomer(base, { email: 'a@example.test', name: 'Customer A' });
  const b = await registerCustomer(base, { email: 'b@example.test', name: 'Customer B' });
  const feedA = await get(base, '/api/customers/me/notifications', a.headers).then((r) => r.json());
  const idA = feedA.notifications[0].id;

  const stolen = await post(base, `/api/customers/me/notifications/${idA}/read`, {}, b.headers);
  assert.equal(stolen.status, 404);
  assert.equal((await stolen.json()).error.code, 'NOTIFICATION_NOT_FOUND');
  const notUuid = await post(base, '/api/customers/me/notifications/not-a-uuid/read', {}, b.headers);
  assert.equal(notUuid.status, 404);

  const readAll = await post(base, '/api/customers/me/notifications/read-all', {}, b.headers).then((r) =>
    r.json(),
  );
  assert.equal(readAll.updated, 1);
  const stillUnread = await get(base, '/api/customers/me/notifications/unread-count', a.headers).then((r) =>
    r.json(),
  );
  assert.equal(stillUnread.unreadCount, 1);

  const staffFeed = await get(base, '/api/management/me/notifications', staffHeaders).then((r) => r.json());
  assert.equal(staffFeed.notifications.length, 0);
  assert.equal((await get(base, '/api/customers/me/notifications')).status, 401);
  assert.equal((await get(base, '/api/management/me/notifications')).status, 401);
});

test('feed pages with a stable cursor', async (t) => {
  const { base, db, notifications } = await fixture(t);
  const { customer, headers } = await registerCustomer(base);
  for (let i = 0; i < 4; i++)
    await notifications.enqueue(db, 'booking.in_progress', {
      to: [{ type: 'customer', id: customer.id }],
      data: { reference: `MRK-${i}` },
    });
  const first = await get(base, '/api/customers/me/notifications?limit=3', headers).then((r) => r.json());
  assert.equal(first.notifications.length, 3);
  assert.ok(first.nextCursor);
  const second = await get(
    base,
    `/api/customers/me/notifications?limit=3&before=${encodeURIComponent(first.nextCursor)}`,
    headers,
  ).then((r) => r.json());
  assert.equal(second.notifications.length, 2);
  assert.equal(second.nextCursor, null);
  const ids = new Set([...first.notifications, ...second.notifications].map((n) => n.id));
  assert.equal(ids.size, 5);
});

test('push goes to registered devices; tokens FCM rejects are disabled', async (t) => {
  const { base, db, transports, notifications } = await fixture(t);
  const { customer, headers } = await registerCustomer(base);
  const token = `fcm-token-${'x'.repeat(40)}`;

  const invalid = await post(
    base,
    '/api/customers/me/push-devices',
    { token: 'short', platform: 'android' },
    headers,
  );
  assert.equal(invalid.status, 400);
  const registered = await post(
    base,
    '/api/customers/me/push-devices',
    { token, platform: 'android' },
    headers,
  );
  assert.equal(registered.status, 201);

  await notifications.enqueue(db, 'booking.in_progress', {
    to: [{ type: 'customer', id: customer.id }],
    data: { reference: 'MRK-PUSH' },
    entity: { type: 'booking', id: 'b-1' },
  });
  await notifications.dispatchOnce();
  assert.equal(transports.sent.push.length, 1);
  assert.deepEqual(transports.sent.push[0].tokens, [token]);
  assert.equal(transports.sent.push[0].title, 'Your service has started');
  assert.equal(transports.sent.push[0].data.event, 'booking.in_progress');

  transports.invalidate(token);
  await notifications.enqueue(db, 'booking.in_progress', {
    to: [{ type: 'customer', id: customer.id }],
    data: { reference: 'MRK-PUSH-2' },
  });
  assert.equal((await notifications.dispatchOnce()).skipped, 1);
  const device = (await db.query('SELECT disabled_at FROM push_devices WHERE token=$1', [token])).rows[0];
  assert.ok(device.disabled_at);

  // Re-registering (e.g. after signing in again) re-enables the device; unregistering disables it.
  await post(base, '/api/customers/me/push-devices', { token, platform: 'android' }, headers);
  assert.equal((await db.query('SELECT disabled_at FROM push_devices')).rows[0].disabled_at, null);
  assert.equal((await del(base, '/api/customers/me/push-devices', { token }, headers)).status, 204);
  assert.ok((await db.query('SELECT disabled_at FROM push_devices')).rows[0].disabled_at);
});

test('a staff status change notifies the booking customer', async (t) => {
  const { base, db, staffHeaders } = await fixture(t);
  const { customer, headers } = await registerCustomer(base);
  const { booking } = await post(base, '/api/bookings', bookingRequest(), headers).then((r) => r.json());
  const bookingRow = (await db.query('SELECT id FROM bookings WHERE reference=$1', [booking.reference]))
    .rows[0];
  const cancelled = await patch(
    base,
    `/api/management/bookings/${bookingRow.id}/status`,
    { status: 'cancelled', reason: 'Customer asked to cancel' },
    staffHeaders,
  );
  assert.equal(cancelled.status, 200, await cancelled.clone().text());
  const feed = await get(base, '/api/customers/me/notifications', headers).then((r) => r.json());
  assert.equal(feed.notifications[0].event, 'booking.cancelled');
  assert.equal(feed.notifications[0].title, `Booking ${booking.reference} cancelled`);
  assert.equal(feed.notifications[0].entityId, bookingRow.id);
  const rows = await db.query('SELECT count(*)::int AS c FROM notifications WHERE recipient_id=$1', [
    customer.id,
  ]);
  assert.equal(rows.rows[0].c, 3); // welcome, received, cancelled
});

test('FCM transport signs a service-account JWT, sends per token and reports unregistered tokens', async () => {
  const { generateKeyPairSync, createVerify } = await import('node:crypto');
  const { createFcmTransport, serviceAccountFromEnv } = await import('./notifications/channels/push.mjs');
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const account = {
    project_id: 'meraki-test',
    client_email: 'push@meraki-test.iam.gserviceaccount.com',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  };
  assert.deepEqual(
    serviceAccountFromEnv({
      FCM_SERVICE_ACCOUNT_JSON: Buffer.from(JSON.stringify(account)).toString('base64'),
    }),
    account,
  );
  assert.equal(serviceAccountFromEnv({ FCM_SERVICE_ACCOUNT_JSON: 'not json' }), null);

  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.startsWith('https://oauth2.googleapis.com/')) {
      const [header, claims, signature] = new URLSearchParams(init.body.toString())
        .get('assertion')
        .split('.');
      const verifier = createVerify('RSA-SHA256');
      verifier.update(`${header}.${claims}`);
      assert.ok(verifier.verify(publicKey, signature, 'base64url'), 'JWT signature verifies');
      assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).iss, account.client_email);
      return new Response(JSON.stringify({ access_token: 'ya29.test', expires_in: 3600 }), { status: 200 });
    }
    const { message } = JSON.parse(init.body);
    assert.equal(init.headers.Authorization, 'Bearer ya29.test');
    assert.equal(message.data.count, '2', 'data values are strings');
    if (message.token === 'good-token')
      return new Response(JSON.stringify({ name: 'projects/meraki-test/messages/1' }), { status: 200 });
    return new Response(
      JSON.stringify({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }),
      { status: 404 },
    );
  };
  const push = createFcmTransport(account, { fetchImpl });
  const result = await push.send({
    tokens: ['good-token', 'stale-token'],
    title: 'T',
    body: 'B',
    data: { count: 2 },
  });
  assert.deepEqual(result, {
    providerReference: 'projects/meraki-test/messages/1',
    invalidTokens: ['stale-token'],
  });
  assert.ok(calls[1].url.endsWith('/v1/projects/meraki-test/messages:send'));

  // The access token is cached; a transient FCM error on every token is thrown so the worker retries.
  const failing = createFcmTransport(account, {
    fetchImpl: async (url) =>
      url.startsWith('https://oauth2')
        ? new Response(JSON.stringify({ access_token: 'x', expires_in: 3600 }), { status: 200 })
        : new Response('{}', { status: 503 }),
  });
  await assert.rejects(failing.send({ tokens: ['t1'], title: 'T', body: 'B' }), /status 503/);
});

test('Brevo API transport sends over HTTPS and is preferred over SMTP', async () => {
  const { createBrevoApiTransport, createEmailTransport, parseSender } = await import(
    './notifications/channels/email.mjs'
  );
  assert.deepEqual(parseSender('Meraki Services <ops@example.test>'), { name: 'Meraki Services', email: 'ops@example.test' });
  assert.deepEqual(parseSender('ops@example.test'), { name: 'Meraki Services', email: 'ops@example.test' });

  const env = { BREVO_API_KEY: 'xkeysib-test', EMAIL_FROM: 'Meraki Services <ops@example.test>', SMTP_HOST: 'smtp.example.test' };
  assert.equal(createEmailTransport(env).name, 'brevo-api');
  assert.equal(createEmailTransport({ ...env, BREVO_API_KEY: '' }).name, 'smtp');
  assert.equal(createEmailTransport({}, quietLogger).name, 'log');

  const calls = [];
  const ok = createBrevoApiTransport(env, {
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ messageId: '<abc@smtp-relay.mailin.fr>' }), { status: 201 });
    },
  });
  const result = await ok.send({ to: 'amina@example.test', subject: 'S', text: 'T', html: '<p>H</p>' });
  assert.deepEqual(result, { providerReference: '<abc@smtp-relay.mailin.fr>' });
  assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(calls[0].init.headers['api-key'], 'xkeysib-test');
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    sender: { name: 'Meraki Services', email: 'ops@example.test' },
    to: [{ email: 'amina@example.test' }],
    subject: 'S',
    htmlContent: '<p>H</p>',
    textContent: 'T',
  });

  // A rejected request throws (so the worker retries) and never echoes the API key.
  const failing = createBrevoApiTransport(env, {
    fetchImpl: async () =>
      new Response(JSON.stringify({ code: 'unauthorized', message: 'Key not found' }), { status: 401 }),
  });
  await assert.rejects(
    failing.send({ to: 'amina@example.test', subject: 'S', text: 'T', html: 'H' }),
    (error) => /Brevo API 401: unauthorized Key not found/.test(error.message) && !error.message.includes('xkeysib'),
  );
});

test('email transport reports missing configuration as skipped without logging recipient data', async () => {
  const { createEmailTransport } = await import('./notifications/channels/email.mjs');
  const logged = [];
  const transport = createEmailTransport({}, { info: (message) => logged.push(message) });
  const result = await transport.send({
    to: 'private-recipient@example.test',
    subject: 'Password reset',
    text: 'Sensitive reset link',
    html: '<p>Sensitive reset link</p>',
  });

  assert.equal(transport.name, 'log');
  assert.equal(result.skipped, true);
  assert.match(result.reason, /BREVO_API_KEY or SMTP_HOST/);
  assert.equal(logged.length, 1);
  assert.equal(logged[0].includes('private-recipient@example.test'), false);
  assert.equal(logged[0].includes('Sensitive reset link'), false);
});

test('Brevo API transport propagates network failures for caller cleanup and retry handling', async () => {
  const { createBrevoApiTransport } = await import('./notifications/channels/email.mjs');
  const env = { BREVO_API_KEY: 'xkeysib-test', EMAIL_FROM: 'ops@example.test' };
  const networkFailure = new Error('simulated network failure');
  const transport = createBrevoApiTransport(env, {
    fetchImpl: async () => {
      throw networkFailure;
    },
  });

  await assert.rejects(
    transport.send({ to: 'private-recipient@example.test', subject: 'S', text: 'T', html: 'H' }),
    (error) => error === networkFailure && !error.message.includes('xkeysib-test'),
  );
});

test('Resend reset-email transport confirms acceptance and hides provider response details', async () => {
  const { createResendApiTransport } = await import('./notifications/channels/email.mjs');
  assert.throws(
    () => createResendApiTransport({ RESEND_API_KEY: 're_test_key' }),
    /not configured/,
  );

  const calls = [];
  const env = {
    RESEND_API_KEY: 're_test_key',
    PASSWORD_RESET_FROM_EMAIL: 'Meraki Services <reset@example.test>',
  };
  const accepted = createResendApiTransport(env, {
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ id: 'resend-message-id' }), { status: 200 });
    },
  });
  assert.deepEqual(
    await accepted.send({ to: 'customer@example.test', subject: 'Reset', text: 'T', html: '<p>T</p>' }),
    { providerReference: 'resend-message-id' },
  );
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].init.headers.authorization, 'Bearer re_test_key');
  assert.deepEqual(JSON.parse(calls[0].init.body).to, ['customer@example.test']);

  const rejected = createResendApiTransport(env, {
    fetchImpl: async () => new Response('private provider details', { status: 401 }),
  });
  await assert.rejects(
    rejected.send({ to: 'customer@example.test', subject: 'Reset', text: 'T', html: 'H' }),
    (error) => error.message === 'Resend API rejected the email (HTTP 401).' && !error.message.includes('re_test_key'),
  );

  const network = createResendApiTransport(env, {
    fetchImpl: async () => { throw new Error('simulated network error'); },
  });
  await assert.rejects(network.send({ to: 'customer@example.test', subject: 'Reset', text: 'T', html: 'H' }), /simulated network error/);
});
