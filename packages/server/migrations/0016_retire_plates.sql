-- Plates were removed (roadmap ID-6: armor is one piece). Every open listing of a plate, or
-- of a carrier with plates in it, is canceled; the seller's next collect folds a carrier's
-- plates into it and turns plates into money in a Mail message (server market.ts,
-- shared content/retired-plates.ts).
UPDATE market_listings
SET canceled_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
WHERE canceled_at IS NULL
  AND remaining > 0
  AND (
    item IN ('ceramic-plate-4', 'ceramic-plate-5', 'ceramic-plate-6', 'pe-plate-3', 'steel-plate-3', 'steel-plate-4')
    OR json_extract(data, '$.plates') IS NOT NULL
  );
