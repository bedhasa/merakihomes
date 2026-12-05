import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activePartFor,
  bookingDays,
  dayOffset,
  firstOpenDay,
  groupSlots,
  isFutureVisit,
  isSlotOpen,
  slotTimes,
  splitVisitAt,
  toVisitAt,
} from './dateSlots';

test('slots run from 07:00 to 18:00 every 30 minutes', () => {
  const times = slotTimes();
  assert.equal(times.length, 23);
  assert.equal(times[0], '07:00');
  assert.equal(times[1], '07:30');
  assert.equal(times.at(-1), '18:00');
  const { morning, afternoon } = groupSlots(times);
  assert.equal(morning.at(-1), '11:30');
  assert.equal(afternoon[0], '12:00');
  assert.equal(morning.length + afternoon.length, times.length);
});

test('fourteen days start today and cross month ends', () => {
  const days = bookingDays(new Date(2026, 11, 25, 9, 0));
  assert.equal(days.length, 14);
  assert.equal(days[0], '2026-12-25');
  assert.equal(days[6], '2026-12-31');
  assert.equal(days[7], '2027-01-01');
  assert.equal(dayOffset(days[0], new Date(2026, 11, 25, 23, 59)), 0);
  assert.equal(dayOffset(days[1], new Date(2026, 11, 25, 0, 1)), 1);
});

test('visit strings keep the datetime-local shape', () => {
  assert.equal(toVisitAt('2026-12-08', '10:00'), '2026-12-08T10:00');
  assert.deepEqual(splitVisitAt('2026-12-08T10:00'), { day: '2026-12-08', time: '10:00' });
  assert.equal(splitVisitAt('2026-12-08T10:00:00Z'), null);
  assert.equal(splitVisitAt(''), null);
  // RequestFlow sends new Date(visitAt).toISOString(); the picker must produce a value Date reads as local time.
  const visit = new Date(toVisitAt('2026-12-08', '10:00'));
  assert.equal(visit.getHours(), 10);
  assert.equal(visit.getDate(), 8);
});

test('slots that have passed today, or start within the lead time, are closed', () => {
  const now = new Date(2026, 11, 8, 10, 20);
  assert.equal(isSlotOpen('2026-12-08', '10:00', now), false);
  assert.equal(isSlotOpen('2026-12-08', '10:30', now), false, 'starts in 10 minutes, inside the 15-minute lead');
  assert.equal(isSlotOpen('2026-12-08', '11:00', now), true);
  assert.equal(isSlotOpen('2026-12-09', '07:00', now), true);
});

test('today drops out as the first open day after its last slot', () => {
  const times = slotTimes();
  const evening = new Date(2026, 11, 8, 18, 30);
  const days = bookingDays(evening);
  assert.equal(firstOpenDay(days, times, evening), '2026-12-09');
  const morning = new Date(2026, 11, 8, 6, 0);
  assert.equal(firstOpenDay(bookingDays(morning), times, morning), '2026-12-08');
});

test('a chosen visit can go stale while the customer is still filling in the form', () => {
  assert.equal(isFutureVisit('2026-12-08T10:00', new Date(2026, 11, 8, 9, 0)), true);
  assert.equal(isFutureVisit('2026-12-08T10:00', new Date(2026, 11, 8, 10, 1)), false);
  assert.equal(isFutureVisit('', new Date()), false);
});

test('the Morning/Afternoon switch shows the group holding the chosen time, e.g. a restored 08:00', () => {
  const partFor = (time: string): 'morning' | 'afternoon' => (time < '12:00' ? 'morning' : 'afternoon');
  const base = { manual: null, morningOpen: true, afternoonOpen: true, partFor };
  assert.equal(activePartFor({ ...base, chosenTime: '08:00' }), 'morning');
  // Even late in the day, when the morning is closed for today, a chosen morning time keeps its group in view.
  assert.equal(activePartFor({ ...base, chosenTime: '08:00', morningOpen: false }), 'morning');
  assert.equal(activePartFor({ ...base, chosenTime: '14:30' }), 'afternoon');
  // Nothing chosen: the morning while it has times left, then the afternoon.
  assert.equal(activePartFor({ ...base, chosenTime: '' }), 'morning');
  assert.equal(activePartFor({ ...base, chosenTime: '', morningOpen: false }), 'afternoon');
  // Only a tap changes the view away from the chosen time.
  assert.equal(activePartFor({ ...base, chosenTime: '08:00', manual: 'afternoon' }), 'afternoon');
});
