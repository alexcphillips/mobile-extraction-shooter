# Map work: read this first

For any work on a map, a building, a yard or its grounds. It holds the steps, the rules most often broken and the standing rules that apply only to maps; the rules for every session are in [CLAUDE.md](../CLAUDE.md). Read the doc for the step you're on **before** drawing or placing anything.

## The steps

1. **Before a plan:** the principles in [level-design.md](level-design.md) and [planning-a-building.md](level-design/planning-a-building.md); the map's own doc in [features/maps/](features/maps/) for its places and the user's calls; [port-lessons.md](features/maps/port-lessons.md) → Rules for what went wrong before.
2. **Plan first:** a furnished sheet at scale goes to the user, and nothing is built until they approve it. References: `scripts/blackwater-customs-plan.mjs` (rooms), `scripts/blackwater-depot-plan.mjs` (halls and yards).
3. **Building it:** [props.md](props.md) for props and prefabs, [exteriors.md](exteriors.md) for outsides and grounds (reference: `scripts/blackwater-dorms-grounds.mjs`), [features/environment.md](features/environment.md) for woods and ground cover. Sizes of steps, vaults, drops and doorways: [reach-numbers.md](level-design/reach-numbers.md).
4. **Its loot:** [features/looting/map-loot.md](features/looting/map-loot.md) (the order, and links to the rest of looting); where a loot room sits: planning-a-building.md → Loot rooms.
5. **Checking it:** [review-checklist.md](level-design/review-checklist.md), then [checking.md](level-design/checking.md) for what needs proving, [map-report.md](level-design/map-report.md) to read the report, and for one place the steps in [reviewing-a-poi.md](level-design/reviewing-a-poi.md) (`scripts/poi-review.mjs`).

Level design applies to extraction maps only, not zombies or other modes.

## The rules most often broken

- **No random scatter** (the user's rule: "unacceptable"). Every piece stands where the real place's work would put it, in rows, lines and shared spacings. Never place pieces one by one to break a view or fill a gap. planning-a-building.md → Laid out as the real place works.
- **Every room has a job** and is told apart at a glance; one that can't be filled with reasons is shrunk or cut, never padded.
- **Never a door in front of a stair,** and no door inside a hall.
- **Close a route with something that belongs there** (a fence, a container), never a lone box.
- **Never** a church, a school or a portacabin, on any map.

## Standing rules for maps

- **A map isn't ready for the user's eyes until the overlap check passes** (the user's rule). After making or changing any map, run `node scripts/map-overlaps.mjs <map>` (generators run it themselves) and fix everything it lists: furniture, walls or anything cutting into each other, into a floor, or ground showing through a floor. Don't ask the user to walk, review or approve a map (a bones review, a screenshot, "try it in the editor") while it exits non-zero; fix it first, even if the overlaps are in parts the session didn't touch. If a fix is out of the session's reach, say the map isn't ready and why, rather than handing it over.
- **A stair's rail or wall stands flush with the hole's edge.** A lip of floor between them carries whoever hugs that side, and they walk on air down the stairwell. `node scripts/stair-walk.mjs <map>` finds them, and check.mjs runs it on every map touched.
- **Show a map change as before and after.** Hand back a changed building or area as paired shots: `node scripts/poi-review.mjs <map> --box x0,z0,x1,z1 --shots <dir> --before HEAD` (or `map-shot.mjs ... --before <ref>` for chosen cameras), not separate sets of shots. Needs the dev server.
- **Judge a change you can't play with bot raids.** After changing the AI, or a map's spawns, extracts or cover, run `node scripts/bot-raids/run.mjs --maps <map> --compare HEAD` (several minutes; run it in the background) and hand back its table with the change. What it measures and how to read it: [checking.md](level-design/checking.md) → Bot raids.
- **No fake cover** (the user's rule): anything that looks structural collides. `node scripts/map-fake-cover.mjs <map>` lists drawn-only shapes that look like cover (generators print its summary); make them solid or list them, with the reason, in `scripts/mapkit/fake-cover-keep.json`. **Nothing on the ground is big enough to crouch inside without a solid in it** (a coal heap, a rock, a hedge, an aircraft's tail): a hull is always drawn only, so build its solid from invisible boxes, with `stopsShots` unless it's foliage.
- **Nobody stands outside a rail.** A rail's or wall's outer face goes a hair past its deck's edge (`WELL_LIP` in `scripts/mapkit/railing.mjs`): a body is held up by any floor it touches, so the thinnest lip is a ledge to walk along. `node scripts/ledge-walk.mjs <map>` lists the lips; roofs nobody reaches don't matter. A report, not a gate like the overlap check.
- **Never read a map or prefab file whole.** Query them with the tools (`scripts/map-report.mjs`, `scripts/prefabs.mjs`) or a `node -e` over the JSON. Read a map's summary at the top of its design file, then search the rest. Report a check as one short table, not logs.
