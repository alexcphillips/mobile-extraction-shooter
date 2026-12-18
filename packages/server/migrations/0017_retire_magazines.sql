-- Magazine items were removed (roadmap ID-10: guns feed from loose rounds). Every open listing
-- of one is canceled; the seller's next collect turns it into money in a Mail message (server
-- market.ts, shared content/retired-magazines.ts). Listed guns keep their rounds.
UPDATE market_listings
SET canceled_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
WHERE canceled_at IS NULL
  AND remaining > 0
  AND item IN ('aa-12-mag', 'ak-74m-mag', 'akm-mag', 'aks-74u-mag', 'as-val-mag', 'aug-a3-mag', 'awm-mag', 'desert-eagle-mag', 'five-seven-mag', 'g18c-mag', 'g3-mag', 'k10-mag', 'm1911-mag', 'm250-mag', 'm416-mag', 'm9a3-mag', 'mag-stanag-20', 'mcx-spear-mag', 'mp5-mag', 'mp7-mag', 'mpx-mag', 'p226-mag', 'p90-mag', 'pkm-mag', 'r93-mag', 'rpk-16-mag', 'saiga-12-mag', 'scar-h-mag', 'sv-98-mag', 'svt-mag', 'ump45-mag', 'uzi-mag', 'uzi-pro-mag', 'vss-mag');
