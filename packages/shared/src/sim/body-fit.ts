import type { CollisionWorld } from '../world/collision-world';
import { headOffset, SKULL } from './head-offset';
import { MOVEMENT } from './movement';
import type { Character } from './state';

/*
 * The body past the column (CH-5d, the user's call). The sim moves everyone as one upright
 * circle (MOVEMENT.radius), but crouched the head leans out ahead of it and prone the whole
 * body lies along the facing, head ahead and feet behind. Without more, by a wall those
 * parts go through it and can be shot from the far side. So:
 * - the head is a circle wherever headOffset puts it, crouched or prone;
 * - prone, LYING's circles cover the rest of the lying body (a test checks every hit zone
 *   is inside them), carried out from the column as far as the body is lying (stanceOf's
 *   prone weight, from the height).
 * fitBody pushes the whole character out until each circle is clear, sliding it along a
 * wall, up to LYING.maxShift. Prone, a turn, a move or lying down that won't fit that way is
 * refused (movement.ts); crouched, the head only pushes, never blocks.
 */
export const LYING = {
  /** Lying, solids up to this high over the feet are lain over, not pushed out of (curbs). */
  low: 0.2,
  /** A fit that needs the body moved further than this fails. */
  maxShift: 0.3,
  /** Added round the head capsule's radius. */
  headMargin: 0.02,
  /**
   * The lying body's circles past the column and the head, prone: side (+ right), forward,
   * radius, meters. Feet behind, then the knees, the hips (the column only reaches down to
   * MOVEMENT.stepUp), the chest, the forearms out in front.
   */
  circles: [
    [-0.23, -0.68, 0.2],
    [0.23, -0.68, 0.2],
    [0, -0.45, 0.35],
    [0, -0.04, 0.35],
    [0, 0.4, 0.3],
    [-0.29, 0.66, 0.24],
    [0.29, 0.66, 0.24],
  ] as const,
};

/** How far the character lies, 0 crouched or up to 1 prone, as the hit zones pose it. */
export function lyingWeight(c: Character): number {
  const M = MOVEMENT;
  return Math.max(0, Math.min(1, (M.crouchHeight - c.height) / (M.crouchHeight - M.proneHeight)));
}

/** Whether the body reaches past the column: crouched or prone, on the ground. */
export function bodyReaches(c: Character): boolean {
  return c.mode === 'ground' && c.height < MOVEMENT.standHeight - 1e-6;
}

// Scratch, so fitting allocates nothing.
const OFF = [0, 0, 0];
const at = { x: 0, z: 0 };
/**
 * The circles bodyCircles last laid out, in the character's frame, five numbers each: side,
 * forward, radius, and low and high over the feet.
 */
export const BODY_CIRCLES = new Float64Array((LYING.circles.length + 1) * 5);
const CIRCLES = BODY_CIRCLES;
let count = 0;

/**
 * Lays out the body's circles past the column for c as it is now into BODY_CIRCLES; returns
 * how many.
 */
export function bodyCircles(c: Character): number {
  layOut(c);
  return count;
}

function layOut(c: Character): void {
  const M = MOVEMENT;
  const weight = lyingWeight(c);
  // The head, where the stance and the look put it (the lean is fitLean's).
  const head = SKULL;
  const radius = head.radius + LYING.headMargin;
  headOffset(c, OFF);
  const up = (head.a[1] + head.b[1]) / 2 + OFF[1]!;
  CIRCLES[0] = (head.a[0] + head.b[0]) / 2 + OFF[0]!;
  CIRCLES[1] = (head.a[2] + head.b[2]) / 2 + OFF[2]!;
  CIRCLES[2] = radius;
  CIRCLES[3] = Math.max(LYING.low, up - radius);
  CIRCLES[4] = up + radius;
  count = 1;
  // Upright, the head is over the column.
  if (c.height >= M.standHeight - 1e-6) count = 0;
  if (weight <= 0) return;
  const high = Math.max(c.height, M.proneHeight);
  const lying = LYING.circles;
  for (let i = 0; i < lying.length; i++) {
    const o = count * 5;
    const circle = lying[i]!;
    CIRCLES[o] = circle[0] * weight;
    CIRCLES[o + 1] = circle[1] * weight;
    CIRCLES[o + 2] = circle[2];
    CIRCLES[o + 3] = LYING.low;
    CIRCLES[o + 4] = high;
    count++;
  }
}

/**
 * Moves pos (the column's place for c, at c.y) so the body past the column, faced along yaw,
 * clears every solid, as a wall slides the column. Returns false, with pos moved as far as
 * it got, if some circle is still in something or the body had to move more than
 * LYING.maxShift. height is the stance to fit (c.height if left out: another asks whether it
 * could get into that one). Allocates nothing.
 */
export function fitBody(
  c: Character,
  yaw: number,
  pos: { x: number; z: number },
  world: CollisionWorld,
  height = c.height,
): boolean {
  const M = MOVEMENT;
  const was = c.height;
  c.height = height;
  layOut(c);
  const fits = fitLaidOut(c, yaw, pos, world);
  c.height = was;
  return fits;
}

function fitLaidOut(
  c: Character,
  yaw: number,
  pos: { x: number; z: number },
  world: CollisionWorld,
): boolean {
  const M = MOVEMENT;
  // Right is (cos yaw, −sin yaw) and forward is (−sin yaw, −cos yaw).
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const startX = pos.x;
  const startZ = pos.z;
  for (let pass = 0; pass < 4; pass++) {
    let pushed = false;
    for (let i = 0; i < count; i++) {
      const o = i * 5;
      const side = CIRCLES[o]!;
      const ahead = CIRCLES[o + 1]!;
      at.x = pos.x + side * cy - ahead * sy;
      at.z = pos.z - side * sy - ahead * cy;
      const bx = at.x;
      const bz = at.z;
      if (!world.pushOut(at, CIRCLES[o + 2]!, c.y + CIRCLES[o + 3]!, c.y + CIRCLES[o + 4]!))
        continue;
      pos.x += at.x - bx;
      pos.z += at.z - bz;
      pushed = true;
    }
    if (!pushed) break;
    world.pushOut(pos, M.radius, c.y + M.stepUp, c.y + c.height);
  }
  const dx = pos.x - startX;
  const dz = pos.z - startZ;
  if (dx * dx + dz * dz > LYING.maxShift * LYING.maxShift) return false;
  return !bodyOverlaps(c, yaw, pos.x, pos.z, world);
}

/** Whether any of the circles fitBody last laid out, faced along yaw at (x, z), is in a solid. */
function bodyOverlaps(
  c: Character,
  yaw: number,
  x: number,
  z: number,
  world: CollisionWorld,
): boolean {
  const M = MOVEMENT;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  // pushOut leaves a circle touching what it was pushed off: a hair smaller doesn't count that.
  const slack = 0.005;
  if (world.overlaps(x, z, M.radius - slack, c.y + M.stepUp, c.y + c.height)) return true;
  for (let i = 0; i < count; i++) {
    const o = i * 5;
    const side = CIRCLES[o]!;
    const ahead = CIRCLES[o + 1]!;
    if (
      world.overlaps(
        x + side * cy - ahead * sy,
        z - side * sy - ahead * cy,
        CIRCLES[o + 2]! - slack,
        c.y + CIRCLES[o + 3]!,
        c.y + CIRCLES[o + 4]!,
      )
    )
      return true;
  }
  return false;
}
