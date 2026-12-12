# Multiplayer to-do

Competitive PvP raids with strangers, with AI filling every raid. Friends find each other and queue together as a party (Phase 1).

**What the game is online (the user's calls, 2026-12-11):**
- **PvP raids with AI fill, one profile, no PvE mode at launch.** Every raid that can bring loot out is a PvP raid: whoever is queued, plus the map's AI. A raid starts on a timer and never waits for a full lobby, so a quiet hour means fewer players and more AI, not a longer queue. A PvE mode with its own profile may come later.
- **Every raid runs on Cloudflare**, in a Durable Object: the free plan while building, Workers Paid for release. The browser runs only the tutorial and a practice range, which bring nothing out. Device hosting (a player's browser running a party raid over WebRTC) is to be removed (C17).
- **The client is untrusted.** The server runs the raid, writes its results and judges hits; a client is sent only what its player could see or hear. The shortcuts in [features/raids.md](features/raids.md) → Trusted from the phone are the list to empty.

**Phones and PCs alike** (the user's requirement, 2026-10-31): the game is the same web page on both, so a party can be any mix of iPhones and PC browsers (Chrome, Edge, Firefox, Safari). Everything below must work on both; where they differ, it says so.

## How to use this file
Like roadmap.md: each item is sized for one Claude Code session ("Do multiplayer session C11 from docs/coop.md"). Tick it off, add short notes, and record changed rules or decisions in the feature docs.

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
  - Whether a friend is **online** (seen in the last 60 s), **in the menu**, **in a raid**, or **in a party**, and whether they're on a **phone or PC** (it helps pick the host, C4).
  - The menu sends a heartbeat (`POST /api/presence`) every 30 s while it's showing, stored as `accounts.seen_at` and `activity`; `GET /api/friends` returns them. Polling only while the menu is open keeps it well inside 100,000 requests a day.
  - *Done when* the friends screen shows who's online and what they're doing, correct within a minute.
- [x] **C3. Party and invites.**
  - A **party** is up to 4 accounts with a leader: D1 `parties` (`id`, `leader`, `created_at`) and `party_members` (`party`, `account`, `ready`, `device`: phone or PC). You're in at most one party; on your own you're a party of one, implicitly.
  - Routes: `POST /api/party/invites` (`friend`), `GET /api/party` (members, ready flags, invites to you), `POST /api/party/invites/:id/accept` and `/decline`, `POST /api/party/leave`, `POST /api/party/kick` (leader), `POST /api/party/ready`. An invite expires after 5 minutes. Only friends can be invited.
  - **Invite link too:** the leader can share a link (`/join/<code>`) that joins the party after sign-in. On a phone it opens the share sheet (`navigator.share`); on a PC, where that's often missing, a **copy link** button. With one friend this is the quickest way in, and it doesn't need them to be on the menu.
  - Main menu: a party strip (members, ready ticks, invite button), and an invite banner while the menu is open (picked up by the presence poll from C2; no push notifications).
  - The leader picks the raid; **Start** is enabled when everyone's ready. Until C5 lands, Start in a party of more than one says co-op isn't ready yet.
  - *Done when* you can invite a friend from the friends list or by link, they accept on their phone or PC, both see the same party, and both ready up.

- **Notes on C1–C3 (2026-10-31):**
  - Built together: migration `0003_social.sql` (`friends`, one row per pair with a unique index on the pair either way round, `accepted_at` null while it's a request; `parties`, `party_members`, `party_invites`; `accounts.seen_at` and `device`), `server/src/social.ts` (all the routes), the types and `SOCIAL` limits in shared `protocol.ts`, and on the client `social.ts`, `ui/friends-page.tsx` and `ui/party-strip.tsx` on the main menu. 11 server tests.
  - **Presence is one heartbeat:** `POST /api/presence` every 10 s while the menu shows (`PartyWatch`), and again when the page comes back into view. It replies with the party and invites, so invites show within about 10 s. About 360 requests an hour per player on the menu; nothing during a raid. "In a raid" comes from an open raid row started in the last 20 minutes, not a heartbeat.
  - **Phone or PC** is `(hover: hover) and (pointer: fine)` at the time of the heartbeat (`deviceKind`), so a touchscreen laptop with a mouse counts as a PC.
  - **The invite link** joins anyone who has it, friend or not (that's what makes it quicker than adding a friend). A party is made on the first invite or the first Invite link press; on your own you're in no party. The leader leaving passes the lead to the next to have joined; the last to leave breaks it up. The leader's raid pick is the party's; changing it clears everyone's ready.
  - **Away 30 minutes and you drop out of the party** (2026-11-13, the user's report: a party from last night was still there next day, stuck on ready). `dropAway` in `server/src/social.ts` runs on the heartbeat (before it marks you seen) and on `GET /api/party`. It removes every member, you included, not seen on the menu, not joined, no raid ended in `SOCIAL.awayMs`, and no open raid started within `awayMs + longestRaidMs`, so a long raid never counts as away. Coming back after hours leaves you on your own; the friend who's still away drops out of the old party too.
  - **The party drawer lists your friends online** (2026-11-10, the user's call: inviting from the friends page only was a chore). Under the party: friend requests to accept or decline, your online friends not in the party (online before in a raid) each with a **+** that invites them (it reads "Invited" after), a count of those offline, and **Add or manage friends**, which opens the friends page for adding by username and removing. The list is polled every heartbeat while the drawer is open (`useFriends` in `ui/friends.tsx`, shared with the friends page).
  - **The client knows the player's username, not their account id,** so the menu finds you among the members by username (unique ignoring case).
  - In a party of more than one, **Start raid is disabled** ("co-op raids are coming soon") until C5.
  - Not done: no push for invites (by design); the friends page doesn't refresh the party strip's view of who's in your party until the next heartbeat.

## What carries over from device hosting
Built for the device-hosted party raid (C5, C6), and still the rules on the server:
- **Sync** (shared `net/sync.ts`): `diff`, `apply` and `strip` work in place and match lists of things with ids by id, so the objects a client holds stay the same objects. A key set to `undefined` is sent as a deletion. `rng`, `events` (sent alongside), `ai` and `waves` are never sent; `LootContainer.searched` must never join them.
- **Presses** are listed once, in `PRESSES` (`play/coop.ts`): with no new input a press is cleared, and in a batch the last one set wins. A new press in `PlayerInput` goes there too.
- **Prediction** (`sim/predict.ts`): a player runs their own character ahead and reruns the inputs the server hasn't used yet, easing in any difference. Damage, reloads finishing, meds, doors and the inventory wait for the server. Rolls come from the input count (`PlayerInput.seed`), so both ends agree.
- **The cushion** (`net/cushion.ts`): both ends use what arrives one a tick, keeping a few in hand; inputs are never merged as they land.
- **A raid never pauses** for a player: settings, portrait and a hidden tab don't stop it.
- **Spectating after death** is first-person only, through a living teammate, with their HUD; never a free camera.
- **Other players are drawn as enemies are**, and auto-fire and aim assist never target a player (C19 may change aim assist).
- **Judging shots by what a player saw** (`Rewind`) moves to the server, using its own measure of the player's delay instead of `PlayerInput.seen`, which a client could fake (C16).

## Phase 2: fast enough for Cloudflare
The gate before the raid server: a raid has to fit a Durable Object's thread with room to spare.

- [ ] **C10. Raid benchmark.** From `scripts/raid-spike/bench.mjs`: Port and Calder run headless with their AI and 2, 6 and 10 scripted players, reporting the sim step, the diff and the per-player send cost per tick (mean, p99, worst), and the heap. A budget per map and player count, scaled for Cloudflare's slower CPU, that it fails over.
  - *Done when* it runs in a minute or two and its first numbers are noted here.
- [ ] **C11. Diff only what changed.** In the spike the diff walked the whole state every tick and cost more than the sim. The sim marks what it touches (entities, containers, ground items, doors, glass) and the diff visits only those.
  - *Done when* the benchmark's diff cost no longer grows with the size of the map, and the sync tests pass.
- [ ] **C12. The AI's worst ticks.** Late in a raid, as waves fill the map, single ticks spike far past the budget. Find the cause (path searches, wave spawns, sight checks) and spread it over ticks under a per-tick budget for AI work.
  - *Done when* the benchmark's worst tick in a full late raid fits the budget.
- [ ] **C13. What each player is sent.** Per player: only the entities, items and effects they could see or hear; sounds as coarse positions; other players' inventories never; their own state whole. A test checks that a player's stream holds nothing they couldn't perceive.
  - *Done when* the test passes and the benchmark's per-player cost fits with 10 players.

## Phase 3: the raid server
- [ ] **C14. Raid server on a Durable Object.** Its own Worker, apart from the API's. From the spike: the map's sim parts, its nav bake and the validated content built as assets; a portable raid loop under a thin Durable Object adapter; a 30 Hz interval (an object's clock moves only on I/O, so don't time ticks inside it); two sockets per player, each tick sent on both and taken from whichever brings it first; inputs sent on the two sockets in turn, each message carrying the last few inputs, so a stall on either costs nothing and the messages billed are one socket's; a location hint per raid.
  - **A raid's object shuts down the moment its last player is out** (a dead player still spectating counts as in): no raid runs on for the AI alone. Raids often end early, so this is most of the saving on the time objects are awake.
  - **The raid loop can host more than one raid**, though it runs one for now: packing small raids of one map into an object (sharing the map's world and nav) is the later saving, worth it only once the bill is large, since one reset ends every raid in it.
  - Scripted bot raids run under `wrangler dev`, which costs nothing; the free plan's quota is for tests over real networks.
  - *Done when* two browsers play a Port raid with its AI against the deployed object.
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

## Decided
- **Friendly fire is on** (the user's call, 2026-11-01): players' shots, knives and grenades hurt each other, as in Tarkov. Auto-fire and aim assist still never target a teammate. **Enemies never hurt each other** (the user's call, 2026-11-06): see design.md.
- **No name tags or teammate markers** (the user's call, 2026-11-01): nothing on screen says who's a friend: no teammate health on the HUD, no markers on the map tab. Like Tarkov, you tell friend from enemy by looking, and talking.

## Open questions
- **Raid size:** how many players per map, beside its AI? Set by the benchmark's budget (C10) and the map's spawns.
- **Voice or text chat?** Not planned. Strangers can't share a call, so a few quick pings ("here", "loot", "enemy") may matter more than chat. Text chat is easy on a PC and awkward on a phone.
- **Moderation before release:** reports, bans, and limits on new accounts (alts feeding the market).
- **Push notifications** for invites (web push needs the home-screen install and permission on iOS). Left out; the invite link covers someone who isn't on the menu.
