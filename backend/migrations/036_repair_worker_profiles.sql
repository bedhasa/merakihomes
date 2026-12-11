-- Reconcile worker-profile objects from migration 024 when its version was
-- recorded without the corresponding schema changes. This forward migration
-- preserves data and is idempotent when 024 completed normally. The validation
-- below rejects same-name objects whose definitions conflict with 024.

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

CREATE UNIQUE INDEX IF NOT EXISTS workers_fayda_hash_unique
  ON workers(fayda_number_hash) WHERE fayda_number_hash IS NOT NULL;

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
CREATE INDEX IF NOT EXISTS idx_worker_work_history_worker
  ON worker_work_history(worker_id, display_order);

ALTER TABLE worker_documents
  ADD COLUMN IF NOT EXISTS issued_on DATE,
  ADD COLUMN IF NOT EXISTS review_reason TEXT NOT NULL DEFAULT '';

DO $migration$
DECLARE
  existing_definition TEXT;
BEGIN
  SELECT pg_get_constraintdef(c.oid, true)
    INTO existing_definition
    FROM pg_constraint c
   WHERE c.conrelid = 'public.worker_documents'::regclass
     AND c.conname = 'worker_documents_type_check';

  IF existing_definition IS NULL THEN
    ALTER TABLE worker_documents
      ADD CONSTRAINT worker_documents_type_check CHECK (document_type IN (
        'fayda_front','fayda_back','police_clearance','medical_certificate',
        'guarantee_letter','broker_agreement','training_certificate'
      ));
  ELSIF regexp_replace(existing_definition, '\s+', '', 'g') <>
        'CHECK(document_type=ANY(ARRAY[''fayda_front''::text,''fayda_back''::text,''police_clearance''::text,''medical_certificate''::text,''guarantee_letter''::text,''broker_agreement''::text,''training_certificate''::text]))' THEN
    RAISE EXCEPTION 'Existing worker_documents_type_check has an unexpected definition';
  END IF;
END;
$migration$;

CREATE TABLE IF NOT EXISTS worker_trainings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  issuer TEXT NOT NULL DEFAULT '',
  year INT CHECK (year BETWEEN 1950 AND 2100),
  document_id UUID REFERENCES worker_documents(id) ON DELETE RESTRICT,
  display_order INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_worker_trainings_worker
  ON worker_trainings(worker_id, display_order);

-- IF NOT EXISTS prevents duplicate DDL but does not prove that a same-name
-- column, table, index, or constraint has the definition required by 024.
-- Validate the resulting schema before the migration runner records version 036.
DO $validate_worker_profiles$
DECLARE
  mismatches TEXT;
BEGIN
  WITH expected(table_name, column_name, udt_name, nullable, default_kind, char_length) AS (
    VALUES
      ('workers','first_name','text','NO','empty_text',NULL),
      ('workers','fathers_name','text','NO','empty_text',NULL),
      ('workers','grandfathers_name','text','NO','empty_text',NULL),
      ('workers','gender','text','YES','none',NULL),
      ('workers','date_of_birth','date','YES','none',NULL),
      ('workers','phone','text','NO','empty_text',NULL),
      ('workers','address_subcity','text','NO','empty_text',NULL),
      ('workers','address_woreda','text','NO','empty_text',NULL),
      ('workers','address_kebele','text','NO','empty_text',NULL),
      ('workers','address_house_number','text','NO','empty_text',NULL),
      ('workers','education_level','text','NO','empty_text',NULL),
      ('workers','years_experience','int4','YES','none',NULL),
      ('workers','languages','_text','NO','empty_array',NULL),
      ('workers','languages_other','text','NO','empty_text',NULL),
      ('workers','live_arrangement','text','YES','none',NULL),
      ('workers','work_schedule','text','YES','none',NULL),
      ('workers','emergency_name','text','NO','empty_text',NULL),
      ('workers','emergency_relationship','text','NO','empty_text',NULL),
      ('workers','emergency_phone','text','NO','empty_text',NULL),
      ('workers','guarantor_name','text','NO','empty_text',NULL),
      ('workers','guarantor_relationship','text','NO','empty_text',NULL),
      ('workers','guarantor_phone','text','NO','empty_text',NULL),
      ('workers','guarantor_address','text','NO','empty_text',NULL),
      ('workers','bio','text','NO','empty_text',NULL),
      ('workers','bio_am','text','NO','empty_text',NULL),
      ('workers','fayda_number_encrypted','text','YES','none',NULL),
      ('workers','fayda_number_hash','text','YES','none',NULL),
      ('workers','fayda_last4','bpchar','YES','none',4),
      ('workers','fayda_verified_at','timestamptz','YES','none',NULL),
      ('workers','fayda_verified_by','uuid','YES','none',NULL),
      ('workers','consent_recorded_at','timestamptz','YES','none',NULL),
      ('workers','consent_recorded_by','uuid','YES','none',NULL),
      ('workers','agreement_signed_on','date','YES','none',NULL),
      ('worker_documents','issued_on','date','YES','none',NULL),
      ('worker_documents','review_reason','text','NO','empty_text',NULL),
      ('worker_work_history','id','uuid','NO','uuid',NULL),
      ('worker_work_history','worker_id','uuid','NO','none',NULL),
      ('worker_work_history','role','text','NO','none',NULL),
      ('worker_work_history','employer','text','NO','empty_text',NULL),
      ('worker_work_history','started_on','date','YES','none',NULL),
      ('worker_work_history','ended_on','date','YES','none',NULL),
      ('worker_work_history','referee_name','text','NO','empty_text',NULL),
      ('worker_work_history','referee_phone','text','NO','empty_text',NULL),
      ('worker_work_history','display_order','int4','NO','zero',NULL),
      ('worker_work_history','created_at','timestamptz','NO','now',NULL),
      ('worker_trainings','id','uuid','NO','uuid',NULL),
      ('worker_trainings','worker_id','uuid','NO','none',NULL),
      ('worker_trainings','name','text','NO','none',NULL),
      ('worker_trainings','issuer','text','NO','empty_text',NULL),
      ('worker_trainings','year','int4','YES','none',NULL),
      ('worker_trainings','document_id','uuid','YES','none',NULL),
      ('worker_trainings','display_order','int4','NO','zero',NULL)
  )
  SELECT string_agg(format('%I.%I', e.table_name, e.column_name), ', ' ORDER BY e.table_name, e.column_name)
    INTO mismatches
    FROM expected e
    LEFT JOIN information_schema.columns c
      ON c.table_schema = 'public'
     AND c.table_name = e.table_name
     AND c.column_name = e.column_name
   WHERE c.column_name IS NULL
      OR c.udt_name <> e.udt_name
      OR c.is_nullable <> e.nullable
      OR c.character_maximum_length IS DISTINCT FROM e.char_length
      OR CASE e.default_kind
           WHEN 'none' THEN c.column_default IS NOT NULL
           WHEN 'empty_text' THEN regexp_replace(coalesce(c.column_default, ''), '\s+', '', 'g') <> quote_literal('') || '::text'
           WHEN 'empty_array' THEN regexp_replace(coalesce(c.column_default, ''), '\s+', '', 'g') <> quote_literal('{}') || '::text[]'
           WHEN 'zero' THEN regexp_replace(coalesce(c.column_default, ''), '\s+', '', 'g') NOT IN ('0','0::integer','0::int4')
           WHEN 'now' THEN regexp_replace(lower(coalesce(c.column_default, '')), '\s+', '', 'g') <> 'now()'
           WHEN 'uuid' THEN regexp_replace(lower(coalesce(c.column_default, '')), '\s+', '', 'g') <> 'gen_random_uuid()'
           ELSE TRUE
         END;

  IF mismatches IS NOT NULL THEN
    RAISE EXCEPTION 'Worker profile columns have missing or conflicting definitions: %', mismatches;
  END IF;

  WITH expected(index_name, table_name, is_unique, key_one, key_two, predicate_kind) AS (
    VALUES
      ('workers_fayda_hash_unique','workers',TRUE,'fayda_number_hash',NULL,'fayda_not_null'),
      ('idx_worker_work_history_worker','worker_work_history',FALSE,'worker_id','display_order','none'),
      ('idx_worker_trainings_worker','worker_trainings',FALSE,'worker_id','display_order','none')
  )
  SELECT string_agg(e.index_name, ', ' ORDER BY e.index_name)
    INTO mismatches
    FROM expected e
    LEFT JOIN pg_class idx
      ON idx.relname = e.index_name
     AND idx.relnamespace = 'public'::regnamespace
    LEFT JOIN pg_index ix ON ix.indexrelid = idx.oid
    LEFT JOIN pg_class tbl ON tbl.oid = ix.indrelid
    LEFT JOIN pg_am am ON am.oid = idx.relam
   WHERE ix.indexrelid IS NULL
      OR tbl.relname <> e.table_name
      OR NOT ix.indisvalid
      OR NOT ix.indisready
      OR ix.indisunique <> e.is_unique
      OR am.amname <> 'btree'
      OR ix.indnatts <> CASE WHEN e.key_two IS NULL THEN 1 ELSE 2 END
      OR pg_get_indexdef(ix.indexrelid, 1, TRUE) <> e.key_one
      OR (e.key_two IS NOT NULL AND pg_get_indexdef(ix.indexrelid, 2, TRUE) <> e.key_two)
      OR (e.predicate_kind = 'none' AND ix.indpred IS NOT NULL)
      OR (e.predicate_kind = 'fayda_not_null' AND regexp_replace(lower(pg_get_expr(ix.indpred, ix.indrelid)), '\s+', '', 'g') NOT IN ('(fayda_number_hashisnotnull)','fayda_number_hashisnotnull'));

  IF mismatches IS NOT NULL THEN
    RAISE EXCEPTION 'Worker profile indexes have missing or conflicting definitions: %', mismatches;
  END IF;

  WITH expected(table_name, constraint_name, local_column, foreign_table, foreign_column) AS (
    VALUES
      ('workers','workers_fayda_verified_by_fkey','fayda_verified_by','staff_users','id'),
      ('workers','workers_consent_recorded_by_fkey','consent_recorded_by','staff_users','id'),
      ('worker_work_history','worker_work_history_worker_id_fkey','worker_id','workers','id'),
      ('worker_trainings','worker_trainings_worker_id_fkey','worker_id','workers','id'),
      ('worker_trainings','worker_trainings_document_id_fkey','document_id','worker_documents','id')
  )
  SELECT string_agg(e.constraint_name, ', ' ORDER BY e.constraint_name)
    INTO mismatches
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM pg_constraint c
       JOIN pg_class src ON src.oid = c.conrelid
       JOIN pg_namespace src_ns ON src_ns.oid = src.relnamespace
       JOIN pg_class dst ON dst.oid = c.confrelid
       JOIN pg_namespace dst_ns ON dst_ns.oid = dst.relnamespace
       JOIN pg_attribute local_att ON local_att.attrelid = src.oid AND local_att.attname = e.local_column AND local_att.attnum > 0 AND NOT local_att.attisdropped
       JOIN pg_attribute foreign_att ON foreign_att.attrelid = dst.oid AND foreign_att.attname = e.foreign_column AND foreign_att.attnum > 0 AND NOT foreign_att.attisdropped
      WHERE src_ns.nspname = 'public'
        AND src.relname = e.table_name
        AND dst_ns.nspname = 'public'
        AND dst.relname = e.foreign_table
        AND c.conname = e.constraint_name
        AND c.contype = 'f'
        AND c.conkey = ARRAY[local_att.attnum]::smallint[]
        AND c.confkey = ARRAY[foreign_att.attnum]::smallint[]
        AND c.confdeltype = 'r'
        AND c.confupdtype = 'a'
        AND NOT c.condeferrable
        AND NOT c.condeferred
        AND c.convalidated
   );

  IF mismatches IS NOT NULL THEN
    RAISE EXCEPTION 'Worker profile foreign keys have missing or conflicting definitions: %', mismatches;
  END IF;

  WITH expected(table_name, constraint_name, column_name) AS (
    VALUES ('worker_work_history','worker_work_history_pkey','id'),
           ('worker_trainings','worker_trainings_pkey','id')
  )
  SELECT string_agg(e.constraint_name, ', ' ORDER BY e.constraint_name)
    INTO mismatches
    FROM expected e
   WHERE NOT EXISTS (
     SELECT 1
       FROM pg_constraint c
       JOIN pg_class tbl ON tbl.oid = c.conrelid
       JOIN pg_attribute a ON a.attrelid = tbl.oid AND a.attname = e.column_name AND a.attnum > 0 AND NOT a.attisdropped
      WHERE tbl.relnamespace = 'public'::regnamespace
        AND tbl.relname = e.table_name
        AND c.conname = e.constraint_name
        AND c.contype = 'p'
        AND c.conkey = ARRAY[a.attnum]::smallint[]
        AND NOT c.condeferrable
        AND NOT c.condeferred
        AND c.convalidated
   );

  IF mismatches IS NOT NULL THEN
    RAISE EXCEPTION 'Worker profile primary keys have missing or conflicting definitions: %', mismatches;
  END IF;

  WITH expected(table_name, constraint_name, normalized_definition) AS (
    VALUES
      ('workers','workers_gender_check','CHECK(gender=ANY(ARRAY[''female''::text,''male''::text]))'),
      ('workers','workers_years_experience_check','CHECK(years_experience>=0ANDyears_experience<=60)'),
      ('workers','workers_live_arrangement_check','CHECK(live_arrangement=ANY(ARRAY[''live_in''::text,''live_out''::text,''either''::text]))'),
      ('workers','workers_work_schedule_check','CHECK(work_schedule=ANY(ARRAY[''full_time''::text,''part_time''::text,''either''::text]))'),
      ('workers','workers_bio_check','CHECK(char_length(bio)<=400)'),
      ('workers','workers_bio_am_check','CHECK(char_length(bio_am)<=400)'),
      ('worker_trainings','worker_trainings_year_check','CHECK(year>=1950ANDyear<=2100)')
  )
  SELECT string_agg(e.constraint_name, ', ' ORDER BY e.constraint_name)
    INTO mismatches
    FROM expected e
    LEFT JOIN pg_constraint c
      ON c.conrelid = format('public.%I', e.table_name)::regclass
     AND c.conname = e.constraint_name
   WHERE c.oid IS NULL
      OR c.contype <> 'c'
      OR NOT c.convalidated
      OR regexp_replace(pg_get_constraintdef(c.oid, TRUE), '\s+', '', 'g') <> e.normalized_definition;

  IF mismatches IS NOT NULL THEN
    RAISE EXCEPTION 'Worker profile check constraints have missing or conflicting definitions: %', mismatches;
  END IF;
END;
$validate_worker_profiles$;
