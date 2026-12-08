-- Migration 028 inserted clearly labeled demo rows as open. Keep these test
-- listings out of both the public careers feed and the management open list.
-- Preserve the rows for auditability; genuine openings are created in Management.
UPDATE career_jobs
SET status='draft', published_at=NULL, updated_at=now()
WHERE slug IN ('demo-housekeeping-professional','demo-customer-care-associate')
  AND (status<>'draft' OR published_at IS NOT NULL);
