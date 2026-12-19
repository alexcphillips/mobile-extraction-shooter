// The next port map's rough draft (roadmap HB-1): the ground of scripts/harbor-plan.mjs built as
// a map to walk and look at, with no places yet. The terrain and its levels, the sea and the
// dock basin, the quay walls, the quays' paving, the roads, the jammed bridge and the lock
// gate, one spawn and one way out. A dev raid ("harbor", tagged test).
//
//   node scripts/gen-harbor.mjs [--dry-run]
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mixCars } from './mapkit/cars.mjs';
import { writeGenerated, writeOnce } from './mapkit/generated.mjs';
import { box, group, label, prefab, r2, r3, yawAlongX } from './mapkit/nodes.mjs';
import { mergeCells, shoreFaces, shoreFall, shoreHoles } from './mapkit/shore.mjs';
import * as P from './harbor-plan.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const MAP_FILE = resolve(ROOT, 'content/maps/harbor.json');
const RAID_FILE = resolve(ROOT, 'content/raids/harbor.json');
const argv = process.argv.slice(2);

const C = {
  grass: '#66704a',
  rock: '#6a6155',
  concrete: '#9a978d',
  quayWall: '#7d7a72',
  deck: '#5f6266',
  parapet: '#8a8780',
  steel: '#4a4e52',
  gate: '#6b5a3e',
};
/**
 * The paving's top over the quays, and the quay walls' coping: a curb's height over the
 * ground, so neither lies level with it; the roads run between the paving, a little lower.
 */
const PAVE_TOP = P.LEVEL.quay + 0.12;
const DECK_TOP = PAVE_TOP;
/**
 * The running surface: thin, lying just over the quay at each end (the ground and the shore's
 * faces stay under it); girders and piers under it over the water give it its depth.
 */
const DECK = 0.1;
/** How far the decks reach past the basin's line, over the quay. */
const BEARING = 2.5;
/** How far the girders stop short of the basin's line, clear of the shore's faces. */
const GIRDER_INSET = 2.5;

const grid = P.heightGrid(2);
const { cell, cols, rows, heights } = grid;
/** Cells where the land drops sheer to the bed: holes, filled by the shore's faces. */
const FALL = shoreFall({ heights, origin: [0, 0], cell, bed: P.LEVEL.sea });

const segDist = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
const nearLine = (pts, x, z, d) => pts.some((p, k) => k > 0 && segDist(x, z, pts[k - 1], p) < d);

/** The shore's faces: concrete along the quays, rock along the rest. */
function shore() {
  const quay = (x0, z0, x1, z1) => P.QUAYS.some((q) => nearLine(q, (x0 + x1) / 2, (z0 + z1) / 2, 4));
  return shoreFaces({
    fall: FALL,
    heights,
    origin: [0, 0],
    cell,
    bed: P.LEVEL.sea,
    color: (...r) => (quay(...r) ? C.quayWall : C.rock),
  });
}

/**
 * The ground's paint (terrain.ground), so its shape reads in flat colors: each cell by what it
 * is, from the plan's own ground. Index into GROUND.
 */
const GROUND = {
  grass: '#66704a',
  meadow: '#6d7850',
  rough: '#56603f',
  dirt: '#7a6b52',
  gravel: '#8c877a',
  sand: '#b3a685',
  heath: '#6f6f4f',
  woods: '#46512f',
};
const GROUND_KEYS = Object.keys(GROUND);
function groundPaint() {
  const at = (k) => GROUND_KEYS.indexOf(k).toString(36);
  const cells = [];
  for (let j = 0; j < rows; j++) {
    let row = '';
    for (let i = 0; i < cols; i++) {
      const [x, z] = [(i + 0.5) * cell, (j + 0.5) * cell];
      const hs = [heights[j][i], heights[j][i + 1], heights[j + 1][i], heights[j + 1][i + 1]];
      const top = Math.max(...hs);
      const rise = top - Math.min(...hs);
      let k = 'grass';
      if (!P.inLand(x, z) && !P.isWater(x, z)) k = 'woods';
      else if (top <= LEVEL_SHORE && !FALL[j][i]) k = 'sand';
      else if (ROADS.some((r) => nearLine(r.points, x, z, r.width / 2 + 1.6))) k = 'dirt';
      else if (rise > 0.3) k = 'rough';
      else if (top > P.LEVEL.bluff - 0.5) k = 'heath';
      else if (Math.abs(top - P.LEVEL.quay) < 0.05 && x > 160) k = 'gravel';
      // broad, gentle patches in the grass: its distance and its rises read at eye level
      else if (Math.sin(x / 37 + Math.sin(z / 23)) * Math.sin(z / 29 - x / 61) > 0.25) k = 'meadow';
      row += at(k);
    }
    cells.push(row);
  }
  return { colors: GROUND_KEYS.map((k) => GROUND[k]), cells };
}
/** Up to this height a natural shore is sand. */
const LEVEL_SHORE = 1.2;

/** The quays' paving: level quay cells east of the knoll, merged into rectangles. */
function paving() {
  const paved = [];
  for (let j = 0; j < rows; j++) {
    const row = [];
    for (let i = 0; i < cols; i++) {
      const [x, z] = [(i + 0.5) * cell, (j + 0.5) * cell];
      const hs = [heights[j][i], heights[j][i + 1], heights[j + 1][i], heights[j + 1][i + 1]];
      const level = hs.every((h) => Math.abs(h - P.LEVEL.quay) < 0.02);
      const clear = !FALL[j][i] && !ROADS.some((r) => nearLine(r.points, x, z, r.width / 2 + 8));
      row.push(level && clear && x > 160 && !P.isWater(x, z));
    }
    paved.push(row);
  }
  // kept three cells back from any slope's foot, so the ground never rises through its edge
  const level = (i, j) =>
    i >= 0 && j >= 0 && i < cols && j < rows &&
    [heights[j][i], heights[j][i + 1], heights[j + 1][i], heights[j + 1][i + 1]].every((h) => Math.abs(h - P.LEVEL.quay) < 0.02);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (!paved[j][i]) continue;
      for (let dj = -3; dj <= 3 && paved[j][i]; dj++)
        for (let di = -3; di <= 3; di++) {
          const [ii, jj] = [i + di, j + dj];
          if (ii < 0 || jj < 0 || ii >= cols || jj >= rows) continue;
          if (!level(ii, jj) && !P.isWater((ii + 0.5) * cell, (jj + 0.5) * cell)) {
            paved[j][i] = false;
            break;
          }
        }
    }
  return mergeCells(paved).map(([i0, i1, j0, j1], k) =>
    box(i0 * cell, j0 * cell, i1 * cell, j1 * cell, PAVE_TOP - 0.12, PAVE_TOP, C.concrete, { id: `paving-${k + 1}` }),
  );
}

/** Where a line from a to b crosses the basin's edge: the two points, by distance from a. */
function basinCrossings(a, b) {
  const hits = [];
  const poly = P.BASIN;
  for (let k = 0; k < poly.length; k++) {
    const [p, q] = [poly[k], poly[(k + 1) % poly.length]];
    const d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]);
    if (Math.abs(d) < 1e-9) continue;
    const t = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d;
    const u = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) hits.push(t);
  }
  hits.sort((x, y) => x - y);
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return [at(hits[0]), at(hits[hits.length - 1])];
}

/** A box along a line from a to b ([x, z]), w wide, from bottom to top. */
function strip(id, a, b, w, bottom, top, color, extra = {}) {
  return {
    type: 'box',
    id,
    pos: [r3((a[0] + b[0]) / 2), r2(bottom), r3((a[1] + b[1]) / 2)],
    size: [r3(Math.hypot(b[0] - a[0], b[1] - a[1])), r2(top - bottom), w],
    yaw: yawAlongX(a, b),
    color,
    ...extra,
  };
}
const offset = ([x, z], [ux, uz], d) => [x - uz * d, z + ux * d];

/** The bridge over the basin, quay wall to quay wall, jammed with the evacuation's cars. */
function bridge() {
  const { a, b, w } = P.BRIDGE;
  const [w0, w1] = basinCrossings(a, b);
  const L = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]);
  const u = [(w1[0] - w0[0]) / L, (w1[1] - w0[1]) / L];
  // over the water, resting on the quay's faces at each end
  const [s0, s1] = [w0, w1];
  const d0 = [s0[0] - u[0] * BEARING, s0[1] - u[1] * BEARING];
  const d1 = [s1[0] + u[0] * BEARING, s1[1] + u[1] * BEARING];
  const nodes = [strip('bridge-deck', d0, d1, w, DECK_TOP - DECK, DECK_TOP, C.deck)];
  for (const side of [-1, 1]) {
    const e0 = offset(s0, u, side * (w / 2 - 0.25));
    const e1 = offset(s1, u, side * (w / 2 - 0.25));
    nodes.push(strip(`bridge-parapet-${side < 0 ? 'n' : 's'}`, e0, e1, 0.4, DECK_TOP, DECK_TOP + 1.05, C.parapet));
  }
  // girders under the deck over the water, on piers a third and two thirds across
  const g0 = [s0[0] + u[0] * GIRDER_INSET, s0[1] + u[1] * GIRDER_INSET];
  const g1 = [s1[0] - u[0] * GIRDER_INSET, s1[1] - u[1] * GIRDER_INSET];
  const GIRDER_BOTTOM = DECK_TOP - DECK - 1.1;
  for (const side of [-1, 0, 1])
    nodes.push(strip(`bridge-girder-${side + 2}`, offset(g0, u, side * (w / 2 - 1)), offset(g1, u, side * (w / 2 - 1)), 0.8, GIRDER_BOTTOM, DECK_TOP - DECK, C.steel));
  for (const t of [1 / 3, 2 / 3]) {
    const c = [s0[0] + (s1[0] - s0[0]) * t, s0[1] + (s1[1] - s0[1]) * t];
    nodes.push(strip(`bridge-pier-${Math.round(t * 3)}`, offset(c, u, -w / 2 + 0.5), offset(c, u, w / 2 - 0.5), 2, P.LEVEL.sea, GIRDER_BOTTOM, C.parapet));
  }
  // the jam: cars staggered in both lanes, some slewed, gaps to squeeze through
  const span = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
  const cars = [
    [0.08, -2.4, 4], [0.16, 2.6, -6], [0.27, -2.2, -3], [0.35, 2.4, 10], [0.47, -2.6, 2],
    [0.58, 2.2, -8], [0.66, -2.3, 14], [0.78, 2.5, 3], [0.88, -2.4, -5],
  ];
  cars.forEach(([t, side, slew], k) => {
    const [x, z] = offset([s0[0] + u[0] * span * t, s0[1] + u[1] * span * t], u, side);
    // a car's local +z is its length (as yawTo): turned to run along the deck, then slewed
    const yaw = r2(((Math.atan2(-u[0], -u[1]) * 180) / Math.PI + (k % 2 ? 180 : 0) + slew));
    nodes.push(prefab('car', x, z, { id: `bridge-car-${k + 1}`, yaw }, DECK_TOP));
  });
  return nodes;
}

/** The lock gate at the basin's mouth: a narrow walkway over the two gate leaves. */
function lockGate() {
  const { a, b, w } = P.LOCK;
  const [w0, w1] = basinCrossings([a[0] - 6, a[1]], [b[0] + 6, b[1]]);
  const L = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]);
  const u = [(w1[0] - w0[0]) / L, (w1[1] - w0[1]) / L];
  const [s0, s1] = [w0, w1];
  const mid = [(s0[0] + s1[0]) / 2, (s0[1] + s1[1]) / 2];
  // the leaves stop short of the basin's line, clear of the shore's faces
  const g = (p, dir) => [p[0] + u[0] * GIRDER_INSET * dir, p[1] + u[1] * GIRDER_INSET * dir];
  const d0 = [s0[0] - u[0] * BEARING, s0[1] - u[1] * BEARING];
  const d1 = [s1[0] + u[0] * BEARING, s1[1] + u[1] * BEARING];
  return [
    strip('lock-walk', d0, d1, w, DECK_TOP - DECK, DECK_TOP, C.steel),
    strip('lock-leaf-w', g(s0, 1), mid, 1.2, P.LEVEL.sea, DECK_TOP - DECK, C.gate),
    strip('lock-leaf-e', mid, g(s1, -1), 1.2, P.LEVEL.sea, DECK_TOP - DECK, C.gate),
  ];
}

const groundAt = (x, z) => P.heightAt(x, z);

/** The plan's roads and the bridge's approaches, from the quay roads to its ends. */
const ROADS = (() => {
  const { a, b } = P.BRIDGE;
  const [w0, w1] = basinCrossings(a, b);
  // where the deck starts: BEARING back from the basin's line, toward the road's other end
  const end = (w, from) => {
    const L = Math.hypot(from[0] - w[0], from[1] - w[1]);
    return [r2(w[0] + ((from[0] - w[0]) / L) * BEARING), r2(w[1] + ((from[1] - w[1]) / L) * BEARING)];
  };
  return [
    ...P.ROADS.map((r) => ({ id: r.id, points: r.pts, width: r.w })),
    { id: 'bridge-west', points: [a, end(w0, a)], width: P.BRIDGE.w },
    { id: 'bridge-east', points: [end(w1, b), b], width: P.BRIDGE.w },
  ];
})();

const map = {
  formatVersion: 4,
  id: 'harbor',
  name: 'Harbor (draft)',
  environment: {
    sky: '#9fb0b8',
    fogNear: 60,
    fogFar: 160,
    light: { azimuth: 115, elevation: 45, strength: 0.65, sun: '#fff4e4', sky: '#eef3f8' },
  },
  terrain: {
    origin: [0, 0],
    cellSize: cell,
    heights,
    holes: shoreHoles(FALL),
    color: C.grass,
    cliffColor: C.rock,
    ground: groundPaint(),
    relief: 2.5,
  },
  water: { level: 0, color: '#2f5566', opacity: 0.85 },
  roads: ROADS,
  zones: [
    {
      id: 'north-gate',
      name: 'North gate',
      points: [[300, 2], [314, 2], [314, 14], [300, 14]],
      extraction: { y: r2(groundAt(307, 8)), height: 4 },
    },
  ],
  nodes: [
    group('Spawns', [
      { type: 'playerSpawn', id: 'west-shelf', pos: [200, r2(groundAt(200, 240)), 240], yaw: -90, noExtracts: [] },
    ]),
    group('Shore', shore()),
    group('Paving', paving()),
    group('Bridge', bridge()),
    group('Lock gate', lockGate()),
    group('Map labels', [
      label('Bluff', 110, 80, 'area', P.LEVEL.bluff),
      label('Shelf', 360, 70, 'area', P.LEVEL.shelf),
      label('Basin', 386, 330),
      label('Knoll', 124, 372),
      label('Hillside', 60, 230),
    ]),
  ],
};
mixCars(map.nodes);

const raid = {
  formatVersion: 1,
  id: 'harbor',
  name: 'Harbor (draft)',
  map: 'harbor',
  duration: 1500,
  order: 3,
  tags: ['test'],
  dev: true,
};

await writeGenerated({ file: MAP_FILE, map, by: fileURLToPath(import.meta.url), root: ROOT, argv });
await writeOnce({ file: RAID_FILE, doc: raid, root: ROOT, argv });
