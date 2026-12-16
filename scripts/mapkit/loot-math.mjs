// The average loot a map rolls in one raid (LB-1), worked out exactly from the compiled map
// rather than by rolling: each spot's chance and one-of group, each container's mix, its
// tables' rolls and weights. Shared by loot-report.mjs and loot-check.mjs so the two never
// disagree. Bodies are a separate, rougher estimate (bodyLoot): how many of each enemy a
// raid holds depends on waves and fights, so it counts every scav slot filled to its cap.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs, SHARED, readContent } from './import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

/** Every JSON file in a content folder. */
export const contentDir = (d) =>
  readdirSync(resolve(ROOT, 'content', d))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(ROOT, 'content', d, f), 'utf8')));

const mean = (r) => (r[0] + r[1]) / 2;

/** The game's code and the loot content, and a compiler for maps. */
export async function loadLoot() {
  const lib = await importTs([SHARED]);
  const files = {};
  for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
    if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
  const items = new Map(contentDir('items').map((i) => [i.id, i]));
  const tables = new Map(contentDir('loot-tables').map((t) => [t.id, t]));
  const kinds = new Map(contentDir('loot-containers').map((c) => [c.id, c]));
  const blends = new Map(contentDir('loot-blends').map((b) => [b.id, b]));
  const enemies = new Map(contentDir('enemies').map((e) => [e.id, e]));
  /** Each table's items as [item, chance of a pick, mean count]. */
  const picks = new Map();
  for (const [id, t] of tables) {
    // a table's empty weight takes its share of the picks
    const tot = t.items.reduce((s, e) => s + e.weight, t.empty ?? 0);
    picks.set(
      id,
      t.items.map((e) => [
        e.item,
        e.weight / tot,
        items.get(e.item)?.type === 'weapon' || !e.count ? 1 : mean(e.count),
      ]),
    );
  }
  const compile = (mapId) => {
    const raw = readContent(`maps/${mapId}.json`);
    if (!raw) throw new Error(`no map content/maps/${mapId}.json`);
    return lib.compileMap(
      lib.loadById(lib.MAP_FORMAT, { [`content/maps/${mapId}.json`]: raw }).get(mapId),
      prefabs,
    );
  };
  return { lib, items, tables, kinds, blends, enemies, picks, compile };
}

/**
 * What a compiled map's containers and loose spots roll per raid, on average.
 * byItem / byTable: id -> { cont, loose } (items picked, rolls made);
 * byKind: container kind -> Map(item -> items picked); byMarker: [id, place, items, leg+myth, value];
 * markersOf: item -> how many containers and spots can roll it.
 */
export function mapLoot(ctx, map) {
  const { lib, items, tables, kinds, blends, picks } = ctx;
  const value = (i) => i.value ?? i.price ?? 0;
  const table = (id) => {
    const t = tables.get(id);
    if (!t) throw new Error(`no loot table '${id}'`);
    return t;
  };
  /** The odds that a container is there at all: an option of a `oneOf` copy by its weight. */
  const oneOfShare = (m) => {
    if (!m.rolled) return 1;
    const all = map.markers.filter((o) => o.rolled?.of === m.rolled.of);
    return m.rolled.weight / all.reduce((s, o) => s + o.rolled.weight, m.rolled.empty);
  };
  const groups = new Map();
  for (const m of map.markers)
    if (m.type === 'lootSpawn' && m.oneOf !== undefined) {
      if (!groups.has(m.oneOf)) groups.set(m.oneOf, new Set());
      groups.get(m.oneOf).add(m.unit ?? m.id);
    }
  /** A marker's tables as [table, rolls it makes on it on average]. */
  const rollsOf = (m) => {
    if (m.type === 'lootContainer') {
      const mix = lib.containerMix(m, kinds, blends);
      if (!mix) return [];
      const opts = Object.entries(mix.tables);
      const sum = opts.reduce((s, [, w]) => s + w, 0);
      const there = oneOfShare(m);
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
    const mix = lib.spotMix(m, blends);
    const opts = Object.entries(mix.tables);
    const all = opts.reduce((s, [, w]) => s + w, 0) + (mix.empty ?? 0);
    return opts.map(([t, w]) => [t, (p * w) / all]);
  };

  const byItem = new Map();
  const byTable = new Map();
  const byPlace = new Map();
  const byKind = new Map();
  const byMarker = [];
  /** item -> how many containers and spots can roll it */
  const markersOf = new Map();
  let containers = 0;
  let spots = 0;
  const add = (to, k, where, v) => {
    if (!to.has(k)) to.set(k, { cont: 0, loose: 0 });
    to.get(k)[where] += v;
  };
  const placeOf = (id) => (id.startsWith('#') ? '(unnamed)' : id.split('-')[0]);
  for (const m of map.markers) {
    if (m.type !== 'lootContainer' && m.type !== 'lootSpawn') continue;
    const where = m.type === 'lootContainer' ? 'cont' : 'loose';
    if (where === 'cont') containers++;
    else spots++;
    const place = placeOf(m.id);
    if (!byPlace.has(place))
      byPlace.set(place, { containers: 0, spots: 0, n: 0, value: 0, top: 0 });
    const P = byPlace.get(place);
    P[where === 'cont' ? 'containers' : 'spots']++;
    const kind = where === 'cont' ? m.container : null;
    if (kind && !byKind.has(kind)) byKind.set(kind, new Map());
    const M = [m.id, place, 0, 0, 0];
    const seen = new Set();
    for (const [t, r] of rollsOf(m)) {
      add(byTable, t, where, r);
      for (const [item, p, count] of picks.get(t)) {
        const i = items.get(item);
        if (r > 0 && p > 0 && !seen.has(item)) {
          seen.add(item);
          markersOf.set(item, (markersOf.get(item) ?? 0) + 1);
        }
        add(byItem, item, where, r * p);
        if (kind) byKind.get(kind).set(item, (byKind.get(kind).get(item) ?? 0) + r * p);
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
  return { containers, spots, byItem, byTable, byPlace, byKind, byMarker, markersOf };
}

/**
 * The bodies a raid on this map can hold and what their loot rolls, roughly: every scav
 * slot (a `oneOf` sector or a lone spawn) filled up to its cap (`scavPerSlot`) with its
 * group, the PMCs' average count, and each other spawn's enemy with its guards.
 * Returns { enemies: Map(enemy -> bodies per raid), byTable: Map(table -> rolls per raid) }.
 */
export function bodyLoot(ctx, map) {
  const { enemies: defs, lib } = ctx;
  const out = new Map();
  const put = (e, n) => out.set(e, (out.get(e) ?? 0) + n);
  const slots = new Map();
  for (const m of map.markers) {
    if (m.type !== 'enemySpawn') continue;
    if (m.enemy === 'scav') {
      const key = m.oneOf ?? m.id;
      slots.set(key, Math.max(slots.get(key) ?? 0, m.group ?? 1));
    } else {
      const p = m.chance ?? 1;
      put(m.enemy, p);
      const g = defs.get(m.enemy)?.guards;
      if (g) put(g.enemy, p * mean(g.count));
    }
  }
  const perSlot = map.scavPerSlot ?? lib.SCAV_WAVES?.perSlot ?? 2;
  for (const size of slots.values()) put('scav', size * perSlot);
  if (map.pmcs) put('pmc', mean(map.pmcs.count));
  const byTable = new Map();
  for (const [e, n] of out) {
    const loot = defs.get(e)?.loot;
    if (!loot) continue;
    const sum = Object.values(loot.tables).reduce((s, w) => s + w, 0);
    for (const [t, w] of Object.entries(loot.tables))
      if (w > 0) byTable.set(t, (byTable.get(t) ?? 0) + (n * mean(loot.rolls) * w) / sum);
  }
  return { enemies: out, byTable };
}
