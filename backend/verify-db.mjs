import 'dotenv/config';
import { createPool } from './index.mjs';
import { access, readdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const quote = (value) => '"' + String(value).replaceAll('"','""') + '"';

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
      'SELECT id,name,description,pricing_type,estimated_duration_minutes,image,category_id FROM services WHERE is_active=TRUE ORDER BY id',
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
  const arrayViolations=Number((await pool.query("SELECT count(*)::int AS count FROM service_skill_requirements r LEFT JOIN skills k ON k.id=r.skill_id WHERE k.id IS NULL")).rows[0].count);
  const careerDemoListings=(await pool.query("SELECT slug,status FROM career_jobs WHERE slug LIKE 'demo-%' ORDER BY slug")).rows;
  const publishedCareers=Number((await pool.query("SELECT count(*)::int AS count FROM career_jobs WHERE status='open' AND slug NOT LIKE 'demo-%'")).rows[0].count);
  const openDemoCareers=Number((await pool.query("SELECT count(*)::int AS count FROM career_jobs WHERE slug LIKE 'demo-%' AND status='open'")).rows[0].count);
  const categories = (
    await pool.query('SELECT id,name FROM service_categories WHERE is_active=TRUE ORDER BY display_order,id')
  ).rows;
  const expectedMigrations = (await readdir(resolve(here, 'migrations')))
    .filter((f) => /^\d+_[\w-]+\.sql$/.test(f))
    .map((f) => f.split('_')[0])
    .sort();
  const tables = (
    await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema=current_schema() AND table_type='BASE TABLE'",
    )
  ).rows.map((r) => r.table_name);
  const requiredTables = [
    'customers',
    'customer_contacts',
    'customer_addresses',
    'staff_users',
    'workers',
    'bookings',
    'booking_items',
    'payments',
    'services',
    'service_packages',
    'service_categories',
    'career_jobs',
    'career_applications',
    'file_attachments',
    'worker_documents',
    'faqs',
  ];
  const missingTables = requiredTables.filter((t) => !tables.includes(t));
  const faqCount = tables.includes('faqs') ? Number((await pool.query('SELECT count(*)::int AS count FROM faqs WHERE is_active=TRUE')).rows[0].count) : 0;
  const rolePermissions = tables.includes('staff_role_permissions') ? (await pool.query("SELECT permission_id FROM staff_role_permissions WHERE role_id='admin' ORDER BY permission_id")).rows.map((row)=>row.permission_id) : [];
  const missingAdminPermissions = tables.includes('permissions') && tables.includes('staff_role_permissions') ? (await pool.query("SELECT p.id FROM permissions p LEFT JOIN staff_role_permissions rp ON rp.permission_id=p.id AND rp.role_id='admin' WHERE rp.permission_id IS NULL ORDER BY p.id")).rows.map((row)=>row.id) : [];
  const staffRoleIds = tables.includes('staff_roles') ? (await pool.query('SELECT id FROM staff_roles ORDER BY id')).rows.map((row)=>row.id) : [];
  const missingCoreRoles = ['admin','operations'].filter((role)=>!staffRoleIds.includes(role));
  const customerCount = tables.includes('customers') ? Number((await pool.query('SELECT count(*)::int AS count FROM customers')).rows[0].count) : 0;
  const promotions = tables.includes('home_promotions') ? (await pool.query('SELECT id,title,body,code,image_url,mobile_image_url,display_order,is_active FROM home_promotions ORDER BY id')).rows : [];
  const invalidServiceCategories = Number((await pool.query('SELECT count(*)::int AS count FROM services s LEFT JOIN service_categories c ON c.id=s.category_id WHERE s.is_active=TRUE AND (c.id IS NULL OR c.is_active=FALSE)')).rows[0].count);
  const requiredColumns = {
    customers: ['id', 'full_name', 'account_status'],
    customer_auth: ['customer_id', 'email', 'password_hash'],
    workers: ['id', 'worker_code', 'is_demo', 'fayda_number_hash'],
    services: ['id', 'category_id', 'is_active', 'image'],
    service_categories: ['id', 'name', 'is_active'],
    service_packages: ['id', 'service_id', 'is_active'],
    bookings: ['id', 'customer_id', 'service_id', 'package_id', 'status'],
    booking_items: ['id', 'booking_id', 'service_id', 'package_id'],
    payments: ['id', 'booking_id', 'status', 'is_simulated'],
    file_attachments: ['id', 'storage_key', 'visibility'],
    worker_documents: ['id', 'worker_id', 'file_id', 'review_status'],
    career_jobs: ['id', 'slug', 'status'],
    career_applications: ['id', 'job_id', 'status'],
    faqs: ['id','question','answer','question_am','answer_am','is_active','display_order'],
  };
  const columnRows = (
    await pool.query(
      'SELECT table_name,column_name FROM information_schema.columns WHERE table_schema=current_schema()',
    )
  ).rows;
  const actualColumns = new Map();
  for (const row of columnRows) {
    if (!actualColumns.has(row.table_name)) actualColumns.set(row.table_name, new Set());
    actualColumns.get(row.table_name).add(row.column_name);
  }
  const missingColumns = Object.fromEntries(
    Object.entries(requiredColumns)
      .map(([table, columns]) => [table, columns.filter((column) => !actualColumns.get(table)?.has(column))])
      .filter(([, columns]) => columns.length),
  );
  const requiredIndexes = [
    'idx_customer_contact_lookup',
    'idx_bookings_status_created',
    'idx_bookings_customer',
    'idx_booking_items_booking_status',
    'idx_payments_booking_created',
    'idx_services_category',
    'idx_career_jobs_public',
    'idx_career_applications_job',
    'idx_faqs_public',
  ];
  const existingIndexes = (
    await pool.query('SELECT indexname FROM pg_indexes WHERE schemaname=current_schema()')
  ).rows.map((r) => r.indexname);
  const missingIndexes = requiredIndexes.filter((i) => !existingIndexes.includes(i));
  const unvalidatedForeignKeys = Number(
    (
      await pool.query(
        "SELECT count(*)::int AS count FROM pg_constraint WHERE contype='f' AND connamespace=current_schema()::regnamespace AND NOT convalidated",
      )
    ).rows[0].count,
  );
  const uploadDir = resolve(process.env.UPLOAD_DIR || resolve(here, 'uploads'));
  const privateDir = resolve(process.env.PRIVATE_UPLOAD_DIR || resolve(here, 'private-uploads'));
  let uploadDirectory = { path: uploadDir, exists: false, writable: false };
  let privateUploadDirectory = { path: privateDir, exists: false, writable: false };
  try {
    await access(uploadDir, constants.W_OK);
    await readdir(uploadDir);
    uploadDirectory.exists = true;
    uploadDirectory.writable = true;
  } catch (e) {
    uploadDirectory.error = e.code || 'unavailable';
  }
  try { await access(privateDir,constants.W_OK); await readdir(privateDir); privateUploadDirectory.exists=true; privateUploadDirectory.writable=true; } catch(e) { privateUploadDirectory.error=e.code||'unavailable'; }
  const uploadRefs = [];
  for (const [table, columns] of Object.entries({services:['image'],service_categories:['image'],service_packages:['image'],home_promotions:['image_url','mobile_image_url']})) {
    if (!tables.includes(table)) continue;
    const available=(await pool.query('SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1',[table])).rows.map((row)=>row.column_name);
    for (const column of columns) if (available.includes(column)) uploadRefs.push(...(await pool.query(`SELECT id,$1 AS source,${quote(column)} AS image FROM ${quote(table)} WHERE ${quote(column)} LIKE '/api/uploads/%'`,[`${table}.${column}`])).rows);
  }
  const missingUploadFiles = uploadRefs
    .filter((r) => !/^\/api\/uploads\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(r.image))
    .map((r) => ({ id: r.id, source: r.source, image: r.image }));
  for (const row of uploadRefs) {
    const m = row.image.match(/^\/api\/uploads\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/i);
    if (m) {
      try {
        await access(resolve(uploadDir, m[1]));
      } catch {
        missingUploadFiles.push({ id: row.id, source: row.source, image: row.image });
      }
    }
  }
  const result = {
    ...identity,
    postgres: identity.version,
    version: undefined,
    migrations,
    migrationLedgerCurrent: JSON.stringify(migrations) === JSON.stringify(expectedMigrations),
    expectedMigrations,
    missingTables,
    missingColumns,
    missingIndexes,
    unvalidatedForeignKeys,
    activeServiceCount: services.length,
    activeServiceIds: services.map((s) => s.id),
    inactiveHistoricalServiceCount: (
      await pool.query('SELECT count(*)::int AS count FROM services WHERE is_active=FALSE')
    ).rows[0].count,
    foreignKeys: integrity.foreign_keys,
    checkConstraints: integrity.check_constraints,
    serviceSkillOrphans: arrayViolations,
    careerDemoListings,
    publishedGenuineCareerListings: publishedCareers,
    openDemoCareerCount: openDemoCareers,
    indexes,
    activeCategories: categories,
    staffRoleIds,
    missingCoreRoles,
    missingAdminPermissions,
    preservedCustomerCount: customerCount,
    promotionRecords: promotions,
    invalidServiceCategoryMappings: invalidServiceCategories,
    publishedFaqCount: faqCount,
    adminHasFaqPermission: rolePermissions.includes('faqs.manage'),
    categoryServiceMapping: services.map((s) => ({ id: s.id, categoryId: s.category_id })),
    uploadDirectory,
    privateUploadDirectory,
    uploadReferences: uploadRefs.length,
    missingUploadFiles,
  };
  console.log(JSON.stringify(result, null, 2));
  if (missingTables.length) throw new Error(`Required tables are missing: ${missingTables.join(', ')}`);
  if (Object.keys(missingColumns).length)
    throw new Error(`Required columns are missing: ${JSON.stringify(missingColumns)}`);
  if (missingIndexes.length) throw new Error(`Required indexes are missing: ${missingIndexes.join(', ')}`);
  if (unvalidatedForeignKeys)
    throw new Error(`${unvalidatedForeignKeys} foreign key constraints are not validated.`);
  if (arrayViolations) throw new Error('Service skill references are invalid.');
  if (invalidServiceCategories) throw new Error('One or more active services refer to missing or inactive categories.');
  if (openDemoCareers) throw new Error('Demo career listings must not be publicly open.');
  if (missingCoreRoles.length) throw new Error(`Required migration-defined staff roles are missing: ${missingCoreRoles.join(', ')}.`);
  if (missingAdminPermissions.length) throw new Error(`Administrator permission mappings are missing: ${missingAdminPermissions.join(', ')}.`);
  if (JSON.stringify(migrations) !== JSON.stringify(expectedMigrations))
    throw new Error('The migration ledger does not match the migrations shipped with this application.');
  if (categories.length !== 4 || services.length !== 8)
    throw new Error(
      `Expected 4 active categories and 8 active services; found ${categories.length} categories and ${services.length} services.`,
    );
  if (categories.map((c) => c.name).join('|') !== 'Cleaning|Home & Garden|Family Care|Cooking')
    throw new Error('Active service category names or order differ from the production catalogue.');
  if (integrity.foreign_keys < 1 || integrity.check_constraints < 1 || indexes < 1)
    throw new Error('Database constraints or indexes are missing.');
  if (!rolePermissions.includes('faqs.manage')) throw new Error('The admin FAQ management permission is missing.');
  if (!uploadDirectory.writable || !privateUploadDirectory.writable) throw new Error('Public or private upload directory is not accessible and writable.');
} catch (error) {
  console.error(`Database verification failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
