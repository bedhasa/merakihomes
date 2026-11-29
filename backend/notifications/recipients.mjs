/**
 * Resolves recipient specs into concrete recipients with contact details and locale.
 *
 * Supported specs:
 *   { type: 'customer', id }
 *   { type: 'worker', id }
 *   { type: 'staff', id }
 *   { type: 'staff', permission: 'bookings.manage' }   every active staff user holding the permission
 *   { type: 'guest', email, name?, locale? }
 *   { type: 'booking', bookingId }                     the booking's account holder, else its guest email
 */
import { normalizeLocale } from './templates.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function customer(db, id) {
  if (!UUID.test(String(id || ''))) return null;
  const row = (
    await db.query(
      `SELECT c.id, c.full_name AS name, a.email, c.preferred_locale AS locale
         FROM customers c JOIN customer_auth a ON a.customer_id = c.id
        WHERE c.id = $1 AND c.account_status = 'active'`,
      [id],
    )
  ).rows[0];
  return row ? { type: 'customer', id: row.id, name: row.name, email: row.email, locale: row.locale } : null;
}

async function worker(db, id) {
  if (!UUID.test(String(id || ''))) return null;
  const row = (
    await db.query(
      `SELECT w.id, w.full_name AS name, a.preferred_locale AS locale
         FROM workers w LEFT JOIN worker_auth a ON a.worker_id = w.id
        WHERE w.id = $1`,
      [id],
    )
  ).rows[0];
  return row ? { type: 'worker', id: row.id, name: row.name, email: null, locale: row.locale } : null;
}

async function staffById(db, id) {
  if (!UUID.test(String(id || ''))) return [];
  const { rows } = await db.query(
    `SELECT id, full_name AS name, email, preferred_locale AS locale FROM staff_users WHERE id = $1 AND is_active = TRUE`,
    [id],
  );
  return rows.map((row) => ({ type: 'staff', ...row }));
}

async function staffByPermission(db, permission) {
  const { rows } = await db.query(
    `SELECT DISTINCT s.id, s.full_name AS name, s.email, s.preferred_locale AS locale
       FROM staff_users s JOIN staff_role_permissions rp ON rp.role_id = s.role_id
      WHERE s.is_active = TRUE AND rp.permission_id = $1`,
    [permission],
  );
  return rows.map((row) => ({ type: 'staff', ...row }));
}

async function bookingParty(db, bookingId, fallbackLocale) {
  if (!UUID.test(String(bookingId || ''))) return null;
  const booking = (
    await db.query(
      `SELECT customer_id, customer_name_snapshot AS name, customer_email_snapshot AS email FROM bookings WHERE id = $1`,
      [bookingId],
    )
  ).rows[0];
  if (!booking) return null;
  if (booking.customer_id) {
    const account = await customer(db, booking.customer_id);
    if (account) return account;
  }
  return guest({ email: booking.email, name: booking.name, locale: fallbackLocale });
}

function guest(spec) {
  const email = typeof spec.email === 'string' ? spec.email.trim().toLowerCase() : '';
  if (!email) return null;
  return { type: 'guest', id: null, name: spec.name || null, email, locale: spec.locale };
}

/** Returns de-duplicated recipients; unknown or unreachable specs are dropped. */
export async function resolveRecipients(db, specs, { locale: fallbackLocale } = {}) {
  const resolved = [];
  for (const spec of [specs].flat().filter(Boolean)) {
    switch (spec.type) {
      case 'customer':
        resolved.push(await customer(db, spec.id));
        break;
      case 'worker':
        resolved.push(await worker(db, spec.id));
        break;
      case 'staff':
        resolved.push(
          ...(spec.permission ? await staffByPermission(db, spec.permission) : await staffById(db, spec.id)),
        );
        break;
      case 'guest':
        resolved.push(guest({ ...spec, locale: spec.locale ?? fallbackLocale }));
        break;
      case 'booking':
        resolved.push(await bookingParty(db, spec.bookingId, fallbackLocale));
        break;
      default:
        throw new Error(`Unknown notification recipient type: ${spec.type}`);
    }
  }
  const seen = new Set();
  return resolved
    .filter(Boolean)
    .filter((recipient) => {
      const key =
        recipient.type === 'guest' ? `guest:${recipient.email}` : `${recipient.type}:${recipient.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((recipient) => ({ ...recipient, locale: normalizeLocale(recipient.locale ?? fallbackLocale) }));
}
