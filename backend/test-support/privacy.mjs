// Shared privacy assertion: private worker data must never appear in a client-facing payload.
import assert from 'node:assert/strict';

export const WORKER_PHONE = '251911998877';
export const PRIVATE_WORKER_STRINGS = [WORKER_PHONE, 'Bekele', 'Alemu Bekele', 'Guarantor Person', 'Emergency Person', '1990-04-05'];

export const assertNoPrivateData = (text, label, extra = []) => {
  for (const secret of [...PRIVATE_WORKER_STRINGS, ...extra]) {
    assert.equal(text.includes(secret), false, `${label} leaked ${secret}`);
  }
};
