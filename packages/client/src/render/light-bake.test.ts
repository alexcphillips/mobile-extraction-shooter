import { CollisionWorld, type BoxDef, type GlassDef } from '@mes/shared';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ensureMaps, loadMap } from '../content';
import {
  Baker,
  applyBake,
  bakeFileKey,
  bakeKey,
  bakeParts,
  bakeThings,
  byteLight,
  decodeBake,
  encodeBake,
  Shading,
  gridPieces,
  indoorLight,
  lightByte,
  splitFaces,
  StandingLight,
  thingCount,
} from './light-bake';
import { buildMap } from './map';
import { DEFAULT_LIGHT } from './shade';
import { WallCuts } from './wall-cuts';

// Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
beforeAll(() => ensureMaps());

/** A flat 40 m square of ground with the given boxes on it. */
function world(boxes: BoxDef[], glass: GlassDef[] = []): CollisionWorld {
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
    glass,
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

  it('a window lights the room behind it, most beside it, and not the street', () => {
    // a roofed room 8 m square, a hole in its −z wall (away from the sun) 2 m wide
    const room = [
      box(0, 3.1, 0, 4.2, 0.1, 4.2),
      box(0, 1.5, 4.1, 4.2, 1.5, 0.1),
      box(4.1, 1.5, 0, 0.1, 1.5, 4.2),
      box(-4.1, 1.5, 0, 0.1, 1.5, 4.2),
      box(-2.6, 1.5, -4.1, 1.6, 1.5, 0.1),
      box(2.6, 1.5, -4.1, 1.6, 1.5, 0.1),
      box(0, 0.5, -4.1, 1, 0.5, 0.1),
      box(0, 2.6, -4.1, 1, 0.4, 0.1),
    ];
    const pane = { x: 0, y: 1, z: -4.1, yaw: Math.PI, width: 2, height: 1.2, thickness: 0.05 };
    const bare = new Baker(world(room), DEFAULT_LIGHT);
    const glazed = new Baker(world(room, [pane]), DEFAULT_LIGHT);
    const near = glazed.at(0, 0.03, -2.5, 0, 1, 0);
    const far = glazed.at(0, 0.03, 3, 0, 1, 0);
    expect(near).toBeGreaterThan(bare.at(0, 0.03, -2.5, 0, 1, 0) + 0.05);
    expect(near).toBeGreaterThan(far + 0.05);
    expect(far).toBeGreaterThanOrEqual(bare.at(0, 0.03, 3, 0, 1, 0));
    expect(glazed.at(0, 0.03, -6, 0, 1, 0)).toBeCloseTo(bare.at(0, 0.03, -6, 0, 1, 0), 5);
  });

  it('in a light area a lamp lights its room and the next through the door, and nothing else does', () => {
    // two sealed rooms 8 m square side by side, a doorway 2 m wide in the wall between (x = 0)
    const rooms = [
      box(0, 3.1, 0, 8.2, 0.1, 4.2),
      box(0, 1.5, 4.1, 8.2, 1.5, 0.1),
      box(0, 1.5, -4.1, 8.2, 1.5, 0.1),
      box(8.1, 1.5, 0, 0.1, 1.5, 4.2),
      box(-8.1, 1.5, 0, 0.1, 1.5, 4.2),
      box(0, 1.5, 2.5, 0.1, 1.5, 1.5),
      box(0, 1.5, -2.5, 0.1, 1.5, 1.5),
    ];
    const lamp = { x: 4, y: 2.9, z: 0, yaw: 0, hx: 0.6, hz: 0.3, strength: 1 };
    const area = {
      min: [-8, -0.1, -4] as [number, number, number],
      max: [8, 3, 4] as [number, number, number],
      floor: 0.08,
    };
    const old = new Baker(world(rooms), DEFAULT_LIGHT);
    const dark = new Baker(world(rooms), DEFAULT_LIGHT, { lamps: [], areas: [area] });
    const lit = new Baker(world(rooms), DEFAULT_LIGHT, { lamps: [lamp], areas: [area] });
    const loose = new Baker(world(rooms), DEFAULT_LIGHT, { lamps: [lamp], areas: [] });
    const floor = (b: Baker, x: number, z = 0): number => b.at(x, 0.03, z, 0, 1, 0);
    const ceiling = (b: Baker, x: number): number => b.at(x, 2.97, 2, 0, -1, 0);
    // no lamp: darker than the old rules' room, its ceiling as dark as the rest
    expect(floor(dark, 4)).toBeLessThan(floor(old, 4) * 0.5);
    expect(ceiling(old, 4)).toBe(1);
    expect(ceiling(dark, 4)).toBeLessThan(0.12);
    // lit: well over the dark room, the ceiling too, and the lamp's own face full
    expect(floor(lit, 4)).toBeGreaterThan(floor(dark, 4) * 4);
    expect(ceiling(lit, 4)).toBeGreaterThan(ceiling(dark, 4) * 2);
    expect(lit.at(4, 2.87, 0, 0, -1, 0)).toBe(1);
    // the next room's ceiling, which no lamp reaches past the doorway: only bounced light
    const next = (b: Baker): number => b.at(-1.5, 2.97, 2, 0, -1, 0);
    expect(next(lit)).toBeGreaterThan(next(dark) * 1.05);
    expect(next(lit)).toBeLessThan(ceiling(lit, 4));
    // outside a light area nothing changes, lamp or not
    expect(floor(loose, 4)).toBe(floor(old, 4));
    expect(floor(lit, 14)).toBe(floor(old, 14));
  });

  it('cuts a floor that runs under a wall, so no corner is shared by the rooms beside it', () => {
    const wall = box(0, 1.5, 0, 0.1, 1.5, 5);
    const area = {
      min: [-8, -0.1, -5] as [number, number, number],
      max: [8, 3, 5] as [number, number, number],
      floor: 0.08,
    };
    const floor = [
      [-8, -5],
      [-8, 5],
      [8, 5],
      [8, -5],
    ].map(([x, z]) => new THREE.Vector3(x, 0, z));
    const pieces = new WallCuts([wall], [area]).cut(floor, 4)!;
    expect(pieces).toHaveLength(3);
    let whole = 0;
    for (const p of pieces) {
      const xs = p.map((v) => v.x);
      // none reaches from one room into the other
      expect(Math.min(...xs) < -0.1 && Math.max(...xs) > 0.1).toBe(false);
      // wound as the floor was, and none of it lost
      for (let i = 1; i < p.length - 1; i++) {
        const up =
          p[i]!.clone()
            .sub(p[0]!)
            .cross(p[i + 1]!.clone().sub(p[0]!)).y / 2;
        expect(up).toBeGreaterThan(0);
        whole += up;
      }
    }
    expect(whole).toBeCloseTo(160, 5);
    // outside a light area, along the wall, or short of it: left whole
    expect(new WallCuts([wall], []).cut(floor, 4)).toBeNull();
    const side = [
      [0.1, 0],
      [0.1, 3],
      [8, 3],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0));
    expect(new WallCuts([wall], [area]).cut(side, 3)).toBeNull();
  });

  it('every room a map calls dark is dark, and in a light area', () => {
    let rooms = 0;
    for (const id of ['calder']) {
      const map = loadMap(id);
      const baker = new Baker(
        new CollisionWorld(map.world),
        map.environment.light,
        indoorLight(map),
      );
      for (const { min, max } of map.environment.darkRooms ?? []) {
        rooms++;
        const lit: number[] = [];
        for (let i = 0; i < 5; i++)
          for (let k = 0; k < 5; k++) {
            const x = min[0] + ((i + 0.5) * (max[0] - min[0])) / 5;
            const z = min[2] + ((k + 0.5) * (max[2] - min[2])) / 5;
            lit.push(baker.at(x, min[1] + 0.12, z, 0, 1, 0));
          }
        lit.sort((a, b) => a - b);
        expect(lit[12], `dark room at ${min.join(', ')}`).toBeLessThan(0.12);
      }
    }
    expect(rooms).toBeGreaterThan(0);
  });

  it('a light keeps its steps in the dark through its byte', () => {
    for (const v of [0, 0.02, 0.046, 0.3, 1])
      expect(Math.abs(byteLight(lightByte(v)) - v)).toBeLessThan(0.002 + v * 0.01);
  });

  it('a corner takes the light round it, the same for every face that shares it', () => {
    // a roof over x < 1, and a 2 m square of floor half under it, as two triangles
    const b = new Baker(world([box(-3, 3, 1, 4, 0.1, 6)]), DEFAULT_LIGHT);
    const array = [0, 0, 0, 0, 0, 2, 2, 0, 2, 0, 0, 0, 2, 0, 2, 2, 0, 0];
    const g = { getAttribute: () => ({ array }) } as unknown as THREE.BufferGeometry;
    const { values, splits } = b.chunk(g);
    expect(splits).toEqual([]);
    // (0, 0) and (2, 2) are in both triangles
    expect(values[0]).toBe(values[3]);
    expect(values[2]).toBe(values[4]);
    // under the roof is darker than out from under it, the shared corners between
    expect(values[1]!).toBeLessThan(values[5]!);
    expect(values[0]!).toBeGreaterThanOrEqual(values[1]!);
    expect(values[0]!).toBeLessThanOrEqual(values[5]!);
  });

  it('a split face is cut from coarse cells down, and a cell left whole covers the same ground', () => {
    const tri = [1, 0, 1, 1, 0, 19, 19, 0, 1];
    const size = (pos: number[]): number => {
      let sum = 0;
      for (let t = 0; t < pos.length; t += 9)
        sum +=
          Math.abs(
            (pos[t + 3]! - pos[t]!) * (pos[t + 8]! - pos[t + 2]!) -
              (pos[t + 5]! - pos[t + 2]!) * (pos[t + 6]! - pos[t]!),
          ) / 2;
      return sum;
    };
    const cutBy = (cut?: () => boolean): number[] => {
      const out: number[] = [];
      gridPieces(tri, 0, (x, y, z) => out.push(x, y, z), cut);
      return out;
    };
    const fine = cutBy();
    expect(cutBy(() => true)).toEqual(fine);
    const coarse = cutBy(() => false);
    expect(coarse.length).toBeLessThan(fine.length / 4);
    expect(size(coarse)).toBeCloseTo(162, 3);
    expect(size(fine)).toBeCloseTo(162, 3);
    // every other cell cut: the game cuts as the bake did, from the same bits
    let i = 0;
    const mixed = cutBy(() => i++ % 2 === 0);
    expect(mixed.length).toBeGreaterThan(coarse.length);
    expect(mixed.length).toBeLessThan(fine.length);
    expect(size(mixed)).toBeCloseTo(162, 3);
  });

  it('evenly lit cells of a split face are joined back, and the cuts say which', () => {
    // a floor 36 m across with a roof over one corner of it: uneven there, even elsewhere
    const b = new Baker(world([box(-14, 3, -14, 4, 0.1, 4)]), DEFAULT_LIGHT);
    const array = [-18, 0, -18, -18, 0, 18, 18, 0, -18];
    const g = { getAttribute: () => ({ array }) } as unknown as THREE.BufferGeometry;
    const bake = b.chunk(g);
    expect(bake.splits[0]).toBe(0);
    const fine = gridPieces(array, 0, null);
    expect(bake.splits[1]!).toBeLessThan(fine * 0.75);
    // the game's cut, from the file's cuts, is the bake's
    const cut = splitFaces(array, null, bake.splits, 3, bake.cuts);
    expect(cut!.pos.length / 3).toBe(bake.values.length);
    // and without them the count is off, so the file is dropped
    expect(splitFaces(array, null, bake.splits)).toBeNull();
    // out in the open is lit, under the roof is not
    expect(Math.max(...bake.values)).toBeGreaterThan(250);
    expect(Math.min(...bake.values)).toBeLessThan(200);
  });

  it('a bake applies to the map it was made from, and a changed map ignores it', () => {
    const map = loadMap('tutorial');
    const view = buildMap(map);
    const parts = bakeParts(view);
    const b = new Baker(new CollisionWorld(map.world), map.environment.light);
    const chunks = parts.chunks.map((g) => b.chunk(g));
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
