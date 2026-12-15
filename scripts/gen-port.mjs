// Generates the Port: content/maps/port.json and its raid, traced from the user's
// reference image (a generated aerial of a port, the user's call: the map is the image as it
// is). Every building at the image's outline and angle as a massing block, the image's roads,
// coast, concrete lots and grass with trees, its two ships (the cargo docks' one boardable:
// holds, three gangways), the spawns, the image's four extractions and the boat jetty's.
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
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGenerated, writeOnce } from './mapkit/generated.mjs';
import { along, box, drawn, group, label, prefab, r2 } from './mapkit/nodes.mjs';
import { terrainGrid } from './mapkit/terrain.mjs';
import { berthShed, stevedoreTower } from './port-berth.mjs';
import { withBerthShedOutside, withTowerOutside } from './port-berth-exterior.mjs';
import { withHouseOutside } from './port-substation-exterior.mjs';
import { perimeter } from './port-perimeter.mjs';
import { berthFence, berthGrounds } from './port-berth-grounds.mjs';
import { CUSTOMS_FRAME, CUSTOMS_MIDDLE, customsOffice } from './port-customs.mjs';
import { customsExterior } from './port-customs-exterior.mjs';
import { customsGrounds } from './port-customs-grounds.mjs';
import { buildingSite } from './port-site.mjs';
import { ferryPos, ferryTerminal } from './port-ferry.mjs';
import { ferryExterior } from './port-ferry-exterior.mjs';
import { shedExterior } from './port-sheds-exterior.mjs';
import { storageShedOne, storageShedTwo } from './port-sheds.mjs';
import { withChandlersOffice, withTallyOffice } from './port-sheds-offices.mjs';
import { ferryGrounds } from './port-ferry-grounds.mjs';
import { spawnCover } from './port-spawn-cover.mjs';
import { southGrounds } from './port-south-grounds.mjs';
import { radioGrounds } from './port-radio-grounds.mjs';
import { checkpointGrounds } from './port-checkpoint-grounds.mjs';
import { coveGrounds, jettyGrounds } from './port-cove-grounds.mjs';
import { worksGrounds } from './port-works-grounds.mjs';
import { backlaneGrounds } from './port-backlane-grounds.mjs';
import { truckyardGrounds } from './port-truckyard-grounds.mjs';
/** A storage shed's nodes with its outside (port-sheds-exterior.mjs), from its own walls. */
const withShedOutside = (id, nodes, o) => [
  ...nodes,
  ...shedExterior(id, nodes, { color: C['shed-dark'], ...o }),
];
/** The Ferry Terminal's nodes with its outside (port-ferry-exterior.mjs), from its own walls. */
const withOutside = (nodes) => [...nodes, ...ferryExterior({ C, nodes })];
// The Customs Office's outside, from its walls (port-customs-exterior.mjs).
const withCustomsOutside = (nodes) => [...nodes, ...customsExterior({ C, nodes })];
// The pallet depot's outside, from its walls (port-pallet-depot-exterior.mjs).
const withDepotOutside = (nodes) => [...nodes, ...depotExterior({ nodes })];
// The map's paving's top (the paving is laid below; aprons laid with places sit under it).
const PAVING_TOP = 0.03;
// The lockup court's outside, from its walls and roofs (port-lockups-exterior.mjs).
const withCourtOutside = (nodes) => [...nodes, ...courtExterior({ nodes })];
// The Dockers' Club's outside, from its walls (port-club-exterior.mjs).
const withClubOutside = (nodes) => [
  ...nodes,
  ...clubExterior({ nodes, rooms: CLUB_ROOMS, frame: CLUB_FRAME }),
];
// The Main Warehouse's outside, from its shell's walls (the staff block's span on the west
// wall and the bays' canopy's on the south: port-warehouse.mjs).
const withWarehouseOutside = (nodes) => [
  ...nodes,
  ...warehouseExterior({
    nodes,
    color: C.warehouse,
    h: 11,
    cx: 19,
    office: [-29.2, 6],
    canopy: [-19, 39],
  }),
];
import { fuelDepot } from './port-yard.mjs';
import { containerYard } from './port-container-yard.mjs';
import { barracksBlock, dormsYard } from './port-barracks.mjs';
import { dormExterior } from './port-dorms-exterior.mjs';
import { dormsGrounds } from './port-dorms-grounds.mjs';
import { keeperGarden, keeperHouse } from './port-house.mjs';
import { pilotStation } from './port-pilot.mjs';
import { cabin, hut, radioHut } from './port-small.mjs';
import { MARINA_AT, marina } from './port-marina.mjs';
import { marinaGrounds } from './port-marina-grounds.mjs';
import { JETTY, boatJetty, cashVanCrash, coastGuard, trawler } from './port-coast.mjs';
import { checkpoint, maintenanceGarage, maintenanceShop, oilStore } from './port-works.mjs';
import { shipyardWorkshop, steelShed } from './port-shipyard.mjs';
import { shipyardGrounds } from './port-shipyard-grounds.mjs';
import { shipyardServices } from './port-shipyard-services.mjs';
import { withShipyardOutside } from './port-shipyard-exterior.mjs';
import { withShipyardFront } from './port-shipyard-front.mjs';
import { SLIP, SLIP_DX, slipFloor, slipway, towerCrane } from './port-dock.mjs';
import { pavingRects } from './port-paving.mjs';
import { canteen, tallyShed, weighbridge } from './port-truckyard.mjs';
import { weighHutOutside } from './port-truckyard-exterior.mjs';
import { lockupCourt } from './port-lockups.mjs';
import { courtExterior } from './port-lockups-exterior.mjs';
import { lockupGrounds } from './port-lockups-grounds.mjs';
import { tugStation, withTugStationOutside } from './port-tug-station.mjs';
import { tugGrounds } from './port-tug-grounds.mjs';
import { craneYard } from './port-crane-yard.mjs';
import { tireShop, weldingShop } from './port-backlane.mjs';
import { smokehouse } from './port-smokehouse.mjs';
import { smokehouseGrounds } from './port-smokehouse-grounds.mjs';
import { PLOT_AT, harborPlot, ringVerge } from './port-plot.mjs';
import { plotExterior } from './port-plot-exterior.mjs';
import { quayBollards, storageYard } from './port-storage-yard.mjs';
import { mooringLines, supplyShip } from './port-supply-ship.mjs';
import { paint } from './mapkit/lettering.mjs';
import { shedsGrounds } from './port-sheds-grounds.mjs';
import { shedsFence } from './port-sheds-fence.mjs';
import { CARPARK, carPark, carParkEdgeWall } from './port-carpark.mjs';
import { facade, garageRoof, shopRoofs } from './port-works-exterior.mjs';
import { inRailYard, RAIL_SQUEEZE, railYard } from './port-rail.mjs';
import { importTs, readContent } from './mapkit/import-ts.mjs';
import { portFurnish } from './port-furnish.mjs';
import { portLoot } from './port-loot.mjs';
import { mainWarehouse } from './port-warehouse.mjs';
import { palletDepot } from './port-pallet-depot.mjs';
import { depotExterior } from './port-pallet-depot-exterior.mjs';
import { depotGrounds } from './port-pallet-depot-grounds.mjs';
import { CLUB_FRAME, ROOMS as CLUB_ROOMS, dockersClub } from './port-club.mjs';
import { clubExterior } from './port-club-exterior.mjs';
import { clubGrounds } from './port-club-grounds.mjs';
import { warehouseExterior } from './port-warehouse-exterior.mjs';
import { warehouseGrounds } from './port-warehouse-grounds.mjs';
import { pavedApron } from './mapkit/apron.mjs';
import { PORT_PMCS, PORT_SCAV_PER_SLOT, PORT_SCAV_START_SHARE, buildAi } from './port-ai.mjs';
import {
  SHIP,
  SHIP_ANCHOR_Z,
  SHIP_DECK_SPOT,
  SHIP_GROUND,
  SHIP_QUAY_X,
  shipNodes,
} from './port-ship.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAP_FILE = resolve(ROOT, 'content/maps/port.json');
const RAID_FILE = resolve(ROOT, 'content/raids/port.json');
const argv = process.argv.slice(2);
const lib = await importTs();
/**
 * The substation's dig and cable tunnel (scripts/port-substation.json builds their floors,
 * walls and roofs): their 2 m terrain cells are holes, in map meters, on even cell edges.
 * If the substation moves, these move with it.
 */
const SUBSTATION_HOLES = [
  [20, 88, 32, 104], // the foundation pit
  [24, 80, 28, 88], // its ramp
  [32, 94, 48, 98], // the tunnel's run east from the pit
  [44, 48, 48, 94], // its run north under the hub
  [40, 42, 48, 48], // the cable basement under the control house
];
/** The sea's sheets: the whole map, less a dry rectangle round the substation's holes. */
function seaSheets() {
  const [X0, Z0, X1, Z1] = [-MARGIN, -MARGIN, W + MARGIN, D + MARGIN];
  const pad = 2;
  const dx0 = Math.min(...SUBSTATION_HOLES.map((h) => h[0])) - pad;
  const dz0 = Math.min(...SUBSTATION_HOLES.map((h) => h[1])) - pad;
  const dx1 = Math.max(...SUBSTATION_HOLES.map((h) => h[2])) + pad;
  const dz1 = Math.max(...SUBSTATION_HOLES.map((h) => h[3])) + pad;
  return [
    [X0, Z0, dx0, Z1],
    [dx1, Z0, X1, Z1],
    [dx0, Z0, dx1, dz0],
    [dx0, dz1, dx1, Z1],
  ];
}
/** The power substation's nodes in its own frame (see the Substation place). */
const SUBSTATION = JSON.parse(
  readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'port-substation.json'), 'utf8'),
);

/**
 * The image's pixel in map meters (the user's call: down from 0.45, for density). Tables written in meters were laid out at 0.45 and go through `old`, which keeps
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
  maintenance: '#8e979b', // the facility's cladding (its trims: port-works-exterior.mjs)
  offices: '#a9a59b',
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

/**
 * Rocky rises (the user's call: the open ground north of the Trawler needed breaking up): a
 * spine running inland from the west shore toward the West extraction, north of the rail
 * yard. Each is a rounded ridge along a to b, full height within `flat` of the line, easing to
 * the ground at `r`. Rocks are placed on it by hand (WEST_ROCKS).
 */
const RISES = [
  // the spine's north end; south of it the rail yard runs to its tunnel (scripts/port-rail.mjs)
  { a: [12, 247], b: [15, 267], r: 11, flat: 3, top: 2.8 },
  // its tip, the knoll on the West extraction's approach (PT-12e; its rocks and trees in
  // scripts/port-cove-grounds.mjs): a counter-position on the extraction, seen from it
  { a: [22, 237], b: [25, 245], r: 7.5, flat: 2.5, top: 2.2 },
];
const segDistance = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
/** The slipway's trench in the map (scripts/port-dock.mjs builds it SLIP_DX west of here). */
const SLIP_MAP = {
  ...SLIP,
  x0: SLIP.x0 + SLIP_DX,
  coast: SLIP.coast + SLIP_DX,
  x1: SLIP.x1 + SLIP_DX,
};
const slipFloorAt = (x) => slipFloor(x - SLIP_DX);
/** In the slipway's trench: its cells are terrain holes, x0 to the quay's edge. */
const inSlip = (x, z) =>
  x >= SLIP_MAP.x0 && x <= SLIP_MAP.coast && z >= SLIP_MAP.z0 && z <= SLIP_MAP.z1;
/**
 * Quay built out into the bay for the slipway (the user's call: room between the ship and the
 * workshop): from the old coast east to the slip's mouth, its north arm clear of the East
 * Quay's apron, its south arm joining the marina's shore. Its faces are concrete.
 */
const RECLAIM = { x0: 556, x1: 594, z0: 196, z1: 234 };
const inReclaim = (x, z) =>
  x >= RECLAIM.x0 && x <= RECLAIM.x1 && z >= RECLAIM.z0 && z <= RECLAIM.z1;

/**
 * The exit roads' lines out through the bank beyond the edge, in meters: the checkpoint road,
 * the north-east branch, the west exit (their roads below; move these with them).
 */
const EXIT_CUTS = [
  [
    [221.2, 0],
    [221.2, -30],
  ],
  [
    [298.06, 0],
    [303.9, -30],
  ],
  [
    [0, 206.5],
    [-30, 206.5],
  ],
];
/** The ground before the rises (the woods test against it: see the trees). */
function baseHeight(x, z) {
  // the slipway: its trench's inside falls with its floor (its edges stay at the quay's, so the
  // ground round it lies flat); its cells are holes, its floor and walls boxes
  if (x > SLIP_MAP.x0 && x <= SLIP_MAP.coast && z > SLIP_MAP.z0 && z < SLIP_MAP.z1)
    return slipFloorAt(x);
  if (!inLand(x, z) && !inReclaim(x, z)) return BED;
  let h = 0;
  if (x < 0) h = Math.max(h, Math.min(8, -x * 0.4));
  if (z < 0) h = Math.max(h, Math.min(6, -z * 0.3));
  // the exit roads run out level through cuttings in the bank, so they meet their gates in the
  // outer fence on flat ground (port-perimeter.mjs)
  if (h > 0) {
    const d = Math.min(...EXIT_CUTS.map(([a, b]) => segDistance(x, z, a, b)));
    const t = Math.min(1, Math.max(0, (d - 5) / 8));
    h *= t * t * (3 - 2 * t);
  }
  const e = Math.hypot((x - CLIFF.x) / CLIFF.rx, (z - CLIFF.z) / CLIFF.rz);
  if (e < 1) h = Math.max(h, CLIFF.top * Math.min(1, (1 - e) * 3));
  return h;
}
function height(x, z) {
  let h = baseHeight(x, z);
  if (h < 0) return h;
  // the hill the rail tunnel goes into: steep behind the portal's face (hidden by it), then
  // climbing well above it, its shoulders easing down north and south
  if (x < 0 && z > 266 && z < 312) {
    const edge = Math.min(1, (z - 266) / 14, (312 - z) / 12);
    const rise = 10.5 + 7 * Math.min(1, (-x - 2.5) / 16);
    h = Math.max(h, rise * Math.min(1, -x / 2.5) * edge);
  }
  for (const { a, b, r, flat, top } of RISES) {
    const d = segDistance(x, z, a, b);
    if (d >= r) continue;
    const t = Math.min(1, (r - d) / (r - flat));
    h = Math.max(h, top * t * t * (3 - 2 * t));
  }
  return h;
}
const ground = terrainGrid({ origin: ORIGIN, cellSize: CELL, cols: COLS, rows: ROWS, height });
const baseGround = terrainGrid({
  origin: ORIGIN,
  cellSize: CELL,
  cols: COLS,
  rows: ROWS,
  height: baseHeight,
});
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
/**
 * The cells where land drops to the sea bed, [j][i]. Their faces fill them, so they're holes
 * in the terrain too: a cell with three corners on land has one triangle flat at the land's
 * height, level with the face's top, and the two tear through each other (the user's report).
 */
const SHORE_FALL = Array.from({ length: ROWS }, (_, j) =>
  Array.from({ length: COLS }, (_, i) => {
    const h = [
      ground.heights[j][i],
      ground.heights[j][i + 1],
      ground.heights[j + 1][i],
      ground.heights[j + 1][i + 1],
    ];
    // never in the slipway's trench: its own walls close it to the coast
    const [cx, cz] = [ORIGIN[0] + (i + 0.5) * CELL, ORIGIN[1] + (j + 0.5) * CELL];
    if (inSlip(cx, cz)) return false;
    return Math.max(...h) > -0.01 && Math.min(...h) < BED + 0.01;
  }),
);
function shoreFaces() {
  const fall = SHORE_FALL;
  const out = [];
  const open = new Map();
  const close = (key) => {
    const [i0, i1, j0, j1] = open.get(key);
    const [x0, x1] = [ORIGIN[0] + i0 * CELL, ORIGIN[0] + i1 * CELL];
    const [z0, z1] = [ORIGIN[1] + j0 * CELL, ORIGIN[1] + j1 * CELL];
    // rock on the south-west and east shores, concrete along the port
    const rock =
      ((z0 > img(0, 960)[1] && x1 < img(1063, 0)[0]) || x0 > img(2090, 0)[0]) &&
      // the quay built out for the slipway is concrete
      !(
        x0 >= RECLAIM.x0 - CELL &&
        x1 <= RECLAIM.x1 + 2 * CELL &&
        z0 >= RECLAIM.z0 - 2 * CELL &&
        z1 <= RECLAIM.z1 + CELL
      );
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
/**
 * The Maintenance Facility's garage and workshop (scripts/port-works.mjs): the garage's
 * inspection pit in map meters on the terrain's 2 m cells (cut as holes), and the compressor
 * room bridging the alley to the workshop's west door, both handed to the garage in its frame.
 */
const GARAGE_AT = img(711.5, 676);
const SHOP_AT = img(874.5, 722.5);
const GARAGE_PIT = [100, 222, 102, 232];
const GARAGE_PIT_LOCAL = [
  r2(GARAGE_PIT[0] - GARAGE_AT[0]),
  r2(GARAGE_PIT[1] - GARAGE_AT[1]),
  r2(GARAGE_PIT[2] - GARAGE_AT[0]),
  r2(GARAGE_PIT[3] - GARAGE_AT[1]),
];
const GARAGE_LINK = {
  x1: r2(SHOP_AT[0] - m(168) / 2 - 0.1 - GARAGE_AT[0]),
  z0: r2(239 - GARAGE_AT[1]),
  z1: r2(247 - GARAGE_AT[1]),
  door: r2(SHOP_AT[1] - 6 - GARAGE_AT[1]), // the workshop's west door
};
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
 * A building laid out in map meters at 0.45 (the Customs Office): moved
 * whole, at its own size, to where its middle falls at this scale.
 */
function movedWhole(name, nodes, middle) {
  const xs = nodes.map((n) => n.pos?.[0]).filter((v) => v !== undefined);
  const zs = nodes.map((n) => n.pos?.[2]).filter((v) => v !== undefined);
  // `middle` pins where it's moved from, so adding parts at its edges doesn't slide it
  const [cx, cz] = middle ?? [
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...zs) + Math.max(...zs)) / 2,
  ];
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
  const [rx, rz] = rot(SHIP_QUAY_X, SHIP_ANCHOR_Z);
  const pos = [foot[0] - rx, foot[1] - rz];
  return { pos, at: (lx, lz) => [pos[0] + rot(lx, lz)[0], pos[1] + rot(lx, lz)[1]] };
})();
const ship = group('Cargo ship', shipNodes({ C, BED, rand }), {
  pos: [r2(shipToMap.pos[0]), 0, r2(shipToMap.pos[1])],
  yaw: SHIP_YAW,
});

/**
 * The storage sheds' quay edge (the coast's points there, west to east) in Shed 2's frame
 * (its middle at the image's (1747, 812), turned 8°), for the yard laid out in that frame.
 */
const SHED_QUAY = (() => {
  const [ox, oz] = img(1747, 812);
  const a = (-8 * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [img(1585, 930), img(1710, 947), img(1850, 950)].map(([x, z]) => [
    r2((x - ox) * c - (z - oz) * s),
    r2((x - ox) * s + (z - oz) * c),
  ]);
})();

// ---------------------------------------------------------------- the places

/** A dorm block with its outside dressed (scripts/port-dorms-exterior.mjs). */
const dormBlock = (o) => {
  const nodes = barracksBlock(o);
  return [...nodes, ...dormExterior(o.id, nodes, { X: o.L / 2, Z: o.D / 2, top: 7.3 })];
};

/** The Dorms' west and north blocks (for the skybridge between them). */
const DORMS = {
  west: { c: [809.5, 491], pos: img(809.5, 491), hz: m(39) / 2 }, // south of the image's, off the lane
  north: { c: [937.5, 451.5], pos: img(937.5, 451.5), hx: m(131) / 2 },
  bridgeZ: old(0, 195.5)[1],
};

const TANK_R = r2(m(16));
// The car park's middle: its west wall's face CARPARK.ALLEY off the Maintenance Facility's
// east wall (map x 193.47, the fabrication bay's outer face), its east wall short of the
// south road.
const CARPARK_AT = [r2(193.47 + CARPARK.ALLEY + 0.1 + CARPARK.HX), 239.25];
// The cash van: turned CASH_VAN_YAW, its nose 1.5 m through the middle of the car park's hole.
const CASH_VAN_YAW = 15;
const CASH_VAN_AT = (() => {
  const a = (CASH_VAN_YAW * Math.PI) / 180;
  const back = 4.06 - 1.5; // the van's nose is 4.06 m ahead of its middle
  const wall = CARPARK_AT[1] - CARPARK.HZ;
  return [
    r2(CARPARK_AT[0] + CARPARK.HOLE.at - back * Math.sin(a)),
    0,
    r2(wall - back * Math.cos(a)),
  ];
})();
// The Maintenance Facility's buildings (scripts/port-works.mjs), built first so their
// outsides can be dressed from them (scripts/port-works-exterior.mjs).
const GARAGE_NODES = maintenanceGarage({
  C,
  L: mi(93),
  D: mi(102),
  pit: GARAGE_PIT_LOCAL,
  link: GARAGE_LINK,
});
const SHOP_NODES = maintenanceShop({ C, L: m(168), D: m(85) });
const OIL_NODES = oilStore({ C, L: m(41), D: m(23) });
/** Marks on the ground (the map's marks: skid marks), filled in by the places' builders. */
const MARKS = [];
/**
 * The Dockers' Club's frame on the old quay: its front (+z) square to the ring road's stretch
 * from (165, 303) to (186, 311), its forecourt's edge (z 15) on the road's south edge.
 */
const CLUB_PLACE = { pos: [174.97, 0, 327.94], yaw: 159.15 };
const PLACES = [
  {
    name: 'Customs Office',
    nodes: [
      movedWhole('Customs building', withCustomsOutside(customsOffice({ C })), CUSTOMS_MIDDLE),
      // its grounds, in the same frame (port-customs-grounds.mjs)
      movedWhole('Customs grounds', customsGrounds({ C }), CUSTOMS_MIDDLE),
    ],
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
        // where it has always stood: the middle of its first build's extents
        [329.675, 97.275],
      ),
    ],
    label: [1160, 335],
  },
  {
    name: 'Container Yard',
    // laid out by hand in map meters (scripts/port-container-yard.mjs)
    nodes: containerYard({ C }),
    label: [1400, 240],
  },
  {
    name: 'Cargo Docks',
    nodes: [
      // the break-bulk berth (scripts/port-berth.mjs), built in the quay's frame
      turned('Berth shed', withBerthShedOutside(berthShed({ C })), QUAY.a, qd),
      turned('Stevedores tower', withTowerOutside(stevedoreTower({ C })), QUAY.a, qd),
      turned('Berth grounds', berthGrounds(), QUAY.a, qd),
      group('Berth fence', berthFence(), { pos: [0, 0, 0] }),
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
        dormBlock({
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
        dormBlock({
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
        dormBlock({ C, id: 'bs', L: m(131), D: m(35) }),
      ),
      group('Grounds', dormsGrounds()),
      group(
        'Skybridge and yard',
        dormsYard({
          C,
          x0: DORMS.west.pos[0] + DORMS.west.hz, // exact: the bridge's floor meets the block's
          x1: r2(DORMS.north.pos[0] - DORMS.north.hx),
          z: DORMS.bridgeZ,
        }),
      ),
    ],
    label: [870, 505],
  },
  {
    name: 'Main Warehouse',
    nodes: [
      fitted(
        'Warehouse building',
        [1318.5, 489.5],
        10,
        withWarehouseOutside(mainWarehouse({ C, w: m(248), d: m(131) })),
      ),
      // its yard, aprons and verges, in its frame (scripts/port-warehouse-grounds.mjs)
      fitted('Warehouse grounds', [1318.5, 489.5], 10, warehouseGrounds()),
      // BAYLINE's pallet depot on the lot west of the warehouse's west road, square to the map
      // as the roads round it are (port-pallet-depot.mjs)
      group('Pallet depot', withDepotOutside(palletDepot({ C })), { pos: [236, 0, 164] }),
      // its paving, yard and signs, in its frame (port-pallet-depot-grounds.mjs)
      group('Pallet depot grounds', depotGrounds({ C, top: PAVING_TOP }), {
        pos: [236, 0, 164],
      }),
    ],
    label: [1312, 600],
  },
  {
    name: 'Shipyard Workshop',
    nodes: [
      // its outside dressed from its walls (port-shipyard-exterior.mjs): gables, the yard's name
      // then its workrooms' front on the hall (port-shipyard-front.mjs)
      fitted(
        'Workshop',
        [1712, 525],
        15,
        withShipyardFront(withShipyardOutside(shipyardWorkshop({ C }), { C }), { C }),
      ),
      fitted('Steel shed', [1859, 432], 15, steelShed({ C, w: m(100), d: m(45) })),
      // its grounds: the gas compound, the block yard, the fenced front (port-shipyard-grounds.mjs)
      fitted('Shipyard grounds', [1712, 525], 15, shipyardGrounds()),
      // the services lean-to on the bay's east wall and its pipe bridge to the slip
      // (port-shipyard-services.mjs)
      fitted('Shipyard services', [1712, 525], 15, shipyardServices({ C })),
      // the slipway where the image's paint shop and quay store stood (the user's calls: the
      // dry dock first, then a ship on the slip in its place)
      group('Slipway', slipway({ C }), { pos: [SLIP_DX, 0, 0] }),
    ],
    label: [1760, 420],
  },
  {
    name: 'Maintenance Facility',
    // square to the map (the user's call), not at the image's few degrees
    // each with its outside dressed (scripts/port-works-exterior.mjs, the user's call: "should
    // look like a building"): the workshop's bays under three gables, the garage flat behind
    // a parapet
    nodes: [
      fitted('Garage', [711.5, 676], 0, [
        ...GARAGE_NODES,
        ...facade('mg-ext', GARAGE_NODES, { color: C.maintenance }),
        ...garageRoof({
          id: 'mg-ext-roof',
          hx: mi(93) / 2,
          hz: mi(102) / 2,
          top: 8.3,
          wall: C.maintenance,
        }),
      ]),
      fitted('Workshop', [874.5, 722.5], 0, [
        ...SHOP_NODES,
        ...facade('ms-ext', SHOP_NODES, { color: C.maintenance }),
        ...shopRoofs({
          id: 'ms-ext-roof',
          bays: [-m(168) / 2, -12.5, 12.5, m(168) / 2],
          hz: m(85) / 2,
          sz: m(85) / 2 - 8,
          top: 7.3,
          pitches: [12, 20, 12],
          stack: [25, m(85) / 2 - 7, 3.25],
          wall: C.maintenance,
        }),
      ]),
      fitted('Oil store', [712.5, 753.5], 0, [
        ...OIL_NODES,
        ...facade('os-ext', OIL_NODES, { color: C.maintenance }),
      ]),
      // the forecourt and the avenue's kerb in front of it (scripts/port-works-grounds.mjs)
      group('Forecourt', worksGrounds()),
    ],
    label: [900, 660],
  },
  {
    name: 'Ferry Terminal',
    nodes: [
      group('Ferry building', withOutside(ferryTerminal({ C })), { pos: ferryPos(K) }),
      group('Grounds', ferryGrounds()),
    ],
    label: [1265, 685],
  },
  {
    name: 'Storage Sheds',
    nodes: [
      fitted(
        'Shed 1',
        [1607.6, 793],
        8,
        withShedOutside(
          's1',
          withChandlersOffice(storageShedOne({ C, L: m(92), D: m(82) }), { D: m(82) }),
          {
            slab: 's1-store-roof',
            axis: 'z',
            rise: 2.2,
            gutters: [true, false],
            bay: { roof: 's1-bay-roof', posts: 's1-column-' },
            names: [
              { face: 'x-', text: '01', at: -11.35, y: 2.7, cell: 0.6 },
              { face: 'z-', text: '01', at: 0, y: 2.4, cell: 0.6 },
            ],
            signs: [{ face: 'x-', text: 'CHANDLERY', at: -16.9, y: 2.75, cell: 0.1 }],
          },
        ),
      ),
      // apart from the image's spots: both at their size, Shed 1's open bay reached into Shed 2
      // its racks need its length; its depth at the image's size leaves the huts room
      fitted(
        'Shed 2',
        [1747, 812],
        8,
        withShedOutside(
          's2',
          withTallyOffice(storageShedTwo({ C, L: m(120), D: mi(95) }), { L: m(120), D: mi(95) }),
          {
            slab: 's2-roof',
            axis: 'x',
            rise: 3.6,
            names: [
              // west of the door: the site office stands before the face east of it
              { face: 'x-', text: '02', at: -12, y: 2.2, cell: 0.8 },
              { face: 'x+', text: '02', at: 17, y: 2.2, cell: 0.8 },
              { face: 'z+', text: '02', at: 5, y: 2.2, cell: 0.8 },
            ],
            signs: [{ face: 'x-', text: 'BONDED STORE', at: 5.6, y: 3.2, cell: 0.14 }],
            // the checkers' platform stands hard by the yard's west door
            clear: [{ face: 'x+', at: -14, side: 1 }],
          },
        ),
      ),
      // the sheds' yard down to the quay, in Shed 2's frame (scripts/port-storage-yard.mjs)
      fitted('Yard', [1747, 812], 8, storageYard({ quay: SHED_QUAY, color: C.fence })),
      // the road side and the crane lane's, in Shed 2's frame (scripts/port-sheds-grounds.mjs)
      fitted('Road side', [1747, 812], 8, shedsGrounds()),
      // the perimeter round the sheds and the tower crane, in map meters (port-sheds-fence.mjs)
      group('Perimeter', shedsFence({ marks: MARKS })),
    ],
    label: [1690, 700],
  },
  {
    name: 'North Checkpoint',
    nodes: [
      group('Checkpoint', checkpoint({ C, rx: img(1062, 0)[0], w: 8 })),
      // the gate queue on the field east of it (scripts/port-checkpoint-grounds.mjs)
      group('Checkpoint grounds', checkpointGrounds()),
    ],
    extra: [
      // the booth keeps its 5.87 m from the barrier's line (the checkpoint is built in meters)
      prefab(
        'guard-booth',
        r2(img(1062, 0)[0] + 5.87), // 2 cm clear of the boom's end, which lay in its wall's face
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
  // The coast guard station (a secondary POI, the user's call): on the point at the coast
  // loop's bend, its boat shed toward the sea; well clear of the other places.
  {
    name: 'Coast Guard',
    nodes: [fitted('Coast guard station', [800, 922], 0, coastGuard({ C }))],
    label: [790, 880],
  },
  // The Dockers' Club on the old quay (the user's call: a dockers' club belongs by the water,
  // not in the warehouse's grounds), where the quay's ruins were. Square to the ring road, its
  // front and forecourt to the road, its back to the harbor; the shore path behind it keeps the
  // ruins' job, a covered way by the water from the coast guard to the pilot station.
  {
    name: 'Dockers Club',
    nodes: [
      group('Dockers club', withClubOutside(dockersClub({ C })), CLUB_PLACE),
      // its beer garden, forecourt and back strip, in its frame (port-club-grounds.mjs)
      group('Club grounds', clubGrounds(), CLUB_PLACE),
    ],
    label: [975, 990],
  },
  // Minis (the user's calls): the beached trawler in the cove west of the coast guard, bow
  // to the water and its gangplank on the land side; the cash van crash in the open on the
  // long avenue between the Main Warehouse and the Ferry Terminal.
  {
    name: 'Trawler',
    nodes: [
      fitted('Trawler', [610, 985], 90, trawler({ C })),
      // the cove and the field north of the rail yard (port-cove-grounds.mjs)
      group('Cove grounds', coveGrounds({ groundAt })),
    ],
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
      // the landing's gear along the waterline, the cabin's woodpile (port-cove-grounds.mjs)
      group('Jetty grounds', jettyGrounds({ groundAt })),
    ],
    label: [2075, 1062],
  },
  // The tower crane by the storage sheds (the user's call, where the image's big yellow
  // lattice crane stands; the user placed its foot): the jib out east-south-east, as the
  // image's points, over the yard. Not climbable.
  {
    name: 'Tower Crane',
    nodes: [
      turned('Tower crane', towerCrane({ C }), old(535.5, 297.5), [0.949, 0.316]),
      // its yard behind the sheds' wall: the crew's cabins, the lifting gear (port-crane-yard.mjs)
      group('Crane yard', craneYard({ C }), { pos: [0, 0, 0] }),
    ],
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
  // The tug base (the user's pick, where the East Quay's shops were): the tug station facing
  // the water, its tugs alongside and rafted, the apron and yard (scripts/port-tug-*.mjs).
  {
    name: 'Tug Base',
    nodes: [
      turned('Tug station', withTugStationOutside(tugStation({ C })), [551, 152], [0, -1]),
      group('Tugs and quay', tugGrounds({ C }), { pos: [0, 0, 0] }),
    ],
    label: [2000, 470],
  },
  // The back lane (the user's call: the image's small buildings between the Maintenance
  // Facility and the Ferry Terminal; scripts/port-backlane.mjs): three unlike neighbors along
  // the road, each at its own setback.
  {
    name: 'Back Lane',
    nodes: [
      turned('Welding shop', weldingShop({ C, id: 'welding' }), img(898.6, 816), [1, 0]),
      turned('Tire shop', tireShop({ C, id: 'tires' }), img(940, 812), [1, 0]),
      turned('Smokehouse', smokehouse({ C, id: 'smoke' }), img(993, 821.4), [1, 0]),
      turned(
        'Smokehouse grounds',
        smokehouseGrounds({ C, id: 'smoke-grounds', top: PAVING_TOP }),
        img(993, 821.4),
        [1, 0],
      ),
      // the service lane behind them (scripts/port-backlane-grounds.mjs)
      group('Service lane', backlaneGrounds()),
    ],
    label: [950, 790],
  },
  // The building site (the user's pick, scripts/port-site.mjs): a new dorm block half built
  // inside the ring road's west bend, between the Substation and the Dorms; the frame
  // east–west, its walled sides to the Substation (north) and the West extraction (west).
  {
    name: 'Building Site',
    nodes: [
      group('Site', buildingSite({ C }), { pos: [88, 0, 162] }),
      group('Site crane', towerCrane({ C, id: 'site-crane', H: 32, JIB: 38, TAIL: 11 }), {
        pos: [110, 0, 148],
        yaw: 180,
      }),
    ],
    label: [681, 439],
  },
  // The power substation (the user's call): in the north-west woods where the radar tower
  // and its compound stood, brought whole from the user's own build on a shelved map
  // (scripts/port-substation.json, its own frame, the main gate on −z). Turned so the main
  // gate faces east toward the ring road; the pedestrian gate faces north, the breach south.
  {
    name: 'Substation',
    nodes: [group('Substation', withHouseOutside(SUBSTATION), { pos: [60, 0, 68], yaw: -90 })],
    label: [601, 204],
  },
  // The car park (the user's call, scripts/port-carpark.mjs): a one-level deck filling the
  // lot east of the Maintenance Facility, a service alley off the facility's east wall, out
  // to the south road; shared parking for the facility, the Ferry Terminal and the Back Lane.
  {
    name: 'Car Park',
    nodes: [
      group('Car park deck', carPark({ C, at: CARPARK_AT }), {
        pos: [CARPARK_AT[0], 0, CARPARK_AT[1]],
      }),
      // the low wall along the bus apron's edge to the open grass
      group('Car park edge wall', carParkEdgeWall({ color: C.lot, top: PAVING_TOP })),
    ],
    label: [1053, 691.4],
  },
  // The cash van crashed nose first into the car park's north wall, at the junction of the
  // long avenue, the center road and the south road (the user's spot): seen down all three.
  {
    name: 'Cash Van',
    nodes: [group('Cash van crash', cashVanCrash(), { pos: CASH_VAN_AT, yaw: CASH_VAN_YAW })],
    label: [1060, 615],
  },
  // Small POIs (the user's call): on structures the image shows but doesn't name.
  {
    name: 'Pilot Station',
    // with the south's in-between round it (scripts/port-south-grounds.mjs)
    nodes: [
      fitted('Pilot station', [1082, 1097], 0, pilotStation({ C })),
      group('South grounds', southGrounds()),
    ],
    label: [1082, 1062],
  },
  {
    name: 'Marina',
    // the boatyard on the Boathouse's field before the East extraction (the user's pick,
    // scripts/port-marina.mjs)
    nodes: [
      group('Marina', marina({ C }), MARINA_AT),
      group('Marina grounds', marinaGrounds(), MARINA_AT),
    ],
    label: [1990, 800],
  },
  {
    name: 'Radio Hut',
    // in off the north edge's rise, with its field (scripts/port-radio-grounds.mjs)
    nodes: [
      fitted('Radio hut', [965, 31], 0, radioHut({ C })),
      group('Radio hut grounds', radioGrounds()),
    ],
    label: [965, 52],
  },
];
// Houses and huts the image has between the places.
const HOUSES = [
  // each house's front (its +z side) to the road (the image's house north of the Customs
  // Office is left out, the user's call: it made no sense beside the impound lot)
  // the depot keeper's cottage, between the Fuel Depot (kept at its size) and the ring road
  fitted('House north 2', [1180, 106], 180, keeperHouse({ C })),
  fitted('House north 2 garden', [1180, 106], 180, keeperGarden()),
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
  bus('bus-15', [1127, 850], 90), // west of the image's, clear of the Ferry Terminal
  // trucks and trailers (the prefabs run along their z: a turn of 90 lays them east–west)
  parked('openable-truck', 'truck-yard-gate', [1392, 78], 0, 0.45),
  parked('semi-tractor', 'tractor-crane-pier', [1535, 111]),
  parked('container-truck', 'truck-barracks', [1121, 558]),
  parked('container-truck', 'truck-avenue', [1247, 621], 90),
  parked('openable-truck', 'truck-storage', [1706, 700], 90, 0.45),
  parked('semi-tractor', 'tractor-storage', [1860, 872.86]), // where the user moved it
  parked('container-truck', 'truck-storage-pier', [1875, 844]),
  parked('openable-truck', 'truck-fuel', [1152, 350], 90, 0.45),
  // cars
  parked('car', 'car-ring', [591, 500]),
  // the image's two by the Fuel Depot: staff parking by the fuel office, inside its wall
  parked('car', 'car-fuel-1', [1139.3, 151.1]),
  parked('car', 'car-fuel-2', [1147.9, 151.1]),
  // loose containers by the yard and the storage sheds' yard cranes
  parked('shipping-container-closed-doors', 'loose-can-2', [1495, 385], 90),
  placedAt('gantry-crane', [1867, 740], { id: 'storage-crane-2', yaw: -15 }),
];

// The supply ship moored alongside the storage sheds' quay, boarded from it (PT-14; the
// user's calls: an offshore supply vessel, about 80 m), in Shed 2's frame like the sheds'
// yard: its frame's x along the quay, its quay side clear of the quay's stepped face (the
// Shore group's boxes reach out to v 50.9 where the face steps) with room for its fenders.
const SUPPLY_AT = [-14, 61];
function supplyShipGroup() {
  const lines = mooringLines(
    [-47, -25, -12, 14].map((u) => {
      const [bu, bv] = quayBollards(SHED_QUAY).find(([q]) => q === u);
      return [bu - SUPPLY_AT[0], bv - SUPPLY_AT[1]];
    }),
  );
  return fitted('Supply ship', [1747, 812], 8, [
    {
      type: 'group',
      pos: [SUPPLY_AT[0], 0, SUPPLY_AT[1]],
      nodes: [...supplyShip({ C, BED }), ...lines],
    },
  ]);
}
/*
 * The harbor dock below the Ferry Terminal (the user's call): the image's small pier, the
 * workboat moored on its east side and the rock beyond, and the quay strip along the
 * offices' front. It looks across the water at the South extraction's piers, as a contested
 * overwatch (the user's call): only waist-high things (bollards, crates, the boat's gunwale)
 * on the water's edge and out on the pier, the eye-height pieces (the pier booth, the boat
 * fuel pump, the wheelhouse, shore power, a cable drum) set back or a single block to peek
 * round, so watching the extraction from here means being seen from its piers. The lane
 * under the canopy stays clear.
 */
const harborPier = (() => {
  const [x0, x1] = [img(1316, 0)[0], img(1333, 0)[0]];
  // its land end on the first sea corner (the shore's face fills the cell before it)
  let z = ORIGIN[1] + CELL * Math.round((old(0, 398)[1] - 10 - ORIGIN[1]) / CELL);
  while (inLand(x0, z) || inLand(x1, z)) z += CELL;
  const z1 = img(0, 947)[1];
  const quay = z; // the quay's edge: the shore's face (walkable) fills the cell before the pier
  const n = [{ id: 'harbor-pier', ...box(x0, z, x1, z1, BED, 0, C.concrete) }];
  const bollard = (id, x, zz) =>
    n.push({ id, ...box(x - 0.2, zz - 0.2, x + 0.2, zz + 0.2, 0, 0.5, C.fence) });

  // On the pier: bollards on both edges and waist-high stores, nothing to stand behind.
  bollard('harbor-pier-bollard-1', x1 - 0.35, z + 3);
  bollard('harbor-pier-bollard-2', x1 - 0.35, z + 11);
  bollard('harbor-pier-bollard-3', x0 + 0.35, z + 7);
  bollard('harbor-pier-bollard-4', x0 + 0.35, z1 - 1.5);
  n.push(prefab('cable-drum-small', x1 - 1.4, z + 6.5, { id: 'harbor-pier-drum', yaw: 90 }));
  n.push(prefab('wood-pallet-boxes', x0 + 1.5, z + 12, { id: 'harbor-pier-crates', yaw: 10 }));
  // a lifebuoy on its post (drawn: small detail)
  n.push({
    id: 'harbor-pier-buoy-post',
    ...drawn(x0 + 0.2, z + 1.3, x0 + 0.3, z + 1.4, 0, 1.3, C.fence),
  });
  n.push({
    id: 'harbor-pier-buoy',
    ...drawn(x0 + 0.12, z + 1.05, x0 + 0.38, z + 1.65, 0.75, 1.25, '#c8642a'),
  });

  // The workboat, bow out (+z), along the pier's east side, its deck a step down. Its
  // gunwale is open amidships on the pier side to board it; the wheelhouse aft is one solid
  // block (no inside to watch from), eye-height cover over the jump's reach.
  const BD = -0.4;
  const top = BD + 0.6;
  const [bx0, bx1] = [x1 + 0.2, x1 + 3.4];
  const [bz0, bz1] = [z + 3, z + 13];
  const hull = '#2f4f63';
  n.push({ id: 'harbor-boat-hull', ...box(bx0, bz0, bx1, bz1, -1.9, BD, hull) });
  n.push({ id: 'harbor-boat-bow', ...box(bx0 + 0.6, bz1, bx1 - 0.6, bz1 + 1.4, -1.6, BD, hull) });
  n.push({ id: 'harbor-boat-rail-e', ...box(bx1 - 0.15, bz0, bx1, bz1, BD, top, hull) });
  n.push({ id: 'harbor-boat-rail-stern', ...box(bx0, bz0, bx1 - 0.15, bz0 + 0.15, BD, top, hull) });
  n.push({ id: 'harbor-boat-rail-bow', ...box(bx0, bz1 - 0.15, bx1 - 0.15, bz1, BD, top, hull) });
  n.push({
    id: 'harbor-boat-rail-w1',
    ...box(bx0, bz0 + 0.15, bx0 + 0.15, bz0 + 3, BD, top, hull),
  });
  n.push({
    id: 'harbor-boat-rail-w2',
    ...box(bx0, bz1 - 3, bx0 + 0.15, bz1 - 0.15, BD, top, hull),
  });
  const [wx0, wx1, wz0, wz1] = [bx0 + 0.5, bx1 - 0.45, bz0 + 1, bz0 + 3.6];
  n.push({ id: 'harbor-boat-wheelhouse', ...box(wx0, wz0, wx1, wz1, BD, 1.9, C.superstructure) });
  n.push({
    id: 'harbor-boat-roof',
    ...drawn(wx0 - 0.1, wz0 - 0.1, wx1 + 0.1, wz1 + 0.1, 1.9, 2, C['shed-dark']),
  });
  n.push({
    id: 'harbor-boat-glass-fore',
    ...drawn(wx0 + 0.2, wz1, wx1 - 0.2, wz1 + 0.02, 1, 1.6, C['ship-glass']),
  });
  for (const [s, x] of [
    ['w', wx0 - 0.02],
    ['e', wx1],
  ])
    n.push({
      id: `harbor-boat-glass-${s}`,
      ...drawn(x, wz0 + 0.4, x + 0.02, wz1 - 0.4, 1, 1.6, C['ship-glass']),
    });
  // the harbor board's number on both sides, amidships between the fenders
  for (const [s, bx] of [
    [-1, bx0],
    [1, bx1],
  ])
    n.push(
      ...paint('HB 04', {
        at: [bx, -1.3, (bz0 + bz1) / 2],
        out: [s, 0],
        cell: 0.12,
        color: '#f0ede4',
      }).map((b, k) => ({
        id: `harbor-boat-no-${s < 0 ? 'w' : 'e'}-${k + 1}`,
        ...b,
      })),
    );
  // the winch on the foredeck, and fenders against the pier
  n.push({
    id: 'harbor-boat-winch',
    ...box(bx0 + 1.1, bz1 - 2.6, bx1 - 1.1, bz1 - 1.6, BD, BD + 0.5, C['shed-dark']),
  });
  for (const [k, zz] of [
    [1, bz0 + 2],
    [2, bz1 - 2],
  ])
    n.push({
      id: `harbor-boat-fender-${k}`,
      ...drawn(x1 + 0.03, zz - 0.25, x1 + 0.17, zz + 0.25, BD - 0.6, BD, '#c8642a'),
    });

  // The image's rock off the boat's bow, out of a jump's reach from it.
  n.push(prefab('rock-large', bx1 + 8, bz1 - 3, { id: 'harbor-rock-1', yaw: 20 }, -1.1));
  n.push(prefab('rock', bx1 + 10.5, bz1 - 0.5, { id: 'harbor-rock-2', yaw: 70 }, -1.2));

  // The quay strip: bollards on the edge, uneven; waist-high stores near it; eye-height
  // pieces set back toward the canopy's columns or against the annex wall.
  const edge = quay - 0.5;
  [268.5, 281, 296, 301.5, 321.5, 336, 349.5, 367, 378].forEach((x, i) =>
    bollard(`harbor-quay-bollard-${i + 1}`, x, edge),
  );
  // the pier booth west of the pier's root, its door to the pier
  n.push(prefab('guard-booth', x0 - 2.9, quay - 1.6, { id: 'harbor-pier-booth' }));
  // the boats' fuel pump east of it, by the canopy
  n.push(prefab('fuel-pump', x1 + 2, quay - 2.4, { id: 'harbor-fuel-pump' }));
  n.push(prefab('wood-pallet-boxes', 288.5, quay - 1.3, { id: 'harbor-quay-crates-1', yaw: 15 }));
  n.push(prefab('stock-crate', 279.8, quay - 1.7, { id: 'harbor-quay-crate-1', yaw: -8 }));
  // shore power on the annex wall, by the garage's south opening
  n.push(prefab('switchgear-cabinet', 343.5, 303.9, { id: 'harbor-shore-power' }));
  // Past the garage the strip behind the annex goes nowhere (the user's call): bar fencing
  // across it from the annex wall to the water, seen through but not passed or climbed.
  for (const [k, z] of [
    [1, 305.05],
    [2, 308.25],
  ])
    n.push(prefab('steel-bar-fence', 345.4, z, { id: `harbor-quay-fence-${k}`, yaw: 90 }));
  // The lip under the annex wall's east end, over the inlet (the user's: a ledge, never walked
  // on): a container stood against the annex's east wall, doors to the yard, its closed end
  // out over the water, closes it from the yard's side; the fence above closes its west end.
  n.push(prefab('shipping-container-closed-doors', 389.1, 300.6, { id: 'harbor-ledge-container' }));
  return group('Harbor pier', n);
})();

/*
 * The south road's quay, north of the Pilot Station (the user's call: it was a car park's
 * rows of cars, where the image has trees and a quay). The image's trees fill the strip
 * between the road and the quay (WOODS, GREEN_PX): cover on the way to the South
 * extraction. On the quay's apron, a working edge: bollards on the water, stores and plant
 * staggered down it, a few eye-height pieces to peek round. It's the counter-position to the
 * harbor dock across the water, so its cover faces it rather than walling it off.
 */
const southQuay = (() => {
  const edge = img(1203, 0)[0] - 0.5; // the quay's water edge (the coast's x there)
  const n = [];
  [318, 327, 339.5, 348, 357].forEach((z, i) =>
    n.push({
      id: `south-quay-bollard-${i + 1}`,
      ...box(edge - 0.4, z - 0.2, edge, z + 0.2, 0, 0.5, C.fence),
    }),
  );
  const at = (name, x, z, yaw, id) => n.push(prefab(name, x, z, { id: `south-quay-${id}`, yaw }));
  at('skip-bin', 260, 318.5, 90, 'skip-1');
  at('concrete-bag-pallet-1', edge - 3.5, 323.5, 10, 'bags');
  at('forklift', 263.5, 331, 160, 'forklift');
  at('cable-drum', edge - 2.5, 337.5, 0, 'drum');
  at('wood-pallet-boxes', 260.5, 343, 5, 'crates-1');
  at('wood-pallet-boxes', 261.9, 344.6, -12, 'crates-2');
  at('freight-crate', edge - 3, 350.5, 80, 'freight');
  at('skip-bin', 259.8, 356.5, 90, 'skip-2');
  at('street-lamp', edge - 0.9, 328.5, 0, 'lamp-1');
  at('street-lamp', edge - 0.9, 352.5, 0, 'lamp-2');
  // A sailboat lying alongside, her cockpit to the quay's plank (the user's note): a step
  // aboard and back, her cabin top waist cover out over the water. Made fast to the bollards.
  {
    const [x, z] = [edge + 2 + 1.87, 322.2]; // the quay's face is 2 m out from its bollards
    at('sailboat', x, z, 0, 'sailboat');
    n.push({
      id: 'south-quay-plank',
      ...along([x - 1.95, 0.05, z - 2.75], [x - 1, -0.33, z - 2.75], 0.8, 0.06, '#8d7353', {
        collide: true,
      }),
    });
    // from each cleat over the quay's lip to its bollard
    for (const [k, dz, bollard] of [
      [1, -5.1, 318],
      [2, 3.1, 327],
    ]) {
      const pts = [
        [x - 1.2, -0.26, z + dz],
        [x - 1.9, 0.04, (z + dz) * 0.7 + bollard * 0.3],
        [edge - 0.2, 0.42, bollard],
      ];
      for (const [i, end] of ['boat', 'quay'].entries())
        n.push({
          id: `south-quay-line-${k}-${end}`,
          ...along(pts[i], pts[i + 1], 0.05, 0.05, '#c9bd9c'),
        });
    }
  }
  return group('South quay', n);
})();

// The harbor plot (scripts/port-plot.mjs): lock-ups, a garden and a café on the image's walled
// plot between the harbor street and the ring road, so the run north from the Old Quay isn't
// open ground.
const plotNodes = harborPlot({ C });
const harborPlotGroup = group(
  'Harbor plot',
  [...plotNodes, ...plotExterior({ C, nodes: plotNodes })],
  {
    pos: [PLOT_AT[0], 0, PLOT_AT[1]],
  },
);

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
  centerUpper: [1055, 359], // the center road and the upper avenue
  centerLane: [1055, 402], // the center road and the barracks lane
  centerAvenue: [1055, 628], // the center road and the long avenue
  southAvenue: [1108, 630], // the south road and the long avenue
  warehouseNW: [1148, 364], // a point on the upper avenue
  warehouseSW: [1134, 568], // the warehouse's west and south roads
  centerShed: [1055, 408.6], // the center road and the warehouse's west road, clear of the depot
  warehouseShed: [1148, 420], // the warehouse's west road's corner by the shed
  shedLink: [1103, 361.4], // the upper avenue and the link down to the shed's loop
  loopLink: [1103, 405.8], // the warehouse's west road and the link up to the upper avenue
  shedAvenue: [1150, 632], // the warehouse's west road and the long avenue
  yardUpper: [1257, 370], // the yard's west road and the upper avenue
  yardDocks: [1595, 265], // the docks road and the end of the yard's inner road
  warehouseNorth: [1361, 384], // the upper avenue and the drive to the warehouse's north side
  crossTop: [1529, 452], // the upper avenue's end, the docks road's end and the cross road's start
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
const road = (id, width, px, name, { main = false } = {}) => ({
  id,
  ...(name ? { name } : {}),
  // lane widths shrink with the map, never under 5 m
  width: Math.max(5, Math.round(width * K * 2) / 2),
  points: px.map((p) => img(...(typeof p === 'string' ? J[p] : p))),
  // narrow roads are service roads, lighter, unless one is drawn as part of a main road
  ...(width < 9 && !main ? { color: C.service } : {}),
});
// Where roads meet, either one passes through and the others end on it (in its middle, which
// covers their ends), or they meet end to end at a named junction: then the game cuts the two
// listed first along one shared seam (a narrower one flaring to the wider's width) and any
// others end square under that bend (roadEnds). List the road that carries on first. Don't
// run a road on a few meters past a junction in another direction: its square stub sticks out
// (the user's report).
const ROADS = [
  road(
    'ring-road',
    12,
    [
      // it ends at the junction: the dock street carries it on, cut to it along one seam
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
  // The dock street carries the ring road on, so it's listed (drawn) before the branch: the
  // two make one bend at their junction, and the branch runs on under it (roadEnds).
  road(
    'dock-street',
    9,
    ['yardNorth', [1300, 97], 'yardEast', [1450, 106], [1530, 107], 'docksNorth', [1620, 109]],
    'Dock street',
  ),
  road('ne-branch', 8, ['yardNorth', [1268, 50], [1285, 0], [1292, -40]]),
  road('checkpoint-road', 8, [[1062, -40], 'checkpoint'], 'Checkpoint road'),
  road('center-road', 10, [
    [1062, 62],
    'checkpoint',
    // west of the image's along the Fuel Depot, and on straight past the dorms and the pallet
    // depot to the long avenue (the user's fix: no jog at the upper avenue)
    [1055, 110],
    [1055, 330],
    'centerUpper',
    'centerLane',
    'centerShed',
    [1055, 520],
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
      // It ends at the cross road's top, where the docks road comes in too: the image's hook
      // down the median is under the Shipyard Workshop (kept at its size at this scale), and a
      // stub run on past the junction left a square tab of road.
      'crossTop',
    ],
    'Upper avenue',
  ),
  road('west-exit', 9, ['west', [520, 600], [380, 600]], 'West exit'),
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
    // it stops at the fork: below it the Ferry Terminal and Shed 1, kept at their size at this
    // scale, leave no room for it. At the fork the avenue runs on straight into the crane lane,
    // so those two make the bend and this ends under it (roads.ts → forks).
    ['crossTop', 'linkEast', 'eastStart', 'craneFork'],
    'Storage road',
  ),
  // From the cross road by the tank east through the crane yard, the long avenue's way on,
  // turning into Shed 2's north door so it ends where the trucks load (the user's call: it
  // ended in the open; scripts/port-sheds-grounds.mjs dresses its sides).
  // Its last run is square to the door on its axis (Shed 2's u −4) and ends at the wall's face.
  road('crane-lane', 8, ['craneFork', [1724, 722], [1746.4, 734], [1742.3, 763]]),
  // From the center road over the shed's north end and down the warehouse's west side to
  // the long avenue (the user's fixes: it turns here rather than running on north, and runs
  // straight off the center road).
  road('warehouse-west', 8, [
    'centerShed',
    'loopLink',
    [1125, 405],
    'warehouseShed',
    [1148, 460],
    // in round the warehouse's south-west corner, between its wall and the pallet depot
    [1144, 500],
    'warehouseSW',
    'shedAvenue',
  ]),
  // A short spur off the center road into the dorms' courtyard mouth, the gap in its low wall,
  // ending where the courtyard's paving starts (the user's call), in the center road's dark.
  road(
    'dorms-link',
    5,
    [
      [1055, 504.6],
      [1030, 504.6],
    ],
    undefined,
    { main: true },
  ),
  // The link from the upper avenue down to the warehouse's west road (the user's fix).
  road('shed-link', 6, ['shedLink', 'loopLink']),
  // The substation's service road: from its main gate east onto the ring road.
  road(
    'substation-road',
    8,
    [
      [692, 147],
      [778, 148],
    ],
    'Substation road',
  ),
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
    // wide of the Shipyard Workshop's north-west corner (it ran under it), to the junction at
    // the cross road's top
    [1598.6, 392.9],
    [1575.7, 430],
    'crossTop',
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
// Eight (the user's call), round the edge and shore: out of each other's sight at eye height
// (a sight block where the edge leaves a line open), clear of the cargo ship's berth, the
// extractions and the places' scavs. The PMC squads start at the ones the players don't use.
// A spawn is never on a place: its nearest loot about 30 m off or more, a place within reach,
// no scav in sight within 80 m. Each faces the map's middle. Entries: [id, x, z, cover] in the map's own meters; cover
// false where the place's own pieces already stand across the way in.
const SPAWN_FACING = [306, 199];
const SPAWNS = [
  ['substation-north', 17, 8],
  ['radio-hut-west', 142, 14],
  ['container-yard-north', 354.3, 15.9],
  ['east-road', 594, 241],
  ['marina-shore', 490, 322],
  ['south-pier', 293, 365],
  ['trawler-east', 86, 318],
  ['building-site-west', 45.5, 145.5],
].map(([id, x, z]) => [
  id,
  x,
  z,
  r2((Math.atan2(-(SPAWN_FACING[0] - x), -(SPAWN_FACING[1] - z)) * 180) / Math.PI),
]);
/** How far apart a six-party raid's spawns are, and a spawn from the extractions it can't use. */
const SPAWN_GAP = r2(150 * K);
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
    // the boatman takes you off for a fee (the user's call): Port's paid extraction
    pay: 5000,
  },
  // the rail tunnel's open arch (port-rail.mjs): past the fallen leaf and the rubble the gap
  // is too tight for a pack, so you leave your backpack behind (the user's call)
  { id: 'tunnel', name: 'Rail Tunnel', r: RAIL_SQUEEZE, noBackpack: true },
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
      // (the slipway's trench, beside it, doesn't count: the quay's paved to its walls)
      return [-1, 0, 1].every((dx) =>
        [-1, 0, 1].every(
          (dz) => inSlip(x + dx, z + dz) || Math.abs(graded.heightAt(x + dx, z + dz)) < 0.005,
        ),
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
// Aprons paved square to turned buildings, out to the roads round them (mapkit/apron.mjs): the
// Main Warehouse's bays' yard and the Dockers' Club's forecourt, each in its group's frame.
pavingGroup.nodes.push(
  ...pavedApron({
    id: 'wh-yard-paving',
    pos: img(1318.5, 489.5),
    yaw: -10,
    span: [-56, 56],
    from: 29.6,
    dir: 1,
    roads: ROADS.filter((r) => r.id === 'long-avenue' || r.id === 'warehouse-west'),
    color: C.lot,
    top: PAVING_TOP,
  }),
  // the ground south of the motor works (the lockup court's scrap compound), to the avenue
  ...pavedApron({
    id: 'court-south-paving',
    pos: img(1318.5, 489.5),
    yaw: -10,
    span: [56, 74], // from where the warehouse yard's paving ends
    from: 38.1,
    dir: 1,
    roads: ROADS.filter((r) => r.id === 'long-avenue'),
    color: C.lot,
    top: PAVING_TOP,
  }),
  // the smokehouse's pavement, from its front and its parking out to the harbor street, on
  // to the bus stop
  ...pavedApron({
    id: 'smoke-front-paving',
    pos: img(993, 821.4),
    yaw: 0,
    span: [-10, 29],
    from: 7.1,
    dir: 1,
    roads: ROADS.filter((r) => r.id === 'harbor-street'),
    color: C.lot,
    top: PAVING_TOP,
  }),
  // the welding shop's door and the tire shop's forecourt and bay, out to the harbor street
  ...[
    ['weld', img(898.6, 816), [-0.4, 5.4], 5.6],
    ['tire-forecourt', img(940, 812), [-6.3, 1], 4.1],
    ['tire-bay', img(940, 812), [1, 6.1], 9.1],
  ].flatMap(([id, pos, span, from]) =>
    pavedApron({
      id: `${id}-paving`,
      pos,
      yaw: 0,
      span,
      from,
      dir: 1,
      roads: ROADS.filter((r) => r.id === 'harbor-street'),
      color: C.lot,
      top: PAVING_TOP,
    }),
  ),
  // the café's front, out to the south road (local x is the plot's z)
  ...pavedApron({
    id: 'cafe-paving',
    pos: PLOT_AT,
    yaw: -90,
    span: [-2.6, 5.1],
    from: -15.6,
    dir: -1,
    roads: ROADS.filter((r) => r.id === 'south-road'),
    color: C.lot,
    top: PAVING_TOP,
  }),
  // the Ferry Terminal's side of the south road, out to the road's edge (the image's paving
  // stops short and left a strip of grass); cut at the renderer's chunk lines
  ...[
    [228, 258],
    [258, 290],
    [290, 318],
  ].map(([z0, z1], k) => ({
    id: `ferry-road-paving-${k + 1}`,
    ...box(240.7, z0, 242, z1, 0, PAVING_TOP, C.lot, { collide: false }),
  })),
  // the verge at the sheds' wall's corner, where the two roads meet (the mask leaves the cells
  // the roads grade)
  {
    id: 'sheds-corner-paving',
    ...box(386, 216, 394, 220, 0, PAVING_TOP, C.lot, { collide: false }),
  },
  // the Dockers' Club's forecourt, from its front out to the ring road
  ...pavedApron({
    id: 'club-forecourt-paving',
    pos: [CLUB_PLACE.pos[0], CLUB_PLACE.pos[2]],
    yaw: CLUB_PLACE.yaw,
    span: [-14.1, 10.2],
    from: 5.6,
    dir: 1,
    roads: ROADS.filter((r) => r.id === 'ring-road'),
    color: C.lot,
    top: PAVING_TOP,
  }),
  ...customsPaving(),
);
/**
 * The Customs Office's grounds paved square to its buildings out to the roads round them
 * (the image's stepped blocks left grass wedges and notches between them and the roads): its
 * north apron and the impound lot to the ring road, the west verge to it, the front to the
 * upper avenue, the east side to the center road, and the yard between the buildings. In the
 * building group's frame (port-customs.mjs, moved whole); the spans never overlap.
 */
function customsPaving() {
  const [mx, mz] = CUSTOMS_MIDDLE;
  const pos = [r2(mx * K - mx), r2(mz * K - mz)];
  const road = (...ids) => ROADS.filter((r) => ids.includes(r.id));
  const { SX0, SZ0, SZ1, HX0, HX1 } = CUSTOMS_FRAME;
  const common = { pos, color: C.lot, top: PAVING_TOP };
  const w = (x0, z0, x1, z1) => [
    r2(pos[0] + x0),
    r2(pos[1] + z0),
    r2(pos[0] + x1),
    r2(pos[1] + z1),
  ];
  const flat = (id, [x0, z0, x1, z1]) => ({
    id,
    ...box(x0, z0, x1, z1, 0, PAVING_TOP - 0.01, C.lot, { collide: false }),
  });
  return [
    // north, from the shed's face to the ring road (the impound lot), the house's 1 m behind
    ...pavedApron({
      ...common,
      id: 'customs-paving-n',
      yaw: 0,
      span: [162, 262],
      from: SZ0,
      dir: -1,
      roads: road('ring-road'),
    }),
    // south, from the front to the upper avenue
    ...pavedApron({
      ...common,
      id: 'customs-paving-s',
      yaw: 0,
      span: [152, 262],
      from: SZ1,
      dir: 1,
      roads: road('upper-avenue', 'ring-road'),
    }),
    // west, from the shed's west wall to the ring road (local x is the building's -z)
    ...pavedApron({
      ...common,
      id: 'customs-paving-w',
      yaw: 90,
      span: [-SZ1, -SZ0],
      from: SX0,
      dir: -1,
      roads: road('ring-road', 'substation-road'),
    }),
    // east, from the house's east wall to the center road (local x is the building's z)
    ...pavedApron({
      ...common,
      id: 'customs-paving-e',
      yaw: -90,
      span: [SZ0, SZ1],
      from: -HX1,
      dir: -1,
      roads: road('center-road'),
    }),
    // the yard between the buildings, and the strip along the house's north face
    flat('customs-paving-yard', w(CUSTOMS_FRAME.SX1, SZ0, HX0, SZ1)),
    flat('customs-paving-house-n', w(HX0, SZ0, HX1, CUSTOMS_FRAME.HZ0)),
  ];
}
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
  const hutNodes = hut({ C, id: 'weighbridge-hut', name: 'Weighbridge hut', L: 7, D: 5 });
  const weighHut = [
    ...hutNodes,
    ...weighHutOutside({ C, id: 'weighbridge-hut', nodes: hutNodes, half: [3.5, 2.5] }),
  ];
  const sheds = [9, 20, 31].map((t, k) =>
    turned(`Tally shed ${k + 1}`, tallyShed({ C, id: `tally-${k + 1}`, k }), onAvenue(t), u),
  );
  return [
    ...sheds,
    turned('Weighbridge hut', weighHut, onAvenue(42), u),
    turned('Weighbridge', weighbridge({ C, id: 'weighbridge' }), onAvenue(55), u),
    // facing the cross road, backs to the warehouse's east wall
    // between the warehouse's east wall and the cross road, square to the warehouse
    fitted('Lockup court', [1318.5, 489.5], 10, withCourtOutside(lockupCourt({ C }))),
    // its scrap compound, the court's van, the apron's hatching (port-lockups-grounds.mjs)
    fitted('Lockup court grounds', [1318.5, 489.5], 10, lockupGrounds()),
    // west of the warehouse's loading bays, facing the long avenue
    turned('Canteen', canteen({ C, id: 'canteen', name: 'Canteen' }), img(1183, 585.7), [1, 0]),
    // the lorry park and the weighbridge's truck (scripts/port-truckyard-grounds.mjs)
    group('Truck yard grounds', truckyardGrounds()),
  ];
}
const placeGroups = PLACES.map((p) => group(p.name, [...p.nodes, ...(p.extra ?? [])]));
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
[...placeGroups, ...HOUSES, ...CLUTTER, ...spawnCover(), ship, pavingGroup].forEach((g) =>
  collect(g),
);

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
/**
 * Woods added later, each on its own seed, so planting them doesn't shift the shared
 * sequence the rest of the map is drawn from (every tree and scattered piece would move).
 */
const LATER_WOODS = [
  // the trees between the south road and its quay: cover on the South extraction's approach
  [1126, 918, 1164, 1024, 1 / 12, 11],
  // the image's wooded triangle between the ring road, the south road and the Old Quay: cover
  // on the run north from the Old Quay
  [1040, 960, 1095, 1035, 1 / 14, 13],
  // and inside the ring road's bend west of the Maintenance garage
  [573, 644, 658, 758, 1 / 35, 19],
];
const seeded = (s) => () => {
  s = (s * 16807) % 2147483647;
  return (s - 1) / 2147483646;
};
const trees = [];
for (const [x0, y0, x1, y1, density, own] of [...WOODS, ...LATER_WOODS]) {
  const rand_ = own ? seeded(own) : rand;
  const [mx0, mz0] = img(x0, y0);
  const [mx1, mz1] = img(x1, y1);
  const count = Math.round((mx1 - mx0) * (mz1 - mz0) * density);
  for (let k = 0; k < count; k++) {
    const x = mx0 + rand_() * (mx1 - mx0);
    const z = mz0 + rand_() * (mz1 - mz0);
    if (x < 3 || z < 3 || x > W - 3 || z > D - 3) continue;
    // the first woods test the ground before the rises, so adding a rise doesn't shift the
    // shared sequence; trees a rise came up under are lifted onto it (below)
    const [lo, hi] = (own ? ground : baseGround).groundRange(x - 3, z - 3, x + 3, z + 3);
    if (lo < -0.01 || hi > 0.5) continue;
    if (nearRoad(x, z, 2.5)) continue;
    if (solids.some((f) => inFootprint(f, x, z))) continue;
    if (SPAWNS.some(([, sx, sz]) => Math.hypot(sx - x, sz - z) < 6)) continue;
    if (trees.some((t) => Math.hypot(t.pos[0] - x, t.pos[2] - z) < 4)) continue;
    trees.push(
      prefab(rand_() < 0.3 ? 'broadleaf-tree' : 'pine-tree', x, z, {
        id: `tree-${trees.length + 1}`,
        yaw: Math.round(rand_() * 360),
      }),
    );
  }
}

// The rail yard's ground is kept clear of the woods' trees (after they're drawn, so the shared
// sequence doesn't shift).
for (let i = trees.length - 1; i >= 0; i--) {
  const [x, , z] = trees[i].pos;
  if (inRailYard(x, z)) trees.splice(i, 1);
}
// Trees the rises came up under stand on the raised ground, a little sunk into the slope.
for (const t of trees) {
  const [x, , z] = t.pos;
  const g = groundAt(x, z);
  if (g > 0.05 && baseGround.groundAt(x, z) <= 0.05) t.pos = [x, r2(g - 0.15), z];
}

/** The rocks on the spine north of the rail yard, by hand: [prefab, x, z, yaw]. */
const WEST_ROCKS = [
  // the spine's north end, and its slope down toward the rail yard
  ['rock-large', 12.5, 251.5, 100],
  ['rock', 15, 258.5, 30],
  ['rock-large', 10.5, 263, 145],
  ['rock-large', 14.5, 270, 15],
  ['rock', 17.5, 276.5, 80],
  ['rock-large', 34, 268, 160],
]
  .filter(([, x, z]) => groundAt(x, z) > -0.01)
  .map(([name, x, z, yaw], k) =>
    prefab(name, x, z, { id: `west-rock-${k + 1}`, yaw }, r2(groundAt(x, z) - 0.3)),
  );

// ---------------------------------------------------------------- the in-between
// No random scatter (the user's call): every piece between the places is put down on
// purpose, area by area, in its own builder (the harbor dock, the south quay), and the
// open-ground cap is met by design. Only the woods are random.

/**
 * A spawn uses only the extractions on the map's other side (the user's call): those more
 * than 90 degrees round the map's middle from it. Where that leaves fewer than two, or none
 * free, the farthest of the rest are added until it doesn't. Returns the ones ruled out.
 */
function nearSide(x, z) {
  const [mx, mz] = [W / 2, D / 2];
  const far = EXTRACTS.map((e) => {
    const [ex, ez] = center(e.r);
    const across = (x - mx) * (ex - mx) + (z - mz) * (ez - mz) < 0;
    return { e, across, d: Math.hypot(ex - x, ez - z) };
  }).sort((a, b) => b.d - a.d);
  const open = far.filter((f) => f.across);
  const free = (f) => !f.e.pay && !f.e.noBackpack;
  for (const f of far) {
    if (open.length >= 2 && open.some(free)) break;
    if (!open.includes(f) && (open.length < 2 || free(f))) open.push(f);
  }
  return far.filter((f) => !open.includes(f)).map((f) => f.e.id);
}

const spawnNodes = SPAWNS.map(([id, x, z, yaw]) => ({
  type: 'playerSpawn',
  id,
  pos: [x, r2(groundAt(x, z)), z],
  yaw,
  noExtracts: nearSide(x, z),
}));

const edge = (id, x0, z0, x1, z1) => {
  const [lo, hi] = ground.groundRange(x0, z0, x1, z1);
  return { id, ...box(x0, z0, x1, z1, lo - 1, hi + 10, '#5a8ab8', { invisible: true }) };
};
// The outer fence where land meets the edge, its gates and the treeline outside (port-perimeter.mjs).
const outskirts = perimeter({ W, D, roads: ROADS, extracts: EXTRACTS.map((e) => e.r), groundAt });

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
  name: 'Port Sterling',
  environment: { sky: '#9fb0b8', fogNear: 60, fogFar: 160 },
  terrain: ground.node(C.grass, [
    // the slipway's trench: no ground there, its floor and walls are boxes
    ...Array.from({ length: (SLIP_MAP.coast - SLIP_MAP.x0) / CELL }, (_, a) =>
      Array.from({ length: (SLIP_MAP.z1 - SLIP_MAP.z0) / CELL }, (_, b) => [
        (SLIP_MAP.x0 - ORIGIN[0]) / CELL + a,
        (SLIP_MAP.z0 - ORIGIN[1]) / CELL + b,
      ]),
    ).flat(),
    // the garage's inspection pit
    ...Array.from({ length: (GARAGE_PIT[3] - GARAGE_PIT[1]) / CELL }, (_, b) => [
      (GARAGE_PIT[0] - ORIGIN[0]) / CELL,
      (GARAGE_PIT[1] - ORIGIN[1]) / CELL + b,
    ]),
    // the substation's dig and cable tunnel
    ...[
      ...new Set(
        SUBSTATION_HOLES.flatMap(([x0, z0, x1, z1]) =>
          Array.from({ length: ((x1 - x0) / CELL) * ((z1 - z0) / CELL) }, (_, k) =>
            [
              (x0 - ORIGIN[0]) / CELL + (k % ((x1 - x0) / CELL)),
              (z0 - ORIGIN[1]) / CELL + Math.floor(k / ((x1 - x0) / CELL)),
            ].join(','),
          ),
        ),
      ),
    ].map((k) => k.split(',').map(Number)),
    // the shore's cells: their faces are the ground there
    ...SHORE_FALL.flatMap((row, j) => row.flatMap((f, i) => (f ? [[i, j]] : []))),
  ]),
  hearingScale: 0.6,
  scavStartShare: PORT_SCAV_START_SHARE,
  scavPerSlot: PORT_SCAV_PER_SLOT,
  pmcs: PORT_PMCS,
  roads: ROADS,
  marks: MARKS,
  nodes: [
    group('Spawns', spawnNodes),
    buildAi({ group, r2, roads: ROADS }),
    ...placeGroups,
    group('Houses', HOUSES),
    group('Vehicles and cargo', CLUTTER),
    group('Spawn cover', spawnCover()),
    ship,
    supplyShipGroup(),
    harborPier,
    southQuay,
    harborPlotGroup,
    group('Ring road verge', ringVerge()),
    group('West rocks', WEST_ROCKS),
    group('Rail yard', railYard({ C })),
    pavingGroup,
    group('Trees', trees),
    group('Shore', shoreFaces()),
    // the sea: a sheet under the land; it laps up the slipway's floor where that falls below
    // it. It leaves out the ground over the substation's dig and tunnel (dug below the sea's
    // level, and dry), as four sheets round it.
    group(
      'Water',
      seaSheets().map(([x0, z0, x1, z1], k) => ({
        type: 'water',
        id: `sea-${k + 1}`,
        pos: [r2((x0 + x1) / 2), SEA, r2((z0 + z1) / 2)],
        size: [r2(x1 - x0), r2(z1 - z0)],
        color: C.water,
      })),
    ),
    group('Outer fence', [...outskirts.fence, ...outskirts.gates]),
    group('Treeline', outskirts.trees),
    edges,
    labels,
  ],
  zones: [
    ...EXTRACTS.map((e) => {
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
        extraction: {
          y: r2(e.y ?? groundAt(...center(e.r))),
          height: 4,
          ...(e.pay ? { pay: e.pay } : {}),
          ...(e.noBackpack ? { noBackpack: true } : {}),
        },
      };
    }),
    // The Captain's ground (PT-16): her hull's outline, stem to stern, side to side.
    {
      id: SHIP_GROUND,
      name: 'Coral Meridian',
      points: [
        [SHIP.x0, SHIP.z0],
        [SHIP.x1, SHIP.z0],
        [SHIP.x1, SHIP.z1],
        [SHIP.x0, SHIP.z1],
      ].map(([x, z]) => shipToMap.at(x, z).map(r2)),
    },
  ],
};

const raid = {
  formatVersion: 1,
  id: 'port',
  name: 'Port Sterling',
  map: 'port',
  duration: 1500,
  order: 1,
  tags: ['starter'],
};

// ---------------------------------------------------------------- checks printed each run

function spawnReport() {
  if (!SPAWNS.length) {
    console.log('spawns: none yet (placed once the layout settles)');
    console.log(`trees: ${trees.length}`);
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
  console.log(`trees: ${trees.length}`);
}

// The loot pass last, over everything built (scripts/port-loot.mjs).
{
  const files = {};
  for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
    if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
  portFurnish(map.nodes);
  portLoot(map.nodes, lib, lib.loadById(lib.PREFAB_FORMAT, files));
}

await writeGenerated({ file: MAP_FILE, map, by: fileURLToPath(import.meta.url), root: ROOT, argv });
await writeOnce({ file: RAID_FILE, doc: raid, root: ROOT, argv });
spawnReport();
