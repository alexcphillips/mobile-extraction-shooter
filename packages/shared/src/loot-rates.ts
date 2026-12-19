import type { CompiledMap, CompiledMarker } from './content/compile';
import type { ItemDb } from './content/items';
import type { LootBlends } from './content/loot-blends';
import type { LootTableDef } from './content/loot-tables';
import { containerMix, spotMix, type LootKinds, type LootTables } from './sim/loot-roll';

/*
 * The average loot a map rolls in one raid, worked out exactly from the compiled map rather
 * than by rolling: each spot's chance and one-of group, each container's mix, its tables'
 * rolls and weights. The deploy screen uses it to show what a map holds, and the loot scripts
 * (scripts/mapkit/loot-math.mjs: loot-report, loot-check, hangar-difficulty) build on it, so
 * the game and the reports never disagree. Bodies aren't counted: they depend on fights.
 */

const mean = (r: readonly [number, number]): number => (r[0] + r[1]) / 2;

/** A table's items as [item, chance of a pick, mean count]; its empty weight takes its share. */
export function tablePicks(t: LootTableDef, items: ItemDb): [string, number, number][] {
  const tot = t.items.reduce((s, e) => s + e.weight, t.empty ?? 0);
  return t.items.map((e) => [
    e.item,
    tot > 0 ? e.weight / tot : 0,
    items.get(e.item)?.type === 'weapon' || !e.count ? 1 : mean(e.count),
  ]);
}

/** One loot container or loose spot and the tables it rolls, as [table, rolls per raid]. */
export interface MarkerRolls {
  marker: CompiledMarker;
  where: 'cont' | 'loose';
  rolls: [string, number][];
}

/** Every loot container and loose spot on a map with the tables it rolls per raid, on average. */
export function markerRolls(
  map: Pick<CompiledMap, 'markers' | 'lootGroups'>,
  kinds: LootKinds,
  blends: LootBlends,
  tables: LootTables,
): MarkerRolls[] {
  const table = (id: string): LootTableDef => {
    const t = tables.get(id);
    if (!t) throw new Error(`no loot table '${id}'`);
    return t;
  };
  // the odds that a container is there at all: an option of a `oneOf` copy, by its weight
  const oneOfShare = (m: CompiledMarker): number => {
    if (!m.rolled) return 1;
    const of = m.rolled.of;
    let all = m.rolled.empty;
    for (const o of map.markers) if (o.rolled?.of === of) all += o.rolled.weight;
    return m.rolled.weight / all;
  };
  const groups = new Map<string, Set<string>>();
  for (const m of map.markers)
    if (m.type === 'lootSpawn' && m.oneOf !== undefined) {
      if (!groups.has(m.oneOf)) groups.set(m.oneOf, new Set());
      groups.get(m.oneOf)!.add(m.unit ?? m.id);
    }
  const out: MarkerRolls[] = [];
  for (const m of map.markers) {
    if (m.type === 'lootContainer') {
      const mix = containerMix(m, kinds, blends, tables);
      const rolls: [string, number][] = [];
      if (mix) {
        const opts = Object.entries(mix.tables);
        const sum = opts.reduce((s, [, w]) => s + w, 0);
        const there = oneOfShare(m);
        const all = sum + (mix.empty ?? 0);
        if (!mix.each)
          for (const [t, w] of opts) rolls.push([t, ((there * w) / all) * mean(table(t).rolls)]);
        else {
          // with `each`: the mix's rolls, or those of a table picked without the empty weight,
          // then a pick per item
          const n = mix.rolls
            ? mean(mix.rolls)
            : opts.reduce((s, [t, w]) => s + (w / sum) * mean(table(t).rolls), 0);
          for (const [t, w] of opts) rolls.push([t, (there * n * w) / all]);
        }
      }
      out.push({ marker: m, where: 'cont', rolls });
    } else if (m.type === 'lootSpawn') {
      let p = m.chance ?? 1;
      if (m.oneOf !== undefined) {
        const units = groups.get(m.oneOf)!.size;
        p *= Math.min(map.lootGroups?.[m.oneOf]?.pick ?? 1, units) / units;
      }
      const mix = spotMix(m, blends);
      const opts = Object.entries(mix.tables);
      const all = opts.reduce((s, [, w]) => s + w, 0) + (mix.empty ?? 0);
      out.push({ marker: m, where: 'loose', rolls: opts.map(([t, w]) => [t, (p * w) / all]) });
    }
  }
  return out;
}

/** What one raid on a map rolls, on average: items picked, by item id. */
export function mapItemRates(
  map: CompiledMap,
  items: ItemDb,
  kinds: LootKinds,
  blends: LootBlends,
  tables: LootTables,
): Map<string, number> {
  const picks = new Map<string, [string, number, number][]>();
  const out = new Map<string, number>();
  for (const { rolls } of markerRolls(map, kinds, blends, tables))
    for (const [t, r] of rolls) {
      let ps = picks.get(t);
      if (!ps) picks.set(t, (ps = tablePicks(tables.get(t)!, items)));
      for (const [item, p] of ps) out.set(item, (out.get(item) ?? 0) + r * p);
    }
  return out;
}
