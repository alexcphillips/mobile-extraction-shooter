// The Port's paving, used by gen-port.mjs: the reference image's paved blocks as clean
// rectangles traced from it (docs/reference/port-reference.png), less the green it shows inside
// them, clipped to the land. Straight edges, square to the buildings and roads; grass only
// where the image has it (the user, 2026-11-30: a cell-by-cell read of the image's colors came
// out jagged and blotchy, with grass where the image has trees the game doesn't).
//
// The rectangles become a mask of 2 m cells (in a block, out of every hole, on paveable land),
// then the cells merge into rectangles: runs along each row, then runs of the same extent
// down the rows.

/** The paved blocks, in the image's pixels [x0, y0, x1, y1]. */
export const PAVED_PX = [
  [790, 150, 1045, 350], // the customs lot
  [1063, 117, 1255, 350], // the fuel depot at its own size: road to the yard, short of the house north of it
  [1255, 100, 1640, 395], // the container yard and the docks' apron
  [1385, 30, 1632, 100], // the crane pier and the north quay
  [1590, 100, 2090, 400], // the cargo docks, out to the quay
  [1095, 370, 1560, 630], // the warehouse, its shed and the lanes round it
  [735, 405, 1030, 590], // the barracks and their parking
  [640, 625, 1100, 790], // the maintenance yard
  [1120, 660, 1525, 892], // the harbor offices and their quay
  [1525, 640, 1900, 960], // the storage sheds and their pier
  [1600, 400, 2090, 700], // the shipyard and the east pier
  [1555, 395, 1610, 640], // the shipyard's west apron, from the cross road to its delivery door
  [2015, 560, 2135, 680], // the quay built out for the slipway (gen-port.mjs's RECLAIM)
  [1121, 880, 1290, 1130], // the south road's quay and the extraction's piers, from the road's east verge
];

/** Green inside the blocks, in the image's pixels. */
export const GREEN_PX = [
  [1650, 390, 1770, 445], // the trees between the docks and the shipyard
  [1080, 372, 1112, 398], // the planted island north of the shed's loop
  [1152, 366, 1192, 402], // the planted corner at the warehouse's north-west
  [1126, 918, 1164, 1024], // the trees between the south road and its quay
];

/**
 * @param {{ cell: number, origin: [number, number], cols: number, rows: number,
 *   fromImage: (px: number, py: number) => [number, number],
 *   paveable: (x: number, z: number) => boolean }} o `fromImage` turns the image's pixels
 *   into map meters; `paveable` says whether a map point's ground can take paving.
 * @returns {[number, number, number, number][]} rectangles [x0, z0, x1, z1] in the map
 */
export function pavingRects(o) {
  const toMap = ([x0, y0, x1, y1]) => [...o.fromImage(x0, y0), ...o.fromImage(x1, y1)];
  const blocks = PAVED_PX.map(toMap);
  const holes = GREEN_PX.map(toMap);
  const inside = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
  const { cell, origin, cols, rows } = o;
  const grid = [];
  for (let j = 0; j < rows; j++) {
    const row = [];
    for (let i = 0; i < cols; i++) {
      const x = origin[0] + (i + 0.5) * cell;
      const z = origin[1] + (j + 0.5) * cell;
      row.push(
        blocks.some((b) => inside(b, x, z)) &&
          !holes.some((h) => inside(h, x, z)) &&
          o.paveable(x, z),
      );
    }
    grid.push(row);
  }
  const out = [];
  const open = new Map();
  const close = (key) => {
    const [i0, i1, j0, j1] = open.get(key);
    out.push([
      origin[0] + i0 * cell,
      origin[1] + j0 * cell,
      origin[0] + i1 * cell,
      origin[1] + j1 * cell,
    ]);
    open.delete(key);
  };
  for (let j = 0; j <= rows; j++) {
    const runs = new Set();
    if (j < rows)
      for (let i = 0; i < cols;) {
        if (!grid[j][i]) {
          i++;
          continue;
        }
        let k = i;
        while (k < cols && grid[j][k]) k++;
        const key = `${i}-${k}`;
        runs.add(key);
        if (open.has(key)) open.get(key)[3] = j + 1;
        else open.set(key, [i, k, j, j + 1]);
        i = k;
      }
    for (const key of [...open.keys()]) if (!runs.has(key)) close(key);
  }
  return out;
}
