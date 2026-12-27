# AI

Enemies that move and fight through the same simulation as players, on any map, at a cost a phone can carry. This doc is started: long-range pathfinding, the nav bake and the Captain are written so far.

## Rules

### Long paths (the coarse graph)

- **What a path costs mustn't grow with the map.** A long path is planned on a coarse graph of regions first, and searched in detail only inside the regions on that route (the corridor). Short paths are searched exactly as they always were.
- **"Long" is judged by the coarse route, not the straight line.** A spot a few meters away but a floor down can be a long walk round; it gets the corridor too. The thresholds are `REGIONS` in `packages/shared/src/nav/regions.ts`.
- **This is about cost, not behavior.** The AI walks and sprints as before, and paths still handle floors, stairs, AI ladders, doors, wading, and the spots a path avoids (fire, a flank's line, a boss's ground).
- **A region's nodes always reach each other, and each region on a route links to the next,** so a corridor always holds a way. Door links are always between regions, never inside one, so a locked door only closes coarse edges. If a corridor search fails anyway, the old full search runs.
- **Avoidance prices the coarse route too.** Otherwise the corridor would run straight through ground the detailed search would have gone round, and it could no longer leave the corridor to do so.
- **Static, like the nav grid:** built from it at load, never part of the sim state or of content, and a search allocates nothing.

### Scav slots and groups

- **Scavs come in slots, and a slot is one scav or a group** *(the user's call: groups, not singles, at a map's main places)*. A slot is a `oneOf` sector of enemy spawns or one spawn alone. A spawn's `group` makes its slot a squad that arrives together and walks the patrol behind its leader; each member walks the same patrol, so the rest carry on if the leader dies. A slot fills again only once all of its group is dead, and a fill counts once against the map's `scavPerSlot`, however many came.
- **Places hold groups; the ground between them holds singles.** A map's main places get groups. Roamers walk out and back along its roads and the land inside its edge, so a player crossing between places can still meet someone late in a raid.

### PMCs over a raid

- **Every AI PMC is in from the raid's start; none spawn in later** *(the user's call)*. In an extraction shooter the raid you enter is the raid you get: squads arriving mid-raid only hid raids going dead and routes that never brought anyone together. A raid that goes quiet is fixed at its cause (how many start, where their routes take them, how they meet), not by sending more in. Scav waves stay: scavs are the map's own, coming and going, not other PMCs.
- **PMC squads spread out early and meet at the major places gradually, later in the raid** *(the user's call: dead late raids came from squads told to avoid each other for most of the raid, and fights should come one at a time, spread out, not every squad at once)*. For the first minutes a stop near a rival squad hardly draws it (`ROUTES.apartFor`). Each squad keeps to its own area, working its minor places, until its own push time, picked per squad so they go one after another (`ROUTES.majorFrom`); then its route pushes to the major places (a map's stops marked `major`, `ROUTES.major*`), crossing the map for them, and a major place another squad is heading for draws it less (`ROUTES.claimedRate`), so squads spread over them.
- **Who holds where, and for how long, varies by raid** *(the user's call)*. A squad's area is a free one picked at random, the nearer to its spawn the likelier (`PMC_SQUADS.areaSpread`), not always the nearest; and each squad keeps to it for its own share of the raid, so they don't all leave at one moment and fill the map at once. Always the nearest made the same places held every raid, and some never. After that they go where they like, and PMC meets PMC.
- **A PMC takes only a few things in a raid** *(the user's call: they ended raids with full bags)*. It still searches containers and the bodies it kills, but takes at most one item from each, and a handful in the whole raid (`ROUTES.lootTake`, rolled per PMC); any rarity, mythics included. A container it searched is still the poorer for it, so someone having been there still shows.
- **What they're made from is copied into the state**, as for scav waves, so a saved raid and the raid server need no content to bring one in.

### PMC kits

- **A PMC rolls one of a few styles, not gear mixed at random** *(the user's call: AI PMCs should look like the players they stand in for)*. The `pmc` enemy names a weighted list of loadouts, one per style, and each PMC picks its own. A style is a kit a player would build: armor, helmet, gun, rounds, rig and pack of a level that fit together. The cheap styles are weaker by design, as a cheap player is; none is weakened to cut its loot.
- **Round levels vary inside a style**: each style has a spread of round levels for every caliber, not only its best.
- **Night vision is rare, and only on a helmet that takes it**: it rides as a fitted part of a helmet with a night vision mount, so it's worn, not carried. The content check refuses a fitted part its helmet can't take.
- **No marksman style** while the AI fights the same with every gun: a bolt-action rifle on an AI that pushes like an assault PMC would play wrong.

### Fights between AI

- **Scavs and PMCs fight each other slower than they fight you** *(the user's call)*. Against another AI, an enemy's settled aim is worse by `AI.vsAiError`, so their fights last long enough to be heard and a PMC squad doesn't empty a place in a few shots. A scav's is worse than a PMC's (`AI.scavVsAiError`), so PMCs win most of their fights with scavs and live on through the raid, rather than being ground down by groups of them. Against a player, aim is unchanged.
- **Gunfire carries far past where it's loud** *(the user's call: AI fights heard from a distance, but not the whole map's at once)*. Past a shot's own falloff, a muffled report carries on further (`DISTANT_SHOT` in `packages/client/src/audio/spatial.ts`), so a fight well past sight is heard and has a direction. Close in, a shot sounds as it always did. Walls muffle only the near report. Like all sound, this is client only. The AI's own hearing is separate (the map's `hearingScale`).

### Where it aims on a body
- **Center mass when unsure, the upper chest when sure** *(the user's call: face shots ended most fights)*. An enemy aims lower the less sure its shot is (its wander, plus its gun's hip or aimed spread, times the range), keeping the top of that error under the chin, measured from the head zone where it is now (a runner's head drops and leans) and never aiming below the belt (`AI.aimChinGap`, `aimMargin`, `aimLowest`; `aimHeightOn` in `packages/shared/src/sim/ai.ts`). Aiming at the upper chest with error that reached the face made a wander up kill outright while a wander down only wounded, so the face ended most deaths and armor just bought more rolls at it. Head and face shots should end a minority of fights, not most.
- **A moving target is missed sideways, not over and under** *(same call)*. The error from tracking a mover (`AI.targetMoveError`) swings the aim left and right only; its own settling error still swings both ways.
- **Hip-fire is for close quarters only** *(same call)*. Past `AI.aimDownRange` an enemy shoulders its gun. Further out, a hip cone is wider than a body, so the shots that got through went high and ended fights in the face whatever the aim point.
- **Measure before retuning.** `packages/client/src/shots-to-kill.measure.test.ts` prints hits to kill, where hits land and how many deaths were a head or face shot, standing still or strafing (`MOVE=1`). Check both: a still target alone hid the strafing case.

### Aiming at a head over cover
- **A head alone is a hard mark** *(the user's call: head and face were hit too often)*. When all an enemy can see of its target is the head (over cover, round a corner), it still aims there, but with `AI.headOnlyError` more error, added at once rather than settling in. A head over cover gets a few bursts' grace to drop or move, instead of being taken by the first round. A hit that lands is as deadly as before: against a head, only a helmet or visor counts, and the face only a visor or faceplate stops. Checked in `packages/shared/src/sim/tactics.test.ts` (only your head over a wall).

### Walking and sprinting

- **A sprint means something** *(the user's call)*. Scavs walk whenever they're calm and walk to gunfire (`walksAbout`). They sprint only to hunt someone, get to cover, flank, run from a grenade or catch up with their group. There are no random sprints. PMCs walk their routes between loot spots and sprint to gunfire, in fights, to catch up with their leader, and to get out when the raid's time is short (`ROUTES.leaveBy`).
- **Nobody sprints blind into a room** *(the user's call)*. A doorway ahead, or a blind corner near where a hunter thinks its target is, drops it to a walk, and a hunter comes through aimed. So you hear running, then walking, then the door. Running from a grenade or to cover is exempt, and so is Jug. The thresholds are `AI.blind*` in `packages/shared/src/sim/ai.ts`.
- **An AI sprints slower than you and works up to it** *(the user's call: they looked too fast)*. It has no stamina or load to slow it, so at your speed it had the edge. Jug runs as fast as you.

### Fighting someone upstairs

- **Scavs push up the stairs at you** *(the user's call)*. A scav kept fighting from below for a while goes up after you, firing as it goes, so holding the top of a stair isn't safe for good. One goes at a time while the others keep shooting. It goes by where it last saw you. PMCs and bosses don't do this. The thresholds are `TACTICS.climb*` in `packages/shared/src/sim/ai.ts`.

### Hearing them come

- **Enemies get no headset hearing** *(the user's OK)*: the cough's range does that job.
- **The AI's footsteps are heard coming, and running is loud** *(the user's call)*. Running has its own sound (`footstep-run`). A wall muffles a step less than other sounds (`STEP_WALL` in `packages/client/src/audio/spatial.ts`), and both sounds carry enough mid-range for a phone's speaker, which can't play a low thud. Your own steps stay quiet so they don't cover someone else's.

### Bosses

- **Each boss with behavior of his own has his own doc** under [bosses/](bosses/): [the Captain](bosses/captain.md).

### Bulletproof glass

- It sees and is seen through it like any glass, but holds its fire and walks round to a clear shot: rounds spent on a pane that never breaks look broken.

## Decisions

- **The nav grid and its coarse graph are baked at build time and shipped with the game** *(Claude's call, when the user left it to Claude)*: the columns, links, wading and the regions, which cost seconds on Port, are made by the build (`packages/client/nav-bake.mjs`) into a gzipped file per map, fetched while the map compiles. Only doors' and ladders' links and the components are built at load. A bigger download was traded for the load time. A bake carries a fingerprint of the collision world it was made for (`worldFingerprint` in `packages/shared/src/nav/bake.ts`); a bake that doesn't match, or none, means a live build, so a stale bake only costs time. Not committed: the build makes them from the code it ships with, and in dev the server bakes on request, again whenever the map, prefabs or shared code change. The editor always builds live.

- **Regions are the connected patches of fixed square tiles,** each floor separately, not rooms or doorways: simple and deterministic, works on any map without markup, and floors split themselves.
- **Shipped in the nav bake, built live only without one** (see the bake above); never part of content.
- **One detailed search along the whole corridor, not legs planned as the AI walks** *(user's call)*: `findPath` keeps its contract, so `ai.ts` didn't change.
- **The corridor is the route's own regions, with no ring round them:** a ring added work and found no shorter paths.
- **The detailed search is steered along the route** (to the next region's portal, then the route on) **and weighted slightly greedy in a corridor:** expansions stay close to the path's own length. The price is paths a few percent longer than the true shortest, which is accepted.
- **A long path's smoothing gallops** (skips doubling, then halving back) instead of trying one node further at a time; on long paths the old smoothing cost more than the search.

## Where it lives

- Code: `packages/shared/src/nav/regions.ts` (the graph and its route), `packages/shared/src/nav/path.ts` (`findPath`, the corridor search and smoothing), `packages/shared/src/nav/nav-grid.ts` (builds it, forwards door locks).
- Tests: `packages/shared/src/nav/regions.test.ts`.
- Tools: `packages/client/src/raid-runner.measure.test.ts`, off by default (`RAID_RUN=1`): a peaceful bot loots its way round a map while the raid plays out headless, and it reports how busy that felt (first contact, contact episodes, the longest stretch without one, gunfire heard now and with the distant report, fights between AI and how long they last), patrol stops off the nav grid, and the sim's step time. `VS_AI=0` runs the old aim between AI for a before and after. Use it before and after changing a map's enemies.
- Tools: `packages/client/src/path-bench.test.ts`, off by default. With `PATH_BENCH=1` it times random searches on Calder and runs headless peaceful raids there (search cost, ticks, fights, deaths, distance walked). `PATH_BENCH=off` runs the old search for a before and after on the same code.

## Open questions

- In headless raids on a map since removed, scavs died less often to PMCs after the coarse graph, and the boss was killed less often. The spread between raids is wide, so it may be chance. Checked: with the old search, PMC leaders walked into the boss's ground (`ROUTES.bossPathRadius`) early in a raid far more often than with the coarse graph, which keeps them round it, so fewer meet the boss. Too few raids with a boss to call it settled; the bench logs it as `bossGround`.
