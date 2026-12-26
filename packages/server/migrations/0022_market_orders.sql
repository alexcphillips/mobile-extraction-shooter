-- Buy orders on the player market (features/market.md → Buy orders). Times are Unix
-- milliseconds.

-- An order holds its money in escrow: count times price left the buyer's profile when it
-- was placed, with the fee. remaining is how many are still wanted. A canceled or expired
-- order's remaining money goes back to the buyer when they collect (refunded_at). item,
-- type and category copy the item's definition for searching, as a listing's do.
CREATE TABLE market_orders (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  type TEXT NOT NULL,
  category TEXT,
  count INTEGER NOT NULL,
  remaining INTEGER NOT NULL CHECK (remaining >= 0 AND remaining <= count),
  price INTEGER NOT NULL CHECK (price > 0),
  fee INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  canceled_at INTEGER,
  refunded_at INTEGER,
  refund_op TEXT
);
CREATE INDEX market_orders_open ON market_orders (item, price)
  WHERE canceled_at IS NULL AND remaining > 0;
CREATE INDEX market_orders_buyer ON market_orders (buyer_id, created_at);

-- One row per fill: a seller's items sold into an order. The seller is paid as it's made;
-- the items wait here for the buyer to collect (collected_at), so a fill never writes the
-- buyer's profile.
CREATE TABLE market_fills (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES market_orders (id) ON DELETE CASCADE,
  buyer_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  seller_id TEXT REFERENCES accounts (id) ON DELETE SET NULL,
  item TEXT NOT NULL,
  count INTEGER NOT NULL CHECK (count > 0),
  total INTEGER NOT NULL,
  filled_at INTEGER NOT NULL,
  collected_at INTEGER,
  collect_op TEXT
);
CREATE INDEX market_fills_order ON market_fills (order_id);
CREATE INDEX market_fills_uncollected ON market_fills (buyer_id) WHERE collected_at IS NULL;
