// Which placed prefabs face something solid: a couch turned to the wall, a fridge whose door
// can't open (the user's call, 2026-12-09). It knows the prefabs that say which way they face
// (`front` in the prefab, a yaw from its own +z; docs/props.md → Frame and shape rules).
//
//   node scripts/map-facings.mjs <map> [--near <meters, 0.4>]
//
// Lists each copy with something solid that close in front of its middle. A report, not a
// gate: a desk against a window can be meant. Doors count as they start, shut.
import { readContent } from './mapkit/import-ts.mjs';
import { build, lib, loadPrefabs } from './mapkit/sim.mjs';

const args = process.argv.slice(2);
const ni = args.indexOf('--near');
const near = ni >= 0 ? Number(args.splice(ni, 2)[1]) : 0.4;
const [id] = args;
if (!id || !(near > 0)) {
  console.error('usage: node scripts/map-facings.mjs <map> [--near <meters>]');
  process.exit(2);
}

const prefabs = loadPrefabs();
const file = lib
  .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) })
  .get(id);
const world = new lib.CollisionWorld(lib.compileMap(file, prefabs).world);
const hit = lib.createRayHit();
const RAD = Math.PI / 180;

/** A prefab's front face on its own: how far out from its origin, and at what height. */
const faces = new Map();
function faceOf(name) {
  if (!faces.has(name)) {
    const a = prefabs.get(name).front * RAD;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    const alone = build([{ type: 'prefab', prefab: name, pos: [0, 1, 0] }]).world;
    let face = null;
    // Below its origin too: some hang from it.
    for (const y of [0.6, 0.3, 1, 0.745, 0.8, 0.1, 1.5, 0, -0.3]) {
      const d = alone.raycast(dx * 5, 1 + y, dz * 5, -dx, 0, -dz, 5, hit);
      if (d < 5 && hit.kind === 'solid') {
        face = { out: 5 - d, y };
        break;
      }
    }
    faces.set(name, face);
  }
  return faces.get(name);
}

const found = [];
let checked = 0;
const blind = new Set();
function walk(nodes, at, yaw, path) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  for (const n of nodes) {
    if (n.type !== 'group' && n.type !== 'prefab') continue;
    const [x, y, z] = n.pos;
    const p = [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
    const t = yaw + (n.yaw ?? 0) * RAD;
    if (n.type === 'group') {
      walk(n.nodes, p, t, n.name ?? path);
      continue;
    }
    const def = prefabs.get(n.prefab);
    if (def.front !== undefined) {
      const face = faceOf(n.prefab);
      if (!face) blind.add(n.prefab);
      else {
        checked++;
        const a = t + def.front * RAD;
        const [dx, dz] = [Math.sin(a), Math.cos(a)];
        const o = face.out + 0.03;
        const d = world.raycast(p[0] + dx * o, p[1] + face.y, p[2] + dz * o, dx, 0, dz, near, hit);
        if (d < near)
          found.push([n.prefab, n.id ?? '', path, p.map((v) => v.toFixed(1)).join(', '), d]);
      }
    } else walk(def.nodes, p, t, path);
  }
}
walk(file.nodes, [0, 0, 0], 0, '');

for (const [prefab, node, path, pos, d] of found)
  console.log(`${prefab.padEnd(18)} ${node.padEnd(28)} ${path} (${pos}) ${d.toFixed(2)} m`);
if (blind.size) console.log(`nothing solid to check from: ${[...blind].join(', ')}`);
console.log(`${id}: ${found.length} of ${checked} facing something within ${near} m`);
