import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { basename, dirname, resolve } from 'node:path';
import pg from 'pg';
import { createPool } from './index.mjs';
import { categories, services, skills } from './production-initial-data.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const backupArgument = args.find((arg) => arg.startsWith('--backup-manifest='));
const expectedDatabaseArgument = args.find((arg) => arg.startsWith('--expect-database='));
if (args.some((arg) => arg !== '--apply' && !arg.startsWith('--backup-manifest=') && !arg.startsWith('--expect-database='))) {
  throw new Error('Supported options: --apply --backup-manifest=<path> --expect-database=<name>. Default mode is read-only dry-run.');
}
if (apply !== Boolean(backupArgument) || (apply && !expectedDatabaseArgument)) {
  throw new Error('Apply requires --backup-manifest=<path> and --expect-database=<name>; dry-run does not create or require a backup.');
}
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

const { Client } = pg;
const pool = createPool();
const databaseUrl = new URL(process.env.DATABASE_URL);
const targetFingerprint = createHash('sha256').update(`${databaseUrl.hostname.toLowerCase()}:${databaseUrl.port || '5432'}`).digest('hex');
const expectedRailwayContext = { project:'brave-endurance', environment:'production', service:'merakihomes' };
const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
const valueMatches = (current, expected) => typeof expected === 'number'
  ? Number(current) === expected
  : typeof expected === 'boolean'
    ? current === expected
    : String(current ?? '') === String(expected ?? '');
const scrub = (error) => String(error?.message || error).replace(/(postgres(?:ql)?:\/\/)[^\s]+/gi, '$1[redacted]');
const migrationFiles = (await readdir(new URL('./migrations/', import.meta.url)))
  .filter((file) => /^\d+_[\w-]+\.sql$/.test(file))
  .sort((a, b) => Number(a.split('_')[0]) - Number(b.split('_')[0]));
const migrationVersions = migrationFiles.map((file) => file.split('_')[0]);

async function inspectDatabase(client) {
  const identity = (await client.query('SELECT current_database() AS database,current_user AS role')).rows[0];
  const ledgerExists = (await client.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL AS present")).rows[0].present;
  const applied = ledgerExists
    ? (await client.query('SELECT version FROM schema_migrations ORDER BY version')).rows.map((row) => row.version)
    : [];
  const lastIndex = applied.length ? migrationVersions.indexOf(applied.at(-1)) : -1;
  const expectedPrefix = migrationVersions.slice(0, lastIndex + 1);
  const migrationDrift = !ledgerExists || lastIndex < migrationVersions.indexOf('024') ||
    applied.length !== expectedPrefix.length || applied.some((version, index) => version !== expectedPrefix[index]);
  const pending = migrationFiles.filter((file) => !applied.includes(file.split('_')[0]));
  const tables = new Set((await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'",
  )).rows.map((row) => row.table_name));
  const columns = new Set((await client.query(
    "SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'",
  )).rows.map((row) => `${row.table_name}.${row.column_name}`));
  const requiredColumns = {
    services: ['id','name','description','pricing_type','base_price','currency','unit','estimated_duration_minutes','image','is_active','category_id','display_order','name_am','description_am'],
    service_categories: ['id','name','description','image','display_order','is_active'],
    service_packages: ['id','service_id','name','description','base_price','currency','estimated_duration_minutes','is_active','name_am','description_am','image','features','display_order'],
    skills: ['id','code','name','description'],
    service_skill_requirements: ['service_id','skill_id','is_mandatory'],
    home_promotions: ['id','title','body','code','image_url','mobile_image_url','display_order','is_active'],
    staff_roles: ['id','name'],
    permissions: ['id','description'],
    staff_role_permissions: ['role_id','permission_id'],
  };
  if (applied.includes('029')) requiredColumns.faqs = ['id','question','answer','question_am','answer_am','is_active','display_order'];
  const missingColumns = Object.fromEntries(Object.entries(requiredColumns)
    .map(([table, names]) => [table, names.filter((name) => !columns.has(`${table}.${name}`))])
    .filter(([, names]) => names.length));
  const missingTables = Object.keys(requiredColumns).filter((table) => !tables.has(table));
  if (applied.includes('028')) {
    for (const table of ['career_jobs','career_applications']) {
      if (!tables.has(table)) missingTables.push(table);
    }
  }
  const count = async (table) => tables.has(table)
    ? Number((await client.query(`SELECT count(*)::int AS n FROM ${quote(table)}`)).rows[0].n)
    : null;
  const promotionRecords = tables.has('home_promotions')
    ? (await client.query('SELECT id,title,body,code,image_url,mobile_image_url,display_order,is_active FROM home_promotions ORDER BY id')).rows
    : [];
  const actions = [];
  for (const [table, rows, key] of [
    ['service_categories', categories.map((row) => ({ id:row.id,name:row.name,description:row.description,image:row.image,display_order:row.displayOrder,is_active:true })), 'id'],
    ['services', services.map((row) => ({ id:row.id,name:row.name,description:row.description,pricing_type:'quotation',base_price:row.price,currency:row.currency,unit:'after scope review',estimated_duration_minutes:row.duration,image:row.image,is_active:true,category_id:row.category,display_order:row.order,name_am:'',description_am:'' })), 'id'],
    ['skills', skills.map(([code, name, description]) => ({ code, name, description })), 'code'],
  ]) {
    if (!tables.has(table)) {
      actions.push({ table, proposedInserts: rows.map((row) => row[key]), state: 'table is expected from pending migrations' });
      continue;
    }
    for (const expected of rows) {
      const current = (await client.query(`SELECT * FROM ${quote(table)} WHERE ${quote(key)}=$1`, [expected[key]])).rows[0];
      if (!current) actions.push({ table, id: expected[key], action: 'insert' });
      else {
        const differingFields = Object.keys(expected).filter((field) => columns.has(`${table}.${field}`) &&
          !valueMatches(current[field], expected[field]));
        actions.push({ table, id: expected[key], action: differingFields.length ? 'preserve-existing-review-difference' : 'preserve-existing', differingFields });
      }
    }
  }
  const categoryTableReady = tables.has('service_categories') && columns.has('service_categories.id');
  const serviceTableReady = tables.has('services') && columns.has('services.category_id');
  const mapping = [];
  if (categoryTableReady && serviceTableReady && tables.has('service_skill_requirements')) {
    for (const [code, , , serviceId] of skills) {
      const exists = (await client.query(
        'SELECT 1 FROM service_skill_requirements r JOIN skills s ON s.id=r.skill_id WHERE r.service_id=$1 AND s.code=$2',
        [serviceId, code],
      )).rowCount > 0;
      mapping.push({ serviceId, skillCode: code, action: exists ? 'preserve-existing' : 'insert-if-service-exists' });
    }
  }
  const conflicts = actions.filter((item) => item.action === 'preserve-existing-review-difference' && item.table !== 'skills');
  const activeCount = async (table) => tables.has(table)
    ? Number((await client.query(`SELECT count(*)::int AS n FROM ${quote(table)} WHERE is_active=TRUE`)).rows[0].n)
    : 0;
  const predictedActive = (table) => {
    const existingActions = actions.filter((item) => item.table === table);
    const proposed = existingActions.reduce((total,item) => total + (item.action === 'insert' ? 1 : 0), 0);
    const missingTable = existingActions.find((item) => item.proposedInserts);
    return activeCount(table).then((count) => count + proposed + (missingTable ? missingTable.proposedInserts.length : 0));
  };
  const schemaMismatches = Object.entries(missingColumns).flatMap(([table, names]) => names.map((column) => `${table}.${column}`));
  const expectedFromPending = new Set();
  if (pending.some((file) => file.startsWith('025_'))) {
    for (const value of ['service_categories.id','service_categories.name','service_categories.description','service_categories.image','service_categories.display_order','service_categories.is_active','services.category_id','services.display_order','services.name_am','services.description_am','service_packages.name_am','service_packages.description_am']) expectedFromPending.add(value);
  }
  if (pending.some((file) => file.startsWith('028_'))) for (const table of ['career_jobs','career_applications']) expectedFromPending.add(`${table}.*`);
  if (pending.some((file) => file.startsWith('029_'))) for (const value of ['faqs.id','faqs.question','faqs.answer','faqs.question_am','faqs.answer_am','faqs.is_active','faqs.display_order']) expectedFromPending.add(value);
  if (pending.some((file) => file.startsWith('030_'))) for (const value of ['service_packages.image','service_packages.features','service_packages.display_order']) expectedFromPending.add(value);
  const unexpectedMissingTables = missingTables.filter((table) => !expectedFromPending.has(`${table}.*`));
  const unexpectedMissingColumns = schemaMismatches.filter((value) => !expectedFromPending.has(value));
  const servicesCount = tables.has('services')
    ? Number((await client.query('SELECT count(*)::int AS n FROM services WHERE is_active=TRUE')).rows[0].n)
    : null;
  const categoryCount = tables.has('service_categories')
    ? Number((await client.query('SELECT count(*)::int AS n FROM service_categories WHERE is_active=TRUE')).rows[0].n)
    : null;
  const integrity = tables.has('service_skill_requirements')
    ? Number((await client.query('SELECT count(*)::int AS n FROM service_skill_requirements r LEFT JOIN skills s ON s.id=r.skill_id WHERE s.id IS NULL')).rows[0].n)
    : null;
  return {
    identity,
    migrationVersions: applied,
    pendingMigrations: pending,
    migrationDrift,
    missingTables,
    missingColumns,
    unexpectedSchemaDrift: { tables: unexpectedMissingTables, columns: unexpectedMissingColumns },
    activeServices: servicesCount,
    activeCategories: categoryCount,
    proposedFinalActiveServices: await predictedActive('services', services),
    proposedFinalActiveCategories: await predictedActive('service_categories', categories),
    records: {
      customers: await count('customers'), workers: await count('workers'), bookings: await count('bookings'),
      payments: await count('payments'), promotions: await count('home_promotions'), skills: await count('skills'),
      servicePackages: await count('service_packages'), serviceQuestions: await count('service_questions'),
    },
    existingPromotionsPreserved: promotionRecords,
    serviceSkillOrphans: integrity,
    proposedCatalogueActions: actions,
    proposedSkillMappings: mapping,
    preservedBusinessContent: ['customers','workers','bookings','payments','service_packages','home_promotions'],
    intentionallyNotSeeded: {
      packages: 'No approved production package definitions exist in current migrations.',
      serviceQuestions: 'No approved initial questionnaire definitions exist; do not invent business requirements.',
      promotions: 'All existing promotions are preserved. No migration/demo promotional content is inserted or changed.',
      faqs: 'FAQ migration creates schema and permission only. Existing locale copy includes unverified operational claims and is not published automatically.',
      careerListings: 'Listings are created by authorized staff; no demo vacancy is inserted by migrations.',
      demoPeopleAndActivity: 'No demo customers, workers, bookings, applications, or staff accounts are inserted.',
    },
    conflicts,
    backupReadiness: { requiredForApply: true, manifestProvided: Boolean(backupArgument), verified: false },
  };
}

async function verifyBackupManifest(databaseName) {
  const manifestPath = resolve(backupArgument.split('=', 2)[1]);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.database !== databaseName || manifest.targetFingerprint !== targetFingerprint || JSON.stringify(manifest.railwayContext) !== JSON.stringify(expectedRailwayContext) || manifest.format !== 'custom' || !manifest.sha256 || !manifest.file || basename(manifest.file) !== manifest.file || !manifest.createdAt || manifest.verified !== 'pg_restore --list succeeded') {
    throw new Error('Backup manifest does not identify a valid custom-format backup for this database.');
  }
  const age = Date.now() - Date.parse(manifest.createdAt);
  if (!Number.isFinite(age) || age < 0 || age > 24 * 60 * 60 * 1000) throw new Error('Backup must be less than 24 hours old.');
  const backupPath = resolve(dirname(manifestPath), manifest.file);
  const digest = createHash('sha256').update(await readFile(backupPath)).digest('hex');
  if (digest.toLowerCase() !== String(manifest.sha256).toLowerCase()) throw new Error('Backup SHA-256 does not match the manifest.');
  const listing = spawnSync('pg_restore', ['--list', backupPath], { encoding: 'utf8', windowsHide: true });
  if (listing.status !== 0) throw new Error('pg_restore could not read the backup; install a compatible PostgreSQL client.');
  return { verified: true, ageMinutes: Math.floor(age / 60000), sha256: digest, backupPath };
}

try {
  const preflightClient = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  await preflightClient.connect();
  await preflightClient.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  let report;
  try {
    report = await inspectDatabase(preflightClient);
    await preflightClient.query('ROLLBACK');
  } catch (error) {
    await preflightClient.query('ROLLBACK');
    throw error;
  } finally {
    await preflightClient.end();
  }
  if (apply && report.identity.database !== expectedDatabaseArgument.split('=', 2)[1]) throw new Error('Connected database name does not match --expect-database.');
  if (apply) {
    if (process.env.RAILWAY_PROJECT_NAME !== 'brave-endurance' || process.env.RAILWAY_ENVIRONMENT_NAME !== 'production' || process.env.RAILWAY_SERVICE_NAME !== 'merakihomes') throw new Error('Run this command in Railway project brave-endurance, environment production, service merakihomes.');
    report.backupReadiness = await verifyBackupManifest(report.identity.database);
  }
  report.mode = apply ? 'apply' : 'dry-run';
  console.log(JSON.stringify(report, null, 2));
  if (report.migrationDrift) throw new Error('Migration history is not a contiguous, recognized prefix through 024; no changes were made.');
  if (report.unexpectedSchemaDrift.tables.length || report.unexpectedSchemaDrift.columns.length) throw new Error('Unexpected schema drift was detected; no changes were made.');
  if (report.conflicts.length) throw new Error('Existing catalogue records differ from the canonical definitions; preserve and review them before initialization.');
  if (report.proposedFinalActiveServices !== 8 || report.proposedFinalActiveCategories !== 4) throw new Error('The existing catalogue prevents the expected final count of eight active services and four active categories; review before initialization.');
  if (report.serviceSkillOrphans > 0) throw new Error('Existing service-skill rows have orphan references; no writes were made.');
  if (!apply) process.exitCode = 0;
  else {
    if (report.pendingMigrations.length) throw new Error('Pending migrations remain. Apply and verify them with the separate production migration command before catalogue initialization.');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('meraki-production-initialization',0))");
      const postMigrationColumns = new Set((await client.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'")).rows.map((row) => `${row.table_name}.${row.column_name}`));
      const stillMissing = Object.entries({
        service_categories:['id','name','description','image','display_order','is_active'],
        services:['id','name','description','pricing_type','base_price','currency','unit','estimated_duration_minutes','image','is_active','category_id','display_order','name_am','description_am'],
        skills:['id','code','name','description'],
        service_skill_requirements:['service_id','skill_id','is_mandatory'],
      }).flatMap(([table,names]) => names.filter((name) => !postMigrationColumns.has(`${table}.${name}`)).map((name) => `${table}.${name}`));
      if (stillMissing.length) throw new Error(`Required post-migration schema is missing: ${stillMissing.join(', ')}.`);
      for (const row of categories) {
        await client.query(`INSERT INTO service_categories(id,name,description,image,display_order,is_active) VALUES($1,$2,$3,$4,$5,TRUE) ON CONFLICT(id) DO NOTHING`, [row.id,row.name,row.description,row.image,row.displayOrder]);
      }
      for (const row of services) {
        await client.query(`INSERT INTO services(id,name,description,pricing_type,base_price,currency,unit,estimated_duration_minutes,image,is_active,category_id,display_order,name_am,description_am) SELECT $1,$2,$3,'quotation',$4,$5,'after scope review',$6,$7,TRUE,$8,$9,'','' WHERE EXISTS(SELECT 1 FROM service_categories WHERE id=$8) ON CONFLICT(id) DO NOTHING`, [row.id,row.name,row.description,row.price,row.currency,row.duration,row.image,row.category,row.order]);
      }
      for (const [code,name,description,serviceId] of skills) {
        await client.query('INSERT INTO skills(code,name,description) VALUES($1,$2,$3) ON CONFLICT(code) DO NOTHING', [code,name,description]);
        await client.query('INSERT INTO service_skill_requirements(service_id,skill_id,is_mandatory) SELECT $1,id,TRUE FROM skills WHERE code=$2 AND EXISTS(SELECT 1 FROM services WHERE id=$1) ON CONFLICT(service_id,skill_id) DO NOTHING', [serviceId,code]);
      }
      const activeServices = Number((await client.query('SELECT count(*)::int AS n FROM services WHERE is_active=TRUE')).rows[0].n);
      const activeCategories = Number((await client.query('SELECT count(*)::int AS n FROM service_categories WHERE is_active=TRUE')).rows[0].n);
      if (activeServices !== 8 || activeCategories !== 4) throw new Error(`Expected 8 active services and 4 active categories; found ${activeServices} and ${activeCategories}.`);
      await client.query('COMMIT');
      console.log(JSON.stringify({ result: 'catalogue-initialized', activeServices, activeCategories, promotions: 'preserved', faqs: 'not seeded pending content approval' }, null, 2));
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
} catch (error) {
  console.error(`Production initializer ${apply ? 'failed' : 'dry-run failed'}: ${scrub(error)}`);
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => {});
}
