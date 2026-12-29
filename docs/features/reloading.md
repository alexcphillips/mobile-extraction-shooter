# Reloading

How guns are fed: straight from the loose rounds a player carries, with no magazines to fill, carry or manage. A reload should be one press, never inventory work, which on a phone is the worst kind of chore.

## Rules

### Rounds
- Magazines are not items. A gun holds rounds up to its capacity; a magazine part in its magazine slot changes that capacity and its reload speed, like any other part.
- A magazine-fed gun's standard magazine is part of the gun (`model.magazine` in content), never an item *(user's call)*: drawn and moved by the reload as before, but never looted, sold, carried, shown in the gun's magazine slot or taken off. Its weight and value are the gun's. Fitting an extended or drum magazine replaces its look; taking that off brings it back, and rounds over the own magazine's capacity go back into the inventory.
- One reload only: no fast reload that drops the magazine. Loading or unloading a gun from the inventory is instant.
- A gun fires a caliber, not a round of its own. A new gun comes empty, wherever it's made (a vendor, a quest, an item's details); only a loot gun, a starting kit's or an enemy's comes loaded, each with the round it names. A gun that holds rounds always names them, and an emptied one keeps naming the round its next reload keeps to.
- A gun holds one kind of round at a time, never a mix. A reload takes rounds of the kind loaded, stack after stack, those brought in before any found in the raid; an empty gun takes the first ammo it fires found in the inventory.
- With none of the loaded kind left to carry, a reload switches kind: the rounds in the gun go back into the inventory, and it fills with the first other ammo it fires found. If they don't fit back, the reload doesn't happen.
- A reload tops the gun up from whatever is left in it; reloading early costs nothing extra.
- Rounds come only from the pockets and rig, as every quick action does (`QUICK_GRIDS`); never the backpack or the secure container.

### Enemies
- A loadout names the rounds each gun is loaded with; there's nothing to fall back to.
- An enemy's reloads never run out: it reloads from rounds it doesn't carry, at the same speed and with the same sound as a player.
- What it carries as loot is rolled apart from what it fires: a spare count by gun class (assault rifles and SMGs, sniper rifles, shotguns and semi-auto pistols, fully automatic pistols), set in content, not code.
- The higher a round's level, the fewer spares an enemy carries of it, so a kill never pays out stacks of top-level rounds. A boss carries twice a PMC's spares, as its loot is meant to be richer.
- Its gun holds what it hasn't fired since its last reload.

## Decisions
- **No magazine items** *(user's call)*: filling and juggling magazines is a chore, hardest on a phone, and it made a gun's state hide behind another item, as plates did for armor.
- **Rigs keep a job**: meds, loose rounds to reload from, grenades and loot room.
- **The standard magazine is part of the gun, not an item in its slot** *(user's call)*: the gun's look and its reload animation keep their magazine, and as an item it showed in the gun's slot as if it were fitted. Its look is kept apart from the gun's other parts because a reload takes it out.
- **No fast reload, no packing**: both only existed to juggle magazine items.
- **No default round** *(user's call)*: a gun's "own" round filled every gun made in code, so a gun opened from a part's Fits list showed loaded with whatever tier that was, and an unnamed round could leak into any new screen. Saved guns that held their own round were given its name when it went.
- **One kind of round per gun** *(user's call)*: mixed loads would need the gun to keep an ordered run of rounds through the sim, the protocol and the HUD, for little play.
- **No penalty for reloading from empty** *(user's call)*: topping up early is what a player does anyway.
- **Saved magazines come back through Mail**: a profile's loaded magazines give their rounds back, and magazine items that are gone give money, in one [Mail](mail.md) message, so nothing is lost and nothing has to fit the stash.
- **Enemies don't run dry, and don't pay out in bulk** *(user's call)*: running dry made fights end on bookkeeping; spares rolled apart from firing keep a kill's loot sane.
- **Spares are set per loadout, not per weapon option**: one set of counts per gun class and a share per round level, so a new gun in a loadout needs no ammo numbers of its own.

## Where it lives
- Code: `packages/shared/src/sim/weapons.ts` (reloads), `packages/shared/src/content/enemies.ts` and `sim/loadout.ts` (spares), `packages/shared/src/content/retired-magazines.ts` (the profile and market migration), `packages/shared/src/sim/ai.ts`
- Related: [magazine-check.md](magazine-check.md), [weapon-stats.md](weapon-stats.md)
