import { describe, expect, it } from 'vitest';
import { CollisionWorld, type BoxDef, type WorldDef } from '../world/collision-world';
import { CellWalk } from '../world/grid';
import { HeightGrid } from '../world/terrain';
import { NavGrid } from './nav-grid';
import { findPath, straight } from './path';

function makeWorld(parts: Partial<WorldDef> = {}): CollisionWorld {
  return new CollisionWorld({
    terrain: { minX: -20, minZ: -20, cellSize: 4, cols: 10, rows: 10, heights: Array(121).fill(0) },
    boxes: [],
    ramps: [],
    ladders: [],
    ...parts,
  });
}

function aabb(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): BoxDef {
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    z: (z0 + z1) / 2,
    hx: (x1 - x0) / 2,
    hy: (y1 - y0) / 2,
    hz: (z1 - z0) / 2,
    yaw: 0,
  };
}

/** A path's waypoints as [x, y, z] triples. */
function points(path: number[]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < path.length; i += 3) out.push(path.slice(i, i + 3));
  return out;
}

function route(nav: NavGrid, a: number[], b: number[]): { result: string; pts: number[][] } {
  const out: number[] = [];
  const result = findPath(
    nav,
    nav.nearest(a[0]!, a[1]!, a[2]!),
    nav.nearest(b[0]!, b[1]!, b[2]!),
    out,
  );
  return { result, pts: points(out) };
}

/** A row of 4 cm bars right across the test map at this z, 0.18 m apart. */
function fenceAt(z: number): BoxDef[] {
  const bars: BoxDef[] = [];
  for (let x = -20; x < 20; x += 0.18)
    bars.push(aabb(x - 0.02, 0, z - 0.02, x + 0.02, 2.4, z + 0.02));
  return bars;
}

/** How many nodes the column at (x, z) has. */
function layersAt(nav: NavGrid, x: number, z: number): number {
  const c =
    Math.floor((z - nav.minZ) / nav.cellSize) * nav.cols +
    Math.floor((x - nav.minX) / nav.cellSize);
  return nav.columnStart[c + 1]! - nav.columnStart[c]!;
}

/** Length of a path across the ground. */
function length(pts: number[][]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++)
    sum += Math.hypot(pts[i]![0]! - pts[i - 1]![0]!, pts[i]![2]! - pts[i - 1]![2]!);
  return sum;
}

describe('NavGrid', () => {
  it('covers open ground with one layer, apart from the map edge', () => {
    const nav = new NavGrid(makeWorld());
    expect(nav.cols).toBe(80);
    // Columns within a body's radius of the edge are left out.
    expect(nav.nodeCount).toBe(78 * 78);
    expect(nav.componentSizes).toEqual([78 * 78]);
    const n = nav.nearest(1.1, 0, 2.2);
    expect(nav.nodeX(n)).toBeCloseTo(1.25);
    expect(nav.nodeZ(n)).toBeCloseTo(2.25);
    expect(nav.nodeY(n)).toBe(0);
  });

  it('leaves out walls with room around them, but not low steps', () => {
    const nav = new NavGrid(
      makeWorld({ boxes: [aabb(0, 0, -10, 0.2, 3, 10), aabb(5, 0, 5, 7, 0.3, 7)] }),
    );
    // The wall is x 0..0.2: the columns at x = 0.25 and −0.25 are 0.05 and 0.25 m from it.
    expect(layersAt(nav, 0.25, 0.25)).toBe(0);
    expect(layersAt(nav, -0.25, 0.25)).toBe(1);
    expect(layersAt(nav, 0.75, 0.25)).toBe(1);
    // A 0.3 m step is walkable on top.
    expect(nav.nodeY(nav.nearest(6, 0.3, 6))).toBeCloseTo(0.3);
  });

  it('needs headroom', () => {
    const nav = new NavGrid(makeWorld({ boxes: [aabb(-2, 1.4, -2, 2, 1.7, 2)] }));
    expect(nav.nearest(0, 0, 0)).toBe(-1);
    // But its top is a surface (cut off from the ground below).
    const top = nav.nearest(0, 1.7, 0);
    expect(nav.nodeY(top)).toBeCloseTo(1.7);
    expect(nav.component[top]).not.toBe(nav.component[nav.nearest(5, 0, 5)]);
  });

  it('stacks floors in layers and links them by stairs and by ladders', () => {
    // A 3 m platform with a ramp up its south side, and one with only a ladder up its
    // west face (2026-12-08: AI climbs ladders).
    const world = makeWorld({
      boxes: [aabb(-3, 0, -9, 3, 3, -3), aabb(8, 0, -9, 14, 3, -3)],
      ramps: [{ x: 0, z: 0, hx: 1, hz: 3, yaw: Math.PI, bottom: 0, low: 0, high: 3 }],
      ladders: [{ x: 8, z: -6, yaw: -Math.PI / 2, halfWidth: 0.3, bottom: 0, top: 3, ai: true }],
    });
    const nav = new NavGrid(world);
    const ground = nav.nearest(0, 0, 8);
    const stairsTop = nav.nearest(0, 3, -6);
    const ladderTop = nav.nearest(11, 3, -6);
    expect(nav.nodeY(stairsTop)).toBeCloseTo(3);
    expect(nav.component[stairsTop]).toBe(nav.component[ground]);
    expect(nav.component[ladderTop]).toBe(nav.component[ground]);
    // The ladder's ends: its foot in front of it on the ground, its top behind it up there.
    const l = nav.ladders[0]!;
    expect(nav.nodeY(l.foot)).toBeCloseTo(0);
    expect(nav.nodeX(l.foot)).toBeLessThan(8);
    expect(nav.nodeY(l.top)).toBeCloseTo(3);
    expect(nav.nodeX(l.top)).toBeGreaterThan(8);

    const up = route(nav, [5, 0, 8], [0, 3, -6]);
    expect(up.result).toBe('found');
    // It goes round to the foot of the ramp and up it.
    expect(up.pts.some((p) => Math.abs(p[0]!) < 1 && p[2]! > 1)).toBe(true);
    expect(up.pts.at(-1)![1]).toBeCloseTo(3);

    // Onto the ladder's platform: up the ladder, its foot and top both waypoints.
    const climb = route(nav, [4, 0, -6], [11, 3, -6]);
    expect(climb.result).toBe('found');
    const footAt = climb.pts.findIndex((p) => Math.abs(p[1]!) < 0.1 && Math.abs(p[0]! - 7.5) < 0.6);
    expect(footAt).toBeGreaterThanOrEqual(0);
    expect(climb.pts[footAt + 1]![1]).toBeCloseTo(3);
    expect(climb.pts[footAt + 1]![0]).toBeGreaterThan(8);
    // And back down it.
    const down = route(nav, [11, 3, -6], [4, 0, -6]);
    expect(down.result).toBe('found');
    expect(down.pts.at(-1)![1]).toBeCloseTo(0);
  });

  it("doesn't link a player-only ladder (a lookout's)", () => {
    const world = makeWorld({
      boxes: [aabb(8, 0, -9, 14, 3, -3)],
      ladders: [{ x: 8, z: -6, yaw: -Math.PI / 2, halfWidth: 0.3, bottom: 0, top: 3 }],
    });
    const nav = new NavGrid(world);
    expect(nav.component[nav.nearest(11, 3, -6)]).not.toBe(nav.component[nav.nearest(0, 0, 8)]);
  });

  it('reaches a floor under a terrain hole down a ramp, and not one under the ground', () => {
    // Cells over x 0..8, z −12..0 are a hole; a floor 3 m down under it, and a ramp down
    // into it from z = 0. The same floor beyond the hole, to z = −20, is underground.
    const holes = new Uint8Array(100);
    for (let j = 2; j < 5; j++) for (let i = 5; i < 7; i++) holes[j * 10 + i] = 1;
    const terrain = {
      minX: -20,
      minZ: -20,
      cellSize: 4,
      cols: 10,
      rows: 10,
      heights: Array(121).fill(0),
      holes,
    };
    const floor = aabb(0, -3.2, -20, 8, -3, 0);
    const ramp = { x: 4, z: -4, hx: 2, hz: 4, yaw: 0, bottom: -3.2, low: -3, high: 0 };
    const nav = new NavGrid(makeWorld({ terrain, boxes: [floor], ramps: [ramp] }));
    const ground = nav.nearest(4, 0, 6);
    const basement = nav.nearest(4, -3, -10);
    expect(nav.nodeY(basement)).toBeCloseTo(-3);
    expect(nav.component[basement]).toBe(nav.component[ground]);
    expect(layersAt(nav, 4.25, -16.25)).toBe(1);
    expect(nav.nodeY(nav.nearest(4, 0, -16))).toBeCloseTo(0);

    const shut = new NavGrid(makeWorld({ terrain, boxes: [floor] }));
    expect(shut.component[shut.nearest(4, -3, -10)]).not.toBe(
      shut.component[shut.nearest(4, 0, 6)],
    );
  });

  it('has a column under a roof as well as the roof', () => {
    // A shelter: four posts and a roof at 2.4 m.
    const posts = [-2, 2].flatMap((x) =>
      [-2, 2].map((z) => aabb(x - 0.1, 0, z - 0.1, x + 0.1, 2.4, z + 0.1)),
    );
    const nav = new NavGrid(makeWorld({ boxes: [...posts, aabb(-2.2, 2.4, -2.2, 2.2, 2.6, 2.2)] }));
    expect(layersAt(nav, 0.25, 0.25)).toBe(2);
    expect(nav.nodeY(nav.nearest(0, 2.6, 0))).toBeCloseTo(2.6);
  });

  it('marks how clear the ground is, and none under a roof (AI-23)', () => {
    // A wall along z = 0, and a roof 3 m up over x > 8.
    const nav = new NavGrid(
      makeWorld({ boxes: [aabb(-6, 0, -0.2, 6, 3, 0.2), aabb(8, 3, -10, 18, 3.2, 10)] }),
    );
    const at = (x: number, z: number) => nav.clearance[nav.nearest(x, 0, z)]!;
    expect(at(0, 0.75)).toBeLessThanOrEqual(2);
    expect(at(0, 8)).toBeGreaterThan(at(0, 3));
    expect(at(0, 8)).toBeGreaterThanOrEqual(12);
    expect(at(12, 0)).toBe(0);
  });

  it('marks cover by the way it hides from, low or tall, and none in the open (AI-32)', () => {
    // A tall wall along z = 0 and a 1.1 m crate at (10, 10); glass along z = −10.
    const world = makeWorld({
      boxes: [aabb(-6, 0, -0.2, 6, 3, 0.2), aabb(9.5, 0, 9.5, 10.5, 1.1, 10.5)],
      glass: [{ x: 0, y: 0, z: -10, yaw: 0, width: 12, height: 3, thickness: 0.1 }],
    });
    const nav = new NavGrid(world);
    const at = (x: number, z: number) => nav.cover[nav.nearest(x, 0, z)]!;
    // Directions: +x, +z, −x, −z, then the diagonals.
    const NORTH = 1 << 3;
    const SOUTH = 1 << 1;
    expect(at(0, 0.75) & NORTH).toBe(NORTH);
    expect(at(0, 0.75) & SOUTH).toBe(0);
    expect(at(0, -0.75) & SOUTH).toBe(SOUTH);
    expect(at(10.25, 11.25) & NORTH).toBe(NORTH);
    // Seen over the crate standing, not over the wall (AI-32b).
    const over = (x: number, z: number) => nav.over[nav.nearest(x, 0, z)]!;
    expect(over(10.25, 11.25) & NORTH).toBe(NORTH);
    expect(over(0, 0.75)).toBe(0);
    expect(at(0, 6)).toBe(0);
    // Glass stops a body (no way through it) but hides nothing.
    expect(nav.neighbor(nav.nearest(0, 0, -9.75), 3)).toBe(-1);
    expect(at(0, -9.75)).toBe(0);
  });

  it('keeps 1 m doorways open however the grid lines up', () => {
    for (const offset of [0, 0.1, 0.2, 0.3, 0.4]) {
      // A wall along x = 0 with a 1 m gap.
      const gap = offset - 0.5;
      const world = makeWorld({
        boxes: [aabb(-0.1, 0, -20, 0.1, 3, gap), aabb(-0.1, 0, gap + 1, 0.1, 3, 20)],
      });
      const nav = new NavGrid(world);
      const { result, pts } = route(nav, [-5, 0, 10], [5, 0, 10]);
      expect(result, `offset ${offset}`).toBe('found');
      // Through the gap, not round the end of the wall.
      expect(length(pts)).toBeLessThan(30);
    }
  });

  it('never walks through a fence of thin bars, however the grid lines up', () => {
    for (let i = 0; i < 25; i++) {
      const nav = new NavGrid(makeWorld({ boxes: fenceAt(i * 0.02) }));
      const a = nav.nearest(0, 0, -5);
      const b = nav.nearest(0, 0, 5);
      expect(nav.component[a]).not.toBe(nav.component[b]);
    }
  });

  it("doesn't link up steep terrain", () => {
    // A ridge along x = 0 with 60° sides between flat ground.
    const terrain = HeightGrid.fromFunction(-20, -20, 1, 40, 40, (x) =>
      Math.max(0, 6 - Math.abs(x) * Math.tan((60 * Math.PI) / 180)),
    );
    const heights = Array.from({ length: 41 * 41 }, (_, k) =>
      terrain.corner(k % 41, Math.floor(k / 41)),
    );
    const nav = new NavGrid(
      makeWorld({ terrain: { minX: -20, minZ: -20, cellSize: 1, cols: 40, rows: 40, heights } }),
    );
    const west = nav.nearest(-10, 0, 0);
    const east = nav.nearest(10, 0, 0);
    expect(nav.component[west]).not.toBe(nav.component[east]);
  });
});

describe('pockets', () => {
  /** Thin walls 2 m tall round a square of inner side `side` centered on the origin. */
  const ring = (side: number): BoxDef[] => {
    const h = side / 2;
    const t = 0.1;
    return [
      aabb(-h - t, 0, -h - t, h + t, 2, -h),
      aabb(-h - t, 0, h, h + t, 2, h + t),
      aabb(-h - t, 0, -h, -h, 2, h),
      aabb(h, 0, -h, h + t, 2, h),
    ];
  };
  const sizeAt = (nav: NavGrid, x: number, z: number): number =>
    nav.componentSizes[nav.component[nav.nearest(x, 0, z)]!]!;

  it('looks past a pocket of a few nodes to the real area alongside', () => {
    // 1.2 m inside: a node or few the grid leaves walkable, with no way out.
    const nav = new NavGrid(makeWorld({ boxes: ring(1.2) }));
    expect(sizeAt(nav, 0, 0)).toBeGreaterThan(1000);
  });

  it('keeps a body in a small room that is a real place', () => {
    const nav = new NavGrid(makeWorld({ boxes: ring(3) }));
    const inside = sizeAt(nav, 0, 0);
    expect(inside).toBeGreaterThan(8);
    expect(inside).toBeLessThan(100);
  });
});

describe('gaps', () => {
  /** A wall along x = 0 with a gap this wide at z = mid, and whether a way goes through it. */
  const through = (gap: number, mid: number, thick = 1.2): boolean => {
    const half = gap / 2;
    const wall = [
      aabb(-thick, 0, -19.9, thick, 2.5, mid - half),
      aabb(-thick, 0, mid + half, thick, 2.5, 19.9),
    ];
    const nav = new NavGrid(makeWorld({ boxes: wall }));
    return route(nav, [-4.25, 0, 0.25], [4.25, 0, 0.25]).result === 'found';
  };

  it('narrower than a body are no way through, however the grid falls on them', () => {
    for (const gap of [0.45, 0.5, 0.55, 0.6, 0.65])
      for (let mid = 0; mid < 0.5; mid += 0.05)
        expect(through(gap, mid), `${gap} at ${mid}`).toBe(false);
  });

  it('a doorway wide are, however the grid falls on them', () => {
    for (const thick of [0.1, 1.2])
      for (let mid = 0; mid < 0.5; mid += 0.05)
        expect(through(1, mid, thick), `${thick} at ${mid}`).toBe(true);
  });
});

describe('findPath', () => {
  it('keeps a little off the end of a rail it turns round', () => {
    // A rail 1 m up, ending at z = 4; round its end and back.
    const nav = new NavGrid(makeWorld({ boxes: [aabb(1.49, 1, -19.9, 1.55, 1.05, 4)] }));
    for (const to of [3.75, 3.25, 2.75, 1.25, -2.25])
      for (const x of [3.25, 4.25, 6.25]) {
        const { result, pts } = route(nav, [1.25, 0, -6.25], [x, 0, to]);
        expect(result).toBe('found');
        const k = pts.findIndex((p) => p[0]! > 1.52);
        const [a, b] = [pts[k - 1]!, pts[k]!];
        // Where that leg crosses the rail's line.
        const z = a[2]! + ((b[2]! - a[2]!) * (1.52 - a[0]!)) / (b[0]! - a[0]!);
        expect(z, `to ${x}, ${to}`).toBeGreaterThan(4.14);
      }
  });

  it('goes straight across open ground in one leg', () => {
    const nav = new NavGrid(makeWorld());
    const { result, pts } = route(nav, [-10, 0, -10], [12, 0, 7]);
    expect(result).toBe('found');
    expect(pts).toHaveLength(2);
  });

  it('goes round a wall, and straight() refuses to go through it', () => {
    const nav = new NavGrid(makeWorld({ boxes: [aabb(-0.1, 0, -10, 0.1, 3, 10)] }));
    const { result, pts } = route(nav, [-5, 0, 0], [5, 0, 0]);
    expect(result).toBe('found');
    expect(pts.length).toBeGreaterThan(2);
    // Round one end of the wall.
    expect(pts.some((p) => Math.abs(p[2]!) >= 10)).toBe(true);
    expect(straight(nav, new CellWalk(), nav.nearest(-5, 0, 0), nav.nearest(5, 0, 0))).toBe(false);
    expect(straight(nav, new CellWalk(), nav.nearest(-5, 0, 12), nav.nearest(5, 0, 12))).toBe(true);
  });

  it('gets as close as it can to somewhere it can never reach', () => {
    // A closed pen.
    const nav = new NavGrid(
      makeWorld({
        boxes: [
          aabb(-3, 0, -3, 3, 3, -2.8),
          aabb(-3, 0, 2.8, 3, 3, 3),
          aabb(-3, 0, -3, -2.8, 3, 3),
          aabb(2.8, 0, -3, 3, 3, 3),
        ],
      }),
    );
    const { result, pts } = route(nav, [10, 0, 0], [0, 0, 0]);
    expect(result).toBe('partial');
    const end = pts.at(-1)!;
    expect(Math.hypot(end[0]!, end[2]!)).toBeLessThan(4);
  });
});

describe('NavGrid and deep water (MT-1)', () => {
  /** A river along z down the middle, deeper than 1.2 m for |x| < about 6.4. */
  function river(parts: Partial<WorldDef> = {}): CollisionWorld {
    const heights = Array.from({ length: 121 }, (_, k) =>
      Math.abs(-20 + 4 * (k % 11)) <= 4 ? -3 : 0,
    );
    return makeWorld({
      terrain: { minX: -20, minZ: -20, cellSize: 4, cols: 10, rows: 10, heights },
      water: [{ x: 0, z: 0, hx: 20, hz: 20, yaw: 0, level: 0 }],
      ...parts,
    });
  }

  it('has no ground under deep water, so the banks are apart', () => {
    const nav = new NavGrid(river());
    expect(layersAt(nav, 0.25, 0.25)).toBe(0);
    expect(layersAt(nav, 6.25, 0.25)).toBe(0);
    expect(layersAt(nav, 6.75, 0.25)).toBe(1);
    expect(layersAt(nav, -10, 0)).toBe(1);
    expect(nav.componentSizes).toHaveLength(2);
  });

  it('crosses on a bridge', () => {
    const nav = new NavGrid(river({ boxes: [aabb(-10, -0.2, -1, 10, 0, 1)] }));
    expect(layersAt(nav, 0.25, 0.25)).toBe(1);
    expect(nav.componentSizes).toHaveLength(1);
    const { result } = route(nav, [-12, 0, 8], [12, 0, 8]);
    expect(result).toBe('found');
  });
});

describe('paths and wading water (2026-11-16)', () => {
  /** Flat ground under a pool 1 m deep, |x| < hx and |z| < 3. */
  const pool = (hx: number) => makeWorld({ water: [{ x: 0, z: 0, hx, hz: 3, yaw: 0, level: 1 }] });

  it('goes round a pool when that takes less time than wading at 70%', () => {
    // Straight: 12 m dry + 16 m wading (as 22.9) = 34.9; round its corners about 30.
    const nav = new NavGrid(pool(8));
    expect(nav.wading[nav.nearest(0, 0, 0)]).toBe(1);
    const { result, pts } = route(nav, [-14, 0, 0], [14, 0, 0]);
    expect(result).toBe('found');
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, , az] = pts[i]!;
      const [bx, , bz] = pts[i + 1]!;
      for (let t = 0; t <= 1; t += 0.05) {
        const x = ax! + (bx! - ax!) * t;
        const z = az! + (bz! - az!) * t;
        expect(Math.abs(x) < 7.9 && Math.abs(z) < 2.9).toBe(false);
      }
    }
  });

  it('wades through when there is no way round', () => {
    const nav = new NavGrid(pool(20));
    expect(route(nav, [0, 0, -12], [0, 0, 12]).result).toBe('found');
  });
});
