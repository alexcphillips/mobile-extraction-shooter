import {
  barterCost,
  buyPrice,
  createItem,
  isMoney,
  itemDef,
  itemUsage,
  objectiveText,
  offerLevel,
  standingOf,
  vendorKnown,
  vendorLevel,
  type Hotspot,
  type ItemDb,
  type Profile,
  type QuestDef,
  type VendorDef,
} from '@mes/shared';
import { hangarContent, itemHotspots, loadVendors } from '../../content';
import { itemPortrait } from '../../render/item-portrait';
import { colorOf } from '../levels';

/** A label and its text (a quest and what it asks). */
export type Line = [label: string, text: string];

/*
 * ID-3: the Usage and Source panels' content (features/item-details/usage-and-source.md),
 * worked out here so the pieces only draw it.
 */

/** The player as the panels see them, out of raid: what's built, vendor levels, the stash. */
export interface PlayerView {
  profile: Profile;
  /** Opens a vendor's offer with its details (the vendors page). */
  goVendor?: ((vendor: string, offer: number) => void) | undefined;
  /** Opens the market on the item. */
  goMarket?: ((item: string) => void) | undefined;
  /**
   * Opens the market on several items as one tile each (a gun's rounds), or the vendors
   * filtered to them when the market is still locked. `label` names the set.
   */
  goItems?: ((ids: readonly string[], label: string) => void) | undefined;
}

/** A barter, as both panels draw it. */
export interface BarterView {
  key: string;
  /** What it gives. */
  result: { id: string; name: string; count: number; picture: string | null; color: string };
  vendor: string;
  level: number;
  /** The vendor's level is too low for it. */
  locked: boolean;
  /** The stash is short of an input (never true without the player's stash to count). */
  short: boolean;
  inputs: { id: string; name: string; picture: string | null; color: string; short: boolean }[];
  /** Opens the barter at its vendor; left out where it can't (in a raid, on the vendors page). */
  go?: (() => void) | undefined;
}

export interface HangarNeed {
  key: string;
  module: string;
  level: number;
  count: number;
}

export interface UsageView {
  hangar: HangarNeed[];
  barters: BarterView[];
  quests: Line[];
}

export interface SourceView {
  /** The market row: the item can be listed at all (never quest items or money). */
  market: boolean;
  vendors: { key: string; vendor: string; level: number; locked: boolean; price: number }[];
  barters: BarterView[];
  /** Material items and keys only. */
  hotspots: Hotspot[];
}

function tileOf(
  items: ItemDb,
  id: string,
): { picture: string | null; color: string; name: string } {
  const def = itemDef(items, id);
  return {
    picture: itemPortrait(items, createItem(items, id)),
    color: colorOf(def),
    name: def.name,
  };
}

/** A vendor's level with the player, or undefined without a player to ask. */
function levelWith(v: VendorDef, player: PlayerView | undefined): number | undefined {
  return player && vendorLevel(v, standingOf(player.profile, v.id));
}

/** A vendor is named only once the player knows it (unknown ones stay unnamed elsewhere too). */
function known(v: VendorDef, player: PlayerView | undefined): boolean {
  return !player || vendorKnown(player.profile, v);
}

function barterView(
  items: ItemDb,
  v: VendorDef,
  offer: number,
  player: PlayerView | undefined,
): BarterView {
  const o = v.sells[offer]!;
  const have = player ? barterCost(player.profile, o) : [];
  const shortOf = (id: string): boolean => have.some((c) => c.item === id && c.have < c.need);
  const at = levelWith(v, player);
  const go = player?.goVendor;
  return {
    key: `${v.id}:${offer}`,
    result: { id: o.item, count: o.count ?? 1, ...tileOf(items, o.item) },
    vendor: v.name,
    level: offerLevel(o),
    locked: at !== undefined && offerLevel(o) > at,
    short: have.some((c) => c.have < c.need),
    inputs: (o.barter ?? []).map((b) => ({
      id: b.item,
      ...tileOf(items, b.item),
      short: shortOf(b.item),
    })),
    ...(go && { go: () => go(v.id, offer) }),
  };
}

/** What takes the item: hangar levels not yet built, barters, then quests. */
export function usageOf(
  items: ItemDb,
  quests: readonly QuestDef[],
  id: string,
  player: PlayerView | undefined,
): UsageView {
  const vendors = loadVendors();
  const uses = itemUsage(quests, id, hangarContent(), vendors.values());
  const built = (module: string): number => player?.profile.hangar[module] ?? 0;
  return {
    hangar: uses.upgrades.flatMap((u) =>
      u.levels
        .filter((l) => l.level > built(u.id))
        .map((l) => ({
          key: `${u.id}:${l.level}`,
          module: u.module,
          level: l.level,
          count: l.count,
        })),
    ),
    barters: uses.barters
      .filter((b) => known(vendors.get(b.vendorId)!, player))
      .map((b) => barterView(items, vendors.get(b.vendorId)!, b.offer, player)),
    quests: uses.quests.map(({ quest, objective }): Line => [
      quest.name,
      objectiveText(items, objective),
    ]),
  };
}

/** Where to get more: the market, vendors that sell it or barter it, and its hotspot maps. */
export function sourceOf(
  items: ItemDb,
  id: string,
  /** Material items and keys: where on the maps to find it. */
  hotspots: boolean,
  player: PlayerView | undefined,
): SourceView {
  const def = itemDef(items, id);
  const out: SourceView = {
    market: def.type !== 'quest' && !isMoney(items, id),
    vendors: [],
    barters: [],
    hotspots: hotspots ? (itemHotspots().get(id) ?? []) : [],
  };
  for (const v of loadVendors().values()) {
    // A pool vendor has an item only now and then: no place to send someone for it.
    if (!known(v, player) || v.pool) continue;
    const at = levelWith(v, player);
    v.sells.forEach((o, i) => {
      if (o.item !== id) return;
      if (o.barter) out.barters.push(barterView(items, v, i, player));
      else
        out.vendors.push({
          key: `${v.id}:${i}`,
          vendor: v.name,
          level: offerLevel(o),
          locked: at !== undefined && offerLevel(o) > at,
          price: buyPrice(items, o, v),
        });
    });
  }
  out.vendors.sort((a, b) => a.price - b.price);
  return out;
}
