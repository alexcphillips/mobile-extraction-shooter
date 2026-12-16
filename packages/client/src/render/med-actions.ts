import type { ItemDb, ItemState, MedActionDef, MedActionKind, MedPlace } from '@mes/shared';
import { itemDef } from '@mes/shared';
import * as THREE from 'three';

/*
 * Med actions (CH-6b): what the body does while using a med, a repair kit or fitting a
 * plate, from content/med-actions (shared content/skeleton.ts → medActionSchema).
 * sampleMedAction reads one at a share of its time into a MedFrame; holdMed
 * (skeleton-pose.ts) then holds the gun low in the right hand (CARRY), puts the left hand
 * where the frame says by IK and the item in it. The places and the hand's turn at each live
 * here, in the chest bone's frame (x right, y up, −z forward), so they follow the stance.
 */

/** What the left hand and the item do at one moment of a med action. */
export interface MedFrame {
  /** The left hand goes from one place to the next, blend of the way (eased). */
  from: MedPlace;
  readonly fromOff: THREE.Vector3;
  to: MedPlace;
  readonly toOff: THREE.Vector3;
  blend: number;
  item: ItemState;
}

export function createMedFrame(): MedFrame {
  return {
    from: 'side',
    fromOff: new THREE.Vector3(),
    to: 'side',
    toOff: new THREE.Vector3(),
    blend: 0,
    item: 'hidden',
  };
}

/** A turn from where its three axes go (the rest hand: fingers along −x, palm down). */
function basis(
  x: [number, number, number],
  y: [number, number, number],
  z: [number, number, number],
): THREE.Quaternion {
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...x),
      new THREE.Vector3(...y),
      new THREE.Vector3(...z),
    ),
  );
}

/** Fingers down, palm in towards the body's middle. */
const HANG = basis([0, 1, 0], [-1, 0, 0], [0, 0, 1]);
/** Fingers down, palm back onto what's in front of it. */
const DOWN_IN = basis([0, 1, 0], [0, 0, -1], [-1, 0, 0]);
/** Palm up, fingers to the right: holding something flat out in front. */
const PALM_UP = basis([-1, 0, 0], [0, -1, 0], [0, 0, 1]);
/** Fingers up, palm back: pushing something up the front. */
const PUSH_UP = basis([0, -1, 0], [0, 0, -1], [1, 0, 0]);

/**
 * The left hand at each place: the wrist in the chest's frame, the hand's turn there, which
 * way the elbow points (the IK's pole, character's frame), and whether the hand goes onto
 * the gear there on purpose (into a pouch, onto a plate), so the arm may meet it.
 */
export const MED_PLACE_POSE: Readonly<
  Record<
    MedPlace,
    { wrist: THREE.Vector3; hand: THREE.Quaternion; elbow: THREE.Vector3; onGear?: true }
  >
> = {
  side: {
    wrist: new THREE.Vector3(-0.23, -0.36, -0.06),
    hand: HANG,
    elbow: new THREE.Vector3(-0.5, 0, 1),
  },
  // As the gun actions' pouch (gun-actions.ts → PLACES).
  pouch: {
    wrist: new THREE.Vector3(-0.12, -0.3, -0.2),
    hand: DOWN_IN,
    elbow: new THREE.Vector3(-0.6, 0, 1),
    onGear: true,
  },
  chest: {
    wrist: new THREE.Vector3(-0.08, 0.02, -0.34),
    hand: PALM_UP,
    elbow: new THREE.Vector3(-0.8, -0.8, 0.3),
  },
  belly: {
    wrist: new THREE.Vector3(-0.12, -0.04, -0.38),
    hand: PALM_UP,
    elbow: new THREE.Vector3(-0.8, -0.6, 0.4),
  },
  plate: {
    wrist: new THREE.Vector3(-0.05, -0.12, -0.3),
    hand: PUSH_UP,
    elbow: new THREE.Vector3(-0.8, -0.6, 0.3),
    onGear: true,
  },
};

/**
 * The right hand while the left works: the gun low at the side, muzzle down and a little
 * forward. The gun's grip point in the chest's frame and the gun's turn there; the hand
 * holds it as a held gun's (skeleton-pose.ts → HANDS), so it's the same for every gun.
 */
export const CARRY = {
  grip: new THREE.Vector3(0.2, -0.4, -0.12),
  turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.2, 0.15, 0, 'YXZ')),
  elbow: new THREE.Vector3(0.5, 0, 1),
};

/** The item in the hand: its underside's middle on the palm, this far from the wrist. */
export const ITEM_IN_HAND = new THREE.Vector3(-0.07, -0.035, 0);

/** Eased in and out between keys. */
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Reads a med action at share (0–1) of its time into out. Allocates nothing. */
export function sampleMedAction(a: MedActionDef, share: number, out: MedFrame): void {
  const keys = a.left;
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1]![0] <= share) i++;
  const j = Math.min(i + 1, keys.length - 1);
  const k0 = keys[i]!;
  const k1 = keys[j]!;
  out.from = k0[1];
  out.fromOff.set(k0[2], k0[3], k0[4]);
  out.to = k1[1];
  out.toOff.set(k1[2], k1[3], k1[4]);
  out.blend =
    j === i || k1[0] <= k0[0]
      ? 0
      : ease(Math.min(1, Math.max(0, (share - k0[0]) / (k1[0] - k0[0]))));
  let m = 0;
  while (m + 1 < a.item.length && a.item[m + 1]![0] <= share) m++;
  out.item = a.item[m]![1];
}

/** The kind of med action an item plays, or null if it's no med, repair kit or plate. */
export function medKindOf(items: ItemDb, id: string): MedActionKind | null {
  const def = itemDef(items, id);
  if (def.type === 'med') return def.effect;
  if (def.type === 'repair') return 'repair';
  if (def.type === 'plate') return 'plate';
  return null;
}

/**
 * The med action an item plays: one that names it, else its kind's (the one naming no
 * items). Null if none is made.
 */
export function medActionFor(
  actions: ReadonlyMap<string, MedActionDef>,
  items: ItemDb,
  id: string,
): MedActionDef | null {
  let kindOnly: MedActionDef | null = null;
  const kind = medKindOf(items, id);
  for (const a of actions.values()) {
    if (a.items?.includes(id)) return a;
    if (!a.items && a.kind === kind) kindOnly = a;
  }
  return kindOnly;
}
