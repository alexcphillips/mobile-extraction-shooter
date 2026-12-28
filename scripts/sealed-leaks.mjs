#!/usr/bin/env node
// Does any sealed face show where it isn't drawn? Checks a map's light bake (PF-6): faces it
// found no one outdoors can see are drawn only while the camera is in their group's box, so a
// face visible from outside its box (an opening the bake's rays missed) would leave a hole.
// Applies the map's current bake file, samples its sealed faces and casts a line from each
// to where an eye can be outside the face's box: on a grid of its own, on the map, crouched,
// standing and mid-jump on every surface with room for someone (the ground, a floor, a roof,
// a crate), every door open and through glass. A clear line is a hole, as wide as the face
// looks from the eye that sees most of it.
// The bake samples eyes too, so slivers seen from between its points are expected: holes
// under LEAK across are counted, not failed on. It fails on a hole over BIG across, or on
// more than one face in SHARE with a hole over LEAK, and lists where to look.
//   node scripts/sealed-leaks.mjs <map> [--faces 4000] [--reach 40]
// Needs the map's bake: node scripts/light-bake.mjs <map>. Exits 1 when it fails.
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
// Not the bake's own viewpoints (a 1.5 m grid from 0, at the game's eye heights), so this
// checks it independently.
const GRID = 3;
const OFFSET = 0.75;
const EYES = [1.1, 1.7, 2.3];
/** How wide a hole looks, as an angle in milliradians (15 cm seen from 30 m is 5). */
const LEAK = 5;
const BIG = 20;
const SHARE = 2000;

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

/** The eye heights over a grid point, by its key. */
const eyes = new Map();
function eyesAt(gx, gz) {
  const key = gx * 65536 + gz;
  let ys = eyes.get(key);
  if (ys) return ys;
  eyes.set(key, (ys = []));
  const x = gx * GRID + OFFSET, z = gz * GRID + OFFSET;
  const t = world.terrain;
  if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) return ys;
  const ground = t.heightAt(x, z);
  // each surface under the point, from the top down; an eye only where there's air for it
  for (let max = Infinity, n = 0; n < 16; n++) {
    const s = world.groundAt(x, z, 0, max);
    const clear = world.raycast(x, s + 0.05, z, 0, 1, 0, EYES.at(-1), hit, true);
    for (const e of EYES) if (clear >= e) ys.push(s + e);
    if (s <= ground + 1e-6) break;
    max = s - 0.3;
  }
  return ys;
}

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
  for (let gx = Math.floor((ox - REACH) / GRID); gx <= Math.ceil((ox + REACH) / GRID); gx++)
    for (let gz = Math.floor((oz - REACH) / GRID); gz <= Math.ceil((oz + REACH) / GRID); gz++) {
      const x = gx * GRID + OFFSET, z = gz * GRID + OFFSET;
      for (const y of eyesAt(gx, gz)) {
        if (x >= box[0] && x <= box[3] && y >= box[1] && y <= box[4] && z >= box[2] && z <= box[5]) continue;
        const dx = x - ox, dy = y - oy, dz = z - oz;
        const len = Math.hypot(dx, dy, dz);
        const facing = (dx * nx + dy * ny + dz * nz) / len;
        if (len > REACH || facing <= 0.02) continue;
        // how wide it looks from here; not worth a line unless that's wider than found so far
        const wide = 1000 * Math.sqrt((area * facing) / (len * len));
        if (leak && wide <= leak.wide) continue;
        lines++;
        const d = world.raycast(ox, oy, oz, dx / len, dy / len, dz / len, len, hit, true);
        if (d >= len - 0.05)
          leak = {
            face: [ox, oy, oz].map((v) => v.toFixed(1)).join(','),
            from: [x, y, z].map((v) => v.toFixed(1)).join(','),
            area,
            wide,
          };
      }
    }
  if (leak) leaks.push(leak);
}
leaks.sort((a, b) => b.wide - a.wide);
const holes = leaks.filter((l) => l.wide >= LEAK);
const allowed = Math.floor(checked / SHARE);
const failed = holes.length > allowed || (leaks[0]?.wide ?? 0) >= BIG;
console.log(
  `${id}: ${all.length} sealed faces in ${view.sealed.children.length} groups; ${checked} checked against ${lines} lines: ` +
    `${holes.length} hole${holes.length === 1 ? '' : 's'} over ${LEAK} mrad across (${allowed} allowed, none over ${BIG}), ` +
    `${leaks.length - holes.length} smaller: ${failed ? 'FAILS' : 'ok'}`,
);
for (const l of leaks.slice(0, failed ? 20 : 5))
  console.log(`  ${l.wide.toFixed(1)} mrad: a ${l.area.toFixed(2)} m² face at ${l.face} seen from ${l.from}`);
process.exit(failed ? 1 : 0);
