-- Add the approved, most-booked cleaning subscription to the live package catalogue.
-- Existing package rows and bookings are preserved.
INSERT INTO service_packages (
  service_id,
  name,
  description,
  base_price,
  currency,
  estimated_duration_minutes,
  is_active,
  features,
  display_order
)
SELECT
  'premium_home_cleaning',
  'Weekly Care',
  'Two cleaning visits per week, billed on a four-week cycle. Select your home size to confirm the applicable monthly price.',
  5440,
  'ETB',
  120,
  TRUE,
  '["Most booked", "8 visits per month", "15% recurring discount", "Same assigned vetted worker", "Priority scheduling", "Free replacement worker if your worker is absent", "Monthly prices by home size: 1 bedroom 5,440 ETB; 2 bedroom 6,120 ETB; 3 bedroom 8,840 ETB; villa 12,920 ETB", "1-month minimum commitment"]'::jsonb,
  2
WHERE EXISTS (SELECT 1 FROM services WHERE id = 'premium_home_cleaning')
  AND NOT EXISTS (
    SELECT 1 FROM service_packages
    WHERE service_id = 'premium_home_cleaning' AND lower(name) = 'weekly care'
  );
