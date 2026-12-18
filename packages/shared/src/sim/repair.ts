import { armorStatsOf, itemDef, repairKindOf, type ItemDb } from '../content/items';
import type { Item } from '../inventory/grid';

/*
 * Armor repair kits (session 13b, ID-13). A kit holds points of durability, spent across
 * repairs. Between raids a repair is done at once in the stash; in a raid it takes the
 * kit's use time, like a med (a 'repair' inventory action starts it, see looting.ts).
 *
 * A kit mends one kind (features/item-details/repair-kits.md): a vest kit body armor and
 * armored rigs, a helmet kit helmets and visors, a helmet's fitted visor too.
 *
 * Repairs wear down the most a piece can have, as in Delta Force (the user's call,
 * 2026-11-06), and how much depends on the kit alone (ID-13): of the durability x it
 * mends, x × efficiency is added and x × (1 − efficiency) comes off the piece's max. What
 * is added is what the kit spends. A full repair leaves it at its new, lower max. The max
 * is Item.max, left out while it's still the def's durability.
 */

export const REPAIR = {
  /** A standard kit's efficiency: the share of each repair that stays. */
  efficiency: 0.9,
} as const;

/** The most durability an armor piece can have now: its def's, less what repairs took. */
export function maxDurability(items: ItemDb, armor: Item): number {
  return armor.max ?? armorStatsOf(items, armor.item).durability;
}

/** Whether a kit is the kind that mends this piece (a vest kit body armor, ...). */
export function kitMends(items: ItemDb, kit: Item, piece: Item): boolean {
  const k = itemDef(items, kit.item);
  return k.type === 'repair' && k.repairs === repairKindOf(itemDef(items, piece.item));
}

/** The piece a repair names: the item, or the visor fitted to it (a helmet's). */
export function repairPiece(item: Item | null | undefined, fitted?: boolean): Item | null {
  if (!item) return null;
  return fitted ? (item.fitted ?? null) : item;
}

/**
 * How much a kit could restore to a piece now: 0 if it's the wrong kind of kit, or either
 * is used up or full.
 */
export function repairable(items: ItemDb, kit: Item, armor: Item): number {
  if (!kitMends(items, kit, armor)) return 0;
  const k = itemDef(items, kit.item);
  if (k.type !== 'repair') return 0;
  const missing = maxDurability(items, armor) - (armor.durability ?? 0);
  // Not for what's left over from rounding a full repair.
  if (missing < 1e-6) return 0;
  return Math.max(0, Math.min(kit.left ?? 0, missing * k.efficiency));
}

/**
 * Spends a kit's points on a piece, up to its new max (see above), which goes down by
 * what it costs. Returns the points spent (0 if nothing changed). The caller removes a kit
 * left with none.
 */
export function repairArmor(items: ItemDb, kit: Item, armor: Item): number {
  const n = repairable(items, kit, armor);
  if (n <= 0) return 0;
  const k = itemDef(items, kit.item);
  const efficiency = k.type === 'repair' ? k.efficiency : 1;
  // The durability that was missing that this mends: what's added, plus what's lost.
  const mended = n / efficiency;
  armor.max = maxDurability(items, armor) - mended * (1 - efficiency);
  armor.durability = (armor.durability ?? 0) + n;
  kit.left = (kit.left ?? 0) - n;
  return n;
}

/** Whether a kit has been spent and should go. */
export const kitUsedUp = (kit: Item): boolean => (kit.left ?? 0) <= 1e-9;
