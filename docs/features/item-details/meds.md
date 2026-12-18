# Item details: meds

A consumable med's panel in the shared item panel ([item-details.md](../item-details.md)): how much it has left, how long it takes, and exactly what it does. In a fight a player must know before using it whether it fixes what's wrong.

## Rules

### Buttons
- **Sell** and **Source**, and Drop in a raid. Source lists the market and vendors (prices and barters), never hotspot maps.

### Rows
- A med that holds HP (a medkit) shows **HP** ("200/220") over the shared durability bar.
- A med with uses (a bandage, a surgery kit) shows **Uses** ("4/4"), with no bar.
- Then its effect rows, the shared effect row with an icon, a label and an optional value on the right:
  - **Activation time**, with its time ("6s").
  - One row per thing it does, named for what the game does, never looser: "Restores HP", "Stops bleeding", "Restores a destroyed limb (to 1 HP)". A cost goes on the right, as a medkit that stops bleeding at a cost of its HP shows it.
- A medkit that doesn't stop bleeding says nothing about bleeding: the rows never promise more than the item does.
- What each effect says follows `sim/meds.ts`: a bandage stops one limb's bleeding a use; a surgery kit restores a destroyed limb or stomach; a medkit restores HP but skips destroyed parts, and one with a bleed cost stops bleeding first, its cost a limb on the right.
- Activation time is a fact, not a gain or a cost: the effect row's plain tone with a clock.
- Injectors get their own effect rows when they're added.

## Decisions
- **HP, not durability, for a medkit's pool**: durability means armor wear; on a med it would hide what the number is.
- **Effects named for what the game does**: "heals a wound" would let a player expect a first aid kit to stop bleeding, and learn otherwise mid-fight.
- **No hotspots for meds** *(user's call)*: hotspots are for material items.

## Where it lives
- Code: `packages/client/src/ui/item-details/`; med effects in `packages/shared/src/content/items.ts` (`MED_EFFECTS`) and `packages/shared/src/sim/meds.ts`
