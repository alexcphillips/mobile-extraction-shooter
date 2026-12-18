import { CollisionWorld, type BoxDef } from '@mes/shared';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadMap } from '../content';
import {
  Baker,
  applyBake,
  bakeFileKey,
  bakeKey,
  bakeParts,
  bakeThings,
  decodeBake,
  encodeBake,
  Shading,
  gridPieces,
  splitFaces,
  StandingLight,
  thingCount,
} from './light-bake';
import { buildMap } from './map';
import { DEFAULT_LIGHT } from './shade';

/** A flat 40 m square of ground with the given boxes on it. */
function world(boxes: BoxDef[]): CollisionWorld {
  const cols = 20;
  return new CollisionWorld({
    terrain: {
      minX: -20,
      minZ: -20,
      cellSize: 2,
      cols,
      rows: cols,
      heights: new Array((cols + 1) * (cols + 1)).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
  });
}

const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number): BoxDef => ({
  x,
  y,
  z,
  hx,
  hy,
  hz,
  yaw: 0,
});

describe('baked light (LT-2)', () => {
  it('darkens what a roof covers and corners, not open ground', () => {
    // a roof on four posts over (0, 0), and a lone wall at x = 10
    const b = new Baker(
      world([
        box(0, 3, 0, 4, 0.1, 4),
        ...[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => box(sx * 3.9, 1.5, sz * 3.9, 0.1, 1.5, 0.1)),
        ),
        box(10, 1.5, 0, 0.1, 1.5, 6),
      ]),
      DEFAULT_LIGHT,
    );
    const open = b.at(-12, 0.03, -12, 0, 1, 0);
    const roofed = b.at(0, 0.03, 0, 0, 1, 0);
    const wallBase = b.at(9.8, 0.03, 0, 0, 1, 0);
    expect(open).toBeCloseTo(1, 2);
    expect(roofed).toBeLessThan(0.7);
    expect(wallBase).toBeLessThan(open);
    expect(wallBase).toBeGreaterThan(roofed);
  });

  it('a bake applies to the map it was made from, and a changed map ignores it', () => {
    const map = loadMap('tutorial');
    const view = buildMap(map);
    const parts = bakeParts(view);
    const b = new Baker(new CollisionWorld(map.world), map.environment.light);
    const chunks = parts.chunks.map((g) => b.chunk(g, new Map()));
    const file = encodeBake(bakeKey(map, parts), chunks, bakeThings(b, parts));
    expect(bakeFileKey(file)).toBe(bakeKey(map, parts));

    // A box moved: the key changes, so the file is stale and nothing is touched.
    const moved = structuredClone(map);
    (moved.world.boxes[0] as { x: number }).x += 0.5;
    const stale = buildMap(moved);
    const before = bakeMean(bakeParts(stale).chunks);
    expect(applyBake(moved, stale, file)).toBe(false);
    expect(bakeMean(bakeParts(stale).chunks)).toBe(before);

    // The map as baked: applied, and only ever darker, doors too. The colors themselves are
    // left as they were, for a flash to light (LT-4).
    const colors = colorSum(parts.chunks);
    expect(bakeMean(parts.chunks)).toBe(1);
    expect(parts.doors.length).toBeGreaterThan(0);
    expect(applyBake(map, view, file)).toBe(true);
    expect(bakeMean(parts.chunks)).toBeLessThan(1);
    expect(bakeMean(parts.doors.map((d) => d.mesh.geometry))).toBeLessThan(1);
    // (split faces weigh the mean a little differently, but nothing is darkened)
    expect(colorSum(parts.chunks)).toBeCloseTo(colors, 1);
  });
});

describe('what moves takes the darkness where it stands (LT-2b)', () => {
  const roofed = () =>
    world([
      box(0, 3, 0, 4, 0.1, 4),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => box(sx * 3.9, 1.5, sz * 3.9, 0.1, 1.5, 0.1))),
    ]);

  it('is off (no darkening) until the bake is applied', () => {
    const l = new StandingLight(roofed(), DEFAULT_LIGHT);
    expect(l.at(0, 1.2, 0)).toBe(1);
    l.on = true;
    expect(l.at(0, 1.2, 0)).toBeLessThan(0.7);
    expect(l.at(-12, 1.2, -12)).toBeCloseTo(1, 2);
  });

  it('casts once per cell and floor, then looks it up', () => {
    const l = new StandingLight(roofed(), DEFAULT_LIGHT);
    l.on = true;
    const first = l.at(0.2, 1.2, 0.2);
    expect(l.at(0.7, 1.3, 0.9)).toBe(first); // the same cell
    expect(l.casts).toBe(1);
    l.at(1.2, 1.2, 0.2); // the next cell over
    l.at(0.2, 4.2, 0.2); // the floor above
    expect(l.casts).toBe(3);
  });

  it('starts where it stands, then eases as it moves', () => {
    const l = new StandingLight(roofed(), DEFAULT_LIGHT);
    l.on = true;
    const s = new Shading();
    const under = s.update(l, 0, 1.2, 0, 1 / 60);
    expect(under).toBeLessThan(0.7);
    // walked out into the open: seen at the next sample (a quarter second), then brighter a
    // little at a time, there within a second or so
    let v = under;
    for (let i = 0; i < 30; i++) v = s.update(l, -12, 1.2, -12, 1 / 60);
    expect(v).toBeGreaterThan(under);
    expect(v).toBeLessThan(0.95);
    for (let i = 0; i < 120; i++) v = s.update(l, -12, 1.2, -12, 1 / 60);
    expect(v).toBeCloseTo(1, 2);
  });
});

describe('splitting a face (LT-2)', () => {
  it('cuts a face on the world grid, covering it exactly, wound as it was', () => {
    const face = [1, 0, 1, 9, 0, 1, 1, 0, -7]; // up-facing: (b - a) × (c - a) points +y
    const col = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    const pieces = gridPieces(face, 0, null);
    const split = splitFaces([...face, ...face.map((v) => v + 10)], [...col, ...col], [0, pieces]);
    const { pos, col: c } = split!;
    expect(pos.length / 9).toBe(pieces + 1);
    let area = 0;
    for (let t = 0; t < 9 * pieces; t += 9) {
      const bx = pos[t + 3]! - pos[t]!,
        bz = pos[t + 5]! - pos[t + 2]!;
      const cx = pos[t + 6]! - pos[t]!,
        cz = pos[t + 8]! - pos[t + 2]!;
      const ny = bz * cx - bx * cz;
      expect(ny).toBeGreaterThan(0);
      area += ny / 2;
      // every piece inside one cell of the world's grid (2 m on a face this size)
      const xs = [pos[t]! / 2, pos[t + 3]! / 2, pos[t + 6]! / 2];
      const zs = [pos[t + 2]! / 2, pos[t + 5]! / 2, pos[t + 8]! / 2];
      expect(Math.floor(Math.min(...xs) + 1e-6)).toBe(Math.ceil(Math.max(...xs) - 1e-6) - 1);
      expect(Math.floor(Math.min(...zs) + 1e-6)).toBe(Math.ceil(Math.max(...zs) - 1e-6) - 1);
    }
    expect(area).toBeCloseTo(32, 5);
    // the face after it, untouched, last
    expect([...pos.slice(9 * pieces)]).toEqual(face.map((v) => v + 10));
    expect(c!.every((v) => v === 0.5)).toBe(true);
  });

  it('refuses a listed count the cut does not give', () => {
    const face = [0, 0, 0, 4, 0, 0, 0, 0, -4];
    expect(splitFaces(face, null, [0, gridPieces(face, 0, null) + 1])).toBeNull();
  });

  it('cuts a long sliver across its length, not into thinner slivers', () => {
    // the street fan: 14 m long, 2 m wide at its end
    const face = [0, 0, 0, -14, 0, 2, -14, 0, 0];
    let longest = 0;
    const pos = splitFaces(face, null, [0, gridPieces(face, 0, null)])!.pos;
    for (let t = 0; t < pos.length; t += 9)
      for (let k = 0; k < 9; k += 3) {
        const a = k,
          b = (k + 3) % 9;
        longest = Math.max(
          longest,
          Math.hypot(pos[t + a]! - pos[t + b]!, pos[t + a + 2]! - pos[t + b + 2]!),
        );
      }
    expect(longest).toBeLessThan(3); // a 2 m cell's diagonal
  });
});

/** Mean `bake` over every vertex: 1 unbaked. */
function bakeMean(chunks: readonly THREE.BufferGeometry[]): number {
  let s = 0;
  let n = 0;
  for (const g of chunks) {
    // a chunk's is the fourth byte of its packed colors (PF-7)
    const c = g.getAttribute('color') as THREE.BufferAttribute;
    const b = c.itemSize === 4 ? c : (g.getAttribute('bake') as THREE.BufferAttribute);
    for (let i = 0; i < b.count; i++) s += b.itemSize === 4 ? b.getW(i) : b.getX(i);
    n += b.count;
  }
  return s / Math.max(1, n);
}

/** Mean vertex color: a bake splits faces, so a sum would grow with the vertex count. */
function colorSum(chunks: readonly THREE.BufferGeometry[]): number {
  let s = 0;
  let n = 0;
  for (const g of chunks) {
    const c = g.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < c.count; i++) s += c.getX(i) + c.getY(i) + c.getZ(i);
    n += c.count * 3;
  }
  return s / Math.max(1, n);
}

describe('the bake file (PF-3)', () => {
  it('reads back what was written: splits, sealed runs and things exactly, light within a step', () => {
    const map = loadMap('tutorial');
    const parts = bakeParts(buildMap(map));
    const chunks = parts.chunks.map((g, k) => ({
      splits: k ? [3, 4, 10, 2, 200, 129] : [],
      values: Uint8Array.from(
        { length: g.getAttribute('position').count },
        (_, i) => (i * 37 + k * 11) % 256,
      ),
      sealed:
        k === 1 ? [{ box: [-1.5, 0, 2, 3, 4.25, 5], runs: [0, 1, 127, 16_384, 2 ** 31, 300] }] : [],
    }));
    const things = Uint8Array.from({ length: thingCount(parts) }, (_, i) => (i * 7) % 256);
    const file = encodeBake(7, chunks, things);
    expect(bakeFileKey(file)).toBe(7);
    const back = decodeBake(file, parts)!;
    expect(back).not.toBeNull();
    for (const [k, c] of chunks.entries()) {
      const b = back.chunks[k]!;
      expect(b.splits).toEqual(c.splits);
      expect(b.sealed).toEqual(c.sealed);
      expect(b.values.length).toBe(c.values.length);
      const worst = c.values.reduce((m, v, i) => Math.max(m, Math.abs(b.values[i]! - v)), 0);
      expect(worst).toBeLessThanOrEqual(1);
    }
    expect([...back.things]).toEqual([...things]);

    // full light and full dark come back exact
    const ends = chunks.map((c) => ({ ...c, values: c.values.map((v) => (v % 2) * 255) }));
    const endsBack = decodeBake(encodeBake(7, ends, things), parts)!;
    endsBack.chunks.forEach((c, k) => expect([...c.values]).toEqual([...ends[k]!.values]));

    // a file cut short or with bytes left over reads as nothing
    expect(decodeBake(file.subarray(0, file.length - 1), parts)).toBeNull();
    expect(decodeBake(Uint8Array.of(...file, 0), parts)).toBeNull();
  });
});
