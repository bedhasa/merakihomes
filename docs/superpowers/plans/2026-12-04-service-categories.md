# Service Categories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the catalogue into Category → Service → Package, with admin-managed categories, machine-translated Amharic, and a category-led website.

**Architecture:**
- **Database:** a new `service_categories` table. `services` gains `category_id`, and services, categories and packages all gain `name_am` and `description_am`.
- **Translation:** on every management save the backend translates through an injectable translator (Gemini by default) and stores the result.
- **Public API:** `/api/services` embeds each service's category, so the website groups services client-side. No public category endpoint is needed.
- **Old catalogue:** a separate migration wipes the 8 legacy services. Existing tests skip that migration and keep their fixtures.

**Tech Stack:**
- Express (`backend/index.mjs`) on PostgreSQL; PGlite in tests.
- `node:test`.
- Next.js and next-intl website (`frontend/`), Vite management portal (`management/`), shared TS (`shared/`).
- `@google/genai` for translation.

**Spec:** [docs/superpowers/specs/2026-12-04-service-categories-design.md](../specs/2026-12-04-service-categories-design.md)

## Global Constraints

**Git and naming**
- Work on a new branch `feat/service-categories` cut from `main`. Do not touch the unrelated modified files in the working tree (`frontend/next-env.d.ts`, `scripts/dev-*.mjs`).
- Category slug format is `^[a-z][a-z0-9-]{1,79}$` (hyphens), e.g. `cleaning`, `caretaker`.
- Service ID format stays `^[a-z][a-z0-9_]{2,79}$` (underscores), the existing rule in `POST /api/management/services`. IDs are auto-generated from the English name with `_`.
- Category and service IDs are immutable after creation. PATCH routes never accept `id`.

**Permissions and localization**
- Category routes use the existing permissions: `services.read` for GET, `services.manage` for writes. Create no new permissions.
- Supported locales are `en` and `am`. The locale is chosen by `res.locals.uiLocale`, as today.
- Localized pick rule, used everywhere a name or description is shown to customers: if the locale is `am` and the `_am` value is non-empty, show the `_am` value; otherwise show English.
- `name_am` and `description_am` are `TEXT NOT NULL DEFAULT ''` on all three tables.

**Translation rules**
- When English `name` or `description` changes, its `_am` counterpart is cleared to `''` in the same write. A translation failure must never leave a stale Amharic text on screen.
- Translation runs when the English changed OR the `_am` field is empty. Failures are swallowed and logged with `console.error` as JSON `{event:'catalogue.translate', ok:false, entity, id}`.

**Other rules**
- Every new or changed customer-facing string needs a key in both `shared/locales/en.json` and `shared/locales/am.json`. `npm run i18n:check` must pass.
- The mobile app (`meraki-homes-mobile/`) is out of scope. `/api/services` must keep every existing field and only add `category` and `displayOrder`.

## Review Focus

1. **Stale Amharic after a failed re-translation.** If staff change a service name and the translation then fails, an Amharic visitor sees the new English name, never the old Amharic. Pinned in Task 4.
2. **Deactivated category reached by an old link or a booking in progress.** `GET /api/services/:id` returns 404 and `POST /api/bookings` rejects the service. Pinned in Tasks 4 and 5.
3. **Category whose services are all inactive.**
   - It is hidden on home and on `/services`, and `/categories/<slug>` shows the not-found state.
   - It still cannot be deleted while those inactive services reference it.
   - Pinned in Tasks 3 and 6.
4. **Name that produces no usable slug.** A name like `ጽዳት` or `!!!` slugifies to `''`. The admin form then requires a manual ID and the API answers 400 rather than inserting garbage. A duplicate slug answers 409. Pinned in Tasks 3 and 6.
5. **Malformed or partial Gemini output.** Non-JSON, missing keys or empty strings count as a failure. Nothing partial is stored. Pinned in Task 2.

---

### Task 1: Schema, legacy wipe migration, and test isolation

**Files:**
- Create: `backend/migrations/022_service_categories.sql`
- Create: `backend/migrations/023_remove_legacy_catalogue.sql`
- Create: `backend/legacy-catalogue-report.mjs`
- Create: `backend/catalogue-schema.test.mjs`
- Modify: `backend/index.mjs:138-189` (`migrate`)
- Modify: the 11 `migrate(pool, …)` calls in `backend/*.test.mjs`
- Delete: `backend/seed.json`, the `seeds` import, and the `seedServicesIfEmpty` block in `backend/index.mjs`
- Modify: `backend/migrate.mjs` (drop the `seedServicesIfEmpty` arg)
- Modify: root `package.json` (`db:legacy-report` script)

**Interfaces:**
- Produces: `migrate(pool, { skipBtreeGist?: boolean, skipMigrations?: string[] })`. Versions in `skipMigrations`, e.g. `'023'`, are neither run nor recorded.
- Produces these tables and columns:
  - `service_categories(id TEXT PK, name TEXT NOT NULL, name_am, description TEXT NOT NULL DEFAULT '', description_am, image TEXT NOT NULL DEFAULT '', display_order INTEGER NOT NULL DEFAULT 0, is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at, updated_at)`
  - `services.category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT`
  - `services.display_order INTEGER NOT NULL DEFAULT 0`, plus `services.name_am` and `services.description_am`
  - `service_packages.name_am` and `service_packages.description_am`
- Produces: category `legacy` (name `Legacy services`, active, image `''`). Migration 022 assigns every existing service to it. Tests that skip 023 rely on this category ID.

- [ ] **Step 1: Write the failing tests** in `backend/catalogue-schema.test.mjs`. Use a PGlite pool exactly like the `fixture` in `backend/management.crud.test.mjs`.
  - `test('full migration leaves an empty catalogue and keeps accounts')`:
    - Run `migrate(pool,{skipBtreeGist:true})`.
    - Assert `SELECT count(*) FROM services` = 0.
    - Assert `SELECT count(*) FROM service_categories` = 0.
    - Assert `SELECT count(*) FROM bookings` = 0.
    - Assert `SELECT count(*) FROM staff_roles` > 0.
  - `test('skipping 023 keeps the legacy services under the legacy category')`:
    - Run `migrate(pool,{skipBtreeGist:true,skipMigrations:['023']})`.
    - Assert `SELECT category_id FROM services WHERE id='premium_home_cleaning'` = `'legacy'`.
    - Assert `schema_migrations` has no row `'023'`.
  - `test('a service without a category is rejected')`: inserting into `services` without `category_id` rejects with code `23502`.
- [ ] **Step 2: Run it and confirm it fails.** `node --import tsx --test backend/catalogue-schema.test.mjs` should FAIL (no `service_categories` relation).
- [ ] **Step 3: Write `022_service_categories.sql`.** Order of statements:
  1. Create the table.
  2. Add the columns, with `category_id` nullable.
  3. `INSERT` the `legacy` category.
  4. `UPDATE services SET category_id='legacy'`.
  5. `ALTER COLUMN category_id SET NOT NULL`.
  6. Add index `idx_services_category(category_id, display_order)`.
- [ ] **Step 4: Write `023_remove_legacy_catalogue.sql`**, two statements:
  - `TRUNCATE services, bookings, agaz_conversations CASCADE;` — every production row is test data (spec).
  - `DELETE FROM service_categories;`

  A header comment must state: destructive; take a production backup first; run `npm run db:legacy-report` to see what goes.
- [ ] **Step 5: Implement `skipMigrations` in `migrate`.** Remove the seed-if-empty block and `seed.json`. Local data now comes from `npm run db:seed-demo` (Task 10).
- [ ] **Step 6: Write `backend/legacy-catalogue-report.mjs`** (read-only).
  - Use `createPool()`.
  - Find every table reachable from `services`, `bookings` and `agaz_conversations` through foreign keys. Walk `pg_constraint` (`contype='f'`) with a recursive CTE.
  - Print a JSON object `{ tables: { <table>: <rowCount> } }`, then exit.
  - Add `"db:legacy-report": "node backend/legacy-catalogue-report.mjs"` to root `package.json`.
- [ ] **Step 7: Add `skipMigrations: ['023']` to every existing test fixture's `migrate` call.** Existing tests keep their 8-service fixtures.
- [ ] **Step 8: Run all backend tests.** Run `node --import tsx --test backend/*.test.mjs`. Expected: PASS, including the 3 new tests. If a test that relies on seed-if-empty fails, change it to the skip-023 fixture.
- [ ] **Step 9: Commit.** `feat(catalogue): add service categories schema and legacy catalogue wipe`

---

### Task 2: Catalogue translator

**Files:**
- Create: `backend/catalogue-translate.mjs`
- Create: `backend/catalogue-translate.test.mjs`
- Modify: `backend/index.mjs:577` (`createApp`)

**Interfaces:**
- Produces: `createGeminiTranslator({ apiKey = process.env.GEMINI_API_KEY, generate? } = {}) => (input: { name: string, description: string }) => Promise<{ name_am: string, description_am: string } | null>`
  - Returns `null` when `apiKey` is empty, when `generate` throws, or when the output is not JSON `{name_am, description_am}` with a non-empty `name_am`.
  - `description_am` may be `''` only when the input `description` is `''`.
  - The default `generate` uses `GoogleGenAI` (dynamic import, like `index.mjs:1543`). Call it through `generateWithResilience({ models: geminiModelsFromEnv(), maxRetries: 0, generate })`, with `responseMimeType: 'application/json'` and an 8000 ms timeout.
  - The system instruction asks for natural Amharic in Ge'ez script for an Ethiopian home-services site, and JSON output only.
- Produces: `createApp({ pool, notifications, translateCatalogue = createGeminiTranslator() })`. Tasks 3 and 4 call `translateCatalogue`.

- [ ] **Step 1: Write the failing tests.** All of them inject `generate`:
  - `returns Amharic fields from valid JSON`: `generate` resolves `{text:'{"name_am":"ጽዳት","description_am":"መግለጫ"}'}`. Expect `{name_am:'ጽዳት',description_am:'መግለጫ'}`.
  - `returns null without an API key`: `apiKey:''`. Expect `null`, and `generate` is never called.
  - `returns null when generation throws`.
  - `returns null on non-JSON or empty name_am`: cover `text:'hello'`, then `text:'{"name_am":"","description_am":"x"}'`.
- [ ] **Step 2: Run it and confirm it fails.** `node --import tsx --test backend/catalogue-translate.test.mjs` should FAIL (module missing).
- [ ] **Step 3: Implement** `catalogue-translate.mjs` and the `createApp` option.
- [ ] **Step 4: Run it and confirm it passes.** Same command, expect PASS.
- [ ] **Step 5: Commit.** `feat(catalogue): add Gemini Amharic translator for catalogue text`

---

### Task 3: Management category API

**Files:**
- Modify: `backend/index.mjs` (new routes next to `/api/management/services`, ~line 4588)
- Create: `backend/catalogue-categories.test.mjs`

**Interfaces:**
- Consumes: `translateCatalogue` (Task 2) and the schema (Task 1).
- Produces these routes. Each one writes `audit_logs` with action `category.created`, `category.updated` or `category.deleted` and `entity_type` `'category'`.

| Method and path | Permission | Response |
|---|---|---|
| `GET /api/management/categories` | `services.read` | `{ categories: Array<{ id, name, name_am, description, description_am, image, display_order, is_active, service_count }> }`, ordered by `display_order, name` |
| `POST /api/management/categories` | `services.manage` | body `{ id, name, description, image, displayOrder, active }` → 201 `{ category }` |
| `PATCH /api/management/categories/:id` | `services.manage` | same body minus `id` → 200 `{ category }`; 404 if missing |
| `DELETE /api/management/categories/:id` | `services.manage` | 204; 409 `'Move or delete this category's services first. Deactivate it to hide it.'` when any service (active or not) references it; 404 if missing |

- Validation for POST and PATCH:
  - `id` matches the category regex (POST only).
  - `name` is 2–120 chars.
  - `description` is ≤ 1000 chars.
  - `image` is a non-empty string ≤ 1000 chars.
  - `displayOrder` is an integer 0–9999.
  - `active` is a boolean.
  - Any failure → 400 `'Enter a valid category ID, name, description, image, display order, and active state.'`
  - A duplicate ID → 409 `'A category with that ID already exists.'`
- Translation follows the Global Constraints rule. The response returns the stored row after translation.

- [ ] **Step 1: Write the failing tests.**
  - **Fixture:** copy `fixture` from `management.crud.test.mjs`. Use full migrations, so the catalogue is empty. Call `createApp({ pool, translateCatalogue: stub })`, where `stub` records its calls and returns `{name_am:'AM:'+name, description_am:'AM:'+description}`.
  - **Tests:**
    - `admin creates, lists, updates a category with Amharic filled`: POST `{id:'cleaning',name:'Cleaning',description:'Homes',image:'/uploads/c.jpg',displayOrder:1,active:true}` → 201 with `name_am` `'AM:Cleaning'`. PATCH name to `'Cleaning Service'` → `name_am` `'AM:Cleaning Service'`. GET lists it with `service_count` 0.
    - `invalid id, empty slug, missing image are 400; duplicate id is 409`: test `id:''`, `id:'Bad Slug'`, `image:''`, and a repeated POST.
    - `category with only inactive services cannot be deleted`: insert an inactive service with `category_id='cleaning'` through SQL. DELETE → 409. Set the service's category to another one, then DELETE → 204.
    - `operations role cannot create categories`: create an `operations` staff user, log in, POST → 403.
- [ ] **Step 2: Run it and confirm it fails.** `node --import tsx --test backend/catalogue-categories.test.mjs` should FAIL (404 on routes).
- [ ] **Step 3: Implement the routes.**
- [ ] **Step 4: Run it and confirm it passes.**
- [ ] **Step 5: Commit.** `feat(management): category CRUD API with Amharic translation`

---

### Task 4: Services and packages get a category, ordering, and translation; booking guard

**Files:**
- Modify: `backend/index.mjs`. The routes involved:
  - `POST /api/management/services` (~4588) and `PATCH /api/management/services/:id` (~4782)
  - `GET /api/management/services` (~4658)
  - the package POST and PATCH routes (~4681, ~4720)
  - `POST /api/bookings`: the service lookup at ~2361 and the item lookup at ~1978
- Modify: `backend/catalogue-categories.test.mjs`
- Modify: the existing tests that POST or PATCH `/api/management/services` (`management.crud.test.mjs`, `owner-decisions.test.mjs`, `hardening.test.mjs`, `api.test.mjs`). They now send `categoryId:'legacy'`.

**Interfaces:**
- Service POST body gains `categoryId: string` (required) and `displayOrder?: number` (integer 0–9999, default 0). An unknown `categoryId` → 400 `'Choose an existing category.'`
- Service PATCH body gains the same two fields, both required. `id` stays immutable.
- `GET /api/management/services` rows gain `category_id`, `category_name`, `display_order`, `name_am` and `description_am`. They are ordered by the category's `display_order`, then the service's `display_order`, then `name`.
- Package routes and rows gain `name_am` and `description_am` (output only).
- Booking: drop the hardcoded `id IN (...)` whitelist at ~2361. Both lookups require `s.is_active AND c.is_active`, joining `service_categories c`.

- [ ] **Step 1: Write the failing tests** in `catalogue-categories.test.mjs`:
  - `service requires an existing category`: POST without `categoryId` → 400. With `categoryId:'nope'` → 400. With `categoryId:'cleaning'` → 201, and `name_am` is filled by the stub.
  - `failed re-translation clears stale Amharic` (Review Focus 1): create the service with the stub succeeding, then switch the stub to return `null`. PATCH the name to `'Deep Home Cleaning'`. The stored `name_am` must be `''`.
  - `package save stores Amharic name`: POST a package. Its `name_am` is `'AM:<name>'`.
  - `booking rejects a service in an inactive category` (Review Focus 2): create a category, service and package. PATCH the category `active:false`. POST `/api/bookings` for that service → 4xx with the existing "service unavailable" message key.
- [ ] **Step 2: Run it and confirm it fails.**
- [ ] **Step 3: Implement the route changes.** Then update the existing tests' service POST and PATCH bodies with `categoryId:'legacy'`.
- [ ] **Step 4: Run all backend tests.** `node --import tsx --test backend/*.test.mjs` should PASS.
- [ ] **Step 5: Commit.** `feat(catalogue): services belong to categories; translate services and packages`

---

### Task 5: Public API reads localized columns and embeds categories; Merk groups by category

**Files:**
- Modify: `backend/index.mjs:905-975` (`GET /api/services` and `GET /api/services/:id`), the `/api/services/:id/workers` existence check (~1030), and the Merk catalogue query and prompt (~1511-1536)
- Modify: `backend/i18n.mjs:97-112`. Delete `localizeService` and add `pickLocalized`.
- Modify: `backend/i18n.test.mjs` and `backend/api-messages.test.mjs`. Any assertion that relied on `serviceCatalog` translations now sets `name_am` through SQL in the fixture.
- Modify: `backend/catalogue-categories.test.mjs`

**Interfaces:**
- Produces `pickLocalized(locale: string, en: string, am: string): string` in `i18n.mjs`, implementing the Global Constraints pick rule.
- `GET /api/services` items keep every current field, and add:
  - `displayOrder: number`
  - `category: { id, name, description, image, displayOrder }`, localized
- The list includes only services where both the service and its category are active. It is ordered by category `display_order`, `name`, then service `display_order`, `name`. The hardcoded `CASE s.id …` ordering is removed.
- `GET /api/services/:id`:
  - returns 404 when the service or its category is inactive;
  - its `service` gains `category`;
  - `packages[].name` and `packages[].description` are localized.
- Merk: the "Approved catalogue JSON" becomes an array of `{ category, services: [...] }`. The prompt text is otherwise unchanged.

- [ ] **Step 1: Write the failing tests:**
  - `public services embed localized category and Amharic names`: create `caretaker` with a service and a package using the stub translator. GET `/api/services` with header `X-Locale: am` → `services[0].name` starts with `'AM:'` and `services[0].category.name` starts with `'AM:'`. Without the header, the English names come back.
  - `inactive category hides its services and detail 404s` (Review Focus 2).
  - `services are ordered by category then service display order`: create categories with `displayOrder` 2 and 1, each with two services. Assert the ID order.
- [ ] **Step 2: Run it and confirm it fails.**
- [ ] **Step 3: Implement the changes.** Remove the `serviceCatalog` block from `shared/locales/en.json` and `am.json` in this task, since its only reader is gone.
- [ ] **Step 4: Run `npm test`.** It runs `i18n:check` and all tests. Expect PASS.
- [ ] **Step 5: Commit.** `feat(api): localized category-aware public catalogue`

---

### Task 6: Shared types, API client, and catalogue utilities

**Files:**
- Modify: `shared/types.ts`. Rename `ServiceCategory` to `CatalogueService` and update all 17 usages (`grep -rn ServiceCategory frontend/src management/src shared`). Add `CatalogueCategory`.
- Modify: `shared/api.ts` (the `getServices` mapping and the management category functions)
- Create: `shared/utils/catalogue.ts` and `shared/utils/catalogue.test.ts`
- Modify: root `package.json` `test` script (add `shared/utils/catalogue.test.ts`)

**Interfaces:**
- Types:
  - `interface CatalogueCategory { id: string; name: string; description: string; image: string; displayOrder: number }`
  - `CatalogueService` adds `category: CatalogueCategory` and `displayOrder: number`.
  - `interface CategoryGroup { category: CatalogueCategory; services: CatalogueService[] }`
- Functions in `shared/utils/catalogue.ts`:
  - `groupByCategory(services: CatalogueService[]): CategoryGroup[]` orders groups by `category.displayOrder`, then `category.name`, and services by `displayOrder`, then `name`. It drops nothing, because the API already filtered. A category with zero services never appears.
  - `slugify(input: string, separator: '-' | '_'): string` lowercases and transliterates nothing. Non `[a-z0-9]` runs become the separator. Leading digits are stripped, then leading and trailing separators are trimmed, and the result is truncated to 80 chars. It returns `''` when nothing usable is left.
- `shared/api.ts` gains:
  - `ManagementCategory` (snake_case like the API rows)
  - `getManagementCategories(): Promise<ManagementCategory[]>`
  - `createManagementCategory(input: { id: string; name: string; description: string; image: string; displayOrder: number; active: boolean }): Promise<ManagementCategory>`
  - `saveManagementCategory(id: string, input: Omit<…, 'id'>): Promise<ManagementCategory>`
  - `deleteManagementCategory(id: string): Promise<void>`
  - `ManagementService` gains `category_id`, `category_name`, `display_order`, `name_am`, `description_am`. `createManagementService` and `saveManagementService` send `categoryId` and `displayOrder`.

- [ ] **Step 1: Write the failing tests** in `shared/utils/catalogue.test.ts`:
  - `groups and orders services by category then service order`: three services across two categories, given in shuffled order. Assert the group IDs and the service IDs per group.
  - `slugify builds slugs and returns empty for non-Latin names` (Review Focus 4):
    - `slugify('Cleaning Service / Tsedat','-')` → `'cleaning-service-tsedat'`
    - `slugify('Full-Time (Kuami)','_')` → `'full_time_kuami'`
    - `slugify('ጽዳት','-')` → `''`
    - `slugify('!!!','_')` → `''`
    - `slugify('24h Guard','-')` → `'h-guard'`
- [ ] **Step 2: Run it and confirm it fails.** `node --import tsx --test shared/utils/catalogue.test.ts` should FAIL.
- [ ] **Step 3: Implement** the utilities, types and API client. Do the rename.
- [ ] **Step 4: Run `npm test && npm run lint`.** Expect PASS, with `tsc` clean.
- [ ] **Step 5: Commit.** `feat(shared): catalogue category types, grouping, slug helpers`

---

### Task 7: Management portal — Categories workspace and category-aware services

**Files:**
- Create: `management/src/CategoriesWorkspace.tsx`
- Modify: `management/src/ManagementApp.tsx`. Add route `path === '/categories'` and a nav item "Categories" placed before "Services", following the existing nav item pattern.
- Modify: `management/src/ServicesWorkspace.tsx` and `management/src/ServicePackageEditor.tsx`

**Interfaces:** consumes the Task 6 management API functions and `slugify`.

**Behaviour:**
- **CategoriesWorkspace** lists categories with image thumbnail, name, Amharic name (read-only, muted; "Amharic pending" when empty), service count, display order and an active toggle.
  - The create form takes name, description, image (`ImageUploadField`, required), display order and active.
  - The slug field auto-fills from `slugify(name,'-')` until the admin edits it. It is shown read-only when editing.
  - Delete uses `ConfirmDialog` and shows the API's 409 message when it fails.
- **ServicesWorkspace**: create and edit both require a Category `<select>`, built from `getManagementCategories()`, plus a display order field.
  - The ID auto-fills from `slugify(name,'_')`, with the same edit-until-touched rule. Submit is blocked with "Enter an ID using lowercase letters, numbers and _" when the ID is empty.
  - The list is grouped under category headings.
  - The Amharic name is shown read-only.
- **ServicePackageEditor** shows each package's Amharic name read-only.

- [ ] **Step 1: Implement** the three files and the nav route.
- [ ] **Step 2: Verify the types.** `npm run lint` should pass.
- [ ] **Step 3: Check it in the running portal.**
  - Run `npm run dev:all`.
  - Log in to the management portal (port 3004) as an admin.
  - Create a category, then a service in it, then a package.
  - Confirm the Amharic appears after save when `GEMINI_API_KEY` is set, and "Amharic pending" shows otherwise.
  - Delete a category that has a service: you get the 409 message.
- [ ] **Step 4: Commit.** `feat(management): categories workspace and category-aware services`

---

### Task 8: Website — category cards, category page, grouped services page

**Files:**
- Create: `frontend/src/website/home/CategoryGrid.tsx` and `frontend/src/website/CategoryPage.tsx`
- Delete: `frontend/src/website/home/PopularServices.tsx` and `frontend/src/website/serviceDetails.ts`
- Modify:
  - `frontend/src/website/home/HomePage.tsx`: replace `PopularServices` with `CategoryGrid`. `WhoWeAre`'s image becomes the first group's `category.image`.
  - `frontend/src/App.tsx`:
    - add `const categoryRoute = path.match(/^\/categories\/([^/]+)$/)`; it maps to marketing page `'category-detail'`;
    - pass `selectedCategoryId` and `onCategory={(id)=>navigate('/categories/'+encodeURIComponent(id))}` to `MarketingView`.
  - `frontend/app/[locale]/[[...slug]]/page.tsx`: metadata title for `categories/<slug>` via a new `categoryTitle` key.
  - `frontend/src/website/MarketingView.tsx`:
    - render `CategoryPage` for `'category-detail'`;
    - group the `services` page by `groupByCategory`, with jump links to `#category-<id>`;
    - remove the `serviceCopy` usage, so service detail shows description, packages and prices only.
  - `frontend/src/website/home/Footer.tsx`: link categories instead of the hardcoded service IDs.
  - `frontend/src/website/imageAssets.ts`: drop the per-service-ID alt entries and use a generic alt with the service name.
  - `shared/locales/en.json` and `am.json`: remove `serviceCopy` and the `featured` badge and filter keys, and add the keys below.

**New locale keys** (write Amharic yourself; add each new Amharic string to `docs/i18n/amharic-review.md` for native review):

| Key | Meaning |
|---|---|
| `categories.eyebrow` | small label above the section title |
| `categories.title` | section title |
| `categories.subtitle` | section subtitle |
| `categories.serviceCount` | ICU plural: `{count, plural, one {# service} other {# services}}` |
| `categories.viewServices` | link text on a card |
| `categories.imageAlt` | image alt, with `{name}` |
| `categoryPage.backToAll` | link back to all services |
| `categoryPage.notFoundTitle` | not-found heading |
| `categoryPage.notFoundBody` | not-found body |
| `servicesPage.jumpTo` | label for the jump links |
| `meta.categoryTitle` | page title, with `{name}` |

**Behaviour:**
- **CategoryGrid** shows every group from `groupByCategory(services)`, with no slicing. A card shows image, name, description clamped to 3 lines, and service count. Clicking it calls `onCategory(id)`.
- **Missing image:** both CategoryGrid and CategoryPage use a neutral placeholder (`/media/category-placeholder.svg`, create it) when `image` is empty.
- **Loading and error** states mirror the old PopularServices behaviour.
- **CategoryPage** shows a header (image, name, description), then service cards that reuse the existing services-page card markup and link to `/services/<id>`.
- **Unknown or empty category** (after `servicesState==='ready'`): `notFoundTitle` and `notFoundBody`, plus a link to `/services` (Review Focus 3).

- [ ] **Step 1: Implement** the components, routing and locale changes.
- [ ] **Step 2: Run `npm run i18n:check && npm run lint && npm run build:web`.** Expect PASS.
- [ ] **Step 3: Check it in the running site** (`npm run dev:all`, after Task 10's seed):
  - Home shows 4 category cards in display order.
  - Clicking Cleaning goes to `/categories/cleaning` and lists its services.
  - `/services` is grouped, with working jump links.
  - Switching to Amharic shows the Amharic names.
  - `/categories/nope` shows the not-found state.
  - Deactivating a category in the portal removes it from home.
- [ ] **Step 4: Commit.** `feat(web): category cards, category pages, grouped services list`

---

### Task 9: Booking form — grouped picker and questionnaire-driven work details

**Files:**
- Modify: `frontend/src/booking/RequestFlow.tsx`.
  - Delete the hardcoded `fields` record (line 51 onward) and its `o()` helper if it is now unused.
  - Render `questions` from `getServiceDetails` instead.
- Modify: `frontend/src/booking/ServicePackageSelector.tsx`. Group services by `groupByCategory` with category headings, and drop the `handyman_plumbing` icon special case.
- Modify: `shared/locales/*.json`. Remove the per-service `fields` and `options` keys that are now unused, and add `form.yes` and `form.no` if they don't exist.

**Interfaces:** consumes `getServiceDetails(id)` → `questions: Array<{ id, key, label, answerType: 'short_text'|'number'|'select'|'yes_no'|'photo', required, options: {value,label}[] }>`.

**Behaviour:**
- The work-details step renders one control per question, in order: `short_text` → text input, `number` → numeric input, `select` → select of `options`, `yes_no` → select with Yes and No.
- Skip `photo`; it is not supported on web.
- Labels are shown as given, since questions are English-only per the spec.
- Answers keep going into `serviceAnswers` keyed by `question.key`.
- Required questions block "Next" with the existing required-field error style.
- When a service has no questions, the step shows only its existing free-text notes field.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Run `npm test && npm run lint`.** Expect PASS.
- [ ] **Step 3: Check it in the running site.** Add a required select question to a seeded service in the portal. On the site:
  - Book that service and confirm the question renders.
  - Confirm "Next" is blocked until it's answered.
  - Submit, and confirm the booking detail in the portal shows the answer.
  - Starting from a service page (`/booking?service=<id>`) still preselects the service.
- [ ] **Step 4: Commit.** `feat(booking): category-grouped picker and admin-defined work questions`

---

### Task 10: Demo seed for the new catalogue

**Files:**
- Modify: `backend/demo-catalogue.json` (new shape), `backend/demo-workers.json` (remap `serviceIds`), `backend/seed-demo.mjs`

**Interfaces:**
- `demo-catalogue.json` has the shape `{ categories: [{ id, name, name_am, description, description_am, image, displayOrder, services: [{ id, name, name_am, description, description_am, pricingType, unit, durationMinutes, image, displayOrder, packages: [{ name, name_am, description, basePrice, currency:'ETB', durationMinutes }] }] }] }`.
- Content follows the spec, with Amharic filled in directly (the seed does not call Gemini):

| Category ID | English name | Amharic name | Services (id: English / Amharic) |
|---|---|---|---|
| `cleaning` | Cleaning Service | ጽዳት | `home_cleaning`: Home Cleaning / የቤት ጽዳት; `cloth_washing`: Cloth Washing / ልብስ ማጠብ |
| `maid` | Maid | ሰራተኛ | `maid_full_time`: Full-Time Maid / ቋሚ ሰራተኛ; `maid_part_time`: Part-Time Maid / ተመላላሽ ሰራተኛ |
| `security` | Security | ጥበቃ | `home_security_guard`: Home Security Guard / የቤት ጥበቃ |
| `caretaker` | Caretaker | ሞግዚት | `child_care`: Child Care / የሕፃናት እንክብካቤ |

- Each service gets one or two ETB packages.
- `seed-demo.mjs` upserts categories, services and packages (`ON CONFLICT (id) DO UPDATE`). It drops the "8 services must exist" check and then seeds workers as today.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Verify against a fresh dev database.**
  - Run `npm run db:dev:setup && npm run db:migrate && npm run db:seed-demo`. It should print counts with 4 categories and 6 services.
  - Run `npm run db:seed-demo` a second time; it should succeed idempotently.
- [ ] **Step 3: Commit.** `chore(seed): demo catalogue with categories`

---

### Task 11: Whole-branch verification and deploy notes

**Files:**
- Modify: `README.md`. Add a "Service categories rollout" section:
  - back up production;
  - run `npm run db:legacy-report` against production and keep the output;
  - run `npm run db:migrate:production`;
  - create categories, services and packages in the portal;
  - remember the mobile app still lists services ungrouped.

- [ ] **Step 1: Run the full check.** `npm test && npm run lint && npm run build`. Everything should pass.
- [ ] **Step 2: Search for leftover references.** Run `grep -rnE "premium_home_cleaning|handyman_plumbing|childcare_nanny|cooking_service|maid_laundry|office_cleaning|elder_companion|gardening_outdoor|ServiceCategory\b|serviceCatalog|serviceCopy" --exclude-dir=node_modules --exclude-dir=.next frontend/src shared management/src backend/index.mjs backend/i18n.mjs`. No matches expected; tests and old migrations are excluded on purpose.
- [ ] **Step 3: Click through end to end** in `npm run dev:all`. Do the Task 8 and Task 9 manual checks in sequence, in both English and Amharic.
- [ ] **Step 4: Commit.** `docs: service categories rollout steps`
