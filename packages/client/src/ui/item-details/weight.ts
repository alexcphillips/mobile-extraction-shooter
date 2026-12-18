import { itemWeight, type Item, type ItemDb } from '@mes/shared';

/** Kg to three significant figures: "0.012 kg", "2.6 kg", "18.4 kg". */
export function kgText(kg: number): string {
  return `${Number(kg.toPrecision(3))} kg`;
}

/**
 * An item's weight (BW-3) with what's on and in it: a stack's per one, and a gun's,
 * bag's or carrier's bare weight when its parts or contents add to it.
 */
export function weightText(items: ItemDb, item: Item, each: number): string {
  const total = itemWeight(items, item);
  if (item.count > 1) return `${kgText(total)} (${kgText(each)} each)`;
  if (total - each > 1e-6) return `${kgText(total)} (${kgText(each)} bare)`;
  return kgText(total);
}
