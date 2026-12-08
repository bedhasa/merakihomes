-- Repair installations whose migration ledger recorded 022 while its catalogue
-- schema was later lost. Keep existing services and attach them to a safe
-- fallback category until the demo catalogue is seeded.
CREATE TABLE IF NOT EXISTS service_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_am TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  description_am TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE services
  ADD COLUMN IF NOT EXISTS category_id TEXT,
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS name_am TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description_am TEXT NOT NULL DEFAULT '';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'services_category_id_fkey'
      AND conrelid = 'services'::regclass
      AND NOT (
        contype = 'f'
        AND confrelid = 'service_categories'::regclass
        AND confdeltype = 'r'
        AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid='services'::regclass AND attname='category_id')]::smallint[]
      )
  ) THEN
    RAISE EXCEPTION 'services_category_id_fkey exists with an unexpected definition';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE contype='f'
      AND conrelid='services'::regclass
      AND confrelid='service_categories'::regclass
      AND confdeltype='r'
      AND conkey=ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid='services'::regclass AND attname='category_id')]::smallint[]
  ) THEN
    ALTER TABLE services
      ADD CONSTRAINT services_category_id_fkey
      FOREIGN KEY (category_id) REFERENCES service_categories(id) ON DELETE RESTRICT;
  END IF;
END $$;

ALTER TABLE service_packages
  ADD COLUMN IF NOT EXISTS name_am TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description_am TEXT NOT NULL DEFAULT '';

INSERT INTO service_categories(id, name, description, image, display_order, is_active)
VALUES ('legacy', 'Other Services', '', '', 999, FALSE)
ON CONFLICT (id) DO NOTHING;

UPDATE services SET category_id = 'legacy' WHERE category_id IS NULL;
ALTER TABLE services ALTER COLUMN category_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_services_category ON services(category_id, display_order);
