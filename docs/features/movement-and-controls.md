# Movement and controls

How a character moves through the world: walking, sprinting, crouching, lying down, leaning, vaulting and climbing, with stamina, and the touch, keyboard and pad input that drives it. It must feel grounded and physical, as in Tarkov: a body that takes room, not a camera on a pole. (Started: only the body's room by walls so far.)

## Rules

### The body's room by walls
- Everyone moves as one upright column, but the drawn body and its hit zones reach past it: crouched the head leans out ahead, prone the whole body lies along the facing. Those parts are held out of walls too, so nothing drawn goes through a wall to be shot from the far side.
- Crouched, the head only pushes the character back off what it would go into. It never stops a turn or a move.
- Prone, the lying body slides along a wall as the column does, but only a short way. A turn that won't fit is refused, and the view stops with the body; so is a crawl into a gap too short for the body. Turning back the other way always works.
- Lying down where the lying body won't fit, even after that short slide, leaves you crouched, with a "No room to lie down" message.
- Standing or crouched, a gun's arms reach past the column too and aren't held out of walls. A part of anyone that is through a wall from its own body can't be shot or cut there: the hit doesn't count and the shot goes on to the wall.
- The same rules hold for everyone, the AI too, since they live in the sim.

### Steep ground
- Terrain steeper than `MOVEMENT.maxSlope` can't be walked or jumped up: there's no jumping off it, and anyone standing on it slides down. Otherwise repeated jumps climb any face, so a cliff only stops people because of this rule. Maps open a cliff top with ramps or paths, not by leaving the face climbable.

### Fire button that aims
- A touch setting (`fireAim`, off by default) makes the fire button aim as well, so one thumb aims, looks and shoots. Pads keep L2.
- The trigger waits until the gun is fully aimed (*user's call*): no first shots from a gun still wandering at the hip, at the cost of the gun's aim time on the first press. Aim stays up a moment after the button lifts, so follow-up taps fire at once and the view doesn't zoom in and out.
- Anything that drops aim (a magazine check, a weapon switch, packing) drops this aim too, until fire is pressed again.

### Looking with the fire button
- The touch fire button also turns the view, so with an automatic one thumb shoots and tracks the target (*user's call*).
- A tap must not move the aim, with any gun (*user's call*: automatics are tapped and burst too). The thumb turns the view only once it slides past a tap's roll, and then from there, without a jump.
- With an automatic, holding past a tap's length also frees the view, so pulling against recoil in a spray isn't held up. A gun that fires once per press has no spray, so it stays steady until the thumb slides.

### Hands at a sprint
- In first person a sprint shows in the hands: a long gun carried across the chest, a pistol drawn in close, a knife in a pumping fist with the empty left one swinging opposite. The hands move with the footfalls you hear, not on a clock.
- In first person an arm comes from the body, however what it holds is turned: each sleeve is its own piece, run from the wrist toward an elbow placed relative to the camera, never fixed to the gun. Check a hold, a swing or a carry on the hands sheet (`node scripts/hands-shot.mjs`) before showing it.
- The hands on a gun are hands, fitted to that gun: no gun says how thick its grip or handguard is, so each hand is measured onto the gun's own model where it holds (a fist round the grip, a cupped hand under a handguard, a fist round a vertical grip, a second wrap over the right hand on a pistol). A pistol is carried in the right hand alone at a sprint, the left down out of view.
- The carry stays low enough to see where you're running, on a phone too.
- It's only drawn. When the gun can fire again is the sim's (weapon-stats.md), and the carry lasts until then. Your own laser is off while the gun is across the chest.

## Decisions

- **Slide, then stop** *(user's call)*: the body's facing stays the view's (one yaw), as in Tarkov. A short slide first keeps walls from feeling sticky; past it, the view stops rather than the body turning on its own.
- **Low things are lain over**: the lying body ignores solids lower than a curb, so you can lie across a curb or a door sill. Steps rising ahead of the head count, so lying facing up a stair can be refused.
- **The arms reaching out with an aimed gun aren't held out of walls**, standing or crouched: they're a gun's reach, and the gun itself goes through walls the same way. Holding them out by pushing the body was tried and dropped *(user's call)*: it kept everyone further off every wall, and an AI facing its target across a wall's end stuck rounding the corner. Hits through a wall are refused instead; pulling the gun in at a wall is the roadmap's CH-8.

## Where it lives

- Code: `packages/shared/src/sim/body-fit.ts` (the body's circles and the fit), `packages/shared/src/sim/movement.ts` (`roomToLie`, `fitMovedBody`), `packages/shared/src/sim/head-offset.ts` (where the head sits), `packages/client/src/play/index.ts` (the view following a refused turn, the message)
- Hands at a sprint: `packages/client/src/render/run-pose.ts` (the poses), `packages/client/src/render/viewmodel.ts`, `packages/client/src/audio/cues.ts` (`steps`), `packages/client/src/render/gun-hands.ts` (the hands on a gun), `packages/client/src/bodies/hands.ts` (the hands sheet)
- Tests: `packages/shared/src/sim/body-fit.test.ts` (every prone hit zone and the crouched head stay inside the circles, with any hold, aim and pitch), `packages/shared/src/sim/movement.test.ts`
