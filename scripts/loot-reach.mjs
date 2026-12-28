// Whether a map's loot can be got at: every container and loose spot that no one standing on
// walkable ground can both reach (LOOT_REACH, across and up or down) and see. Nobody can jump, so
// a crate on a high trailer bed or behind goods is loot the numbers count and no player finds.
//
//   node scripts/loot-reach.mjs <map>
//
// Lists each one with how near anyone gets, to be weighed: a car's trunk is seen through its own
// body, and two doors facing across a hall close the nav grid but not a player's way. Exits 1 when
// there are any.
import { loadLoot } from './mapkit/loot-math.mjs';

const id = process.argv[2];
if (!id) throw new Error('usage: loot-reach.mjs <map>');
const { lib, compile } = await loadLoot();
const map = compile(id);
const world = new lib.CollisionWorld(map.world);
const nav = new lib.NavGrid(world);
const REACH = 2; // looting.ts's LOOT_REACH
/** A searched thing's own half size: reach is measured to its side, and sight stops at its face. */
const HALF = 0.7;
const EYE = 1.6;

const main = nav.componentSizes.indexOf(Math.max(...nav.componentSizes));
/** A patch of ground smaller than this (nodes) is a gap between things, not somewhere to stand. */
const PATCH = 12;
const cells = new Map();
const key = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
for (let i = 0; i < nav.nodeCount; i++) {
  if (nav.componentSizes[nav.component[i]] < PATCH) continue;
  const k = key(nav.nodeX(i), nav.nodeZ(i));
  if (!cells.has(k)) cells.set(k, []);
  cells.get(k).push(i);
}

const rows = [];
let count = 0;
for (const m of map.markers) {
  if (m.type !== 'lootContainer' && m.type !== 'lootSpawn') continue;
  count++;
  const half = m.type === 'lootContainer' ? HALF : 0.1;
  let near = Infinity;
  let ok = false;
  let cutOff = false; // got at, but only from ground nothing walks to
  for (let a = -3; a <= 3 && !ok; a += 3)
    for (let b = -3; b <= 3 && !ok; b += 3)
      for (const i of cells.get(key(m.x + a, m.z + b)) ?? []) {
        const [x, y, z] = [nav.nodeX(i), nav.nodeY(i), nav.nodeZ(i)];
        const flat = Math.hypot(m.x - x, m.z - z);
        if (Math.abs(m.y - y) > REACH) continue;
        if (nav.component[i] === main) near = Math.min(near, flat);
        if (flat > REACH + half) continue;
        // sight from the eyes to its foot, middle or top
        for (const up of [0.15, 0.4, 0.8]) {
          const [dx, dy, dz] = [m.x - x, m.y + up - (y + EYE), m.z - z];
          const d = Math.hypot(dx, dy, dz);
          if (
            d < 0.01 ||
            world.raycast(x, y + EYE, z, dx / d, dy / d, dz / d, d) >= d - half - 0.1
          ) {
            if (nav.component[i] === main) ok = true;
            else cutOff = true;
            break;
          }
        }
        if (ok) break;
      }
  if (!ok) rows.push([m.id, [m.x, m.y, m.z].map((v) => v.toFixed(1)).join(', '), near, cutOff]);
}
/** What's wrong with one, in words. */
const why = (near, cutOff) => {
  if (cutOff)
    return "only from ground cut off on the nav grid: a high bed, or a room the AI can't walk into";
  if (near === Infinity) return 'nobody gets near';
  return near > REACH ? `nearest ${near.toFixed(1)} m` : 'in reach, never in sight';
};
for (const [name, at, near, cutOff] of rows) console.log(`${name}  (${at})  ${why(near, cutOff)}`);
console.log(`${id}: ${rows.length} of ${count} containers and spots can't be got at`);
if (rows.length) process.exit(1);
