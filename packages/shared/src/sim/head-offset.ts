import { hypot } from '../math';
import { OWN_HEAD_CROUCH, OWN_HEAD_MOVING, OWN_HEAD_PRONE } from './head-table';
import { MOVEMENT } from './movement';
import { HEAD_LOOK, HEAD_LOOK_AIMS, HEAD_LOOK_PITCHES } from './zone-table';
import type { Character } from './state';

/*
 * Where the head zone sits, from the sim's movement alone (hit-zones.ts's head capsule, and
 * the body's fit by walls in body-fit.ts). Its own module, needing nothing at load: movement
 * reaches it through body-fit, and hit-zones builds its capsules from health's zones as it
 * loads, so movement can't import hit-zones (CH-5d).
 */

/** The skull's capsule standing (hit-zones.ts → BODY_CAPSULES, the head's first). */
export const SKULL = {
  a: [0, 1.62, 0.0325] as const,
  b: [0, 1.6775, 0.0325] as const,
  radius: 0.095,
};

/**
 * How far the character is into each posed stance, from its height, into out: crouched
 * (standing to crouched), then prone (crouched to prone).
 */
export function stanceWeights(c: Character, out: number[]): void {
  const M = MOVEMENT;
  if (c.height >= M.crouchHeight) {
    out[0] = Math.max(
      0,
      Math.min(1, (M.standHeight - c.height) / (M.standHeight - M.crouchHeight)),
    );
    out[1] = 0;
  } else {
    out[0] = 1;
    out[1] = Math.max(
      0,
      Math.min(1, (M.crouchHeight - c.height) / (M.crouchHeight - M.proneHeight)),
    );
  }
}

const WEIGHTS = [0, 0];
let crouchW = 0;
let proneW = 0;
function stanceOf(c: Character): void {
  stanceWeights(c, WEIGHTS);
  crouchW = WEIGHTS[0]!;
  proneW = WEIGHTS[1]!;
}

/** Beyond this far from where it faces, the clip plays backwards and still leans forward. */
const HEAD_BACKWARDS = Math.cos(1.9);
const LOOK = [0, 0, 0];

/**
 * Where the hold carries the head (side, up, forward) into LOOK: a gun held up leans the
 * upper body with the look and bends it over the gun (CH-6c, sim/zone-table.ts →
 * HEAD_LOOK); a knife, empty hands, a med, a sprint or a draw leans it not at all, as our
 * body draws them.
 */
function lookOffset(c: Character): void {
  LOOK[0] = LOOK[1] = LOOK[2] = 0;
  const g = c.gear;
  if (g.hand === 'knife' || !g[g.hand] || c.using || c.sprinting || c.draw > 0) return;
  if (c.mode !== 'ground') return;
  const rows = HEAD_LOOK[g.hand === 'sidearm' ? 'pistol' : 'rifle'];
  const pitches = HEAD_LOOK_PITCHES;
  const aims = HEAD_LOOK_AIMS;
  const n = pitches.length;
  const p = Math.min(pitches[n - 1]!, Math.max(pitches[0]!, c.pitch));
  let i = 0;
  while (i < n - 2 && p > pitches[i + 1]!) i++;
  const t = (p - pitches[i]!) / (pitches[i + 1]! - pitches[i]!);
  const m = aims.length;
  const aim = Math.min(aims[m - 1]!, Math.max(aims[0]!, c.aim));
  let j = 0;
  while (j < m - 2 && aim > aims[j + 1]!) j++;
  const u = (aim - aims[j]!) / (aims[j + 1]! - aims[j]!);
  for (let k = 0; k < 3; k++) {
    const l0 = rows[(j * n + i) * 3 + k]!;
    const l1 = rows[(j * n + i + 1) * 3 + k]!;
    const h0 = rows[((j + 1) * n + i) * 3 + k]!;
    const h1 = rows[((j + 1) * n + i + 1) * 3 + k]!;
    const low = l0 + (l1 - l0) * t;
    LOOK[k] = low + (h0 + (h1 - h0) * t - low) * u;
  }
}

/**
 * How far the head zone sits off its standing place (HIT_CAPSULES), written into out as
 * side, height and forward. From the sim's own movement, stance, hold and look, so it needs no
 * skeleton: our clips' head table (sim/head-table.ts, kept to the clips by a test).
 * Upright, it goes the way the body is going (the hips twist to it), by speed; crouched,
 * it's where the crouch carries it, forward and down, by speed; prone, where the prone
 * pose lays it. Blended by height between them, as the body zones are.
 */
export function headOffset(c: Character, out: number[]): void {
  stanceOf(c);
  const speed = hypot(c.vx, c.vz);
  // Upright: along the way it goes, and down.
  let along = 0;
  let drop = 0;
  const lastUp = OWN_HEAD_MOVING[OWN_HEAD_MOVING.length - 1]!;
  if (speed >= lastUp[0]) {
    along = lastUp[1];
    drop = lastUp[2];
  } else
    for (let i = 1; i < OWN_HEAD_MOVING.length; i++) {
      const p = OWN_HEAD_MOVING[i - 1]!;
      const q = OWN_HEAD_MOVING[i]!;
      if (speed < p[0] || speed >= q[0]) continue;
      const t = (speed - p[0]) / (q[0] - p[0]);
      along = p[1] + (q[1] - p[1]) * t;
      drop = p[2] + (q[2] - p[2]) * t;
    }
  // Crouched: forward, left and down.
  let cf = 0;
  let cl = 0;
  let cd = 0;
  const lastC = OWN_HEAD_CROUCH[OWN_HEAD_CROUCH.length - 1]!;
  if (speed >= lastC[0]) {
    cf = lastC[1];
    cl = lastC[2];
    cd = lastC[3];
  } else
    for (let i = 1; i < OWN_HEAD_CROUCH.length; i++) {
      const p = OWN_HEAD_CROUCH[i - 1]!;
      const q = OWN_HEAD_CROUCH[i]!;
      if (speed < p[0] || speed >= q[0]) continue;
      const t = (speed - p[0]) / (q[0] - p[0]);
      cf = p[1] + (q[1] - p[1]) * t;
      cl = p[2] + (q[2] - p[2]) * t;
      cd = p[3] + (q[3] - p[3]) * t;
    }
  // Right is (cos yaw, −sin yaw) and forward is (−sin yaw, −cos yaw).
  const cy = Math.cos(c.yaw);
  const sy = Math.sin(c.yaw);
  let right = 0;
  let forward = 0;
  if (speed > 1e-6) {
    right = (c.vx * cy - c.vz * sy) / speed;
    forward = (-c.vx * sy - c.vz * cy) / speed;
    if (forward < HEAD_BACKWARDS) {
      right = -right;
      forward = -forward;
    }
  }
  const up = 1 - crouchW;
  lookOffset(c);
  const side = right * along * up - cl * crouchW + LOOK[0]!;
  const height = -drop * up - cd * crouchW + LOOK[1]!;
  const ahead = forward * along * up + cf * crouchW + LOOK[2]!;
  // Prone: the prone pose's, whatever the look.
  out[0] = side + (-OWN_HEAD_PRONE[1] - side) * proneW;
  out[1] = height + (-OWN_HEAD_PRONE[2] - height) * proneW;
  out[2] = ahead + (OWN_HEAD_PRONE[0] - ahead) * proneW;
}
