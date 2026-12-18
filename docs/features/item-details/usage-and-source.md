# Item details: Usage and Source

The two attached panels that answer "what is this for" and "where do I get more" ([item-details.md](../item-details.md)). Usage is for material items only; Source is on every item type that lists it, with hotspot maps only for material items and keys.

## Rules

### Usage
- An attached panel, opaque *(user's call: see-through was hard to read over the stash)* and set apart from the item panel by its fill and edge, headed Usage, in one scrolling list.
- Hangar Construction first: the modules and levels that need the item. Levels already built are hidden.
- Then the barters that take the item: the result item's name; "Insufficient materials" in red when the player can't make it; and a tile for each input, without quantities, a short input outlined in red. What the stash holds counts, as the barter itself counts it, so the row never says enough when the trade would refuse. A barter from a vendor whose level is too high shows a lock and the level it needs. Out of raid the whole row opens that vendor's barter with its details panel open (ui.md → List row: no buttons inside a row).
- Then the quests that want it, so a hand-over isn't lost from the panel.
- Vendors the player hasn't met yet are left out of both panels, as they stay unnamed on the vendors page.

### Source
- An attached panel like Usage, headed Source.
- The market first, for items it allows (never quest items or money): the lowest price and how many are listed, opening the market filtered to the item. Whether the player's own copy can be listed doesn't hide this row. In a raid it's left out: the market can't be asked from there.
- Then the vendors that sell it, with their price, or the barter that makes it, drawn with the same barter row as Usage.
- For material items and keys, the hotspot maps: one row a map, the map's full name, with its best place for the item under it. Maps are ordered by how many of the item a raid there can be expected to hold, labeled common, uncommon or rare.
- A raid's expected finds count stacks, not units, from the map's loot containers and loose spots with the odds the raid rolls with (`markerRolls`). Bodies aren't counted: they depend on fights. The labels' thresholds are `HOTSPOT_RARITY`.
- The best place is the map's area label (`mapLabel` of size area) whose nearby loot holds the most of the item. Labels are points, so loot farther than `HOTSPOT_LABEL_REACH` from every label belongs to none; a map with none of the item near a label shows no place.

## Decisions
- **Hotspots name one place a map** *(user's call)*: the best one, so the list stays short as maps are added.
- **One barter row for both panels**: a barter reads the same wherever it shows.
- **Loot belongs to a label only within reach**: the nearest label alone put rail-yard crates under a trawler across the docks.

## Where it lives
- Code: `packages/shared/src/content/item-sources.ts` (`itemUsage`), `packages/shared/src/content/item-hotspots.ts` (`hotspotIndex`), `packages/client/src/ui/item-details/` (`sources.ts` builds both panels' content, `packages/client/src/ui/item-details/types/plain.tsx` the Source button and panel the small types share, its `pieces` folder draws them (`UsageList`, `SourceList`, `BarterRow`))
- A new type adds its Source with its own section.
