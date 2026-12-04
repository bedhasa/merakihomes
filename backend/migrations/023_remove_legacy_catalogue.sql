-- DESTRUCTIVE: removes the old 8-service catalogue and everything that hangs
-- off it (bookings, worker qualifications, packages, Agaz conversations, ...).
-- Every production row at the time of this migration is test data.
-- Take a production backup first, and run `npm run db:legacy-report` to see
-- which tables and how many rows will be removed.
TRUNCATE services, bookings, agaz_conversations CASCADE;

DELETE FROM service_categories;

-- notifications and notification_deliveries have no foreign key to bookings, so
-- the TRUNCATE above leaves booking notifications behind (feed items pointing
-- at bookings that no longer exist). Remove them, deliveries first (FK).
-- Non-booking notifications (account, staff alerts, ...) are kept.
DELETE FROM notification_deliveries
 WHERE notification_id IN (
   SELECT id FROM notifications WHERE entity_type = 'booking' OR related_entity LIKE 'booking:%'
 );

DELETE FROM notifications WHERE entity_type = 'booking' OR related_entity LIKE 'booking:%';
