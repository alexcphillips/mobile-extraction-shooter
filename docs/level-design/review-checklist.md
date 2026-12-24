# Level design: review checklist

The gates and questions for a new area or a review. Part of [level-design.md](../level-design.md).

### The checklist

Run through this for a new area or a review. The principles it checks are in [level-design.md](../level-design.md); the numbers in [reach-numbers.md](reach-numbers.md). Report problems ranked by how much they matter, and say what wasn't checked.

- [ ] **Overlaps pass (a gate, the user's rule):** `node scripts/map-overlaps.mjs <map>` exits 0. It also lists **flicker**: surfaces drawn level that tear through each other on screen (overlapping roads at one height, flat drawn boxes such as paving level with each other, with a road or with the ground, and any box whose top lies level with the ground inside it, where a terrain triangle lies in its face). A box that fills terrain cells to the ground's height, such as a shore face, makes those cells terrain holes, so no triangle is left in its top. Give overlapping flat pieces their own heights a centimeter or more apart, under the roads' lift (the engine already draws overlapping roads apart, `roadLifts` in `packages/shared/src/world/roads.ts`). Until it does, the map isn't ready for the user's eyes: no walk, review or approval request. Fix the cause in the generator when it's generated. It also lists things **put where they don't work**: a stair with no room at its end or a slit or pocket beside it, decor over a window, a prefab's part joined to nothing, a post holding nothing up, furniture in a doorway. What's meant goes in `scripts/mapkit/placement-keep.json` with the reason.
- [ ] **Voids pass (a gate, like the overlaps):** `node scripts/map-voids.mjs <map>` exits 0: no slit in a floor you can see the drop through (two slabs short of each other, a stair stopping short of its hole or landing, a deck a hand's width off what it steps onto), and no line of sight out of a space below ground. The generators run it on what they write and fail on it. Close a slit where it's built (run the piece to the edge it meets), not with a drawn strip: the check knows solids only. One that's there on purpose (stacked containers' gaps, an open trench) goes in `scripts/mapkit/voids-keep.json` by area, with the reason.
- [ ] **Rooms keep the room rule (a report):** `node scripts/map-rooms.mjs <map>` measures every built room from the map's walls and collision world and lists those narrower or smaller than the rule, those whose furniture leaves too little floor to walk, and a door at an inside stair ([planning-a-building.md](planning-a-building.md) → Rooms). A plan sheet's numbers are a promise; this checks what was built. `--all` lists every room with its walkable share and piece count, which is where a big room holding almost nothing shows. What's meant goes in `scripts/mapkit/rooms-keep.json` with the reason.
- [ ] **No fake cover (a report):** `node scripts/map-fake-cover.mjs <map>` lists drawn-only shapes that look like cover; make each solid, or add it to `scripts/mapkit/fake-cover-keep.json` with the reason (principle 6a).
- [ ] **Entrances:** how many ways in to each space? Are any one-entry pockets deliberate?
- [ ] **Lanes:** longest straight run, and where it is? Lane widths, and any squeeze under 1 m on a main route?
- [ ] **Sightlines:** typical clear line length; the longest lines and whether they're slits; whether each long line has a counter-position.
- [ ] **Cover:** eye-height cover (1.6 m or more) versus waist cover; whether anything see-through is meant to be.
- [ ] **Levels:** every raised spot, how you get up and down, whether a vault or jump actually works (check the headroom and the 0.8 m clearance), and whether the AI can follow. Does it match what was intended?
- [ ] **Perches:** what you see from each one and what sees it; whether any cover up there lets you watch without being seen.
- [ ] **Falls:** each drop-off point under about 3.9 m, or deliberately higher.
- [ ] **Loops:** routes in and out, flanks, and whether the area funnels.
- [ ] **Reward versus risk:** where loot or objectives will go relative to exposure and enemy paths (even before they're placed).
- [ ] **Loot spread (a report):** `node scripts/loot-heatmap.mjs <map>` draws where a raid's loot value sits and the ground far from any loot, and warns, against Calder, on dead ground, value bunched in a few rooms, a spawn with nothing to search on the way in, and spawns with unequal loot in reach (PvP-first: fair spawns). Weigh each; a spawn's reach is a third of the map's diagonal so maps of any size compare. The generators print the same warnings after each build.
- [ ] **Variety:** repeated modules that are still identical.
- [ ] **Cost:** parts and triangles against the phone budget ([props.md](../props.md)); draw calls in the debug overlay.
