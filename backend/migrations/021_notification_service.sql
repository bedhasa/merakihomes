-- Centralized notification service: in-app feed, email (SMTP) and push (FCM).
-- `notifications` becomes the per-recipient feed item; `notification_deliveries` becomes the
-- transactional outbox drained by backend/notifications/worker.mjs. Neither table was written
-- to before this migration, so reshaping them is safe.

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS recipient_type TEXT NOT NULL DEFAULT 'guest';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS recipient_id UUID;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event TEXT NOT NULL DEFAULT '';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'booking';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS body TEXT NOT NULL DEFAULT '';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS data JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_url TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'en';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS entity_type TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS entity_id TEXT;

ALTER TABLE notifications ADD CONSTRAINT notifications_recipient_type_check
  CHECK (recipient_type IN ('customer','worker','staff','guest'));
ALTER TABLE notifications ADD CONSTRAINT notifications_category_check
  CHECK (category IN ('booking','proposal','payment','account','ops'));
ALTER TABLE notifications ADD CONSTRAINT notifications_locale_check CHECK (locale IN ('en','am'));
ALTER TABLE notifications ADD CONSTRAINT notifications_status_check
  CHECK (status IN ('pending','delivered','skipped','failed'));
ALTER TABLE notifications ADD CONSTRAINT notifications_channel_check
  CHECK (channel IN ('in_app','push','sms','email'));
ALTER TABLE notifications ADD CONSTRAINT notifications_account_recipient_check
  CHECK (recipient_type = 'guest' OR recipient_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_notifications_feed
  ON notifications(recipient_type, recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread
  ON notifications(recipient_type, recipient_id) WHERE read_at IS NULL;

ALTER TABLE notification_deliveries ADD COLUMN IF NOT EXISTS recipient_address TEXT;
ALTER TABLE notification_deliveries ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE notification_deliveries ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE notification_deliveries ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;
ALTER TABLE notification_deliveries ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;
ALTER TABLE notification_deliveries ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE notification_deliveries DROP CONSTRAINT IF EXISTS notification_deliveries_delivery_status_check;
ALTER TABLE notification_deliveries ADD CONSTRAINT notification_deliveries_delivery_status_check
  CHECK (delivery_status IN ('queued','sending','sent','delivered','failed','skipped'));
ALTER TABLE notification_deliveries ADD CONSTRAINT notification_deliveries_attempts_check CHECK (attempts >= 0);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_due
  ON notification_deliveries(next_attempt_at) WHERE delivery_status = 'queued';
CREATE INDEX IF NOT EXISTS idx_notification_deliveries_sending
  ON notification_deliveries(locked_at) WHERE delivery_status = 'sending';

CREATE TABLE IF NOT EXISTS push_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('customer','worker','staff')),
  recipient_id UUID NOT NULL,
  token TEXT NOT NULL UNIQUE CHECK (char_length(token) BETWEEN 20 AND 4096),
  platform TEXT NOT NULL CHECK (platform IN ('android','ios','web')),
  app_version TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  disabled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_devices_recipient
  ON push_devices(recipient_type, recipient_id) WHERE disabled_at IS NULL;

CREATE TABLE IF NOT EXISTS notification_preferences (
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('customer','worker','staff')),
  recipient_id UUID NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('booking','proposal','payment','account','ops')),
  channel TEXT NOT NULL CHECK (channel IN ('email','push')),
  enabled BOOLEAN NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (recipient_type, recipient_id, category, channel)
);

ALTER TABLE customers ADD COLUMN IF NOT EXISTS preferred_locale TEXT CHECK (preferred_locale IN ('en','am'));
ALTER TABLE worker_auth ADD COLUMN IF NOT EXISTS preferred_locale TEXT CHECK (preferred_locale IN ('en','am'));
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS preferred_locale TEXT CHECK (preferred_locale IN ('en','am'));
