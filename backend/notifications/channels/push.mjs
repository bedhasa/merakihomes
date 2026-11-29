/**
 * Firebase Cloud Messaging (HTTP v1) push transport, implemented with node:crypto + fetch so the
 * backend needs no Firebase SDK. Contract: `send({ tokens, title, body, data })` resolves to
 *   { providerReference, invalidTokens: string[], skipped?: true, reason? }
 * and throws a retryable error when no token could be reached for a transient reason.
 */
import { createSign } from 'node:crypto';

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const TIMEOUT_MS = 10_000;

const base64url = (value) => Buffer.from(value).toString('base64url');

/** Reads FCM_SERVICE_ACCOUNT_JSON (raw JSON or base64 of it). Returns null when unset or invalid. */
export function serviceAccountFromEnv(env = process.env) {
  const raw = String(env.FCM_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) return null;
  try {
    const json = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
    if (!json.client_email || !json.private_key || !json.project_id) return null;
    return json;
  } catch {
    return null;
  }
}

function signedAssertion(account, nowSeconds) {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${signer.sign(account.private_key, 'base64url')}`;
}

/** Errors meaning the token will never work again; the device row is disabled. */
function isInvalidTokenError(status, body) {
  const code = body?.error?.status;
  const fcmCode = body?.error?.details?.find?.((d) => d?.errorCode)?.errorCode;
  return (
    status === 404 ||
    code === 'NOT_FOUND' ||
    fcmCode === 'UNREGISTERED' ||
    fcmCode === 'INVALID_ARGUMENT' ||
    (status === 400 && code === 'INVALID_ARGUMENT')
  );
}

export function createFcmTransport(account, { fetchImpl = fetch } = {}) {
  let cached = null;

  async function accessToken() {
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (cached && cached.expiresAt - 60 > nowSeconds) return cached.token;
    const response = await fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: signedAssertion(account, nowSeconds),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`FCM auth failed with status ${response.status}.`);
    const json = await response.json();
    cached = { token: json.access_token, expiresAt: nowSeconds + Number(json.expires_in || 3600) };
    return cached.token;
  }

  return {
    name: 'fcm',
    async send({ tokens, title, body, data = {} }) {
      if (!tokens.length) return { skipped: true, reason: 'No registered devices.', invalidTokens: [] };
      const bearer = await accessToken();
      const stringData = Object.fromEntries(
        Object.entries(data)
          .filter(([, value]) => value !== null && value !== undefined)
          .map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]),
      );
      const invalidTokens = [];
      const ids = [];
      let transientError = null;
      for (const token of tokens) {
        const response = await fetchImpl(
          `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: {
                token,
                notification: { title, body },
                data: stringData,
                android: { priority: 'HIGH', notification: { channel_id: 'default' } },
                apns: { payload: { aps: { sound: 'default' } } },
              },
            }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
          },
        );
        const json = await response.json().catch(() => ({}));
        if (response.ok) ids.push(json.name);
        else if (isInvalidTokenError(response.status, json)) invalidTokens.push(token);
        else transientError = new Error(`FCM send failed with status ${response.status}.`);
      }
      if (!ids.length && transientError) throw transientError;
      if (!ids.length) return { skipped: true, reason: 'No valid device tokens.', invalidTokens };
      return { providerReference: ids[0] || null, invalidTokens };
    },
  };
}

export function createPushTransport(env = process.env) {
  const account = serviceAccountFromEnv(env);
  return account ? createFcmTransport(account) : null;
}
