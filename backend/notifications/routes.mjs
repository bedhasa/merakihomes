/**
 * One route factory for the notification feed, preferences and push devices, mounted once per
 * account type (customers, professionals, staff). `identify(req)` returns the signed-in recipient.
 */
import { CATEGORIES, LOCKED_CATEGORIES, OPTIONAL_CHANNELS, PREFERENCE_CATEGORIES } from './events.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLATFORMS = new Set(['android', 'ios', 'web']);

const FEED_COLUMNS = `id, event, category, title, body, data, action_url AS "actionUrl", entity_type AS "entityType",
  entity_id AS "entityId", read_at AS "readAt", created_at AS "createdAt"`;

export function registerNotificationRoutes(
  app,
  { pool, basePath, auth, identify, apiError, asyncRoute, limiter = (_req, _res, next) => next() },
) {
  const who = (req) => identify(req);

  async function unreadCount(recipient) {
    const { rows } = await pool.query(
      'SELECT count(*)::int AS count FROM notifications WHERE recipient_type = $1 AND recipient_id = $2 AND read_at IS NULL',
      [recipient.type, recipient.id],
    );
    return rows[0].count;
  }

  app.get(
    `${basePath}/notifications`,
    auth,
    asyncRoute(async (req, res) => {
      const recipient = who(req);
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
      // Cursor "<ISO created_at>_<id>": rows written in one transaction share created_at, so id breaks ties.
      const [beforeTime, beforeId] = String(req.query.before ?? '').split('_');
      const params = [recipient.type, recipient.id, limit];
      let cursor = '';
      if (Number.isFinite(Date.parse(beforeTime)) && UUID.test(beforeId ?? '')) {
        params.push(beforeTime, beforeId);
        cursor = 'AND (created_at, id) < ($4::timestamptz, $5::uuid)';
      }
      const { rows } = await pool.query(
        `SELECT ${FEED_COLUMNS}, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_time
           FROM notifications
          WHERE recipient_type = $1 AND recipient_id = $2 ${cursor}
          ORDER BY created_at DESC, id DESC LIMIT $3`,
        params,
      );
      const last = rows.at(-1);
      res.json({
        notifications: rows.map(({ cursor_time, ...row }) => row),
        unreadCount: await unreadCount(recipient),
        nextCursor: rows.length === limit ? `${last.cursor_time}_${last.id}` : null,
      });
    }),
  );

  app.get(
    `${basePath}/notifications/unread-count`,
    auth,
    asyncRoute(async (req, res) => res.json({ unreadCount: await unreadCount(who(req)) })),
  );

  app.post(
    `${basePath}/notifications/read-all`,
    auth,
    asyncRoute(async (req, res) => {
      const recipient = who(req);
      const { rowCount } = await pool.query(
        'UPDATE notifications SET read_at = now() WHERE recipient_type = $1 AND recipient_id = $2 AND read_at IS NULL',
        [recipient.type, recipient.id],
      );
      res.json({ updated: rowCount, unreadCount: 0 });
    }),
  );

  app.post(
    `${basePath}/notifications/:id/read`,
    auth,
    asyncRoute(async (req, res) => {
      const recipient = who(req);
      if (!UUID.test(req.params.id))
        return apiError(res, 404, 'Notification not found.', null, 'NOTIFICATION_NOT_FOUND');
      const { rows } = await pool.query(
        `UPDATE notifications SET read_at = COALESCE(read_at, now())
          WHERE id = $1 AND recipient_type = $2 AND recipient_id = $3
        RETURNING ${FEED_COLUMNS}`,
        [req.params.id, recipient.type, recipient.id],
      );
      if (!rows[0]) return apiError(res, 404, 'Notification not found.', null, 'NOTIFICATION_NOT_FOUND');
      res.json({ notification: rows[0], unreadCount: await unreadCount(recipient) });
    }),
  );

  async function preferenceView(recipient) {
    const { rows } = await pool.query(
      'SELECT category, channel, enabled FROM notification_preferences WHERE recipient_type = $1 AND recipient_id = $2',
      [recipient.type, recipient.id],
    );
    const stored = Object.fromEntries(rows.map((row) => [`${row.category}:${row.channel}`, row.enabled]));
    return (PREFERENCE_CATEGORIES[recipient.type] ?? []).map((category) => {
      const locked = LOCKED_CATEGORIES.has(category);
      const entry = { category, locked };
      for (const channel of OPTIONAL_CHANNELS)
        entry[channel] = locked ? true : (stored[`${category}:${channel}`] ?? true);
      return entry;
    });
  }

  app.get(
    `${basePath}/notification-preferences`,
    auth,
    asyncRoute(async (req, res) => res.json({ preferences: await preferenceView(who(req)) })),
  );

  app.put(
    `${basePath}/notification-preferences`,
    auth,
    limiter,
    asyncRoute(async (req, res) => {
      const recipient = who(req);
      const allowed = new Set(PREFERENCE_CATEGORIES[recipient.type] ?? []);
      const input = req.body?.preferences;
      const valid =
        Array.isArray(input) &&
        input.length <= CATEGORIES.length * OPTIONAL_CHANNELS.length &&
        input.every(
          (p) =>
            p &&
            allowed.has(p.category) &&
            !LOCKED_CATEGORIES.has(p.category) &&
            OPTIONAL_CHANNELS.includes(p.channel) &&
            typeof p.enabled === 'boolean',
        );
      if (!valid)
        return apiError(
          res,
          400,
          'Choose valid notification preferences.',
          null,
          'NOTIFICATION_PREFERENCES_INVALID',
        );
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const p of input)
          await client.query(
            `INSERT INTO notification_preferences (recipient_type, recipient_id, category, channel, enabled)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (recipient_type, recipient_id, category, channel)
             DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`,
            [recipient.type, recipient.id, p.category, p.channel, p.enabled],
          );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
      res.json({ preferences: await preferenceView(recipient) });
    }),
  );

  const validToken = (token) => typeof token === 'string' && token.length >= 20 && token.length <= 4096;

  app.post(
    `${basePath}/push-devices`,
    auth,
    limiter,
    asyncRoute(async (req, res) => {
      const recipient = who(req);
      const { token, platform, appVersion } = req.body || {};
      if (!validToken(token) || !PLATFORMS.has(platform))
        return apiError(res, 400, 'Push device registration is invalid.', null, 'PUSH_DEVICE_INVALID');
      // A token belongs to one device; if another account signed in on it before, it moves here.
      await pool.query(
        `INSERT INTO push_devices (recipient_type, recipient_id, token, platform, app_version)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (token) DO UPDATE
           SET recipient_type = EXCLUDED.recipient_type, recipient_id = EXCLUDED.recipient_id,
               platform = EXCLUDED.platform, app_version = EXCLUDED.app_version,
               last_seen_at = now(), disabled_at = NULL`,
        [
          recipient.type,
          recipient.id,
          token,
          platform,
          typeof appVersion === 'string' ? appVersion.slice(0, 40) : null,
        ],
      );
      res.status(201).json({ registered: true });
    }),
  );

  app.delete(
    `${basePath}/push-devices`,
    auth,
    asyncRoute(async (req, res) => {
      const recipient = who(req);
      const token = req.body?.token;
      if (!validToken(token))
        return apiError(res, 400, 'Push device registration is invalid.', null, 'PUSH_DEVICE_INVALID');
      await pool.query(
        `UPDATE push_devices SET disabled_at = now()
          WHERE token = $1 AND recipient_type = $2 AND recipient_id = $3 AND disabled_at IS NULL`,
        [token, recipient.type, recipient.id],
      );
      res.status(204).end();
    }),
  );
}
