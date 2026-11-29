/**
 * Centralized notification service. Every module notifies through `enqueue`; none of them talk
 * to SMTP or FCM directly.
 *
 *   await notifications.enqueue(client, 'booking.confirmed', {
 *     to: [{ type: 'booking', bookingId }],
 *     data: { reference, service, date },
 *     entity: { type: 'booking', id: bookingId },
 *     locale: res.locals.uiLocale,          // used for guests and recipients with no stored locale
 *   });
 *
 * Pass the transaction's client so the feed rows and outbox rows commit or roll back together with
 * the business change (transactional outbox). The worker delivers email/push after commit.
 */
import { channelEnabled, getEvent, OPTIONAL_CHANNELS } from './events.mjs';
import { resolveRecipients } from './recipients.mjs';
import { normalizeLocale, renderEmail, renderText } from './templates.mjs';
import { createEmailTransport } from './channels/email.mjs';
import { createPushTransport } from './channels/push.mjs';
import { createDispatcher, createWorkerLoop } from './worker.mjs';
import { registerNotificationRoutes } from './routes.mjs';

export { EVENTS, BOOKING_STATUS_EVENTS } from './events.mjs';
export { createMemoryTransports } from './channels/memory.mjs';

const trimSlash = (value) => String(value || '').replace(/\/+$/, '');

export function createNotificationService({
  pool,
  env = process.env,
  transports,
  logger = console,
  strict = false,
} = {}) {
  if (!pool) throw new Error('createNotificationService requires a pool.');
  const activeTransports = transports ?? {
    email: createEmailTransport(env, logger),
    push: createPushTransport(env),
  };
  const appUrl = trimSlash(env.APP_URL && !/^MY_APP_URL$/.test(env.APP_URL) ? env.APP_URL : '');
  const managementUrl = trimSlash(env.NEXT_PUBLIC_MANAGEMENT_URL || env.MANAGEMENT_URL || '');
  const maxAttempts = Math.max(1, Number(env.NOTIFICATIONS_MAX_ATTEMPTS || 5));
  const dispatcher = createDispatcher({ pool, transports: activeTransports, maxAttempts, logger });
  const loop = createWorkerLoop({
    dispatchOnce: dispatcher.dispatchOnce,
    intervalMs: Math.max(1000, Number(env.NOTIFICATIONS_POLL_MS || 5000)),
    logger,
  });

  const absoluteUrl = (recipientType, path) => {
    if (!path) return null;
    const base = recipientType === 'staff' ? managementUrl : appUrl;
    return base ? `${base}${path}` : null;
  };

  async function preferencesFor(db, recipient) {
    if (recipient.type === 'guest') return {};
    const { rows } = await db.query(
      'SELECT category, channel, enabled FROM notification_preferences WHERE recipient_type = $1 AND recipient_id = $2',
      [recipient.type, recipient.id],
    );
    return Object.fromEntries(rows.map((row) => [`${row.category}:${row.channel}`, row.enabled]));
  }

  async function hasPushDevice(db, recipient) {
    if (recipient.type === 'guest' || !recipient.id) return false;
    const { rowCount } = await db.query(
      'SELECT 1 FROM push_devices WHERE recipient_type = $1 AND recipient_id = $2 AND disabled_at IS NULL LIMIT 1',
      [recipient.type, recipient.id],
    );
    return rowCount > 0;
  }

  async function enqueueFor(db, eventKey, event, recipient, { data, entity }) {
    const channels = event.channels[recipient.type];
    if (!channels) return null;
    const { title, body } = renderText(event, data, recipient.locale);
    const actionPath = event.action?.[recipient.type]?.(data) ?? null;
    const notification = (
      await db.query(
        `INSERT INTO notifications
           (recipient, channel, template, related_entity, status, recipient_type, recipient_id, event, category,
            title, body, data, action_url, locale, entity_type, entity_id)
         VALUES ($1, 'in_app', $2, $3, $4, $5, $6, $2, $7, $8, $9, $10::jsonb, $11, $12, $13, $14)
         RETURNING id`,
        [
          recipient.type === 'guest' ? recipient.email : `${recipient.type}:${recipient.id}`,
          eventKey,
          entity ? `${entity.type}:${entity.id}` : null,
          recipient.type === 'guest' ? 'skipped' : 'delivered',
          recipient.type,
          recipient.id,
          event.category,
          title,
          body,
          JSON.stringify(data ?? {}),
          actionPath,
          recipient.locale,
          entity?.type ?? null,
          entity?.id ?? null,
        ],
      )
    ).rows[0];

    const preferences = await preferencesFor(db, recipient);
    for (const channel of OPTIONAL_CHANNELS) {
      if (!channels.includes(channel) || !channelEnabled(event, channel, preferences)) continue;
      let address = null,
        payload;
      if (channel === 'email') {
        if (!recipient.email) continue;
        address = recipient.email;
        payload = renderEmail({
          title,
          body,
          name: recipient.name,
          actionUrl: absoluteUrl(recipient.type, actionPath),
          locale: recipient.locale,
          showPreferencesHint: recipient.type !== 'guest' && !event.actionRequired,
        });
      } else {
        if (!activeTransports.push || !(await hasPushDevice(db, recipient))) continue;
        payload = {
          title,
          body,
          data: {
            notificationId: notification.id,
            event: eventKey,
            entityType: entity?.type ?? '',
            entityId: entity?.id ?? '',
            actionUrl: actionPath ?? '',
            reference: typeof data?.reference === 'string' ? data.reference : '',
          },
        };
      }
      await db.query(
        `INSERT INTO notification_deliveries (notification_id, channel, recipient_address, payload)
         VALUES ($1, $2, $3, $4::jsonb)`,
        [notification.id, channel, address, JSON.stringify(payload)],
      );
    }
    return notification.id;
  }

  /**
   * Records the notification for every recipient and queues email/push. Returns the feed row ids.
   * Failures never break the caller's transaction: they are rolled back to a savepoint and logged
   * (or rethrown when the service is created with `strict: true`, as tests do).
   */
  async function enqueue(db, eventKey, { to, data = {}, entity = null, locale } = {}) {
    const event = getEvent(eventKey);
    let inTransaction = false;
    if (db !== pool) {
      try {
        await db.query('SAVEPOINT meraki_notify');
        inTransaction = true;
      } catch {
        // A checked-out client outside BEGIN/COMMIT: each insert simply autocommits.
      }
    }
    try {
      const recipients = await resolveRecipients(db, to, { locale: normalizeLocale(locale) });
      const ids = [];
      for (const recipient of recipients) {
        const id = await enqueueFor(db, eventKey, event, recipient, { data, entity });
        if (id) ids.push(id);
      }
      if (inTransaction) await db.query('RELEASE SAVEPOINT meraki_notify');
      loop.kick(500);
      return ids;
    } catch (error) {
      if (inTransaction) await db.query('ROLLBACK TO SAVEPOINT meraki_notify').catch(() => {});
      if (strict) throw error;
      logger.error?.(`[notifications] could not enqueue ${eventKey}:`, error?.message || error);
      return [];
    }
  }

  /** Stores the language a person last used so later (asynchronous) notifications match it. */
  async function rememberLocale(db, recipientType, recipientId, locale) {
    if (!recipientId || !['en', 'am'].includes(locale)) return;
    const statements = {
      customer:
        'UPDATE customers SET preferred_locale = $2 WHERE id = $1 AND preferred_locale IS DISTINCT FROM $2',
      worker:
        'UPDATE worker_auth SET preferred_locale = $2 WHERE worker_id = $1 AND preferred_locale IS DISTINCT FROM $2',
      staff:
        'UPDATE staff_users SET preferred_locale = $2 WHERE id = $1 AND preferred_locale IS DISTINCT FROM $2',
    };
    if (!statements[recipientType]) return;
    try {
      await db.query(statements[recipientType], [recipientId, locale]);
    } catch (error) {
      if (strict) throw error;
      logger.warn?.('[notifications] could not store preferred locale:', error?.message || error);
    }
  }

  return {
    enqueue,
    rememberLocale,
    dispatchOnce: dispatcher.dispatchOnce,
    startWorker: () => loop.start(),
    stopWorker: () => loop.stop(),
    kick: (delay) => loop.kick(delay),
    registerRoutes: (app, options) => registerNotificationRoutes(app, { pool, ...options }),
    transports: activeTransports,
  };
}
