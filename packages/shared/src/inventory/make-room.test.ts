import { describe, expect, it } from 'vitest';
import { TEST_ITEMS as items } from '../sim/test-items';
import { createPockets } from '../sim/gear';
import { addItem, createGrid, placeAt, type Item } from './grid';
import { placeByShifting } from './make-room';

const item = (id: string, count = 1): Item => ({ item: id, count });

describe('making room on a double-tap (2026-12-04)', () => {
  it('shifts the one item in the way within its section', () => {
    // A rig: a 1×3 pouch with a round in the middle, and a full 1×1 pouch beside it.
    const grid = createGrid(2, 3, false, [
      { x: 0, y: 0, w: 1, h: 3 },
      { x: 1, y: 0, w: 1, h: 1 },
    ]);
    expect(placeAt(items, grid, item('round', 5), 0, 1, false)).toBe(true);
    expect(placeAt(items, grid, item('shell'), 1, 0, false)).toBe(true);
    const mag = item('big-mag');
    expect(addItem(items, grid, mag)).toBe(1); // no free 1×2 as things lie
    expect(placeByShifting(items, grid, mag)).toBe(true);
    const round = grid.items[0]!;
    const placed = grid.items[2]!;
    expect(placed.item).toBe(mag);
    expect(placed.x).toBe(0);
    // The round at one end, the mag in the other two cells.
    expect(round.y === 0 ? placed.y === 1 : round.y === 2 && placed.y === 0).toBe(true);
    expect(grid.items[1]).toMatchObject({ x: 1, y: 0 }); // the other pouch untouched
  });

  it('never counts two 1×1 pocket slots as room for a 2×1 item', () => {
    const pockets = createPockets();
    for (let x = 0; x < 3; x++) placeAt(items, pockets, item('shell'), x, 0, false);
    expect(placeByShifting(items, pockets, item('pistol'))).toBe(false);
    expect(placeByShifting(items, pockets, item('big-mag'))).toBe(false);
    expect(pockets.items.map((g) => g.x)).toEqual([0, 1, 2]);
  });

  it('does nothing when the section has too few free cells', () => {
    const grid = createGrid(1, 3);
    placeAt(items, grid, item('shell'), 0, 0, false);
    placeAt(items, grid, item('laser'), 0, 2, false);
    placeAt(items, grid, item('round'), 0, 1, false);
    expect(placeByShifting(items, grid, item('big-mag'))).toBe(false);
  });

  it('moves only what is in the way, not the whole section', () => {
    // A 3×2 grid: shells at (0,0) and (2,0), a round at (1,1); a 2×1 fits only if one shifts.
    const grid = createGrid(3, 2);
    placeAt(items, grid, item('shell'), 0, 0, false);
    placeAt(items, grid, item('laser'), 2, 0, false);
    placeAt(items, grid, item('round'), 1, 1, false);
    expect(placeByShifting(items, grid, item('pistol'))).toBe(true);
    const moved = grid.items
      .slice(0, 3)
      .filter((g, i) => g.x !== [0, 2, 1][i] || g.y !== [0, 0, 1][i]);
    expect(moved.length).toBe(1);
  });
});
