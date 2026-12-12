-- The player market (features/market.md). Times are Unix milliseconds.

-- A listing holds its item in escrow: data is the Item as it left the seller's stash, count
-- how many were listed and remaining how many are left to buy. item, type and category copy
-- the item's definition for searching. A cancelled or expired listing's remaining items go
-- back to the seller when they collect (returned_at).
CREATE TABLE market_listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  type TEXT NOT NULL,
  category TEXT,
  data TEXT NOT NULL,
  count INTEGER NOT NULL,
  remaining INTEGER NOT NULL CHECK (remaining >= 0 AND remaining <= count),
  price INTEGER NOT NULL CHECK (price > 0),
  fee INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  cancelled_at INTEGER,
  returned_at INTEGER,
  return_op TEXT
);
CREATE INDEX market_listings_open ON market_listings (item, price)
  WHERE cancelled_at IS NULL AND remaining > 0;
CREATE INDEX market_listings_seller ON market_listings (seller_id, created_at);

-- One row per purchase. Its total waits here for the seller to collect (collected_at), so a
-- sale never writes the seller's profile.
CREATE TABLE market_sales (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES market_listings (id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  buyer_id TEXT REFERENCES accounts (id) ON DELETE SET NULL,
  count INTEGER NOT NULL CHECK (count > 0),
  total INTEGER NOT NULL,
  sold_at INTEGER NOT NULL,
  collected_at INTEGER,
  collect_op TEXT
);
CREATE INDEX market_sales_listing ON market_sales (listing_id);
CREATE INDEX market_sales_uncollected ON market_sales (seller_id) WHERE collected_at IS NULL;

-- One row whose ok can't be null: a batch ends with "UPDATE batch_checks SET ok = (SELECT 1
-- WHERE <what must be true>)", and if it isn't, the update fails and the whole batch rolls
-- back (server market.ts, checkStatement).
CREATE TABLE batch_checks (
  id INTEGER PRIMARY KEY,
  ok INTEGER NOT NULL
);
INSERT INTO batch_checks (id, ok) VALUES (1, 1);
