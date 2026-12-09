// Generates Calder's block-out (CA-2): content/maps/calder.json and its dev-only raid, from
// the approved plan in scripts/calder-plan.mjs (docs/features/maps/calder.md). Bones only:
// the street grid in its New York-inspired kit (asphalt, curbed concrete sidewalks,
// crosswalks, lane lines, signals and stop signs), Corwin Way and the plaza, every place
// as massing with its ways in (a ground-floor shell, solid above), the checkpoint, the
// cordon with its gates and spawn cover, the line breakers, the extracts and the skyline
// past the fence. Interiors, the subway and loot come in later sessions.
//
// Re-runs keep what the user made or changed by hand (MK-2, scripts/mapkit/generated.mjs).
//
//   node scripts/gen-calder.mjs [--dry-run] [--reclaim <key>,… | all] [--dump <file>]
//
// Map meters: x east 0..W, z south 0..D, y up; the blocks stand SLAB above the roadway.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGenerated, writeOnce } from './mapkit/generated.mjs';
import { box, drawn, group, label, prefab, r2, yawAlongX } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { terrainGrid } from './mapkit/terrain.mjs';
import * as P from './calder-plan.mjs';
import { bank, bankHoles, bankOpenings } from './calder-bank.mjs';
import { checkpoint as checkpointNodes } from './calder-checkpoint.mjs';
import { garage } from './calder-garage.mjs';
import { hotel } from './calder-hotel.mjs';
import { market } from './calder-market.mjs';
import { office } from './calder-office.mjs';
import { LEVEL, openings, SPACES, subway, terrainHoles } from './calder-subway.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const MAP_FILE = resolve(ROOT, 'content/maps/calder.json');
const RAID_FILE = resolve(ROOT, 'content/raids/calder.json');
const argv = process.argv.slice(2);
const { W, D, WALK } = P;

/** The curb: blocks (sidewalks and all) stand this far above the roadway. */
const SLAB = 0.15;
/** The ground storey of every enterable place: its shell's height above the slab. */
const STOREY = 4;
const ROOF = 0.3;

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

/** Each place's own look (exteriors.md: its own palette), walls then upper mass. */
const LOOK = {
  pharmacy: ['#b9c7c0', '#b9c7c0'],
  liquor: ['#5a4a5e', '#5a4a5e'],
  gas: ['#d9d4c8', '#d9d4c8'],
  restaurant: ['#a86a3c', '#a86a3c'],
  laundromat: ['#8fa7b8', '#8fa7b8'],
  pawn: ['#7a6a4a', '#7a6a4a'],
  'phone-repair': ['#6a7f6a', '#6a7f6a'],
};
const FILLER = ['#9c8f80', '#8d7f73', '#a39a8c', '#7f8a8f', '#958a7a', '#88837a'];
const SHUT = ['#6b625a', '#5e5852', '#736a60', '#665e57'];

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

/** Where the subway's and the bank's stairwells open in the street or a floor. */
const OPENINGS = [...openings(SLAB), ...bankOpenings()];
/** Rects overlapping (more than touching). */
const meets = (a, b) =>
  Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
// Each block a curbed slab, open where a subway stairwell comes up through it.
const blocks = P.BLOCKS.flatMap((b) => {
  const holes = OPENINGS.filter((o) => meets(o.r, b.r)).map((o) => o.r);
  return holes.length
    ? union([b.r], holes, 0, SLAB, C.walk).map((n, k) => ({ id: `block-${b.id}-${k + 1}`, ...n }))
    : [box(b.r[0], b.r[1], b.r[2], b.r[3], 0, SLAB, C.walk, { id: `block-${b.id}` })];
});
// Where the station runs under a road, its walls' tops reach the street: a skin of asphalt
// over them (and its ceiling), between the ceiling and the road's markings.
const roadSkins = P.ROADS.flatMap((road) => {
  const under = Object.values(SPACES)
    .filter((r) => meets(r, road.r))
    .map((r) => [
      Math.max(r[0] - 0.1, road.r[0]),
      Math.max(r[1] - 0.1, road.r[1]),
      Math.min(r[2] + 0.1, road.r[2]),
      Math.min(r[3] + 0.1, road.r[3]),
    ]);
  // one skin per road, its pieces never overlapping (they'd flicker drawn level)
  return under.length
    ? union(under, [], 0, 0.01, C.asphalt, { collide: false }).map((n, k) => ({
        id: `skin-${road.id}-${k + 1}`,
        ...n,
      }))
    : [];
});

// Corwin Way's line: the plaza's diagonal band and the checkpoint across it.
const NORM = Math.hypot(1, P.DIAGONAL.slope);
const nX = -P.DIAGONAL.slope / NORM; // across Corwin Way, toward its north-east side
const nZ = 1 / NORM;
const onWay = (x, o = 0) => [x + nX * o, P.diagonalZ(x) + nZ * o];
const HALF = P.DIAGONAL.road / 2;
const inRect = ([x, z], [x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

/** The x range over which the way's full width (±w) lies inside a rect. */
function wayInside(r, w) {
  let lo = null;
  let hi = null;
  for (let x = r[0]; x <= r[2]; x += 0.25)
    if (inRect(onWay(x, -w), r) && inRect(onWay(x, w), r)) {
      lo ??= x;
      hi = x;
    }
  return lo === null ? null : [lo, hi];
}
/** A drawn strip along Corwin Way between x0 and x1, w either side of its line. */
function wayStrip(id, x0, x1, w, bottom, top, color) {
  const a = onWay(x0);
  const b = onWay(x1);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return {
    id,
    type: 'box',
    pos: [r2((a[0] + b[0]) / 2), r2(bottom), r2((a[1] + b[1]) / 2)],
    size: [r2(len), r2(top - bottom), r2(w * 2)],
    yaw: yawAlongX(a, b),
    color,
    collide: false,
  };
}
// Corwin Way is paving through the plaza only (the user's call): the band between the
// hotel and the offices, from the checkpoint at its mouth to the alley.
/** Where the paved band starts: under the checkpoint, the plaza's mouth. */
const CHECKPOINT_X = P.CHECKPOINT.band[0] - 2;
const way = [];
for (const b of P.BLOCKS) {
  const span = wayInside(b.r, HALF);
  if (!span) continue;
  const lo = Math.max(span[0], CHECKPOINT_X);
  const hi = Math.min(span[1], P.PLAZA.band[1]);
  if (hi - lo < 1) continue;
  way.push(wayStrip(`way-${b.id}`, lo, hi, HALF + WALK, SLAB, SLAB + 0.02, C.plaza));
}
// the plaza's paving, open over the subway stairwell in it
const plaza = union(
  [P.PLAZA.r],
  OPENINGS.filter((o) => meets(o.r, P.PLAZA.r)).map((o) => o.r),
  SLAB,
  SLAB + 0.01,
  C.plaza,
  { collide: false },
).map((n, k) => ({ id: `plaza-paving-${k + 1}`, ...n }));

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
const offWay = (x, z) =>
  x < CHECKPOINT_X - 2 ||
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
// street lamps down both sides of every block, every 24 m, off the corners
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
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      if (!offWay(x, z) || inRect([x, z], P.PLAZA.r)) continue;
      street.push(prefab('street-lamp', x, z, { id: `lamp-${++lampN}` }, SLAB));
    }
  }
}

// ---------------------------------------------------------------- places

/** A doorway (or window) in a place's ground storey, from a plan `way`. */
function opening(p, [side, along, what]) {
  if (/deck 2/.test(what)) return null;
  const [x0, z0, x1, z1] = p.r;
  const window = /window/.test(what);
  const wide = /bays|ramp|dock/.test(what) ? 4.2 : 2.2;
  const base = {
    w: window ? 1.6 : wide,
    y: window ? SLAB + 1.0 : SLAB,
    h: window ? 1.1 : /bays|ramp|dock/.test(what) ? 3.4 : 2.4,
  };
  if (side === 'n') return { axis: 'x', c: z0, at: x0 + along, ...base };
  if (side === 's') return { axis: 'x', c: z1, at: x0 + along, ...base };
  if (side === 'w') return { axis: 'z', c: x0, at: z0 + along, ...base };
  return { axis: 'z', c: x1, at: z0 + along, ...base };
}

function place(p, k) {
  const [x0, z0, x1, z1] = p.r;
  const nodes = [];
  if (p.kind === 'shut') {
    const color = SHUT[k % SHUT.length];
    nodes.push(box(x0, z0, x1, z1, SLAB, p.h, color, { id: `${p.id}-mass` }));
    // boarded windows and a chained door on its street faces: drawn, on the face
    const boards = '#8a6f4e';
    const faces = [
      ['n', z0 - 0.04, x0, x1],
      ['s', z1 + 0.04, x0, x1],
    ];
    for (const [side, z, a, b] of faces)
      for (let x = a + 2; x + 1.4 <= b - 1.5; x += 4)
        nodes.push(
          drawn(x, z - 0.02, x + 1.4, z + 0.02, SLAB + 1.0, SLAB + 2.2, boards, {
            id: `${p.id}-board-${side}-${Math.round(x)}`,
          }),
        );
    return group(p.id, nodes);
  }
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
      nodes.push(prefab('city-bus', x, z, { id: `${p.id}-bus-${i + 1}`, yaw }, SLAB + 0.01)),
    );
    return group(p.id, nodes);
  }
  const [wall, mass] = LOOK[p.id] ?? [FILLER[k % FILLER.length], FILLER[k % FILLER.length]];
  // a low building is one storey to its roof; a taller one a storey, then solid above
  const shellTop = p.h < SLAB + STOREY + ROOF + 1 ? p.h - ROOF : SLAB + STOREY;
  nodes.push(
    ...roomWalls({
      rooms: [{ r: p.r, yb: SLAB, yt: shellTop }],
      openings: p.ways.map((w) => opening(p, w)).filter(Boolean),
      inside: '#c9c4b8',
      outside: wall,
      // the drawn floor, open where a stairwell goes down through it
      ...(OPENINGS.some((o) => meets(o.r, p.r)) ? {} : { floor: C.floor, floorTop: 0.04 }),
    }),
    ...(OPENINGS.some((o) => meets(o.r, p.r))
      ? union(
          [p.r],
          OPENINGS.filter((o) => meets(o.r, p.r)).map((o) => o.r),
          SLAB,
          SLAB + 0.04,
          C.floor,
          { collide: false },
        ).map((n, i) => ({ id: `${p.id}-floor-${i + 1}`, ...n }))
      : []),
    box(x0, z0, x1, z1, shellTop, shellTop + ROOF, mass, { id: `${p.id}-ceiling` }),
  );
  if (p.h > shellTop + ROOF + 0.01)
    nodes.push(box(x0, z0, x1, z1, shellTop + ROOF, p.h, mass, { id: `${p.id}-mass` }));
  if (p.tower) nodes.push(box(...p.tower.r, p.h, p.tower.h, mass, { id: `${p.id}-tower` }));
  if (p.canopy) {
    const [cx0, cz0, cx1, cz1] = p.canopy;
    for (const [x, z] of [
      [cx0 + 2, cz0 + 2],
      [cx1 - 2, cz0 + 2],
      [cx0 + 2, cz1 - 2],
      [cx1 - 2, cz1 - 2],
    ])
      nodes.push(
        box(x - 0.25, z - 0.25, x + 0.25, z + 0.25, SLAB, 5.2, '#c8c4bb', {
          id: `${p.id}-post-${Math.round(x)}-${Math.round(z)}`,
        }),
      );
    nodes.push(box(cx0, cz0, cx1, cz1, 5.2, 5.6, '#e7e2d6', { id: `${p.id}-canopy` }));
    // pumps on two islands under it
    for (const [i, x] of [cx0 + 10, cx1 - 10].entries()) {
      nodes.push(
        box(x - 0.8, cz0 + 5, x + 0.8, cz1 - 5, SLAB, SLAB + 0.15, '#9a968c', {
          id: `${p.id}-island-${i}`,
        }),
      );
      nodes.push(
        prefab(
          'fuel-pump',
          x,
          (cz0 + cz1) / 2 - 3,
          { id: `${p.id}-pump-${i}-a`, yaw: 90 },
          SLAB + 0.15,
        ),
      );
      nodes.push(
        prefab(
          'fuel-pump',
          x,
          (cz0 + cz1) / 2 + 3,
          { id: `${p.id}-pump-${i}-b`, yaw: 90 },
          SLAB + 0.15,
        ),
      );
    }
  }
  return group(p.id, nodes);
}
/** The places with a builder of their own. */
const BUILT = {
  hotel: (p) =>
    hotel(
      SLAB,
      OPENINGS.filter((o) => meets(o.r, p.r)).map((o) => o.r),
    ),
  office: () => office(SLAB),
  garage: () => garage(SLAB),
  bank: () => bank(SLAB),
  supermarket: () => market(SLAB),
};
const places = P.PLACES.map((p, k) => BUILT[p.id]?.(p) ?? place(p, k));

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
const spawnYaw = ([dx, dz]) => (dz > 0 ? 180 : dz < 0 ? 0 : dx > 0 ? -90 : 90);
const mid = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const NO_EXTRACT = 115; // extracts this near a spawn aren't offered from it
const spawns = [];
const spawnCover = [];
for (const g of P.GATES) {
  const [dx, dz] = inward(g);
  const [sx, sz] = g.spawn;
  const no = P.EXTRACTS.filter(
    (e) => Math.hypot(...mid(e.r).map((v, i) => v - g.spawn[i])) < NO_EXTRACT,
  ).map((e) => e.id);
  spawns.push({
    type: 'playerSpawn',
    id: g.id.replace(/-gate$/, ''),
    pos: [r2(sx), 0, r2(sz)],
    yaw: spawnYaw([dx, dz]),
    ...(no.length ? { noExtracts: no } : {}),
  });
  // a row of barrier blocks across the way in, 5 m ahead: out round either end
  const yaw = dz ? 0 : 90;
  for (let k = -4; k <= 4; k++) {
    const o = k * 1.4;
    const [x, z] = [sx + dx * 5 + (dz ? o : 0), sz + dz * 5 + (dx ? o : 0)];
    spawnCover.push(prefab('barrier-block', x, z, { id: `${g.id}-cover-${k + 5}`, yaw }));
  }
  // and a truck along the cordon beside it, closing the band's line one way
  const [tx, tz] = [sx + (dz ? 12 : 0) + dx * -1, sz + (dx ? 12 : 0) + dz * -1];
  spawnCover.push(prefab('container-truck', tx, tz, { id: `${g.id}-truck`, yaw: dz ? 90 : 0 }));
}

// ---------------------------------------------------------------- line breakers

/** Vehicles long enough to close a wide road but its walk-round gap, and for narrow ones. */
const BREAK_WIDE = [
  ['city-bus', 12],
  ['container-truck', 12],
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
  const h = (i) => 14 + ((i * 37) % 31);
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
  extraction: { y: e.under ? LEVEL.bed : 0, height: 4 },
}));

const labels = [
  ...P.PLACES.filter((p) => p.kind === 'major' || p.kind === 'minor').map((p) =>
    label(p.name.replace(/ \(.*\)$/, ''), ...mid(p.r), 'area'),
  ),
  label('Plaza', ...mid(P.PLAZA.r), 'area'),
  label('Checkpoint', ...onWay((P.CHECKPOINT.band[0] + P.CHECKPOINT.band[1]) / 2)),
  label('Service Alley', 220, 140),
  ...P.ROADS.filter((r) => r.name && r.kind !== 'alley').map((r) => label(r.name, ...mid(r.r))),
  label('Corwin Way', ...onWay(180)),
  label('Subway station', 206, 165, 'area', LEVEL.platform),
];

// ---------------------------------------------------------------- the map

const map = {
  formatVersion: 4,
  id: 'calder',
  name: 'Calder',
  environment: { sky: '#a9b4bb', fogNear: 55, fogFar: 150 },
  terrain: ground.node(C.asphalt, [...terrainHoles(ORIGIN, CELL), ...bankHoles(ORIGIN, CELL)]),
  hearingScale: 0.6,
  zones,
  nodes: [
    group('Spawns', spawns),
    group('Blocks', blocks),
    group('Road skins', roadSkins),
    group('Subway', subway(SLAB)),
    group('Corwin Way', way),
    group('Plaza', plaza),
    group('Markings', marks),
    group('Street furniture', street),
    group('Places', places),
    group('Checkpoint', checkpoint),
    group('Cordon', cordon),
    group('Spawn cover', spawnCover),
    group('Line breakers', breakers),
    group('Skyline', skyline),
    group('Edges', edges),
    group('Map labels', labels),
  ],
};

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

await writeGenerated({ file: MAP_FILE, map, by: fileURLToPath(import.meta.url), root: ROOT, argv });
await writeOnce({ file: RAID_FILE, doc: raid, root: ROOT, argv });
console.log(
  `calder: ${blocks.length} blocks, ${places.length} places, ${marks.length} markings, ${street.length} street pieces, ${breakers.length} breaker parts, ${spawns.length} spawns, ${zones.length} extracts`,
);
