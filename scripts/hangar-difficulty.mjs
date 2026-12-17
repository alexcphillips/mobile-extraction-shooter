// How hard each Hangar upgrade is to gather, by map: for every level's cost items, how many
// loot tables hold each item, how many containers and spots on each map can roll it, how many
// a raid rolls on average (the same exact math as loot-report.mjs), and so how many raids it
// takes to find the count the level asks for. A level is as slow as its slowest item (you
// gather them all at once), so its figure is that bottleneck's raids. A report, not a gate.
//
//   node scripts/hangar-difficulty.mjs [module] [--maps port,calder] [--share 0.3] [--bodies] [--items]
//
// "Raids" assume you search the whole map each raid; --share sets the part you really search
// (0.3 = 30% of it), which scales every raid count. --bodies adds scav and PMC bodies (a rough
// ceiling: every slot filled and killed). --items lists each cost item under its level; without
// it only the level lines print. Items a vendor sells are marked with the vendor and its level.
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { bodyLoot, contentDir, loadLoot, mapLoot } from './mapkit/loot-math.mjs';

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const flag = (f) => args.includes(f);
const only = args.find(
  (a, i) => !a.startsWith('--') && !['--maps', '--share'].includes(args[i - 1]),
);
const share = Number(opt('--share') ?? 1);
if (!(share > 0 && share <= 1)) throw new Error('--share takes a number above 0, up to 1');
const mapIds = (
  opt('--maps') ??
  readdirSync(resolve(import.meta.dirname, '../content/maps'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .filter((m) => m !== 'tutorial')
    .join(',')
).split(',');

const ctx = await loadLoot();
const { items, tables, picks } = ctx;
const modules = contentDir('hangar')
  .filter((h) => !only || h.id === only)
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
if (!modules.length) throw new Error(`no Hangar module "${only}"`);

// where each item can be bought
const sold = new Map();
for (const v of contentDir('vendors'))
  for (const s of v.sells ?? [])
    sold.set(s.item, `${v.id}${s.level ? ` L${s.level}` : ''}`);

// how many tables hold each item
const inTables = new Map();
for (const t of tables.values())
  for (const e of t.items) if (e.weight > 0) inTables.set(e.item, (inTables.get(e.item) ?? 0) + 1);

// per map: item -> { rate per raid, containers and spots that can roll it }
const maps = mapIds.map((id) => {
  const map = ctx.compile(id);
  const { byItem, markersOf } = mapLoot(ctx, map);
  const rate = new Map();
  for (const [item, v] of byItem) rate.set(item, v.cont + v.loose);
  if (flag('--bodies'))
    for (const [t, n] of bodyLoot(ctx, map).byTable)
      for (const [item, p] of picks.get(t) ?? []) rate.set(item, (rate.get(item) ?? 0) + n * p);
  return { id, rate, markersOf };
});

const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
const raidsTxt = (r) => (r === Infinity ? 'never' : r < 10 ? r.toFixed(1) : String(Math.round(r)));
const W = 32;
const COL = 30;

console.log(
  `Raids to gather each Hangar level, by map (${share === 1 ? 'searching the whole map' : `searching ${Math.round(share * 100)}% of it`}${flag('--bodies') ? ', bodies included' : ''}).`,
);
console.log(
  flag('--items')
    ? 'Item rows: tables holding it · per map: containers+spots that can roll it, rolled per raid, raids for the count.'
    : 'Each map: raids for the slowest item (that item). --items for every item.',
);
for (const mod of modules) {
  console.log(`\n${mod.name} (${mod.id})`);
  console.log(`  ${pad('level', W)}${maps.map((m) => lpad(m.id, COL)).join('')}`);
  mod.levels.forEach((lvl, li) => {
    const rows = lvl.cost.map((c) => {
      const per = maps.map((m) => {
        const rate = (m.rate.get(c.item) ?? 0) * share;
        return {
          spots: m.markersOf.get(c.item) ?? 0,
          rate,
          raids: rate > 0 ? c.count / rate : Infinity,
        };
      });
      return { c, per };
    });
    const worst = maps.map((_, mi) =>
      rows.reduce((w, r) => (r.per[mi].raids > w.per[mi].raids ? r : w)),
    );
    const money = lvl.money ? ` +${lvl.money}` : '';
    console.log(
      `  ${pad(`L${li + 1}${money}`, W)}${worst
        .map((r, mi) => lpad(`${raidsTxt(r.per[mi].raids)} (${r.c.item.slice(0, 20)})`, COL))
        .join('')}`,
    );
    if (!flag('--items')) return;
    for (const { c, per } of rows) {
      const i = items.get(c.item);
      const tag = sold.has(c.item) ? ` [${sold.get(c.item)}]` : '';
      console.log(
        `    ${pad(`${c.item} x${c.count}`, W - 2)}${per
          .map((p) =>
            lpad(`${p.spots} · ${p.rate.toFixed(2)} · ${raidsTxt(p.raids)}`, COL),
          )
          .join(
            '',
          )}   ${inTables.get(c.item) ?? 0} tables, ${i?.rarity ?? i?.type ?? '?'}${tag}`,
      );
    }
  });
}
