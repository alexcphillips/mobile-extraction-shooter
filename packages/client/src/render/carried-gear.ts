import {
  modelShapes,
  shapeExtent,
  itemDef,
  type Gear,
  type ItemDb,
  type ModelShape,
  type SkeletonBone,
  type WeaponState,
} from '@mes/shared';
import * as THREE from 'three';
import { TriangleBuilder } from './geometry';
import { gunKey, gunModel, knifeModel } from './gun-model';
import type { WornGear } from './body-model';

/*
 * What a character carries but isn't holding, drawn on the body (the user's call,
 * 2026-12-16): a primary not in hand slung across the back, muzzle up over the left
 * shoulder (a second one crossed the other way), the sidearm in a drop-leg holster on the
 * right thigh, the knife in a sheath on the left hip. Each rides a bone of the body's
 * mesh, so a body is still one draw. Every body in a raid carries them, so each is drawn
 * from its largest shapes only, up to a triangle cap: the silhouette, not the small parts
 * (sights, pins, text) nobody sees on someone's back.
 *
 * Shapes are placed in the rest pose's frame (facing −z, x to the character's right), as
 * the body's own parts are. A gun's own frame has its barrel along −z and its top up +y.
 */

/** Triangles at most for each carried thing (a long gun's own budget is several thousand). */
export const CARRIED_TRIANGLES = { long: 600, pistol: 300, knife: 150 } as const;

/** One carried thing's shapes, in the rest pose, and the bone they ride. */
export interface CarriedPiece {
  shapes: ModelShape[];
  bone: SkeletonBone;
}

/** The back guns' tilt from upright, radians: muzzle up over the left shoulder. */
const SLING_TILT = 0.62;
/** Where a back gun's middle sits: height, and out from the back (over whatever is worn). */
const SLING_Y = 1.17;
/** The bare back's farthest point (the ribs), when nothing is worn over it. */
const BARE_BACK = 0.115;
/** A second back gun sits this much further out, crossing the first. */
const SLING_GAP = 0.045;
/** The holster's middle on the right thigh, and the sheath's on the left hip. */
const HOLSTER = new THREE.Vector3(0.203, 0.69, -0.012);
const SHEATH = new THREE.Vector3(-0.17, 0.93, 0.035);
const HOLSTER_COLOR = 0x34352f;
const SHEATH_COLOR = 0x2b2620;

const m = new THREE.Matrix4();
const s = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const sc = new THREE.Vector3();
const e = new THREE.Euler();

/** The shapes moved by a matrix (rotation and translation only). */
function place(shapes: readonly ModelShape[], at: THREE.Matrix4): ModelShape[] {
  return shapes.map((shape) => {
    e.set(shape.pitch, shape.yaw, shape.roll, 'YXZ');
    s.makeRotationFromEuler(e).setPosition(shape.x, shape.y, shape.z);
    m.multiplyMatrices(at, s).decompose(p, q, sc);
    e.setFromQuaternion(q, 'YXZ');
    return { ...shape, x: p.x, y: p.y, z: p.z, pitch: e.x, yaw: e.y, roll: e.z };
  });
}

/** Triangles a shape draws. */
function triangles(shape: ModelShape): number {
  const b = new TriangleBuilder(false);
  b.shape(shape);
  const g = b.build();
  const n = g.getAttribute('position').count / 3;
  g.dispose();
  return n;
}

/** A shape's size, for ranking: its box's volume, with a floor so thin parts still count. */
function size(shape: ModelShape): number {
  const [x, y, z] = shapeExtent(shape);
  return Math.max(x, 0.004) * Math.max(y, 0.004) * Math.max(z, 0.004);
}

/** The largest shapes, in their own order, up to a triangle cap. */
export function largest(shapes: readonly ModelShape[], cap: number): ModelShape[] {
  const ranked = shapes.map((shape, i) => ({ i, size: size(shape), n: triangles(shape) }));
  ranked.sort((a, b) => b.size - a.size);
  const keep = new Set<number>();
  let used = 0;
  for (const r of ranked) {
    if (used + r.n > cap) continue;
    used += r.n;
    keep.add(r.i);
  }
  return shapes.filter((_, i) => keep.has(i));
}

/** The box round the triangles some shapes draw. */
function bounds(shapes: readonly ModelShape[]): THREE.Box3 {
  const b = new TriangleBuilder(false);
  for (const shape of shapes) b.shape(shape);
  const g = b.build();
  g.computeBoundingBox();
  const box = g.boundingBox!.clone();
  g.dispose();
  return box;
}

/** How far back each worn item reaches (rest pose, +z): worked out once a page. */
const backs = new Map<string, number>();
/** How far back the worn gear reaches, or the bare back. */
function backOf(items: ItemDb, worn: WornGear): number {
  let back = BARE_BACK;
  for (const id of [worn.armor, worn.rig, worn.backpack]) {
    if (!id) continue;
    let z = backs.get(id);
    if (z === undefined) {
      const model = itemDef(items, id).model;
      z = model ? bounds(modelShapes(model)).max.z : BARE_BACK;
      backs.set(id, z);
    }
    back = Math.max(back, z);
  }
  return back;
}

/** Each gun's reduced shapes, by its look: worked out once a page, as every body shares them. */
const reduced = new Map<string, { shapes: ModelShape[]; box: THREE.Box3 }>();
function gunShapes(
  w: WeaponState,
  items: ItemDb,
  cap: number,
): { shapes: ModelShape[]; box: THREE.Box3 } {
  const key = `${gunKey(w)} ${cap}`;
  let r = reduced.get(key);
  if (!r) {
    const shapes = largest(gunModel(w, items).shapes, cap);
    r = { shapes, box: bounds(shapes) };
    reduced.set(key, r);
  }
  return r;
}

/**
 * A frame taking a gun's own frame to the body's: its barrel along `barrel`, its top along
 * `top`, with the gun's point `from` landing on `to`.
 */
function frame(
  barrel: THREE.Vector3,
  top: THREE.Vector3,
  from: THREE.Vector3,
  to: THREE.Vector3,
): THREE.Matrix4 {
  const z = barrel.clone().negate().normalize();
  const y = top.clone().normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  const at = new THREE.Matrix4().makeBasis(x, y, z);
  const moved = from.clone().applyMatrix4(at);
  return at.setPosition(to.clone().sub(moved));
}

/** A box shape in a gun's own frame, round part of it. */
function sleeve(box: THREE.Box3, color: number): ModelShape {
  const c = box.getCenter(new THREE.Vector3());
  const h = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  return {
    kind: 'box',
    x: c.x,
    y: c.y,
    z: c.z,
    hx: h.x,
    hy: h.y,
    hz: h.z,
    yaw: 0,
    pitch: 0,
    roll: 0,
    color,
  } as ModelShape;
}

/** A key that changes whenever what's carried (or where it goes) would. */
export function carriedKey(g: Gear, worn: WornGear): string {
  const held = g.hand;
  const parts: string[] = [];
  for (const slot of ['primary1', 'primary2', 'sidearm'] as const) {
    const w = g[slot];
    if (w && slot !== held) parts.push(`${slot}:${gunKey(w)}`);
  }
  if (g.knife && held !== 'knife') parts.push(`knife:${g.knife.item}`);
  if (parts.length && (worn.armor || worn.rig || worn.backpack))
    parts.push(`over:${worn.armor} ${worn.rig} ${worn.backpack}`);
  return parts.join('|');
}

/** What the character carries and isn't holding, placed on the body. */
export function carriedPieces(g: Gear, worn: WornGear, items: ItemDb): CarriedPiece[] {
  const out: CarriedPiece[] = [];
  const held = g.hand;
  // Primaries not in hand: across the back, over whatever is worn there.
  const slung = (['primary1', 'primary2'] as const).filter((k) => g[k] && k !== held);
  let back = slung.length ? backOf(items, worn) : 0;
  slung.forEach((slot, i) => {
    const { shapes, box } = gunShapes(g[slot]!, items, CARRIED_TRIANGLES.long);
    const half = (box.max.x - box.min.x) / 2;
    // The first muzzle up over the left shoulder; a second crossed over it, up over the right.
    const side = i === 0 ? -1 : 1;
    const barrel = new THREE.Vector3(side * Math.sin(SLING_TILT), Math.cos(SLING_TILT), 0);
    const top = new THREE.Vector3(-side * Math.cos(SLING_TILT), Math.sin(SLING_TILT), 0);
    const to = new THREE.Vector3(0, SLING_Y, back + half + 0.005);
    out.push({
      shapes: place(shapes, frame(barrel, top, box.getCenter(new THREE.Vector3()), to)),
      bone: 'chest',
    });
    back += SLING_GAP;
  });
  // The sidearm: muzzle down in a holster on the right thigh, its grip out the top, rearward.
  if (g.sidearm && held !== 'sidearm') {
    const { shapes, box } = gunShapes(g.sidearm, items, CARRIED_TRIANGLES.pistol);
    const grip = gunModel(g.sidearm, items).grip;
    // The holster covers the slide and the trigger guard, from the muzzle back to the grip.
    const cover = new THREE.Box3(
      new THREE.Vector3(box.min.x - 0.007, grip[1] + 0.02, box.min.z - 0.008),
      new THREE.Vector3(box.max.x + 0.007, box.max.y + 0.006, grip[2] - 0.004),
    );
    const at = frame(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, -1),
      cover.getCenter(new THREE.Vector3()),
      HOLSTER,
    );
    out.push({ shapes: place([...shapes, sleeve(cover, HOLSTER_COLOR)], at), bone: 'thighR' });
  }
  // The knife: blade down in a sheath on the left hip, its handle out the top.
  if (g.knife && held !== 'knife') {
    const k = knifeModel(items, g.knife.item);
    const shapes = largest(k.shapes, CARRIED_TRIANGLES.knife);
    const box = bounds(shapes);
    const cover = new THREE.Box3(
      new THREE.Vector3(box.min.x - 0.008, box.min.y - 0.006, box.min.z - 0.006),
      new THREE.Vector3(box.max.x + 0.008, box.max.y + 0.006, k.grip[2] - 0.02),
    );
    const at = frame(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, -1),
      cover.getCenter(new THREE.Vector3()),
      SHEATH,
    );
    out.push({ shapes: place([...shapes, sleeve(cover, SHEATH_COLOR)], at), bone: 'hips' });
  }
  return out;
}
