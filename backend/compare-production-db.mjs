import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;
const oldUrl = process.env.OLD_DATABASE_URL;
const newUrl = process.env.DATABASE_URL;
if (!oldUrl || !newUrl) throw new Error('Set OLD_DATABASE_URL and DATABASE_URL in the environment.');

function clientFor(connectionString) {
  return new Client({
    connectionString,
    connectionTimeoutMillis: 10000,
    ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
}
async function snapshot(client) {
  const identity = (await client.query('SELECT current_database() AS database, current_user AS role'))
    .rows[0];
  const migrations = (await client.query('SELECT version FROM schema_migrations ORDER BY version')).rows.map(
    (r) => r.version,
  );
  const tables = (
    await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema=current_schema() AND table_type='BASE TABLE' ORDER BY table_name",
    )
  ).rows.map((r) => r.table_name);
  const counts = {};
  for (const table of tables)
    counts[table] = Number(
      (await client.query(`SELECT count(*)::bigint AS n FROM ${quote(table)}`)).rows[0].n,
    );
  const catalogue = (
    await client.query(`SELECT c.id AS category_id,c.name AS category_name,c.is_active AS category_active,s.id AS service_id,s.name AS service_name,s.is_active AS service_active,s.image AS service_image,p.id AS package_id,p.name AS package_name,p.base_price AS package_price,p.currency AS package_currency,p.estimated_duration_minutes AS package_duration,p.is_active AS package_active
    FROM service_categories c LEFT JOIN services s ON s.category_id=c.id LEFT JOIN service_packages p ON p.service_id=s.id ORDER BY c.display_order,c.id,s.display_order,s.id,p.name`)
  ).rows;
  const imageRefs = [];
  for (const [table, imageColumn, idColumn] of [['services','image','id'],['service_categories','image','id'],['service_packages','image','id'],['home_promotions','image_url','id'],['home_promotions','mobile_image_url','id']]) {
    if (!tables.includes(table)) continue;
    const columns = (await client.query('SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1',[table])).rows.map((row)=>row.column_name);
    if (!columns.includes(imageColumn)) continue;
    imageRefs.push(...(await client.query(`SELECT ${quote(idColumn)} AS id,${quote(imageColumn)} AS image,$1 AS source FROM ${quote(table)} WHERE ${quote(imageColumn)} LIKE '/api/uploads/%'`,[`${table}.${imageColumn}`])).rows);
  }
  const refs = imageRefs;
  const fks = (
    await client.query(`SELECT conrelid::regclass::text AS table_name, conname, confrelid::regclass::text AS referenced_table,
      array(SELECT a.attname FROM unnest(conkey) WITH ORDINALITY k(n,ord) JOIN pg_attribute a ON a.attrelid=conrelid AND a.attnum=k.n ORDER BY k.ord) AS child_columns,
      array(SELECT a.attname FROM unnest(confkey) WITH ORDINALITY k(n,ord) JOIN pg_attribute a ON a.attrelid=confrelid AND a.attnum=k.n ORDER BY k.ord) AS parent_columns
      FROM pg_constraint WHERE contype='f' AND connamespace=current_schema()::regnamespace ORDER BY 1,2`)
  ).rows;
  const orphanCounts = {};
  for (const fk of fks) {
    if (fk.child_columns.length !== 1 || fk.parent_columns.length !== 1) continue;
    const childCol = fk.child_columns[0],
      parentCol = fk.parent_columns[0];
    const { rows } = await client.query(
      `SELECT count(*)::bigint AS n FROM ${quote(fk.table_name)} c LEFT JOIN ${quote(fk.referenced_table)} p ON c.${quote(childCol)}=p.${quote(parentCol)} WHERE c.${quote(childCol)} IS NOT NULL AND p.${quote(parentCol)} IS NULL`,
    );
    if (Number(rows[0].n))
      orphanCounts[`${fk.table_name}.${childCol}->${fk.referenced_table}.${parentCol}`] = Number(rows[0].n);
  }
  const differences = {};
  for (const table of tables.filter((t) => t !== 'schema_migrations')) {
    const pk = await primaryKey(client, table);
    if (!pk.length) continue;
    const rows = (await client.query(`SELECT * FROM ${quote(table)} ORDER BY ${pk.map(quote).join(',')}`))
      .rows;
    differences[table] = { pk, rows };
  }
  return { identity, migrations, tables, counts, catalogue, uploadImageRefs: refs, orphanCounts, differences };
}
function quote(s) {
  return '"' + String(s).replaceAll('"', '""') + '"';
}
async function primaryKey(client, table) {
  return (
    await client.query(
      `SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY array_position(i.indkey,a.attnum)`,
      [table],
    )
  ).rows.map((r) => r.attname);
}
const old = clientFor(oldUrl),
  current = clientFor(newUrl);
try {
  await Promise.all([old.connect(), current.connect()]);
  await Promise.all([
    old.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'),
    current.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'),
  ]);
  const tableDifferences = {};
  for (const table of tables) {
    const oldColumns = (
      await old.query(
        'SELECT column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1 ORDER BY ordinal_position',
        [table],
      )
    ).rows;
    const newColumns = (
      await current.query(
        'SELECT column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1 ORDER BY ordinal_position',
        [table],
      )
    ).rows;
    if (JSON.stringify(oldColumns) !== JSON.stringify(newColumns))
      tableDifferences[table] = { schemaMismatch: true, oldColumns, newColumns };
  }
  const [a, b] = await Promise.all([snapshot(old), snapshot(current)]);
  const tableDiffs = {};
  for (const table of new Set([...Object.keys(a.differences), ...Object.keys(b.differences)])) {
    const x = a.differences[table],
      y = b.differences[table];
    if (!x || !y) {
      tableDiffs[table] = { missingTable: !y ? 'new' : 'old' };
      continue;
    }
    if (JSON.stringify(x.pk) !== JSON.stringify(y.pk)) {
      tableDiffs[table] = { schemaMismatch: 'primary key differs' };
      continue;
    }
    const key = (row) => JSON.stringify(x.pk.map((k) => row[k]));
    const map = new Map(y.rows.map((row) => [key(row), row]));
    const missing = [],
      changed = [];
    for (const row of x.rows) {
      const there = map.get(key(row));
      if (!there) missing.push(x.pk.map((k) => row[k]));
      else if (JSON.stringify(row) !== JSON.stringify(there)) changed.push(x.pk.map((k) => row[k]));
    }
    if (missing.length || changed.length)
      tableDiffs[table] = {
        primaryKey: x.pk,
        oldOnlyRows: missing.length,
        oldOnlyIds: missing.slice(0, 500),
        differingRows: changed.length,
        differingIds: changed.slice(0, 500),
        truncated: missing.length > 500 || changed.length > 500,
      };
  }
  const output = {
    old: {
      identity: a.identity,
      migrations: a.migrations,
      tableCounts: a.counts,
      orphanCounts: a.orphanCounts,
    },
    new: {
      identity: b.identity,
      migrations: b.migrations,
      tableCounts: b.counts,
      orphanCounts: b.orphanCounts,
    },
    catalogue: { old: a.catalogue, new: b.catalogue },
    businessActivity: Object.fromEntries(['customers','customer_contacts','customer_addresses','bookings','booking_items','payments','refunds','workers','worker_services','career_applications','contact_submissions','notifications'].map((table)=>[table,{old:a.counts[table]??null,new:b.counts[table]??null,differences:tableDiffs[table]??null}])),
    businessTableDifferences: tableDiffs,
    schemaDifferences: tableDifferences,
    uploadReferences: {
      old: a.refs.map((r) => ({ ...r, filePresent: null })),
      new: b.refs.map((r) => ({ ...r, filePresent: null })),
      note: 'Database paths only; compare against mounted UPLOAD_DIR separately.',
    },
  };
  console.log(JSON.stringify(output, null, 2));
  await Promise.all([old.query('ROLLBACK'), current.query('ROLLBACK')]);
} catch (error) {
  console.error(`Read-only comparison failed: ${String(error.message).replace(/(postgres(?:ql)?:\/\/)[^\s]+/gi, '$1[redacted]')}`);
  process.exitCode = 1;
} finally {
  await Promise.allSettled([old.end(), current.end()]);
}
