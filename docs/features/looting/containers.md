# Looting: containers

What can be searched, how full it is and what each kind holds, so a player learns what opens by its look and what to expect inside. Part of [looting](../looting.md); how a blend or table works is there.

## Rules

### What can be searched

- **Lootable is all or nothing per prefab** *(user's call)*: every copy of a prefab can be searched, on every map, or none can. What it rolls may still differ by place. The container is in the prefab itself where it can be, and a searchable version of a plain prefab is its own prefab with its own look (`car-trunk-open` for `car`, `loot-server` for `server-rack`). `loot-rules.test.mjs` fails on a mix.
- **Lockers are never containers, and clothes rails don't stand indoors** *(user's calls)*.
- **Desks are never containers** *(user's call)*: what's on one lies loose, or a searchable `office-computer` stands on it.
- **An open truck or van may hold something** *(user's call)*: the prefab itself has the chance of a small container in its back, so every copy does. A closed one holds nothing. **Most vans on a map are closed** *(user's call)*: an open one is a find at a place or on a street between two places, never a row of them; each van has a `-closed` copy with its doors shut, and a named van takes its find from the plain van it nests, never a second of its own.
- **A container may be one of several, or nothing** *(user's call)*: a placed prefab's `oneOf` gives the options and their weights, rolled each raid. What's rolled has no collision, so only things too small to be cover go in one (no waist-high crates). Openable shipping containers hold one in the prefab itself.
- **A place's furniture rolls the place's loot.** A placement re-themes what it holds: `loot` replaces a container's mix, and `spotLoot` replaces what the furniture's own loose spots roll (a desk's, a counter's); a key's spot (`oneOf`) and a prefab's kept spot (`keep`) keep their own.
- **A prefab never covers its own loose spots** *(user's call)*: shelves keep empty spaces, and loot lies only there. The loot pass moves a covered spot to clear shelf, and `loot-rules.test.mjs` fails on one left in Calder.

### How full

- **No container is often empty; a tool chest and a safe never are** *(user's call)*: an empty one never feels good. Every container kind sets `maxEmpty`, the most of its picks that may come up empty whatever its own loot, a place or a blend asks for. A kind's own `empty` share above its cap does nothing. `loot-rules.test.mjs` holds the caps.
- **A container's rolls fit its grid** *(user's call)*: every item fits alone, turned either way (the `fit` error), and the picks together fit too. The game leaves out what doesn't fit without a word (`addItem`), so the loot report counts loot nobody finds. `loot-check` rolls every kind and mix with the game's own code and warns (`overflow`) when openings lose an item often enough to matter (`overflowShare`). Fix it with a bigger grid, fewer picks or smaller items, in that order.

### What a kind holds

- **What a table holds has to make sense in that container** *(user's call)*: no office paperwork in a coat pocket, no hoist in a car trunk, no statue in a deposit box. An item that fits the grid can still be wrong for the place.
- **Fridges hold food and drink, never valuables** *(user's call)*: a top food item (`a5-kuroge-prime-ribeye`) or coffee is a find for a high spot or a shop's stock, not an everyday kitchen.
- **A bar rolls `bar`, not `top-shelf`** *(user's call)*: `top-shelf` is the top shelf, for a top spot only.
- **Every computer rolls one table, `computer-parts`** *(user's call)*; a richer machine (a server) differs by its share of `legendary-electronics`, not by parts of its own.
- **A computer is a better find than a bag** *(user's call)*: computer parts, hardly ever nothing, and no household odds and ends (cords, chargers).
- **A car's trunk holds one thing at most** *(user's call)*: the `car-trunk` blend makes one pick from a driver's own things (`personal-kit`) or hand tools, now and then a rig; no power tools, parts, materials or kitchen things.
- **A lab coat holds its pockets' worth** *(user's call)*: small common lab things, a little cash, now and then a key.
- **Handgun rounds are personal things** *(user's call)*: they roll from `personal-kit` (bags, glove boxes, bedsides), not from `household`.
- **The `toolbox` holds hand tools and the consumables used on a job; the tool chest (`tool-cabinet`) holds power tools and machine parts**, the better find.
- **Building materials are never in a toolbox** *(user's call)*: `building-materials` is bulky stock, so it lies where a job or a store would have it (a work site's pallets, a stock room, a dock, freight), and is something a player goes somewhere for.
- **A fridge keeps a table of its own**: `fridge-parts` is what the appliance is made of. It is the stated exception to "a place is always a blend"; a place that must hold one thing at most (a trunk) is a blend that makes one pick.
- **A scav's body holds pocket-size tools** *(user's call)*: of the workshop tables it rolls `hand-tools` only, never appliances, sheet stock or machine parts.
- **A scav's body is worth searching** *(user's go-ahead)*: most wear a rig or a pack and carry a few things, everyday goods first, then cigarettes and liquor (`contraband`) and gun parts (`attachments`). A scav's worth is raised through what it carries, not its gun or armor, so the fight stays the same and the barter gate holds. Never `craftwork` (Top finds). A lookout carries the same.
- **A vehicle's parts are where vehicles are worked on** *(user's call)*: `vehicle-parts` (`ev-battery`) rolls from the `fuel-store` and `mechanic` blends, a garage bay's chest and bench, never a toolbox: every toolbox names the `toolbox` blend or a bench trade's, so it holds what a hand carries.
- **Fuel lies loose around industrial places** *(user's call)*: `fuel-and-oil` rolls from fuel stores and from the loose-only industrial blends (`freight-floor`, `rail-freight`), never a car trunk or a toolbox, and isn't a common find.
- **Weapon crates go only in key high-risk places** *(user's call)*: places that are contested or held by the AI, never on a spawn's doorstep. Ammo crates can be spread more widely, at places where someone would keep rounds (a hunter's cabin, a scav post, a sniper's perch).
- **A weapon crate holds more than one thing** *(user's call)*: its blends (`weapon-crate`, and `armory-crate` for an army post's) set their own rolls, so a crate in a contested place is worth the fight and often holds a gun. An army crate's rounds come from `ammo-crate`; a gun rack or bench (`armory`) keeps the small `ammo`.
- **An ammo crate rolls a table of its own, `ammo-crate`** *(user's call)*: the same rounds as `ammo` in bigger stacks, so a crate is worth the stop. `ammo` stays small because bodies, lockers and gun counters roll it; a round added to one goes in the other.

### Safes, records and filing cabinets

- These have their own doc: [safes-and-records.md](safes-and-records.md).

## Decisions

- **Medical containers mix consumables with medical loot items** *(user's call)*: a medical crate, cabinet or cart holds medkits and the like as well as the medical valuables, through a mix with `each`, so one search can turn up both. Each kind has its own blend for what belongs to the place, drawn from the medical theme tables: hand kit (`medical-supplies`), equipment (`medical-devices`), lab glass (`lab-supplies`) and bench machines (`lab-tech`). A wall cabinet holds pills and small kit, an EMS bag field kit, a crash cart ward equipment. The best medical finds are `legendary-medical`'s, named only by a medical place's top spot (a crash cart, a pharmacy's back room, a sealed shipment).
- **Medical loot items are priced high in their rarity's band** *(user's call)*: medical places are few, so a medical item turns up less often than one of another category, and its price makes up for that.
- **Grid electrical is not office electrical** *(user's call)*: a substation or switch room rolls a grid table of its own, not `electrical`, whose PC and appliance boards belong in offices, shops and homes. Computer parts at a grid site need a reason.

## Where it lives

- Content: `content/loot-containers/` (each kind's grid, default loot and `maxEmpty`), the container in each prefab in `content/prefabs/`.
- Code: `packages/shared/src/sim/loot-roll.ts` (`containerMix`: a container's own loot, else its kind's, with the empty cap).
- Tests: `scripts/mapkit/loot-rules.test.mjs` (lootable all or nothing, the empty caps), `scripts/mapkit/loot-check.test.mjs` (`fit`, `overflow`).
