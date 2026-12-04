// Read-only: lists every table that migration 023 (TRUNCATE ... CASCADE) will
// empty, with current row counts. Issues SELECT statements only.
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

const pool = createPool();
try {
  const { rows } = await pool.query(REACHABLE_TABLES, [ROOTS]);
  const tables = {};
  for (const { table_name: name } of rows) {
    // Table names come from pg_class, never from user input; still quote them.
    const quoted = `"${name.replace(/"/g, '""')}"`;
    tables[name] = Number((await pool.query(`SELECT count(*) AS n FROM ${quoted}`)).rows[0].n);
  }
  console.log(JSON.stringify({ tables }, null, 2));
} catch (error) {
  console.error(`Legacy catalogue report failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
