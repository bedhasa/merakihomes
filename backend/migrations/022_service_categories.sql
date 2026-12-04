-- Introduces Category -> Service -> Package. Every existing service is parked
-- under the 'legacy' category so the NOT NULL constraint can be applied.
CREATE TABLE service_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_am TEXT,
  description TEXT NOT NULL DEFAULT '',
  description_am TEXT,
  image TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE services
  ADD COLUMN category_id TEXT REFERENCES service_categories(id) ON DELETE RESTRICT,
  ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN name_am TEXT,
  ADD COLUMN description_am TEXT;

ALTER TABLE service_packages
  ADD COLUMN name_am TEXT,
  ADD COLUMN description_am TEXT;

INSERT INTO service_categories(id,name,description,image,display_order,is_active)
VALUES('legacy','Legacy services','','',0,TRUE);

UPDATE services SET category_id='legacy';

ALTER TABLE services ALTER COLUMN category_id SET NOT NULL;

CREATE INDEX idx_services_category ON services(category_id, display_order);
