-- The profile page (features/profile-page.md): what a raid brought out new and found in raid,
-- at what a vendor pays (worth.ts gainedWorth). found_out counts every found item kept,
-- found items taken back in too, so it can't say what one raid gained. Null for raids from
-- before.
ALTER TABLE raids ADD COLUMN gained INTEGER;
