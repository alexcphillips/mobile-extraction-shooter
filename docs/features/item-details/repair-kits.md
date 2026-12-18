# Item details: repair kits

A repair kit's panel in the shared item panel ([item-details.md](../item-details.md)), and how repairs work: what a kit has left, how long it takes, what it mends and how well. A repair depends on the kit alone, so the kit is what a player chooses.

## Rules

### Buttons
- **Sell** and **Source**, and **Drop** in a raid. Source lists the market and vendors, never hotspot maps.

### Rows
- **Repair points** ("60/60") over the shared durability bar.
- Effect rows as on meds: **Activation time** with its time, and **Recovers durability** with no value.
- **Repair parts**: "Chest armor" (body armor and armored rigs; its help tip says so) or "Helmets and visors".
- **Repair efficiency**: the kit's, with a help tip: the share of each repair that stays, not taken off the piece's max.

### Repairs
- A kit repairs one kind: a vest kit body armor and armored rigs, a helmet kit helmets and the visors fitted to or carried apart from them. The server holds this.
- Every armor piece repairs the same way: a standard loss off its max, scaled by the kit's efficiency. Armor has no repair loss of its own, and the armor panel has no repair row.
- **Efficiency** is the share of each repair that stays: mending a piece up by an amount costs the kit that many points, and takes the rest of what it mended (the amount over the efficiency) off the piece's max. Every kit so far has the standard efficiency; better grades are new kits with their own.
- A repair starts two ways, both through the shared repair chooser (the pieces with their bars, then the kits):
  - **Dragging a kit onto a piece** repairs it at once. On a helmet with a visor, if only one of the two is damaged, that one is repaired; if both are, the chooser asks which, and a tap outside cancels.
  - **Repair**, the armor panel's fourth button (an armored rig's too, and the fitted visor's panel from the helmet's mount tile; a loose visor's stays in the old footer until visors have a section): the chooser picks the piece on a helmet with a visor and the kit when there are several. Grayed out with the reason when nothing can repair it ("No helmet kit", "Undamaged").
- Where a kit can be used from by hand in a raid stays as it is.
- **The quick heal button and key also repair.** A tap treats what's wrong first (meds, as now); with nothing to treat and a damaged piece, it repairs. Body armor (or an armored rig) before the helmet, the helmet before its visor. The button shows which piece it will repair and with which kit, as it shows the med it would use, and its long-press picker lists repairs beside meds. Like every quick action it takes kits only from the pockets and rig.
- A repair is offered there only when a kit in the pockets or rig can repair a damaged piece the player wears: a vest kit with damaged body armor, a helmet kit with a damaged helmet or visor. A helmet kit with only the vest damaged offers nothing, and neither does a kit with no points left.
- Kit points are never spent on two pieces from one action: the player picks where they go.
- A repair names the piece it mends: the item, or the visor fitted to it. The quick repair is worked out in the shared sim beside the treatments, so the raid server holds it too.
- A kit's points never make money: what a point adds to a piece's sell price stays under what it costs (a content test, per kit and the pieces of its kind).
- An armored rig's armor wear takes only its share off the rig's price (`VENDOR.rigArmorShare`): a worn rig still carries as well, and wearing its whole price made repairing one pay *(user's call)*.

## Decisions
- **Vest and helmet kits apart** *(user's call)*: two kinds to find or buy, each with its own grades.
- **Repairs depend on the kit alone** *(user's call)*: two hidden numbers multiplied together read as noise; armor tiers already differ by level and durability.
- **Visors repair like everything else**: they're expensive and wear in a few face hits, and their cracks blur the view, so making them buy-again would leave them unused.
- **Both a drag and a button** *(user's call)*: dragging is one gesture for the common case; the button starts from the damaged piece, as fitting parts starts from the gun.

## Where it lives
- Code: `packages/shared/src/sim/repair.ts` (`REPAIR`, `repairable`, `repairArmor`, `repairPiece`), `quickRepairs` in `packages/shared/src/sim/meds.ts`, `repairKindOf` in `packages/shared/src/content/items.ts`; `packages/client/src/ui/inventory-controller.ts` (`askRepair`, `repairPieces`, `repairWhy`), the chooser in `packages/client/src/ui/item-details/pieces/repair-chooser.tsx`, the heal button's picker in `packages/client/src/hud/body-picker.ts`, the kit's panel in `packages/client/src/ui/item-details/types/repair.tsx`
