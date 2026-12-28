// The next port map's rail depot (HB-2, M3), built from its plan (blackwater-rail-plan.mjs): the bones
// only, the engine shed with its workshops and the signal box. Used by gen-blackwater.mjs. y 0 is the
// buildings' floor, GROUND over the site's ground. It builds:
// - The engine shed to its roof, two roads through its open west doors, rails let into the floor
//   and carried out over an apron to where the yard's track begins.
// - The inspection pits: holes in the terrain (RAIL_HOLES, for the generator), the floor slab laid
//   round them, walls, a floor and steps at both ends of each.
// - The workshops and stores along the north side, two offices over them, the U stair, the gallery,
//   the footbridge over the engines and the stair down the south wall; the locked parts store.
// - The signal box, relays below and the lever room above.
// The furniture is blackwater-rail-interior.mjs. Its loot is blackwater-loot.mjs.
import { FLOOR, FLOORS, PIT_DEPTH, PITS, RANGE, ROADS, SHED, SIDING, SIGNAL, SIGNAL_FLOOR, WING } from './blackwater-rail-plan.mjs';
import { box, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const GROUND = 0.14; // the floor over the ground: just over the site's paving
export const TOP = 11; // the shed's roof, its underside
export const MID_TOP = 8.6; // the offices'
export const LOW = FLOOR; // the single-story parts'
export const SIGNAL_TOP = r2(SIGNAL_FLOOR + 2.9);
export const RAIL_TOP = 0.26; // as high as the yard's track, from the floor
const SLAB = 0.15;
const T = 0.1; // half a wall
export const APRON = 518; // where the yard's track ends
const HALF = 0.65; // half a pit
export const PARTS_KEY = 'blackwater-spares-key';
export const LOOK = {
  inside: '#b3aea2', outside: '#8f5f4c', floor: '#85847f', deck: '#6a7074', steel: '#4f565b', rail: '#7d7f80',
  pit: '#6f6d68', roof: '#5d6265', door: '#5b6a5c', glass: '#c2cdc8', signal: '#b9b29c', boards: '#8a6f4e', warn: '#b8923a',
};

const grow = ([a, b, c, d], by) => [a - by, b - by, c + by, d + by];
const BOX = SIGNAL[0].rect;
/** One slab before the shed's doors, both roads and the ground to the siding's bed: a strip each left bare earth between. */
const SHED_APRON = [APRON, ROADS[0] - 2, SHED[0] - T, SIDING - 1.6];
/** The outlines the site's paving stops at. */
export const RAIL_RECTS = [grow(SHED, T), grow(RANGE, T), grow(WING, T), grow(BOX, T), SHED_APRON];
/** The ground opened for the pits, in map meters on the terrain's 2 m cells. */
export const RAIL_HOLES = PITS.map(([road, a, b]) => {
  const [lo, hi] = [ROADS[road] - HALF - 0.2, ROADS[road] + HALF + 0.2];
  return [Math.floor((a - 0.2) / 2) * 2, Math.floor(lo / 2) * 2, Math.ceil((b + 0.2) / 2) * 2, Math.ceil(hi / 2) * 2];
});
const [X0, Z0, X1, Z1] = SHED;
const [E, N] = [RANGE[2], RANGE[1]];
const [M0, S0, S1, M1] = [535, 542, 547, 553]; // the two-story middle and the stairwell in it
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const seg = (axis, c, a, b, yb, yt) => ({ axis, c, a, b, yb, yt });

/** The walls: whole lines, a story at a time, so no two run into each other. */
const WALLS = [
  ...[['x', N, X0, E], ['x', Z0, X0, E], ['x', Z1, X0, X1], ['x', WING[1], WING[0], WING[2]], ['z', X0, N, Z1], ['z', X1, Z0, Z1], ['z', E, WING[1], Z0], ['z', WING[0], WING[1], N]].map((w) => seg(...w, 0, LOW)),
  ...[['x', Z0, X0, X1], ['x', Z1, X0, X1], ['z', X0, Z0, Z1], ['z', X1, Z0, Z1]].map((w) => seg(...w, LOW, TOP)),
  seg('x', N, M0, M1, FLOOR, MID_TOP),
  ...[M0, M1].map((x) => seg('z', x, N, Z0, 0, MID_TOP)),
  ...[S0, S1].flatMap((x) => [seg('z', x, N, Z0, 0, r2(FLOOR - SLAB)), seg('z', x, N, Z0, FLOOR, MID_TOP)]),
];
/** The shed's high windows: [axis, line, middle, width]. */
const HIGH = [...[525.8, 533.4, 541, 548.6, 556.2].map((x) => ['x', Z1, x, 4.4]), ...ROADS.flatMap((z) => [['z', X0, z, 4], ['z', X1, z - 1, 4]])];

/** The plan's doors, openings and glass, and the doors' leaves. */
function ways() {
  const openings = HIGH.map(([axis, c, at, w]) => ({ axis, c, at, w, y: 6.8, h: 2.2, glass: LOOK.glass }));
  const doors = [];
  FLOORS.forEach((f, k) => {
    const y = k * FLOOR;
    for (const d of f.doors) {
      const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
      const o = { axis: d.axis, c, at, w: d.w, y };
      if (d.style === 'open') openings.push({ ...o, h: d.axis === 'z' ? 4.8 : d.w > 5 ? 3.8 : 2.9 });
      else if (d.w >= 3) openings.push({ ...o, h: 3.4 }); // the machine shop's shutter, rolled up
      else {
        const release = d.style === 'release', outside = d.style === 'outside' || release, locked = d.style === 'locked';
        const h = outside ? 2.3 : 2.1;
        openings.push({ ...o, h });
        doors.push({
          type: 'door', pos: d.axis === 'x' ? [at, y, c] : [c, y, at], ...(d.axis === 'z' && { yaw: 90 }), size: [r2(d.w - 0.04), r2(h - 0.02)],
          ...(release && { id: 'rail-stores-yard-door', name: 'Yard door', lamp: { pos: [0, 2.52, 0], size: [0.3, 0.12, 0.34] } }), // opens from inside only (blackwater-rail-interior.mjs: release)
          ...(locked && { name: 'Parts store', key: PARTS_KEY, thickness: 0.12 }), color: outside || locked ? LOOK.steel : LOOK.door,
        });
      }
    }
    for (const r of f.rooms) for (const [a, c, b] of r.windows ?? []) openings.push({ axis: 'x', c, at: (a + b) / 2, w: b - a, y: r2(y + 0.9), h: 1.6, glass: LOOK.glass });
  });
  return { openings, doors: ided('rail-door', doors) };
}

/** A pit: its two long walls and ends, its floor, steps at both ends. */
function pit([road, a, b], k) {
  const z = ROADS[road], y = -PIT_DEPTH, under = r2(-GROUND - 0.3), run = 2;
  const id = `rail-pit-${k + 1}`;
  const flight = (n, x, yaw) => ({ type: 'stairs', id: `${id}-steps-${n}`, color: LOOK.pit, pos: [r3(x), y, z], yaw, size: [r2(HALF * 2), PIT_DEPTH, run] });
  return [
    { id: `${id}-floor`, ...box(a, z - HALF, b, z + HALF, y - 0.2, y, LOOK.pit) },
    { id: `${id}-wall-n`, ...box(a - 0.2, z - HALF - 0.2, b + 0.2, z - HALF, y - 0.2, under, LOOK.pit) },
    { id: `${id}-wall-s`, ...box(a - 0.2, z + HALF, b + 0.2, z + HALF + 0.2, y - 0.2, under, LOOK.pit) },
    { id: `${id}-end-w`, ...box(a - 0.2, z - HALF, a, z + HALF, y - 0.2, under, LOOK.pit) },
    { id: `${id}-end-e`, ...box(b, z - HALF, b + 0.2, z + HALF, y - 0.2, under, LOOK.pit) },
    flight('w', a + run / 2, 270), flight('e', b - run / 2, 90),
  ];
}

/** The floor round the pits, the aprons outside the doors, the rails over both. */
function ground() {
  const bottom = r2(-GROUND - 0.3);
  const holes = PITS.map(([road, a, b]) => [a, ROADS[road] - HALF, b, ROADS[road] + HALF]);
  return [
    ...ided('rail-floor', union([grow(SHED, T), grow(RANGE, T), grow(WING, T)], holes, bottom, 0, LOOK.floor)),
    { id: 'rail-apron', ...box(...SHED_APRON, bottom, 0, LOOK.floor) },
    ...ROADS.flatMap((z, k) => [-0.72, 0.72].map((o, i) => ({ id: `rail-road-${k + 1}-${i + 1}`, ...box(APRON, z + o - 0.04, 558.6, z + o + 0.04, 0, RAIL_TOP, LOOK.rail) }))),
    // yellow lines along the pits
    ...PITS.flatMap(([road, a, b], k) => [-0.9, 0.9].map((o, i) => ({ id: `rail-pit-line-${k + 1}-${i + 1}`, ...box(a, ROADS[road] + o - 0.05, b, ROADS[road] + o + 0.05, 0, 0.012, LOOK.warn, { collide: false }) }))),
    // the stops at the roads' ends
    ...ROADS.map((z, k) => ({ id: `rail-stop-${k + 1}`, ...box(558.6, z - 1.1, 559, z + 1.1, 0, 0.9, LOOK.steel) })),
  ];
}

/** The U stair: up its east lane from the hall, a landing on the outside wall, back down to the gallery's side. */
function uStair() {
  const [a, b, c, d] = [S0 + T, N + T, S1 - T, 134.4];
  const [mid, land, half] = [r3((a + c) / 2), r3(b + 1.4), r2(FLOOR / 2)];
  const flight = (id, l, r, y, yaw) => ({ type: 'stairs', id: `rail-stair-u-${id}`, color: LOOK.inside, pos: [r3((l + r) / 2), y, r3((land + d) / 2)], ...(yaw && { yaw }), size: [r3(r - l), half, r3(d - land)] });
  return {
    hole: [a, b, c, d],
    nodes: [
      flight('up', mid + T, c, 0, 180), flight('back', a, mid - T, half, 0),
      { id: 'rail-stair-u-landing', ...box(a, b, c, land, 0, half, LOOK.floor) },
      { id: 'rail-stair-u-under', ...box(a, land, mid - T, d, 0, half, LOOK.inside) },
      { id: 'rail-stair-u-divider', ...box(mid - T, land, mid + T, d, 0, FLOOR + 1.05, LOOK.inside) },
      // beside the foot, under the way out above: walled off, no dead corner
      { id: 'rail-stair-u-beside', ...box(a, d, mid + T, Z0 - T, 0, r2(FLOOR - SLAB), LOOK.inside) },
      // over the way up, at the upper floor's edge
      ...railing('rail-stair-u-rail', [mid + T + WELL_LIP, d + WELL_LIP], [c - 0.04, d + WELL_LIP], FLOOR, LOOK.steel),
    ],
  };
}

/** The gallery along the offices, the footbridge over the engines, the stair down the south wall. */
function gallery() {
  const [g, w0, w1, turn, foot, z] = [138.4, 535.6, 537.6, 539, 547, 152.9];
  const n = Z0 + T, s = 154.9;
  const rail = (id, a, b, y = FLOOR, y1) => railing(`rail-rail-${id}`, a, b, y, LOOK.steel, y1);
  const post = (x, q) => box(x - 0.09, q - 0.09, x + 0.09, q + 0.09, 0, r2(FLOOR - SLAB), LOOK.steel);
  return [
    ...ided('rail-gallery', union([[M0, n, M1, g], [w0, g, w1, s], [w1, z, turn, s]], [], r2(FLOOR - SLAB), FLOOR, LOOK.deck)),
    { type: 'stairs', id: 'rail-stair-south', color: LOOK.deck, pos: [r3((turn + foot) / 2), 0, r3((z + s) / 2)], yaw: 270, size: [r3(s - z), FLOOR, foot - turn], thickness: 0.25 },
    ...rail('west', [M0 + WELL_LIP, n + WELL_LIP], [M0 + WELL_LIP, g - WELL_LIP]), ...rail('south-w', [M0 + 0.15, g - WELL_LIP], [w0 + WELL_LIP, g - WELL_LIP]),
    ...rail('south-e', [w1 - WELL_LIP, g - WELL_LIP], [M1 - WELL_LIP, g - WELL_LIP]), ...rail('east', [M1 - WELL_LIP, g - 0.15], [M1 - WELL_LIP, n + WELL_LIP]),
    ...rail('bridge-w', [w0 + WELL_LIP, g + WELL_LIP], [w0 + WELL_LIP, s - WELL_LIP]), ...rail('bridge-e', [w1 - WELL_LIP, g + WELL_LIP], [w1 - WELL_LIP, z - 0.02]),
    ...rail('head', [w1 + WELL_LIP, z + WELL_LIP], [turn, z + WELL_LIP]), ...rail('stair', [turn + 0.1, z + WELL_LIP], [foot - 0.1, z + WELL_LIP], FLOOR - 0.06, 0.06),
    // posts under it, clear of the ways and between the roads
    ...ided('rail-gallery-post', [[M0 + 0.1, g - 0.1], [541.6, g - 0.1], [547.4, g - 0.1], [M1 - 0.1, g - 0.1], [w0 + 0.1, 146.5], [w1 - 0.1, 146.5], [w0 + 0.1, 154.75]].map(([x, q]) => post(x, q))),
  ];
}

function roofs() {
  const o = 0.3, th = 0.3;
  return [
    ...ided('rail-roof-shed', union([grow(SHED, o)], [], TOP, r2(TOP + th), LOOK.roof)),
    ...ided('rail-roof-offices', union([[M0 - o, N - o, M1 + o, Z0 - T]], [], MID_TOP, r2(MID_TOP + th), LOOK.roof)),
    ...ided('rail-roof-shop', union([[X0 - o, N - o, M0 - T, Z0 - T]], [], LOW, r2(LOW + th), LOOK.roof)),
    ...ided('rail-roof-stores', union([[M1 + T, N - o, E + o, Z0 - T], [X1 + T, Z0 - T, E + o, Z0 + o], [WING[0] - o, WING[1] - o, WING[2] + o, N - o]], [], LOW, r2(LOW + th), LOOK.roof)),
  ];
}

/** The engine shed and its workshops, y 0 their floor. */
export function railBones() {
  const { openings, doors } = ways();
  const stair = uStair();
  return [
    ...ground(), ...PITS.flatMap(pit),
    ...roomWalls({ rooms: [{ r: SHED, yb: 0, yt: TOP }, { r: [X0, N, E, Z0], yb: 0, yt: LOW }, { r: [M0, N, M1, Z0], yb: 0, yt: MID_TOP }, { r: WING, yb: 0, yt: LOW }], segs: WALLS, openings, inside: LOOK.inside, outside: LOOK.outside }),
    ...doors, ...stair.nodes, ...gallery(),
    ...ided('rail-office-floor', union([[M0 + T, N + T, M1 - T, Z0 - T]], [stair.hole], r2(FLOOR - SLAB), FLOOR, LOOK.floor)),
    ...roofs(),
  ];
}

/** The signal box, y 0 its floor. */
export function signalBox() {
  const [a, b, c, d] = BOX, F = SIGNAL_FLOOR, st = SIGNAL[0].stair, [dx0, , dx1] = SIGNAL[0].door;
  const lines = [['x', b, a, c], ['x', d, a, c], ['z', a, b, d], ['z', c, b, d]];
  const inner = [a + T, b + T, c - T, d - T];
  const hole = [st[0], inner[1], st[2], st[3]];
  return [
    ...ided('signal-floor', union([grow(BOX, T)], [], r2(-GROUND - 0.3), 0, LOOK.floor)),
    ...roomWalls({
      rooms: [{ r: BOX, yb: 0, yt: SIGNAL_TOP }], segs: lines.flatMap((l) => [seg(...l, 0, F), seg(...l, F, SIGNAL_TOP)]), inside: LOOK.signal, outside: LOOK.signal,
      openings: [
        { axis: 'x', c: d, at: (dx0 + dx1) / 2, w: r2(dx1 - dx0), y: 0, h: 2.3 },
        ...SIGNAL[1].windows.map(([x0, z0, x1, z1]) => (z0 === z1 ? { axis: 'x', c: z0, at: (x0 + x1) / 2, w: x1 - x0 } : { axis: 'z', c: x0, at: (z0 + z1) / 2, w: r2(z1 - z0) })).map((o) => ({ ...o, y: r2(F + 0.9), h: 1.6, glass: LOOK.glass })),
      ],
    }),
    { type: 'door', id: 'signal-door', pos: [(dx0 + dx1) / 2, 0, d], size: [r2(dx1 - dx0 - 0.04), 2.28], color: LOOK.door },
    ...ided('signal-upper', union([inner], [hole], r2(F - SLAB), F, LOOK.boards)),
    { type: 'stairs', id: 'signal-stair', color: LOOK.boards, pos: [r3((st[0] + st[2]) / 2), 0, r3((inner[1] + st[3]) / 2)], yaw: 90, size: [r3(st[3] - inner[1]), F, r3(st[2] - st[0])], thickness: 0.25 },
    // the rails' faces reach just over the hole: set back from it, they leave a lip of floor that carries
    // whoever hugs the rail on the way down
    ...railing('signal-rail', [st[0] + 0.05, st[3] + WELL_LIP], [st[2] - 0.05, st[3] + WELL_LIP], F, LOOK.steel),
    ...railing('signal-rail-w', [st[0] - WELL_LIP, inner[1] + 0.05], [st[0] - WELL_LIP, st[3] + WELL_LIP], F, LOOK.steel),
    ...ided('signal-roof', union([grow(BOX, 0.5)], [], SIGNAL_TOP, r2(SIGNAL_TOP + 0.25), LOOK.roof)),
  ];
}
