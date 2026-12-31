// Generates Calder's block-out (CA-2): content/maps/calder.json and its dev-only raid, from
// the approved plan in scripts/calder-plan.mjs (docs/features/maps/calder.md). Bones only:
// the street grid in its New York-inspired kit (asphalt, curbed concrete sidewalks,
// crosswalks, lane lines, signals and stop signs), the plaza, every place
// as massing with its ways in (a ground-floor shell, solid above), the checkpoint, the
// cordon with its gates and spawn cover, the line breakers, the extracts and the skyline
// past the fence. Interiors and loot come in later sessions.
//
// Re-runs keep what the user made or changed by hand (MK-2, scripts/mapkit/generated.mjs).
//
//   node scripts/gen-calder.mjs [--dry-run] [--reclaim <key>,… | all] [--dump <file>]
//
// Map meters: x east 0..W, z south 0..D, y up; the blocks stand SLAB above the roadway.
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mixCars } from './mapkit/cars.mjs';
import { writeGenerated, writeOnce } from './mapkit/generated.mjs';
import { importTs, readContent } from './mapkit/import-ts.mjs';
import { box, drawn, group, label, prefab, r2, yawAlongX } from './mapkit/nodes.mjs';
import { union } from './mapkit/rooms.mjs';
import { terrainGrid } from './mapkit/terrain.mjs';
import * as P from './calder-plan.mjs';
import { ballCourt } from './calder-court.mjs';
import { bank, bankHoles, bankOpenings } from './calder-bank.mjs';
import { alley } from './calder-alley.mjs';
import { SHUT_TOP, shutFront, tower } from './calder-blocks.mjs';
import { checkpoint as checkpointNodes } from './calder-checkpoint.mjs';
import { depot } from './calder-depot.mjs';
import { hotel } from './calder-hotel.mjs';
import { hunting } from './calder-hunting.mjs';
import { laundromat } from './calder-laundromat.mjs';
import {
  CALDER_PMCS,
  CALDER_SCAV_PER_SLOT,
  CALDER_SCAV_START_SHARE,
  calderAi,
} from './calder-ai.mjs';
import { ceilingLights, darkRooms, lightAreas } from './calder-lights.mjs';
import { calderLoot, lootFurniture } from './calder-loot.mjs';
import { market } from './calder-market.mjs';
import { questMarkers, questZones } from './calder-quests.mjs';
import { museum } from './calder-museum.mjs';
import { office } from './calder-office.mjs';
import { plaza as plazaCover, pocketSquare } from './calder-plaza.mjs';
import { scaffolding } from './calder-scaffolds.mjs';
import { motorPool, streetGaps, streetTraffic } from './calder-streets.mjs';
import { shop } from './calder-shops.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const MAP_FILE = resolve(ROOT, 'content/maps/calder.json');
const RAID_FILE = resolve(ROOT, 'content/raids/calder.json');
const argv = process.argv.slice(2);
const lib = await importTs();
const { W, D, WALK } = P;

/** The curb: blocks (sidewalks and all) stand this far above the roadway. */
const SLAB = 0.15;

const C = {
  asphalt: '#3b3e42',
  walk: '#b5b0a6',
  plaza: '#cfc6b3',
  yellow: '#d9b43a',
  white: '#e9e8e2',
  floor: '#8d8a83',
  lot: '#45484c',
  skyline: ['#6d7075', '#7a7c80', '#62666b', '#83817c'],
};

// ---------------------------------------------------------------- terrain

const ORIGIN = [-30, -30];
const CELL = 2;
const ground = terrainGrid({
  origin: ORIGIN,
  cellSize: CELL,
  cols: (W + 60) / CELL,
  rows: (D + 60) / CELL,
  height: () => 0,
});

// ---------------------------------------------------------------- blocks and plaza

/** Where the bank's stairwells open in the street slab. */
const OPENINGS = bankOpenings();
/** Rects overlapping (more than touching). */
const meets = (a, b) =>
  Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
// Each block a curbed slab, open where a stairwell comes up through it.
const blocks = P.BLOCKS.flatMap((b) => {
  const holes = OPENINGS.filter((o) => meets(o.r, b.r)).map((o) => o.r);
  return holes.length
    ? union([b.r], holes, 0, SLAB, C.walk).map((n, k) => ({ id: `block-${b.id}-${k + 1}`, ...n }))
    : [box(b.r[0], b.r[1], b.r[2], b.r[3], 0, SLAB, C.walk, { id: `block-${b.id}` })];
});
// Corwin Way's line, which the checkpoint stands across and the buildings round it face.
const NORM = Math.hypot(1, P.DIAGONAL.slope);
const nX = -P.DIAGONAL.slope / NORM; // across Corwin Way, toward its north-east side
const nZ = 1 / NORM;
const onWay = (x, o = 0) => [x + nX * o, P.diagonalZ(x) + nZ * o];
const HALF = P.DIAGONAL.road / 2;
const inRect = ([x, z], [x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

// the plaza's paving
const plaza = union([P.PLAZA.r], [], SLAB, SLAB + 0.01, C.plaza, { collide: false }).map(
  (n, k) => ({ id: `plaza-paving-${k + 1}`, ...n }),
);

// ---------------------------------------------------------------- street markings

/** Every pair of roads that cross or meet: the junction boxes markings stop short of. */
const vertical = (r) => r.r[3] - r.r[1] > r.r[2] - r.r[0];
const junctions = [];
for (let i = 0; i < P.ROADS.length; i++)
  for (let j = i + 1; j < P.ROADS.length; j++) {
    const a = P.ROADS[i].r;
    const b = P.ROADS[j].r;
    if (a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]) continue;
    junctions.push([
      Math.max(a[0], b[0]) - (vertical(P.ROADS[j]) ? 0 : 0),
      Math.max(a[1], b[1]),
      Math.min(a[2], b[2]),
      Math.min(a[3], b[3]),
      P.ROADS[i],
      P.ROADS[j],
    ]);
  }

/** A road's free runs along its length, junctions (and a margin for crosswalks) taken out. */
function freeRuns(road, margin) {
  const v = vertical(road);
  const [x0, z0, x1, z1] = road.r;
  let runs = [[v ? z0 : x0, v ? z1 : x1]];
  for (const [ax0, az0, ax1, az1, a, b] of junctions) {
    if (a !== road && b !== road) continue;
    const other = a === road ? b : a;
    const [ox0, oz0, ox1, oz1] = other.r;
    // the other road's span across this one (a T or a crossing), or the corner overlap
    const lo = v ? Math.max(az0, oz0) : Math.max(ax0, ox0);
    const hi = v ? Math.min(az1, oz1) : Math.min(ax1, ox1);
    const cut = [lo - margin, hi + margin];
    runs = runs.flatMap(([s, e]) =>
      [
        [s, Math.min(e, cut[0])],
        [Math.max(s, cut[1]), e],
      ].filter(([p, q]) => q - p > 1),
    );
  }
  return runs;
}

const marks = [];
let markN = 0;
const mark = (x0, z0, x1, z1, color) =>
  marks.push(drawn(x0, z0, x1, z1, 0.01, 0.02, color, { id: `mark-${++markN}` }));
const MARGIN = 5; // crosswalk (0.5..3.5) and stop bar before the lines start
for (const road of P.ROADS.filter((r) => r.kind !== 'alley')) {
  const v = vertical(road);
  const [x0, z0, x1, z1] = road.r;
  const mid = v ? (x0 + x1) / 2 : (z0 + z1) / 2;
  const width = v ? x1 - x0 : z1 - z0;
  for (const [s, e] of freeRuns(road, MARGIN)) {
    // double yellow down the middle
    for (const o of [-0.2, 0.2]) {
      const [a, b] = [mid + o - 0.06, mid + o + 0.06];
      if (v) mark(a, s, b, e, C.yellow);
      else mark(s, a, e, b, C.yellow);
    }
    // wide roads: a dashed white lane line each side
    if (width >= 14)
      for (const o of [-width / 4, width / 4])
        for (let t = s + 1; t + 3 <= e; t += 9) {
          const [a, b] = [mid + o - 0.06, mid + o + 0.06];
          if (v) mark(a, t, b, t + 3, C.white);
          else mark(t, a, t + 3, b, C.white);
        }
    // stop bars across the inbound half at each end that meets a junction
    const ends = [];
    if (s > (v ? z0 : x0) + 0.5) ends.push([s, -1]);
    if (e < (v ? z1 : x1) - 0.5) ends.push([e, 1]);
    for (const [at, side] of ends) {
      // traffic drives on the right: arriving at the far end (side 1) is the west/north half
      const [lo, hi] =
        side > 0 ? [mid - width / 2 + 0.3, mid - 0.4] : [mid + 0.4, mid + width / 2 - 0.3];
      const p = at - side * 0.8;
      if (v) mark(lo, p - 0.2, hi, p + 0.2, C.white);
      else mark(p - 0.2, lo, p + 0.2, hi, C.white);
    }
  }
}
// crosswalks: continental bars on every leg of every junction that a road leaves by
const inRoad = (x, z) => P.ROADS.some((r) => inRect([x, z], r.r));
for (const j of P.intersections()) {
  const [x0, z0, x1, z1] = j.r;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const legs = [
    ['n', inRoad(cx, z0 - 2)],
    ['s', inRoad(cx, z1 + 2)],
    ['w', inRoad(x0 - 2, cz)],
    ['e', inRoad(x1 + 2, cz)],
  ];
  for (const [side, open] of legs) {
    if (!open) continue;
    if (side === 'n' || side === 's') {
      const [a, b] = side === 'n' ? [z0 - 3.5, z0 - 0.5] : [z1 + 0.5, z1 + 3.5];
      for (let t = x0 + 0.6; t + 0.6 <= x1 - 0.5; t += 1.2) mark(t, a, t + 0.6, b, C.white);
    } else {
      const [a, b] = side === 'w' ? [x0 - 3.5, x0 - 0.5] : [x1 + 0.5, x1 + 3.5];
      for (let t = z0 + 0.6; t + 0.6 <= z1 - 0.5; t += 1.2) mark(a, t, b, t + 0.6, C.white);
    }
  }
}

// signals and stop signs on the corners (on a sidewalk, never on the road)
const inBlock = (x, z) =>
  P.BLOCKS.some((b) => inRect([x, z], [b.r[0] + 0.3, b.r[1] + 0.3, b.r[2] - 0.3, b.r[3] - 0.3]));
/** Clear of the checkpoint and the plaza's mouths, along Corwin Way's line. */
const offWay = (x, z) =>
  x < P.CHECKPOINT.band[0] - 4 ||
  x > P.PLAZA.band[1] + 2 ||
  Math.abs(P.fromDiagonal(x, z)) > HALF + WALK + 0.5;
const street = [];
for (const j of P.intersections()) {
  const [x0, z0, x1, z1] = j.r;
  const corners = [
    [x0 - 1.2, z0 - 1.2, 0, 'nw'],
    [x1 + 1.2, z1 + 1.2, 180, 'se'],
    [x1 + 1.2, z0 - 1.2, 90, 'ne'],
    [x0 - 1.2, z1 + 1.2, -90, 'sw'],
  ];
  // two opposite corners where they're free; at a five-way Corwin Way takes some, so the
  // first two free corners of the four
  const free = corners.filter(([x, z]) => inBlock(x, z) && offWay(x, z));
  for (const [x, z, yaw, tag] of free.slice(0, 2)) {
    const id = `${j.control === 'signals' ? 'signal' : 'stop'}-${j.with.join('-')}-${tag}`;
    street.push(
      prefab(j.control === 'signals' ? 'traffic-signal' : 'stop-sign', x, z, { id, yaw }, SLAB),
    );
  }
}
// street lamps down both sides of every block, every 24 m, off the corners, and moved
// along the curb off any place's way in, so none stands in front of a door
const doors = P.PLACES.filter((p) => p.kind !== 'shut').flatMap(({ r: [x0, z0, x1, z1], ways }) =>
  (ways ?? []).map(([side, at]) =>
    side === 'n'
      ? [x0 + at, z0]
      : side === 's'
        ? [x0 + at, z1]
        : side === 'w'
          ? [x0, z0 + at]
          : [x1, z0 + at],
  ),
);
const byDoor = (x, z) => doors.some(([dx, dz]) => Math.hypot(x - dx, z - dz) < 5.5);
let lampN = 0;
for (const b of P.BLOCKS) {
  const [x0, z0, x1, z1] = b.r;
  const edges = [
    [x0 + 8, z0 + 0.6, x1 - 8, z0 + 0.6],
    [x0 + 8, z1 - 0.6, x1 - 8, z1 - 0.6],
    [x0 + 0.6, z0 + 8, x0 + 0.6, z1 - 8],
    [x1 - 0.6, z0 + 8, x1 - 0.6, z1 - 8],
  ];
  for (const [ax, az, bx, bz] of edges) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 24));
    for (let k = 0; k <= n; k++) {
      let x = ax + ((bx - ax) * k) / n;
      let z = az + ((bz - az) * k) / n;
      // 3.5 m along the curb, toward the block's middle so it stays off the corner
      if (byDoor(x, z)) {
        const t = k < n / 2 ? 1 : -1;
        const to = [3.5 * t, -3.5 * t, 6 * t, -6 * t]
          .map((d) => [x + (d * (bx - ax)) / len, z + (d * (bz - az)) / len])
          .find(([x, z]) => !byDoor(x, z));
        if (!to) continue;
        [x, z] = to;
      }
      if (!offWay(x, z) || inRect([x, z], P.PLAZA.r)) continue;
      street.push(prefab('street-lamp', x, z, { id: `lamp-${++lampN}` }, SLAB));
    }
  }
}

// ---------------------------------------------------------------- places

function place(p, k) {
  const [x0, z0, x1, z1] = p.r;
  const nodes = [];
  if (p.kind === 'shut')
    return group(p.id, [...shutFront(p, k, SLAB), ...(tower(p, SHUT_TOP) ?? [])]);
  if (p.lot) {
    nodes.push(drawn(x0, z0, x1, z1, SLAB, SLAB + 0.01, C.lot, { id: `${p.id}-surface` }));
    // the parked buses, angled into bays in two rows, gaps to walk between
    const bays = [
      [160, 291, 82],
      [177, 289, 98],
      [196, 291, 84],
      [166, 305, 96],
      [186, 306, 80],
      [203, 304, 94],
    ];
    bays.forEach(([x, z, yaw], i) =>
      nodes.push(prefab('city-bus-open', x, z, { id: `${p.id}-bus-${i + 1}`, yaw }, SLAB + 0.01)),
    );
    return group(p.id, nodes);
  }
  return shop(p, SLAB);
}
/** The places with a builder of their own. */
const BUILT = {
  hotel: () => hotel(SLAB),
  office: () => office(SLAB),
  depot: () => depot(SLAB),
  bank: () => bank(SLAB),
  supermarket: () => market(SLAB),
  hunting: () => hunting(SLAB),
  laundromat: (p) => laundromat(p, SLAB),
  museum: () => museum(SLAB),
};
const places = P.PLACES.map((p, k) => BUILT[p.id]?.(p) ?? place(p, k));

// ---------------------------------------------------------------- yards

/** What's left standing in the gaps between the blocks' buildings. */
const yards = [
  // the south-east block: its alley and the lane behind
  ['dumpster', 316, 288, 90],
  ['dumpster', 319.8, 281, 88],
  ['skip-bin', 300, 299.4, 90],
  ['crate-pallet', 312, 298, 0],
  ['car', 285.4, 306, 4],
  ['covered-car', 285.6, 313, 176],
  ['dumpster', 328, 299.4, 0],
  ['transformer-enclosure', 333.6, 297.7, 0],
  // the lot south of the east shops
  ['car', 249, 240.6, 90],
  ['box-van', 251.6, 247.4, 84],
  ['car', 249.4, 254, -90],
  ['dumpster', 247, 231.4, 90],
  ['crate-pallet', 236, 230.6, 90],
  ['skip-bin', 241, 228, 0],
  // the north-west block's yard
  ['box-van', 60, 52, 80],
  ['dumpster', 48.2, 48, 90],
  ['dumpster', 48.4, 33, 88],
  ['car', 47.4, 26.2, 90],
  ['covered-car', 47.4, 29.8, -90],
  ['car', 70, 58.6, 0],
  ['transformer-enclosure', 50, 60, 0],
].map(([name, x, z, yaw], k) =>
  prefab(name, x, z, { id: `yard-${k + 1}-${name}`, ...(yaw ? { yaw } : {}) }, SLAB),
);

// ---------------------------------------------------------------- the checkpoint

/** A yaw that lays a prefab across Corwin Way. */
const acrossYaw = yawAlongX([0, 0], [nX, nZ]);
const checkpoint = checkpointNodes(SLAB);

// ---------------------------------------------------------------- cordon, gates, spawns

const cordon = [];
let fenceN = 0;
const gateHalf = 6;
const sides = [
  ['n', (t) => [t, 1], (g) => g.at[1] === 0, (g) => g.at[0], W, 0],
  ['s', (t) => [t, D - 1], (g) => g.at[1] === D, (g) => g.at[0], W, 0],
  ['w', (t) => [1, t], (g) => g.at[0] === 0, (g) => g.at[1], D, 90],
  ['e', (t) => [W - 1, t], (g) => g.at[0] === W, (g) => g.at[1], D, 90],
];
for (const [side, at, onSide, along, len, yaw] of sides) {
  const gates = P.GATES.filter(onSide).map(along);
  for (let t = 1.5; t + 1.5 <= len - 1; t += 3) {
    if (gates.some((g) => Math.abs(t - g) < gateHalf + 1.5)) continue;
    const [x, z] = at(t);
    cordon.push(prefab('concrete-panel-fence', x, z, { id: `fence-${side}-${++fenceN}`, yaw }));
  }
}
// the corners, where a side's run of panels (whole ones only) stops short: filled in plain
for (const [k, z] of [1, D - 1].entries())
  cordon.push(
    box(W - 3.1, z - 0.05, W - 1.05, z + 0.05, 0, 2.4, '#aaa69c', { id: `fence-corner-${k + 1}` }),
  );
// each gate shut by a boom barrier between barrier blocks
for (const g of P.GATES) {
  const alongX = g.at[1] === 0 || g.at[1] === D;
  const [x, z] =
    g.at[1] === 0
      ? [g.at[0], 1]
      : g.at[1] === D
        ? [g.at[0], D - 1]
        : g.at[0] === 0
          ? [1, g.at[1]]
          : [W - 1, g.at[1]];
  const yaw = alongX ? 0 : -90; // the arm runs along local +x: south on the side gates
  const off = (o) => (alongX ? [x + o, z] : [x, z + o]);
  for (const [k, o] of [-5.3, 5.3].entries())
    cordon.push(prefab('barrier-block', ...off(o), { id: `${g.id}-block-${k + 1}`, yaw }));
  cordon.push(prefab('boom-barrier-post', ...off(-3.6), { id: `${g.id}-boom-post`, yaw }));
  cordon.push(prefab('boom-barrier', ...off(-3.6), { id: `${g.id}-boom`, yaw }));
}
// invisible walls on the edge, so nothing leaves the play area
const edges = [
  box(-1, -1, W + 1, 0, -1, 20, '#5a8ab8', { id: 'edge-n', invisible: true }),
  box(-1, D, W + 1, D + 1, -1, 20, '#5a8ab8', { id: 'edge-s', invisible: true }),
  box(-1, 0, 0, D, -1, 20, '#5a8ab8', { id: 'edge-w', invisible: true }),
  box(W, 0, W + 1, D, -1, 20, '#5a8ab8', { id: 'edge-e', invisible: true }),
];

/** Inward from a gate: the unit step into the map. */
const inward = (g) =>
  g.at[1] === 0 ? [0, 1] : g.at[1] === D ? [0, -1] : g.at[0] === 0 ? [1, 0] : [-1, 0];
/** Along the cordon from a gate to its spawn: -1 or 1. */
const aside = (g, dz) => Math.sign(dz ? g.spawn[0] - g.at[0] : g.spawn[1] - g.at[1]);
/** A spawn looks into the map, turned from the trailer on its gate's side. */
const spawnYaw = (g, [dx, dz]) => {
  const t = aside(g, dz) * 0.8;
  return Math.round((Math.atan2(-(dx + (dz ? t : 0)), -(dz + (dx ? t : 0))) * 180) / Math.PI);
};
const mid = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const WAYS_OUT = 2; // each spawn gets its farthest extracts, this many (the user's call)
const spawns = [];
const spawnCover = [];
for (const g of P.GATES) {
  const [dx, dz] = inward(g);
  const [sx, sz] = g.spawn;
  const no = P.EXTRACTS.map((e) => ({
    id: e.id,
    d: Math.hypot(...mid(e.r).map((v, i) => v - g.spawn[i])),
  }))
    .sort((a, b) => b.d - a.d)
    .slice(WAYS_OUT)
    .map((e) => e.id);
  spawns.push({
    type: 'playerSpawn',
    id: g.id.replace(/-gate$/, ''),
    pos: [r2(sx), 0, r2(sz)],
    yaw: spawnYaw(g, [dx, dz]),
    noExtracts: no,
  });
  // a trailer dropped across the band on the gate's side, closing its line and the street's
  const back = -aside(g, dz) * 11;
  const [tx, tz] = [sx + (dz ? back : 0), sz + (dx ? back : 0)];
  spawnCover.push(
    prefab(P.GATES.indexOf(g) % 2 ? 'reefer-trailer' : 'box-trailer', tx, tz, {
      id: `${g.id}-trailer`,
      yaw: (dz ? 0 : 90) + 14,
    }),
  );
  // and a bus across the other way, farther off
  const on = aside(g, dz) * 18;
  spawnCover.push(
    prefab('city-bus-open', sx + (dz ? on : 0), sz + (dx ? on : 0), {
      id: `${g.id}-bus`,
      yaw: (dz ? 0 : 90) - 12,
    }),
  );
}

// ---------------------------------------------------------------- line breakers

/** Vehicles long enough to close a wide road but its walk-round gap, and for narrow ones. */
const BREAK_WIDE = [
  ['city-bus-open', 12],
  // a box trailer, not a flatbed: too low to break a line
  ['box-trailer', 13.6],
];
const BREAK_NARROW = [
  ['box-van', 7.1],
  ['armored-van', 8.4],
];
const breakers = [];
P.BREAKERS.forEach(([x, z, along], k) => {
  const road = P.ROADS.find((r) => inRect([x, z], r.r));
  const width = road ? (vertical(road) ? road.r[2] - road.r[0] : road.r[3] - road.r[1]) : 16;
  // narrow streets take the shorter vehicles; the rest go round one end, alternating
  const [kind, len] = (width < 12 ? BREAK_NARROW : BREAK_WIDE)[k % 2];
  const shift = ((width - len) / 2 - 0.6) * (k % 2 ? 1 : -1);
  const tilt = (k % 3) * 4 - 4;
  if (along === 'd') {
    const [px, pz] = [x + nX * shift, z + nZ * shift];
    breakers.push(
      prefab(kind, px, pz, { id: `breaker-${k + 1}`, yaw: r2(acrossYaw + 90 + tilt) }, SLAB + 0.01),
    );
    return;
  }
  // a prefab's length runs along its z: across an x bar it turns 90
  const [px, pz] = along === 'x' ? [x + shift, z] : [x, z + shift];
  breakers.push(
    prefab(kind, px, pz, { id: `breaker-${k + 1}`, yaw: (along === 'x' ? 90 : 0) + tilt }),
  );
  // the gap at its other end stays open: a walk round it, for the AI too
});

// ---------------------------------------------------------------- skyline past the fence

const skyline = [];
{
  let n = 0;
  const h = (i) => 34 + ((i * 37) % 53);
  // north and south: a row of masses either side of each street that runs out
  const cutsX = [0, 82, 98, 192, 202, 262, 278, W];
  const cutsZ = [0, 70, 80, 162, 172, 198, 208, 262, 272, D];
  for (let i = 0; i + 1 < cutsX.length; i++) {
    const [a, b] = [cutsX[i], cutsX[i + 1]];
    if (b - a < 20) continue;
    for (const [z0, z1] of [
      [-28, -6],
      [D + 6, D + 28],
    ])
      skyline.push(box(a + 2, z0, b - 2, z1, 0, h(++n), C.skyline[n % 4], { id: `skyline-${n}` }));
  }
  for (let i = 0; i + 1 < cutsZ.length; i++) {
    const [a, b] = [cutsZ[i], cutsZ[i + 1]];
    if (b - a < 20) continue;
    for (const [x0, x1] of [
      [-28, -6],
      [W + 6, W + 28],
    ])
      skyline.push(box(x0, a + 2, x1, b - 2, 0, h(++n), C.skyline[n % 4], { id: `skyline-${n}` }));
  }
}

// ---------------------------------------------------------------- extracts and labels

const zones = P.EXTRACTS.map((e) => ({
  id: e.id,
  name: e.name,
  points: [
    [e.r[0], e.r[1]],
    [e.r[2], e.r[1]],
    [e.r[2], e.r[3]],
    [e.r[0], e.r[3]],
  ],
  extraction: { y: 0, height: 4 },
}));
// The quests' own zones (QC-3): hidden, used only by discover objectives and kill conditions.
zones.push(...questZones(checkpoint));

const labels = [
  ...P.PLACES.filter((p) => p.kind === 'major' || p.kind === 'minor').map((p) =>
    label(p.name.replace(/ \(.*\)$/, ''), ...mid(p.r), 'area'),
  ),
  label('Plaza', ...mid(P.PLAZA.r), 'area'),
  label('Checkpoint', ...onWay((P.CHECKPOINT.band[0] + P.CHECKPOINT.band[1]) / 2)),
  label('Service Alley', 220, 140),
  label('Ball court', 33, 32, 'area'),
  ...P.ROADS.filter((r) => r.name && r.kind !== 'alley').map((r) => label(r.name, ...mid(r.r))),
];

// ---------------------------------------------------------------- the map

const map = {
  formatVersion: 4,
  id: 'calder',
  name: 'Calder',
  environment: {
    sky: '#a9b4bb',
    fogNear: 55,
    fogFar: 150,
    lightAreas: lightAreas(SLAB),
    darkRooms: darkRooms(SLAB),
  },
  terrain: ground.node(C.asphalt, bankHoles(ORIGIN, CELL)),
  hearingScale: 0.6,
  scavStartShare: CALDER_SCAV_START_SHARE,
  scavPerSlot: CALDER_SCAV_PER_SLOT,
  pmcs: CALDER_PMCS,
  zones,
  nodes: [
    group('Spawns', spawns),
    group('Quests', questMarkers(SLAB)),
    calderAi(),
    group('Blocks', blocks),
    group('Plaza', plaza),
    group('Markings', marks),
    group('Street furniture', street),
    group('Places', places),
    alley(SLAB),
    scaffolding(SLAB),
    plazaCover(SLAB),
    group('Pocket square', pocketSquare(SLAB)),
    group('Yards', yards),
    group('Ball court', ballCourt(SLAB)),
    group('Street traffic', streetTraffic()),
    group('Motor pool', motorPool(SLAB)),
    group('Street gaps', streetGaps(SLAB)),
    group('Checkpoint', checkpoint),
    group('Cordon', cordon),
    group('Spawn cover', spawnCover),
    group('Line breakers', breakers),
    group('Skyline', skyline),
    group('Edges', edges),
    group('Map labels', labels),
  ],
};
map.nodes.push(lootFurniture(map.nodes));

const raid = {
  formatVersion: 1,
  id: 'calder',
  name: 'Calder',
  map: 'calder',
  duration: 1200,
  order: 2,
  tags: ['test'],
  dev: true,
};

mixCars(map.nodes);

// Names on the city's vans, in turn, one in four plain; the painted ones (the army's) stay so.
{
  const names = ['box-van-swift', 'box-van-orchard', 'box-van-hale-bros', 'box-van'];
  let k = 0;
  const walk = (list) => {
    for (const n of list) {
      if (n.nodes) walk(n.nodes);
      if (n.prefab === 'box-van' && !n.colors) n.prefab = names[k++ % names.length];
    }
  };
  walk(map.nodes);
}

// Which vans stand open (the user's call): a van is closed unless it's named here, so an open
// one is a find worth crossing a street for and never a row of them. One at a place that has
// a van (its dock, bay or court), with the place's others shut, and one on a street halfway
// between two places, none near a spawn. The bank's court van holds the court's toolbox.
{
  const OPEN_VANS = new Set([
    // at places
    'hotel-court-32-armored-van',
    'bank-court-armored-van-1',
    'market-f50-box-van',
    'gas-lot-box-van-1',
    'alley-8-box-van',
    'plaza-armored-van-1',
    'court-van',
    'checkpoint-31-box-van',
    'motorpool-3-armored-van',
    'depot-service-box-van-1',
    // between places
    'street-queue-west-ave-134', // pharmacy and the plaza
    'street-parked-north-st-155', // laundromat and hotel
    'street-parked-north-st-217', // liquor store and market
    'street-queue-east-ave-209', // phone repair and museum
    'street-parked-delmar-st-196', // office and restaurant
    'street-parked-ashby-st-67', // pawn shop and the plaza
    'street-parked-haldane-st-307', // by the phone repair: the southeast spawn's side of town
  ]);
  const found = new Set();
  const walk = (list) => {
    for (const n of list) {
      if (n.nodes) walk(n.nodes);
      if (
        !/^(box-van(-[a-z-]+)?|armored-van)$/.test(n.prefab ?? '') ||
        n.prefab.endsWith('-closed')
      )
        continue;
      if (OPEN_VANS.has(n.id)) found.add(n.id);
      else n.prefab += '-closed';
    }
  };
  walk(map.nodes);
  for (const id of OPEN_VANS)
    if (!found.has(id)) throw new Error(`open van "${id}" isn't on the map`);
}

// The loot pass, over everything built (scripts/calder-loot.mjs).
{
  const files = {};
  for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
    if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
  calderLoot(map.nodes, lib, prefabs);

  // Then the ceiling lights, hung from what's really over each room (scripts/calder-lights.mjs).
  const built = lib.loadById(lib.MAP_FORMAT, { 'content/maps/calder.json': map }).get('calder');
  const compiled = lib.compileMap(built, prefabs);
  const world = new lib.CollisionWorld(compiled.world);
  map.nodes.push(group('Ceiling lights', ceilingLights(world, compiled.lamps, SLAB)));
}

await writeGenerated({ file: MAP_FILE, map, by: fileURLToPath(import.meta.url), root: ROOT, argv });
await writeOnce({ file: RAID_FILE, doc: raid, root: ROOT, argv });
console.log(
  `calder: ${blocks.length} blocks, ${places.length} places, ${marks.length} markings, ${street.length} street pieces, ${breakers.length} breaker parts, ${spawns.length} spawns, ${zones.filter((z) => z.extraction).length} extracts, ${zones.filter((z) => !z.extraction).length} quest zones`,
);
