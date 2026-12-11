-- One current reset token per customer. Replacing a token invalidates its predecessor.
ALTER TABLE customer_auth ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;

CREATE TABLE customer_password_resets (
  customer_id UUID PRIMARY KEY REFERENCES customer_auth(customer_id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_customer_password_resets_expiration ON customer_password_resets(expires_at);
