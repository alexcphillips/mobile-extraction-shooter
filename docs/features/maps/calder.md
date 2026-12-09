# Calder

The beginner map, a tier below Port: a few blocks of a city's business district that the army fenced off as an evacuation point, then left with its supplies still inside. It must be quick to learn (a new player knows its streets after a few raids), hold five parties, and give each place its own kind of loot, so where you go depends on what you're after.

## Rules

### Role and tier

- **The starter map** *(user's call)*: below Port, gentle on new players. Mostly entry loot, few enemies, one or two high-value spots that reward learning the map. Higher-tier settings (hospital, airport, casino resort, a Voltex campus) stay off it.
- **Our own district** *(user's call)*. It fills the role a small beginner city map plays in the genre, but its streets, buildings, landmarks and story are ours. No single corporation's tower at its heart.
- **Built-up, little terrain** *(user's call)*: streets, plazas, buildings. No woods, no mall.

### Size and parties

- **About half Port's play area, five parties** *(user's call)*. Check with `node scripts/map-report.mjs calder --compare port` once blocked out.
- **PvP-first** (CLAUDE.md): fair spawns, no unanswerable perch, every place reachable by two or three routes, extracts spread across the map. AI reach still matters for PvE.

### Streets

- **New York-inspired streets, nothing like Port's roads** *(user's call)*. Our own city, not New York: no real street names, landmarks or brands. An asphalt grid of wide avenues and narrower cross streets, concrete sidewalks with curbs round every block, crosswalks on every leg of a junction, traffic signals where a street meets an avenue, stop signs on side streets, at the alley and at the band. Street furniture to match. Don't reuse Port's road strips or paving.
- **A straight street is a long line, so every long one is broken** with things that belong on a closed-off street (wrecks, a stalled bus, army barricades, sidewalk sheds), never a lone box.
- **The streets hold the evacuation's traffic** (Claude's call): a queue stalled in the lanes of the avenues and the band, changing lanes so it never makes one straight cover line, and cars parked at the curbs. Both keep clear of junctions, spawns, gates, extracts and the line breakers. Without it the streets were far more exposed than Port's.
- **The paved court between the offices and the Service Alley is the army's motor pool** (Claude's call), so it isn't an empty square.
- **The gaps round the blocks are dressed as what they are** (a delivery yard, a car park, the bus queue), by hand, not scattered.
- **Corwin Way is a diagonal promenade across the plaza only** *(user's call)*: paved, from the checkpoint at the plaza's mouth to the Service Alley, between the hotel and the offices. The diagonal street through the blocks and the five-way junctions were removed; the grid's long lines are broken by the line breakers alone.
- **Sizes may follow Port's** where it has one (road widths, spawn spacing) *(user's call)*; the look doesn't.

### Edge band and spawns

- **A clear band round the edge holds only streets, cars, street furniture and the spawn barriers** *(user's call: spawns not right by the big places)*. The nearest place to any spawn is a minor one.
- **Five spawns, one at each cordon gate.** Each is behind solid barriers (`jersey-barrier`, `barrier-block`, trucks, containers), never tents, with two ways out and no sight of a neighbor, checked by raycast as on Port.
- **Each spawn has a row of barrier blocks across its way in and a truck along the cordon beside it**, so it leaves by either end and sees no neighbor (checked by raycast with a squad's spread).
- **Gates are spawn barriers only.** The checkpoint that matters is the inner one.

### Places

- **Tall outside, small inside** *(user's call)*: buildings may be city height, but only the lowest floors are enterable and the rest is a sealed mass, so the playable area stays small. Every building is tall except the bank and the gas station; the hotel and the offices stay the tallest.
- **Every place has its own silhouette and palette**, so a player can tell what it is at a glance (exteriors.md).
- **Every place has two or three ways in.** No dead-end building with one door.
- **Each place leans to its own loot**, checked against Port's places so no two share a theme.
- **No school, church or anything school-themed** anywhere on the map *(user's call)*.

### Major places (the center)

- **Hotel, the command post.** A co-main landmark. Its ballroom is the evacuees' registration hall (documents, personal kit); the command room upstairs holds intel and keys. Army banners and floodlights on the roof. Ways in: lobby, ballroom, bar, service dock, alley door, subway stairs.
  - **A courtyard hotel** *(user's call)*: a tall stepped tower along North Street, two wings reaching toward the plaza round an entry court. The court breaks up the plaza's edge and hides no one: windows look into it and shots go back up through them.
  - **A luxury hotel, not brick** *(user's call)*: pale limestone with bronze window bays and gold trim, a black and gold marquee.
  - **Two floors are enterable, the rest is sealed.** The gallery upstairs over the court is strong ground, so it has two stairs (the lobby's open one, the staff one) and the balcony's drop into the ballroom. The galleries' doors are staggered on both floors, so no line runs their length.
  - **The command room is a key room** (`hotel-command-key`).
- **Office building.** The other co-main landmark, across the plaza from the hotel: a slim glass tower of two offset slabs, general tenants (documents, electronics). One tenant, Voltex, has a wing of floor 3: a sales office, a boardroom, and a locked server room (`voltex-server-key`) with one good item. Ways in: lobby, rear lobby, loading dock, fire exit, the garage bridge.
  - **Floors 1 and 3 are enterable, 2 is sealed** *(user's call)*. The elevators are out of order, so the only way up is two emergency stairs past floor 2's blocked doors. The bridge arrives at floor 2, so it leads only into the west stair.
  - **Floor 3's windows are slots too narrow to climb through**: a slice of the plaza each, shot both ways, and no jump out. Two stairs in different corners and a corridor loop keep one squad from holding it easily.
- **Bank.** Safe deposit boxes behind a key: one rich room, not the map's richest place in total *(user's call)*. Ways in: the portico, the truck bay, the staff door toward the plaza, the accounts office's window.
  - **Low classical granite under a copper dome**, so it stands out among towers.
  - **The vault is downstairs** *(user's call)*, reached by the public stair and the staff one, so it isn't a dead end. The safe deposit room off it is the key room (`bank-deposit-key`), its one way in locked.
- **Supermarket, the aid depot.** Food and household. Aid pallets and queue barriers break up the floor, so it's never an open hall. Ways in: front and side doors, loading bays, a staff door onto the Service Alley, the cut-through.
  - **The ground floor of an apartment block**, the aid depot by the dock, the aisles and checkouts by the street.
  - **A cut-through south of it** joins the Service Alley to East Avenue.
- **Inner checkpoint** across Corwin Way at the plaza's mouth *(user's call)*: sandbags and barriers, entry-level weapons, rigs and ammo, kept small so it doesn't compete with a future military map. **Wings of barrier blocks run to the bank and the shut building** so nobody just walks round it: the guarded lane, or a gap in either wing.

### The plaza

- **A fight across layers, not an open field**: a raised monument terrace on Corwin Way's line in the middle, the subway under it, the hotel's gallery and the offices' slots over it.
- **The terrace's parapet is eye height from the plaza and waist height on it**, so holding it shows you to everyone. Steps on all four sides.
- **Round it, clusters that belong to the side they stand on**: the army's evacuation lines by the checkpoint, its post by the hotel's court, the bank's back, the stalls by the alley, the offices' forecourt. Tents hide you and stop nothing; trees are dressing.

### Minor places (round the center)

- **Pharmacy** *(user's call: the map's medical place; no clinic, and the hotel isn't a triage)*.
- **Liquor store**: alcohol and a till, barred windows and neon.
- **Gas station**: fuel, food and a till under a bright canopy; anchors an extract at the edge.
- **Parking garage**: glove-box loot and a flank route, its deck 2 bridged to the offices. **The decks above are sealed and there's no roof to reach** *(user's call)*, so it isn't a perch over the plaza. Shear walls and vans cut its aisles.
- **Service Alley** *(user's call)*: a tight back-alley yard of transformers, pipes and dumpsters linking two main streets. Its draw is the route, not the loot: hand tools and junk only, no keycard and no substation table, so it stays apart from Port's Substation. Plant and dumpsters reach out from alternate sides, and a brick yard wall with gaps keeps it an alley along the plaza.
- **Corner grocery** by the north gate: household, with a flat upstairs, a small dead end. **The only shop with a flat that's open** *(user's call)*; the others are shut.
- **Low-tier stops** *(user's call)*: a restaurant, a laundromat, a pawn shop and a phone repair shop, each small with its own loot lean, checked against the map's other places when loot goes in.
- **Shut buildings space the places out** *(user's call)*: boarded up, chained doors, barred windows, not enterable, in several looks so no two read alike. They're the between, not filler with loot.

### The subway

- **A station under the plaza, with three entrances that roughly link the busiest points** *(user's call)*: an alternate route, not the best one.
- **A New York-style station on two levels, spacious rather than long** *(user's call)*: a mezzanine (fare control, a token booth) that all three entrances come down into, overlooking a hall of two side platforms either side of three tracks, a stalled train on the middle one. Entrances are single straight flights from the street, never long hallways.
- **Its platforms are contested in their own right; no entrance sits near a spawn.** Columns down the platforms and between the tracks are its cover; the train is cover in the track bed.
- **The AI reaches all of it** (Claude's call): a stair from the mezzanine to the north platform, a footbridge over the tracks with a stair to each platform, steps down to the track bed at the platforms' east ends. **Cutting through the train is player-only**: its doors are a climb from the bed.
- **No darkness or echo** *(user's call)*: the engine has neither, and the station is built without them.
- Lost property, a newsstand and a transit police booth on the platforms.
- **The far exit is the track tunnel past the platforms' east end**: walk out along the tracks.

### Loot by place

- **Mostly entry loot, and items rather than cash** *(user's call)*: safes hold `keepsakes`, counters the shop's goods, with cash only now and then.
- **The bank isn't the map's richest place in total** *(user's call)*: the hotel and the offices come to more. Its deposit room is worth a lot for one room, and sometimes holds a legendary.
- **Three locked rooms**: the bank's deposit room, the hotel's command room and Voltex's server room.
- **Each key lies loose at one of three spots its holders would use**, now and then: the command key at the hotel desk, the checkpoint or the plaza post; Voltex's at the offices' desks; the bank's at the bank's own desks.
- **Every spawn has something small to search on its way in**: a few of the stalled cars near each have a glove box.

| Place | Leans toward |
|---|---|
| Hotel | evacuees' things (`personal-kit`, `household`), the bar's bottles; the command room `intel`, `military-tech` |
| Offices | desk electronics; the parcels room; Voltex `computer-parts-highend` |
| Bank | customers' things, a little cash; the deposit room `keepsakes` |
| Supermarket | `groceries`, `household`; the aid depot `medical` |
| Checkpoint | entry-level `weapons`, `ammo`, `rigs` |
| Plaza | the army's aid, the stalls' food |
| Pharmacy | medical, the map's one medical place |
| Liquor store | `bar`, a till |
| Gas station | fuel and vehicle parts |
| Garage | glove boxes |
| Pawn shop | `craftwork`, now and then jewelry or tools |
| Phone repair | `electronics` |
| Restaurant, grocery, laundromat | food; food and the flat's things; clothes and pockets |
| Subway | lost property; the police post's kit |
| Bus lot | dropped bags |
| Service Alley | `hand-tools` only |

### Enemies

- **Few** (Claude's call, for the beginner map): no boss, a pair of scavs at the hotel and at the checkpoint, one at the other big places, and at the smaller ones only some raids. Two roam the avenues, some raids.
- **Four PMC squads, one at each spawn players don't use**, each with its own area, and a few late ones.
- A change to a place's rooms needs its scavs' stops checked: `scripts/mapkit/calder-ai.test.mjs` fails on one the AI can't reach.

### Extracts

- **Four, anchored at places a new player can name** *(user's call)*: the gas station, the bus marshalling lot (evacuation buses as cover), the subway's far exit (out along the track tunnel past the platform), the garage ramp.
- **Every spawn has at least two extracts not on its own side.**

## Decisions

- **Mixed offices, Voltex as a tenant, not its headquarters** *(user's call)*. Voltex is the top-end electronics brand; a Voltex building on the beginner map would put top-tier loot in front of new players. A Voltex campus can be its own higher-tier map later, so its name is only inside its wing, never on the building.
- **Two co-main landmarks, hotel and offices, on opposite sides of the plaza** *(user's call)*: two anchors to fight over instead of one.
- **The bus lot is small** *(user's call)*: it shares its block with other buildings, so it isn't a big open field.
- **Major places in the center, minor ones round them, the edge kept clear**: five parties need more than a handful of places to spread over, and spawns stay clear of the big places.

## Where it lives

- Content: `content/maps/calder.json` and its raid `content/raids/calder.json` (dev only until the user lists it).
- Plan: `scripts/calder-plan.mjs` holds the layout as data (streets, blocks, places and their ways in, gates, extracts, line breakers); `scripts/calder-plan-sheet.mjs` draws it for review. The generator builds from the same module, so a change to the plan is made there first.
- Subway: `scripts/calder-subway.mjs` (its own module, called by the generator): the station's spaces, levels and entrances; it cuts the terrain and the street slabs where it comes up. The stalled train is the `subway-car` prefab.
- Hotel: `scripts/calder-hotel.mjs` (its own module, called by the generator): its rooms, stairs, furniture, court and tower.
- Offices and garage: `scripts/calder-office.mjs` and `scripts/calder-garage.mjs` (the bridge is the garage's; both read its `DECK` and `BRIDGE`).
- Bank, supermarket, checkpoint: `scripts/calder-bank.mjs` (its vault cuts the terrain and the street slab as the subway does), `scripts/calder-market.mjs`, `scripts/calder-checkpoint.mjs`.
- Every other building's height and style: `scripts/calder-blocks.mjs` (one table, `BLOCKS`), with the shut buildings' street fronts.
- Minor places: `scripts/calder-shops.mjs` (each shop's rooms, openings and furniture as data) and `scripts/calder-alley.mjs`.
- Plaza: `scripts/calder-plaza.mjs`. Street traffic, motor pool and gaps: `scripts/calder-streets.mjs`.
- Loot: `scripts/calder-loot.mjs` (the containers it adds, every place's mix, the keys' spots). Enemies: `scripts/calder-ai.mjs`.
- Generator: `node scripts/gen-calder.mjs` builds the map from the plan (streets and their markings, blocks, Corwin Way and the plaza, places as massing, the checkpoint, the cordon and spawn cover, the line breakers, the skyline past the fence). Re-runs keep hand edits (mapkit `generated.mjs`).
- Tools: `scripts/map-overlaps.mjs`, `scripts/map-fake-cover.mjs`, `scripts/map-report.mjs`.

## Open questions

- The map's name.
