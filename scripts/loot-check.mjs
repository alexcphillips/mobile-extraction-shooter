// Catches bad loot items and tables (LB-1): what can't drop, tables that repeat themselves,
// weights that break looting.md's rules, and the shape of each live map's loot. Worked out
// exactly from the compiled live maps (mapkit/loot-math.mjs, as loot-report.mjs does), bodies
// included. Errors exit non-zero; warnings are for a person to weigh. Intent the numbers
// can't know (a category's band on a map, an item allowed one spot or kept off a map, a
// small table on purpose) lives in scripts/loot-check-keep.json, each entry with its reason.
//
//   node scripts/loot-check.mjs [--errors] [--json <file>]
//
// Errors: a loot item no table holds; one no live map can roll; a table nothing rolls; a
// table rolled at least OFTEN_ROLLS times a raid on one map with fewer than FEW_ITEMS items;
// within one rarity in a table, a pricier item weighted above a cheaper one; an item kept
// off a map that the map rolls; a container or spot that writes out a mix of several tables
// instead of naming a blend from content/loot-blends (LB-4); a Hangar cost item no live map
// rolls and no vendor sells.
// Warnings: an item rolled MEDIAN_HIGH times its rarity's median or more, or MEDIAN_LOW of
// it or less (live maps added up); one item at least KIND_SHARE of what a container kind
// holds (kinds picking at least KIND_MIN items a raid); a category's share of a map's loot
// outside its band; a loot item only one container or spot rolls; a Hangar cost item one
// live map can't roll (and no vendor sells). --errors hides warnings.
//
// Limits:
//   OFTEN_ROLLS 3 and FEW_ITEMS 8: three rolls a raid is a table a player meets most raids.
//   MEDIAN_HIGH 2.5, MEDIAN_LOW 0.25: rolls per raid against the item's rarity's median.
//   KIND_SHARE 0.4, KIND_MIN 1: an item in two of five picks reads as "this box is X".
// The tutorial counts for "can it roll" only; its loot isn't in the shares.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkLoot } from './mapkit/loot-check.mjs';
import { bodyLoot, contentDir, loadLoot, mapLoot } from './mapkit/loot-math.mjs';

const LIMITS = {
  oftenRolls: 3,
  fewItems: 8,
  medianHigh: 2.5,
  medianLow: 0.25,
  kindShare: 0.4,
  kindMin: 1,
};
const LIVE = ['port', 'calder'];
const PRESENCE_ONLY = ['tutorial'];

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const keep = JSON.parse(readFileSync(resolve(import.meta.dirname, 'loot-check-keep.json'), 'utf8'));

const ctx = await loadLoot();
const maps = [];
for (const id of [...LIVE, ...PRESENCE_ONLY]) {
  const map = ctx.compile(id);
  const L = mapLoot(ctx, map);
  const B = bodyLoot(ctx, map);
  const itemRolls = new Map([...L.byItem].map(([i, v]) => [i, v.cont + v.loose]));
  const tableRolls = new Map([...L.byTable].map(([t, v]) => [t, v.cont + v.loose]));
  const bodyItems = new Set();
  for (const [t, r] of B.byTable) {
    tableRolls.set(t, (tableRolls.get(t) ?? 0) + r);
    for (const [i, p] of ctx.picks.get(t)) {
      itemRolls.set(i, (itemRolls.get(i) ?? 0) + r * p);
      if (p > 0) bodyItems.add(i);
    }
  }
  // a written-out mix of several tables: a blend's job (one table, however full, can't drift)
  const ownMixes = map.markers
    .filter(
      (m) =>
        (m.type === 'lootContainer' || m.type === 'lootSpawn') &&
        m.mix &&
        !('blend' in m.mix) &&
        Object.keys(m.mix.tables).length > 1,
    )
    .map((m) => m.id);
  maps.push({
    id,
    volume: LIVE.includes(id),
    ownMixes,
    itemRolls,
    tableRolls,
    kindItems: L.byKind,
    itemMarkers: L.markersOf,
    bodyItems,
  });
}

const { errors, warnings } = checkLoot(
  {
    items: ctx.items,
    tables: ctx.tables,
    maps,
    kinds: ctx.kinds,
    hangar: contentDir('hangar'),
    sold: new Map(contentDir('vendors').flatMap((v) => (v.sells ?? []).map((s) => [s.item, v.id]))),
  },
  keep,
  LIMITS,
);
const group = (list) => {
  const by = new Map();
  for (const x of list) by.set(x.code, [...(by.get(x.code) ?? []), x.msg]);
  return by;
};
const show = (title, list) => {
  console.log(`${title}: ${list.length}`);
  for (const [code, msgs] of group(list)) {
    console.log(`  ${code} (${msgs.length})`);
    for (const m of msgs) console.log(`    ${m}`);
  }
};
show('errors', errors);
if (!args.includes('--errors')) show('warnings', warnings);
const json = opt('--json');
if (json) writeFileSync(json, JSON.stringify({ errors, warnings }, null, 2));
process.exitCode = errors.length ? 1 : 0;
