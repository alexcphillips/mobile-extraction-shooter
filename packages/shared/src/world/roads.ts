// Roads (RD-1, 2026-11-12): drawn by hand in the editor as a few clicked points each, then
// rounded at the corners, given a smooth height along their length and graded into the
// terrain when a map is compiled. The file keeps the ground as shaped, so moving a road
// puts the ground back where it was. No rendering here: the strip is plain numbers.
import type { HeightGridDef } from './terrain';
import { hypot } from '../math';

export const ROAD = {
  /** Asphalt, when a road has no color of its own. */
  color: '#4a4a4d',
  /** Meters each side over which the ground eases back to its own height. */
  shoulder: 4,
  /** Rounded corners' radius, cut down where the legs either side are short. */
  radius: 12,
  /** Meters between samples along the centerline. */
  step: 1,
  /** Half the window the height along a road is smoothed over, in meters. */
  smooth: 10,
  /** How far over the ground the strip is drawn. */
  lift: 0.06,
  /**
   * How much lower a road is drawn than an earlier one it overlaps, so two strips are
   * never drawn level where they meet (they'd flicker through each other).
   */
  stack: 0.01,
};

/** The road as the grading needs it (a map file's road has these fields and more). */
export interface RoadSpec {
  points: readonly (readonly [number, number])[];
  width: number;
  shoulder?: number | undefined;
  radius?: number | undefined;
  maxGrade?: number | undefined;
}

/** A road's centerline sampled about every ROAD.step meters, and its height at each sample. */
export interface RoadLine {
  x: number[];
  z: number[];
  y: number[];
}

/**
 * The centerline: straight legs between the clicked points, each corner replaced by an arc
 * of `radius` (smaller where a leg is short: an arc takes at most half of either leg),
 * sampled about every `step` meters. It passes through the first and last points exactly,
 * so a road ending on another's centerline meets it.
 */
export function centerline(
  points: readonly (readonly [number, number])[],
  radius = ROAD.radius,
  step = ROAD.step,
): { x: number[]; z: number[] } {
  // Each corner as (where the arc starts, where it ends, its middle and radius) or the point.
  const path: { x: number; z: number }[] = [{ x: points[0]![0], z: points[0]![1] }];
  for (let k = 1; k + 1 < points.length; k++) {
    const [px, pz] = points[k - 1]!;
    const [cx, cz] = points[k]!;
    const [nx, nz] = points[k + 1]!;
    const la = hypot(cx - px, cz - pz);
    const lb = hypot(nx - cx, nz - cz);
    if (la < 1e-6 || lb < 1e-6) continue;
    const ux = (cx - px) / la;
    const uz = (cz - pz) / la;
    const vx = (nx - cx) / lb;
    const vz = (nz - cz) / lb;
    const turn = Math.acos(Math.max(-1, Math.min(1, ux * vx + uz * vz)));
    if (radius <= 0 || turn < 1e-3) {
      path.push({ x: cx, z: cz });
      continue;
    }
    // Tangent length for the radius, kept to half of either leg.
    const tan = Math.tan(turn / 2);
    const t = Math.min(radius * tan, la / 2, lb / 2);
    const r = t / tan;
    const ax = cx - ux * t;
    const az = cz - uz * t;
    // The arc's middle is off the start along the inward normal ((−uz, ux) turns +x to +z).
    const side = Math.sign(ux * vz - uz * vx);
    const ox = ax - uz * side * r;
    const oz = az + ux * side * r;
    const a0 = Math.atan2(az - oz, ax - ox);
    const n = Math.max(2, Math.ceil((r * turn) / step));
    for (let i = 0; i <= n; i++) {
      const a = a0 + side * turn * (i / n);
      path.push({ x: ox + Math.cos(a) * r, z: oz + Math.sin(a) * r });
    }
  }
  const last = points[points.length - 1]!;
  path.push({ x: last[0], z: last[1] });
  // Resample the straight legs; arc points are already close enough.
  const x: number[] = [path[0]!.x];
  const z: number[] = [path[0]!.z];
  for (let k = 1; k < path.length; k++) {
    const a = path[k - 1]!;
    const b = path[k]!;
    const len = hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 1; i <= n; i++) {
      x.push(a.x + ((b.x - a.x) * i) / n);
      z.push(a.z + ((b.z - a.z) * i) / n);
    }
  }
  return { x, z };
}

/** A grid's height at (x, z), split into triangles the way HeightGrid splits them. */
function heightIn(t: HeightGridDef, h: ArrayLike<number>, x: number, z: number): number {
  const fx = (x - t.minX) / t.cellSize;
  const fz = (z - t.minZ) / t.cellSize;
  const i = Math.min(t.cols - 1, Math.max(0, Math.floor(fx)));
  const j = Math.min(t.rows - 1, Math.max(0, Math.floor(fz)));
  const u = Math.min(1, Math.max(0, fx - i));
  const v = Math.min(1, Math.max(0, fz - j));
  const c = t.cols + 1;
  const k = j * c + i;
  if (u + v <= 1) return h[k]! + (h[k + 1]! - h[k]!) * u + (h[k + c]! - h[k]!) * v;
  const h11 = h[k + c + 1]!;
  return h11 + (h[k + c]! - h11) * (1 - u) + (h[k + 1]! - h11) * (1 - v);
}

/**
 * Grades `roads` into the corner heights `heights` (changed in place, laid out as `t`'s), in
 * order, and returns each one's centerline with its heights. Each road:
 * - reads the ground along its centerline, keeping the heights where it runs over an
 *   earlier road's surface (so a road joining another meets it level), and smooths the rest
 *   (and holds it to `maxGrade` if it has one);
 * - sets every corner within half its width plus a cell and a half (so every cell under the
 *   strip is level across) to that height, unless an earlier road's surface has it;
 * - eases the ground back over its shoulder.
 * An earlier road wins where two cross: list the main roads first.
 */
export function gradeRoads(
  t: HeightGridDef,
  heights: { [k: number]: number; length: number },
  roads: readonly RoadSpec[],
): RoadLine[] {
  const c = t.cols + 1;
  const corners = c * (t.rows + 1);
  /** 0 untouched, 1 on a shoulder, 2 under a road's surface. */
  const claim = new Uint8Array(corners);
  const bestD = new Float64Array(corners).fill(Infinity);
  const bestY = new Float64Array(corners);
  const touched: number[] = [];
  const pad = t.cellSize * 1.5;
  const lines: RoadLine[] = [];
  for (const road of roads) {
    const { x, z } = centerline(road.points, road.radius ?? ROAD.radius);
    const n = x.length;
    const y = new Array<number>(n);
    const pinned = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      y[k] = heightIn(t, heights, x[k]!, z[k]!);
      // On an earlier road's surface if every corner of the cell under it is.
      const i = Math.min(t.cols - 1, Math.max(0, Math.floor((x[k]! - t.minX) / t.cellSize)));
      const j = Math.min(t.rows - 1, Math.max(0, Math.floor((z[k]! - t.minZ) / t.cellSize)));
      const q = j * c + i;
      if (claim[q] === 2 && claim[q + 1] === 2 && claim[q + c] === 2 && claim[q + c + 1] === 2)
        pinned[k] = 1;
    }
    // Smoothed: three box passes (close to a Gaussian), pinned samples held.
    const half = Math.max(1, Math.round(ROAD.smooth / ROAD.step));
    const fixed = y.slice();
    const tmp = new Array<number>(n);
    for (let pass = 0; pass < 3; pass++) {
      for (let k = 0; k < n; k++) {
        let s = 0;
        let m = 0;
        for (let d = -half; d <= half; d++) {
          const q = Math.min(n - 1, Math.max(0, k + d));
          s += y[q]!;
          m++;
        }
        tmp[k] = pinned[k] ? fixed[k]! : s / m;
      }
      for (let k = 0; k < n; k++) y[k] = tmp[k]!;
    }
    if (road.maxGrade) {
      const g = road.maxGrade;
      for (let k = 1; k < n; k++) {
        const d = hypot(x[k]! - x[k - 1]!, z[k]! - z[k - 1]!) * g;
        y[k] = Math.min(y[k - 1]! + d, Math.max(y[k - 1]! - d, y[k]!));
      }
      for (let k = n - 2; k >= 0; k--) {
        const d = hypot(x[k]! - x[k + 1]!, z[k]! - z[k + 1]!) * g;
        y[k] = Math.min(y[k + 1]! + d, Math.max(y[k + 1]! - d, y[k]!));
      }
      for (let k = 0; k < n; k++) if (pinned[k]) y[k] = fixed[k]!;
    }
    // Each corner near the road: how far from the centerline, and the height there.
    const band = road.width / 2 + pad;
    const shoulder = road.shoulder ?? ROAD.shoulder;
    const reach = band + shoulder;
    for (let k = 0; k + 1 < n; k++) {
      const ax = x[k]!;
      const az = z[k]!;
      const dx = x[k + 1]! - ax;
      const dz = z[k + 1]! - az;
      const len2 = dx * dx + dz * dz;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, ax + dx) - reach - t.minX) / t.cellSize));
      const i1 = Math.min(
        t.cols,
        Math.floor((Math.max(ax, ax + dx) + reach - t.minX) / t.cellSize),
      );
      const j0 = Math.max(0, Math.ceil((Math.min(az, az + dz) - reach - t.minZ) / t.cellSize));
      const j1 = Math.min(
        t.rows,
        Math.floor((Math.max(az, az + dz) + reach - t.minZ) / t.cellSize),
      );
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const px = t.minX + i * t.cellSize - ax;
          const pz = t.minZ + j * t.cellSize - az;
          const u = len2 > 0 ? Math.min(1, Math.max(0, (px * dx + pz * dz) / len2)) : 0;
          const d = hypot(px - dx * u, pz - dz * u);
          if (d > reach) continue;
          const q = j * c + i;
          if (bestD[q] === Infinity) touched.push(q);
          if (d < bestD[q]!) {
            bestD[q] = d;
            bestY[q] = y[k]! + (y[k + 1]! - y[k]!) * u;
          }
        }
      }
    }
    // Claimed after reading them all, so this road's own corners don't pin it.
    for (const q of touched) {
      const d = bestD[q]!;
      if (claim[q] !== 2) {
        if (d <= band) {
          heights[q] = bestY[q]!;
          claim[q] = 2;
        } else if (shoulder > 0) {
          const s = (d - band) / shoulder;
          const e = s * s * (3 - 2 * s);
          heights[q] = bestY[q]! + (heights[q]! - bestY[q]!) * e;
          claim[q] = 1;
        }
      }
      bestD[q] = Infinity;
    }
    touched.length = 0;
    lines.push({ x, z, y });
  }
  return lines;
}

/** A road's end: which road, which end, where it is, and its direction leaving the junction. */
interface EndAt {
  j: number;
  last: boolean;
  x: number;
  z: number;
  dx: number;
  dz: number;
}
function endOf(lines: readonly RoadLine[], j: number, last: boolean): EndAt {
  const l = lines[j]!;
  const n = l.x.length;
  const [a, b] = last ? [n - 1, n - 2] : [0, 1];
  const dx = l.x[b]! - l.x[a]!;
  const dz = l.z[b]! - l.z[a]!;
  const len = hypot(dx, dz) || 1;
  return { j, last, x: l.x[a]!, z: l.z[a]!, dx: dx / len, dz: dz / len };
}

/**
 * Each place three or more road ends meet (within half a meter): the two that run on
 * straightest through it make its bend, cut to each other and drawn on top; the rest end
 * square under that bend. The straightest pair, not the first listed, so a road that carries
 * on through a fork stays one continuous road whatever order the file lists them in (the
 * user's call); on a tie, the pair listed first.
 */
function forks(lines: readonly RoadLine[]): { bend: [EndAt, EndAt]; rest: EndAt[] }[] {
  const groups: EndAt[][] = [];
  lines.forEach((l, j) => {
    if (l.x.length < 2) return;
    for (const last of [false, true]) {
      const e = endOf(lines, j, last);
      const g = groups.find((q) => hypot(q[0]!.x - e.x, q[0]!.z - e.z) <= 0.5);
      if (g) g.push(e);
      else groups.push([e]);
    }
  });
  return groups
    .filter((g) => g.length > 2)
    .map((g) => {
      let bend: [EndAt, EndAt] = [g[0]!, g[1]!];
      // leaving the fork both ways, a straight run on has them opposite: the least dot product
      let best = Infinity;
      for (let a = 0; a < g.length; a++)
        for (let b = a + 1; b < g.length; b++) {
          if (g[a]!.j === g[b]!.j) continue;
          const dot = g[a]!.dx * g[b]!.dx + g[a]!.dz * g[b]!.dz;
          if (dot < best - 1e-6) [best, bend] = [dot, [g[a]!, g[b]!]];
        }
      return { bend, rest: g.filter((e) => e !== bend[0] && e !== bend[1]) };
    });
}

/**
 * How far over the graded ground each road is drawn: where two overlap (a junction), they're
 * drawn at least ROAD.stack apart, so they're never level and never flicker, the earlier one
 * (as in the grading, list the main roads first) mostly on top. A road overlapping no later
 * road lies at ROAD.lift. Where three or more ends meet, the two making the bend (forks) are
 * drawn over the rest. `lines` and `widths` in file order.
 */
export function roadLifts(lines: readonly RoadLine[], widths: readonly number[]): number[] {
  const n = lines.length;
  // Roads that must lie under others: each fork's other roads under both its bend's.
  const below: [number, number][] = [];
  for (const f of forks(lines))
    for (const r of f.rest) for (const b of f.bend) if (r.j !== b.j) below.push([r.j, b.j]);
  const box = lines.map((l, k): [number, number, number, number] => {
    const w = widths[k]! / 2;
    return [Math.min(...l.x) - w, Math.min(...l.z) - w, Math.max(...l.x) + w, Math.max(...l.z) + w];
  });
  const meets = (a: number, b: number): boolean => {
    const [ax0, az0, ax1, az1] = box[a]!;
    const [bx0, bz0, bx1, bz1] = box[b]!;
    if (ax0 > bx1 || bx0 > ax1 || az0 > bz1 || bz0 > az1) return false;
    const la = lines[a]!;
    const lb = lines[b]!;
    const reach = (widths[a]! + widths[b]!) / 2;
    for (let i = 0; i < la.x.length; i++)
      for (let j = 0; j < lb.x.length; j++)
        if (Math.abs(la.x[i]! - lb.x[j]!) < reach && Math.abs(la.z[i]! - lb.z[j]!) < reach)
          if (hypot(la.x[i]! - lb.x[j]!, la.z[i]! - lb.z[j]!) < reach) return true;
    return false;
  };
  // File order, top first, with each fork's other roads moved down past its bend's.
  const order = Array.from({ length: n }, (_, k) => k);
  for (let pass = 0; pass < n; pass++) {
    let moved = false;
    for (const [lo, hi] of below) {
      const [i, j] = [order.indexOf(lo), order.indexOf(hi)];
      if (i > j) continue;
      order.splice(i, 1);
      order.splice(j, 0, lo); // just after hi, now one place nearer
      moved = true;
    }
    if (!moved) break;
  }
  // Layers, from the bottom of that order up: each takes the lowest not used by a road
  // below it that it overlaps (and over any it must cover), so overlapping roads always
  // differ, the earlier (the main roads, listed first) mostly on top, and the stack stays a
  // few steps deep however many roads there are.
  const under: number[] = new Array<number>(n).fill(0);
  for (let p = n - 1; p >= 0; p--) {
    const k = order[p]!;
    const taken = new Set<number>();
    for (let q = p + 1; q < n; q++) if (meets(k, order[q]!)) taken.add(under[order[q]!]!);
    let v = 0;
    for (const [lo, hi] of below)
      if (hi === k && order.indexOf(lo) > p) v = Math.max(v, under[lo]! + 1);
    while (taken.has(v)) v++;
    under[k] = v;
  }
  return under.map((u) => ROAD.lift + ROAD.stack * u);
}

/**
 * Where a road's end is cut along the seam with another road's end (roadEnds): the end's
 * middle, and the half-width across the cut, toward the road's left (the side
 * roadStrip's s = +1 offset goes, for the way its samples run).
 */
export interface RoadMiter {
  x: number;
  z: number;
  ax: number;
  az: number;
  /** The half-width the seam is cut for (the wider road's): a narrower road flares to it. */
  w: number;
  /**
   * The higher of the two roads' lifts, if roadEnds was given them: both meet the seam at it.
   * At their own lifts one stood a step over the other, a crack along the seam.
   */
  lift?: number;
}
/** How a road's strip ends: square (a number: how far it runs on), or cut along a seam. */
export type RoadEnd = number | RoadMiter;

/**
 * How each end (start, end) of each road's strip is cut. Where two roads meet end to end at
 * an angle, square ends leave a wedge of ground outside the corner (the user's report,
 * 2026-11-30), and running them on to close it laps each over the other inside it (the
 * user's report, 2026-12-05). So both are cut along the corner's bisector, the seam a miter
 * makes: they share it edge to edge, the wider road's width across (capped, so a hairpin
 * doesn't spike). A straight run on is a square cut. An end landing on another road's side or
 * middle is covered by it and stays square, as do free ends.
 */
export function roadEnds(
  lines: readonly RoadLine[],
  widths: readonly number[],
  lifts?: readonly number[],
): [RoadEnd, RoadEnd][] {
  const fs = forks(lines);
  /** Whether a point lies on road j's middle (inside its width, away from both its ends). */
  const onMiddle = (j: number, x: number, z: number): boolean => {
    const o = lines[j]!;
    const n = o.x.length;
    if (n < 2) return false;
    const away = (i: number): boolean => hypot(o.x[i]! - x, o.z[i]! - z) > 0.5;
    if (!away(0) || !away(n - 1)) return false;
    for (let i = 0; i + 1 < n; i++) {
      const ax = o.x[i]!;
      const az = o.z[i]!;
      const sx = o.x[i + 1]! - ax;
      const sz = o.z[i + 1]! - az;
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * sx + (z - az) * sz) / (sx * sx + sz * sz || 1)),
      );
      if (hypot(ax + sx * t - x, az + sz * t - z) < widths[j]! / 2) return true;
    }
    return false;
  };
  return lines.map((l, k) => {
    if (l.x.length < 2) return [0, 0];
    const cut = (last: boolean): RoadEnd => {
      const e = endOf(lines, k, last);
      // Ends on a road running through the junction are covered by it.
      if (lines.some((_, j) => j !== k && onMiddle(j, e.x, e.z))) return 0;
      // The other ends meeting this one. Where three or more meet (forks), the bend's two
      // are cut to each other (one continuous road); the rest end square in it, under it.
      const met: { j: number; f: EndAt }[] = [];
      lines.forEach((o, j) => {
        if (j === k || o.x.length < 2) return;
        for (const oLast of [false, true]) {
          const f = endOf(lines, j, oLast);
          if (hypot(f.x - e.x, f.z - e.z) <= 0.5) met.push({ j, f });
        }
      });
      const fork = fs.find((q) => [...q.bend, ...q.rest].some((x) => x.j === k && x.last === last));
      if (fork) {
        const [a, b] = fork.bend.map((f) => ({ j: f.j, f }));
        const mine = (x: { f: EndAt }) => x.f.j === k && x.f.last === last;
        if (!mine(a!) && !mine(b!)) {
          // Any other runs on square under the bend, just far enough that its near corner
          // reaches in past the bend's near edge, and never so far a corner pokes past its far
          // edge: a road meeting the bend square on needs none.
          const tl = hypot(a!.f.dx - b!.f.dx, a!.f.dz - b!.f.dz) || 1;
          const [tx, tz] = [(a!.f.dx - b!.f.dx) / tl, (a!.f.dz - b!.f.dz) / tl];
          const sin = Math.abs(e.dx * -tz + e.dz * tx); // across the bend
          const cos = Math.abs(e.dx * tx + e.dz * tz); // along it
          const wl = widths[k]! / 2;
          const wb = Math.max(widths[a!.j]!, widths[b!.j]!) / 2;
          if (sin < 0.05) return 0;
          const need = Math.max(0, (wl * cos - wb) / sin);
          const most = Math.max(0, (wb - wl * cos) / sin);
          return Math.min(need, most || need, wb);
        }
        const other = mine(a!) ? b! : a!;
        met.splice(
          0,
          met.length,
          ...met
            .filter(({ f }) => f === other.f || (f.j === other.j && f.last === other.f.last))
            .slice(0, 1),
        );
      }
      let best: RoadMiter | null = null;
      let bestLen = 0;
      for (const { j, f } of met) {
        // Coming in along this road (-e), going out along the other (f): the seam runs along
        // the sum of their left normals, a half-width over the half-angle's cosine.
        const [n1x, n1z] = [e.dz, -e.dx];
        const [n2x, n2z] = [-f.dz, f.dx];
        const nl = hypot(n1x + n2x, n1z + n2z);
        if (nl < 1e-6) continue; // turning straight back: leave it square
        const [nx, nz] = [(n1x + n2x) / nl, (n1z + n2z) / nl];
        const cosHalf = Math.max(0.35, nx * n1x + nz * n1z);
        const m = Math.max(widths[k]!, widths[j]!) / 2 / cosHalf;
        if (m <= bestLen) continue;
        // Toward this road's left, for the way its samples run.
        const [tx, tz] = last ? [-e.dx, -e.dz] : [e.dx, e.dz];
        const flip = nx * -tz + nz * tx < 0 ? -1 : 1;
        best = { x: e.x, z: e.z, ax: nx * m * flip, az: nz * m * flip, w: m * cosHalf };
        if (lifts) best.lift = Math.max(lifts[k]!, lifts[j]!);
        bestLen = m;
      }
      return best ?? 0;
    };
    return [cut(false), cut(true)];
  });
}

/**
 * The strip a road is drawn as: for each centerline sample, its left and right edge
 * (x, y, z each) on the graded ground, `lift` over it (ROAD.lift by default; roadLifts
 * for a map's). Six numbers a sample.
 */
export function roadStrip(
  t: HeightGridDef,
  heights: ArrayLike<number>,
  line: RoadLine,
  width: number,
  lift: number | ((x: number, z: number) => number) = ROAD.lift,
  ends: readonly [RoadEnd, RoadEnd] = [0, 0],
): number[] {
  const liftAt = typeof lift === 'number' ? () => lift : lift;
  const out: number[] = [];
  const n = line.x.length;
  const w = width / 2;
  let wk = w;
  // A cross-section at (x, z), square to (dx, dz), wk either side.
  const across = (x: number, z: number, dx: number, dz: number): void => {
    for (const s of [-1, 1]) {
      const px = x - dz * wk * s;
      const pz = z + dx * wk * s;
      out.push(px, heightIn(t, heights, px, pz) + liftAt(px, pz), pz);
    }
  };
  // A cross-section along a seam (roadEnds).
  const seam = (c: RoadMiter): void => {
    for (const s of [-1, 1]) {
      const px = c.x + c.ax * s;
      const pz = c.z + c.az * s;
      out.push(px, heightIn(t, heights, px, pz) + (c.lift ?? liftAt(px, pz)), pz);
    }
  };
  const [e0, e1] = ends;
  const dir = (a: number, b: number): [number, number] => {
    const dx = line.x[b]! - line.x[a]!;
    const dz = line.z[b]! - line.z[a]!;
    const len = hypot(dx, dz) || 1;
    return [dx / len, dz / len];
  };
  // How far along the road from each end a seam reaches: samples nearer it than that are
  // left out, or the strip would fold back over the seam's inner corner.
  const reach = (e: RoadEnd, a: number, b: number): number => {
    if (typeof e !== 'object' || n < 2) return 0;
    const [dx, dz] = dir(a, b);
    return Math.abs(e.ax * dx + e.az * dz) + 0.05;
  };
  const reach0 = reach(e0, 0, 1);
  const reach1 = reach(e1, n - 1, n - 2);
  const along = (k: number, a: number, b: number): number => {
    const [dx, dz] = dir(a, b);
    return (line.x[k]! - line.x[a]!) * dx + (line.z[k]! - line.z[a]!) * dz;
  };
  if (n > 1 && typeof e0 === 'number' && e0 > 0) {
    const [dx, dz] = dir(0, 1);
    across(line.x[0]! - dx * e0, line.z[0]! - dz * e0, dx, dz);
  }
  for (let k = 0; k < n; k++) {
    if (n > 1 && k === 0 && typeof e0 === 'object') {
      seam(e0);
      continue;
    }
    if (n > 1 && k === n - 1 && typeof e1 === 'object') {
      seam(e1);
      continue;
    }
    if (reach0 && along(k, 0, 1) < reach0) continue;
    if (reach1 && along(k, n - 1, n - 2) < reach1) continue;
    // Narrower than a seam it's cut to, the road flares out to it over a few meters.
    wk = w;
    for (const [e, a, b] of [
      [e0, 0, 1],
      [e1, n - 1, n - 2],
    ] as const)
      if (typeof e === 'object' && e.w > w) {
        const taper = 2 + 6 * (e.w - w);
        wk = Math.max(wk, w + (e.w - w) * Math.max(0, 1 - along(k, a, b) / taper));
      }
    // Across: square to the line through the samples either side.
    const a = Math.max(0, k - 1);
    const b = Math.min(n - 1, k + 1);
    let dx = line.x[b]! - line.x[a]!;
    let dz = line.z[b]! - line.z[a]!;
    const len = hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    across(line.x[k]!, line.z[k]!, dx, dz);
  }
  if (n > 1 && typeof e1 === 'number' && e1 > 0) {
    const [dx, dz] = dir(n - 2, n - 1);
    across(line.x[n - 1]! + dx * e1, line.z[n - 1]! + dz * e1, dx, dz);
  }
  return unfold(out);
}

/**
 * A strip with no edge doubling back (the user's report, 2026-12-05): where a bend is tighter
 * than the strip is wide, its inside edge would run backward and fold over itself, a tab
 * showing on one side. An edge point that steps back against the way the strip runs is held
 * where the last one was, so the inside of the bend is a sharp corner and the outside keeps
 * its curve. In place; returns the strip.
 */
function unfold(s: number[]): number[] {
  for (let k = 6; k < s.length; k += 6) {
    // the way the strip runs here: between the middles of the last cross-section and this one
    const dx = (s[k]! + s[k + 3]! - s[k - 6]! - s[k - 3]!) / 2;
    const dz = (s[k + 2]! + s[k + 5]! - s[k - 4]! - s[k - 1]!) / 2;
    for (const e of [0, 3])
      if ((s[k + e]! - s[k - 6 + e]!) * dx + (s[k + e + 2]! - s[k - 4 + e]!) * dz < 0)
        for (const c of [0, 1, 2]) s[k + e + c] = s[k - 6 + e + c]!;
  }
  return s;
}

/** A mark on the ground (MapFile.marks): a skid, a painted line. */
export interface MarkSpec {
  points: readonly (readonly [number, number])[];
  width: number;
  radius?: number | undefined;
}

/**
 * The strip a mark is drawn as (MapFile.marks; the user's call, 2026-12-05: marks drawn as
 * boxes end to end lapped inside each bend and parted outside it). One continuous strip like
 * a road's, its bends rounded the same way, lying over the graded ground: over a road's
 * surface where one is under it (a step above that road's lift), else just over the ground,
 * clear of paving. Not graded in. Six numbers a sample, as roadStrip's.
 */
export function markStrip(
  t: HeightGridDef,
  heights: ArrayLike<number>,
  mark: MarkSpec,
  roadLines: readonly RoadLine[],
  roadWidths: readonly number[],
  roadLifts: readonly number[],
): number[] {
  const { x, z } = centerline(mark.points, mark.radius ?? 3, ROAD.step / 2);
  const line: RoadLine = { x, z, y: x.map(() => 0) };
  const onRoad = (px: number, pz: number): number => {
    let top = -1;
    roadLines.forEach((r, k) => {
      const w = roadWidths[k]! / 2;
      for (let i = 0; i < r.x.length; i++)
        if (
          Math.abs(r.x[i]! - px) < w &&
          Math.abs(r.z[i]! - pz) < w &&
          hypot(r.x[i]! - px, r.z[i]! - pz) < w
        )
          top = Math.max(top, roadLifts[k]!);
    });
    return top;
  };
  return roadStrip(t, heights, line, mark.width, (px, pz) => {
    const r = onRoad(px, pz);
    return r >= 0 ? r + ROAD.stack : MARK_LIFT;
  });
}

/** How far over the bare ground a mark is drawn: clear of paving laid on it. */
export const MARK_LIFT = 0.045;
