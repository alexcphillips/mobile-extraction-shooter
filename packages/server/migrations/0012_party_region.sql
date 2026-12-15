-- Matchmaking (docs/coop.md C18): where a party's raid is made, from its leader's
-- continent when the raid started, so every member waits in the same region's queue.
ALTER TABLE parties ADD COLUMN region TEXT;
