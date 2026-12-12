-- What a raid was worth (features/admin-board.md), at what a vendor pays: the gear taken in,
-- what came out of it (after the outcome, and less a paid exit), and of that what was found
-- in the raid. Null for raids from before.
ALTER TABLE raids ADD COLUMN worth_in INTEGER;
ALTER TABLE raids ADD COLUMN worth_out INTEGER;
ALTER TABLE raids ADD COLUMN found_out INTEGER;
