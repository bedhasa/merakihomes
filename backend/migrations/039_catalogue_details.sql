ALTER TABLE service_categories
  ADD COLUMN IF NOT EXISTS benefits JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE services
  ADD COLUMN IF NOT EXISTS detail_description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS suitable_for TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS requirements TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS exclusions TEXT NOT NULL DEFAULT '';

ALTER TABLE service_packages
  ADD COLUMN IF NOT EXISTS suitable_for TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS requirements TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS exclusions TEXT NOT NULL DEFAULT '';

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='service_categories_benefits_array_check' AND conrelid='service_categories'::regclass) THEN
    ALTER TABLE service_categories ADD CONSTRAINT service_categories_benefits_array_check CHECK (jsonb_typeof(benefits)='array');
  END IF;
END $$;
