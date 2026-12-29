# Calder

A small map that sets the bar on its own: a few blocks of a city's business district that the army fenced off as an evacuation point, then left with its supplies still inside. It must be quick to learn (its streets known after a few raids), hold five parties, and give each place its own kind of loot, so where you go depends on what you're after.

## Rules

### Role and tier

- **No beginner map, and Calder sets the bar on its own** *(user's call)*: it isn't tuned against Port, which is going away. Calder is small and quick to learn, but a Hangar level or quest item must be a fair chase on it. What sets it apart is its loot (offices, a hotel, shops and an aid depot), so the map you pick depends on what you're after. Its rates are set (`rarity-targets` in the loot-check keep file); check Hangar items with `node scripts/hangar-difficulty.mjs`. High-value rooms reward learning the map. Higher-tier settings (hospital, airport, casino resort, a Voltex campus) stay off it.
- **Our own district** *(user's call)*. It fills the role a small city map plays in the genre, but its streets, buildings, landmarks and story are ours. No single corporation's tower at its heart.
- **Built-up, little terrain** *(user's call)*: streets, plazas, buildings. No woods, no mall.

### Size and parties

- **About half Port's play area, five parties** *(user's call)*.
- **PvP-first** (CLAUDE.md): fair spawns, no unanswerable perch, every place reachable by two or three routes, extracts spread across the map. AI reach still matters for PvE.

### Streets

- **New York-inspired streets, nothing like Port's roads** *(user's call)*. Our own city, not New York: no real street names, landmarks or brands. An asphalt grid of wide avenues and narrower cross streets, concrete sidewalks with curbs round every block, crosswalks on every leg of a junction, traffic signals where a street meets an avenue, stop signs on side streets, at the alley and at the band. Street furniture to match. Don't reuse Port's road strips or paving.
- **A straight street is a long line, so every long one is broken** with things that belong on a closed-off street (wrecks, a stalled bus, army barricades, sidewalk sheds), never a lone box.
- **The streets hold the evacuation's traffic** (Claude's call): a queue stalled in the lanes of the avenues and the band, changing lanes so it never makes one straight cover line, and cars parked at the curbs. Both keep clear of junctions, spawns, gates, extracts and the line breakers. Without it the streets were far more exposed than Port's.
- **The paved court between the offices and the Service Alley is the army's motor pool** (Claude's call), so it isn't an empty square.
- **The gaps round the blocks are dressed as what they are** (a delivery yard, a car park, the bus queue), by hand, not scattered.
- **Scaffolding on fronts round the map** *(user's call)*: runs standing off a building so there's a way behind too, as eye cover on the sidewalks.
- **The buses can be walked into** *(user's call)*: doors open, seats and an aisle inside, a bag or pack left in a few. Their windows stay dark from both sides, so a bus still breaks a street's line.
- **No electrical plant in a roadway** *(user's call)*: it stands against a wall.
- **No diagonals** *(user's call)*: no diagonal street and no paved strip across the plaza. Corwin Way is only the line the inner checkpoint stands across; the grid's long lines are broken by the line breakers alone.
- **Sizes may follow Port's** where it has one (road widths, spawn spacing) *(user's call)*; the look doesn't.

### Edge band and spawns

- **A clear band round the edge holds only streets, cars, street furniture and the spawn barriers** *(user's call: spawns not right by the big places)*. The nearest place to any spawn is a minor one.
- **Five spawns, each along the band from a cordon gate and out of the street's line** *(user's call: no barrier wall in a new player's face)*. A spawn may sit well along the band from its gate when that keeps it fair to its neighbors *(user's call)*. A trailer across the band on the gate's side and a bus across the other way close its long lines, with a way out past each end and no sight of a neighbor, checked by raycast.
- **No spawn owns a co-main landmark, and every spawn has a place it reaches first** *(user's call)*: a spawn's walk to a major place is never far ahead of the next spawn's, and each spawn reaches at least one place before the others. `loot-spread.mjs` warns of both (the generator prints them); after moving a spawn, run the bot raids too, since two spawns can share a route into the center without either check seeing it.
- **Gates are spawn barriers only.** The checkpoint that matters is the inner one.

### Places

- **Tall outside, small inside** *(user's call)*: buildings may be city height, but only the lowest floors are enterable and the rest is a sealed mass, so the playable area stays small. Every building is tall except the bank and the gas station; the hotel and the offices stay the tallest.
- **Every place has its own silhouette and palette**, so a player can tell what it is at a glance (exteriors.md).
- **Every place has two or three ways in.** No dead-end building with one door.
- **Each place leans to its own loot**, checked against Port's places so no two share a theme.
- **No school, church or anything school-themed** anywhere on the map *(user's call)*.

### Major places (the center)

- **Hotel, the command post.** A co-main landmark. Its ballroom is the evacuees' registration hall (documents, personal kit); the command room upstairs holds intel and keys. Army banners and floodlights on the roof. Ways in: lobby, ballroom, bar, service dock, alley door.
  - **A courtyard hotel** *(user's call)*: a tall stepped tower along North Street, two wings reaching toward the plaza round an entry court. The court breaks up the plaza's edge and hides no one: windows look into it and shots go back up through them.
  - **A luxury hotel, not brick** *(user's call)*: pale limestone with bronze window bays and gold trim, a black and gold marquee.
  - **Two floors are enterable, the rest is sealed.** The gallery upstairs over the court is strong ground, so it has two ways up (the lobby's open stair, and the dock's fallen ceiling, whose slab is a ramp *(user's call, over a service stair)*) and the balcony's drop into the ballroom. The galleries' doors are staggered on both floors, so no line runs their length.
  - **The command room is a key room** (`hotel-command-key`), with no window in its outside walls: its bays on the street are blind.
  - **Nothing unlocked upstairs matches what the key buys**: the signals room next door is radios and bunks, its finds loose military kit at the sets (`signals-desk`), never a second server.
  - **The ballroom is laid out as the registration hall**: a roped queue from the gallery, a line of desks, files behind, the aid at the stage end. The banquet kitchen keeps only the floor its job needs; the bag room runs the east wall, so the alley door comes in through it and it is no one-door pocket.
- **Office building.** The other co-main landmark, across the plaza from the hotel: a slim glass tower of two offset slabs, general tenants (documents, electronics). One tenant, Voltex, has a wing of floor 3: a sales office, a boardroom, and a locked server room (`voltex-server-key`) with one good item. Ways in: lobby, rear lobby, loading dock, fire exit, the depot bridge. The ground is one lobby hall round the lift core with a screening line across it, and the mail and parcels room off the dock is its draw. On floor 3 the two stairs' passages meet only through Voltex's sales floor: the hall behind the lifts is closed off *(user's call: one player there watched both stair heads, the only ways up)*. The law firm has no safe; the floor's one safe is behind Voltex's key *(user's call)*. It is built from its plan, `scripts/calder-office-plan.mjs` (rooms, ways through and every piece): change the plan, not the builder.
- **Mechanic depot** *(user's call: the old parking garage turned into the town's industrial place)*. The city's bus works: a sawtooth-roofed bus hall, a counter and its stores, a machine shop, a service hall with car lifts, a paint booth and a body shop, under a deck of cars waiting their turn. Machine parts and tools are its draw, the dear ones behind the parts store's key (`depot-parts-key`).
  - **The halls are open to the roof, the middle stands under the deck**: a car lift is taller than the deck, and the deck's overlook makes the bus hall a floor to be watched from above. Three ways up (the ramp, the stair, the offices' bridge) so the overlook is never one squad's to keep.
  - **Buses, racks and lifts cut the halls, not walls.** The lobby's two openings stand off each other's line, and the lifts' tool racks are tall on purpose: either change gives one spot a view through the whole building.
  - **Nothing opens toward the extract on West Avenue**: the windows on that side are over head height, so nobody holds the extract from inside.
  - **No roof to stand on**: the works over the deck are sealed.
  - **Floors 1 and 3 are enterable, 2 is sealed** *(user's call)*. The elevators are out of order, so the only way up is two emergency stairs past floor 2's blocked doors. They carry on up past floor 3, barricaded *(user's call)*, so the tower reads as going on. The bridge arrives at floor 2, so it leads only into the west stair.
  - **Floor 3's windows are slots too narrow to climb through**: a slice of the plaza each, shot both ways, and no jump out. Two stairs in different corners and a corridor loop keep one squad from holding it easily.
- **Bank**, on East Avenue *(user's call: planned again from nothing, for the bank job)*. Safe deposit boxes behind a key: one rich room, not the map's richest place in total *(user's call)*. Two buildings with a truck court between them, joined only underground. Ways in: the front doors at the south end, where two squads' walks come out nearly even, the side doors, the cash machines and the staff door on the alley, the court's two gates, the guards' door.
  - **Two looks on purpose**: the old hall is low classical stone under a copper dome, so it stands out among towers; the secure wing is a later concrete box.
  - **The vault level runs under both** *(user's call: the vaults are downstairs)*, with a stair at each end and one in the middle, so it's never a dead end. The safe deposit room (`bank-deposit-key`) is by the marble stair, the second vault by the wing's, the ledger store between them. Each vault has one way in.
  - **The looters' drill stands in the second vault's lobby only in a raid whose event is the bank job** *(user's call)*, and nothing else opens that vault ([raid-events.md](../raid-events.md)). The lobby holds cash in every raid. The deposit room's walls hold: its key is the only way in, in every raid.
  - **Next to no spot holds both ways into a lobby**: the stacked coin, the booths' screens and the staggered ledger shelves are tall and solid for this, so none of them comes down or opens up. Cash shelving doesn't do the job: it's an open frame a line passes through.
  - **The gallery watches the hall, but not the tellers' side under it**, and has two stairs up, so it isn't one squad's to keep.
  - **No bigger than this** *(user's call: a first plan was cut for its size)*: a squad at one end should run into a squad at the other.
- **Supermarket, the aid depot.** Food and household. Aid pallets and queue barriers break up the floor, so it's never an open hall. Ways in: front and side doors, loading bays, a staff door onto the Service Alley, the cut-through.
  - **The ground floor of an apartment block**, the aid depot by the dock, the aisles and checkouts by the street.
  - **A cut-through south of it** joins the Service Alley to East Avenue.
- **Inner checkpoint** across the plaza's north-west mouth *(user's call)*: sandbags and barriers, entry-level weapons, rigs and ammo, kept small so it doesn't compete with a future military map. **Wings of barrier blocks run to the shut buildings either side** so nobody just walks round it: the guarded lane, or a gap in either wing.

### Minor places

- **No empty pockets under stairs** *(user's call)*: solid from a stair's top to the wall behind it.
- **Each south corner has a place of its own, so the south spawns have something near** *(user's call)*: the hunting store in the southwest, the city museum a block in from the southeast. Each sits a short walk from its spawn but not on it, and its ways in don't face the spawn.
- **The hunting store is two floors and open** *(user's call)*: a double-height sales floor broken up only by store things, a clothing mezzanine over it, and at the back upstairs only a small gunsmith's workshop and an office that loop with the mezzanine; the rest of that floor is closed off. The scopes are kept at the gunsmith's, so taking the draw means climbing one of the two stairs, and the workshop's two ways through are set so no spot sees both stair heads. The back stair's head opens onto its landing without a door. It has a scav of its own on both floors *(user's call)*, though the other edge places have none.
- **The city museum is three floors round an atrium** *(user's call)*: open stairs climb the atrium, a back stair serves the dock, and a fire escape outside reaches the upper floors. Its upper windows sit high, so you fight for its rooms rather than from them over the street. Each floor has few rooms and the rest is closed off, walled with no way in *(user's call: it held far too much floor for a minor place, and nobody went up)*: the history hall, the shop and the dock on the ground, one gallery and the collection store on floor 2, the director's room with the archive on floor 3. It has a scav of its own whose patrol climbs all three floors.
- **The laundromat is the army's decontamination point** *(user's call)*: evacuees came in to the intake desk, undressed in the strip room, walked a shower line and came out on the clean side, and what they carried was bagged and tagged behind. Its loot is that: their jackets, tagged bags in two open canvas bays, and two locked plywood booths (the better bags, and quarantine with its long shot). The crew's post is up front, and a small sampling room holds samples, not medicine. Three ways in (front, back yard, the crew post's side door) and two loops through the rooms, so its scav never patrols into a dead end. Two spots are kept for future quests, the sampling room's cold box and the crew's radio log; their markers go in with a quest.
- **Above the grocery is its owner's flat** *(user's call)*: one whole floor is too big for a flat, so the street side is the home and the back half is closed off, with the stock in a stockroom behind the shop. The flat is a few whole rooms (living room and kitchen as one, a bedroom, a bathroom), not a corridor of small ones. The bedroom holds the flat's finds and is the far end of a dead end up the only stair: going for it is the grocery's gamble. The flat's front door stands at the far end of the hall from the stair's head, so the living room can't watch the stair.

### The plaza

- **A city square round a center fountain** *(user's call)*, laid out square to the buildings: walks to the fountain (dry: the city's shut off), lawns between them, food trucks, market stalls and tables with umbrellas at its sides.
- **Nothing is scattered** *(user's call)*: every piece belongs to a place on the square (the fountain, a lawn, the food court, the market, the clock, the army's registration tents). **Trees grow only on lawns.**
- **Cover comes from what a square has**: the fountain blocks the middle line, and lawn hedges, trucks, stalls and planters give waist cover on every crossing. Low enough that the hotel's windows and the offices' slots still look down into it. Tents and umbrellas hide you and stop no shots, but you can't walk through a tent's canvas *(user's call)*.

### Loot by place

- **A van is closed unless it's named open** *(user's call)*: one open van at a place that has vans (its dock, bay or court, the others there shut) and one on a street halfway between two places, none near a spawn; the list is in `scripts/gen-calder.mjs`.
- **Items rather than cash** *(user's call)*: safes hold valuables and papers, counters the shop's goods, with cash only now and then.
- **Evacuees' bags hold no craftwork** *(user's call)*: `craftwork` is antique and rare, so their cases and bags (`evacuee-bag`) carry clothes, everyday things and papers, and keepsakes stay where they're kept: the bank's boxes, the museum, the pawn shop, a home. **Fine jewelry** *(user's call)* stays in the locked and top spots (the bank's boxes and safe, the museum's cases, the pawn shop's case, the locked booth at the decon point, the safes), so it is a find and not street loot.
- **Records are kept where business was done** *(user's call)*: the offices and the grocery owner's desk hold `records-cabinet` drawers (plain records and office supplies), the bank its own paperwork (`bank-records`), with no household goods or state secrets in either; the hotel command room's cabinet is the map's one drawer of secrets (`secrets-cabinet`); the hotel desk a safe, its server racks `military-server`.
- **The bank isn't the map's richest place in total** *(user's call)*: the hotel and the offices come to more. Its deposit room is worth a lot for one room, and sometimes holds a legendary.
- **Safes only at the hotel, the offices and the bank** *(user's call)*: every other place's worth comes from other containers and loose spots. The bank's safe is downstairs, with the vault.
- **Locked rooms**: the bank's deposit room, the hotel's command room, Voltex's server room, and the decon point's two booths, which share one key (`decon-booth-key`) *(user's call: a couple of the belongings booths locked)*.
- **The locked rooms' keys have no spots of their own** *(user's call)*: like every key, they turn up only from `keys`, which any reception desk rolls now and then (looting/map-loot.md → Keys and key rooms).
- **Every spawn has something small to search on its way in**: one car near each has its trunk open. Open trunks are kept few across the map *(user's call)*: they pay out nearly every time, so many of them flood the streets with the same small finds.

| Place | Leans toward |
|---|---|
| Hotel | evacuees' things (`personal-kit`, `household`), the bar's bottles; the command room `intel`, `classified-files`, `military-tech` |
| Offices | desk electronics; the parcels room; Voltex's servers (`computer-parts`, `legendary-electronics`) |
| Bank | `bank-records` in the drawers, `counted-cash` in the unlocked cash rooms at street level (small sums: *user's call*), `bank-cash` down in the second vault's lobby, the deposit room's boxes `deposit-box` (keepsakes, papers and cash, a fine piece now and then) |
| Supermarket | `groceries`, `household`; the aid depot `meds` |
| Checkpoint | entry-level `weapons`, `ammo`, `rigs` |
| Plaza | the army's aid, the stalls' food |
| Pharmacy | medical, the map's one medical place; the prescription stock is in the dispensary, the deep room behind doors with no window or hatch to see in by, and it loops with the shop through the consulting room so it's no one-door trap |
| Liquor store | `bar`, a till; the dear bottles (`top-shelf`) on the top shelf behind the counter, in view of both street doors, with no window beside it: taking them means standing where the ways in can catch you, and nobody covers them from the sidewalk |
| Gas station | fuel and vehicle parts |
| Mechanic depot | tool chests, benches (`mechanic`, `machine-shop`), the counter; behind the key `works-spares` and a `works-safe`; a few open car trunks on the deck |
| Motor pool | the crews' kit, vehicle parts |
| Docks and stock rooms | freight where goods come in *(user's call)*: the supermarket's and hotel's loading docks (`freight-floor`), and the shops' stock rooms (`stock-room`), the map's warehouse robot and industrial mythics |
| Service docks | what keeps the two big buildings running: the hotel's and the office tower's maintenance stores (`building-maintenance`), on their docks' pallets and shelving. The town's main source of the plant and sheet-stock Hangar inputs, so a dock is worth a trip of its own |
| Work sites | a job's materials (`building-site`) on the pallets by the Service Alley's scaffolds and in the delivery yards between the shops: the streets' source of building materials, since a toolbox holds none |
| Pawn shop | `craftwork`, now and then jewelry or tools; the jewelry at the counter in line with the open front door, and a line of tall shelves between the barred windows and the cases, so nobody watches them from the sidewalk through the bars (check with `poi-review.mjs --zone` after moving a case or a shelf) |
| Phone repair | `gadgets`; a small trade, so a small shop: a quick stop with no draw of its own, the museum being the southeast's place |
| Hunting store | outdoor kit (`personal-kit`, `rigs`, camping food), `ammo` and a few scopes (`optics`) at the counter and in the gunsmith's cabinet upstairs, a gunsmith's bench. The army emptied its racks, but each can hold a gun it missed (`hunting-guns`: civilian guns, the cheap ones likeliest) *(user's call)*. Its scopes are the draw, but a few a raid and mostly unmagnified, never a bagful ([optics.md](../../optics.md) → Value and odds); as the southwest spawn's own place it holds about what the southeast's museum does *(user's calls)* |
| City museum | paintings leaning on the title wall, the collection store's racks and the packing crates, the city's silver and coins in the cases, with its fine pieces among them (`museum-case`), `documents` with the charters and in the director's room; its worth spread over its floors, no one hot room *(user's call)*, and no safe |
| Restaurant, grocery | the `diner` table (its own kitchen food, not the shops' `groceries`); food and the flat's things. The restaurant's cold room is where the map's fine goods are kept (`cold-store`). The restaurant's doors on three sides make it a way through its block more than a place to search, so it has no draw; the kitchen's door is a door, not an open pass, which would give a line corner to corner |
| Laundromat (the decon point) | what evacuees handed over: tagged bags (`confiscated-bag`), the better bags in the locked booths (`confiscated-valuables`), a long shot at `high-value-goods` in quarantine; coats (`coat-pockets`); the crew's kit (`decon-crew`); `decon-samples`. No medical |
| Bus lot | dropped bags |
| Service Alley | `hand-tools` only |

### Enemies

- **Scavs judged on Calder's own merits** *(user's call)*: a pair at each co-main landmark (hotel and offices) and at the checkpoint, one at the other big places, the mechanic depot among them. The inner ring of smaller places round them (the grocery, liquor store and laundromat) each has a scav most raids that keeps to its own place, patrolling its rooms, so the center's second places are never dead for long *(user's call)*; the pharmacy and gas station one some raids, the other edge places none. Two roam the avenues, some raids. Check with bot raids, slots and refills both, before changing it.
- **No boss** *(user's call)*: part of what Calder is, a city map quick to learn where the threat is PMCs and scavs, so new players learn the main mechanics before they meet a boss. It isn't a reason to go easier on its scavs, AI or loot; those keep the full standard.
- **Few AI squads** *(Claude's call)*: Calder's short sightlines put a sixth or seventh party on top of the five player parties.
- **AI PMC squads at the spawns players don't use**, each with its own area at first. The major places (hotel, offices, bank, supermarket, checkpoint) are the routes' major stops, so squads push to them later in the raid.
- A change to a place's rooms needs its scavs' stops checked: `scripts/mapkit/calder-ai.test.mjs` fails on one the AI can't reach.

### Extracts

- **Four, anchored at places a new player can name** *(user's call)*: the gas station, the bus marshalling lot (evacuation buses as cover), the depot ramp (`garage-ramp`), and the ball court (a fenced corner lot with three gates, the army's pickup van for cover).
- **The gas station's extract can't be watched from indoors or from the streets**: the repair bay's roller door is down and the store has no window toward the zone, a tanker and a van screen it from the store's doors and the pumps, and the lot's panel fence closes the corner the two streets look across, with a gap as the way in from the avenue. The one spot that sees nearly all of it is in the open at the canopy's east end, so a camper there can be shot from the street. Hedges don't count for this: they hide, they don't block a line or a shot. Each piece on the lot is there for one of those jobs or as cover on an approach; the repair yard behind its wall is the covered way in from the south-east.
- **A spawn uses only two extracts, the farthest from it** *(the user's call)*, so leaving means crossing the map (`WAYS_OUT` in the generator). A moved spawn or extract changes the pairs; read them in the map file's `noExtracts`.

### Quest spots

- **A zone or marker is placed only for a quest that uses it** (`scripts/calder-quests.mjs`). Quest zones aren't extracts, so they're hidden: the four major places' outlines (every floor counts) and the inner checkpoint over its line and search lane, without its wings.
- **Markers stand where the room's story is**: the Voltex server racks and the deposit room each just inside their locked doors, so the key is the whole puzzle; the ballroom's registration desks; the aid depot's drop bin (`aid-drop`), whose red cross board shows over the pallets. A moved room moves its marker, and every marker must stay on ground the nav joins to the spawns.

## Decisions

- **Mixed offices, Voltex as a tenant, not its headquarters** *(user's call)*. Voltex is the top-end electronics brand; a Voltex headquarters would make Calder a top-electronics map rather than an office district. A Voltex campus can be its own higher-tier map later, so its name is only inside its wing, never on the building.
- **Two co-main landmarks, hotel and offices, on opposite sides of the plaza** *(user's call)*: two anchors to fight over instead of one.
- **The bus lot is small** *(user's call)*: it shares its block with other buildings, so it isn't a big open field.
- **Major places in the center, minor ones round them, the edge kept clear**: five parties need more than a handful of places to spread over, and spawns stay clear of the big places.

- **The hotel's gallery doorways upstairs are centered in their walls** *(user's call)*, though it gives the gallery one long line: they were staggered to break it.
- **The locked rooms' safes hold what the room is for** *(user's call)*: the hotel command room's, mostly rare and epic intel and military gear; the bank's stands in the locked deposit room. **A themed safe is a strongroom's safe with the place's own loot in it** *(user's call)*: the command room's and Voltex's blends roll their own themes most picks and a strongroom's valuables the rest, so each keeps its subject and can still surprise.
- **No subway** *(user's call)*: the map is simpler without it. The bank's vault level is the only place below the street.

## Where it lives

- Content: `content/maps/calder.json` and its raid `content/raids/calder.json`.
- Plan: `scripts/calder-plan.mjs` holds the layout as data (streets, blocks, places and their ways in, gates, extracts, line breakers); `scripts/calder-plan-sheet.mjs` draws it for review. The generator builds from the same module, so a change to the plan is made there first.
- Hotel: `scripts/calder-hotel.mjs` (its own module, called by the generator): its stairs, court and tower; its rooms, ways through, windows and pieces are its plan's, `scripts/calder-hotel-plan.mjs` (change the plan, not the builder).
- Offices: `scripts/calder-office.mjs`. Mechanic depot: `scripts/calder-depot.mjs` from its plan `scripts/calder-depot-plan.mjs`, its outside `calder-depot-exterior.mjs`, its own props `calder-depot-props.mjs` (the bridge is the depot's; both read its `DECK` and `BRIDGE`).
- Bank, supermarket, checkpoint: `scripts/calder-bank.mjs` with its outside in `scripts/calder-bank-exterior.mjs` and its props in `scripts/calder-bank-props.mjs` (its vault level cuts the terrain and the street slab; its rooms, ways through and pieces are its plan's, `scripts/calder-bank-plan.mjs`: change the plan, not the builder), `scripts/calder-market.mjs`, `scripts/calder-checkpoint.mjs`.
- Every other building's height and style: `scripts/calder-blocks.mjs` (one table, `BLOCKS`), with the shut buildings' street fronts.
- Minor places: `scripts/calder-shops.mjs` (each shop's rooms, openings and furniture as data) and `scripts/calder-alley.mjs`. A shop re-planned from the review reads its rooms, ways through and pieces from `scripts/calder-shop-plans.mjs` (every shop, and the gas station's whole lot), with the floor its job doesn't need closed off: change the plan, not the builder. The hunting store and the museum have their own modules, `scripts/calder-hunting.mjs` and `scripts/calder-museum.mjs`, and their props in `scripts/calder-south-props.mjs`. Each is built from its own plan, `scripts/calder-hunting-plan.mjs` and `scripts/calder-museum-plan.mjs` (rooms, ways through and every piece): change the plan, not the builder.
- Plaza, and the pocket square by the checkpoint: `scripts/calder-plaza.mjs`. Street traffic, motor pool and gaps: `scripts/calder-streets.mjs`.
- Ball court: `scripts/calder-court.mjs`.
- Scaffolding: `scripts/calder-scaffolds.mjs` (one table of jobs).
- Quest zones and markers: `scripts/calder-quests.mjs`.
- Loot: `scripts/calder-loot.mjs` (the containers it adds, every place's mix). Enemies: `scripts/calder-ai.mjs`.
- Generator: `node scripts/gen-calder.mjs` builds the map from the plan (streets and their markings, blocks, the plaza, places as massing, the checkpoint, the cordon and spawn cover, the line breakers, the skyline past the fence). Re-runs keep hand edits (mapkit `generated.mjs`).
- Tools: `scripts/map-overlaps.mjs`, `scripts/map-fake-cover.mjs`, `scripts/map-voids.mjs`, `scripts/map-report.mjs`.
