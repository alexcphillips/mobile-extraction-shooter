// Generates the Port: content/maps/port.json and its dev-only raid, traced from the user's
// reference image (a generated aerial of a port, the user's call: the map is the image as it
// is). Every building at the image's outline and angle as a massing block, the image's roads,
// coast, concrete lots and grass with trees, its two ships (the cargo docks' one boardable:
// holds, three gangways), the quay cranes, the spawns, the image's four extractions and the boat jetty's.
// Interiors come place by place after the user walks it (docs/features/maps/port.md).
//
// Re-runs keep what the user made or changed by hand (MK-2, scripts/mapkit/generated.mjs).
//
//   node scripts/gen-port.mjs [--dry-run] [--reclaim <key>,… | all] [--dump <file>]
//
// Everything below is in the image's pixels ("displayed" pixels: the original ÷ 1.0178) and
// turned into meters by `img`, 0.45 m to the pixel, from the land's corner at px (430, 10).
// The play area is x 0..788 (west to east), z 0..512 (north to south). Land is y 0; the
// sea's bed −6 under water at −1.5.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGenerated, writeOnce } from './mapkit/generated.mjs';
import { box, drawn, group, label, prefab, r2 } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { terrainGrid } from './mapkit/terrain.mjs';
import { docksWarehouse, longShed, terminal } from './port-docks.mjs';
import { customsOffice } from './port-customs.mjs';
import { harborOffices } from './port-harbor.mjs';
import { containerBlock, fuelDepot } from './port-yard.mjs';
import { barracksBlock, dormsYard } from './port-barracks.mjs';
import { boathouse, cabin, house, hut, pilotStation, rackShed, radioHut } from './port-small.mjs';
import { JETTY, boatJetty, cashVanCrash, coastGuard, oldQuay, trawler } from './port-coast.mjs';
import {
  checkpoint,
  maintenanceGarage,
  maintenanceShop,
  oilStore,
  storageHuts,
  storageShedOne,
  storageShedTwo,
} from './port-works.mjs';
import { shipyardWorkshop, steelShed } from './port-shipyard.mjs';
import { DOCK, INLET, dryDock, radarTower, towerCrane } from './port-dock.mjs';
import { pavingRects } from './port-paving.mjs';
import { canteen, lockupCourt, tallyShed, weighbridge } from './port-truckyard.mjs';
import { chandlery, netStore } from './port-eastquay.mjs';
import { scrapYard, tireShop, weldingShop } from './port-backlane.mjs';
import { radarCompound } from './port-radar.mjs';
import { importTs } from './mapkit/import-ts.mjs';
import { mainWarehouse } from './port-warehouse.mjs';
import { SHIP, SHIP_DECK_SPOT, SHIP_QUAY_X, shipNodes } from './port-ship.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAP_FILE = resolve(ROOT, 'content/maps/port.json');
const RAID_FILE = resolve(ROOT, 'content/raids/port.json');
const argv = process.argv.slice(2);
const lib = await importTs();

/**
 * The image's pixel in map meters (the user's call: down from 0.45, for Silver Creek's
 * density). Tables written in meters were laid out at 0.45 and go through `old`, which keeps
 * them on the image as it scales.
 */
const SCALE = 0.35;
const LAID_OUT_AT = 0.45;
const K = SCALE / LAID_OUT_AT;
const old = (x, z) => [r2(x * K), r2(z * K)];
/** Moves a length laid out at 0.45 onto the even 2 m grid at this scale. */
const evenOld = (v) => 2 * Math.round((v * K) / 2);
const W = evenOld(788);
const D = evenOld(512);
const MARGIN = 30;
const CELL = 2;
const ORIGIN = [-MARGIN, -MARGIN];
const COLS = (W + 2 * MARGIN) / CELL;
const ROWS = (D + 2 * MARGIN) / CELL;
const BED = -6;
const SEA = -1.5;

/** The image's pixels in map meters. */
const img = (px, py) => [r2((px - 430) * SCALE), r2((py - 10) * SCALE)];
/**
 * A building's size from the image, at the size it was built at (0.45): buildings keep their
 * size and their interiors, and only the ground between them shrinks.
 */
const m = (px) => px * LAID_OUT_AT;
/** A size at the image's scale, for buildings simple enough to shrink with it. */
const mi = (px) => px * SCALE;

const C = {
  concrete: '#8c8a84',
  lot: '#7d7c77',
  'quay-face': '#5d5b57',
  rock: '#6d6a62',
  service: '#5c5c5e',
  water: '#2f5566',
  grass: '#55603f',
  customs: '#9a9488',
  tank: '#c9c6bd',
  barracks: '#8f8a80',
  warehouse: '#8a9499',
  workshop: '#6f7f86',
  shed: '#b9b8b0',
  'shed-dark': '#5f6468',
  maintenance: '#6e7276',
  offices: '#a9a59b',
  house: '#8a7a68',
  'red-roof': '#9a4a3a',
  hull: '#7a2e2a',
  deck: '#5f6a4f',
  superstructure: '#e2ded4',
  crane: '#e0a526',
  'crane-dark': '#c98f1c',
  fence: '#5a5d60',
  'ship-inside': '#b7b2a6',
  'ship-engine': '#4c5256',
  'ship-glass': '#3a5566',
  container: ['#7a3b2e', '#2f5f8a', '#3f6b45', '#8a6d2f', '#6b6f73', '#8a4f2f', '#3d4f6b'],
};

// Deterministic picks, so a re-run makes the same map.
let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// ---------------------------------------------------------------- the coast
// The land's outline in the image, clockwise from beyond its north-west corner. Piers and
// the east pier are part of it. Terrain corners inside are land (y 0), the rest sea bed.
const LAND_PX = [
  [300, -60],
  [1380, -60],
  [1385, 30],
  [1470, 30],
  [1470, 100],
  [1500, 100],
  [1500, 48],
  [1547, 48],
  [1547, 100],
  [1632, 100],
  [1632, 144],
  // the cargo docks' quay along the ship, then the east pier
  [2061, 329],
  [2057, 400],
  [2084, 410],
  [2057, 527],
  [2014, 552],
  [2014, 657],
  [2044, 673],
  [2107, 682],
  [2320, 690],
  // down the rocky east edge and back up the south-east cove
  [2320, 1220],
  [2100, 1220],
  [2100, 1080],
  [2105, 1000],
  [2107, 926],
  [2044, 890],
  [1990, 845],
  [1894, 822],
  // the storage sheds' pier, then the harbor quay
  [1850, 950],
  [1710, 947],
  [1585, 930],
  [1590, 895],
  [1518, 870],
  [1520, 892],
  [1203, 892],
  // the south extraction's piers
  [1203, 1040],
  [1280, 1040],
  [1280, 1088],
  [1197, 1088],
  [1197, 1126],
  [1113, 1126],
  [1113, 1088],
  [1105, 1088],
  [1105, 1126],
  [1063, 1126],
  [1063, 1072],
  // the rocky south-west shore
  [997, 1051],
  [905, 988],
  [850, 980],
  [820, 988],
  [780, 977],
  [720, 977],
  [660, 990],
  [600, 1010],
  [545, 1010],
  [575, 990],
  [595, 935],
  [560, 905],
  [525, 897],
  [450, 880],
  [400, 855],
  [300, 855],
];
const LAND = LAND_PX.map(([x, y]) => img(x, y));
function inLand(x, z) {
  let inside = false;
  for (let i = 0, j = LAND.length - 1; i < LAND.length; j = i++) {
    const [xi, zi] = LAND[i];
    const [xj, zj] = LAND[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
/** The rock outcrop above the west extraction; the hills rise off the map's west and north. */
const CLIFF = { x: img(515, 0)[0], z: img(0, 515)[1], rx: r2(20 * K), rz: r2(36 * K), top: 9 };

/** The radar tower's knoll in the north-west woods (the image shows flat woods there). */
const KNOLL = { x: img(640, 0)[0], z: img(0, 250)[1], r: 28, flat: 12.5, top: 3 };
/**
 * The dry dock is built at its own size in map meters (scripts/port-dock.mjs), laid out at
 * 0.45: moved whole cells to where its middle falls now. DK and IN are where it is.
 */
/** Whole cells more east, clear of the Shipyard Workshop's east wall (kept at its size). */
const DOCK_NUDGE = [8, 0];
const DOCK_SHIFT = [
  evenOld((DOCK.x0 + INLET.x1) / 2) - (DOCK.x0 + INLET.x1) / 2,
  evenOld((DOCK.z0 + DOCK.z1) / 2) - (DOCK.z0 + DOCK.z1) / 2,
].map((v, k) => 2 * Math.round(v / 2) + DOCK_NUDGE[k]);
const DK = {
  ...DOCK,
  x0: DOCK.x0 + DOCK_SHIFT[0],
  x1: DOCK.x1 + DOCK_SHIFT[0],
  z0: DOCK.z0 + DOCK_SHIFT[1],
  z1: DOCK.z1 + DOCK_SHIFT[1],
};
const IN = { x0: INLET.x0 + DOCK_SHIFT[0], x1: INLET.x1 + DOCK_SHIFT[0] };
const inDockZ = (z) => z >= DK.z0 && z <= DK.z1;

function height(x, z) {
  // the dry dock: its basin cut down (and holed), the inlet from the sea at the sea bed
  if (inDockZ(z) && x >= DK.x0 && x < DK.x1) return DK.floor;
  if (inDockZ(z) && x >= IN.x0 && x <= IN.x1) return BED;
  if (!inLand(x, z)) return BED;
  const d = Math.hypot(x - KNOLL.x, z - KNOLL.z);
  if (d < KNOLL.r) {
    const t = Math.min(1, (KNOLL.r - d) / (KNOLL.r - KNOLL.flat));
    return KNOLL.top * t * t * (3 - 2 * t);
  }
  let h = 0;
  if (x < 0) h = Math.max(h, Math.min(8, -x * 0.4));
  if (z < 0) h = Math.max(h, Math.min(6, -z * 0.3));
  const e = Math.hypot((x - CLIFF.x) / CLIFF.rx, (z - CLIFF.z) / CLIFF.rz);
  if (e < 1) h = Math.max(h, CLIFF.top * Math.min(1, (1 - e) * 3));
  return h;
}
const ground = terrainGrid({ origin: ORIGIN, cellSize: CELL, cols: COLS, rows: ROWS, height });
const { groundAt } = ground;
/**
 * The boat jetty's land end, on the east headland's shore: the last sea corner west of the
 * land (the shore's face fills the cell after it), at the jetty's z.
 */
const JETTY_AT = (() => {
  const [x, z] = old(750, 480);
  let at = ORIGIN[0] + CELL * Math.round((x - 20 - ORIGIN[0]) / CELL);
  while (!inLand(at + CELL, z)) at += CELL;
  return [at, z];
})();

/**
 * The shores: every terrain cell where land drops to the sea bed gets a face, a solid box
 * from the bed to the land's top over the whole cell, so its slope is never walked (it
 * would let you wade in where you couldn't climb back out). Deep water then stops anyone
 * stepping off (movement.ts keepOutOfDeepWater). Cells merge into rectangles, which never
 * overlap. Concrete along the port, rock along the rocky shores.
 */
function shoreFaces() {
  const fall = [];
  for (let j = 0; j < ROWS; j++) {
    const row = [];
    for (let i = 0; i < COLS; i++) {
      const h = [
        ground.heights[j][i],
        ground.heights[j][i + 1],
        ground.heights[j + 1][i],
        ground.heights[j + 1][i + 1],
      ];
      row.push(Math.max(...h) > -0.01 && Math.min(...h) < BED + 0.01);
    }
    fall.push(row);
  }
  const out = [];
  const open = new Map();
  const close = (key) => {
    const [i0, i1, j0, j1] = open.get(key);
    const [x0, x1] = [ORIGIN[0] + i0 * CELL, ORIGIN[0] + i1 * CELL];
    const [z0, z1] = [ORIGIN[1] + j0 * CELL, ORIGIN[1] + j1 * CELL];
    // rock on the south-west and east shores, concrete along the port
    const rock = (z0 > img(0, 960)[1] && x1 < img(1063, 0)[0]) || x0 > img(2090, 0)[0];
    const top = Math.max(0, ground.groundRange(x0, z0, x1, z1)[1]);
    out.push({
      id: `shore-${out.length + 1}`,
      ...box(x0, z0, x1, z1, BED, r2(top), rock ? C.rock : C['quay-face']),
    });
    open.delete(key);
  };
  for (let j = 0; j <= ROWS; j++) {
    const runs = new Set();
    if (j < ROWS)
      for (let i = 0; i < COLS;) {
        if (!fall[j][i]) {
          i++;
          continue;
        }
        let k = i;
        while (k < COLS && fall[j][k]) k++;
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

// ---------------------------------------------------------------- helpers

/** A building built in its own frame (scripts/port-*.mjs), at a traced middle and turn. */
const fitted = (name, [px, py], angle, nodes) =>
  group(name, nodes, { pos: [img(px, py)[0], 0, img(px, py)[1]], yaw: r2(-angle) });
/** A placed prefab at an image point. */
const placedAt = (name, [px, py], extra, y = 0) => prefab(name, ...img(px, py), extra, y);
/** A rectangle in the map (middle, half sizes, turn), for keeping trees and spawns off it. */
function footprint({ pos: [x, , z], size, yaw = 0 }, pad = 0) {
  const a = (yaw * Math.PI) / 180;
  return { x, z, c: Math.cos(a), s: Math.sin(a), hx: size[0] / 2 + pad, hz: size[2] / 2 + pad };
}
function inFootprint(f, x, z) {
  const dx = x - f.x;
  const dz = z - f.z;
  // local x = (c, −s), local z = (s, c) in the map
  const lx = dx * f.c - dz * f.s;
  const lz = dx * f.s + dz * f.c;
  return Math.abs(lx) <= f.hx && Math.abs(lz) <= f.hz;
}
/** The yaw (degrees) that turns a group's local +x onto `dir` ([x, z], unit) in the map. */
const yawFor = (dir) => r2((Math.atan2(-dir[1], dir[0]) * 180) / Math.PI);
/** A group at `at` ([x, z]) with its local +x along `dir`. */
/**
 * A building laid out in map meters at 0.45 (the Customs Office, the Harbor Offices): moved
 * whole, at its own size, to where its middle falls at this scale.
 */
function movedWhole(name, nodes) {
  const xs = nodes.map((n) => n.pos?.[0]).filter((v) => v !== undefined);
  const zs = nodes.map((n) => n.pos?.[2]).filter((v) => v !== undefined);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  return group(name, nodes, { pos: [r2(cx * K - cx), 0, r2(cz * K - cz)] });
}
const turned = (name, nodes, at, dir) =>
  group(name, nodes, { pos: [r2(at[0]), 0, r2(at[1])], yaw: yawFor(dir) });

// ---------------------------------------------------------------- the cargo docks' quay
// The diagonal quay the ship lies along, from the image's two ends.
const QUAY = { a: img(1632, 144), b: img(2061, 329) };
const qLen = Math.hypot(QUAY.b[0] - QUAY.a[0], QUAY.b[1] - QUAY.a[1]);
const qd = [(QUAY.b[0] - QUAY.a[0]) / qLen, (QUAY.b[1] - QUAY.a[1]) / qLen];
/** Toward the land from the quay (south-west). */
const qn = [-qd[1], qd[0]];
const onQuay = (t, inland = 0) => [
  QUAY.a[0] + qd[0] * t + qn[0] * inland,
  QUAY.a[1] + qd[1] * t + qn[1] * inland,
];

// ---------------------------------------------------------------- the ship (cargo docks)
// Built in scripts/port-ship.mjs in its own frame, turned onto the quay here.
/** Where along the quay the ship's middle lies (m from its west end). */
const SHIP_T = r2(160 * K);
/** The ship's frame: local +x toward the land, so the bow (local −z) points east-south-east. */
const SHIP_YAW = yawFor(qn);
const shipToMap = (() => {
  const a = (SHIP_YAW * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const rot = (lx, lz) => [lx * c + lz * s, -lx * s + lz * c];
  const foot = onQuay(SHIP_T);
  const [rx, rz] = rot(SHIP_QUAY_X, SHIP.z0 + SHIP.len / 2);
  const pos = [foot[0] - rx, foot[1] - rz];
  return { pos, at: (lx, lz) => [pos[0] + rot(lx, lz)[0], pos[1] + rot(lx, lz)[1]] };
})();
const ship = group('Cargo ship', shipNodes({ C, BED, rand }), {
  pos: [r2(shipToMap.pos[0]), 0, r2(shipToMap.pos[1])],
  yaw: SHIP_YAW,
});

/** A ship-to-shore crane's parts: legs on the land (local −z), the boom out over the water. */
function stsCraneNodes(id, { cab = false } = {}) {
  const legs = [
    [-8.5, -3],
    [8.5, -3],
    [-8.5, -17],
    [8.5, -17],
  ].map(([x, z], k) => ({
    id: `${id}-leg-${k + 1}`,
    ...box(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0, 18, C.crane),
  }));
  const top = [
    { id: `${id}-portal-2`, ...drawn(-9.1, -17.6, 9.1, -16.4, 16, 18, C['crane-dark']) },
    { id: `${id}-boom`, ...drawn(-1.5, -40, 1.5, 42, 28, 30, C.crane, { landmark: true }) },
    { id: `${id}-machinery`, ...drawn(-3, -32, 3, -20, 30, 34, C['crane-dark']) },
  ];
  if (!cab)
    return [
      ...legs,
      { id: `${id}-portal-1`, ...drawn(-9.1, -3.6, 9.1, -2.4, 16, 18, C['crane-dark']) },
      ...top,
      { id: `${id}-cab`, ...drawn(-1.5, 0, 1.5, 4, 24, 27, C.superstructure) },
    ];
  // The crane cab (a mini POI, the user's call): a player-only perch seen from everywhere. A
  // ladder up the first leg onto the portal beam (solid, railed), a second up onto the cab's
  // landing; the cab glazed all round. The AI doesn't climb ladders: up here you're alone,
  // and the only way down is the way you came.
  const C2 = C['crane-dark'];
  const n = [
    ...legs,
    { id: `${id}-portal-1`, ...box(-7.9, -3.6, 7.9, -2.4, 16, 18, C2) },
    { id: `${id}-portal-rail-n`, ...box(-7.9, -3.6, 7.9, -3.5, 18, 19.1, C.crane) },
    { id: `${id}-portal-rail-s`, ...box(-7.9, -2.5, -0.5, -2.4, 18, 19.1, C.crane) },
    { id: `${id}-portal-rail-s2`, ...box(0.5, -2.5, 7.9, -2.4, 18, 19.1, C.crane) },
    ...top,
    {
      type: 'ladder',
      id: `${id}-ladder-leg`,
      pos: [-8.5, 0, -2.35],
      yaw: 0,
      height: 18,
      color: C.fence,
    },
    {
      type: 'ladder',
      id: `${id}-ladder-cab`,
      pos: [0, 18, -2.35],
      yaw: 180,
      height: 6,
      color: C.fence,
    },
    { id: `${id}-cab-floor`, ...box(-1.5, -2.2, 1.5, 4, 23.8, 24, C2) },
    { id: `${id}-landing-rail-w`, ...box(-1.5, -2.2, -1.4, 0, 24, 25.1, C.crane) },
    { id: `${id}-landing-rail-e`, ...box(1.4, -2.2, 1.5, 0, 24, 25.1, C.crane) },
    // its outer edge railed but for the ladder's gap, the way down
    { id: `${id}-landing-rail-n1`, ...box(-1.4, -2.2, -0.45, -2.1, 24, 25.1, C.crane) },
    { id: `${id}-landing-rail-n2`, ...box(0.45, -2.2, 1.4, -2.1, 24, 25.1, C.crane) },
    ...roomWalls({
      // the roof out of a jump's reach from the landing's rail (25.1 + 1.7 m)
      rooms: [{ r: [-1.5, 0, 1.5, 4], yb: 24, yt: 27 }],
      openings: [
        { axis: 'x', c: 0, at: 0, w: 0.9, y: 24, h: 2.1 },
        { axis: 'x', c: 4, at: 0, w: 2.6, y: 24.9, h: 1.3, glass: C['ship-glass'] },
        { axis: 'z', c: -1.5, at: 2.2, w: 3, y: 24.9, h: 1.3, glass: C['ship-glass'] },
        { axis: 'z', c: 1.5, at: 2.2, w: 3, y: 24.9, h: 1.3, glass: C['ship-glass'] },
      ],
      inside: C['ship-inside'],
      outside: C.superstructure,
    }).map((w, k) => ({ ...w, id: `${id}-cab-wall-${k + 1}` })),
    { id: `${id}-cab-roof`, ...box(-1.6, -0.1, 1.6, 4.1, 27, 27.2, C.superstructure) },
  ];
  return n;
}
/** A crane on the cargo docks' quay, t meters along it. */
const quayCrane = (id, t) => turned(`Crane ${id}`, stsCraneNodes(id), onQuay(t), [-qd[0], -qd[1]]);

// ---------------------------------------------------------------- the places

/** A container block (scripts/port-yard.mjs) at an image point, turned to the image's angle. */
const yardBlock = (id, c, angle, o) => {
  const rad = (angle * Math.PI) / 180;
  // stacks follow the image's (they have no insides): fewer containers as it scales
  const n = (v) => Math.max(1, Math.round(v * K));
  const cols = n(o.cols);
  const rows = n(o.rows);
  const laneAfter =
    o.laneAfter === undefined
      ? undefined
      : Math.min(rows - 1, Math.max(1, Math.round(o.laneAfter * K)));
  const sized = { ...o, cols, rows, ...(laneAfter ? { laneAfter } : {}) };
  if (!laneAfter) delete sized.laneAfter;
  return turned(`Containers ${id}`, containerBlock({ id, C, ...sized }), img(...c), [
    Math.cos(rad),
    Math.sin(rad),
  ]);
};

/** The Dorms' west and north blocks (for the skybridge between them). */
const DORMS = {
  west: { c: [809.5, 491], pos: img(809.5, 491), hz: m(39) / 2 }, // south of the image's, off the lane
  north: { c: [937.5, 451.5], pos: img(937.5, 451.5), hx: m(131) / 2 },
  bridgeZ: old(0, 195.5)[1],
};

const TANK_R = r2(m(16));
const PLACES = [
  {
    name: 'Customs Office',
    nodes: [movedWhole('Customs building', customsOffice({ C }))],
    label: [906, 330],
  },
  {
    name: 'Fuel Depot',
    nodes: [
      // laid out in meters round its tanks at 0.45 (bund, pipes, loading lane): moved whole
      movedWhole(
        'Depot',
        fuelDepot({
          C,
          R: TANK_R,
          tanks: [
            [1117, 214],
            [1153, 205],
            [1189, 205],
            [1117, 262],
            [1153, 282],
            [1189, 282],
          ].map(([px, py]) => [r2((px - 430) * LAID_OUT_AT), r2((py - 10) * LAID_OUT_AT)]),
        }),
      ),
    ],
    label: [1160, 335],
  },
  {
    name: 'Container Yard',
    // The image's stacks, block by block; walk-in containers by the lanes.
    nodes: [
      yardBlock('yc-main', [1442, 306], 12, { cols: 12, rows: 7, laneAfter: 3 }),
      yardBlock('yc-n1', [1437, 180], 10, { cols: 4, rows: 5, laneAfter: 2 }),
      yardBlock('yc-n2', [1408, 226], 10, { cols: 2, rows: 4 }),
      yardBlock('yc-n3', [1528, 198], 8, { cols: 3, rows: 3, bay: 3 }),
      yardBlock('yc-n4', [1560, 162], 8, { cols: 2, rows: 2 }),
      yardBlock('yc-n5', [1573, 205], 90, { cols: 2, rows: 1 }),
      yardBlock('yc-n6', [1540, 243], 4, { cols: 3, rows: 2, bay: 3 }),
      yardBlock('yc-s1', [1548, 285], 10, { cols: 2, rows: 2 }),
      yardBlock('yc-w1', [1333, 195], 90, { cols: 6, rows: 2 }),
      yardBlock('yc-w2', [1285, 235], 90, { cols: 6, rows: 1, bay: 1, alley: 4 }),
      placedAt('shipping-container-open-no-doors', [1385, 185], { id: 'yc-walk-in-1' }),
      placedAt('shipping-container-open-no-doors', [1495, 235], { id: 'yc-walk-in-2', yaw: 90 }),
      placedAt('shipping-container-closed-doors', [1582, 300], { id: 'yc-walk-in-3' }),
    ],
    label: [1400, 240],
  },
  {
    name: 'Cargo Docks',
    nodes: [
      fitted('Docks warehouse', [1662, 220], 10, docksWarehouse({ C, w: m(80), d: m(67) })),
      fitted('Long shed', [1716, 338], 24, longShed({ C, w: m(125), d: m(40) })),
      fitted('Terminal', [1960, 340], 23.5, terminal({ C, w: m(130), d: m(50) })),
      fitted(
        'Crane hut',
        [1524, 70],
        0,
        hut({ C, id: 'crane-hut', name: 'Crane hut', L: m(30), D: m(24) }),
      ),
    ],
    label: [1720, 280],
  },
  {
    name: 'Dorms', // the image's Worker Barracks (the user's name for them)
    // each block's +z side faces the courtyard; the skybridge joins the west block's upstairs
    // lobby to the north block's stairwell over the corner
    nodes: [
      fitted(
        'Barracks west',
        DORMS.west.c,
        -90,
        barracksBlock({
          C,
          id: 'bw',
          L: m(137),
          D: m(39),
          extra: [
            {
              axis: 'x',
              c: DORMS.west.hz,
              at: r2(DORMS.west.pos[1] - DORMS.bridgeZ),
              w: 2.6,
              y: 3.6,
              h: 2.4,
            },
          ],
        }),
      ),
      fitted(
        'Barracks north',
        DORMS.north.c,
        0,
        barracksBlock({
          C,
          id: 'bn',
          L: m(131),
          D: m(35),
          extra: [
            {
              axis: 'z',
              c: -DORMS.north.hx,
              at: r2(DORMS.bridgeZ - DORMS.north.pos[1]),
              w: 2.6,
              y: 3.6,
              h: 2.4,
            },
          ],
        }),
      ),
      fitted(
        'Barracks south',
        [935.5, 557.5],
        180,
        barracksBlock({ C, id: 'bs', L: m(131), D: m(35) }),
      ),
      group(
        'Skybridge and yard',
        dormsYard({
          C,
          x0: r2(DORMS.west.pos[0] + DORMS.west.hz),
          x1: r2(DORMS.north.pos[0] - DORMS.north.hx),
          z: DORMS.bridgeZ,
          yard: [...old(182, 208), ...old(252, 233)],
        }),
      ),
    ],
    label: [870, 505],
  },
  {
    name: 'Main Warehouse',
    nodes: [
      fitted('Warehouse building', [1318.5, 489.5], 10, mainWarehouse({ C, w: m(248), d: m(131) })),
      // its roller door east, to the warehouse's west road
      fitted(
        'Rack shed',
        [1115.5, 465], // south of the image's, off the west road's loop
        90,
        rackShed({ C, id: 'rack-shed', L: m(65), D: m(29) }),
      ),
    ],
    label: [1312, 600],
  },
  {
    name: 'Shipyard Workshop',
    nodes: [
      fitted('Workshop', [1712, 525], 15, shipyardWorkshop({ C })),
      fitted('Steel shed', [1859, 432], 15, steelShed({ C, w: m(100), d: m(45) })),
      // the dry dock where the image's paint shop and quay store stood (the user's call)
      group('Dry dock', dryDock({ C }), { pos: [DOCK_SHIFT[0], 0, DOCK_SHIFT[1]] }),
    ],
    label: [1760, 420],
  },
  {
    name: 'Maintenance Facility',
    // square to the map (the user's call), not at the image's few degrees
    nodes: [
      fitted('Garage', [711.5, 676], 0, maintenanceGarage({ C, L: mi(93), D: mi(102) })),
      fitted('Workshop', [874.5, 722.5], 0, maintenanceShop({ C, L: m(168), D: m(85) })),
      fitted('Oil store', [712.5, 753.5], 0, oilStore({ C, L: m(41), D: m(23) })),
    ],
    extra: [placedAt('gantry-crane', [1007, 733], { id: 'maintenance-rig' })],
    label: [900, 660],
  },
  {
    name: 'Harbor Offices',
    nodes: [movedWhole('Harbor building', harborOffices({ C }))],
    label: [1265, 685],
  },
  {
    name: 'Storage Sheds',
    nodes: [
      fitted('Shed 1', [1607.6, 793], 8, storageShedOne({ C, L: m(92), D: m(82) })),
      // apart from the image's spots: both at their size, Shed 1's open bay reached into Shed 2
      // its racks need its length; its depth at the image's size leaves the huts room
      fitted('Shed 2', [1747, 812], 8, storageShedTwo({ C, L: m(120), D: mi(95) })),
      // turned along the strip south of Shed 2: their line wouldn't fit between it and the shore
      fitted('Huts', [1800, 900], 98, storageHuts({ C, L: m(45), D: m(60) })),
    ],
    label: [1690, 700],
  },
  {
    name: 'North Checkpoint',
    nodes: [group('Checkpoint', checkpoint({ C, rx: img(1062, 0)[0], w: 8 }))],
    extra: [
      // the booth keeps its 5.85 m from the barrier's line (the checkpoint is built in meters)
      prefab(
        'guard-booth',
        r2(img(1062, 0)[0] + 5.85),
        img(0, 40)[1],
        { id: 'cp-booth', yaw: 90 },
        0.2,
      ),
      placedAt('jersey-barrier', [1052, 30], { id: 'cp-barrier-1' }, 0.2),
      placedAt('jersey-barrier', [1066, 45], { id: 'cp-barrier-2' }, 0.2),
      placedAt('jersey-barrier', [1055, 58], { id: 'cp-barrier-3', yaw: 20 }, 0.2),
    ],
    label: [1060, 20],
  },
  // The radar tower (the user's call): on a knoll in the north-west woods, a landmark over
  // the west, away from the other places.
  {
    name: 'Radar Tower',
    nodes: [
      group('Radar tower', radarTower({ C }), { pos: [r2(KNOLL.x), KNOLL.top, r2(KNOLL.z)] }),
    ],
    label: [640, 272], // before its door, on the knoll's top
    labelY: 3,
  },
  // The coast guard station (a secondary POI, the user's call): on the point at the coast
  // loop's bend, its boat shed toward the sea; well clear of the other places.
  {
    name: 'Coast Guard',
    nodes: [fitted('Coast guard station', [800, 922], 0, coastGuard({ C }))],
    label: [790, 880],
  },
  // The old quay ruins (the user's call): a covered way along the shore from the coast guard
  // to the pilot station, so teams going for the Maintenance Facility have another way round
  // than the open map edge.
  {
    name: 'Old Quay',
    nodes: [fitted('Old quay', [975, 1010], 25, oldQuay({ C }))],
    label: [975, 990],
  },
  // Minis (the user's calls): the beached trawler in the cove west of the coast guard, bow
  // to the water and its gangplank on the land side; the cash van crash in the open on the
  // long avenue between the Main Warehouse and the Harbor Offices.
  {
    name: 'Trawler',
    nodes: [fitted('Trawler', [610, 985], 90, trawler({ C }))],
    label: [610, 960],
  },
  // The boat jetty (the user's call, in place of a spawn the east headland didn't suit): off
  // the rocks into the bay, the launch tied up on its south side; the Boat extraction.
  {
    name: 'Boat Jetty',
    nodes: [
      turned('Boat jetty', boatJetty({ C }), JETTY_AT, [-1, 0]),
      // the boatman's cabin on the rocks north-east of the landing (the user moved it there),
      // its front door to the north
      turned(
        'Jetty cabin',
        cabin({ C, id: 'jetty-cabin', name: 'Jetty cabin' }),
        old(768, 465),
        [0, 1],
      ),
    ],
    label: [2075, 1062],
  },
  // The tower crane by the storage sheds (the user's call, where the image's big yellow
  // lattice crane stands; the user placed its foot): the jib out east-south-east, as the
  // image's points, over the yard. Not climbable.
  {
    name: 'Tower Crane',
    nodes: [turned('Tower crane', towerCrane({ C }), old(535.5, 297.5), [0.949, 0.316])],
    label: [1610, 700],
  },
  // The truck yard (the user's push for density: the small buildings the image shows round
  // the Main Warehouse; scripts/port-truckyard.mjs). Placed off the roads they front, so they
  // follow the scale.
  {
    name: 'Truck Yard',
    nodes: truckYard(),
    label: [1450, 470],
  },
  // The east quay cluster (the user's call: the image's small buildings between the Shipyard
  // and the east quay; scripts/port-eastquay.mjs), a row along the quay, fronts to the water.
  // North of the image's spots: the dry dock, moved whole at this scale, stands on them.
  {
    name: 'East Quay',
    nodes: [
      turned(
        'Chandlery',
        chandlery({ C, id: 'chandlery', name: 'Chandlery' }),
        img(1964, 427),
        [0, -1],
      ),
      turned(
        'Net store',
        netStore({ C, id: 'net-store', name: 'Net store' }),
        img(1964, 474),
        [0, -1],
      ),
      turned(
        'Harbor office',
        hut({ C, id: 'harbor-office', name: 'Harbor office', L: 8, D: 6 }),
        img(1964, 521),
        [0, -1],
      ),
    ],
    label: [2000, 470],
  },
  // The back lane (the user's call: the image's small buildings between the Maintenance
  // Facility and the Harbor Offices; scripts/port-backlane.mjs): three unlike neighbors along
  // the road, each at its own setback.
  {
    name: 'Back Lane',
    nodes: [
      turned('Welding shop', weldingShop({ C, id: 'welding' }), img(898.6, 816), [1, 0]),
      turned('Tire shop', tireShop({ C, id: 'tires' }), img(940, 812), [1, 0]),
      turned('Scrap yard', scrapYard({ C, id: 'scrap' }), img(993, 821.4), [1, 0]),
    ],
    label: [950, 790],
  },
  // The west hamlet (the user's call: the image's small buildings at the ring road's west bend,
  // by the West extraction): the orange-roofed house with its shed, the garage by the bend,
  // the shed above the ring house. Placed off the road; fronts to it.
  {
    name: 'Hamlet',
    nodes: [
      turned(
        'Hamlet house',
        house({ C, id: 'hamlet-house', name: 'House', L: 12, D: 8 }),
        old(81.5, 154.9),
        [1, 0],
      ),
      turned(
        'Hamlet shed',
        hut({ C, id: 'hamlet-shed', name: 'Shed', L: 8, D: 6 }),
        old(62.4, 155.6),
        [1, 0],
      ),
      turned(
        'Hamlet garage',
        hut({ C, id: 'hamlet-garage', name: 'Garage', L: 8, D: 6 }),
        old(104.1, 150.5), // north of the knoll's slope
        [1, 0],
      ),
      turned(
        'Hamlet store',
        hut({ C, id: 'hamlet-store', name: 'Store', L: 9, D: 5 }),
        old(102.6, 183.2),
        [1, 0],
      ),
    ],
    label: [611, 330],
  },
  // The radar compound (the user's call; scripts/port-radar.mjs): on the flat at the knoll's
  // north foot, open toward the tower.
  {
    name: 'Radar Compound',
    nodes: [
      group('Compound', radarCompound({ C }), { pos: [r2(KNOLL.x - 1.5), 0, r2(KNOLL.z - 47)] }),
    ],
    label: [640, 100],
  },
  {
    name: 'Cash Van',
    nodes: [fitted('Cash van crash', [1290, 643], 30, cashVanCrash())],
    label: [1290, 625],
  },
  // Small POIs (the user's call): on structures the image shows but doesn't name.
  {
    name: 'Pilot Station',
    nodes: [fitted('Pilot station', [1082, 1097], 0, pilotStation({ C }))],
    label: [1082, 1062],
  },
  {
    name: 'Boathouse',
    nodes: [
      fitted('Boathouse', [1935, 832], 12, boathouse({ C, L: 36, D: 10 })),
      fitted(
        'Shore hut',
        [2010, 800],
        0,
        hut({ C, id: 'shore-hut', name: 'Shore hut', L: 12, D: 9 }),
      ),
    ],
    label: [1950, 790],
  },
  {
    name: 'Radio Hut',
    // in off the north edge's rise
    nodes: [fitted('Radio hut', [965, 31], 0, radioHut({ C }))],
    label: [965, 52],
  },
];
// Houses and huts the image has between the places.
const HOUSES = [
  // each house's front (its +z side) to the road
  fitted(
    'House ring',
    [643.5, 467],
    90,
    house({ C, id: 'house-ring', name: 'House', L: mi(46), D: mi(37) }),
  ),
  fitted(
    'House north 1',
    [1000, 116.5], // north of the image's, clear of the Customs Office (kept at its size)
    180,
    house({ C, id: 'house-north-1', name: 'House', L: mi(30), D: mi(22) }),
  ),
  fitted(
    'House north 2',
    [1180, 106], // between the Fuel Depot (kept at its size) and the ring road, shallower to fit
    180,
    house({ C, id: 'house-north-2', name: 'House', L: mi(34), D: 6.5 }),
  ),
];

// ---------------------------------------------------------------- vehicles and cargo
// What the image has parked or left between the places: buses, trucks and trailers, cars,
// loose containers, the storage sheds' yard cranes. Cover where the image shows it.
/** The bus's paint by the image: white, or the orange and yellow ones it shows. */
const BUS_PAINT = {
  orange: { paint: '#c96d2e', 'paint-dark': '#9a5222' },
  yellow: { paint: '#d8c24a', 'paint-dark': '#a8962f' },
};
/** A city bus at an image point, its length along the traced angle (the prefab runs along z). */
const bus = (id, c, angle, paint) =>
  placedAt('city-bus', c, {
    id,
    yaw: r2(90 - angle),
    ...(paint ? { colors: BUS_PAINT[paint] } : {}),
  });
/** A placed prefab at an image point, turned (degrees, clockwise as the image shows it). */
const parked = (name, id, c, angle = 0, y = 0) =>
  placedAt(name, c, { id, ...(angle ? { yaw: r2(-angle) } : {}) }, y);
const CLUTTER = [
  bus('bus-1', [768, 325], 90),
  bus('bus-2', [886, 318], 0),
  bus('bus-3', [892, 367], 0, 'orange'),
  bus('bus-4', [1044, 216], 90),
  bus('bus-5', [741, 500], 90),
  bus('bus-6', [632, 518], 90),
  bus('bus-7', [922, 611], 0),
  bus('bus-8', [1088, 756], 90, 'yellow'),
  bus('bus-9', [1053, 780], 90),
  bus('bus-11', [1588, 598], 20),
  bus('bus-12', [1361, 658], 0),
  bus('bus-14', [2014, 470], 80),
  bus('bus-15', [1127, 850], 90), // west of the image's, clear of the Harbor Offices
  // trucks and trailers (the prefabs run along their z: a turn of 90 lays them east–west)
  parked('openable-truck', 'truck-yard-gate', [1392, 78], 0, 0.45),
  parked('semi-tractor', 'tractor-crane-pier', [1535, 111]),
  parked('container-truck', 'truck-barracks', [1121, 558]),
  parked('container-truck', 'truck-avenue', [1247, 621], 90),
  parked('openable-truck', 'truck-storage', [1706, 700], 90, 0.45),
  parked('semi-tractor', 'tractor-storage', [1790, 905]),
  parked('container-truck', 'truck-storage-pier', [1875, 844]),
  parked('openable-truck', 'truck-fuel', [1152, 350], 90, 0.45),
  // cars
  // east of the image's row, clear of the maintenance workshop (moved east, at its size)
  ...[995, 1005, 1015, 1025].map((x, k) => parked('car', `car-maintenance-${k + 1}`, [x, 680])),
  parked('car', 'car-ring', [591, 500]),
  parked('car', 'car-fuel-1', [1112, 322]),
  parked('car', 'car-fuel-2', [1124, 322]),
  // loose containers by the yard and the storage sheds' yard cranes
  parked('shipping-container-closed-doors', 'loose-can-2', [1495, 385], 90),
  placedAt('gantry-crane', [1867, 740], { id: 'storage-crane-2', yaw: -15 }),
];

// The second ship, moored at the storage sheds' pier: a hull to see, not to board.
function mooredShip() {
  // scenery, so it follows the image's size
  const nodes = [
    { id: 'moored-hull', ...box(r2(-75 * K), r2(-13 * K), r2(75 * K), r2(13 * K), BED, 6, C.hull) },
    {
      id: 'moored-house',
      ...box(r2(-72 * K), r2(-11 * K), r2(-56 * K), r2(11 * K), 6, 16, C.superstructure),
    },
    {
      id: 'moored-cargo-1',
      ...box(r2(-48 * K), r2(-10 * K), r2(-8 * K), r2(10 * K), 6, 11.6, C.container[1]),
    },
    {
      id: 'moored-cargo-2',
      ...box(r2(0 * K), r2(-10 * K), r2(40 * K), r2(10 * K), 6, 8.8, C.container[0]),
    },
  ];
  const rad = (13.9 * Math.PI) / 180;
  return turned('Moored ship', nodes, img(1747.5, 1011), [Math.cos(rad), Math.sin(rad)]);
}
// A small pier in the harbor, south of the quay (it starts past the quay's face).
const harborPier = (() => {
  const [x0, x1] = [img(1316, 0)[0], img(1333, 0)[0]];
  // its land end on the first sea corner (the shore's face fills the cell before it)
  let z = ORIGIN[1] + CELL * Math.round((old(0, 398)[1] - 10 - ORIGIN[1]) / CELL);
  while (inLand(x0, z) || inLand(x1, z)) z += CELL;
  return group('Harbor pier', [
    { id: 'harbor-pier', ...box(x0, z, x1, img(0, 947)[1], BED, 0, C.concrete) },
  ]);
})();

// ---------------------------------------------------------------- roads
// Traced from the image's road surfaces (centerlines, in px). Roads meet at named junctions
// (J): a road that joins another ends on the very point the other passes through, so every
// connection is exact. Widths in m.
const J = {
  checkpoint: [1062, 78], // the north road, the checkpoint road and the center road
  yardNorth: [1257, 89], // the north road, the dock street, the yard's west road
  yardEast: [1360, 102], // the dock street and the yard's east road
  docksNorth: [1605, 108], // the dock street and the docks road
  ringUpper: [728, 335], // the ring and the upper avenue
  ringLane: [606, 401], // the ring and the barracks lane
  west: [575, 597], // the ring, the long avenue and the west exit
  centerUpper: [1062, 359], // the center road and the upper avenue
  centerLane: [1062, 402], // the center road and the barracks lane
  centerAvenue: [1062, 628], // the center road and the long avenue
  southAvenue: [1108, 630], // the south road and the long avenue
  warehouseNW: [1148, 364], // a point on the upper avenue
  warehouseSW: [1134, 568], // the warehouse's west and south roads
  centerShed: [1062, 420], // the center road and the warehouse's west road
  warehouseShed: [1148, 420], // the warehouse's west road's corner by the shed
  shedLink: [1103, 361.4], // the upper avenue and the link down to the shed's loop
  loopLink: [1103, 405.8], // the warehouse's west road and the link up to the upper avenue
  shedAvenue: [1150, 632], // the warehouse's west road and the long avenue
  yardUpper: [1257, 370], // the yard's west road and the upper avenue
  yardDocks: [1595, 265], // the docks road and the end of the yard's inner road
  warehouseNorth: [1361, 384], // the upper avenue and the drive to the warehouse's north side
  crossTop: [1529, 452], // the upper avenue and the cross road down the median's west side
  docksCurve: [1564, 454], // the docks road's end, square on the upper avenue's corner arc
  eastStart: [1530, 618], // the cross road and the east road's start
  hookFoot: [1572, 623], // the east road and the foot of the upper avenue
  craneFork: [1543, 684], // the cross road, the long avenue's end and the crane lane
  linkEast: [1529, 526], // the cross road and the link from the warehouse's east side
  laneTop: [1490, 419], // the upper avenue and the warehouse's east lane
  laneLink: [1490, 525], // the warehouse's east lane and that link
  ringStreet: [865, 862], // the ring and the street to the harbor
  ringLoop: [835, 853], // the ring and the coast loop
  harborStreet: [1108, 860], // the street and the south road
  ringSouth: [1107, 952], // the ring and the south road
};
const road = (id, width, px, name) => ({
  id,
  ...(name ? { name } : {}),
  // lane widths shrink with the map, never under 5 m
  width: Math.max(5, Math.round(width * K * 2) / 2),
  points: px.map((p) => img(...(typeof p === 'string' ? J[p] : p))),
  ...(width < 9 ? { color: C.service } : {}),
});
// Where roads meet, one passes through and the others end on it (in its middle, which
// covers their ends); no two meet end to end, whose square ends would leave a wedge of
// ground (the user's report). A through road runs on a few meters past a junction where it
// would otherwise end there.
const ROADS = [
  road(
    'ring-road',
    12,
    [
      [1262, 93],
      'yardNorth',
      [1200, 84],
      [1150, 80],
      [1100, 78],
      'checkpoint',
      [1000, 74],
      [950, 76],
      [900, 85],
      [860, 100],
      [820, 118],
      [790, 135],
      [765, 160],
      [748, 190],
      [738, 230],
      [732, 270],
      [730, 305],
      'ringUpper',
      [718, 352],
      [700, 365],
      [670, 378],
      [636, 390],
      'ringLane',
      [590, 412],
      [578, 432],
      [575, 480],
      [576, 540],
      'west',
      [552, 630],
      [546, 670],
      [548, 705],
      [560, 735],
      [600, 768],
      [660, 794],
      [720, 812],
      [780, 832],
      'ringLoop',
      'ringStreet',
      [900, 875],
      [960, 898],
      [1020, 922],
      [1070, 940],
      'ringSouth',
    ],
    'Ring road',
  ),
  road('ne-branch', 8, ['yardNorth', [1268, 50], [1285, 0], [1292, -40]]),
  road(
    'dock-street',
    9,
    ['yardNorth', [1300, 97], 'yardEast', [1450, 106], [1530, 107], 'docksNorth', [1620, 109]],
    'Dock street',
  ),
  road('checkpoint-road', 8, [[1062, -40], 'checkpoint'], 'Checkpoint road'),
  road('center-road', 10, [
    [1062, 62],
    'checkpoint',
    // west of the image's along the Fuel Depot
    [1055, 110],
    [1055, 330],
    'centerUpper',
    'centerLane',
    'centerShed',
    [1062, 520],
    'centerAvenue',
  ]),
  road(
    'upper-avenue',
    10,
    [
      'ringUpper',
      [800, 354],
      [900, 357],
      [1000, 358],
      'centerUpper',
      'shedLink',
      'warehouseNW',
      [1200, 366],
      'yardUpper',
      [1300, 376],
      'warehouseNorth',
      [1420, 398],
      [1450, 408],
      'laneTop',
      [1500, 424], // north of the image's, clear of the warehouse's corner
      'crossTop',
      // Along the median's north end, then straight down its east side to the east road (the
      // user's floors). It stops just past the cross road now: the Shipyard Workshop, kept at
      // its size at this scale, covers the image's hook down the median.
      [1572, 455],
    ],
    'Upper avenue',
  ),
  road('west-exit', 9, ['west', [520, 600], [440, 600]], 'West exit'),
  road(
    'long-avenue',
    12,
    [
      [548, 597],
      'west',
      [650, 594],
      [750, 603],
      [850, 620],
      [950, 628],
      [1010, 629],
      'centerAvenue',
      'southAvenue',
      'shedAvenue',
      [1250, 637],
      [1350, 652],
      [1420, 663],
      [1451, 676],
      [1494, 683],
      'craneFork',
    ],
    'Long avenue',
  ),
  // From the cross road at the big junction east past the shipyard (the user's floors).
  road(
    'east-road',
    12,
    [
      'eastStart',
      'hookFoot',
      [1650, 632],
      [1750, 664],
      [1850, 695],
      [1950, 725],
      [2010, 748],
      [2090, 792],
      [2180, 835],
      [2260, 870],
    ],
    'East road',
  ),
  // Straight down the median's west side from the upper avenue to the big junction (the
  // user's floors).
  road(
    'cross-road',
    9,
    // it stops at the fork: below it the Harbor Offices and Shed 1, kept at their size at this
    // scale, leave no room for it
    ['crossTop', 'linkEast', 'eastStart', 'craneFork'],
    'Storage road',
  ),
  // From the cross road by the tank east through the crane yard, the long avenue's way on.
  road('crane-lane', 8, ['craneFork', [1724, 722]]),
  // From the center road over the shed's north end and down the warehouse's west side to
  // the long avenue (the user's fixes: it turns here rather than running on north, and runs
  // straight off the center road).
  road('warehouse-west', 8, [
    'centerShed',
    'loopLink',
    [1125, 405],
    'warehouseShed',
    [1148, 460],
    // in round the warehouse's south-west corner
    [1146, 500],
    'warehouseSW',
    'shedAvenue',
  ]),
  // The link from the upper avenue down to the warehouse's west road (the user's fix).
  road('shed-link', 6, ['shedLink', 'loopLink']),
  // The yard's inner road: down from dock street and east to the docks road, an L (the user's
  // markers).
  road('yard-road-east', 8, ['yardEast', [1361, 262], 'yardDocks']),
  road('docks-road', 8, [
    'docksNorth',
    // west of the image's, clear of the docks warehouse and the Shipyard Workshop
    [1595, 200],
    'yardDocks',
    [1600, 290],
    [1624, 345],
    [1606, 404],
    [1591, 436],
    'docksCurve',
  ]),
  road(
    'south-road',
    9,
    ['southAvenue', [1108, 700], 'harborStreet', 'ringSouth', [1107, 1000], [1108, 1045]],
    'South road',
  ),
  road('harbor-street', 8, ['ringStreet', [920, 856], [1000, 857], 'harborStreet']),
  road('coast-loop', 7, [
    'ringLoop',
    [838, 878],
    // north of the image's, clear of the Coast Guard station (kept at its size)
    [815, 890],
    [770, 896],
    [700, 892],
    [640, 886],
    [590, 895],
    [560, 905],
  ]),
];

// ---------------------------------------------------------------- spawns and extracts
// Spawn points round the edge, kept off the places' buildings (the generator prints each
// one's nearest). A raid with six parties picks six at least SPAWN_GAP apart (PvP's picking, not
// built); PvE picks one. The extractions are the image's four and the boat jetty's.
// None for now (the user's call): the layout is still being edited, and spawns, their cover
// and the sight blocks between them come back once it settles. Entries: [id, x, z, yaw], laid
// out at 0.45 (they go through `old`).
const SPAWNS_LAID_OUT = [];
const SPAWNS = SPAWNS_LAID_OUT.map(([id, x, z, yaw]) => [id, ...old(x, z), yaw]);
/** How far apart a six-party raid's spawns are, and a spawn from the extractions it can't use. */
const SPAWN_GAP = r2(150 * K);
/**
 * Each spawn's hard cover: a container lying across the way in, 7 m in front, so a party
 * starts out of sight of the middle with a way along the edge either side of it.
 */
const spawnCover = SPAWNS.map(([id, x, z, yaw]) => {
  const a = (yaw * Math.PI) / 180;
  // yaw 0 faces −z; the facing in the map is (−sin, −cos)
  const [fx, fz] = [-Math.sin(a), -Math.cos(a)];
  return prefab('shipping-container-sealed', r2(x + fx * 7), r2(z + fz * 7), {
    id: `cover-${id}`,
    // the container runs along its z: turn it across the facing
    yaw: r2(yaw + 90),
  });
});
/**
 * Containers across the sightlines between neighboring spawns that would see each other at
 * eye height (checked by raycast in the sim): one at each line's middle, laid across it.
 */
/** Pairs of neighboring spawns [a, b, where along the line (0.5)]; none while there are none. */
const SIGHT_BLOCKS = [];
const spawnAt = Object.fromEntries(SPAWNS.map(([id, x, z]) => [id, [x, z]]));
const sightBlocks = SIGHT_BLOCKS.map(([a, b2, t = 0.5], k) => {
  const [ax, az] = spawnAt[a];
  const [bx, bz] = spawnAt[b2];
  const len = Math.hypot(bx - ax, bz - az);
  const [px, pz] = [-(bz - az) / len, (bx - ax) / len];
  return prefab('shipping-container-sealed', r2(ax + (bx - ax) * t), r2(az + (bz - az) * t), {
    id: `sight-block-${k + 1}`,
    yaw: r2((Math.atan2(px, pz) * 180) / Math.PI),
  });
});
const EXTRACTS = [
  { id: 'north', name: 'North Checkpoint', r: [...old(278, 6), ...old(290, 14)] },
  { id: 'west', name: 'West Extraction', r: [...old(8, 256), ...old(16, 268)] },
  { id: 'east', name: 'East Extraction', r: [...old(780, 352), ...old(788, 368)] },
  { id: 'south', name: 'South Extraction', r: [...old(312, 480), ...old(340, 494)] },
  // on the jetty's head and the launch beside it, from the launch's deck (a step down)
  {
    id: 'boat',
    name: 'Boat',
    r: [
      JETTY_AT[0] - JETTY.L,
      JETTY_AT[1] - JETTY.W / 2,
      JETTY_AT[0] - JETTY.L + 12,
      JETTY_AT[1] + 4.4,
    ],
    y: JETTY.boatDeck,
  },
];
const center = ([x0, z0, x1, z1]) => [(x0 + x1) / 2, (z0 + z1) / 2];

// ---------------------------------------------------------------- build

/**
 * Natural ground the image shows gray (rock), left unpaved: the south-west shore below the
 * ring, the east headland's rocks, the cliff by the west exit. In the image's pixels.
 */
const UNPAVED_PX = [
  [
    [380, 700],
    [540, 700],
    [560, 740],
    [600, 770],
    [700, 815],
    [800, 850],
    [900, 890],
    [1000, 925],
    [1095, 960],
    [1095, 1220],
    [380, 1220],
  ],
  [
    [1995, 690],
    [2240, 690],
    [2240, 1220],
    [1900, 1220],
    [1900, 860],
    [1990, 850],
  ],
  [
    [380, 280],
    [575, 280],
    [575, 575],
    [520, 575],
    [520, 700],
    [380, 700],
  ],
];
const UNPAVED = UNPAVED_PX.map((poly) => poly.map(([x, y]) => img(x, y)));
function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
/** The ground as the game grades it under the roads (gradeRoads), for laying the paving. */
const graded = (() => {
  const def = {
    minX: ORIGIN[0],
    minZ: ORIGIN[1],
    cellSize: CELL,
    cols: COLS,
    rows: ROWS,
    heights: ground.heights.flat(),
  };
  lib.gradeRoads(def, def.heights, ROADS);
  return new lib.HeightGrid(def);
})();
// The paving: the reference image's paved blocks traced as clean rectangles, less the green
// inside them (scripts/port-paving.mjs), one layer (they never overlap), under the roads' lift.
const PAVING_TOP = 0.03;
const pavingGroup = group(
  'Paving',
  pavingRects({
    cell: CELL,
    origin: ORIGIN,
    cols: COLS,
    rows: ROWS,
    fromImage: img,
    paveable: (x, z) => {
      const h = height(x, z);
      // Only where the ground lies flat at 0 once the roads are graded (as the game grades
      // them), so the paving is never level with the ground or under it.
      if (h < -0.01 || h > 0.01) return false;
      if (UNPAVED.some((poly) => inPoly(poly, x, z))) return false;
      return [-1, 0, 1].every((dx) =>
        [-1, 0, 1].every((dz) => Math.abs(graded.heightAt(x + dx, z + dz)) < 0.005),
      );
    },
  })
    // Split at the renderer's chunk lines (CHUNK, 32 m, from the terrain's origin), so a
    // long strip doesn't stretch one chunk's bounds and get it drawn from far off.
    .flatMap(([x0, z0, x1, z1]) => {
      const cut = (a, b, o) => {
        const out = [];
        let s = a;
        for (let c = o + Math.ceil((a - o) / 32 + 1e-9) * 32; c < b; c += 32) {
          out.push([s, c]);
          s = c;
        }
        out.push([s, b]);
        return out;
      };
      return cut(x0, x1, ORIGIN[0]).flatMap(([a, b]) =>
        cut(z0, z1, ORIGIN[1]).map(([c, d]) => [a, c, b, d]),
      );
    })
    .map(([x0, z0, x1, z1], k) => ({
      id: `paving-${k + 1}`,
      ...box(x0, z0, x1, z1, 0, PAVING_TOP, C.lot, { collide: false }),
    })),
);
/** The truck yard's buildings (see PLACES). */
function truckYard() {
  // along the upper avenue's north edge, from the yard's corner: sheds, the hut, the plate
  const A = img(1300, 376);
  const B = img(1490, 419);
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const u = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  const north = [u[1], -u[0]];
  const onAvenue = (t, off = 11) => [
    A[0] + u[0] * t + north[0] * off,
    A[1] + u[1] * t + north[1] * off,
  ];
  const sheds = [9, 20, 31].map((t, k) =>
    turned(`Tally shed ${k + 1}`, tallyShed({ C, id: `tally-${k + 1}` }), onAvenue(t), u),
  );
  return [
    ...sheds,
    turned(
      'Weighbridge hut',
      hut({ C, id: 'weighbridge-hut', name: 'Weighbridge hut', L: 7, D: 5 }),
      onAvenue(42),
      u,
    ),
    turned('Weighbridge', weighbridge({ C, id: 'weighbridge' }), onAvenue(55), u),
    // facing the cross road, backs to the warehouse's east wall
    turned('Lockup court', lockupCourt({ C, id: 'court' }), img(1492.9, 547.1), [0, -1]),
    // west of the warehouse's loading bays, facing the long avenue
    turned('Canteen', canteen({ C, id: 'canteen', name: 'Canteen' }), img(1183, 585.7), [1, 0]),
  ];
}
const placeGroups = PLACES.map((p) => group(p.name, [...p.nodes, ...(p.extra ?? [])]));
const cranes = [
  // two over the ship, placed against it (it keeps its size); the shorter quay has no room
  // for a third clear of the docks warehouse and the gangways
  quayCrane('sts-2', SHIP_T - 67),
  quayCrane('sts-3', SHIP_T - 45),
];
// On the crane pier, its boom out north over the water, its legs straddling the dock street
// (the street's middle 10 m inland of the crane's quay side, between its leg pairs at 3 and
// 17 m).
const DOCK_STREET_Z = img(0, 104)[1];
const northCrane = group('Crane sts-north', stsCraneNodes('sts-north', { cab: true }), {
  pos: [img(1427, 0)[0], 0, r2(DOCK_STREET_Z - 10)],
  yaw: 180,
});

// Everything on the land, for keeping trees and spawns clear.
const solids = [];
function collect(n, ox = 0, oz = 0, yaw = 0) {
  const a = (yaw * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const [px, , pz] = n.pos ?? [0, 0, 0];
  const pos = [ox + px * c + pz * s, 0, oz - px * s + pz * c];
  const turn = yaw + (n.yaw ?? 0);
  if (n.type === 'group') return n.nodes.forEach((k) => collect(k, pos[0], pos[2], turn));
  if (n.type === 'box')
    solids.push({
      ...footprint({ pos, size: n.size, yaw: turn }, n.collide === false ? 1 : 2),
      paving: n.collide === false,
    });
  else if (n.type === 'cylinder')
    solids.push(footprint({ pos, size: [n.radius * 2, 0, n.radius * 2] }, 2));
  else if (n.type === 'prefab') solids.push(footprint({ pos, size: [18, 0, 18] }));
}
[
  ...placeGroups,
  ...HOUSES,
  ...CLUTTER,
  ...spawnCover,
  ...sightBlocks,
  ...cranes,
  northCrane,
  ship,
  pavingGroup,
].forEach((g) => collect(g));

const segDist = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const nearRoad = (x, z, pad) =>
  ROADS.some((r) =>
    r.points.some((p, i) => i > 0 && segDist(x, z, r.points[i - 1], p) < r.width / 2 + pad),
  );

// Trees on the grass, thick where the image has woods: [px box, trees per m²].
const WOODS = [
  [430, 100, 700, 600, 1 / 110],
  [430, 0, 840, 100, 1 / 140],
  [560, 600, 660, 790, 1 / 160],
  [440, 790, 1060, 1000, 1 / 120],
  [1255, 0, 1385, 95, 1 / 140],
  [1075, 95, 1245, 140, 1 / 220],
  [1990, 690, 2180, 1150, 1 / 120],
  [840, 100, 1040, 150, 1 / 260],
];
const trees = [];
for (const [x0, y0, x1, y1, density] of WOODS) {
  const [mx0, mz0] = img(x0, y0);
  const [mx1, mz1] = img(x1, y1);
  const count = Math.round((mx1 - mx0) * (mz1 - mz0) * density);
  for (let k = 0; k < count; k++) {
    const x = mx0 + rand() * (mx1 - mx0);
    const z = mz0 + rand() * (mz1 - mz0);
    if (x < 3 || z < 3 || x > W - 3 || z > D - 3) continue;
    const [lo, hi] = ground.groundRange(x - 3, z - 3, x + 3, z + 3);
    if (lo < -0.01 || hi > 0.5) continue;
    if (nearRoad(x, z, 2.5)) continue;
    if (solids.some((f) => inFootprint(f, x, z))) continue;
    if (SPAWNS.some(([, sx, sz]) => Math.hypot(sx - x, sz - z) < 6)) continue;
    if (trees.some((t) => Math.hypot(t.pos[0] - x, t.pos[2] - z) < 4)) continue;
    trees.push(
      prefab(rand() < 0.3 ? 'broadleaf-tree' : 'pine-tree', x, z, {
        id: `tree-${trees.length + 1}`,
        yaw: Math.round(rand() * 360),
      }),
    );
  }
}

// ---------------------------------------------------------------- the in-between
// Cover scattered where nothing stands within GAP m, so no open run goes far (the level
// design's 40 m open-ground cap, measured by the map report). What goes down fits the
// place (roadmap PT-9b): containers and crates on the docks and yard, crates, drums and
// skips at the works and the warehouse, parked cars in rows on the lots and along the
// kerbs, barriers only at the checkpoint and the works, a portacabin only as one works
// area's site office; trees and rocks on the grass. Cheap props only (phone budget), kept
// off the buildings, trees, spawns, extractions and the ship's gangways.
/** The areas' kits, by the image's pixels; the first that holds a spot wins, else a lot. */
const KIT_AREAS = [
  ['checkpoint', [990, 0, 1140, 120]],
  ['yard', [1250, 0, 2100, 400]],
  ['warehouse', [1095, 370, 1590, 640]],
  ['works', [1590, 400, 2120, 720], 'shipyard'],
  ['works', [630, 610, 1110, 800], 'maintenance'],
  ['works', [1520, 700, 1960, 960], 'storage'],
].map(([kit, [x0, y0, x1, y1], site]) => ({ kit, r: [...img(x0, y0), ...img(x1, y1)], site }));
const kitAt = (x, z) =>
  KIT_AREAS.find(({ r: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1) ?? {
    kit: 'lot',
  };
/** The works areas that have their site office already. */
const siteOffices = new Set();
const GAP = 9;
const STEP = 6;
const rectDist = (f, x, z) => {
  const dx = x - f.x;
  const dz = z - f.z;
  const lx = Math.abs(dx * f.c - dz * f.s) - f.hx;
  const lz = Math.abs(dx * f.s + dz * f.c) - f.hz;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0));
};
const covers = solids.filter((f) => !f.paving);
const pavings = solids.filter((f) => f.paving);
const coverPts = trees.map((t) => [t.pos[0], t.pos[2]]);
const nearestRoad = (x, z) => {
  let best = { d: Infinity };
  for (const r of ROADS)
    for (let i = 1; i < r.points.length; i++) {
      const d = segDist(x, z, r.points[i - 1], r.points[i]);
      if (d < best.d) best = { d, r, a: r.points[i - 1], b: r.points[i] };
    }
  return best;
};
const zoneNear = (x, z, pad) =>
  EXTRACTS.some(
    ({ r: [x0, z0, x1, z1] }) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad,
  );
const scatter = [];
/**
 * Pieces already down, [x, z, radius], so a new one never lands on one (their radii apart),
 * a building (its radius, 3 m at least) or a tree (3 m). Most pieces are 2.5 m round.
 */
const pieces = [];
const RADIUS = {
  'shipping-container-stacked': 4.4,
  portacabin: 3.3,
  car: 2.3,
  crate: 1.4,
  'city-bus': 6.2,
  'armored-van': 4.3,
  'jersey-barrier': 1.6,
  'cable-drum': 1,
  'concrete-bag-pallet-1': 1.2,
  'steel-barrel': 0.5,
  'traffic-cone': 0.3,
  'wheelie-bin': 0.6,
  'electrical-cabinet': 0.7,
  'skip-bin': 2,
  'lumber-stack': 2.5,
  'concrete-wall-panel': 1.8,
  'sandbag-wall': 1.6,
  'barrier-block': 1,
  'ad-shelter': 2.5,
  'planter-screen': 1.3,
  'wood-pallet-boxes': 0.9,
  'steel-barrel-pallet-1': 1,
  'flat-pack-stack': 0.8,
  'stock-crate': 0.9,
  'cable-drum-small': 0.6,
  'bush-tall': 1.2,
  bush: 1,
  log: 2.6,
  'log-pile': 2.6,
  rock: 1.2,
  'rock-large': 2.2,
  'container-truck': 8,
  'openable-truck': 8,
  'truck-openable': 4.5,
  'semi-tractor': 4,
  'shipping-container-sealed': 6.2,
  'shipping-container-closed-doors': 6.2,
  'shipping-container-closed-end': 6.2,
  'shipping-container-open-no-doors': 6.2,
  'gantry-crane': 8.5,
};
const radiusOf = (name) => RADIUS[name] ?? 2.5;
const treePts = trees.map((t) => [t.pos[0], t.pos[2]]);
/** `clear` is the room kept from buildings: a dive's 3 m on open ground, less in a road. */
const fitsAt = (qx, qz, r = 2.5, clear = 3) => {
  const [lo, hi] = ground.groundRange(qx - 3, qz - 3, qx + 3, qz + 3);
  return (
    lo > -0.01 &&
    hi < 0.3 &&
    qx > 6 &&
    qz > 8 &&
    qx < W - 6 &&
    qz < D - 6 &&
    !covers.some((f) => rectDist(f, qx, qz) < Math.max(clear, r)) &&
    !pieces.some(([cx, cz, cr]) => Math.hypot(cx - qx, cz - qz) < cr + r) &&
    !treePts.some(([cx, cz]) => Math.hypot(cx - qx, cz - qz) < 3) &&
    !SPAWNS.some(([, sx, sz]) => Math.hypot(sx - qx, sz - qz) < 12) &&
    !zoneNear(qx, qz, 6)
  );
};
const place = (plan) => {
  for (const [name, qx, qz, yaw, y = 0] of plan) {
    scatter.push(
      prefab(name, r2(qx), r2(qz), { id: `cover-${scatter.length + 1}`, yaw: r2(yaw) }, y),
    );
    pieces.push([qx, qz, radiusOf(name)]);
    coverPts.push([qx, qz]);
  }
};
// Road scenes staggered along the roads (level-design.md, principle 5; the user's push for
// Silver Creek's density): a lone car at the kerb never broke a line down a road, so the
// bigger roads get small scenes that reach part way across it instead, every SCENE_GAP m,
// sides alternating, always leaving a lane: a pile-up, roadworks, a stalled bus, a van with
// its load spilt. Lanes under SCENE_WIDTH keep a single car every ROAD_GAP m. Each scene is
// laid out in the road's frame: [prefab, along, across (toward its side), turn from the road].
const ROAD_GAP = 38;
const SCENE_GAP = 24;
const SCENE_WIDTH = 7;
const ROAD_SCENES = {
  pileup: [
    ['car', 0, 1.2, 38],
    ['car', 4.6, 0.2, -24],
    ['steel-barrel', -2.8, 2.4, 0],
  ],
  roadworks: [
    ['jersey-barrier', -1.4, 0.4, 60],
    ['jersey-barrier', 1.4, 0.4, -60],
    ['cable-drum', 0, 2.6, 90],
    ['stock-crate', 3.6, 2.4, 10],
    ['traffic-cone', -4.2, 0.9, 0],
  ],
  bus: [
    ['city-bus', 0, 1.4, 28],
    ['steel-barrel', -7, 2.6, 0],
  ],
  van: [
    ['armored-van', 0, 1.2, 34],
    ['stock-crate', -5.2, 2.2, 20],
    ['steel-barrel', -4, 0.4, 0],
  ],
};
/** Which scenes suit where the road is (by the area kit there). */
const scenesFor = (kit) =>
  kit === 'works' || kit === 'checkpoint'
    ? ['roadworks', 'roadworks', 'pileup']
    : kit === 'yard'
      ? ['van', 'pileup', 'roadworks']
      : ['pileup', 'pileup', 'bus', 'van', 'roadworks'];
for (const r of ROADS) {
  const scenes = r.width >= SCENE_WIDTH;
  const gap = scenes ? SCENE_GAP : ROAD_GAP;
  let side = 1;
  let next = gap / 2;
  let walked = 0;
  for (let i = 1; i < r.points.length; i++) {
    const [ax, az] = r.points[i - 1];
    const [bx, bz] = r.points[i];
    const len = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / len, (bz - az) / len];
    const roadYaw = (Math.atan2(ux, uz) * 180) / Math.PI;
    while (next <= walked + len) {
      const t = next - walked;
      const [cx, cz] = [ax + ux * t, az + uz * t];
      // the across axis points toward the scene's side of the road
      const at = (a, c, sd) => [cx + ux * a - uz * sd * c, cz + uz * a + ux * sd * c];
      let plan;
      if (scenes) {
        const pick = scenesFor(kitAt(cx, cz).kit);
        const scene = ROAD_SCENES[pick[Math.floor(rand() * pick.length)]];
        const sided = (sd) =>
          scene.map(([name, a, c, turn]) => [
            name,
            ...at(a, Math.min(c, r.width / 2 - 1), sd),
            roadYaw + turn * sd,
          ]);
        // in a road a scene only has to clear the buildings; it takes the other side if
        // its own is blocked
        const fits = (pl) => pl.every(([name, px, pz]) => fitsAt(px, pz, radiusOf(name), 0.5));
        plan = [sided(side), sided(-side)].find(fits);
        if (plan) place(plan);
        side = -side;
        next += gap;
        continue;
      } else {
        const off = r.width * 0.22;
        const barriers = ['works', 'checkpoint'].includes(kitAt(cx, cz).kit) && rand() < 0.5;
        const yaw = roadYaw + 45 * side;
        const y = (yaw * Math.PI) / 180;
        const [qx, qz] = at(0, off, side);
        plan = !barriers
          ? [['car', qx, qz, yaw]]
          : [
              ['jersey-barrier', qx, qz, yaw + 90],
              ['jersey-barrier', qx + Math.sin(y) * 3.1, qz + Math.cos(y) * 3.1, yaw + 90],
            ];
      }
      if (plan.every(([name, px, pz]) => fitsAt(px, pz, radiusOf(name)))) place(plan);
      side = -side;
      next += gap;
    }
    walked += len;
  }
}

/** What a kit puts down at a paved spot: [prefab, x, z, yaw, y?] each. */
function kitPlan(area, px, pz, turn, road) {
  const k = rand();
  const a = (turn * Math.PI) / 180;
  const [ax, az] = [Math.cos(a), -Math.sin(a)];
  const along = (d) => [px + ax * d, pz + az * d];
  const can = 'shipping-container-stacked';
  if (area.kit === 'checkpoint')
    return k < 0.5
      ? [
          ['barrier-block', px, pz, turn],
          ['barrier-block', ...along(1.4), turn],
          ['barrier-block', ...along(2.8), turn],
        ]
      : [
          ['jersey-barrier', px, pz, turn],
          ['jersey-barrier', ...along(3.1), turn],
        ];
  if (area.kit === 'yard') {
    // containers set down singly, two high and in pairs
    if (k < 0.35) return [[can, px, pz, turn]];
    if (k < 0.6)
      return [
        [can, px, pz, turn],
        [can, px, pz, turn, 2.8],
      ];
    return [
      [can, px, pz, turn],
      [can, ...along(3.05), turn],
    ];
  }
  if (area.kit === 'works' || area.kit === 'warehouse') {
    // one portacabin per works area, as its site office
    if (area.kit === 'works' && !siteOffices.has(area.site)) return [['portacabin', px, pz, turn]];
    if (k < 0.42)
      // a stack of plain crates, three and two (not the lootable freight crate: loot is the
      // user's to place, and a searched look is another mesh in every chunk)
      return [
        ['crate', px, pz, turn],
        ['crate', ...along(0.82), turn],
        ['crate', ...along(-0.82), turn],
        ['crate', ...along(0.41), turn, 0.8],
        ['crate', ...along(-0.41), turn, 0.8],
      ];
    if (k < 0.58)
      return [
        ['cable-drum', px, pz, turn],
        ['cable-drum', ...along(2.2), turn],
      ];
    if (k < 0.72) return [['skip-bin', px, pz, turn]];
    if (area.kit === 'warehouse') return [[can, px, pz, turn]];
    return [
      ['jersey-barrier', px, pz, turn],
      ['jersey-barrier', ...along(3.1), turn],
    ];
  }
  // a lot: cars parked side by side, nose to the nearest road; now and then a skip
  if (k < 0.15) return [['skip-bin', px, pz, turn]];
  const len = Math.hypot(road.b[0] - road.a[0], road.b[1] - road.a[1]);
  const [ux, uz] = [(road.b[0] - road.a[0]) / len, (road.b[1] - road.a[1]) / len];
  const yaw = (Math.atan2(ux, uz) * 180) / Math.PI + 90;
  const count = k < 0.55 ? 3 : 2;
  return Array.from({ length: count }, (_, i) => [
    'car',
    px + ux * 2.7 * i,
    pz + uz * 2.7 * i,
    yaw + (rand() - 0.5) * 8,
  ]);
}

for (let z = 10; z < D - 6; z += STEP)
  for (let x = 8; x < W - 6; x += STEP) {
    const px = x + (rand() - 0.5) * STEP * 0.8;
    const pz = z + (rand() - 0.5) * STEP * 0.8;
    const road = nearestRoad(px, pz);
    const turn = rand() * 360;
    // What would go down here: [prefab, x, z, yaw, y].
    let plan;
    if (road.d < road.r.width / 2 + 1) {
      // a wreck or a barrier pair on the road's edge, along it
      const len = Math.hypot(road.b[0] - road.a[0], road.b[1] - road.a[1]);
      const [ux, uz] = [(road.b[0] - road.a[0]) / len, (road.b[1] - road.a[1]) / len];
      const side = rand() < 0.5 ? 1 : -1;
      const off = road.r.width / 2 - 1.6;
      const t = (px - road.a[0]) * ux + (pz - road.a[1]) * uz;
      const [ex, ez] = [road.a[0] + ux * t - uz * off * side, road.a[1] + uz * t + ux * off * side];
      const yaw = (Math.atan2(ux, uz) * 180) / Math.PI + (rand() - 0.5) * 30;
      // parked along the kerb, nose with the traffic; barriers only at the works and checkpoint
      const barriers = ['works', 'checkpoint'].includes(kitAt(ex, ez).kit) && rand() < 0.4;
      plan = !barriers
        ? [['car', ex, ez, yaw]]
        : [
            ['jersey-barrier', ex, ez, yaw + 90],
            ['jersey-barrier', ex + ux * 3.2, ez + uz * 3.2, yaw + 80],
          ];
    } else if (pavings.some((f) => inFootprint(f, px, pz))) {
      plan = kitPlan(kitAt(px, pz), px, pz, turn, road);
    } else if (rand() < 0.65)
      plan = [
        ['broadleaf-tree', px, pz, turn],
        ['pine-tree', px + 4.5, pz + 2, turn],
      ];
    else plan = [['rock-large', px, pz, turn, -0.3]];
    const [, x0, z0] = plan[0];
    if (!plan.every(([name, qx, qz]) => fitsAt(qx, qz, radiusOf(name)))) continue;
    if (covers.some((f) => rectDist(f, x0, z0) < GAP)) continue;
    if (coverPts.some(([cx, cz]) => Math.hypot(cx - x0, cz - z0) < GAP)) continue;
    place(plan);
    if (plan[0][0] === 'portacabin') siteOffices.add(kitAt(plan[0][1], plan[0][2]).site);
  }

const spawnNodes = SPAWNS.map(([id, x, z, yaw]) => ({
  type: 'playerSpawn',
  id,
  pos: [x, r2(groundAt(x, z)), z],
  yaw,
  noExtracts: EXTRACTS.filter((e) => {
    const [ex, ez] = center(e.r);
    return Math.hypot(ex - x, ez - z) < SPAWN_GAP;
  }).map((e) => e.id),
}));

const edge = (id, x0, z0, x1, z1) => {
  const [lo, hi] = ground.groundRange(x0, z0, x1, z1);
  return { id, ...box(x0, z0, x1, z1, lo - 1, hi + 10, '#5a8ab8', { invisible: true }) };
};
const edges = group('Edges', [
  edge('edge-n', -1, -1, W + 1, 0),
  edge('edge-s', -1, D, W + 1, D + 1),
  edge('edge-w', -1, 0, 0, D),
  edge('edge-e', W, 0, W + 1, D),
]);

// The places' names as the report's areas, and the ship's deck between holds 1 and 2.
const deck = shipToMap.at(...SHIP_DECK_SPOT);
const labels = group('Map labels', [
  ...PLACES.map((p) => label(p.name, ...img(...p.label), 'area', p.labelY ?? 0)),
  label('Cargo ship', r2(deck[0]), r2(deck[1]), undefined, SHIP.deck),
]);

const map = {
  formatVersion: 4,
  id: 'port',
  name: 'Port',
  environment: { sky: '#9fb0b8', fogNear: 60, fogFar: 160 },
  terrain: ground.node(
    C.grass,
    // the dry dock's basin: no ground there, its floor and walls are boxes
    Array.from({ length: (DK.x1 - DK.x0) / CELL }, (_, a) =>
      Array.from({ length: (DK.z1 - DK.z0) / CELL }, (_, b) => [
        (DK.x0 - ORIGIN[0]) / CELL + a,
        (DK.z0 - ORIGIN[1]) / CELL + b,
      ]),
    ).flat(),
  ),
  hearingScale: 0.6,
  roads: ROADS,
  nodes: [
    group('Spawns', spawnNodes),
    ...placeGroups,
    group('Houses', HOUSES),
    group('Vehicles and cargo', CLUTTER),
    group('Spawn cover', [...spawnCover, ...sightBlocks]),
    ship,
    ...cranes,
    northCrane,
    mooredShip(),
    harborPier,
    pavingGroup,
    group('Trees', trees),
    group('Scattered cover', scatter),
    group('Shore', shoreFaces()),
    // the sea, less the dry dock's basin (four rectangles round it, none overlapping)
    group(
      'Water',
      [
        [-MARGIN, -MARGIN, W + MARGIN, DK.z0],
        [-MARGIN, DK.z1, W + MARGIN, D + MARGIN],
        [-MARGIN, DK.z0, DK.x0, DK.z1],
        [DK.x1, DK.z0, W + MARGIN, DK.z1],
      ].map(([x0, z0, x1, z1], k) => ({
        type: 'water',
        id: `sea-${k + 1}`,
        pos: [r2((x0 + x1) / 2), SEA, r2((z0 + z1) / 2)],
        size: [r2(x1 - x0), r2(z1 - z0)],
        color: C.water,
      })),
    ),
    edges,
    labels,
  ],
  zones: EXTRACTS.map((e) => {
    const [x0, z0, x1, z1] = e.r;
    return {
      id: e.id,
      name: e.name,
      points: [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
      extraction: { y: r2(e.y ?? groundAt(...center(e.r))), height: 4 },
    };
  }),
};

const raid = {
  formatVersion: 1,
  id: 'port',
  name: 'Port',
  map: 'port',
  duration: 1800,
  order: 4,
  tags: ['test'],
  dev: true,
};

// ---------------------------------------------------------------- checks printed each run

function spawnReport() {
  if (!SPAWNS.length) {
    console.log('spawns: none yet (placed once the layout settles)');
    console.log(`trees: ${trees.length}, scattered cover: ${scatter.length}`);
    return;
  }
  const pts = SPAWNS.map(([id, x, z]) => ({ id, x, z }));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const buildings = solids.filter((f) => !f.paving && f.hx * f.hz > 60);
  const rows = pts.map((p) => {
    const near = Math.min(...pts.filter((q) => q !== p).map((q) => dist(p, q)));
    const bld = Math.min(
      ...buildings.map((f) =>
        Math.max(0, Math.hypot(p.x - f.x, p.z - f.z) - Math.hypot(f.hx, f.hz)),
      ),
    );
    const wet = groundAt(p.x, p.z) > -0.01 ? '' : '  IN THE WATER';
    return `${p.id.padEnd(13)} nearest spawn ${Math.round(near)} m, nearest building about ${Math.round(bld)} m${wet}`;
  });
  let sets = 0;
  let best = 0;
  const rec = (start, chosen) => {
    if (chosen.length === 6) {
      sets++;
      best = Math.max(
        best,
        Math.min(...chosen.flatMap((a, i) => chosen.slice(i + 1).map((b) => dist(a, b)))),
      );
      return;
    }
    for (let i = start; i < pts.length; i++)
      if (chosen.every((c) => dist(c, pts[i]) >= SPAWN_GAP)) rec(i + 1, [...chosen, pts[i]]);
  };
  rec(0, []);
  console.log(rows.join('\n'));
  console.log(
    `six-party picks with every pair ${SPAWN_GAP} m+ apart: ${sets} (best closest pair ${Math.round(best)} m)`,
  );
  console.log(`trees: ${trees.length}, scattered cover: ${scatter.length}`);
}

await writeGenerated({ file: MAP_FILE, map, by: fileURLToPath(import.meta.url), root: ROOT, argv });
await writeOnce({ file: RAID_FILE, doc: raid, root: ROOT, argv });
spawnReport();
