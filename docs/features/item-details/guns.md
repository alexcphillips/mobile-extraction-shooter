# Item details: guns

A gun's panel in the shared item panel ([item-details.md](../item-details.md)): what it's loaded with, what's fitted to it, and one tap to more ammo. A player should see at a glance whether the gun is ready to take into a raid.

## Rules

### Top block
- The shared top block. The market price is the bare gun's, with the fitted parts' total under it as "+ parts".

### Buttons
- **Ammo**, with a shopping cart icon, out of raid only: opens the market filtered to the rounds the gun fires, one tile per round. Below the market's level it opens the vendors filtered the same way: each vendor that sells one, with its offer cards, a barter showing its inputs, not a price.
- **Equip** or **Unequip**, depending on where the gun is, out of raid only. Unequip puts the gun back in the stash; with no room it's grayed out and says so.
- **Details**: an overlay of the gun's stats, a tab for each group: Damage, Control, Handling and Accuracy. The stats keep their names from [weapon-stats.md](../weapon-stats.md). Damage comes from the round, so that tab names the loaded round and compares the gun's other rounds. Range sits under Damage (how far the round keeps it) and Loudness under Accuracy.
- **Sell**, as for every item.
- **Fold** or **Unfold**, for a gun with a folding stock, in and out of raid.
- **Drop**, in a raid, as for every item.

### The ammo row
- A status row under the buttons: rounds against capacity and the next round's name, out of raid. In a raid it shows the magazine check's level bands instead, never the count, as the HUD hides it ([magazine-check.md](../magazine-check.md)).
- Loaded, it shows the round's picture with its level tag to the right, and an **Unload** button beside them *(user's call)*: Unload isn't in the button grid.
- Empty, it shows an empty-bullet icon and the caliber it loads ("Loads 5.56x45mm ammo.").

### Attachments
- A labeled grid of tiles, five columns, one tile per slot the gun has; slots it lacks are hidden.
- A fitted part shows its picture on its rarity color; an empty slot shows a placeholder drawing. Each tile is labeled with its slot ("Optic"), never the part's name.
- Tapping a tile opens an attached panel: the fitted part's short details with an **Unequip** button that takes it off into your own inventory, the parts in the stash that fit that slot, and a market link like the Ammo button's.
- Double-tapping a fitted tile takes the part off at once: into the stash when the stash is open, else into your own inventory *(user's call)*. With no room in the stash it goes into your inventory. There's no Strip button.
- Holding a fitted tile lifts the part, to drag it onto another gun or into a grid ([attachments.md](attachments.md), Fitting by dragging).
- The slot panel lists each fitting part within reach with what it would change, and tapping one puts it on; its market link opens the market on every part that fits the slot.

## Decisions
- **One tile per round in the market**, not a listing per row *(user's call)*: a hundred listings of one round would bury the others. This needs the market browse rework ([market.md](../market.md) → Browsing by item).
- **Vendors when the market is locked**: the Ammo button does the same job for a new player, not a dead button.
- **The bare gun's market price**: a modded gun isn't the item the market prices, so its parts are added beside it, as the vendor value does.

## Where it lives
- Code: `packages/client/src/ui/item-details/` (`gunSection`; the gun's actions come from the inventory, `gunActions` in `raid-screen.tsx`); slots in `packages/shared/src/content/models.ts` (`ATTACHMENT_SLOTS`)
