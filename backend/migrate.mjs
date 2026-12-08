import 'dotenv/config';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { createPool, migrate } from './index.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const expectedDatabaseArg = args.find((arg) => arg.startsWith('--expect-database='));
const manifestArg = args.find((arg) => arg.startsWith('--backup-manifest='));
if (args.some((arg) => arg !== '--apply' && !arg.startsWith('--expect-database=') && !arg.startsWith('--backup-manifest='))) {
  throw new Error('Supported options: --apply --expect-database=<name> --backup-manifest=<path>. Default is read-only dry-run.');
}
if (apply !== Boolean(expectedDatabaseArg && manifestArg)) throw new Error('Apply requires --expect-database and a verified --backup-manifest.');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

const { Client } = pg;
const versions = (await readdir(new URL('./migrations/', import.meta.url)))
  .filter((file) => /^\d+_[\w-]+\.sql$/.test(file))
  .sort((a,b) => Number(a.split('_')[0])-Number(b.split('_')[0]))
  .map((file) => file.split('_')[0]);
if(JSON.stringify(versions)!==JSON.stringify(versions.map((_,index)=>String(index+1).padStart(3,'0')))) throw new Error('Migration files contain a numeric gap or duplicate.');
const scrub = (error) => String(error?.message || error).replace(/(postgres(?:ql)?:\/\/)[^\s]+/gi, '$1[redacted]');
const pool = createPool();
const targetUrl=new URL(process.env.DATABASE_URL);
const targetFingerprint=createHash('sha256').update(`${targetUrl.hostname.toLowerCase()}:${targetUrl.port||'5432'}`).digest('hex');
const expectedRailwayContext={project:'brave-endurance',environment:'production',service:'merakihomes'};

async function digestFile(path) {
  return new Promise((resolveDigest,reject) => {
    const hash=createHash('sha256');
    createReadStream(path).on('data',(chunk)=>hash.update(chunk)).on('error',reject).on('end',()=>resolveDigest(hash.digest('hex')));
  });
}

async function checkBackup(database) {
  const manifestPath=resolve(manifestArg.split('=',2)[1]);
  const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
  if(manifest.database!==database||manifest.targetFingerprint!==targetFingerprint||JSON.stringify(manifest.railwayContext)!==JSON.stringify(expectedRailwayContext)||manifest.format!=='custom'||manifest.verified!=='pg_restore --list succeeded'||!manifest.file||basename(manifest.file)!==manifest.file||!manifest.sha256) throw new Error('Backup manifest does not match this production database endpoint or is incomplete.');
  const age=Date.now()-Date.parse(manifest.createdAt);
  if(!Number.isFinite(age)||age<0||age>24*60*60*1000) throw new Error('Backup must be less than 24 hours old.');
  const path=resolve(dirname(manifestPath),manifest.file);
  if((await digestFile(path)).toLowerCase()!==String(manifest.sha256).toLowerCase()) throw new Error('Backup SHA-256 does not match the manifest.');
  const result=spawnSync('pg_restore',['--list',path],{encoding:'utf8',windowsHide:true});
  if(result.status!==0) throw new Error('pg_restore cannot read this backup; no migrations were applied.');
  return {verified:true,ageMinutes:Math.floor(age/60000)};
}

try {
  const client=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
  await client.connect();
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  let report;
  try {
    const identity=(await client.query('SELECT current_database() AS database,current_user AS role')).rows[0];
    const ledgerPresent=(await client.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL AS present")).rows[0].present;
    const applied=ledgerPresent?(await client.query('SELECT version FROM schema_migrations ORDER BY version')).rows.map((row)=>row.version):[];
    const validPrefix=applied.length>=versions.indexOf('024')+1&&applied.every((version,index)=>version===versions[index]);
    const pending=versions.filter((version)=>!applied.includes(version));
    const files=await readdir(new URL('./migrations/',import.meta.url));
    const tables=new Set((await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")).rows.map((row)=>row.table_name));
    const requiredTables=['services','service_packages','skills','service_skill_requirements','home_promotions','staff_roles','permissions','staff_role_permissions'];
    const missingTables=requiredTables.filter((table)=>!tables.has(table));
    const columnRows=(await client.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'")).rows;
    const columns=new Set(columnRows.map((row)=>`${row.table_name}.${row.column_name}`));
    const baseColumns={services:['id','name','pricing_type','base_price','currency','image','is_active'],service_packages:['id','service_id','name','base_price','currency','is_active'],skills:['id','code','name'],service_skill_requirements:['service_id','skill_id'],home_promotions:['id','title','is_active'],staff_roles:['id','name'],permissions:['id','description'],staff_role_permissions:['role_id','permission_id']};
    const missingColumns=Object.entries(baseColumns).flatMap(([table,names])=>names.filter((name)=>!columns.has(`${table}.${name}`)).map((name)=>`${table}.${name}`));
    report={mode:apply?'apply':'dry-run',identity,migrationVersions:applied,pendingMigrations:pending.map((version)=>files.find((file)=>file.startsWith(`${version}_`))),validHistory:validPrefix,missingTables,missingColumns,backupReadiness:{requiredForApply:true,verified:false}};
    await client.query('ROLLBACK');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{await client.end();}
  if(apply&&report.identity.database!==expectedDatabaseArg.split('=',2)[1]) throw new Error('Connected database name does not match --expect-database.');
  if(apply) {
    if(process.env.RAILWAY_PROJECT_NAME!=='brave-endurance'||process.env.RAILWAY_ENVIRONMENT_NAME!=='production'||process.env.RAILWAY_SERVICE_NAME!=='merakihomes') throw new Error('Run this command in Railway project brave-endurance, environment production, service merakihomes.');
    report.backupReadiness=await checkBackup(report.identity.database);
  }
  console.log(JSON.stringify(report,null,2));
  if(!report.validHistory) throw new Error('Migration ledger must be a complete recognized prefix through 024; refused to run unknown, gapped, or pre-024 history.');
  if(report.missingTables.length||report.missingColumns.length) throw new Error('Pre-migration schema drift was detected; no migrations were applied.');
  if(!apply) process.exitCode=0;
  else {
    await migrate(pool);
    const final=(await pool.query('SELECT version FROM schema_migrations ORDER BY version')).rows.map((row)=>row.version);
    if(JSON.stringify(final)!==JSON.stringify(versions)) throw new Error('Migration runner completed but the ledger does not match all shipped migrations.');
    console.log(JSON.stringify({result:'migrations-current',migrationVersions:final},null,2));
  }
}catch(error){console.error(`Database migration ${apply?'failed':'preflight failed'}: ${scrub(error)}`);process.exitCode=1;}
finally{await pool.end().catch(()=>{});}
