import { modelShapes, partSchema, terrainPaint } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { mirrorPart } from '../item-editor/model-edit';
import { TriangleBuilder } from './geometry';

/** A slab's mesh: its points' bounds, and how far from each corner of its box it reaches. */
function slab(corners: [number, number, number, number], segments?: number) {
  const part = partSchema.parse({
    type: 'slab',
    pos: [0, 0, 0],
    size: [0.2, 0.04, 0.1],
    corners,
    color: '#aa3322',
    ...(segments !== undefined && { segments }),
  });
  const b = new TriangleBuilder(true);
  for (const s of modelShapes({ parts: [part] })) b.shape(s);
  const pos = b.build().getAttribute('position');
  const points: [number, number, number][] = [];
  for (let i = 0; i < pos.count; i++) points.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  /** How close the outline comes to a box corner (sx, sz are ±1). */
  const reach = (sx: number, sz: number) =>
    Math.min(...points.map(([x, , z]) => Math.hypot(x - sx * 0.1, z - sz * 0.05)));
  return { triangles: b.triangles, points, reach };
}

describe('slab parts (2026-11-02)', () => {
  it('rounds each corner by its own radius, inside its box', () => {
    // A steak: the back two corners rounded more than the front.
    const s = slab([0.04, 0.04, 0.01, 0]);
    for (const [x, y, z] of s.points) {
      expect(Math.abs(x)).toBeLessThanOrEqual(0.1 + 1e-6);
      expect(Math.abs(y)).toBeLessThanOrEqual(0.02 + 1e-6);
      expect(Math.abs(z)).toBeLessThanOrEqual(0.05 + 1e-6);
    }
    // A corner of radius r is cut back r(√2 − 1) from the box's corner; 0 stays square.
    expect(s.reach(-1, -1)).toBeCloseTo(0.04 * (Math.SQRT2 - 1), 4);
    expect(s.reach(1, -1)).toBeCloseTo(0.04 * (Math.SQRT2 - 1), 4);
    expect(s.reach(1, 1)).toBeCloseTo(0.01 * (Math.SQRT2 - 1), 4);
    expect(s.reach(-1, 1)).toBeCloseTo(0, 6);
  });

  it('cuts a radius down to half the depth, and steps by its segments', () => {
    const big = slab([1, 1, 1, 1]);
    // Cut to 0.05 (half the depth): the ends are half circles.
    expect(big.reach(-1, -1)).toBeCloseTo(0.05 * (Math.SQRT2 - 1), 4);
    // Sides, top and bottom: 4 corners of 4 steps (5 points each) make 20 sides.
    expect(slab([0.02, 0.02, 0.02, 0.02]).triangles).toBe(20 * 2 + 2 * 18);
    expect(slab([0.02, 0.02, 0.02, 0.02], 1).triangles).toBe(8 * 2 + 2 * 6);
  });

  it('mirrors left for right', () => {
    const p = partSchema.parse({
      type: 'slab',
      pos: [0.1, 0, 0],
      size: [0.2, 0.04, 0.1],
      corners: [0.04, 0.03, 0.02, 0.01],
      color: '#aa3322',
    });
    expect(mirrorPart(p)).toMatchObject({ pos: [-0.1, 0, 0], corners: [0.03, 0.04, 0.01, 0.02] });
  });
});

describe('leaning boxes', () => {
  it('faces every side outward, however far a thin one leans', () => {
    const b = new TriangleBuilder(true);
    const box = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, color: 0xffffff };
    b.shape({ ...box, kind: 'box', hx: 0.05, hy: 0.4, hz: 2, lean: [0.3, 0] });
    const pos = b.build().getAttribute('position');
    const at = (i: number) => [pos.getX(i), pos.getY(i), pos.getZ(i)] as const;
    expect(pos.count).toBe(36);
    for (let i = 0; i < pos.count; i += 3) {
      const [p, q, r] = [at(i), at(i + 1), at(i + 2)];
      const e = q.map((v, k) => v - p[k]!);
      const f = r.map((v, k) => v - p[k]!);
      const normal = [0, 1, 2].map((k) => e[(k + 1) % 3]! * f[(k + 2) % 3]! - e[(k + 2) % 3]! * f[(k + 1) % 3]!);
      // out from the box's own middle, half the lean over
      const out = p.map((v, k) => v - [0.15, 0, 0][k]!);
      expect(normal.reduce((sum, v, k) => sum + v * out[k]!, 0)).toBeGreaterThan(0);
    }
  });
});

describe('terrain cliffs (2026-11-14)', () => {
  it('colors triangles steeper than the walk limit with the cliff color', () => {
    // Two cells along x: a 0.5 m rise over 2 m (walkable), then 4 m over 2 m (a cliff).
    const row = [0, 0.5, 4.5];
    const t = { minX: 0, minZ: 0, cellSize: 2, cols: 2, rows: 1, heights: [...row, ...row] };
    const b = new TriangleBuilder(false);
    b.terrain(t, 0, 2, 0, 1, 0x00ff00, 0xff0000);
    const g = b.build();
    const pos = g.getAttribute('position');
    const col = g.getAttribute('color');
    const seen = { gentle: new Set<string>(), steep: new Set<string>() };
    for (let v = 0; v < pos.count; v += 3) {
      const x = (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3;
      const rgb = [col.getX(v), col.getY(v), col.getZ(v)].map((n) => Math.round(n)).join();
      seen[x < 2 ? 'gentle' : 'steep'].add(rgb);
    }
    expect([...seen.gentle]).toEqual(['0,1,0']);
    expect([...seen.steep]).toEqual(['1,0,0']);
  });
});

describe('painted ground and relief (HB-1)', () => {
  /** Each triangle's color (rounded to 0–255) by the x of its middle. */
  const colors = (b: TriangleBuilder) => {
    const g = b.build();
    const pos = g.getAttribute('position');
    const col = g.getAttribute('color');
    const out: { x: number; rgb: number[] }[] = [];
    for (let v = 0; v < pos.count; v += 3)
      out.push({
        x: (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3,
        rgb: [col.getX(v), col.getY(v), col.getZ(v)].map((n) => Math.round(n * 255)),
      });
    return out;
  };

  it('draws each cell in its paint, and merges flat cells only with their own paint', () => {
    // Three flat cells along x painted grass, grass, sand.
    const row = [0, 0, 0, 0];
    const t = { minX: 0, minZ: 0, cellSize: 2, cols: 3, rows: 1, heights: [...row, ...row] };
    const paint = terrainPaint({ colors: ['#00ff00', '#ffff00'], cells: ['001'] });
    const b = new TriangleBuilder(false);
    b.terrain(t, 0, 3, 0, 1, 0x0000ff, 0xff0000, { paint });
    const seen = colors(b);
    expect(seen.filter((c) => c.x < 4).every((c) => c.rgb.join() === '0,255,0')).toBe(true);
    expect(seen.filter((c) => c.x > 4).every((c) => c.rgb.join() === '255,255,0')).toBe(true);
  });

  it('blends paint across the cells where it changes, and keeps one-paint cells flat (EN-2)', () => {
    // Four flat cells along x: grass, grass, sand, sand. Blended, the corners on the line
    // between grass and sand take their mean; the cells inside one paint stay as they were.
    const row = [0, 0, 0, 0, 0];
    const t = { minX: 0, minZ: 0, cellSize: 2, cols: 4, rows: 1, heights: [...row, ...row] };
    const paint = terrainPaint({ colors: ['#00ff00', '#ffff00'], cells: ['0011'], blend: true });
    const b = new TriangleBuilder(false);
    b.terrain(t, 0, 4, 0, 1, 0x0000ff, 0xff0000, { paint });
    const g = b.build();
    const pos = g.getAttribute('position');
    const col = g.getAttribute('color');
    const reds = (x: number) => {
      const out: number[] = [];
      for (let v = 0; v < pos.count; v++)
        if (Math.abs(pos.getX(v) - x) < 1e-6) out.push(Math.round(col.getX(v) * 255));
      return [...new Set(out)];
    };
    expect(reds(0)).toEqual([0]);
    expect(reds(8)).toEqual([255]);
    // the line between the paints: neither paint's red, the same at every vertex on it
    const mid = reds(4);
    expect(mid).toHaveLength(1);
    expect(mid[0]).toBeGreaterThan(0);
    expect(mid[0]).toBeLessThan(255);
    // the cells beside the line fade: their far corners keep their own paint
    expect(reds(2)).toEqual([0]);
    expect(reds(6)).toEqual([255]);
    // without blend, nothing on the line is in between
    const plain = new TriangleBuilder(false);
    plain.terrain(t, 0, 4, 0, 1, 0x0000ff, 0xff0000, { paint: { ...paint!, blend: false } });
    const pc = plain.build().getAttribute('color');
    for (let v = 0; v < pc.count; v++) expect([0, 255]).toContain(Math.round(pc.getX(v) * 255));
  });

  it('shades a gentle slope further from flat with more relief', () => {
    // A cell rising 0.6 m over 2 m along x, beside a flat one, lit by a low sun along −x.
    const row = [0, 0, 0.6];
    const t = { minX: 0, minZ: 0, cellSize: 2, cols: 2, rows: 1, heights: [...row, ...row] };
    const light = { dir: [-0.8, 0.6, 0] as [number, number, number], sun: [0.6, 0.6, 0.6] as [number, number, number], sky: [0.4, 0.4, 0.4] as [number, number, number] };
    const gap = (relief: number) => {
      const b = new TriangleBuilder(true, undefined, light);
      b.terrain(t, 0, 2, 0, 1, 0xffffff, 0xffffff, { relief });
      const seen = colors(b);
      const flat = seen.find((c) => c.x < 2)!.rgb[0]!;
      const slope = seen.find((c) => c.x > 2)!.rgb[0]!;
      return Math.abs(flat - slope);
    };
    expect(gap(3)).toBeGreaterThan(gap(1) * 1.5);
  });
});
