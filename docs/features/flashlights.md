# Flashlights

A light on a gun's rail (`weapon-light`). It shows what's in a dark room and dazzles whoever it's shone at, and it tells everyone who can see its light where you are. It should feel like a choice you make each time you switch it on, never something left on all raid.

## Rules

### The light
- **It costs the rail and your cover.** It takes the slot a laser would, so on nearly every gun it's one or the other; a gun with two rails can carry both. Being seen is the rest of its price, so it takes nothing off the gun's points.
- **Off until switched on**, and a gun keeps how it was left (`lightOn` on the gun; missing means off).
- **It points where the gun does**: along the look and recoil, and down and aside while the gun is lowered (sprinting, reloading, using a med).
- **It lifts a surface to about its daylight color**, as a flash does (lighting.md), so it's plain in the dark and next to nothing outdoors.
- **Your own needs no shadows.** It starts at your eye, so everything you see of it is lit. Anyone else's is stopped by walls, found by a square of rays from its lens cast again a few times a second. People don't cast shadows in it.

### Switching
- **The laser button switches it**, as the controller has none free. On a gun with both it steps through laser, both, light, neither.
- **A short delay between switches** *(user's call)*: a light can't be strobed in someone's face, which is unpleasant and can bring on a seizure.
- **Lasers and lights click** *(user's call)*: quiet, heard close by, by players only.

### Being seen
- **Other players see the light, not only you** *(user's call)*: on the walls and floor, and the lens as a bright spot from in front.
- **Seeing what a light falls on is seeing its owner.** The raid server sends a player only those they could see (coop.md), so someone round a corner whose light lands in view counts as seen. Otherwise their light would have nobody to come from. A changed phone could then learn where they are, which the light gives away already.

### Glare
- **Worst in the dark, aimed at your eyes, close, and looked at.** It weakens toward the beam's edge, with distance, as you turn away, and with how light it is where *you* stand: in a dark room it hides them, in a lit one less of them, in daylight it's little more than the lens. Night vision makes it worse.
- **Walls and smoke block it.** It comes on fast and fades slower.
- **The lens stays the brightest spot**, so a dazzled player can still shoot at it.
- **It hides whoever holds the light, not the screen** *(user's call)*: it covers about their upper half, smaller the further off they are, and fades out before the screen's corners. It isn't a flashbang.
- **It looks like a light, not a white shape** *(user's call: like Tarkov's)*: a white-hot middle that melts into a foggy, cooler glow, its rim only faintly uneven *(user's call: foggy over spiky)*. No long spikes and no streak across: Tarkov's has neither for a single light seen from the front (clips of stacked lights are much bigger, and aren't the measure). It's added to the picture, which clips to white only where there's enough of it, so a weaker glare is smaller as well as fainter.
- **It's drawn over everything in the picture, the gun included, but not the HUD.**

### The AI
- **Glare is for players only** *(user's call)*: the AI isn't dazzled, doesn't hear the click and carries no lights.
- **A lit gun isn't in the dark.** With your light on, a dark room no longer hides you from the AI (ai.md → Seeing into the dark).

## Decisions
- **Glare depends on the light round the eye.** Equal everywhere, a light would be worth leaving on all raid, by day too.
- **Glare is an edge, never a promise.** It's drawn on the player's own device, so a changed client can leave it out, and the server can't tell.
- **A square of rays, not a shadow map or a flash's rings.** A shadow map is another pass over the scene for each light; the rings are level, and a beam points up and down stairs. A few rows of one light's rays are cast a frame, so it's never a hitch.
- **A fixed few lights at once**, the nearest, yours always among them, so the shaders never recompile and a crowd costs no more.

## Where it lives
- Code: `packages/shared/src/sim/flashlight.ts` (where a light is and points, who sees it), `packages/shared/src/sim/weapons.ts` (`switchRail`), `packages/shared/src/net/view.ts`, `packages/client/src/render/flashlights.ts` (whose lights are drawn, the glare), `packages/client/src/render/material.ts` (`BEAM_GLSL`: the light on the world)
- Content: `weapon-light`; a rail item is a flashlight if its model has a `light` point. The click is `content/sounds/rail-click.json`.
- Tests: `packages/client/src/render/flashlights.test.ts`, `packages/shared/src/net/raid-sync.test.ts`, `packages/shared/src/sim/weapons.test.ts`
- Tools: `scripts/map-shot.mjs` with `--torch` (your light) or `--lights` (someone else's, with its glare)
