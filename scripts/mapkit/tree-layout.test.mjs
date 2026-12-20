// The forest's tree layout (scripts/mapkit/tree-layout.mjs) on a small made-up plan.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EDGE, LOW_H, LOW_MAX, MIXES, UNDER, blocked, floorAt, layClutter, layEdge, layTrees, layUnder } from './tree-layout.mjs';

const plan = (forest) => ({
  forest,
  inLand: () => true,
  isWater: () => false,
  heightAt: () => 0,
  roads: [{ pts: [[0, 50], [100, 50]], w: 8 }],
  ramps: [],
  rails: [],
  sites: [{ rect: [70, 70, 90, 90] }],
  buildings: [],
  clearings: [{ poly: [[10, 10], [30, 10], [30, 30], [10, 30]] }],
  spawn: { x: 20, z: 80 },
});
const square = [[0, 0], [100, 0], [100, 100], [0, 100]];

describe('layTrees', () => {
  it('lays the same trees every time, and none where the plan clears the ground', () => {
    const P = plan({ seed: 7, density: 'medium', mix: 'mixed', poly: square });
    const a = layTrees(P);
    expect(a.length).toBeGreaterThan(100);
    expect(layTrees(P)).toEqual(a);
    for (const t of a) expect(blocked(P, t.x, t.z)).toBeNull();
    expect(a.some((t) => Math.abs(t.z - 50) < 9)).toBe(false); // the road and its verge
  });
  it('keeps trunks apart and follows each zone', () => {
    const P = plan({
      seed: 7, density: 'sparse', mix: 'mixed', poly: square,
      zones: [{ id: 'dense', density: 'dense', mix: 'burned', poly: [[50, 0], [100, 0], [100, 40], [50, 40]] }],
    });
    const t = layTrees(P);
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) expect(Math.hypot(t[i].x - t[j].x, t[i].z - t[j].z)).toBeGreaterThanOrEqual(1.6);
    const inZone = t.filter((x) => x.zone === 'dense');
    expect(inZone.every((x) => /^tree-(dead|seedling-pine)/.test(x.prefab))).toBe(true);
    // the dense zone is a fifth of the square but holds more trees than the sparse rest
    expect(inZone.length).toBeGreaterThan(t.length - inZone.length);
  });
  it('grows undergrowth off the trunks and out of clearings, clutter in them too, and paints the floor', () => {
    const P = plan({ seed: 7, density: 'medium', mix: 'pine', poly: square });
    const trees = layTrees(P);
    const under = layUnder(P, trees);
    expect(under.length).toBeGreaterThan(50);
    expect(layUnder(P, trees)).toEqual(under);
    for (const u of under) {
      expect(blocked(P, u.x, u.z)).toBeNull();
      for (const t of trees) expect(Math.hypot(t.x - u.x, t.z - u.z)).toBeGreaterThanOrEqual(1.2);
    }
    const clutter = layClutter(P, trees);
    expect(clutter.some((c) => blocked(P, c.x, c.z) === 'clearing')).toBe(true);
    expect(clutter.every((c) => [null, 'clearing'].includes(blocked(P, c.x, c.z)))).toBe(true);
    expect(floorAt(P, 60, 20)).toBe('needles');
    expect(floorAt(P, 20, 20)).toBeNull(); // the clearing
    expect(floorAt(P, 50, 50)).toBeNull(); // the road
  });
  it('feathers the edge along a road: outside the trees, within a few meters of them, off the road', () => {
    const P = plan({ seed: 7, density: 'medium', mix: 'pine', poly: square });
    const edge = layEdge(P);
    expect(edge.length).toBeGreaterThan(10);
    expect(layEdge(P)).toEqual(edge);
    for (const e of edge) {
      const inside = e.x > 0 && e.x < 100 && e.z > 0 && e.z < 100;
      expect(inside && blocked(P, e.x, e.z) === null).toBe(false); // in cleared ground or past the outline, never among the trees
      expect(Math.abs(e.z - 50)).toBeGreaterThan(5.5); // clear of the road and its shoulder
    }
    // both verges of the road get an edge, not just the outline's rim
    const verge = edge.filter((e) => Math.abs(e.z - 50) < 12 && e.x > 5 && e.x < 95);
    expect(verge.some((e) => e.z < 50) && verge.some((e) => e.z > 50)).toBe(true);
  });
  it('keeps low growth laid by rule under a meter at any scale', () => {
    const top = (id) => {
      const p = JSON.parse(readFileSync(new URL(`../../content/prefabs/${id}.json`, import.meta.url), 'utf8'));
      let h = 0;
      for (const n of p.nodes) {
        if (n.type === 'hull') for (const q of n.points) h = Math.max(h, q[1] + (n.pos?.[1] ?? 0));
        else if (n.pos) h = Math.max(h, n.pos[1] + (n.size ? n.size[1] : (n.height ?? 0)));
      }
      return h;
    };
    // every low kind the rule lays has a height on file, and the file isn't taller than it says
    const low = new Set([...Object.values(UNDER).flatMap((u) => u.kinds.map(([k]) => k)), ...EDGE.kinds.map(([k]) => k),
      ...Object.values(MIXES).flatMap((m) => m.map(([k]) => k)).filter((k) => !/^tree-(pine|spruce|birch|oak|dead)$/.test(k))]);
    for (const k of low) {
      expect(LOW_H[k], k).toBeDefined();
      expect(top(k), k).toBeLessThanOrEqual(LOW_H[k] + 1e-6);
    }
    const P = plan({ seed: 7, density: 'dense', mix: 'mixed', poly: square });
    const trees = layTrees(P);
    for (const t of [...trees, ...layUnder(P, trees), ...layEdge(P)])
      if (LOW_H[t.prefab]) expect(LOW_H[t.prefab] * t.scale, t.prefab).toBeLessThanOrEqual(LOW_MAX);
  });
});
