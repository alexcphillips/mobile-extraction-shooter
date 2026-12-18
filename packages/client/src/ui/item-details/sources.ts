import {
  barterCost,
  buyPrice,
  createItem,
  hasSource,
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
import { hangarContent, itemHotspots, itemOrigins, loadVendors } from '../../content';
import { itemPortrait } from '../../render/item-portrait';
import { ROMAN } from '../kit/parts';
import { colorOf } from '../levels';

/*
 * Where an item comes from and what wants it, as label and text lines for the Source and
 * Usage panels of types that keep today's rows (legacy.tsx).
 */

/** At most this many container kinds are named; the rest are counted. */
const MOST_CONTAINERS = 6;

export type Line = [label: string, text: string];

/** Containers, loose spots, enemies, vendors and quests that give the item. */
export function sourceLines(id: string): Line[] {
  const s = itemOrigins().get(id);
  if (!hasSource(s)) return [];
  const lines: Line[] = [];
  if (s.containers.length) {
    const named = s.containers.slice(0, MOST_CONTAINERS).join(', ');
    const more = s.containers.length - MOST_CONTAINERS;
    lines.push(['Containers', more > 0 ? `${named} and ${more} more` : named]);
  }
  if (s.loose.length) lines.push(['Lying loose', s.loose.join(', ')]);
  if (s.enemies.length) lines.push(['On enemies', s.enemies.join(', ')]);
  const sold = s.vendors.filter((v) => !v.barter);
  const traded = s.vendors.filter((v) => v.barter);
  if (sold.length)
    lines.push(['Sold by', sold.map((v) => `${v.vendor} ${ROMAN[v.level]}`).join(', ')]);
  if (traded.length)
    lines.push(['Barter at', traded.map((v) => `${v.vendor} ${ROMAN[v.level]}`).join(', ')]);
  if (s.rewards.length) lines.push(['Quest reward', s.rewards.join(', ')]);
  for (const q of s.questSpots) lines.push(['Quest spot', `${q.map} (${q.quest})`]);
  return lines;
}

/** The hangar upgrades, barters and quests that take the item. */
export function usageLines(items: ItemDb, quests: readonly QuestDef[], id: string): Line[] {
  const uses = itemUsage(quests, id, hangarContent(), loadVendors().values());
  return [
    ...uses.upgrades.map(({ module, levels }): Line => [
      module,
      `upgrade: ${levels.map((l) => `${l.count} for ${ROMAN[l.level]}`).join(', ')}`,
    ]),
    ...uses.barters.map((b): Line => [
      `${b.vendor} ${ROMAN[b.level]}`,
      `${b.count} for ${itemDef(items, b.item).name}`,
    ]),
    ...uses.quests.map(({ quest, objective }): Line => [
      quest.name,
      objectiveText(items, objective),
    ]),
  ];
}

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
  /** Material items only. */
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
  material: boolean,
  player: PlayerView | undefined,
): SourceView {
  const def = itemDef(items, id);
  const out: SourceView = {
    market: def.type !== 'quest' && !isMoney(items, id),
    vendors: [],
    barters: [],
    hotspots: material ? (itemHotspots().get(id) ?? []) : [],
  };
  for (const v of loadVendors().values()) {
    if (!known(v, player)) continue;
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
