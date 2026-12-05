import test from 'node:test';
import assert from 'node:assert/strict';
import type { ServiceQuestion } from '@shared/types';
import { firstIncompleteStep, missingRequiredAnswers, stepIssues, type StepValues } from './request';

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

const done: StepValues = {
  hasService: true,
  packageState: 'ready',
  packageCount: 2,
  packageId: 'standard',
  hasSelectedPackage: true,
  missingAnswers: [],
  visitAt: '2026-12-08T10:00',
  visitInFuture: true,
  area: 'Kazanchis',
  landmark: '',
  workerMode: 'meraki_matched',
  workerLoading: false,
  preferredWorkerAvailable: false,
  name: 'Mimi',
  phone: '0911 234 567',
  email: '',
};
const fields = (step: 1 | 2 | 3 | 4, values: Partial<StepValues>) =>
  stepIssues(step, { ...done, ...values }).fields.map((issue) => `${issue.field}:${issue.key}`);

test('a complete booking has nothing to fix on any step', () => {
  for (const step of [1, 2, 3, 4] as const) assert.deepEqual(stepIssues(step, done), { wait: null, fields: [] });
});

test('step 1 names the field to fix, or says to wait while packages load', () => {
  assert.deepEqual(fields(1, { hasService: false }), ['service:service']);
  assert.equal(stepIssues(1, { ...done, packageState: 'loading' }).wait, 'verifying');
  assert.equal(stepIssues(1, { ...done, packageState: 'error' }).wait, 'verifyFailed');
  assert.deepEqual(fields(1, { packageId: '' }), ['package:package']);
  assert.deepEqual(fields(1, { hasSelectedPackage: false }), ['package:package']);
  assert.deepEqual(
    fields(1, {
      packageCount: 0,
      packageId: '',
      missingAnswers: [
        { key: 'size', choice: true },
        { key: 'rooms', choice: false },
      ],
    }),
    ['answer:size:answerChoice', 'answer:rooms:answer'],
  );
});

test('step 2 lists every problem in page order: time, area, landmark', () => {
  assert.deepEqual(fields(2, { visitAt: '', landmark: 'x'.repeat(161), area: '' }), ['visit:time', 'area:area', 'landmark:landmark']);
  // The landmark is optional: empty or short is fine.
  assert.deepEqual(fields(2, { landmark: '' }), []);
  assert.deepEqual(fields(2, { landmark: '12' }), []);
  assert.deepEqual(fields(2, { visitInFuture: false }), ['visit:timePassed']);
  assert.deepEqual(fields(2, { area: '' }), ['area:area']);
});

test('step 3 needs nothing for "Choose for me" and a free professional for "I\'ll pick"', () => {
  assert.deepEqual(stepIssues(3, { ...done, workerLoading: true }), { wait: null, fields: [] });
  assert.deepEqual(fields(3, { workerMode: 'customer_selected' }), ['worker:worker']);
  assert.equal(stepIssues(3, { ...done, workerMode: 'customer_selected', workerLoading: true }).wait, 'workerChecking');
  assert.deepEqual(fields(3, { workerMode: 'customer_selected', preferredWorkerAvailable: true }), []);
});

test('step 4 checks name, phone and email, in that order', () => {
  assert.deepEqual(fields(4, { name: 'M', phone: '123', email: 'x@' }), ['name:name', 'phone:phone', 'email:email']);
  assert.deepEqual(fields(4, { email: 'mimi@example.com' }), []);
});

test('the first incomplete step stops a restored visit from skipping ahead', () => {
  assert.equal(firstIncompleteStep(done), 4);
  assert.equal(firstIncompleteStep({ ...done, hasService: false, visitAt: '' }), 1);
  // Packages still loading after a reload must not throw the customer back to step 1.
  assert.equal(firstIncompleteStep({ ...done, packageState: 'loading' }), 4);
  assert.equal(firstIncompleteStep({ ...done, landmark: '' }), 4);
  assert.equal(firstIncompleteStep({ ...done, area: '' }), 2);
  assert.equal(firstIncompleteStep({ ...done, workerMode: 'customer_selected' }), 3);
  assert.equal(firstIncompleteStep({ ...done, workerMode: 'customer_selected', workerLoading: true }), 4);
  assert.equal(firstIncompleteStep({ ...done, packageState: 'error' }), 1);
});
