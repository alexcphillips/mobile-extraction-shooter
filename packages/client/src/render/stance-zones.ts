import {
  BODY_CAPSULES,
  HEAD,
  LINE_HEIGHTS,
  STANCES,
  type ArmGunHold,
  type ClipDef,
  type ItemDb,
  type Stance,
  type WeaponDef,
} from '@mes/shared';
import * as THREE from 'three';
import { Pose, compileClip, type Skeleton } from './skeleton-pose';
import { armJoints } from './zone-table';

/*
 * The sim's crouched and prone zones (CH-5c), posed from our clips: our crouch leans
 * forward and our prone body lies along the ground, so the standing zones squashed to the
 * stance's height wouldn't match what's drawn. Each standing zone end (sim/hit-zones.ts →
 * BODY_CAPSULES, fitted to the rest pose) is pinned to the bone it lies along in the rest
 * pose and carried with that bone into the stance's clip. Written into sim/zone-table.ts
 * by `node scripts/anim-check.mjs --zones`; skeleton-pose.test.ts fails when it's out of
 * date. A tool, not per frame: allocates freely.
 */

/** The clip each stance is posed from (with its upper clip over it), at its start. */
export const STANCE_CLIPS: Readonly<Record<Stance, string>> = {
  crouch: 'crouch-idle',
  prone: 'prone-idle',
};

/** Bones a zone end can ride, each with the bone its length runs to. */
const SEGMENTS = [
  ['hips', 'spine'],
  ['spine', 'chest'],
  ['chest', 'neck'],
  ['neck', 'head'],
  ['thighL', 'shinL'],
  ['shinL', 'footL'],
  ['thighR', 'shinR'],
  ['shinR', 'footR'],
] as const;
/** A leg's bone and the other side's, for points on the middle line between the legs. */
type Bone = (typeof SEGMENTS)[number][number];
const MIRROR: Readonly<Partial<Record<Bone, Bone>>> = {
  thighL: 'thighR',
  shinL: 'shinR',
  thighR: 'thighL',
  shinR: 'shinL',
};

export interface StanceZones {
  /** Per stance: the body capsules' ends, BODY_CAPSULES' order with the head's left out
   * (it moves with headOffset), a then b, xyz each, meters in the sim's frame. */
  body: Record<Stance, number[]>;
  /** Per stance: where the center line's points at LINE_HEIGHTS (standing) are carried. */
  line: Record<Stance, number[]>;
  /** Crouched: how far each shoulder joint moves (left xyz, then right). */
  shoulders: number[];
  /** Crouched: how far each hold's arm joints move as drawn on the crouch (CROUCH_GUNS),
   * at the low ready then aimed (18 each). */
  crouchArms: Record<ArmGunHold, number[]>;
  /** Prone: the arms as the clip lays them (shoulder, elbow, wrist; left, then right). */
  proneArms: number[];
}

/** The sim's frame (side + right, height, forward) from the model's (forward is −z). */
const sim = (v: THREE.Vector3): number[] => [mm(v.x), mm(v.y), mm(-v.z)];
const mm = (n: number): number => Math.round(n * 1000) / 1000 || 0;

/** The gun whose hold measures each hold's crouched arms (the sim's own default arms). */
export const CROUCH_GUNS: Readonly<Record<ArmGunHold, string>> = { rifle: 'akm', pistol: 'm9a3' };

export function stanceZones(
  skeleton: Skeleton,
  clips: readonly ClipDef[],
  items: ItemDb,
): StanceZones {
  const { index } = skeleton;
  const byId = new Map(clips.map((c) => [c.id, c]));
  const rest = new Pose(skeleton);
  rest.reset();
  rest.update();
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const m = new THREE.Matrix4();

  /** The bone a point (model frame) lies along in the rest pose, by its nearest segment. */
  const nearest = (p: THREE.Vector3): Bone => {
    let best: Bone = 'hips';
    let bestD = Infinity;
    const seg = new THREE.Line3();
    const on = new THREE.Vector3();
    for (const [from, to] of SEGMENTS) {
      seg.set(rest.position(index[from], v), rest.position(index[to], w));
      const d = seg.closestPointToPoint(p, true, on).distanceTo(p);
      if (d < bestD - 1e-9) {
        bestD = d;
        best = from;
      }
    }
    return best;
  };
  /** A rest-pose point carried by a bone into a pose. */
  const carry = (pose: Pose, bone: Bone, p: THREE.Vector3, out: THREE.Vector3) => {
    const b = index[bone];
    out.copy(p).applyMatrix4(m.fromArray(rest.world, b * 16).invert());
    return out.applyMatrix4(m.fromArray(pose.world, b * 16));
  };
  /** A rest-pose point carried into a pose by the bone it lies along; on the middle line
   * between the legs, by both legs, halfway. */
  const place = (pose: Pose, p: THREE.Vector3, middle: boolean): THREE.Vector3 => {
    const bone = nearest(p);
    const out = carry(pose, bone, p, new THREE.Vector3());
    const other = MIRROR[bone];
    if (middle && other) out.add(carry(pose, other, p, new THREE.Vector3())).multiplyScalar(0.5);
    return out;
  };

  const posed = {} as Record<Stance, Pose>;
  for (const stance of STANCES) {
    const id = STANCE_CLIPS[stance];
    const def = byId.get(id);
    if (!def) throw new Error(`stanceZones: no ${id} clip`);
    const over = byId.get(`${id}-upper`);
    const pose = new Pose(skeleton);
    pose.reset();
    pose.applyClip(compileClip(def, skeleton), 0, 1);
    if (over) pose.applyClip(compileClip(over, skeleton), 0, 1);
    pose.update();
    posed[stance] = pose;
  }

  const body = {} as Record<Stance, number[]>;
  const line = {} as Record<Stance, number[]>;
  const p = new THREE.Vector3();
  for (const stance of STANCES) {
    const pose = posed[stance];
    body[stance] = BODY_CAPSULES.filter((c) => c.zone !== HEAD).flatMap((c) =>
      [c.a, c.b].flatMap((e) => sim(place(pose, p.set(e[0], e[1], -e[2]), false))),
    );
    line[stance] = LINE_HEIGHTS.flatMap((h) => sim(place(pose, p.set(0, h, 0), true)));
  }

  const shoulders = [index.upperArmL, index.upperArmR].flatMap((b) => {
    const moved = posed.crouch.position(b, new THREE.Vector3()).sub(rest.position(b, v));
    return sim(moved);
  });
  // A gun's arms: its hold drawn on the crouch against the same hold standing, at pitch 0.
  const crouchDef = byId.get(STANCE_CLIPS.crouch)!;
  const crouchUpper = byId.get(`${STANCE_CLIPS.crouch}-upper`);
  const crouchPose = (pose: Pose): void => {
    pose.reset();
    pose.applyClip(compileClip(crouchDef, skeleton), 0, 1);
    if (crouchUpper) pose.applyClip(compileClip(crouchUpper, skeleton), 0, 1);
  };
  const crouchArms = {} as Record<ArmGunHold, number[]>;
  for (const hold of ['rifle', 'pistol'] as const) {
    const gun = items.get(CROUCH_GUNS[hold]) as WeaponDef | undefined;
    if (!gun) throw new Error(`stanceZones: no ${CROUCH_GUNS[hold]}`);
    crouchArms[hold] = [0, 1].flatMap((aim) => {
      const up = armJoints(skeleton, gun, aim, 0, 'bare');
      const down = armJoints(skeleton, gun, aim, 0, 'bare', crouchPose);
      return down.map((n, i) => mm(n - up[i]!));
    });
  }
  const proneArms = [
    index.upperArmL,
    index.forearmL,
    index.handL,
    index.upperArmR,
    index.forearmR,
    index.handR,
  ].flatMap((b) => sim(posed.prone.position(b, v)));
  return { body, line, shoulders, crouchArms, proneArms };
}
