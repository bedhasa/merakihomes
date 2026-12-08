-- Add canonical categories when absent, preserving production customizations.
INSERT INTO service_categories(id, name, description, image, display_order, is_active)
VALUES
  ('cleaning', 'Cleaning', 'Home and commercial cleaning services.', 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80', 1, TRUE),
  ('home_maintenance', 'Home & Garden', 'Repairs, maintenance, and outdoor care.', 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80', 2, TRUE),
  ('family_care', 'Family Care', 'Childcare and companion support at home.', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80', 3, TRUE),
  ('cooking', 'Cooking', 'In-home meal preparation.', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80', 4, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Map only unassigned rows or rows placed in the migration-025 fallback.
-- Existing non-fallback mappings are production configuration and are kept.
UPDATE services SET category_id = CASE
  WHEN id IN ('premium_home_cleaning', 'maid_laundry', 'office_cleaning') THEN 'cleaning'
  WHEN id IN ('handyman_plumbing', 'gardening_outdoor') THEN 'home_maintenance'
  WHEN id IN ('elder_companion', 'childcare_nanny') THEN 'family_care'
  WHEN id = 'cooking_service' THEN 'cooking'
  ELSE category_id
END
WHERE id IN (
  'premium_home_cleaning', 'maid_laundry', 'office_cleaning',
  'handyman_plumbing', 'gardening_outdoor',
  'elder_companion', 'childcare_nanny', 'cooking_service'
)
AND category_id = 'legacy';

UPDATE service_categories SET is_active = FALSE, updated_at = now()
WHERE id = 'legacy'
  AND name IN ('Legacy services','Other Services')
  AND name_am = ''
  AND description = ''
  AND description_am = ''
  AND image = ''
  AND display_order IN (0,999)
  AND is_active = TRUE;
