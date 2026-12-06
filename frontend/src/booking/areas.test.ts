import test from 'node:test';
import assert from 'node:assert/strict';
import { ADDIS_NEIGHBORHOODS } from '@shared/data/mockServices';
import { AREA_CENTRES, areaAfterPin, areaFromText, deriveArea, distanceKm, filterAreas, nearestArea, settleArea } from './areas';

test('every service area the API knows has a centre, and there are no extra ones', () => {
  assert.deepEqual(Object.keys(AREA_CENTRES).sort(), [...ADDIS_NEIGHBORHOODS].sort());
});

test('distance is in kilometres', () => {
  assert.equal(Math.round(distanceKm([9, 38.7], [9, 38.7])), 0);
  // One degree of latitude is about 111 km.
  assert.equal(Math.round(distanceKm([9, 38.7], [10, 38.7])), 111);
});

test('a pin takes the name of the nearest area', () => {
  assert.equal(nearestArea([9.0108, 38.7613]), 'Kazanchis');
  assert.equal(nearestArea([8.996, 38.788]), 'Bole Atlas');
  assert.equal(nearestArea([9.02, 38.84]), 'CMC / Summit');
  assert.equal(nearestArea([8.958, 38.742]), 'Nifas Silk');
  assert.equal(nearestArea([9.012, 38.738]), 'Mexico / Lideta');
});

test('a pin far from every area gives no area, so the customer is asked', () => {
  assert.equal(nearestArea([8.54, 39.27]), null); // Adama
  assert.equal(nearestArea([9.0108, 38.7613], 0.1), null);
});

test('a search result that names an area wins over distance; plain "Bole" does not decide', () => {
  assert.equal(areaFromText('Gerji Mebrat Hail, Bole, Addis Ababa'), 'Gerji / Imperial');
  assert.equal(areaFromText('Bole Road, Addis Ababa'), null);
  assert.equal(areaFromText('Near Atlas Hotel'), 'Bole Atlas');
  assert.equal(areaFromText('Sarbet, Addis Ababa'), 'Sarbet / Bisrate Gabriel');
  assert.equal(deriveArea({ text: 'Kazanchis', latitude: 8.996, longitude: 38.788 }), 'Kazanchis');
  assert.equal(deriveArea({ text: 'Bole Road', latitude: 8.996, longitude: 38.788 }), 'Bole Atlas');
  assert.equal(deriveArea({ text: 'Somewhere' }), null);
  assert.equal(deriveArea({ latitude: null, longitude: null }), null);
});

const AM: Record<string, string> = { Kazanchis: 'ካዛንቺስ', 'Bole Atlas': 'ቦሌ አትላስ', 'Mexico / Lideta': 'መክሲኮ / ልደታ' };
const amLabel = (area: string) => AM[area] ?? area;

test('the area field lists every area until the customer types', () => {
  assert.deepEqual(filterAreas('', ADDIS_NEIGHBORHOODS), [...ADDIS_NEIGHBORHOODS]);
  assert.deepEqual(filterAreas('   ', ADDIS_NEIGHBORHOODS), [...ADDIS_NEIGHBORHOODS]);
});

test('typing filters the areas by name, any word, alias or Amharic label, ignoring case', () => {
  assert.deepEqual(filterAreas('kaz', ADDIS_NEIGHBORHOODS), ['Kazanchis']);
  assert.deepEqual(filterAreas('SUMMIT', ADDIS_NEIGHBORHOODS), ['CMC / Summit']);
  assert.deepEqual(filterAreas('lideta', ADDIS_NEIGHBORHOODS), ['Mexico / Lideta']);
  assert.deepEqual(filterAreas('bole', ADDIS_NEIGHBORHOODS), ['Bole Atlas']);
  assert.deepEqual(filterAreas('ካዛ', ADDIS_NEIGHBORHOODS, amLabel), ['Kazanchis']);
  assert.deepEqual(filterAreas('ልደታ', ADDIS_NEIGHBORHOODS, amLabel), ['Mexico / Lideta']);
  assert.deepEqual(filterAreas('zzz', ADDIS_NEIGHBORHOODS), []);
});

test('word-start matches come before matches inside a word', () => {
  // "air" starts a word in Old Airport; "ir" only appears inside words.
  assert.deepEqual(filterAreas('air', ADDIS_NEIGHBORHOODS), ['Old Airport']);
  const results = filterAreas('a', ADDIS_NEIGHBORHOODS);
  assert.equal(results[0], 'Bole Atlas');
  assert.ok(results.indexOf('Old Airport') < results.indexOf('Kazanchis'));
});

test('typed text settles on an area only when it is exact or the only match', () => {
  assert.equal(settleArea('kazanchis', ADDIS_NEIGHBORHOODS), 'Kazanchis');
  assert.equal(settleArea('ካዛንቺስ', ADDIS_NEIGHBORHOODS, amLabel), 'Kazanchis');
  assert.equal(settleArea('gerji', ADDIS_NEIGHBORHOODS), 'Gerji / Imperial');
  assert.equal(settleArea('a', ADDIS_NEIGHBORHOODS), null);
  assert.equal(settleArea('', ADDIS_NEIGHBORHOODS), null);
  assert.equal(settleArea('Hawassa', ADDIS_NEIGHBORHOODS), null);
});

test('a pin fills the area with the nearest one, and leaves it alone when far from all', () => {
  assert.equal(areaAfterPin('', [9.0108, 38.7613]), 'Kazanchis');
  assert.equal(areaAfterPin('Bole Atlas', [9.0108, 38.7613]), 'Kazanchis');
  assert.equal(areaAfterPin('Bole Atlas', [8.54, 39.27]), 'Bole Atlas');
  assert.equal(areaAfterPin('', [8.54, 39.27]), '');
});
