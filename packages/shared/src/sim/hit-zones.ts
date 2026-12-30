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
import { headOffset, SKULL, stanceWeights } from './head-offset';
import { unpackInts } from './packed-ints';

export { headOffset, SKULL };
import {
  ACTION_ARMS,
  ACTION_GUNS,
  ARM_GUNS,
  ARM_ROWS,
  ARM_SHOULDERS,
  CROUCH_ARMS,
  HELMET_SHELLS,
  MED_ARMS,
  MED_ITEMS,
  PRONE_ARMS,
  STANCE_BODY,
  STANCE_LINE,
  STANCE_SHOULDERS,
  VISOR_SHELLS,
} from './zone-table';
import { MOVEMENT } from './movement';
import { heldWeapon } from './gear';
import type { WeaponState } from './weapons';
import type { MedUse } from './meds';
import type { Character, EntityId, SimState } from './state';
import type { CollisionWorld } from '../world/collision-world';
import { dcos, dsin, hypot3 } from '../math';

/**
 * Hit zones are capsules in a fixed layout around the character's position, turned by its
 * yaw. They live in the simulation, not on the animated skeleton, so a co-op server with no
 * renderer gets the same hits (decided in session 6). Standing they're fitted to our body's
 * rest pose; crouched and prone each end is where our clips carry it (CH-5c, the user's
 * call: sim/zone-table.ts's STANCE_BODY, posed from crouch-idle and prone-idle), blended by
 * the character's height, so they match the drawn body in every stance rather than being
 * a standing body squashed. A zone can have more than one capsule.
 */
export interface HitCapsule {
  zone: Zone;
  /** Ends of the capsule's axis for a standing character, in meters: side (+ is the
   * character's right), height above the feet, and forward. */
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  radius: number;
  /** The head's own, not the neck: a hit from the front under the brow is the face. */
  face?: true;
  /** A body capsule's row in STANCE_BODY, where the stances carry its ends. */
  posed?: number;
}

/** The stances posed from our clips (CH-5c), and the standing heights on the center line
 * whose posed places STANCE_LINE gives (bodyPoint). */
export const STANCES = ['crouch', 'prone'] as const;
export type Stance = (typeof STANCES)[number];
export const LINE_HEIGHTS: readonly number[] = Array.from({ length: 19 }, (_, i) => i / 10);

/**
 * Fitted to our own skeleton (CH-1, 2026-11-13; content/characters/skeleton.json), which a
 * client test checks them against. The head (CH-3g) is the drawn skull's, within 1.5 cm of
 * it all round (the ears and nose stick out), so a shot that visibly misses it misses; the
 * neck under it counts as the head. A helmet worn adds its shell (HELMET_SHELLS). The AI
 * aims under the head's capsule, the first. The chest is two capsules side by side, so
 * it's wider than deep like a torso: the thorax (GZ-3), from the shoulders (1.43 m) down,
 * and the stomach two more under it to the hips; where they meet, whichever surface a ray
 * reaches first. Legs hang under the hip joints. The arms depend on the hold (ARM_CAPSULES).
 * CH-3b (2026-11-13): the hips came down 6 cm (shorter legs, longer pelvis), so the
 * stomach reaches 6 cm lower and the legs stop 6 cm lower. Each leg is two capsules meeting
 * at the knee (CH-5c), so a bent one is posed as drawn.
 */
export const BODY_CAPSULES: readonly HitCapsule[] = (
  [
    { zone: HEAD, ...SKULL, face: true },
    { zone: HEAD, a: [0, 1.53, 0], b: [0, 1.56, 0], radius: 0.072 },
    { zone: CHEST, a: [-0.06, 1.17, 0], b: [-0.06, 1.36, 0], radius: 0.125 },
    { zone: CHEST, a: [0.06, 1.17, 0], b: [0.06, 1.36, 0], radius: 0.125 },
    { zone: STOMACH, a: [-0.06, 0.92, 0], b: [-0.06, 1.05, 0], radius: 0.12 },
    { zone: STOMACH, a: [0.06, 0.92, 0], b: [0.06, 1.05, 0], radius: 0.12 },
    { zone: LEFT_LEG, a: [-0.1, 0.445, 0], b: [-0.1, 0.8, 0], radius: 0.1 },
    { zone: LEFT_LEG, a: [-0.1, 0.1, 0], b: [-0.1, 0.445, 0], radius: 0.1 },
    { zone: RIGHT_LEG, a: [0.1, 0.445, 0], b: [0.1, 0.8, 0], radius: 0.1 },
    { zone: RIGHT_LEG, a: [0.1, 0.1, 0], b: [0.1, 0.445, 0], radius: 0.1 },
  ] as HitCapsule[]
).map((c, i, all) => {
  // Every capsule but the head's has a row in STANCE_BODY, in order.
  const posed = all.slice(0, i).filter((o) => o.zone !== HEAD).length;
  return c.zone === HEAD ? c : { ...c, posed };
});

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
/** The holds of a gun, whose arms come from the gun's row in sim/zone-table.ts. */
export type ArmGunHold = Extract<Hold, 'rifle' | 'pistol'>;

export const isArm = (zone: Zone): boolean => zone === LEFT_ARM || zone === RIGHT_ARM;

/** An arm: upper arm from the shoulder to the elbow, then forearm to the wrist. */
function arm(
  zone: Zone,
  shoulder: readonly [number, number, number],
  elbow: readonly [number, number, number],
  wrist: readonly [number, number, number],
): HitCapsule[] {
  return [
    { zone, a: shoulder, b: elbow, radius: 0.065 },
    { zone, a: elbow, b: wrist, radius: 0.045 },
  ];
}

/**
 * The arms with a knife or empty hands (2026-11-13, the user's call), each the joints of the
 * client's pose for it (render/skeleton-pose.ts): the knife ready (holdKnife: across the
 * belly, the left hand guarding); empty hands hanging (armsDown). A slash keeps the
 * ready's zones. By layer worn (CH-3c): the client's pose keeps the arms out of the torso
 * and its gear (clearArms), so hanging hands spread wider over armor and a rig. Printed by
 * the client test with FIT_ZONES=1. A gun's arms are its own (ARM_ROWS).
 */
export const ARM_CAPSULES: Readonly<
  Record<'knife' | 'none', Readonly<Record<Layer, readonly HitCapsule[]>>>
> = {
  knife: {
    bare: [
      ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.237, 1.207, 0.162], [-0.05, 1.3, 0.3]),
      ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.237, 1.159, 0.05], [0.14, 1.14, 0.28]),
    ],
    armor: [
      ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.242, 1.211, 0.167], [-0.05, 1.3, 0.3]),
      ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.267, 1.169, 0.067], [0.14, 1.14, 0.28]),
    ],
    rig: [
      ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.277, 1.259, 0.204], [-0.05, 1.3, 0.3]),
      ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.286, 1.18, 0.081], [0.14, 1.14, 0.28]),
    ],
  },
  none: {
    bare: [
      ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.246, 1.16, -0.048], [-0.262, 0.935, 0.06]),
      ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.246, 1.16, -0.048], [0.262, 0.935, 0.06]),
    ],
    armor: [
      ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.255, 1.162, -0.048], [-0.279, 0.938, 0.06]),
      ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.255, 1.162, -0.048], [0.279, 0.938, 0.06]),
    ],
    rig: [
      ...arm(LEFT_ARM, [-0.19, 1.43, 0], [-0.292, 1.174, -0.048], [-0.347, 0.955, 0.06]),
      ...arm(RIGHT_ARM, [0.19, 1.43, 0], [0.292, 1.174, -0.048], [0.347, 0.955, 0.06]),
    ],
  },
};

/**
 * A gun's arms (CH-3g, the user's call): every gun's own, drawn by the client at each of
 * these aims (0 the low ready, 1 aimed) and pitches (radians, + up, to the look's limit)
 * for each layer worn, and blended between them by the character's aim and pitch. Guns
 * differ by where their grip and support sit (a bullpup's hands are 15 cm from a rifle's),
 * and the look moves aimed arms by up to 30 cm, so no shared hold fits. The table is
 * sim/zone-table.ts, written by `node scripts/anim-check.mjs --zones`; a client test fails
 * when it and the drawn arms disagree. A gun missing from it (one just added) borrows
 * DEFAULT_ARMS' until the script is run.
 */
export const ARM_AIMS = [0, 0.5, 1] as const;
export const ARM_PITCHES = [-1.4, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.4] as const;
/** Joints in a row's entry: elbow and wrist, left then right. */
export const ARM_JOINTS = 4;
const DEFAULT_ARMS: Readonly<Record<ArmGunHold, string>> = { rifle: 'akm', pistol: 'm9a3' };

/**
 * Undoes sim/zone-table.ts's packing ([..][pitch] × width, centimeters, each pitch after the
 * first a step from the one before) into meters.
 */
export function unpackArms(packed: readonly number[], width: number): Float32Array {
  const out = new Float32Array(packed.length);
  const run = ARM_PITCHES.length * width;
  for (let i = 0; i < packed.length; i++)
    out[i] = i % run < width ? packed[i]! / 100 : out[i - width]! + packed[i]! / 100;
  return out;
}
const SHOULDERS: Readonly<Record<ArmGunHold, Float32Array>> = {
  rifle: unpackArms(ARM_SHOULDERS.rifle, 6),
  pistol: unpackArms(ARM_SHOULDERS.pistol, 6),
};
const ROWS: ReadonlyMap<string, Float32Array> = new Map(
  Object.entries(ARM_ROWS).map(([id, packed]) => [id, unpackArms(packed, ARM_JOINTS * 3)]),
);

/** Every capsule for each hold and layer without a gun: the body's, then the arms'. */
const BY_HOLD = Object.fromEntries(
  (['knife', 'none'] as const).map((hold) => [
    hold,
    Object.fromEntries(LAYERS.map((l) => [l, [...BODY_CAPSULES, ...ARM_CAPSULES[hold][l]]])),
  ]),
) as unknown as Readonly<Record<'knife' | 'none', Readonly<Record<Layer, readonly HitCapsule[]>>>>;

/** A character's capsules with empty hands and nothing worn. */
export const HIT_CAPSULES: readonly HitCapsule[] = BY_HOLD.none.bare;

/**
 * How a character holds its hands, from its hand slot alone: the sidearm slot only takes
 * pistols and the primaries never do; an empty slot is empty hands.
 */
export function holdOf(c: Character): Hold {
  const g = c.gear;
  if (g.hand === 'knife') return 'knife';
  if (!g[g.hand]) return 'none';
  return g.hand === 'sidearm' ? 'pistol' : 'rifle';
}

// Scratch for a character's capsules: the body's, then its arms' over its joints (shoulder,
// elbow, wrist; left then right), rewritten for each character.
const GUN_JOINTS = Array.from({ length: 6 }, (): [number, number, number] => [0, 0, 0]);
const WITH_GUN: readonly HitCapsule[] = [
  ...BODY_CAPSULES,
  ...arm(LEFT_ARM, GUN_JOINTS[0]!, GUN_JOINTS[1]!, GUN_JOINTS[2]!),
  ...arm(RIGHT_ARM, GUN_JOINTS[3]!, GUN_JOINTS[4]!, GUN_JOINTS[5]!),
];
const JOINTS = new Float64Array(18);

/**
 * A character's capsules as it stands now: its hold, what it wears and, with a gun, the
 * gun's own arms at its aim and pitch, carried with its stance (posedArms). The list is
 * shared scratch, good until the next call. Allocates nothing.
 */
export function characterCapsules(c: Character): readonly HitCapsule[] {
  const hold = holdOf(c);
  const layer = layerOf(c);
  // Using a med, the arms are where its med action puts them (CH-6b), whatever's held.
  if (c.using && medArms(c.using, JOINTS)) {
    posedArms(c, 'none', JOINTS);
    return withJoints();
  }
  if (hold === 'knife' || hold === 'none') {
    const caps = ARM_CAPSULES[hold][layer];
    for (let side = 0; side < 2; side++) {
      const upper = caps[side * 2]!;
      const fore = caps[side * 2 + 1]!;
      for (let k = 0; k < 3; k++) {
        JOINTS[side * 9 + k] = upper.a[k]!;
        JOINTS[side * 9 + 3 + k] = upper.b[k]!;
        JOINTS[side * 9 + 6 + k] = fore.b[k]!;
      }
    }
  } else {
    // In a reload or a magazine check, the arms are where the gun action puts them (CH-6a).
    const w = heldWeapon(c);
    const item = w?.item ?? '';
    const kind = w ? gunAction(w) : null;
    if (!kind || !actionArms(item, hold, layer, kind, actionShare, c.pitch, JOINTS))
      gunArms(item, hold, layer, c.aim, c.pitch, JOINTS);
  }
  posedArms(c, hold, JOINTS);
  return withJoints();
}

/** WITH_GUN with its arms on JOINTS. */
function withJoints(): readonly HitCapsule[] {
  for (let i = 0; i < 6; i++) {
    const joint = GUN_JOINTS[i]!;
    for (let k = 0; k < 3; k++) joint[k] = JOINTS[i * 3 + k]!;
  }
  return WITH_GUN;
}

/** How far the character is into each posed stance (stanceOf): crouched, then prone. */
let crouchW = 0;
let proneW = 0;
/** Sets crouchW and proneW from the character's height (stanceWeights). */
function stanceOf(c: Character): void {
  stanceWeights(c, WEIGHTS);
  crouchW = WEIGHTS[0]!;
  proneW = WEIGHTS[1]!;
}
const WEIGHTS = [0, 0];

/** A point blended into the stances: p standing, the crouched and prone places at
 * table[at..at+2] (stanceOf first). */
function blendInto(
  p: ArrayLike<number>,
  crouch: readonly number[],
  prone: readonly number[],
  at: number,
  out: number[],
): number[] {
  for (let k = 0; k < 3; k++) {
    const mid = p[k]! + (crouch[at + k]! - p[k]!) * crouchW;
    out[k] = mid + (prone[at + k]! - mid) * proneW;
  }
  return out;
}

/**
 * The arm joints (shoulder, elbow, wrist; left then right) carried with the stance, in
 * place. Crouched, a gun's move as its hold is drawn on the crouch (CROUCH_ARMS, by aim);
 * empty hands and a knife's with the shoulders (STANCE_SHOULDERS). Prone, the arms are the
 * clip's (PRONE_ARMS): lying down, the body holds nothing up.
 */
function posedArms(c: Character, hold: Hold, joints: Float64Array): void {
  stanceOf(c);
  if (crouchW === 0) return;
  const gun = hold === 'rifle' || hold === 'pistol' ? CROUCH_ARMS[hold] : null;
  const aim = Math.max(0, Math.min(1, c.aim));
  for (let at = 0; at < 18; at++) {
    const move = gun
      ? gun[at]! + (gun[18 + at]! - gun[at]!) * aim
      : STANCE_SHOULDERS[(at >= 9 ? 3 : 0) + (at % 3)]!;
    const crouched = joints[at]! + move * crouchW;
    joints[at] = crouched + (PRONE_ARMS[at]! - crouched) * proneW;
  }
}

/** Where along a table's samples a value falls: the lower sample, and how far to the next
 * (alongT). */
let alongT = 0;
function along(samples: readonly number[], v: number): number {
  const last = samples.length - 2;
  let i = 0;
  while (i < last && v > samples[i + 1]!) i++;
  alongT = Math.max(0, Math.min(1, (v - samples[i]!) / (samples[i + 1]! - samples[i]!)));
  return i;
}

/**
 * A gun's arm joints at an aim and pitch, for a layer worn, from its row in ARM_ROWS:
 * shoulder, elbow and wrist, left then right (18 numbers, meters, side + right, height,
 * forward), written into out.
 */
export function gunArms(
  gun: string,
  hold: ArmGunHold,
  layer: Layer,
  aim: number,
  pitch: number,
  out: Float64Array,
): void {
  const row = ROWS.get(ARM_GUNS[gun] ?? ARM_GUNS[DEFAULT_ARMS[hold]]!)!;
  const shoulders = SHOULDERS[hold];
  const ai = along(ARM_AIMS, aim);
  const at = alongT;
  const pi = along(ARM_PITCHES, pitch);
  const pt = alongT;
  const nP = ARM_PITCHES.length;
  const per = ARM_JOINTS * 3;
  const base = LAYERS.indexOf(layer) * ARM_AIMS.length * nP;
  for (let k = 0; k < 18; k++) out[k] = 0;
  for (let corner = 0; corner < 4; corner++) {
    const da = corner >> 1;
    const dp = corner & 1;
    const w = (da ? at : 1 - at) * (dp ? pt : 1 - pt);
    if (w === 0) continue;
    const cell = (ai + da) * nP + pi + dp;
    for (let side = 0; side < 2; side++)
      for (let k = 0; k < 3; k++) {
        const at = side * 9 + k;
        const from = (base + cell) * per + side * 6 + k;
        out[at] = out[at]! + shoulders[cell * 6 + side * 3 + k]! * w;
        out[at + 3] = out[at + 3]! + row[from]! * w;
        out[at + 6] = out[at + 6]! + row[from + 3]! * w;
      }
  }
}

/** Every capsule fits in a sphere this wide around the middle of a standing body. */
export const BOUND_RADIUS = 1.1;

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
const END = [0, 0, 0];

/**
 * A capsule's ends in the character's own frame (side + right, height, forward), written
 * into a and b: posed with its stance (STANCE_BODY; a gun's arms come posed from
 * characterCapsules), the head moved with the pose (headOffset), and ends above the hips
 * tipped sideways with the lean, as the eye does (bodyPoint), so the legs stay behind cover.
 */
export function capsuleLocal(c: Character, cap: HitCapsule, a: number[], b: number[]): void {
  const tilt = (c.lean ?? 0) * MOVEMENT.leanAngle;
  const pivot = c.height * MOVEMENT.leanPivot;
  const sinTilt = dsin(tilt);
  const cosTilt = dcos(tilt);
  if (cap.zone === HEAD) {
    headOffset(c, OFF);
    leanEnd(offsetBy(cap.a), pivot, sinTilt, cosTilt, a);
    leanEnd(offsetBy(cap.b), pivot, sinTilt, cosTilt, b);
  } else if (cap.posed !== undefined) {
    stanceOf(c);
    const at = cap.posed * 6;
    leanEnd(
      blendInto(cap.a, STANCE_BODY.crouch, STANCE_BODY.prone, at, END),
      pivot,
      sinTilt,
      cosTilt,
      a,
    );
    leanEnd(
      blendInto(cap.b, STANCE_BODY.crouch, STANCE_BODY.prone, at + 3, END),
      pivot,
      sinTilt,
      cosTilt,
      b,
    );
  } else {
    leanEnd(cap.a, pivot, sinTilt, cosTilt, a);
    leanEnd(cap.b, pivot, sinTilt, cosTilt, b);
  }
}

/** World-space ends of a capsule on a character, written into a and b (capsuleLocal). */
export function capsuleEnds(c: Character, cap: HitCapsule, a: number[], b: number[]): void {
  capsuleLocal(c, cap, a, b);
  toWorld(c, a);
  toWorld(c, b);
}

function offsetBy(p: readonly [number, number, number]): number[] {
  END[0] = p[0] + OFF[0]!;
  END[1] = p[1] + OFF[1]!;
  END[2] = p[2] + OFF[2]!;
  return END;
}

/** A point in the character's frame tipped with the lean, above the pivot. */
function leanEnd(
  p: ArrayLike<number>,
  pivot: number,
  sinTilt: number,
  cosTilt: number,
  out: number[],
): void {
  let side = p[0]!;
  let h = p[1]!;
  const forward = p[2]!;
  if (sinTilt !== 0 && h > pivot) {
    // Turned about the forward axis through the pivot: up tips towards the lean's side.
    const up = h - pivot;
    side = p[0]! * cosTilt + up * sinTilt;
    h = pivot - p[0]! * sinTilt + up * cosTilt;
  }
  out[0] = side;
  out[1] = h;
  out[2] = forward;
}

/** A point in the character's frame taken to the world, in place. */
function toWorld(c: Character, p: number[]): void {
  // Right is (cos yaw, −sin yaw) and forward is (−sin yaw, −cos yaw).
  const cy = dcos(c.yaw);
  const sy = dsin(c.yaw);
  const side = p[0]!;
  const h = p[1]!;
  const forward = p[2]!;
  p[0] = c.x + side * cy - forward * sy;
  p[1] = c.y + h;
  p[2] = c.z - side * sy - forward * cy;
}

/**
 * A point on a character's body for aiming at it or seeing it (the AI's): the point at
 * height h on a standing body's center line (as a share of the character's height), carried
 * into its stance as the zones are (STANCE_LINE: a crouch leans forward, prone lies
 * along the ground), and tipped with the lean. World space.
 */
export function bodyPoint(c: Character, h: number, out: { x: number; y: number; z: number }): void {
  stanceOf(c);
  const H = (h / c.height) * MOVEMENT.standHeight;
  const step = LINE_HEIGHTS[1]!;
  const i = Math.max(0, Math.min(LINE_HEIGHTS.length - 2, Math.floor(H / step)));
  const t = Math.max(0, Math.min(1, (H - LINE_HEIGHTS[i]!) / step));
  LINE[0] = 0;
  LINE[1] = H;
  LINE[2] = 0;
  for (let k = 0; k < 3; k++) {
    const crouch =
      STANCE_LINE.crouch[i * 3 + k]! * (1 - t) + STANCE_LINE.crouch[i * 3 + 3 + k]! * t;
    const prone = STANCE_LINE.prone[i * 3 + k]! * (1 - t) + STANCE_LINE.prone[i * 3 + 3 + k]! * t;
    const mid = LINE[k]! + (crouch - LINE[k]!) * crouchW;
    END[k] = mid + (prone - mid) * proneW;
  }
  const tilt = (c.lean ?? 0) * MOVEMENT.leanAngle;
  leanEnd(END, c.height * MOVEMENT.leanPivot, dsin(tilt), dcos(tilt), LINE);
  toWorld(c, LINE);
  out.x = LINE[0]!;
  out.y = LINE[1]!;
  out.z = LINE[2]!;
}
const LINE = [0, 0, 0];

/**
 * The nearest living character's hit zone along a ray (d normalized), closer than
 * maxDist, skipping one entity (the shooter). Returns the distance, or Infinity.
 * Characters are few, so it checks each one's bounding sphere rather than keeping a
 * spatial hash of moving things. With the world, a zone struck where it's through a wall
 * from its own body doesn't count (throughWall): what hits and cuts pass.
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
  world?: CollisionWorld,
  /** Only this one, but for their arms: what a round through an arm goes on into. */
  behindArms?: EntityId,
): number {
  let best = maxDist;
  let bestId = 0;
  let bestZone: Zone = CHEST;
  let bestChar: Character | null = null;
  let faceable = false;
  let visor = false;
  for (const c of state.entities) {
    if (c.id === skip || c.health.dead) continue;
    if (behindArms !== undefined && c.id !== behindArms) continue;
    const half = c.height / 2;
    if (raySphere(ox, oy, oz, dx, dy, dz, c.x, c.y + half, c.z, BOUND_RADIUS) >= best) continue;
    for (const cap of characterCapsules(c)) {
      if (behindArms !== undefined && isArm(cap.zone)) continue;
      capsuleEnds(c, cap, A, B);
      const t = rayCapsule(ox, oy, oz, dx, dy, dz, A, B, cap.radius);
      if (t < best) {
        if (world && throughWall(world, c, ox + dx * t, oy + dy * t, oz + dz * t)) continue;
        best = t;
        bestId = c.id;
        bestZone = cap.zone;
        bestChar = c;
        faceable = !!cap.face;
        visor = false;
      }
    }
    // A fitted visor's shell (CH-3h) is the face: it stands off the face, so a shot that
    // visibly hits it is a face hit, from any side it's struck.
    const fitted = c.gear.helmet?.fitted;
    const front = fitted ? VISOR_SHELLS[fitted.item] : undefined;
    const tv = front ? rayShell(c, front, ox, oy, oz, dx, dy, dz, front[5]) : Infinity;
    // A helmet's shell is the head too: the helmet's armor takes it, as any head hit. Its
    // outline stands off the helmet in places; where it's struck in the visor's band (its
    // height, in front of its cut) and the visor is struck too, it's the visor's.
    const shell = c.gear.helmet ? HELMET_SHELLS[c.gear.helmet.item] : undefined;
    const th = shell ? rayShell(c, shell, ox, oy, oz, dx, dy, dz) : Infinity;
    const t = Math.min(th, tv);
    if (t < best) {
      best = t;
      bestId = c.id;
      bestZone = HEAD;
      bestChar = c;
      faceable = true;
      visor = tv <= th || (tv < Infinity && inBand(front!, th));
    }
  }
  const distance = bestId ? best : Infinity;
  if (hit) {
    hit.id = bestId;
    hit.zone = bestZone;
    hit.distance = distance;
    hit.face = visor;
    if (!visor && faceable && bestChar) {
      // Under the brow, the top of the skull's capsule's axis, as the head moves.
      capsuleEnds(bestChar, BODY_CAPSULES[0]!, A, B);
      hit.face = oy + dy * best < B[1]! && fromFront(bestChar, ox, oz);
    }
  }
  return distance;
}

/**
 * Whether a point on c's hit zones is through a wall from its own body. The sim moves
 * everyone as one upright column and holds only some of the body out of walls (body-fit.ts):
 * a gun's arms reach past the column, and pressed to a thin wall they come out of its far
 * side, where a shot would reach them before it reached the wall. Such a point is cut off
 * from the column's middle at its own height by something solid (glass and doors too).
 */
function throughWall(
  world: CollisionWorld,
  c: Character,
  x: number,
  y: number,
  z: number,
): boolean {
  const M = MOVEMENT;
  const sx = x - c.x;
  const sz = z - c.z;
  // In the column, which movement keeps clear from the step up.
  if (sx * sx + sz * sz <= M.radius * M.radius) return false;
  const from = Math.max(c.y + Math.min(M.stepUp, c.height), Math.min(c.y + c.height, y));
  const sy = y - from;
  const d = hypot3(sx, sy, sz);
  return world.raycast(c.x, from, c.z, sx / d, sy / d, sz / d, d - THROUGH_SLACK) !== Infinity;
}
/** A zone touching a wall's own side isn't through it. */
const THROUGH_SLACK = 0.01;

// Scratch: a ray in a character's own frame (rayShell).
const LO = [0, 0, 0];
const LD = [0, 0, 0];

/**
 * A point (or, with point false, a direction) taken into a character's own frame (side +
 * right, height, forward), undoing capsuleEnds above the lean's pivot: the yaw and the
 * lean's tilt. Rigid, so a distance along a ray stays as it was.
 */
function toLocal(
  c: Character,
  x: number,
  y: number,
  z: number,
  point: boolean,
  out: number[],
): void {
  const tilt = (c.lean ?? 0) * MOVEMENT.leanAngle;
  const pivot = point ? c.height * MOVEMENT.leanPivot : 0;
  const cy = dcos(c.yaw);
  const sy = dsin(c.yaw);
  const wx = point ? x - c.x : x;
  const wz = point ? z - c.z : z;
  const side = wx * cy - wz * sy;
  const up = (point ? y - c.y : y) - pivot;
  const cos = dcos(tilt);
  const sin = dsin(tilt);
  out[0] = side * cos - up * sin;
  out[1] = side * sin + up * cos + pivot;
  out[2] = -wx * sy - wz * cy;
}

/**
 * Distance along a ray (d normalized) to a helmet's shell on a character (HELMET_SHELLS: an
 * upright elliptic cylinder that moves with the head, headOffset), or Infinity. A visor's
 * (VISOR_SHELLS) is the same, cut off behind `back` forward of the head.
 */
function rayShell(
  c: Character,
  shell: readonly number[],
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  back = -Infinity,
): number {
  toLocal(c, ox, oy, oz, true, LO);
  toLocal(c, dx, dy, dz, false, LD);
  headOffset(c, OFF);
  const forward = shell[0]!;
  const halfWidth = shell[1]!;
  const halfDepth = shell[2]!;
  const rim = shell[3]!;
  const top = shell[4]!;
  // Stretched sideways into a round cylinder, halfDepth across.
  const k = halfDepth / halfWidth;
  const px = (LO[0]! - OFF[0]!) * k;
  const py = LO[1]! - OFF[1]!;
  const pz = LO[2]! - OFF[2]! - forward;
  const qx = LD[0]! * k;
  const qy = LD[1]!;
  const qz = LD[2]!;
  let t0 = 0;
  let t1 = Infinity;
  if (Math.abs(qy) < 1e-12) {
    if (py < rim || py > top) return Infinity;
  } else {
    const a = (rim - py) / qy;
    const b = (top - py) / qy;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  if (back > -Infinity) {
    // In front of the cut: forward (pz + forward) at least back.
    const pb = pz + forward - back;
    if (Math.abs(qz) < 1e-12) {
      if (pb < 0) return Infinity;
    } else if (qz > 0) t0 = Math.max(t0, -pb / qz);
    else t1 = Math.min(t1, -pb / qz);
  }
  const qq = qx * qx + qz * qz;
  const pq = px * qx + pz * qz;
  const pp = px * px + pz * pz - halfDepth * halfDepth;
  if (qq < 1e-12) {
    if (pp > 0) return Infinity;
  } else {
    const h = pq * pq - qq * pp;
    if (h < 0) return Infinity;
    const r = Math.sqrt(h);
    t0 = Math.max(t0, (-pq - r) / qq);
    t1 = Math.min(t1, (-pq + r) / qq);
  }
  return t0 <= t1 ? t0 : Infinity;
}

/**
 * Whether the point t along the ray rayShell last took into a character's frame (LO, LD,
 * OFF) is in a visor's band: between its bottom and top, in front of its cut.
 */
function inBand(visor: readonly number[], t: number): boolean {
  const y = LO[1]! + LD[1]! * t - OFF[1]!;
  const forward = LO[2]! + LD[2]! * t - OFF[2]!;
  return y >= visor[3]! && y <= visor[4]! && forward >= visor[5]!;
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

/**
 * Gun actions' arms (CH-6a): sim/zone-table.ts's ACTION_ARMS has each gun's elbows and
 * wrists at ACTION_SHARES points through each action it plays and at each of ACTION_PITCHES
 * (the client's drawn actions, render/gun-actions.ts), blended between. Sampled, not added to
 * the level ones: on a bullpup the magazine moves against the handguard as the look turns.
 */
export const ACTION_SHARES = 21;
/** Evenly spaced, as the hold keys (content/holds) are: they bend between them (CH-6c). */
export const ACTION_PITCHES = [-1.4, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.4] as const;
export const ACTION_KINDS = ['reload', 'loose', 'check'] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

/** Undoes ACTION_ARMS' packing ([..][share] × width, centimeters, steps) into meters. */
function unpackShares(
  packed: ArrayLike<number>,
  width: number,
  shares: number = ACTION_SHARES,
): Float32Array {
  const out = new Float32Array(packed.length);
  const run = shares * width;
  for (let i = 0; i < packed.length; i++)
    out[i] = i % run < width ? packed[i]! / 100 : out[i - width]! + packed[i]! / 100;
  return out;
}
/**
 * A gun's action rows (by ACTION_GUNS' row id, then kind), each unpacked the first time it's
 * wanted (packed-ints.ts); undefined if the gun has no such action. Keyed in two steps so a
 * look-up in a hit check builds no string.
 */
const actionRowsCache = new Map<string, Map<string, Float32Array | null>>();
function actionRow(id: string, kind: string): Float32Array | undefined {
  let kinds = actionRowsCache.get(id);
  if (!kinds) {
    kinds = new Map();
    actionRowsCache.set(id, kinds);
  }
  let row = kinds.get(kind);
  if (row === undefined) {
    const packed = ACTION_ARMS[id]?.[kind];
    row = packed === undefined ? null : unpackShares(unpackInts(packed), 12);
    kinds.set(kind, row);
  }
  return row ?? undefined;
}

/** How far through its action (0–1) the gun gunAction last named is. */
export let actionShare = 0;

/**
 * The gun action a gun is in, a reload (fast or not) or a magazine check, with how far
 * through in actionShare; null if none. Its time is what it had when it started
 * (WeaponState.actionFull), as the drawn body times it.
 */
export function gunAction(w: WeaponState): ActionKind | null {
  let left: number;
  let kind: ActionKind;
  if (w.reloading > 0) {
    left = w.reloading;
    kind = 'reload';
  } else if (w.checking !== undefined) {
    left = w.checking;
    kind = 'check';
  } else return null;
  const full = Math.max(left, w.actionFull ?? left);
  actionShare = full > 0 ? Math.min(1, Math.max(0, 1 - left / full)) : 0;
  return kind;
}

/**
 * A gun's arm joints through a gun action, as gunArms writes them (18, shoulder, elbow and
 * wrist, left then right): the shoulders the low ready's, the elbows and wrists the action's
 * at share and pitch. False, writing nothing, if the table has none for the gun.
 */
export function actionArms(
  gun: string,
  hold: ArmGunHold,
  layer: Layer,
  kind: ActionKind,
  share: number,
  pitch: number,
  out: Float64Array,
): boolean {
  const id = ACTION_GUNS[gun];
  if (id === undefined || !ACTION_ARMS[id]) return false;
  // A gun loaded round by round has its own reload.
  const table = actionRow(id, kind) ?? (kind === 'reload' ? actionRow(id, 'loose') : undefined);
  if (!table) return false;
  gunArms(gun, hold, layer, 0, pitch, out);
  const x = Math.min(1, Math.max(0, share)) * (ACTION_SHARES - 1);
  const i = Math.min(ACTION_SHARES - 2, Math.floor(x));
  const t = x - i;
  const nP = ACTION_PITCHES.length;
  const first = ACTION_PITCHES[0];
  const last = ACTION_PITCHES[nP - 1]!;
  const y = ((Math.min(last, Math.max(first, pitch)) - first) / (last - first)) * (nP - 1);
  const p = Math.min(nP - 2, Math.floor(y));
  const u = y - p;
  const run = ACTION_SHARES * 12;
  const base = (LAYERS.indexOf(layer) * nP + p) * run + i * 12;
  for (let side = 0; side < 2; side++)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 3; k++) {
        const at = base + side * 6 + j * 3 + k;
        const lo = table[at]! + (table[at + 12]! - table[at]!) * t;
        const hi = table[at + run]! + (table[at + run + 12]! - table[at + run]!) * t;
        out[side * 9 + 3 + j * 3 + k] = lo + (hi - lo) * u;
      }
  return true;
}

/** How many points through each med action MED_ARMS has: its hand moves are quick. */
export const MED_SHARES = 41;
let medRowsCache: Map<string, Float32Array> | null = null;

/**
 * A med use's arm joints (CH-6b), as gunArms writes them (18, shoulder, elbow and wrist,
 * left then right), standing, from sim/zone-table.ts's MED_ARMS: the drawn med action at
 * how far through the use is (MedUse.full, else as if it just started). False, writing
 * nothing, if the item plays none.
 */
export function medArms(u: MedUse, out: Float64Array): boolean {
  medRowsCache ??= new Map(
    Object.entries(MED_ARMS).map(([id, packed]) => [id, unpackShares(packed, 18, MED_SHARES)]),
  );
  const row = medRowsCache.get(MED_ITEMS[u.item] ?? '');
  if (!row) return false;
  const full = Math.max(u.left, u.full ?? u.left);
  const share = full > 0 ? Math.min(1, Math.max(0, 1 - u.left / full)) : 0;
  const x = share * (MED_SHARES - 1);
  const i = Math.min(MED_SHARES - 2, Math.floor(x));
  const t = x - i;
  for (let k = 0; k < 18; k++) {
    const a = row[i * 18 + k]!;
    out[k] = a + (row[(i + 1) * 18 + k]! - a) * t;
  }
  return true;
}
