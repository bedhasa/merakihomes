-- DESTRUCTIVE: removes the old 8-service catalogue and everything that hangs
-- off it (bookings, worker qualifications, packages, Agaz conversations, ...).
-- Every production row at the time of this migration is test data.
-- Take a production backup first, and run `npm run db:legacy-report` to see
-- which tables and how many rows will be removed.
TRUNCATE services, bookings, agaz_conversations CASCADE;

DELETE FROM service_categories;
