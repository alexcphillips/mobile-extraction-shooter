import {
  MOVEMENT,
  convexHull,
  hypot3,
  loftRing,
  type HeightGridDef,
  type ModelShape,
  type TerrainPaint,
} from '@mes/shared';
import * as THREE from 'three';
import type { FaceCull } from './face-cull';
import type { WallCuts } from './wall-cuts';
import { STUDIO_LIGHT, shadeRgb, type Light } from './shade';

/**
 * Collects flat-shaded triangles into a non-indexed BufferGeometry with vertex colors.
 * Baked mode multiplies each face's color by its shade under a light (shade.ts: the map's
 * for map chunks), for static geometry. Otherwise it
 * stores plain colors and face normals, and the material shades them (see material.ts),
 * for geometry that's instanced or moves.
 */
const sl0 = new THREE.Vector3();
const sr0 = new THREE.Vector3();
const sl1 = new THREE.Vector3();
const sr1 = new THREE.Vector3();
const lit: [number, number, number] = [1, 1, 1];

export class TriangleBuilder {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly nor: number[] = [];
  private readonly color = new THREE.Color();
  /** How much a face's tilt counts for its light: the terrain's relief while it's built. */
  private relief = 1;

  /**
   * With cull, faces it finds hidden are left out (static map geometry only). `light` is
   * what baked faces are shaded by. With cuts, faces are cut at the walls that cross them.
   */
  constructor(
    private readonly baked: boolean,
    private readonly cull?: FaceCull,
    private readonly light: Light = STUDIO_LIGHT,
    private readonly cuts?: WallCuts,
  ) {}

  get triangles(): number {
    return this.pos.length / 9;
  }

  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: number): void {
    this.triBlend(a, b, c, color, color, color);
  }

  /**
   * A triangle with a color per corner (the ground's paint fading from cell to cell, EN-2),
   * lit as one face: the colors blend across it, its light stays flat.
   */
  triBlend(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    ca: number,
    cb: number,
    cc: number,
  ): void {
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    e1.cross(e2);
    const len = e1.length();
    if (len < 1e-9) return;
    e1.divideScalar(len);
    if (this.baked && !this.glow) {
      // terrain's relief: its tilt multiplied for its light alone, so gentle slopes read
      if (this.relief !== 1) {
        const [x, z] = [e1.x * this.relief, e1.z * this.relief];
        const n = hypot3(x, e1.y, z);
        shadeRgb(this.light, x / n, e1.y / n, z / n, lit);
      } else shadeRgb(this.light, e1.x, e1.y, e1.z, lit);
    } else lit[0] = lit[1] = lit[2] = 1;
    this.corner(a, ca);
    this.corner(b, cb);
    this.corner(c, cc);
  }

  private corner(p: THREE.Vector3, color: number): void {
    this.color.setHex(color);
    this.pos.push(p.x, p.y, p.z);
    this.col.push(this.color.r * lit[0], this.color.g * lit[1], this.color.b * lit[2]);
    if (!this.baked) this.nor.push(e1.x, e1.y, e1.z);
  }

  /**
   * A road's strip (CompiledRoad.strip: left and right edge per sample, x y z each) from
   * sample `from` to sample `to`, as quads facing up.
   */
  strip(s: readonly number[], from: number, to: number, color: number): void {
    for (let k = from; k < to; k++) {
      const o = k * 6;
      sl0.set(s[o]!, s[o + 1]!, s[o + 2]!);
      sr0.set(s[o + 3]!, s[o + 4]!, s[o + 5]!);
      sl1.set(s[o + 6]!, s[o + 7]!, s[o + 8]!);
      sr1.set(s[o + 9]!, s[o + 10]!, s[o + 11]!);
      this.tri(sl0, sr0, sl1, color);
      this.tri(sl1, sr0, sr1, color);
    }
  }

  /** A convex polygon in shape-local space, wound so its front faces away from inside. */
  poly(points: readonly THREE.Vector3[], inside: THREE.Vector3, m: THREE.Matrix4, color: number) {
    // Its normal from every corner (Newell's), so corners that meet (a box tapered to an
    // edge) don't spoil it.
    e1.set(0, 0, 0);
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      e1.x += (a.y - b.y) * (a.z + b.z);
      e1.y += (a.z - b.z) * (a.x + b.x);
      e1.z += (a.x - b.x) * (a.y + b.y);
    }
    const p0 = points[0]!;
    const flip = e1.dot(e2.subVectors(p0, inside)) < 0;
    const n = points.length;
    while (world.length < n) world.push(new THREE.Vector3());
    for (let i = 0; i < n; i++) world[i]!.copy(points[i]!).applyMatrix4(m);
    const pieces = this.cuts?.cut(world, n);
    if (pieces) for (const p of pieces) this.face(p, p.length, flip, color);
    else this.face(world, n, flip, color);
  }

  /** A convex polygon in world space, left out if nobody can see it. */
  private face(world: readonly THREE.Vector3[], n: number, flip: boolean, color: number): void {
    if (this.cull) {
      // Outward in world space: the turn keeps the winding, so flip still says which way.
      e1.set(0, 0, 0);
      for (let i = 0; i < n; i++) {
        const a = world[i]!;
        const b = world[(i + 1) % n]!;
        e1.x += (a.y - b.y) * (a.z + b.z);
        e1.y += (a.z - b.z) * (a.x + b.x);
        e1.z += (a.x - b.x) * (a.y + b.y);
      }
      e1.normalize();
      if (flip) e1.negate();
      if (this.cull.hidden(world, n, e1.x, e1.y, e1.z)) return;
    }
    for (let i = 1; i + 1 < n; i++) {
      if (flip) this.tri(world[0]!, world[i + 1]!, world[i]!, color);
      else this.tri(world[0]!, world[i]!, world[i + 1]!, color);
    }
  }

  /** Whether what's being added glows: its own color, never shaded (a lamp's face). */
  private glow = false;

  shape(s: ModelShape): void {
    this.glow = s.glow === true;
    this.solidShape(s);
    this.glow = false;
  }

  private solidShape(s: ModelShape): void {
    euler.set(s.pitch, s.yaw, s.roll, 'YXZ');
    matrix.makeRotationFromEuler(euler).setPosition(s.x, s.y, s.z);
    const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    switch (s.kind) {
      case 'box': {
        const { hx, hy, hz } = s;
        const [tx, tz] = s.top ?? [hx, hz];
        const [lx, lz] = s.lean ?? [0, 0];
        const c = [-1, 1].flatMap((i) =>
          [-1, 1].flatMap((j) =>
            [-1, 1].map((k) => (j < 0 ? v(i * hx, -hy, k * hz) : v(lx + i * tx, hy, lz + k * tz))),
          ),
        );
        // Corner index bits: x is 4, y is 2, z is 1.
        // its faces turn away from its own middle: a thin one leaning further than it's thick has
        // the box's origin outside it, and drew its sides inside out (the workboat's, 2026-12-27)
        const middle = v(lx / 2, 0, lz / 2);
        BOX_FACES.forEach((f, k) => {
          const ring = f.map((i) => c[i]!);
          const out = s.bulge?.[k] ?? 0;
          if (out <= 0) return this.poly(ring, middle, matrix, s.color);
          // Bulged: four triangles up to the face's middle, pushed out along its normal.
          const [ax, sign] = BOX_FACE_NORMALS[k]!;
          const tip = v(0, 0, 0);
          for (const p of ring) tip.add(p);
          tip.multiplyScalar(1 / 4).setComponent(ax, tip.getComponent(ax) + sign * out);
          for (let i = 0; i < 4; i++)
            this.poly([ring[i]!, ring[(i + 1) % 4]!, tip], middle, matrix, s.color);
        });
        return;
      }
      case 'cylinder': {
        const { radius, radiusTop, hy, sides } = s;
        const bottom: THREE.Vector3[] = [];
        const top: THREE.Vector3[] = [];
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * Math.PI * 2;
          bottom.push(v(Math.cos(a) * radius, -hy, Math.sin(a) * radius));
          top.push(v(Math.cos(a) * radiusTop, hy, Math.sin(a) * radiusTop));
        }
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides;
          const side =
            radiusTop > 0
              ? [bottom[i]!, bottom[j]!, top[j]!, top[i]!]
              : [bottom[i]!, bottom[j]!, top[i]!];
          this.poly(side, origin, matrix, s.color);
        }
        this.poly(bottom, origin, matrix, s.color);
        if (radiusTop > 0) this.poly(top, origin, matrix, s.color);
        return;
      }
      case 'wedge': {
        const { hx, hy, hz } = s;
        const inside = v(0, -hy / 2, hz / 2);
        const b = [v(-hx, -hy, -hz), v(hx, -hy, -hz), v(hx, -hy, hz), v(-hx, -hy, hz)];
        const t = [v(-hx, hy, hz), v(hx, hy, hz)];
        const faces = [
          b,
          [b[3]!, b[2]!, t[1]!, t[0]!],
          [b[0]!, b[1]!, t[1]!, t[0]!],
          [b[0]!, b[3]!, t[0]!],
          [b[1]!, b[2]!, t[1]!],
        ];
        for (const f of faces) this.poly(f, inside, matrix, s.color);
        return;
      }
      case 'slab': {
        const { hx, hy, hz, segments } = s;
        // Round the outline from above, corner by corner: each arc's center is its radius
        // in from both sides, and turns a quarter from one side to the next.
        const fit = Math.min(hx, hz);
        const ring: [number, number][] = [];
        SLAB_CORNERS.forEach(([sx, sz, from], i) => {
          const r = Math.min(fit, s.corners[i]!);
          const cx = sx * (hx - r);
          const cz = sz * (hz - r);
          if (r <= 0) return void ring.push([cx, cz]);
          for (let k = 0; k <= segments; k++) {
            const a = from + (k / segments) * (Math.PI / 2);
            ring.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
          }
        });
        const bottom = ring.map(([x, z]) => v(x, -hy, z));
        const top = ring.map(([x, z]) => v(x, hy, z));
        for (let i = 0; i < ring.length; i++) {
          const j = (i + 1) % ring.length;
          this.poly([bottom[i]!, bottom[j]!, top[j]!, top[i]!], origin, matrix, s.color);
        }
        this.poly(bottom, origin, matrix, s.color);
        this.poly(top, origin, matrix, s.color);
        return;
      }
      case 'loft': {
        // Side triangles ring to ring, each wound away from its segment's middle, and the
        // two ends capped (CH-3a).
        const rings = s.rings.map((r) => loftRing(r, s.sides).map(([x, y, z]) => v(x, y, z)));
        const middle = (ps: readonly THREE.Vector3[]): THREE.Vector3 =>
          ps.reduce((m, p) => m.add(p), v(0, 0, 0)).multiplyScalar(1 / ps.length);
        for (let k = 0; k + 1 < rings.length; k++) {
          const a = rings[k]!;
          const b = rings[k + 1]!;
          const mid = middle([...a, ...b]);
          for (let i = 0; i < s.sides; i++) {
            const j = (i + 1) % s.sides;
            this.poly([a[i]!, a[j]!, b[j]!], mid, matrix, s.color);
            this.poly([a[i]!, b[j]!, b[i]!], mid, matrix, s.color);
          }
        }
        const all = middle(rings.flat());
        this.poly(rings[0]!, all, matrix, s.color);
        this.poly(rings[rings.length - 1]!, all, matrix, s.color);
        return;
      }
      case 'panel': {
        // Wound to face up its own +y: the inside point is below it.
        const ring = s.points.map(([x, z]) => v(x, 0, z));
        this.poly(ring, v(0, -1, 0), matrix, s.color);
        return;
      }
      case 'hull': {
        const faces = convexHull(s.points) ?? [];
        const p = s.points.map(([x, y, z]) => v(x, y, z).applyMatrix4(matrix));
        for (const [a, b, c] of faces) this.tri(p[a]!, p[b]!, p[c]!, s.color);
        return;
      }
    }
  }

  /**
   * Terrain cells [i0, i1) × [j0, j1) but holes, split the way HeightGrid splits them.
   * Flat cells drawn whole are merged into rectangles (2026-11-07), each a fan through
   * every cell corner round its edge, so what meets it shares its corners (no cracks).
   */
  /**
   * Terrain cells [i0, i1) × [j0, j1). Triangles too steep to walk (over MOVEMENT.maxSlope)
   * take `cliff`, so cliffs read as rock and show where you can't climb.
   */
  terrain(
    t: HeightGridDef,
    i0: number,
    i1: number,
    j0: number,
    j1: number,
    color: number,
    cliff = color,
    ground: { paint?: TerrainPaint | undefined; relief?: number } = {},
  ) {
    const { paint, relief = 1 } = ground;
    // a cell's own color: its paint's, or the terrain's
    const colorOf = (i: number, j: number): number =>
      paint ? paint.colors[paint.cells[j * t.cols + i]!]! : color;
    // blended paint (EN-2): each corner the mean of the cells round it, worked out once for
    // the chunk's corners; a cell is uniform when all four corners are its own color
    const blend = paint?.blend ? cornerColors(t, paint, i0, i1, j0, j1) : null;
    const cw = i1 - i0 + 1;
    const at = (i: number, j: number): number => blend![(j - j0) * cw + (i - i0)]!;
    const uniform = (i: number, j: number): boolean => {
      if (!blend) return true;
      const own = colorOf(i, j);
      return (
        at(i, j) === own && at(i + 1, j) === own && at(i, j + 1) === own && at(i + 1, j + 1) === own
      );
    };
    this.relief = relief;
    const corner = (i: number, j: number, out: THREE.Vector3): THREE.Vector3 =>
      out.set(t.minX + i * t.cellSize, t.heights[j * (t.cols + 1) + i]!, t.minZ + j * t.cellSize);
    const w = i1 - i0;
    const flat = new Uint8Array(w * (j1 - j0));
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        if (t.holes?.[j * t.cols + i]) continue;
        corner(i, j, c00);
        corner(i + 1, j, c10);
        corner(i, j + 1, c01);
        corner(i + 1, j + 1, c11);
        const level = c00.y === c10.y && c00.y === c01.y && c00.y === c11.y;
        const a = !this.groundHidden(c00, c01, c10);
        const b = !this.groundHidden(c10, c01, c11);
        // flat cells keep their paint's index (+1), so a merged rectangle is one color
        if (level && a && b && uniform(i, j)) {
          flat[(j - j0) * w + (i - i0)] = paint ? paint.cells[j * t.cols + i]! + 1 : 1;
          continue;
        }
        const own = colorOf(i, j);
        if (blend) {
          const [k00, k10, k01, k11] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
          if (a)
            if (steep(c00, c01, c10)) this.tri(c00, c01, c10, cliff);
            else this.triBlend(c00, c01, c10, k00, k01, k10);
          if (b)
            if (steep(c10, c01, c11)) this.tri(c10, c01, c11, cliff);
            else this.triBlend(c10, c01, c11, k10, k01, k11);
          continue;
        }
        if (a) this.tri(c00, c01, c10, steep(c00, c01, c10) ? cliff : own);
        if (b) this.tri(c10, c01, c11, steep(c10, c01, c11) ? cliff : own);
      }
    }
    // Greedy: as wide as it goes along x, then as deep along z as every row is that wide.
    // Cells merge only with cells of the same paint.
    for (let r = 0; r < j1 - j0; r++) {
      for (let q = 0; q < w; q++) {
        const f = flat[r * w + q]!;
        if (!f) continue;
        let q1 = q + 1;
        while (q1 < w && flat[r * w + q1] === f) q1++;
        let r1 = r + 1;
        while (r1 < j1 - j0 && flat.subarray(r1 * w + q, r1 * w + q1).every((v) => v === f)) r1++;
        for (let k = r; k < r1; k++) flat.fill(0, k * w + q, k * w + q1);
        this.flatRect(t, i0 + q, i0 + q1, j0 + r, j0 + r1, paint ? paint.colors[f - 1]! : color);
      }
    }
    this.relief = 1;
  }

  /**
   * Flat cells [i0, i1) × [j0, j1) as a fan from the middle to every cell corner round the
   * edge. From a corner instead, the edges either side of it would be one long triangle
   * edge each, passing corners the cells beside it have (cracks).
   */
  private flatRect(
    t: HeightGridDef,
    i0: number,
    i1: number,
    j0: number,
    j1: number,
    color: number,
  ): void {
    const y = t.heights[j0 * (t.cols + 1) + i0]!;
    const cs = t.cellSize;
    // Round the edge from (i0, j0): along +z, along +x, back along −z, back along −x,
    // wound as the cells' own triangles are (facing up).
    let n = 0;
    const add = (i: number, j: number): void => {
      while (world.length <= n) world.push(new THREE.Vector3());
      world[n++]!.set(t.minX + i * cs, y, t.minZ + j * cs);
    };
    for (let j = j0; j < j1; j++) add(i0, j);
    for (let i = i0; i < i1; i++) add(i, j1);
    for (let j = j1; j > j0; j--) add(i1, j);
    for (let i = i1; i > i0; i--) add(i, j0);
    middle.set(t.minX + ((i0 + i1) / 2) * cs, y, t.minZ + ((j0 + j1) / 2) * cs);
    for (let k = 0; k < n; k++) this.tri(middle, world[k]!, world[(k + 1) % n]!, color);
  }

  /** Whether a ground triangle is under a box (a floor laid on the ground). */
  private groundHidden(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): boolean {
    if (!this.cull) return false;
    e1.subVectors(b, a).cross(e2.subVectors(c, a)).normalize();
    corners[0] = a;
    corners[1] = b;
    corners[2] = c;
    return this.cull.hidden(corners, 3, e1.x, e1.y, e1.z, false);
  }

  /** The vertices added so far. */
  get vertices(): number {
    return this.pos.length / 3;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (!this.baked) g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Blended ground paint (EN-2): the color at each corner of cells [i0, i1) × [j0, j1), the mean
 * of the (up to four) cells round it, holes left out. Indexed [(j − j0) · (i1 − i0 + 1) + i − i0].
 * The mean is taken per channel in the stored colors and rounded, so a corner among cells of
 * one paint is that paint exactly (and the cell can merge as flat).
 */
export function cornerColors(
  t: HeightGridDef,
  paint: TerrainPaint,
  i0: number,
  i1: number,
  j0: number,
  j1: number,
): Uint32Array {
  const cw = i1 - i0 + 1;
  const out = new Uint32Array(cw * (j1 - j0 + 1));
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      let [r, g, b, n] = [0, 0, 0, 0];
      for (const [ci, cj] of [
        [i - 1, j - 1],
        [i, j - 1],
        [i - 1, j],
        [i, j],
      ] as const) {
        if (ci < 0 || cj < 0 || ci >= t.cols || cj >= t.rows || t.holes?.[cj * t.cols + ci])
          continue;
        const c = paint.colors[paint.cells[cj * t.cols + ci]!]!;
        r += c >> 16;
        g += (c >> 8) & 255;
        b += c & 255;
        n++;
      }
      out[(j - j0) * cw + (i - i0)] = n
        ? (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n)
        : 0;
    }
  return out;
}

/**
 * A slab's corners in its outline's order, as the side of x and of z each is on and the
 * angle its arc starts from: back left, back right, front right, front left.
 */
const SLAB_CORNERS: readonly [number, number, number][] = [
  [-1, -1, Math.PI],
  [1, -1, Math.PI * 1.5],
  [1, 1, 0],
  [-1, 1, Math.PI / 2],
];

/** Box faces as corner indices (bit 4 is +x, 2 is +y, 1 is +z). */
const BOX_FACES = [
  [0, 1, 3, 2],
  [4, 5, 7, 6],
  [0, 1, 5, 4],
  [2, 3, 7, 6],
  [0, 2, 6, 4],
  [1, 3, 7, 5],
];

/** Each of BOX_FACES's outward normal, as an axis (0 x, 1 y, 2 z) and its sign. */
const BOX_FACE_NORMALS: readonly [number, number][] = [
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 1],
  [2, -1],
  [2, 1],
];

const origin = new THREE.Vector3();
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();
/** A polygon's corners in world space, reused. */
const world: THREE.Vector3[] = [];
/** A flat patch's middle. */
const middle = new THREE.Vector3();
/** A ground triangle's corners, for the cull. */
const corners: THREE.Vector3[] = [];
const c00 = new THREE.Vector3();
const c10 = new THREE.Vector3();
const c01 = new THREE.Vector3();
const c11 = new THREE.Vector3();
const euler = new THREE.Euler();
const matrix = new THREE.Matrix4();

/** cos² of the steepest walkable slope: a face whose normal is tipped further is a cliff. */
const WALKABLE_COS2 = 1 / (1 + MOVEMENT.maxSlope * MOVEMENT.maxSlope);
const s1 = new THREE.Vector3();
const s2 = new THREE.Vector3();

/** Whether a triangle is steeper than you can walk up. */
function steep(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): boolean {
  s1.subVectors(b, a).cross(s2.subVectors(c, a));
  const len2 = s1.lengthSq();
  return len2 > 0 && (s1.y * s1.y) / len2 < WALKABLE_COS2;
}
