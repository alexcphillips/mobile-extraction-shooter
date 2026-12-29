# Item details: attachments

A gun part's panel in the shared item panel ([item-details.md](../item-details.md)): what it changes on a gun and which guns take it. Choosing parts starts from the gun ([guns.md](guns.md)); this panel is for judging one part.

## Rules

### Buttons
- **Sell** and **Source**, and Drop in a raid. No equip button: a player can carry several guns, so a part is fitted by dragging it onto one.

### Rows
- **Effects**: the shared effect rows, one per stat the part changes. A good change is a green bar stack, a bad one red, whichever way the stat runs (less recoil is good, more aim time is bad), sized against the biggest change of that stat on any part. Good changes first.
- **Type** is the top block's Category; the rows don't repeat it.
- **Fits**: the broadest true description of the guns that take it: a platform ("AK platform"), a class ("Shotguns"), "Any gun with a foregrip slot", or named guns only when there are a few. Never a long list. Classes it mostly fits may name up to three guns either way ("SMGs but the K10"); past that it counts them. Its tip lists every gun, each opening that gun's panel.
- An optic also shows its **Zoom** ("4×").
- A magazine part is a part like any other: its effects are capacity and reload speed. Its Rounds effect is what it holds over the smallest own magazine of the guns it fits; it also shows what it **Holds**.
- What a part adds to a gun's size (a stock's or barrel's length, rows under it) and a stock kit's built-in foregrip stay as plain lines.

### Fitting by dragging
- While a part is dragged, every gun in view that would take it (it fits, and that slot is free) is lit green over the whole gun and its background, before the finger reaches one. A magazine slot holding the gun's own magazine counts as free.
- A part fitted to a gun is dragged from its tile on that gun's panel (hold it, or drag with a mouse): onto another gun, or into a grid. The panel hides while it's dragged, so the guns behind it can be reached.
- Moved onto a gun whose slot is taken, the two parts trade places. If the one replaced doesn't fit the first gun, it goes into what you carry, else it's dropped at your feet (between raids, into the stash); off a body's or container's gun it stays theirs ([in-raid.md](../looting/in-raid.md)).
- Double-tapping a part moves it as any other item; it never fits it to a gun.
- A part let go on a gun that can't take it says why on the gun's tile (`whyNoFit`): the gun has no slot of that kind, the part isn't made for that gun, or a fitted stock kit holds the slot. A gun without a slot is otherwise silent, and the player can't tell a missing slot from a bug.

## Decisions
- **Start from the gun** *(user's call)*: what fits is found on the gun's attachment tiles, so this panel only summarizes.
- **No equip button** *(user's call)*: with more than one gun carried, which gun would be ambiguous; dragging names it.

## Where it lives
- Code: `packages/client/src/ui/item-details/`; dragging in `packages/client/src/ui/drag.ts`; fitting in `packages/shared/src/content/items.ts` (`fits`, `fitsIn`)
