# Building exteriors

How to make a building's outside read as a building, not a box, without changing how it plays. The reference builds are the Maintenance Facility on Port (`scripts/port-works-exterior.mjs`: gabled bays, facade trims, a stack and a water tank) and the car park beside it (`carParkLook` in `scripts/port-carpark.mjs`: precast concrete, brick stair towers, parking signs). Read this before dressing or restyling any building's outside.

## Rules

- **Silhouette first, then trims.** A roofline and changes in height do more than any detail: a flat box with perfect trims still reads as a box. Give each mass its own roof form (gables over halls, flat behind a parapet for contrast) and each cluster one vertical landmark (a stack, a water tank, a tower). Then add the trims that say what the building is.
- **Each building has its own look, fitted to its use** *(user's call)*. Don't carry one building's palette or accent onto its neighbors: the facility's orange band belongs to the facility, and the car park is concrete, brick and blue parking signs. Use an accent color sparingly, on bands, rails and signs, never on whole walls.
- **Interiors don't change.** New roofs stand on the existing ceiling slab, and dressing goes on outer faces only. A wall can be "outside" in the builder but indoors at its foot (a hall's wall under a lean-to's roof): ground-level dressing stays off any stretch whose outside is under a lower roof.
- **Dress from the building's own nodes.** Read its walls and openings and generate the trims from them (`facade()` does this), so moving a door or window moves its trims on the next run. Don't hand-place trims against openings you've copied as numbers.
- **The gameplay rules still hold:**
  - *No fake cover:* anything that looks structural collides (pilasters, parapets, stacks, tank legs); decoration is drawn.
  - *Nothing new to climb:* a roof, tank or sign top is out of a jump and vault's reach from everything beside it, parapets and parked cars included. A drawn ladder is a look; a `ladder` node is a climb.
  - *Sightlines stay as designed:* openings added for looks (a car park's vent band) sit above head height, unless changing the lines is the point.
  - *Doorways stay clear:* canopies go above the door head and shutter curtains above head height.
- **Put exterior code in its own file or function**, keyed off the builder's output, rather than inside a builder that's being changed for other reasons.

## The kit

What has worked, roughly in order of how much it does:
- **Roofs:** the map kit's gabled `roof` (in `scripts/mapkit/building.mjs`), one per bay, gable ends toward the street; a flat roof behind a parapet with coping; ridge vents, rooflights and roof plant (`ac-condenser`).
- **Landmarks:** a stack, `water-tank-tower` on a roof, lamp posts on a deck.
- **Facade:** a base course, a band under the eaves or at the slab edge, expressed columns or pilasters, downpipes at the corners. For brick or glass, use skins on the faces that show.
- **Openings:** sills and heads on windows, a canopy over each door, roller-shutter housings, rails and a half-raised curtain on vehicle doors, a vent band for an open car park.
- **Signs:** a board with a mark and lettering bars, or a pylon. Letters are drawn boxes laid out from the viewer's right on each face (`letterP` in `scripts/port-carpark.mjs`), because the same coordinates read mirrored on the opposite face.
- **Inside a public building** (a car park): bay lines, column guards, ceiling lights, exit signs.

## Process

1. **Look first.** With the dev server up, take views from each side, one at street level and one from above: `node scripts/map-shot.mjs <map> <out-dir> <name>=cx,cy,cz,tx,ty,tz ...` (camera, then target, in map meters). Put the pictures in the scratchpad. Say what reads wrong before changing anything.
2. **Find the builder and its frame.** Grep the map's feature doc for the building, read the builder's header, and get world bounds with a `node -e` over the map. Never read the map file whole.
3. **Write the dressing** as its own function, wire it into the generator, and regenerate. The generator runs the overlap and fake-cover checks and pulls back coplanar faces.
4. **Check that play didn't change:** `node scripts/map-report.mjs <map> --zone <area> --detail` (perches and drops the same as before), and `node scripts/poi-review.mjs` with `--lines` and `--reach` for the area. For a new prefab, run `node scripts/prefab-flicker.mjs <id>` and `node scripts/coplanar-faces.mjs --prefab <id>`, and look at it with `node scripts/prefabs.mjs <id> --sheet`.
5. **Look again from the same views**, and fix what reads wrong: mirrored letters, floating parts, trims inside a room.
6. **Report** with the screenshots' paths and one short table of the checks.

## Pitfalls

- **`roomWalls` paints a wall in the outside color if any part of it meets open air**, so a full-height wall can be indoors below a lean-to's roof. Test each spot's outside before dressing it.
- **The kit's `roof` runs its ridge along x.** For a north–south ridge, put its nodes in an unnamed group turned 90°. Where two gables meet, inset each by the eave overhang so the eaves meet over the valley instead of crossing.
- **The sheets of a sloped roof dip below their eave line.** Lift the roof off a flat slab and fill the strip under the gable, or the sheets cut into the slab.
- **Openings on one wall line may not overlap along it, even at different heights.** Put added openings, like vents, only in the line's free spans.
- **Skins stand off the face**, never level with it, and stop at an opening's edge. Markings on a floor or deck go at least a centimeter above its top.
- **Ids are lower-case letters, digits and dashes, and unique.** Generated pairs (two vents per ridge) need an index, not a direction that can come out the same.
