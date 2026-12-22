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

/**
 * One loot container or loose spot and the tables it rolls, as [table, rolls per raid].
 * `present` is the chance it's in the raid at all (a container's `oneOf` copy, a spot's
 * chance and one-of group); `empty`, a container's only, the chance it opens with nothing in
 * it when it is there. Counting containers by `present` gives the ones a raid holds, not every
 * copy that could be picked.
 */
export interface MarkerRolls {
  marker: CompiledMarker;
  where: 'cont' | 'loose';
  rolls: [string, number][];
  present: number;
  empty?: number;
}

/** The mean of x^n over the whole numbers n in [lo, hi], each as likely. */
const meanPow = (x: number, [lo, hi]: readonly [number, number]): number => {
  let s = 0;
  for (let n = lo; n <= hi; n++) s += x ** n;
  return s / (hi - lo + 1);
};

/** The chance one pick from a table comes up empty (its own empty weight). */
const tableEmpty = (t: LootTableDef): number => {
  const tot = t.items.reduce((s, e) => s + e.weight, t.empty ?? 0);
  return tot > 0 ? (t.empty ?? 0) / tot : 1;
};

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
      const there = oneOfShare(m);
      let empty = 1;
      if (mix) {
        const opts = Object.entries(mix.tables);
        const sum = opts.reduce((s, [, w]) => s + w, 0);
        const all = sum + (mix.empty ?? 0);
        if (!mix.each) {
          for (const [t, w] of opts) rolls.push([t, ((there * w) / all) * mean(table(t).rolls)]);
          // one pick for the whole container (a table or nothing), then that table's rolls
          empty = all > 0 ? (mix.empty ?? 0) / all : 1;
          for (const [t, w] of opts)
            empty += (w / all) * meanPow(tableEmpty(table(t)), table(t).rolls);
        } else if (opts.length) {
          // with `each`: the mix's rolls, or those of a table picked without the empty weight,
          // then a pick per item
          const n = mix.rolls
            ? mean(mix.rolls)
            : opts.reduce((s, [t, w]) => s + (w / sum) * mean(table(t).rolls), 0);
          for (const [t, w] of opts) rolls.push([t, (there * n * w) / all]);
          // a pick per item: nothing, or a table whose own pick comes up empty
          let nothing = (mix.empty ?? 0) / all;
          for (const [t, w] of opts) nothing += (w / all) * tableEmpty(table(t));
          empty = mix.rolls
            ? meanPow(nothing, mix.rolls)
            : opts.reduce((s, [t, w]) => s + (w / sum) * meanPow(nothing, table(t).rolls), 0);
        }
      }
      out.push({ marker: m, where: 'cont', rolls, present: there, empty });
    } else if (m.type === 'lootSpawn') {
      let p = m.chance ?? 1;
      if (m.oneOf !== undefined) {
        const units = groups.get(m.oneOf)!.size;
        p *= Math.min(map.lootGroups?.[m.oneOf]?.pick ?? 1, units) / units;
      }
      const mix = spotMix(m, blends);
      const opts = Object.entries(mix.tables);
      const all = opts.reduce((s, [, w]) => s + w, 0) + (mix.empty ?? 0);
      out.push({
        marker: m,
        where: 'loose',
        rolls: opts.map(([t, w]) => [t, (p * w) / all]),
        present: p,
      });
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
