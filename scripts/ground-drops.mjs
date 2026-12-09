// Drops a mix of real items at standing spots all over a map with the game's own dropItem,
// and reports how they land: spread apart, on the floor dropped from, clear of walls and
// props, in sight. A report, not a gate (the drop has fallbacks when there's no room).
//
//   node scripts/ground-drops.mjs <map> [--every N] [--items K]
//
// --every samples every Nth nav node (default 37); --items drops K items at each (default 8).
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a));
if (!id) throw new Error('usage: node scripts/ground-drops.mjs <map> [--every N] [--items K]');
const opt = (name, d) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : d;
};
const every = opt('--every', 37);
const perSpot = opt('--items', 8);

const ROOT = resolve(import.meta.dirname, '..');
const lib = await importTs([SHARED]);
const load = (dir, format) => {
  const files = {};
  for (const f of readdirSync(resolve(ROOT, 'content', dir)))
    if (f.endsWith('.json')) files[`content/${dir}/${f}`] = readContent(`${dir}/${f}`);
  return lib.loadById(format, files);
};
const prefabs = load('prefabs', lib.PREFAB_FORMAT);
const items = load('items', lib.ITEM_FORMAT);
const map = lib
  .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) })
  .get(id);
const world = new lib.CollisionWorld(lib.compileMap(map, prefabs).world);
const nav = new lib.NavGrid(world);

// One of each kind that's dropped most: a long gun, a backpack, body armor, a helmet, a
// magazine, a med, rounds and a loot item.
const defs = [...items.values()];
const pick = (test) => defs.find(test)?.id;
const MIX = [
  pick((d) => d.type === 'weapon' && d.hold !== 'pistol'),
  pick((d) => d.type === 'container' && d.slot === 'backpack'),
  pick((d) => d.type === 'armor' && d.slot === 'body'),
  pick((d) => d.type === 'armor' && d.slot === 'helmet'),
  pick((d) => d.type === 'attachment' && d.slot === 'magazine'),
  pick((d) => d.type === 'med'),
  pick((d) => d.type === 'ammo'),
  pick((d) => d.type === 'loot'),
].filter(Boolean);

/** An item's footprint as the drop tests it: circles along its long side. */
function circlesOf(g) {
  const f = lib.footprintOf(items, g.item.item);
  const long = f.hx >= f.hz;
  const half = long ? f.hx : f.hz;
  const r = long ? f.hz : f.hx;
  const ax = long ? Math.cos(g.yaw) : Math.sin(g.yaw);
  const az = long ? -Math.sin(g.yaw) : Math.cos(g.yaw);
  const n = Math.min(5, Math.max(1, Math.ceil(half / r)));
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0 : -(half - r) + ((2 * (half - r)) / (n - 1)) * i;
    return [g.x + ax * t, g.z + az * t, r];
  });
}
const touching = (a, b) =>
  circlesOf(a).some(([ax, az, ar]) =>
    circlesOf(b).some(([bx, bz, br]) => Math.hypot(ax - bx, az - bz) < ar + br),
  );

const state = lib.createState(1);
const n = { spots: 0, drops: 0, inside: 0, poking: 0, offFloor: 0, hidden: 0, stacked: 0, feet: 0 };
let stackedSpots = 0;
for (let node = 0; node < nav.heights.length; node += every) {
  const x = nav.nodeX(node);
  const z = nav.nodeZ(node);
  const y = nav.nodeY(node);
  // Only where a player stands clear, on what's under its middle.
  if (world.overlaps(x, z, lib.MOVEMENT.radius, y + 0.3, y + 1.6)) continue;
  if (Math.abs(world.groundAt(x, z, 0, y + 0.1) - y) > 0.05) continue;
  state.entities.length = 0;
  state.ground.length = 0;
  // A hair above: nav heights are float32, a little under the surface they were taken from.
  const c = lib.spawnCharacter(state, world, x, z, (node * 2.399) % (Math.PI * 2), y + 0.01);
  // The floor the drop goes by: under the body, which may be a step above the nav's.
  const floor = world.groundAt(c.x, c.z, lib.MOVEMENT.radius, c.y + 0.1);
  n.spots++;
  let stackedHere = false;
  for (let k = 0; k < perSpot; k++) {
    const g = lib.dropItem(state, c, lib.createItem(items, MIX[k % MIX.length]), world, items);
    n.drops++;
    if (world.overlaps(g.x, g.z, 0.02, g.y + 0.03, g.y + 0.1)) n.inside++;
    else if (circlesOf(g).some(([cx, cz, r]) => world.overlaps(cx, cz, r, g.y + 0.03, g.y + 0.25)))
      n.poking++;
    if (Math.abs(g.y - floor) > lib.GROUND.rise) n.offFloor++;
    if (!lib.lootInSight(world, c, g.x, g.y + 0.1, g.z)) n.hidden++;
    if (Math.hypot(g.x - x, g.z - z) <= lib.GROUND.feetScatter + 1e-6) n.feet++;
    else if (state.ground.slice(0, -1).some((o) => touching(g, o))) {
      n.stacked++;
      stackedHere = true;
    }
  }
  if (stackedHere) stackedSpots++;
}

const pct = (k, of) => `${k} (${((100 * k) / Math.max(1, of)).toFixed(1)}%)`;
console.log(`${id}: ${n.spots} spots, ${perSpot} drops each (${MIX.join(', ')})\n`);
console.log('| Check | Drops |');
console.log('|---|---|');
console.log(`| Inside a solid | ${pct(n.inside, n.drops)} |`);
console.log(`| Poking into a wall or prop | ${pct(n.poking, n.drops)} |`);
console.log(`| Off the floor dropped from | ${pct(n.offFloor, n.drops)} |`);
console.log(`| Out of the dropper's sight | ${pct(n.hidden, n.drops)} |`);
console.log(`| On another item (no room) | ${pct(n.stacked, n.drops)} |`);
console.log(`| At the feet (nowhere open) | ${pct(n.feet, n.drops)} |`);
console.log(`\nSpots where any drop had to stack: ${pct(stackedSpots, n.spots)}`);
