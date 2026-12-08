import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool } from './index.mjs';

const bootstrap = process.argv.includes('--bootstrap');
const name = process.env[bootstrap ? 'BOOTSTRAP_STAFF_NAME' : 'STAFF_NAME'];
const email = process.env[bootstrap ? 'BOOTSTRAP_STAFF_EMAIL' : 'STAFF_EMAIL'];
const password = process.env[bootstrap ? 'BOOTSTRAP_STAFF_PASSWORD' : 'STAFF_PASSWORD'];
const role = bootstrap ? 'admin' : process.env.STAFF_ROLE || 'operations';
if (!name || !email || !password || (bootstrap ? role !== 'admin' : role !== 'operations') || password.length < 14) {
  console.error(
    bootstrap
      ? 'Set BOOTSTRAP_STAFF_NAME, BOOTSTRAP_STAFF_EMAIL and BOOTSTRAP_STAFF_PASSWORD (14+ characters) in .env.'
      : 'Set STAFF_NAME, STAFF_EMAIL, STAFF_PASSWORD (14+ characters), and STAFF_ROLE (admin or operations) in the environment.',
  );
  process.exit(1);
}
const pool = createPool();
const here = dirname(fileURLToPath(import.meta.url));
const requiredAdminPermissions = [
  'services.manage', 'staff.manage', 'bookings.manage', 'customers.read',
  'customers.manage', 'workers.manage', 'assignments.manage', 'contacts.manage',
  'services.read', 'bookings.read', 'bookings.cancel', 'contacts.read', 'workers.read',
  'payments.read', 'promotions.manage', 'careers.manage', 'faqs.manage', 'reviews.manage', 'audit.read',
];
try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (bootstrap) {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('meraki-first-admin-bootstrap'))");
      const expected = (await readdir(resolve(here, 'migrations')))
        .filter((file) => /^\d+_[\w-]+\.sql$/.test(file))
        .map((file) => file.split('_')[0])
        .sort();
      const ledger = (await client.query('SELECT version FROM schema_migrations ORDER BY version')).rows.map((row) => row.version);
      if (JSON.stringify(ledger) !== JSON.stringify(expected)) {
        throw new Error('Migrations are not current. Apply and verify migrations before administrator bootstrap.');
      }
      const missingPermissions = (await client.query(
        `SELECT required.permission_id FROM unnest($1::text[]) AS required(permission_id)
         LEFT JOIN permissions p ON p.id=required.permission_id
         LEFT JOIN staff_role_permissions rp ON rp.permission_id=p.id AND rp.role_id='admin'
         WHERE p.id IS NULL OR rp.permission_id IS NULL ORDER BY required.permission_id`,
        [requiredAdminPermissions],
      )).rows.map((row) => row.permission_id);
      if (missingPermissions.length) throw new Error(`Administrator permissions are missing: ${missingPermissions.join(', ')}.`);
      if ((await client.query("SELECT 1 FROM staff_users WHERE role_id='admin' LIMIT 1")).rowCount) {
        throw new Error('An administrator account already exists; bootstrap only creates the first administrator.');
      }
    }
    const salt = randomBytes(16);
    const hash = `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
    await client.query(
      'INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES($1,lower($2),$3,$4)',
      [name.trim(), email.trim(), hash, role],
    );
    await client.query('COMMIT');
    console.log(`Created ${role} staff account.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} catch (error) {
  console.error(`Staff account was not created: ${String(error.message || error).replace(/(postgres(?:ql)?:\/\/)[^\s]+/gi, '$1[redacted]')}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
