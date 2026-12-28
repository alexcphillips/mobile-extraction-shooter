# Looting

What you find in a raid is the point of going in. Loot tables decide what each container, stash and body can hold, so a search should feel like it belongs to the place (a fridge has food, a server room has PC parts) and good finds should feel earned.

This doc holds how loot is rolled and checked. Each other topic has one home, and nothing is repeated between them:

- [looting/containers.md](looting/containers.md): what can be searched, how full it is, and what each kind of container holds (fridges, trunks, tool chests).
- [looting/safes-and-records.md](looting/safes-and-records.md): safes and what they roll, filing cabinets and where records go.
- [looting/top-finds.md](looting/top-finds.md): mythics, paintings, `gold-bar`, the shuttle robot, and each map's targets for them.
- [looting/map-loot.md](looting/map-loot.md): giving a map its loot: the order to work in, how a map's spread is judged, keys and key rooms, what goes wrong.
- [looting/in-raid.md](looting/in-raid.md): searching, reach and sight, other people's guns, items on the ground.

## Rules

### Rarity and weights

- **Rarity is a value tier, not a drop chance.** A table picks by weight alone. Rarity says roughly what an item is worth; its value says where it sits inside that tier.
- **Within one rarity in a table, a pricier item is never likelier than a cheaper one**, whatever their categories. So the cheapest item of a tier is its most common roll: price an item for how often it should turn up, not only for what it sells for. Across rarities nothing is implied: a top epic can drop less often than a legendary beside it.
- A loot item's value sits inside its rarity's value band (`LOOT_VALUE_BANDS`, checked when content loads).
- Every loot item drops somewhere: it's in at least one loot table, or it's a quest or vendor-only item on purpose.
- Common items are the floor, not the bulk: a category doesn't need many of them.

### Tables and blends

- **A table is one kind of thing at one tier, and an item has one home** *(user's call)*. A table holds a theme (`hand-tools`, `gadgets`, `electrical`), never a place's whole contents; a second table for an item is only that theme's richer tier (`craftwork` and `craftwork-fine`, `documents` and `safekeeping`, `intel` and `classified-files`). Cash is not gadget loot.
- **Table ids say what they hold, not where they came from**, so any map can use them (`personal-kit`, not a place's name).
- **No catch-all table, and a place is always a blend** *(user's call)*: a trunk, a desk or a dock gets its breadth from a blend of themes. A table that gathers several themes hides an item with no home of its own and rolls the same items down two paths, so no rate can be read off a table. A container kind's default is a blend too, never a table mix written into the kind, so two kinds that hold the same thing name one blend.
- **Top finds live in tier tables that top spots name** (`legendary-electronics`, `legendary-industrial`, `legendary-medical`, `craftwork-fine`, `classified-files`, `luxuries`), never in a table a map rolls many times a raid. Fine jewelry's rule is in top-finds.md → Fine jewelry.
- **Table ids can't be mistaken for one another**: `gadgets` are consumer devices, `electrical` is wiring, power parts and boards, `computer-parts` is every PC part; `craftwork` is keepsakes anyone might own, `craftwork-fine` is jewelry and fine pieces.
- **Places name a blend, never their own weights** *(user's call)*: a container or loose spot that rolls more than one table names a blend from `content/loot-blends/` (`{ "blend": "office-desk" }`), so places of one kind roll alike on every map and can't drift apart. A blend is named for who left the loot (`personal-bag`, `machine-shop`), not for one place. A place that wants a twist gets its own named blend, never a pinch of a table added on the spot. `loot-check`'s `own-mix` error holds this.
- **The blend says what's there; the place says only how full**, as an `empty` share of picks (`{ "blend": "personal-bag", "empty": 0.2 }`, the user's call), or a spot by its `chance`. The container's kind caps that share (containers.md → How full).
- **Every blend mixes within its container** (`each`), so a container of one blend holds a mix. One table needs no blend: there are no weights between tables to drift. A container kind's default loot may be a mix or a blend.
- **A blend holding a loose-only item is for loose spots only**, and its `about` says so (`smugglers-haul`, `freight-floor`, `rail-freight`, `pawn-case`). A table marked `looseOnly` (the mythic tables) doesn't make its blend loose-only: a container leaves that table out (`containerMix`). `loot-rules.test.mjs` reads through blends to hold this.

### The loot check

- **The loot check holds the shape of the loot** (`node scripts/loot-check.mjs`): every item can drop on a map that's judged, every table is rolled, a place met in most raids draws on enough items to vary (counted across the tables its blend names, never one table alone, since a theme table may be short) *(user's call)*, weights follow value, and what a container rolls fits its grid. Errors exit non-zero; warnings are weighed.
- **Intent the numbers can't know is written down with its reason**, never left as a standing error or warning: `scripts/loot-check-keep.json` holds each category's share of a map's loot, an item kept off a map or to one spot, a place that holds few things on purpose. Its `_about` says how each list is keyed.
- How a map's spread is judged is in map-loot.md → Judged map by map.

## Decisions

- **Gear has theme tables too, each with a richer tier** *(user's call)*: `ammo` and `ammo-fine`, `armor` and `armor-fine`, `rigs` and `rigs-fine` (the large packs apart in `packs-fine`, since they fit no case), `weapons`, `attachments`, and sights alone in `optics`. The everyday table stops at uncommon (ammo at rare) and the fine one starts there, so a locker or a bag never pays out top gear and a military place says how much of each it holds. A body's loot is a mix of the same tables.
- **A table entry can name a gun's fitted parts**, each with its chance, so a gun found in a top spot can come kitted (`kitted-guns`) where an everyday gun is bare. One part to a slot: a later part whose slot is taken is skipped.
- **Weights scale with value inside a rarity** *(user's call)*. A rare, wanted item should be a real find even inside its tier, and two items of one rarity aren't equally likely just because they share it. Gear (guns, ammo, armor, attachments) is left out: its rarity sets vendor levels, and its weights are set by hand.
- **The top tiers serve separate pools** *(user's call)*: some legendary electronics are PC and computing parts and some are military, so moving legendaries down a tier would thin out either the PC containers or the military ones.
- **Backpacks and rigs have separate rarity scales** *(user's call)*: the item editor fills in a bag's rarity from the cells it holds, and a backpack holds far more than a rig, so one scale would make a mid-size pack mythic. `BACKPACK_RARITY_CELLS` and `BAG_RARITY_CELLS` in `items.ts`.

## Where it lives

- Code: `packages/shared/src/content/loot-tables.ts` (table format), `packages/shared/src/content/loot-blends.ts`, `packages/shared/src/content/loot-containers.ts`, `packages/shared/src/sim/loot-roll.ts` (rolling, a container's mix), `packages/shared/src/content/items.ts` (`LOOT_VALUE_BANDS`), `packages/shared/src/content/item-sources.ts` (where an item can come from).
- Content: `content/loot-tables/`, `content/loot-blends/`, `content/loot-containers/`, item rarities and values in `content/items/`.
- The check: `scripts/loot-check.mjs` gathers the data and holds the limits, `scripts/mapkit/loot-check.mjs` holds the rules (tested by `scripts/mapkit/loot-check.test.mjs`), `scripts/mapkit/loot-math.mjs` is the roll math it shares with the report.
- The report: `node scripts/loot-report.mjs <map>` works out what a map's containers and loose spots roll in an average raid. A report, not a gate.
- Tests: `packages/shared/src/sim/loot-roll.test.ts`, `packages/client/src/content.test.ts` (weights fall with value inside a rarity), `scripts/mapkit/loot-rules.test.mjs` (the standing loot rules on content and maps).
