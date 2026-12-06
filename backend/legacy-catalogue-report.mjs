// Read-only: lists every table that migration 023 (TRUNCATE ... CASCADE) will
// empty, with current row counts, plus the booking notifications it deletes.
// Issues SELECT statements only.
import 'dotenv/config';
import { createPool } from './index.mjs';

const ROOTS = ['services', 'bookings', 'agaz_conversations'];

// A table is reachable when it has a foreign key (directly or transitively)
// pointing at one of the roots; TRUNCATE ... CASCADE empties all of them.
const REACHABLE_TABLES = `
  WITH RECURSIVE reachable(oid) AS (
    SELECT c.oid
    FROM pg_class c
    WHERE c.relnamespace = current_schema()::regnamespace AND c.relname = ANY($1::text[])
    UNION
    SELECT con.conrelid
    FROM pg_constraint con
    JOIN reachable r ON con.confrelid = r.oid
    WHERE con.contype = 'f'
  )
  SELECT c.relname AS table_name
  FROM reachable r
  JOIN pg_class c ON c.oid = r.oid
  ORDER BY c.relname`;

// Migration 023 also deletes booking notifications (no FK to bookings), with their deliveries.
const BOOKING_NOTIFICATION_FILTER = "entity_type = 'booking' OR related_entity LIKE 'booking:%'";

const pool = createPool();
try {
  const { rows } = await pool.query(REACHABLE_TABLES, [ROOTS]);
  const tables = {};
  for (const { table_name: name } of rows) {
    // Table names come from pg_class, never from user input; still quote them.
    const quoted = `"${name.replace(/"/g, '""')}"`;
    tables[name] = Number((await pool.query(`SELECT count(*) AS n FROM ${quoted}`)).rows[0].n);
  }
  // service_categories is deleted by a plain DELETE, so the foreign-key walk above does not list it.
  tables.service_categories = Number(
    (await pool.query('SELECT count(*) AS n FROM service_categories')).rows[0].n,
  );
  const bookingNotifications = Number(
    (await pool.query(`SELECT count(*) AS n FROM notifications WHERE ${BOOKING_NOTIFICATION_FILTER}`)).rows[0]
      .n,
  );
  const bookingNotificationDeliveries = Number(
    (
      await pool.query(
        `SELECT count(*) AS n FROM notification_deliveries
          WHERE notification_id IN (SELECT id FROM notifications WHERE ${BOOKING_NOTIFICATION_FILTER})`,
      )
    ).rows[0].n,
  );
  console.log(
    JSON.stringify(
      {
        tables,
        bookingNotifications: {
          notifications: bookingNotifications,
          deliveries: bookingNotificationDeliveries,
        },
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(`Legacy catalogue report failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
