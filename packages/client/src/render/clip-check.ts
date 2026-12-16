import {
  createWeapon,
  magazineFed,
  modelShapes,
  type ActionDef,
  type BodyDef,
  type ClipDef,
  type ItemDb,
  type Layer,
  type SkeletonBone,
  hypot,
} from '@mes/shared';
import * as THREE from 'three';
import { TriangleBuilder } from './geometry';
import { createActionFrame, sampleAction } from './gun-actions';
import { gunModel } from './gun-model';
import {
  HAND_TARGETS,
  Pose,
  armsInside,
  compileClip,
  holdGun,
  type GunHold,
  type HeldAction,
  type Skeleton,
} from './skeleton-pose';

/**
 * The clip check (CH-4a): what's wrong with a clip, in numbers, so clips are judged without
 * watching them. `node scripts/anim-check.mjs --clips` prints it for every clip, and
 * clip-check.test.ts holds every clip in content/animations to CLIP_LIMITS.
 */
export interface ClipCheck {
  id: string;
  /**
   * The most a point of a planted foot (one under PLANTED) moves over the ground while it
   * stays down (m), the body carried forward at the clip's speed. Legs layer only.
   */
  slide: number | null;
  /** Where the worst slide ends: the foot, the time (s) and the point (rest pose). */
  slideAt: { bone: string; t: number; point: [number, number, number] } | null;
  /** The deepest a foot goes under the floor (m). Legs layer only. */
  floor: number | null;
  /** The most a bone turns past its limits (degrees, 0 inside), and which bone. */
  limit: number;
  limitBone: string;
  /**
   * The deepest an arm goes into the bare torso (m), for a clip that keys the arms. Arms
   * clips are made for the bare body: worn layers are cleared in code (clearArms).
   */
  arms: number | null;
  /**
   * A loop's seam: the biggest turn of any bone over one sample step across it, over the
   * biggest anywhere else (1 or under is smooth; a jump shows as several).
   */
  seam: number | null;
}

/** What every clip must pass (clip-check.test.ts). */
export const CLIP_LIMITS = { slide: 0.01, floor: 0.005, limit: 0.5, arms: 0.01, seam: 1.5 };

/**
 * Clips with no ground under their feet to slide on, and why: their slide isn't measured.
 */
export const SLIDE_FREE: Readonly<Record<string, string>> = {
  air: 'off the ground: the sim carries the body',
  vault: 'the sim carries the body over the obstacle',
  death: 'a falling body drags its feet',
};

/** A foot point this close to the floor (m) is down. */
export const PLANTED = 0.01;
/** Samples a clip is checked at, per second. */
const RATE = 240;

/** Every bone's body pieces' corners, in the rest pose (the character's frame). */
export function partCorners(body: BodyDef): Map<SkeletonBone, THREE.Vector3[]> {
  const out = new Map<SkeletonBone, THREE.Vector3[]>();
  for (const bone of new Set(body.model.parts.map((p) => p.group as SkeletonBone))) {
    const parts = body.model.parts.filter((p) => p.group === bone);
    const b = new TriangleBuilder(false);
    for (const shape of modelShapes({ ...body.model, parts })) b.shape(shape);
    const g = b.build();
    const p = g.getAttribute('position').array;
    g.dispose();
    const seen = new Set<string>();
    const list: THREE.Vector3[] = [];
    for (let i = 0; i < p.length; i += 3) {
      const key = `${p[i]!.toFixed(4)},${p[i + 1]!.toFixed(4)},${p[i + 2]!.toFixed(4)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(new THREE.Vector3(p[i], p[i + 1], p[i + 2]));
    }
    out.set(bone, list);
  }
  return out;
}

const DEG = 180 / Math.PI;
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

/**
 * The Euler order a joint's limits are read in: its main bend outermost and its twist
 * (about its own length) innermost, so the gimbal lock falls on an axis that never turns
 * far. A thigh or knee bends about x and twists about y, a foot bends about x and rolls
 * about z, a forearm bends about y and twists about x, an upper arm lifts about z and
 * swings about y (its lock pointing straight ahead, not hanging or reaching overhead) and
 * twists about x; the rest read as the clips are written (YXZ), which suits them.
 */
export function jointOrder(bone: string): JointOrder {
  return /thigh|shin/.test(bone)
    ? 'XZY'
    : /foot/.test(bone)
      ? 'XYZ'
      : /forearm/.test(bone)
        ? 'YZX'
        : /upperArm/.test(bone)
          ? 'ZYX'
          : 'YXZ';
}
export type JointOrder = 'XZY' | 'XYZ' | 'YZX' | 'ZYX' | 'YXZ';

const AXIS = { X: 0, Y: 1, Z: 2 } as const;
const ej = new THREE.Euler();

/**
 * How a joint's limits read a bone's local rotation: degrees [x, y, z] in the joint's own
 * order (jointOrder), written the way that sits best inside its limits (an Euler turn reads
 * two ways), and how far that is past them (degrees, 0 inside).
 */
export function jointDegrees(
  qt: THREE.Quaternion,
  limits: { min: readonly number[]; max: readonly number[] } | undefined,
  order: JointOrder,
): { deg: [number, number, number]; past: number } {
  if (order === 'YXZ') return boneDegrees(qt, limits);
  ej.setFromQuaternion(qt, order);
  const a: [number, number, number] = [ej.x * DEG, ej.y * DEG, ej.z * DEG];
  // The same turn the other way: the outer and inner a half turn on, the middle mirrored.
  const [o, m, n] = [...order].map((c) => AXIS[c as 'X' | 'Y' | 'Z']);
  const b: [number, number, number] = [0, 0, 0];
  b[o!] = wrap(a[o!] + 180);
  b[m!] = wrap(180 - a[m!]);
  b[n!] = wrap(a[n!] + 180);
  const past = (d: readonly number[]): number =>
    limits ? Math.max(0, ...d.map((v, k) => Math.max(limits.min[k]! - v, v - limits.max[k]!))) : 0;
  const pa = past(a);
  const pb = past(b);
  return pb < pa ? { deg: b, past: pb } : { deg: a, past: pa };
}

/** The local rotation jointDegrees reads as `deg`. */
export function jointRotation(
  deg: readonly number[],
  order: JointOrder,
  out: THREE.Quaternion,
): THREE.Quaternion {
  return out.setFromEuler(ej.set(deg[0]! / DEG, deg[1]! / DEG, deg[2]! / DEG, order));
}

/**
 * A bone's local rotation as content's degrees [x, y, z] (Euler 'YXZ'), written the way
 * that sits best inside its limits: YXZ keeps x within ±90°, so a knee bent further reads
 * as the same turn with y and z flipped round unless it's written the other way. Also how
 * far that is past the limits (degrees, 0 inside).
 */
export function boneDegrees(
  qt: THREE.Quaternion,
  limits: { min: readonly number[]; max: readonly number[] } | undefined,
): { deg: [number, number, number]; past: number } {
  euler.setFromQuaternion(qt, 'YXZ');
  const a: [number, number, number] = [euler.x * DEG, euler.y * DEG, euler.z * DEG];
  const b: [number, number, number] = [
    wrap((a[0] >= 0 ? 180 : -180) - a[0]),
    wrap(a[1] + 180),
    wrap(a[2] + 180),
  ];
  const past = (d: readonly number[]): number =>
    limits ? Math.max(0, ...d.map((v, k) => Math.max(limits.min[k]! - v, v - limits.max[k]!))) : 0;
  const size = (d: readonly number[]): number =>
    Math.abs(d[0]!) + Math.abs(d[1]!) + Math.abs(d[2]!);
  const pa = past(a);
  const pb = past(b);
  let best =
    pb < pa - 1e-9 || (Math.abs(pb - pa) <= 1e-9 && size(b) < size(a) - 1e-9)
      ? { deg: b, past: pb }
      : { deg: a, past: pa };
  // Near x = ±90° (a knee bent square) y and z trade against each other (gimbal lock):
  // the same turn reads many ways, so search along the trade for the one inside.
  // Near x = ±90° (a knee bent square) y and z trade against each other (gimbal lock):
  // the same turn reads many ways, so search along the trade for the one inside.
  if (best.past > 0 && Math.abs(Math.cos(best.deg[0] / DEG)) < 0.5) {
    const [x, y, z] = best.deg;
    for (const sign of [1, -1])
      for (let d = -180; d <= 180; d += 0.5) {
        const c: [number, number, number] = [x, wrap(y + d), wrap(z + sign * d)];
        const p = past(c);
        if (p >= best.past - 1e-9) continue;
        qs.setFromEuler(euler.set(c[0] / DEG, c[1] / DEG, c[2] / DEG, 'YXZ'));
        if (qs.angleTo(qt) * DEG < 0.3) best = { deg: c, past: p };
      }
  }
  return best;
}
const qs = new THREE.Quaternion();
const q = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const m = new THREE.Matrix4();
const v = new THREE.Vector3();

export function clipCheck(
  def: ClipDef,
  skeleton: Skeleton,
  body: BodyDef,
  over?: ClipDef,
): ClipCheck {
  const clip = compileClip(def, skeleton);
  const upper = over ? compileClip(over, skeleton) : null;
  const pose = new Pose(skeleton);
  const lower = def.layer === 'lower';
  const keyed = [
    ...new Set([...Object.keys(def.keys), ...Object.keys(over?.keys ?? {})]),
  ] as SkeletonBone[];
  const arms = keyed.some((b) => /^(upperArm|forearm)/.test(b));
  const speed = def.speed ?? 0;
  const corners = partCorners(body);
  const steps = Math.max(24, Math.ceil(def.length * RATE));
  const dt = def.length / steps;
  // A loop twice round, so a stance across the seam is seen whole.
  const samples = def.loop ? steps * 2 : steps;
  const limits = new Map(skeleton.def.bones.map((b) => [b.name, b.limits]));

  let floor = 0;
  let slide = 0;
  let slideAt: ClipCheck['slideAt'] = null;
  let limit = 0;
  let limitBone = '';
  let inside = 0;
  /** Per foot corner: where it was set down on the ground, or null while it's up. */
  const down = new Map<THREE.Vector3, THREE.Vector3 | null>();
  const prev = new Float32Array(skeleton.count * 4);
  const turns: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i * dt;
    pose.reset();
    pose.applyClip(clip, t, 1);
    if (upper) pose.applyClip(upper, t, 1);
    pose.update();
    // The whole body stays on or above the floor (a prone body or a fall lies on it).
    if (lower)
      for (const [bone, list] of corners) {
        m.fromArray(pose.skin, skeleton.index[bone] * 16);
        for (const c of list) floor = Math.min(floor, v.copy(c).applyMatrix4(m).y);
      }
    if (lower)
      for (const bone of ['footL', 'footR'] as const) {
        m.fromArray(pose.skin, skeleton.index[bone] * 16);
        for (const c of corners.get(bone) ?? []) {
          v.copy(c).applyMatrix4(m);
          // On the ground: the body has gone −z by speed · t.
          v.z -= speed * t;
          const at = down.get(c);
          if (v.y < PLANTED) {
            if (!at) down.set(c, v.clone());
            else {
              const d = hypot(v.x - at.x, v.z - at.z);
              if (d > slide) {
                slide = d;
                slideAt = { bone, t: t % def.length, point: [c.x, c.y, c.z] };
              }
            }
          } else down.set(c, null);
        }
      }
    for (const bone of keyed) {
      const b = skeleton.index[bone];
      const l = limits.get(bone);
      if (!l) continue;
      const { past } = jointDegrees(q.fromArray(pose.local, b * 4), l, jointOrder(bone));
      if (past > limit) {
        limit = past;
        limitBone = bone;
      }
    }
    if (arms) inside = Math.max(inside, ...armsInside(pose, 'bare'));
    if (i > 0 && i <= steps) {
      let turn = 0;
      for (const bone of keyed) {
        const b = skeleton.index[bone];
        q.fromArray(pose.local, b * 4);
        q2.fromArray(prev, b * 4);
        turn = Math.max(turn, q.angleTo(q2) * DEG);
      }
      turns.push(turn);
    }
    prev.set(pose.local);
  }
  let seam: number | null = null;
  if (def.loop) {
    // The step across the seam is the last of the first time round (t from length − dt to
    // length, which is 0 again).
    const across = turns[turns.length - 1]!;
    const elsewhere = Math.max(...turns.slice(0, -1), 1e-6);
    seam = across / elsewhere;
  }
  return {
    id: def.id,
    slide: lower && !SLIDE_FREE[def.id] ? slide : null,
    slideAt,
    floor: lower ? Math.max(0, -floor) : null,
    limit,
    limitBone,
    arms: arms ? inside : null,
    seam,
  };
}

/**
 * The gun action check (CH-6a): a gun action held on one gun, in numbers. The hands are
 * put on their places by IK, so a hand off its grip, support or magazine is one the arm
 * can't reach there; the magazine changes hands at its places, so a jump is a key that
 * takes it out or puts it in away from the hand.
 */
export interface ActionCheck {
  id: string;
  gun: string;
  layer: Layer;
  /** The furthest the right wrist is from the grip (m), and the left from its place. */
  right: number;
  left: number;
  /** Where the worst left hand is: the share of the action and the place it's going to. */
  leftAt: { share: number; place: string };
  /** The biggest jump of the magazine between two samples where it changes hands (m). */
  jump: number;
}

/** What every action must pass on every gun it plays for (gun-actions.test.ts). */
export const ACTION_LIMITS = { right: 0.01, left: 0.01, jump: 0.01 };

/** Samples an action is checked at. */
const ACTION_SAMPLES = 100;

/**
 * Checks an action on a gun (its default attachments) at the low ready, standing in the
 * rest pose, the worn layer's stand-off and arm clearing as the game holds it.
 */
export function actionCheck(
  action: ActionDef,
  skeleton: Skeleton,
  items: ItemDb,
  gunId: string,
  layer: Layer = 'bare',
): ActionCheck {
  const gun = gunModel(createWeapon(items, gunId), items);
  const pose = new Pose(skeleton);
  const hold: GunHold = { kind: gun.hold, aim: 0, pitch: 0, tilt: 0, kick: 0 };
  const held: HeldAction = { frame: createActionFrame(), gun };
  const { index } = skeleton;
  const out: ActionCheck = {
    id: action.id,
    gun: gunId,
    layer,
    right: 0,
    left: 0,
    leftAt: { share: 0, place: 'support' },
    jump: 0,
  };
  const wrist = new THREE.Vector3();
  const mag = new THREE.Vector3();
  const last = new THREE.Vector3();
  const m = new THREE.Matrix4();
  let lastState = '';
  for (let i = 0; i <= ACTION_SAMPLES; i++) {
    const share = i / ACTION_SAMPLES;
    pose.reset();
    pose.update();
    sampleAction(action, share, 2, held.frame);
    holdGun(pose, hold, gun, layer, held);
    pose.update();
    out.right = Math.max(
      out.right,
      pose.position(index.handR, wrist).distanceTo(HAND_TARGETS.right),
    );
    const left = pose.position(index.handL, wrist).distanceTo(HAND_TARGETS.left);
    if (left > out.left) {
      out.left = left;
      out.leftAt = { share, place: held.frame.blend < 0.5 ? held.frame.from : held.frame.to };
    }
    // The magazine changing hands (in the gun to the hand and back) mustn't jump.
    const state = held.frame.mag;
    if (gun.mag && state !== 'hidden' && state !== 'drop') {
      mag
        .fromArray(gun.magGrip)
        .applyMatrix4(m.fromArray(pose.ownMagazine ? pose.magazine : pose.weapon));
      const changed = (state === 'in') !== (lastState === 'in');
      if (i > 0 && changed && (lastState === 'in' || lastState === 'hand'))
        out.jump = Math.max(out.jump, mag.distanceTo(last));
      last.copy(mag);
    }
    lastState = state;
  }
  return out;
}

/** The guns an action plays for: those of its hold, magazine-fed or not as it needs. */
export function actionGuns(action: ActionDef, items: ItemDb): string[] {
  const guns: string[] = [];
  for (const def of items.values()) {
    if (def.type !== 'weapon' || (def.hold ?? 'rifle') !== action.hold) continue;
    // A check opens any gun; a reload is from magazines or round by round, as it's fed.
    const fed = magazineFed(def);
    if (action.kind === 'loose' ? fed : action.kind !== 'check' && !fed) continue;
    guns.push(def.id);
  }
  return guns.sort();
}
