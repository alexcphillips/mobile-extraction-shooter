# Looting: top finds

Where mythics, paintings and the few items the Hangar leans on may turn up, so a red find is always a place's doing and never one generous spot's. Part of [looting](../looting.md).

## Rules

### Targets

- **Each map has a target for its top finds** *(user's call)*: how many mythics and legendaries, and the shuttle robot, a raid turns up across the whole map sits in a band for that map alone, in `rarity-targets` in `scripts/loot-check-keep.json`; `loot-check` warns when a map leaves it.
- **A spot's chance is set against the map's target, not on its own.** Many spots each with a fair-looking chance add up. To move a whole map, change the blends or the tables, not single spots.
- **No map is a beginner map in loot** *(user's call)*: a map's targets are its own, never another map's marked down.

### Mythics

- **Mythics roll from their category's blends, never from a spot of their own** *(user's call)*: each loot category has one mythic table (`mythic-intel`, `mythic-electronics`, `mythic-industrial`, `mythic-medical`, `mythic-household`, `mythic-military`), and the blends whose main table is that category carry it at a small weight. No loose spot rolls a mythic table alone, and no place or building gets a mythic table of its own: a place that should turn up a red rolls the blend that carries it.
- **A mythic's rarity is its table's weight in those blends**, set against the map's target, not a spot's `chance`.
- **A mythic table is marked `looseOnly`**, so a container rolling the same blend leaves it out and one blend still serves cabinets and loose spots alike.
- **An item's category follows what it is**: `microreactor` is military kit, not industrial *(user's call)*. The mythic bottle (`estate-reserve-cabernet`) is household, in `mythic-household`, not `fine-wine` *(user's call)*.
- `loot-rules.test.mjs` holds these on every map.

### Loose only

- **Mythic valuables, and legendary and mythic paintings, are loose loot only** *(user's call)*: never in a container or on a body. Epic and lower paintings may roll in containers.
- **The one exception is a safe** *(user's call)*: the `private-safe` blend carries `red-valuables` (`gold-bar`, `jade-dragon`) at a low weight, and the `strongroom` blend carries it along with `strongroom-files` (mythic intel), as the themed safes do, so a strongroom's safe and a themed safe can turn one up. Loose jewelry spots (`jewelry-case`, `pawn-case`, `executive-desk`) roll `red-valuables` too.
- **A painting spot rolls `all-paintings`** *(user's call)*: every painting, the red ones far rarer than the epics, so every such spot has the same odds. A spot never carries its own painting weights.
- **`storage-shuttle-robot` is loose loot only, in warehouse and cargo places** *(user's call)*: it rolls from its own table, `warehouse-robotics`, which only freight blends carry (`freight-floor`, `rail-freight`, `stock-room`), never a container or a body. A town's freight is where goods come in *(user's call)*: loading docks roll `freight-floor`, and a shop's stock room or receiving rolls `stock-room` (deliveries waiting to be shelved, no fuel), so a map without a warehouse still has freight spots.

### Fine jewelry

- **Fine jewelry and fine craftwork are a locked or top spot's find, never everyday loot** *(user's call)*: `craftwork-fine` is named only by safes, deposit boxes, a jeweler's or pawnbroker's case, a museum's cases and crates, a boss's desk and the bags locked away at a decon point. A bag, a pocket, a home or a body never rolls it: found all over a map it stops feeling scarce and reads as free money.
- **Craftwork is antique and rare, never what a bag carries** *(user's call)*: `craftwork` holds nothing above rare, and rolls from the places that keep such things (deposit boxes, a museum, a pawn shop, a home), not from an evacuee's or a traveler's bag.
- **Legendary files live in `classified-files` alone** *(user's call on tiers)*: `intel` holds working secrets up to epic, so a table rolled across a map can't turn up a top file. The blends for secret places (`secrets-cabinet`, `secrets-desk`, the safes) name `classified-files` at a small share.
- **A spot for goods of any kind worth locking up rolls the `high-value-goods` blend**, a mix of the tier tables (`legendary-electronics`, `legendary-industrial`, `classified-files`), never a table that gathers top finds across categories.
- **Secret files worth a safe are `classified-files`**, the richer tier of `intel`, and papers and cash someone locked away are `safekeeping`, the richer tier of `documents`: safes and locked rooms name them, an everyday drawer never does.

### Wanted in numbers

- **`gold-bar` is the most common mythic** *(user's call)*: a Power grid input wanted more than once, so it rolls more often than any other mythic, from the loose jewelry tables and now and then a safe. Check it with `node scripts/loot-report.mjs <map> --items mythic`.
- **The shuttle robot is a Stash input**, so check it still turns up with `node scripts/loot-report.mjs <map> --items legendary`.
- **An item wanted in numbers may be common for its tier**: a barter or Hangar input is kept with that reason (map-loot.md → Judged map by map), not cut.

## Decisions

None beyond the rules above.

## Where it lives

- Content: the `mythic-*` tables, `red-valuables`, `strongroom-files`, `craftwork-fine`, `classified-files`, `all-paintings` and `warehouse-robotics` in `content/loot-tables/`; the blends that carry them in `content/loot-blends/`.
- Targets: `rarity-targets` in `scripts/loot-check-keep.json`.
- Tests: `scripts/mapkit/loot-rules.test.mjs` (what may never roll in a container or on a body; mythic tables loose-only and never alone).
