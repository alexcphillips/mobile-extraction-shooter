#!/usr/bin/env node
// Measures a map's light bake against the true light (docs/features/lighting.md): how much a
// window lights the floor inside it, and how far the light drawn inside each face (its
// corners' values blended) is from the light really there. Bakes the sampled chunks itself,
// with the code on disk, so it judges a change to the bake before the map is baked again.
// Last, how many split pieces are evenly lit: what the split grid spends where nothing shows.
//
//   node scripts/light-probe.mjs <map> [--every <n>] [--views]
//
// --every <n>  bakes every nth chunk for the face check (default 12; 1 is the whole map).
// --views      also prints map-shot.mjs cameras inside a few windowed rooms.
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const args = process.argv.slice(2);
const flag = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const every = Math.max(1, Number(flag('--every') ?? 12));
const views = args.includes('--views');
const id = args.find((a) => !a.startsWith('--'));
if (!id) {
  console.error('usage: node scripts/light-probe.mjs <map> [--every <n>] [--views]');
  process.exit(2);
}
await (await import('./heavy-slot.mjs')).heavySlot('light-probe');

const ROOT = resolve(import.meta.dirname, '..');
const lib = await importTs([
  SHARED,
  'packages/client/src/render/map.ts',
  'packages/client/src/render/light-bake.ts',
]);
const files = {};
for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
  if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
const map = lib
  .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) })
  .get(id);
const compiled = lib.compileMap(map, prefabs);
const parts = lib.bakeParts(lib.buildMap(compiled));
const world = new lib.CollisionWorld(compiled.world);
const baker = new lib.Baker(world, compiled.environment.light, lib.indoorLight(compiled));

const ray = (x, y, z, dx, dy, dz, max) => world.raycast(x, y, z, dx, dy, dz, max, undefined, true);
const buried = (x, y, z) => ray(x, y, z, 0, 1, 0, 0.001) === 0;
const roofed = (x, y, z) => {
  const d = ray(x, y, z, 0, 1, 0, 12);
  return d > 0 && d !== Infinity;
};
const floorAt = (x, y, z) => {
  const d = ray(x, y, z, 0, -1, 0, 30);
  return d === Infinity || d === 0 ? null : y - d;
};
const pct = (a, p) =>
  a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN;
const row = (name, a) =>
  console.log(
    `  ${name.padEnd(30)} n ${String(a.length).padStart(4)}  p10 ${pct(a, 0.1).toFixed(2)}  median ${pct(a, 0.5).toFixed(2)}  p90 ${pct(a, 0.9).toFixed(2)}`,
  );

// ---- windows: the floor by an outside pane, each side of it and further in -----------------
const at = { out: [], 'in 1.5 m': [], 'in 3 m': [], 'in 6 m': [] };
const cameras = [];
let panes = 0;
for (const g of compiled.world.glass ?? []) {
  const nx = Math.sin(g.yaw);
  const nz = Math.cos(g.yaw);
  const y = g.y + Math.min(0.5, g.height / 2);
  const a = roofed(g.x + nx * 1.5, y, g.z + nz * 1.5);
  const b = roofed(g.x - nx * 1.5, y, g.z - nz * 1.5);
  if (a === b) continue; // a pane between rooms, or one standing in the open
  panes++;
  const ox = a ? -nx : nx; // toward outdoors
  const oz = a ? -nz : nz;
  let deep = 0;
  for (const [k, dist] of [
    ['out', 1.5],
    ['in 1.5 m', -1.5],
    ['in 3 m', -3],
    ['in 6 m', -6],
  ]) {
    const x = g.x + ox * dist;
    const z = g.z + oz * dist;
    const s = Math.sign(dist);
    if (buried(x, y, z)) continue;
    // nothing between the pane and the spot, and for a spot inside, still under the roof
    if (ray(g.x + ox * s * 0.3, y, g.z + oz * s * 0.3, ox * s, 0, oz * s, Math.abs(dist)) !== Infinity)
      continue;
    if (dist < 0 && !roofed(x, y, z)) continue;
    const f = floorAt(x, y, z);
    if (f === null) continue;
    at[k].push(baker.at(x, f + 0.03, z, 0, 1, 0));
    if (dist < 0) deep = -dist;
  }
  if (deep >= 6) {
    const f = floorAt(g.x - ox * 6, y, g.z - oz * 6);
    cameras.push(
      [g.x - ox * 6, f + 1.6, g.z - oz * 6, g.x, f + 0.3, g.z].map((v) => v.toFixed(1)).join(','),
    );
  }
}
console.log(`${id}: the floor by its ${panes} outside panes (1 is fully lit)`);
for (const [k, a] of Object.entries(at)) row(k, a);
if (views) {
  const pick = cameras.filter((_, i) => i % Math.max(1, Math.floor(cameras.length / 6)) === 0);
  console.log('  views: ' + pick.slice(0, 6).map((c, i) => `room${i + 1}=${c}`).join(' '));
}

// ---- faces: the light drawn inside each (its corners blended) against the light there ------
const kinds = {};
let done = 0;
// split pieces whose corners (nearly) agree: triangles a merge of even cells would save
const pieces = { all: 0, even: 0, near: 0 };
for (let c = 0; c < parts.chunks.length; c += every) {
  const p0 = parts.chunks[c].getAttribute('position').array;
  const bake = baker.chunk(parts.chunks[c]);
  const p = bake.splits.length ? lib.splitFaces(p0, null, bake.splits, 3, bake.cuts).pos : p0;
  done++;
  {
    // p's faces in order: each unsplit face, or a split one's pieces where it stood
    let o = 0;
    let next = 0;
    for (let f = 0; f < p0.length / 9; f++) {
      const n = next < bake.splits.length && bake.splits[next] === f ? bake.splits[next + 1] : 0;
      if (n) next += 2;
      for (let s = 0; s < n; s++) {
        const v = [bake.values[o + s * 3], bake.values[o + s * 3 + 1], bake.values[o + s * 3 + 2]];
        const span = Math.max(...v) - Math.min(...v);
        pieces.all++;
        if (span <= 3) pieces.even++;
        if (span <= 8) pieces.near++;
      }
      o += (n || 1) * 3;
    }
  }
  for (let t = 0; t < p.length; t += 9) {
    const ux = p[t + 3] - p[t], uy = p[t + 4] - p[t + 1], uz = p[t + 5] - p[t + 2];
    const vx = p[t + 6] - p[t], vy = p[t + 7] - p[t + 1], vz = p[t + 8] - p[t + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 0.02) continue;
    nx /= l;
    ny /= l;
    nz /= l;
    const kind = ny > 0.7 ? 'floors' : Math.abs(ny) < 0.3 ? 'walls' : null;
    if (!kind) continue;
    const k = (kinds[kind] ??= { area: 0, dark: 0, bright: 0, err: [] });
    for (const [wa, wb, wc] of [[0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]) {
      const x = p[t] * wa + p[t + 3] * wb + p[t + 6] * wc + nx * 0.03;
      const y = p[t + 1] * wa + p[t + 4] * wb + p[t + 7] * wc + ny * 0.03;
      const z = p[t + 2] * wa + p[t + 5] * wb + p[t + 8] * wc + nz * 0.03;
      if (ray(x, y, z, nx, ny, nz, 0.001) === 0) continue; // inside a box: never seen
      const i = t / 3;
      const drawn = lib.byteLight(bake.values[i]) * wa + lib.byteLight(bake.values[i + 1]) * wb + lib.byteLight(bake.values[i + 2]) * wc;
      const e = drawn - baker.at(x, y, z, nx, ny, nz);
      k.area += l / 6;
      k.err.push([Math.abs(e), l / 6]);
      if (e < -0.15) k.dark += l / 6;
      if (e > 0.15) k.bright += l / 6;
    }
  }
}
console.log(`${id}: drawn light against true light, ${done} of ${parts.chunks.length} chunks`);
// by area, not by point: a big triangle's three points stand for more than a small one's
const byArea = (err, total, share) => {
  err.sort((a, b) => a[0] - b[0]);
  let seen = 0;
  for (const [e, a] of err) if ((seen += a) >= total * share) return e;
  return NaN;
};
for (const [kind, k] of Object.entries(kinds))
  console.log(
    `  ${kind.padEnd(7)} ${k.area.toFixed(0).padStart(6)} m2  too dark by >0.15: ${((100 * k.dark) / k.area).toFixed(1)}%  too bright by >0.15: ${((100 * k.bright) / k.area).toFixed(1)}%  error p90 ${byArea(k.err, k.area, 0.9).toFixed(3)}  p99 ${byArea(k.err, k.area, 0.99).toFixed(3)}`,
  );
console.log(
  `${id}: of ${pieces.all} split pieces, ${((100 * pieces.even) / pieces.all).toFixed(0)}% have corners within 1% of each other, ${((100 * pieces.near) / pieces.all).toFixed(0)}% within 3%`,
);
