# Item details

The panel that opens on an item anywhere: stash, gear, raid loot, vendors and the market. It should answer "what is this worth, how big is it, and what do I do with it" at a glance, and lead straight to selling it, finding more, or what it's for. One panel serves every item type, so the types can't drift apart.

## Rules

### The shell
- One panel component for every item type. Each type plugs in a section that gives its buttons, what each opens and its rows below the buttons. The shell (top block, button grid, Sell modal, flavor text) is shared.
- **In the inventory it's a narrow window, moved by its title row** like a bag's window *(user's call)*, not a sheet over the whole gear side: the grids beside and under it stay in view. It keeps where it was last put. Placement rules are in [ui.md](../ui.md).
- **On an item's market page it's a column of the page** ([market.md](market.md) → The page), its type's rows before the facts.
- **Every item type has its own section; there is no fallback to an older style of panel** *(user's call)*. The type switch is exhaustive, so a new item type doesn't compile until it gets a section, and a test opens every item in content.
- **The title row stays put** *(user's call)*: the name, the favorite star and the close button sit above what scrolls, so the panel closes from anywhere in it.
- **What vendors pay is in the picture's top left corner** *(user's call)*, for the copy shown as it is (its wear, its parts, the whole stack, with the price of one beside it). Nothing shows where no vendor buys it.
- The top block holds the item's picture whole across the panel at its own proportions (a gun shows end to end, never squeezed into cells), with the size grid in its bottom right corner, then the market price, the loot category and the weight *(user's call)*. The size grid is a small drawing, a key rather than a picture: a dark gray grid at least six wide and four tall, which grows only for an item bigger than that, with the cells the item covers in light gray.
- Below the top block: the button grid, then the type's own rows, then flavor text.
- The button grid is two columns of thin rectangular buttons, each with an icon, spanning the panel's width inside its padding. The buttons an item has fill it in order with no gaps *(user's call)*: one that doesn't apply holds no place. It sticks to the top of the panel once a scroll would carry it past. A button that can't act right now is grayed out and says why. A button that never works in a raid (Sell, Equip, Swap, Unequip, a gun's Ammo) is hidden there, and so are links that leave the raid (to the market or a vendor).
- **Drop is the only inventory action in the grid, and only in a raid** *(user's call)*: the shell adds it after the type's own buttons. Moving and rotating stay with dragging, double-tap and the gamepad, with no buttons. An action that belongs to a part of the item sits in that part's row, not the grid (a gun's Unload is in its ammo row).
- Every type's panel is built from the shared pieces, never its own copies: the top block, the size grid, the button grid, the attached panel, the barter row, the item tile, the status row (icon, main text and a hint), the slot tile grid and its parts picker (a gun's attachments, a helmet's mounts), the tabbed stats overlay, the stat line (label, value and an optional help tip), the help tip, the quantity slider (minus and plus at its ends; Split, Sell, List and Buy all use it), the level tip (penetration or protection, with the shield scale), the durability bar, the effect row (an icon or a bar stack, a label, an optional value, a gain or danger tone), Equip/Swap (with what it takes off), the repair chooser, the layout preview, Split and the Sell modal. A type that needs something new adds it as a shared piece.

### How it's built
- The panel lives in one folder: the shell, a pieces folder with one file per shared piece, and a types folder with one file per item type. Only pieces carry markup and styles; a type file only chooses and orders pieces and feeds them data. A test fails if a type file adds a class name or styles of its own, so a change to a piece reaches every panel that uses it.
- Pieces take their colors, type and spacing only from ui.md's tokens and roles, never their own values.
- Rules more than one panel uses (what Equip or Swap takes off, what a repair is offered on, what a level tip says, whether a button shows in a raid) are one function each, in shared code where the server needs them too, never worked out again in a panel.
- Each type's own rules live in its child doc under `item-details/`.
- Screens are landscape only *(user's call)*, so the attached panels sit beside the item panel, never over it.

### Material items
- Material items are loot with a category: the hangar and barter inputs. Keys, quest items and money are not, and get no Usage.
- Their buttons are Sell, Source and Usage, and Split when the item stacks.

### Small types
Types too small for a child doc. Each has Source (market and vendors; hotspot maps only for keys) except money and quest items, and Drop in a raid.
- **Grenades**: Sell, Source, Split when it stacks. A frag's damage with its penetration tip, armor damage, blast radius, bleeding; a smoke's cloud as an effect row. Then fuse and how far it's heard.
- **Keys**: Sell, Source with hotspot maps, as a material's: finding a key is the point of looking it up. Uses left over the bar, or that it never wears out. No Usage: a key isn't a material.
- **Headsets**: Sell, Source. Hearing as a gain effect row.
- **Visors and night vision carried loose**: Sell, Source, Repair on a visor. A visor's durability, protection with its tip, what it covers, what it fits and what it does to the view; goggles' fit, brightness and tubes. Fitted to a helmet they show in its mount ([armor.md](item-details/armor.md)).
- **Quest items**: no Sell or Source. One line a quest that wants it, with what it asks.
- **Money**: Split only. What the stack is worth, with a tip that it's paid in full on the way out.
- **Loot without a category**: as a material item but without Usage.

### Sell
- Sell shows only out of raid.
- The modal shows the item large on the left, with its name and the count selected, over a dimmed backdrop (a tint, not a real blur, for the phone's sake).
- On the right: the vendor offer and its Sell button, and below it the market row with the lowest price and a List button. Every vendor pays the same, so there is one vendor offer.
- Listing shows the cheapest few active listings of the item as a small chart (not price history), a quantity slider, the price with a reference tip, what the seller gets after the fee and how that compares with the vendor, and a List button. The same listing screen serves the market's own selling views.
- Part of a stack can be listed or sold without splitting it first: the slider picks how many.
- When the market won't take the item, the market row says why.

### Market price
- The price in the top block is the median of the cheapest few active listings (anyone's, the player's own too), cached by the server rather than live.
- With too few listings to give a fair price, it says there's no market data. It never falls back to the vendor price, which would read as the market's.

## Decisions
- **One panel with a section per item type** *(user's call)*: separate panels per type would drift apart.
- **The slider is for selling part of a stack without splitting it** *(user's call)*, not a feature for its own sake.
- **Pooled buying** *(user's call)*: its rules are in [market.md](market.md) → Browsing by item.
- **No market data rather than a made-up price** *(user's call)*: NPC listings to fill a thin market are an open question in [market.md](market.md).

## Where it lives
- Code: `packages/client/src/ui/item-details/` (the shell `index.tsx`, its `pieces` and `types` folders, the button rules `buttons.ts`), `styles/item-details.css`, `packages/shared/src/content/item-sources.ts` (sources and usage), `packages/shared/src/market.ts`, `packages/server/src/market.ts`
- Tests: `packages/client/src/ui/item-details/item-details.test.ts` (type files carry no markup, the button rules), `packages/server/src/market.test.ts`
- Usage and Source: [item-details/usage-and-source.md](item-details/usage-and-source.md)
- Item types: [guns](item-details/guns.md), [ammo](item-details/ammo.md), [armor](item-details/armor.md), [bags and rigs](item-details/bags-and-rigs.md), [attachments](item-details/attachments.md), [meds](item-details/meds.md), [repair kits](item-details/repair-kits.md)
