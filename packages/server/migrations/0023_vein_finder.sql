-- `ledx` took an id of our own, `vein-finder`. Every listing, buy order and fill of it, open
-- or not, is renamed with it, so one that comes back or is collected is the item that exists.
-- Profiles rename it in their own migration (shared profile.ts, format 32 to 33).
UPDATE market_listings
SET item = 'vein-finder',
  data = replace(data, '"ledx"', '"vein-finder"')
WHERE item = 'ledx';
UPDATE market_orders SET item = 'vein-finder' WHERE item = 'ledx';
UPDATE market_fills SET item = 'vein-finder' WHERE item = 'ledx';
