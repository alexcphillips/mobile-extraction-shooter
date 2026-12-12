// The rail yard's goods shed (docs/exteriors.md; the user approved the plan), used by
// port-rail.mjs, in map meters. Its floor stands 1 m up, level with its loading bank.
//
// - The goods hall: tall, open to its roof, a goods door onto the bank and a back door down
//   steps. A boarded parcel cage in its middle stops the view from one to the other.
// - The office wing on the east end: the goods office (a hatch and a door to the hall, a door
//   to the bank) and the porters' mess behind it (a door to the hall, one down steps). The
//   three rooms join in a loop.
//
// Its look: blue-gray boards over a dark brick base with white trim, a rusty gabled roof with
// a vent along the ridge; the wing lower, in brick, with a chimney. The bank's hand crane is
// its landmark. The roofs, canopy posts, cage and crane post collide; the vent, the stack (through the
// roof, out of reach) and the trims are drawn.
import { buildingKit } from './mapkit/building.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

/** The cars' and the goods shed's freight, with the odd warehouse robot (looting.md). */
export const RAIL_FREIGHT = { tables: { 'rail-cargo': 1, 'warehouse-robotics': 0.05 } };

const FL = 1;
const [X0, XM, X1] = [26.5, 37.5, 42.5];
const [Z0, ZM, Z1] = [297.6, 301, 304];
const HALL = FL + 4.2; // the hall's eaves
const WING = FL + 2.9; // the wing's ceiling
/** The loading bank: [x0, x1, z0, z1]. */
const BANK = [24, 44, 295.4, Z0];
const L = {
  wall: '#c3bcab',
  inside: '#b7b0a0',
  board: '#5f7079',
  lap: '#52626a',
  brick: '#5d4038',
  white: '#e4e0d4',
  rust: '#7d4f38',
  rustDark: '#633d2b',
  timber: '#6f5640',
  timberDark: '#54402f',
  concrete: '#8c8a84',
  step: '#6f6d68',
  steel: '#3d4148',
  yellow: '#c9b23a',
  soot: '#2b2826',
};

export function goodsShed({ C, spot }) {
  const n = [];
  const add = (id, node) => n.push({ id: `rail-${id}`, ...node });
  const put = (name, x, z, id, yaw = 0, y = FL, extra = {}) =>
    n.push(prefab(name, x, z, { id: `rail-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));
  const door = (name) => ({ color: L.timber, name });
  const glass = C['ship-glass'];
  const win = (axis, c, at, w) => ({ axis, c, at, w, y: FL + 1.1, h: 1.2, glass });

  add('shed-plinth', box(X0 - 0.1, Z0, X1 + 0.1, Z1 + 0.1, 0, FL, L.brick));
  const rooms = [
    { r: [X0, Z0, XM, Z1], yb: FL, yt: HALL },
    { r: [XM, Z0, X1, ZM], yb: FL, yt: WING },
    { r: [XM, ZM, X1, Z1], yb: FL, yt: WING },
  ];
  const walls = roomWalls({
    floor: '#8a8071',
    rooms,
    openings: [
      { axis: 'x', c: Z0, at: 30, w: 3, y: FL, h: 2.45 },
      { axis: 'x', c: Z1, at: 35.6, w: 1.2, y: FL, h: 2.1, door: door('Goods shed back') },
      { axis: 'x', c: Z0, at: 41.3, w: 1, y: FL, h: 2.1, door: door('Goods office') },
      { axis: 'x', c: Z1, at: 39.4, w: 1, y: FL, h: 2.1, door: door("Porters' mess") },
      { axis: 'z', c: XM, at: 298.8, w: 1.6, y: FL + 1.02, h: 1.1 },
      { axis: 'z', c: XM, at: 300.4, w: 0.9, y: FL, h: 2.1, door: door('Goods office inner') },
      { axis: 'z', c: XM, at: 302.9, w: 0.9, y: FL, h: 2.1, door: door('Mess inner') },
      { axis: 'x', c: ZM, at: 41, w: 0.9, y: FL, h: 2.1, door: door('Mess to office') },
      win('z', X0, 299.6, 1.5),
      win('x', Z1, 31, 2),
      win('x', Z0, 35.2, 1.6),
      win('x', Z0, 39, 1.4),
      win('z', X1, 299.3, 1.5),
      win('z', X1, 302.5, 1.3),
    ],
    inside: L.inside,
    outside: L.wall,
  });
  n.push(...walls);

  // ---------------------------------------------------------------- the bank and steps
  const [bx0, bx1, bz0, bz1] = BANK;
  add('bank', box(bx0, bz0, bx1, bz1, 0, FL, L.concrete));
  add('bank-edge', drawn(bx0, bz0 - 0.02, bx1, bz0, FL - 0.15, FL, L.yellow));
  const steps = (id, x, z, w, yaw) =>
    n.push({
      type: 'stairs',
      id: `rail-${id}`,
      color: L.step,
      pos: [x, 0, z],
      size: [w, FL, 2.4],
      yaw,
    });
  steps('bank-steps', bx0 - 1.2, (bz0 + bz1) / 2, 2.2, 90);
  steps('bank-steps-e', bx1 + 1.2, (bz0 + bz1) / 2, 2.2, -90);
  steps('shed-steps', 35.6, Z1 + 1.3, 1.6, 180);
  steps('mess-steps', 39.4, Z1 + 1.3, 1.6, 180);
  // the canopy over the bank, on posts clear of both doors
  add('bank-canopy', box(26.2, 295.5, bx1, Z0 - 0.1, FL + 2.5, FL + 2.65, L.rustDark));
  add('bank-valance', drawn(26.2, 295.44, bx1, 295.5, FL + 2.35, FL + 2.68, L.white));
  for (const [k, x] of [26.5, 32.4, 36.6, 40.2, 43.7].entries()) {
    add(`bank-post-${k + 1}`, box(x - 0.08, 295.6, x + 0.08, 295.76, FL, FL + 2.5, L.timberDark));
    add(
      `bank-brace-${k + 1}`,
      along([x, FL + 1.9, 295.76], [x, FL + 2.5, 296.5], 0.08, 0.08, L.timberDark),
    );
  }
  // the hand crane at the bank's west end, its jib out over the track
  add('crane-post', box(24.75, 296.35, 25.05, 296.65, FL, FL + 3.2, L.steel));
  add('crane-foot', box(24.5, 296.1, 25.3, 296.9, FL, FL + 0.2, L.concrete));
  add('crane-jib', along([24.9, FL + 1.2, 296.4], [24.9, FL + 3.6, 293.6], 0.14, 0.16, L.yellow));
  add('crane-tie', along([24.9, FL + 3.15, 296.4], [24.9, FL + 3.6, 293.6], 0.06, 0.06, L.steel));
  add('crane-chain', drawn(24.88, 293.58, 24.92, 293.62, FL + 1.6, FL + 3.5, L.steel));
  add('crane-hook', drawn(24.8, 293.5, 25, 293.7, FL + 1.35, FL + 1.6, L.yellow));
  add('crane-gear', drawn(24.6, 296.3, 24.75, 296.7, FL + 0.9, FL + 1.3, L.yellow));
  put('freight-crate', 27.5, bz0 + 1, 'bank-crate');

  // ---------------------------------------------------------------- the goods hall
  put('metal-shelving', X0 + 0.6, 301, 'shed-shelf-1', 90);
  put('metal-shelving', X0 + 0.6, 302.4, 'shed-shelf-2', 90);
  n.push(spot('rail-shed-cargo', X0 + 0.6, FL + 0.95, 301, RAIL_FREIGHT, 0.4));
  put('freight-crate', 29.5, 303.2, 'shed-crate-1');
  put('wood-pallet-boxes', 27.6, 298.4, 'shed-pallet');
  put('platform-scale', 33.6, 298.5, 'shed-scale', 180);
  // the parcel cage: boarded to the chest, barred above, its gate gap on the east side
  const [cx0, cz0, cx1, cz1] = [31.6, 300, 34.8, 302.3];
  const pane = (id, x0, z0, x1, z1) => {
    add(`cage-${id}`, box(x0, z0, x1, z1, FL, FL + 1.5, L.timber));
    add(`cage-${id}-top`, box(x0, z0, x1, z1, FL + 2.2, FL + 2.3, L.timberDark));
    const alongX = x1 - x0 > z1 - z0;
    const [a, b] = alongX ? [x0, x1] : [z0, z1];
    const m = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    const c = Math.max(1, Math.round((b - a) / 0.35));
    for (let i = 0; i <= c; i++) {
      const u = a + 0.03 + ((b - a - 0.06) * i) / c;
      const [p, q] = alongX ? [u, m] : [m, u];
      add(
        `cage-${id}-bar-${i + 1}`,
        box(p - 0.02, q - 0.02, p + 0.02, q + 0.02, FL + 1.5, FL + 2.2, L.steel),
      );
    }
  };
  pane('n', cx0, cz0, cx1, cz0 + 0.08);
  pane('s', cx0, cz1 - 0.08, cx1, cz1);
  pane('w', cx0, cz0 + 0.08, cx0 + 0.08, cz1 - 0.08);
  pane('e', cx1 - 0.08, cz0 + 1.25, cx1, cz1 - 0.08);
  put('metal-shelving', cx0 + 0.36, 301.1, 'cage-shelf', 90);
  n.push(spot('rail-cage-cargo', cx0 + 0.36, FL + 0.95, 301.1, RAIL_FREIGHT, 0.5));
  put('freight-crate', 33.5, 301.6, 'shed-crate-2');

  // ---------------------------------------------------------------- the goods office
  put('hatch-counter', XM + 0.4, 298.8, 'shed-counter', 90);
  put('desk', 39.2, ZM - 0.52, 'shed-desk', 180);
  put('mail-pigeonholes', 39.2, ZM - 0.28, 'shed-waybills', 180, FL + 1);
  put('filing-cabinet', X1 - 0.45, ZM - 0.5, 'shed-files', -90);

  // ---------------------------------------------------------------- the porters' mess
  put('footlocker', 38.5, ZM + 0.45, 'mess-locker');
  put('table-and-chairs', 41.2, 302.9, 'mess-table', 90);
  add('mess-stove', {
    type: 'cylinder',
    pos: [42.05, FL, 301.45],
    radius: 0.24,
    height: 0.9,
    sides: 8,
    color: L.soot,
  });
  add('mess-flue', {
    type: 'cylinder',
    pos: [42.05, FL + 0.9, 301.45],
    radius: 0.08,
    height: WING - FL - 0.9,
    sides: 6,
    color: L.soot,
    collide: false,
  });

  // ---------------------------------------------------------------- the roofs
  const { roof } = buildingKit({ C: {} });
  const [oz0, oz1] = [Z0 - 0.1, Z1 + 0.1];
  const zc = (Z0 + Z1) / 2;
  // the hall's, its gables thin so it's open inside up to the sheets
  const r = roof('rail-shed-roof', X0 - 0.1, XM + 0.1, oz0, oz1, HALL, 32, {
    roof: L.rust,
    gable: L.board,
  });
  n.push(...r.nodes.filter((q) => !q.id.includes('gable')));
  for (const [end, a, b] of [
    ['w', X0 - 0.1, X0 + 0.1],
    ['e', XM - 0.1, XM + 0.1],
  ])
    add(
      `shed-gable-${end}`,
      drawn(a, oz0, b, oz1, HALL - 0.02, r.ridge - 0.08, L.board, { top: [0.2, 0] }),
    );
  for (const [k, x] of [29.2, 32, 34.8].entries()) {
    add(
      `shed-tie-${k + 1}`,
      drawn(x - 0.08, Z0 + 0.1, x + 0.08, Z1 - 0.1, HALL - 0.3, HALL - 0.14, L.timberDark),
    );
    add(
      `shed-king-${k + 1}`,
      drawn(x - 0.07, zc - 0.07, x + 0.07, zc + 0.07, HALL - 0.14, r.ridge - 0.2, L.timberDark),
    );
  }
  add('shed-vent', drawn(29, zc - 0.5, 35, zc + 0.5, r.ridge - 0.35, r.ridge + 0.4, L.rustDark));
  add('shed-vent-cap', drawn(28.8, zc - 0.7, 35.2, zc + 0.7, r.ridge + 0.4, r.ridge + 0.5, L.rust));
  for (const s of [-1, 1])
    for (const y of [0.12, 0.26])
      add(
        `shed-vent-louver-${s < 0 ? 'n' : 's'}${y < 0.2 ? 1 : 2}`,
        drawn(
          29.1,
          zc + s * 0.52 - 0.02,
          34.9,
          zc + s * 0.52 + 0.02,
          r.ridge + y,
          r.ridge + y + 0.06,
          L.white,
        ),
      );
  // the wing's: a ceiling, then the roof standing on the walls, against the hall's end wall
  add('wing-ceiling', box(XM + 0.1, Z0 + 0.1, X1 - 0.1, Z1 - 0.1, WING, WING + 0.12, L.inside));
  const EAVE = WING + 0.3;
  const w = roof('rail-wing-roof', XM + 0.4, X1 + 0.1, oz0 + 0.25, oz1 - 0.25, EAVE, 28, {
    roof: L.rust,
    gable: L.brick,
  });
  n.push(...w.nodes);
  add('wing-plate-n', box(XM + 0.1, oz0, X1 + 0.1, oz0 + 0.2, WING, WING + 0.07, L.brick));
  add('wing-plate-s', box(XM + 0.1, oz1 - 0.2, X1 + 0.1, oz1, WING, WING + 0.07, L.brick));
  add('wing-plate-e', box(X1 - 0.1, oz0 + 0.25, X1 + 0.1, oz1 - 0.25, WING, EAVE - 0.08, L.brick));
  // the hall's end wall over the wing's roof
  add('shed-end-boards', drawn(XM + 0.1, oz0, XM + 0.13, oz1, WING, HALL, L.board));
  add('wing-stack', drawn(41.65, 301.05, 42.45, 301.85, EAVE + 0.4, 7.1, L.brick));
  add('wing-stack-cap', drawn(41.57, 300.97, 42.53, 301.93, 7.1, 7.22, L.concrete));
  add('wing-pot', drawn(41.93, 301.33, 42.17, 301.57, 7.22, 7.6, '#a0603f'));

  // ---------------------------------------------------------------- the outside
  const d = dresser({ id: 'rail-shed', nodes: walls, rooms, colors: [L.wall] });
  for (const f of d.faces) {
    const hall = f.yt > WING + 0.1;
    d.cover(f, f.yb, f.yt, 0.03, hall ? L.board : L.brick, hall ? 'boards' : 'brick');
    if (hall) d.laps(f, f.yb, f.yt, { step: 0.35, p: 0.05, color: L.lap });
    d.trims(f, { color: L.white, p: 0.07 });
    d.bars(f, { color: L.white, pane: 0.75 });
  }
  d.corners(
    [
      [X0 - 0.1, oz0, -1, -1],
      [X0 - 0.1, oz1, -1, 1],
    ],
    FL,
    HALL,
    L.white,
  );
  d.corners(
    cornersOf([XM, oz0, X1 + 0.1, oz1]).filter((c) => c[2] > 0),
    FL,
    WING,
    L.brick,
  );
  // the goods door's leaf, run back on its track
  const north = d.face('-z', FL + 1, Z0);
  d.skin(north, 31.62, 34.2, FL + 0.05, FL + 2.3, 0.14, L.timber, 'leaf', 0.08);
  d.skin(north, 28.4, 34.3, FL + 2.32, FL + 2.42, 0.16, L.steel, 'track');
  // its name: over the canopy, and on the gable
  d.sign(north, 'HAVENMOUTH GOODS', 32, FL + 3.0, 0.11, { board: L.white, color: L.steel });
  const west = d.face('-x', FL + 1, X0);
  d.sign(west, 'HAVENMOUTH', (Z0 + Z1) / 2, FL + 3.35, 0.1, {
    board: L.white,
    color: L.steel,
    w: 5,
  });
  d.sign(west, 'GOODS', (Z0 + Z1) / 2, FL + 2.6, 0.1, { board: L.white, color: L.steel, w: 5 });
  // white bargeboards up the hall's gables
  const t = Math.tan((32 * Math.PI) / 180);
  for (const x of [X0 - 0.42, XM + 0.42])
    for (const s of [-1, 1]) {
      const half = (oz1 - oz0) / 2 + 0.4;
      d.put(
        along([x, r.ridge - half * t, zc + s * half], [x, r.ridge, zc], 0.05, 0.26, L.white),
        'barge',
      );
    }

  // ---------------------------------------------------------------- the back
  add('bunker-w', box(29, 304.5, 29.15, 305.9, 0, 0.9, L.brick));
  add('bunker-e', box(31.45, 304.5, 31.6, 305.9, 0, 0.9, L.brick));
  add('bunker-back', box(29.15, 304.5, 31.45, 304.65, 0, 0.9, L.brick));
  add('bunker-coal', box(29.15, 304.65, 31.45, 305.8, 0, 0.65, L.soot, { top: [1.9, 0.5] }));
  put('luggage-cart', 44, 304.4, 'barrow', 12, 0);
  return [...n, ...d.out];
}
