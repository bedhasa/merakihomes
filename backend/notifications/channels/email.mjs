/**
 * Email transports. Contract: `send({ to, subject, text, html })` resolves to
 *   { providerReference }          delivered to the SMTP server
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
  const from = env.EMAIL_FROM || 'Meraki Homes <no-reply@localhost>';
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

/** Used when SMTP is not configured: records the delivery as skipped instead of pretending it was sent. */
export function createLogEmailTransport(logger = console) {
  return {
    name: 'log',
    async send({ subject }) {
      // Never log the address or body (engineering-standards: no PII in logs).
      logger.info?.(
        `[notifications] email not sent, SMTP is not configured (subject length ${subject.length}).`,
      );
      return { skipped: true, reason: 'SMTP is not configured.' };
    },
  };
}

export function createEmailTransport(env = process.env, logger = console) {
  return env.SMTP_HOST ? createSmtpTransport(env) : createLogEmailTransport(logger);
}
