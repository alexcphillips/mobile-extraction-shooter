import {
  itemDef,
  loftPieces,
  modelShapes,
  platingShapes,
  weaponDef,
  type BodyDef,
  type ItemDb,
  type Outfit,
  type ModelShape,
  type SkeletonBone,
  type Layer,
  hypot3,
  KNIFE_ID,
} from '@mes/shared';
import * as THREE from 'three';
import { TriangleBuilder } from './geometry';
import { KNIFE_MODEL } from './player-models';
import { MOUNT_OF, PLATING_TO_SKELETON, wornPieces } from './body-model';
import {
  ARM_CLEAR,
  Pose,
  SHOULDER_CAP,
  armsDown,
  holdGun,
  holdKnife,
  torsoBoxes,
  torsoDistance,
  type Skeleton,
} from './skeleton-pose';

/*
 * The fit check (CH-3): how well worn gear fits our body, measured in a set of poses.
 * Every model part is a box, wedge, slab or cylinder, all convex, so a part is a solid
 * bounded by its face planes and "inside" is exact. Two measures per worn item and pose:
 *   through: a covered surface (the head under head gear; neck, chest, spine and hips
 *     under torso gear; gear worn under it, UNDER) that sits outside the gear
 *     with gear just under it, so it shows through. Probed inward along the surface's
 *     normal up to PROBE; the depth is how far it pokes out.
 *   into: a limb, the gun, or gear beside it (helmet against the carrier) sunk
 *     inside the gear's solids; the depth is how far in.
 * Surfaces are sampled about every SPACING meters. Allocates freely: a tool, not per frame.
 */

/** Worn slots. */
export const FIT_SLOTS = ['armor', 'rig', 'backpack', 'headset', 'helmet', 'visor'] as const;
export type FitSlot = (typeof FIT_SLOTS)[number];
export type FitKit = Partial<Record<FitSlot, string>>;
type Stack = 'head' | 'torso';
const STACK: Record<FitSlot, Stack> = {
  armor: 'torso',
  rig: 'torso',
  backpack: 'torso',
  headset: 'head',
  helmet: 'head',
  visor: 'head',
};
/**
 * What each is worn over. The visor isn't over the helmet: its brow tucks under the
 * helmet's rim, so the two sit side by side and are checked for sinking into each other.
 */
const UNDER: Record<FitSlot, readonly FitSlot[]> = {
  armor: [],
  rig: ['armor'],
  backpack: ['armor', 'rig'],
  headset: [],
  helmet: ['headset'],
  visor: ['headset'],
};
const COVERS: Record<Stack, readonly SkeletonBone[]> = {
  head: ['head'],
  torso: ['neck', 'clavicleL', 'clavicleR', 'chest', 'spine', 'hips'],
};

/** The test kit built in CH-3 to the look target. */
export const FIT_KIT: FitKit = {
  helmet: 'combat-helmet',
  visor: 'heavy-visor',
  headset: 'tactical-headset',
  armor: 'plate-carrier',
  rig: 'm12-patrol-rig',
};

const SPACING = 0.02;
/** How far under a surface gear still counts as covering it (m): the body, gear under it. */
export const PROBE = 0.05;
const PROBE_GEAR = 0.02;

/** A pose to check: its name, what it holds and how it's set, for what's worn. */
export interface FitPose {
  name: string;
  /** Held in the right hand (weapon matrix): a gun's item id, or KNIFE_ID. */
  holds?: string;
  set: (pose: Pose, items: ItemDb, layer: Layer) => void;
}

/** What a kit wears on its torso, which the arms keep clear of (CH-3c). */
export const kitLayer = (kit: FitKit): Layer => (kit.rig ? 'rig' : kit.armor ? 'armor' : 'bare');

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const ANKLE = new THREE.Vector3();
const rifle =
  (aim: number, pitch = 0, gun = 'akm') =>
  (pose: Pose, items: ItemDb, layer: Layer): void =>
    holdGun(
      pose,
      { kind: 'rifle', aim, pitch, tilt: 0, kick: 0 },
      weaponDef(items, gun).model,
      layer,
    );
const knife =
  (slash = -1) =>
  (pose: Pose, _: ItemDb, layer: Layer): void =>
    holdKnife(pose, KNIFE_MODEL.grip, slash, layer);

/**
 * The test poses until CH-5 brings clips: the code poses (the holds, empty hands), a
 * crouch and the head turned over the shoulder. Angles in radians. Guns hold alike but
 * for where their hands go (CH-3g), so besides the akm: a bullpup (p90: both hands back
 * by the trigger), a compact (uzi: the support hand close in) and a long rifle (awm: the
 * support hand as far out as the arm reaches). A shotgun's hands are within a few
 * centimeters of the akm's.
 */
export const FIT_POSES: readonly FitPose[] = [
  { name: 'T', set: () => {} },
  { name: 'down', set: (p, _, layer) => armsDown(p, layer) },
  { name: 'rLow', holds: 'akm', set: rifle(0) },
  { name: 'rAim', holds: 'akm', set: rifle(1) },
  { name: 'rUp', holds: 'akm', set: rifle(1, 0.6) },
  { name: 'rDown', holds: 'akm', set: rifle(1, -0.6) },
  { name: 'bLow', holds: 'p90', set: rifle(0, 0, 'p90') },
  { name: 'bAim', holds: 'p90', set: rifle(1, 0, 'p90') },
  { name: 'cLow', holds: 'uzi', set: rifle(0, 0, 'uzi') },
  { name: 'lAim', holds: 'awm', set: rifle(1, 0, 'awm') },
  {
    name: 'pAim',
    holds: 'm9a3',
    set: (p, items, layer) =>
      holdGun(
        p,
        { kind: 'pistol', aim: 1, pitch: 0, tilt: 0, kick: 0 },
        weaponDef(items, 'm9a3').model,
        layer,
      ),
  },
  { name: 'knife', holds: KNIFE_ID, set: knife() },
  { name: 'slash', holds: KNIFE_ID, set: knife(0.5) },
  {
    // A deep crouch (2026-11-13, the user's call: lower): knees well forward, shins back,
    // the body leaning in, the hips dropped until the boots are on the ground; aiming.
    name: 'crouch',
    holds: 'akm',
    set: (p, items, layer) => {
      const { index } = p.skeleton;
      for (const [thigh, shin, foot] of [
        [index.thighL, index.shinL, index.footL],
        [index.thighR, index.shinR, index.footR],
      ] as const) {
        p.turnLocal(thigh, X, 1.6);
        p.turnLocal(shin, X, -2.25);
        p.turnLocal(foot, X, 0.65);
      }
      p.turnLocal(index.hips, X, -0.3);
      p.turnLocal(index.spine, X, 0.12);
      p.update();
      const rest = p.skeleton.rest[index.footR * 3 + 1]!;
      p.move[1] = rest - p.position(index.footR, ANKLE).y;
      p.update();
      rifle(1)(p, items, layer);
    },
  },
  {
    // Looking over the left shoulder and up, arms down.
    name: 'turn',
    set: (p, _, layer) => {
      const { index } = p.skeleton;
      p.turnLocal(index.neck, Y, 0.6);
      p.turnLocal(index.head, Y, 0.5);
      p.turnLocal(index.head, X, 0.35);
      p.update();
      armsDown(p, layer);
    },
  },
];

/** Points sampled over surfaces, in the rest frame, with their outward normals. */
interface Samples {
  p: number[];
  n: number[];
  /** The surface each one stands for (m²). */
  area: number[];
  /**
   * How far in it may be probed: to where it leaves its own part or meets another moving
   * with it (gear past those isn't under this surface, the body's own stuff is between).
   */
  reach: number[];
  /** The matrix each one moves by: a bone index, or WEAPON. */
  mat: number[];
  /** What each one is, an index into `labels`. */
  what: number[];
  labels: string[];
}
const WEAPON = -1;

function triangles(shapes: readonly ModelShape[]): {
  pos: ArrayLike<number>;
  nor: ArrayLike<number>;
} {
  const b = new TriangleBuilder(false);
  for (const s of shapes) b.shape(s);
  const g = b.build();
  const out = { pos: g.getAttribute('position').array, nor: g.getAttribute('normal').array };
  g.dispose();
  return out;
}

/**
 * Samples the surfaces of shapes that move together, leaving out what's buried inside
 * another of them (an ear's inner face in the skull), which faces inward and is never seen.
 */
function sample(out: Samples, shapes: readonly ModelShape[], mat: number, label: string): void {
  let what = out.labels.indexOf(label);
  if (what < 0) what = out.labels.push(label) - 1;
  const all = pieces(shapes);
  shapes.forEach((shape, si) => {
    const { pos, nor } = triangles([shape]);
    for (let t = 0; t < pos.length; t += 9) {
      const a = [pos[t]!, pos[t + 1]!, pos[t + 2]!];
      const b = [pos[t + 3]!, pos[t + 4]!, pos[t + 5]!];
      const c = [pos[t + 6]!, pos[t + 7]!, pos[t + 8]!];
      const edge = Math.max(dist(a, b), dist(b, c), dist(c, a));
      const steps = Math.max(1, Math.ceil(edge / SPACING));
      const area =
        new THREE.Vector3(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!)
          .cross(new THREE.Vector3(c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!))
          .length() / 2;
      // The middles of the triangle cut into steps² small ones: never on an edge, where a
      // surface meets the next and a probe would graze it.
      const each = area / (steps * steps);
      for (let i = 0; i < steps; i++)
        for (let j = 0; i + j < steps; j++)
          for (const f of i + j < steps - 1 ? [1 / 3, 2 / 3] : [1 / 3]) {
            const u = (i + f) / steps;
            const v = (j + f) / steps;
            const w = 1 - u - v;
            const x = a[0]! * w + b[0]! * u + c[0]! * v;
            const y = a[1]! * w + b[1]! * u + c[1]! * v;
            const z = a[2]! * w + b[2]! * u + c[2]! * v;
            const inOther = (o: Solid[], oi: number): boolean =>
              oi !== si && o.some((q) => depthIn(q, x, y, z) > -0.001);
            if (all.some(inOther)) continue;
            const [dx, dy, dz] = [-nor[t]!, -nor[t + 1]!, -nor[t + 2]!];
            // Out of its own part: the furthest exit of the pieces it's on (a loft's run on).
            let reach = 0;
            for (const q of all[si]!)
              if (depthIn(q, x, y, z) > -0.001)
                reach = Math.max(reach, exit(q, x, y, z, dx, dy, dz));
            all.forEach((o, oi) => {
              if (oi === si) return;
              for (const q of o) reach = Math.min(reach, entry(q, x, y, z, dx, dy, dz, PROBE));
            });
            out.reach.push(Math.min(reach, PROBE));
            out.p.push(x, y, z);
            out.n.push(nor[t]!, nor[t + 1]!, nor[t + 2]!);
            out.area.push(each);
            out.mat.push(mat);
            out.what.push(what);
          }
    }
  });
}
const dist = (a: number[], b: number[]): number =>
  hypot3(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

/** A convex part: its face planes (n·x ≤ d inside) and a bounding sphere. */
interface Solid {
  planes: number[];
  c: [number, number, number];
  r: number;
}

/** Each shape's convex pieces as solids: a loft's segments each a hull, the rest whole. */
function pieces(shapes: readonly ModelShape[]): Solid[][] {
  return shapes.map((s) =>
    s.kind === 'panel'
      ? [] // No inside to fit.
      : s.kind === 'loft'
        ? loftPieces(s.rings, s.sides).map((points) => solid({ ...s, kind: 'hull', points }))
        : [solid(s)],
  );
}
const solids = (shapes: readonly ModelShape[]): Solid[] => pieces(shapes).flat();

function solid(s: ModelShape): Solid {
  {
    const { pos, nor } = triangles([s]);
    const c: [number, number, number] = [0, 0, 0];
    const count = pos.length / 3;
    for (let i = 0; i < pos.length; i += 3)
      for (let k = 0; k < 3; k++) c[k]! += pos[i + k]! / count;
    let r = 0;
    for (let i = 0; i < pos.length; i += 3)
      r = Math.max(r, hypot3(pos[i]! - c[0], pos[i + 1]! - c[1], pos[i + 2]! - c[2]));
    const planes: number[] = [];
    const seen = new Set<string>();
    for (let t = 0; t < pos.length; t += 9) {
      let nx = nor[t]!;
      let ny = nor[t + 1]!;
      let nz = nor[t + 2]!;
      let d = nx * pos[t]! + ny * pos[t + 1]! + nz * pos[t + 2]!;
      // Face the plane away from the middle, whatever the winding.
      if (nx * c[0] + ny * c[1] + nz * c[2] > d) [nx, ny, nz, d] = [-nx, -ny, -nz, -d];
      const key = [nx, ny, nz, d].map((v) => Math.round(v * 1e4)).join();
      if (seen.has(key)) continue;
      seen.add(key);
      planes.push(nx, ny, nz, d);
    }
    return { planes, c, r };
  }
}

/** How deep p is inside the solid (> 0), or a negative number outside. */
function depthIn(s: Solid, x: number, y: number, z: number): number {
  let depth = Infinity;
  const pl = s.planes;
  for (let i = 0; i < pl.length; i += 4) {
    const gap = pl[i + 3]! - (pl[i]! * x + pl[i + 1]! * y + pl[i + 2]! * z);
    if (gap < depth) depth = gap;
    if (depth < 0) return depth;
  }
  return depth;
}

/** Where a ray from p (inside or on the solid) along d (unit) leaves it. */
function exit(
  s: Solid,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
): number {
  let t1 = Infinity;
  const pl = s.planes;
  for (let i = 0; i < pl.length; i += 4) {
    const df = pl[i]! * dx + pl[i + 1]! * dy + pl[i + 2]! * dz;
    if (df <= 1e-9) continue;
    const t = (pl[i + 3]! - (pl[i]! * x + pl[i + 1]! * y + pl[i + 2]! * z)) / df;
    if (t > 1e-5) t1 = Math.min(t1, t);
  }
  return t1;
}

/** Where a ray from p along d (unit) first enters the solid within len, or Infinity. */
function entry(
  s: Solid,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  len: number,
): number {
  let t0 = 0;
  let t1 = len;
  entered = -1;
  const pl = s.planes;
  for (let i = 0; i < pl.length; i += 4) {
    const f = pl[i]! * x + pl[i + 1]! * y + pl[i + 2]! * z - pl[i + 3]!;
    const df = pl[i]! * dx + pl[i + 1]! * dy + pl[i + 2]! * dz;
    if (Math.abs(df) < 1e-6) {
      // Along the face: running over it isn't entering.
      if (f > -1e-4) return Infinity;
      continue;
    }
    const t = -f / df;
    if (df < 0 && t > t0) [t0, entered] = [t, i];
    else if (df > 0) t1 = Math.min(t1, t);
    if (t0 > t1) return Infinity;
  }
  return t0;
}
/** The plane (its offset in planes) the last entry() went in by. */
let entered = -1;

/** One item's worst fit in one pose (meters), and what did it. */
export interface FitCell {
  through: number;
  throughBy: string;
  /** Where the worst of each is, in the rest pose's frame (the gear's). */
  throughAt: [number, number, number];
  intoAt: [number, number, number];
  into: number;
  intoBy: string;
  /** How much surface is sunk into it (m²), of everything that sinks in. */
  intoArea: number;
}
export interface FitRow {
  /** A worn slot, or 'body' for the bare chest (arms and gun into the torso). */
  slot: FitSlot | 'body';
  item: string;
  cells: FitCell[];
}

/**
 * The fit of every worn item of a kit in every pose: body (with the outfit's plating, if
 * given) and kit as bodyGeometry draws them.
 */
export function fitCheck(
  body: BodyDef,
  skeleton: Skeleton,
  kit: FitKit,
  items: ItemDb,
  poses: readonly FitPose[] = FIT_POSES,
  outfit?: Outfit,
): FitRow[] {
  const helmet = kit.helmet ? itemDef(items, kit.helmet) : null;
  const hidesHead = helmet?.type === 'armor' && !!helmet.hidesHead;
  const { index } = skeleton;

  // Body surfaces (and plating), by bone.
  const bodyS: Samples = { p: [], n: [], area: [], reach: [], mat: [], what: [], labels: [] };
  for (const bone of Object.keys(index) as SkeletonBone[]) {
    if (hidesHead && bone === 'head') continue;
    const parts = body.model.parts.filter((p) => p.group === bone);
    if (parts.length) sample(bodyS, modelShapes({ parts }), index[bone], bone);
  }
  if (outfit)
    for (const g of platingShapes(outfit.plating)) {
      const bone = PLATING_TO_SKELETON[g.bone];
      sample(bodyS, g.shapes, index[bone], bone);
    }
  const boneOf = (label: string): SkeletonBone | null =>
    label in index ? (label as SkeletonBone) : null;

  // Each worn item, split by the bone its parts ride (a carrier's shoulder pieces on the
  // collarbones, CH-3f); the pieces of one item share its row.
  const wornSlots = FIT_SLOTS.filter((s) => kit[s]);
  const worn = wornSlots.flatMap((slot, row) =>
    wornPieces(itemDef(items, kit[slot]!).model).map((piece) => {
      const shapes = modelShapes({ parts: piece.parts });
      const mount = piece.bone ? index[piece.bone] : skeleton.mounts[MOUNT_OF[slot]];
      const s: Samples = { p: [], n: [], area: [], reach: [], mat: [], what: [], labels: [] };
      sample(s, shapes, mount, `${slot}`);
      return { slot, id: kit[slot]!, row: row + 1, mount, solids: solids(shapes), samples: s };
    }),
  );
  // What gear covers, in the rest frame: head gear the head volume's middle, torso gear the
  // upright line through the chest. A face turned away from it is an outside face; one
  // turned toward it is the inside or the opening (the head comes out of a helmet's bottom).
  const hv = skeleton.def.headVolume;
  const headAt = skeleton.index.head * 3;
  const headMiddle = [0, 1, 2].map(
    (k) => skeleton.rest[headAt + k]! + (hv.a[k]! + hv.b[k]!) / 2,
  ) as [number, number, number];
  const outside = (stack: Stack, plane: readonly number[], at: THREE.Vector3): boolean =>
    stack === 'head'
      ? plane[0]! * (at.x - headMiddle[0]) +
          plane[1]! * (at.y - headMiddle[1]) +
          plane[2]! * (at.z - headMiddle[2]) >
        0
      : plane[0]! * at.x + plane[2]! * at.z > 0;
  const held = new Map<string, Samples>();
  for (const p of poses)
    if (p.holds && !held.has(p.holds)) {
      const model = p.holds === KNIFE_ID ? KNIFE_MODEL : itemDef(items, p.holds).model;
      const s: Samples = { p: [], n: [], area: [], reach: [], mat: [], what: [], labels: [] };
      sample(s, modelShapes(model as { parts: [] }), WEAPON, 'gun');
      held.set(p.holds, s);
    }

  // The bare chest too: how far arms and the gun sink into the torso itself, so the gear's
  // numbers can be told from the hold's.
  const chestParts = body.model.parts.filter((p) => p.group === 'chest');
  const chest = { mount: index.chest, solids: solids(modelShapes({ parts: chestParts })) };
  const ARMS = new Set<string>([
    'upperArmL',
    'forearmL',
    'handL',
    'upperArmR',
    'forearmR',
    'handR',
  ]);
  // The top of the upper arm, where it meets the shoulder: rigid pieces overlap there as a
  // shoulder does, and clearArms leaves it (SHOULDER_CAP), so the check does too.
  const shoulderX = Math.abs(skeleton.rest[index.upperArmR * 3]!);
  const elbowX = Math.abs(skeleton.rest[index.forearmR * 3]!);
  const capX = shoulderX + (elbowX - shoulderX) * SHOULDER_CAP;
  const capped = (i: number): boolean =>
    bodyS.labels[bodyS.what[i]!]!.startsWith('upperArm') && Math.abs(bodyS.p[i * 3]!) < capX;

  const rows: FitRow[] = [
    { slot: 'body', item: '(chest)', cells: [] },
    ...wornSlots.map((slot) => ({ slot, item: kit[slot]!, cells: [] })),
  ];
  const pose = new Pose(skeleton);
  const skin = (m: number, out: THREE.Matrix4): THREE.Matrix4 =>
    m === WEAPON ? out.fromArray(pose.weapon) : out.fromArray(pose.skin, m * 16);
  const inv = new THREE.Matrix4();
  const rel: THREE.Matrix4[] = Array.from(
    { length: skeleton.count + 1 },
    () => new THREE.Matrix4(),
  );
  const v = new THREE.Vector3();
  const nv = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const hit = new THREE.Vector3();
  const kv = new THREE.Vector3();

  for (const fp of poses) {
    pose.reset();
    pose.update();
    fp.set(pose, items, kitLayer(kit));
    pose.update();
    const gun = fp.holds ? held.get(fp.holds)! : null;

    const targets = [{ slot: 'body' as const, id: '(chest)', row: 0, ...chest }, ...worn];
    const cells: (FitCell | undefined)[] = [];
    targets.forEach((w) => {
      const stack = w.slot === 'body' ? null : STACK[w.slot];
      // Everything into the gear's own rest frame (its mount's skin matrix undone).
      skin(w.mount, inv).invert();
      for (let m = 0; m < skeleton.count; m++) rel[m]!.multiplyMatrices(inv, skin(m, rel[m]!));
      rel[skeleton.count]!.multiplyMatrices(inv, skin(WEAPON, rel[skeleton.count]!));
      // The item's pieces on other bones (a carrier's straps on the collarbones), with the
      // matrix from this piece's frame to theirs: what's inside them is hidden too.
      const kin = worn
        .filter((o) => o.slot === w.slot && o.mount !== w.mount)
        .map((o) => ({
          solids: o.solids,
          to: skin(o.mount, new THREE.Matrix4())
            .invert()
            .multiply(skin(w.mount, new THREE.Matrix4())),
        }));
      const cell: FitCell = {
        through: 0,
        throughBy: '',
        throughAt: [0, 0, 0],
        into: 0,
        intoBy: '',
        intoArea: 0,
        intoAt: [0, 0, 0],
      };

      const check = (
        s: Samples,
        label: (i: number) => string,
        mode: (i: number) => 'through' | 'into' | null,
        probe = PROBE,
      ): void => {
        for (let i = 0; i < s.mat.length; i++) {
          const how = mode(i);
          if (!how) continue;
          const m = rel[s.mat[i]! === WEAPON ? skeleton.count : s.mat[i]!]!;
          v.set(s.p[i * 3]!, s.p[i * 3 + 1]!, s.p[i * 3 + 2]!).applyMatrix4(m);
          if (how === 'into') {
            let deepest = 0;
            for (const solid of w.solids) {
              if (hypot3(v.x - solid.c[0], v.y - solid.c[1], v.z - solid.c[2]) > solid.r) continue;
              deepest = Math.max(deepest, depthIn(solid, v.x, v.y, v.z));
            }
            if (deepest > 0.002) cell.intoArea += s.area[i]!;
            if (deepest > cell.into) {
              cell.into = deepest;
              cell.intoBy = label(i);
              cell.intoAt = [v.x, v.y, v.z];
            }
            continue;
          }
          nv.set(s.n[i * 3]!, s.n[i * 3 + 1]!, s.n[i * 3 + 2]!).applyMatrix3(nm.setFromMatrix4(m));
          // Inside anything worn on the same mount (the brow up in the helmet's rim, seen
          // from the visor), it's hidden whatever this piece does.
          let hidden = worn.some(
            (o) =>
              o.mount === w.mount &&
              o.solids.some(
                (solid) =>
                  hypot3(v.x - solid.c[0], v.y - solid.c[1], v.z - solid.c[2]) <= solid.r &&
                  depthIn(solid, v.x, v.y, v.z) >= 0,
              ),
          );
          // Under the helmet's shell, seen from outside (the brow in the pocket above a mask's
          // brow bar, behind the shell's front): the shell is open below, so the brow isn't
          // inside it, but the shell stands between it and anyone looking.
          if (!hidden && stack === 'head' && w.slot !== 'helmet' && s === bodyS) {
            kv.set(v.x - headMiddle[0], v.y - headMiddle[1], v.z - headMiddle[2]).normalize();
            hidden = worn.some(
              (o) =>
                o.slot === 'helmet' &&
                o.mount === w.mount &&
                o.solids.some((solid) => entry(solid, v.x, v.y, v.z, kv.x, kv.y, kv.z, 0.2) < 0.2),
            );
          }
          for (const k of kin) {
            if (hidden) break;
            kv.copy(v).applyMatrix4(k.to);
            hidden = k.solids.some(
              (solid) =>
                hypot3(kv.x - solid.c[0], kv.y - solid.c[1], kv.z - solid.c[2]) <= solid.r &&
                depthIn(solid, kv.x, kv.y, kv.z) >= 0,
            );
          }
          let first = Infinity;
          for (const solid of hidden ? [] : w.solids) {
            if (hypot3(v.x - solid.c[0], v.y - solid.c[1], v.z - solid.c[2]) > solid.r + probe)
              continue;
            if (depthIn(solid, v.x, v.y, v.z) >= 0) {
              hidden = true;
              break;
            }
            const t = entry(
              solid,
              v.x,
              v.y,
              v.z,
              -nv.x,
              -nv.y,
              -nv.z,
              Math.min(probe, s.reach[i]!),
            );
            if (t >= first || entered < 0) continue;
            hit.copy(v).addScaledVector(nv, -t);
            if (outside(stack!, solid.planes.slice(entered, entered + 3), hit)) first = t;
          }
          // The head under head gear, probed again straight at the head's middle and past its
          // own parts: hair or a brow standing out of a shell is a thin layer over the skull,
          // so the probe along its normal stops at the skull before it meets the shell's face
          // (the face below a rim goes in by the opening, an inside face, and is fine). Shells
          // only: hair above a mask's brow bar is under the helmet, not out of the mask.
          if (!hidden && w.slot === 'helmet' && s === bodyS) {
            kv.set(headMiddle[0] - v.x, headMiddle[1] - v.y, headMiddle[2] - v.z);
            const len = kv.length();
            kv.divideScalar(len);
            for (const solid of w.solids) {
              const t = entry(solid, v.x, v.y, v.z, kv.x, kv.y, kv.z, len);
              if (t >= first || entered < 0) continue;
              hit.copy(v).addScaledVector(kv, t);
              if (outside('head', solid.planes.slice(entered, entered + 3), hit)) first = t;
            }
          }
          if (!hidden && first < Infinity && first > cell.through) {
            cell.through = first;
            cell.throughBy = label(i);
            cell.throughAt = [v.x, v.y, v.z];
          }
        }
      };

      const labelOf = (i: number): string => bodyS.labels[bodyS.what[i]!]!;
      if (w.slot === 'body') {
        check(bodyS, labelOf, (i) => (ARMS.has(labelOf(i)) && !capped(i) ? 'into' : null));
      } else {
        // The body: covered bones show through it, the rest sink into it.
        check(bodyS, labelOf, (i) =>
          capped(i) ? null : COVERS[stack!].includes(boneOf(labelOf(i))!) ? 'through' : 'into',
        );
        // Gear worn under it shows through; gear beside it (or on the other stack) sinks in.
        // Gear worn over it is checked from that side.
        for (const o of worn) {
          if (o.slot === w.slot || UNDER[o.slot].includes(w.slot)) continue;
          const under = UNDER[w.slot].includes(o.slot);
          check(
            o.samples,
            () => o.id,
            () => (under ? 'through' : 'into'),
            PROBE_GEAR,
          );
        }
      }
      if (gun)
        check(
          gun,
          () => fp.holds!,
          () => 'into',
        );
      cells[w.row] = cells[w.row] ? worse(cells[w.row]!, cell) : cell;
    });
    cells.forEach((c, row) => rows[row]!.cells.push(c!));
  }
  return rows;
}

/** Two pieces of one item in one pose: the worse of each, the area sunk in added up. */
function worse(a: FitCell, b: FitCell): FitCell {
  const through = b.through > a.through ? b : a;
  const into = b.into > a.into ? b : a;
  return {
    through: through.through,
    throughBy: through.throughBy,
    throughAt: through.throughAt,
    into: into.into,
    intoBy: into.intoBy,
    intoAt: into.intoAt,
    intoArea: a.intoArea + b.intoArea,
  };
}

/** How far one armor or rig model sticks out of its layer's room (envelopeFit). */
export interface EnvelopeFit {
  item: string;
  layer: 'armor' | 'rig';
  /** Meters outside the layer's boxes at the worst point (0 or less: inside). */
  out: number;
  /** The part with the worst point (its name, or its index), and the point (rest pose). */
  part: string;
  at: [number, number, number];
}

/** Where the arms go, by height (rest pose): the hips to under the shoulders. */
export const ENVELOPE_Y: readonly [number, number] = [0.95, 1.45];

/**
 * Every body armor and rig model against its layer's room (CH-3c, LAYER_BOXES), where the
 * arms go (ENVELOPE_Y; straps over the shoulders and anything lower are free): how far its
 * worst point is out, and in which part. fit-check.test.ts holds every item to it.
 */
export function envelopeFit(items: ItemDb): EnvelopeFit[] {
  const out: EnvelopeFit[] = [];
  for (const def of items.values()) {
    const layer =
      def.type === 'armor' && def.slot === 'body'
        ? 'armor'
        : def.type === 'container' && def.slot === 'rig'
          ? 'rig'
          : null;
    if (!layer || !def.model) continue;
    const boxes = torsoBoxes(layer);
    const row: EnvelopeFit = { item: def.id, layer, out: -Infinity, part: '', at: [0, 0, 0] };
    def.model.parts.forEach((part, i) => {
      const b = new TriangleBuilder(false);
      for (const s of modelShapes({ parts: [part] })) b.shape(s);
      const p = b.build().getAttribute('position').array;
      for (let j = 0; j < p.length; j += 3) {
        const y = p[j + 1]!;
        if (y <= ENVELOPE_Y[0] || y >= ENVELOPE_Y[1]) continue;
        const d = torsoDistance(boxes, p[j]!, y - 1.28, p[j + 2]!);
        if (d > row.out) {
          row.out = d;
          row.part = part.name ?? String(i);
          row.at = [p[j]!, y, p[j + 2]!];
        }
      }
    });
    out.push(row);
  }
  return out.sort((a, b) => b.out - a.out);
}

/** How far the arms were moved to clear the torso and its gear in one pose, per side. */
export interface ArmSpread {
  /** Degrees a hanging arm was raised out sideways (clearArms). */
  raise: [number, number];
  /** Degrees the elbow was turned round the shoulder–wrist line (clearArms, unsigned). */
  swivel: [number, number];
  /** How far the elbow sits out from its shoulder, sideways in the chest's frame (m). */
  elbowOut: [number, number];
  /** How far the elbow sits above its shoulder in the chest's frame (m; hanging, about −0.3). */
  elbowUp: [number, number];
  /** How deep the arm is still in the torso and its gear when clearArms couldn't clear it
   * within its turn (m): the hold or the gear is wrong (CH-3g). */
  inside: [number, number];
}

/**
 * How far the arms may spread to clear each layer's gear (CH-3g), in every fit pose: a
 * hanging arm raised out (°), the elbow out from its shoulder (m), and an arm left in the
 * torso or gear where the solver's turn (clearArms, capped) can't clear it (m: the upper
 * arm resting on the ribs or a rig's straps by the shoulder, a slash across the chest).
 * Past these, the layer's room (LAYER_BOXES) is too wide for the arms or the hold must
 * change, never the arms splayed further without anyone deciding it (fit-check.test.ts).
 */
export const ARM_SPREAD_LIMIT: Readonly<
  Record<Layer, { raise: number; elbowOut: number; inside: number }>
> = {
  bare: { raise: 8, elbowOut: 0.08, inside: 0.03 },
  armor: { raise: 12, elbowOut: 0.1, inside: 0.035 },
  rig: { raise: 18, elbowOut: 0.12, inside: 0.045 },
};

/**
 * The arm spread (CH-3e) in each pose for a torso layer: what clearArms did, and where it
 * left the elbows. Left first, then right. Compare a layer with 'bare' to see what the
 * gear costs the arms.
 */
export function armSpread(
  skeleton: Skeleton,
  items: ItemDb,
  layer: Layer,
  poses: readonly FitPose[] = FIT_POSES,
): ArmSpread[] {
  const { index } = skeleton;
  const chestInv = new THREE.Matrix4();
  const s = new THREE.Vector3();
  const e = new THREE.Vector3();
  const local = (pose: Pose, upper: number, lower: number): void => {
    chestInv.fromArray(pose.world, index.chest * 16).invert();
    pose.position(upper, s).applyMatrix4(chestInv);
    pose.position(lower, e).applyMatrix4(chestInv);
  };
  const out = (pose: Pose, upper: number, lower: number): number => {
    local(pose, upper, lower);
    return Math.sign(s.x) * (e.x - s.x);
  };
  const up = (pose: Pose, upper: number, lower: number): number => {
    local(pose, upper, lower);
    return e.y - s.y;
  };
  return poses.map((fp) => {
    const pose = new Pose(skeleton);
    ARM_CLEAR.raiseL = ARM_CLEAR.raiseR = ARM_CLEAR.swivelL = ARM_CLEAR.swivelR = 0;
    ARM_CLEAR.inL = ARM_CLEAR.inR = 0;
    fp.set(pose, items, layer);
    pose.update();
    return {
      raise: [ARM_CLEAR.raiseL, ARM_CLEAR.raiseR],
      swivel: [Math.abs(ARM_CLEAR.swivelL), Math.abs(ARM_CLEAR.swivelR)],
      inside: [ARM_CLEAR.inL, ARM_CLEAR.inR],
      elbowOut: [
        out(pose, index.upperArmL, index.forearmL),
        out(pose, index.upperArmR, index.forearmR),
      ],
      elbowUp: [
        up(pose, index.upperArmL, index.forearmL),
        up(pose, index.upperArmR, index.forearmR),
      ],
    };
  });
}
