ALTER TABLE service_packages
  ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS features JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='service_packages_features_array_check' AND conrelid='service_packages'::regclass) THEN
    ALTER TABLE service_packages ADD CONSTRAINT service_packages_features_array_check CHECK (jsonb_typeof(features)='array');
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_service_packages_active_order ON service_packages(service_id,is_active,display_order);
