-- A raid's recording (docs/features/replays.md), as the raid server hands it over in parts:
-- room is the raid's room (raids.room), seg which recording of that room (one more each time
-- the raid was carried on from a checkpoint), seq the part. Part 0 is the recording's head
-- (its format, build, map and start), the rest its ops in order; each is gzipped JSON.
CREATE TABLE raid_recordings (
  room TEXT NOT NULL,
  seg INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  at INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (room, seg, seq)
);
CREATE INDEX raid_recordings_at ON raid_recordings (at);
