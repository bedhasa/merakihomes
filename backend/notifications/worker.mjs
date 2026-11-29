/**
 * Outbox dispatcher: claims due deliveries with FOR UPDATE SKIP LOCKED (safe with several API
 * instances or a separate worker process), sends them, then records sent / skipped / retry / failed.
 */

/** Delay before retry N (1-based), in seconds: 1m, 5m, 30m, 2h, then 2h. */
const BACKOFF_SECONDS = [60, 300, 1800, 7200];
const STALE_LOCK_MINUTES = 10;

export const backoffSeconds = (attempt) => BACKOFF_SECONDS[Math.min(attempt, BACKOFF_SECONDS.length) - 1];

const safeError = (error) =>
  String(error?.message || error || 'Unknown error')
    .replace(/[^\s@]+@[^\s@]+/g, '[email]')
    .slice(0, 500);

export function createDispatcher({ pool, transports, maxAttempts = 5, logger = console }) {
  async function activeTokens(recipientType, recipientId) {
    if (!recipientId) return [];
    const { rows } = await pool.query(
      `SELECT token FROM push_devices WHERE recipient_type = $1 AND recipient_id = $2 AND disabled_at IS NULL
        ORDER BY last_seen_at DESC LIMIT 20`,
      [recipientType, recipientId],
    );
    return rows.map((row) => row.token);
  }

  async function deliver(row) {
    if (row.channel === 'email') {
      if (!transports.email) return { skipped: true, reason: 'Email transport is not configured.' };
      return transports.email.send({ to: row.recipient_address, ...row.payload });
    }
    if (row.channel === 'push') {
      if (!transports.push) return { skipped: true, reason: 'Push transport is not configured.' };
      const tokens = await activeTokens(row.recipient_type, row.recipient_id);
      if (!tokens.length) return { skipped: true, reason: 'No registered devices.' };
      const result = await transports.push.send({ tokens, ...row.payload });
      if (result.invalidTokens?.length)
        await pool.query(
          'UPDATE push_devices SET disabled_at = now() WHERE token = ANY($1::text[]) AND disabled_at IS NULL',
          [result.invalidTokens],
        );
      return result;
    }
    return { skipped: true, reason: `Unsupported channel ${row.channel}.` };
  }

  async function settle(row, result, error) {
    if (error) {
      const final = row.attempts >= maxAttempts;
      await pool.query(
        `UPDATE notification_deliveries
            SET delivery_status = $2, locked_at = NULL, error_message = $3,
                next_attempt_at = now() + make_interval(secs => $4)
          WHERE id = $1`,
        [row.id, final ? 'failed' : 'queued', safeError(error), final ? 0 : backoffSeconds(row.attempts)],
      );
      logger.warn?.(
        `[notifications] ${row.channel} delivery ${final ? 'failed permanently' : 'will retry'} (attempt ${row.attempts}): ${safeError(error)}`,
      );
      return final ? 'failed' : 'retry';
    }
    if (result?.skipped) {
      await pool.query(
        `UPDATE notification_deliveries SET delivery_status = 'skipped', locked_at = NULL, error_message = $2 WHERE id = $1`,
        [row.id, safeError(result.reason)],
      );
      return 'skipped';
    }
    await pool.query(
      `UPDATE notification_deliveries
          SET delivery_status = 'sent', locked_at = NULL, sent_at = now(), error_message = '', provider_reference = $2
        WHERE id = $1`,
      [row.id, result?.providerReference ?? null],
    );
    return 'sent';
  }

  /** Processes one batch. Returns counts per outcome. */
  async function dispatchOnce({ limit = 25 } = {}) {
    await pool.query(
      `UPDATE notification_deliveries SET delivery_status = 'queued', locked_at = NULL
        WHERE delivery_status = 'sending' AND locked_at < now() - make_interval(mins => $1)`,
      [STALE_LOCK_MINUTES],
    );
    const { rows } = await pool.query(
      `UPDATE notification_deliveries d
          SET delivery_status = 'sending', locked_at = now(), attempted_at = now(), attempts = d.attempts + 1
         FROM notifications n
        WHERE n.id = d.notification_id
          AND d.id IN (
            SELECT id FROM notification_deliveries
             WHERE delivery_status = 'queued' AND next_attempt_at <= now()
             ORDER BY next_attempt_at
             LIMIT $1
             FOR UPDATE SKIP LOCKED)
      RETURNING d.id, d.channel, d.recipient_address, d.payload, d.attempts, n.recipient_type, n.recipient_id`,
      [limit],
    );
    const counts = { sent: 0, skipped: 0, retry: 0, failed: 0 };
    for (const row of rows) {
      let result = null,
        error = null;
      try {
        result = await deliver(row);
      } catch (e) {
        error = e;
      }
      counts[await settle(row, result, error)] += 1;
    }
    return counts;
  }

  return { dispatchOnce };
}

/** Poll loop with an immediate-wake `kick()`. */
export function createWorkerLoop({ dispatchOnce, intervalMs = 5000, logger = console }) {
  let timer = null;
  let running = false;
  let current = null;
  let again = false;

  async function tick() {
    timer = null;
    if (!running) return;
    if (current) {
      again = true;
      return;
    }
    current = (async () => {
      try {
        // Drain: keep going while full batches come back.
        for (let i = 0; i < 20; i++) {
          const counts = await dispatchOnce();
          const total = counts.sent + counts.skipped + counts.retry + counts.failed;
          if (total < 25) break;
        }
      } catch (e) {
        logger.error?.('[notifications] dispatch failed:', e?.message || e);
      }
    })();
    await current;
    current = null;
    if (running) schedule(again ? 0 : intervalMs);
    again = false;
  }

  function schedule(delay) {
    if (!running) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(tick, delay);
    timer.unref?.();
  }

  return {
    start() {
      if (running) return;
      running = true;
      schedule(0);
    },
    kick(delay = 300) {
      if (running) schedule(delay);
    },
    async stop() {
      running = false;
      if (timer) clearTimeout(timer);
      timer = null;
      if (current) await current;
    },
    get running() {
      return running;
    },
  };
}
