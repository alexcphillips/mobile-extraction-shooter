import { itemDef, itemSize, stackSize, type ItemDb } from '../content/items';
import {
  canHold,
  itemHeight,
  itemWidth,
  type Cell,
  type Grid,
  type Item,
  type Section,
} from './grid';

/*
 * Making room for a double-tapped item (the user's call, 2026-12-04): when an item has no
 * free spot but one section (a rig pouch, a backpack pocket, or the whole grid if it has
 * none) has the free cells for it, only split up, the items in that section shift to fit
 * it. Nothing ever spans sections, so two 1×1 pocket slots never take a 2×1 item, and
 * nothing outside the one section moves. It moves as few items as it can: first only the
 * items in the way, then, failing that, the whole section repacked (each item tried where
 * it already is first). It is not a sort: it runs only when nothing fits otherwise.
 */

/** Tries per section for the repack, so a big, hopeless backpack can't stall a tap. */
const BUDGET = 20000;

interface Piece {
  index: number;
  w: number;
  h: number;
  x: number;
  y: number;
  rotated: boolean;
}

/** A section's cells, which are taken (locked ones always). Coordinates are the grid's. */
class Cells {
  private readonly taken: Uint8Array;
  constructor(
    readonly s: Section,
    locked: readonly Cell[] = [],
  ) {
    this.taken = new Uint8Array(s.w * s.h);
    for (const c of locked)
      if (c.x >= s.x && c.y >= s.y && c.x < s.x + s.w && c.y < s.y + s.h)
        this.set(c.x, c.y, 1, 1, 1);
  }
  free(x: number, y: number, w: number, h: number): boolean {
    const s = this.s;
    if (x < s.x || y < s.y || x + w > s.x + s.w || y + h > s.y + s.h) return false;
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) if (this.taken[(j - s.y) * s.w + (i - s.x)]) return false;
    return true;
  }
  set(x: number, y: number, w: number, h: number, v: 0 | 1): void {
    const s = this.s;
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) this.taken[(j - s.y) * s.w + (i - s.x)] = v;
  }
}

/** Where a piece ends up: x, y and rotated, by its index in the grid. */
type Moves = Map<number, { x: number; y: number; rotated: boolean }>;

/** Spots to try for a piece: where it is first, then row by row, unrotated before rotated. */
function* spotsFor(s: Section, p: Piece): Generator<[number, number, boolean]> {
  yield [p.x, p.y, p.rotated];
  const rots = p.w === p.h ? [p.rotated] : [p.rotated, !p.rotated];
  for (const r of rots) {
    const w = r === p.rotated ? p.w : p.h;
    const h = r === p.rotated ? p.h : p.w;
    for (let y = s.y; y + h <= s.y + s.h; y++)
      for (let x = s.x; x + w <= s.x + s.w; x++)
        if (!(x === p.x && y === p.y && r === p.rotated)) yield [x, y, r];
  }
}

/** Packs pieces into what's free of cells, by backtracking. Fills moves; false if they don't fit. */
function pack(
  cells: Cells,
  pieces: Piece[],
  i: number,
  moves: Moves,
  budget: { n: number },
): boolean {
  if (i === pieces.length) return true;
  const p = pieces[i]!;
  for (const [x, y, r] of spotsFor(cells.s, p)) {
    if (--budget.n < 0) return false;
    const w = r === p.rotated ? p.w : p.h;
    const h = r === p.rotated ? p.h : p.w;
    if (!cells.free(x, y, w, h)) continue;
    cells.set(x, y, w, h, 1);
    moves.set(p.index, { x, y, rotated: r });
    if (pack(cells, pieces, i + 1, moves, budget)) return true;
    moves.delete(p.index);
    cells.set(x, y, w, h, 0);
  }
  return false;
}

const overlaps = (p: Piece, x: number, y: number, w: number, h: number): boolean =>
  x < p.x + p.w && p.x < x + w && y < p.y + p.h && p.y < y + h;

/** Whether a piece lies wholly in a section. */
const within = (s: Section, p: Piece): boolean =>
  p.x >= s.x && p.y >= s.y && p.x + p.w <= s.x + s.w && p.y + p.h <= s.y + s.h;

/**
 * Puts the whole item in one spot of the grid by shifting items within one section, if
 * that's the only way it fits. Call it only once a plain auto-place has failed. Returns
 * whether it went in (the item object itself, as addItem does).
 */
export function placeByShifting(items: ItemDb, grid: Grid, item: Item): boolean {
  if (item.count <= 0 || !canHold(items, grid, item)) return false;
  if (item.count > stackSize(itemDef(items, item.item))) return false;
  const [iw, ih] = itemSize(items, item);
  const pieces: Piece[] = grid.items.map((g, index) => ({
    index,
    w: itemWidth(items, g.item, g.rotated),
    h: itemHeight(items, g.item, g.rotated),
    x: g.x,
    y: g.y,
    rotated: g.rotated,
  }));
  const sections = grid.sections ?? [{ x: 0, y: 0, w: grid.w, h: grid.h }];
  for (const s of sections) {
    const members = pieces.filter((p) => within(s, p));
    const used = members.reduce((a, p) => a + p.w * p.h, 0);
    const locked = (grid.locked ?? []).filter(
      (c) => c.x >= s.x && c.y >= s.y && c.x < s.x + s.w && c.y < s.y + s.h,
    );
    if (s.w * s.h - locked.length - used < iw * ih) continue;
    const moves = makeRoom(s, members, iw, ih, locked);
    if (!moves) continue;
    const spot = moves.get(-1)!;
    moves.delete(-1);
    for (const [index, m] of moves) Object.assign(grid.items[index]!, m);
    grid.items.push({ ...spot, item });
    return true;
  }
  return false;
}

/**
 * Where a new iw × ih item (index -1 in the result) and the section's items go so all fit,
 * moving as few as it can; null if they can't.
 */
function makeRoom(
  s: Section,
  members: Piece[],
  iw: number,
  ih: number,
  locked: readonly Cell[],
): Moves | null {
  const spots: { x: number; y: number; rotated: boolean; w: number; h: number; hit: Piece[] }[] =
    [];
  for (const rotated of iw === ih ? [false] : [false, true]) {
    const w = rotated ? ih : iw;
    const h = rotated ? iw : ih;
    for (let y = s.y; y + h <= s.y + s.h; y++)
      for (let x = s.x; x + w <= s.x + s.w; x++)
        if (!locked.some((c) => c.x >= x && c.y >= y && c.x < x + w && c.y < y + h))
          spots.push({ x, y, rotated, w, h, hit: members.filter((p) => overlaps(p, x, y, w, h)) });
  }
  // Fewest items in the way first; those alone move, the rest stay put.
  spots.sort((a, b) => a.hit.length - b.hit.length);
  const budget = { n: BUDGET };
  for (const spot of spots) {
    const cells = new Cells(s, locked);
    cells.set(spot.x, spot.y, spot.w, spot.h, 1);
    for (const p of members) if (!spot.hit.includes(p)) cells.set(p.x, p.y, p.w, p.h, 1);
    const moving = [...spot.hit].sort((a, b) => b.w * b.h - a.w * a.h);
    const moves: Moves = new Map();
    if (pack(cells, moving, 0, moves, budget)) {
      moves.set(-1, { x: spot.x, y: spot.y, rotated: spot.rotated });
      return moves;
    }
  }
  // Repack the section: the new item at each spot in turn, every item tried where it is first.
  const all = [...members].sort((a, b) => b.w * b.h - a.w * a.h);
  for (const spot of spots) {
    if (budget.n < 0) break;
    const cells = new Cells(s, locked);
    cells.set(spot.x, spot.y, spot.w, spot.h, 1);
    const moves: Moves = new Map();
    if (pack(cells, all, 0, moves, budget)) {
      for (const p of members) {
        const m = moves.get(p.index)!;
        if (m.x === p.x && m.y === p.y && m.rotated === p.rotated) moves.delete(p.index);
      }
      moves.set(-1, { x: spot.x, y: spot.y, rotated: spot.rotated });
      return moves;
    }
  }
  return null;
}
