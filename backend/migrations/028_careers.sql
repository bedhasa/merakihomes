CREATE TABLE career_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 3 AND 140),
  department TEXT NOT NULL DEFAULT '',
  employment_type TEXT NOT NULL DEFAULT 'Full-time' CHECK (employment_type IN ('Full-time','Part-time','Contract','Temporary')),
  city TEXT NOT NULL DEFAULT 'Addis Ababa',
  sub_city TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  requirements TEXT NOT NULL DEFAULT '',
  application_fields JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(application_fields)='array'),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','closed')),
  created_by UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
CREATE INDEX idx_career_jobs_public ON career_jobs(status,published_at DESC);

CREATE TABLE career_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES career_jobs(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL CHECK (length(full_name) BETWEEN 2 AND 120),
  phone TEXT NOT NULL CHECK (length(phone) BETWEEN 7 AND 24),
  sub_city TEXT NOT NULL CHECK (length(sub_city) BETWEEN 2 AND 80),
  answers JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(answers)='object'),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','reviewing','shortlisted','rejected','hired')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_career_applications_job ON career_applications(job_id,submitted_at DESC);

INSERT INTO permissions(id,description) VALUES
  ('careers.manage','Create, publish, and review career listings and job applications')
ON CONFLICT DO NOTHING;
INSERT INTO staff_role_permissions(role_id,permission_id)
SELECT id,'careers.manage' FROM staff_roles WHERE id IN ('admin','operations')
ON CONFLICT DO NOTHING;

-- Career listings are business content and are created by authorized staff.
-- Never seed sample vacancies in a production schema migration.
