# Looting: safes and records

The two containers with the most rules: the safe, a locked room's reward, and the filing cabinet, the easiest way to flood a map with one kind of loot. Part of [looting](../looting.md); the rules every container keeps are in [containers.md](containers.md).

## Rules

### Records and filing cabinets

- **One filing cabinet to a room, and only in an office** *(user's call)*: a room with a desk where someone kept records, not a back room, a plant room, an archive of shelving or a flat. Not every office gets one either: a place keeps its cabinets for the rooms its records matter in, and a guard post, a gate or a side room goes without. The hard limit the check enforces is 2 in one room. A drawer nearly always pays (containers.md → How full), so each cabinet added is more of the same papers. `scripts/mapkit/filing-cabinets.test.mjs` finds the rooms by the walls and doors between cabinets on the compiled map (maps don't record rooms).
- **Never two filing cabinets side by side** *(user's call)*: a pair is two searches for the same papers, and filing drawers are the easiest way to fill a map with paperwork. A room with files gets one cabinet; a second stands apart and holds something else.
- **Records are in the filing cabinets, not on the desks** *(user's call)*: a desk or table spot rolls the place's loot (electronics, the trade's kit, the worker's things) with `documents` only now and then. That holds for the desk prefabs' own spots too. Drawer after drawer of documents makes searching dull and floods a map with one kind of loot.
- **An ordinary records drawer holds no secrets and no valuables** *(user's call)*: `records-cabinet` rolls `documents` and a few desk `gadgets`, never `intel`, jewelry or household goods, so an everyday drawer can't turn up a top find. Secret files are the `secrets-cabinet` blend, for the one room on a map that would keep them.
- **A filing cabinet placed without a blend is still an ordinary one**: the `filing-cabinet` and `filing-drawer` kinds' own mix is the plain records mix, with no `intel` in it, so secrets turn up only where a map names `secrets-cabinet`.
- **A place with its own paperwork gets its own records table** (a bank's `bank-records`), not `documents` and `intel`: see map-loot.md → What goes wrong.

### Safes

- **A safe stands on a map only with the user's yes, asked for that safe** *(user's call)*: at most one in a room that locks, and never in a room that doesn't unless they approve that one by name. Approving a plan sheet that shows safes isn't that yes. Each approved safe is listed in `scripts/mapkit/safes-approved.json`, and `safes.test.mjs` fails on any other. A back room's takings are loose cash or a drawer, not a safe.
- **There is one big safe, `office-safe`** *(user's call)*: no second, bigger look for a richer one; richer loot is the placement's. **`desk-safe` is its small version, for a desk** *(user's call)*: one pick (the `desk-safe` blend), good enough to pull players to the place, never close to a locked room's safe.
- **Every safe is a loot container** *(user's call)*: no safe stands on a map as a prop. The safe prefab holds no container of its own, so its opened look can swap in; each placement makes it one, with its searched look.
- **A safe has no loot of its own** *(user's call)*: every safe names the table or blend its room calls for. One placed without stops a raid from starting (`loot-roll.ts`), and `loot-rules.test.mjs` catches it first.
- **A safe never opens empty** *(user's call)*: its `maxEmpty` is zero.
- **A safe holds a broad mix of what people lock away** *(user's call)*: jewelry and craftwork, papers (bonds, deeds, passports), a sensitive file or drive, a good bottle, not craftwork alone. **Never raw cash** *(user's call)*, in the big safe or the small one, so `safekeeping` holds none. No paintings, which lean against walls, loose. A safe gets that breadth from a blend of tier tables (`craftwork-fine`, `safekeeping`, `top-shelf`, `classified-files`), never from a table of its own.
- **A personal safe rolls the `private-safe` blend.** **A themed safe is a strongroom's safe with the place's own loot in it** *(user's call)*: its blend rolls the place's themes most picks and a strongroom's valuables the rest (`command-safe`, `voltex-safe`), so it keeps its subject and can still surprise. Only a strongroom's safe rolls the `strongroom` blend, the richest and widest.
- **A deposit box is mostly keepsakes, papers and cash** (`deposit-box`): `craftwork` and `safekeeping`, with `craftwork-fine` or `bank-cash` now and then, so a wall of boxes doesn't pay out jewelry box after box.
- **A safe is the one container that can hold a mythic valuable**: see top-finds.md → Loose only.
- **A safe's grid holds its worst ordinary roll**; it's sized for several big items, not for two of the largest at once.

## Decisions

None beyond the rules above.

## Where it lives

- Content: `content/loot-containers/office-safe.json` and `desk-safe.json`, the safe blends in `content/loot-blends/` (`private-safe`, `command-safe`, `voltex-safe`, `strongroom`, `deposit-box`), the tier tables they roll in `content/loot-tables/`.
- Tests: `scripts/mapkit/loot-rules.test.mjs` (every safe a container that names its loot), `scripts/mapkit/safes.test.mjs` (each approved, one to a room), `scripts/mapkit/filing-cabinets.test.mjs`.
