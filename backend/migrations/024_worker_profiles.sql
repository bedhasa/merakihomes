-- Worker profiles: identity, contact, guarantor, experience and a public trust card.
-- Sensitive identity data (Fayda number) is stored encrypted; see backend/field-crypto.mjs.
-- Religion, ethnicity and marital status are deliberately never collected.
-- No deletion or anonymisation: all new foreign keys use ON DELETE RESTRICT.

ALTER TABLE workers
  ADD COLUMN IF NOT EXISTS first_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS fathers_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS grandfathers_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('female','male')),
  ADD COLUMN IF NOT EXISTS date_of_birth DATE,
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS address_subcity TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS address_woreda TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS address_kebele TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS address_house_number TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS education_level TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS years_experience INT CHECK (years_experience BETWEEN 0 AND 60),
  ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS languages_other TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS live_arrangement TEXT CHECK (live_arrangement IN ('live_in','live_out','either')),
  ADD COLUMN IF NOT EXISTS work_schedule TEXT CHECK (work_schedule IN ('full_time','part_time','either')),
  ADD COLUMN IF NOT EXISTS emergency_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS emergency_relationship TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS emergency_phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS guarantor_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS guarantor_relationship TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS guarantor_phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS guarantor_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '' CHECK (char_length(bio) <= 400),
  ADD COLUMN IF NOT EXISTS bio_am TEXT NOT NULL DEFAULT '' CHECK (char_length(bio_am) <= 400),
  ADD COLUMN IF NOT EXISTS fayda_number_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS fayda_number_hash TEXT,
  ADD COLUMN IF NOT EXISTS fayda_last4 CHAR(4),
  ADD COLUMN IF NOT EXISTS fayda_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS fayda_verified_by UUID REFERENCES staff_users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS consent_recorded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS consent_recorded_by UUID REFERENCES staff_users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS agreement_signed_on DATE;

CREATE UNIQUE INDEX IF NOT EXISTS workers_fayda_hash_unique ON workers(fayda_number_hash) WHERE fayda_number_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS worker_work_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  role TEXT NOT NULL,
  employer TEXT NOT NULL DEFAULT '',
  started_on DATE,
  ended_on DATE,
  referee_name TEXT NOT NULL DEFAULT '',
  referee_phone TEXT NOT NULL DEFAULT '',
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_worker_work_history_worker ON worker_work_history(worker_id, display_order);

ALTER TABLE worker_documents
  ADD COLUMN IF NOT EXISTS issued_on DATE,
  ADD COLUMN IF NOT EXISTS review_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE worker_documents
  ADD CONSTRAINT worker_documents_type_check CHECK (document_type IN (
    'fayda_front','fayda_back','police_clearance','medical_certificate',
    'guarantee_letter','broker_agreement','training_certificate'
  ));

CREATE TABLE IF NOT EXISTS worker_trainings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  issuer TEXT NOT NULL DEFAULT '',
  year INT CHECK (year BETWEEN 1950 AND 2100),
  document_id UUID REFERENCES worker_documents(id) ON DELETE RESTRICT,
  display_order INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_worker_trainings_worker ON worker_trainings(worker_id, display_order);
