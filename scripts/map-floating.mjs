// Placed prefabs standing on nothing (the user's report, 2026-12-09: props along Port's shore
// hung over the seabed, placed at the land's height where the ground falls away).
//
//   node scripts/map-floating.mjs <map> [--gap <meters, 0.25>]
//
// Casts down from just under each placed prefab's foot, wherever its solids stand on it near
// its middle, and lists those with a gap under any of them. A report, not a gate: what hangs on
// purpose (a wall clock, a crane's load) is left out by only looking at prefabs whose own
// foot is on their origin, outdoors near the ground.
import { readContent } from './mapkit/import-ts.mjs';
import { build, lib, loadPrefabs } from './mapkit/sim.mjs';

const args = process.argv.slice(2);
const gi = args.indexOf('--gap');
const gap = gi >= 0 ? Number(args.splice(gi, 2)[1]) : 0.25;
const [id] = args;
if (!id || !(gap > 0)) {
  console.error('usage: node scripts/map-floating.mjs <map> [--gap <meters>]');
  process.exit(2);
}

const prefabs = loadPrefabs();
const file = lib
  .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) })
  .get(id);
const world = new lib.CollisionWorld(lib.compileMap(file, prefabs).world);
const hit = lib.createRayHit();
const RAD = Math.PI / 180;
const SPOTS = [];
for (let x = -1.6; x < 1.7; x += 0.4) for (let z = -1.6; z < 1.7; z += 0.4) SPOTS.push([x, z]);

/** The spots round a prefab's origin where its solids come down to its foot. */
const feet = new Map();
function feetOf(name) {
  if (!feet.has(name)) {
    const alone = build([{ type: 'prefab', prefab: name, pos: [0, 5, 0] }]).world;
    feet.set(
      name,
      SPOTS.filter(([x, z]) => {
        const d = alone.raycast(x, 1, z, 0, 1, 0, 6, hit);
        return hit.kind === 'solid' && Math.abs(d - 4) < 0.1;
      }),
    );
  }
  return feet.get(name);
}

const found = [];
let checked = 0;
function walk(nodes, at, yaw, path) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const out = (x, z) => [at[0] + x * c + z * s, at[2] - x * s + z * c];
  for (const n of nodes) {
    const [x, y, z] = n.pos ?? [0, 0, 0];
    const [px, pz] = out(x, z);
    const p = [px, at[1] + y, pz];
    const t = yaw + (n.yaw ?? 0) * RAD;
    if (n.type === 'group') walk(n.nodes, p, t, n.name ?? path);
    if (n.type !== 'prefab' || n.pitch || n.roll || p[1] > 0.6) continue;
    const spots = feetOf(n.prefab);
    if (!spots.length) continue;
    checked++;
    const [cc, ss] = [Math.cos(t), Math.sin(t)];
    let worst = 0;
    for (const [a, b] of spots) {
      const [wx, wz] = [p[0] + a * cc + b * ss, p[2] - a * ss + b * cc];
      const d = world.raycast(wx, p[1] - 0.03, wz, 0, -1, 0, 20, hit);
      worst = Math.max(worst, Math.min(d, 20));
    }
    if (worst > gap) found.push([n.prefab, n.id ?? '', path, p, worst]);
  }
}
walk(file.nodes, [0, 0, 0], 0, '');
for (const [prefab, node, path, p, d] of found)
  console.log(
    `${prefab.padEnd(26)} ${node.padEnd(28)} ${path} (${p.map((v) => v.toFixed(1)).join(', ')}) ${d.toFixed(2)} m up`,
  );
console.log(`${id}: ${found.length} of ${checked} floating more than ${gap} m`);
