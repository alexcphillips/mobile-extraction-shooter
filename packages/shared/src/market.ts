import { itemDef, type ItemDb, type ItemDef } from './content/items';
import { type Item } from './inventory/grid';
import { PROFILE, type Profile } from './profile';
import type { ProfileResponse } from './protocol';
import type { ItemRef } from './sim/looting';
import { addToStash } from './stash';
import { findToSell, isMoney, sellPrice } from './vendors';
import { levelOf } from './xp';

/*
 * The player market (features/market.md): players list items for money and buy each
 * other's. Like Tarkov's flea market it is gated so raids stay the way to get loot: only
 * found-in-raid items, from a level, for a listing fee, never under what a vendor pays.
 *
 * A listing holds its item in escrow: it leaves the seller's stash when listed. A purchase
 * changes only the buyer's profile and the listing; the seller's money waits on the sale
 * until they collect it, between raids, so a sale never touches a profile that's in a raid
 * or open on another device. These are the pure rules; the server's market.ts makes each
 * step one transaction.
 */

export const MARKET = {
  /** The level a player must reach to list or buy. */
  level: 3,
  /** The listing fee: this share of the asking total, rounded up, paid when listed. */
  feeRate: 0.05,
  /** How long a listing stays up. */
  durationMs: 24 * 60 * 60 * 1000,
  /** Listings a player can have up at once. */
  maxListings: 10,
  /** Listings a search returns per page. */
  pageSize: 40,
} as const;

/** The market's category filters, Tarkov's broad groups: each picks out kinds of item. */
export const MARKET_CATEGORIES = [
  { id: 'all', label: 'All', types: [] },
  { id: 'guns', label: 'Guns', types: ['weapon', 'melee'] },
  { id: 'parts', label: 'Parts', types: ['attachment'] },
  { id: 'ammo', label: 'Ammo', types: ['ammo', 'grenade'] },
  { id: 'gear', label: 'Gear', types: ['armor', 'plate', 'container', 'headset', 'visor', 'nightVision'] },
  { id: 'meds', label: 'Meds', types: ['med', 'repair'] },
  { id: 'keys', label: 'Keys', types: ['key'] },
  { id: 'loot', label: 'Barter', types: ['loot'] },
] as const satisfies readonly { id: string; label: string; types: readonly ItemDef['type'][] }[];
export type MarketCategory = (typeof MARKET_CATEGORIES)[number]['id'];

export const MARKET_SORTS = ['cheap', 'dear', 'new', 'ending'] as const;
export type MarketSort = (typeof MARKET_SORTS)[number];

/** A deep copy of an item. */
const copy = (item: Item): Item => JSON.parse(JSON.stringify(item)) as Item;

/** Item names use ×, which nobody types on a phone: "7.62x39" should find them. */
const normalize = (text: string): string => text.toLowerCase().replaceAll('×', 'x');

/** The item ids whose name or short name has every word of a search in it. */
export function marketSearchIds(items: ItemDb, query: string): string[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const def of items.values()) {
    const names = normalize(`${def.name} ${def.shortName ?? ''}`);
    if (words.every((w) => names.includes(w))) out.push(def.id);
  }
  return out;
}

/** The lowest asking price for one of an item: what a vendor pays for one, at least 1. */
export function marketFloor(items: ItemDb, item: Item): number {
  return Math.max(1, Math.ceil(sellPrice(items, item) / item.count));
}

/** The fee for listing `count` at `price` each. */
export function marketFee(price: number, count: number): number {
  return Math.max(1, Math.ceil(price * count * MARKET.feeRate));
}

/** Why an item can't be listed at all, or null if it can (the price is checked apart). */
export function cantList(items: ItemDb, item: Item): string | null {
  const def = itemDef(items, item.item);
  if (def.type === 'quest') return "quest items can't be listed";
  if (isMoney(items, item.item)) return "money can't be listed";
  if (!item.found) return 'only items found in raid can be listed';
  if (item.grid?.items.length) return `empty the ${def.name.toLowerCase()} first`;
  if ((item.mag ?? 0) > 0) return `unload the ${def.name.toLowerCase()} first`;
  return null;
}

/** Why a player can't use the market yet, or null. */
export function marketLocked(profile: Profile): string | null {
  return levelOf(profile.xp) < MARKET.level ? `the market opens at level ${MARKET.level}` : null;
}

/** A listing about to be made: the item as it goes into escrow, and the fee. */
export interface NewListing {
  item: Item;
  def: ItemDef;
  fee: number;
}

/**
 * Takes an item out of the gear or stash for a listing at `price` each and charges the fee.
 * Returns why it can't be (locked, not listable, price out of bounds, can't pay the fee),
 * or the listing; refused, nothing changes.
 */
export function listItem(
  profile: Profile,
  items: ItemDb,
  ref: ItemRef,
  price: number,
): NewListing | string {
  const locked = marketLocked(profile);
  if (locked) return locked;
  const found = findToSell(profile, ref);
  if (typeof found === 'string') return found;
  const { item } = found;
  const bad = cantList(items, item);
  if (bad) return bad;
  if (!Number.isInteger(price) || price < 1) return 'the price must be a whole number';
  const floor = marketFloor(items, item);
  if (price < floor) return `ask at least ${floor.toLocaleString('en')} each: a vendor pays that`;
  if (price * item.count > PROFILE.maxMoney) return 'that price is too high';
  const fee = marketFee(price, item.count);
  if (profile.money < fee)
    return `the fee is ${fee.toLocaleString('en')}, and you have ${profile.money.toLocaleString('en')}`;
  found.take();
  if (!profile.gear[profile.gear.hand]) profile.gear.hand = 'knife';
  profile.money -= fee;
  return { item: copy(item), def: itemDef(items, item.item), fee };
}

/**
 * Some of a listed item, as it comes out of escrow: `count` of it, found in raid or not.
 * A buyer's isn't (as in Tarkov, bought is never found); a seller's own back keeps it.
 */
export function fromEscrow(item: Item, count: number, found: boolean): Item {
  const out = copy(item);
  out.count = count;
  if (found && item.found) out.found = true;
  else delete out.found;
  return out;
}

/** Puts one item into the stash, page `page` first. Returns whether it fitted. */
export function addItemToStash(profile: Profile, items: ItemDb, item: Item, page = 0): boolean {
  return addToStash(profile, items, [{ item: item.item, count: item.count }], page, () =>
    copy(item),
  );
}

/**
 * Buys `count` of a listing at `price` each into the stash: the money goes down, the item
 * comes in without found. Returns why it can't be, or null once bought; refused, nothing
 * changes.
 */
export function buyListing(
  profile: Profile,
  items: ItemDb,
  item: Item,
  price: number,
  count: number,
  page = 0,
): string | null {
  const locked = marketLocked(profile);
  if (locked) return locked;
  const total = price * count;
  if (profile.money < total)
    return `that costs ${total.toLocaleString('en')}, and you have ${profile.money.toLocaleString('en')}`;
  if (!addItemToStash(profile, items, fromEscrow(item, count, false), page))
    return 'there is no room in your stash';
  profile.money -= total;
  return null;
}

// --- The API ---

/** A listing as a search shows it. */
export interface MarketListing {
  id: string;
  /** The item, its count what's left to buy. */
  item: Item;
  /** Each. */
  price: number;
  seller: string;
  mine: boolean;
  createdAt: number;
  expiresAt: number;
}

/** GET /api/market?q=&category=&loot=&item=&sort=&page= */
export interface MarketSearchResponse {
  listings: MarketListing[];
  total: number;
  now: number;
}

export type MyListingStatus = 'open' | 'sold' | 'cancelled' | 'expired';

/** One of your listings, as the My listings tab shows it. */
export interface MyListing extends MarketListing {
  /** How many were listed, and how many have sold. */
  count: number;
  sold: number;
  fee: number;
  status: MyListingStatus;
  /** Items still to come back to your stash (cancelled or expired, not yet collected). */
  toReturn: number;
}

/** GET /api/market/mine: your listings, and what is waiting to be collected. */
export interface MyMarketResponse {
  listings: MyListing[];
  /** Money from sales not yet collected, and how many sales. */
  money: number;
  sales: number;
  /** Listings with items waiting to come back. */
  returns: number;
  now: number;
}

/** POST /api/market/list: lists an item from the gear or stash. */
export interface MarketListRequest {
  version: number;
  from: ItemRef;
  /** Each. */
  price: number;
}

/** POST /api/market/:id/buy: buys `count` of a listing at the price seen. */
export interface MarketBuyRequest {
  version: number;
  count: number;
  price: number;
  page?: number;
}

/** POST /api/market/collect: sale money and returned items into the profile. */
export interface MarketCollectRequest {
  version: number;
  page?: number;
}

/** What a collect brought in, and the listings whose items didn't fit. */
export interface MarketCollected {
  money: number;
  sales: number;
  returned: number;
  noRoom: number;
}

/** POST /api/market/collect's reply: the profile, and what came in. */
export interface MarketCollectResponse extends ProfileResponse {
  collected: MarketCollected;
}
