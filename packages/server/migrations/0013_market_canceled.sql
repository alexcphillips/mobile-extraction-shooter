-- American spelling (CLAUDE.md): the market's listing column takes the spelling the code
-- uses. 0007 keeps the old name because it has already run; SQLite renames the column in
-- the open-listings index too.
ALTER TABLE market_listings RENAME COLUMN cancelled_at TO canceled_at;
