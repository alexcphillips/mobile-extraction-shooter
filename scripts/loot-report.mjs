// What a map's loot comes to (2026-12-09, from the Port loot review): the average count and
// value of what its containers and loose spots roll in one raid, worked out exactly from the
// compiled map (each spot's chance, its one-of group, each container's mix and its tables'
// rolls), not by rolling. Bodies aren't counted. A report, not a gate.
//
//   node scripts/loot-report.mjs <map> [--places] [--place <name>] [--tables] [--items <rarity>] [--gaps] [--json <file>]
//
// Always prints: per raid by rarity (containers, loose, value), the totals, the share the
// top tables take, and the loot items and tables the map can never roll. --places lists
// places (marker ids' first word) by value, what's behind a keyed door in a column of its own; --tables every table rolled; --items lists one
// rarity's items by how often they roll; --place one place's containers and spots, richest first;
// containers and spots are counted by the chance each is in the raid (a `oneOf` car's copies
// add up to one car), with the share of containers there that open empty;
// --gaps the ground too far to walk from anything to find, under a roof and in the open.
import { writeFileSync } from 'node:fs';
import { FAR, lootGaps } from './mapkit/loot-gaps.mjs';
import { loadLoot, lockedMarkers, mapLoot } from './mapkit/loot-math.mjs';

const args = process.argv.slice(2);
const mapId = args.find(
  (a, i) => !a.startsWith('--') && !['--items', '--json', '--place'].includes(args[i - 1]),
);
if (!mapId)
  throw new Error(
    'usage: loot-report.mjs <map> [--places] [--tables] [--items <rarity>] [--json <file>]',
  );
const flag = (f) => args.includes(f);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);

const ctx = await loadLoot();
const { lib, items, tables, picks } = ctx;
const map = ctx.compile(mapId);
const value = (i) => i.value ?? i.price ?? 0;
const tier = (i) => (i.type === 'loot' ? i.rarity : i.type);
const shut = lockedMarkers(ctx, map);
const { containers, spots, byItem, byTable, byPlace, byMarker } = mapLoot(ctx, map, { locked: shut });

const f1 = (v) => v.toFixed(1);
const k = (v) => `${Math.round(v / 1000)}k`;
const pad = (s, n) => String(s).padEnd(n);
const pct = (part, of) => (of > 0 ? `${Math.round((100 * part) / of)}%` : '-');
console.log(
  `${mapId}: ${Math.round(containers)} containers, ${Math.round(spots)} loose spots in play (per raid, on average; bodies not counted)`,
);
const ORDER = ['mythic', 'legendary', 'epic', 'rare', 'uncommon', 'common'];
const tiers = new Map();
for (const [id, v] of byItem) {
  const i = items.get(id);
  const t = tier(i);
  if (!tiers.has(t)) tiers.set(t, { cont: 0, loose: 0, value: 0 });
  const T = tiers.get(t);
  T.cont += v.cont;
  T.loose += v.loose;
}
// value with counts, by table
const valueOf = new Map();
for (const [t, v] of byTable)
  for (const [item, p, count] of picks.get(t)) {
    const i = items.get(item);
    const key = tier(i);
    valueOf.set(key, (valueOf.get(key) ?? 0) + (v.cont + v.loose) * p * count * value(i));
  }
const rows = [...tiers].sort(
  (a, b) =>
    (ORDER.indexOf(a[0]) + 1 || 99) - (ORDER.indexOf(b[0]) + 1 || 99) ||
    (valueOf.get(b[0]) ?? 0) - (valueOf.get(a[0]) ?? 0),
);
console.log(`${pad('', 12)}${pad('cont', 7)}${pad('loose', 7)}value`);
let tc = 0;
let tl = 0;
let tv = 0;
for (const [t, T] of rows) {
  tc += T.cont;
  tl += T.loose;
  tv += valueOf.get(t) ?? 0;
  console.log(`${pad(t, 12)}${pad(f1(T.cont), 7)}${pad(f1(T.loose), 7)}${k(valueOf.get(t) ?? 0)}`);
}
console.log(`${pad('total', 12)}${pad(f1(tc), 7)}${pad(f1(tl), 7)}${k(tv)}`);
const loot = [...byItem].filter(([id]) => items.get(id).type === 'loot');
const lootN = loot.reduce((s, [, v]) => s + v.cont + v.loose, 0);
const common = loot
  .filter(([id]) => items.get(id).rarity === 'common')
  .reduce((s, [, v]) => s + v.cont + v.loose, 0);
const behind = [...byPlace.values()].reduce((s, p) => s + p.locked, 0);
console.log(`unlocked value: ${k(tv - behind)}, and ${k(behind)} behind keyed doors`);
console.log(`commons: ${Math.round((100 * common) / lootN)}% of loot items`);
const topTables = [...byTable].map(([t, v]) => [t, v.cont + v.loose]).sort((a, b) => b[1] - a[1]);
const totalRolls = topTables.reduce((s, [, v]) => s + v, 0);
console.log(
  `top tables: ${topTables
    .slice(0, 4)
    .map(([t, v]) => `${t} ${Math.round((100 * v) / totalRolls)}%`)
    .join(', ')}`,
);

const never = [...items.values()].filter((i) => i.type === 'loot' && !byItem.has(i.id));
const byRarity = {};
for (const i of never) (byRarity[i.rarity] ??= []).push(i.id);
console.log(`loot items never rolled here: ${never.length}`);
for (const r of ORDER) if (byRarity[r]) console.log(`  ${r}: ${byRarity[r].join(', ')}`);
const unused = [...tables.keys()].filter((t) => !byTable.has(t));
console.log(`tables not rolled here: ${unused.join(', ') || 'none'}`);

if (flag('--places')) {
  console.log(
    `\n${pad('place', 12)}${pad('cont', 6)}${pad('empty', 7)}${pad('spots', 7)}${pad('items', 7)}${pad('leg+myth', 10)}${pad('value', 8)}locked`,
  );
  for (const [p, v] of [...byPlace].sort((a, b) => b[1].value - a[1].value))
    console.log(
      `${pad(p, 12)}${pad(f1(v.containers), 6)}${pad(pct(v.empty, v.containers), 7)}${pad(f1(v.spots), 7)}${pad(f1(v.n), 7)}${pad(v.top.toFixed(2), 10)}${pad(k(v.value), 8)}${v.locked ? k(v.locked) : ''}`,
    );
}
if (flag('--tables')) {
  console.log(`\n${pad('table', 26)}${pad('cont', 7)}loose`);
  for (const [t, v] of [...byTable].sort((a, b) => b[1].cont + b[1].loose - a[1].cont - a[1].loose))
    console.log(`${pad(t, 26)}${pad(v.cont.toFixed(2), 7)}${v.loose.toFixed(2)}`);
}
const place = opt('--place');
if (place) {
  console.log(
    `\n${pad(place, 40)}${pad('there', 7)}${pad('empty', 7)}${pad('items', 7)}${pad('leg+myth', 10)}value`,
  );
  for (const [id, , n, top, v, there, empty] of byMarker
    .filter((m) => m[1] === place)
    .sort((a, b) => b[3] - a[3] || b[4] - a[4]))
    console.log(
      `${pad(id, 40)} ${pad(pct(there, 1), 7)}${pad(empty === undefined ? '-' : pct(empty, 1), 7)}${pad(f1(n), 7)}${pad(top.toFixed(2), 10)}${pad(k(v), 7)}${shut.has(id) ? 'locked' : ''}`,
    );
}
const which = opt('--items');
if (which) {
  console.log(`\n${which} items, per raid:`);
  for (const [id, v] of [...byItem]
    .filter(([id]) => tier(items.get(id)) === which)
    .sort((a, b) => b[1].cont + b[1].loose - a[1].cont - a[1].loose))
    console.log(`  ${pad(id, 32)}${(v.cont + v.loose).toFixed(3)}`);
}
if (flag('--gaps')) {
  // named by the nearest thing on the map with an id
  const named = map.markers.filter((m) => !m.id.startsWith('#'));
  console.log(`\nno loot within ${FAR.in} m's walk under a roof, or ${FAR.out} m outside:`);
  console.log(`${pad('where', 24)}${pad('middle', 18)}${pad('m²', 7)}${pad('farthest', 10)}at`);
  const xyz = (p) => p.map((v) => Math.round(v)).join(',');
  for (const g of lootGaps(map, lib)) {
    const away = (m) => Math.hypot(m.x - g.near[0], m.z - g.near[2]);
    const by = named.reduce((a, m) => (away(m) < away(a) ? m : a)).id;
    console.log(
      `${pad(`${g.kind} ${by}`.slice(0, 23), 24)}${pad(xyz(g.near), 18)}${pad(Math.round(g.area), 7)}${pad(`${Math.round(g.far)} m`, 10)}${xyz(g.pos)}`,
    );
  }
}
const json = opt('--json');
if (json)
  writeFileSync(
    json,
    JSON.stringify({
      map: mapId,
      items: Object.fromEntries(byItem),
      tables: Object.fromEntries(byTable),
      places: Object.fromEntries(byPlace),
    }),
  );
