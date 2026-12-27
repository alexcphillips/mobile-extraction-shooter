// Walks a body down every stair on a map, hugging each side in turn, and lists the ones it doesn't go
// down: where a lip of the floor above reaches past the rail or wall beside the stair, whoever hugs that
// side keeps a foot on it and walks on air to the far end. The overlap check can't see it: nothing overlaps.
// Exits 1 when it lists any. The fix is the rail's or wall's face flush with the stair's side.
//
//   node scripts/stair-walk.mjs <map> [<map> ...]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lib, loadPrefabs } from './mapkit/sim.mjs';

/** Lower than this, a stair is a few steps with open sides: walking off them sideways is fine. */
const LOW = 1.8;
/** Feet this far above the steps under them are on something else. */
const ON_AIR = 0.8;
const STILL = { moveX: 0, moveY: 0, yaw: 0, pitch: 0, sprint: false, crouch: false, jump: false, fire: false, aim: false, reload: false };

/** Every stair the map lays itself (not those inside prefabs), in map meters. */
function stairs(nodes, at = [0, 0, 0], turn = 0) {
  const sin = Math.sin(turn), cos = Math.cos(turn);
  return (nodes ?? []).flatMap((n) => {
    const [px, py, pz] = n.pos ?? [0, 0, 0], r = turn + ((n.yaw ?? 0) * Math.PI) / 180;
    const here = [at[0] + px * cos + pz * sin, at[1] + py, at[2] - px * sin + pz * cos];
    const own = n.type === 'stairs' ? [{ id: n.id ?? 'stairs', at: here, r, w: n.size[0], h: n.size[1], l: n.size[2] }] : [];
    return [...own, ...stairs(n.nodes, here, r)];
  });
}

/** The most the feet were above the steps on the way down, pressed to one side (-1 or 1). */
function drop(world, s, side) {
  const [ux, uz] = [Math.sin(s.r), Math.cos(s.r)], [vx, vz] = [uz, -ux];
  const off = side * Math.max(0, s.w / 2 - 0.42), head = s.l / 2 - 0.1;
  const state = lib.createState(1);
  const c = lib.spawnCharacter(state, world, s.at[0] + ux * head + vx * off, s.at[2] + uz * head + vz * off, 0, s.at[1] + s.h + 0.1);
  let most = 0;
  for (let t = 0; t < lib.TICK_RATE * 5; t++) {
    const along = (c.x - s.at[0]) * ux + (c.z - s.at[2]) * uz, across = (c.x - s.at[0]) * vx + (c.z - s.at[2]) * vz;
    if (along < -s.l / 2) break;
    if (along < s.l / 2 && Math.abs(across) < s.w / 2) most = Math.max(most, c.y - (s.at[1] + s.h * (along / s.l + 0.5)));
    // pressed to the side once it's on the steps
    const lean = along < s.l / 2 - 0.45 ? 0.35 * side : 0;
    lib.step(state, world, new Map(), { [c.id]: { ...STILL, moveY: 1, yaw: Math.atan2(ux - vx * lean, uz - vz * lean) } });
  }
  return most;
}

const maps = process.argv.slice(2);
if (!maps.length) { console.error('Usage: node scripts/stair-walk.mjs <map> [<map> ...]'); process.exit(2); }
const prefabs = loadPrefabs();
for (const id of maps) {
  const path = `content/maps/${id}.json`, raw = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', path), 'utf8'));
  const map = lib.compileMap(lib.loadById(lib.MAP_FORMAT, { [path]: raw }).get(id), prefabs), world = new lib.CollisionWorld(map.world);
  const all = stairs(raw.nodes).filter((s) => s.h >= LOW);
  const bad = all.flatMap((s) => [-1, 1].map((side) => ({ s, side, most: drop(world, s, side) })).filter((q) => q.most > ON_AIR));
  for (const { s, side, most } of bad) console.log(`  on air    (${s.at.map((v) => v.toFixed(1)).join(', ')})  ${s.id}, hugging its ${side < 0 ? 'right' : 'left'} on the way up: ${most.toFixed(1)} m over the steps`);
  console.log(`${id}: ${all.length} stairs walked, ${bad.length ? `${bad.length} sides walk on air` : 'all fine'}`);
  if (bad.length) process.exitCode = 1;
}
