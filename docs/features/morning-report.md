# Morning report

The owner's daily read of the game: each morning, the most urgent, pressing, interesting and reassuring news from the admin board, by email, so they know how the game is doing without opening the board. A few things, bad and good, are sent the moment they happen. What's recorded is [monitoring.md](monitoring.md)'s; this is only how it reaches the owner.

## Rules

### What it says
- **Every morning, one report goes to the owner by email**, made by a scheduled Worker from the board's records of the day before, and timed for the owner's morning in their own timezone.
- **Most pressing first, one line each, a number beside the day before's, each linking to its board page:**
  - **Urgent:** new errors in the latest build, crashes, raid server resets or raids that failed, a quota close to running out, an object that never shut down, the API failing more than usual.
  - **Pressing:** integrity flags (economy checks, the players with the strongest cheat signals), errors growing day on day, matchmaking thinning (more raids with one human).
  - **Interesting:** players, new and returning; raids played; extracts and deaths per map; market activity; the day's standout raid.
  - **All clear:** what's fine is said outright ("no new errors", "costs inside the plan", "no resets"), so a quiet morning reads as good news, not as missing data.
- **The report is sent every day, even when nothing happened**: a morning without one means the reporter is broken.

### Right away *(user's call)*
These are emailed the moment they happen, and still appear in the next morning's report.
- **Trouble:** a quota close to running out (live raids would die before morning), and incidents that ruin the game for players: the raid server failing or resetting, players unable to sign in or start a raid, errors spiking in a build.
- **Good news:** a new player signing up, a new review of four stars or more, new feedback sent from the game, and a player starting their second raid (the first sign they came back).
- **Good news is gathered once it comes often**: past a handful an hour, each kind goes out as one email a while later instead of one per event, so success can't flood the inbox. Trouble is never gathered.
- An incident sends once when it starts and once when it ends, not again while it lasts.

### Privacy
- The email goes through Cloudflare to the owner's own address. Good news names the player by username at most.

## Decisions
- **A daily report, with only a short list sent right away** *(user's call)*: one read a morning, in order of what matters; interruptions only for what can't wait or is worth celebrating.
- **Email only, for now** *(user's call)*: Cloudflare sends to the owner's own verified address for free on any plan, and the email notifies the phone anyway. SMS always costs, and carriers' free email-to-text gateways are closing; a free push app (ntfy, Telegram, a Discord webhook) can be added later.

## Where it lives
- Code: not built yet ([roadmap.md](../roadmap.md) → Monitoring, MO-4): a scheduled Worker reading the board's records (`packages/server/src/board-insights.ts`).
- Tools: the admin board, `scripts/admin.mjs`.

## Open questions
- **The phone push app**, if email isn't enough *(waiting on the user)*.
- **Reviews** come from the App Store and Google Play, read through their own APIs once the game is listed.
- **Feedback from the game** isn't built yet; the right-away email waits for it.
- **The sending domain** *(waiting on the user)*: Email Routing needs a domain on the Cloudflare account; the game will want its own anyway (support and privacy pages for the App Store).
