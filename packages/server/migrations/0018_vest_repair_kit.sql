-- The armor repair kit is the vest repair kit now (roadmap ID-13: a kit mends one kind, body
-- armor or helmets). Every listing of it, open or not, is renamed with it, so a canceled or
-- expired one comes back to its seller as the item that exists. Profiles rename it in their
-- own migration (shared profile.ts, format 27 to 28).
UPDATE market_listings
SET item = 'vest-repair-kit',
  data = replace(data, '"armor-repair-kit"', '"vest-repair-kit"')
WHERE item = 'armor-repair-kit';
