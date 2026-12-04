import test from 'node:test';
import assert from 'node:assert/strict';
import type { ServiceQuestion } from '@shared/types';
import { isValidContact, missingRequiredAnswers } from './request';

test('guest contact validation rejects blank names and malformed phone numbers', () => {
  assert.equal(isValidContact('', '+251 911 234 567'), false);
  assert.equal(isValidContact('Mimi', 'abc'), false);
  assert.equal(isValidContact(' Mimi ', '+251 911 234 567'), true);
});

test('required questions without a non-blank answer are reported; photo and optional ones are ignored', () => {
  const q = (key: string, required: boolean, answerType: ServiceQuestion['answerType'] = 'short_text') => ({
    id: key,
    key,
    label: key,
    answerType,
    required,
    options: [],
  });
  const questions = [
    q('size', true, 'select'),
    q('notes', false),
    q('photo', true, 'photo'),
    q('count', true, 'number'),
  ];
  assert.deepEqual(missingRequiredAnswers(questions, {}), ['size', 'count']);
  assert.deepEqual(missingRequiredAnswers(questions, { size: 'Large', count: '  ' }), ['count']);
  assert.deepEqual(missingRequiredAnswers(questions, { size: 'Large', count: '2' }), []);
  assert.deepEqual(missingRequiredAnswers([], { size: 'x' }), []);
});
