// The next port map's draft plan (roadmap HB-1), as data: the land's outline, the dock basin,
// the ground levels (quays, the shelf, the bluff, a knoll) and their banks, ramps and stairs,
// the roads, the crossings (the jammed bridge, the lock gate, round the basin's head) and rough
// boxes showing where places could stand. heightAt() turns it into terrain, so the sheet
// (scripts/harbor-plan-sheet.mjs) and a later generator use the same ground.
//
// Map meters: x east, z south (north is z = 0). Water lies at y = 0.

export const SIZE = { w: 560, d: 470 };
export const LEVEL = { sea: -3, quay: 2, shelf: 8, bluff: 16 };

/** The land, clockwise from the north-west; the basin is cut out of it. */
export const LAND = [
  [18, 52], [70, 24], [150, 14], [240, 22], [330, 10], [420, 18], [500, 12], [548, 40],
  // sea from here
  [552, 120], [540, 170], [528, 178], [530, 362], [512, 402], [474, 426], [428, 444],
  [376, 446], [330, 442], [262, 450], [192, 438], [134, 450], [88, 464], [52, 454],
  [30, 424], [46, 394], [22, 352],
  // woods edge from here
  [10, 280], [22, 200], [8, 130],
];
/** LAND points from SEA_FROM to SEA_TO (inclusive) face the sea; the rest is the woods edge. */
export const SEA_FROM = 7;
export const SEA_TO = 24;

/** The dock basin, in from the south coast, its head short of the middle. */
export const BASIN = [
  [376, 452], [372, 400], [364, 350], [354, 306], [350, 284], [360, 268], [382, 270],
  [396, 292], [410, 340], [420, 392], [428, 452],
];

/** The shelf (LEVEL.shelf): the north band, the north-east and a tongue down the west. */
export const SHELF = [
  [130, 28], [545, 30], [548, 130], [515, 176], [470, 206], [440, 230], [420, 214],
  [410, 180], [385, 158], [350, 150], [318, 152], [292, 165], [272, 200], [262, 250],
  [258, 300], [238, 322], [200, 318], [160, 300], [128, 262], [118, 200], [112, 140],
];
/** The bluff (LEVEL.bluff), a rock headland in the north-west. */
export const BLUFF = [
  [18, 52], [70, 24], [150, 14], [200, 30], [212, 70], [192, 108], [150, 134], [100, 140],
  [60, 122], [30, 92],
];
/** A rolling grass knoll in the south-west: centre, radius, height over the quays. */
export const KNOLL = { x: 124, z: 372, r: 78, h: 7 };
/**
 * The west hillside: grass falling away from the bluff's foot toward the quays, rolling a
 * little, so the west climbs to the bluff instead of lying flat. It reaches `reach` m from the
 * bluff, west of x, from hTop at the bluff's foot to hBottom.
 */
export const HILLSIDE = { x: 150, reach: 210, hTop: 12, hBottom: 2 };

/**
 * Bank steepness (rise over run): the shelf's grass banks are gentle enough to walk straight
 * up anywhere (the user's call: no stairs needed); the bluff is rock.
 */
export const BANK = { grass: 0.16, rock: 1.8 };

/** Quay walls: sheer edges to the water. Every other coast is a natural shore. */
export const QUAYS = [
  BASIN.slice(1, -1),
  [[529.04, 230], [530, 362]],
  [[150, 442], [192, 438], [262, 450], [330, 442]],
];

/** Ramps cut into the bluff's rock: ends' heights come from the ground there. w: width. */
export const RAMPS = [
  { id: 'bluff-road', a: [204, 96], b: [238, 156], w: 8 },
  { id: 'bluff-path', a: [64, 130], b: [74, 170], w: 4 },
];
/** Stairs: none for now (the shelf's banks are walked). */
export const STAIRS = [];

/** Roads, as centre lines with a width. */
export const ROADS = [
  { id: 'harbor-road', w: 9, pts: [[306, 0], [310, 58], [332, 112], [346, 172], [356, 228], [372, 254], [400, 262]] },
  { id: 'shelf-road', w: 8, pts: [[310, 58], [262, 64], [222, 84], [212, 128], [222, 170], [204, 232], [186, 290], [192, 344], [172, 374], [154, 424]] },
  { id: 'bluff-road', w: 7, pts: [[238, 156], [204, 96], [168, 82], [120, 84]] },
  { id: 'quay-road', w: 8, pts: [[96, 420], [154, 424], [214, 416], [270, 428], [376, 440]] },
  { id: 'east-road', w: 8, pts: [[428, 440], [460, 418], [500, 392], [514, 340], [512, 260], [490, 236], [466, 214], [452, 160], [488, 100], [530, 70]] },
  { id: 'west-quay', w: 7, pts: [[372, 254], [346, 270], [338, 320], [334, 435.25]] },
  { id: 'east-quay', w: 7, pts: [[400, 262], [412, 300], [426, 340], [440, 400], [460, 418]] },
  { id: 'north-east', w: 7, pts: [[332, 112], [380, 96], [430, 104], [452, 160]] },
  { id: 'cross-road', w: 7, pts: [[222, 170], [270, 200], [320, 232], [346, 270]] },
];

/** The crossings over the basin. */
/** a and b lie on the quay roads it joins (west-quay, east-quay). */
export const BRIDGE = { id: 'jammed-bridge', a: [335.71, 386], b: [435.33, 380], w: 12 };
export const LOCK = { id: 'lock-gate', a: [376, 446], b: [428, 444], w: 3 };

/**
 * Rough boxes: where places could stand, not a pick of places. kind: draw (a top spot on an
 * edge), mid, small; shape: rect (w × d, yaw in degrees) or round (r).
 */
export const BOXES = [
  { n: 1, name: 'Customs house', kind: 'draw', x: 200, z: 388, w: 44, d: 22, yaw: -6 },
  { n: 1, name: 'Bonded store', kind: 'draw', x: 256, z: 398, w: 46, d: 26, yaw: -10 },
  { n: 2, name: 'Container berth', kind: 'draw', x: 482, z: 326, w: 46, d: 80, yaw: 2 },
  { n: 2, name: 'Ship at the berth', kind: 'draw', x: 546, z: 272, w: 20, d: 150, yaw: 1, water: true },
  { n: 3, name: 'Power station', kind: 'draw', x: 96, z: 74, w: 30, d: 18, yaw: 22 },
  { n: 3, name: 'Switchyard', kind: 'draw', x: 142, z: 52, w: 44, d: 30, yaw: 14 },
  { n: 4, name: 'Shipyard sheds', kind: 'mid', x: 396, z: 236, w: 40, d: 20, yaw: 14 },
  { n: 4, name: 'Dry dock (sunk)', kind: 'mid', x: 318, z: 282, w: 16, d: 50, yaw: -12 },
  { n: 5, name: 'Quay shops', kind: 'small', x: 318, z: 356, w: 14, d: 10, yaw: -14 },
  { n: 5, name: '', kind: 'small', x: 312, z: 378, w: 18, d: 9, yaw: -4 },
  { n: 5, name: '', kind: 'small', x: 324, z: 398, w: 11, d: 12, yaw: 8 },
  { n: 6, name: 'Workers\' blocks', kind: 'mid', x: 262, z: 100, w: 34, d: 14, yaw: 26 },
  { n: 6, name: '', kind: 'mid', x: 246, z: 128, w: 28, d: 13, yaw: 8 },
  { n: 7, name: 'Goods shed', kind: 'mid', x: 432, z: 70, w: 52, d: 14, yaw: -6 },
  { n: 7, name: 'Fuel tanks', kind: 'mid', shape: 'round', x: 500, z: 116, r: 9 },
  { n: 7, name: '', kind: 'mid', shape: 'round', x: 522, z: 132, r: 8 },
  { n: 7, name: '', kind: 'mid', shape: 'round', x: 492, z: 140, r: 8 },
  { n: 8, name: 'Hillside town', kind: 'small', x: 196, z: 182, w: 16, d: 12, yaw: 12 },
  { n: 8, name: '', kind: 'small', x: 176, z: 214, w: 12, d: 10, yaw: -6 },
  { n: 8, name: '', kind: 'small', x: 236, z: 212, w: 20, d: 13, yaw: -12 },
  { n: 8, name: '', kind: 'small', x: 166, z: 256, w: 14, d: 12, yaw: 6 },
  { n: 8, name: '', kind: 'small', x: 214, z: 266, w: 17, d: 10, yaw: 20 },
  { n: 9, name: 'Quay warehouse', kind: 'mid', x: 452, z: 330, w: 24, d: 42, yaw: 6 },
  { n: 10, name: 'Lighthouse', kind: 'small', shape: 'round', x: 70, z: 446, r: 5 },
  { n: 11, name: 'Lock keeper', kind: 'small', x: 446, z: 432, w: 10, d: 8, yaw: -30 },
  { n: 12, name: 'North gate', kind: 'small', x: 318, z: 22, w: 12, d: 8, yaw: 4 },
  { n: 13, name: 'Old battery', kind: 'small', x: 118, z: 366, w: 14, d: 10, yaw: -20 },
  { n: 14, name: 'Lorry park', kind: 'small', x: 484, z: 168, w: 30, d: 20, yaw: -32 },
];

// ---- geometry

const inPoly = (poly, x, z) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};
const segDist = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
const lineDist = (pts, x, z, closed = false) => {
  let d = Infinity;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) d = Math.min(d, segDist(x, z, pts[i], pts[(i + 1) % pts.length]));
  return d;
};
/** Distance outside a polygon (0 inside). */
const outside = (poly, x, z) => (inPoly(poly, x, z) ? 0 : lineDist(poly, x, z, true));

export const inBasin = (x, z) => inPoly(BASIN, x, z);
export const inLand = (x, z) => inPoly(LAND, x, z);
const SEA_EDGE = LAND.slice(SEA_FROM, SEA_TO + 1);

/** Outside the land: 'sea' or 'woods' (out of bounds), by the nearer kind of edge. */
export function outsideKind(x, z) {
  const woods = LAND.slice(SEA_TO).concat(LAND.slice(0, SEA_FROM + 1));
  return lineDist(SEA_EDGE, x, z) <= lineDist(woods, x, z) ? 'sea' : 'woods';
}

/** The sea and the basin (beyond the woods edge the land carries on, out of bounds). */
export const isWater = (x, z) => inBasin(x, z) || (!inLand(x, z) && outsideKind(x, z) === 'sea');

/** Ground height before ramps and stairs. */
function ground(x, z) {
  if (isWater(x, z)) return LEVEL.sea;
  // out of bounds past the woods edge: the ground carries on and rises into the woods
  const past = inLand(x, z) ? 0 : lineDist(LAND, x, z, true);
  let h = LEVEL.quay;
  const dS = outside(SHELF, x, z);
  h = Math.max(h, LEVEL.shelf - dS * BANK.grass);
  const dB = outside(BLUFF, x, z);
  h = Math.max(h, LEVEL.bluff - dB * BANK.rock);
  if (x < HILLSIDE.x + 30 && dB < HILLSIDE.reach) {
    const t = (dB / HILLSIDE.reach) ** 0.8;
    const fade = Math.max(0, Math.min(1, (HILLSIDE.x + 30 - x) / 30));
    const roll = 1.4 * Math.sin(x / 19 + z / 41) * Math.sin(z / 27 - x / 53) * Math.sin(Math.PI * t);
    const hh = HILLSIDE.hTop + (HILLSIDE.hBottom - HILLSIDE.hTop) * t + roll;
    h = Math.max(h, LEVEL.quay + (hh - LEVEL.quay) * fade);
  }
  const k = Math.hypot(x - KNOLL.x, z - KNOLL.z) / KNOLL.r;
  if (k < 1) h = Math.max(h, LEVEL.quay + KNOLL.h * Math.cos((k * Math.PI) / 2) ** 2);
  // a natural shore runs down to the sea bed; a quay wall drops sheer
  const toSea = Math.min(lineDist(SEA_EDGE, x, z), lineDist(BASIN, x, z, true));
  const quay = QUAYS.some((q) => lineDist(q, x, z) < toSea + 4);
  if (!quay && toSea < 16) h = Math.min(h, LEVEL.sea + (toSea / 16) * (LEVEL.quay - LEVEL.sea) * 1.2);
  return h + Math.min(10, past * 0.25);
}

/** Ground height at (x, z), with ramps and stairs cut and filled into it. */
export function heightAt(x, z) {
  let h = ground(x, z);
  if (h <= LEVEL.sea) return h;
  for (const r of [...RAMPS, ...STAIRS]) {
    const [ax, az] = r.a;
    const [bx, bz] = r.b;
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = ((x - ax) * dx + (z - az) * dz) / len2;
    if (t < 0 || t > 1) continue;
    const off = Math.abs((x - ax) * dz - (z - az) * dx) / Math.sqrt(len2);
    const half = r.w / 2;
    if (off > half + 3) continue;
    r.h0 ??= ground(ax, az);
    r.h1 ??= ground(bx, bz);
    const hr = r.h0 + (r.h1 - r.h0) * t;
    const blend = off <= half ? 1 : 1 - (off - half) / 3;
    h = h + (hr - h) * blend;
  }
  return h;
}

/** The ground sampled every `cell` m: heights[j][i] at (i · cell, j · cell). */
export function heightGrid(cell = 2) {
  const cols = Math.round(SIZE.w / cell);
  const rows = Math.round(SIZE.d / cell);
  const heights = [];
  for (let j = 0; j <= rows; j++) {
    const row = new Array(cols + 1);
    for (let i = 0; i <= cols; i++) row[i] = Math.round(heightAt(i * cell, j * cell) * 100) / 100;
    heights.push(row);
  }
  return { cell, cols, rows, heights };
}
