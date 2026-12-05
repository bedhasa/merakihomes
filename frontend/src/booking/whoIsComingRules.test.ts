import test from 'node:test';
import assert from 'node:assert/strict';
import type { BookingWorker } from '@shared/api';
import { isActiveBooking, visibleWorkers } from './whoIsComingRules';

const worker = (workerId: string, status: string): BookingWorker => ({
  workerId,
  name: 'Tigist A.',
  photoUrl: '',
  rating: null,
  reviewCount: 0,
  status,
  trust: {} as BookingWorker['trust'],
});

test('completed, cancelled and rejected bookings are closed', () => {
  for (const status of ['completed', 'cancelled', 'rejected']) assert.equal(isActiveBooking(status), false, status);
  for (const status of ['pending', 'confirmed', 'in_progress']) assert.equal(isActiveBooking(status), true, status);
});

test('an active booking shows preferred and assigned workers', () => {
  const list = [worker('a', 'preferred'), worker('b', 'assigned')];
  assert.deepEqual(visibleWorkers(list, 'pending').map((w) => w.workerId), ['a', 'b']);
  assert.deepEqual(visibleWorkers(undefined, 'pending'), []);
});

test('a closed booking never shows a preferred worker', () => {
  const list = [worker('a', 'preferred'), worker('b', 'completed')];
  assert.deepEqual(visibleWorkers(list, 'completed').map((w) => w.workerId), ['b']);
  assert.deepEqual(visibleWorkers(list, 'cancelled'), []);
  assert.deepEqual(visibleWorkers(list, 'rejected'), []);
});
