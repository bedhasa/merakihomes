-- Fill only missing public catalogue copy and imagery. Preserve any values that
-- staff or prior migrations have already set.
UPDATE services AS service
SET
  description = CASE
    WHEN NULLIF(BTRIM(service.description), '') IS NULL THEN content.description
    ELSE service.description
  END,
  image = CASE
    WHEN NULLIF(BTRIM(service.image), '') IS NULL THEN content.image
    ELSE service.image
  END,
  updated_at = now()
FROM (VALUES
  ('handyman_plumbing', 'Small household repairs, fittings, and maintenance. Share the issue and our team will review the work and price with you.', 'https://images.unsplash.com/photo-1505798577917-a65157d3320a?auto=format&fit=crop&w=800&q=80'),
  ('gardening_outdoor', 'Garden care and outdoor upkeep for homes. Tell us about the space and the work you have in mind.', 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80'),
  ('office_cleaning', 'Cleaning requests for offices and commercial spaces. Scope and schedule are reviewed before confirmation.', 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=800&q=80'),
  ('elder_companion', 'Companion support requests for older adults. Share the kind of support and preferred schedule for a careful review.', 'https://images.unsplash.com/photo-1576765608866-5b51046452b6?auto=format&fit=crop&w=800&q=80'),
  ('childcare_nanny', 'Childcare support for infants, toddlers, and school-age children. Share care requirements for review.', 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=800&q=80'),
  ('cooking_service', 'In-home meal preparation. Tell us about the menu, dietary needs, and occasion.', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80'),
  ('maid_laundry', 'Laundry, ironing, and garment care requests for your household. Final scope is reviewed with you.', 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?auto=format&fit=crop&w=800&q=80'),
  ('premium_home_cleaning', 'Thoughtful home cleaning for apartments and villas, with the requested rooms and priorities agreed before a visit.', 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80')
) AS content(id, description, image)
WHERE service.id = content.id
  AND (NULLIF(BTRIM(service.description), '') IS NULL OR NULLIF(BTRIM(service.image), '') IS NULL);

-- Older catalogue rows can have names and prices but no explanatory copy.
-- Backfill only empty fields from the related service, leaving curated package
-- descriptions and media untouched.
UPDATE service_packages AS package
SET
  description = CASE
    WHEN NULLIF(BTRIM(package.description), '') IS NULL
      THEN service.name || ' package. ' || service.description || ' The team will confirm the requested scope before the visit.'
    ELSE package.description
  END,
  image = CASE
    WHEN NULLIF(BTRIM(package.image), '') IS NULL THEN service.image
    ELSE package.image
  END,
  features = CASE
    WHEN package.features = '[]'::jsonb AND NULLIF(BTRIM(package.description), '') IS NULL
      THEN jsonb_build_array(service.name || ' service', 'Typical duration: ' || package.estimated_duration_minutes || ' minutes', 'Final scope confirmed before the visit')
    WHEN package.features = '[]'::jsonb AND NULLIF(BTRIM(package.description), '') IS NOT NULL
      THEN jsonb_build_array(package.description)
    ELSE package.features
  END
FROM services AS service
WHERE package.service_id = service.id
  AND (
    NULLIF(BTRIM(package.description), '') IS NULL
    OR NULLIF(BTRIM(package.image), '') IS NULL
    OR package.features = '[]'::jsonb
  );

-- The supplied cooking plan is the third card in the existing cooking package
-- set. Insert it only when that named plan is not already present.
INSERT INTO service_packages (
  service_id, name, description, base_price, currency,
  estimated_duration_minutes, is_active, image, features, display_order
)
SELECT
  'cooking_service',
  'Full Day, 6×/Week',
  'Full-day cooking support six days a week, billed monthly on a four-week cycle.',
  25402,
  'ETB',
  480,
  TRUE,
  COALESCE(NULLIF(BTRIM(service.image), ''), 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80'),
  '["Full-day cooking support", "Designed for families of 4+", "Same Etalem across your sessions", "Injera baking and kitchen cleaning are included"]'::jsonb,
  2
FROM services AS service
WHERE service.id = 'cooking_service'
  AND NOT EXISTS (
    SELECT 1 FROM service_packages AS package
    WHERE package.service_id = service.id
      AND lower(package.name) = lower('Full Day, 6×/Week')
  );
