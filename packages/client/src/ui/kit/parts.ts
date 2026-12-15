import { formatMoney } from '../money';

/*
 * The kit's logic that needs no DOM, so tests can reach it: how money splits around its
 * `$`, and which edges of a sideways-scrolling row have more to show.
 */

/** formatMoney's text in three parts, so the `$` can be drawn muted: `−`, `$`, `12,500`. */
export function moneyParts(amount: number, compact = false): { sign: string; digits: string } {
  const text = formatMoney(amount, { compact });
  const at = text.indexOf('$');
  return { sign: text.slice(0, at), digits: text.slice(at + 1) };
}

/** Whether a row scrolled to `left` hides more on each side (a pixel of slack for rounding). */
export function overflowEdges(
  left: number,
  width: number,
  scrollWidth: number,
): { start: boolean; end: boolean } {
  return { start: left > 1, end: left + width < scrollWidth - 1 };
}

/*
 * The inventory tile's text (docs/ui.md, Item tile): the name top-left and the count
 * bottom-right in corners that never overlap. Sizes in CSS pixels, as styles/kit.css draws
 * them: --fs-tag, --fs-tag-tight and --fs-meta, each on a line 1px taller than the text.
 */
export const TILE_TAG = 10;
export const TILE_TIGHT = 8;
export const TILE_BIG = 12;
/** A cell narrower than this makes a one-wide tile's labels tight (a phone's cells). */
export const TILE_TIGHT_BELOW = 36;
/** Above the name and below the count, inside the tile's 1px border. */
const TILE_TOP = 1;
const TILE_BOTTOM = 0;

export interface TileText {
  /** The labels' size in pixels: tag, or tight on a one-wide tile of small cells. */
  size: number;
  countSize: number;
  /** Whole lines of name (a caliber under it counts as one) that fit above the count. */
  lines: number;
  /**
   * Pixels the name keeps clear on its right when even one line can't clear the count
   * (a one-high tile of the smallest cells): it's cut short beside the count instead.
   */
  clear: number;
}

/** Roughly how wide a count is: tabular digits and "/" run near 0.6em in the system font. */
export function countWidth(text: string, size: number): number {
  return Math.ceil(text.length * size * 0.6);
}

/**
 * How a tile `w`×`h` cells of `cell` pixels lays out its name over its count. `big` is a
 * gun's rounds, larger where the tile has room (two cells each way).
 */
export function tileText(o: {
  w: number;
  h: number;
  cell: number;
  count?: string | undefined;
  big?: boolean | undefined;
}): TileText {
  const size = o.w === 1 && o.cell < TILE_TIGHT_BELOW ? TILE_TIGHT : TILE_TAG;
  const countSize = o.big && o.w >= 2 && o.h >= 2 ? TILE_BIG : size;
  const inner = o.h * o.cell - 2;
  const below = o.count ? countSize + 1 : 0;
  const fit = Math.floor((inner - TILE_TOP - TILE_BOTTOM - below) / (size + 1));
  if (fit >= 1) return { size, countSize, lines: fit, clear: 0 };
  return { size, countSize, lines: 1, clear: countWidth(o.count ?? '', countSize) + 4 };
}
