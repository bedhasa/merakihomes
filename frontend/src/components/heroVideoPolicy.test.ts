import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldUsePosterOnly } from './heroVideoPolicy';

test('hero stays on its static poster during server rendering and reduced motion', () => {
  assert.equal(shouldUsePosterOnly({ isBrowser: false }), true);
  assert.equal(shouldUsePosterOnly({ isBrowser: true, reducedMotion: true }), true);
});

test('hero avoids video on data-saving and 2G connections', () => {
  assert.equal(shouldUsePosterOnly({ isBrowser: true, saveData: true }), true);
  assert.equal(shouldUsePosterOnly({ isBrowser: true, effectiveType: 'slow-2g' }), true);
  assert.equal(shouldUsePosterOnly({ isBrowser: true, effectiveType: '2g' }), true);
});

test('hero video is allowed on ordinary connections', () => {
  assert.equal(shouldUsePosterOnly({ isBrowser: true, effectiveType: '4g' }), false);
  assert.equal(shouldUsePosterOnly({ isBrowser: true }), false);
});
