# Looting

What you find in a raid is the point of going in. Loot tables decide what each container, stash and body can hold, so a search should feel like it belongs to the place (a fridge has food, a server room has PC parts) and good finds should feel earned.

_Started from a few settled rules; the rest of this feature gets written in its own session (docs/README.md → Features)._

## Rules

- **Rarity is a value tier, not a drop chance.** A table picks by weight alone. Rarity says roughly what an item is worth; its value says where it sits inside that tier. Within one rarity in a table, a pricier item is never likelier than a cheaper one, so the cheapest item of a tier is its most common roll: price an item for how often it should turn up, not only for what it sells for (`protein-power` was the cheapest common and flooded every food table). Across rarities nothing is implied: a top epic can drop less often than a legendary beside it (`graphics-card`).
- A loot item's value sits inside its rarity's value band (`LOOT_VALUE_BANDS`, checked when content loads).
- Every loot item drops somewhere: it's in at least one loot table, or it's a quest or vendor-only item on purpose.
- Tables hold what belongs to the place. Cash is not electronics loot.
- **Fridges hold food and drink, never valuables** *(user's call)*: a top food item (`a5-kuroge-prime-ribeye`) or coffee is a find for a high spot or a shop's stock, not an everyday kitchen.
- **A bar rolls `bar`, not `fine-wine`** *(user's call)*: `fine-wine` is the top shelf, for a top spot only. It rolls fine drinks, and its mythic bottle (`estate-reserve-cabernet`) is a rare roll among them, never guaranteed (the user's call), so it stays rarer than Port's other mythics.
- **`gold-bar` is the most common mythic** *(user's call)*: a Power grid input wanted more than once, so it rolls more often than any other mythic, from the loose jewelry tables (never containers, as below). Check it with `node scripts/loot-report.mjs <map> --items mythic`.
- **Mythic valuables, and legendary and mythic paintings, are loose loot only** *(user's call)*: never in a container or on a body. Epic and lower paintings may roll in containers.
- **`storage-shuttle-robot` is loose loot only, in warehouse and cargo places** *(user's call)*: it rolls from its own table, `warehouse-robotics`, which only the freight spots of those places carry (a pallet, a belt, a boxcar's load, a shed's bay), never a container or a body. The one exception is on Calder, which has no warehouse: the motor pool's tent floor, as an army convoy's load *(user's call)*. It's a Stash input, so check it still turns up with `node scripts/loot-report.mjs <map> --items legendary`.
- Common items are the floor, not the bulk: a category doesn't need many of them.
- **No more than 2 filing cabinets in one room** *(user's call)*, and one is usually enough, only in a room where records are kept (an office, a records room), not in every back room or flat. A drawer often holds nothing.
- **Records are in the filing cabinets, not on the desks** *(user's call)*: a desk or table spot rolls the place's loot (electronics, the trade's kit, the worker's things) with `documents` only now and then. That holds for the desk prefabs' own spots too. Drawer after drawer of documents makes searching dull and floods a map with one kind of loot. `scripts/mapkit/filing-cabinets.test.mjs` finds the rooms by the walls and doors between cabinets on the compiled map (maps don't record rooms).
- **A place's furniture rolls the place's loot.** A placement re-themes what it holds: `loot` replaces a container's mix, and `spotLoot` replaces what the furniture's own loose spots roll (a desk's, a counter's); a key's spot keeps its own.
- **Table ids say what they hold, not where they came from**, so any map can use them (`personal-kit`, not a place's name).
- **Lootable is all or nothing per prefab** *(user's call)*: every copy of a prefab can be searched, on every map, or none can, so a player learns what opens by its look. What it rolls may still differ by place. The container is in the prefab itself where it can be, and a searchable version of a plain prefab is its own prefab with its own look (`car-trunk-open` for `car`, `loot-server` for `server-rack`). The loot rules test fails on a mix.
- **Lockers are never containers, and clothes rails don't stand indoors** *(user's calls)*.
- **Desks are never containers** *(user's call)*: what's on one lies loose, or a searchable `office-computer` stands on it.
- **An open truck or van may hold something** *(user's call)*: the prefab itself has the chance of a small container in its back, so every copy does. A closed one holds nothing.
- **A computer is a better find than a bag** *(user's call)*: computer parts, hardly ever nothing, and no household odds and ends (cords, chargers).
- **A prefab never covers its own loose spots** *(user's call)*: shelves keep empty spaces, and loot lies only there. The loot pass moves a covered spot to clear shelf, and the loot rules test fails on one left in Calder.
- **A car's trunk holds one thing at most** *(user's call)*.
- **Every safe is a loot container** *(user's call)*: no safe stands on a map as a prop. The safe prefabs hold no container of their own, so their opened look can swap in; each placement makes it one, with its searched look. The loot rules test fails on a bare safe.
- **Every locked door's key can be found.** It lies loose at one of a few spots on its map (`oneOf`, now and then), or a boss, vendor or quest gives it. The loot rules test checks that a table rolled on the map holds it, or that something outside maps does.
- **A container may be one of several, or nothing** *(user's call)*: a placed prefab's `oneOf` gives the options and their weights, rolled each raid. What's rolled has no collision, so only things too small to be cover go in one (no waist-high crates). Openable shipping containers hold one in the prefab itself, so every copy has it.
- **Nothing is looted through a barred fence** *(user's call)*: invisible boxes that stop movement stop a looting hand too, though not a shot.
- **What's looted must be in sight as well as in reach**: a container, a body, a bag or an item, nothing through a wall or a closed door. A container counts if its middle or a corner is the first thing seen that way, so one half behind a pillar still opens, as the prompt offers it by the part in view; a body by its feet or along it.
- **Two players reaching for one item: the first gets it.** The other's action is refused and they're told it's gone; nothing is shared or copied.
- **Weapon crates go only in key high-risk places** *(user's call)*: places that are contested or held by the AI, never on a spawn's doorstep. Ammo crates can be spread more widely, at places where someone would keep rounds (a hunter's cabin, a scav post, a sniper's perch).

### Searching

- **Each player searches for themselves, and what you've found stays found** *(user's call)*. What you put into a container or body, including your own bag swapped onto a body with everything in it, never has to be searched by you again. A friend still has to search for it.
- **What you haven't found isn't sent to you** (the raid server): only a stand-in of its size, until your search turns it up.

### Items on the ground

- **A drop is the item itself, whole.** Armor keeps its durability, plates, visor and goggles; a gun its attachments and rounds; a bag everything in it. Nothing is copied or rebuilt, and every player in the raid sees it.
- **Drops scatter round you and never pile into one spot** *(user's call)*. Each goes where it fits whole by its model's size: on the floor you dropped it from, clear of walls, props and what's already lying there, and in your sight, so you can take it back from where you stand. Straight ahead first, then further round and out. Only when nowhere round you is clear does it go on another item, and only when nowhere is open at all does it lie at your feet. It never lands through a wall, inside a prop, a floor down, or off a pier.
- **Ground items have no collision** *(user's call)*: bullets and players pass through them, so they're never cover and can't be stacked to climb.
- **A rig or backpack on the ground opens where it lies** *(user's call)*, for anyone in reach, without picking it up: take things out, put things in. There's nothing to search in it; bodies and containers still search.
- **A ground item is known by its own id**, not its place in the list, so an open bag or a pickup keeps pointing at the right item while others are picked up and dropped round it (in co-op too).

## Decisions

- **Weights scale with value inside a rarity** *(user's call)*. A rare, wanted item should be a real find even inside its tier, and two items of one rarity aren't equally likely just because they share it. Gear (guns, ammo, armor, attachments) is left out: its rarity sets vendor levels, and its weights are set by hand.
- **The top tiers serve separate pools** *(user's call)*: some legendary electronics are PC and computing parts and some are military, so moving legendaries down a tier would thin out either the PC containers or the military ones.
- **Medical containers mix consumables with medical loot items** *(user's call)*: a medical crate, cabinet or cart holds medkits and the like as well as the medical valuables, through a mix with `each`, so one search can turn up both. Each kind has its own table for what belongs to the place (a wall cabinet holds pills and small kit, an EMS bag field kit, a crash cart ward equipment).
- **Medical loot items are priced high in their rarity's band** *(user's call)*: medical places are few, so a medical item of a rarity turns up several times less often than one of another category. Its price makes up for that. `ledx` is the rarest and priciest legendary medical item.
- **Grid electrical is not office electrical** *(user's call)*: a substation or switch room rolls the `substation` table (relays, breakers, conduit, cords, insulation, inverter boards, rarely a traction battery), not `electrical`, whose PC and appliance boards belong in offices, shops and homes. Computer parts at a grid site need a reason.
- **Backpacks and rigs have separate rarity scales** *(user's call)*: the item editor fills in a bag's rarity from the cells it holds, and a backpack holds far more than a rig, so one scale made a mid-size pack mythic. `BACKPACK_RARITY_CELLS` and `BAG_RARITY_CELLS` in `items.ts`. The smallest backpack holds 6 cells *(user's call)*.

## Where it lives

- Code: `packages/shared/src/content/loot-tables.ts` (table format), `packages/shared/src/sim/loot-roll.ts` (rolling), `packages/shared/src/content/items.ts` (`LOOT_VALUE_BANDS`), `packages/shared/src/content/item-sources.ts` (where an item can come from).
- Content: `content/loot-tables/`, `content/loot-containers/`, item rarities and values in `content/items/`.
- Ground items: `packages/shared/src/sim/ground.ts` (drops, footprints, ids), the `groundBag` owner in `packages/shared/src/sim/looting.ts`, drawn by `packages/client/src/render/ground-items.ts`. `node scripts/ground-drops.mjs <map>` drops real items all over a map and reports how they land (a report, not a gate).
- Tools: `node scripts/loot-report.mjs <map>` works out what a map's containers and loose spots roll in an average raid (by rarity, table and place; `--place <name>` lists one place's spots), and lists the loot items and tables the map never rolls. A report, not a gate.
- Tests: `packages/shared/src/sim/ground.test.ts` (scatter, walls, floors, ground bags), `packages/shared/src/sim/loot-roll.test.ts`, `packages/client/src/content.test.ts` (weights fall with value inside a rarity), `scripts/mapkit/loot-rules.test.mjs` (what may never roll in a container or on a body, lootable all or nothing, findable keys, safes as containers), `scripts/mapkit/filing-cabinets.test.mjs`.
