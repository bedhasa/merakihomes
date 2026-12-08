# Production database preparation

This repository's production database tools are manual and separate from application startup. The Railway service starts the API but does not run migrations, seeders, catalogue initialization, or staff creation. **Do not run the demo seeder in production.** These commands are documented for a later, separately authorized production operation; they were not run as part of code preparation.

## Approved initial content

- Migrations 025–031 add/repair category schema, receipts, careers, FAQs, and package media/features. The normal migration runner applies each pending file in numeric order, one transaction per migration, under a PostgreSQL advisory lock.
- Migration 026 inserts canonical categories only when absent. It does not replace customized category data and only remaps known services attached to migration 025's `legacy` fallback.
- Migration 028 creates careers schema and permissions but no job postings. Migration 031 safely demotes known demo slugs left by earlier copies; it does not delete jobs and succeeds when those rows are absent.
- The initializer inserts only missing canonical categories, eight services, missing required skills, and missing service-skill links. Existing records are preserved. Conflicting category/service definitions are reported and stop apply; customized existing skill names/descriptions are kept.
- Existing customer, worker, booking, payment, promotion, and package content is never seeded, deleted, or overwritten by initialization. The three current promotions are left exactly as found.
- FAQs are not seeded automatically. The current locale copy contains unverified claims about screening, training, service guarantees, coverage, and response times; publish approved wording through Management after business review.
- No packages, service questions, fake staff, demo people, applications, or demo career listings are initialized. The migrations contain no approved production package/question definitions.
- Current source catalogue prices/currencies, including ETB and USD values, remain unchanged. The initializer does not update existing service definitions.

## Required environment

Provide `DATABASE_URL` to the backend process through Railway's protected variable configuration or a secure local shell. `NODE_ENV=production`, `SESSION_SECRET`, `FIELD_ENCRYPTION_KEY`, and `FIELD_HASH_KEY` are required by the running application. `UPLOAD_DIR=/data/uploads` and `PRIVATE_UPLOAD_DIR=/data/private-uploads` require a Railway volume mounted at `/data`. Optional integrations include Chapa, email, Gemini, Geoapify, and Firebase credentials; keep them only on the backend service. Never put secrets in commands, source files, reports, or shell history.

The production target expected below is database `railway` in Railway project `brave-endurance`, environment `production`, backend service `merakihomes`. Before any later execution, verify the Railway CLI is linked to that exact project/environment/service and that `DATABASE_URL` points to the new PostgreSQL service. The tools also require `--expect-database=railway` and bind the backup manifest to a SHA-256 fingerprint of the database endpoint; the endpoint itself is never reported.

## Read-only preflight, backup, migration, initialization

Run from the repository root linked to the `brave-endurance` Railway project with `production` selected. The commands below inject the `merakihomes` service environment, including its `DATABASE_URL` and Railway identity variables. The tools refuse apply/backup if Railway does not identify the expected project, environment, and service. Default migration and initialization commands are read-only dry-runs.

1. Review migration preflight. It reports the database name/role, applied and pending versions, invalid history, missing baseline schema, and backup readiness:

   ```sh
   railway run --project brave-endurance --environment production --service merakihomes npm run db:migrate:production
   ```

   It refuses to proceed if the ledger is missing, gapped, unknown, or earlier than 024. This guard is important because migration 023 truncates the legacy catalogue and related booking data. A production database with 001–024 already recorded will never rerun 023.

2. Create a **fresh** custom-format backup using PostgreSQL 18+ client tools. The tool checks the client version, runs `pg_dump`, verifies the dump can be listed by `pg_restore`, and writes a SHA-256 manifest. The backup and manifest are private operational data:

   ```sh
   railway run --project brave-endurance --environment production --service merakihomes npm run db:backup:production -- --output=backups
   ```

   Independently copy both files off the execution machine and verify the copied dump's SHA-256 against the manifest (PowerShell: `Get-FileHash -Algorithm SHA256 <dump-file>`; macOS/Linux: `sha256sum <dump-file>`). Keep the fresh backup in a recoverable location. If a compatible PostgreSQL 18 client is unavailable, stop and use Railway's supported backup/snapshot process plus a verified custom-format export; do not bypass the backup gate.

3. After reviewing the dry-run, apply pending migrations with the same fresh backup manifest. The command rechecks its age (24 hours maximum), endpoint fingerprint, database name, checksum, and `pg_restore --list` readability before it calls the shared migration runner:

   ```sh
   railway run --project brave-endurance --environment production --service merakihomes npm run db:migrate:production -- --apply --expect-database=railway --backup-manifest=backups/<fresh-manifest>.manifest.json
   ```

   Each migration and ledger row commits atomically. A failing migration rolls back its DDL/data changes and is not recorded. Earlier successful migrations remain recorded; repair the reported issue, take a new backup, rerun preflight, and continue from the next pending version.

4. Review the initializer dry-run after migrations. It reports current records, proposed inserts, preserved business data, conflicts, and anything excluded from initialization:

   ```sh
   railway run --project brave-endurance --environment production --service merakihomes npm run db:init:production
   ```

   Resolve any reported conflict rather than editing or deleting existing production rows. When the report is clean, apply with the same fresh backup manifest:

   ```sh
   railway run --project brave-endurance --environment production --service merakihomes npm run db:init:production -- --apply --expect-database=railway --backup-manifest=backups/<fresh-manifest>.manifest.json
   ```

   It will not run if migrations remain pending or the post-migration schema is incomplete. Data inserts use stable keys and `ON CONFLICT DO NOTHING`; the catalogue transaction rolls back on any constraint/verification failure. The migration and catalogue steps are separate commands and both require the backup gate.

5. Verify the database and storage, then compare production counts/reports with the saved preflight and backup evidence:

   ```sh
   railway run --project brave-endurance --environment production --service merakihomes npm run db:verify
   ```

   `db:verify` checks the migration ledger, required schema/indexes/FKs, four active categories, eight active services and their category links, service-skill references, core roles and admin permissions, no open demo vacancies, and writable public/private upload directories. It reports customer and promotion records for before/after review.

## First administrator

Bootstrap is a separate command, after migrations and data verification. In a secure shell provide `BOOTSTRAP_STAFF_NAME`, `BOOTSTRAP_STAFF_EMAIL`, and a unique `BOOTSTRAP_STAFF_PASSWORD` of at least 14 characters without placing its value in shell history. Then run:

```sh
railway run --project brave-endurance --environment production --service merakihomes npm run staff:bootstrap
```

Bootstrap uses the application's scrypt format, verifies all migration-defined administrator permissions, serializes concurrent bootstrap attempts, and refuses if any admin account already exists. It does not run migrations, create a public registration route, or print the password/hash. Remove temporary environment variables after use. `staff:create` can create Operations accounts only; it cannot create another administrator.

## Recovery

Keep the original target and verified backup unchanged until the application is checked. For recovery, stop application writes and restore the dump to a **new recovery database** first; do not overwrite the production target as the initial recovery attempt. Use a PostgreSQL 18+ `pg_restore` client:

```sh
pg_restore --no-owner --no-acl --dbname="$RECOVERY_DATABASE_URL" <backup-file>
```

Verify the recovered database and required uploaded assets before directing Railway to it. If an in-place recovery is later explicitly authorized, take another fresh backup first and follow an operator-reviewed plan. Migration rollback is by restoring the pre-change full backup; there is no automatic down migration.

## Uploaded files

Public service/category/package/promotion images are stored under `UPLOAD_DIR`; local development defaults to `backend/uploads`. Production should set `UPLOAD_DIR=/data/uploads`. Public file routes are `/api/uploads/:file`. Private worker identity files use `PRIVATE_UPLOAD_DIR=/data/private-uploads` and are served only through authorized private-document endpoints. Mount the Railway volume at `/data`; copy referenced public files separately while preserving their UUID filenames. Database backups do not contain the Railway volume. Never place private worker documents in the public folder.

## Comparison and legacy restoration

`npm run db:compare:production` is the read-only comparison tool and requires `OLD_DATABASE_URL` plus the new target `DATABASE_URL`. Treat its identifiers and row reports as sensitive. The separate restore tool is not part of initialization; review the existing restoration guide and use explicit business-table selection only after schema compatibility, data provenance, dependencies, backup, and approval are established. Do not copy old catalogue definitions, promotions, packages, career listings, or demo records over the new application configuration.
