import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';

const VERSION = 'v1';
const AUTH_TAG_BYTES = 16;
let warnedDevKeys = false;

function decodeKey(value, name = 'Field key') {
  const text = String(value).trim();
  const bytes = /^[0-9a-fA-F]{64}$/.test(text) ? Buffer.from(text, 'hex') : Buffer.from(text, 'base64');
  if (bytes.length !== 32) throw new Error(`${name} must be 32 bytes (64 hex characters or base64)`);
  return bytes;
}

function loadKey(envName, devSeed) {
  const configured = process.env[envName];
  if (configured) return decodeKey(configured, envName);
  assertFieldKeys();
  if (!warnedDevKeys) {
    warnedDevKeys = true;
    console.warn('FIELD_ENCRYPTION_KEY / FIELD_HASH_KEY not set; using insecure development keys.');
  }
  return createHash('sha256').update(devSeed).digest();
}

export function assertFieldKeys() {
  if (process.env.NODE_ENV === 'production' && (!process.env.FIELD_ENCRYPTION_KEY || !process.env.FIELD_HASH_KEY)) {
    throw new Error('FIELD_ENCRYPTION_KEY and FIELD_HASH_KEY are required in production');
  }
  // A malformed key must stop startup, not surface later as a failed save or an unreadable Fayda number.
  for (const name of ['FIELD_ENCRYPTION_KEY', 'FIELD_HASH_KEY']) {
    if (process.env[name]) decodeKey(process.env[name], name);
  }
}

export function normalizeFayda(input) {
  const stripped = String(input ?? '').replace(/[\s-]/g, '');
  return /^\d{12}$|^\d{16}$/.test(stripped) ? stripped : null;
}

export function encryptField(plain) {
  const key = loadKey('FIELD_ENCRYPTION_KEY', 'meraki-dev-field-key');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: AUTH_TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [VERSION, iv.toString('base64'), cipher.getAuthTag().toString('base64'), ciphertext.toString('base64')].join(':');
}

export function decryptField(stored) {
  const [version, iv, tag, ciphertext, ...rest] = String(stored).split(':');
  if (version !== VERSION || !iv || !tag || ciphertext === undefined || rest.length) {
    throw new Error('Unrecognised encrypted field format');
  }
  const authTag = Buffer.from(tag, 'base64');
  if (authTag.length !== AUTH_TAG_BYTES) throw new Error('Unrecognised encrypted field format: invalid authentication tag length');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    loadKey('FIELD_ENCRYPTION_KEY', 'meraki-dev-field-key'),
    Buffer.from(iv, 'base64'),
    { authTagLength: AUTH_TAG_BYTES },
  );
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8');
}

export function hashField(plain) {
  return createHmac('sha256', loadKey('FIELD_HASH_KEY', 'meraki-dev-hash-key')).update(String(plain)).digest('hex');
}
