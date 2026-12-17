-- Leaderboards (features/leaderboards.md): boards rank over all time only. Prod is never
-- wiped and has no seasons, so a calendar month or week meant nothing to rank. The raid-end
-- trigger now files a raid under all time alone (period 'all', starts 0), and the month and
-- week rows go. The period and starts columns stay, always 'all' and 0: dropping key
-- columns would rebuild both tables for nothing.

DROP TRIGGER board_stats_raid_end;

CREATE TRIGGER board_stats_raid_end
AFTER UPDATE OF ended_at ON raids
WHEN OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL
  AND NEW.outcome IN ('extracted', 'killed', 'mia')
BEGIN
  INSERT INTO board_stats (account_id, period, starts, raids, kills)
  VALUES (NEW.account_id, 'all', 0, 1, coalesce(json_extract(NEW.result, '$.players'), 0))
  ON CONFLICT (account_id, period, starts) DO UPDATE SET
    raids = raids + excluded.raids,
    kills = kills + excluded.kills;

  INSERT INTO enemy_kills (account_id, period, starts, enemy, kills)
  SELECT NEW.account_id, 'all', 0, json_extract(k.value, '$.enemy'), count(*)
  FROM json_each(coalesce(NEW.result, '{}'), '$.killed') AS k
  WHERE json_extract(k.value, '$.enemy') IS NOT NULL
  GROUP BY json_extract(k.value, '$.enemy')
  ON CONFLICT (account_id, period, starts, enemy) DO UPDATE SET
    kills = kills + excluded.kills;
END;

DELETE FROM board_stats WHERE period <> 'all';
DELETE FROM enemy_kills WHERE period <> 'all';
