# Admin board

The owner's view of the game, live or on this machine (`npm run admin`): who plays and how they get on, how content plays across every player, where money and items go, and the few changes an admin may make to a player. It isn't part of the game's build, and players never see it.

## Rules

### Changes to players
- The board may change a player's money, XP, vendor rep and items, close a stuck raid, reset a player and sign them out. Every change is logged and can be undone while the profile hasn't moved on.
- Quests and the Hangar are shown, never changed: the server refuses any change to them from the board.
- The live database is read only until unlocked on the page; the local one is always open.

### What the game records for it
- Every UPDATE of `profiles` sets `why`, the reason for the write (server `profiles.ts` `Why`). Triggers in the database turn changes in money, XP and quest status into `events` in the same statement, so no code path can change money unrecorded. A new writer must set `why`.
- The days each player played are noted when the menu says it's there and when a raid starts. They're days in UTC, and so are the Engagement, Content and Economy pages.
- Errors nothing caught on a player's device, and failures the game catches but can't recover from (a raid not saved, a screen that won't open), are reported once a session each, up to a few. Only signed-in players report, so a flood is one player's and is capped by the hour. Reporting never shows anything to the player or breaks anything when it fails.
- A raid sends how it ran (frame rate on average and at its slowest frames, load time, device, graphics setting) with its result. The first seconds and time away aren't counted. The server keeps it only if it's whole and in bounds, and never refuses a raid over it.
- A raid also sends the spawn it started from and where the player was when it ended, kept on the same terms. The server records what the gear taken in was worth and what came out of it after the outcome (less a paid exit), and of that what was found in raid, all at what a vendor pays.
- A death someone dealt records the killing blow, on the raid server: who, where it came from and, for a shot, where it struck. A report of being shot through a wall is settled from it. The map of deaths draws it for the death under the pointer.
- A vendor purchase records which offer, by vendor, place in the list and item, since offers have no ids; a sale records the items that went. Both are written in the same batch as the profile, so a refused or stale request records nothing. The board matches each record to one offer: its own place first, else an offer of the same item no other record has.
- Nothing recorded is sent anywhere but the game's own server.

### What the pages show
- Deleted maps' raids stay in the database; the pages show only maps still in the game.
- A page whose tables a deploy hasn't brought yet says so, rather than failing.
- Money's figures count only from when recording began; time to each level counts only players who joined since.
- **Tester accounts are left out of everything**: the player list, the overview's feed and deaths, and every figure on the insight pages. They're scripted players (load tests against the live server), not people, so counting them misstates the game. The Recordings page alone lists their raids, marked (features/replays.md).
- **The Play page** shows where players went and how their fights ran, per map, from what raids' recordings were read for (features/replays.md → Analytics). It leaves testers out like the rest, with a switch to count them: scripted raids are the only ones to look at before people play a build.

## Decisions
- **Triggers, not logging in each route**: complete by construction and atomic with the write, at the cost of each writer naming its `why`.
- **Read only for progress** *(user's call)*: quests and the Hangar are for looking at; changing them hid what really happened to a player.
- **Performance rides the raid's result**: no extra requests from a phone, and every figure belongs to a raid on a map.
- **Error reports need a session**: errors before signing in (the tutorial, the login screen) go unreported, in exchange for no open endpoint to flood.
- **Testers marked on the account, from the developer's machine only** (`accounts.tester`, `scripts/mark-tester.mjs`): the game has no way to set it, so a player can't hide; `scripts/raid-bench/server-bots.mjs` marks each bot it signs up. A username pattern was passed over, as a real player could pick one.
- **No cheat hunting** *(user's call, PvE for now)*: the board shows outliers for bugs and balance, not to catch players.

## Where it lives
- Code: `scripts/admin.mjs` (the board's server), `packages/server/src/board.ts`, `board-insights.ts`, `board-types.ts`, `client-errors.ts`; `packages/client/src/admin/` (`map-heat.tsx` draws a map's raids); the device side in `packages/client/src/errors.ts` and `play/frame-record.ts`
- Database: `packages/server/migrations/0008_insights.sql`, `0009_raid_values.sql`, `0020_tester_accounts.sql` (with `packages/server/src/testers.ts`); values from `packages/server/src/worth.ts`
- Tests: `packages/server/src/board.test.ts`, `insights.test.ts`; `packages/client/src/play/frame-record.test.ts`
