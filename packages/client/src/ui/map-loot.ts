import {
  mapItemRates,
  upgradeCost,
  type HangarModuleDef,
  type ItemDb,
  type Profile,
} from '@mes/shared';
import {
  indexedMapRates,
  loadLootBlends,
  loadLootContainers,
  loadLootTables,
  mapLoaded,
} from '../content';
import { overviewMap } from './map-overview';

/*
 * What a map holds, for the deploy screen's "pick by loot" panel (2026-12-16, the user's
 * call: no beginner map, so a map is chosen for what you're after, not by difficulty). The
 * rates are the game's own exact per-raid math (shared/loot-rates.ts), the same numbers
 * loot-report and hangar-difficulty print, worked out once per map for the page's life.
 */

const rates = new Map<string, ReadonlyMap<string, number> | null>();

/** Items picked per raid on a map, by item id, on average; null if the map can't compile. */
export function mapRates(mapId: string, items: ItemDb): ReadonlyMap<string, number> | null {
  // The game reads the map index made at build time (content.ts → warmMapIndex), so the
  // panel needs no map fetched; null until it's in.
  const indexed = indexedMapRates(mapId);
  if (indexed) return indexed;
  // No index (a test, a tool page): from the map itself, if it's here.
  if (!mapLoaded(mapId)) return null;
  if (!rates.has(mapId)) {
    const map = overviewMap(mapId);
    rates.set(
      mapId,
      map && mapItemRates(map, items, loadLootContainers(), loadLootBlends(), loadLootTables()),
    );
  }
  return rates.get(mapId)!;
}

/** A loot category's share of what a map's containers and spots hold. */
export interface CategoryShare {
  category: string;
  share: number;
}

/** A map's loot by category, biggest share first (loot items only; gear isn't counted). */
export function categoryShares(r: ReadonlyMap<string, number>, items: ItemDb): CategoryShare[] {
  const by = new Map<string, number>();
  let all = 0;
  for (const [id, n] of r) {
    const i = items.get(id);
    if (i?.type !== 'loot' || !i.category || n <= 0) continue;
    by.set(i.category, (by.get(i.category) ?? 0) + n);
    all += n;
  }
  return [...by]
    .map(([category, n]) => ({ category, share: all > 0 ? n / all : 0 }))
    .sort((a, b) => b.share - a.share);
}

/** How often a raid on a map turns an item up, in words a player can weigh. */
export type Odds = 'common' | 'some' | 'rare' | 'none';

/** Items per raid as odds: one or more a raid, at least one raid in four, less, or never. */
export function oddsOf(perRaid: number): Odds {
  if (perRaid >= 1) return 'common';
  if (perRaid >= 0.25) return 'some';
  if (perRaid > 0) return 'rare';
  return 'none';
}

export const ODDS_TEXT: Record<Odds, string> = {
  common: 'Common here',
  some: 'Some raids',
  rare: 'Rare here',
  none: 'Not here',
};

/** A Hangar item still to find, with its odds on the map and the map that's better for it. */
export interface HangarNeed {
  item: string;
  module: string;
  short: number;
  odds: Odds;
  /** Another map's name where it rolls at least twice as often, or null. */
  better: string | null;
}

/**
 * The items the Hangar's next levels still need beyond what's turned in and in the stash,
 * with their odds on `mapId`: the ones hardest to find here first, so the panel leads with
 * what this map won't give you.
 */
export function hangarNeeds(
  profile: Profile,
  modules: readonly HangarModuleDef[],
  mapId: string,
  maps: readonly { id: string; name: string; rates: ReadonlyMap<string, number> | null }[],
): HangarNeed[] {
  const here = maps.find((m) => m.id === mapId)?.rates;
  if (!here) return [];
  const out: HangarNeed[] = [];
  const seen = new Set<string>();
  for (const mod of modules)
    for (const c of upgradeCost(profile, mod) ?? []) {
      const short = c.need - c.turned - c.have;
      if (short <= 0 || seen.has(c.item)) continue;
      seen.add(c.item);
      const n = here.get(c.item) ?? 0;
      let better: { name: string; n: number } | null = null;
      for (const m of maps) {
        const o = m.id === mapId ? 0 : (m.rates?.get(c.item) ?? 0);
        if (o > 0 && o >= 2 * n && (!better || o > better.n)) better = { name: m.name, n: o };
      }
      out.push({
        item: c.item,
        module: mod.name,
        short,
        odds: oddsOf(n),
        better: better?.name ?? null,
      });
    }
  const rank: Record<Odds, number> = { none: 0, rare: 1, some: 2, common: 3 };
  return out.sort((a, b) => rank[a.odds] - rank[b.odds]);
}
