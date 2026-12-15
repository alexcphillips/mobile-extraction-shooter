import {
  CHEST,
  HEAD,
  LEFT_ARM,
  LEFT_LEG,
  RIGHT_ARM,
  RIGHT_LEG,
  STOMACH,
  fromFront,
  type Zone,
} from './health';
import { MOVEMENT } from './movement';
import type { Character, EntityId, SimState } from './state';

/**
 * Hit zones are capsules in a fixed layout around the character's position, turned by its
 * yaw and squashed by crouching. They live in the simulation, not on the animated
 * skeleton, so a co-op server with no renderer gets the same hits (decided in session 6).
 * The drawn body (session 8b) is posed to match. A zone can have more than one capsule.
 */
export interface HitCapsule {
  zone: Zone;
  /** Ends of the capsule's axis for a standing character, in meters: side (+ is the
   * character's right), height above the feet, and forward. */
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  radius: number;
}

/**
 * Fitted to our own skeleton (CH-1, 2026-11-13; content/characters/skeleton.json), which a
 * client test checks them against. The head is centered over the neck, a little forward
 * (the skeleton's headVolume is this capsule). The chest is two capsules side by side, so
 * it's wider than deep like a torso: the thorax (GZ-3), from the shoulders (1.43 m) down,
 * and the stomach two more under it to the hips; where they meet, whichever surface a ray
 * reaches first. Legs hang under the hip joints. The arms depend on the hold (ARM_CAPSULES).
 * CH-3b (2026-11-13): the hips came down 6 cm (shorter legs, longer pelvis), so the
 * stomach reaches 6 cm lower and the legs stop 6 cm lower.
 */
const BODY_CAPSULES: readonly HitCapsule[] = [
  { zone: HEAD, a: [0, 1.58, 0.035], b: [0, 1.655, 0.035], radius: 0.125 },
  { zone: CHEST, a: [-0.06, 1.17, 0], b: [-0.06, 1.36, 0], radius: 0.125 },
  { zone: CHEST, a: [0.06, 1.17, 0], b: [0.06, 1.36, 0], radius: 0.125 },
  { zone: STOMACH, a: [-0.06, 0.92, 0], b: [-0.06, 1.05, 0], radius: 0.12 },
  { zone: STOMACH, a: [0.06, 0.92, 0], b: [0.06, 1.05, 0], radius: 0.12 },
  { zone: LEFT_LEG, a: [-0.1, 0.1, 0], b: [-0.1, 0.8, 0], radius: 0.1 },
  { zone: RIGHT_LEG, a: [0.1, 0.1, 0], b: [0.1, 0.8, 0], radius: 0.1 },
];

/**
 * What a character wears on its torso, which the arms keep clear of (CH-3c, 2026-11-13): a
 * rig (over armor or not), body armor, or nothing. From the slots alone, so a raycast needs
 * no item data; every armor and rig model is kept inside its layer's room (client
 * render/skeleton-pose.ts → LAYER_BULK, checked by a test), so the drawn arms and these
 * zones match whatever the item.
 */
export const LAYERS = ['bare', 'armor', 'rig'] as const;
export type Layer = (typeof LAYERS)[number];
export function layerOf(c: Character): Layer {
  if (c.gear.rig) return 'rig';
  return c.gear.bodyArmor ? 'armor' : 'bare';
}

/** How a character holds its hands, which places its arm zones (holdOf). */
export const HOLDS = ['rifle', 'pistol', 'knife', 'none'] as const;
export type Hold = (typeof HOLDS)[number];

/** An arm: upper arm from the shoulder to the elbow, then forearm to the wrist. */
function arm(
  zone: Zone,
  shoulder: readonly [number, number, number],
  elbow: readonly [number, number, number],
  wrist: readonly [number, number, number],
): HitCapsule[] {
  return [
    { zone, a: shoulder, b: elbow, radius: 0.065 },
    { zone, a: elbow, b: wrist, radius: 0.055 },
  ];
}

/**
 * The arms by hold (2026-11-13, the user's call), each the joints of the client's pose for
 * it (render/skeleton-pose.ts), averaged where it has more than one: a rifle at the low
 * ready and aimed (holdGun: sight under the eye, butt in the shoulder, the chest turned 29°
 * so the left shoulder is forward); a pistol the same, pushed out aimed and at the chest
 * low; the knife ready (holdKnife: low by the right hip, the left hand guarding); empty
 * hands hanging (armsDown). A slash, reloads and the rest keep the hold's zones.
 * By layer worn (CH-3c): the client's pose keeps the arms out of the torso and its gear
 * (clearArms), so a rifle's right elbow is out to the side and hanging hands spread wider
 * over armor and a rig. Printed by the client test with FIT_ZONES=1.
 */
export const ARM_CAPSULES: Readonly<Record<Hold, Readonly<Record<Layer, readonly HitCapsule[]>>>> =
  {
    rifle: {
      bare: [
        ...arm(LEFT_ARM, [-0.161, 1.433, 0.101], [-0.051, 1.334, 0.327], [0.07, 1.288, 0.511]),
        ...arm(RIGHT_ARM, [0.176, 1.438, -0.073], [0.309, 1.328, 0.143], [0.09, 1.381, 0.233]),
      ],
      armor: [
        ...arm(LEFT_ARM, [-0.161, 1.433, 0.101], [-0.039, 1.354, 0.33], [0.083, 1.298, 0.515]),
        ...arm(RIGHT_ARM, [0.176, 1.438, -0.073], [0.321, 1.357, 0.144], [0.103, 1.381, 0.256]),
      ],
      rig: [
        ...arm(LEFT_ARM, [-0.161, 1.433, 0.101], [-0.033, 1.359, 0.329], [0.099, 1.312, 0.516]),
        ...arm(RIGHT_ARM, [0.176, 1.438, -0.073], [0.318, 1.396, 0.164], [0.119, 1.381, 0.285]),
      ],
    },
    pistol: {
      bare: [
        ...arm(LEFT_ARM, [-0.19, 1.434, 0.015], [-0.198, 1.306, 0.248], [0.018, 1.323, 0.31]),
        ...arm(RIGHT_ARM, [0.19, 1.434, 0.015], [0.223, 1.277, 0.192], [0.05, 1.384, 0.331]),
      ],
      armor: [
        ...arm(LEFT_ARM, [-0.19, 1.434, 0.015], [-0.186, 1.376, 0.281], [0.018, 1.323, 0.337]),
        ...arm(RIGHT_ARM, [0.19, 1.434, 0.015], [0.247, 1.318, 0.229], [0.05, 1.384, 0.358]),
      ],
      rig: [
        ...arm(LEFT_ARM, [-0.19, 1.434, 0.015], [-0.179, 1.379, 0.282], [0.018, 1.323, 0.37]),
        ...arm(RIGHT_ARM, [0.19, 1.434, 0.015], [0.244, 1.351, 0.259], [0.05, 1.384, 0.391]),
      ],
    },
    knife: {
      bare: [
        ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.261, 1.231, 0.184], [-0.05, 1.3, 0.3]),
        ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.239, 1.161, 0.061], [0.2, 1.1, 0.3]),
      ],
      armor: [
        ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.276, 1.256, 0.202], [-0.05, 1.3, 0.3]),
        ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.283, 1.177, 0.077], [0.2, 1.1, 0.3]),
      ],
      rig: [
        ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.286, 1.284, 0.219], [-0.05, 1.3, 0.3]),
        ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.301, 1.189, 0.089], [0.2, 1.1, 0.3]),
      ],
    },
    none: {
      bare: [
        ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.246, 1.16, -0.048], [-0.262, 0.935, 0.06]),
        ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.246, 1.16, -0.048], [0.262, 0.935, 0.06]),
      ],
      armor: [
        ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.264, 1.164, -0.048], [-0.297, 0.941, 0.06]),
        ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.264, 1.164, -0.048], [0.297, 0.941, 0.06]),
      ],
      rig: [
        ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.292, 1.174, -0.048], [-0.347, 0.955, 0.06]),
        ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.292, 1.174, -0.048], [0.347, 0.955, 0.06]),
      ],
    },
  };

/** Every capsule for each hold and layer: the body's, then the arms'. Made once. */
const BY_HOLD = Object.fromEntries(
  HOLDS.map((hold) => [
    hold,
    Object.fromEntries(LAYERS.map((l) => [l, [...BODY_CAPSULES, ...ARM_CAPSULES[hold][l]]])),
  ]),
) as unknown as Readonly<Record<Hold, Readonly<Record<Layer, readonly HitCapsule[]>>>>;

/** A character's capsules with a rifle and nothing worn. */
export const HIT_CAPSULES: readonly HitCapsule[] = BY_HOLD.rifle.bare;

/** A character's capsules for a hold and what it wears. */
export function hitCapsules(hold: Hold, layer: Layer = 'bare'): readonly HitCapsule[] {
  return BY_HOLD[hold][layer];
}

/**
 * How a character holds its hands, from its hand slot alone (so a raycast needs no item
 * data): the sidearm slot only takes pistols and the primaries never do; an empty slot,
 * or the knife slot with no knife, is empty hands.
 */
export function holdOf(c: Character): Hold {
  const g = c.gear;
  if (g.hand === 'knife') return g.knife ? 'knife' : 'none';
  if (!g[g.hand]) return 'none';
  return g.hand === 'sidearm' ? 'pistol' : 'rifle';
}

/**
 * How the clips carry the head off its standing place, measured from the drawn body and
 * averaged over each clip. Moving, it goes the way the body is going, as the hips twist
 * to it: at each speed in meters per second, this far along and this far down.
 */
const HEAD_MOVING: readonly (readonly [number, number, number])[] = [
  [0.4, 0, 0],
  [1.3, 0.1, 0],
  [3.2, 0.17, 0.065],
  [5.2, 0.35, 0.145],
];
/** Crouched, it goes this far forward, and this far left while still. */
const HEAD_CROUCH_FORWARD = 0.1;
const HEAD_CROUCH_LEFT = 0.17;
/** Crouching still ends at about this speed. */
const HEAD_CROUCH_STILL = 0.9;
/** Beyond this far from where it faces, the clip plays backwards and still leans forward. */
const HEAD_BACKWARDS = Math.cos(1.9);
/** Looking down moves it forward and down, per radian: the spine and neck bend. */
const HEAD_PITCH_FORWARD = 0.17;
const HEAD_PITCH_UP = 0.07;

/**
 * How far the head zone sits off HIT_CAPSULES, written into out as side, height and
 * forward. From the sim's own movement, stance and pitch, so it needs no skeleton.
 */
export function headOffset(c: Character, out: number[]): void {
  const speed = Math.hypot(c.vx, c.vz);
  let along = 0;
  let drop = 0;
  const last = HEAD_MOVING[HEAD_MOVING.length - 1]!;
  if (speed >= last[0]) {
    along = last[1];
    drop = last[2];
  } else {
    for (let i = 1; i < HEAD_MOVING.length; i++) {
      const p = HEAD_MOVING[i - 1]!;
      const q = HEAD_MOVING[i]!;
      if (speed < p[0] || speed >= q[0]) continue;
      const t = (speed - p[0]) / (q[0] - p[0]);
      along = p[1] + (q[1] - p[1]) * t;
      drop = p[2] + (q[2] - p[2]) * t;
    }
  }
  const crouch = Math.max(
    0,
    Math.min(1, (MOVEMENT.standHeight - c.height) / (MOVEMENT.standHeight - MOVEMENT.crouchHeight)),
  );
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
  const moving = along * (1 - crouch);
  const still = 1 - Math.min(1, speed / HEAD_CROUCH_STILL);
  out[0] = right * moving - HEAD_CROUCH_LEFT * crouch * still;
  out[1] = c.pitch * HEAD_PITCH_UP - drop * (1 - crouch);
  out[2] = forward * moving + HEAD_CROUCH_FORWARD * crouch - c.pitch * HEAD_PITCH_FORWARD;
}

/** Every capsule fits in a sphere this wide around the middle of a standing body. */
const BOUND_RADIUS = 1.0;

export interface CharacterHit {
  /** 0 when nothing was hit. */
  id: EntityId;
  zone: Zone;
  distance: number;
  /**
   * A head hit to the face (GZ-3): from within 70° of where the body faces (fromFront) and
   * under the brow, the head capsule's upper end. It shares the head's HP; only armor
   * cares (a visor, or a helmet that covers the face).
   */
  face: boolean;
}

export function createCharacterHit(): CharacterHit {
  return { id: 0, zone: CHEST, distance: Infinity, face: false };
}

// Scratch: capsule ends in world space.
const A = [0, 0, 0];
const B = [0, 0, 0];
const OFF = [0, 0, 0];
const END: [number, number, number] = [0, 0, 0];

/**
 * World-space ends of a capsule on a character, written into a and b. Ends above the hips
 * tip sideways with the lean, as the eye does (bodyPoint), so the legs stay behind cover.
 * The head also moves with the pose (headOffset).
 */
export function capsuleEnds(c: Character, cap: HitCapsule, a: number[], b: number[]): void {
  const squash = c.height / MOVEMENT.standHeight;
  const tilt = (c.lean ?? 0) * MOVEMENT.leanAngle;
  const pivot = c.height * MOVEMENT.leanPivot;
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  if (cap.zone === HEAD) {
    headOffset(c, OFF);
    placeEnd(c, offsetBy(cap.a), squash, pivot, sinTilt, cosTilt, a);
    placeEnd(c, offsetBy(cap.b), squash, pivot, sinTilt, cosTilt, b);
    return;
  }
  placeEnd(c, cap.a, squash, pivot, sinTilt, cosTilt, a);
  placeEnd(c, cap.b, squash, pivot, sinTilt, cosTilt, b);
}

function offsetBy(p: readonly [number, number, number]): [number, number, number] {
  END[0] = p[0] + OFF[0]!;
  END[1] = p[1] + OFF[1]!;
  END[2] = p[2] + OFF[2]!;
  return END;
}

function placeEnd(
  c: Character,
  p: readonly [number, number, number],
  squash: number,
  pivot: number,
  sinTilt: number,
  cosTilt: number,
  out: number[],
): void {
  let side = p[0];
  let h = p[1] * squash;
  if (sinTilt !== 0 && h > pivot) {
    // Turned about the forward axis through the pivot: up tips towards the lean's side.
    const up = h - pivot;
    side = p[0] * cosTilt + up * sinTilt;
    h = pivot - p[0] * sinTilt + up * cosTilt;
  }
  // Right is (cos yaw, −sin yaw) and forward is (−sin yaw, −cos yaw).
  const cy = Math.cos(c.yaw);
  const sy = Math.sin(c.yaw);
  out[0] = c.x + side * cy - p[2] * sy;
  out[1] = c.y + h;
  out[2] = c.z - side * sy - p[2] * cy;
}

/**
 * The nearest living character's hit zone along a ray (d normalized), closer than
 * maxDist, skipping one entity (the shooter). Returns the distance, or Infinity.
 * Characters are few, so it checks each one's bounding sphere rather than keeping a
 * spatial hash of moving things.
 */
export function raycastCharacters(
  state: SimState,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  skip: EntityId,
  hit?: CharacterHit,
): number {
  let best = maxDist;
  let bestId = 0;
  let bestZone: Zone = CHEST;
  let bestChar: Character | null = null;
  let brow = 0;
  for (const c of state.entities) {
    if (c.id === skip || c.health.dead) continue;
    const half = c.height / 2;
    if (raySphere(ox, oy, oz, dx, dy, dz, c.x, c.y + half, c.z, BOUND_RADIUS) >= best) continue;
    for (const cap of BY_HOLD[holdOf(c)][layerOf(c)]) {
      capsuleEnds(c, cap, A, B);
      const t = rayCapsule(ox, oy, oz, dx, dy, dz, A, B, cap.radius);
      if (t < best) {
        best = t;
        bestId = c.id;
        bestZone = cap.zone;
        bestChar = c;
        brow = B[1]!;
      }
    }
  }
  const distance = bestId ? best : Infinity;
  if (hit) {
    hit.id = bestId;
    hit.zone = bestZone;
    hit.distance = distance;
    hit.face =
      bestZone === HEAD && !!bestChar && oy + dy * best < brow && fromFront(bestChar, ox, oz);
  }
  return distance;
}

/** Distance along a ray (d normalized) to a sphere, or Infinity; 0 if the origin is inside. */
function raySphere(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  r: number,
): number {
  const px = ox - cx;
  const py = oy - cy;
  const pz = oz - cz;
  const b = px * dx + py * dy + pz * dz;
  const c = px * px + py * py + pz * pz - r * r;
  if (c <= 0) return 0;
  const h = b * b - c;
  if (h < 0 || b > 0) return Infinity;
  return -b - Math.sqrt(h);
}

/** Distance along a ray (d normalized) to a capsule from a to b, or Infinity. */
export function rayCapsule(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  a: readonly number[],
  b: readonly number[],
  r: number,
): number {
  const bax = b[0]! - a[0]!;
  const bay = b[1]! - a[1]!;
  const baz = b[2]! - a[2]!;
  const oax = ox - a[0]!;
  const oay = oy - a[1]!;
  const oaz = oz - a[2]!;
  const baba = bax * bax + bay * bay + baz * baz;
  const bard = bax * dx + bay * dy + baz * dz;
  const baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = dx * oax + dy * oay + dz * oaz;
  const oaoa = oax * oax + oay * oay + oaz * oaz;
  // The side: the infinite cylinder around the axis, kept if it's between the ends.
  const qa = baba - bard * bard;
  if (qa > 1e-12) {
    const qb = baba * rdoa - baoa * bard;
    const qc = baba * oaoa - baoa * baoa - r * r * baba;
    const h = qb * qb - qa * qc;
    // Missing the cylinder misses the end caps too: they're inside it.
    if (h < 0) return Infinity;
    const t = (-qb - Math.sqrt(h)) / qa;
    const y = baoa + t * bard;
    if (y > 0 && y < baba) return t >= 0 ? t : Infinity;
  }
  // The ends: spheres at a and b.
  return Math.min(
    raySphere(ox, oy, oz, dx, dy, dz, a[0]!, a[1]!, a[2]!, r),
    raySphere(ox, oy, oz, dx, dy, dz, b[0]!, b[1]!, b[2]!, r),
  );
}
