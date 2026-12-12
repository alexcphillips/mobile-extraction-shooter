-- What the admin board's Engagement, Content and Economy pages read (features/admin-board.md).
-- Times are Unix milliseconds.

-- Why a profile was last written: every UPDATE of profiles sets it (writeProfile's `why`),
-- so the triggers below can say what a change in money came from.
ALTER TABLE profiles ADD COLUMN why TEXT;

-- Things that happened to a player, for the board. kind and what ref and n hold:
--   money: ref why, n the change (start: what a new profile began with)
--   xp:    ref why, n the XP after it
--   quest: ref the quest's id, n 1 accepted, 2 done
-- Written only by the triggers, in the same statement as the write they record.
CREATE TABLE events (
  id INTEGER PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT,
  n INTEGER NOT NULL
);
CREATE INDEX events_kind ON events (kind, at);
CREATE INDEX events_account ON events (account_id, kind, at);

CREATE TRIGGER profiles_money AFTER UPDATE OF data ON profiles
WHEN json_extract(NEW.data, '$.money') IS NOT json_extract(OLD.data, '$.money')
BEGIN
  INSERT INTO events (account_id, at, kind, ref, n)
  VALUES (NEW.account_id, NEW.updated_at, 'money', coalesce(NEW.why, 'other'),
    json_extract(NEW.data, '$.money') - json_extract(OLD.data, '$.money'));
END;

CREATE TRIGGER profiles_xp AFTER UPDATE OF data ON profiles
WHEN json_extract(NEW.data, '$.xp') IS NOT json_extract(OLD.data, '$.xp')
BEGIN
  INSERT INTO events (account_id, at, kind, ref, n)
  VALUES (NEW.account_id, NEW.updated_at, 'xp', coalesce(NEW.why, 'other'),
    json_extract(NEW.data, '$.xp'));
END;

-- A quest whose status changed to active or done (a wipe's clearing isn't one).
CREATE TRIGGER profiles_quests AFTER UPDATE OF data ON profiles
BEGIN
  INSERT INTO events (account_id, at, kind, ref, n)
  SELECT NEW.account_id, NEW.updated_at, 'quest', q.key,
    CASE json_extract(q.value, '$.status') WHEN 'done' THEN 2 ELSE 1 END
  FROM json_each(NEW.data, '$.quests') q
  WHERE json_extract(q.value, '$.status') IS NOT
    json_extract(OLD.data, '$.quests."' || q.key || '".status');
END;

CREATE TRIGGER profiles_start AFTER INSERT ON profiles
BEGIN
  INSERT INTO events (account_id, at, kind, ref, n)
  VALUES (NEW.account_id, NEW.updated_at, 'money', 'start', json_extract(NEW.data, '$.money'));
END;

-- The days (UTC, as days since 1970) each player played: the menu said it was there, or a
-- raid started. Filled from what's already known, so return rates have a history at once.
CREATE TABLE active_days (
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  PRIMARY KEY (account_id, day)
) WITHOUT ROWID;
CREATE INDEX active_days_day ON active_days (day);
INSERT OR IGNORE INTO active_days SELECT id, created_at / 86400000 FROM accounts;
INSERT OR IGNORE INTO active_days SELECT id, seen_at / 86400000 FROM accounts WHERE seen_at > 0;
INSERT OR IGNORE INTO active_days SELECT account_id, started_at / 86400000 FROM raids;

-- Errors caught on players' devices (client errors.ts). key groups the same error: its
-- message and where it was thrown, without line numbers.
CREATE TABLE client_errors (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES accounts (id) ON DELETE SET NULL,
  at INTEGER NOT NULL,
  key TEXT NOT NULL,
  message TEXT NOT NULL,
  stack TEXT,
  device TEXT,
  version TEXT,
  screen TEXT
);
CREATE INDEX client_errors_at ON client_errors (at);
CREATE INDEX client_errors_account ON client_errors (account_id, at);
