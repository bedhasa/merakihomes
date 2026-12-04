import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes, scryptSync } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';

function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
}

async function loginAs(base, email) {
  const login = await fetch(`${base}/api/management/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StaffPassword123!' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  return { 'Content-Type': 'application/json', Cookie: cookie };
}

async function fixture(t, translate) {
  process.env.SESSION_SECRET = 'test-session-secret-for-management-crud-32bytes';
  const db = new PGlite();
  const pool = {
    query: (...args) => db.query(...args),
    connect: async () => ({ query: (...args) => db.query(...args), release() {} }),
  };
  await migrate(pool, { skipBtreeGist: true });
  const hash = hashPassword('StaffPassword123!');
  for (const [name, email, role] of [
    ['Demo Admin', 'admin@example.test', 'admin'],
    ['Ops User', 'ops@example.test', 'operations'],
  ]) {
    await db.query('INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES($1,$2,$3,$4)', [
      name,
      email,
      hash,
      role,
    ]);
  }
  const calls = [];
  const translateCatalogue =
    translate ||
    (async ({ name, description }) => {
      calls.push({ name, description });
      return { name_am: `AM:${name}`, description_am: `AM:${description}` };
    });
  const server = createServer(createApp({ pool, translateCatalogue }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.close();
    await db.close();
  });
  const auth = await loginAs(base, 'admin@example.test');
  return { base, db, auth, calls };
}

const body = {
  id: 'cleaning',
  name: 'Cleaning',
  description: 'Homes',
  image: '/uploads/c.jpg',
  displayOrder: 1,
  active: true,
};

test('admin creates, lists, updates a category with Amharic filled', async (t) => {
  const { base, auth } = await fixture(t);
  const created = await fetch(`${base}/api/management/categories`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify(body),
  });
  assert.equal(created.status, 201);
  const { category } = await created.json();
  assert.equal(category.name_am, 'AM:Cleaning');
  assert.equal(category.description_am, 'AM:Homes');

  const patched = await fetch(`${base}/api/management/categories/cleaning`, {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ ...body, name: 'Cleaning Service' }),
  });
  assert.equal(patched.status, 200);
  const updated = (await patched.json()).category;
  assert.equal(updated.name_am, 'AM:Cleaning Service');
  assert.equal(updated.description_am, 'AM:Homes');

  const listed = await fetch(`${base}/api/management/categories`, { headers: auth }).then((r) => r.json());
  assert.equal(listed.categories.length, 1);
  assert.equal(listed.categories[0].id, 'cleaning');
  assert.equal(listed.categories[0].name_am, 'AM:Cleaning Service');
  assert.equal(Number(listed.categories[0].service_count), 0);
  assert.equal(listed.categories[0].display_order, 1);

  const missing = await fetch(`${base}/api/management/categories/nope`, {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify(body),
  });
  assert.equal(missing.status, 404);
});

test('PATCH skips translation when text is unchanged', async (t) => {
  const { base, auth, calls } = await fixture(t);
  await fetch(`${base}/api/management/categories`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify(body),
  });
  calls.length = 0;
  const res = await fetch(`${base}/api/management/categories/cleaning`, {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ ...body, displayOrder: 5 }),
  }).then((r) => r.json());
  assert.equal(calls.length, 0);
  assert.equal(res.category.name_am, 'AM:Cleaning');
  assert.equal(res.category.display_order, 5);
});

test('translator failure on POST keeps empty Amharic, never NULL', async (t) => {
  const { base, auth, db } = await fixture(t, async () => null);
  const created = await fetch(`${base}/api/management/categories`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify(body),
  });
  assert.equal(created.status, 201);
  const { category } = await created.json();
  assert.equal(category.name_am, '');
  assert.equal(category.description_am, '');
  const row = (await db.query("SELECT name_am,description_am FROM service_categories WHERE id='cleaning'"))
    .rows[0];
  assert.deepEqual(row, { name_am: '', description_am: '' });
});

test('translator failure on PATCH clears stale Amharic for the changed field only', async (t) => {
  let failing = false;
  const { base, auth, db } = await fixture(t, async ({ name, description }) =>
    failing ? null : { name_am: `AM:${name}`, description_am: `AM:${description}` },
  );
  const created = await fetch(`${base}/api/management/categories`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify(body),
  }).then((r) => r.json());
  assert.equal(created.category.name_am, 'AM:Cleaning');

  failing = true;
  const patched = await fetch(`${base}/api/management/categories/cleaning`, {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ ...body, name: 'Other' }),
  });
  assert.equal(patched.status, 200);
  const { category } = await patched.json();
  assert.equal(category.name, 'Other');
  assert.equal(category.name_am, '');
  assert.equal(category.description_am, 'AM:Homes');
  const row = (
    await db.query("SELECT name,name_am,description_am FROM service_categories WHERE id='cleaning'")
  ).rows[0];
  assert.deepEqual(row, { name: 'Other', name_am: '', description_am: 'AM:Homes' });
});

test('invalid id, empty slug, missing image are 400; duplicate id is 409', async (t) => {
  const { base, auth } = await fixture(t);
  const post = (extra) =>
    fetch(`${base}/api/management/categories`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ ...body, ...extra }),
    });
  assert.equal((await post({ id: '' })).status, 400);
  assert.equal((await post({ id: 'Bad Slug' })).status, 400);
  assert.equal((await post({ image: '' })).status, 400);
  assert.equal((await post({ displayOrder: 10000 })).status, 400);
  assert.equal((await post({})).status, 201);
  assert.equal((await post({})).status, 409);
});

test('category with only inactive services cannot be deleted', async (t) => {
  const { base, db, auth } = await fixture(t);
  for (const id of ['cleaning', 'caretaker']) {
    const r = await fetch(`${base}/api/management/categories`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ ...body, id, name: id }),
    });
    assert.equal(r.status, 201);
  }
  await db.query(
    "INSERT INTO services(id,name,description,pricing_type,base_price,unit,estimated_duration_minutes,is_active,category_id) VALUES('svc_one','Svc','d','fixed',100,'visit',60,FALSE,'cleaning')",
  );
  const blocked = await fetch(`${base}/api/management/categories/cleaning`, {
    method: 'DELETE',
    headers: auth,
  });
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).error.message, /Move or delete this category's services first/);
  await db.query("UPDATE services SET category_id='caretaker' WHERE id='svc_one'");
  const ok = await fetch(`${base}/api/management/categories/cleaning`, { method: 'DELETE', headers: auth });
  assert.equal(ok.status, 204);
  const gone = await fetch(`${base}/api/management/categories/cleaning`, { method: 'DELETE', headers: auth });
  assert.equal(gone.status, 404);
  const audit = await db.query(
    "SELECT action FROM audit_logs WHERE entity_type='category' ORDER BY action, created_at",
  );
  assert.deepEqual(
    audit.rows.map((r) => r.action),
    ['category.created', 'category.created', 'category.deleted'],
  );
});

test('operations role cannot create categories', async (t) => {
  const { base } = await fixture(t);
  const ops = await loginAs(base, 'ops@example.test');
  const res = await fetch(`${base}/api/management/categories`, {
    method: 'POST',
    headers: ops,
    body: JSON.stringify(body),
  });
  assert.equal(res.status, 403);
  const list = await fetch(`${base}/api/management/categories`, { headers: ops });
  assert.equal(list.status, 200);
});

const serviceBody = {
  id: 'deep_clean',
  categoryId: 'cleaning',
  displayOrder: 2,
  name: 'Home Cleaning',
  description: 'Spotless homes',
  pricingType: 'fixed',
  basePrice: 500,
  currency: 'ETB',
  unit: 'visit',
  durationMinutes: 60,
  image: '',
  active: true,
};

const send = (base, auth, method, path, payload) =>
  fetch(`${base}${path}`, { method, headers: auth, body: JSON.stringify(payload) });

async function seedCategory(base, auth, extra = {}) {
  const r = await send(base, auth, 'POST', '/api/management/categories', { ...body, ...extra });
  assert.equal(r.status, 201);
}

test('service requires an existing category', async (t) => {
  const { base, auth } = await fixture(t);
  await seedCategory(base, auth);
  const { categoryId: _omit, ...withoutCategory } = serviceBody;
  const missing = await send(base, auth, 'POST', '/api/management/services', withoutCategory);
  assert.equal(missing.status, 400);
  const unknown = await send(base, auth, 'POST', '/api/management/services', {
    ...serviceBody,
    categoryId: 'nope',
  });
  assert.equal(unknown.status, 400);
  assert.equal((await unknown.json()).error.message, 'Choose an existing category.');
  const ok = await send(base, auth, 'POST', '/api/management/services', serviceBody);
  assert.equal(ok.status, 201);
  const { service } = await ok.json();
  assert.equal(service.category_id, 'cleaning');
  assert.equal(service.display_order, 2);
  assert.equal(service.name_am, 'AM:Home Cleaning');
  assert.equal(service.description_am, 'AM:Spotless homes');
  const listed = await fetch(`${base}/api/management/services`, { headers: auth }).then((r) => r.json());
  assert.equal(listed.services[0].category_name, 'Cleaning');
  assert.equal(listed.services[0].name_am, 'AM:Home Cleaning');
});

test('failed re-translation clears stale Amharic', async (t) => {
  let fail = false;
  const { base, auth } = await fixture(t, async ({ name, description }) =>
    fail ? null : { name_am: `AM:${name}`, description_am: `AM:${description}` },
  );
  await seedCategory(base, auth);
  const created = await send(base, auth, 'POST', '/api/management/services', serviceBody);
  assert.equal(created.status, 201);
  fail = true;
  const patched = await send(base, auth, 'PATCH', '/api/management/services/deep_clean', {
    ...serviceBody,
    name: 'Deep Home Cleaning',
  });
  assert.equal(patched.status, 200);
  const { service } = await patched.json();
  assert.equal(service.name, 'Deep Home Cleaning');
  assert.equal(service.name_am, '');
  assert.equal(service.description_am, 'AM:Spotless homes');
  const unknown = await send(base, auth, 'PATCH', '/api/management/services/deep_clean', {
    ...serviceBody,
    categoryId: 'nope',
  });
  assert.equal(unknown.status, 400);
  const noOrder = { ...serviceBody };
  delete noOrder.displayOrder;
  assert.equal((await send(base, auth, 'PATCH', '/api/management/services/deep_clean', noOrder)).status, 400);
});

test('package save stores Amharic name', async (t) => {
  const { base, auth } = await fixture(t);
  await seedCategory(base, auth);
  await send(base, auth, 'POST', '/api/management/services', serviceBody);
  const pkg = {
    name: 'Studio Clean',
    description: 'Small flats',
    basePrice: 900,
    currency: 'ETB',
    durationMinutes: 120,
    active: true,
  };
  const created = await send(base, auth, 'POST', '/api/management/services/deep_clean/packages', pkg);
  assert.equal(created.status, 201);
  const { package: made } = await created.json();
  assert.equal(made.name_am, 'AM:Studio Clean');
  assert.equal(made.description_am, 'AM:Small flats');
  const patched = await send(base, auth, 'PATCH', `/api/management/services/deep_clean/packages/${made.id}`, {
    ...pkg,
    name: 'Studio Deep Clean',
  });
  assert.equal(patched.status, 200);
  const updated = (await patched.json()).package;
  assert.equal(updated.name_am, 'AM:Studio Deep Clean');
  assert.equal(updated.description_am, 'AM:Small flats');
  const listed = await fetch(`${base}/api/management/services/deep_clean/packages`, { headers: auth }).then(
    (r) => r.json(),
  );
  assert.equal(listed.packages[0].name_am, 'AM:Studio Deep Clean');
});

test('booking rejects a service in an inactive category', async (t) => {
  const { base, auth } = await fixture(t);
  await seedCategory(base, auth);
  await send(base, auth, 'POST', '/api/management/services', serviceBody);
  const pkg = await send(base, auth, 'POST', '/api/management/services/deep_clean/packages', {
    name: 'Studio Clean',
    description: 'Small flats',
    basePrice: 900,
    currency: 'ETB',
    durationMinutes: 120,
    active: true,
  }).then((r) => r.json());
  const booking = {
    serviceId: 'deep_clean',
    packageId: pkg.package.id,
    expectedPackagePrice: 900,
    expectedPackageCurrency: 'ETB',
    expectedPackageDuration: 120,
    name: 'Guest Customer',
    phone: '+251 911 222 333',
    neighborhood: 'Bole',
    address: 'House 2 near road',
    requestedStart: new Date(Date.now() + 86400000).toISOString(),
    details: '',
  };
  const open = await fetch(`${base}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(booking),
  });
  assert.equal(open.status, 201);
  const off = await send(base, auth, 'PATCH', '/api/management/categories/cleaning', {
    ...body,
    active: false,
  });
  assert.equal(off.status, 200);
  const blocked = await fetch(`${base}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(booking),
  });
  assert.equal(blocked.status, 404);
  assert.equal((await blocked.json()).error.code, 'BOOKING_SERVICE_UNAVAILABLE');
});

async function seedService(base, auth, extra = {}) {
  const r = await send(base, auth, 'POST', '/api/management/services', { ...serviceBody, ...extra });
  assert.equal(r.status, 201);
}

async function seedPackage(base, auth, serviceId, extra = {}) {
  const r = await send(base, auth, 'POST', `/api/management/services/${serviceId}/packages`, {
    name: 'Studio Clean',
    description: 'Small flats',
    basePrice: 900,
    currency: 'ETB',
    durationMinutes: 120,
    active: true,
    ...extra,
  });
  assert.equal(r.status, 201);
}

test('public services embed localized category and Amharic names', async (t) => {
  const { base, auth } = await fixture(t);
  await seedCategory(base, auth, {
    id: 'caretaker',
    name: 'Caretaker',
    description: 'Care at home',
    image: '/api/uploads/care.jpg',
  });
  await seedService(base, auth, { id: 'elder_care', categoryId: 'caretaker', name: 'Elder Care' });
  await seedPackage(base, auth, 'elder_care');

  const am = await fetch(`${base}/api/services`, { headers: { 'X-Locale': 'am' } }).then((r) => r.json());
  assert.equal(am.services.length, 1);
  assert.ok(am.services[0].name.startsWith('AM:'));
  assert.ok(am.services[0].description.startsWith('AM:'));
  assert.ok(am.services[0].category.name.startsWith('AM:'));
  assert.equal(am.services[0].category.id, 'caretaker');
  assert.equal(am.services[0].displayOrder, 2);
  assert.match(am.services[0].category.image, /^https?:\/\/.+\/api\/uploads\/care\.jpg$/);

  const en = await fetch(`${base}/api/services`).then((r) => r.json());
  assert.equal(en.services[0].name, 'Elder Care');
  assert.equal(en.services[0].category.name, 'Caretaker');
  assert.equal(en.services[0].category.description, 'Care at home');
  assert.equal(en.services[0].basePrice, 500);

  const detail = await fetch(`${base}/api/services/elder_care`, { headers: { 'X-Locale': 'am' } }).then((r) =>
    r.json(),
  );
  assert.ok(detail.service.name.startsWith('AM:'));
  assert.ok(detail.service.category.name.startsWith('AM:'));
  assert.ok(detail.packages[0].name.startsWith('AM:'));
  assert.ok(detail.packages[0].description.startsWith('AM:'));
  const detailEn = await fetch(`${base}/api/services/elder_care`).then((r) => r.json());
  assert.equal(detailEn.packages[0].name, 'Studio Clean');
});

test('empty Amharic falls back to English', async (t) => {
  const { base, auth, db } = await fixture(t);
  await seedCategory(base, auth);
  await seedService(base, auth);
  await db.query("UPDATE services SET name_am='' WHERE id='deep_clean'");
  const am = await fetch(`${base}/api/services`, { headers: { 'X-Locale': 'am' } }).then((r) => r.json());
  assert.equal(am.services[0].name, 'Home Cleaning');
  assert.equal(am.services[0].description, 'AM:Spotless homes');
});

test('inactive category hides its services and detail 404s', async (t) => {
  const { base, auth } = await fixture(t);
  await seedCategory(base, auth);
  await seedService(base, auth);
  assert.equal((await fetch(`${base}/api/services/deep_clean`)).status, 200);
  await send(base, auth, 'PATCH', '/api/management/categories/cleaning', { ...body, active: false });
  const list = await fetch(`${base}/api/services`).then((r) => r.json());
  assert.equal(list.services.length, 0);
  assert.equal((await fetch(`${base}/api/services/deep_clean`)).status, 404);
  const workers = await fetch(
    `${base}/api/workers/eligible?serviceId=deep_clean&requestedStart=${encodeURIComponent(new Date(Date.now() + 86400000).toISOString())}`,
  );
  assert.equal(workers.status, 404);
});

test('services are ordered by category then service display order', async (t) => {
  const { base, auth } = await fixture(t);
  // Names sort opposite to displayOrder at both levels, so name-only ordering cannot pass.
  await seedCategory(base, auth, { id: 'zeta-cat', name: 'Zeta', displayOrder: 1 });
  await seedCategory(base, auth, { id: 'alpha-cat', name: 'Alpha', displayOrder: 2 });
  await seedService(base, auth, { id: 'svc_z2', categoryId: 'zeta-cat', name: 'Xray', displayOrder: 2 });
  await seedService(base, auth, { id: 'svc_z1', categoryId: 'zeta-cat', name: 'Yankee', displayOrder: 1 });
  await seedService(base, auth, { id: 'svc_a2', categoryId: 'alpha-cat', name: 'Victor', displayOrder: 2 });
  await seedService(base, auth, { id: 'svc_a1', categoryId: 'alpha-cat', name: 'Whiskey', displayOrder: 1 });
  const list = await fetch(`${base}/api/services`).then((r) => r.json());
  assert.deepEqual(
    list.services.map((s) => s.id),
    ['svc_z1', 'svc_z2', 'svc_a1', 'svc_a2'],
  );
});
