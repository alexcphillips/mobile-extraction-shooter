import { itemDef, itemSize, stackSize, type AttachmentSlot, type ItemDb } from '../content/items';

/**
 * One item, or a stack of one kind, wherever it is: in a grid, in a gear slot or on a gun.
 * Plain JSON-safe data. Which optional fields it has depends on its type; the sim's
 * narrower types (WeaponState, ArmorState, ContainerState) are Items with them required.
 */
export interface Item {
  /** The item definition's id. */
  item: string;
  /** How many: 1 unless the item stacks. */
  count: number;
  /** Armor: durability left. */
  durability?: number;
  /** Armor: the most durability it can have, once repairs have worn it (sim/repair.ts). */
  max?: number;
  /** Meds: uses left, or HP left in a heal's pool. Repair kits: points left. Keys: uses left. */
  left?: number;
  /** Guns: rounds loaded. */
  mag?: number;
  /**
   * Guns: the round in it, or with none in it the one its next reload keeps to; a round of
   * its caliber. Always set while it holds rounds; left out, it was never loaded.
   */
  loaded?: string;
  /** Guns: the attachment in each slot, or null. */
  attachments?: Record<AttachmentSlot, string | null>;
  /** Guns: the stock is folded (WF-1): none of its mods, and its folded length. */
  folded?: true;
  /** Guns: its lasers are switched off: no beam, and none of their mods. Left out, on. */
  laserOff?: true;
  /** Guns: its flashlight is switched on. Left out, off. */
  lightOn?: true;
  /**
   * Guns: which of its sights it's aimed with, an index into sightsOf (a scope's red dot
   * on top is 1); left out, the first. Cleared when the optic comes off or is swapped.
   */
  sight?: number;
  /** Helmets (GZ-5): the night vision goggles fitted, with their own state. */
  fitted?: Item;
  /** Rigs and backpacks: what's in them. */
  grid?: Grid;
  /** Found in a raid and brought out: what some quests want. Only ever on stored items. */
  found?: true;
  /** In a raid: you took it in without found (markBrought). Unmarked, it's from the raid. */
  brought?: true;
  /**
   * In a raid: you took it in found (markBrought). It comes out found again, but it isn't
   * new: the raid's gains leave it out (2026-11-11).
   */
  refound?: true;
  /**
   * Stacks where only some carry a mark: how many of the count carry each (found when
   * stored; brought and refound in a raid). The flags above are for a stack all alike, and
   * the two are never on one item. Read them with marked, change them with setMarks.
   */
  marks?: StackMarks;
  /**
   * Guns: the same marks for what's fitted, by slot, kept for when a part comes off.
   * Stored: found, or none. In a raid: brought or refound; unmarked, it's from the raid.
   */
  partMarks?: Partial<Record<AttachmentSlot, PartMark>>;
}

/** A fitted part's mark (Item.partMarks), named as the item's own are. */
export type PartMark = 'found' | 'brought' | 'refound';

/** How many of a stack carry each mark (Item.marks); the rest carry none. */
export type StackMarks = Partial<Record<PartMark, number>>;

/** A part of a stack by its mark; plain is unmarked. */
type StackPart = PartMark | 'plain';

/**
 * What goes first when some of a stack is used, split off or sold: what's worth least to
 * keep. Unmarked is a bought item in the stash but a new find in a raid; the marks tell
 * which, as found is only ever on stored items and the other two only in a raid.
 */
const TAKE_ORDER: readonly StackPart[] = ['brought', 'refound', 'plain', 'found'];
const FOUND_FIRST: readonly StackPart[] = ['found', 'brought', 'refound', 'plain'];

/** How many of an item carry a mark, or none (plain): all, some or 0 of its count. */
export function marked(item: Item, part: StackPart): number {
  if (part !== 'plain') return item[part] ? item.count : (item.marks?.[part] ?? 0);
  return item.count - marked(item, 'found') - marked(item, 'brought') - marked(item, 'refound');
}

/** How many of a stored item were found in raid. */
export function foundCount(item: Item): number {
  return marked(item, 'found');
}

/** How many of an item in a raid are new from it: neither brought in nor found before. */
export function newCount(item: Item): number {
  return marked(item, 'plain') + marked(item, 'found');
}

/**
 * Sets an item's marks from how many carry each: the item's own flag when all do, counts
 * (Item.marks) when only some do, so a stack has one way to be written.
 */
export function setMarks(item: Item, marks: StackMarks): void {
  delete item.found;
  delete item.brought;
  delete item.refound;
  delete item.marks;
  const some: StackMarks = {};
  for (const mark of ['found', 'brought', 'refound'] as const) {
    const n = marks[mark] ?? 0;
    if (n <= 0) continue;
    if (n >= item.count) {
      item[mark] = true;
      return;
    }
    some[mark] = n;
    item.marks = some;
  }
}

/** Every mark's count on an item. */
export function marksOf(item: Item): Record<PartMark, number> {
  return {
    found: marked(item, 'found'),
    brought: marked(item, 'brought'),
    refound: marked(item, 'refound'),
  };
}

/**
 * Takes n off a stack in place, in TAKE_ORDER (or what's found first), and returns the
 * marks that went. The caller removes a stack left with none. Every change to a stack's
 * count goes through here, splitOff or joinStack, or its marks stop adding up.
 */
export function takeOff(item: Item, n: number, foundFirst = false): StackMarks {
  const left = marksOf(item);
  const gone: StackMarks = {};
  let need = n;
  for (const part of foundFirst ? FOUND_FIRST : TAKE_ORDER) {
    const k = Math.min(need, part === 'plain' ? marked(item, 'plain') : left[part]);
    if (k <= 0) continue;
    need -= k;
    if (part === 'plain') continue;
    left[part] -= k;
    gone[part] = k;
  }
  item.count -= n;
  setMarks(item, left);
  return gone;
}

/** Takes n off a stack as a new stack, with the marks they carry (see takeOff). */
export function splitOff(item: Item, n: number, foundFirst = false): Item {
  const out: Item = { item: item.item, count: n };
  setMarks(out, takeOff(item, n, foundFirst));
  return out;
}

/** Moves n of one stack onto another of the same item, with the marks they carry. */
export function joinStack(to: Item, from: Item, n: number): void {
  const had = marksOf(to);
  const gone = takeOff(from, n);
  to.count += n;
  for (const mark of ['found', 'brought', 'refound'] as const) had[mark] += gone[mark] ?? 0;
  setMarks(to, had);
}

/** An item in a grid, at its top-left cell. Rotated swaps its width and height. */
export interface GridItem {
  x: number;
  y: number;
  rotated: boolean;
  item: Item;
}

/**
 * A grid of cells that items sit in by size: pockets, a rig, a backpack, the vault, the
 * stash, or a loot container. Any of them takes an empty rig or backpack, rolled up,
 * and none a full one (ID-8; canHold).
 */
export interface Grid {
  w: number;
  h: number;
  /**
   * Set on the stash's pages and loot containers. No longer decides what goes in: since
   * ID-8 any grid takes an empty bag and none a full one (canHold). Kept as saved data.
   */
  containers: boolean;
  /** Set on a backpack's grid (createItem, settleBags). No longer decides anything (ID-8); kept as saved data. */
  bags?: true;
  /**
   * Its sections (2026-11-06), from a rig's or backpack's def: every item lies wholly in
   * one. Left out, the whole grid is one.
   */
  sections?: Section[];
  /**
   * A category stash page (H4, from Stash): it holds only that category's kinds of item
   * (PAGE_CATEGORIES). Left out, anything.
   */
  only?: PageCategory;
  /**
   * Cells that take nothing: the vault's not yet bought (the Secure locker grows it a
   * cell a level, hangar.md). Left out, none.
   */
  locked?: Cell[];
  items: GridItem[];
}

/** A cell of a grid. */
export interface Cell {
  x: number;
  y: number;
}

/** A part of a grid that no item reaches out of: a rig's pouch, a backpack's pocket. */
export interface Section {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function createGrid(
  w: number,
  h: number,
  containers = false,
  sections?: readonly Section[],
): Grid {
  const grid: Grid = { w, h, containers, items: [] };
  if (sections) grid.sections = sections.map((s) => ({ ...s }));
  return grid;
}

/**
 * Whether a w × h area at (x, y) is inside the grid, clear of its locked cells and, if it
 * has sections, in one of them.
 */
export function inGrid(grid: Grid, x: number, y: number, w: number, h: number): boolean {
  if (x < 0 || y < 0 || x + w > grid.w || y + h > grid.h) return false;
  if (grid.locked?.some((c) => c.x >= x && c.y >= y && c.x < x + w && c.y < y + h)) return false;
  const sections = grid.sections;
  if (!sections) return true;
  for (const s of sections) {
    if (x >= s.x && y >= s.y && x + w <= s.x + s.w && y + h <= s.y + s.h) return true;
  }
  return false;
}

/** Whether a grid's locked cells are these, in any order. */
export function sameLocked(grid: Grid, locked: readonly Cell[] | undefined): boolean {
  const a = grid.locked ?? [];
  const b = locked ?? [];
  return a.length === b.length && b.every((c) => a.some((o) => o.x === c.x && o.y === c.y));
}

/** Whether two grids are the same shape: size, sections and locked cells. */
export function sameShape(
  grid: Grid,
  w: number,
  h: number,
  sections: readonly Section[] | undefined,
  locked?: readonly Cell[],
): boolean {
  const a = grid.sections;
  if (grid.w !== w || grid.h !== h || (a?.length ?? 0) !== (sections?.length ?? 0)) return false;
  if (!sameLocked(grid, locked)) return false;
  return (sections ?? []).every((s, i) => {
    const o = a![i]!;
    return o.x === s.x && o.y === s.y && o.w === s.w && o.h === s.h;
  });
}

/** An item's width in a grid, rotated or not (a gun's follows its stock: itemSize). */
export function itemWidth(items: ItemDb, item: Item, rotated: boolean): number {
  const [w, h] = itemSize(items, item);
  return rotated ? h : w;
}

export function itemHeight(items: ItemDb, item: Item, rotated: boolean): number {
  const [w, h] = itemSize(items, item);
  return rotated ? w : h;
}

/**
 * The categories of stash page Stash unlocks (H4; hangar.md → Stash), and the kinds
 * of item each holds: the same kinds as the stash's category chips.
 */
export const PAGE_CATEGORIES = {
  guns: ['weapon', 'attachment'],
  ammo: ['ammo', 'grenade'],
  meds: ['med', 'repair'],
} as const satisfies Record<string, readonly string[]>;
export type PageCategory = keyof typeof PAGE_CATEGORIES;

/** Whether an item is of a category page's kinds. */
export function inCategory(items: ItemDb, category: PageCategory, item: Item): boolean {
  return (PAGE_CATEGORIES[category] as readonly string[]).includes(itemDef(items, item.item).type);
}

/**
 * Whether a grid may hold an item at all, wherever it goes: rigs and backpacks only in
 * grids with containers or bags set, and never in their own grid or one inside it; on a
 * category page, only its kinds.
 */
export function canHold(items: ItemDb, grid: Grid, item: Item): boolean {
  if (grid.only && !inCategory(items, grid.only, item)) return false;
  const def = itemDef(items, item.item);
  if (def.type !== 'container') return true;
  // A bag in a grid is rolled up and empty (ID-8; bags-and-rigs.md → Storage): any grid
  // takes an empty one, none a full one. A full one is emptied first (looting.ts, bagIn).
  return !item.grid?.items.length && !holdsGrid(item, grid);
}

/** Whether grid is item's own grid or lies anywhere inside it: a bag can't go in itself. */
export function holdsGrid(item: Item, grid: Grid): boolean {
  const own = item.grid;
  if (!own) return false;
  if (own === grid) return true;
  for (const g of own.items) if (holdsGrid(g.item, grid)) return true;
  return false;
}

/**
 * Whether a w × h area at (x, y) is inside the grid (and one of its sections) and clear of
 * every item but the one at index ignore.
 */
export function isFree(
  items: ItemDb,
  grid: Grid,
  x: number,
  y: number,
  w: number,
  h: number,
  ignore = -1,
): boolean {
  if (!inGrid(grid, x, y, w, h)) return false;
  for (let i = 0; i < grid.items.length; i++) {
    if (i === ignore) continue;
    const o = grid.items[i]!;
    const ow = itemWidth(items, o.item, o.rotated);
    const oh = itemHeight(items, o.item, o.rotated);
    if (x < o.x + ow && o.x < x + w && y < o.y + oh && o.y < y + h) return false;
  }
  return true;
}

/** The index of the item covering cell (x, y), or -1. */
export function itemAt(items: ItemDb, grid: Grid, x: number, y: number): number {
  for (let i = 0; i < grid.items.length; i++) {
    const o = grid.items[i]!;
    const ow = itemWidth(items, o.item, o.rotated);
    const oh = itemHeight(items, o.item, o.rotated);
    if (x >= o.x && x < o.x + ow && y >= o.y && y < o.y + oh) return i;
  }
  return -1;
}

/** Where an item goes when auto-placed. */
export interface Spot {
  x: number;
  y: number;
  rotated: boolean;
}

/**
 * The first free spot for an item, row by row from the top left; unrotated anywhere comes
 * before rotated. Null if there's none.
 */
export function findSpot(items: ItemDb, grid: Grid, item: Item, ignore = -1): Spot | null {
  const [w, h] = itemSize(items, item);
  for (const rotated of w === h ? [false] : [false, true]) {
    const sw = rotated ? h : w;
    const sh = rotated ? w : h;
    for (let y = 0; y + sh <= grid.h; y++) {
      for (let x = 0; x + sw <= grid.w; x++) {
        if (isFree(items, grid, x, y, sw, sh, ignore)) return { x, y, rotated };
      }
    }
  }
  return null;
}

/** Puts an item at a spot if the grid may hold it there. */
export function placeAt(
  items: ItemDb,
  grid: Grid,
  item: Item,
  x: number,
  y: number,
  rotated: boolean,
): boolean {
  if (!canHold(items, grid, item)) return false;
  const w = itemWidth(items, item, rotated);
  const h = itemHeight(items, item, rotated);
  if (!isFree(items, grid, x, y, w, h)) return false;
  grid.items.push({ x, y, rotated, item });
  return true;
}

/**
 * Auto-placement: tops up stacks of the same item already there, then puts the rest in
 * the first free spots, a full stack per spot. What fits leaves item.count; returns how
 * many didn't fit (and are still in item). When the whole item fits as it is, the object
 * itself goes in the grid.
 */
export function addItem(items: ItemDb, grid: Grid, item: Item): number {
  if (item.count <= 0 || !canHold(items, grid, item)) return item.count;
  const max = stackSize(itemDef(items, item.item));
  if (max > 1) {
    for (const g of grid.items) {
      if (g.item.item !== item.item || g.item.count >= max) continue;
      const n = Math.min(max - g.item.count, item.count);
      joinStack(g.item, item, n);
      if (item.count === 0) return 0;
    }
  }
  while (item.count > 0) {
    const spot = findSpot(items, grid, item);
    if (!spot) break;
    if (item.count <= max) {
      grid.items.push({ ...spot, item });
      return 0;
    }
    grid.items.push({ ...spot, item: splitOff(item, max) });
  }
  return item.count;
}

/** Takes the item at an index out of the grid. */
export function removeAt(grid: Grid, index: number): Item {
  const [g] = grid.items.splice(index, 1);
  if (!g) throw new Error(`no item at index ${index}`);
  return g.item;
}

/** Where an item under a dropped one goes in a swap: its index in the grid dropped on. */
interface SwapSpot {
  index: number;
  x: number;
  y: number;
  rotated: boolean;
}

/**
 * Dropping the item at fromIndex in from onto other items at (x, y) in to swaps them (the
 * user's call, 2026-10-30): every item under it goes back where the dropped one came from,
 * keeping its place relative to the drop, so two 1×1s under a 1×2 fill the cells the 1×2
 * left. One that doesn't fit there is turned there, or else put anywhere inside the cells
 * the dropped one left, either way round (2026-10-30: an upright 1×2 under a flat 2×1
 * turns into its place); bigger ones are fitted first. All of them must fit (and be
 * allowed in that grid, `back` included), or it's null. Also null with nothing under it, or
 * off the grid.
 */
function swapSpots(
  items: ItemDb,
  from: Grid,
  fromIndex: number,
  to: Grid,
  x: number,
  y: number,
  rotated: boolean,
  back?: MayGoBack,
): SwapSpot[] | null {
  const g = from.items[fromIndex];
  if (!g) return null;
  const w = itemWidth(items, g.item, rotated);
  const h = itemHeight(items, g.item, rotated);
  if (!inGrid(to, x, y, w, h)) return null;
  const under: number[] = [];
  for (let i = 0; i < to.items.length; i++) {
    const o = to.items[i]!;
    if (o === g) continue;
    const ow = itemWidth(items, o.item, o.rotated);
    const oh = itemHeight(items, o.item, o.rotated);
    if (x < o.x + ow && o.x < x + w && y < o.y + oh && o.y < y + h) under.push(i);
  }
  if (!under.length) return null;
  // The grid they go back to, as it would be: without the dropped item and those moving,
  // and with the dropped item in its new place if that's the same grid.
  const moving = new Set(under.map((i) => to.items[i]!));
  const after: Grid = {
    ...from,
    items: from.items.filter((o) => o !== g && !(from === to && moving.has(o))),
  };
  if (from === to) after.items.push({ x, y, rotated, item: g.item });
  const spots: SwapSpot[] = [];
  const tryAt = (i: number, sx: number, sy: number, turned: boolean): boolean => {
    const o = to.items[i]!;
    const [iw, ih] = itemSize(items, o.item);
    const ow = turned ? ih : iw;
    const oh = turned ? iw : ih;
    if (!isFree(items, after, sx, sy, ow, oh)) return false;
    after.items.push({ ...o, x: sx, y: sy, rotated: turned });
    spots.push({ index: i, x: sx, y: sy, rotated: turned });
    return true;
  };
  // First each where it lands keeping its place, as it is.
  const left: number[] = [];
  for (const i of under) {
    const o = to.items[i]!;
    if (!canHold(items, from, o.item) || back?.(o.item) === false) return null;
    if (!tryAt(i, g.x + o.x - x, g.y + o.y - y, o.rotated)) left.push(i);
  }
  // Then the rest, biggest first: turned there, else anywhere in the cells left.
  const area = (i: number): number => {
    const [iw, ih] = itemSize(items, to.items[i]!.item);
    return iw * ih;
  };
  left.sort((a, b) => area(b) - area(a));
  const gw = itemWidth(items, g.item, g.rotated);
  const gh = itemHeight(items, g.item, g.rotated);
  for (const i of left) {
    const o = to.items[i]!;
    const [iw, ih] = itemSize(items, o.item);
    const turns = iw === ih ? [o.rotated] : [o.rotated, !o.rotated];
    let placed = iw !== ih && tryAt(i, g.x + o.x - x, g.y + o.y - y, !o.rotated);
    for (const turned of turns) {
      const ow = turned ? ih : iw;
      const oh = turned ? iw : ih;
      for (let sy = g.y; !placed && sy + oh <= g.y + gh; sy++) {
        for (let sx = g.x; !placed && sx + ow <= g.x + gw; sx++) placed = tryAt(i, sx, sy, turned);
      }
    }
    if (!placed) return null;
  }
  return spots;
}

/**
 * Whether an item under a dropped one may go where that came from, for a grid with a rule
 * canHold doesn't know (the vault's: looting.ts, backFrom).
 */
export type MayGoBack = (item: Item) => boolean;

/** Whether dropping the item at fromIndex in from at (x, y) in to would swap (see dropAt). */
export function canSwap(
  items: ItemDb,
  from: Grid,
  fromIndex: number,
  to: Grid,
  x: number,
  y: number,
  rotated: boolean,
  back?: MayGoBack,
): boolean {
  const g = from.items[fromIndex];
  return (
    !!g &&
    canHold(items, to, g.item) &&
    !!swapSpots(items, from, fromIndex, to, x, y, rotated, back)
  );
}

/**
 * Drag and drop: moves the item at fromIndex in from to (x, y) in to, which may be the
 * same grid (to move or rotate it there). Dropped on a stack of the same item, it tops
 * that stack up instead, and whatever doesn't fit stays where it was. Dropped on other
 * items, it swaps with them if they fit where it was and may go `back` (see swapSpots),
 * unless swap is false. Returns whether anything moved.
 */
export function dropAt(
  items: ItemDb,
  from: Grid,
  fromIndex: number,
  to: Grid,
  x: number,
  y: number,
  rotated: boolean,
  swap = true,
  back?: MayGoBack,
): boolean {
  const g = from.items[fromIndex];
  if (!g || !canHold(items, to, g.item)) return false;
  const under = itemAt(items, to, x, y);
  const target = to.items[under];
  const max = stackSize(itemDef(items, g.item.item));
  if (target && target !== g && max > 1 && target.item.item === g.item.item) {
    const n = Math.min(max - target.item.count, g.item.count);
    if (n <= 0) return false;
    joinStack(target.item, g.item, n);
    if (g.item.count === 0) removeAt(from, fromIndex);
    return true;
  }
  const w = itemWidth(items, g.item, rotated);
  const h = itemHeight(items, g.item, rotated);
  if (!isFree(items, to, x, y, w, h, from === to ? fromIndex : -1)) {
    const spots = swap ? swapSpots(items, from, fromIndex, to, x, y, rotated, back) : null;
    if (!spots) return false;
    const moved = spots.map((s) => ({ ...to.items[s.index]!, x: s.x, y: s.y, rotated: s.rotated }));
    const gone = new Set([g, ...spots.map((s) => to.items[s.index]!)]);
    for (const grid of [from, to]) {
      const keep = grid.items.filter((o) => !gone.has(o));
      grid.items.length = 0;
      grid.items.push(...keep);
    }
    to.items.push({ x, y, rotated, item: g.item });
    from.items.push(...moved);
    return true;
  }
  if (from === to) {
    g.x = x;
    g.y = y;
    g.rotated = rotated;
  } else {
    removeAt(from, fromIndex);
    to.items.push({ x, y, rotated, item: g.item });
  }
  return true;
}

/** Turns an item where it is, if it still fits there (never pushing others aside). A square item doesn't turn. */
export function rotateAt(items: ItemDb, grid: Grid, index: number): boolean {
  const g = grid.items[index];
  if (!g) return false;
  const [w, h] = itemSize(items, g.item);
  return w !== h && dropAt(items, grid, index, grid, g.x, g.y, !g.rotated, false);
}

/**
 * Double-tap: auto-places the item at fromIndex into another grid. A stack that only
 * partly fits leaves the rest behind. Returns whether anything moved.
 */
export function transfer(items: ItemDb, from: Grid, fromIndex: number, to: Grid): boolean {
  const g = from.items[fromIndex];
  if (!g || from === to) return false;
  const before = g.item.count;
  const left = addItem(items, to, g.item);
  if (left === 0) removeAt(from, fromIndex);
  return left < before;
}

/** How many of an item are in a grid, across its stacks. */
export function countOf(grid: Grid, id: string): number {
  let n = 0;
  for (const g of grid.items) if (g.item.item === id) n += g.item.count;
  return n;
}

/**
 * Takes up to n of the items matching `take` out of some grids, the last placed first, and
 * returns how many it took. In TAKE_ORDER over all of them, so a found one goes only once
 * nothing else is left; with onlyFound, found ones alone.
 */
export function takeStacks(
  grids: readonly Grid[],
  take: (item: Item) => boolean,
  n: number,
  onlyFound = false,
): number {
  let need = n;
  for (const part of onlyFound ? (['found'] as const) : TAKE_ORDER) {
    for (const grid of grids) {
      for (let i = grid.items.length - 1; i >= 0 && need > 0; i--) {
        const { item } = grid.items[i]!;
        if (!take(item)) continue;
        const k = Math.min(need, marked(item, part));
        if (k <= 0) continue;
        // Everything before this part in the order is gone from it already.
        takeOff(item, k, onlyFound);
        if (item.count === 0) grid.items.splice(i, 1);
        need -= k;
      }
    }
  }
  return n - need;
}

/** Takes up to n of an item from a grid's stacks (see takeStacks). Returns how many it took. */
export function takeFrom(grid: Grid, id: string, n: number): number {
  return takeStacks([grid], (item) => item.item === id, n);
}
