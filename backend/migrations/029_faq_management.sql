CREATE TABLE IF NOT EXISTS faqs (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL CHECK (length(question) BETWEEN 3 AND 240),
  answer TEXT NOT NULL CHECK (length(answer) BETWEEN 3 AND 4000),
  question_am TEXT NOT NULL DEFAULT '',
  answer_am TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_faqs_public ON faqs(is_active,display_order,id);

INSERT INTO permissions(id,description)
VALUES ('faqs.manage','Create, edit, publish, and remove frequently asked questions')
ON CONFLICT(id) DO NOTHING;
INSERT INTO staff_role_permissions(role_id,permission_id)
SELECT id,'faqs.manage' FROM staff_roles WHERE id='admin'
ON CONFLICT DO NOTHING;
