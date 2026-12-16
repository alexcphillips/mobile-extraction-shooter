-- Leaderboards (features/leaderboards.md): what the boards rank, kept as raids end and
-- profiles change, so a board reads ranks from here and never scans raids or parses
-- profiles. Periods: one row per account for all time (starts 0), for each calendar month
-- and for each week from Monday, UTC (starts: the period's first millisecond).

-- Raids played and players killed outside your party, per period. Filled by the trigger
-- below as a raid's end is written, whichever way it ends (the raid server's result, missing
-- in action, the board closing it), from what the server recorded.
CREATE TABLE board_stats (
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  starts INTEGER NOT NULL,
  raids INTEGER NOT NULL DEFAULT 0,
  -- Players killed, their own party left out (the result's `players`).
  kills INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, period, starts)
);
CREATE INDEX board_stats_period ON board_stats (period, starts);

-- AI killed, by enemy type, per period: the boss board reads the bosses' rows. Every type
-- is kept, so which types are bosses stays in content.
CREATE TABLE enemy_kills (
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  starts INTEGER NOT NULL,
  enemy TEXT NOT NULL,
  kills INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, period, starts, enemy)
);
CREATE INDEX enemy_kills_period ON enemy_kills (period, starts, enemy);

-- A raid counts once, when its end is first written, and only a played outcome: a wipe's
-- 'wiped' close isn't a raid played.
CREATE TRIGGER board_stats_raid_end
AFTER UPDATE OF ended_at ON raids
WHEN OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL
  AND NEW.outcome IN ('extracted', 'killed', 'mia')
BEGIN
  INSERT INTO board_stats (account_id, period, starts, raids, kills)
  SELECT NEW.account_id, p.period, p.starts, 1,
    coalesce(json_extract(NEW.result, '$.players'), 0)
  FROM (
    SELECT 'all' AS period, 0 AS starts
    UNION ALL
    SELECT 'month',
      CAST(strftime('%s', NEW.ended_at / 1000, 'unixepoch', 'start of month') AS INTEGER) * 1000
    UNION ALL
    SELECT 'week',
      CAST(strftime('%s', NEW.ended_at / 1000, 'unixepoch', 'start of day', '-6 days', 'weekday 1') AS INTEGER) * 1000
  ) AS p
  WHERE true
  ON CONFLICT (account_id, period, starts) DO UPDATE SET
    raids = raids + excluded.raids,
    kills = kills + excluded.kills;

  INSERT INTO enemy_kills (account_id, period, starts, enemy, kills)
  SELECT NEW.account_id, p.period, p.starts, json_extract(k.value, '$.enemy'), count(*)
  FROM (
    SELECT 'all' AS period, 0 AS starts
    UNION ALL
    SELECT 'month',
      CAST(strftime('%s', NEW.ended_at / 1000, 'unixepoch', 'start of month') AS INTEGER) * 1000
    UNION ALL
    SELECT 'week',
      CAST(strftime('%s', NEW.ended_at / 1000, 'unixepoch', 'start of day', '-6 days', 'weekday 1') AS INTEGER) * 1000
  ) AS p, json_each(coalesce(NEW.result, '{}'), '$.killed') AS k
  WHERE json_extract(k.value, '$.enemy') IS NOT NULL
  GROUP BY p.period, p.starts, json_extract(k.value, '$.enemy')
  ON CONFLICT (account_id, period, starts, enemy) DO UPDATE SET
    kills = kills + excluded.kills;
END;

-- The money board: what a profile is worth now (money, plus every item at what a vendor
-- pays), written with the profile (profiles.ts writeProfile). A write that doesn't set it
-- (a wipe, the market, the admin board) clears it, and the board works it out again
-- (leaderboards.ts fillWorth), so it never ranks a stale value.
ALTER TABLE profiles ADD COLUMN worth INTEGER;
CREATE INDEX profiles_worth ON profiles (worth);

CREATE TRIGGER profiles_worth_stale
AFTER UPDATE OF data ON profiles
WHEN NEW.worth IS OLD.worth AND NEW.worth IS NOT NULL
BEGIN
  UPDATE profiles SET worth = NULL WHERE account_id = NEW.account_id;
END;

-- The raids played before the boards, so nobody's history starts at zero. Players killed
-- weren't told from AI before, so those start at 0; the AI killed were recorded.
INSERT INTO board_stats (account_id, period, starts, raids)
SELECT account_id, period, starts, count(*)
FROM (
  SELECT account_id, 'all' AS period, 0 AS starts FROM raids
  WHERE ended_at IS NOT NULL AND outcome IN ('extracted', 'killed', 'mia')
  UNION ALL
  SELECT account_id, 'month',
    CAST(strftime('%s', ended_at / 1000, 'unixepoch', 'start of month') AS INTEGER) * 1000
  FROM raids WHERE ended_at IS NOT NULL AND outcome IN ('extracted', 'killed', 'mia')
  UNION ALL
  SELECT account_id, 'week',
    CAST(strftime('%s', ended_at / 1000, 'unixepoch', 'start of day', '-6 days', 'weekday 1') AS INTEGER) * 1000
  FROM raids WHERE ended_at IS NOT NULL AND outcome IN ('extracted', 'killed', 'mia')
)
GROUP BY account_id, period, starts;

INSERT INTO enemy_kills (account_id, period, starts, enemy, kills)
SELECT account_id, period, starts, enemy, count(*)
FROM (
  SELECT r.account_id, json_extract(k.value, '$.enemy') AS enemy, p.period,
    CASE p.period
      WHEN 'all' THEN 0
      WHEN 'month' THEN
        CAST(strftime('%s', r.ended_at / 1000, 'unixepoch', 'start of month') AS INTEGER) * 1000
      ELSE
        CAST(strftime('%s', r.ended_at / 1000, 'unixepoch', 'start of day', '-6 days', 'weekday 1') AS INTEGER) * 1000
    END AS starts
  FROM raids r, json_each(r.result, '$.killed') AS k,
    (SELECT 'all' AS period UNION ALL SELECT 'month' UNION ALL SELECT 'week') AS p
  WHERE r.ended_at IS NOT NULL AND r.outcome IN ('extracted', 'killed', 'mia')
    AND r.result IS NOT NULL
)
WHERE enemy IS NOT NULL
GROUP BY account_id, period, starts, enemy;
