# Monitoring

How the owner finds out the game is broken, slow, too costly or being cheated before players say so: errors and crashes on devices, the raid server's health on Cloudflare, what it costs, the economy's integrity, and whether matchmaking finds players. It's the owner's view on the admin board ([admin-board.md](admin-board.md)); players never see it. The open work is in [roadmap.md](../roadmap.md) → Monitoring.

## Rules

### Already recorded
The admin board's records hold, and aren't repeated here: errors nothing caught on a device and failures the game caught but couldn't recover from, each raid's frame rate and load time, every change to money, XP and quest status, and the days each player played. See [admin-board.md](admin-board.md) → What the game records for it.

### Devices
- **A tab the phone killed counts as a crash.** iOS ends a tab short of memory without any error, so a raid in progress is marked in storage and cleared on a clean exit; a mark found at the next launch is reported as a crash, with the raid, map and device.
- **WebGL context loss**, a failed asset or script load (an old page asking for a deployed build's files), and a screen that won't open are reported as errors, like any other.
- **Every report carries the build and the device** (phone or PC, browser, graphics setting), so a bad deploy shows as new errors in one build, and a phone-only crash shows as such.
- **The network as the player saw it** rides the raid's result: round trip, stalls on each socket and on the pair, reconnects. It's what tells whether two sockets and the lag-compensation cap are doing their job.
- **Rubber-banding is measured from both ends** (`RaidNet`, in the result's `net`): the phone counts how far its own character was put right (and the jumps too far to ease), the raid server counts the ticks it held a player for a missing input and the inputs it refused or merged. The board shows them per map as totals over minutes played, not medians, so a few bad raids show; the phone's half tells it's felt, the server's half tells why.
- **A raid's rubber-banding has a timeline** (`NetMark`, in `net.marks`), because totals can't say whether a stall came just before a death. Each side keeps its latest few marks on the raid's own clock: the raid server its stalls (no input from the phone), its own late ticks and resets; the phone its quiet spells (no tick heard), pulls, jumps, trims and freezes. A stall still running when the player dies is kept. The raid server makes the result on the tick of the death, so the phone sends new marks within seconds rather than with its usual perf. `scripts/raid-lag.mjs --raid <id>` prints it next to how the raid ended.
- **A player's shots are kept as both ends had them** (`RaidShots`, in the result's `shots`; the phone's count in `net`), because a report of shots that should have landed can't be settled from a player's memory. The raid server keeps how many it fired and how many struck someone, and for the latest few each one's outcome, how far back it was judged, how far back the phone said it saw, and whether it came on a trigger held through a stall. The phone counts the shots it drew as the player fired, those it drew striking someone, and those of them the raid server judged a miss (a `lost` mark on the timeline). The gap between the two ends is what the connection cost the player; `scripts/raid-lag.mjs --raid <id>` prints both, the shots in bursts on the timeline. The phone's count is a diagnostic, never trusted for anything the raid decides.

### The raid server
- **One record per raid, written when its object shuts down:** players and AI at their most, how long it ran, how each player left, resets and resumes from checkpoints, reconnects, and its ticks that ran late. Never per tick: the cost and the noise would bury what matters.
- **A tick's cost can't be timed inside a Durable Object**: its clock moves only on I/O. CPU per raid comes from Cloudflare's own figures for each invocation; cost per tick comes from the raid benchmark.
- **A raid that throws ends cleanly**: every player's result is saved from the last good state, and the error is reported with the raid's record.
- **The API Worker's errors and slow routes** come from Cloudflare's Workers logs, which are on.

### Cost and quotas
- **While on the free plan, the owner is warned before a daily quota runs out**, since calls fail once one does and live raids would die with them.
- **On Workers Paid, a billing alert is set** in the Cloudflare dashboard, and the board shows the cost per raid from Cloudflare's usage figures.
- **An object awake far longer than a raid can last is an alert**: it's a raid that never shut down, billing all the while.

### Integrity
- **The economy is checked for what no raid or trade could produce**: money or items jumping past what the player's raids and trades gave, one item in two places (needs item instance ids: [coop.md](../coop.md) C21), and market prices far from the rest, or trades between accounts that only trade with each other.
- **Cheat signals are recorded per player from the first PvP raid**: hit and headshot rates, reaction times, turning speeds near the server's limit, inputs the server's checks refused, and shots judged at the lag-compensation cap. They're recorded, not acted on (see Open questions).

### Matchmaking and players
- **Per queue: time waited, humans per raid, and raids that started with one human.** Few humans per raid is the sign to merge queues (regions, maps), not to wait longer.
- Retention, raid outcomes per map and where players die are the board's Engagement and Content pages; nothing new.

### The board shows everything *(user's call)*
- **Every record in this doc has a page or a panel on the admin board.** The morning report and anything sent to the owner only summarize it and link to it, never hold something the board doesn't.

### The morning report *(user's call)*
- Every morning the owner gets the board's most pressing news by email, and a few things right away: [morning-report.md](morning-report.md).

### Privacy
- Nothing recorded goes anywhere but the game's own server and Cloudflare's own logs, except the owner's morning report ([morning-report.md](morning-report.md)).
- Reports carry no free text a player typed, and keep only as long as the board looks back.
- The App Store's privacy labels list what's collected: diagnostics and gameplay, tied to the account.

## Decisions
- **Our own endpoints, not a third-party error service**: the data stays with the game, phones carry no extra SDK, and it fits the plan we pay for. The cost is building grouping and alerts ourselves; grouping exists (server `client-errors.ts`).
- **A crash is an unclean exit, found at the next launch**: on iOS it's the only sign a tab was killed.
- **One record per raid, not per tick**: enough to see a raid's health, cheap to write and read.
- **Cheat signals from the start of PvP**: thresholds need history, and signals recorded later can't be recovered.

## Where it lives
- Code: what's built is the admin board's: `packages/client/src/errors.ts`, `packages/client/src/play/frame-record.ts`, `packages/server/src/client-errors.ts`, `board-insights.ts`, `board.ts`; `packages/client/src/admin/`. The raid server's side comes with [coop.md](../coop.md) C14–C16.
- Database: `packages/server/migrations/0008_insights.sql`
- Tools: `scripts/admin.mjs`; `scripts/raid-spike/` (`wrangler tail` for a Durable Object's CPU per invocation).

## Open questions
- **What happens on cheat signals**: review by hand, automatic limits, or bans? The board's "No cheat hunting" was decided for PvE.
- **Errors before signing in** (the login screen, the tutorial) go unreported so there's no open endpoint to flood. With strangers arriving, a first run that fails costs the install: worth an endpoint limited by address?
- **High-volume records** (per-raid network figures at scale): D1, or Workers Analytics Engine.
