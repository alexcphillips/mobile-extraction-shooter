import { afterEach, describe, expect, it } from 'vitest';
import { CollisionWorld, type BoxDef, type DoorDef, type WorldDef } from '../world/collision-world';
import { NavGrid } from './nav-grid';
import { findPath } from './path';
import { REGIONS } from './regions';

/** A flat square map `half` meters each way from the middle. */
function makeWorld(half: number, parts: Partial<WorldDef> = {}): CollisionWorld {
  const n = (half / 4) * 2;
  return new CollisionWorld({
    terrain: {
      minX: -half,
      minZ: -half,
      cellSize: 4,
      cols: n,
      rows: n,
      heights: Array((n + 1) ** 2).fill(0),
    },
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

function path(
  nav: NavGrid,
  a: number[],
  b: number[],
  greed = 1,
): { result: string; pts: number[][] } {
  const out: number[] = [];
  const result = findPath(
    nav,
    nav.nearest(a[0]!, a[1]!, a[2]!),
    nav.nearest(b[0]!, b[1]!, b[2]!),
    out,
    undefined,
    greed,
  );
  const pts: number[][] = [];
  for (let i = 0; i < out.length; i += 3) pts.push(out.slice(i, i + 3));
  return { result, pts };
}

const longPath = REGIONS.longPath;
afterEach(() => {
  REGIONS.longPath = longPath;
});

describe('the coarse graph (DS-4)', () => {
  // Walls across the map every 10 m, each open at one end, the ends alternating: the way
  // from the south to the north snakes about 800 m.
  const half = 50;
  const walls: BoxDef[] = [];
  for (let k = 1; k < 10; k++) {
    const z = -half + 10 * k;
    walls.push(
      k % 2
        ? aabb(-half, 0, z - 0.2, half - 4, 3, z + 0.2)
        : aabb(-half + 4, 0, z - 0.2, half, 3, z + 0.2),
    );
  }
  const snake = new NavGrid(makeWorld(half, { boxes: walls }));

  it('cuts every walkable patch of a tile into its own region, and every node has one', () => {
    const r = snake.regions;
    expect(r.count).toBeGreaterThan(50);
    for (let n = 0; n < snake.nodeCount; n++) expect(r.region[n]).toBeLessThan(r.count);
    // The two sides of a wall in one tile are two regions.
    const south = snake.nearest(0, 0, -41);
    const north = snake.nearest(0, 0, -39);
    expect(r.region[south]).not.toBe(r.region[north]);
  });

  it('finds a long snaking way the search alone ran out of budget on', () => {
    const from = [0, 0, -45];
    const to = [0, 0, 45];
    REGIONS.longPath = Infinity;
    expect(path(snake, from, to).result).toBe('partial');
    REGIONS.longPath = longPath;
    for (const greed of [1, 2]) {
      const { result, pts } = path(snake, from, to, greed);
      expect(result).toBe('found');
      // Through each wall's gap in turn.
      for (let k = 1; k < 10; k++) {
        const z = -half + 10 * k;
        const gapX = k % 2 ? half - 2 : -half + 2;
        const crossing = pts.findIndex((p, i) => i > 0 && (pts[i - 1]![2]! - z) * (p[2]! - z) <= 0);
        expect(crossing).toBeGreaterThan(0);
        expect(Math.abs(pts[crossing]![0]! - gapX)).toBeLessThan(6);
      }
    }
  });

  it('plans a short way exactly as before', () => {
    const nav = new NavGrid(
      makeWorld(half, { boxes: [aabb(-5, 0, -1, 5, 3, 1), aabb(10, 0, 5, 12, 3, 15)] }),
    );
    const before = ((REGIONS.longPath = Infinity), path(nav, [0, 0, -12], [8, 0, 14]));
    REGIONS.longPath = longPath;
    expect(path(nav, [0, 0, -12], [8, 0, 14])).toEqual(before);
  });

  it('closes a locked door’s edge, and opens it again unlocked', () => {
    const door: DoorDef = {
      x: 0,
      y: 0,
      z: 5,
      yaw: 0,
      width: 1.2,
      height: 2.1,
      thickness: 0.05,
      hinge: 'left',
      key: 'key',
      open: false,
    };
    const nav = new NavGrid(
      makeWorld(half, {
        boxes: [aabb(-half, 0, 4.9, -0.6, 3, 5.1), aabb(0.6, 0, 4.9, half, 3, 5.1)],
        doors: [door],
      }),
    );
    const a = nav.nearest(-30, 0, -30);
    const b = nav.nearest(30, 0, 30);
    expect(nav.regions.route(a, b, 30, 0, 30)).toBeGreaterThan(REGIONS.longPath);
    // The door's links are always between regions, never inside one.
    const north = nav.nearest(0, 0, 4);
    const south = nav.nearest(0, 0, 6);
    expect(nav.regions.region[north]).not.toBe(nav.regions.region[south]);

    nav.setDoorLocked(0, true);
    expect(nav.regions.route(a, b, 30, 0, 30)).toBe(-1);
    nav.updateComponents();
    expect(path(nav, [-30, 0, -30], [30, 0, 30]).result).toBe('partial');

    nav.setDoorLocked(0, false);
    nav.updateComponents();
    const { result, pts } = path(nav, [-30, 0, -30], [30, 0, 30]);
    expect(result).toBe('found');
    expect(pts.some((p) => Math.abs(p[0]!) < 1 && Math.abs(p[2]! - 5) < 1.5)).toBe(true);
  });

  it('goes a long way to a ladder and up it', () => {
    // A 3 m platform far off with only a ladder up its west face.
    const nav = new NavGrid(
      makeWorld(half, {
        boxes: [aabb(30, 0, 27, 36, 3, 33)],
        ladders: [{ x: 30, z: 30, yaw: -Math.PI / 2, halfWidth: 0.3, bottom: 0, top: 3, ai: true }],
      }),
    );
    const { result, pts } = path(nav, [-40, 0, -40], [34, 3, 30]);
    expect(result).toBe('found');
    const footAt = pts.findIndex((p) => Math.abs(p[1]!) < 0.1 && Math.abs(p[0]! - 29.5) < 0.6);
    expect(footAt).toBeGreaterThanOrEqual(0);
    expect(pts[footAt + 1]![1]).toBeCloseTo(3);
    expect(pts.at(-1)![1]).toBeCloseTo(3);
  });
});
