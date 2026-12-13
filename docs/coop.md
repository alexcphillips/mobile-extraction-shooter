# Multiplayer to-do

Competitive PvP raids with strangers, with AI filling every raid. Friends find each other and queue together as a party (Phase 1).

**What the game is online (the user's calls, 2026-12-11):**
- **PvP raids with AI fill, one profile, no PvE mode at launch.** Every raid that can bring loot out is a PvP raid: whoever is queued, plus the map's AI. A raid starts on a timer and never waits for a full lobby, so a quiet hour means fewer players and more AI, not a longer queue. A PvE mode with its own profile may come later.
- **Every raid runs on Cloudflare**, in a Durable Object: the free plan while building, Workers Paid for release. The browser runs only the tutorial and a practice range, which bring nothing out. Device hosting (a player's browser running a party raid over WebRTC) is to be removed (C17).
- **The client is untrusted.** The server runs the raid, writes its results and judges hits; a client is sent only what its player could see or hear. The shortcuts in [features/raids.md](features/raids.md) → Trusted from the phone are the list to empty.

**Phones and PCs alike** (the user's requirement, 2026-10-31): the game is the same web page on both, so a party can be any mix of iPhones and PC browsers (Chrome, Edge, Firefox, Safari). Everything below must work on both; where they differ, it says so.

## How to use this file
Like roadmap.md: each item is sized for one Claude Code session ("Do multiplayer session C11 from docs/coop.md"). Tick it off, add short notes, and record changed rules or decisions in the feature docs.

### Two tracks
- **Track 1, the raid server (C10–C21), comes first** (the user's call, 2026-12-12): Phases 2 to 4 below, in order. The next session is C14.
- **Track 2, client trust (T1–T3):** what a modified client can do outside a raid, at the end of this file. Run its sessions between Track 1's, or before strangers can sign up, whichever is sooner.
- **Most of what a client is trusted with today is in the raid**, and only Track 1 closes it: C16 and C17 replace the raid result the client sends (features/raids.md → Trusted from the phone). No stopgap checks go on the browser's raid result meanwhile; they'd be thrown away at C16.

### Old docs that mislead
Code and this file win. Anything written for device-hosted co-op or a solo PvE game is out of date, and still reads as current:
- "the co-op host", "the host is authoritative", "solo raids run on the phone", "PvE only", `pickHost`, WebRTC, TURN: the raid server replaces all of it.
- `tech/…` and `design/…` docs under the `docs-archive` tag, the shared-sim one most of all: written for device hosting.
- **A recent edit date doesn't mean a line was rechecked.** `git blame` shows a line's last edit; `git log -L <n>,<n>:<file>` shows when its claim was first written. Check a claim's age before trusting it, and fix or delete a stale one when you find it.

## Durable Object spike (2026-12-11)
Can a Durable Object run a raid, on the free plan? A throwaway Worker (`mes-do-spike`, its code in `scripts/raid-spike/`) ran Port with all its enemies and two scripted players over WebSockets, on the user's free account (confirmed: Cloudflare refuses a custom CPU limit on it).

**What it settled:**
- **The 10 ms free Workers CPU limit does not apply to a Durable Object.** One invocation used 127 s of CPU over a full 15-minute raid and ended `ok`; incoming WebSocket messages keep resetting the 30 s budget. A 15-minute raid fits the free plan's daily requests and duration many times over.
- **The nav and the content must be made ahead of time.** A live nav build of Port is seconds; the build bakes it, and the Durable Object fetches the bake, the content and the map's sim-only parts (no shapes or looks) from static assets, already validated. Whole compiled maps are too big for a 128 MB object.
- **Cloudflare's CPU ran the raid about 3× slower than an M1 Mac.** Diffing the state for each player cost more than the sim itself: one shared diff, sent every other tick, halved the CPU. Diffing only what changed is the next step (C11).
- **A Durable Object's clock stands still while code runs and moves on I/O**, not on timers: pace the raid with a plain 30 Hz interval, and don't time ticks from inside.
- **A raid no one is connected to must stop itself**; an abandoned one kept ticking until Cloudflare evicted it.

**The freezes are the network, not Cloudflare or the sim.** Freezes of up to 12 s, a few times in 15 minutes, came with and without the sim. Traced on one timeline: they hit one connection at a time (the other player's socket, from the same machine to the same object, kept flowing), a plain Worker's socket with no Durable Object froze as often, and they lined up with lost pings to Cloudflare's edge. That is TCP backing off after losses on the player's own connection; any WebSocket server would show it. A Durable Object speaks only WebSocket (TCP), so the fix has to live in the protocol: the two connections' stalls rarely overlapped, so **each player holds two sockets**, sends every input on both, and takes each tick from whichever brings it first. Tested for 10 minutes on a connection losing a seventh of its pings: a single socket's worst gap was 1.7 s, the pair's 0.55 s, with no gap over a second. It doubles the incoming messages, which makes requests, not duration, the free plan's tighter limit.

**Not explained:** in 2 of 6 long runs both players' sockets dropped (1006) at about 5 minutes while a plain Worker socket stayed up. Whether the object was reset or only its connections dropped wasn't caught. A raid server must reconnect players and checkpoint the state to the object's storage either way (C15).

## What Cloudflare decides for us
The limits our own code can't change, and how the plan meets each. Recheck them in the launch test (C20).
- **WebSocket only (TCP).** No UDP or WebTransport reaches a Durable Object, so a lost packet holds up everything behind it on that connection. Met by two sockets per player (above), snapshots that make older ones worthless, and a cap on lag compensation, so one player's bad connection costs only them.
- **One thread per raid, on a CPU about 3× slower than an M1 Mac, in 128 MB.** How many players and AI a raid holds is set by its cost per tick: the benchmark (C10) carries a budget, and every sim change is held to it. Workers Paid lifts the CPU limit per invocation, not the speed.
- **A deploy resets every Durable Object running the code**, ending every live raid. Met by raids in their own Worker, deployed rarely and apart from the API, and checkpoints a reset object resumes from (C15).
- **A raid lives where its object was created.** Placed by its queue's region with a location hint (C18), never by whoever connected first.
- **The free plan's daily quotas fail calls once spent.** For building and testing only; release is on Workers Paid.
- **A Durable Object is billed for the time it's awake (at a fixed 128 MB) and the messages it receives, not for CPU**, and data sent to players is free. So performance work buys room for players, not savings; the savings are objects that shut down when empty, queues that sleep, and fewer messages in (C14, C18).
- **The way out:** the raid server is a thin Durable Object adapter over a portable raid loop (sim, protocol, sockets), so the same raid could run under Node on another host if one of these limits ever bites.

## Phase 1: friends and the party
Social pieces first, so two accounts can find each other and agree to play together. All plain Worker + D1 routes.

- [x] **C1. Friends list.**
  - D1 migration: `friends` (`account`, `friend`, `status`: `pending` | `accepted`, `created_at`), one row per direction or one per pair (decide in the session; one per pair with a CHECK on order is tidier).
  - Routes (shared `protocol.ts` types, `signedIn`): `GET /api/friends` (accepted, incoming, outgoing), `POST /api/friends/requests` (`username`, case-insensitive, as accounts are), `POST /api/friends/requests/:id/accept` and `/decline`, `DELETE /api/friends/:id`.
  - Limits: at most 100 friends and 20 pending outgoing requests; asking someone who already asked you accepts theirs; no request to yourself. Errors are `ApiErrorCode`s.
  - Main menu: a **Friends** screen (lazily loaded like the vendors page): your list, incoming requests with accept/decline, an add-by-username field. Works by touch and by mouse and keyboard.
  - Server tests against the D1 stand-in.
  - *Done when* two accounts, on a phone and a PC, can add each other and both see the other in their list.
- [x] **C2. Presence.**
  - Whether a friend is **online** (seen in the last 60 s), **in the menu**, **in a raid**, or **in a party**, and whether they're on a **phone or PC**.
  - The menu sends a heartbeat (`POST /api/presence`) every 30 s while it's showing, stored as `accounts.seen_at` and `activity`; `GET /api/friends` returns them. Polling only while the menu is open keeps it well inside 100,000 requests a day.
  - *Done when* the friends screen shows who's online and what they're doing, correct within a minute.
- [x] **C3. Party and invites.**
  - A **party** is up to 4 accounts with a leader: D1 `parties` (`id`, `leader`, `created_at`) and `party_members` (`party`, `account`, `ready`, `device`: phone or PC). You're in at most one party; on your own you're a party of one, implicitly.
  - Routes: `POST /api/party/invites` (`friend`), `GET /api/party` (members, ready flags, invites to you), `POST /api/party/invites/:id/accept` and `/decline`, `POST /api/party/leave`, `POST /api/party/kick` (leader), `POST /api/party/ready`. An invite expires after 5 minutes. Only friends can be invited.
  - **Invite link too:** the leader can share a link (`/join/<code>`) that joins the party after sign-in. On a phone it opens the share sheet (`navigator.share`); on a PC, where that's often missing, a **copy link** button. With one friend this is the quickest way in, and it doesn't need them to be on the menu.
  - Main menu: a party strip (members, ready ticks, invite button), and an invite banner while the menu is open (picked up by the presence poll from C2; no push notifications).
  - The leader picks the raid; **Start** is enabled when everyone's ready.
  - *Done when* you can invite a friend from the friends list or by link, they accept on their phone or PC, both see the same party, and both ready up.

- **Notes on C1–C3 (2026-10-31):**
  - Built together: migration `0003_social.sql` (`friends`, one row per pair with a unique index on the pair either way round, `accepted_at` null while it's a request; `parties`, `party_members`, `party_invites`; `accounts.seen_at` and `device`), `server/src/social.ts` (all the routes), the types and `SOCIAL` limits in shared `protocol.ts`, and on the client `social.ts`, `ui/friends-page.tsx` and `ui/party-strip.tsx` on the main menu. 11 server tests.
  - **Presence is one heartbeat:** `POST /api/presence` every 10 s while the menu shows (`PartyWatch`), and again when the page comes back into view. It replies with the party and invites, so invites show within about 10 s. About 360 requests an hour per player on the menu; nothing during a raid. "In a raid" comes from an open raid row started in the last 20 minutes, not a heartbeat.
  - **Phone or PC** is `(hover: hover) and (pointer: fine)` at the time of the heartbeat (`deviceKind`), so a touchscreen laptop with a mouse counts as a PC.
  - **The invite link** joins anyone who has it, friend or not (that's what makes it quicker than adding a friend). A party is made on the first invite or the first Invite link press; on your own you're in no party. The leader leaving passes the lead to the next to have joined; the last to leave breaks it up. The leader's raid pick is the party's; changing it clears everyone's ready.
  - **Away 30 minutes and you drop out of the party** (2026-11-13, the user's report: a party from last night was still there next day, stuck on ready). `dropAway` in `server/src/social.ts` runs on the heartbeat (before it marks you seen) and on `GET /api/party`. It removes every member, you included, not seen on the menu, not joined, no raid ended in `SOCIAL.awayMs`, and no open raid started within `awayMs + longestRaidMs`, so a long raid never counts as away. Coming back after hours leaves you on your own; the friend who's still away drops out of the old party too.
  - **The party drawer lists your friends online** (2026-11-10, the user's call: inviting from the friends page only was a chore). Under the party: friend requests to accept or decline, your online friends not in the party (online before in a raid) each with a **+** that invites them (it reads "Invited" after), a count of those offline, and **Add or manage friends**, which opens the friends page for adding by username and removing. The list is polled every heartbeat while the drawer is open (`useFriends` in `ui/friends.tsx`, shared with the friends page).
  - **The client knows the player's username, not their account id,** so the menu finds you among the members by username (unique ignoring case).
  - Not done: no push for invites (by design); the friends page doesn't refresh the party strip's view of who's in your party until the next heartbeat.

## What carries over from device hosting
Built for the device-hosted party raid, which C17 removes, and still the rules on the server:
- **Sync** (shared `net/sync.ts`): `diff`, `apply` and `strip` work in place and match lists of things with ids by id, so the objects a client holds stay the same objects. A key set to `undefined` is sent as a deletion. What's never sent is `NEVER_SENT` (`net/state-sync.ts`): the server's own random numbers, AI minds and queues; `events` go alongside. `LootContainer.searched` must never join them. A keyed patch carries the ids only when the list's order changed.
- **Private by default** (`net/view.ts`): a new state key, character field or event type is sent to nobody until the view lists who sees it. A field others should see goes in `OUTSIDE`; a new event needs a rule in `eventsFor`; a key everyone sees alike goes in `SHARED` (`net/raid-sync.ts`), one each sees their own way in `PERSONAL`.
- **The touch rule** (`sim/touched.ts`): sim code that changes a loot container, a ground item or a door in place calls `touchLoot`, `touchGround` or `touchDoor`, because the raid server diffs those lists only where touched. Adding or removing one needs no touch. A missed touch shows up within a second as late and is listed in `StateSync.missed`; the sync tests and the raid benchmark fail on it.
- **Presses** are listed once, in `PRESSES` (`net/inputs.ts`): with no new input a press is cleared, and in a batch the last one set wins. A new press in `PlayerInput` goes there too.
- **Prediction** (`sim/predict.ts`): a player runs their own character ahead and reruns the inputs the server hasn't used yet, easing in any difference. Damage, reloads finishing, meds, doors and the inventory wait for the server. Rolls come from the input count (`PlayerInput.seed`), so both ends agree.
- **The cushion** (`net/cushion.ts`): both ends use what arrives one a tick, keeping a few in hand; inputs are never merged as they land.
- **A raid never pauses** for a player: settings, portrait and a hidden tab don't stop it.
- **Spectating after death** is first-person only, through a living teammate, with their HUD; never a free camera.
- **Other players are drawn as enemies are**, and auto-fire and aim assist never target a player (C19 may change aim assist).
- **Judging shots by what a player saw** (`Rewind`) moves to the server, using its own measure of the player's delay instead of `PlayerInput.seen`, which a client could fake (C16).

## Phase 2: fast enough for Cloudflare
The gate before the raid server: a raid has to fit a Durable Object's thread with room to spare.

- [x] **C10. Raid benchmark.** `node scripts/raid-bench/bench.mjs` (`--maps`, `--players`, `--secs`, `--repeat`, `--json`): each map and player count in its own process, players roaming then hunting the AI, and every queued wave slot due early so a short run reaches a full map. Times the step, the diff (per player in these first numbers; found once since C11) and the send per player; exits 1 over budget.
  - **The budget is one for every map and player count**, since the thread is the same: Cloudflare's tick time divided by the spike's 3× slowdown, with mean ≤ half a tick, p99 ≤ three quarters, worst ≤ two ticks (the cushion absorbs one late tick), and heap ≤ half the object's 128 MB. The bench then says which player counts fit each map, which answers Open questions → Raid size. Recheck the slowdown against Cloudflare's own figures at C14 and C20; it's measured on an M1, and a faster Mac passes too easily.
  - **First numbers** (M1, 40 s runs, ms per tick as mean / p99 / worst):

    | map, players | step | diff | total | verdict |
    |---|---|---|---|---|
    | Port, 2 | 1.6 / 2.5 / 4.2 | 3.2 / 3.9 / 8.5 | 4.8 / 6.4 / 10.2 | fits |
    | Port, 6 | 1.2 / 2.1 / 3.8 | 10.1 / 11.6 / 16.5 | 11.5 / 13.5 / 18.0 | over |
    | Port, 10 | 1.3 / 2.1 / 4.4 | 15.6 / 18.4 / 87.7 | 17.1 / 20.6 / 103.8 | over |
    | Calder, 2 | 0.2 / 0.5 / 1.3 | 1.3 / 1.7 / 2.7 | 1.5 / 2.3 / 3.4 | fits |
    | Calder, 6 | 0.2 / 0.6 / 1.7 | 4.2 / 4.8 / 23.5 | 4.5 / 5.9 / 23.8 | over (worst) |
    | Calder, 10 | 0.3 / 0.7 / 1.7 | 7.8 / 10.7 / 33.5 | 8.3 / 11.7 / 34.8 | over |
  - **What they say:** the diff is the whole problem. It's about 1.5 ms per player on Port and half that on Calder, so it grows with players and with the map's size, while the step stays under 2 ms. Sending (the JSON) is negligible, and so is the heap (under 50 MB). The worst ticks are diff ticks, a few times the p99, and vary between runs: likely GC from the diff's garbage. The overage is expected and C11 to C13 are the plan for it, so the work carries on as planned (the user's call, 2026-12-12); Workers Paid wouldn't help, since it runs on the same CPU, one thread per object. A run's means and p99s repeat within about 10%; its worst ticks don't.
  - **Not covered:** a 40 s run doesn't build up a late raid (bodies, dropped gear, many searched containers). C12 should run `--secs 900` once to see whether the step grows with raid age.
- [x] **C11. Diff only what changed.** `StateSync` (`net/state-sync.ts`) finds each tick's changes once, against one mirror, and every player's message is built from that patch (C13 filters it per player). Entities and the small parts are diffed whole every tick. Loot containers, ground items and doors are diffed only where the sim touched them (the touch rule above), plus a thirtieth of each list per tick as a recheck. `pmcLate` joined what's never sent.
  - **Why marks plus a recheck:** container and door writes are spread over looting, AI looting, doors and switches, so a missed touch is likely one day; the recheck makes it a late change and a failed test, never a lasting desync. The marks sit beside the state (a WeakMap), never in it, so saves and the network don't change, and touching costs nothing when nothing tracks.
  - **Numbers** (same session and Mac as each other, total ms per tick, mean / p99): Port with 2, 6 and 10 players 3.6 / 7.7, 2.9 / 6.3, 3.3 / 7.3, from 4.8 / 6.4, 11.5 / 13.5, 17.1 / 20.6; the diff about 1 ms on Port whatever the players. Calder's six cases all fit. Only Port with 10 is over, on a worst tick. The Mac was busier than in C10's run (step times from different sessions don't compare).
  - **What's left grows with what's alive, not the map:** entities are about three quarters of the diff, the same per entity on both maps, and the rest is the recheck slices. Raid size is now set by the AI and the step, not the sync.
  - **Device hosting still diffs per guest** (`CoopHost`): left as it is, since C17 removes it. A player who falls behind or reconnects needs a whole state or a run of patches from the server; that's C14 and C15's.
- [x] **C12. The AI's worst ticks.** The spikes weren't the AI: measured properly, every full 15-minute raid fits, so no AI work was spread over ticks and no per-tick AI budget was built.
  - **How it's measured now:** the raid is seeded and repeats exactly (Math.random too, which new armor draws from), so the bench runs each case `--repeat` times (default 2) and keeps each tick's least time. That leaves the tick's own work; the Mac's other work, which made the earlier worst ticks (they landed on different ticks every run, from 11 to 45 ms), drops out. GC pauses are timed apart and have their own limit (the worst-tick budget). `scripts/raid-bench/tick-profile.mjs <map> <players> <tick>` replays to a tick and profiles it.
  - **Full raids, worst repeatable tick / worst GC pause, ms on an M1:** Port with 2, 6 and 10 players 6.9 / 15.4, 6.5 / 16.2, 6.2 / 14.8; Calder with 10, 4.0 / 13.7 (budget 22.2 for both). Means don't grow with the raid's age.
  - **What the worst ticks are:** a wave spawning several AI at once, and every scripted player opening fire on one tick; each about a third of a Cloudflare tick. A GC pause is now the biggest single stall, so garbage made per tick is the thing to watch.
  - **For later, not needed yet:** `openDoorAhead` checks every door on the map for each walking AI each tick, the largest steady cost in the step that grows with the map. A grid lookup of nearby doors fixes it if a bigger map needs it.
- [x] **C13. What each player is sent.** `RaidSync` (`net/raid-sync.ts`) keeps each player's copy equal to their view of the raid (`net/view.ts`). The parts everyone sees alike (doors, glass, smokes, the clock) are found once a tick; characters, containers, ground items and their own raid records are diffed per player, only where something could have changed. The bench's per-player bytes fell to about a tenth.
  - **The view:** their own character whole. Others they can see: the outside only (pose, the gear that's drawn; no grids, ammo, durability or health but dead or alive), a body whole once in loot reach. Others they can only hear moving: a stand-in at a coarse place, enough for footsteps. Nobody else. Containers and ground bags show contents only in reach; ground items only inside the fog; the raid's per-player records (exits, quests, searches, wallet) their own only. Events: their own actions to them; damage and deaths to those involved and those who see the target; sounds within their range, and from a source they can't see, without who and with a coarse place (a power-of-two cell, about a tenth of the distance, as the AI hears).
  - **Seeing** is a clear line (glass and foliage seen through) to the head, chest or knees, from the eye or a little either side, with both moved ahead by their speed; tested every few ticks (less often for far pairs, not at all for a hidden pair while nobody moves and no door turns), and held half a second after it closes, so someone stepping out of a corner is already there. Up to the map's fog distance. **Hearing** uses the client's own footstep ranges, now shared (`STEP_RANGE`).
  - **Numbers** (M1, 40 s, least of 2 runs): Port with 10 players 2.3 ms a tick, the sync 1.1, on a quiet Mac; 4.7 on a busy one (the untouched step doubled with it). Every case fits.
  - **Left for later:** a container's not-yet-searched items are sent with the rest once in reach (refs use grid places, so hiding them needs placeholders: C21); grenades in flight go to everyone; a dead player spectating gets their own view, not their teammate's (C14 picks who they watch); the client doesn't play from a view yet (C17), and other characters' empty health and gear must not break it then.

## Phase 3: the raid server
- [ ] **C14. Raid server on a Durable Object.** Its own Worker, apart from the API's. From the spike: the map's sim parts, its nav bake and the validated content built as assets; a portable raid loop under a thin Durable Object adapter; a 30 Hz interval (an object's clock moves only on I/O, so don't time ticks inside it); two sockets per player, each tick sent on both and taken from whichever brings it first; inputs sent on the two sockets in turn, each message carrying the last few inputs, so a stall on either costs nothing and the messages billed are one socket's; a location hint per raid.
  - **A raid's object shuts down the moment its last player is out** (a dead player still spectating counts as in): no raid runs on for the AI alone. Raids often end early, so this is most of the saving on the time objects are awake.
  - **The raid loop can host more than one raid**, though it runs one for now: packing small raids of one map into an object (sharing the map's world and nav) is the later saving, worth it only once the bill is large, since one reset ends every raid in it.
  - Scripted bot raids run under `wrangler dev`, which costs nothing; the free plan's quota is for tests over real networks.
  - *Done when* two browsers play a Port raid with its AI against the deployed object.
  - **Built, run under `wrangler dev`; not deployed yet.** `RaidLoop` (`net/raid-loop.ts`) is the raid with no Cloudflare in it; `packages/raid` is the Worker (named mes-raids in Cloudflare) and its `RaidRoom` object. The raid Worker has no public route: a player's sockets go to the API's `/api/raid-room/<room>`, which signs them in, checks they belong in the room, reads their gear and quests from D1, admits them to the room over RPC, and forwards the socket with their account. Nothing a player sends but their inputs is used.
  - **Rooms** until matchmaking (C18): `party:<session>` for a party's raid, `solo:<raid id>` for a lone player's. The client goes to the server only with `?raidserver`, until C17.
  - **Starting:** a room waits for everyone expected to connect (or a short window), places each group at its own spawn with its players side by side, then puts the AI in clear of them, and holds the first tick until everyone has loaded the map. No one joins once it's running; a player who connects late, or comes back, is sent a whole new view.
  - **Ticking:** each timer callback runs the ticks real time says are due, a few at most, so a late interval doesn't slow the raid's clock; the clock is read once, at the start of the callback. The tick message has its tick number second (`{"t":"tick","n":…`), as the client reads it without parsing, to drop the other socket's copy.
  - **Assets:** `scripts/raid-assets.mjs` builds each server raid's map (sim parts only, `content/sim-map.ts`), its nav bake and the content, rebuilding a map only when it or the prefabs change. `npm run dev` runs the API and the raid Worker together.
  - **Deploying:** the raid Worker first (`npm run deploy -w @mes/raid`), since the API binds to it; after that each deploys on its own, and deploying the API never resets a raid.
  - **Tests:** `scripts/raid-bench/server-bots.mjs` (scripted players, a solo room each) and `scripts/raid-bench/party-browsers.mjs` (two browsers in one party raid; local only unless `--live`). The client gives its copy empty `noises`, which only the server uses.
- [ ] **C15. Checkpoints and reconnects.** The state goes to the object's storage every few seconds and is resumed after a reset (a deploy, an eviction). A player who drops stands in the raid for a grace period to reconnect, then counts as missing in action. Reproduce and explain the spike's drops at about 5 minutes.
  - *Done when* a deploy mid-raid and a player's lost connection both resume the raid.
- [ ] **C16. Results and hits from the server.** The object writes each player's result to D1 as they leave (extracted, killed, missing in action), and the client's `/end` goes. Hits are judged by the server's own measure of each player's delay, capped; inputs are checked for sane rates and turning speeds.
  - *Done when* features/raids.md → Trusted from the phone is empty.
- [ ] **C17. Every raid on the server.** The client plays every raid through the raid server, a lone player's included (one player plus the AI), reusing prediction and the cushion. The tutorial and the practice range stay in the browser and bring nothing out. Device hosting goes: WebRTC (`net/peer.ts`, `net/coop-link.ts`, the connection test), the TURN and signal routes and their tables, `pickHost`, and the host role in `play/coop.ts`.
  - *Done when* no raid that brings loot out runs in the browser.

## Phase 4: strangers
- [ ] **C18. Matchmaking with AI fill.** A queue per region and map, each a Durable Object. A raid starts on a timer with whoever is queued, parties kept together, each party at its own spawn, and its object placed in the queue's region. A Phase 1 party is how friends queue together. Queues use the WebSocket hibernation API, so a queue with players waiting costs nothing between messages; no raid starts without a player in it.
  - *Done when* two parties from different accounts land in one raid, and a lone player gets a raid on the timer.
- [ ] **C19. Fairness between phones and PCs.** Decide with the user: aim assist that works against players on touch, or queues split by input (which splits the players). Also the lag-compensation cap, and spawn fairness checked on every live map.
  - *Done when* the decisions are in this file and built.
- [ ] **C20. Launch test on Workers Paid.** Many raids at once from scripted players in several regions: CPU per raid, stalls, resets, and the cost per raid from the dashboard. Recheck "What Cloudflare decides for us". Set a billing alert in the Cloudflare dashboard before the first paid deploy, so a raid that never ends can't run up a bill.
  - *Done when* the numbers are noted here and the go or no-go for release is the user's.
- [ ] **C21. Raid details.** Loot checks in the sim require line of sight (pass the world into `canReach` and `gridOf`). Two players looting one container: a stale action fails; show it in the UI. Item instance ids if looting needs them. Admin cheats and spawner guns off in server raids outside dev.

## Track 2: client trust
Outside a raid, the server already decides vendors, the market, the Hangar and quests from item references, never a profile. What's left:

- **The rule for new code:** a route that takes something from the client and changes a profile lists, in its feature doc, what it checks and what it trusts. Anything it trusts goes on a list to empty, like features/raids.md → Trusted from the phone.
- [ ] **T1. Stash saves can't change an item's state.** `PUT /profile` checks counts (`itemGained`), money, quests, XP, standing, the Hangar and armor repairs, but `countItems` ignores an item's state. Likely open: `found` set on any item (found in raid, for quests and selling), and `left` or `durability` raised on items other than armor and repair kits (refilled meds, mended guns). Write a failing test for each first. Fix by checking every state field against the stored item, or, if there are more than a couple of holes, by replacing the whole-profile save with moves the server applies, as vendors and the market already work.
  - *Done when* a test for each state field refuses the edit.
- [ ] **T2. Limits on abuse.** Per account and per IP: sign-ups, friend requests, party invites, market listings, error reports. Use the free plan's rate-limiting rule or counters in D1; nothing may let one client fill D1 or spend the daily quota.
  - *Done when* a script hammering each route is refused without filling a table.
- [ ] **T3. Dev powers stay in dev.** The `ADMIN` flag gates the admin routes and free repairs on the server; the client has admin cheats and spawner guns. A test per power that the production Worker and build refuse it, and the deploy config checked. C21 does the same inside server raids.
  - *Done when* those tests pass.

## Decided
- **Friendly fire is on** (the user's call, 2026-11-01): players' shots, knives and grenades hurt each other, as in Tarkov. Auto-fire and aim assist still never target a teammate. **Enemies never hurt each other** (the user's call, 2026-11-06): see design.md.
- **No name tags or teammate markers** (the user's call, 2026-11-01): nothing on screen says who's a friend: no teammate health on the HUD, no markers on the map tab. Like Tarkov, you tell friend from enemy by looking, and talking.

## Open questions
- **Raid size:** how many players per map, beside its AI? Set by the benchmark's budget (C10) and the map's spawns.
- **Voice or text chat?** Not planned. Strangers can't share a call, so a few quick pings ("here", "loot", "enemy") may matter more than chat. Text chat is easy on a PC and awkward on a phone.
- **Moderation before release:** reports, bans, and limits on new accounts (alts feeding the market).
- **Push notifications** for invites (web push needs the home-screen install and permission on iOS). Left out; the invite link covers someone who isn't on the menu.
