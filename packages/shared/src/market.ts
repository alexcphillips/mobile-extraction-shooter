import { itemDef, stackSize, type ItemDb, type ItemDef } from './content/items';
import { foundCount, splitOff, type Item } from './inventory/grid';
import {
  PROFILE,
  nameOwnRounds,
  nameVeinFinder,
  takeVisors,
  unfitOwnMagazines,
  type Profile,
} from './profile';
import type { ProfileResponse } from './protocol';
import { settleHand } from './sim/knife';
import type { ItemRef } from './sim/looting';
import { addToStash, plainItem, stashCount, takeFromStash } from './stash';
import { condition, findToSell, isMoney, sellPrice } from './vendors';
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
  durationMs: 3 * 24 * 60 * 60 * 1000,
  /** How long My listings keeps showing a closed listing. */
  historyMs: 2 * 24 * 60 * 60 * 1000,
  /** Listings a player can have up at once. */
  maxListings: 10,
  /** Listings a search returns per page. */
  pageSize: 40,
  /** Items a browse by item returns per page. */
  itemsPageSize: 60,
  /** At most this many item ids in one browse's filter (a gun's rounds). */
  maxItemFilter: 100,
  /** An item's market price is the median of its cheapest this-many open listings… */
  priceListings: 5,
  /** …and it has none with fewer open listings than this: too few for a fair price. */
  priceMinListings: 3,
  /** How long the server keeps the market prices before working them out again. */
  priceCacheMs: 5 * 60 * 1000,
  /** Buy orders a player can have up at once. */
  maxOrders: 10,
  /** The most of an item one buy order asks for… */
  maxOrderCount: 1000,
  /** …and of an item that doesn't stack, each of which takes its own room in the stash. */
  maxOrderSingles: 20,
  /** A buy order's bid is at most this many times what a vendor pays for the item. */
  bidCapRate: 10,
} as const;

/** The market's category filters, Tarkov's broad groups: each picks out kinds of item. */
export const MARKET_CATEGORIES = [
  { id: 'all', label: 'All', types: [] },
  { id: 'guns', label: 'Guns', types: ['weapon'] },
  { id: 'parts', label: 'Parts', types: ['attachment'] },
  { id: 'ammo', label: 'Ammo', types: ['ammo', 'grenade'] },
  {
    id: 'gear',
    label: 'Gear',
    types: ['armor', 'container', 'headset', 'nightVision'],
  },
  { id: 'meds', label: 'Meds', types: ['med', 'repair'] },
  { id: 'keys', label: 'Keys', types: ['key'] },
  { id: 'loot', label: 'Loot', types: ['loot'] },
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
  if (!foundCount(item)) return 'only items found in raid can be listed';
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
 * Takes `count` of an item (all of it by default) out of the gear or stash for a listing at
 * `price` each and charges the fee; part of a stack leaves the rest where it was. Returns
 * why it can't be (locked, not listable, count or price out of bounds, can't pay the fee),
 * or the listing; refused, nothing changes.
 */
export function listItem(
  profile: Profile,
  items: ItemDb,
  ref: ItemRef,
  price: number,
  count?: number,
): NewListing | string {
  const locked = marketLocked(profile);
  if (locked) return locked;
  const found = findToSell(profile, ref);
  if (typeof found === 'string') return found;
  const { item } = found;
  const bad = cantList(items, item);
  if (bad) return bad;
  // Of a mixed stack, only the found ones.
  const most = foundCount(item);
  const n = count ?? most;
  if (!Number.isInteger(n) || n < 1 || n > most)
    return `list between 1 and ${most.toLocaleString('en')}`;
  if (!Number.isInteger(price) || price < 1) return 'the price must be a whole number';
  const floor = marketFloor(items, item);
  if (price < floor) return `ask at least ${floor.toLocaleString('en')} each: a vendor pays that`;
  if (price * n > PROFILE.maxMoney) return 'that price is too high';
  const fee = marketFee(price, n);
  if (profile.money < fee)
    return `the fee is ${fee.toLocaleString('en')}, and you have ${profile.money.toLocaleString('en')}`;
  // Part of a stack: the rest stays where it is.
  const part = n < item.count;
  const listed = part ? splitOff(item, n, true) : copy(item);
  if (!part) found.take();
  settleHand(profile.gear);
  profile.money -= fee;
  return { item: listed, def: itemDef(items, item.item), fee };
}

/**
 * Some of a listed item, as it comes out of escrow: `count` of it, found in raid or not.
 * A buyer's isn't (as in Tarkov, bought is never found); a seller's own back keeps it.
 */
export function fromEscrow(item: Item, count: number, found: boolean): Item {
  // Listed while a gun's own magazine was an item in its slot (ID-10): part of it now.
  // Listed while a gun holding its own round didn't name it.
  // Listed while the vein finder's id was `ledx`.
  const out = nameVeinFinder(nameOwnRounds(unfitOwnMagazines(copy(item))));
  // Listed while a visor could be fitted to a helmet.
  takeVisors(out);
  out.count = count;
  if (found && item.found) out.found = true;
  else delete out.found;
  if (!found) delete out.partMarks;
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
  return buyFor(profile, items, item, count, price * count, page);
}

/**
 * Buys `count` of an item for `total` into the stash (one listing's, or a pool's filled
 * across listings): the money goes down, the item comes in without found. Returns why it
 * can't be, or null once bought; refused, nothing changes.
 */
export function buyFor(
  profile: Profile,
  items: ItemDb,
  item: Item,
  count: number,
  total: number,
  page = 0,
): string | null {
  const locked = marketLocked(profile);
  if (locked) return locked;
  if (profile.money < total)
    return `that costs ${total.toLocaleString('en')}, and you have ${profile.money.toLocaleString('en')}`;
  if (!addItemToStash(profile, items, fromEscrow(item, count, false), page))
    return 'there is no room in your stash';
  profile.money -= total;
  return null;
}

/**
 * Whether an item's listings are one pool (features/market.md → Browsing by item): it
 * stacks, so its copies are alike and a buyer takes a count, not a listing.
 */
export function isPooled(items: ItemDb, id: string): boolean {
  const def = items.get(id);
  return !!def && stackSize(def) > 1;
}

/** A pool's listings at one price: how many there are at it. Cheapest first in a pool. */
export interface PoolLevel {
  price: number;
  count: number;
}

/** What `count` of a pool costs, filled cheapest first; null if it holds fewer. */
export function poolTotal(levels: readonly PoolLevel[], count: number): number | null {
  let left = count;
  let total = 0;
  for (const l of levels) {
    if (left <= 0) break;
    const take = Math.min(left, l.count);
    total += take * l.price;
    left -= take;
  }
  return left > 0 ? null : total;
}

/** One listing in a pool as a buy reads it: what's left on it, at what price. */
export interface PoolListing {
  id: string;
  remaining: number;
  price: number;
}

/**
 * Fills `count` from a pool's listings, already ordered cheapest then oldest: how many
 * each gives. Null if they hold fewer.
 */
export function fillPool<T extends PoolListing>(
  listings: readonly T[],
  count: number,
): { listing: T; take: number }[] | null {
  const out: { listing: T; take: number }[] = [];
  let left = count;
  for (const listing of listings) {
    if (left <= 0) break;
    const take = Math.min(left, listing.remaining);
    out.push({ listing, take });
    left -= take;
  }
  return left > 0 ? null : out;
}

/**
 * An item's market price (MR-4): the median of its cheapest few open listings' prices each,
 * given cheapest first; null with too few for a fair price. Never the vendor's price.
 */
export function marketPrice(cheapest: readonly number[]): number | null {
  const few = cheapest.slice(0, MARKET.priceListings);
  if (few.length < MARKET.priceMinListings) return null;
  const mid = few.length >> 1;
  return few.length % 2 ? few[mid]! : Math.round((few[mid - 1]! + few[mid]!) / 2);
}

// --- Buy orders ---

/*
 * A buy order (features/market.md → Buy orders) is the mirror of a listing: the buyer's
 * money goes into escrow when it's placed, a seller fills it from their stash and is paid
 * at once, and the buyer's items wait on the fill until they collect them. So a fill writes
 * only the seller's profile, as a purchase writes only the buyer's.
 */

/** Why an item can't have buy orders at all, or null if it can. */
export function cantOrder(items: ItemDb, id: string): string | null {
  const def = items.get(id);
  if (!def) return 'there is no such item';
  if (def.type === 'quest') return "quest items can't be ordered";
  if (isMoney(items, id)) return "money can't be ordered";
  return null;
}

/** The most of an item one buy order can ask for. */
export function orderMax(items: ItemDb, id: string): number {
  return isPooled(items, id) ? MARKET.maxOrderCount : MARKET.maxOrderSingles;
}

/** The lowest and highest bid for one of an item: a vendor's price, and bidCapRate times it. */
export function bidBounds(items: ItemDb, id: string): { floor: number; cap: number } {
  const floor = marketFloor(items, { item: id, count: 1 });
  return { floor, cap: floor * MARKET.bidCapRate };
}

/** A buy order about to be made: its fee, and the money that goes into escrow. */
export interface NewOrder {
  def: ItemDef;
  fee: number;
  escrow: number;
}

/**
 * Pays for a buy order of `count` of an item at `price` each: the whole cost goes into
 * escrow and the fee is charged. Returns why it can't be (locked, not orderable, count or
 * bid out of bounds, can't pay), or the order; refused, nothing changes.
 */
export function placeOrder(
  profile: Profile,
  items: ItemDb,
  id: string,
  price: number,
  count: number,
): NewOrder | string {
  const locked = marketLocked(profile);
  if (locked) return locked;
  const bad = cantOrder(items, id);
  if (bad) return bad;
  const max = orderMax(items, id);
  if (!Number.isInteger(count) || count < 1 || count > max)
    return `order between 1 and ${max.toLocaleString('en')}`;
  if (!Number.isInteger(price) || price < 1) return 'the bid must be a whole number';
  const { floor, cap } = bidBounds(items, id);
  if (price < floor) return `bid at least ${floor.toLocaleString('en')} each: a vendor pays that`;
  if (price > cap) return `bid at most ${cap.toLocaleString('en')} each`;
  const escrow = price * count;
  const fee = marketFee(price, count);
  if (profile.money < escrow + fee)
    return `that takes ${(escrow + fee).toLocaleString('en')} with the fee, and you have ${profile.money.toLocaleString('en')}`;
  profile.money -= escrow + fee;
  return { def: itemDef(items, id), fee, escrow };
}

/**
 * Whether an item can fill a buy order for its kind: listable (found in raid, empty,
 * unloaded) and as good as new, so every copy an order buys is alike: nothing worn or used
 * up, nothing fitted to it (a gun's parts included).
 */
export function canFillOrder(items: ItemDb, item: Item): boolean {
  return (
    cantList(items, item) === null && plainItem(item) && !item.fitted && condition(items, item) >= 1
  );
}

const fillsOrder = (items: ItemDb, id: string) => (item: Item) =>
  item.item === id && canFillOrder(items, item);

/** How many of an item the stash holds that can fill a buy order. */
export function orderStock(profile: Profile, items: ItemDb, id: string): number {
  return stashCount(profile, fillsOrder(items, id), true);
}

/**
 * Sells `count` of an item out of the stash to buy orders for `total`: the items go, the
 * money comes in at once. Returns why it can't be, or null once sold; refused, nothing
 * changes.
 */
export function sellToOrders(
  profile: Profile,
  items: ItemDb,
  id: string,
  count: number,
  total: number,
): string | null {
  const locked = marketLocked(profile);
  if (locked) return locked;
  const bad = cantOrder(items, id);
  if (bad) return bad;
  const have = orderStock(profile, items, id);
  if (count > have)
    return have
      ? `you have ${have.toLocaleString('en')} found in raid and in full condition in your stash`
      : 'you have none found in raid and in full condition in your stash';
  if (profile.money + total > PROFILE.maxMoney) return 'you are at the money limit';
  takeFromStash(profile, fillsOrder(items, id), count, true);
  profile.money += total;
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

/** One item's open listings, as a market tile shows them (features/market.md → Browsing by item). */
export interface MarketItemGroup {
  /** The item's id. */
  item: string;
  /** The cheapest asking price, each. */
  price: number;
  /** How many are listed, over every listing. */
  listed: number;
  /** How many listings. */
  listings: number;
}

/** GET /api/market/items?q=&category=&loot=&items=&sort=&page=: one row per item. */
export interface MarketItemsResponse {
  groups: MarketItemGroup[];
  /** How many items match, over every page. */
  total: number;
  now: number;
}

/** GET /api/market/pool/:item: a stackable item's pool, your own listings left out. */
export interface MarketPoolResponse {
  item: string;
  /** Price levels, cheapest first. */
  levels: PoolLevel[];
  /** How many there are to buy, over every level. */
  available: number;
  now: number;
}

/** POST /api/market/pool/:item/buy: `count` from the pool, for no more than the total seen. */
export interface MarketPoolBuyRequest {
  version: number;
  count: number;
  /** The total the buyer saw: the server refuses if filling now costs more. */
  total: number;
  page?: number;
}

/** GET /api/market/prices: every item with a market price, by id, as of `at`. */
export interface MarketPricesResponse {
  prices: Record<string, number>;
  /** When the server worked them out. */
  at: number;
}

export type MyListingStatus = 'open' | 'sold' | 'canceled' | 'expired';

/** One of your listings, as the My listings tab shows it. */
export interface MyListing extends MarketListing {
  /** How many were listed, and how many have sold. */
  count: number;
  sold: number;
  fee: number;
  status: MyListingStatus;
  /** Items still to come back to your stash (canceled or expired, not yet collected). */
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
  /** Your buy orders: open, waiting to refund, or closed lately. */
  orders: MyOrder[];
  /** Items bought by your orders and not yet collected. */
  bought: number;
  /** Money waiting to come back from closed orders. */
  refunds: number;
  now: number;
}

/** One item's open buy orders, as a Wanted tile shows them. */
export interface MarketWantedGroup {
  /** The item's id. */
  item: string;
  /** The best bid, each. */
  price: number;
  /** How many are wanted, over every order. */
  wanted: number;
  /** How many orders. */
  orders: number;
}

/** GET /api/market/wanted?q=&category=&loot=&items=&page=: one row per item, best bid first. */
export interface MarketWantedResponse {
  groups: MarketWantedGroup[];
  /** How many items match, over every page. */
  total: number;
  now: number;
}

/** GET /api/market/wanted/:item: an item's buy orders as one pool, your own left out. */
export interface MarketBidsResponse {
  item: string;
  /** Bid levels, highest first. */
  levels: PoolLevel[];
  /** How many are wanted, over every level. */
  wanted: number;
  /** The cheapest open listing by someone else, if any: a bid must stay under it. */
  cheapest: number | null;
  now: number;
}

/** POST /api/market/orders: places a buy order, paying its cost into escrow and the fee. */
export interface MarketOrderRequest {
  version: number;
  item: string;
  /** Each. */
  price: number;
  count: number;
}

/** POST /api/market/wanted/:item/fill: sells `count` from the stash to the best bids. */
export interface MarketFillRequest {
  version: number;
  count: number;
  /** The total the seller saw: the server refuses if filling now pays less. */
  total: number;
}

/** One of your buy orders, as My orders shows it. */
export interface MyOrder {
  id: string;
  item: string;
  /** Each. */
  price: number;
  /** How many were ordered, and how many have been filled. */
  count: number;
  filled: number;
  fee: number;
  status: MyListingStatus;
  /** Money still to come back (canceled or expired, not yet collected). */
  toRefund: number;
  createdAt: number;
  expiresAt: number;
}

/** POST /api/market/list: lists an item from the gear or stash, or part of a stack. */
export interface MarketListRequest {
  version: number;
  from: ItemRef;
  /** Each. */
  price: number;
  /** How many of the stack; all of it when left out. */
  count?: number;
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

/** What a collect brought in; `toMail` listings' items had no room and went to Mail. */
export interface MarketCollected {
  money: number;
  sales: number;
  returned: number;
  toMail: number;
  /** Items your buy orders bought, and money back from closed ones (in `money` too). */
  bought: number;
  refunded: number;
  /** Bought items the stash had no room for: they stay in the market to collect later. */
  waiting: number;
}

/** POST /api/market/collect's reply: the profile, and what came in. */
export interface MarketCollectResponse extends ProfileResponse {
  collected: MarketCollected;
}
