# Item details: ammo

A round's panel in the shared item panel ([item-details.md](../item-details.md)): what it does to armor, how hard it hits, and which guns fire it. A player should be able to pick between two rounds of one caliber from this panel alone.

## Rules

### Buttons
- **Sell**, **Split** and **Source**, the shared ones, then **Drop** in a raid. Split works in raid too, where Sell is hidden. Source has no hotspot maps: those are for material items.
- **Split** (shared by every stackable item) turns the button grid into a split section: "QTY" with the new stack's count out of the stack's, the shared quantity slider with minus and plus at its ends, defaulting to half rounded down, then Cancel and Split. The new stack goes in the first free spot in the same container; with no room, or a stack of one, Split is grayed out and says why.

### Stat lines
- Label on the left, value on the right, in this order. A help tip opens under its line when its button is tapped, one at a time, so it's never clipped by the panel and reads the same on a phone:
  - **Penetration level** (Lv.N), with a help tip.
  - **Damage**: per pellet times pellets for shells ("8 × 30"); the help tip says how it falls off with distance.
  - **Armor damage**: how hard it wears armor down.
  - **Bleed chance**: only for a round whose chance is above its caliber's usual (the median of that caliber's rounds).
  - **Firearms**: the caliber, with a help tip listing the guns that fire it, each opening its gun's panel in this one's place; closing it comes back to the round.

### Penetration help tip
- Built from `ARMOR` in `sim/health.ts`, never written by hand, so it stays true when those numbers change. For a level 3 round: the penetration level; the share of damage through armor of its own level, one below and lower; then that armor above its level stops it.
- It says whether the round goes through an arm, and with how much of its damage (`ARM_THROUGH`).
- Level numbers in the tip are drawn in their level's color.
- Below the text, a shield scale, one shield per armor level: shattered where all its damage gets through, broken and cracked for the in-between shares, whole where the round is stopped.

## Decisions
- **A round goes through an arm into the body behind it, unless it's the weakest level** *(user's call, as in Tarkov)*: arms held across the chest took most hits and stopped every round dead, so a fight up close took far longer than the round and the vest said it should. What goes on has lost some of its damage and still meets the vest, so levels decide the fight; the weakest rounds stop in the arm, which keeps low-level ammo slow. The arm is hurt in full too.
- **The tip's text comes from the armor rules**: a written example drifted from them once before it was built.
- **Bleed chance only when it stands out**: most rounds sit near their caliber's usual, and a row on every round would be noise.

## Where it lives
- Code: `packages/client/src/ui/item-details/` (`ammoSection`, `PenetrationTip`, `StatLines`); the armor rules in `packages/shared/src/sim/health.ts` (`ARMOR`, `throughArmor`, `ARM_THROUGH`)
