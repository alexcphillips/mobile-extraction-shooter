// How fair a map's player spawns are to each other in PvP (docs/coop.md, C19): one row per
// spawn, from the map compiled into the sim's world and nav grid.
//
//   node scripts/spawn-fairness.mjs <map> [--loot 60]
//
// sees     other spawns with a clear shot at standing eye height, from anywhere in a party's
//          line, through solids only: leaves hide but don't stop a bullet
// nearest  the nearest other spawn: straight and on foot (how soon a fight can come)
// extracts on foot to the nearest and farthest extraction this spawn may use (noExtracts),
//          and any with no nav path from it (one reached only by wading or a jump, like
//          Port's boat, shows here: walk it to be sure)
// loot     loot spots (containers and loose loot) within --loot meters on foot
//
// Below the table, pairs that open up once either party takes a few steps (STEPS m round each
// spawn): over OPENS of the lines between the two are clear. Spots hidden by a tree trunk or two
// pass `sees` and still have squads shooting in the first seconds. Break the line or part them.
//
// Exits 1 if any two spawns see each other: the one hard rule. The rest is for judging
// spread: a spawn far below the others on extracts or loot, or a pair much closer on foot
// than the rest, is worth a look. raid-loop's spreadSpawn starts groups apart, so the
// nearest pair only meets when the map is nearly full.
import { readdirSync } from 'node:fs';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const args = process.argv.slice(2);
const id = args[0];
if (!id) {
  console.error('usage: node scripts/spawn-fairness.mjs <map> [--loot 60]');
  process.exit(2);
}
const li = args.indexOf('--loot');
const LOOT_WALK = li < 0 ? 60 : Number(args[li + 1]);
const EYE = 1.6;

const lib = await importTs([SHARED]);
const files = {};
for (const f of readdirSync('content/prefabs'))
  if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
const raw = lib
  .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) })
  .get(id);
const map = lib.compileMap(raw, prefabs);
const world = new lib.CollisionWorld(map.world);
const nav = new lib.NavGrid(world);

const spawns = map.markers.filter((m) => m.type === 'playerSpawn');
const loot = map.markers.filter((m) => m.type === 'lootContainer' || m.type === 'lootSpawn');
const extracts = map.zones
  .filter((z) => z.extraction)
  .map((z) => {
    const n = z.points.length;
    const mid = [
      z.points.reduce((s, p) => s + p[0], 0) / n,
      z.points.reduce((s, p) => s + p[1], 0) / n,
    ];
    // Its middle and corners, each pulled a meter in: a zone on the water (a boat) has
    // walkable ground only at its edge.
    const spots = [
      mid,
      ...z.points.map(([x, zz]) => {
        const d = Math.hypot(mid[0] - x, mid[1] - zz) || 1;
        return [x + (mid[0] - x) / d, zz + (mid[1] - zz) / d];
      }),
    ];
    return { id: z.id, y: z.extraction.y, spots };
  });

/** Meters on foot from a point to every nav node (Dijkstra over the grid and its ladders). */
function walkFrom(x, y, z) {
  const dist = new Float64Array(nav.nodeCount).fill(Infinity);
  const start = nav.nearest(x, y, z);
  if (start < 0) return dist;
  // A binary heap of [distance, node].
  const hd = [];
  const hn = [];
  const push = (d, n) => {
    let i = hd.length;
    hd.push(d);
    hn.push(n);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hd[p] <= d) break;
      hd[i] = hd[p];
      hn[i] = hn[p];
      i = p;
    }
    hd[i] = d;
    hn[i] = n;
  };
  const pop = () => {
    const d = hd[0];
    const n = hn[0];
    const ld = hd.pop();
    const ln = hn.pop();
    if (hd.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= hd.length) break;
        if (c + 1 < hd.length && hd[c + 1] < hd[c]) c++;
        if (hd[c] >= ld) break;
        hd[i] = hd[c];
        hn[i] = hn[c];
        i = c;
      }
      hd[i] = ld;
      hn[i] = ln;
    }
    return [d, n];
  };
  dist[start] = 0;
  push(0, start);
  const cs = nav.cellSize;
  while (hd.length) {
    const [d, n] = pop();
    if (d > dist[n]) continue;
    for (let k = 0; k < 8; k++) {
      const m = nav.neighbor(n, k);
      if (m < 0) continue;
      const nd = d + (k < 4 ? cs : cs * Math.SQRT2);
      if (nd < dist[m]) {
        dist[m] = nd;
        push(nd, m);
      }
    }
    for (const m of nav.ladderNeighbors(n) ?? []) {
      const nd = d + Math.abs(nav.nodeY(m) - nav.nodeY(n));
      if (nd < dist[m]) {
        dist[m] = nd;
        push(nd, m);
      }
    }
  }
  return dist;
}

/** Where a party of four stands at a spawn: side by side across its facing (RaidLoop.begin). */
const SPREAD = [0, 0.9, -0.9, 1.8, -1.8];
const party = (s) =>
  SPREAD.map((k) => [s.x + Math.cos(s.yaw) * k, s.y + EYE, s.z - Math.sin(s.yaw) * k]);

/** Whether anyone in a party at spawn a could see anyone in one at spawn b, at eye height. */
function line(a, b) {
  for (const [ax, ay, az] of party(a))
    for (const [bx, by, bz] of party(b)) {
      const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
      const len = Math.hypot(dx, dy, dz);
      if (world.raycast(ax, ay, az, dx / len, dy / len, dz / len, len) >= len) return true;
    }
  return false;
}

const STEPS = [4, 9];
const OPENS = 0.05;
/** Eye points a party reaches in its first steps: the spawn and two rings round it. */
const round = (s) =>
  [
    [0, 0],
    ...STEPS.flatMap((r) =>
      [0, 1, 2, 3, 4, 5].map((k) => [
        r * Math.cos(r + (k * Math.PI) / 3),
        r * Math.sin(r + (k * Math.PI) / 3),
      ]),
    ),
  ].map(([dx, dz]) => [s.x + dx, world.groundAt(s.x + dx, s.z + dz, 0.3, s.y + 2) + EYE, s.z + dz]);
/** The share of lines between two spawns' first steps that nothing solid stops. */
function opens(a, b) {
  let clear = 0;
  let all = 0;
  for (const p of round(a))
    for (const q of round(b)) {
      const d = q.map((v, i) => v - p[i]);
      const len = Math.hypot(...d);
      all++;
      if (world.raycast(...p, ...d.map((v) => v / len), len) >= len) clear++;
    }
  return clear / all;
}

const at = (dist, x, y, z) => {
  const n = nav.nearest(x, y, z);
  return n < 0 ? Infinity : dist[n];
};
const m = (d) => (d === Infinity ? 'none' : `${Math.round(d)}`);

const walks = spawns.map((s) => walkFrom(s.x, s.y, s.z));
const rows = [];
let seen = 0;
spawns.forEach((s, i) => {
  const sees = [];
  let near = null;
  spawns.forEach((o, j) => {
    if (i === j) return;
    const [dx, dz] = [o.x - s.x, o.z - s.z];
    if (line(s, o)) {
      sees.push(o.id);
      seen++;
    }
    const foot = at(walks[i], o.x, o.y, o.z);
    if (!near || foot < near.foot) near = { id: o.id, foot, line: Math.hypot(dx, dz) };
  });
  const allowed = extracts.filter((e) => !(s.noExtracts ?? []).includes(e.id));
  const ex = allowed.map((e) => Math.min(...e.spots.map(([x, z]) => at(walks[i], x, e.y, z))));
  const lost = allowed.filter((_, k) => ex[k] === Infinity).map((e) => e.id);
  const found = ex.filter((d) => d < Infinity);
  const spots = loot.filter((l) => at(walks[i], l.x, l.y, l.z) <= LOOT_WALK).length;
  rows.push([
    s.id,
    sees.join(' ') || '-',
    near ? `${near.id} ${Math.round(near.line)}/${m(near.foot)}` : '-',
    (found.length
      ? `${m(Math.min(...found))}-${m(Math.max(...found))} (${found.length})`
      : 'NONE') + (lost.length ? ` no nav path: ${lost.join(' ')}` : ''),
    String(spots),
  ]);
});

const head = [
  'spawn',
  'sees',
  'nearest (m line/foot)',
  'extracts m (count)',
  `loot ≤${LOOT_WALK} m`,
];
const w = head.map((h, k) => Math.max(h.length, ...rows.map((r) => r[k].length)));
for (const r of [head, ...rows]) console.log(r.map((c, k) => c.padEnd(w[k])).join('  '));
spawns.forEach((s, i) => {
  for (const o of spawns.slice(i + 1)) {
    const share = opens(s, o);
    if (share > OPENS)
      console.log(
        `\nopens up within ${STEPS.at(-1)} m: ${s.id} and ${o.id}, ${Math.round(share * 100)}% of lines clear at ${Math.round(Math.hypot(o.x - s.x, o.z - s.z))} m`,
      );
  }
});
if (seen) {
  console.log(`\n${seen / 2} pair(s) of spawns see each other at eye height: fix before PvP.`);
  process.exit(1);
}
