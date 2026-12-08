import 'dotenv/config';
import pg from 'pg';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Deliberately conservative row-level restore. Only inserts rows absent by their primary key;
// never updates target data. Catalogue and migration tables are categorically excluded.
const forbidden = new Set([
  'schema_migrations',
  'services',
  'service_categories',
  'service_packages',
  'staff_users',
  'staff_role_permissions',
  'permissions',
  'staff_roles',
]);
const args = process.argv.slice(2);
const tableArg = args.find((x) => x.startsWith('--tables='))?.slice(9) || '';
const selected = tableArg
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean);
const apply = args.includes('--apply');
if (!selected.length)
  throw new Error('Choose explicit tables with --tables=table_a,table_b. Default mode is dry-run.');
if (selected.some((t) => !/^\w+$/.test(t) || forbidden.has(t)))
  throw new Error('Invalid table selection. Catalogue and migration tables cannot be restored.');
const oldUrl = process.env.OLD_DATABASE_URL,
  newUrl = process.env.DATABASE_URL;
if (!oldUrl || !newUrl) throw new Error('Set OLD_DATABASE_URL and DATABASE_URL in the environment.');
const { Client } = pg;
const make = (url) =>
  new Client({
    connectionString: url,
    connectionTimeoutMillis: 10000,
    ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
const source = make(oldUrl),
  target = make(newUrl);
const q = (s) => '"' + s.replaceAll('"', '""') + '"';
const relationExists = async (client, table) => {
  const { rows } = await client.query('SELECT to_regclass($1) IS NOT NULL AS exists', [
    `${process.env.PGSCHEMA || 'public'}.${table}`,
  ]);
  return rows[0].exists;
};
const isDemo = (row) =>
  row.is_demo === true ||
  String(row.worker_code || '').startsWith('DEMO-') ||
  String(row.slug || '').startsWith('demo-') ||
  String(row.title || '').startsWith('Demo Role:') ||
  Object.entries(row).some(([key, value]) => key.includes('demo_seed_key') && Boolean(value)) ||
  Object.values(row).some((v) => typeof v === 'string' && /^demo[:_-]/i.test(v));
const schema = async (c) =>
  (
    await c.query(
      `SELECT table_name,column_name,ordinal_position,data_type,udt_name,is_nullable,column_default FROM information_schema.columns WHERE table_schema=current_schema() ORDER BY table_name,ordinal_position`,
    )
  ).rows;
const constraints = async (c, t) =>
  (
    await c.query(
      `SELECT contype,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid=$1::regclass ORDER BY contype,definition`,
      [t],
    )
  ).rows;
const indexes = async (c, t) =>
  (
    await c.query(
      `SELECT indexdef FROM pg_indexes WHERE schemaname=current_schema() AND tablename=$1 ORDER BY indexname`,
      [t],
    )
  ).rows.map((r) => r.indexdef.replaceAll('"', ''));
const pk = async (c, t) =>
  (
    await c.query(
      `SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY array_position(i.indkey,a.attnum)`,
      [t],
    )
  ).rows.map((r) => r.attname);
try {
  await Promise.all([source.connect(), target.connect()]);
  await Promise.all([
    source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'),
    target.query('BEGIN ISOLATION LEVEL REPEATABLE READ'),
  ]);
  const [ss, ts] = await Promise.all([schema(source), schema(target)]);
  const report = [];
  for (const table of selected) {
    if (!(await relationExists(source, table)) || !(await relationExists(target, table)))
      throw new Error(`${table}: missing relation in the selected PostgreSQL schema.`);
    const sc = ss.filter((x) => x.table_name === table),
      tc = ts.filter((x) => x.table_name === table);
    if (!sc.length || !tc.length)
      throw new Error(`${table}: table is missing from one database; schema restoration is required first.`);
    const signature = (x) =>
      x
        .map((c) => [c.column_name, c.data_type, c.udt_name, c.is_nullable, c.column_default])
        .sort((a, b) => a[0].localeCompare(b[0]));
    if (JSON.stringify(signature(sc)) !== JSON.stringify(signature(tc)))
      throw new Error(`${table}: column definitions/defaults differ; refusing restoration.`);
    const [scons, tcons, sidx, tidx] = await Promise.all([
      constraints(source, table),
      constraints(target, table),
      indexes(source, table),
      indexes(target, table),
    ]);
    if (JSON.stringify(scons) !== JSON.stringify(tcons))
      throw new Error(`${table}: check, unique, or foreign-key constraints differ; refusing restoration.`);
    if (JSON.stringify(sidx) !== JSON.stringify(tidx))
      throw new Error(`${table}: indexes differ; refusing restoration.`);
    const [sp, tp] = await Promise.all([pk(source, table), pk(target, table)]);
    if (!sp.length || JSON.stringify(sp) !== JSON.stringify(tp))
      throw new Error(`${table}: primary keys differ or are absent; refusing restoration.`);
    const [src, dst] = await Promise.all([
      source.query(`SELECT * FROM ${q(table)} ORDER BY ${sp.map(q).join(',')}`),
      target.query(`SELECT * FROM ${q(table)} ORDER BY ${sp.map(q).join(',')}`),
    ]);
    const key = (row) => JSON.stringify(sp.map((k) => row[k]));
    const existing = new Map(dst.rows.map((row) => [key(row), row]));
    const missing = src.rows.filter((row) => !existing.has(key(row)));
    const conflicts = src.rows.filter(
      (row) => existing.has(key(row)) && JSON.stringify(row) !== JSON.stringify(existing.get(key(row))),
    ).length;
    const demo = missing.filter(isDemo).length;
    report.push({
      table,
      oldRows: src.rowCount,
      newRows: dst.rowCount,
      missingByPrimaryKey: missing.length,
      changedExistingRows: conflicts,
      excludedDemoOrTestRows: demo,
      plannedInserts: missing.length - demo,
      primaryKey: sp,
    });
  }
  console.log(
    JSON.stringify(
      {
        mode: apply ? 'apply' : 'dry-run',
        tables: report,
        writePolicy: 'insert missing rows only; existing rows are never overwritten',
        backup: apply ? 'created before write' : 'not needed for dry-run',
      },
      null,
      2,
    ),
  );
  if (!apply) {
    await Promise.all([source.query('ROLLBACK'), target.query('ROLLBACK')]);
    process.exitCode = 0;
  } else {
    await Promise.all([source.query('COMMIT'), target.query('COMMIT')]);
    const url = new URL(newUrl),
      stamp = new Date().toISOString().replaceAll(':', '-');
    const backupDir = resolve('backups');
    mkdirSync(backupDir, { recursive: true });
    const backup = resolve(backupDir, `before-production-restore-${stamp}.dump`);
    const env = {
      ...process.env,
      PGPASSWORD: decodeURIComponent(url.password),
      PGSSLMODE: url.searchParams.get('sslmode') || 'prefer',
    };
    const dump = spawnSync(
      'pg_dump',
      [
        '--format=custom',
        '--no-owner',
        '--no-acl',
        '--host',
        url.hostname,
        '--port',
        url.port || '5432',
        '--username',
        decodeURIComponent(url.username),
        '--dbname',
        decodeURIComponent(url.pathname.slice(1)),
        '--file',
        backup,
      ],
      { encoding: 'utf8', env },
    );
    if (dump.status !== 0)
      throw new Error(
        `Target backup failed${dump.error ? `: ${dump.error.message}` : ''}; no data was written.`,
      );
    await target.query('BEGIN');
    await target.query('SAVEPOINT restore_rows');
    try {
      for (const item of report) {
        const table = item.table,
          sp = item.primaryKey;
        const [src, dst] = await Promise.all([
          source.query(`SELECT * FROM ${q(table)}`),
          target.query(`SELECT * FROM ${q(table)}`),
        ]);
        const existing = new Map(dst.rows.map((row) => [JSON.stringify(sp.map((k) => row[k])), row]));
        const columns = Object.keys(src.rows[0] || {});
        let inserted = 0;
        for (const row of src.rows) {
          if (existing.has(JSON.stringify(sp.map((k) => row[k])))) continue;
          if (isDemo(row)) continue;
          const vals = columns.map((k) => row[k]);
          await target.query(
            `INSERT INTO ${q(table)} (${columns.map(q).join(',')}) VALUES (${vals.map((_, i) => `$${i + 1}`).join(',')})`,
            vals,
          );
          inserted++;
        }
        const nextSequence = await target.query(`SELECT pg_get_serial_sequence($1,$2) AS sequence`, [
          `${process.env.PGSCHEMA || 'public'}.${table}`,
          sp[0],
        ]);
        if (inserted && nextSequence.rows[0].sequence)
          await target.query(
            'SELECT setval($1::regclass, GREATEST((SELECT COALESCE(MAX(' +
              q(sp[0]) +
              '),1) FROM ' +
              q(table) +
              '),1))',
            [nextSequence.rows[0].sequence],
          );
      }
      await target.query('RELEASE SAVEPOINT restore_rows');
      await target.query('COMMIT');
      console.log(JSON.stringify({ result: 'committed', backup }, null, 2));
    } catch (error) {
      await target.query('ROLLBACK TO SAVEPOINT restore_rows');
      await target.query('ROLLBACK');
      throw error;
    }
  }
} catch (error) {
  console.error(`Restoration ${apply ? 'failed' : 'dry-run failed'}: ${error.message}`);
  process.exitCode = 1;
  await Promise.allSettled([source.query('ROLLBACK'), target.query('ROLLBACK')]);
} finally {
  await Promise.allSettled([source.end(), target.end()]);
}
