import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGeminiTranslator } from './catalogue-translate.mjs';

const input = { name: 'Cleaning', description: 'Deep home cleaning' };

function silence(t) {
  t.mock.method(console, 'info', () => {});
  t.mock.method(console, 'error', () => {});
}

test('returns Amharic fields from valid JSON', async (t) => {
  silence(t);
  const translate = createGeminiTranslator({
    apiKey: 'key',
    generate: async () => ({ text: '{"name_am":"ጽዳት","description_am":"መግለጫ"}' }),
  });
  assert.deepEqual(await translate(input), { name_am: 'ጽዳት', description_am: 'መግለጫ' });
});

test('returns null without an API key', async () => {
  let called = false;
  const translate = createGeminiTranslator({
    apiKey: '',
    generate: async () => {
      called = true;
      return { text: '{}' };
    },
  });
  assert.equal(await translate(input), null);
  assert.equal(called, false);
});

test('returns null when generation throws', async (t) => {
  silence(t);
  const translate = createGeminiTranslator({
    apiKey: 'key',
    generate: async () => {
      throw new Error('boom');
    },
  });
  assert.equal(await translate(input), null);
});

test('returns null on non-JSON or empty name_am', async (t) => {
  silence(t);
  for (const text of ['hello', '{"name_am":"","description_am":"x"}']) {
    const translate = createGeminiTranslator({ apiKey: 'key', generate: async () => ({ text }) });
    assert.equal(await translate(input), null, text);
  }
});

test('allows an empty description_am only for an empty description', async (t) => {
  silence(t);
  const generate = async () => ({ text: '{"name_am":"ጽዳት","description_am":""}' });
  const translate = createGeminiTranslator({ apiKey: 'key', generate });
  assert.deepEqual(await translate({ name: 'Cleaning', description: '' }), {
    name_am: 'ጽዳት',
    description_am: '',
  });
  assert.equal(await translate(input), null);
});
