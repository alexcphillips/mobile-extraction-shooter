# Harbor (the next port map)

The port map that replaces Port, built on what Port taught ([port-lessons.md](port-lessons.md)): a working harbor on a dock basin, smaller than Port and larger than Calder, with a few places each worth the trip and the ground between them part of the game. It must be quick to find your way in, lootable in one raid, and lean on industry, contraband and the sea rather than cover every kind of loot. Draft, not live.

## Rules

- **Port-lessons' rules hold here first**: job first, footprint last; open, simple rooms; ground first, places after; draws apart with one place inside the ring; a map leans on a few kinds of loot.
- **The plan is the source; the map is built from it.** Change `scripts/harbor-plans/c.mjs` (or the generator), rebuild with `node scripts/gen-harbor.mjs c`, then rebake the light (`node scripts/light-bake.mjs harbor`). The generator runs the overlap check; don't show the user a build that fails it. Hand back a change as before and after shots.
- **The user marks spots with plain boxes in the editor**: a box with no id is a request about that spot (fix this ground, put something here). Find it in `content/maps/harbor.json` (unkeyed nodes, in any group), act on it, and remove it when done. If none is there, the editor save didn't reach the file: ask the user to save again before rebuilding, or the rebuild and the save clash.
- **Every site sits on its ground** (the sheet's site-fit line): a pad that cuts or fills more than a little names its earthworks and why, or the ground or the site moves.

## Decisions

### Shape

- **The dock basin (draft C)** goes forward: the basin cuts only partway in, leaving land deep enough for places in several rows.
- **The canal strip (draft A)** is tabled *(the user's call)*: at this size each bank holds one row of buildings, walked left to right. A different kind of map, built around that linear progression, could use it. Its plan stays in `scripts/harbor-plans/a.mjs` and rebuilds with `node scripts/gen-harbor.mjs a`.
- **The L round a bay** was dropped; see Room to vary the route in [port-lessons.md](port-lessons.md).
- **The valley and the terraces** were drawn as site sheets (`valley.mjs`, `terraces.mjs`) and the valley built in 3D (map `harbor-valley`); the user went back to C. They stay as plans for later maps.

### Places

- **Customs is the top spot, placed on purpose**: the seizure cage and the director's office, by the dock and the jammed bridge.
- **The rail depot is the industrial top spot**: an engine shed open like the Substation, and a locked parts store with the industrial jackpot. It takes the place of the Storage Sheds and the Maintenance Facility, which were dropped; the port's look comes from the ship, the quays, the cranes and the container stacks instead.
- **The ship's pull is its best key door and the Captain, not its loot overall** *(the user's call)*: the Captain ([bosses/captain.md](../bosses/captain.md)) carries over to the new ship with his crew and his rules, and the ship isn't rolled to rival Customs or the depot. It isn't placed next to Customs.
- **A roaming boss squad is a later idea** *(the user's call)*, designed once the woods exist: a known circuit through the woods between the inland places, coming to loud fights and never to a player it hasn't found, heard before seen, off the spawns early in a raid and off the top spots, not every raid.
- **The coast guard station is the military seam** on the bluff top, as a walled compound of a few buildings with separate jobs, not Port's small station. Its high ground mustn't become a perch over the map: its walls set back from the edge, its buildings looking inward and out to sea, a gate at each ramp.
- **The Substation mixes industrial and electrical** (electrical inside the main building, industrial in its yard).
- **The Dorms are two buildings, no connector**: one of two floors, one of three. Their exteriors carry over; their rooms, sizes and halls don't. Short wings with stairs at both ends and one repeated room size, a few bigger rooms with their own jobs, and locked rooms opened by keys found elsewhere.
- **A container depot sits inside the ring of places** as the west's industrial stop: a cross-dock warehouse open inside, and container stacks laid out with aisles and gaps.
- **Medical stays thin** on this map; Calder is where medical comes from.
- **The military barrier wall doesn't suit this map** *(the user's call)*: it belongs on Calder or another close-quarters map, across a street in tight blocks.

## Where it lives

- Tools: `scripts/gen-harbor.mjs <plan>` builds a draft from a plan in `scripts/harbor-plans/` (draft C is `c.mjs`, map `harbor`); `scripts/harbor-plan-sheet.mjs <plan>` draws its sheet, with the spacing and site-fit lines; the plan engine is `scripts/mapkit/terrain-plan.mjs`.
- Content: `content/maps/harbor.json`, `content/raids/harbor.json` (a draft raid, dev builds only).
- Docs: [port-lessons.md](port-lessons.md), the roadmap's next port map sessions.

## Open questions

- **Where the woods go and what their landmarks are**, settled with the user in EN-6. A starting proposal: a birch grove in a hollow of the west hillside, a dark spruce wood along the north edge, a burned stand on the shelf, a split rock at the shelf's rim, a fallen tree across the gully, old field walls through the trees, a lone dead pine on the bluff's edge. Stands also screen the shelf-west spawn from the container depot and break the view from the bluff ramps.
- **The ship's size** follows the Captain's ground (his halls, the hold, the citadel), settled when the ship is planned.
