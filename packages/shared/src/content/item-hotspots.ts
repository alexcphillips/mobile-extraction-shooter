import { markerRolls, tablePicks } from '../loot-rates';
import type { CompiledMap, CompiledMarker } from './compile';
import type { ItemDb } from './items';
import type { LootBlends } from './loot-blends';
import type { LootContainerDef } from './loot-containers';
import type { LootTableDef } from './loot-tables';

/*
 * Where on the maps an item turns up, for the Source panel's hotspot maps: how many finds
 * (stacks, not units) of it a raid on each map can be expected to hold, from its loot
 * containers and loose spots (markerRolls, the game's own odds), and the area that holds
 * the most. Bodies aren't counted: they depend on fights.
 */

/** A raid's map, as the index reads it. `name` is the raid's full name. */
export type HotspotMap = Pick<CompiledMap, 'markers' | 'lootGroups'> & { id: string; name: string };

export interface HotspotContent {
  items: ItemDb;
  lootTables: ReadonlyMap<string, LootTableDef>;
  lootContainers: ReadonlyMap<string, LootContainerDef>;
  lootBlends: LootBlends;
  maps: readonly HotspotMap[];
}

export type HotspotRarity = 'common' | 'uncommon' | 'rare';

export interface Hotspot {
  /** The map's id and its raid's full name. */
  map: string;
  name: string;
  /** Finds a raid there can be expected to hold. */
  finds: number;
  rarity: HotspotRarity;
  /** The area label whose loot holds the most of it, if any of it lies near one. */
  place?: string;
}

/** Finds a raid holds at least, on average, for each label. */
export const HOTSPOT_RARITY = { common: 1, uncommon: 0.25 } as const;

export function hotspotRarity(finds: number): HotspotRarity {
  if (finds >= HOTSPOT_RARITY.common) return 'common';
  if (finds >= HOTSPOT_RARITY.uncommon) return 'uncommon';
  return 'rare';
}

type Label = Extract<CompiledMarker, { type: 'mapLabel' }>;

/**
 * How far from an area's label its loot can lie, in meters. Labels are points, so loot
 * farther from every label (a yard between places) belongs to none rather than the
 * nearest, which could be across the map.
 */
export const HOTSPOT_LABEL_REACH = 30;

/** Each item's maps, the most finds first (maps without any are left out). */
export function hotspotIndex(c: HotspotContent): ReadonlyMap<string, Hotspot[]> {
  const picks = new Map<string, [string, number, number][]>();
  const picksOf = (t: string): [string, number, number][] => {
    let p = picks.get(t);
    if (!p) picks.set(t, (p = tablePicks(c.lootTables.get(t)!, c.items)));
    return p;
  };
  const byItem = new Map<string, Hotspot[]>();
  for (const map of c.maps) {
    const labels = map.markers.filter(
      (m): m is Label => m.type === 'mapLabel' && m.size === 'area',
    );
    const placeOf = (x: number, z: number): string | undefined => {
      let best: string | undefined;
      let near = HOTSPOT_LABEL_REACH ** 2;
      for (const l of labels) {
        const d = (l.x - x) ** 2 + (l.z - z) ** 2;
        if (d < near) [near, best] = [d, l.text];
      }
      return best;
    };
    const total = new Map<string, number>();
    const places = new Map<string, Map<string, number>>();
    for (const { marker: m, rolls } of markerRolls(
      map,
      c.lootContainers,
      c.lootBlends,
      c.lootTables,
    )) {
      const place = placeOf(m.x, m.z);
      for (const [t, r] of rolls) {
        if (r <= 0) continue;
        for (const [item, p] of picksOf(t)) {
          const n = r * p;
          if (n <= 0) continue;
          total.set(item, (total.get(item) ?? 0) + n);
          if (place === undefined) continue;
          let at = places.get(item);
          if (!at) places.set(item, (at = new Map()));
          at.set(place, (at.get(place) ?? 0) + n);
        }
      }
    }
    for (const [item, finds] of total) {
      let place: string | undefined;
      let most = 0;
      for (const [p, n] of places.get(item) ?? []) if (n > most) [most, place] = [n, p];
      let list = byItem.get(item);
      if (!list) byItem.set(item, (list = []));
      list.push({
        map: map.id,
        name: map.name,
        finds,
        rarity: hotspotRarity(finds),
        ...(place !== undefined && { place }),
      });
    }
  }
  for (const list of byItem.values()) list.sort((a, b) => b.finds - a.finds);
  return byItem;
}
