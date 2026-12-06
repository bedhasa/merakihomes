import 'dotenv/config';
import { createPool } from './index.mjs';

const pool = createPool();
try {
  const identity = (
    await pool.query('SELECT current_database() AS database,current_user AS user,version() AS version')
  ).rows[0];
  const migrations = (await pool.query('SELECT version FROM schema_migrations ORDER BY version')).rows.map(
    (r) => r.version,
  );
  const services = (
    await pool.query(
      'SELECT id,name,description,pricing_type,estimated_duration_minutes,image FROM services WHERE is_active=TRUE ORDER BY id',
    )
  ).rows;
  const integrity = (
    await pool.query(`SELECT
    count(*) FILTER (WHERE contype='f')::int AS foreign_keys,
    count(*) FILTER (WHERE contype='c')::int AS check_constraints
    FROM pg_constraint WHERE connamespace=current_schema()::regnamespace`)
  ).rows[0];
  const indexes = (
    await pool.query(`SELECT count(*)::int AS count FROM pg_indexes WHERE schemaname=current_schema()`)
  ).rows[0].count;
  const result = {
    ...identity,
    postgres: identity.version,
    version: undefined,
    migrations,
    activeServiceCount: services.length,
    activeServiceIds: services.map((s) => s.id),
    inactiveHistoricalServiceCount: (
      await pool.query('SELECT count(*)::int AS count FROM services WHERE is_active=FALSE')
    ).rows[0].count,
    foreignKeys: integrity.foreign_keys,
    checkConstraints: integrity.check_constraints,
    indexes,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!migrations.includes('006')) throw new Error('The booking package migration has not been applied.');
  if (integrity.foreign_keys < 1 || integrity.check_constraints < 1 || indexes < 1)
    throw new Error('Database constraints or indexes are missing.');
} catch (error) {
  console.error(`Database verification failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
