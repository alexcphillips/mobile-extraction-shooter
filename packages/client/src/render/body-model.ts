import {
  OUTFIT_SLOTS,
  itemDef,
  modelShapes,
  outfitSlotOf,
  platingShapes,
  type BodyBone,
  type BodyDef,
  type ItemDb,
  type Outfit,
  type OutfitSlot,
  type ModelPart,
  type ModelShape,
  type SkeletonBone,
} from '@mes/shared';
import * as THREE from 'three';
import { facetPiece, shadeBody } from './body-shade';
import { characterMaterial } from './character';
import { TriangleBuilder } from './geometry';
import type { Pose, Skeleton } from './skeleton-pose';

/*
 * Our own body (CH-2): content/characters/body.json drawn as ONE skinned mesh per look,
 * every vertex on one bone with weight 1 (rigid pieces, no bending), with the outfit's
 * plating and worn gear in the same mesh, so a character is one draw call. Posed by a
 * Pose (render/skeleton-pose.ts). Behind ?body=own until CH-5.
 */

/** Plating's body bones (the pack's names, BODY_BONES) on our skeleton. */
export const PLATING_TO_SKELETON: Readonly<Record<BodyBone, SkeletonBone>> = {
  hips: 'hips',
  belly: 'spine',
  chest: 'chest',
  upperChest: 'chest',
  neck: 'neck',
  head: 'head',
  clavicleL: 'clavicleL',
  clavicleR: 'clavicleR',
  upperArmL: 'upperArmL',
  upperArmR: 'upperArmR',
  forearmL: 'forearmL',
  forearmR: 'forearmR',
  handL: 'handL',
  handR: 'handR',
  thighL: 'thighL',
  thighR: 'thighR',
  shinL: 'shinL',
  shinR: 'shinR',
  footL: 'footL',
  footR: 'footR',
  toeL: 'footL',
  toeR: 'footR',
};

/**
 * Worn gear, by item id (null for none). The visor is the one fitted to the helmet's
 * mount; it and the headset hang on the helmet's mount bone (CH-3).
 */
export interface WornGear {
  helmet: string | null;
  visor: string | null;
  headset: string | null;
  armor: string | null;
  rig: string | null;
  backpack: string | null;
}
export const NO_WORN: WornGear = {
  helmet: null,
  visor: null,
  headset: null,
  armor: null,
  rig: null,
  backpack: null,
};
const WORN = ['helmet', 'visor', 'headset', 'armor', 'rig', 'backpack'] as const;
/** Worn slots whose gear is hard (shells, lenses, cups): worn edges, CS-2. */
const HARD: ReadonlySet<(typeof WORN)[number]> = new Set(['helmet', 'visor', 'headset']);
/** The skeleton mount each worn slot hangs on. */
export const MOUNT_OF = {
  helmet: 'helmet',
  visor: 'helmet',
  headset: 'helmet',
  armor: 'armor',
  rig: 'rig',
  backpack: 'backpack',
} as const;

/**
 * The bones a worn piece's parts may ride instead of its mount (CH-3f): an armor's or a
 * rig's shoulder pieces, grouped `clavicleL` or `clavicleR`, hang on the collarbone, so
 * they shrug and roll with the shoulder rather than stay on the chest.
 */
const RIDDEN: readonly SkeletonBone[] = ['clavicleL', 'clavicleR'];

/** A worn item's parts split by the bone they ride: its mount's (null), or a collarbone. */
export function wornPieces(model: {
  readonly parts: readonly ModelPart[];
}): { bone: SkeletonBone | null; parts: ModelPart[] }[] {
  const by = new Map<SkeletonBone | null, ModelPart[]>();
  for (const p of model.parts) {
    const bone = RIDDEN.includes(p.group as SkeletonBone) ? (p.group as SkeletonBone) : null;
    if (!by.has(bone)) by.set(bone, []);
    by.get(bone)!.push(p);
  }
  return [...by].map(([bone, parts]) => ({ bone, parts }));
}

const tint = new THREE.Color();
const base = new THREE.Color();

/** Per outfit slot, the color each channel is multiplied by (outfit over the body's own). */
function tints(body: BodyDef, outfit: Outfit): Record<OutfitSlot, [number, number, number]> {
  const out = {} as Record<OutfitSlot, [number, number, number]>;
  for (const slot of OUTFIT_SLOTS) {
    tint.set(outfit[slot]);
    base.set(body.colors[slot]);
    out[slot] = [tint.r / base.r, tint.g / base.g, tint.b / base.b];
  }
  return out;
}

/**
 * A body part's color in an outfit: tinted as bodyGeometry tints it (for the item editor's
 * outfit preview).
 */
export function tintedHex(body: BodyDef, outfit: Outfit, bone: SkeletonBone, hex: string): string {
  const slot = outfitSlotOf(bone);
  tint.set(outfit[slot]);
  base.set(body.colors[slot]);
  const c = new THREE.Color(hex);
  c.r = Math.min(1, (c.r * tint.r) / base.r);
  c.g = Math.min(1, (c.g * tint.g) / base.g);
  c.b = Math.min(1, (c.b * tint.b) / base.b);
  return `#${c.getHexString()}`;
}

/**
 * The geometry for one look: the body tinted to the outfit (its head left out under a
 * helmet that hides it), the outfit's plating, and worn gear on its mount bones. Every
 * vertex carries its bone in skinIndex (weight 1). In the rest pose's frame.
 */
export function bodyGeometry(
  body: BodyDef,
  skeleton: Skeleton,
  outfit: Outfit,
  gear: WornGear,
  items: ItemDb,
  held: readonly ModelShape[] | null = null,
  /** The held gun's fitted magazine: held[from, to), which rides the magazine bone (CH-6a). */
  mag: { from: number; to: number } | null = null,
  /** What's carried but not held (carried-gear.ts), placed in the rest pose on its bone. */
  carried: readonly { shapes: readonly ModelShape[]; bone: SkeletonBone }[] = [],
  /** Draw the body's surface detail too (CS-7): the lobby only, never a raid. */
  detail = false,
  /** A right hand closed round a knife (knife-hold.ts), drawn instead of the open one. */
  fist: { shapes: readonly ModelShape[]; bone: SkeletonBone } | null = null,
): THREE.BufferGeometry {
  const helmet = gear.helmet ? itemDef(items, gear.helmet) : null;
  const hidesHead = helmet?.type === 'armor' && !!helmet.hidesHead;
  const pieces: {
    shapes: ModelShape[];
    bone: number;
    tint?: [number, number, number];
    /** Hard gear: worn, lighter upward faces (CS-2). */
    hard?: boolean;
  }[] = [];
  const tinted = tints(body, outfit);
  const bodyParts =
    detail && body.detail ? [...body.model.parts, ...body.detail.parts] : body.model.parts;
  for (const part of bodyParts) {
    const bone = part.group as SkeletonBone;
    if (hidesHead && bone === 'head') continue;
    if (fist && bone === fist.bone) continue;
    pieces.push({
      shapes: modelShapes({ parts: [part] }),
      bone: skeleton.index[bone],
      tint: tinted[outfitSlotOf(bone)],
    });
  }
  for (const group of platingShapes(outfit.plating))
    pieces.push({ shapes: group.shapes, bone: skeleton.index[PLATING_TO_SKELETON[group.bone]] });
  for (const slot of WORN) {
    const id = gear[slot];
    if (id)
      for (const w of wornPieces(itemDef(items, id).model))
        pieces.push({
          shapes: modelShapes({ parts: w.parts }),
          bone: w.bone ? skeleton.index[w.bone] : skeleton.mounts[MOUNT_OF[slot]],
          hard: HARD.has(slot),
        });
  }
  if (fist) pieces.push({ shapes: [...fist.shapes], bone: skeleton.index[fist.bone] });
  for (const c of carried) pieces.push({ shapes: [...c.shapes], bone: skeleton.index[c.bone] });
  // A gun or knife in the hands rides the weapon bone, after the skeleton's (BodyMesh), so
  // the body and what it holds are one draw.
  // Its magazine rides its own bone, after the weapon's, so a reload can take it out.
  if (held && mag) {
    pieces.push({
      shapes: [...held.slice(0, mag.from), ...held.slice(mag.to)],
      bone: skeleton.count,
      hard: true,
    });
    pieces.push({ shapes: held.slice(mag.from, mag.to), bone: skeleton.count + 1, hard: true });
  } else if (held) pieces.push({ shapes: [...held], bone: skeleton.count, hard: true });

  // A piece that can't be built is left out and named (userData.failed), never the whole
  // body lost with it: a throw here once left an enemy undrawn for the rest of a raid.
  const failed: string[] = [];
  const built: {
    geo: THREE.BufferGeometry;
    bone: number;
    tint: [number, number, number] | undefined;
    hard: boolean;
  }[] = [];
  for (const p of pieces) {
    const b = new TriangleBuilder(false);
    let at: ModelShape | undefined;
    try {
      for (const s of p.shapes) {
        at = s;
        b.shape(s);
      }
    } catch (err) {
      failed.push(`bone ${p.bone}: ${String(err)}: ${JSON.stringify(at)?.slice(0, 300)}`);
      continue;
    }
    built.push({ geo: b.build(), bone: p.bone, tint: p.tint, hard: p.hard === true });
  }
  const count = built.reduce((n, b) => n + b.geo.getAttribute('position').count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  let v = 0;
  let restEnd = 0;
  for (const { geo, bone, tint: k, hard } of built) {
    const n = geo.getAttribute('position').count;
    position.set(geo.getAttribute('position').array, v * 3);
    normal.set(geo.getAttribute('normal').array, v * 3);
    const c = geo.getAttribute('color').array;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++)
        color[(v + i) * 3 + j] = Math.min(1, c[i * 3 + j]! * (k ? k[j]! : 1));
      skinIndex[(v + i) * 4] = bone;
      skinWeight[(v + i) * 4] = 1;
    }
    facetPiece(position, normal, color, v, v + n, hard);
    v += n;
    // What's held (last) is in the gun's own frame, not the rest pose: no baked shading.
    if (bone < skeleton.count) restEnd = v;
    geo.dispose();
  }
  shadeBody(position, normal, color, restEnd);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  if (failed.length) g.userData.failed = failed;
  return g;
}

/**
 * A body drawn from a look's geometry and posed by a Pose: a skinned mesh whose bones are
 * its children, each set to the pose's world matrix (character frame), with the inverse
 * bind the rest position, so the GPU applies the pose's skin matrices.
 */
const inHand = new Map<string, THREE.BufferGeometry | null>();

/**
 * An item's model as the left hand holds it in a med action (CH-6b): on the palm, its
 * underside at the origin. Shared by every body, built once per item; null if the item has no model.
 */
export function itemInHandGeometry(items: ItemDb, id: string): THREE.BufferGeometry | null {
  let g = inHand.get(id);
  if (g !== undefined) return g;
  const model = itemDef(items, id).model;
  if (model) {
    const b = new TriangleBuilder(false);
    for (const shape of modelShapes(model)) b.shape(shape);
    g = b.build();
    // Item models stand any way up, so lay it by its size: its thinnest side against the
    // palm (y), its longest along the fingers (x).
    const size = (): THREE.Vector3 => {
      g!.computeBoundingBox();
      return g!.boundingBox!.getSize(new THREE.Vector3());
    };
    let d = size();
    if (d.z < d.y && d.z <= d.x) g.rotateX(Math.PI / 2);
    else if (d.x < d.y && d.x < d.z) g.rotateZ(Math.PI / 2);
    d = size();
    if (d.z > d.x) g.rotateY(Math.PI / 2);
    // Its underside's middle at the origin, the rest on the palm's side (−y: the rest hand
    // is palm down).
    size();
    const box = g.boundingBox!;
    g.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    g.rotateX(Math.PI);
  } else g = null;
  inHand.set(id, g);
  return g;
}

export class BodyMesh {
  readonly mesh: THREE.SkinnedMesh;
  private readonly bones: THREE.Bone[];
  /** The item in the left hand during a med action (CH-6b): its own draw while shown. */
  private readonly item: THREE.Mesh;

  constructor(geometry: THREE.BufferGeometry, skeleton: Skeleton, material = characterMaterial()) {
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.bones = [];
    const inverses: THREE.Matrix4[] = [];
    for (let i = 0; i < skeleton.count; i++) {
      const bone = new THREE.Bone();
      bone.matrixAutoUpdate = false;
      this.mesh.add(bone);
      this.bones.push(bone);
      const r = skeleton.rest;
      inverses.push(
        new THREE.Matrix4().makeTranslation(-r[i * 3]!, -r[i * 3 + 1]!, -r[i * 3 + 2]!),
      );
    }
    // The weapon bone (bodyGeometry's held gun), last: its matrix is the pose's weapon matrix,
    // the gun's frame, so it binds at the origin.
    const weapon = new THREE.Bone();
    weapon.matrixAutoUpdate = false;
    this.mesh.add(weapon);
    this.bones.push(weapon);
    inverses.push(new THREE.Matrix4());
    // The magazine bone (CH-6a): the held gun's magazine, in the gun's frame as the gun is.
    const magazine = new THREE.Bone();
    magazine.matrixAutoUpdate = false;
    this.mesh.add(magazine);
    this.bones.push(magazine);
    inverses.push(new THREE.Matrix4());
    this.mesh.bind(new THREE.Skeleton(this.bones, inverses), new THREE.Matrix4());
    this.item = new THREE.Mesh(undefined, material);
    this.item.matrixAutoUpdate = false;
    this.item.visible = false;
    this.mesh.add(this.item);
    // Poses move it far from its rest bounds, so cull by a sphere round the whole body.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);
    this.mesh.frustumCulled = true;
  }

  /** Shows a pose (call after the pose's update()). */
  pose(pose: Pose): void {
    const n = this.bones.length - 2;
    for (let i = 0; i < n; i++) {
      const bone = this.bones[i]!;
      bone.matrix.fromArray(pose.world, i * 16);
      bone.matrixWorldNeedsUpdate = true;
    }
    const weapon = this.bones[n]!;
    weapon.matrix.fromArray(pose.weapon);
    weapon.matrixWorldNeedsUpdate = true;
    const magazine = this.bones[n + 1]!;
    magazine.matrix.fromArray(pose.ownMagazine ? pose.magazine : pose.weapon);
    magazine.matrixWorldNeedsUpdate = true;
    this.item.visible = pose.showItem && !!this.itemShown;
    if (this.item.visible) {
      this.item.matrix.fromArray(pose.item);
      this.item.matrixWorldNeedsUpdate = true;
    }
  }

  private itemShown: THREE.BufferGeometry | null = null;

  /** The item a med action shows in the hand (itemInHandGeometry), or null for none. */
  setItem(geometry: THREE.BufferGeometry | null): void {
    if (geometry === this.itemShown) return;
    this.itemShown = geometry;
    if (geometry) this.item.geometry = geometry;
  }
}
