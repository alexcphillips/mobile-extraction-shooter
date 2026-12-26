// The next port map's rail depot (HB-2, M3): the engine shed with its workshops and stores, the
// switches that lead into it and the track yard behind, as data in map meters (x east, z south,
// north up on the sheet), every piece at its prefab's size, drawn as a sheet for the user's review
// before anything is built. Rooms are held to the room rule as Customs' are
// (harbor-customs-plan.mjs); the sightlines in the hall and the yard, and what the rim over the
// cut sees, are measured here.
// - The order is the railway's: the line out of the tunnel splits by switches into the shed's two
//   roads and a siding along its south side, so an engine drives straight in. North of the shed is
//   the track yard, sleepers and track panels in rows, with old wagon bodies grounded as sheds.
//
//   node scripts/harbor-rail-plan.mjs [out.png]   (default node_modules/.cache/harbor-rail-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen, sight } from './harbor-depot-plan.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });

/** The tall hall, the two-story range along its north side, the locked wing north of that. */
export const SHED = [522, 136, 560, 155];
export const RANGE = [522, 127, 566, 136];
export const WING = [556, 118, 566, 127];
/** The upper floor: over the engines' roofs, so the footbridge clears them. */
export const FLOOR = 5;
/** The line in from the tunnel, and the tracks it splits into: the shed's two roads, the siding outside. */
export const LINE = 150;
export const ROADS = [143, 150];
export const SIDING = 157.4;
/** The switches: track curves of 30 m radius, 15 degrees each way (mapkit's track-curve), from where the first starts. */
export const FORK = 484.5;
const R30 = 30, A15 = Math.PI / 12;
/** A branch from the line to `z`: its center line, sampled, and the x where it runs straight again. */
export function branch(z) {
  const s = Math.sign(z - LINE), off = Math.abs(z - LINE);
  const [cx, cz] = [R30 * Math.sin(A15), R30 * (1 - Math.cos(A15))];
  const run = (off - 2 * cz) / Math.tan(A15);
  const arc = (k) => [R30 * Math.sin((A15 * k) / 6), R30 * (1 - Math.cos((A15 * k) / 6))];
  const end = FORK + 2 * cx + run;
  const pts = [...[0, 1, 2, 3, 4, 5, 6].map((k) => arc(k)).map(([x, d]) => [FORK + x, LINE + s * d]), ...[6, 5, 4, 3, 2, 1, 0].map((k) => arc(k)).map(([x, d]) => [end - x, z - s * d])];
  return { pts, end };
}
/**
 * Inspection pits between the rails, steps at both ends clear of the engine over them: [road, x
 * from, x to]. Deep enough to walk upright under an engine, or the AI couldn't follow you in.
 */
export const PITS = [[0, 525, 556], [1, 524.4, 548.8]];
export const PIT_DEPTH = 1.74;

/** The siding's wagons at one pitch: 'w' shut, 'o' open to walk through. */
const PITCH = 13.6, FIRST = 521.4;
export const WAGONS = [...'wow'].map((c, i) => ({ name: c === 'o' ? 'open wagon' : 'wagon', open: c === 'o', rect: [FIRST + i * PITCH, SIDING - 1.7, FIRST + i * PITCH + 13.2, SIDING + 1.7], high: 4.2 }));

/** A loaded coal wagon on the siding's lead, waiting for the tower: its ends along x, on the curve. It keeps the south bank from seeing the switches. */
export const COAL = (() => {
  const { pts } = branch(SIDING), [x0, x1] = [508.2, 519.8];
  const at = (x) => { const k = Math.max(1, pts.findIndex(([q]) => q >= x)), [[a, b], [c, d]] = [pts[k - 1], pts[k]]; return b + ((d - b) * (x - a)) / (c - a); };
  const [z0, z1] = [at(x0 + 1.6), at(x1 - 1.6)]; // where its bogies stand
  return { name: 'coal wagon', high: 3.4, x: (x0 + x1) / 2, z: (z0 + z1) / 2, yaw: (-Math.atan2(z1 - z0, x1 - x0 - 3.2) * 180) / Math.PI, rect: [x0, z0 - 1.5, x1, z1 + 1.5] };
})();

/**
 * The track yard's rows, one lane between them: wagon bodies on the ground along the bank, stacked
 * sleepers, stacked track panels. A row's gap is the way through and never lines up with the next's.
 */
const row = (name, z, deep, x, pitch, long, high, pattern) => [...pattern].flatMap((c, i) => (c === '.' ? [] : [{ name, open: c === 'o', rect: [x + i * pitch, z, x + i * pitch + long, z + deep], high, tall: true }]));
export const STOCK = [
  ...row('wagon body', 104.1, 3.4, 506, 15.2, 13.2, 3.2, 'owo'),
  ...row('sleepers', 112.2, 2.6, 506, 5.2, 4.4, 2, 'xx.xxx.xx'),
  ...row('track panels', 119, 3.2, 506, 7.2, 6, 1.8, 'xxx..x'),
];

/** The timber shed over the sleepers: a roof on posts, open all round, so the rim can't look down into the rows. */
export const TIMBER = { name: 'timber shed roof', rect: [504.8, 110.2, 553.4, 116.8], low: 3.4, high: 4.3 };

const engine = (road, x, long) => T(long > 15 ? 'main-line engine' : 'shunter', x, ROADS[road] - 1.6, x + long, ROADS[road] + 1.6, true);

export const FLOORS = [
  {
    name: 'Ground floor (level with the yard)',
    doors: [
      D(522, ROADS[0], 5, 'z', 'open'), D(522, ROADS[1], 5, 'z', 'open'), // the roads' doors
      D(560, 146.5, 1.4, 'z', 'outside'), // the back door
      D(528.5, 136, 6, 'x', 'open'), D(526, 127, 3, 'x', 'outside'), // the machine shop: open to the hall, a shutter to the track yard
      D(538.5, 136, 1.2, 'x'), // the mess
      D(545.7, 136, 2.2, 'x', 'open'), // the stair's foot, under its way up
      D(550, 136, 1.4, 'x'), // the oil store: from the hall only, or it's a way round the stores' lock
      D(556.5, 136, 1.4, 'x'), D(554.6, 127, 1.4, 'x', 'release'), // the stores: in from the hall, out to the yard once RELEASE is pressed
      D(562, 127, 1.2, 'x', 'locked'), // the parts store
    ],
    rooms: [
      {
        name: 'Engine hall', label: [532, 146.1], why: 'two roads, engines in for repair over their pits', loot: '', rect: SHED, kind: 'room',
        things: [
          engine(1, 526.9, 19.1), engine(0, 540, 13.5),
          ...[549.6, 552, 554.4, 556.8].map((x) => T('wheels', x, ROADS[1] - 1.1, x + 1, ROADS[1] + 1.1)), // the big engine's, in a row behind it
          ...[549.6, 554.6].flatMap((x) => [T('workbench', x, 154.1, x + 2.4, 154.9), T('chest', x + 2.7, 154.1, x + 3.5, 154.6)]),
          T('(stair)', 539, 152.9, 547, 154.9, true),
          T('hoist rack', 539.4, 145.95, 542.4, 147.05, true), T('fab table', 547, 145.9, 549.4, 147.1), // down the aisle between the roads
          T('stock rack', 552, 145.85, 554.9, 147.15, true), T('parts bins', 552.42, 136.15, 553.58, 138.95, true), // no one spot watches every door
          T('fab table', 533, 138.9, 535.4, 140.1), T('workbench', 532.6, 136.1, 535, 136.9, true),
        ],
      },
      {
        name: 'Machine shop', label: [532, 133.2], why: 'parts turned and pressed', loot: '', rect: [522, 127, 535, 136], kind: 'room',
        things: [T('lathe', 528.2, 127.1, 531.1, 128, true), T('lathe', 531.7, 127.1, 534.6, 128, true), T('mill', 524.4, 130.6, 525.8, 131.9, true), T('mill', 527.2, 130.6, 528.6, 131.9, true), T('press', 530, 130.8, 532.5, 131.7, true), ...[129.2, 131.9].map((z) => T('workbench', 534.1, z, 534.9, z + 2.4, true))],
      },
      {
        name: "Fitters' mess", label: [538.5, 133], why: 'the shift eats here', loot: '', rect: [535, 127, 542, 136], kind: 'room', windows: [[537, 127, 540, 127]],
        things: [T('table', 537, 129, 538.4, 130.9), T('table', 539.8, 129, 541.2, 130.9), T('kitchen', 535.15, 127.6, 535.75, 130), T('fridge', 535.15, 130.3, 535.95, 131.2, true), T('vending', 541.1, 133.6, 541.9, 134.6, true), T('bench', 535.15, 132, 535.65, 134.2)],
      },
      { name: '', why: '', loot: '', rect: [542, 127, 547, 136], kind: 'stairwell', things: [], stairs: [[542.2, 127.2, 546.8, 134.4, 'U north']] },
      {
        name: 'Oil store', label: [549.8, 131.2], why: 'oil and grease', loot: '', rect: [547, 127, 553, 136], kind: 'room',
        things: [T('oil', 547.1, 129, 547.7, 131.7, true), T('oil', 547.1, 132.1, 547.7, 134.8, true), T('drums', 552, 130, 552.9, 133.6, true)],
      },
      {
        name: 'Stores', label: [556.2, 131.6], why: 'parts drawn over the counter', loot: '', rect: [553, 127, 566, 136], kind: 'room',
        things: [T('counter', 554.6, 133.9, 557.7, 134.7), T('release', 557.78, 133.83, 558.02, 134.07), T('shelves', 556.2, 127.15, 559.95, 127.65, true), T('shelves', 559.6, 129.6, 564.6, 130.1, true), T('shelves', 559.6, 131.8, 564.6, 132.3, true), T('shelves', 559.6, 134, 564.6, 134.5, true)],
      },
      {
        name: 'Parts store', label: [562.6, 123.9], why: 'LOCKED: the works\' costly spares', loot: '', rect: WING, kind: 'room', hot: true,
        things: [T('shelves', 557.6, 120.2, 562.6, 120.7, true), T('shelves', 557.6, 122.4, 562.6, 122.9, true), T('shelves', 557.6, 124.6, 560.1, 125.1, true), T('crate', 564.8, 119, 565.8, 120.5), T('crate', 564.8, 121.3, 565.8, 122.8), T('safe', 556.2, 118.2, 557, 119)],
      },
    ],
  },
  {
    name: `Upper floor (+${FLOOR} m)`,
    doors: [
      D(544.5, 136, 4.6, 'x', 'open'), // the stair's head, onto the gallery
      D(540.8, 136, 1.2, 'x'), D(548.4, 136, 1.2, 'x'), // both offices, off the gallery
    ],
    rooms: [
      { name: '', why: 'gallery, railed', loot: '', rect: [535, 136, 553, 138.4], kind: 'hall', things: [] },
      { name: '', why: 'footbridge', loot: '', rect: [535.6, 138.4, 537.6, 152.9], kind: 'hall', things: [] },
      { name: '', why: '', loot: '', rect: [535.6, 152.9, 539, 154.9], kind: 'hall', things: [] },
      { name: '', why: '', loot: '', rect: [539, 152.9, 547, 154.9], kind: 'stairwell', things: [], stairs: [[539, 152.9, 547, 154.9, 'east']] },
      {
        name: "Foreman's office", label: [539.2, 128.6], why: 'watches the engine hall', loot: '', rect: [535, 127, 542, 136], kind: 'room', windows: [[535.8, 136, 539.8, 136]],
        things: [T('desk', 537.2, 133.4, 538.7, 134.2), T('chart table', 537.4, 130.2, 539.8, 131.4), T('key board', 535.1, 133, 535.2, 133.6), T('cooler', 541.5, 127.2, 541.9, 127.6), T('filing', 535.1, 127.2, 535.7, 127.7), T('table', 535.2, 129.6, 536, 131.4)],
      },
      { name: '', why: '', loot: '', rect: [542, 127, 547, 136], kind: 'stairwell', things: [], stairs: [[542.2, 127.2, 546.8, 134.4, 'U north']] },
      {
        name: 'Drawing office', label: [550, 133.2], why: 'engine drawings; looks over the track yard', loot: '', rect: [547, 127, 553, 136], kind: 'room', windows: [[548, 127, 552, 127]],
        things: [T('chart table', 549, 130.6, 551.4, 131.8), T('chart table', 549, 128.2, 551.4, 129.4), T('desk', 547.15, 130.6, 547.95, 132.1), ...[129.6, 131.1, 132.6].map((z) => T('plan chest', 552, z, 552.9, z + 1.3))],
      },
    ],
  },
];

/** Open bays of loose material, walled between: [name, rect, how many, open side]. Coal by the tower's hoist, ballast by the siding. */
export const BAYS = [['coal bunkers', [502.6, 133.6, 505.8, 142], 3, 'w'], ['ballast bins', [544, 160.6, 556.6, 164], 3, 'n']];
/** The paved lane along the workshops. */
export const LANE = { rect: [512, 122.15, 555.8, 126.9], top: 0.1 };
/** What stands in the rest of the yard: [piece, height]. The coaling tower stands astride the line, before the switches spread. */
export const YARD = [
  ...[[496.6, 142.5], [502, 142.5], [496.6, 156.1], [502, 156.1]].map(([x, z]) => ({ ...T('(tower leg)', x, z, x + 1.4, z + 1.4, true), high: 20 })),
  { ...T('fuel tank', 496.6, 106, 499.6, 112, true), high: 3 }, { ...T('fuel tank', 496.6, 113.5, 499.6, 119.5, true), high: 3 },
  ...BAYS.map(([name, rect]) => ({ ...T(name, ...rect, true), high: 2.6 })),
  { ...T('(bin wall)', 543.6, 159.3, 544, 164, true), high: 2.6 }, // carried on to the wagons: nobody looks down the whole siding
  { ...T('signal box', 509.5, 133.6, 517.5, 138.6, true), high: 7.5 }, // over the switches it works; its upper floor is a lookout you can enter
  { ...T('sleeper trailer', 527.6, 119.4, 540.6, 121.9, true), high: 2.4 }, // standing in the row's gap
  // along the workshops' lane, one side then the other, so neither the west bank nor its own ends see down it
  { ...T('engine hood', 512.2, 122.2, 518.2, 124.7, true), high: 3.1, on: LANE.top }, { ...T('boiler', 529.4, 124.4, 535.4, 126.8, true), high: 3, on: LANE.top }, { ...T('engine hood, blue', 540.5, 122.2, 546.5, 124.7, true), high: 3.1, on: LANE.top },
  { ...T('bogies', 550.3, 118.8, 553.8, 121.3, true), high: 2.3 }, // the gap the north bank watched the stores' way out through
  // the strip by the sea, the way round to the back door
  { ...T('engine hood', 560.4, 150.5, 566.4, 153, true), high: 3.1 }, { ...T('boiler', 563.8, 137.6, 566.2, 143.6, true), high: 3 },
];
/** Inside the signal box, both floors: relays below, the lever frame above, at the window over the switches. */
export const SIGNAL_FLOOR = 3.6;
export const SIGNAL = [
  { name: 'Relay room', rect: [509.5, 133.6, 517.5, 138.6], stair: [510.7, 133.8, 516.3, 135.1], door: [515.4, 138.6, 516.6, 138.6], things: [T('relay racks', 510.2, 137.8, 514.2, 138.4, true)] },
  { name: 'Lever room, a lookout', rect: [509.5, 133.6, 517.5, 138.6], stair: [510.7, 133.8, 516.3, 135.1], windows: [[510, 138.6, 517, 138.6], [509.5, 134.4, 509.5, 138]], things: [T('lever frame', 511, 137.2, 515, 137.9), T('desk', 509.7, 135.6, 510.5, 137.1)] },
];
export const TOWER = [496.6, 142.5, 503.4, 157.5];
/** Where roads and paths come in. */
const WAYS = [[[474, 125.6], [500, 130], 'road from the west'], [[526, 190], [526, 166], 'road from the south'], [[470, 150], [486, 150], 'the tunnel']];
/** The rim over the cut (the shelf at 8 over the yard's 3): where someone would lie and look in. */
const RIM = { west: [[482, 106], [482, 114], [480, 166]], north: [[504, 90], [526, 90], [548, 90], [566, 90]], south: [[498, 180], [506, 180], [514, 182], [519, 180], [548, 180], [562, 180]] };

/** The share of the open yard a standing eye sees from each of these spots on the rim (someone standing in the yard). */
function overlooked(points, blocks) {
  const [EYE, MARK] = [9.6, 4.4];
  const spots = [];
  for (let x = 497; x < 566; x += 1.5) for (let z = 106; z < 164; z += 1.5) if (!blocks.some(({ rect: [a, b, c, d], low }) => !low && x > a && x < c && z > b && z < d)) spots.push([x, z]);
  const seen = (p) => spots.filter(([x, z]) => {
    const n = Math.ceil(Math.hypot(x - p[0], z - p[1]) / 0.4);
    for (let i = 1; i < n; i++) {
      const t = i / n, q = [p[0] + (x - p[0]) * t, p[1] + (z - p[1]) * t], y = EYE + (MARK - EYE) * t - 3;
      if (blocks.some(({ rect: [a, b, c, d], high, low = -1 }) => y < high && y > low && q[0] > a && q[0] < c && q[1] > b && q[1] < d)) return false;
    }
    return true;
  }).length;
  return points.map((p) => Math.round((100 * seen(p)) / spots.length));
}

// ---- the sheet ----
const FILL = { stairwell: '#ffffff', room: '#e3d6b4', hall: '#f4f2ec', hot: '#eec9a0' };
const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b', shut: '#4a4d52', locked: '#8e2fb0', release: '#2f8f5b' };
const pitMarks = (R, Tx) => PITS.map(([r, a, b]) => R([a, ROADS[r] - 0.65, b, ROADS[r] + 0.65], 'fill="#5b6d7d" fill-opacity="0.55" stroke="#35485a" stroke-dasharray="4 3"')).join('') + Tx(530.2, ROADS[0] + 0.2, 'open pit, 1.7 m down', 9.5, 'fill="#fff"');
const rails = (L, z, a, b) => [-0.72, 0.72].map((o) => L(a, z + o, b, z + o, 'stroke="#6b625a" stroke-width="1.6"')).join('');

function floorPanel(floor, ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  const list = rooms(floor);
  const upper = floor === FLOORS[1];
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">${floor.name}</text>`;
  const roof = (rect, x, z, text) => R(rect, 'fill="#b9bdc1" stroke="#2b2d31"') + Tx(x, z, text, 11, 'fill="#444"');
  if (upper) s += R(SHED, 'fill="#8d939a" stroke="#2b2d31" stroke-width="3"') + Tx(528.6, 146, 'open to the engine hall', 12, 'fill="#fff"') + Tx(549, 146, 'open to the engine hall', 12, 'fill="#fff"') + roof([522, 127, 535, 136], 528.5, 132, 'machine shop roof') + roof([553, 127, 566, 136], 559.5, 132, 'stores roof') + roof(WING, 561, 123, 'parts store roof');
  for (const r of list) s += R(r.rect, `fill="${r.hot ? FILL.hot : r.name.endsWith(' hall') ? '#eceae2' : FILL[r.kind]}" ${r.kind === 'hall' ? 'stroke="#3572b0" stroke-width="1.5"' : 'stroke="#2b2d31" stroke-width="3"'}`);
  if (!upper) {
    for (const z of ROADS) s += rails(L, z, 519, 558);
    s += pitMarks(R, Tx);
    for (const c of [[535, 136, 553, 138.4], [535.6, 138.4, 537.6, 152.9]]) s += R(c, 'fill="none" stroke="#3572b0" stroke-width="1.5" stroke-dasharray="7 4"');
    s += Tx(549, 137.6, 'gallery over', 9, 'fill="#3572b0"') + Tx(536.5, 141, 'bridge over', 9, 'fill="#3572b0"', true);
  }
  for (const r of list) {
    for (const t of r.things) if (t.name !== '(stair)') s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" ${/engine|shunter/.test(t.name) ? 'fill-opacity="0.85"' : ''} stroke="#555" stroke-width="1"`);
    const stairs = [...(r.stairs ?? []), ...(r.name === 'Engine hall' ? [[539, 152.9, 547, 154.9, 'east']] : [])];
    for (const [x0, z0, x1, z1, up] of stairs) {
      s += R([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
      if (up === 'east') for (let q = x0 + 0.3; q < x1; q += 0.3) s += R([q, z0, q + 0.03, z1], 'fill="#3572b0"');
      else {
        for (let q = z0 + 0.3; q < z1; q += 0.3) s += R([x0, q, x1, q + 0.03], 'fill="#3572b0"');
        s += R([x0, z0, x1, z0 + 1.4], 'fill="#dbe8f5" stroke="#3572b0"') + R([(x0 + x1) / 2 - 0.05, z0 + 1.4, (x0 + x1) / 2 + 0.05, z1], 'fill="#3572b0"') + Tx((x0 + x1) / 2, z0 + 0.9, 'landing', 8.5, 'fill="#3572b0"') + L((x0 + 3 * x1) / 4, z1 - 0.4, (x0 + 3 * x1) / 4, z0 + 2, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + L((3 * x0 + x1) / 4, z0 + 2, (3 * x0 + x1) / 4, z1 - 0.4, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"');
      }
    }
    for (const w of r.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="6"');
  }
  for (const d of floor.doors) s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.2, d.x + d.w / 2, d.z + 0.2] : [d.x - 0.2, d.z - d.w / 2, d.x + 0.2, d.z + d.w / 2], `fill="${DOOR[d.style]}" ${d.style === 'open' ? 'stroke="#999" stroke-width="0.7"' : ''}`);
  if (!upper) for (const [z, what] of [[ROADS[0], 'open'], [ROADS[1], 'open']]) s += Tx(521.2, z, what, 9, 'fill="#555" font-weight="700"', true);
  for (const r of list) {
    const [a, c, d, e] = r.rect;
    if (r.kind === 'hall' && r.why) s += Tx((a + d) / 2, (c + e) / 2 + 0.2, r.why, 9.5, 'fill="#3572b0"', e - c > d - a);
    if (!r.name) continue;
    const at = r.label;
    s += Tx(...at, r.name, 13, 'font-weight="700"');
    s += `<text x="${px(at[0])}" y="${py(at[1]) + 13}" font-size="9.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%</text>`;
    r.loot.split('; ').forEach((l, i) => (s += `<text x="${px(at[0])}" y="${py(at[1]) + 24 + i * 10}" font-size="9" text-anchor="middle" fill="#7a5a1e">${l}</text>`));
  }
  for (const r of list) for (const t of r.things) {
    const [a, c, d, e] = t.rect;
    if (t.name.startsWith('(') || Math.max(d - a, e - c) < 1.4) continue;
    s += Tx((a + d) / 2 - (e - c > d - a ? 0.15 : 0), (c + e) / 2 + (e - c > d - a ? 0 : 0.17), t.name, 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, e - c > d - a);
  }
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}

function sitePanel(ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">The site: a yard cut 5 m into the shelf</text>` + R(V, 'fill="#c3cfa9"');
  s += R([488, 96, 572, 172], 'fill="#d6dbc2"') + R([496, 104, 566, 164], 'fill="#dedcd2" stroke="#9a978a"') + R([572, V[1], V[2], V[3]], 'fill="#a9c4cf"') + Tx(580, 128, 'sea', 14, 'fill="#456" font-style="italic"');
  s += Tx(530, 93, 'the shelf, 5 m up: grass banks you can walk down on the north, west and south', 11, 'fill="#4c5a35"');
  const line = (pts, w, color, o = 0) => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z + o)}`).join(' ')}" stroke="${color}" stroke-width="${w}" fill="none"/>`;
  s += line([[V[0], 125], [500, 130], [500, 162], [526, 162], [526, V[3]]], 4.4 * k, '#9a9a96') + line([[500, 125.6], [553, 125.6]], 3.2 * k, '#b4b2a8');
  const [ends, tracks] = [[ROADS[0], SIDING].map((z) => ({ z, ...branch(z) })), []];
  tracks.push([[V[0], LINE], [522, LINE]], ...ends.map(({ pts, z }) => [...pts, [z === SIDING ? 563.6 : 522, z]]));
  for (const pts of tracks) for (const o of [-0.72, 0.72]) s += line(pts, 1.6, '#5f564e', o);
  s += R(SHED, 'fill="#c9b5a6" stroke="#2b2d31" stroke-width="3"') + R(RANGE, 'fill="#dac9bd" stroke="#2b2d31" stroke-width="2"') + R(WING, 'fill="#eec9a0" stroke="#2b2d31" stroke-width="2"');
  for (const z of ROADS) s += L(522, z - 2.5, 522, z + 2.5, 'stroke="#fff" stroke-width="5"');
  s += Tx(541, 145, 'engine shed', 14, 'font-weight="700"') + Tx(541, 147.6, '38 × 19 m hall, 11 m high', 10.5) + Tx(541, 132.2, 'workshops, offices over, stores', 10.5) + Tx(561, 122.6, 'locked', 10) + Tx(561, 124.4, 'parts store', 10);
  s += Tx(484, 154.4, 'switches: the line splits,', 9.5, 'fill="#444"') + Tx(484, 156.2, 'engines drive straight in', 9.5, 'fill="#444"');
  for (const w of [...WAGONS, COAL, ...STOCK]) s += R(w.rect, `fill="${w.open ? '#e0b48c' : w.name.startsWith('wagon') ? '#8c4a3c' : '#7f858c'}" stroke="#2b2d31"`) + (w.rect[2] - w.rect[0] > 5 ? Tx((w.rect[0] + w.rect[2]) / 2, (w.rect[1] + w.rect[3]) / 2 + 0.5, w.open ? `${w.name}, walk in` : w.name, 8.5, `fill="${w.open ? '#222' : '#fff'}"`) : '');
  s += R(TIMBER.rect, 'fill="#8a6b3d" fill-opacity="0.18" stroke="#8a6b3d" stroke-width="2" stroke-dasharray="7 4"') + Tx(529, 111.5, 'timber shed: a roof on posts over the stacked sleepers', 9, 'fill="#6b4e22"');
  for (const t of YARD) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#2b2d31"`) + (t.name.startsWith('(') ? '' : Tx((t.rect[0] + t.rect[2]) / 2, (t.rect[1] + t.rect[3]) / 2 + 0.5, t.name, 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, t.rect[3] - t.rect[1] > t.rect[2] - t.rect[0]));
  s += R(TOWER, 'fill="#7a4a8c" fill-opacity="0.18" stroke="#7a4a8c" stroke-width="2"') + Tx(484, 142.6, 'coaling tower, 22 m', 11, 'font-weight="700" fill="#6b3f7d"') + Tx(484, 145, 'the landmark: line and road', 9.5, 'fill="#6b3f7d"') + Tx(484, 147, 'pass under it', 9.5, 'fill="#6b3f7d"');
  for (const [a, b, text] of WAYS) s += L(...a, ...b, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx(a[0] === b[0] ? a[0] + 10 : a[0] + 8, a[0] === b[0] ? a[1] - 3 : a[1] + (a[1] === LINE ? 3.4 : -2.4), text, 10, 'fill="#1f6fb2" font-weight="700"');
  for (const [side, pts] of Object.entries(RIM)) for (const [x, z] of pts) s += `<circle cx="${px(x)}" cy="${py(z)}" r="4" fill="#c0392b"/>` + (side === 'west' && z === 106 ? Tx(x, z - 1.6, 'rim, tested', 9, 'fill="#c0392b"') : '');
  return s;
}

function signalPanel(ox, oy, k) {
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">Signal box, 8 × 5 m (ground, then +${SIGNAL_FLOOR} m)</text>`;
  SIGNAL.forEach((f, i) => {
    const { R, Tx, L } = pen([508.5, 132.6, 518.5, 139.6], k, ox + i * 10 * k, oy);
    s += R(f.rect, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="3"') + R(f.stair, 'fill="#fff" stroke="#3572b0" stroke-width="2"');
    for (let q = f.stair[0] + 0.3; q < f.stair[2]; q += 0.3) s += R([q, f.stair[1], q + 0.03, f.stair[3]], 'fill="#3572b0"');
    if (f.door) s += L(...f.door, 'stroke="#c0392b" stroke-width="7"');
    for (const w of f.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="6"');
    for (const { rect: [a, b, c, d], name, tall } of f.things) s += R([a, b, c, d], `fill="${tall ? '#7f858c' : '#c3c8cd'}" stroke="#555"`) + Tx((a + c) / 2, (b + d) / 2 + 0.17, name, 8.5, `fill="${tall ? '#fff' : '#222'}"`, d - b > c - a);
    s += Tx(513.5, 136.4, f.name, 12, 'font-weight="700"');
  });
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/harbor-rail-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const hallRoom = FLOORS[0].rooms[0];
  const inHall = sight(SHED, hallRoom.things.filter((t) => t.tall).map((t) => t.rect));
  const solid = [...WAGONS, COAL, ...STOCK, ...YARD.filter((t) => t.tall), { rect: SHED, high: 11 }, { rect: RANGE, high: 5 }, { rect: WING, high: 5 }];
  const inYard = sight([496, 104, 566, 164], solid.map((t) => t.rect));
  const rim = Object.entries(RIM).map(([side, pts]) => [side, overlooked(pts, [...solid, TIMBER])]);
  const M = 50, K = 17.5, VF = [518, 115.6, 569, 158], VS = [466, 84, 592, 192], KS = 8.6;
  const top = 128, wF = (VF[2] - VF[0]) * K, hF = (VF[3] - VF[1]) * K, wS = (VS[2] - VS[0]) * KS, hS = (VS[3] - VS[1]) * KS;
  const g = floorPanel(FLOORS[0], M, top, VF, K);
  const u = floorPanel(FLOORS[1], M, top + hF + 50, VF, K);
  const site = sitePanel(M + wF + 50, top, VS, KS);
  const signal = signalPanel(M + wF + 50, top + hS + 70, 30);
  const width = 2 * M + wF + 50 + wS, height = top + Math.max(2 * hF + 50, hS) + 40;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Harbor rail depot, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray is waist high. Red outside door, orange inside door, purple locked, green opened from inside, blue window, blue-gray pits below the floor, brown text loot. Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable).</text>
<text x="${M}" y="78" font-size="13" fill="#444">Sightlines on the plan. ${say('Engine hall', inHall)}. ${say('Yard', inYard)}. The most of the open yard one spot on the rim sees: ${rim.map(([n, a]) => `${n} ${Math.max(...a)}%`).join(', ')}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f6fb2"/></marker></defs><rect width="100%" height="100%" fill="#fff"/>${legend}${g.svg}${u.svg}${site}${signal}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('harbor-rail-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(say('hall', inHall), inHall.long.slice(1), '\n' + say('yard', inYard), inYard.long.slice(1));
  for (const [n, a] of rim) console.log(`rim ${n}: sees ${a.join('%, ')}% of the open yard, spot by spot`);
  for (const z of [ROADS[0], SIDING]) console.log(`branch to z ${z}: straight again at x ${branch(z).end.toFixed(1)}`);
  // pieces cutting into each other, on the plan
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const f of FLOORS) for (const r of f.rooms) check(r.name || r.why, r.things);
  check('yard', [...WAGONS, COAL, ...STOCK, ...YARD, { name: 'shed', rect: SHED }, { name: 'range', rect: RANGE }, { name: 'wing', rect: WING }]);
  const breaks = [...g.breaks, ...u.breaks];
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
