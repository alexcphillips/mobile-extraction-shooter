# Leaderboards

Ranked boards of players, the Rankings page off the main menu: something to measure yourself against strangers and friends between raids. A board is only as good as its trust, so every rank comes from what the server recorded, never from the client.

## Rules

### The boards
- **Player kills** (count): players killed outside your own party, as the raid server counted them. A party member you kill doesn't count, and AI never does.
- **Money** (money): what you have now: your balance, plus everything you own (stash, gear, pockets, the secure container, the quest pouch) at what a vendor pays, never market prices. It goes down as you spend. It's ranked as things stand now, so it has no period, and raids beside it are all time. Items listed on the market don't count until they come back.
- **Boss kills** (count), with a tab per boss and an "All bosses" tab first: bosses are content's boss-faction enemies that aren't another's guards (a boss's crew doesn't count as a boss). The boards list ranks you by the first tab.
- A raid counts once, when its end is written: survived, killed or missing in action. A wipe's close of an open raid isn't a raid played, and a wiped player starts the boards over.
- **Only what the server recorded counts**: kills from the raid server's result, worth from the profile the server holds; never a value the client sent.
- A player is listed only with something to show (a kill, a boss), and on Money only after a raid played, so accounts that never raided stay off it.

### The page

- **One board at a time**, picked from the boards list; each board in the list shows your rank on it for the chosen period and scope ("#412", or "Not listed"), from one call for all boards. A board is left out of that call only when no one is on it and you've played no raids in the period.
- **Period and scope are chips over the board:** all time, this month or this week; everyone or friends (you and your friends). A board ranked now (Money) shows no period chips. A tabbed board's tabs are a row of chips above them. The page opens where you last left it (board, period, scope, tab), on this week and everyone the first time.
- **Calendar periods:** a month or a week (from Monday, UTC) resets for everyone at the same moment.
- **Rows:** rank, name, raids played in the period (muted), the value right-aligned in tabular figures. One line per row on touch, two on a PC. No medal colors for the top three: the accent only means selected.
- **Your row is marked** with a raised fill and a small "you", in place when it's among the top rows, otherwise pinned in the board's foot so it's always on screen.
- **A board can have a minimum** of raids before it lists you. Under it, the foot says how far along you are, in muted, never danger red; the board's line under the chips states the minimum.
- **Ties share a rank**, and the next rank skips the places they took.
- **An empty board says so** in one line: no one yet for that period, or none of your friends yet.

## Decisions

- **No "this wipe" period** *(user's call)*: prod is never wiped, so periods are calendar ones.
- **Boards are defined in shared code, not content** *(user's call)*: each board needs its own scoring on the server, so a board can't exist without code. A board is an id, a title, a one-line description of what it counts, a format (money, ratio, count or percent), a minimum of raids, and whether it's ranked now or split by tabs.
- **The server sends the top rows plus your row** (`BOARD_TOP`), never the whole board; your rank on every board is a separate call for the boards list *(user's call)*.
- **One-line rows on touch** *(user's call)*: two-line rows left only three rows on a phone held sideways under the chips.
- **Player kills, Money and Boss kills** *(user's call)*. Money is net worth at vendor prices, by the user's choice over the risks raised: it means nothing per period, so it has none; it can be fed from alt accounts through the market; and it shows strangers who's worth hunting.
- **Named Rankings in the game**: "Leaderboards" didn't fit the main menu's button on a phone.
- **Ranks are read from tables kept as things change, never from raids or profiles:**
  - `board_stats` (raids and player kills) and `enemy_kills` (AI killed, by type) hold one row per player for all time and for each calendar month and week. A trigger on the raids table fills them as an end is written, so every way a raid ends counts the same and no route can forget to. Every enemy type is kept, so which ones are bosses stays in content.
  - `profiles.worth` is written with the profile. A write that doesn't set it (the market, a wipe, the admin board) clears it through a trigger, and the money board works out cleared worths when it's read, so it never ranks a stale value.
  - The top rows and yours come from one ranked query.
- **Player kills count only from results that carry them** (`players`); boss kills count from every recorded result.
- **Risks left open:** Money's market funneling and its hunting signal (above).

## Where it lives

- Code: `packages/shared/src/leaderboards.ts` (the contract, `BOARDS`, `periodStart`), `packages/shared/src/net/raid-loop.ts` (counting players killed outside the party), `packages/server/src/leaderboards.ts` (the routes, each board's scoring, the boss tabs, `fillWorth`), `packages/server/src/worth.ts` (`profileWorth`), `packages/server/migrations/0014_board_stats.sql` (the tables and their triggers), `packages/client/src/ui/leaderboards-page.tsx`, `packages/client/src/leaderboards.ts`, `packages/client/src/styles/boards.css`.
- Tests: `packages/server/src/leaderboards.test.ts` (order, ties, money as you spend, stale worth, boss tabs, your row, friends, periods), `packages/shared/src/net/raid-loop.test.ts` (party kills left out).
- Tools: `node scripts/seed-leaderboards.mjs` seeds the local dev database (`--clear` removes it); the page on made-up boards at `/uikit.html?page=leaderboards`.
