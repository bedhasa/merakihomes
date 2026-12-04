# Service Categories — Design

Agreed in a grill-me session on 2026-12-04.

## Hierarchy

**Category → Service → Package.**

- Each service belongs to exactly one category; the category is required when a service is created.
- Packages stay under services, unchanged in meaning.
- Categories are never booked directly. A booking is always a service plus a package.

## Data

| Entity | Fields |
|---|---|
| Category (new) | English name and description; Amharic name and description (machine-filled); slug; image (required); display order; active flag |
| Service (added fields) | category; display order; Amharic name and description (machine-filled) |
| Package (added fields) | Amharic name and description (machine-filled) |

**Slugs**

- Generated from the English name.
- Editable at creation, then locked.

**Ordering**

- Admin-set display order on categories, and on services within their category.
- This replaces the order hardcoded in `/api/services`.

**Category image**

- Required.
- The website shows a neutral placeholder until one exists.

## Amharic

- Admins type English only. The admin UI is not localized.
- On save of a category, service or package, the backend asks Gemini to translate the name and description to Amharic and stores the result.
- Editing the English re-translates.
- If translation fails or Gemini is not configured:
  - the save still succeeds;
  - Amharic visitors see English;
  - the next save retries.
- The stored Amharic is shown read-only in the admin UI.
- Booking questionnaire questions stay English-only.

## Admin (management portal)

- New Categories section, gated by the existing `services.read` and `services.manage` permissions.
- A category that still has services cannot be deleted, only deactivated.
- Deactivating a category hides the category and all its services from customers.

## Website

**Home page**

- The "Featured services" section is replaced by category cards: image, name, short description and number of services.
- All active categories appear, in display order.
- Categories with no active service are hidden.

**Category page**

- New page at `/categories/<slug>` lists the category's services.
- Each service links to the existing `/services/<id>` page.

**`/services` page**

- Grouped by category headings.
- A row of category jump links at the top.

**Booking form**

- The service list is grouped by category.
- A preset service, coming from a service page, still works.
- Work-detail questions come from the admin questionnaire, not from hardcoded per-service fields.

**Service pages**

- Show description, packages and prices.
- The hardcoded overview, included and limitations copy is removed.

**Removed**

- All hardcoded per-service content: fields, copy, badges, fake ratings, filter tabs, and the `serviceCatalog` and `serviceCopy` locale entries.

## Existing catalogue

- All production data is test data.
- The 8 current services are deleted, along with everything that references them:
  - bookings and their children;
  - packages;
  - questionnaires;
  - worker qualifications;
  - pricing and skill rules.
- Customer and worker accounts stay.
- Back up the production database immediately before deploying.
- The demo seed is rewritten to create the four example categories with their services:

| Category | Services |
|---|---|
| Cleaning (Tsedat) | Home Cleaning, Cloth Washing |
| Maid (Serategna) | Full-Time, Part-Time |
| Security (Tebeka) | (sample service) |
| Caretaker (Mogzit) | Child Care |

## Out of scope

- Mobile app changes. `/api/services` stays backward compatible and adds `category`.
- Admin-editable "What's included" and "Limitations" lists.
- Translating booking questions.

## Also in scope

- Merk's (AI assistant) catalogue prompt is grouped by category.
- The misnamed shared type `ServiceCategory`, which is really a service, is renamed.
