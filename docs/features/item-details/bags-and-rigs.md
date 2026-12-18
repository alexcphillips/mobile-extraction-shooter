# Item details: bags and rigs

A backpack's or rig's panel in the shared item panel ([item-details.md](../item-details.md)): how much it carries, its layout, and what it costs to wear. Also the storage rule that keeps bags simple: a bag holds things only while it's worn or lying on the ground.

## Rules

### Buttons
- **Sell**, **Equip** (or **Swap** when that slot is already worn, **Unequip** when it's the one worn), **Source**, **Repair** on an armored rig (the shared repair chooser; [repair-kits.md](repair-kits.md)), and **Drop** in a raid.
- Unequip puts it in the stash rolled up, with what it holds beside it; grayed out without room for all of it.
- Equip and Swap work out of raid only, and list everything they take off: the worn bag or rig, and body armor that blocks a rig. A worn bag's contents follow the storage rule below: into the new bag where they fit, the rest into the stash. Without room for all of it, the button is grayed out and says so.

### Rows
- **Slots**: every cell across the item's sections, with a help tip opening a layout preview: the empty grid drawn at its real section shapes and places.
- **Armor effects**: the armor panel's effect rows, only when the bag or rig has a penalty (a heavy pack's move speed or aim time). Their bars scale against the worst of each penalty on any worn gear, armor, bags and rigs alike.
- **An armored rig is both**: Slots first, then every armor section from [armor.md](armor.md), with "No body armor with it" among its effects.

### Storage
- A bag or rig in a grid (the stash, a worn bag, rig or pockets) is always rolled up and empty, at its smaller rolled size and with its rolled model. It never opens: nothing goes in or comes out of it until it's worn or dropped.
- Never in the vault, even rolled up: the secure container stays for small valuables, not a spare bag.
- Its rolled size grows with what it holds, always smaller than its worn size; a rig folds flatter than a pack rolls, and an armored rig stays bigger, as its armor doesn't fold. Every rolled model comes from one script, `scripts/rolled-models.mjs`, in the item's own colors.
- A worn bag or rig, and one lying on the ground or worn by a body, keeps its contents. Dropping a bag in a fight loses nothing.
- Taking a bag with contents off a body or the ground into a grid takes it rolled and empty: its contents stay behind as a loose pile on the ground at that body or spot, still lootable. It never fails for lack of room for the contents, and never fills the inventory with them. Taking it to the back slot instead keeps its contents, as now.
- The player's own worn bag going into a grid (unequipped into the stash, or into another grid in raid) first moves all its contents into their inventory (in a raid: pockets, rig and backpack) or the stash (between raids), and the rolled bag must fit too. If anything doesn't fit, nothing moves: there's no body to leave things on, and items never vanish.
- The secure container is never filled automatically; what goes in it stays the player's choice.
- The rule lives in the shared inventory code, so the server holds it; the client is never trusted with it.
- Saved profiles from before this rule: every stored bag and rig rolls up empty, and its contents go to [Mail](../mail.md) *(user's call)* rather than into the stash.

## Decisions
- **A looted bag's pile is ground loot**: its contents drop round the body or where the bag lay, as anything dropped does, so they sync and stay lootable with no new kind of store.
- **A swap in a raid drops what the new bag can't take at your feet**, as before; between raids it goes to the stash, and without room there nothing moves.
- **Stored bags hold nothing** *(user's call)*: a bag that holds more than it takes up was free stash space, which undercut stash upgrades, and a container inside the stash added a layer to every sale, price and move.
- **Rolled up for storage** *(user's call)*: a smaller footprint gives back some of the room the rule takes away.
- **A looted bag leaves its contents on the body** *(user's call)*: emptying it into the inventory would fail whenever the bag was full and dump the dead player's junk on the looter, skipping the choice of what to carry that looting is about.
- **All or nothing when emptying your own** *(user's call)*: half a bag's contents in the stash and the bag left behind would be worse than a clear refusal.
- **No unload button** *(user's call)*: unequipping fills the stash.
- **Item cases** (ammo, meds) are the deliberate way to organize, if players want one later.

## Where it lives
- Code: `packages/shared/src/inventory/grid.ts`, `packages/shared/src/stash.ts`, `packages/client/src/ui/item-details/`
- Code for the panel: `packages/client/src/ui/item-details/types/bag.tsx`
