# Movement and controls

How a character moves through the world: walking, sprinting, crouching, lying down, leaning, vaulting and climbing, with stamina, and the touch, keyboard and pad input that drives it. It must feel grounded and physical, as in Tarkov: a body that takes room, not a camera on a pole. (Started: only the body's room by walls so far.)

## Rules

### The body's room by walls
- Everyone moves as one upright column, but the drawn body and its hit zones reach past it: crouched the head leans out ahead, prone the whole body lies along the facing. Those parts are held out of walls too, so nothing drawn goes through a wall to be shot from the far side.
- Crouched, the head only pushes the character back off what it would go into. It never stops a turn or a move.
- Prone, the lying body slides along a wall as the column does, but only a short way. A turn that won't fit is refused, and the view stops with the body; so is a crawl into a gap too short for the body. Turning back the other way always works.
- Lying down where the lying body won't fit, even after that short slide, leaves you crouched, with a "No room to lie down" message.
- The same rules hold for everyone, the AI too, since they live in the sim.

## Decisions

- **Slide, then stop** *(user's call)*: the body's facing stays the view's (one yaw), as in Tarkov. A short slide first keeps walls from feeling sticky; past it, the view stops rather than the body turning on its own.
- **Low things are lain over**: the lying body ignores solids lower than a curb, so you can lie across a curb or a door sill. Steps rising ahead of the head count, so lying facing up a stair can be refused.
- **The arms reaching out with an aimed gun aren't held out of walls**, standing or crouched: they're a gun's reach, and the gun itself goes through walls the same way.

## Where it lives

- Code: `packages/shared/src/sim/body-fit.ts` (the body's circles and the fit), `packages/shared/src/sim/movement.ts` (`roomToLie`, `fitMovedBody`), `packages/shared/src/sim/head-offset.ts` (where the head sits), `packages/client/src/play/index.ts` (the view following a refused turn, the message)
- Tests: `packages/shared/src/sim/body-fit.test.ts` (every prone hit zone and the crouched head stay inside the circles, with any hold, aim and pitch), `packages/shared/src/sim/movement.test.ts`
