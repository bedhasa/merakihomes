CREATE TABLE IF NOT EXISTS customer_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
  receipt_number TEXT NOT NULL UNIQUE,
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot)='object'),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customer_receipts_issued ON customer_receipts(issued_at DESC);
