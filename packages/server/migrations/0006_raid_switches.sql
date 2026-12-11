-- The admin board's map switches (scripts/admin.mjs): a raid switched on or off by hand. A
-- raid not here is as its content file says (raid-switches.ts).
CREATE TABLE raid_switches (
  raid TEXT PRIMARY KEY,
  open INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
