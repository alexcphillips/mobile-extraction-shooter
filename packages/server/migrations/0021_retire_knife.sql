-- The knife and the vault stopped being items (shared sim/knife.ts). A loose knife could only
-- come from the admin board, but one listed on the market would have no item to come back as,
-- so any listing of one is emptied and closed. Money from past sales is still collected.
-- Profiles drop theirs in their own migration (shared profile.ts, format 30 to 31).
UPDATE market_listings
SET remaining = 0,
  canceled_at = coalesce(canceled_at, CAST(unixepoch('subsec') * 1000 AS INTEGER))
WHERE item IN ('knife', 'small-vault')
  AND remaining > 0;
