import { GEAR, POCKET_SECTIONS, PROFILE, sectionsOf, type ItemDb, type Section } from '@mes/shared';

/*
 * The inventory's columns (2026-11-06, the user's call, after Delta Force's warehouse):
 * your gear, what you carry, and the stash, body or container, side by side on a phone
 * too. Each column's width is fixed by the content, not by what's in it now: the middle
 * one is as wide as the biggest rig or backpack there is, so putting one on or taking it
 * off moves nothing, and the right one is a stash page wide. The cell size is the
 * largest that fits them all across the screen and about ten rows down it.
 */

/** A panel's border and its body's side padding (styles/inventory.css → .inv-panel, .inv-panel-body). */
export const PANEL_CHROME = 2 + 8 + 14;
/** Pixels between a grid's sections. */
export const SECTION_GAP = 6;
/** Pixels between a rig's or backpack's slot and its grid. */
export const HOLDER_GAP = 6;
/** Gear slots across: three two-cell columns (a primary, then the sidearm or knife), and the gaps between them. */
const GEAR_CELLS = 6;
const GEAR_GAP = 8;
/**
 * What isn't cells across the screen (the controller has already taken off a notch's safe
 * area): the page's 12 px each side, two panels' chrome, the 8 px gap between them, and a
 * few pixels for rounding. It had been a guessed 150, which left a phone's cells 4 px
 * smaller than they fit (UI-4).
 */
const OVERHEAD = 2 * 12 + 2 * PANEL_CHROME + 8 + 6;
const MIN_CELL = 24;
/** The stash's page tabs, down the right of its grid (UX-3): a tab and the gap before it. */
export const PAGE_TABS = 34;
/**
 * The stash's kinds of item, a column of icons down the left of its grid (2026-11-09, on a
 * phone too): the column and its gap (styles/stash.css → .stash-kinds).
 */
const STASH_CHIPS = 30 + 6;
const MAX_CELL = 44;
/**
 * On a PC, the gap between your gear and what you carry, both on the one Loadout card
 * (2026-11-09, the user's call: they had been two panels 48 px apart).
 */
export const LOADOUT_SPLIT = 40;
/**
 * Extra pixels across on a PC, against OVERHEAD's 8 px gap and panel per column: the
 * loadout's space from the left (styles/inventory.css, the same media query), the split inside its
 * card, less the panel the carried column no longer has.
 */
const PC_ROOM = 24 + (LOADOUT_SPLIT - 8) - PANEL_CHROME;
const PC = '(hover: hover) and (pointer: fine)';

export interface InventoryLayout {
  cell: number;
  /** Each column's content width in pixels: gear, what you carry, what's open. */
  gear: number;
  carried: number;
  loot: number;
  /**
   * Not on a PC (2026-11-09, the user's call): the loadout and what you carry are one
   * column, guns first, so `gear` is that column's width and `carried` isn't used.
   */
  merged: boolean;
}

/**
 * A grid's sections split into bands, top to bottom: sections whose rows overlap share a
 * band (a rig's pouches side by side; a backpack's main space, then the pockets under it).
 */
function bands(sections: readonly Section[]): Section[][] {
  const out: { y0: number; y1: number; list: Section[] }[] = [];
  for (const s of [...sections].sort((a, b) => a.y - b.y)) {
    const last = out[out.length - 1];
    if (last && s.y < last.y1) {
      last.list.push(s);
      last.y1 = Math.max(last.y1, s.y + s.h);
    } else out.push({ y0: s.y, y1: s.y + s.h, list: [s] });
  }
  return out.map((b) => b.list);
}

/** Gaps across a band: one before each column a section starts in, after the first. */
function bandGaps(band: readonly Section[]): number {
  return Math.max(0, new Set(band.map((s) => s.x)).size - 1);
}

/** How far a grid of this size and these sections reaches across: cells, and gaps in pixels. */
export function gridAcross(w: number, sections: readonly Section[] | undefined) {
  const gaps = sections ? Math.max(0, ...bands(sections).map(bandGaps)) : 0;
  return { cells: w, px: gaps * SECTION_GAP };
}

/**
 * Where each section is drawn: at its cell, pushed right by a gap per column a section in
 * its band starts in before it, and down by a gap per row a section starts in before it.
 * Each band is centered across the widest (UX-3, 2026-11-08: the large backpack's pockets
 * were left-aligned under its main space).
 */
export function sectionBoxes(sections: readonly Section[], cell: number) {
  const ys = [...new Set(sections.map((s) => s.y))].sort((a, b) => a - b);
  const laid = bands(sections).map((band) => {
    const xs = [...new Set(band.map((s) => s.x))].sort((a, b) => a - b);
    const boxes = band.map((s) => ({
      s,
      left: s.x * cell + xs.indexOf(s.x) * SECTION_GAP,
      top: s.y * cell + ys.indexOf(s.y) * SECTION_GAP,
    }));
    const from = Math.min(...boxes.map((b) => b.left));
    const to = Math.max(...boxes.map((b) => b.left + b.s.w * cell));
    return { boxes, from, width: to - from };
  });
  const widest = Math.max(...laid.map((b) => b.width));
  const out = new Map<Section, { s: Section; left: number; top: number }>();
  for (const { boxes, from, width } of laid) {
    const shift = Math.round((widest - width) / 2) - from;
    for (const b of boxes) out.set(b.s, { ...b, left: b.left + shift });
  }
  // In the sections' own order: the drop targets and their tiles follow it.
  return sections.map((s) => out.get(s)!);
}

/**
 * The middle column's width as cells and pixels: the widest of the pockets (five slots, a
 * gap apart), and a slot with
 * its grid beside it for the vault and every rig and backpack (not the admin ones).
 */
function carriedAcross(items: ItemDb): { cells: number; px: number } {
  let cells: number = GEAR.pockets[0];
  let px = gridAcross(GEAR.pockets[0], POCKET_SECTIONS).px;
  const holder = (w: number, sections?: readonly Section[]): void => {
    const g = gridAcross(w, sections);
    cells = Math.max(cells, 2 + g.cells);
    px = Math.max(px, HOLDER_GAP + g.px);
  };
  holder(GEAR.vault[0]);
  for (const def of items.values()) {
    if (def.type !== 'container' || def.admin || def.slot === 'vault') continue;
    holder(def.grid[0], sectionsOf(def));
  }
  return { cells, px };
}

/** The layout for a screen this size; in the stash, with room for its page tabs. */
export function inventoryLayout(
  items: ItemDb,
  width: number,
  height: number,
  stash = false,
): InventoryLayout {
  const carried = carriedAcross(items);
  const lootCells = PROFILE.stash[0];
  const pc = typeof matchMedia === 'function' && matchMedia(PC).matches;
  const tabs = stash ? PAGE_TABS + STASH_CHIPS : 0;
  const room = pc ? PC_ROOM : 0;
  // Merged, the column is as wide as the wider of the two at any cell size.
  const leftCells = pc ? GEAR_CELLS + carried.cells : Math.max(GEAR_CELLS, carried.cells);
  const leftPx = pc ? GEAR_GAP + carried.px : Math.max(GEAR_GAP, carried.px);
  const across = Math.floor((width - OVERHEAD - room - leftPx - tabs) / (leftCells + lootCells));
  const down = Math.floor(height / 10.5);
  const cell = Math.max(MIN_CELL, Math.min(MAX_CELL, across, down));
  const gear = GEAR_CELLS * cell + GEAR_GAP;
  const carriedPx = carried.cells * cell + carried.px;
  return {
    cell,
    gear: pc ? gear : Math.max(gear, carriedPx),
    carried: carriedPx,
    loot: lootCells * cell + tabs,
    merged: !pc,
  };
}
