// The next port map's container depot (HB-2, M7): the cross-dock warehouse, its gate office and
// the container yard across the shelf road, as data in map meters (x east, z south, north up on
// the sheet), every piece at its prefab's size, drawn as a sheet for the user's review before
// anything is built. Rooms are measured and held to the room rule as Customs' are
// (harbor-customs-plan.mjs); the halls' and the yard's sightlines are measured on the plan.
// - Everything stands on a grid, by the job it does (the user's rule: no random scatter): racks and
//   containers in parallel rows, docks on the aisles' center lines, one straight sort line with evenly
//   spaced chutes. Views are broken by the grid itself: walls, staggered gaps, vehicles at work.
//
//   node scripts/harbor-depot-plan.mjs [out.png]   (default node_modules/.cache/harbor-depot-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';

export const HALL = [150, 206, 176, 266];
export const UPPER = [150, 206, 176, 216]; // the offices over the hall's north end
export const GATE = [193, 207, 203, 215];
/** The gate office's doors and windows, one room over the shelf road: [axis, line, middle, width]. */
export const GATE_WAYS = { doors: [['x', 215, 196, 1.2], ['z', 193, 211, 1.2]], windows: [['z', 203, 211, 4], ['x', 207, 198, 3], ['x', 215, 200, 2.4]] };
/** The warehouse floor over the yard: a dock's height, so a trailer backs up level with it. */
export const DOCK = 1.2;
/** The upper floor over the hall's floor. */
export const FLOOR = 4.2;

// a piece: [label, x0, z0, x1, z1, tall]; tall blocks a standing eye; a name in brackets isn't labeled
const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
// a door: [x, z, width, the axis its wall runs along, style]
const r2 = (v) => Math.round(v * 100) / 100;
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });

/** The racks: three double rows of seven bays, the aisles between them all one width. */
const AISLE = 3.2, RACK = 2.4, BAY = 2.8, RACKS_X = 153.2;
const rackZ = (k) => 236 + AISLE + k * (RACK + AISLE);
/** Each row's tunnel bay, to walk through under the racking: never in line with the next row's. */
const TUNNELS = [1, 5, 2];
export const RACK_ROWS = TUNNELS.map((tunnel, k) => ({ x: RACKS_X, z: r2(rackZ(k) + RACK / 2), bay: BAY, bays: 7, tunnel }));
const RACKS = TUNNELS.flatMap((t, k) => {
  const z = rackZ(k), x = (n) => RACKS_X + n * BAY;
  return [T('racks', x(0), z, x(t), z + RACK, true), T('racks', x(t + 1), z, x(7), z + RACK, true)];
});
const aisleZ = (k) => r2(rackZ(k) - AISLE / 2);

/** The sort line down the middle of its hall: chutes at one spacing, both sides, each into a pair of roll cages. */
const LINE = [225.55, 226.45];
const CHUTES = [156.5, 159.5, 164.5, 167.5, 170.5].flatMap((x) => [
  T('chute', x - 0.45, LINE[0] - 3, x + 0.45, LINE[0]), T('chute', x - 0.45, LINE[1], x + 0.45, LINE[1] + 3),
  T('(cages)', x - 0.8, LINE[0] - 3.9, x + 0.8, LINE[0] - 3.1, true), T('(cages)', x - 0.8, LINE[1] + 3.1, x + 0.8, LINE[1] + 3.9, true),
]);

/**
 * The dock doors, the same four down both sides: two on the sorting hall, two on the rack hall's
 * middle aisles: [wall's x, z, what stands there]. An open one is a 1.2 m climb, players only.
 */
export const DOCKS = [
  [150, 220, 'trailer'], [150, 231, 'open'], [150, aisleZ(1), 'load'], [150, aisleZ(2), 'trailer'],
  [176, 220, 'load'], [176, 231, 'trailer'], [176, aisleZ(1), 'open'], [176, aisleZ(2), 'trailer'],
];

export const FLOORS = [
  {
    name: `Ground floor (the hall ${DOCK} m over the yard)`,
    doors: [
      D(150, 213.5, 1.2, 'z', 'outside'), // the staff door, up its steps, by the stair
      D(152.5, 211, 4.8, 'x', 'open'), // the stairwell's foot, wall to wall
      D(152.5, 216, 4, 'x', 'open'), // into the hall
      D(155, 213.5, 1.2, 'z'), // drivers' waiting, off the staff entrance
      D(158.7, 216, 1.2, 'x'), // and into the hall
      D(162.5, 210.5, 2, 'z', 'hatch'), // the counter between the drivers and dispatch
      D(166.2, 216, 1.2, 'x'), // dispatch, off the hall
      D(166.2, 206, 1, 'x', 'outside'), // dispatch's own door, onto the north side
      D(173, 216, 4.6, 'x', 'open'), // the charging bay's open front
      D(154, 236, 5, 'x', 'open'), D(170.4, 236, 5, 'x', 'open'), // the two halls, joined at both ends of the wall between them
      D(155, 256, 5, 'x', 'open'), // returns' open front
      D(150, 261, 1.2, 'z', 'outside'), // its door, onto the west side
      D(162.5, 256, 4.4, 'x', 'open'), // the way out to the ramp
      D(160, 262, 1.6, 'z', 'open'), // returns' side opening
      D(162.5, 266, 3.4, 'x', 'outside'), // the ramp door, the forklifts' way down to the yard
      D(170.5, 256, 1.8, 'x', 'gate'), // the cage, from the hall: shut until it's released from sort control
      D(165, 261.4, 1.4, 'z', 'gate'), // and from the ramp passage, the same
    ],
    rooms: [
      { name: '', why: '', loot: '', rect: [150, 206, 155, 211], kind: 'stairwell', things: [], stairs: [[150.2, 206.2, 154.8, 210.8, 'U north']] },
      { name: '', why: 'staff entrance', loot: '', rect: [150, 211, 155, 216], kind: 'hall', things: [] },
      {
        name: "Drivers' waiting", label: [158.9, 213.2], why: 'drivers wait here for their papers', loot: 'personal-bag; vending', rect: [155, 206, 162.5, 216], kind: 'room',
        things: [T('vending', 155.2, 206.2, 156.1, 207.2, true), T('vending', 156.3, 206.2, 157.2, 207.2, true), T('bench', 158, 206.2, 160.8, 206.9), T('cooler', 161.4, 206.15, 161.8, 206.55), T('break table', 157.2, 209.6, 158.6, 211.5), T('break table', 159.4, 209.6, 160.8, 211.5), T('bench', 155.15, 209.2, 155.85, 211.8)],
      },
      {
        name: 'Dispatch', label: [166.4, 213.2], why: 'trailers booked in and out', loot: 'office-pc; harbor-office; records-cabinet', rect: [162.5, 206, 170, 216], kind: 'room',
        things: [T('desk', 163.6, 208.6, 164.4, 210.1), T('desk', 163.6, 211, 164.4, 212.5), T('map table', 166.7, 209.9, 169.1, 211.1), T('filing', 169.35, 207, 169.95, 207.5), T('filing', 169.35, 207.6, 169.95, 208.1), T('key board', 162.6, 207, 162.75, 208)],
      },
      {
        name: 'Charging bay', label: [173.5, 208.4], why: 'forklifts charged and mended', loot: 'tool-chest; electrician', rect: [170, 206, 176, 216], kind: 'room',
        things: [T('batteries', 170.6, 206.1, 173, 206.9, true), T('batteries', 173.2, 206.1, 175.6, 206.9, true), T('forklift', 170.3, 211.4, 171.8, 215.1, true), T('tool chest', 175.4, 210, 175.9, 210.8), T('workbench', 175.1, 211.4, 175.9, 213.8)],
      },
      {
        name: 'Sorting hall', why: 'parcels off the trailers, down the line, into cages by route', loot: 'warehouse-goods; freight-floor (robot)', rect: [150, 216, 176, 236], kind: 'room', label: [163, 217.4],
        things: [
          T('scan tunnel', 153, LINE[0] - 0.17, 155, LINE[1] + 0.17, true),
          T('sort line', 155, LINE[0], 161, LINE[1]), T('sort line', 163, LINE[0], 172, LINE[1]), // the gap: the way across
          ...CHUTES,
          T('(catwalk stair)', 159, 233.7, 166, 236, true),
        ],
      },
      {
        name: 'Rack hall', why: 'pallets held in high racking, two docks straight down two aisles', loot: 'freight-floor (robot)', rect: [150, 236, 176, 256], kind: 'room', label: [163, 237.1],
        things: [...RACKS, T('forklift', 162.2, aisleZ(2) - 0.75, 165.9, aisleZ(2) + 0.75, true)],
      },
      {
        name: 'Returns', label: [155, 258.6], why: 'broken parcels opened and repacked', loot: 'warehouse-goods; tech-shop; toolbox', rect: [150, 256, 160, 266], kind: 'room',
        things: [T('packing bench', 151, 262, 153, 262.9), T('packing bench', 153.6, 262, 155.6, 262.9), T('packing bench', 156.2, 262, 158.2, 262.9), T('parcel racks', 150.6, 265.1, 159.4, 265.9, true)],
      },
      { name: '', why: 'way to the ramp', loot: '', rect: [160, 256, 165, 266], kind: 'hall', things: [] },
      {
        name: 'High-value cage', label: [170.5, 261.0], why: 'meshed on two sides, two gates: released from sort control', loot: 'high-value-cage', rect: [165, 256, 176, 266], kind: 'room', walls: { n: 'mesh', w: 'mesh' }, hot: true,
        things: [T('racks', 167.4, 258.9, 174.6, 260.1, true), T('racks', 167.4, 262.7, 174.6, 263.9, true), T('desk', 166, 256.7, 167.5, 257.5)],
      },
    ],
  },
  {
    name: `Upper floor (+${FLOOR} m over the hall)`,
    doors: [
      D(152.5, 211, 4.8, 'x', 'open'), // the stairwell's head
      D(157.4, 213.5, 1.2, 'x'), D(173.4, 213.5, 1.2, 'x'), // both offices, off the gallery
      D(165.5, 209, 1.2, 'z'), // and through from one to the other
    ],
    rooms: [
      { name: '', why: '', loot: '', rect: [150, 206, 155, 211], kind: 'stairwell', things: [], stairs: [[150.2, 206.2, 154.8, 210.8, 'U north']] },
      { name: '', why: '', loot: '', rect: [150, 211, 155, 216], kind: 'hall', things: [] },
      { name: '', why: 'gallery, railed, over the hall', loot: '', rect: [155, 213.5, 176, 216], kind: 'hall', things: [] },
      {
        name: 'Transport office', label: [158.4, 210.6], why: 'planners\' desks', loot: 'office-pc; records-cabinet', rect: [155, 206, 165.5, 213.5], kind: 'room', windows: [[159, 213.5, 164, 213.5]],
        things: [T('desks', 157.4, 207.6, 160.4, 209.2), T('desk', 162, 208.4, 163.5, 209.2), T('filing', 155.05, 206.6, 155.65, 207.1), T('filing', 155.05, 207.2, 155.65, 207.7), T('map table', 162.4, 210.9, 164.6, 212.1)],
      },
      {
        name: 'Sort control', label: [170.4, 209.2], why: 'runs the line below, and releases the cage\'s gates', loot: 'tech-desk; one server', rect: [165.5, 206, 176, 213.5], kind: 'room', windows: [[166.6, 213.5, 171.6, 213.5]],
        things: [T('control desk', 167.4, 211.7, 170.8, 212.6), T('servers', 171, 206.1, 173.6, 206.9, true), T('server', 173.8, 206.1, 174.4, 206.9, true), T('desk', 167, 207.6, 168.5, 208.4)],
      },
      { name: '', why: 'catwalk', loot: '', rect: [173.5, 216, 176, 236], kind: 'hall', things: [] },
      { name: '', why: 'catwalk', loot: '', rect: [166, 233.7, 173.5, 236], kind: 'hall', things: [] },
      { name: '', why: '', loot: '', rect: [159, 233.7, 166, 236], kind: 'stairwell', things: [], stairs: [[159, 233.7, 166, 236, 'east']] },
    ],
  },
];

/**
 * The yard's containers: five double rows of four, all one way, one lane width between. A row's
 * gap is the way through to the next lane and never lines up with the next row's. In a row: 1 or
 * 2 high, 'o' one open at both ends to walk through, '.' the gap.
 */
const ROWS = [['22.2', '21.2'], ['2.o2', '2.12'], ['22o.', '122.'], ['1.22', '2.21'], ['2o.2', '22.1']];
const LANE = 6, YX = 219, YZ = 208, SHIFT = [0, 1, 2, 1, 0];
/** The middle of each row, and the lanes' ends. */
export const ROW_Z = ROWS.map((_, r) => r2(YZ + r * (6.2 + LANE) + 3.1));
export const STACKS = ROWS.flatMap((pair, r) =>
  pair.flatMap((row, j) => [...row].flatMap((c, i) => {
    if (c === '.') return [];
    // each row a meter or two along from the last, so the slits between containers never line up across the yard
    const [a, b] = [YX + SHIFT[r] + i * 8.2, YZ + r * (6.2 + LANE) + j * 3.2];
    return [{ rect: [a, b, a + 8, b + 3], row: r, along: 'x', high: c === '2' ? 2 : 1, open: c === 'o' }];
  })),
);
/** The middle of the lane after row `r`. */
export const laneZ = (r) => YZ + r * (6.2 + LANE) + 6.2 + LANE / 2;

/** The gate office's one room: drivers at the counter, the gatekeeper behind it at the road window. */
export const GATE_ROOM = {
  name: 'Gate office', why: 'trucks checked in and out', loot: 'harbor-office', rect: GATE, kind: 'room',
  things: [T('gate counter', 198.4, 209.4, 199.2, 212.5), T('gate desk', 201.3, 209.8, 202.1, 212.2), T('desk', 197.2, 207.2, 198.7, 208), T('filing', 202.3, 207.2, 202.9, 207.7), T('filing', 202.3, 207.8, 202.9, 208.3), T('bench', 193.15, 207.4, 193.85, 210)],
};

/** The yard gantry, the site's landmark: over the middle row's gap, a leg line in the lane on either side. */
export const GANTRY = [249, r2(YZ + 2 * (6.2 + LANE) + 3.1)];
/** The container yard's fence: north, east and south, open to the road along the west. */
export const FENCE = [218.4, 204.5, 254.4, 270.5];

/** What stands in the yard besides: the trailers at the docks, the ramp, the gate office, plant. */
export const YARD = [
  ...DOCKS.filter(([, , what]) => ['trailer', 'load'].includes(what)).map(([x, z, what]) =>
    T(what === 'load' ? 'trailer, open to the hall: searched from inside' : 'trailer, shut', x < 160 ? x - 13.8 : x + 0.2, z - 1.25, x < 160 ? x - 0.2 : x + 13.8, z + 1.25, true)),
  T('gate office', ...GATE, true),
  // one working vehicle in each lane, so no lane is a clear run end to end
  T('loaded trailer', 229, laneZ(0) - 1.25, 242, laneZ(0) + 1.25, true), T('container truck', 229.5, laneZ(1) - 1.5, 241.8, laneZ(1) + 1.5, true),
  T('container truck, next', 230, laneZ(2) - 1.5, 242.3, laneZ(2) + 1.5, true), T('container truck, waiting', 234, laneZ(3) - 1.5, 246.3, laneZ(3) + 1.5, true),
  // a parked trailer in the docks' own line, the generator on the cage's blank wall
  T('parked trailer', 136.2, 253.6, 149.8, 256.1, true),
  T('generator', 176.4, 257, 178.9, 263.2, true),
];
/** The cage's release, on sort control's wall between its window and its door: [x, z of the wall's face]. */
export const RELEASE = [172.2, 213.4];
/** Trucks queued on the road behind the gate office's barrier, northbound in their own lane: [x, z, yaw]. */
export const QUEUE = [[207.1, 228, 163.8], [202.6, 242.5, 162.8]];
/** The shelf road through the site (scripts/harbor-plans/c.mjs), and the spawn that stood on its doorstep. */
const ROAD = [[212, 128], [222, 170], [204, 232], [186, 290], [192, 344]];
const SPAWN = { was: [230, 296], now: [262, 322] };

/** Clear distances at a standing eye over an area (and `past` m beyond it), 8 ways from open spots: the median, the share over 25 m, the longest. */
export function sight(area, blocks, { step = 1.5, past = 0 } = {}) {
  const reach = [area[0] - past, area[1] - past, area[2] + past, area[3] + past];
  const inside = ([a, c, d, e], x, z) => x > a && x < d && z > c && z < e;
  const out = [];
  let long = [0];
  for (let x = area[0] + 0.75; x < area[2]; x += step)
    for (let z = area[1] + 0.75; z < area[3]; z += step) {
      if (blocks.some((b) => inside(b, x, z))) continue;
      for (let k = 0; k < 8; k++) {
        const [u, v] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)];
        let d = 0;
        for (; ; d += 0.25) {
          const [p, q] = [x + u * d, z + v * d];
          if (!inside(reach, p, q) || blocks.some((b) => inside(b, p, q))) break;
        }
        out.push(d);
        if (d > long[0]) long = [d, x, z, k * 45];
      }
    }
  out.sort((a, b) => a - b);
  return { median: out[out.length >> 1], over: Math.round((100 * out.filter((d) => d > 25).length) / out.length), long };
}

// ---- the sheet ----
const FILL = { stairwell: '#ffffff', room: '#e3d6b4', hall: '#f4f2ec', hot: '#eec9a0' };
const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b', hatch: '#b07cc6', gate: '#555' };

/** A panel's drawing helpers: `V` the map rectangle it shows, `k` pixels a meter. */
export function pen(V, k, ox, oy) {
  const px = (x) => ox + (x - V[0]) * k, py = (z) => oy + (z - V[1]) * k;
  return {
    px, py,
    R: ([a, c, d, e], attrs) => `<rect x="${px(a)}" y="${py(c)}" width="${(d - a) * k}" height="${(e - c) * k}" ${attrs}/>`,
    Tx: (x, z, s, size, attrs = '', turned = false) => `<text x="${px(x)}" y="${py(z)}" font-size="${size}" text-anchor="middle" ${attrs} ${turned ? `transform="rotate(90 ${px(x)} ${py(z)})"` : ''}>${s}</text>`,
    L: (a, c, d, e, attrs) => `<line x1="${px(a)}" y1="${py(c)}" x2="${px(d)}" y2="${py(e)}" ${attrs}/>`,
  };
}

function floorPanel(floor, ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  const list = rooms(floor);
  const upper = floor === FLOORS[1];
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">${floor.name}</text>`;
  if (upper) s += R(HALL, 'fill="#8d939a" stroke="#2b2d31" stroke-width="3"') + Tx(161.5, 226, 'open to the sorting hall below', 13, 'fill="#fff"');
  for (const r of list) s += R(r.rect, `fill="${r.hot ? FILL.hot : r.name.endsWith(' hall') ? '#eceae2' : FILL[r.kind]}" ${r.kind === 'hall' ? '' : `stroke="#2b2d31" stroke-width="3"`}`);
  for (const r of list) {
    const [a, c, d, e] = r.rect;
    for (const [edge, what] of Object.entries(r.walls ?? {})) {
      const g = { n: [a, c, d, c], s: [a, e, d, e], w: [a, c, a, e], e: [d, c, d, e] }[edge];
      if (what === 'mesh') s += L(...g, 'stroke="#fff" stroke-width="5"') + L(...g, 'stroke="#555" stroke-width="4" stroke-dasharray="6 4"');
    }
    for (const t of r.things) if (t.name !== '(catwalk stair)') s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555" stroke-width="1"`);
    for (const [x0, z0, x1, z1, up] of r.stairs ?? []) {
      s += R([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
      if (up === 'east') for (let q = x0 + 0.3; q < x1; q += 0.3) s += R([q, z0, q + 0.03, z1], 'fill="#3572b0"');
      else for (let q = z0 + 0.3; q < z1; q += 0.3) s += R([x0, q, x1, q + 0.03], 'fill="#3572b0"');
      if (up.startsWith('U')) s += R([x0, z0, x1, z0 + 1.4], 'fill="#dbe8f5" stroke="#3572b0"') + R([(x0 + x1) / 2 - 0.05, z0 + 1.4, (x0 + x1) / 2 + 0.05, z1], 'fill="#3572b0"');
    }
    for (const w of r.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="6"');
  }
  s += R(HALL, 'fill="none" stroke="#2b2d31" stroke-width="4"');
  if (!upper) {
    for (const c of [[173.5, 216, 176, 236], [166, 233.7, 173.5, 236]]) s += R(c, 'fill="none" stroke="#3572b0" stroke-width="1.5" stroke-dasharray="7 4"');
    s += Tx(174.6, 226, 'catwalk over', 9, 'fill="#3572b0"', true) + R([159, 233.7, 166, 236], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
    for (let q = 159.3; q < 166; q += 0.3) s += R([q, 233.7, q + 0.03, 236], 'fill="#3572b0"');
    for (const [x, z, what] of DOCKS) {
      const w = x < 160 ? -1 : 1;
      s += R([x - 0.25, z - 1.5, x + 0.25, z + 1.5], `fill="${what === 'open' ? '#fff' : what === 'load' ? '#2e8b57' : '#4a4d52'}" stroke="#2b2d31"`);
      s += Tx(x + w * 1.3, z, { open: 'open dock: climb', load: 'trailer to search', trailer: 'trailer, shut', shut: 'shut' }[what], 9, `fill="${what === 'load' ? '#2e8b57' : '#555'}" font-weight="700"`, true);
    }
    s += R([160.8, 266, 164.2, 270], 'fill="#d8cdb8" stroke="#6b5a45"') + Tx(162.5, 268.4, 'ramp down', 10, 'fill="#3b2f22"');
    s += R([148.2, 212.6, 150, 214.4], 'fill="#d8cdb8" stroke="#6b5a45"') + R([148.2, 260.1, 150, 261.9], 'fill="#d8cdb8" stroke="#6b5a45"') + R([165.3, 204.4, 167.1, 206], 'fill="#d8cdb8" stroke="#6b5a45"');
  } else s += Tx(162.5, 237.2, 'stair down', 10, 'fill="#fff"') + Tx(174.6, 226, 'catwalk', 10, 'fill="#555"', true);
  for (const d of floor.doors) s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.2, d.x + d.w / 2, d.z + 0.2] : [d.x - 0.2, d.z - d.w / 2, d.x + 0.2, d.z + d.w / 2], `fill="${DOOR[d.style]}"`);
  for (const r of list) {
    const [a, c, d, e] = r.rect;
    const at = r.label;
    if (r.kind === 'hall' && r.why && r.why !== 'catwalk') s += Tx((a + d) / 2, (c + e) / 2 + 0.2, r.why, 9.5, 'fill="#777"');
    if (!r.name) continue;
    s += Tx(...at, r.name, 13, 'font-weight="700"');
    s += `<text x="${px(at[0])}" y="${py(at[1]) + 13}" font-size="9.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%</text>`;
    r.loot.split('; ').forEach((l, i) => (s += `<text x="${px(at[0])}" y="${py(at[1]) + 24 + i * 10}" font-size="9" text-anchor="middle" fill="#7a5a1e">${l}</text>`));
  }
  for (const r of list) for (const t of r.things) {
    const [a, c, d, e] = t.rect;
    if (t.name.startsWith('(') || Math.max(d - a, e - c) < 1.4) continue;
    s += Tx((a + d) / 2 - (e - c > d - a ? 0.15 : 0), (c + e) / 2 + (e - c > d - a ? 0 : 0.17), t.name.replace('packing ', ''), 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, e - c > d - a);
  }
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}

function sitePanel(ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">The site: warehouse west, container yard east, the shelf road between</text>` + R(V, 'fill="#dfe0cf"');
  const clip = `<clipPath id="v"><rect x="${ox}" y="${oy}" width="${(V[2] - V[0]) * k}" height="${(V[3] - V[1]) * k}"/></clipPath>`;
  s += `${clip}<polyline clip-path="url(#v)" points="${ROAD.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="#9a9a96" stroke-width="${8 * k}" fill="none"/>`;
  s += R(HALL, 'fill="#c9d0d6" stroke="#2b2d31" stroke-width="3"') + Tx(163, 236, 'warehouse', 14, 'font-weight="700"') + Tx(163, 239.5, `26 × 60 m, floor +${DOCK} m`, 11);
  for (const { rect, high, open, along } of STACKS) {
    s += R(rect, `fill="${open ? '#e0b48c' : high === 2 ? '#8c4a3c' : '#bd7a62'}" stroke="#2b2d31"`);
    s += Tx((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2 + (along === 'x' ? 0.6 : 0), open ? 'open' : `${high} high`, 9, `fill="${open ? '#222' : '#fff'}"`, along === 'z');
  }
  for (const [x, z, yaw] of QUEUE) s += `<g transform="rotate(${180 - yaw} ${px(x)} ${py(z)})">${R([x - 1.5, z - 6.15, x + 1.5, z + 6.15], 'fill="#7f858c" stroke="#2b2d31"')}</g>`;
  for (const t of YARD) s += R(t.rect, 'fill="#7f858c" stroke="#2b2d31"') + (/^(trailer|\()/.test(t.name) ? '' : Tx((t.rect[0] + t.rect[2]) / 2 + (t.name === 'generator' ? 3 : 0), t.rect[3] - t.rect[1] < 5 ? (t.rect[1] + t.rect[3]) / 2 + 0.4 : t.rect[1] - 0.6, t.name, 8.5, `fill="${t.rect[3] - t.rect[1] < 5 ? '#fff' : '#333'}"`));
  s += R([160.8, 266, 164.2, 274], 'fill="#d8cdb8" stroke="#6b5a45"') + Tx(167.5, 272, 'ramp', 10);
  for (const [x, z, what] of DOCKS) if (what === 'open') s += L(x, z - 1.5, x, z + 1.5, 'stroke="#fff" stroke-width="5"');
  s += Tx(236, 203.6, 'container yard: 5 double rows', 14, 'font-weight="700"');
  const spot = ([x, z], color, label) => `<circle cx="${px(x)}" cy="${py(z)}" r="7" fill="${color}"/>` + Tx(x, z + 5, label, 11, `fill="${color}" font-weight="700"`);
  s += spot(SPAWN.was, '#999', 'spawn now') + spot(SPAWN.now, '#2e8b57', 'spawn, proposed');
  s += Tx(180, 194, 'to the bluff and the Substation (north)', 10, 'fill="#555"') + Tx(160, 326, 'to the Dorms (southwest)', 10, 'fill="#555"') + Tx(262, 330.6, 'to Customs (south)', 10, 'fill="#555"');
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/harbor-depot-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const tall = (list) => list.filter((t) => t.tall).map((t) => t.rect);
  const [sorting, racks] = ['Sorting hall', 'Rack hall'].map((n) => FLOORS[0].rooms.find((r) => r.name === n)).map((h) => sight(h.rect, tall(h.things)));
  const inYard = sight([216, 206, 256, 270], [...STACKS, ...YARD.filter((t) => t.tall), { rect: HALL }].map((c) => c.rect), { past: 30 });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const M = 50, K = 17, VF = [146, 203, 180, 271], VS = [132, 190, 280, 332], KS = 7.4;
  const top = 120, wF = (VF[2] - VF[0]) * K, wS = (VS[2] - VS[0]) * KS;
  const g = floorPanel(FLOORS[0], M, top, VF, K);
  const VU = [146, 203, 180, 253];
  const u = floorPanel(FLOORS[1], M + wF + 40, top, VU, K);
  const site = sitePanel(M + 2 * wF + 80, top, VS, KS);
  const width = 2 * M + 2 * wF + 80 + wS, height = top + (VF[3] - VF[1]) * K + 40;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Harbor container depot, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray is waist high. Red outside door, orange inside door, purple counter, dashed line mesh, blue window, brown text loot. Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable).</text>
<text x="${M}" y="78" font-size="13" fill="#444">Sightlines on the plan. ${say('Sorting hall', sorting)}. ${say('Rack hall', racks)}. ${say('Container yard, views out of it included', inYard)}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${g.svg}${u.svg}${site}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('harbor-depot-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  for (const [n, v] of Object.entries({ sorting, racks, yard: inYard })) console.log(say(n, v), v.long.slice(1));
  // pieces cutting into each other, on the plan
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name ?? 'container'} ${a.rect} / ${b.name ?? 'container'} ${b.rect}`)));
  for (const f of FLOORS) for (const r of f.rooms) check(r.name || r.why, r.things);
  check('yard', [...STACKS, ...YARD, { name: 'warehouse', rect: HALL }]);
  const breaks = [...g.breaks, ...u.breaks];
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
