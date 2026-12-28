-- What a raid's replay tells about its play (docs/features/replays.md → Analytics): where
-- its players went and its fights, read off the recording by scripts/raid-facts.mjs on the
-- build that made it and kept here after the recording itself is gone. One row a raid, by
-- its room (raids.room): at is when the raid's recording ended, made when this was read,
-- v the format (raid-facts.ts FACTS_VERSION), data gzipped JSON (board-types.ts RaidFacts).
CREATE TABLE raid_facts (
  room TEXT PRIMARY KEY,
  map TEXT NOT NULL,
  build TEXT NOT NULL,
  at INTEGER NOT NULL,
  made INTEGER NOT NULL,
  v INTEGER NOT NULL,
  data BLOB NOT NULL
);
CREATE INDEX raid_facts_map ON raid_facts (map, at);
