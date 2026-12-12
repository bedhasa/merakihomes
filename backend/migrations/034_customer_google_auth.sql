-- Google-only customer accounts have no local password credential.
ALTER TABLE customer_auth ALTER COLUMN password_hash DROP NOT NULL;

CREATE TABLE customer_google_auth (
  customer_id UUID PRIMARY KEY REFERENCES customer_auth(customer_id) ON DELETE RESTRICT,
  google_subject TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
