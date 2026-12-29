import {
  GEAR_SLOTS,
  foundCount,
  foundParts,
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
    const count = found ? foundCount(item) : item.count;
    if (items.has(item.item) && count) n += sellPrice(items, { ...item, count });
    n += itemsWorth(items, item.grid?.items.map((g) => g.item) ?? [], found);
  }
  return n;
}

export const inGrid = (g: Grid | null | undefined): Item[] => g?.items.map((i) => i.item) ?? [];

/** What's worn and carried. */
export function gearWorth(items: ItemDb, g: Gear, found = false): number {
  return itemsWorth(
    items,
    [...GEAR_SLOTS.map((s) => g[s]), ...inGrid(g.pockets), ...inGrid(g.vault)],
    found,
  );
}

/**
 * What a profile is worth now, for the money board: the balance, plus everything it owns
 * (stash, gear and quest pouch too) at what a vendor pays. Not what's listed on
 * the market: that's escrowed until it sells or comes back.
 */
export function profileWorth(items: ItemDb, p: Profile): number {
  return (
    p.money +
    itemsWorth(items, [
      ...GEAR_SLOTS.map((s) => p.gear[s]),
      ...(p.gear.quest ?? []),
      ...inGrid(p.gear.pockets),
      ...inGrid(p.gear.vault),
      ...p.stash.flatMap(inGrid),
    ])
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

/** Every item in a list and inside it (bags' contents), each once. */
function allItems(list: readonly (Item | null | undefined)[], out: Item[] = []): Item[] {
  for (const item of list) {
    if (!item) continue;
    out.push(item);
    allItems(inGrid(item.grid), out);
  }
  return out;
}

/** Every item worn and carried, and what's inside them. */
const gearAll = (g: Gear): Item[] =>
  allItems([...GEAR_SLOTS.map((s) => g[s]), ...inGrid(g.pockets), ...inGrid(g.vault)]);

/**
 * What a raid brought out new and found in raid (raids.gained, the profile page's value),
 * at what a vendor pays: found items in `out` beyond the found items of each kind that went
 * in (`before`, the gear as it went in), counted as limitFoundTo counts them. A found item
 * taken back in comes out found again, so the gear's found worth alone would count it twice.
 */
export function gainedWorth(items: ItemDb, out: Gear, before: Gear): number {
  const budget = new Map<string, number>();
  for (const item of gearAll(before)) {
    const n = foundCount(item);
    if (n) budget.set(item.item, (budget.get(item.item) ?? 0) + n);
    // A found part that went in on a gun may come out loose.
    for (const id of foundParts(item)) budget.set(id, (budget.get(id) ?? 0) + 1);
  }
  let n = 0;
  for (const item of gearAll(out)) {
    const found = foundCount(item);
    if (!found || !items.has(item.item)) continue;
    const left = budget.get(item.item) ?? 0;
    const used = Math.min(left, found);
    budget.set(item.item, left - used);
    if (used < found) n += Math.round((sellPrice(items, item) * (found - used)) / item.count);
  }
  return n;
}
