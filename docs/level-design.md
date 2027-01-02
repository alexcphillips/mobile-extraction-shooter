# Level design: what we look for

How to design and review map layouts and environments for tactical play. **For the extraction mode's maps only** (the user's call); other modes would have their own goals. It collects decisions made with the user: add a principle here when one is agreed.

Read the principles before laying out or reviewing an area, then only the part the step needs:

| Part | Read it when |
|---|---|
| [planning-a-building.md](level-design/planning-a-building.md) | planning floors: the method step by step, mending sightlines, the plan sheet, laid out as the real place works, rooms, halls and doors, stairs, windows, loot rooms, wrecked rooms |
| [reach-numbers.md](level-design/reach-numbers.md) | sizing a step, vault, drop, doorway or slope, or asking what the AI reaches and sees |
| [review-checklist.md](level-design/review-checklist.md) | reviewing an area: the gates (overlaps, voids), then the questions |
| [checking.md](level-design/checking.md) | proving it: routes in the sim, AI reach, open ground, spawns, bot raids, looks, the user's notes |
| [map-report.md](level-design/map-report.md) | reading `scripts/map-report.mjs`: what each measure means, and the yardstick |
| [reviewing-a-poi.md](level-design/reviewing-a-poi.md) | reviewing one place with `scripts/poi-review.mjs`, or judging a plan's play: the steps, the ranked questions and the pitfalls |
| [features/looting/map-loot.md](features/looting/map-loot.md) | giving a map its loot; nothing about loot is restated in these docs |

## Principles

1. **High ground means two-way exposure, not a safe perch.** A roof, a rack top or a container stack should show you a lot of the area, and show you to a lot of it. Climbing up is a risk you choose. Avoid full cover up high that keeps the view: a covered tunnel or nook on a perch that looks out over a wide area undoes the risk. Check what can be seen from inside any cover up there.
2. **Getting down is quick; getting up is the commitment.** One or two ways up is fine, but a perch should have edges you can drop off (within the safe fall height below), so being spotted isn't a death trap.
3. **No single-entry traps by default.** A space with one way in should be a deliberate high-value pick, not the norm. Most spaces get two or more ways in, and pockets with loot in them get a second exit or an obvious warning that they're dead ends. **Key rooms are the exception (the user's call):** one way in, through the locked door. A separate way out may come later, not now.
4. **Close quarters: short lanes, quick corners, layers.** Lanes of about 8 m or less between corners, 1.5–3 m wide, mostly with more than one way in. Layer the space where you can: under and over (a pocket under a stacked deck, a tunnel through an open container), through (cut-throughs between aisles), and up (a nest you climb into). Keep squeezes of about 1 m rare, never the main route: a thumbstick camera is cramped in them.
5. **Sightlines: mostly mid-range, long lines are thin.** Most clear lines in a busy area run about 25 m. Longer lines exist as slits: along walls, between stock, under a ceiling over rack tops. Break any straight run longer than about 20–25 m with staggered cover.
6. **Cover height means what it says.** Cover at 1.6 m or taller blocks a standing eye; anything lower is waist cover, however solid it looks. Things you can see through (rack shelves, bars, mesh, glass) make long thin lines on purpose. Bars and mesh stop only a share of shots; glass can be shot out. **Hedges aren't primary cover (the user):** `planter-screen` and other hedges can be shot through, so don't make them a lane's main blocker. Use solid pieces that fit the place: kiosks, ad columns, billboards, vending machines, booths, art, walls, barriers. Outside, keep each solid top over 1.7 m (a jump's reach) or low enough to vault, so it isn't a step onto a roof.
6a. **No fake cover (the user's call).** A structural part that looks solid (a conveyor, a trough, a frame, legs, a log lying in the open) collides. Drawn-only is for small detail (seams, rails under 0.15 m, signs, chains) and for things deliberately out of reach. Where making it solid would open a route or a perch, decide that on purpose (a solid ramp can become a dead-end perch) rather than leaving it drawn. `scripts/map-fake-cover.mjs` finds them. Kept-drawn exceptions get a reason in `scripts/mapkit/fake-cover-keep.json`, and in the map's doc. Parts inside a tilted solid's bounding box count as overlapping it in the overlap check, so a solid near a cone or a slope may have to stop short or be built from hidden upright boxes.
7. **Decide whether the AI can follow you.** The AI walks stairs and slopes, and climbs ladders marked for it (the ladder's "AI climbs"), but never other ladders, ledges, vaults or crouch-only spaces. So every raised spot is either:
   - **player-only on purpose** (a ladder lookout, a rack nest): the AI can still see and shoot you there, but can't come up, so don't scatter too many; or
   - **reachable by the AI** (stairs, a ramp, a ladder it climbs), so a fight can follow you up. Mark a ladder for the AI where it's a way through (a hatch into a tunnel), not a perch: a ladder the AI won't take becomes the safe way round it.

   Say which one you meant when you build it. Use the nav grid to confirm it.
8. **Risk should match reward.** Rich loot shouldn't sit in the safest, least-watched corner. Spawns and loot come after the layout, but it should leave somewhere to make a rich spot contested: exposure, a choke, or being en route to something noisy.
9. **Every area should have a reason to cross it,** and more than one way through. Areas link into loops (back routes, flanks, shortcuts) so players can rotate rather than funnel.
10. **Variety, not copy-paste.** Repeated modules (rack lanes, stores, container rows) each get their own arrangement and a tactical purpose. Identical copies read as filler and play the same everywhere.
11. **Uneven spacing, long crossings at the rich places (the user's call).** Space buildings unevenly: some close, some far, never a regular grid or an even ring round a center. Between high-value places, or around a very high-value one (the boss's ground, the richest loot), put a deliberately long or dangerous crossing on the fast route, with a slower covered way round. These are the named exceptions to an open-ground cap such as 40 m; elsewhere the cap holds.
12. **A cluster shares one grid (the user's call).** Buildings and yards that stand together line up: the same rotation, or square to it (90°). A building at a different angle needs open space around it so it reads as its own cluster; check it as no two buildings or yards within 30 m of each other off-grid. Odd angles side by side read as messy. Angled pieces inside an area (container stacks, wrecks, cover rows) are detail, not buildings, and are fine.
