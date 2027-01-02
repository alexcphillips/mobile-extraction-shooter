import { describe, expect, it } from 'vitest';
import { CollisionWorld, type BoxDef, type WorldDef } from '../world/collision-world';
import { bakeNav, readNavBake, worldFingerprint } from './bake';
import { NavGrid } from './nav-grid';

function box(x: number, y: number, z: number, hx: number, hy: number, hz: number): BoxDef {
  return { x, y, z, hx, hy, hz, yaw: 0 };
}

/** A two-floor house with a door and a stair, on rolling ground. */
function def(): WorldDef {
  const heights = Array.from({ length: 121 }, (_, i) => Math.sin(i * 0.7) * 0.3);
  return {
    terrain: { minX: -20, minZ: -20, cellSize: 4, cols: 10, rows: 10, heights },
    boxes: [
      box(0, 3, 0, 6, 0.1, 6), // upper floor
      box(-6, 1.5, 0, 0.1, 1.5, 6),
      box(6, 1.5, 3, 0.1, 1.5, 3),
      box(6, 1.5, -4, 0.1, 1.5, 2),
    ],
    ramps: [{ x: 0, z: -8, hx: 1, hz: 3, yaw: 0, bottom: 0, low: 0, high: 3.1 }],
    ladders: [],
    doors: [
      {
        x: 6,
        y: 0,
        z: -1,
        width: 1,
        height: 2.1,
        thickness: 0.05,
        hinge: 'left',
        key: undefined,
        yaw: Math.PI / 2,
        open: false,
      },
    ],
  };
}

describe('nav bake (PT-17)', () => {
  it('reads back to the same grid as a live build', () => {
    const d = def();
    const live = new NavGrid(new CollisionWorld(d));
    const bytes = bakeNav(live, worldFingerprint(d));
    const baked = readNavBake(bytes);
    expect(baked?.fingerprint).toBe(worldFingerprint(d));
    const loaded = new NavGrid(new CollisionWorld(d), baked);
    expect(loaded.nodeCount).toBe(live.nodeCount);
    expect([...loaded.heights]).toEqual([...live.heights]);
    // the heights are packed, not stored: most are the terrain's own and left out
    expect(baked!.heights.kind.filter((k) => k === 0).length).toBeGreaterThan(live.nodeCount / 2);
    expect(baked!.heights.cm.length + baked!.heights.raw.length).toBeLessThan(live.nodeCount / 2);
    expect([...loaded.links]).toEqual([...live.links]);
    expect([...loaded.columnStart]).toEqual([...live.columnStart]);
    expect([...loaded.nodeColumn]).toEqual([...live.nodeColumn]);
    expect([...loaded.component]).toEqual([...live.component]);
    expect([...loaded.clearance]).toEqual([...live.clearance]);
    expect([...loaded.cover]).toEqual([...live.cover]);
    expect([...loaded.over]).toEqual([...live.over]);
    expect(loaded.regions.count).toBe(live.regions.count);
    expect(loaded.regions.parts()).toEqual(live.regions.parts());
    // Locking the door cuts the same links on both.
    loaded.setDoorLocked(0, true);
    live.setDoorLocked(0, true);
    expect([...loaded.links]).toEqual([...live.links]);
  });

  it('fingerprints follow any change to the world', () => {
    const a = def();
    const b = def();
    expect(worldFingerprint(a)).toBe(worldFingerprint(b));
    (b.boxes[1] as { hx: number }).hx = 0.11;
    expect(worldFingerprint(a)).not.toBe(worldFingerprint(b));
  });

  it('refuses bytes it does not read', () => {
    const live = new NavGrid(new CollisionWorld(def()));
    const bytes = bakeNav(live, worldFingerprint(def()));
    // Up to its last three bytes are padding, missed by nobody.
    expect(readNavBake(bytes.subarray(0, bytes.length - 4))).toBeNull();
    const wrong = bytes.slice();
    wrong[4] = 99; // version
    expect(readNavBake(wrong)).toBeNull();
  });
});
