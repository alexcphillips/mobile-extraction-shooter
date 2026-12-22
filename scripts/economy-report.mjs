// Income against kit cost: what a tier 1 kit costs, what a full bag of common loot sells for
// on each live map, what each AI loadout's body sells for (rolled with the game's own
// equipLoadout, priced with its sellPrice), and what each barter really costs in the sale
// its inputs give up. Each line is checked against TARGETS (the user's call, 2026-12-22:
// a full tier 1 bag of common loot pays 30–40% of a tier 1 kit; a scav body is worth 8–10
// average containers; a PMC body 1.9–2.3 tier 1 kits: no less while any gun sells for 3–6 containers on its own). A report, not a gate.
//
//   node scripts/economy-report.mjs [--barters] [--rolls <n>] [--overlay <file>] [--json <file>]
//
// --overlay tries a change before it's written: a JSON file of
// { items: { id: { field: value } }, loadouts: { id: { field: value } }, enemies: { ... } },
// each field replacing the content's own (shallow), in memory only. An entry with a
// formatVersion and no file of its id is added whole (a drafted kit).
//
// Kit: the cheapest cash offer for each part of KIT, at any vendor level.
// Common loot: loot items of rarity common, weighted by how often the map rolls them
// (containers and loose spots, mapkit/loot-math's game math); sell per grid slot, times the
// slots of the kit's pockets, rig and backpack. Container: the mean sell value of one
// container on the map (all it rolls); the lower live map's is the unit a body is measured in.
// Bodies: the mean of --rolls (default 3000) rolled loadouts: guns with parts and loaded
// rounds, worn armor, bags, what's stowed (spares, meds, grenades), plus the enemy's own
// body loot tables. Who uses it: an enemy, else a map that names it, else unused.
// Barters: the inputs' full value over the item's cash price, against BARTER_VALUE (the
// same bounds content.test.ts enforces), and the sell value the inputs give up. Outside the
// bounds is flagged; --barters lists every barter.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contentDir, loadLoot } from './mapkit/loot-math.mjs';

const TARGETS = {
  /** A full tier 1 bag of common loot, as a share of the tier 1 kit. */
  bag: [0.3, 0.4],
  /** One scav body, in average containers. */
  scav: [8, 10],
  /** One PMC body, in tier 1 kits (about 60,000–70,000 while guns sell as new). */
  pmc: [1.9, 2.3],
};
/** A barter's inputs' full value, as a share of its price: content.test.ts's BARTER_VALUE. */
const BARTER_VALUE = [0.6, 1.05];
/** The tier 1 kit: [item, count]. Its pockets, rig and backpack set the bag's slots. */
const KIT = [
  ['uzi', 1],
  ['ammo-9mm-pso', 60],
  ['soft-vest', 1],
  ['bump-helmet', 1],
  ['trail-4-chest-rig', 1],
  ['small-backpack', 1],
];
const LIVE = ['port', 'calder'];

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const ROLLS = Number(opt('--rolls') ?? 3000);

const overlay = opt('--overlay') ? JSON.parse(readFileSync(opt('--overlay'), 'utf8')) : {};
const patched = (dir, x) => ({ ...x, ...(overlay[dir]?.[x.id] ?? {}) });
const ctx = await loadLoot();
const { lib, kinds, blends, tables, picks } = ctx;
const enemies = new Map([...ctx.enemies].map(([id, e]) => [id, patched('enemies', e)]));
// content as the game loads it (migrated), for sellPrice / buyPrice / equipLoadout
const load = (format, dir) => {
  const files = {};
  for (const x of contentDir(dir)) files[`content/${dir}/${x.id}.json`] = patched(dir, x);
  // an overlay entry with a formatVersion and no file is a whole new one (a drafted kit)
  for (const [id, x] of Object.entries(overlay[dir] ?? {}))
    if (!files[`content/${dir}/${id}.json`] && x.formatVersion)
      files[`content/${dir}/${id}.json`] = { ...x, id };
  return lib.loadById(format, files);
};
const items = load(lib.ITEM_FORMAT, 'items');
const vendors = load(lib.VENDOR_FORMAT, 'vendors');
const loadouts = load(lib.LOADOUT_FORMAT, 'loadouts');

const sellOne = (id) => lib.sellPrice(items, { item: id, count: 1 });
const slotsOf = (id) => {
  const s = items.get(id).size ?? [1, 1];
  return s[0] * s[1];
};
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const pct = (n) => `${Math.round(n * 100)}%`;
const mark = (v, [lo, hi]) => (v < lo ? 'LOW' : v > hi ? 'HIGH' : 'ok');
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};
const table = (head, rows) => {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (r) => r.map((c, i) => String(c)[i ? 'padStart' : 'padEnd'](w[i])).join('  ');
  console.log(line(head));
  for (const r of rows) console.log(line(r));
  console.log();
};
const out = { targets: TARGETS };

// --- the kit ----------------------------------------------------------------------------
/** The cheapest cash price of one unit of an item, at any vendor and level. */
const cashUnit = new Map();
for (const v of vendors.values())
  for (const o of v.sells) {
    if (o.barter || o.attachments?.length) continue;
    const unit = lib.buyPrice(items, o, v) / (o.count ?? 1);
    if (!(cashUnit.get(o.item) <= unit)) cashUnit.set(o.item, unit);
  }
const kitRows = KIT.map(([id, n]) => {
  const unit = cashUnit.get(id);
  if (unit === undefined) throw new Error(`no vendor sells ${id} for cash`);
  return [id, n, unit * n];
});
const kitCost = kitRows.reduce((s, r) => s + r[2], 0);
const bagOf = (id) => {
  const g = items.get(id).grid;
  return g ? g[0] * g[1] : 0;
};
const pockets = lib.createGear(false).pockets;
const bagSlots = pockets.w * pockets.h + KIT.reduce((s, [id]) => s + bagOf(id), 0);
console.log(`Tier 1 kit: ${fmt(kitCost)} (cheapest cash offers); carries ${bagSlots} slots`);
table(
  ['part', 'count', 'cost'],
  kitRows.map((r) => [r[0], r[1], fmt(r[2])]),
);
out.kit = { cost: kitCost, slots: bagSlots, parts: kitRows };

// --- loot on each live map --------------------------------------------------------------
out.maps = {};
const mapRows = [];
const rarityRows = [];
for (const mapId of LIVE) {
  const map = ctx.compile(mapId);
  /** rarity -> { n: items, sell, slots } */
  const byRarity = new Map();
  const containers = [];
  for (const { where, rolls } of lib.markerRolls(map, kinds, blends, tables)) {
    let value = 0;
    for (const [t, r] of rolls)
      for (const [id, p, count] of picks.get(t)) {
        const def = items.get(id);
        const n = r * p * count;
        value += n * sellOne(id);
        if (def.type !== 'loot' || def.money) continue;
        const k = def.rarity ?? 'none';
        if (!byRarity.has(k)) byRarity.set(k, { n: 0, sell: 0, slots: 0 });
        const R = byRarity.get(k);
        R.n += n;
        R.sell += n * sellOne(id);
        R.slots += n * slotsOf(id);
      }
    if (where === 'cont') containers.push(value);
  }
  const common = byRarity.get('common') ?? { sell: 0, slots: 1 };
  const perSlot = common.sell / common.slots;
  const bag = perSlot * bagSlots;
  const cont = containers.reduce((s, v) => s + v, 0) / containers.length;
  const allLoot = [...byRarity.values()].reduce((s, r) => s + r.n, 0);
  for (const [k, R] of [...byRarity].sort((a, b) => b[1].n - a[1].n))
    rarityRows.push([mapId, k, pct(R.n / allLoot), fmt(R.sell / R.slots)]);
  mapRows.push([
    mapId,
    fmt(perSlot),
    fmt(bag),
    pct(bag / kitCost),
    mark(bag / kitCost, TARGETS.bag),
    fmt(median(containers)),
    fmt(cont),
    containers.length,
  ]);
  out.maps[mapId] = {
    commonSellPerSlot: perSlot,
    fullBag: bag,
    bagShareOfKit: bag / kitCost,
    meanContainer: cont,
    medianContainer: median(containers),
    containers: containers.length,
  };
}
console.log(
  `Common loot: a full bag (${bagSlots} slots) against the kit; target ${pct(TARGETS.bag[0])}–${pct(TARGETS.bag[1])}`,
);
table(
  ['map', 'sell/slot', 'full bag', 'of kit', 'target', 'median cont', 'mean cont', 'containers'],
  mapRows,
);
console.log('Loot items by rarity: share of what rolls, sell per slot');
table(['map', 'rarity', 'share', 'sell/slot'], rarityRows);

// --- bodies -----------------------------------------------------------------------------
const usedBy = new Map();
for (const e of enemies.values())
  for (const id of e.loadout ? lib.loadoutIds(e.loadout) : []) usedBy.set(id, e);
/** The mean sell value of one roll of an enemy's body loot tables. */
const bodyTables = (e) => {
  if (!e?.loot) return 0;
  const sum = Object.values(e.loot.tables).reduce((s, w) => s + w, 0);
  const rolls = (e.loot.rolls[0] + e.loot.rolls[1]) / 2;
  let v = 0;
  for (const [t, w] of Object.entries(e.loot.tables))
    for (const [id, p, count] of picks.get(t)) v += ((rolls * w) / sum) * p * count * sellOne(id);
  return v;
};
/** loadout -> the maps whose JSON names it (a spawn's own loadout, e.g. the tutorial's). */
const MAPS = fileURLToPath(new URL('../content/maps/', import.meta.url));
const mapText = readdirSync(MAPS)
  .filter((f) => f.endsWith('.json'))
  .map((f) => [f.replace('.json', ''), readFileSync(MAPS + f, 'utf8')]);
const userOf = (id) =>
  usedBy.get(id)?.id ??
  (mapText
    .filter(([, t]) => t.includes(`"${id}"`))
    .map(([m]) => `map ${m}`)
    .join(', ') ||
    'unused');
const gridItems = (g) => (g ? g.items.map((gi) => gi.item) : []);
const bodyRows = [];
out.bodies = {};
const contUnit = Math.min(...LIVE.map((m) => out.maps[m].meanContainer));
for (const L of loadouts.values()) {
  const rng = lib.createRng(1);
  const sum = { guns: 0, armor: 0, bags: 0, stowed: 0 };
  for (let i = 0; i < ROLLS; i++) {
    const c = { gear: lib.createGear(false), draw: 0 };
    lib.equipLoadout(c, items, L, rng);
    const g = c.gear;
    for (const s of ['primary1', 'primary2', 'sidearm'])
      if (g[s]) sum.guns += lib.sellPrice(items, g[s]);
    for (const s of ['helmet', 'bodyArmor', 'headset'])
      if (g[s]) sum.armor += lib.sellPrice(items, g[s]);
    for (const s of ['rig', 'backpack'])
      if (g[s]) {
        sum.bags += lib.sellPrice(items, { ...g[s], grid: undefined });
        for (const it of gridItems(g[s].grid)) sum.stowed += lib.sellPrice(items, it);
      }
    for (const it of gridItems(g.pockets)) sum.stowed += lib.sellPrice(items, it);
  }
  for (const k of Object.keys(sum)) sum[k] /= ROLLS;
  const e = usedBy.get(L.id);
  const tablesV = bodyTables(e);
  const total = sum.guns + sum.armor + sum.bags + sum.stowed + tablesV;
  const inCont = total / contUnit;
  bodyRows.push([
    L.id,
    userOf(L.id),
    fmt(sum.guns),
    fmt(sum.armor),
    fmt(sum.bags),
    fmt(sum.stowed),
    fmt(tablesV),
    fmt(total),
    inCont.toFixed(1),
    (total / kitCost).toFixed(1),
    L.id === 'scav-kit' ? mark(inCont, TARGETS.scav) : '',
  ]);
  out.bodies[L.id] = { usedBy: userOf(L.id), ...sum, tables: tablesV, total, containers: inCont };
}
// An enemy that picks from a weighted list of loadouts (the PMC styles): its mean body.
for (const e of enemies.values()) {
  if (!Array.isArray(e.loadout)) continue;
  const w = e.loadout.reduce((t, c) => t + c.weight, 0);
  const mean = { guns: 0, armor: 0, bags: 0, stowed: 0, tables: 0, total: 0, containers: 0 };
  for (const c of e.loadout) {
    const b = out.bodies[c.loadout];
    if (!b) continue;
    for (const k of Object.keys(mean)) mean[k] += (b[k] * c.weight) / w;
  }
  bodyRows.push([
    `${e.id} (mix)`,
    e.id,
    fmt(mean.guns),
    fmt(mean.armor),
    fmt(mean.bags),
    fmt(mean.stowed),
    fmt(mean.tables),
    fmt(mean.total),
    mean.containers.toFixed(1),
    (mean.total / kitCost).toFixed(1),
    e.id === 'pmc' ? mark(mean.total / kitCost, TARGETS.pmc) : '',
  ]);
  out.bodies[`${e.id} (mix)`] = { usedBy: e.id, ...mean };
}
bodyRows.sort((a, b) => Number(a[8]) - Number(b[8]));
console.log(
  `Bodies: mean sell value of ${ROLLS} rolled loadouts; in average containers (${fmt(contUnit)}, the lower live map's); scav target ${TARGETS.scav[0]}–${TARGETS.scav[1]} containers, PMC ${TARGETS.pmc[0]}–${TARGETS.pmc[1]} kits`,
);
table(
  [
    'loadout',
    'enemy',
    'guns',
    'armor',
    'bags',
    'stowed',
    'body loot',
    'total',
    'containers',
    'kits',
    'target',
  ],
  bodyRows,
);

// --- barters ----------------------------------------------------------------------------
const barterRows = [];
out.barters = [];
for (const v of vendors.values())
  for (const o of v.sells) {
    if (!o.barter) continue;
    const cash = lib.buyPrice(items, o, v);
    const worth = o.barter.reduce((s, b) => s + items.get(b.item).value * (b.count ?? 1), 0);
    const inputs = o.barter.reduce((s, b) => s + sellOne(b.item) * (b.count ?? 1), 0);
    const share = inputs / cash;
    const m = mark(worth / cash, BARTER_VALUE);
    out.barters.push({
      vendor: v.id,
      level: o.level ?? 1,
      item: o.item,
      cash,
      worth,
      inputs,
      share,
      mark: m,
    });
    if (m !== 'ok' || args.includes('--barters'))
      barterRows.push([
        v.name,
        o.level ?? 1,
        o.item,
        fmt(cash),
        pct(worth / cash),
        m,
        fmt(inputs),
        pct(share),
      ]);
  }
barterRows.sort((a, b) => parseInt(a[5]) - parseInt(b[5]));
const shares = out.barters.map((b) => b.share).sort((a, b) => a - b);
const at = (q) => pct(shares[Math.min(shares.length - 1, Math.floor(q * shares.length))]);
const flagged = out.barters.filter((b) => b.mark !== 'ok').length;
console.log(
  `Barters: ${flagged} of ${shares.length} outside ${pct(BARTER_VALUE[0])}–${pct(BARTER_VALUE[1])} of the price at full value. What the inputs would sell for, as a share of the price: lowest ${at(0)}, median ${at(0.5)}, highest ${at(1)}${args.includes('--barters') ? '' : ' (--barters lists all)'}`,
);
if (barterRows.length)
  table(
    ['vendor', 'lvl', 'item', 'cash', 'worth', 'target', 'inputs sell', 'sell share'],
    barterRows,
  );
else console.log();

if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(out, null, 2));
