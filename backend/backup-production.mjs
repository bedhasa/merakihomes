import 'dotenv/config';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import pg from 'pg';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const outputDir = resolve(process.argv.find((arg) => arg.startsWith('--output='))?.split('=', 2)[1] || 'backups');
const url = new URL(process.env.DATABASE_URL);
const targetFingerprint = createHash('sha256').update(`${url.hostname.toLowerCase()}:${url.port || '5432'}`).digest('hex');
const { Client } = pg;
const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
const run = (command, args, env) => spawnSync(command, args, { encoding: 'utf8', env, windowsHide: true });
const digestFile = (path) => new Promise((resolveDigest, reject) => {
  const hash = createHash('sha256');
  createReadStream(path).on('data', (chunk) => hash.update(chunk)).on('error', reject).on('end', () => resolveDigest(hash.digest('hex')));
});
function assertRailwayTarget() {
  const expected = { RAILWAY_PROJECT_NAME:'brave-endurance', RAILWAY_ENVIRONMENT_NAME:'production', RAILWAY_SERVICE_NAME:'merakihomes' };
  for (const [name,value] of Object.entries(expected)) if (process.env[name] !== value) {
    throw new Error(`Backup must run in the expected Railway context (${name} mismatch).`);
  }
  return { project:expected.RAILWAY_PROJECT_NAME, environment:expected.RAILWAY_ENVIRONMENT_NAME, service:expected.RAILWAY_SERVICE_NAME };
}

try {
  const railwayContext = assertRailwayTarget();
  const versionResult = run('pg_dump', ['--version']);
  const match = `${versionResult.stdout || ''}${versionResult.stderr || ''}`.match(/pg_dump \(PostgreSQL\) (\d+)/);
  const restoreVersion = run('pg_restore', ['--version']);
  const restoreMatch = `${restoreVersion.stdout || ''}${restoreVersion.stderr || ''}`.match(/pg_restore \(PostgreSQL\) (\d+)/);
  if (versionResult.status !== 0 || !match || Number(match[1]) < 18 || restoreVersion.status !== 0 || !restoreMatch || Number(restoreMatch[1]) < 18) {
    throw new Error('A PostgreSQL 18 or newer pg_dump and pg_restore client is required. No backup was created.');
  }
  await client.connect();
  const identity = (await client.query('SELECT current_database() AS database')).rows[0];
  await mkdir(outputDir, { recursive: true });
  const stamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
  const backupName = `meraki-production-${stamp}-${randomUUID()}.dump`;
  const backupPath = join(outputDir, backupName);
  const env = {
    ...process.env,
    PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: url.searchParams.get('sslmode') || 'require',
  };
  const backup = run('pg_dump', [
    '--format=custom', '--no-owner', '--no-acl', '--host', url.hostname,
    '--port', url.port || '5432', '--username', decodeURIComponent(url.username),
    '--dbname', decodeURIComponent(url.pathname.slice(1)), '--file', backupPath,
  ], env);
  if (backup.status !== 0) throw new Error('pg_dump failed; no database changes were made.');
  const listed = run('pg_restore', ['--list', backupPath], env);
  if (listed.status !== 0) throw new Error('pg_restore could not inspect the dump; do not use this backup.');
  const manifest = {
    database: identity.database,
    targetFingerprint,
    railwayContext,
    format: 'custom',
    createdAt: new Date().toISOString(),
    file: backupName,
    sha256: await digestFile(backupPath),
    verified: 'pg_restore --list succeeded',
    pgDumpMajor: Number(match[1]),
  };
  const manifestPath = backupPath.replace(/\.dump$/, '.manifest.json');
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  console.log(JSON.stringify({ result: 'backup-created-and-readable', database: identity.database, backup: backupPath, manifest: manifestPath, sha256: manifest.sha256 }, null, 2));
} catch (error) {
  const message = String(error?.message || error).replace(/(postgres(?:ql)?:\/\/)[^\s]+/gi, '$1[redacted]');
  console.error(`Production backup failed: ${message}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
