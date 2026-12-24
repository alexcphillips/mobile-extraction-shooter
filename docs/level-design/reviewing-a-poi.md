# Level design: reviewing a POI

A review of one place (a building or cluster) in a few compiles, not a session of reading. Part of [level-design.md](../level-design.md).

### The steps

`scripts/poi-review.mjs` does the measuring: `--plan` (a 1 m top-down plan), `--reach name=x,y,z` (AI reach per spot), `--trace x,z,deg` (one line, point by point), `--lines` (median, share over 25 m, longest lines inside), `--before <ref>` (with `--plan`, marks the cells that changed since the ref: `+` more solid, `-` more open; with `--shots <dir>`, five views of the box, each the ref's map beside the disk's from one camera, which needs the dev server).

1. **Find it, don't read it.** Grep the map's feature doc for the place's bullet and its builder (`scripts/<map>-*.mjs`); read the builder's header comment and the function, never the map JSON. Get the place's groups and world bounds with a `node -e` over the map (a group's `pos` and `yaw`, or its nodes' extents).
2. **Measure before changing:** `map-report --zone <area>` (one row), then `poi-review --box <bounds> --plan --lines`. The plan is the cheapest way to see doors, alleys, dead ends and what faces what.
3. **Review against [review-checklist.md](review-checklist.md)**, ranked: entrances and one-way pockets, long lanes and lines, levels and drops, what faces a wall, loops between buildings. Also look for plain boxes standing in for props.
4. **Change in the builder**, regenerate (the generator runs the overlap and fake-cover checks), then `poi-review --reach` for every room and level (spots inside furniture show `no nav cell`, so move the spot) and `--lines` again. Fix and re-run until both are clean.
5. **Report** as one short table per check, with what wasn't seen. A changed place goes back to the user as `poi-review --box <bounds> --plan --shots <dir> --before <ref>` (the plan's changed cells, then the picture pairs; the ref is usually `HEAD`, the last commit before the session's work), so they judge the change, not two loose sets of shots.

### Pitfalls that cost a round each

- A long line through a hall usually threads several gaps in a row, each just missing a stack. Don't nudge stacks blind: `--trace x,z,deg` the line `--lines` names (add `--frame` with the building group's pos and yaw to read it in the builder's coordinates) and stand one solid piece on it.
- Start a sim walker on clear floor. One spawned inside a prop is pushed out hard and can pass through bars or a thin wall, a false way through.
- A wreck or damaged prop mustn't be a ladder ([props.md](../props.md) → crashed helicopter): a solid crumpled bonnet, a crate beside a stack or a tilted panel is a step. After adding one, run the map report's drops and perches and compare.
- Some dressing prefabs hold loot (cabinets, desks, the shop counter, tool chests, freight crates): `grep -l lootContainer content/prefabs/*.json` before using one as filler, since loot goes on in the loot pass, not as dressing ([map-loot.md](../features/looting/map-loot.md)). Build cargo and stock from the loot-free loads (`stock-*`, `pallet-stack-double`, `sack-pallet`, bales, drums).
- Racks are see-through at eye height (`-stocked-3` and `-6` especially), and so is a truck's bare deck. Use solid stacks to end a line.
- Floors and roofs you can step off stay at or under 3.3 m (3.2 is a good default), or the drop counts against the map.
- `roomWalls` openings on one wall line may not overlap along it, even at different heights; stagger upper doors and windows against the ground floor's. An upper floor in a taller room's wall line uses that wall.
- Keep a door's width clear on both sides of every doorway, at stair feet and at drop gaps.
- Stairs built from separate tread boxes (a spiral round a tank) need a gentle pitch, about 0.25 m up per 0.45 m along, and a clear band between their rails wider than a nav cell's diagonal: the tread two ahead otherwise overhangs the AI's headroom check between nodes, and the nav breaks a couple of meters up while players still walk it. A `stairs` node collides as a ramp and doesn't have the problem. Check with `--reach` up the stair with any other way up removed.
- Give a new building's ids their own prefix: two-letter prefixes clash (`bs-` was taken).
- Check a prefab's origin before placing it (`truck-tire-1` sits at its middle, so place it 0.4 m up).
- For concealment that stops nothing (curtains), use `foliage` parts: they block the AI's sight, not shots.
- The fewest tokens go on placement: write a room's dressing in one block from the plan's coordinates, then let the checks find the misses.
