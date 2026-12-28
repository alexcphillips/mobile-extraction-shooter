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
// rolls and no vendor sells; a barter input found less often a raid than its vendor level
// asks (BARTER_FOUND), unless a vendor sells it for cash.
// Warnings: a container whose rolls can come to more than its grid holds, so the game drops
// what doesn't fit; on one map, an item rolled MEDIAN_HIGH times the median of its rarity and
// category or more, or MEDIAN_LOW of it or less; one item at least KIND_SHARE of what a container kind
// holds (kinds picking at least KIND_MIN items a raid); a category's share of a map's loot
// outside its band; a loot item only one container or spot rolls; a Hangar cost item one
// live map can't roll (and no vendor sells). --errors hides warnings.
//
// Limits:
//   OFTEN_ROLLS 3 and FEW_ITEMS 8: three picks a raid is a place a player meets most raids;
//     its items are counted across the tables its blend draws on, never one table alone.
//   MEDIAN_HIGH 2.5, MEDIAN_LOW 0.25: rolls per raid against the median of the map's items
//     of the same rarity and category. MEDIAN_GROUP 6: only among that many items or more.
//   OVERFLOW_SHARE 0.01: a container kind and mix that loses an item to a full grid in one
//     opening in a hundred or more (rolled OVERFLOW_ROLLS times with the game's own code).
//   KIND_SHARE 0.4, KIND_MIN 1: an item in two of five picks reads as "this box is X".
//   BARTER_FOUND level II 0.25, level III 0.1, level IV any: found a raid in containers and
//     loose on the live map that holds most of it, bodies left out (the user's call).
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
  medianGroup: 6,
  overflowShare: 0.01,
  kindShare: 0.4,
  kindMin: 1,
  barterFound: { 2: 0.25, 3: 0.1 },
};
const LIVE = ['calder', 'blackwater'];
// Counts for what can roll, but its shares, medians and targets are not judged.
const PRESENCE_ONLY = ['tutorial'];

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const keep = JSON.parse(readFileSync(resolve(import.meta.dirname, 'loot-check-keep.json'), 'utf8'));

const ctx = await loadLoot();

/** How many times each kind and mix is rolled to find what its grid can't hold. */
const OVERFLOW_ROLLS = 2000;
/**
 * Each container kind and mix on a map, rolled and packed with the game's own code (rollMix,
 * addItem) from one fixed seed: the share of openings in which something didn't fit and was
 * left out. A single item too big for the grid is the `fit` error's; this is several items
 * that fit alone but not together.
 */
function overflows(map) {
  const { lib, kinds, blends, tables, items } = ctx;
  const groups = new Map();
  for (const m of map.markers) {
    if (m.type !== 'lootContainer') continue;
    const mix = lib.containerMix(m, kinds, blends, tables);
    const grid = kinds.get(m.container)?.grid;
    if (!mix || !grid) continue;
    const key = `${m.container} ${JSON.stringify(mix)}`;
    if (!groups.has(key)) groups.set(key, { kind: m.container, grid, mix, ids: [] });
    groups.get(key).ids.push(m.id);
  }
  const out = [];
  for (const g of groups.values()) {
    const rng = lib.createRng(7);
    let lost = 0;
    for (let k = 0; k < OVERFLOW_ROLLS; k++) {
      const box = lib.createGrid(g.grid[0], g.grid[1], true);
      let left = 0;
      for (const item of lib.rollMix(items, tables, g.mix, rng))
        left += lib.addItem(items, box, item);
      if (left > 0) lost++;
    }
    if (lost)
      out.push({
        kind: g.kind,
        grid: g.grid,
        tables: Object.keys(g.mix.tables),
        placed: g.ids.length,
        example: g.ids[0],
        share: lost / OVERFLOW_ROLLS,
      });
  }
  return out;
}
const maps = [];
for (const id of [...LIVE, ...PRESENCE_ONLY]) {
  const map = ctx.compile(id);
  const L = mapLoot(ctx, map);
  const B = bodyLoot(ctx, map);
  const itemRolls = new Map([...L.byItem].map(([i, v]) => [i, v.cont + v.loose]));
  const foundRolls = new Map(itemRolls); // before the bodies are added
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
  const sources = [...L.bySource, ...B.bySource].map(([s, v]) => ({
    id: s,
    tables: [...v.tables],
    rolls: v.rolls,
  }));
  maps.push({
    id,
    sources,
    overflows: overflows(map),
    volume: LIVE.includes(id),
    ownMixes,
    itemRolls,
    foundRolls,
    tableRolls,
    kindItems: L.byKind,
    itemMarkers: L.markersOf,
    bodyItems,
  });
}

const vendors = contentDir('vendors');
const { errors, warnings } = checkLoot(
  {
    items: ctx.items,
    tables: ctx.tables,
    maps,
    kinds: ctx.kinds,
    hangar: contentDir('hangar'),
    sold: new Map(vendors.flatMap((v) => (v.sells ?? []).map((s) => [s.item, v.id]))),
    vendors,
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
