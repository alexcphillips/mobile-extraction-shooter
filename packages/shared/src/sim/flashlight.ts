import { dcos, dsin } from '../math';
import type { CollisionWorld } from '../world/collision-world';
import { heldWeapon } from './gear';
import { eyeHeight, eyeX, eyeZ, type Character } from './state';

/*
 * Flashlights on guns (docs/features/flashlights.md): where one shines, for whoever needs to
 * know without drawing it: the raid server, which shows a player whose light they'd see, and
 * the client, which draws it. The AI only knows that a lit gun is no longer in the dark.
 */
export const FLASHLIGHT = {
  /** How far it lights (m). */
  reach: 28,
  /** Half its cone's angle, and half its bright middle's (radians). */
  cone: 0.52,
  middle: 0.19,
  /** Seconds after a switch before the gun's light or laser can be switched again: no strobing. */
  switchDelay: 0.35,
  /** Where it is from the eye: to the right and down (m). */
  right: 0.12,
  down: 0.12,
} as const;

/** Whether its light is shining: switched on, on the gun in its hands. */
export function lightShines(c: Character): boolean {
  return !c.health.dead && !!heldWeapon(c)?.lightOn && c.draw === 0;
}

export interface LightAim {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

/**
 * Where its light is and points: along its look and recoil with the gun up, down and aside
 * with it lowered (sprinting, reloading, using a med). Sway is left out, as others aren't
 * sent it.
 */
export function lightAim(c: Character, out: LightAim): LightAim {
  const yaw = c.yaw + c.recoilYaw;
  const down = lowered(c);
  out.x = eyeX(c) + dcos(yaw) * FLASHLIGHT.right;
  out.y = eyeHeight(c) - FLASHLIGHT.down;
  out.z = eyeZ(c) - dsin(yaw) * FLASHLIGHT.right;
  out.yaw = yaw + 0.5 * down;
  out.pitch = Math.max(-1.5, c.pitch + c.recoilPitch - 0.6 * down);
  return out;
}

/** How far its gun is lowered, 0 (up) to 1. */
function lowered(c: Character): number {
  if (c.using) return 1;
  const w = heldWeapon(c);
  return Math.max(w && w.reloading > 0 ? 0.5 : 0, 1 - (c.raised ?? 1));
}

/** The rays its light is judged by: its middle and four out toward the cone's edge. */
const BEAM: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.3, 0],
  [-0.3, 0],
  [0, 0.25],
  [0, -0.25],
];
const aim: LightAim = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };

/**
 * Whether anything c's light falls on can be seen from (ex, ey, ez), within `range`: the
 * few places its rays land, pulled a little off what they hit.
 */
export function lightInSight(
  world: CollisionWorld,
  c: Character,
  ex: number,
  ey: number,
  ez: number,
  range: number,
): boolean {
  const a = lightAim(c, aim);
  for (const [turn, tilt] of BEAM) {
    const yaw = a.yaw + turn;
    const pitch = a.pitch + tilt;
    const dx = -dsin(yaw) * dcos(pitch);
    const dy = dsin(pitch);
    const dz = -dcos(yaw) * dcos(pitch);
    const d = world.raycast(a.x, a.y, a.z, dx, dy, dz, FLASHLIGHT.reach, undefined, true);
    if (d === Infinity) continue;
    const at = Math.max(0, d - 0.15);
    const tx = a.x + dx * at - ex;
    const ty = a.y + dy * at - ey;
    const tz = a.z + dz * at - ez;
    const far = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (far > range) continue;
    if (far < 1e-3) return true;
    if (world.raycast(ex, ey, ez, tx / far, ty / far, tz / far, far, undefined, true) === Infinity)
      return true;
  }
  return false;
}
