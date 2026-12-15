-- Every raid on the raid server (docs/coop.md C17). Device hosting is gone: the WebRTC
-- signals between party members and the party's host. A raid remembers its room, so a
-- player who reloads mid-raid goes back to it.
DROP TABLE party_signals;
ALTER TABLE parties DROP COLUMN host;
ALTER TABLE raids ADD COLUMN room TEXT;
