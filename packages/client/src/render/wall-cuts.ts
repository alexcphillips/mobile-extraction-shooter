import type { BoxDef, LightArea } from '@mes/shared';
import * as THREE from 'three';

/*
 * A building's floor is often one sheet under every room, and a wall runs on past the corner
 * of the room it's in, so a face can lie in a lit room and the dark one beside it. The bake
 * gives a face's corners one value each and blends between them, which drew the lit room's
 * light on into the dark one. Inside a map's light areas such faces are cut where a wall
 * crosses them, just inside both of its sides: what's left in the wall is hidden, and no
 * corner is shared by two rooms (docs/features/lighting.md → Light areas).
 *
 * The chunks are cut as they're built, alike in the bake and in every browser: plain
 * arithmetic only.
 */

/** A box is a wall when it's no thicker than this, and at least this tall and long (m). */
const THICK = 0.32;
const TALL = 1.8;
const LONG = 0.25;
/** Cut this share of the way from a wall's middle to its side. */
const INSET = 0.8;
/** A face this near a wall's end or top still meets it. */
const TOUCH = 0.05;
/** A face must go on this far past the wall on both sides to be cut. */
const PAST = 0.3;

/** An axis-aligned wall: it runs along x (axis 0) or z (axis 2), its middle at c across. */
interface Wall {
  axis: 0 | 2;
  c: number;
  half: number;
  a: number;
  b: number;
  y0: number;
  y1: number;
}

const at = (p: THREE.Vector3, axis: 0 | 2): number => (axis === 0 ? p.x : p.z);

export class WallCuts {
  private readonly walls: Wall[] = [];

  constructor(
    boxes: readonly BoxDef[],
    private readonly areas: readonly LightArea[],
  ) {
    if (!areas.length) return;
    for (const b of boxes) {
      const quarter = b.yaw / (Math.PI / 2);
      if (Math.abs(quarter - Math.round(quarter)) > 1e-6) continue;
      const turned = Math.abs(Math.round(quarter)) % 2 === 1;
      const hx = turned ? b.hz : b.hx;
      const hz = turned ? b.hx : b.hz;
      if (b.hy * 2 < TALL || Math.min(hx, hz) * 2 > THICK || Math.max(hx, hz) * 2 < LONG) continue;
      if (!this.near(b.x - hx, b.y - b.hy, b.z - hz, b.x + hx, b.y + b.hy, b.z + hz)) continue;
      const alongX = hx > hz;
      this.walls.push({
        axis: alongX ? 0 : 2,
        c: alongX ? b.z : b.x,
        half: alongX ? hz : hx,
        a: alongX ? b.x - hx : b.z - hz,
        b: alongX ? b.x + hx : b.z + hz,
        y0: b.y - b.hy,
        y1: b.y + b.hy,
      });
    }
  }

  private near(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    return this.areas.some(
      ({ min, max }) =>
        x1 > min[0] && x0 < max[0] && y1 > min[1] && y0 < max[1] && z1 > min[2] && z0 < max[2],
    );
  }

  /** A convex face's pieces, wound as it was; null when no wall crosses it. */
  cut(points: readonly THREE.Vector3[], n: number): THREE.Vector3[][] | null {
    if (!this.walls.length) return null;
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity);
    const hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < n; i++) {
      lo.min(points[i]!);
      hi.max(points[i]!);
    }
    if (hi.x - lo.x < PAST * 2 && hi.z - lo.z < PAST * 2) return null;
    if (!this.near(lo.x, lo.y, lo.z, hi.x, hi.y, hi.z)) return null;
    let pieces: THREE.Vector3[][] | null = null;
    for (const w of this.walls) {
      if (hi.y < w.y0 - TOUCH || lo.y > w.y1 + TOUCH) continue;
      const across = w.axis === 0 ? 2 : 0;
      if (at(lo, across) > w.c - w.half - PAST || at(hi, across) < w.c + w.half + PAST) continue;
      if (at(hi, w.axis) < w.a - TOUCH || at(lo, w.axis) > w.b + TOUCH) continue;
      pieces ??= [Array.from({ length: n }, (_, i) => points[i]!.clone())];
      const next: THREE.Vector3[][] = [];
      for (const p of pieces) {
        let [c0, c1, a0, a1] = [Infinity, -Infinity, Infinity, -Infinity];
        for (const v of p) {
          c0 = Math.min(c0, at(v, across));
          c1 = Math.max(c1, at(v, across));
          a0 = Math.min(a0, at(v, w.axis));
          a1 = Math.max(a1, at(v, w.axis));
        }
        const crossed =
          c0 <= w.c - w.half - PAST &&
          c1 >= w.c + w.half + PAST &&
          a1 >= w.a - TOUCH &&
          a0 <= w.b + TOUCH;
        if (!crossed) {
          next.push(p);
          continue;
        }
        const [low, rest] = split(p, across, w.c - w.half * INSET);
        const [middle, high] = split(rest, across, w.c + w.half * INSET);
        for (const q of [low, middle, high]) if (q.length > 2) next.push(q);
      }
      pieces = next;
    }
    return pieces && pieces.length > 1 ? pieces : null;
  }
}

/** A convex polygon's parts under and over a coordinate, sharing the points on the line. */
function split(p: readonly THREE.Vector3[], axis: 0 | 2, c: number) {
  const under: THREE.Vector3[] = [];
  const over: THREE.Vector3[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    const da = at(a, axis) - c;
    const db = at(b, axis) - c;
    if (da <= 0) under.push(a);
    if (da >= 0) over.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      const m = new THREE.Vector3(
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t,
        a.z + (b.z - a.z) * t,
      );
      if (axis === 0) m.x = c;
      else m.z = c;
      under.push(m);
      over.push(m);
    }
  }
  return [under, over] as const;
}
