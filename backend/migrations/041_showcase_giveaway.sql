CREATE TABLE showcase_giveaway_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  prize_description TEXT NOT NULL,
  max_winners INTEGER NOT NULL CHECK (max_winners > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE TABLE showcase_giveaway_entries (
  campaign_id UUID NOT NULL REFERENCES showcase_giveaway_campaigns(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  registration_at TIMESTAMPTZ NOT NULL,
  winner_sequence INTEGER,
  prize_status TEXT CHECK (prize_status IN ('WON','PENDING_REDEMPTION','REDEEMED')),
  redemption_details TEXT,
  redeemed_at TIMESTAMPTZ,
  PRIMARY KEY (campaign_id, customer_id),
  UNIQUE (campaign_id, winner_sequence),
  CHECK ((winner_sequence IS NULL AND prize_status IS NULL) OR (winner_sequence IS NOT NULL AND prize_status IS NOT NULL)),
  CHECK ((prize_status = 'REDEEMED' AND redeemed_at IS NOT NULL) OR (prize_status IS DISTINCT FROM 'REDEEMED' AND redeemed_at IS NULL))
);
CREATE INDEX showcase_giveaway_entries_order_idx ON showcase_giveaway_entries(campaign_id, registration_at, customer_id);

INSERT INTO showcase_giveaway_campaigns(campaign_key,name,starts_at,ends_at,prize_description,max_winners)
VALUES ('meraki-showcase-launch-2026','Meraki Showcase Launch Giveaway','2026-12-22T14:00:00+03:00','2026-12-23T14:00:00+03:00','One free Meraki home service',2);
