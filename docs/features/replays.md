# Replays

A raid can be run again exactly, from a recording the raid server makes, so the owner can see a reported bug, a crash or a suspicious kill as it happened: every character, the AI's included, and the raid as any one player saw it. Players never see it.

## Rules

### What a recording holds
- **A recording is how the raid started and everything that reached its loop from outside**, in order: who joined, the inputs the loop took, connections coming and going, giving up. The screens each player has open are kept beside them, for the viewer: they reach the room, never the loop, so the raid runs the same without them. Nothing the sim works out is stored, the AI's doings included: the same code and content work it out again.
- **Everything that changes what the sim does goes through the recorder** (`RaidLoop.recordTo`). A new way into the loop that isn't recorded makes every replay drift.
- **Nothing in the sim may be random but the raid's own RNG**, nor read a clock. The spread's secret is drawn outside it and recorded.
- **The sim does its own math** (`packages/shared/src/math.ts`: `dsin`, `dcos`, `datan2`, `dexp`, `dlog`, `dpow`): the raid server's runtime, Node and a browser disagree in the last bit of every trig, exponential and log function and of non-whole powers, and agree only on arithmetic and square roots, which these are built from. A lint rule refuses the engine's in `sim`, `net`, `nav`, `world` and `inventory`. The map compiler is outside it: a replay uses the raid server's own compiled maps.
- **A hash of the state is kept each second** (`HASH_TICKS`), so a replay that drifts says at which second. It covers what goes wrong first (the RNG, who is where, how hurt), not the whole state: a whole-state hash would cost the raid server a serialization a second.
- **A recording starts from the raid's beginning or from a checkpoint.** A raid carried on after a reset is a new recording from the checkpoint it resumed, and the recording before it ends at that checkpoint: what ran between the checkpoint and the reset never happened.
- **Only the build that made a recording replays it exactly.** It names the shared code's build and the map; a replay runs on that build and that content, never on today's: a drifted raid looks real and shows deaths that never happened.

### Keeping it
- **The raid server stores the recording in parts with each checkpoint, in one write**, so a recording never runs past what a reset keeps. The last part is written when the raid stops.
- **Parts go to the API's database** over the room's own way in (`RaidResults.recording`), each kept once however often it's sent, under the room's name (`raids.room`). Part 0 of a recording is its head (format, build, map, start); the rest are its ops in order.
- **A recording never holds a room open or costs a result**: results are sent first, and parts the API won't take after `MOST_REC_TRIES` are dropped and recording stops.
- **Old recordings are dropped as new parts come** (`RECORDINGS.keepDays`).
- **The recorder keeps its own copy of each input**: the loop changes the one it took (the turn limit, the tick a shot is judged by).

### A player's view
- **A player's view is rebuilt, never stored**: a replay runs the loop itself, so it gives each connected player the very ticks and welcomes the raid sent them (`Replay.sent`, `Replay.welcomes`).

### The viewer
- **The viewer is the watch screen** (docs/coop.md Phase 7) with a replay in the room's place (`ReplayLink`): it is sent one player's view, the welcomes and ticks the raid sent them, so it shows what they saw and nothing they didn't.
- **It runs the raid again in the page, on the build that made each recording**: its replay kit's game code, content, compiled map and nav bake (the board serves them, `/replay-kit`), and it draws that map. The raid server's copy of a map leaves out what only the drawing needs, so a kit keeps the drawn map beside it, only if the two are the very same map; without one, today's scenery is drawn round the walls and doors the raid had, and the strip says so. A raid carried on by a deploy changes build with it. Without a kit it runs on this machine's build, and says so.
- **The watched player's screens open as they had them** (`screensOf`): what they searched, their inventory, map and quests, and the pickers. They're read off the recording, not the replay, so they work on any build. A recording from before screens were kept shows only what was being searched, which is an input.
- **It lives on the admin board's server only** (`/replay`, opened from the board's Recordings page): the game's build has none of it, and the game's API hands out no recording.
- **A player with no view has none to watch**: out of the raid, or their sockets gone. The strip says so and offers the others.
- **The free camera shows the whole raid** (`FREE_CAMERA`): every character, AI and players without a view included, with what the AI is doing. It is a character of the viewer's own, in the viewer's copy only, so the screen draws through it as through a player; the raid being replayed never holds it, and it flies while the replay is paused.
- **The free camera can follow a character**, any living one, AI included: it stays on them, the drag circles them and forward and back come nearer and go farther. Letting go leaves the camera where it is; one who leaves the raid is let go of.
- **The viewer goes to the free camera when no player has a view**, so a raid whose players are all out can still be watched.
- **The picture through a player's eyes is exactly what the raid sent them.** Anything more is the overlay's, drawn over it and switched by the viewer.
- **The overlay marks characters through walls** (`ReplayOverlay`), in any view: a box round each, their names and distances, and each AI's workings (its state, its route, who it's after and where it thinks they are). Each part has its own switch on the strip, kept between visits, and a range from the camera so a busy map stays readable.
- **The overlay reads the raid the replay is running**, not the view sent, so it shows who the watched player never saw. It never changes that raid.
- **The dead aren't marked**: the overlay is for who is still playing.
- **Jumping to a time runs the raid there unseen**, from the nearest snapshot before it, then gives the view whole.
- **The viewer keeps snapshots as the replay passes** (`Replay.snapshot`), and a second replay reads ahead to the raid's end in the background keeping them too, so a jump anywhere is quick soon after the viewer opens. The strip says how far it has read.
- **A snapshot is the whole loop copied, in memory only** (`RaidLoop.snapshot`): it carries on exactly as the raid ran, which a checkpoint can't, and it is never stored. It points at the map's world and nav without copying them, which holds because every tick sets them to its own doors and glass.
- **None of the loop's state may live in a closure**, or in the world or nav beyond what a tick sets from the sim: a snapshot would share it between two times of the raid. Tests hold the first; `scripts/bot-raids/run.mjs --replay` carries a real raid on from its snapshots and fails if it ends elsewhere.
- **It says when it can't be trusted**: a hash that differs, or a recording whose build has no kit here.
- **The Recordings page lists testers' raids too**, marked: unlike the board's figures, a recording is for finding a bug, and a scripted raid's serves.

### Analytics
- **A raid's recording is read for what the source can't record**: where its players went and its fights (`FactsTaker`). Deaths and killing blows stay recorded at the source (features/admin-board.md), which every raid has for good.
- **What's read is kept after the recording is gone** (`raid_facts`, one row a raid), so the figures span builds though a recording replays only on its own.
- **A raid is read on the build that made it, from that build's replay kit** (`scripts/replay-kit.mjs`): the game code bundled and the raid server's assets, kept on the developer's machine at each deploy of the raid server. Without the kit of its build a raid is passed over; the tree stands in while it is still that build.
- **Reading happens after each deploy** *(user's call)*: `deploy:all` ends with `scripts/raid-facts.mjs --remote`, which reads the raids recorded since the last. It never holds a deploy up, and it can be run at any time.
- **Only a raid whose replay matched every hash is read**: a drifted one would put players where they never were. A raid still coming in is left for next time.
- **The reader is today's, the game code the kit's**: it reads only what every build's state has (places, health, the tick's events), so a new figure can be read off older raids while their recordings are kept (`--again`).
- **A fight is who shot at or hurt whom, until none of them has for a while.** A shot that hit no one counts as at whoever it passed close to. Whether the one shot at knew is said only for an AI, whose mind the raid holds.
- **The board's Play page adds the facts up per map** in the browser: the time players spent in each part of it, and each fight from its first shot, which opens the viewer at that moment. Testers are left out unless asked for.

### Who sees it
- **Replays are for admins** *(user's call)*. Showing a dead player the killer's view tells their living party where the killer is.
- **If players ever get one, it shows only their own view** *(user's call)*.

## Decisions

- **One recording of inputs, replayed on the server's code**, not a video or a stream of positions: it is small, it holds everything, and it can't show what didn't happen.
- **The sim's own math, not replays kept to the raid server's runtime** *(user's call)*: a recording then replays anywhere, a browser viewer included, and a test in Node proves what the raid server does.
- **A phone never replays from inputs**: it is sent only its own view, and the full state would break the untrusted client rule.
- **A replay drives `RaidLoop`**, not a second copy of its tick: one path for the live raid and the replay, so they can't grow apart.
- **Jumps start from a copy of the loop, not from a checkpoint**: a checkpoint drops what a reset loses (inputs waiting, each player's view, the rewind), so a raid carried on from one runs differently from the raid recorded.
- **Refused inputs aren't recorded**: the recording holds what the loop took, so a replay skips the checks on arrival and the resends.

## Where it lives

- Code: `packages/shared/src/net/recording.ts` (`Recorder`, `Replay`, `stateHash`), `packages/shared/src/net/clone.ts` (a snapshot's copy), hooks in `packages/shared/src/net/raid-loop.ts`; the room's part in `packages/raid/src/index.ts` (`record`, `recParts`, `deliverRecording`); the API's in `packages/server/src/recordings.ts`
- Tests: `packages/shared/src/net/recording.test.ts`, `packages/server/src/recordings.test.ts`, `packages/client/src/replay/replay-link.test.ts`, `packages/client/src/replay/overlay.test.ts`, `packages/client/src/replay/screens.test.ts`
- Viewer: `packages/client/src/replay/` (`loadReplay`, `ReplayLink`, `ReplayBar`, `ReplayOverlay`, `screensOf`), entered from `packages/client/src/main.ts` at `/replay`; the board's page `packages/client/src/admin/recordings.tsx`, its routes in `packages/server/src/board.ts` (`/recordings`) and the kits' route in `scripts/admin.mjs`
- Analytics: `packages/server/src/raid-facts.ts` (the reader) and its test, `scripts/raid-facts.mjs`, `scripts/replay-kit.mjs`; the board's routes in `packages/server/src/board.ts` (`/facts`), its page `packages/client/src/admin/play.tsx` with `play-facts.ts`
- Tools: `scripts/bot-raids/run.mjs --replay` records bot raids on the real maps, replays them and fails on drift; `scripts/recording.mjs` lists the stored recordings and replays a room's from the database

## Open questions

- **Which raids are recorded** (all of them now) once there are many.
- **A recording carried on from a checkpoint holds that checkpoint**, which must fit one database value (`RECORDINGS.mostBytes`); a bigger one is refused and that recording lost. Far under it on today's maps.
- **The overlay's boxes are plain boxes**, not the body's outline, and a mark past the camera's far distance has its label but no box or lines.
- **Items are drawn from today's content**, in the viewer, though the raid runs on its own: one since deleted can't be drawn.
- **Kits live on one machine**: a deploy from another, or a lost folder, leaves that build's raids unread, and the viewer running them on another build.
- **Friendly fire and parties** aren't told apart in fights: two players in one fight count as a fight between players.
- **What the privacy policy says** once strangers play: recordings are inputs, never the screen, but they are tied to accounts.
