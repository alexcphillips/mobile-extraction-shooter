# Looting: in the raid

What a player can reach, what they must search, and what happens to things put down, so looting is the same for everyone in the raid and nothing is taken through a wall. Part of [looting](../looting.md).

## Rules

### Searching

- **Each player searches for themselves, and what you've found stays found** *(user's call)*. What you put into a container or body, including your own bag swapped onto a body with everything in it, never has to be searched by you again. A friend still has to search for it.
- **What you haven't found isn't sent to you** (the raid server): only a stand-in of its size, until your search turns it up.

### Reach and sight

- **What's looted must be in sight as well as in reach**: a container, a body, a bag or an item, nothing through a wall or a closed door. A container counts if its middle or a corner is the first thing seen that way, so one half behind a pillar still opens, as the prompt offers it by the part in view; a body by its feet or along it.
- **Nothing is looted through a barred fence** *(user's call)*: invisible boxes that stop movement stop a looting hand too, though not a shot.
- **Two players reaching for one item: the first gets it.** The other's action is refused and they're told it's gone; nothing is shared or copied.
- **An action refused for want of room says so**, in the raid and in the stash. One the screen already shows can't be done (a slot it doesn't go in) is refused silently.

### Someone else's gun

- **Working on someone else's gun keeps what comes off it theirs** *(user's call)*: unloading, stripping, or swapping or taking off a part with nowhere chosen, on a body's or a container's gun, puts the rounds and parts into the grid it lies in, then the body's pockets, rig and backpack, never the looter's. Only when there's no room do they drop at the looter's feet. A part swapped in from your own grid still trades places with the one it replaces. Your own gun, or one on the ground, goes into what you carry.

### Items on the ground

- **A drop is the item itself, whole.** Armor keeps its durability and goggles; a gun its attachments and rounds; a bag everything in it. Nothing is copied or rebuilt, and every player in the raid sees it.
- **Drops scatter round you and never pile into one spot** *(user's call)*. Each goes where it fits whole by its model's size: on the floor you dropped it from, clear of walls, props and what's already lying there, and in your sight, so you can take it back from where you stand. Straight ahead first, then further round and out. Only when nowhere round you is clear does it go on another item, and only when nowhere is open at all does it lie at your feet. It never lands through a wall, inside a prop, a floor down, or off a pier.
- **Ground items have no collision** *(user's call)*: bullets and players pass through them, so they're never cover and can't be stacked to climb.
- **A rig or backpack on the ground opens where it lies** *(user's call)*, for anyone in reach, without picking it up: take things out, put things in. There's nothing to search in it; bodies and containers still search.
- **A ground item is known by its own id**, not its place in the list, so an open bag or a pickup keeps pointing at the right item while others are picked up and dropped round it (in co-op too).

## Decisions

None beyond the rules above.

## Where it lives

- Code: `packages/shared/src/sim/looting.ts` (reach, sight, the `groundBag` owner), `packages/shared/src/sim/ground.ts` (drops, footprints, ids), drawn by `packages/client/src/render/ground-items.ts`.
- Tools: `node scripts/ground-drops.mjs <map>` drops real items all over a map and reports how they land (a report, not a gate).
- Tests: `packages/shared/src/sim/ground.test.ts` (scatter, walls, floors, ground bags).
