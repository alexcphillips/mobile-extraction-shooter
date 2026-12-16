import {
  ARM_PITCHES,
  LAYERS,
  createWeapon,
  type ItemDb,
  type Layer,
  type WeaponDef,
} from '@mes/shared';
import * as THREE from 'three';
import { TriangleBuilder } from './geometry';
import { gunModel, type GunModel } from './gun-model';
import {
  Pose,
  armsInside,
  holdGun,
  torsoBoxes,
  torsoDistance,
  type GunHold,
  type Skeleton,
} from './skeleton-pose';

/*
 * The hold check (CH-6c): every gun held at every look, aim and torso layer, measured for
 * how deep each arm still goes into the torso and its gear after the arm solver, and, at the
 * low ready, how deep the gun goes into the layer's room. The hold's keys
 * (content/holds) are tuned against it; hold-check.test.ts holds every gun to its limits.
 */

/** One gun held one way, and how deep it goes in (meters, 0 clear). */
export interface HoldCell {
  gun: string;
  hold: 'rifle' | 'pistol';
  layer: Layer;
  aim: number;
  pitch: number;
  armL: number;
  armR: number;
  /** The gun into the layer's room (at the low ready; 0 aimed, where the butt is meant to sit). */
  gunIn: number;
}

/** The looks checked: the zone table's pitches and the halves between them. */
export const HOLD_PITCHES: readonly number[] = ARM_PITCHES.flatMap((p, i) =>
  i ? [(ARM_PITCHES[i - 1]! + p) / 2, p] : [p],
);
/** The aims checked: the low ready, halfway up and aimed. */
export const HOLD_AIMS = [0, 0.5, 1] as const;

const corners = new Map<string, Float32Array>();
/**
 * A gun model's corners (its triangles' points) ahead of its grip, in its own frame: the
 * stock behind the grip sits in the shoulder pocket, which is in the room on purpose.
 */
function gunPoints(id: string, gun: GunModel): Float32Array {
  let p = corners.get(id);
  if (!p) {
    const b = new TriangleBuilder(false);
    for (const s of gun.shapes) b.shape(s);
    const g = b.build();
    const all = g.getAttribute('position').array;
    const ahead: number[] = [];
    for (let i = 0; i < all.length; i += 3)
      if (all[i + 2]! < gun.grip[2] - 0.02) ahead.push(all[i]!, all[i + 1]!, all[i + 2]!);
    p = Float32Array.from(ahead);
    g.dispose();
    corners.set(id, p);
  }
  return p;
}

const v = new THREE.Vector3();
const m = new THREE.Matrix4();
const chestInv = new THREE.Matrix4();

/** How deep the gun goes into a layer's room (its torso boxes), chest frame. */
function gunDepth(pose: Pose, points: Float32Array, layer: Layer): number {
  const boxes = torsoBoxes(layer);
  m.fromArray(pose.weapon);
  chestInv.fromArray(pose.world, pose.skeleton.index.chest * 16).invert();
  m.premultiply(chestInv);
  let deepest = 0;
  for (let i = 0; i < points.length; i += 3) {
    v.set(points[i]!, points[i + 1]!, points[i + 2]!).applyMatrix4(m);
    deepest = Math.max(deepest, -torsoDistance(boxes, v.x, v.y, v.z));
  }
  return deepest;
}

/** Every gun (or those named) held every way the check holds them. */
export function holdCheck(skeleton: Skeleton, items: ItemDb, only?: readonly string[]): HoldCell[] {
  const out: HoldCell[] = [];
  const h: GunHold = { kind: 'rifle', aim: 0, pitch: 0, tilt: 0, kick: 0 };
  const guns = [...items.values()]
    .filter((d): d is WeaponDef => d.type === 'weapon')
    .filter((d) => !only || only.includes(d.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const def of guns) {
    const gun = gunModel(createWeapon(items, def.id), items);
    const points = gunPoints(def.id, gun);
    h.kind = gun.hold;
    for (const layer of LAYERS)
      for (const aim of HOLD_AIMS)
        for (const pitch of HOLD_PITCHES) {
          h.aim = aim;
          h.pitch = pitch;
          const pose = new Pose(skeleton);
          pose.update();
          holdGun(pose, h, gun, layer);
          pose.update();
          const [armL, armR] = armsInside(pose, layer);
          const gunIn = aim === 0 ? gunDepth(pose, points, layer) : 0;
          out.push({ gun: def.id, hold: gun.hold, layer, aim, pitch, armL, armR, gunIn });
        }
  }
  return out;
}

/** The deepest of a measure over cells, and where. */
export function deepest(
  cells: readonly HoldCell[],
  of: (c: HoldCell) => number,
): { d: number; at: string } {
  let best = { d: 0, at: '' };
  for (const c of cells) {
    const d = of(c);
    if (d > best.d)
      best = { d, at: `${c.gun} ${c.layer} aim ${c.aim} pitch ${c.pitch.toFixed(3)}` };
  }
  return best;
}
