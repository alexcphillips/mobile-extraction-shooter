# Level design: the map report

What `scripts/map-report.mjs` and the overlap check measure, and what to compare a map with. Part of [level-design.md](../level-design.md).

### Running it

**Overlaps:** `node scripts/map-overlaps.mjs <map>` lists everything the editor would outline in red, plus props sunk into floors and ground showing through floors. Run it on every map you make or change. **It must pass before the map goes to the user** ([review-checklist.md](review-checklist.md), first item).

`node scripts/map-report.mjs <map> [--zone <area>] [--detail] [--compare <map|run.json>] [--no-cost]` measures a map on its real collision world and nav grid in a few seconds. It prints one summary table and a row per named area (the map's `mapLabel`s of size `area`; the whole map if it has none), writes heatmaps (`lines.png`, `open.png`, `nav.png`, 2 px a meter, north up) and `run.json` to `node_modules/.cache/map-report/<map>/`, and `--compare` lines another map's saved run up beside it. `--detail` adds the islands, perches, drops, walks between areas and spawn-to-extraction walks. **Use it instead of throwaway vitests** for anything it measures; keep the sim for a single route ([checking.md](checking.md)). Code: `packages/client/src/map-report/` (`measure.ts` pure, for MK-8's editor overlays too; `cost.ts` with three.js).

### What it measures

Numbers in `REPORT`, `measure.ts`.

- **Lines:** a spot every meter on every nav floor a player reaches, eight looks each at standing eye height (1.6 m), solids and glass-seen-through by raycast, foliage blocking, cut at the map's edge. The share of *looks* (not spots: nearly every spot has one long line somewhere) that see 70 m or 30 m, outdoors (open sky above) and indoors.
- **Open ground:** a 1 m cell of outdoor ground is "something on it" if a solid rises 0.5 m or more over it, or foliage. **Exposed** ground has nothing within 3 m (a dive away); open ground nearer than that is a lane beside cover. A **crossing** is a straight run over exposed ground on four axes; the report gives the longest and the square meters lying on runs over 40 m (the usual cap), plus the biggest open circle (chamfer distance, ±8%).
- **Reach:** the AI's main area is the nav component holding the most spawns (not the largest: unused ground outside a map's fences can be bigger than its play area). Other components are reached by a player if a jump and vault (1.7 m) or a drop (to 7 m) within a meter crosses to them, checked by overlap so invisible walls count, or by a ladder; transitively. **Pits** are reached and not left; **ways out of the play area** are reached components touching the map's edge. One-node strips (rail and wall tops) are left out.
- **Perches:** raised spots 2.5 m or more over the ground (or water) under open sky, clustered; how they're reached and from where, how many ways the AI walks up to the perch's level (a stair's foot is one way, however wide; a ladder isn't counted), and how many of eight looks from the middle see 70 m. A perch the AI reaches by one way wants open edges that are a free drop, or a reason it stays.
- **Drops:** edges of reached ground with no rail where the fall is over 3.3 m, grouped in 4 m patches; off the AI's ground first.
- **Walks:** Dijkstra over the nav grid (8-way, a few percent over a smoothed path; sprint ignores stamina).
- **Cost:** the map built by the game's `buildMap`; triangles and meshes, and draw calls and triangles in view from 150 spots on the main area × 8 headings, frustum out to the fog at 70° and a phone's 2.16 aspect (no occlusion; the landmark silhouette isn't counted).

### The yardstick

**The yardstick is Calder** *(the user's call)*: it's the bar for density and exposure, on its own and not against Port. Measure a map against it with `--compare calder` rather than against numbers written down here, which go stale as Calder changes.
