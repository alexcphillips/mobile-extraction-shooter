# Looting: a map's loot

How a map is given its loot and how the result is judged, so each place holds what only it would and the map's finds add up to what was meant. Part of [looting](../looting.md). Where a loot room sits in a building is level design: [planning-a-building.md](../../level-design/planning-a-building.md) → Loot rooms.

## Rules

### The order

Loot goes on after the buildings stand, as a script of its own (a loot pass: `scripts/mapkit/loot-pass.mjs`, as `scripts/calder-loot.mjs`).

1. **Give each main place its own loot before placing any.** Check its room program against the map's other places, then write the blends that only it would hold, from the theme tables (looting.md → Tables and blends); a table of its own is only for items found nowhere else. Build them from items that exist; a new item is for a tier that's thin across the game, never for one place *(user's call)*.
2. **Set the map's bands and targets** in `scripts/loot-check-keep.json`: each category's share of its loot (`category-bands`) and how many top finds a raid turns up (top-finds.md → Targets). They say what kind of map it is, so they come before the placing, not after.
3. **Place by naming blends.** A container or spot says what it is and how full; the blend says what's in it (looting.md → Tables and blends).
4. **Decide what each key room is worth against the map's other places**, then check that its value sits behind the lock (Keys and key rooms, below).
5. **Read the numbers**: `node scripts/loot-report.mjs <map> --places`, then `--place <name>` for each main place, and `node scripts/loot-check.mjs`. Hand back the per-place table with the map.
6. **Work the warnings to none.** Fix the table or the placing; keep a warning only for intent the numbers can't know, with its reason, under that map.

### Judged map by map

- **A map's loot is judged on that map alone** *(user's call)*: how common an item is, each category's share and the top finds' targets are worked out per map, never maps added together. Two maps added up hide each one's own picture.
- **An item is compared with its own kind**: the items of the same rarity and category that the map rolls, and only when there are enough of them for a median to mean something (`medianGroup` in `scripts/loot-check.mjs`). A town isn't marked down for having few factory parts; how much of a category a map holds is its band's job.
- **A kept reason for an item's rarity belongs to one map** *(user's call)*: `median` in `loot-check-keep.json` is keyed by map, so an item excused on one map is still judged on the next, where it could be a real problem.
- **Which maps are judged is a list in `scripts/loot-check.mjs`.** A frozen or unfinished map counts only for what can roll: it stops errors for loot only it holds, but its spread isn't judged and it has no bands or targets.

### Keys and key rooms

- **Every locked door's key can be found.** It lies loose at one of a few spots on its map (`oneOf`, now and then), or a boss, vendor or quest gives it. `loot-rules.test.mjs` checks that a table rolled on the map holds it, or that something outside maps does.
- **Any map may roll any map's key** *(user's call)*: `keys` holds every key but the tutorial's, and lab coats roll it now and then; a scav's body has a quite small chance at one, set by its `keys` weight, lookouts the same.
- **Every reception desk holds a kept spot that rolls `keys` now and then** *(user's call)*, on every map, whatever the placement re-themes.
- **Keys in `keys` are weighted by rarity** *(user's call)*: each rarity up half as likely, and inside a rarity the pricier key less likely; `scripts/keys-table.mjs` writes the table from the key items, and `loot-rules.test.mjs` fails while it's stale.
- **A key's rarity and value follow its room's take** *(user's call)*: what the room's containers and spots roll in a raid, mythics left out, so a richer room's key is the rarer, pricier find.
- **A place's value leaves out its locked rooms** *(user's call)*: places, spawns and maps are compared on what anyone can walk to. The reports give what's behind a keyed door apart.
- **A key room's value sits behind its lock.** Loot of the same kind in unlocked rooms nearby makes the key pointless; taking the reward out of a key room leaves a key that opens nothing. Move the reward and the lock together.
- **A container meant to roll richer** (a key room's jewelry case) is given how full it is where it's placed, or a named blend of its own, never weights on the spot.

### What goes wrong

- **Borrowed tables.** `documents` and `intel` in every drawer make a bank, a law office and a customs house hold the same papers, and put state secrets in a loans office.
- **One cheap container, many times.** Lootable cars, bags or drawers each look harmless and add up to a large share of the map's containers, all paying the same small finds. Count a kind across the whole map before adding more, and keep the ones that pay nearly every time few.
- **A generous everyday container.** A drawer or a bag with a real chance at a legendary gives away the map's top finds without a key or a fight. Top finds belong to the top spots.
- **Rolls bigger than the box.** Several picks of large items don't fit a small grid and are dropped unseen (containers.md → How full).
- **An item common everywhere because one table is.** A thing in the most-rolled tables of the map (`personal-kit`, `household`) turns up many times a raid whatever its weight looks like. Judge it by its count per raid, not its weight.

## Decisions

- **Per map, not all maps together** *(user's call)*: a town and a port hold different things on purpose, so a sum of the two marks each one down for lacking the other's loot.

## Where it lives

- The loot pass: `scripts/mapkit/loot-pass.mjs`; one script per map (`scripts/calder-loot.mjs`, `scripts/blackwater-loot.mjs`).
- Judging: `scripts/loot-check.mjs` (the judged maps, the limits), `scripts/loot-check-keep.json` (`category-bands`, `rarity-targets`, `median`, each under its map).
- Reading: `node scripts/loot-report.mjs <map>` (`--places`, `--place <name>`, `--items <rarity>`); `node scripts/loot-heatmap.mjs <map>` draws where the value sits on the ground (level-design/review-checklist.md); `node scripts/loot-reach.mjs <map>` lists what nobody on walkable ground can reach and see.
- Tests: `scripts/mapkit/loot-check.test.mjs`, `scripts/mapkit/loot-rules.test.mjs` (findable keys, the `keys` table).
