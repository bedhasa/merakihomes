# Worker Profiles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins record a full worker profile (identity with Fayda, guarantor, checks, CV, consent, private documents); clients see a public trust card when optionally choosing a worker and once a worker is assigned.

**Architecture:** New backend modules (`field-crypto.mjs`, `private-storage.mjs`, `worker-trust.mjs`, `worker-profiles.mjs`) registered from `createApp()` like `professionals.mjs`; one migration (`024_worker_profiles.sql`) extends `workers` and adds two small tables while reusing the unused `file_attachments`/`worker_documents`. Bookability is one SQL fragment applied everywhere workers reach clients. Front ends: a shared `WorkerTrustCard`, the website booking step and status views, and a rebuilt admin Workers area using `management/src/catalogue/kit.tsx`.

**Tech Stack:** Node ESM + Express + PostgreSQL (PGlite in tests, `node:test` with `--import tsx`), Node `crypto` (AES-256-GCM, HMAC-SHA256), Next.js 16 + next-intl, Vite React admin, Tailwind v4, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-05-worker-profiles-design.md`

## Global Constraints

- Work in `c:\Users\binil\Desktop\personal project\merakihomes-service-categories` on branch `feat/service-categories`. Never touch Railway or production; local dev DB only (127.0.0.1:55432).
- Some files are CRLF (`backend/index.mjs` is LF; check with `file <path>`). Preserve each file's line endings; do not use `sed -i` on CRLF files in Git Bash (it strips `\r`). Use the Edit tool or a Node script that normalises and restores.
- Never collect religion, ethnicity or marital status.
- Clients only ever see the display name: first name + father's initial ("Tigist A."). Response shapes keep `name: string`.
- Rate, service area, skills and rounded distance stay public (mobile app contract unchanged).
- Bookable ⇔ existing rules AND Fayda verified AND police clearance `approved` with `expires_at >= CURRENT_DATE` AND consent recorded.
- Fayda number: digits only after stripping spaces/dashes; accept exactly 12 or 16 digits (FIN / FAN) — *builder's call*. Stored AES-256-GCM encrypted (random 12-byte IV per value), HMAC-SHA256 hash for duplicate detection, `fayda_last4` for masked display `•••• •••• 4821`.
- Env: `FIELD_ENCRYPTION_KEY` and `FIELD_HASH_KEY` (32 bytes, base64 or 64 hex chars); `PRIVATE_UPLOAD_DIR` (default `backend/private-uploads/`, gitignored). In production missing keys throw at `createApp()`; otherwise a fixed dev key is used with one `console.warn`.
- Private uploads: JPEG, PNG, WebP, PDF; ≤ 10 MB; never under `/api/uploads`; download responses `Cache-Control: no-store` and `Content-Disposition: inline; filename="<original>"`.
- Audit rows: `worker.fayda_revealed`, `worker.document_viewed`, `worker.document_uploaded`, `worker.document_reviewed`, `worker.fayda_set`, `worker.fayda_verified`, `worker.consent_recorded`, `worker.made_bookable`, `worker.profile_updated`.
- Bio ≤ 400 chars (EN and AM, AM admin-typed, falls back to EN when empty).
- Languages are codes `am`, `om`, `ti`, `en` plus free-text `languages_other` (≤ 80 chars).
- Before a worker is assigned, a client sees only the worker they picked (`worker_selection_mode='customer_selected'`), status value stays `'preferred'` (mobile reads it), label "Requested, not yet confirmed". Meraki's `suggested_worker_id` is never shown to clients.
- No deletion/anonymisation; FKs stay `ON DELETE RESTRICT`. "Suspend" is the only removal.
- All new client copy in `shared/locales/en.json` and `am.json`, logged in `docs/i18n/amharic-review.md`. Admin portal copy is English only.
- Test command (must stay green): `npm run i18n:check && node --import tsx --test frontend/src/booking/*.test.ts shared/locales/loadMessages.test.ts shared/utils/formatters.test.ts shared/utils/catalogue.test.ts backend/*.test.mjs`; type check `npx tsc --noEmit -p .`.

## Review Focus

1. **Fayda typed with spaces or dashes** ("1234 5678 9012") must be treated as the same person as "123456789012" → duplicate detection normalises before hashing. Test in Task 3.
2. **Police clearance expiring today** is still valid; the day after it isn't → `expires_at >= CURRENT_DATE`. Test in Task 2.
3. **Document id belonging to another worker** (or a guessed id) on download/review → 404, nothing streamed, no audit row. Test in Task 4.
4. **Legacy workers with only `full_name`** ("Hana Bekele", or a single word "Hana") get display names "Hana B." and "Hana". Test in Task 2.
5. **Upload that lies about its type or size** (wrong MIME, 0 bytes, > 10 MB, PDF with JPEG header claim) → 400, no file written. Test in Task 4.

---

### Task 1: Schema, field encryption and private storage

**Files:**
- Create: `backend/migrations/024_worker_profiles.sql`
- Create: `backend/field-crypto.mjs`
- Create: `backend/private-storage.mjs`
- Modify: `.gitignore` (add `backend/private-uploads/`), `.env.example` (add the three env vars with comments)
- Test: `backend/worker-profiles-foundation.test.mjs`

**Interfaces:**
- Produces (`field-crypto.mjs`):
  - `normalizeFayda(input: string): string | null` — digits only; null unless length 12 or 16.
  - `encryptField(plain: string): string` — format `v1:<iv b64>:<tag b64>:<ciphertext b64>`.
  - `decryptField(stored: string): string` — throws on tamper.
  - `hashField(plain: string): string` — HMAC-SHA256 hex.
  - `assertFieldKeys(): void` — throws `Error('FIELD_ENCRYPTION_KEY and FIELD_HASH_KEY are required in production')` when `NODE_ENV==='production'` and either is missing.
- Produces (`private-storage.mjs`): `createPrivateStorage({ dir }: { dir: string })` → `{ save(buffer: Buffer, ext: string): string /* storageKey "<uuid><ext>" */, open(storageKey: string): import('node:fs').ReadStream | null, exists(storageKey: string): boolean }`. `open` returns null for keys not matching `/^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/` or missing files.
- Produces (migration 024), on `workers`:
  - `first_name`, `fathers_name`, `grandfathers_name`, `phone`, `address_subcity`, `address_woreda`, `address_kebele`, `address_house_number`, `education_level`, `emergency_name`, `emergency_relationship`, `emergency_phone`, `guarantor_name`, `guarantor_relationship`, `guarantor_phone`, `guarantor_address`, `languages_other`, `bio`, `bio_am` — all `TEXT NOT NULL DEFAULT ''`; `bio`/`bio_am` `CHECK (char_length(...) <= 400)`.
  - `gender TEXT CHECK (gender IN ('female','male'))`, `date_of_birth DATE`, `years_experience INT CHECK (years_experience BETWEEN 0 AND 60)`, `languages TEXT[] NOT NULL DEFAULT '{}'`, `live_arrangement TEXT CHECK (IN ('live_in','live_out','either'))`, `work_schedule TEXT CHECK (IN ('full_time','part_time','either'))`.
  - `fayda_number_encrypted TEXT`, `fayda_number_hash TEXT`, `fayda_last4 CHAR(4)`, `fayda_verified_at TIMESTAMPTZ`, `fayda_verified_by UUID REFERENCES staff_users(id) ON DELETE RESTRICT`, `consent_recorded_at TIMESTAMPTZ`, `consent_recorded_by UUID REFERENCES staff_users(id) ON DELETE RESTRICT`, `agreement_signed_on DATE`.
  - `CREATE UNIQUE INDEX workers_fayda_hash_unique ON workers(fayda_number_hash) WHERE fayda_number_hash IS NOT NULL`.
  - New tables: `worker_work_history(id uuid pk, worker_id uuid NOT NULL FK workers RESTRICT, role text NOT NULL, employer text NOT NULL DEFAULT '', started_on date, ended_on date, referee_name text NOT NULL DEFAULT '', referee_phone text NOT NULL DEFAULT '', display_order int NOT NULL DEFAULT 0, created_at timestamptz default now())`; `worker_trainings(id uuid pk, worker_id uuid NOT NULL FK workers RESTRICT, name text NOT NULL, issuer text NOT NULL DEFAULT '', year int CHECK (year BETWEEN 1950 AND 2100), document_id uuid REFERENCES worker_documents(id) ON DELETE RESTRICT, display_order int NOT NULL DEFAULT 0)`.
  - On `worker_documents`: `ADD COLUMN issued_on DATE`, `ADD COLUMN review_reason TEXT NOT NULL DEFAULT ''`, and `CHECK (document_type IN ('fayda_front','fayda_back','police_clearance','medical_certificate','guarantee_letter','broker_agreement','training_certificate'))` (add as a named constraint; table is unused so no data conflicts).

- [ ] **Step 1: Write failing tests** in `backend/worker-profiles-foundation.test.mjs`:
  - `encrypts and decrypts a Fayda number with a fresh IV each time` — `encryptField('123456789012')` twice gives different strings; both `decryptField` back to the input; flipping one ciphertext char makes `decryptField` throw.
  - `normalizes Fayda input` — `normalizeFayda('1234 5678-9012') === '123456789012'`; `normalizeFayda('1234567890123456')` is 16 digits; `normalizeFayda('12345')`, `normalizeFayda('12345678901a')` → `null`.
  - `hash is stable and key-dependent` — same input → same hash; changing `process.env.FIELD_HASH_KEY` (module reads env per call) → different hash.
  - `refuses production without keys` — with `NODE_ENV='production'` and keys unset, `assertFieldKeys()` throws; restore env after.
  - `private storage writes outside the public upload dir and rejects bad keys` — `save(Buffer.from('x'), '.pdf')` returns a key matching the regex, file exists in the temp dir; `open('../index.mjs')` and `open('nope.pdf')` → `null`.
  - `migration adds worker profile columns and Fayda uniqueness` — PGlite + `migrate(pool,{skipBtreeGist:true})`; two workers with same `fayda_number_hash` → insert throws code `23505`; `worker_documents` insert with `document_type='passport'` throws `23514`.
- [ ] **Step 2: Run** `node --import tsx --test backend/worker-profiles-foundation.test.mjs` — expect FAIL (modules missing).
- [ ] **Step 3: Implement** the two modules and migration. Keys: decode `FIELD_*` as 64-hex or base64 to 32 bytes; dev fallback = `sha256('meraki-dev-field-key')` / `sha256('meraki-dev-hash-key')`, warn once.
- [ ] **Step 4: Run** the test file — PASS; then the full test command — PASS (existing tests unaffected).
- [ ] **Step 5: Commit** `feat(workers): profile schema, field encryption and private storage`.

### Task 2: Bookability and the public trust payload

**Files:**
- Create: `backend/worker-trust.mjs`
- Create: `backend/test-support/workers.mjs`
- Modify: `backend/index.mjs` — `eligibleWorkers()` (~line 501), `GET /api/workers` (~1018), and import
- Modify: `backend/professionals.mjs` — public queries at ~433 (nearby) and ~578 (profile): apply bookability, display name
- Modify fixtures that insert eligible workers: `backend/api.test.mjs:528`, `hardening.test.mjs:148,212`, `owner-decisions.test.mjs:203,287,363`, `professionals.test.mjs:30,126`, `management.crud.test.mjs` (worker test), `catalogue-categories.test.mjs:458` area
- Test: `backend/worker-trust.test.mjs`

**Interfaces:**
- Produces (`worker-trust.mjs`):
  - `BOOKABLE_SQL: string` — SQL boolean over alias `w`: `w.consent_recorded_at IS NOT NULL AND w.fayda_verified_at IS NOT NULL AND EXISTS(SELECT 1 FROM worker_documents d WHERE d.worker_id=w.id AND d.document_type='police_clearance' AND d.review_status='approved' AND d.expires_at>=CURRENT_DATE)`.
  - `TRUST_COLUMNS_SQL: string` — select list over `w` returning `"firstName","fathersName","fullName","bio","bioAm","yearsExperience","languages","languagesOther","liveArrangement","workSchedule","faydaVerified"(bool),"policeClearance"(bool, same rule as above),"guarantor"(bool: guarantor_name<>'' AND approved guarantee_letter exists),"medical"(bool: approved medical_certificate with expires_at NULL or >= CURRENT_DATE),"jobsCompleted"(count of booking_assignments status 'completed'),"memberSince"(w.created_at)`.
  - `displayName({ firstName, fathersName, fullName }): string` — prefer first/fathers; else split `fullName` on whitespace → `"Hana B."`, single word → `"Hana"`, empty → `""`.
  - `toPublicTrust(row, locale: 'en'|'am'): PublicTrust` — `{ name: displayName(row), bio: locale==='am' && row.bioAm ? row.bioAm : row.bio, yearsExperience, languages, languagesOther, liveArrangement, workSchedule, badges: { faydaVerified, policeClearance, guarantor, medical }, jobsCompleted, memberSince }`. Never copies other fields.
- Produces (`test-support/workers.mjs`): `verifyWorkerForTests(db, workerId: string, { policeExpiresOn = '2099-12-31' } = {}): Promise<void>` — sets consent/fayda_verified (no number), inserts a private `file_attachments` row + approved `police_clearance` document.
- Consumes: Task 1 columns.
- Changes: `eligibleWorkers()` and `GET /api/workers` add `AND ${BOOKABLE_SQL}` and spread `toPublicTrust(row, res.locals.uiLocale)` over each result (keeping `id, workerId, photoUrl, serviceArea, skills, baseRate, rateCurrency, rating, reviewCount, isDemo, distanceKm, availability`). `eligibleWorkers` takes a new optional `locale` param (default `'en'`). Professionals public endpoints: add `${BOOKABLE_SQL}`, return `name: displayName(row)`.

- [ ] **Step 1: Write failing tests** in `backend/worker-trust.test.mjs` (fixture like `catalogue-categories.test.mjs`; seed a category/service/package and a worker with a verified `worker_services` row and Mon–Sun 00:00–23:59 availability):
  - `unverified eligible worker is not offered to clients` — worker `active`/`eligible` without checks → absent from `/api/workers?serviceId=` and `/api/workers/eligible`.
  - `verified worker is offered with trust badges and display name` — after `verifyWorkerForTests`, full name "Tigist Alemu Bekele" (first/fathers set) → `name === 'Tigist A.'`, `badges.faydaVerified === true`, `badges.policeClearance === true`.
  - `police clearance valid through its expiry day only` — `policeExpiresOn` = today (Africa/Addis_Ababa date from DB `CURRENT_DATE`) → offered; set to yesterday → not offered.
  - `public payload never contains private fields` — for both endpoints, `JSON.stringify(body)` contains none of: the phone, `fayda`, `date_of_birth`, `dateOfBirth`, `guarantor_name`, `emergency`, the grandfather's name, `address_`.
  - `display name for legacy names` — unit: `displayName({fullName:'Hana Bekele'})==='Hana B.'`, `displayName({fullName:'Hana'})==='Hana'`.
  - `Amharic bio falls back to English` — `toPublicTrust({bio:'Hi',bioAm:''},'am').bio==='Hi'`.
- [ ] **Step 2: Run** `node --import tsx --test backend/worker-trust.test.mjs` — FAIL.
- [ ] **Step 3: Implement** `worker-trust.mjs`, wire into the three query sites and `professionals.mjs`.
- [ ] **Step 4: Update fixtures** listed above: after each eligible worker insert, `await verifyWorkerForTests(db, id)`; for API-created workers in `management.crud.test.mjs` call it with the returned id. Run the full test command — PASS.
- [ ] **Step 5: Commit** `feat(workers): only verified workers reach clients, with trust badges`.

### Task 3: Admin profile API

**Files:**
- Create: `backend/worker-profiles.mjs`
- Modify: `backend/index.mjs` — import and call `registerWorkerProfileRoutes(app, { pool, staffAuth, apiError, asyncRoute, storage })` beside `registerProfessionalRoutes`; call `assertFieldKeys()` at the top of `createApp()`; existing `PATCH /api/management/workers/:id` (~5618) eligibility gate; `GET /api/management/workers` (~4501) add `bookable` and `warnings`
- Test: `backend/worker-profiles.test.mjs`

**Interfaces:**
- Consumes: Task 1 crypto + columns; Task 2 `BOOKABLE_SQL`, `TRUST_COLUMNS_SQL`, `toPublicTrust`.
- Produces (routes; all JSON; `workers.read` for GET, `workers.manage` otherwise; 404 `Professional not found.` for unknown id):
  - `GET /api/management/workers/:id/profile` → `{ profile: WorkerProfile, workHistory: WorkHistoryEntry[], trainings: Training[], documents: WorkerDocument[], checklist: Checklist, bookable: boolean, trust: PublicTrust }` where
    - `WorkerProfile` = camelCase of every Task 1 `workers` text/enum/date column except the Fayda encrypted/hash columns, plus `faydaLast4`, `faydaVerifiedAt`, `faydaVerifiedBy` (staff name), `consentRecordedAt`, `consentRecordedBy` (staff name), `agreementSignedOn`, `photoUrl`, `status`, `eligibility`, `workerCode`.
    - `Checklist` = `{ consent: boolean, faydaNumber: boolean, faydaVerified: boolean, policeClearance: 'missing'|'pending'|'expired'|'valid', policeExpiresOn: string|null, adult: boolean /* DOB ⇒ age ≥ 18 */, services: boolean }`.
  - `PUT /api/management/workers/:id/profile` body = editable `WorkerProfile` fields (names, gender, dateOfBirth, phone, address*, educationLevel, emergency*, guarantor*, bio, bioAm, yearsExperience, languages, languagesOther, liveArrangement, workSchedule, photoUrl, serviceArea). Validates: names 1–60 chars each (first and fathers required), DOB ⇒ age ≥ 18 else field error `dateOfBirth: 'Workers must be 18 or older.'`, phone/emergencyPhone/guarantorPhone match the existing `phonePattern` when non-empty, languages ⊆ `['am','om','ti','en']`, bio ≤ 400. Sets `full_name` = `first fathers grandfathers` (trimmed, single-spaced). 400 responses use `apiError(res,400,msg,fields)`.
  - `PUT /api/management/workers/:id/work-history` body `{ entries: Array<{ role, employer?, startedOn?, endedOn?, refereeName?, refereePhone? }> }` (≤ 20; role required; endedOn ≥ startedOn) — replaces all rows in a transaction.
  - `PUT /api/management/workers/:id/trainings` body `{ entries: Array<{ name, issuer?, year?, documentId? }> }` (≤ 20; documentId must be this worker's `training_certificate`).
  - `PUT /api/management/workers/:id/fayda` body `{ number }` → normalise; invalid → 400 field `number: 'Enter the 12-digit FIN or 16-digit FAN from the Fayda card.'`; duplicate hash on another worker → 409 code `FAYDA_DUPLICATE`, message `This Fayda number is already registered to <workerCode>.`; stores encrypted/hash/last4 and **clears** `fayda_verified_at/by`; audit `worker.fayda_set` (metadata `{ last4 }`, never the number).
  - `POST /api/management/workers/:id/fayda/verify` → requires a number and at least one `fayda_front` document not `rejected`, else 409 `FAYDA_NOT_READY`; sets verified at/by; audit.
  - `POST /api/management/workers/:id/fayda/reveal` → `{ number }`; audit `worker.fayda_revealed`; `Cache-Control: no-store`.
  - `POST /api/management/workers/:id/consent` body `{ agreementSignedOn?: 'YYYY-MM-DD' }` → sets consent at/by (and agreement date if given); audit.
  - `POST /api/management/workers/:id/make-bookable` → if checklist incomplete 409 code `WORKER_NOT_READY` with `fields` naming each missing item; else `eligibility_status='eligible', operational_status='active'`; audit `worker.made_bookable`.
  - Existing `PATCH /api/management/workers/:id`: when body `eligibility==='eligible'` and the worker isn't currently `eligible` and checklist incomplete → 400 with field `eligibility: 'Complete the checklist before making this worker bookable.'`.
  - Existing `GET /api/management/workers` rows gain `bookable: boolean` and `warnings: string[]` (the existing `activeAssignments` count stays, so a worker with an expired check and live assignments is visible) from `['no_consent','fayda_missing','fayda_unverified','police_missing','police_pending','police_expired','police_expiring']` (`police_expiring` when valid and `expires_at <= CURRENT_DATE + 30`). No Fayda data in the list.

- [ ] **Step 1: Write failing tests** in `backend/worker-profiles.test.mjs` (admin and operations fixtures; operations lacks nothing here since both roles have `workers.manage` — assert a signed-out request gets 401):
  - `saves identity and CV, derives full name, rejects under-18` — PUT profile with DOB 17 years ago → 400 field `dateOfBirth`; valid DOB → 200 and GET returns `fullName` "Tigist Alemu Bekele".
  - `Fayda: normalised, masked, duplicate blocked` — PUT `{number:'1234 5678 9012'}` → GET shows `faydaLast4 '9012'` and no full number anywhere in the GET body; second worker PUT `{number:'123456789012'}` → 409 `FAYDA_DUPLICATE` mentioning the first worker's code.
  - `reveal returns the number and is audited` — POST reveal → `number==='123456789012'`; `audit_logs` has one `worker.fayda_revealed` row for the worker; the `worker.fayda_set` row's metadata contains `9012` but not `123456789012`.
  - `changing the number clears verification` — verify (after inserting a `fayda_front` doc via `test-support`), then PUT a new number → `faydaVerifiedAt` null.
  - `make-bookable lists what is missing, then succeeds` — new worker → 409 `WORKER_NOT_READY` with fields including `consent`, `faydaVerified`, `policeClearance`; complete them → 200, worker appears in `/api/workers?serviceId=`.
  - `legacy PATCH cannot flip eligibility without checks` — PATCH with `eligibility:'eligible'` on an incomplete `pending_review` worker → 400 field `eligibility`.
  - `list shows warnings without Fayda data` — `police_expiring` for expiry in 10 days; list JSON has no `fayda` substring except the warning codes.
- [ ] **Step 2: Run** `node --import tsx --test backend/worker-profiles.test.mjs` — FAIL.
- [ ] **Step 3: Implement** routes in `worker-profiles.mjs` (export `registerWorkerProfileRoutes(app, deps)`; extend `test-support/workers.mjs` with `addWorkerDocument(db, workerId, type, { status='approved', expiresOn=null })` returning the document id).
- [ ] **Step 4: Run** the file — PASS; full test command — PASS.
- [ ] **Step 5: Commit** `feat(workers): admin profile, Fayda and bookability API`.

### Task 4: Private documents

**Files:**
- Modify: `backend/worker-profiles.mjs` (document routes), `backend/index.mjs` (raw-body middleware regex near line 621: also match `POST /api/management/workers/<id>/documents`; create `storage = createPrivateStorage({ dir: process.env.PRIVATE_UPLOAD_DIR || resolve(here,'private-uploads') })`)
- Test: `backend/worker-documents.test.mjs`

**Interfaces:**
- Consumes: Task 1 storage, Task 3 module.
- Produces:
  - `POST /api/management/workers/:id/documents` — raw body; headers `Content-Type` (image/jpeg|png|webp or application/pdf), `X-Filename` (URI-encoded), `X-Document-Type`, optional `X-Issued-On`, `X-Expires-On` (YYYY-MM-DD). Verifies magic bytes (`FF D8 FF`, `89 50 4E 47`, `RIFF....WEBP`, `%PDF`) match the declared type; ≤ 10 MB; non-empty. Inserts `file_attachments` (`visibility='private'`, `uploaded_by_staff`) + `worker_documents` (`review_status='pending'`). 201 `{ document: WorkerDocument }`. Audit `worker.document_uploaded`.
  - `WorkerDocument` = `{ id, type, status, issuedOn, expiresOn, reviewReason, reviewedAt, reviewedBy, originalFilename, mimeType, sizeBytes, createdAt }`.
  - `PATCH /api/management/workers/:id/documents/:documentId` body `{ status: 'approved'|'rejected', reason?: string, issuedOn?: string|null, expiresOn?: string|null }` — `police_clearance` and `medical_certificate` require `expiresOn` to approve (400 field `expiresOn`); writes `worker_document_history`; audit `worker.document_reviewed`.
  - `GET /api/management/workers/:id/documents/:documentId/file` (`workers.read`) — joins on both ids; streams via `storage.open`; headers per Global Constraints; audit `worker.document_viewed`. Missing file on disk → 404 `The file is no longer available. Upload it again.`
  - Approving a newer `police_clearance` doesn't touch older ones; the bookability rule already uses "any approved, unexpired".

- [ ] **Step 1: Write failing tests** in `backend/worker-documents.test.mjs` (set `PRIVATE_UPLOAD_DIR` to a `mkdtemp` dir):
  - `uploads a private PDF and streams it only to staff` — POST a minimal `%PDF-1.4` buffer as `police_clearance` → 201; GET file with auth → 200, body equals upload, `cache-control: no-store`; GET without cookie → 401; the file is not reachable at `/api/uploads/<storageKey>` (404).
  - `rejects lying or oversized uploads and writes nothing` — JPEG header declared `application/pdf` → 400; 0 bytes → 400; 10 MB + 1 → 400 (or 413 from the raw parser — accept either); `X-Document-Type: passport` → 400; temp dir still empty.
  - `another worker's document id is 404 and not audited` — doc of worker A requested under worker B's path for GET file and PATCH → 404; no `worker.document_viewed` row.
  - `approving a police clearance needs an expiry date and makes the badge appear` — PATCH approve without `expiresOn` → 400; with future date → 200 and `/api/management/workers/:id/profile` checklist `policeClearance==='valid'`.
  - `viewing is audited` — one GET → exactly one `worker.document_viewed` row with actor email.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the file and full test command — PASS.
- [ ] **Step 5: Commit** `feat(workers): private worker documents with review and audited viewing`.

### Task 5: What clients see on their bookings

**Files:**
- Modify: `backend/index.mjs` — `GET /api/customers/me/bookings/:reference` (~1924), `GET /api/customers/me/bookings` (~1905), `POST /api/bookings/lookup` (~2667), worker-assigned notification payload (~4005, `w.full_name` → display name), customer approvals query (~3579 `workerName`), and new `GET /api/workers/:id/profile`
- Modify: `backend/professionals.mjs` — live-sharing `workerName` (~687) → display name
- Test: `backend/worker-client-views.test.mjs`

**Interfaces:**
- Consumes: Task 2 `TRUST_COLUMNS_SQL`, `toPublicTrust`, `displayName`, `BOOKABLE_SQL`.
- Produces:
  - Worker objects in the detail endpoint keep their keys (`workerId, name, photoUrl, isDemo, rating, reviewCount, skills, status, startsAt`) and gain `trust: PublicTrust`; `name` = display name. The `'preferred'` entry appears only when the item's `worker_selection_mode='customer_selected'` and uses `preferred_worker_id` only (drop `suggested_worker_id` from the `COALESCE`).
  - `GET /api/customers/me/bookings` rows gain `workers: Array<{ workerId, name, photoUrl, rating, reviewCount, status, trust }>` (assigned statuses `assigned|confirmed|in_progress|completed`, else the customer-selected preferred one with status `'preferred'`), de-duplicated by worker.
  - `POST /api/bookings/lookup` `booking` gains the same `workers` array (assigned only, plus customer-selected preferred).
  - `GET /api/workers/:id/profile` (public, `publicLimit`) → 404 unless `${BOOKABLE_SQL}`; else `{ worker: { id, workerId, photoUrl, serviceArea, skills, rating, reviewCount, ...toPublicTrust(row, locale) }, reviews: Array<{ rating, comment, submittedAt }> }` — the 5 most recent `booking_item_reviews` with `publication_status='published'` (check the actual column/values in migration 014 and match them), no customer names.
  - `booking.worker_assigned` payload `worker` = display name.

- [ ] **Step 1: Write failing tests** in `backend/worker-client-views.test.mjs`:
  - `customer sees their own pick as preferred, never Meraki's suggestion` — booking via `POST /api/bookings` with `workerSelectionMode:'customer_selected'` → detail has one worker with `status 'preferred'` and `trust.badges.faydaVerified`; second booking with `meraki_matched` (a suggested worker stored) → `workers` is `[]`.
  - `assigned worker appears in detail, list and guest lookup with display name` — assign via `POST /api/management/bookings/:id/assignments`; detail/list/lookup each show `name 'Tigist A.'`; none of the three JSON bodies contain the worker's phone or grandfather's name.
  - `public profile only for bookable workers, with published reviews and no reviewer names` — bookable → 200 with reviews lacking any customer name; unverified → 404.
  - `worker-assigned notification uses the display name` — the queued `booking.worker_assigned` notification's data `worker === 'Tigist A.'` (read from the notifications outbox table the notification service writes to; find it in migration 021).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the file and full test command — PASS.
- [ ] **Step 5: Commit** `feat(workers): show clients who is coming with the trust card`.

### Task 6: Demo seed

**Files:**
- Modify: `backend/seed-demo.mjs` (worker insert ~line 78), `backend/seed-demo.test.mjs`

**Interfaces:**
- Consumes: Task 1 columns; Task 2 rule.
- Produces: each demo worker gets `first_name`/`fathers_name` split from its demo name, `languages '{am,en}'`, a one-line bio, `years_experience` 2–8, `consent_recorded_at=now()`, `fayda_verified_at=now()`, `fayda_last4='0000'` (no number, no hash), a private `file_attachments` row with storage key `demo-<worker_code>.pdf` (no file on disk) and an approved `police_clearance` with `expires_at = CURRENT_DATE + 365`. Idempotent like the rest of the seed.

- [ ] **Step 1: Add test** `demo workers are bookable after seeding` to `seed-demo.test.mjs` — after seeding, `/api/workers` (or a direct `SELECT ... WHERE ${BOOKABLE_SQL}`) returns all demo workers; running the seed twice leaves one police clearance per worker.
- [ ] **Step 2: Run** `node --import tsx --test backend/seed-demo.test.mjs` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS; full test command — PASS. Re-seed the local dev DB: `DATABASE_URL` from `loadDevDatabaseConfig()` in `scripts/dev-config.mjs`, then `npm run db:migrate` and `npm run db:seed-demo` (check script names in root `package.json`).
- [ ] **Step 5: Commit** `chore(seed): demo workers carry placeholder verifications`.

### Task 7: Shared client API and trust card

**Files:**
- Modify: `shared/api.ts` (types and functions below; `EligibleWorker` gains trust fields)
- Create: `shared/workers/WorkerTrustCard.tsx`
- Create: `shared/workers/trust.ts` (types `PublicTrust`, `TrustBadges`, `WorkerLanguage`)

**Interfaces:**
- Produces (`shared/workers/trust.ts`): `type WorkerLanguage = 'am'|'om'|'ti'|'en'`; `type TrustBadges = { faydaVerified: boolean; policeClearance: boolean; guarantor: boolean; medical: boolean }`; `type PublicTrust = { name: string; bio: string; yearsExperience: number|null; languages: WorkerLanguage[]; languagesOther: string; liveArrangement: 'live_in'|'live_out'|'either'|null; workSchedule: 'full_time'|'part_time'|'either'|null; badges: TrustBadges; jobsCompleted: number; memberSince: string }`.
- Produces (`shared/api.ts`):
  - `EligibleWorker` = existing fields `& Omit<PublicTrust,'name'>`.
  - `getWorkerPublicProfile(id: string): Promise<{ worker: EligibleWorker; reviews: Array<{ rating: number; comment: string; submittedAt: string }> }>`.
  - `CustomerBooking` and `PublicBookingStatus` gain `workers?: BookingWorker[]` where `BookingWorker = { workerId: string; name: string; photoUrl: string; rating: number|null; reviewCount: number; status: string; trust: PublicTrust }`.
  - Management: `ManagementWorker` gains `bookable: boolean; warnings: string[]`; types `WorkerProfile`, `WorkHistoryEntry`, `Training`, `WorkerDocument`, `WorkerChecklist`, `WorkerDocumentType` mirroring Task 3/4; functions `getWorkerProfile(id)`, `saveWorkerProfile(id, input)`, `saveWorkerHistory(id, entries)`, `saveWorkerTrainings(id, entries)`, `setWorkerFayda(id, number)`, `verifyWorkerFayda(id)`, `revealWorkerFayda(id): Promise<string>`, `recordWorkerConsent(id, agreementSignedOn?)`, `markWorkerBookable(id)`, `uploadWorkerDocument(id, file: File, meta: { type: WorkerDocumentType; issuedOn?: string; expiresOn?: string }): Promise<WorkerDocument>` (sends the raw file, no compression), `reviewWorkerDocument(id, documentId, input)`, `workerDocumentFileUrl(id, documentId): string`.
- Produces (`WorkerTrustCard.tsx`): `WorkerTrustCard({ worker: { name; photoUrl; rating; reviewCount } & Partial<PublicTrust>; labels: TrustCardLabels; size?: 'compact'|'full'; action?: React.ReactNode })` where `TrustCardLabels = { faydaVerified; policeClearance; guarantor; medical; yearsExperience: (n:number)=>string; languages: Record<WorkerLanguage,string>; noReviews; rating: (r:number,n:number)=>string; jobsCompleted: (n:number)=>string; memberSince: (date:string)=>string }`. Badges render only when true. Uses Tailwind classes compatible with both apps (the admin imports `frontend/src/index.css`).

- [ ] **Step 1: Implement** the types, functions and component (front-end code; verified by type check and Tasks 8–9 screenshots).
- [ ] **Step 2: Run** `npx tsc --noEmit -p .` — PASS.
- [ ] **Step 3: Commit** `feat(workers): shared trust card and client API`.

### Task 8: Website — booking step and "who's coming"

**Files:**
- Modify: `frontend/src/booking/RequestFlow.tsx` (worker cards ~622–680)
- Create: `frontend/src/booking/WorkerProfilePanel.tsx`
- Create: `frontend/src/booking/useTrustLabels.ts`
- Modify: `frontend/src/booking/RequestStatusLookup.tsx`, `frontend/src/booking/CustomerAccountPage.tsx` (bookings tab rows)
- Modify: `shared/locales/en.json`, `shared/locales/am.json`, `docs/i18n/amharic-review.md`

**Interfaces:**
- Consumes: Task 7.
- Produces: `useTrustLabels(): TrustCardLabels` (next-intl `booking.worker.*`); `WorkerProfilePanel({ workerId, open, onClose, onChoose?: () => void, chosen: boolean })` — fetches `getWorkerPublicProfile`, slide-over on desktop / bottom sheet on mobile, Esc closes, focus moves into it, shows bio, services, arrangement, member since, jobs completed, up to 5 reviews, and a "Choose <name>" button when `onChoose` is given.
- New i18n keys under `booking.worker`: `badgeFayda` "Fayda ID verified", `badgePolice` "Police clearance checked", `badgeGuarantor` "Guarantor on file", `badgeMedical` "Medical certificate", `years` "{count, plural, one {# year} other {# years}} experience", `languages.am|om|ti|en` "Amharic|Afaan Oromo|Tigrinya|English", `jobs` "{count, plural, one {# job} other {# jobs}} completed", `memberSince` "Member since {date}", `viewProfile` "View profile", `choose` "Choose {name}", `chosen` "Chosen", `reviewsTitle` "Recent reviews", `arrangement.live_in|live_out|either`, `schedule.full_time|part_time|either`, `requested` "Requested, not yet confirmed", `assignedSoon` "We'll show you who's coming once a professional is assigned.", `whoIsComing` "Who's coming", `noWorkersCopy` "No professional is free at that time. You can still send the request — we'll assign someone and show you who's coming before the visit." Amharic drafts for each, logged in the review doc.

- [ ] **Step 1: Implement** the cards (trust card `compact` + "View profile" link; selection behaviour unchanged, still optional, "Let Meraki Services choose" stays default), the panel, the no-workers copy, and the "Who's coming" block in the account bookings rows and guest lookup result (trust card per worker; `status==='preferred'` shows `requested`; no workers shows `assignedSoon` for active bookings).
- [ ] **Step 2: Run** `npm run i18n:check` and `npx tsc --noEmit -p .` — PASS.
- [ ] **Step 3: Verify in the browser** (dev servers: API 5010, website 3010 bound to 0.0.0.0; Playwright scripts in the scratchpad `pw/` folder, Edge channel): book Home Cleaning at a weekday 10:00 → step 4 shows demo workers with "Tigist A."-style names and badges; open a profile, choose, submit; `/track-booking` with the reference and phone shows "Requested, not yet confirmed"; repeat at `/am/booking` for Amharic; 390 px width has no horizontal overflow. Screenshot each.
- [ ] **Step 4: Commit** `feat(website): worker trust cards in booking and booking status`.

### Task 9: Admin — Workers list and worker page

**Files:**
- Modify (rewrite): `management/src/WorkersWorkspace.tsx` (list + `NewWorkerPanel`)
- Create: `management/src/workers/WorkerPage.tsx`, `ProfileTab.tsx`, `IdentityTab.tsx`, `GuarantorTab.tsx`, `WorkHistoryTab.tsx`, `DocumentsTab.tsx`, `workerForm.ts`
- Modify: `management/src/ManagementApp.tsx` (route `/workers/:id`, Workers nav stays highlighted on `/workers/…`), `management/src/BookingDetailModal.tsx` Assign tab (show the customer-selected worker first, labelled "Customer's choice"; only `bookable` workers selectable)

**Interfaces:**
- Consumes: Task 7 client functions and `WorkerTrustCard`; `management/src/catalogue/kit.tsx` (`SidePanel`, `RowMenu`, `SaveBar`, `StatusBadge`-style badge, `toast`, `useUnsavedChanges`, `Field`, `inputClass`, `primaryButton`, `secondaryButton`, `EmptyState`, `LoadError`, `ListSkeleton`, `PageHeader`); `ImageUploadField`; `ConfirmDialog`.
- Produces:
  - List: columns Worker (photo, name, code), Services, Status (`Bookable` / `Pending review` / `Not bookable` / `Suspended`), Checks (first warning as text, e.g. "Police clearance expires in 9 days"); search; filters by service and status; row menu Edit, Suspend/Reactivate (Suspend → `operational_status='suspended'` via existing PATCH, with confirm).
  - `NewWorkerPanel`: first name, father's name, grandfather's name, gender, date of birth, phone, services → `POST /api/management/workers` (name = joined names, `eligibility:'pending_review'`, `status:'unavailable'`) then `PUT .../profile`, toast "Worker added", navigate to `/workers/<id>?tab=identity`.
  - `WorkerPage`: back link, header (photo, full legal name, code, status badge), checklist strip (each item ✓/✗ with a link to its tab) and **Make bookable** (`primaryButton`, disabled until complete; on 409 shows the missing items). Tabs `profile|identity|guarantor|history|documents|bookings` in `?tab=`; all mounted; each form tab has its own `SaveBar` and `useUnsavedChanges`.
  - `ProfileTab`: bio EN/AM with 400-char counters, years, languages checkboxes + other, arrangement, schedule, photo, service area, rate, services; live `WorkerTrustCard` preview labelled "What clients see".
  - `IdentityTab`: legal names, gender, DOB, phone, address (sub-city select with Addis Ababa's 11 sub-cities, woreda, kebele, house no.), education, emergency contact; Fayda block (masked `•••• •••• 4821`, Change number, Reveal (confirm "This is logged."), Mark verified with verified-by/at); consent block (tick-box with the spec's wording, agreement signed date); existing professional sign-in form moved here unchanged.
  - `GuarantorTab`: name, relationship, phone, address; guarantee letter status with link to Documents.
  - `WorkHistoryTab`: repeatable work entries and trainings (add/remove/reorder), saved via the PUT endpoints.
  - `DocumentsTab`: upload (type select, issue/expiry dates, file input accepting `image/jpeg,image/png,image/webp,application/pdf`), table (type, status pill, expiry with "expires in N days"/"expired", uploaded at, actions View (opens `workerDocumentFileUrl` in a new tab), Approve (asks expiry when required), Reject (reason)).
  - `BookingsTab`: existing recent assignments.

- [ ] **Step 1: Implement** list, panel, page and tabs.
- [ ] **Step 2: Run** `npx tsc --noEmit -p .` — PASS.
- [ ] **Step 3: Verify in the browser** (admin 3014, test admin `local-test-admin@example.test`, password in scratchpad `staff-pw.txt`): add a worker → identity tab opens; fill identity, Fayda `1234 5678 9012`, consent; upload a PDF police clearance with expiry, approve; upload Fayda front image; Mark verified; Make bookable enables and succeeds; the worker appears in the website booking step for its service; Reveal writes an audit row (check `audit_logs`); a second worker with the same Fayda shows the duplicate error; unsaved-changes guard prompts when leaving a dirty tab; 390 px layout usable. Screenshot each. Delete the test workers' rows only if the dev DB allows (FKs RESTRICT) — otherwise suspend them.
- [ ] **Step 4: Commit** `feat(management): worker profiles with identity, checks and documents`.

### Task 10: Final verification

- [ ] **Step 1:** Run the full test command and `npx tsc --noEmit -p .` — PASS; paste the counts.
- [ ] **Step 2:** Re-run the existing admin walkthrough `crud.mjs` and the site crawl `audit.mjs` from the scratchpad `pw/` folder — no new failures.
- [ ] **Step 3:** `git status` clean except intended changes; restore `frontend/next-env.d.ts` if the dev server rewrote it.
