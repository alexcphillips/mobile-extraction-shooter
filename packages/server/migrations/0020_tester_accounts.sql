-- Tester accounts (testers.ts): scripted players (scripts/raid-bench/server-bots.mjs) that
-- play on the live server. They're left off the rankings and the admin board's lists and
-- figures. Set only from the developer's machine (scripts/mark-tester.mjs), never by the game.
ALTER TABLE accounts ADD COLUMN tester INTEGER NOT NULL DEFAULT 0;
