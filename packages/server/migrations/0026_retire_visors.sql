-- Visors stopped being items: a face shield or mask is part of some helmets' looks (shared
-- content/retired-visors.ts). Every open listing of a visor, or of a helmet with one fitted,
-- is canceled; the seller's next collect turns the visor into money in a Mail message
-- (market.ts). Open buy orders for one are canceled too, and refunded by the same collect.
UPDATE market_listings
SET canceled_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
WHERE canceled_at IS NULL
  AND remaining > 0
  AND (
    item IN ('anvil-faceplate', 'clearguard-riot-visor', 'face-shield', 'heavy-visor')
    OR json_extract(data, '$.fitted.item') IN ('anvil-faceplate', 'clearguard-riot-visor', 'face-shield', 'heavy-visor')
  );
UPDATE market_orders
SET canceled_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
WHERE canceled_at IS NULL
  AND remaining > 0
  AND item IN ('anvil-faceplate', 'clearguard-riot-visor', 'face-shield', 'heavy-visor');

-- The helmets that took one on got more durability: a listed one keeps its share of its max,
-- as a stored one does (shared profile.ts, format 35 to 36).
UPDATE market_listings
SET data = json_set(
  data,
  '$.durability',
  round(
    json_extract(data, '$.durability') * CASE item
      WHEN 'basalt-mk2-helmet' THEN 72.0 / 66
      WHEN 'heavy-helmet' THEN 66.0 / 60
      WHEN 'riot-helmet' THEN 34.0 / 30
      ELSE 47.0 / 42
    END,
    2
  )
)
WHERE item IN ('basalt-mk2-helmet', 'heavy-helmet', 'riot-helmet', 'sentry-sealed')
  AND remaining > 0
  AND json_extract(data, '$.durability') IS NOT NULL;
UPDATE market_listings
SET data = json_set(
  data,
  '$.max',
  round(
    json_extract(data, '$.max') * CASE item
      WHEN 'basalt-mk2-helmet' THEN 72.0 / 66
      WHEN 'heavy-helmet' THEN 66.0 / 60
      WHEN 'riot-helmet' THEN 34.0 / 30
      ELSE 47.0 / 42
    END,
    2
  )
)
WHERE item IN ('basalt-mk2-helmet', 'heavy-helmet', 'riot-helmet', 'sentry-sealed')
  AND remaining > 0
  AND json_extract(data, '$.max') IS NOT NULL;
