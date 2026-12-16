# Magazine check

Holding reload takes the magazine out and looks at it. The answer is a rough fill level in words, never a count, so keeping track of your rounds is a skill and checking costs time in a fight.

## Rules

- **A check tells a level, never the count.** Only empty and full are exact; the levels between are bands of the magazine's capacity (`magLevel`), so a small magazine is never called full or empty when it's neither.
- **The finding shows once, then fades**: the round's level tag and name, then the level, in the ammo readout's place. The HUD never counts rounds, so this is the only way to learn how full the magazine is (ui.md → Raid HUD). It's the HUD's reading of the gun when the check finishes, not something the server sends.
- **A check is a sim action that takes time** (`MAG_CHECK`), run by the raid server like a reload. The gun can't fire or aim during it.
- **Anything else the hands or the gun do ends it unfinished**: fire, aim, reload, sprint, a throw, a med, packing, a ladder or vault, putting the gun away. Nothing is learned, and the gun reseats before it can fire, so canceling to shoot isn't free.
- **It starts only with the gun drawn and idle.** A magazine-fed gun with no magazine in has nothing to check. A gun without magazines (a tube or internal magazine) is checked the same way, with no magazine coming out.
- **Others can see it**: whether a gun is being checked goes into the view other players get, so the body can show it. The finding doesn't.
- **Input:** reload held (`LONG_PRESS_MS`) checks, so a reload goes when the button lifts, as heal and grenade do. That's the touch button, R and the pad's □ (when no use prompt shows). A toggled aim lets go for it.
- **First person:** the gun rolls and dips; on a magazine-fed gun the left hand pulls the magazine down, brings it up toward the face with its top tilted to the eye, and puts it back. The magazine and the hand holding it are built with the gun, so a check builds no geometry.

## Decisions

- **Its own session, not part of the character rework** *(user's call)*. The first-person motion is code, like the reload dip, so it doesn't wait for the clip tools. The third-person clip is on CH-6's list.
- **One finding per finished check, counted on the gun** (`checks`), not a tick: a guest's prediction and the raid server finish the same check, so it shows once.

## Where it lives

- Code: `packages/shared/src/sim/weapons.ts` (`updateMagCheck`, `magLevel`, `MAG_CHECK`), `packages/client/src/hud/mag-check.ts`, `packages/client/src/render/viewmodel.ts`, `packages/client/src/render/gun-model.ts` (`mag`), `packages/client/src/input/controls.ts`
- Tests: `packages/shared/src/sim/mag-check.test.ts`
