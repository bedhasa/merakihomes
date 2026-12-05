import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';

const VERSION = 'v1';
let warnedDevKeys = false;

function decodeKey(value) {
  const text = String(value).trim();
  const bytes = /^[0-9a-fA-F]{64}$/.test(text) ? Buffer.from(text, 'hex') : Buffer.from(text, 'base64');
  if (bytes.length !== 32) throw new Error('Field keys must be 32 bytes (64 hex characters or base64)');
  return bytes;
}

function loadKey(envName, devSeed) {
  const configured = process.env[envName];
  if (configured) return decodeKey(configured);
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
}

export function normalizeFayda(input) {
  const stripped = String(input ?? '').replace(/[\s-]/g, '');
  return /^\d{12}$|^\d{16}$/.test(stripped) ? stripped : null;
}

export function encryptField(plain) {
  const key = loadKey('FIELD_ENCRYPTION_KEY', 'meraki-dev-field-key');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [VERSION, iv.toString('base64'), cipher.getAuthTag().toString('base64'), ciphertext.toString('base64')].join(':');
}

export function decryptField(stored) {
  const [version, iv, tag, ciphertext, ...rest] = String(stored).split(':');
  if (version !== VERSION || !iv || !tag || ciphertext === undefined || rest.length) {
    throw new Error('Unrecognised encrypted field format');
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    loadKey('FIELD_ENCRYPTION_KEY', 'meraki-dev-field-key'),
    Buffer.from(iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8');
}

export function hashField(plain) {
  return createHmac('sha256', loadKey('FIELD_HASH_KEY', 'meraki-dev-hash-key')).update(String(plain)).digest('hex');
}
