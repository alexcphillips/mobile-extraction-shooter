// Shores and cell-merged slabs for terrain maps (the kit rule: written for Port's generator,
// written again for the next port map's, so it lives here). A sheer drop from land to the sea
// bed falls inside one terrain cell, as a steep triangle that would let you wade in where you
// couldn't climb out; each such cell becomes a hole filled by a solid face from the bed up
// to the land's top. Cells merge into rectangles, which never overlap.
import { box, r2 } from './nodes.mjs';

/**
 * Merges flagged cells (rows of booleans, [j][i]) into rectangles of whole cells: runs along
 * each row, stacked down while the same run carries on. Returns [i0, i1, j0, j1] each (ends
 * exclusive).
 * @param {boolean[][]} flags
 */
export function mergeCells(flags) {
  const rows = flags.length;
  const cols = rows ? flags[0].length : 0;
  const out = [];
  const open = new Map();
  for (let j = 0; j <= rows; j++) {
    const runs = new Set();
    if (j < rows)
      for (let i = 0; i < cols; ) {
        if (!flags[j][i]) {
          i++;
          continue;
        }
        let k = i;
        while (k < cols && flags[j][k]) k++;
        const key = `${i}-${k}`;
        runs.add(key);
        if (open.has(key)) open.get(key)[3] = j + 1;
        else open.set(key, [i, k, j, j + 1]);
        i = k;
      }
    for (const key of [...open.keys()])
      if (!runs.has(key)) {
        out.push(open.get(key));
        open.delete(key);
      }
  }
  return out;
}

/**
 * The cells where land drops to the sea bed, [j][i]: a corner on land (at or over the water
 * line) and a corner on the bed. `skip(x, z)` leaves a cell out (a cell's middle).
 * @param {{ heights: number[][], origin: [number, number], cell: number, bed: number,
 *   skip?: (x: number, z: number) => boolean }} o
 */
export function shoreFall({ heights, origin, cell, bed, skip }) {
  const rows = heights.length - 1;
  const cols = heights[0].length - 1;
  return Array.from({ length: rows }, (_, j) =>
    Array.from({ length: cols }, (_, i) => {
      const h = [heights[j][i], heights[j][i + 1], heights[j + 1][i], heights[j + 1][i + 1]];
      if (skip?.(origin[0] + (i + 0.5) * cell, origin[1] + (j + 0.5) * cell)) return false;
      return Math.max(...h) > -0.01 && Math.min(...h) < bed + 0.01;
    }),
  );
}

/** The fall's cells as terrain holes, [i, j] each, sorted by j then i (the map format's order). */
export const shoreHoles = (fall) => fall.flatMap((row, j) => row.flatMap((f, i) => (f ? [[i, j]] : [])));

/** How far the land may rise or fall along one face before it's cut in two (m). */
const LEVEL = 0.4;
/** Land that rises less than this along a face leaves it in one piece (m); more, and each cell is cut in this many steps. */
const FLAT = 0.12, SLICES = 5;
/** The highest of those steps that is still walked up without a vault (the sim's stepUp, less a little). */
const STEP = 0.4;

/**
 * The faces filling the fall's cells: solid boxes from the bed to the highest corner under
 * each rectangle. `color(x0, z0, x1, z1)` picks each one's color (concrete at a quay, rock on
 * a rocky shore).
 * @param {{ fall: boolean[][], heights: number[][], origin: [number, number], cell: number,
 *   bed: number, color: (x0: number, z0: number, x1: number, z1: number) => string,
 *   id?: string }} o
 */
export function shoreFaces({ fall, heights, origin, cell, bed, color, id = 'shore' }) {
  const topOf = ([i0, i1, j0, j1]) => {
    let top = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) top = Math.max(top, heights[j][i]);
    return top;
  };
  // cut where the land's height changes along a run: one high end would raise the whole face over
  // the quay beyond it (it walled 230 m of Blackwater's east quay off from the sea)
  const cut = (rect) => {
    const [i0, i1, j0, j1] = rect, down = j1 - j0 >= i1 - i0, n = down ? j1 - j0 : i1 - i0;
    const strips = Array.from({ length: n }, (_, k) => { const strip = down ? [i0, i1, j0 + k, j0 + k + 1] : [i0 + k, i0 + k + 1, j0, j1], top = topOf(strip); return { lo: top, hi: top, rect: strip }; });
    const join = (list, ok) => list.reduce((out, p) => {
      const last = out.at(-1);
      if (last && ok(last, p)) Object.assign(last, { lo: Math.min(last.lo, p.lo), hi: Math.max(last.hi, p.hi), rect: [last.rect[0], p.rect[1], last.rect[2], p.rect[3]] });
      else out.push({ ...p });
      return out;
    }, []);
    // level runs first, and a long one (a quay) keeps its own height; the slopes between join in steps
    const long = ({ rect: [a, b, c, d] }) => (down ? d - c : b - a) >= 4;
    const parts = join(join(strips, (a, b) => Math.abs(a.lo - b.lo) < 0.02 && Math.abs(a.hi - b.hi) < 0.02), (a, b) => !(long(a) && a.hi - a.lo < 0.02) && !long(b) && Math.max(a.hi, b.hi) - Math.min(a.lo, b.lo) <= LEVEL);
    return parts.map((p) => ({ rect: p.rect, down }));
  };
  // where the land climbs along a run its face climbs with it, in low steps you can walk: a step a
  // whole cell long looked walkable and wanted a vault
  const climb = ({ rect, down }) => {
    const [i0, i1, j0, j1] = rect, cells = down ? j1 - j0 : i1 - i0;
    const line = Array.from({ length: cells + 1 }, (_, k) => topOf(down ? [i0, i1, j0 + k, j0 + k] : [i0 + k, i0 + k, j0, j1]));
    const sheer = line.some((y, k) => k && Math.abs(y - line[k - 1]) > SLICES * STEP); // no stair up a cliff
    if (sheer || Math.max(...line) - Math.min(...line) <= FLAT) return [{ rect, top: Math.max(...line) }];
    return Array.from({ length: cells * SLICES }, (_, n) => {
      const at = (q) => { const k = Math.min(cells - 1, Math.floor(q / SLICES)), t = q / SLICES - k; return line[k] + (line[k + 1] - line[k]) * t; };
      const [a, b] = [n / SLICES, (n + 1) / SLICES];
      return { rect: down ? [i0, i1, j0 + a, j0 + b] : [i0 + a, i0 + b, j0, j1], top: Math.max(at(n), at(n + 1)) };
    });
  };
  return mergeCells(fall).flatMap(cut).flatMap(climb).map(({ rect, top }, k) => {
    const [i0, i1, j0, j1] = rect;
    const [x0, x1] = [origin[0] + i0 * cell, origin[0] + i1 * cell];
    const [z0, z1] = [origin[1] + j0 * cell, origin[1] + j1 * cell];
    return { id: `${id}-${k + 1}`, ...box(x0, z0, x1, z1, bed, r2(top), color(x0, z0, x1, z1)) };
  });
}
