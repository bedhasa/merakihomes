import { generateWithResilience, geminiModelsFromEnv } from './agaz-gemini.mjs';

const TRANSLATE_TIMEOUT_MS = 8000;
const MAX_OUTPUT_TOKENS = 4096;

const SYSTEM_INSTRUCTION = [
  'You translate service catalogue text for an Ethiopian home-services website from English into Amharic.',
  "Write natural, fluent Amharic in Ge'ez script, the way a local customer would read it. Do not transliterate English words when a common Amharic word exists.",
  'Keep numbers, units and proper nouns as they are.',
  'Respond with JSON only, in exactly this shape: {"name_am": string, "description_am": string}.',
  'If the description is empty, return an empty string for description_am.',
].join(' ');

function logFailure(reason, extra = {}) {
  console.error(JSON.stringify({ event: 'catalogue.translate', ok: false, reason, ...extra }));
}

function createDefaultGenerate(apiKey) {
  let client;
  return async (model, { name, description }) => {
    if (!client) {
      const { GoogleGenAI } = await import('@google/genai');
      client = new GoogleGenAI({
        apiKey,
        httpOptions: { timeout: TRANSLATE_TIMEOUT_MS, retryOptions: { attempts: 0 } },
      });
    }
    return client.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: JSON.stringify({ name, description }) }] }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      },
    });
  };
}

/**
 * Returns an async function that machine-translates { name, description } to Amharic.
 * Resolves to { name_am, description_am }, or null when translation is unavailable or unusable.
 */
export function createGeminiTranslator({ apiKey = process.env.GEMINI_API_KEY, generate } = {}) {
  const run = generate || createDefaultGenerate(apiKey);
  return async function translateCatalogue({ name, description }) {
    if (!apiKey) return null;
    const input = { name: String(name ?? ''), description: String(description ?? '') };
    let text;
    try {
      const { result } = await generateWithResilience({
        models: geminiModelsFromEnv(),
        maxRetries: 0,
        generate: (model) => {
          let timer;
          const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => {
              reject(Object.assign(new Error('catalogue translation timed out'), { name: 'TimeoutError' }));
            }, TRANSLATE_TIMEOUT_MS);
          });
          return Promise.race([run(model, input), timeout]).finally(() => clearTimeout(timer));
        },
      });
      text = result?.text;
    } catch (error) {
      logFailure('generation_failed', { category: error?.classified?.category ?? 'unknown' });
      return null;
    }
    let output;
    try {
      output = JSON.parse(text || '');
    } catch {
      logFailure('invalid_json');
      return null;
    }
    const name_am = typeof output?.name_am === 'string' ? output.name_am.trim() : '';
    const description_am = typeof output?.description_am === 'string' ? output.description_am.trim() : '';
    if (!name_am || (input.description.trim() && !description_am)) {
      logFailure('invalid_output');
      return null;
    }
    return { name_am, description_am: input.description.trim() ? description_am : '' };
  };
}
