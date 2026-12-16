import type { ActionDef, ActionPlace, MagState, Vec3 } from '@mes/shared';
import * as THREE from 'three';

/*
 * Gun actions (CH-6a): reloads and the magazine check, from content/actions (shared
 * content/skeleton.ts → actionSchema). sampleAction reads one at a share of its time into an
 * ActionFrame; holdGun (skeleton-pose.ts) then moves the gun by it, puts the left hand where
 * it says by IK and places the magazine. The places and the hand's turn at each live here.
 */

/** What the hands and magazine do at one moment of an action. */
export interface ActionFrame {
  /** The gun's move off the hold: meters in the character's frame (x right, y up, +z back). */
  readonly move: THREE.Vector3;
  /** Its turn about the grip, in the gun's frame (radians). */
  readonly turn: THREE.Quaternion;
  /** The left hand goes from one place to the next, blend of the way (eased). */
  from: ActionPlace;
  readonly fromOff: THREE.Vector3;
  to: ActionPlace;
  readonly toOff: THREE.Vector3;
  blend: number;
  mag: MagState;
  /** Seconds since the magazine was let fall (mag 'drop'). */
  dropped: number;
}

export function createActionFrame(): ActionFrame {
  return {
    move: new THREE.Vector3(),
    turn: new THREE.Quaternion(),
    from: 'support',
    fromOff: new THREE.Vector3(),
    to: 'support',
    toOff: new THREE.Vector3(),
    blend: 0,
    mag: 'in',
    dropped: 0,
  };
}

/** The gun's points an action's places are on, in its own frame (render/gun-model.ts). */
export interface ActionGun {
  grip: Vec3;
  support: Vec3;
  well: Vec3;
  magGrip: Vec3;
}

/**
 * The left hand at each place: where the wrist is from the place's point and the hand's
 * turn there (from the rest pose: fingers along −x, palm down), in the place's frame: the
 * gun's for places on the gun, the chest bone's for those on the body. And which way the
 * elbow points there (the IK's pole, character's frame): out of line with the arm, so it
 * doesn't swing over as the hand goes below the shoulder.
 */
const deg = Math.PI / 180;
function basis(x: Vec3, y: Vec3, z: Vec3): THREE.Quaternion {
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...x),
      new THREE.Vector3(...y),
      new THREE.Vector3(...z),
    ),
  );
}
export const PLACES: Readonly<
  Record<
    ActionPlace,
    { wrist: THREE.Vector3; hand: THREE.Quaternion; onGun: boolean; elbow: THREE.Vector3 }
  >
> = {
  // Under the handguard, palm up, fingers along the barrel (skeleton-pose.ts → HANDS).
  support: {
    wrist: new THREE.Vector3(0, -0.03, 0.07),
    hand: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, -Math.PI / 2, 0, 'YXZ')),
    onGun: true,
    elbow: new THREE.Vector3(-0.25, -1, 0.15),
  },
  // Round the magazine from its left: palm in (+x), fingers forward round its front.
  well: {
    wrist: new THREE.Vector3(-0.045, -0.06, 0.06),
    hand: basis([0, 0, 1], [-1, 0, 0], [0, -1, 0]),
    onGun: true,
    elbow: new THREE.Vector3(-0.7, -0.6, 0.6),
  },
  mag: {
    wrist: new THREE.Vector3(-0.045, 0, 0.06),
    hand: basis([0, 0, 1], [-1, 0, 0], [0, -1, 0]),
    onGun: true,
    elbow: new THREE.Vector3(-0.7, -0.6, 0.6),
  },
  // A pouch at the front of the belt on the left, the hand down into it, palm in.
  pouch: {
    wrist: new THREE.Vector3(-0.12, -0.3, -0.2),
    hand: basis([0, 1, 0], [0, 0, -1], [-1, 0, 0]),
    onGun: false,
    elbow: new THREE.Vector3(-0.6, 0, 1),
  },
  // Up in front of the chest, palm up, to look at what's in it.
  chest: {
    wrist: new THREE.Vector3(-0.08, 0.02, -0.34),
    hand: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, Math.PI, 'YXZ')),
    onGun: false,
    elbow: new THREE.Vector3(-0.8, -0.8, 0.3),
  },
};

/** A place's point on the gun, in its frame (the body's places have none: 0). */
export function placePoint(place: ActionPlace, gun: ActionGun, out: THREE.Vector3): THREE.Vector3 {
  switch (place) {
    case 'support':
      return out.fromArray(gun.support);
    case 'well':
      return out.fromArray(gun.well);
    case 'mag':
      return out.fromArray(gun.magGrip);
    default:
      return out.set(0, 0, 0);
  }
}

/** How a magazine falls when let go (m/s²), and how long it's seen falling (s). */
export const DROP = { gravity: 9.8, seen: 0.45 };

/** Eased in and out between keys. */
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

/** The keys either side of share and how far between them (eased): into span. */
const span = { i: 0, j: 0, t: 0 };
function between(keys: readonly (readonly [number, ...unknown[]])[], share: number): void {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1]![0] <= share) i++;
  const j = Math.min(i + 1, keys.length - 1);
  const a = keys[i]![0];
  const b = keys[j]![0];
  span.i = i;
  span.j = j;
  span.t = j === i || b <= a ? 0 : ease(Math.min(1, Math.max(0, (share - a) / (b - a))));
}

const e = new THREE.Euler(0, 0, 0, 'YXZ');
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

/**
 * Reads an action at share (0–1) of its time into out. seconds is the whole action's time,
 * for how far a let-go magazine has fallen. Allocates nothing.
 */
export function sampleAction(a: ActionDef, share: number, seconds: number, out: ActionFrame): void {
  between(a.gun, share);
  const g0 = a.gun[span.i]!;
  const g1 = a.gun[span.j]!;
  const t = span.t;
  out.move.set(
    g0[1] + (g1[1] - g0[1]) * t,
    g0[2] + (g1[2] - g0[2]) * t,
    g0[3] + (g1[3] - g0[3]) * t,
  );
  qa.setFromEuler(e.set(g0[4] * deg, g0[5] * deg, g0[6] * deg));
  qb.setFromEuler(e.set(g1[4] * deg, g1[5] * deg, g1[6] * deg));
  out.turn.slerpQuaternions(qa, qb, t);

  between(a.left, share);
  const l0 = a.left[span.i]!;
  const l1 = a.left[span.j]!;
  out.from = l0[1];
  out.fromOff.set(l0[2], l0[3], l0[4]);
  out.to = l1[1];
  out.toOff.set(l1[2], l1[3], l1[4]);
  out.blend = span.t;

  let m = 0;
  while (m + 1 < a.mag.length && a.mag[m + 1]![0] <= share) m++;
  out.mag = a.mag[m]![1];
  out.dropped = out.mag === 'drop' ? (share - a.mag[m]![0]) * seconds : 0;
}
