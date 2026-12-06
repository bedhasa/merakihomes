import test from 'node:test';
import assert from 'node:assert/strict';
import { API_PHONE_PATTERN, addressForApi, landmarkError, emailError, isValidContact, isValidPhone, nameError } from './validation';

test('a name needs at least two letters, in Latin or Ethiopic script', () => {
  assert.equal(nameError(''), 'name');
  assert.equal(nameError('  M '), 'name');
  assert.equal(nameError('12'), 'name');
  assert.equal(nameError('Mi'), null);
  assert.equal(nameError('አበበ'), null);
  assert.equal(nameError('x'.repeat(121)), 'name');
});

test('Ethiopian mobile numbers are accepted in every common way of writing them', () => {
  for (const phone of [
    '0911234567',
    '0911 234 567',
    '091-123-4567',
    '0711234567',
    '+251911234567',
    '+251 911 234 567',
    '251911234567',
    '+251711234567',
  ])
    assert.equal(isValidPhone(phone), true, phone);
});

test('malformed or landline-looking numbers are rejected', () => {
  for (const phone of ['', 'abc', '091123456', '09112345678', '0811234567', '0111234567', '+251811234567', '+25191123456'])
    assert.equal(isValidPhone(phone), false, phone);
});

test('a number with another country code falls back to the API rule', () => {
  assert.equal(isValidPhone('+1 202 555 0143'), true);
  assert.equal(isValidPhone('+44 20 7946 0958'), true);
  assert.equal(isValidPhone('+1 2'), false);
});

test('every phone the form accepts also passes the API rule', () => {
  for (const phone of ['0911 234 567', '+251 711 234 567', '+1 202 555 0143'])
    assert.equal(API_PHONE_PATTERN.test(phone.trim()), true, phone);
});

test('email is optional, but must be a real-looking address when filled in', () => {
  assert.equal(emailError(''), null);
  assert.equal(emailError('   '), null);
  assert.equal(emailError('mimi@example.com'), null);
  assert.equal(emailError('mimi@'), 'email');
  assert.equal(emailError('mimi example.com'), 'email');
});

test('the nearest landmark is optional and only has a length limit', () => {
  assert.equal(landmarkError(''), null);
  assert.equal(landmarkError('12'), null);
  assert.equal(landmarkError('Behind Edna Mall'), null);
  assert.equal(landmarkError('x'.repeat(160)), null);
  assert.equal(landmarkError('x'.repeat(161)), 'landmark');
});

test('the address sent to the API is the landmark, or the area name, and always passes the API rule', () => {
  assert.equal(addressForApi('Behind Edna Mall', 'Bole Atlas'), 'Behind Edna Mall');
  assert.equal(addressForApi('  ', 'Bole Atlas'), 'Bole Atlas');
  assert.equal(addressForApi('', 'CMC / Summit'), 'CMC / Summit');
  assert.equal(addressForApi('12', 'Kazanchis'), 'Kazanchis, 12');
  assert.equal(addressForApi('', 'X'), 'X area');
  for (const area of ['Bole Atlas', 'Kazanchis', 'Old Airport', 'Sarbet / Bisrate Gabriel', 'CMC / Summit', 'Gerji / Imperial', 'Nifas Silk', 'Mexico / Lideta'])
    for (const landmark of ['', 'a', '12', 'Blue gate', 'x'.repeat(160)]) {
      const address = addressForApi(landmark, area);
      assert.ok(address.length >= 3 && address.length <= 300, `${area} / ${landmark}`);
    }
});

test('contact is valid only with a name and a phone that both pass', () => {
  assert.equal(isValidContact('', '+251 911 234 567'), false);
  assert.equal(isValidContact('Mimi', 'abc'), false);
  assert.equal(isValidContact(' Mimi ', '+251 911 234 567'), true);
});
