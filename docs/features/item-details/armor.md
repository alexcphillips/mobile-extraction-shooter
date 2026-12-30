# Item details: armor

An armor's or helmet's panel in the shared item panel ([item-details.md](../item-details.md)): how much protection is left, what it stops, what it costs to wear, and what it covers. A player should judge a piece of armor at a glance, without opening anything inside it.

## Rules

### Buttons
- **Sell**, **Equip** (or **Swap** when that slot is already worn), **Source** and **Repair** (the shared repair chooser; [repair-kits.md](repair-kits.md)).
- Worn armor shows **Unequip** in their place, into the stash. In a raid, a helmet with night vision fitted adds **Night vision on/off**, and Drop shows.
- Equip and Swap work out of raid only. Swap lists everything it takes off, under its label: the worn piece, and a rig or headset the new piece blocks. Everything taken off goes to the stash; without room for all of it, the button is grayed out and says so. It's one server-checked action, all or nothing, and the button asks the same rule the server does, so it can't show an Equip the server would refuse.
- A piece you're wearing shows **Unequip** in Equip's place, into the stash, as a gun does.
- In a raid, a helmet with night vision fitted has a **Night vision** on/off button; Drop as every type.

### Durability
- A stat line ("80.0/112.4") over the shared durability bar. The bar shows the current durability against today's max, with the part of the max that repairs have worn away as a dark end. The help tip gives the max it started at.
- At zero the bar turns to the danger color.

### Protection level
- A stat line with a help tip mirroring the ammo panel's: the level; the rounds it blocks (below its level); the rounds it partly blocks (its own level and those just above, with the share each lets through); and the rounds it can't block. Built from `ARMOR` in `sim/health.ts`, with level numbers in their level's color and the shield scale beneath, so it can never disagree with the rules.
- The value itself is not colored.
- The help tip names round levels in the round's level color; its shields are one per round level, cracked by how much of that round gets through.

### Armor effects
- A section with one effect row per effect the piece has:
  - Benefits first, in the gain color.
  - Number penalties (move speed, aim time, hearing, footstep noise, a mask's hidden edges, darkened edges) with a bar stack in the danger color, rising from the bottom. The bar count scales against the worst value of that effect on any armor, and a penalty always lights at least one bar.
  - Yes-or-no penalties (blocks the headset, blocks a rig, narrowed vision) in the danger color without bars.
  - A helmet's rows include what's fitted to it (a visor's narrowed vision), as that's what the player will wear.
  - Number penalties are move speed, aim time, worse hearing, louder footsteps, a mask's hidden view and darker edges. The yes-or-no ones are a visor slit or cheek guards, no headset, no chest rig, and a muffling mask.

### Helmet mounts
- A helmet with a visor or night-vision mount shows them as the shared slot tile grid, as a gun shows its attachments. Only one thing is fitted at a time, whichever it is, so the mounts share one tile, labeled with what fits ("Visor / NVG").
- Double-tapping a fitted mount tile takes the part off, into the stash when it's open, as a gun's parts do.
- The tile opens the same attached panel as a gun's: the fitted part's short details with Unequip, the parts within reach that fit, and a market link naming what fits. Double-tapping a fitted tile takes the part off, into the stash when it's open, as a gun's parts.

### Protected parts
- **Protected parts**: the zones the piece covers ("Chest, Stomach"). A helmet covers the whole head, face included; with a visor fitted the line adds that the visor takes the face's hits first.

## Decisions
- **A helmet covers the whole head, face included** *(user's call)*: a face left bare let rounds far below a helmet's level kill in one hit with the helmet untouched, so good headgear felt useless. A round's level against the helmet's decides every head hit; no helmet, or a broken one, protects nothing.
- **A visor is extra durability for the face**: it wears before the helmet, and stops rounds at its own level or its working helmet's, whichever is higher, so fitting one never weakens the face. It costs view and the night vision mount. Whether visors stay items or become part of some helmets' look is open.
- **No plates** *(user's call)*: armor is one piece with one level, one durability and the zones it covers. Removable plates made armor a container to manage and hid its state behind another layer, for little play.
- **How the carriers became one piece**: each took the level of the plates it came with, covers its plate and soft zones together, and weighs its plates too; its value and its own durability stayed (vendors already sold it with its plates). Dropping to one plate's durability, which would keep a close fight as long as before, was turned down *(user's call)*: at those values repairs would make money, and fixing that meant halving top armor's prices or making every repair dearer. Fitted plates came across as the carrier's durability (their average share left); loose plates, and plates in old market listings, as what a vendor paid, sent in Mail.
- **No repair row**: every piece repairs the same way; the kit's efficiency is what differs ([repair-kits.md](repair-kits.md)).
- **Benefits shown with the penalties**: hiding one would hide a reason to pick the piece.
- **Visors and night vision are attachments, not effects** *(user's call)*: they're items fitted to a helmet's mounts.

- **Armored rigs show in the bags and rigs panel** ([bags-and-rigs.md](bags-and-rigs.md)): they're containers first, with these armor rows after Slots.

## Where it lives
- Code: `packages/client/src/ui/item-details/`; armor rules in `packages/shared/src/sim/health.ts`; repairs in `packages/shared/src/sim/repair.ts`
- Plates' removal: the item format's and the profile's migrations, with the frozen plates they need, in `packages/shared/src/content/retired-plates.ts`; old market listings in `packages/server/migrations/0016_retire_plates.sql` and the market's collect
