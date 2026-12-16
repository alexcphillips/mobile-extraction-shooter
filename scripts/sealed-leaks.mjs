#!/usr/bin/env node
// Does any sealed face show where it isn't drawn? Checks a map's light bake (PF-6): faces it
// found no one outdoors can see are drawn only while the camera is in their group's box, so a
// face visible from outside its box (an opening the bake's rays missed) would leave a hole.
// Applies the map's current bake file, samples its sealed faces and casts a line from each
// to viewpoints on a grid outside the face's box (several heights over the highest surface), every door
// open and through glass; any clear line is a leak, listed with where to look.
//   node scripts/sealed-leaks.mjs <map> [--faces 4000] [--reach 40]
// Needs the map's bake: node scripts/light-bake.mjs <map>. Exits 1 on any leak.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (f, d) => (args.includes(f) ? Number(args[args.indexOf(f) + 1]) : d);
const id = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!id) throw new Error('usage: node scripts/sealed-leaks.mjs <map> [--faces N] [--reach m]');
const FACES = opt('--faces', 4000);
const REACH = opt('--reach', 40);
// Not the bake's own viewpoints (3 m, at 1.6 and 5 m up), so this checks it independently.
const GRID = 3;
const OFFSET = 1.5;
const EYES = [1.7, 3.5, 6];

const lib = await importTs([
  SHARED,
  'packages/client/src/render/map.ts',
  'packages/client/src/render/light-bake.ts',
]);
await (await import('./heavy-slot.mjs')).heavySlot('sealed-leaks');

const files = {};
for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
  if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
const raw = readContent(`maps/${id}.json`);
const map = lib.compileMap(
  lib.loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: raw }).get(id),
  prefabs,
);
const view = lib.buildMap(map);
const file = gunzipSync(readFileSync(resolve(ROOT, `packages/client/public/light/${id}.bin`)));
if (!lib.applyBake(map, view, file))
  throw new Error(`the bake of ${id} is stale: node scripts/light-bake.mjs ${id}`);

// Every door open and glass seen through, as the bake's own test.
const world = new lib.CollisionWorld(map.world);
for (let d = 0; d < world.doors.length; d++) world.setDoorGone(d, true);
const hit = lib.createRayHit();

// Sealed faces: (group box, centroid lifted off the face, normal), sampled evenly.
const all = [];
for (const m of view.sealed.children) {
  const p = m.geometry.getAttribute('position').array;
  for (let t = 0; t < p.length; t += 9) all.push([m.userData.box, t, p]);
}
const step = Math.max(1, Math.floor(all.length / FACES));
const leaks = [];
let lines = 0;
let checked = 0;
for (let k = 0; k < all.length; k += step) {
  const [box, t, p] = all[k];
  const ax = p[t], ay = p[t + 1], az = p[t + 2];
  const ux = p[t + 3] - ax, uy = p[t + 4] - ay, uz = p[t + 5] - az;
  const vx = p[t + 6] - ax, vy = p[t + 7] - ay, vz = p[t + 8] - az;
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const nl = Math.hypot(nx, ny, nz);
  if (nl < 1e-9) continue;
  const area = nl / 2;
  nx /= nl; ny /= nl; nz /= nl;
  const ox = ax + (ux + vx) / 3 + nx * 0.03;
  const oy = ay + (uy + vy) / 3 + ny * 0.03;
  const oz = az + (uz + vz) / 3 + nz * 0.03;
  checked++;
  let leak = null;
  for (let gx = Math.floor((ox - REACH) / GRID); gx <= Math.ceil((ox + REACH) / GRID) && !leak; gx++)
    for (let gz = Math.floor((oz - REACH) / GRID); gz <= Math.ceil((oz + REACH) / GRID) && !leak; gz++) {
      const x = gx * GRID + OFFSET, z = gz * GRID + OFFSET;
      const ground = world.groundAt(x, z, 0, Infinity);
      for (const eye of EYES) {
        const y = ground + eye;
        if (x >= box[0] && x <= box[3] && y >= box[1] && y <= box[4] && z >= box[2] && z <= box[5]) continue;
        const dx = x - ox, dy = y - oy, dz = z - oz;
        const len = Math.hypot(dx, dy, dz);
        if (len > REACH || (dx * nx + dy * ny + dz * nz) / len <= 0.02) continue;
        lines++;
        const d = world.raycast(ox, oy, oz, dx / len, dy / len, dz / len, len, hit, true);
        if (d >= len - 0.05) {
          leak = {
            face: [ox, oy, oz].map((v) => v.toFixed(1)).join(','),
            from: [x, y, z].map((v) => v.toFixed(1)).join(','),
            area,
          };
          break;
        }
      }
    }
  if (leak) leaks.push(leak);
}
console.log(
  `${id}: ${all.length} sealed faces in ${view.sealed.children.length} groups; ${checked} checked against ${lines} lines: ${leaks.length} leak${leaks.length === 1 ? '' : 's'}`,
);
leaks.sort((a, b) => b.area - a.area);
for (const l of leaks.slice(0, 20))
  console.log(`  ${l.area.toFixed(2)} m² face at ${l.face} seen from ${l.from}`);
process.exit(leaks.length ? 1 : 0);
