import test from 'node:test';
import assert from 'node:assert/strict';
import { customerPasswordsMatch } from './customerAuthValidation';

test('registration password confirmation accepts identical passwords only', () => {
  assert.equal(customerPasswordsMatch('CustomerPassword1', 'CustomerPassword1'), true);
  assert.equal(customerPasswordsMatch('CustomerPassword1', 'CustomerPassword2'), false);
  assert.equal(customerPasswordsMatch('CustomerPassword1', ''), false);
});
