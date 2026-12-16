# Worker Profiles — Design

Agreed in a brainstorming session on 2026-12-05. Builds on the `feat/service-categories` branch.

## Why

Meraki Services is a **broker**. Workers (cleaners, maids, security guards, nannies) are independent, not employees; Meraki connects them with households. The profile exists so a client can **trust who is coming into their home**. Everything here serves that, while protecting the worker's own privacy and keeping Meraki compliant with Ethiopia's Personal Data Protection Proclamation No. 1321/2024.

## Goals

- Admins can record a full worker profile: identity (including Fayda national ID), guarantor, checks, a CV (work history, skills, languages), the broker agreement and consent.
- Clients see a **public trust card** for workers: photo, short name, verification badges, experience, languages, services, bio, rating.
- Choosing a worker when booking **stays optional**. When nobody suitable is free, booking still works.
- Clients see **who is coming** before a visit, whether they chose the worker or Meraki did.

## Non-goals

- Workers editing their own profile or uploading their own documents (possible later phase; "approach B").
- Automated Fayda eKYC verification (needs an agreement with the National ID Program). Verification is manual.
- Payroll, tax (TIN), pension, employment contracts — workers are not employees.
- A public "browse all workers" directory on the website.
- Data retention, erasure and consent withdrawal (deferred by the owner; see Deferred decisions).
- Production file storage choice (deferred by the owner; the app is in its test phase).

## Anti-goals (failure even if it works)

- Any sensitive field (Fayda number, ID or document scans, phone, address, date of birth, guarantor, referees) reachable by a customer, by an unauthenticated URL, or in a public API response.
- Collecting religion, ethnicity or marital status.
- A worker shown to clients as bookable without a verified ID and an unexpired police clearance.

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Extend the existing `workers` model, Workers admin screen and booking step 4; private documents through new admin-only routes | Admins type everything; reuses most code; matches today's in-person onboarding | **Chosen** |
| B | Workers self-register in the mobile app and upload their own documents; admins approve | Less staff typing, roughly double the work, depends on the mobile app and on workers having smartphones | Later phase on top of A |
| C | Store only check outcomes (who, when, last 4 Fayda digits); scans kept off-platform | Smallest and lowest risk, but no Fayda record in the system and weaker traceability | Rejected: the owner wants Fayda in the system |

## What exists today (build on it)

- `workers` table (001, 007, 012, 018): name, `worker_code`, photo, free-text `service_area`, location, `base_rate`, `operational_status`, `eligibility_status` (`pending_review`/`eligible`/`restricted`/`suspended`), rating, `review_count`, `is_demo`.
- Unused but present (010): `file_attachments` (with `visibility`), `worker_documents` (+ `worker_document_history`), `worker_onboarding_history`, `worker_skills`/`skills`.
- Admin: `management/src/WorkersWorkspace.tsx` at `/workers` (name, area, rate, status, eligibility, photo, services; professional sign-in phone/password). Permissions `workers.read` / `workers.manage` already seeded.
- API: `GET/POST/PATCH /api/management/workers[/:id]`; public `GET /api/workers`, `GET /api/workers/eligible` (matcher, `eligibleWorkers()` in `backend/index.mjs`); `GET /api/professionals/:id` (public profile, used by mobile).
- Booking step 4 (`frontend/src/booking/RequestFlow.tsx`) already offers optional choice: worker cards, "Let Meraki Services choose" (`meraki_matched`, default), "Leave it for Operations"; falls back to `operations_review` when nobody is available. Bookings store `worker_selection_mode`, `preferred_worker_id`, `suggested_worker_id`.
- Uploads today (`POST /api/management/uploads`) are **public**: served without auth at `/api/uploads/:file`. Must not be used for documents.
- Mobile app (`meraki-homes-mobile/`) reads `/api/workers*` and `/api/professionals*`; its contract must keep working.

## Data

### Public profile (shown to clients)

| Field | Notes |
|---|---|
| Display name | First name + father's initial, derived ("Tigist A."). Never the full legal name. |
| Photo | Existing `photo_url` (public upload is fine for the profile photo). |
| Bio | Short, ≤ 400 chars, English; Amharic optional (admin-entered, not machine translated — it's a person's words). |
| Years of experience | Integer. |
| Languages | Multi-select: Amharic, Afaan Oromo, Tigrinya, English, plus "Other" free text. |
| Services | Existing `worker_services`. |
| Work arrangement | Live-in / live-out; full-time / part-time (relevant to maid services). |
| Badges | "Fayda ID verified", "Police clearance checked", "Guarantor on file", "Medical certificate" (only when valid). Computed, never entered. |
| Rating, reviews, jobs completed, member since | Existing/derived. |
| Rate, service area, skills, rounded distance | Already public today; stay public so the booking cards and the mobile app keep working. *(Builder's call, confirmed in design review.)* |

**Name everywhere a client sees it** (public API responses, booking detail, guest status lookup, customer notifications such as "worker assigned", live-location sharing): the display name ("Tigist A."), not the full name. Response shapes stay the same (`name` is still a string), so the mobile app needs no change. *(Builder's call.)*

### Private record (admins only)

- **Identity:** first name, father's name, grandfather's name; gender; date of birth (must be 18+); phone; address (sub-city, woreda, kebele, house number optional).
- **Fayda:** Fayda number, stored **encrypted** (AES-256-GCM, key from env `FIELD_ENCRYPTION_KEY`), displayed masked (`•••• •••• 4821`), revealing the full number is a logged action. A keyed hash (HMAC-SHA256, key from env) is stored alongside to detect the same person registered twice. Verified by (staff user) and verified at. ID scan (front/back) as private documents.
- **Emergency contact:** name, relationship, phone.
- **Guarantor (ዋስ):** full name, relationship, phone, address; guarantee letter scan (private). Guarantor's own ID number is **not** collected (minimisation); the letter is the record.
- **Checks:** police clearance (issue date, expiry date, scan); medical certificate (optional; issue date, expiry date, scan).
- **CV:** work history entries (role, household/organisation, from, to, referee name, referee phone — referee details private); training/certificates (name, issuer, year, optional scan); education level (optional, private).
- **Broker agreement:** signed date and scan.
- **Consent:** checkbox + date + staff member who recorded it: "Worker consents to Meraki Services keeping this information and publishing the public profile." Required before the worker can become bookable or have a public profile.
- **Not collected:** religion, ethnicity, marital status.

### Storage

- New columns on `workers` for single-valued fields; small tables for repeating data: `worker_guarantors`, `worker_work_history`, `worker_trainings`, `worker_languages` (or a text array — builder's call).
- Documents use existing `file_attachments` (`visibility='private'`) + `worker_documents` (`document_type` in `fayda_front`, `fayda_back`, `police_clearance`, `medical_certificate`, `guarantee_letter`, `broker_agreement`, `training_certificate`), with `expires_at` where relevant. Status changes go to `worker_document_history`.
- Private files are stored in a directory separate from public uploads (e.g. `PRIVATE_UPLOAD_DIR`, default `backend/private-uploads/`, gitignored), never under the publicly served path.
- File reads and writes go through one small private-storage module (save, open stream, delete), so a cloud bucket can replace local disk later without touching routes. Only the local-disk implementation is built now. *(Owner, 2026-12-05: storage for production is not a concern in the test phase.)*

## Verification and bookability

- A worker is **bookable** (appears in `GET /api/workers`, `/api/workers/eligible`, the booking step, and the admin Assign tab as eligible) only when all hold:
  - existing rules (`operational_status='active'`, `eligibility_status='eligible'`, verified service, schedule free);
  - Fayda verified;
  - police clearance approved and not expired;
  - consent recorded.
- Admins can't set `eligibility_status='eligible'` until those hold; the API rejects it with a clear field error.
- When a police clearance expires, the worker stops being bookable automatically (computed at query time against `CURRENT_DATE`, no cron needed) and the admin worker list flags "Police clearance expired" / "expires in N days" (≤ 30).
- Existing assignments are not cancelled automatically when a document expires; the admin list flags them.

## Client experience

- **Booking step 4:** existing optional flow kept. Each worker card becomes the trust card (photo, display name, badges, experience, languages, rating). "View profile" opens a panel with bio, services, work arrangement, member since, jobs completed, and recent approved reviews. Choosing remains optional; "Let Meraki Services choose" stays the default.
- **No workers available:** unchanged behaviour (falls back to Operations) with clearer copy that someone will be assigned and shown before the visit.
- **Who's coming:** once a worker is assigned (`booking_assignments`), the signed-in booking detail and the guest booking status lookup show that worker's trust card.
- **Before assignment:** if the client picked a worker, show that worker's card labelled "Requested, not yet confirmed". If they let Meraki choose, do not show Meraki's internal suggestion; show "We'll show you who's coming once a professional is assigned." *(Builder's call; today the signed-in detail also shows the suggested worker, which this changes.)*
- All new client-facing text in English and Amharic (`shared/locales`), logged in `docs/i18n/amharic-review.md`.

## Admin experience

Same patterns as the catalogue work (`management/src/catalogue/kit.tsx`):

- **Workers list:** photo, name, services, status badge (Pending review / Bookable / Not bookable + reason / Suspended), and check warnings (missing Fayda, police clearance expiring/expired, no consent). Search and filter by service and status. Row menu: Edit, Suspend/Reactivate.
- **Add worker:** side panel with the minimum to start (names, gender, date of birth, phone, services); creates the worker as `pending_review` and opens the worker page.
- **Worker page** (`/workers/:id`) with tabs:
  - **Profile** — public fields, with a live preview of the client trust card.
  - **Identity & checks** — identity, address, emergency contact, Fayda (masked, Reveal, Mark verified), police clearance, medical certificate, consent.
  - **Guarantor**.
  - **Work history** — work history entries and trainings.
  - **Documents** — all private files with type, status (pending/approved/rejected/expired), expiry, Approve/Reject, View.
  - **Bookings** — existing recent assignments.
- A checklist at the top of the page shows what's missing before the worker can be made bookable, and a "Make bookable" action that is enabled only when complete.
- Existing professional sign-in (phone/password) moves into the Identity tab unchanged.

## Privacy and security rules

- All private fields and documents require `workers.manage` (write) or `workers.read` (read). Revealing the Fayda number and viewing/downloading a document each write an `audit_logs` row (`worker.fayda_revealed`, `worker.document_viewed`) with actor and worker id.
- Private document download route streams the file only to an authenticated staff session with `workers.read`; responses send `Cache-Control: no-store` and `Content-Disposition`.
- Private uploads accept JPEG, PNG, WebP and PDF, ≤ 10 MB.
- Public endpoints (`/api/workers*`, `/api/professionals/:id`, booking detail, status lookup) return only public-profile fields. Tests assert sensitive fields are absent.
- Lists in the admin never include the Fayda number, even masked beyond last 4.
- Application must refuse to start in production if `FIELD_ENCRYPTION_KEY` / hash key are missing; in development a fixed dev key is acceptable and logged as a warning.

## Existing data

- Existing workers (including the 10 demo workers from `backend/seed-demo.mjs`) have none of the new fields. After the migration they become **not bookable** until completed, except demo workers: the demo seed marks them verified with synthetic placeholders (no real Fayda numbers; `is_demo=true`) so local demos keep working. Production has no demo workers.

## Deferred decisions (owner, 2026-12-05)

- **Production storage** (Railway volume vs private bucket): not decided; test phase. Local disk only. Known risk: on Railway without a volume, files are lost on redeploy while their database rows remain.
- **Retention and erasure:** not decided. Nothing is deleted or anonymised by this build; foreign keys stay `ON DELETE RESTRICT`. "Suspend" hides the profile and makes the worker unbookable, which is the only removal action for now.

## Left to the builder

- Exact column names and whether languages are an array or a table.
- Migration numbering (next is 024) and test layout (follow `backend/catalogue-categories.test.mjs` style with PGlite).
- Encryption helper module shape, as long as it is AES-256-GCM with a random IV per value and authenticated decryption.
- Visual details within the existing admin kit and website styles.

## Legal note (not built)

Brokering domestic workers may require an employment-agency licence in Ethiopia, and the final field list should be reviewed by a local lawyer against Proclamation 1321/2024 and the Digital ID Proclamation. Neither changes this build.
