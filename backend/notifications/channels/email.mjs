/**
 * Email transports. Contract: `send({ to, subject, text, html })` resolves to
 *   { providerReference }          accepted by the SMTP server or the Brevo API
 *   { skipped: true, reason }      intentionally not sent (no transport configured)
 * and throws on a retryable failure.
 */

const flag = (value) =>
  ['1', 'true', 'yes', 'on'].includes(
    String(value ?? '')
      .trim()
      .toLowerCase(),
  );

/** SMTP via nodemailer (Mailpit locally; Brevo, Gmail or your own server in production). */
export function createSmtpTransport(env = process.env) {
  let transporterPromise;
  const from = env.EMAIL_FROM || 'Meraki Services <no-reply@localhost>';
  const transporter = () => {
    transporterPromise ??= import('nodemailer').then(({ default: nodemailer }) =>
      nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT || 587),
        secure: flag(env.SMTP_SECURE),
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS || '' } : undefined,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      }),
    );
    return transporterPromise;
  };
  return {
    name: 'smtp',
    async send({ to, subject, text, html }) {
      const info = await (await transporter()).sendMail({ from, to, subject, text, html });
      return { providerReference: info.messageId || null };
    },
  };
}

/** Splits `Name <address>` (or a bare address) into Brevo's sender shape. */
export function parseSender(from) {
  const match = /^\s*"?([^"<]*?)"?\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/.exec(from || '');
  if (match) return { name: match[1].trim() || 'Meraki Services', email: match[2] };
  const email = String(from || '').trim();
  return { name: 'Meraki Services', email };
}

/**
 * Brevo transactional email over HTTPS (port 443). Use this where outbound SMTP ports are blocked,
 * e.g. Railway's Trial and Hobby plans, which block 25, 465, 587 and 2525.
 */
export function createBrevoApiTransport(env = process.env, { fetchImpl = fetch } = {}) {
  const apiKey = String(env.BREVO_API_KEY || '').trim();
  const sender = parseSender(env.EMAIL_FROM);
  if (!sender.email.includes('@')) throw new Error('EMAIL_FROM must be a sender address verified in Brevo.');
  return {
    name: 'brevo-api',
    async send({ to, subject, text, html }) {
      const response = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': apiKey, accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ sender, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
        signal: AbortSignal.timeout(20_000),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        // Brevo errors are { code, message }; neither contains the API key.
        throw new Error(`Brevo API ${response.status}: ${body.code || ''} ${body.message || ''}`.trim());
      }
      return { providerReference: body.messageId || null };
    },
  };
}

/** Resend API transport used by direct transactional password-reset emails. */
export function createResendApiTransport(env = process.env, { fetchImpl = fetch } = {}) {
  const apiKey = String(env.RESEND_API_KEY || '').trim();
  const from = String(env.PASSWORD_RESET_FROM_EMAIL || '').trim();
  if (!apiKey || !from) throw new Error('Resend password-reset email is not configured.');

  return {
    name: 'resend-api',
    async send({ to, subject, text, html }) {
      const response = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, text, html }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`Resend API rejected the email (HTTP ${response.status}).`);
      const result = await response.json().catch(() => ({}));
      if (typeof result.id !== 'string' || !result.id.trim())
        throw new Error('Resend API did not confirm email acceptance.');
      return { providerReference: result.id };
    },
  };
}

/** Used when no email transport is configured: records the delivery as skipped instead of pretending it was sent. */
export function createLogEmailTransport(logger = console) {
  return {
    name: 'log',
    async send({ subject }) {
      // Never log the address or body (engineering-standards: no PII in logs).
      logger.info?.(
        `[notifications] email not sent, no email transport is configured (subject length ${subject.length}).`,
      );
      return { skipped: true, reason: 'Email is not configured (set BREVO_API_KEY or SMTP_HOST).' };
    },
  };
}

/** BREVO_API_KEY (HTTPS) wins over SMTP_HOST; with neither, email is skipped. */
export function createEmailTransport(env = process.env, logger = console) {
  if (String(env.BREVO_API_KEY || '').trim()) return createBrevoApiTransport(env);
  return env.SMTP_HOST ? createSmtpTransport(env) : createLogEmailTransport(logger);
}
