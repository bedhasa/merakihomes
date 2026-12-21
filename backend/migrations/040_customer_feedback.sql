ALTER TABLE contact_submissions
  ADD COLUMN IF NOT EXISTS submission_type TEXT NOT NULL DEFAULT 'contact',
  ADD COLUMN IF NOT EXISTS feedback_services TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS feedback_improve TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS feedback_ideas TEXT NOT NULL DEFAULT '';

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='contact_submissions_type_check' AND conrelid='contact_submissions'::regclass) THEN
    ALTER TABLE contact_submissions ADD CONSTRAINT contact_submissions_type_check CHECK (submission_type IN ('contact','feedback'));
  END IF;
END $$;
