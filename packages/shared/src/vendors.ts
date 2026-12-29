import { itemDef, type ItemDb } from './content/items';
import {
  POOL_RARITIES,
  VENDOR_LEVELS,
  poolRarity,
  type PoolRarity,
  type VendorDef,
  type VendorOffer,
} from './content/vendors';
import { newCount, removeAt, takeOff, type Grid, type Item } from './inventory/grid';
import { PROFILE, type Profile, type VendorStanding } from './profile';
import { byWeight, createRng, nextInt } from './rng';
import { type Gear, type GearSlot } from './sim/gear';
import { settleHand } from './sim/knife';
import { loadedAmmo } from './sim/weapons';
import type { ItemRef } from './sim/looting';
import { addToStash, newStashItem, stashCount, stashGridOf, takeFromStash } from './stash';

/*
 * Buying and selling (session 13b, decided with the user 2026-10-27). Every item has a
 * value. Vendors sell new items for their value, with unlimited stock, into the stash.
 * They buy anything with a value for a share of it, less for one worn or part-used, so
 * selling always loses money and buying back is never a profit. Cash is money: what comes
 * out of a raid goes into the balance at its full value (depositMoney). The server does
 * all of this; the client shows the prices.
 */

export const VENDOR = {
  /** The share of an item's value a vendor pays for it, new. */
  sellShare: 0.5,
  /**
   * The share of an armored rig's price its armor's wear takes off: a worn rig still carries
   * as well, and wearing all of its price would make repairing one pay (repair-kits.md).
   */
  rigArmorShare: 0.5,
  /** The least paid for armor or a visor with a value: worn to nothing, it can still be sold off. */
  wornOutPrice: 1,
} as const;

/** How used an item is, from 0 (spent) to 1 (new): armor's durability, a med's uses. */
export function condition(items: ItemDb, item: Item): number {
  const def = itemDef(items, item.item);
  const of = (left: number | undefined, max: number) => Math.min(1, (left ?? max) / max);
  switch (def.type) {
    case 'armor':
    case 'visor':
      return of(item.durability, def.durability);
    case 'container':
      // An armored rig's armor wears only its share of the price (VENDOR.rigArmorShare).
      return def.armor
        ? 1 - VENDOR.rigArmorShare * (1 - of(item.durability, def.armor.durability))
        : 1;
    case 'med':
      return of(item.left, def.hp ?? def.uses ?? 1);
    case 'repair':
      return of(item.left, def.points);
    case 'key':
      return def.uses === undefined ? 1 : of(item.left, def.uses);
    default:
      return 1;
  }
}

/** Whether an item is money (cash), which goes into the balance at its full value. */
export function isMoney(items: ItemDb, id: string): boolean {
  const def = itemDef(items, id);
  return def.type === 'loot' && !!def.money;
}

/** One line of what a vendor pays for an item: the item itself, an attachment, or rounds. */
export interface SellPart {
  id: string;
  count: number;
  price: number;
}

/**
 * What a vendor pays for an item (or stack), part by part: the item first, then a gun's
 * attachments and loaded rounds, a helmet's visor or goggles (by
 * its own condition). For the item details; sellPrice is their sum.
 */
export function sellParts(items: ItemDb, item: Item): SellPart[] {
  return [...ownParts(items, item), ...fittedItems(item).flatMap((f) => sellParts(items, f))];
}

/** The items fitted into an item, with their own state: a helmet's visor or goggles. */
function fittedItems(item: Item): Item[] {
  const out: Item[] = [];
  if (item.fitted) out.push(item.fitted);
  return out;
}

/** sellParts without the fitted items. */
function ownParts(items: ItemDb, item: Item): SellPart[] {
  const def = itemDef(items, item.item);
  const share = (id: string): number => Math.floor(itemDef(items, id).value * VENDOR.sellShare);
  if (isMoney(items, def.id))
    return [{ id: def.id, count: item.count, price: def.value * item.count }];
  const least =
    (def.type === 'armor' || def.type === 'visor') && def.value > 0 ? VENDOR.wornOutPrice : 0;
  const each = Math.floor(def.value * VENDOR.sellShare * condition(items, item));
  const parts: SellPart[] = [
    { id: def.id, count: item.count, price: Math.max(least, each) * item.count },
  ];
  // Its parts; a gun's own magazine is part of it (ID-10), paid for in its own price.
  for (const a of Object.values(item.attachments ?? {})) {
    if (a) parts.push({ id: a, count: 1, price: share(a) });
  }
  // A gun's loaded rounds.
  if (def.type === 'weapon') {
    const mag = item.mag ?? 0;
    const round = loadedAmmo(item);
    if (mag > 0 && round !== null) parts.push({ id: round, count: mag, price: share(round) * mag });
  }
  return parts;
}

/**
 * What a vendor pays for an item (or stack): its share of the value by condition, whole
 * money per item; money at its full value. A gun's attachments and loaded rounds count.
 */
export function sellPrice(items: ItemDb, item: Item): number {
  return sellParts(items, item).reduce((n, p) => n + p.price, 0);
}

/** What a raid gained you of one item: how many, and what a vendor pays for them. */
export interface RaidGain {
  id: string;
  count: number;
  price: number;
}

/**
 * What's new from this raid among the items kept from it, not yet settled (settleFound):
 * not brought, nor found before and taken back in (refound). By what a vendor pays, cash
 * at its full value: each found item with what's on it. What no vendor wants is left out.
 */
export function raidGains(items: ItemDb, kept: readonly Item[]): RaidGain[] {
  const gains = new Map<string, RaidGain>();
  for (const item of kept) {
    const count = newCount(item);
    if (count <= 0) continue;
    for (const p of sellParts(items, { ...item, count })) {
      if (p.price <= 0) continue;
      const gain = gains.get(p.id) ?? { id: p.id, count: 0, price: 0 };
      gain.count += p.count;
      gain.price += p.price;
      gains.set(p.id, gain);
    }
  }
  return [...gains.values()];
}

/** Why an item can't be sold, or null if it can. */
export function cantSell(items: ItemDb, item: Item): string | null {
  if (item.grid?.items.length) return 'Empty it first';
  if (sellPrice(items, item) <= 0) return 'No vendor wants it';
  return null;
}

/**
 * What an offer costs: the item and any attachments it comes with (a gun's own magazine
 * is part of it, in its value), times the vendor's markup (whole money).
 */
export function buyPrice(items: ItemDb, offer: VendorOffer, vendor?: VendorDef): number {
  const def = itemDef(items, offer.item);
  const listed = offer.attachments ?? [];
  const parts = listed.reduce((n, a) => n + itemDef(items, a).value, 0);
  const base = def.value * (offer.count ?? 1) + parts;
  return Math.round(base * (vendor?.markup ?? 1));
}

/** The most of one offer bought in one go. */
export const MAX_BUY = 50;

/** Where a player stands with a vendor: nothing if they've never dealt. */
export function standingOf(profile: Profile, vendor: string): VendorStanding {
  return profile.vendors[vendor] ?? { rep: 0, spent: 0 };
}

/** A vendor's level for a player (1 to VENDOR_LEVELS): each level needs the ones before it. */
export function vendorLevel(vendor: VendorDef, standing: VendorStanding): number {
  // A level once reached stays, even if rep falls (a quest's rep loss).
  let level = 1;
  for (const need of vendor.levels) {
    if (standing.rep + 1e-9 < need.rep || standing.spent < need.spent) break;
    level++;
  }
  return Math.min(Math.max(level, standing.level ?? 1), VENDOR_LEVELS);
}

/** Whether a player knows a vendor: every quest it requires is done (content vendors.ts). */
export function vendorKnown(profile: Profile, vendor: VendorDef): boolean {
  return (vendor.requires ?? []).every((q) => profile.quests[q]?.status === 'done');
}

/** The level an offer is sold from. */
export const offerLevel = (offer: VendorOffer): number => offer.level ?? 1;

/**
 * A number of a player's own from their account id, for what is drawn apart for each
 * player (a pool vendor's stock). The server works it out and sends it with the profile
 * (ProfileResponse.shopper), so the page draws what the server will.
 */
export function shopperSeed(account: string): number {
  let seed = 0x811c9dc5;
  for (let i = 0; i < account.length; i++)
    seed = Math.imul(seed ^ account.charCodeAt(i), 0x01000193);
  return seed >>> 0;
}

/** The draw a pool vendor is on at a time (Unix ms): they are numbered from 1970. */
function poolWindow(vendor: VendorDef, now: number): number {
  return Math.floor(now / (vendor.pool!.hours * 3_600_000));
}

/** A pool vendor's offers by rarity, worked out once per list of them (stockPools makes it). */
const poolTiers = new WeakMap<VendorOffer[], Record<PoolRarity, number[]>>();

function tiersOf(vendor: VendorDef, items: ItemDb): Record<PoolRarity, number[]> {
  let tiers = poolTiers.get(vendor.sells);
  if (!tiers) {
    tiers = { common: [], uncommon: [], rare: [], epic: [], legendary: [] };
    vendor.sells.forEach((o, i) =>
      tiers![poolRarity(itemDef(items, o.item)) as PoolRarity].push(i),
    );
    poolTiers.set(vendor.sells, tiers);
  }
  return tiers;
}

/**
 * Which of a vendor's offers it has for a player at a time (Unix ms), by index: all of
 * them, or for one with a pool, a draw of the player's own for the hours it lasts, from
 * their number (shopperSeed) and their level with the vendor, so the server agrees with
 * the page. Each slot draws a rarity by the level's weights, then an item of it, none twice.
 */
export function vendorStock(
  vendor: VendorDef,
  items: ItemDb,
  now: number,
  shopper: number,
  level: number,
): number[] {
  if (!vendor.pool) return vendor.sells.map((_, i) => i);
  const draw = vendor.pool.levels[Math.min(Math.max(level, 1), VENDOR_LEVELS) - 1]!;
  let seed = (poolWindow(vendor, now) ^ Math.imul(shopper, 0x9e3779b1)) | 0;
  for (const ch of vendor.id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const rng = createRng(seed >>> 0);
  const left = POOL_RARITIES.map((r) => ({
    weight: draw.weights[r as PoolRarity],
    offers: [...tiersOf(vendor, items)[r as PoolRarity]],
  }));
  const out: number[] = [];
  while (out.length < draw.slots) {
    const open = left.filter((t) => t.weight > 0 && t.offers.length);
    if (!open.length) break;
    const tier = byWeight(rng, open);
    out.push(...tier.offers.splice(nextInt(rng, tier.offers.length), 1));
  }
  return out.sort((x, y) => x - y);
}

/** When a vendor with a pool next draws its stock (Unix ms), or null for one without. */
export function nextRestock(vendor: VendorDef, now: number): number | null {
  if (!vendor.pool) return null;
  return (poolWindow(vendor, now) + 1) * vendor.pool.hours * 3_600_000;
}

/** The items a player has bought from a pool vendor's draw at a time: each sells once per draw. */
export function boughtNow(
  vendor: VendorDef,
  standing: VendorStanding,
  now: number,
): readonly string[] {
  const b = standing.bought;
  return vendor.pool && b && b.draw === poolWindow(vendor, now) ? b.items : [];
}

/**
 * For each item a barter takes, `times` over, how many the stash has and how many it
 * takes; empty for an offer sold for money.
 */
export function barterCost(
  profile: Profile,
  offer: VendorOffer,
  times = 1,
): { item: string; have: number; need: number }[] {
  return (offer.barter ?? []).map((b) => ({
    item: b.item,
    have: stashCount(profile, (i) => i.item === b.item),
    need: b.count * times,
  }));
}

/**
 * Buys `times` of a vendor's offer into the stash, page `page` first, then the others:
 * the money goes down by the price and the spending with the vendor up by it. A barter
 * takes its items from the stash instead (plain ones, as a quest hand-over does), and
 * counts its price (buyPrice) as spending, so trading levels a vendor too. The offer must
 * be in stock now (vendorStock, for the player's number `shopper`) and at a level the
 * player has reached; a pool vendor's sells once per draw, one at a time. Returns why it
 * can't be (no such offer, too low a level, not enough money or items, no room), or null
 * once bought; refused, nothing changes.
 */
export function buyOffer(
  profile: Profile,
  items: ItemDb,
  vendor: VendorDef,
  index: number,
  page = 0,
  times = 1,
  now = Date.now(),
  shopper = 0,
): string | null {
  if (!vendorKnown(profile, vendor)) return "you don't know that vendor yet";
  const offer = vendor.sells[index];
  if (!offer || !items.has(offer.item)) return `${vendor.name} has no offer ${index}`;
  if (!Number.isInteger(times) || times < 1 || times > MAX_BUY)
    return `buy 1 to ${MAX_BUY} at a time`;
  const standing = standingOf(profile, vendor.id);
  const at = vendorLevel(vendor, standing);
  if (!vendorStock(vendor, items, now, shopper, at).includes(index))
    return `${vendor.name} doesn't have that any more: the stock has changed`;
  const need = offerLevel(offer);
  if (at < need) return `${vendor.name} sells that from level ${need}`;
  const bought = boughtNow(vendor, standing, now);
  if (vendor.pool && times > 1) return `${vendor.name} sells one of each at a time`;
  if (bought.includes(offer.item)) return `you've bought ${vendor.name}'s only one of that`;
  const price = buyPrice(items, offer, vendor) * times;
  if (offer.barter) {
    const short = barterCost(profile, offer, times).find((c) => c.have < c.need);
    if (short) return `not enough ${items.get(short.item)?.name ?? short.item} in your stash`;
    // Taking the items first can make the room; put them back if there still isn't any.
    const before = JSON.parse(JSON.stringify(profile.stash)) as Profile['stash'];
    for (const b of offer.barter) takeFromStash(profile, (i) => i.item === b.item, b.count * times);
    if (!addToStash(profile, items, Array<VendorOffer>(times).fill(offer), page, newStashItem)) {
      profile.stash = before;
      return 'there is no room in your stash';
    }
  } else {
    if (profile.money < price)
      return `that costs ${price.toLocaleString('en')}, and you have ${profile.money.toLocaleString('en')}`;
    if (!addToStash(profile, items, Array<VendorOffer>(times).fill(offer), page, newStashItem))
      return 'there is no room in your stash';
    profile.money -= price;
  }
  const next: VendorStanding = { ...standing, spent: standing.spent + price };
  if (vendor.pool) next.bought = { draw: poolWindow(vendor, now), items: [...bought, offer.item] };
  const level = vendorLevel(vendor, next);
  if (level > 1) next.level = level;
  profile.vendors[vendor.id] = next;
  return null;
}

/** The most items sold in one go. */
export const MAX_SELL = 200;

/** An item to sell, found where a ref says: the item, and how to take it out. */
export interface ToSell {
  item: Item;
  take: () => void;
}

export function findToSell(profile: Profile, ref: ItemRef): ToSell | string {
  const gear = profile.gear as unknown as Record<GearSlot, Item | null>;
  if ('ground' in ref) return 'that is on the ground';
  if ('slot' in ref) {
    if (ref.owner.kind !== 'self') return 'that is not yours';
    const item = gear[ref.slot];
    if (!item || item.item !== ref.item) return 'that item has moved';
    return { item, take: () => (gear[ref.slot] = null) };
  }
  const grid: Grid | null = stashGridOf(profile, ref);
  const item = grid?.items[ref.index]?.item;
  if (!grid || !item || item.item !== ref.item) return 'that item has moved';
  // By the item, not the index: selling others from the same grid moves it.
  return {
    item,
    take: () =>
      removeAt(
        grid,
        grid.items.findIndex((g) => g.item === item),
      ),
  };
}

/**
 * Sells `count` of one stack (item-details.md → Sell: part of a stack without splitting
 * it first): the rest stays where it is. All of it sells as sellItems does.
 */
function sellPart(
  profile: Profile,
  items: ItemDb,
  refs: readonly ItemRef[],
  count: number,
): string | null {
  if (refs.length !== 1) return 'part of a stack is sold one stack at a time';
  const f = findToSell(profile, refs[0]!);
  if (typeof f === 'string') return f;
  if (!Number.isInteger(count) || count < 1 || count > f.item.count)
    return `sell between 1 and ${f.item.count}`;
  if (count === f.item.count) return sellItems(profile, items, refs);
  const price = sellPrice(items, { ...f.item, count });
  if (price <= 0) return `no vendor wants the ${itemDef(items, f.item.item).name.toLowerCase()}`;
  if (profile.money + price > PROFILE.maxMoney) return 'you have as much money as there can be';
  takeOff(f.item, count);
  profile.money += price;
  return null;
}

/**
 * Sells items from the gear or the stash (refs as the stash screen sees them), all or
 * none: they're gone, and their sellPrice goes into the money. A rig or
 * backpack with anything in it that isn't being sold too can't be. If the slot in
 * hand was sold, the knife is in hand. Returns why they can't be, or null once sold.
 */
export function sellItems(
  profile: Profile,
  items: ItemDb,
  refs: readonly ItemRef[],
  count?: number,
): string | null {
  if (!refs.length) return 'nothing to sell';
  if (refs.length > MAX_SELL) return `at most ${MAX_SELL} items at once`;
  if (count !== undefined) return sellPart(profile, items, refs, count);
  const found: ToSell[] = [];
  for (const ref of refs) {
    const f = findToSell(profile, ref);
    if (typeof f === 'string') return f;
    if (found.some((o) => o.item === f.item)) return 'an item is listed twice';
    found.push(f);
  }
  const selling = new Set(found.map((f) => f.item));
  let price = 0;
  for (const { item } of found) {
    if (item.grid?.items.some((g) => !selling.has(g.item)))
      return `empty the ${itemDef(items, item.item).name.toLowerCase()} first`;
    const p = sellPrice(items, item);
    if (p <= 0) return `no vendor wants the ${itemDef(items, item.item).name.toLowerCase()}`;
    price += p;
  }
  if (profile.money + price > PROFILE.maxMoney) return 'you have as much money as there can be';
  for (const f of found) f.take();
  profile.money += price;
  settleHand(profile.gear);
  return null;
}

/** What a list of items sells for, in all. */
export function sellTotal(items: ItemDb, list: readonly Item[]): number {
  return list.reduce((n, item) => n + sellPrice(items, item), 0);
}

/**
 * Takes the money (cash) out of gear, from its grids (vault included), and returns how
 * much it was worth: what a raid brought out goes into the balance (session 13b).
 */
export function depositMoney(items: ItemDb, gear: Gear): number {
  let total = 0;
  const grids = [gear.pockets, gear.vault, gear.rig?.grid, gear.backpack?.grid];
  for (const grid of grids) {
    if (!grid) continue;
    for (let i = grid.items.length - 1; i >= 0; i--) {
      const it = grid.items[i]!.item;
      if (!isMoney(items, it.item)) continue;
      total += sellPrice(items, it);
      removeAt(grid, i);
    }
  }
  return total;
}

/** Money from a raid: deposits it into the profile, up to the limit. Returns how much. */
export function depositInto(profile: Profile, items: ItemDb): number {
  const n = depositMoney(items, profile.gear);
  profile.money = Math.min(PROFILE.maxMoney, profile.money + n);
  return n;
}
