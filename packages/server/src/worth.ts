import {
  GEAR_SLOTS,
  sellPrice,
  type Gear,
  type Grid,
  type Item,
  type ItemDb,
  type Profile,
} from '@mes/shared';

/*
 * What items are worth, at what a vendor pays, as the stash screen counts it: for the admin
 * board, and for the value a raid takes in and brings out (raids.worth_in, worth_out).
 */

/** What a vendor would pay for items and everything in them. `found` counts only found-in-raid items. */
export function itemsWorth(
  items: ItemDb,
  list: readonly (Item | null | undefined)[],
  found = false,
): number {
  let n = 0;
  for (const item of list) {
    if (!item) continue;
    if (items.has(item.item) && (!found || item.found)) n += sellPrice(items, item);
    n += itemsWorth(items, item.grid?.items.map((g) => g.item) ?? [], found);
  }
  return n;
}

export const inGrid = (g: Grid | null | undefined): Item[] => g?.items.map((i) => i.item) ?? [];

/** What's worn and carried, the knife aside (it's never lost). */
export function gearWorth(items: ItemDb, g: Gear, found = false): number {
  return itemsWorth(
    items,
    [
      ...GEAR_SLOTS.filter((s) => s !== 'knife').map((s) => g[s]),
      ...inGrid(g.pockets),
      ...inGrid(g.vault),
    ],
    found,
  );
}

/** Every item in a profile, those in bags and guns' fitted parts too: each with its count. */
export function* everyItem(p: Profile): Generator<Item> {
  function* walk(item: Item | null | undefined): Generator<Item> {
    if (!item) return;
    yield item;
    for (const g of item.grid?.items ?? []) yield* walk(g.item);
    // A gun's fitted parts are ids: each one of them.
    for (const a of Object.values(item.attachments ?? {})) if (a) yield { item: a, count: 1 };
  }
  const grids: (Grid | null | undefined)[] = [...p.stash, p.gear.pockets, p.gear.vault];
  for (const s of GEAR_SLOTS) yield* walk(p.gear[s]);
  for (const q of p.gear.quest ?? []) yield* walk(q);
  for (const g of grids) for (const x of g?.items ?? []) yield* walk(x.item);
}

/** How many of each item a profile has. */
export function itemCounts(p: Profile): Map<string, number> {
  const out = new Map<string, number>();
  for (const i of everyItem(p)) out.set(i.item, (out.get(i.item) ?? 0) + i.count);
  return out;
}
