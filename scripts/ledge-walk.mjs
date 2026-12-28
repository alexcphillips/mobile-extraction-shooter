// Finds the lips a player can stand on outside a railing or wall: a rail set back from its deck's edge,
// or a wall flush with it, leaves a few centimeters of floor beyond, and a body keeps its feet on it and
// slides along the outside over the drop (the user's notes on Blackwater's jetty, lock and coast guard stair).
// The overlap check can't see it: nothing overlaps. Every solid's top edges are tried from outside:
// held up by the lip alone, a wall or rail just inside, and a drop below. Exits 1 when it lists any.
// The fix is the rail's or wall's outer face a hand past the deck's edge (mapkit/railing.mjs, WELL_LIP).
//
//   node scripts/ledge-walk.mjs <map> [<map> ...]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lib, loadPrefabs } from './mapkit/sim.mjs';

const R = lib.MOVEMENT.radius;
/** The least drop under the lip worth a finding: lower, stepping off is fine. */
const DROP = 1.2;
/** A lip no wider than this, from the barrier's face; a wider one is a ledge you'd see. */
const LIP = 0.16;
/** A barrier starts no higher than this over the lip and reaches at least REACH over it. */
const REACH = 0.9;
const STEP = 0.4;

/** The floors a map lays itself, not those inside prefabs: its boxes at least FLOOR wide both ways, and its stairs. */
const FLOOR = 0.9;
function floors(nodes, at = [0, 0, 0], turn = 0) {
  const sin = Math.sin(turn), cos = Math.cos(turn);
  return (nodes ?? []).flatMap((n) => {
    const [px, py, pz] = n.pos ?? [0, 0, 0], yaw = turn + ((n.yaw ?? 0) * Math.PI) / 180, [w, h, d] = n.size ?? [];
    const here = [at[0] + px * cos + pz * sin, at[1] + py, at[2] - px * sin + pz * cos];
    const solid = n.collide !== false && !n.pitch && !n.roll && ((n.type === 'box' && Math.min(w, d) >= FLOOR) || n.type === 'stairs');
    return [...(solid ? [{ id: n.id ?? n.type, x: here[0], z: here[2], y: here[1], w, h, d, yaw, stairs: n.type === 'stairs' }] : []), ...floors(n.nodes, here, yaw)];
  });
}

/** The lips along one solid's top edges: [x, y, z] of a body standing on each. */
function lips(world, b) {
  const { x: cx, z: cz, w, d } = b, [sin, cos] = [Math.sin(b.yaw), Math.cos(b.yaw)], out = [];
  const at = (u, v) => [cx + u * cos + v * sin, cz - u * sin + v * cos];
  for (const [ox, oz, half, long] of [[1, 0, w / 2, d], [-1, 0, w / 2, d], [0, 1, d / 2, w], [0, -1, d / 2, w]]) {
    if (b.stairs && oz) continue; // its foot and head
    for (let t = -long / 2 + 0.2; t <= long / 2 - 0.2; t += STEP) {
      const spot = (off) => at(ox * (half + off) + (ox ? 0 : t), oz * (half + off) + (oz ? 0 : t));
      const y = b.y + (b.stairs ? b.h * (t / d + 0.5) : b.h), slack = b.stairs ? 0.3 : 0.01;
      const [x, z] = spot(R - 0.02);
      if (Math.abs(world.groundAt(x, z, R, y + (b.stairs ? 0.3 : 0.05)) - y) > slack) continue; // not what holds it up
      if (world.groundAt(x, z, 0.05, y + 0.05) > y - DROP) continue; // no drop under the body
      if (world.overlaps(x, z, R - 0.01, y + 0.45, y + 1.2)) continue; // no room to stand
      const [ix, iz] = spot(-LIP); // just inside: a rail or wall
      if (!world.overlaps(ix, iz, 0.05, y + 0.5, y + REACH) && !world.overlaps(ix, iz, LIP, y + 0.95, y + 1.05)) continue;
      out.push([x, y, z]);
    }
  }
  return out;
}

const maps = process.argv.slice(2);
if (!maps.length) { console.error('Usage: node scripts/ledge-walk.mjs <map> [<map> ...]'); process.exit(2); }
const prefabs = loadPrefabs();
for (const id of maps) {
  const path = `content/maps/${id}.json`, raw = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', path), 'utf8'));
  const map = lib.compileMap(lib.loadById(lib.MAP_FORMAT, { [path]: raw }).get(id), prefabs), world = new lib.CollisionWorld(map.world);
  const spots = [];
  for (const b of floors(raw.nodes)) for (const p of lips(world, b)) {
    const near = spots.find((s) => Math.abs(s.at[1] - p[1]) < 0.3 && Math.hypot(s.at[0] - p[0], s.at[2] - p[2]) < 3);
    if (near) near.n++; else spots.push({ at: p, n: 1, id: b.id });
  }
  for (const { at, n, id } of spots) console.log(`  outside   (${at.map((v) => v.toFixed(1)).join(', ')})  ${id}: a lip to stand on, ${(n * STEP).toFixed(1)} m or so`);
  console.log(`${id}: ${spots.length ? `${spots.length} lips outside a rail or wall` : 'no lip outside a rail or wall'}`);
  if (spots.length) process.exitCode = 1;
}
