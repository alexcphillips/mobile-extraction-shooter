# Level design: what we look for

How to design and review map layouts and environments for tactical play. Read this before laying out or reviewing an area.

**For the extraction mode's maps only** (the user's call, 2026-11-07), such as Port. Other modes would have their own goals, and these rules don't apply to them unless the user says so. It collects decisions made with the user. Where one is recorded in the archived design docs (`docs-archive` tag), that entry is the source; this page is the working summary. Add to it when a new principle is agreed.

## Principles

1. **High ground means two-way exposure, not a safe perch.** A roof, a rack top or a container stack should show you a lot of the area, and show you to a lot of it. Climbing up is a risk you choose. Avoid full cover up high that keeps the view: a covered tunnel or nook on a perch that looks out over a wide area undoes the risk. Check what can be seen from inside any cover up there. (Examples: the yard's `cans` roofs, the warehouse rack tops.)
2. **Getting down is quick; getting up is the commitment.** One or two ways up is fine, but a perch should have edges you can drop off (within the safe fall height below), so being spotted isn't a death trap.
3. **No single-entry traps by default.** A space with one way in should be a deliberate high-value pick, not the norm ("stores are not traps", design.md). Most spaces get two or more ways in, and pockets with loot in them get a second exit or an obvious warning that they're dead ends. **Key rooms are the exception (the user's call, 2026-11-10):** one way in, through the locked door. A separate way out may come later, not now.
4. **Close quarters: short lanes, quick corners, layers.** Lanes of about 8 m or less between corners, 1.5–3 m wide, mostly with more than one way in. Layer the space where you can: under and over (a pocket under a stacked deck, a tunnel through an open container), through (cut-throughs between aisles), and up (a nest you climb into). Keep squeezes of about 1 m rare, never the main route: a thumbstick camera is cramped in them.
5. **Sightlines: mostly mid-range, long lines are thin.** Most clear lines in a busy area run about 25 m (the yard's median is 25 m east-west and 29 m north-south). Longer lines exist as slits: along walls, between stock, under a ceiling over rack tops. Break any straight run longer than about 20–25 m with staggered cover (service corridor: longest straight about 22 m; service hall: four overlapping stacks across 80 m).
6. **Cover height means what it says.** Cover at 1.6 m or taller blocks a standing eye; anything lower is waist cover, however solid it looks. Things you can see through (rack shelves, bars, mesh, glass) make long thin lines on purpose. Bars stop about 22% of shots and mesh about 6%; glass can be shot out. **Hedges aren't primary cover (the user, 2026-11-15):** `planter-screen` and other hedges can be shot through, so don't make them a lane's main blocker. Use solid pieces that fit the place: kiosks, ad columns, billboards, vending machines, booths, art, walls, barriers. Outside, keep each solid top over 1.7 m (a jump's reach) or low enough to vault, so it isn't a step onto a roof.
6a. **No fake cover (the user's call, 2026-11-17).** A structural part that looks solid (a conveyor, a trough, a frame, legs, a log lying in the open) collides. Drawn-only is for small detail (seams, rails under 0.15 m, signs, chains) and for things deliberately out of reach. Where making it solid would open a route or a perch, decide that on purpose (a solid ramp can become a dead-end perch) rather than leaving it drawn. `scripts/map-fake-cover.mjs` finds them (tech/editors.md → Fake-cover scan). Kept-drawn exceptions get a reason in `scripts/mapkit/fake-cover-keep.json`, and in the map's doc. Parts inside a tilted solid's bounding box count as overlapping it in the overlap check, so a solid near a cone or a slope may have to stop short or be built from hidden upright boxes.
7. **Decide whether the AI can follow you.** The AI walks stairs and slopes, and climbs ladders marked for it (the ladder's "AI climbs"), but never other ladders, ledges, vaults or crouch-only spaces. So every raised spot is either:
   - **player-only on purpose** (a ladder lookout, a rack nest): the AI can still see and shoot you there, but can't come up, so don't scatter too many; or
   - **reachable by the AI** (stairs, a ramp, a ladder it climbs), so a fight can follow you up. Mark a ladder for the AI where it's a way through (a hatch into a tunnel), not a perch: a ladder the AI won't take becomes the safe way round it.

   Say which one you meant when you build it. Use the nav grid to confirm it.
8. **Risk should match reward.** Rich loot shouldn't sit in the safest, least-watched corner. Spawns and loot come last (the user places them), but the layout should leave somewhere to make a rich spot contested: exposure, a choke, or being en route to something noisy.
9. **Every area should have a reason to cross it,** and more than one way through. Areas link into loops (back routes, flanks, shortcuts) so players can rotate rather than funnel.
10. **Variety, not copy-paste.** Repeated modules (rack lanes, stores, container rows) each get their own arrangement and a tactical purpose. Identical copies read as filler and play the same everywhere.
11. **Uneven spacing, long crossings at the rich places (the user's call, 2026-11-12).** Space buildings unevenly: some close, some far, never a regular grid or an even ring round a center. Between high-value places, or around a very high-value one (the boss's ground, the richest loot), put a deliberately long or dangerous crossing on the fast route, with a slower covered way round. These are the named exceptions to an open-ground cap such as 40 m; elsewhere the cap holds.
12. **A cluster shares one grid (the user's call, 2026-11-12).** Buildings and yards that stand together line up: the same rotation, or square to it (90°). A building at a different angle needs open space around it so it reads as its own cluster; Check it as no two buildings or yards within 30 m of each other off-grid. Odd angles side by side read as messy. Angled pieces inside an area (container stacks, wrecks, cover rows) are detail, not buildings, and are fine.

## Planning a building

How to lay out a building's floors before any geometry is built. The rules are the user's calls, gathered while planning Harbor's Dorms and Customs. A map's own choices (which room goes where) stay in its doc.

### The plan sheet

- **A furnished sheet at scale comes first** *(the user's rule)*: every room, door, stair, window and piece of furniture at its true size, each room measured, shown to the user and reshaped with them before a wall is built. Reference sheets: `scripts/harbor-dorms-plan.mjs`, `scripts/harbor-customs-plan.mjs` (the header lists what the sheet can draw).
- **Borrowing from a proven classic level is fine:** take its ideas (how its buildings sit, how its floors flow), never its plan as drawn.

### Laid out as the real place works

- **No random scatter** *(the user's rule)*: every piece on a plan, indoors or in a yard, stands where the place's work would put it. Placing pieces one by one to break up views reads as scatter, however good the sightlines measure, and is rejected.
- **Find the place's order first, then furnish it:** what comes in, where it goes, what stands in rows. Racks and containers stand in parallel rows with one aisle width, docks line up with the aisles, desks and benches share a line. Repeated pieces keep one spacing.
- **Break long views with that order, not against it:** a wall between two halls, a gap in each row staggered from the next row's, a tunnel through a rack, a vehicle at work in a lane.
- **A big floor is split into halls you can tell apart,** each with its own job, not one hall filled with cover.
- Reference: `scripts/harbor-depot-plan.mjs`, where rows, docks and chutes come from shared spacings rather than coordinates typed one at a time.

### Rooms

- **No room smaller than the room rule** *(the user's call)*: at least 4 m wide and 19 m², and at least 55% of its floor walkable round its furniture; no tiny bathrooms. The numbers live in the plan script (`RULE`), and the sheet marks any room that breaks them.
- **Every room has a reason** for the building's job; a floor that can't be filled with reasons is shrunk or split, never padded. Each one's loot follows its job, and its value follows its exposure: a room by a side door stays plain.

### Halls and doors

- **Halls are open floor:** no door inside a hall or where two halls meet. A hall that reaches an outside wall ends in an outside door.
- **Halls loop.** A hall can snake round a room rather than dead-end, and a through room (a records hall, a briefing room) can close the loop on a floor.
- **A door goes where a route needs it,** never to fill a wall. Too many doors and small rooms is what made Port's floors a maze (features/maps/port-lessons.md).

### Stairs

- **Inside stairs stand in walled stairwells** *(the user's call)*, open at the foot and at the head. **Never a door in front of a stair** *(the user's rule)*.
- **A stair goes where people arrive:** off the hall or lobby behind the front door or a bridge, rising the way the building reads. Never out in the open mid-floor, and never in a room of its own with nothing else in it.
- **One open feature stair** in a hall is allowed per building, as its centerpiece.

### Windows

- **A few wide windows, each placed where a view earns it** *(the user's call)*: over a counter, onto an arrival point, into an atrium. Never a wall filled with small panes.
- **An atrium is walled round** with those windows, not an open balcony, unless the map says otherwise.
- **Bulletproof glass is rare and always wears its wire grid** (`bulletproof` on a pane or a wall opening): both sides see each other and neither can shoot, so it belongs where that standoff sends people round by another way in. Players trust that plain glass breaks, so never use one for the other's job.

### Loot rooms

- **The busy main room is unlocked with two ways in** *(the user's call)*: a high-traffic room is worth more to a map than another key room.
- **A key room sits one locked door deep, behind an ordinary room,** with no window on its outside walls *(the user's calls)*, so it can't be watched from outside. Its one way in is principle 3's exception.
- **A container meant to roll richer** (a key room's jewelry case) gets a low `empty` share where it's placed, not a new loot table.

### Wrecked rooms

- **A collapse is a route on purpose:** a fallen floor is a walkable way between floors and a second way into the room below, built from walkable collapse prefabs (`scripts/harbor-collapse-kit.mjs`) and proved with a walk test (`scripts/mapkit/collapse-kit.test.mjs`). It changes who reaches the room below, so weigh that room's loot again. The outside walls stay whole.

## Numbers that decide what's reachable

From `MOVEMENT` in `packages/shared/src/sim/movement.ts` and design.md. Check the code if these look stale.

| What | Value |
|---|---|
| Walk-up step | 0.45 m |
| Jump | 0.6 m; jump plus step mantles about 1 m |
| Jump, then vault (in the air) | ledges up to about 1.7 m above your feet |
| Vault over (from the ground) | 0.45–1.1 m high, up to 1 m deep, with a gap 0.8 m tall and 0.7 m wide above it |
| Vault's far side | its floor at most 1 m below your feet, so a climb over a wall too tall to vault from the ground needs a step on the far side as well as the near: steps up of about 1 m (a jump and mantle), the wall 0.45–1.1 m above the top step, a landing within 1 m below it |
| Landing on top from a vault | needs 0.8 m clear above the top across your path. A shelf or slab within 0.8 m above it blocks the vault. |
| Headroom | 1.8 m to stand, 1.2 m to crouch, 0.6 m prone. You can't jump while crouched. |
| Capsule | 0.35 m radius, so a gap needs about 0.75 m to pass |
| Safe fall | up to about 3.9 m (12.5 m/s); about 5 m bruises, about 7 m breaks both legs |
| Ladder | 2 m/s; it drops you 0.45 m past its top, onto whatever is there |
| Terrain slope | walked up to 45° (rise over run 1), walked down at any steepness. So steeper ground you can reach must have a walkable way back up, or it's a pit. Banks down to water: 35° or less from the top to below the deep line (the water level less 1.2 m), steep only below it |
| AI nav | 0.5 m cells, climbs 0.45 m, needs 1.8 m headroom (it doesn't crouch), slopes up to 45°; ladders marked for it link their foot to their top |
| AI sight | 120° view out to 70 m; full notice takes about 3 s at 25 m and 9 s at 50 m; crouching ×0.6 |
| Warehouse ceiling | 5.85 m west of x 60, 9.2 m in the high bay |
| Fall per drop-off step | keep to 3.3 m: drops of 3.6–3.7 m already cost a couple of leg HP in the sim |
| Doors in the nav grid | it's built with every door open both ways, and an open leaf stands its width out on either side of the wall and is solid. So keep about a door's width clear of furniture, stair feet and rails on the hinge side of every doorway. A leaf beside a stair foot cut the AI off from a whole upper floor (MT-6, 2026-11-10). And make a doorway at least 1 m wide: a narrower one leaves the AI a single cell to pass, and at some positions rounding shuts it out of the room. |
| Eye-height cover outdoors | measured in MT-7: a `log-pile-tall` blocks a standing eye only along its top log, and `rock-large` collides only to 1.45 m. Piles or rocks set to one side of a lane leave its center line clear, so set tall cover across the lane at an angle, alternating from each edge (props.md → Rural, timber and rail props). |
| Two-stage drops | a walk carries you about 3 m forward over a 3.3 m fall, and a sprint about 5 m (3.5 and 6 m/s). A ledge you drop onto from an open edge above needs to be about 5 m deep, or to end against something taller that stops you, or a sprinting player sails past it to the ground. The loading tower's first apron was 1.2 m deep and broke your legs (MT-8, 2026-11-10). |
| Foliage | parts marked `foliage` (the pine's leaves) block the AI's sight as they do a player's, but shots, grenades and sound pass through: concealment, not cover (2026-11-10). |

## Review checklist

Run through this for a new area or a review. Report problems ranked by how much they matter, and say what wasn't checked.

- [ ] **Overlaps pass (a gate, the user's rule 2026-11-14):** `node scripts/map-overlaps.mjs <map>` exits 0. It also lists **flicker**: surfaces drawn level that tear through each other on screen (overlapping roads at one height, flat drawn boxes such as paving level with each other, with a road or with the ground, and any box whose top lies level with the ground inside it, where a terrain triangle lies in its face). A box that fills terrain cells to the ground's height, such as a shore face, makes those cells terrain holes, so no triangle is left in its top. Give overlapping flat pieces their own heights a centimeter or more apart, under the roads' lift (the engine already draws overlapping roads apart, `roadLifts` in `packages/shared/src/world/roads.ts`). Until it does, the map isn't ready for the user's eyes: no walk, review or approval request. Fix the cause in the generator when it's generated. It also lists things **put where they don't work**: a stair with no room at its end or a slit or pocket beside it, decor over a window, a prefab's part joined to nothing, a post holding nothing up, furniture in a doorway. What's meant goes in `scripts/mapkit/placement-keep.json` with the reason.
- [ ] **Voids pass (a gate, like the overlaps):** `node scripts/map-voids.mjs <map>` exits 0: no slit in a floor you can see the drop through (two slabs short of each other, a stair stopping short of its hole or landing, a deck a hand's width off what it steps onto), and no line of sight out of a space below ground. The generators run it on what they write and fail on it. Close a slit where it's built (run the piece to the edge it meets), not with a drawn strip: the check knows solids only. One that's there on purpose (stacked containers' gaps, an open trench) goes in `scripts/mapkit/voids-keep.json` by area, with the reason.
- [ ] **No fake cover (a report):** `node scripts/map-fake-cover.mjs <map>` lists drawn-only shapes that look like cover; make each solid, or add it to `scripts/mapkit/fake-cover-keep.json` with the reason (6a).
- [ ] **Entrances:** how many ways in to each space? Are any one-entry pockets deliberate?
- [ ] **Lanes:** longest straight run, and where it is? Lane widths, and any squeeze under 1 m on a main route?
- [ ] **Sightlines:** typical clear line length; the longest lines and whether they're slits; whether each long line has a counter-position.
- [ ] **Cover:** eye-height cover (1.6 m or more) versus waist cover; whether anything see-through is meant to be.
- [ ] **Levels:** every raised spot, how you get up and down, whether a vault or jump actually works (check the headroom and the 0.8 m clearance), and whether the AI can follow. Does it match what was intended?
- [ ] **Perches:** what you see from each one and what sees it; whether any cover up there lets you watch without being seen.
- [ ] **Falls:** each drop-off point under about 3.9 m, or deliberately higher.
- [ ] **Loops:** routes in and out, flanks, and whether the area funnels.
- [ ] **Reward versus risk:** where loot or objectives will go relative to exposure and enemy paths (even before they're placed).
- [ ] **Loot spread (a report):** `node scripts/loot-heatmap.mjs <map>` draws where a raid's loot value sits and the ground far from any loot, and warns, against Port, on dead ground, value bunched in a few rooms, a spawn with nothing to search on the way in, and spawns with unequal loot in reach (PvP-first: fair spawns). Weigh each; a spawn's reach is a third of the map's diagonal so maps of any size compare. The generators print the same warnings after each build.
- [ ] **Variety:** repeated modules that are still identical.
- [ ] **Cost:** parts and triangles against the phone budget (props.md); draw calls in the debug overlay.

## How to check, not guess

Layouts are built from numbers, so verify movement in the sim instead of reasoning about it. The rack nest's first version looked right on paper and failed in the sim.

- **The map report first** (below): lines, open ground, reach, perches, drops, walks and cost. What follows is for what it doesn't measure.
- **Routes in the sim:** a throwaway vitest under `packages/shared/src/sim/` can load the real map with `loadById(MAP_FORMAT, …)`, `loadById(PREFAB_FORMAT, …)` and `compileMap`, build a `CollisionWorld`, spawn a character with `spawnCharacter(state, world, x, z, yaw, y)`, and `step` it with inputs: walk, jump, ladder, drop. Log x, y, z, mode and leg HP along the way. Yaw 0 faces −z, −π/2 faces +x. Delete the test afterwards. Run it under Node 22. For a generator piece, `scripts/mapkit/sim.mjs` does this in a few lines (`build`, `walk`, `joined`; tech/editors.md → Map kit).
- **AI reach:** `new NavGrid(world)`, then `nav.nearest(x, y, z)` for a spot. −1 means the AI can't stand there. Compare `nav.component[...]` either side of a gap to see whether they're linked, and use `nav.componentSizes` to spot small islands the AI can't get to.
- **Top-down shape:** a script that compiles boxes to world footprints and prints a height map (`.` floor, `o` waist, `#` over eye height, `H` two-high) is a quick way to read lane widths and pockets from the JSON.
- **Open ground (MT-7):** for an outdoor area, sample every meter across it, cast east and west at standing eye height (solids by `raycast`, leaves by `foliageWithin`, both bounded by the map's edges) and count the share of spots with a clear line of 70 m or more (the AI's sight). Compare it with Port's areas (`--compare port`), the yardstick. Five sample lines over-fit: the cover ends up placed to block the lines, not the area.
- **Spawns (PvP):** `node scripts/spawn-fairness.mjs <map>` after moving a spawn or the cover round one: no two spawns may have a clear shot at each other at eye height from anywhere in a party's line (it exits 1), and a spawn far behind the rest on extractions or nearby loot is worth a look. `node scripts/loot-heatmap.mjs <map>` adds which places each spawn reaches first: it warns when one spawn reaches a major place far ahead of the next, or reaches no place first (`scripts/mapkit/loot-spread.mjs`).
- **Bot raids (how a map plays):** `node scripts/bot-raids/run.mjs --maps <map>` plays seeded PvP raids with a full lobby of scripted players and the map's AI, and prints per map: first sighting and first hit, extraction, deaths and loot out by spawn, what killed players, each AI type's kills and deaths, spawn pairs that saw each other early, and a heat map of where players fought over the map's plan. Use it after moving spawns, extracts or cover, or changing the AI: `--compare <ref>` plays the same seeds on that ref and shows each figure as before → now, and `--add-spawn x,z` tries a spawn without touching the map. It is a check of balance, not of geometry, so the static checks above still come first.
  - **What the bots are:** decent, fair players, not the AI and not aimbots. They act only on what a player could know (their view cone, a clear line, where a hit came from), aim with a reaction delay and an error that settles while they track, and wear the PMC kit. They loot containers on the way to an extract they picked, treat themselves out of a fight, and leave. A figure that changes is the map's or the AI's doing only when the bots didn't change too; change `scripts/bot-raids/bot.ts` in its own commit.
  - **Reading it:** raids are seeded, so a difference under `--compare` comes from the change, but a few raids are still a small sample: per-spawn rows need many raids before a gap means anything. A change also sends every raid its own way from the first shot it alters, so figures it doesn't touch move too: read the line the change aims at (an AI type's kills, one spawn's deaths) before the totals. A spawn that dies far more often than the rest, mostly to players, or that keeps showing in the early-sighting table, is the unfair one.
- **Looks:** the user usually checks visuals in the game themselves. A headless screenshot through `/play-test?peaceful&at=x,z[,y]` (the map handed over in localStorage `mes.playTest`) works if one's really needed.
- **The user's notes:** things they noticed while playing are in `content/notes/<map>.json`, left with the note gun (N in any raid on the dev server). `pos` is the spot and `from` the eye that saw it, so `scripts/map-shot.mjs` with `from` then `pos` shows their view. Remove a note once it's fixed.

## Reviewing a POI (the lean way)

A review of one place (a building or cluster) in a few compiles, not a session of reading. `scripts/poi-review.mjs` does the measuring: `--plan` (a 1 m top-down plan), `--reach name=x,y,z` (AI reach per spot), `--trace x,z,deg` (one line, point by point), `--lines` (median, share over 25 m, longest lines inside), `--before <ref>` (with `--plan`, marks the cells that changed since the ref: `+` more solid, `-` more open; with `--shots <dir>`, five views of the box, each the ref's map beside the disk's from one camera, which needs the dev server).

1. **Find it, don't read it.** Grep the map's feature doc for the place's bullet and its builder (`scripts/<map>-*.mjs`); read the builder's header comment and the function, never the map JSON. Get the place's groups and world bounds with a `node -e` over the map (a group's `pos` and `yaw`, or its nodes' extents).
2. **Measure before changing:** `map-report --zone <area>` (one row), then `poi-review --box <bounds> --plan --lines`. The plan is the cheapest way to see doors, alleys, dead ends and what faces what.
3. **Review against the checklist above**, ranked: entrances and one-way pockets, long lanes and lines, levels and drops, what faces a wall, loops between buildings. Also look for plain boxes standing in for props.
4. **Change in the builder**, regenerate (the generator runs the overlap and fake-cover checks), then `poi-review --reach` for every room and level (spots inside furniture show `no nav cell`, so move the spot) and `--lines` again. Fix and re-run until both are clean.
5. **Report** as one short table per check, with what wasn't seen. A changed place goes back to the user as `poi-review --box <bounds> --plan --shots <dir> --before <ref>` (the plan's changed cells, then the picture pairs; the ref is usually `HEAD`, the last commit before the session's work), so they judge the change, not two loose sets of shots.

**Pitfalls that cost a round each:**
- A long line through a hall usually threads several gaps in a row, each just missing a stack. Don't nudge stacks blind: `--trace x,z,deg` the line `--lines` names (add `--frame` with the building group's pos and yaw to read it in the builder's coordinates) and stand one solid piece on it.
- Start a sim walker on clear floor. One spawned inside a prop is pushed out hard and can pass through bars or a thin wall, a false way through.
- A wreck or damaged prop mustn't be a ladder (props.md → crashed helicopter): a solid crumpled bonnet, a crate beside a stack or a tilted panel is a step. After adding one, run the map report's drops and perches and compare.
- Some dressing prefabs hold loot (cabinets, desks, the shop counter, tool chests, freight crates): `grep -l lootContainer content/prefabs/*.json` before using one as filler, since loot is the user's to place. Build cargo and stock from the loot-free loads (`stock-*`, `pallet-stack-double`, `sack-pallet`, bales, drums).
- Racks are see-through at eye height (`-stocked-3` and `-6` especially), and so is a truck's bare deck. Use solid stacks to end a line.
- Floors and roofs you can step off stay at or under 3.3 m (3.2 is a good default), or the drop counts against the map.
- `roomWalls` openings on one wall line may not overlap along it, even at different heights; stagger upper doors and windows against the ground floor's. An upper floor in a taller room's wall line uses that wall.
- Keep a door's width clear on both sides of every doorway, at stair feet and at drop gaps.
- Stairs built from separate tread boxes (a spiral round a tank) need a gentle pitch, about 0.25 m up per 0.45 m along, and a clear band between their rails wider than a nav cell's diagonal: the tread two ahead otherwise overhangs the AI's headroom check between nodes, and the nav breaks a couple of meters up while players still walk it. A `stairs` node collides as a ramp and doesn't have the problem. Check with `--reach` up the stair with any other way up removed.
- Give a new building's ids their own prefix: two-letter prefixes clash (`bs-` was taken).
- Check a prefab's origin before placing it (`truck-tire-1` sits at its middle, so place it 0.4 m up).
- For concealment that stops nothing (curtains), use `foliage` parts: they block the AI's sight, not shots.
- The fewest tokens go on placement: write a room's dressing in one block from the plan's coordinates, then let the checks find the misses.

## Map report (MK-4, 2026-11-12)

**Overlaps:** `node scripts/map-overlaps.mjs <map>` lists everything the editor would outline in red, plus props sunk into floors and ground showing through floors (tech/editors.md → Overlap check). Run it on every map you make or change. **It must pass before the map goes to the user** (Review checklist, first item).

`node scripts/map-report.mjs <map> [--zone <area>] [--detail] [--compare <map|run.json>] [--no-cost]` measures a map on its real collision world and nav grid in a few seconds. It prints one summary table and a row per named area (the map's `mapLabel`s of size `area`; the whole map if it has none), writes heatmaps (`lines.png`, `open.png`, `nav.png`, 2 px a meter, north up) and `run.json` to `node_modules/.cache/map-report/<map>/`, and `--compare` lines another map's saved run up beside it. `--detail` adds the islands, perches, drops, walks between areas and spawn-to-extraction walks. **Use it instead of throwaway vitests** for anything it measures; keep the sim for a single route (above). Code: `packages/client/src/map-report/` (`measure.ts` pure, for MK-8's editor overlays too; `cost.ts` with three.js).

**What it measures** (numbers in `REPORT`, `measure.ts`):
- **Lines:** a spot every meter on every nav floor a player reaches, eight looks each at standing eye height (1.6 m), solids and glass-seen-through by raycast, foliage blocking, cut at the map's edge. The share of *looks* (not spots: nearly every spot has one long line somewhere) that see 70 m or 30 m, outdoors (open sky above) and indoors.
- **Open ground:** a 1 m cell of outdoor ground is "something on it" if a solid rises 0.5 m or more over it, or foliage. **Exposed** ground has nothing within 3 m (a dive away); open ground nearer than that is a lane beside cover. A **crossing** is a straight run over exposed ground on four axes; the report gives the longest and the square meters lying on runs over 40 m (the usual cap), plus the biggest open circle (chamfer distance, ±8%).
- **Reach:** the AI's main area is the nav component holding the most spawns (not the largest: unused ground outside a map's fences can be bigger than its play area). Other components are reached by a player if a jump and vault (1.7 m) or a drop (to 7 m) within a meter crosses to them, checked by overlap so invisible walls count, or by a ladder; transitively. **Pits** are reached and not left; **ways out of the play area** are reached components touching the map's edge. One-node strips (rail and wall tops) are left out.
- **Perches:** raised spots 2.5 m or more over the ground (or water) under open sky, clustered; how they're reached and from where, how many ways the AI walks up to the perch's level (a stair's foot is one way, however wide; a ladder isn't counted), and how many of eight looks from the middle see 70 m. A perch the AI reaches by one way wants open edges that are a free drop, or a reason it stays.
- **Drops:** edges of reached ground with no rail where the fall is over 3.3 m, grouped in 4 m patches; off the AI's ground first.
- **Walks:** Dijkstra over the nav grid (8-way, a few percent over a smoothed path; sprint ignores stamina).
- **Cost:** the map built by the game's `buildMap`; triangles and meshes, and draw calls and triangles in view from 150 spots on the main area × 8 headings, frustum out to the fog at 70° and a phone's 2.16 aspect (no occlusion; the landmark silhouette isn't counted).

**The yardstick is Port** *(the user's call)*: it's the bar for density and exposure. Measure a map against it with `--compare port` rather than against numbers written down here, which go stale as Port changes.

## Worked examples

- **Yard container field (`cans`, the user's):** a ramp up a tilted container onto 2.8 m roofs, an open container on top as a covered walk-through, and a covered pocket under the stacked containers. It's good close quarters with a high-risk layer on top. Points raised: check what the rooftop tunnel can see without being seen, and keep roof edges droppable.
- **Warehouse rack lanes (2026-11-07):** eight lanes, each with its own job:
  - cut-throughs between aisles, which the AI can use too;
  - a low-beam nest you jump into, player-only;
  - a ladder to the top shelves and a bridge across an aisle, player-only.

  Details are in design.md (warehouse) and props.md (racking).
