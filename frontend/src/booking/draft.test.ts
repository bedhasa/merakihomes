import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_DRAFT,
  dropMissingService,
  parseDraft,
  restoreDraft,
  serializeDraft,
  stepFromSearch,
  type BookingDraft,
} from './draft';

const now = new Date(2026, 11, 5, 9, 0);
const full: BookingDraft = {
  step: 3,
  categoryId: 'cleaning',
  serviceId: 'home_cleaning',
  packageId: 'standard',
  answers: { rooms: '3' },
  details: 'Two dogs',
  visitAt: '2026-12-07T10:00',
  area: 'Kazanchis',
  landmark: 'Behind Edna Mall, blue gate',
  latitude: 9.0108,
  longitude: 38.7613,
  locationMethod: 'map',
  workerMode: 'customer_selected',
  preferredWorkerId: 'w1',
  name: 'Mimi',
  phone: '0911 234 567',
  email: 'mimi@example.com',
};

test('a draft survives a save and a load unchanged', () => {
  assert.deepEqual(parseDraft(serializeDraft(full)), full);
});

test('a draft saved before the landmark change joins its street and landmark into one landmark', () => {
  const old = parseDraft(JSON.stringify({ v: 1, address: 'Bole Road 12', landmark: 'Blue gate' }));
  assert.equal(old?.landmark, 'Bole Road 12, Blue gate');
  assert.equal(parseDraft(JSON.stringify({ v: 1, address: 'Blue gate' }))?.landmark, 'Blue gate');
  assert.equal('address' in (old ?? {}), false);
});

test('missing, broken or foreign data gives no draft', () => {
  assert.equal(parseDraft(null), null);
  assert.equal(parseDraft(''), null);
  assert.equal(parseDraft('{not json'), null);
  assert.equal(parseDraft(JSON.stringify({ v: 2, ...full })), null);
  assert.equal(parseDraft('null'), null);
});

test('malformed fields fall back to safe defaults instead of breaking the form', () => {
  const draft = parseDraft(
    JSON.stringify({
      v: 1,
      step: 9,
      serviceId: 42,
      answers: { ok: 'yes', bad: 3 },
      latitude: 9.01,
      longitude: 'east',
      locationMethod: 'teleport',
      workerMode: 'operations_review',
    }),
  );
  assert.ok(draft);
  assert.equal(draft.step, 1);
  assert.equal(draft.serviceId, '');
  assert.deepEqual(draft.answers, { ok: 'yes' });
  // Coordinates come in pairs.
  assert.equal(draft.latitude, null);
  assert.equal(draft.longitude, null);
  assert.equal(draft.locationMethod, 'manual');
  // The internal operations mode is never restored as a customer choice.
  assert.equal(draft.workerMode, 'meraki_matched');
});

test('restoring keeps everything when nothing has changed', () => {
  assert.deepEqual(restoreDraft(full, { now }), full);
  assert.deepEqual(restoreDraft(null, { now }), EMPTY_DRAFT);
});

test('a link to another service starts that service afresh but keeps time, address and contact', () => {
  const draft = restoreDraft(full, { presetServiceId: 'cloth_washing', presetPackageId: 'basket', now });
  assert.equal(draft.serviceId, 'cloth_washing');
  assert.equal(draft.packageId, 'basket');
  assert.deepEqual(draft.answers, {});
  assert.equal(draft.preferredWorkerId, '');
  assert.equal(draft.step, 1);
  assert.equal(draft.visitAt, full.visitAt);
  assert.equal(draft.landmark, full.landmark);
  assert.equal(draft.phone, full.phone);
});

test('a new explicit booking resets stale answers and package even when service matches', () => {
  const draft = restoreDraft(full, { presetServiceId: 'home_cleaning', now });
  assert.equal(draft.serviceId, 'home_cleaning');
  assert.equal(draft.packageId, '');
  assert.deepEqual(draft.answers, {});
  assert.equal(draft.details, '');
  assert.equal(draft.phone, full.phone);
  assert.equal(draft.area, full.area);
  assert.equal(restoreDraft(full, { presetServiceId: 'home_cleaning', presetPackageId: 'deep', now }).packageId, 'deep');
});

test('a category-only booking clears the previous service and preserves reusable contact data', () => {
  const draft = restoreDraft(full, { presetCategoryId: 'cooking', now });
  assert.equal(draft.categoryId, 'cooking');
  assert.equal(draft.serviceId, '');
  assert.equal(draft.packageId, '');
  assert.deepEqual(draft.answers, {});
  assert.equal(draft.details, '');
  assert.equal(draft.phone, full.phone);
});

test('a time that has passed is dropped, with the professional who was free then', () => {
  const later = new Date(2026, 11, 7, 11, 0);
  const draft = restoreDraft(full, { now: later });
  assert.equal(draft.visitAt, '');
  assert.equal(draft.preferredWorkerId, '');
  assert.equal(draft.landmark, full.landmark);
});

test('a service that left the catalogue is dropped quietly with its package and answers', () => {
  assert.equal(dropMissingService(full, ['home_cleaning']), full);
  const draft = dropMissingService(full, ['cloth_washing']);
  assert.equal(draft.serviceId, '');
  assert.equal(draft.packageId, '');
  assert.deepEqual(draft.answers, {});
  assert.equal(draft.step, 1);
  assert.equal(draft.visitAt, full.visitAt);
});

test('the step comes from ?step= only when it is a real step', () => {
  assert.equal(stepFromSearch('?step=3'), 3);
  assert.equal(stepFromSearch('?service=x&step=2'), 2);
  assert.equal(stepFromSearch('?step=7'), null);
  assert.equal(stepFromSearch('?step=two'), null);
  assert.equal(stepFromSearch(''), null);
});
