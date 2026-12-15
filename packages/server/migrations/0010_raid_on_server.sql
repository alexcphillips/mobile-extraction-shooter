-- A raid played on the raid server (docs/coop.md C16): set when its player is admitted to
-- the raid's room. Its result comes from the raid server only; the phone's /end is refused.
ALTER TABLE raids ADD COLUMN on_server INTEGER NOT NULL DEFAULT 0;
