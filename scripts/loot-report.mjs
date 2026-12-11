// What a map's loot comes to (2026-12-09, from the Port loot review): the average count and
// value of what its containers and loose spots roll in one raid, worked out exactly from the
// compiled map (each spot's chance, its one-of group, each container's mix and its tables'
// rolls), not by rolling. Bodies aren't counted. A report, not a gate.
//
//   node scripts/loot-report.mjs <map> [--places] [--place <name>] [--tables] [--items <rarity>] [--gaps] [--json <file>]
//
// Always prints: per raid by rarity (containers, loose, value), the totals, the share the
// top tables take, and the loot items and tables the map can never roll. --places lists
// places (marker ids' first word) by value; --tables every table rolled; --items lists one
// rarity's items by how often they roll; --place one place's containers and spots, richest first;
// --gaps the ground too far to walk from anything to find, under a roof and in the open.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs, SHARED, readContent } from './mapkit/import-ts.mjs';
import { FAR, lootGaps } from './mapkit/loot-gaps.mjs';

const ROOT = resolve(import.meta.dirname, '..');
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

const lib = await importTs([SHARED]);
const dir = (d) =>
  readdirSync(resolve(ROOT, 'content', d))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(ROOT, 'content', d, f), 'utf8')));
const files = {};
for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
  if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
const raw = readContent(`maps/${mapId}.json`);
if (!raw) throw new Error(`no map content/maps/${mapId}.json`);
const map = lib.compileMap(
  lib.loadById(lib.MAP_FORMAT, { [`content/maps/${mapId}.json`]: raw }).get(mapId),
  prefabs,
);

const items = new Map(dir('items').map((i) => [i.id, i]));
const tables = new Map(dir('loot-tables').map((t) => [t.id, t]));
const kinds = new Map(dir('loot-containers').map((c) => [c.id, c]));
const mean = (r) => (r[0] + r[1]) / 2;
const value = (i) => i.value ?? i.price ?? 0;
const tier = (i) => (i.type === 'loot' ? i.rarity : i.type);
const table = (id) => {
  const t = tables.get(id);
  if (!t) throw new Error(`no loot table '${id}'`);
  return t;
};

/** Each table's items as [item, chance of a pick, mean count]. */
const picks = new Map();
for (const [id, t] of tables) {
  const tot = t.items.reduce((s, e) => s + e.weight, 0);
  picks.set(
    id,
    t.items.map((e) => [
      e.item,
      e.weight / tot,
      items.get(e.item)?.type === 'weapon' || !e.count ? 1 : mean(e.count),
    ]),
  );
}

/** The odds that a container is there at all: an option of a `oneOf` copy by its weight. */
function oneOfShare(m) {
  if (!m.rolled) return 1;
  const all = map.markers.filter((o) => o.rolled?.of === m.rolled.of);
  return m.rolled.weight / all.reduce((s, o) => s + o.rolled.weight, m.rolled.empty);
}

/** A marker's tables as [table, items it rolls from it on average]. */
function rollsOf(m, groups) {
  if (m.type === 'lootContainer') {
    const mix = lib.containerMix(m, kinds);
    if (!mix) return [];
    const opts = Object.entries(mix.tables);
    const sum = opts.reduce((s, [, w]) => s + w, 0);
    const there = oneOfShare(m); // a oneOf's option: its odds of being there
    const all = sum + (mix.empty ?? 0);
    if (!mix.each) return opts.map(([t, w]) => [t, ((there * w) / all) * mean(table(t).rolls)]);
    // with `each`: the rolls of a table picked without the empty weight, then a pick per item
    const n = opts.reduce((s, [t, w]) => s + (w / sum) * mean(table(t).rolls), 0);
    return opts.map(([t, w]) => [t, (there * n * w) / all]);
  }
  let p = m.chance ?? 1;
  if (m.oneOf !== undefined) {
    const units = groups.get(m.oneOf).size;
    p *= Math.min(map.lootGroups?.[m.oneOf]?.pick ?? 1, units) / units;
  }
  const mix = lib.spotMix(m);
  const opts = Object.entries(mix.tables);
  const all = opts.reduce((s, [, w]) => s + w, 0) + (mix.empty ?? 0);
  return opts.map(([t, w]) => [t, (p * w) / all]);
}

const groups = new Map();
for (const m of map.markers)
  if (m.type === 'lootSpawn' && m.oneOf !== undefined) {
    if (!groups.has(m.oneOf)) groups.set(m.oneOf, new Set());
    groups.get(m.oneOf).add(m.unit ?? m.id);
  }

const byItem = new Map(); // item -> { cont, loose }
const byTable = new Map(); // table -> { cont, loose }
const byPlace = new Map(); // place -> { containers, spots, n, value, top }
const byMarker = []; // [id, place, items, leg+myth, value]
let containers = 0;
let spots = 0;
const add = (m, k, where, v) => {
  if (!m.has(k)) m.set(k, { cont: 0, loose: 0 });
  m.get(k)[where] += v;
};
const placeOf = (id) => (id.startsWith('#') ? '(unnamed)' : id.split('-')[0]);
for (const m of map.markers) {
  if (m.type !== 'lootContainer' && m.type !== 'lootSpawn') continue;
  const where = m.type === 'lootContainer' ? 'cont' : 'loose';
  if (where === 'cont') containers++;
  else spots++;
  const place = placeOf(m.id);
  if (!byPlace.has(place)) byPlace.set(place, { containers: 0, spots: 0, n: 0, value: 0, top: 0 });
  const P = byPlace.get(place);
  P[where === 'cont' ? 'containers' : 'spots']++;
  const M = [m.id, place, 0, 0, 0];
  for (const [t, r] of rollsOf(m, groups)) {
    add(byTable, t, where, r);
    for (const [item, p, count] of picks.get(t)) {
      const i = items.get(item);
      add(byItem, item, where, r * p);
      M[2] += r * p;
      M[4] += r * p * count * value(i);
      if (i.type === 'loot' && (i.rarity === 'legendary' || i.rarity === 'mythic')) M[3] += r * p;
    }
  }
  P.n += M[2];
  P.top += M[3];
  P.value += M[4];
  byMarker.push(M);
}

const f1 = (v) => v.toFixed(1);
const k = (v) => `${Math.round(v / 1000)}k`;
const pad = (s, n) => String(s).padEnd(n);
console.log(
  `${mapId}: ${containers} containers, ${spots} loose spots (per raid, on average; bodies not counted)`,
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
    `\n${pad('place', 12)}${pad('cont', 6)}${pad('spots', 7)}${pad('items', 7)}${pad('leg+myth', 10)}value`,
  );
  for (const [p, v] of [...byPlace].sort((a, b) => b[1].value - a[1].value))
    console.log(
      `${pad(p, 12)}${pad(v.containers, 6)}${pad(v.spots, 7)}${pad(f1(v.n), 7)}${pad(v.top.toFixed(2), 10)}${k(v.value)}`,
    );
}
if (flag('--tables')) {
  console.log(`\n${pad('table', 26)}${pad('cont', 7)}loose`);
  for (const [t, v] of [...byTable].sort((a, b) => b[1].cont + b[1].loose - a[1].cont - a[1].loose))
    console.log(`${pad(t, 26)}${pad(v.cont.toFixed(2), 7)}${v.loose.toFixed(2)}`);
}
const place = opt('--place');
if (place) {
  console.log(`\n${pad(place, 40)}${pad('items', 7)}${pad('leg+myth', 10)}value`);
  for (const [id, , n, top, v] of byMarker
    .filter((m) => m[1] === place)
    .sort((a, b) => b[3] - a[3] || b[4] - a[4]))
    console.log(`${pad(id, 40)}${pad(f1(n), 7)}${pad(top.toFixed(2), 10)}${k(v)}`);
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
