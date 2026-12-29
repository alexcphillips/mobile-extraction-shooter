// The next port map's container depot (HB-2, M7), built from its plan (blackwater-depot-plan.mjs): the
// bones only, the warehouse and the gate office. Used by gen-blackwater.mjs. It builds:
// - The warehouse on its plinth, drawn with y 0 the hall's floor, DOCK over the ground: the outside
//   walls and the wall between the two halls to the roof, the offices' two floors at the north end.
// - The docks on both sides: an open one, a shut one, or a trailer backed up to it (dock-trailer's
//   rear is open to the hall; box-trailer stands at a shut door).
// - The U stair, the gallery and catwalk over the sorting hall, and the catwalk's own stair.
// - The steps up to the doors, the ramp at the south, the high-value cage's mesh.
// - The gate office, one room at the shelf road, drawn with y 0 the ground.
// The furniture is blackwater-depot-interior.mjs. Its loot is blackwater-depot-loot.mjs.
import { DOCK, DOCKS, FLOOR, FLOORS, GATE, GATE_WAYS, HALL, RELEASE } from './blackwater-depot-plan.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { FLOOR_TOP, roomWalls, union } from './mapkit/rooms.mjs';

const CEIL = 3.95; // the ground floor's ceiling under the offices
export const TOP = FLOOR + CEIL; // the roof's underside, over offices and halls alike
const T = 0.1; // half a wall
/** The site's paving over the ground, so what stands on it is this much nearer the hall's floor. */
const PAVE = 0.12;
export const GATE_FLOOR = r2(PAVE + 0.02); // the gate office's floor, from the ground
const YARD = r2(PAVE - DOCK); // the paving, from the hall's floor
export const LOOK = {
  inside: '#b9bbb6',
  outside: '#a3a9a8',
  floor: '#8b8c88',
  plinth: '#7f807c',
  roof: '#6d7172',
  steel: '#4f565b',
  deck: '#6a7074',
  door: '#5d6a70',
  shutter: '#8f979a',
  glass: '#c2cdc8',
};

const grow = ([a, b, c, d], by) => [a - by, b - by, c + by, d + by];
/** The outlines the site's paving stops at. */
export const DEPOT_RECTS = [grow(HALL, T), grow(GATE, T)];
const [X0, Z0, X1, Z1] = HALL;
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const seg = (axis, c, a, b, yb, yt) => ({ axis, c, a, b, yb, yt });

/** The walls: [axis, line, from, to] at each height. */
const WALLS = [
  ...[['x', Z0, X0, X1], ['x', Z1, X0, X1], ['z', X0, Z0, Z1], ['z', X1, Z0, Z1], // outside
    ['x', 236, X0, X1], ['x', 256, X0, 160], ['z', 160, 256, Z1], // between the halls, round returns
  ].map((w) => seg(...w, 0, TOP)),
  ...[['x', 216, X0, X1], ['x', 211, X0, 155], ['z', 155, Z0, 216], ['z', 162.5, Z0, 216], ['z', 170, Z0, 216]].map((w) => seg(...w, 0, CEIL)),
  ...[['x', 211, X0, 155], ['z', 155, Z0, 213.5], ['x', 213.5, 155, X1], ['z', 165.5, Z0, 213.5]].map((w) => seg(...w, FLOOR, TOP)),
];

/** Windows in the outside walls: [axis, line, middle, width, sill, height]. High ones light the halls. */
const OUTSIDE = [
  ['x', Z0, 159.3, 2.8, 0.9, 1.4], // the drivers' waiting room
  ['x', Z0, 162.6, 2.4, FLOOR + 0.9, 1.6], ['x', Z0, 170.4, 4, FLOOR + 0.9, 1.6], // the offices upstairs
  ...[X0, X1].flatMap((x) => [['z', x, 225.5, 5, 5.6, 1.4], ['z', x, 239.3, 3.6, 5.6, 1.4], ['z', x, 253, 3.6, 5.6, 1.4]]),
];

/** The plan's doors and openings, the docks and the glass, and the doors' leaves. */
function ways() {
  const openings = [];
  const doors = [];
  FLOORS.forEach((f, k) => {
    const y = k * FLOOR;
    for (const d of f.doors) {
      const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
      const o = { axis: d.axis, c, at, w: d.w, y };
      if (d.style === 'gate' || (c === 256 && at === 162.5)) continue; // the cage's own, and the open way to the ramp
      if (d.style === 'open') openings.push({ ...o, h: c === 211 ? CEIL : d.w < 2 ? 2.3 : c >= 236 || d.axis === 'z' ? 3.6 : 2.9 });
      else if (d.style === 'hatch') openings.push({ ...o, y: 1, h: 1.2 });
      else if (d.w > 3) openings.push({ ...o, h: 3.4 }); // the ramp's shutter, rolled up
      else {
        const h = d.style === 'outside' ? 2.3 : 2.1;
        openings.push({ ...o, h });
        doors.push({ type: 'door', pos: d.axis === 'x' ? [at, y, c] : [c, y, at], ...(d.axis === 'z' && { yaw: 90 }), size: [r2(d.w - 0.04), r2(h - 0.02)], color: d.style === 'outside' ? LOOK.steel : LOOK.door });
      }
    }
    for (const r of f.rooms) for (const [a, c, b] of r.windows ?? []) openings.push({ axis: 'x', c, at: (a + b) / 2, w: b - a, y: r2(y + 0.9), h: 1.6, glass: LOOK.glass });
  });
  for (const [c, at] of DOCKS) openings.push({ axis: 'z', c, at, w: 3, y: 0, h: 3.2 });
  for (const [axis, c, at, w, y, h] of OUTSIDE) openings.push({ axis, c, at, w, y: r2(y), h, glass: LOOK.glass });
  return { openings, doors: ided('depot-door', doors) };
}

/** A dock's roller shutter, seen from both sides: slats, the rubber along its foot, the guides and the roll's housing. */
function dockShutter(x, z, out, bare) {
  const n = [], [slat, guide, housing, rubber, warn] = ['#747d81', '#5f676b', '#6d767a', '#2b2e30', '#c9a63f'];
  for (const s of [-out, out]) {
    const at = (a, b, z0, z1, y0, y1, color) => n.push(drawn(Math.min(x + s * a, x + s * b), z0, Math.max(x + s * a, x + s * b), z1, y0, y1, color));
    for (let y = 0.34; y < 3.1; y += 0.24) at(0.05, 0.07, z - 1.4, z + 1.4, y, y + 0.05, slat);
    at(0.05, 0.085, z - 1.4, z + 1.4, 0.01, 0.14, rubber); at(0.05, 0.08, z - 1.4, z + 1.4, 0.14, 0.24, warn);
    for (const g of [-1.5, 1.4]) at(0.05, 0.095, z + g, z + g + 0.1, 0.01, 3.19, guide);
    if (s === out && !bare) continue; // a trailer's rear is against it
    at(T, T + 0.32, z - 1.65, z + 1.65, 3.12, 3.56, housing); at(T, T + 0.34, z - 1.72, z - 1.65, 3.08, 3.6, guide); at(T, T + 0.34, z + 1.65, z + 1.72, 3.08, 3.6, guide);
    for (const g of [-1.62, 1.5]) at(T, T + 0.05, z + g, z + g + 0.12, 0.01, 3.12, warn);
  }
  return n;
}

/** What stands at each dock: a shut door, a trailer. */
function docks() {
  return DOCKS.flatMap(([x, z, what], k) => {
    const out = x === X0 ? -1 : 1;
    const id = `depot-dock-${k + 1}`;
    const n = [];
    if (what === 'trailer' || what === 'shut') n.push({ id: `${id}-door`, ...box(x - 0.05, z - 1.5, x + 0.05, z + 1.5, 0, 3.2, LOOK.shutter) }, ...ided(`${id}-shutter`, dockShutter(x, z, out, what === 'shut')));
    if (what !== 'open' && what !== 'shut') // its rear to the wall
      n.push(prefab(what === 'load' ? 'dock-trailer' : 'box-trailer', r2(x + out * (T + 6.95)), z, { id: `${id}-trailer`, yaw: out * 90 }, YARD));
    return n;
  });
}

/** The U stair in the north-west corner: up its east lane from the staff entrance, a half landing, back up the west. */
function uStair() {
  const [a, b, c, d] = grow(FLOORS[0].rooms[0].rect, -T);
  const [mid, land, half] = [r3((a + c) / 2), r3(b + 1.4), r2(FLOOR / 2)];
  const flight = (id, l, r, y, yaw) => ({ type: 'stairs', id: `depot-stair-u-${id}`, color: LOOK.inside, pos: [r3((l + r) / 2), y, r3((land + d) / 2)], ...(yaw && { yaw }), size: [r3(r - l), half, r3(d - land)] });
  return {
    hole: [a, b, c, d],
    nodes: [
      flight('up', mid + T, c, 0, 180), flight('back', a, mid - T, half, 0),
      { id: 'depot-stair-u-landing', ...box(a, b, c, land, 0, half, LOOK.floor) },
      { id: 'depot-stair-u-under', ...box(a, land, mid - T, d, 0, half, LOOK.inside) },
      { id: 'depot-stair-u-divider', ...box(mid - T, land, mid + T, d, 0, FLOOR + 1.05, LOOK.inside) },
    ],
  };
}

/** The gallery's rail, the catwalk down the east wall and along the wall between the halls, and its stair. */
function catwalk() {
  const [x, z, foot, head] = [173.5, 233.7, 159, 166];
  const [e, s] = [X1 - T, 236 - T];
  const rail = (id, a, b, y = FLOOR, y1) => railing(`depot-rail-${id}`, a, b, y, LOOK.steel, y1);
  return [
    ...ided('depot-catwalk', union([[x, 216 + T, e, s], [head, z, x, s]], [], FLOOR - 0.15, FLOOR, LOOK.deck)),
    { type: 'stairs', id: 'depot-stair-catwalk', color: LOOK.deck, pos: [r3((foot + head) / 2), 0, r3((z + s) / 2)], yaw: 90, size: [r3(s - z), FLOOR, head - foot], thickness: 0.25 },
    ...rail('gallery', [X0 + T + WELL_LIP, 216 + T - WELL_LIP], [x, 216 + T - WELL_LIP]),
    ...rail('walk', [x + WELL_LIP, 217], [x + WELL_LIP, z - 0.1]),
    ...rail('landing', [head + 0.1, z + WELL_LIP], [x + WELL_LIP, z + WELL_LIP]),
    ...rail('stair', [foot + 0.1, z + WELL_LIP], [head - 0.1, z + WELL_LIP], 0.06, FLOOR - 0.06),
    // posts under it, clear of the docks
    ...[[x + 0.1, 223.5], [x + 0.1, 229], [x + 0.1, z + 0.1], [head + 0.3, z + 0.1]].map(([a, c], k) => ({ id: `depot-catwalk-post-${k + 1}`, ...box(a - 0.09, c - 0.09, a + 0.09, c + 0.09, 0, FLOOR - 0.15, LOOK.steel) })),
  ];
}

/** Steps up to a door from the yard: a landing against the wall, a flight down off it, rails both sides. */
function steps(id, axis, line, at, out) {
  const [hw, deep, run] = [0.95, 1.5, 1.8];
  const face = line + out * T, edge = r2(face + out * deep), end = r2(edge + out * run);
  const rect = (p, q) => (axis === 'z' ? [Math.min(p, q), at - hw, Math.max(p, q), at + hw] : [at - hw, Math.min(p, q), at + hw, Math.max(p, q)]);
  const c = r3((edge + end) / 2);
  const side = (s) => (axis === 'z' ? [[face + out * 0.1, at + s * (hw - 0.05)], [edge, at + s * (hw - 0.05)]] : [[at + s * (hw - 0.05), face + out * 0.1], [at + s * (hw - 0.05), edge]]);
  return [
    { id: `${id}-landing`, ...box(...rect(face, edge), YARD, 0, LOOK.plinth) },
    // rising toward the wall
    { type: 'stairs', id: `${id}-flight`, color: LOOK.plinth, pos: axis === 'z' ? [c, YARD, at] : [at, YARD, c], yaw: axis === 'z' ? -out * 90 : out > 0 ? 180 : 0, size: [hw * 2, -YARD, run] },
    ...[-1, 1].flatMap((s) => railing(`${id}-rail-${s < 0 ? 'a' : 'b'}`, ...side(s), 0, LOOK.steel)),
  ];
}

/** The high-value cage's mesh, a panel a meter, with its two gateways. */
function cage() {
  const gates = FLOORS[0].doors.filter((d) => d.style === 'gate');
  const n = [];
  const run = (axis, line, a, b) => {
    const g = gates.find((d) => d.axis === axis);
    const at = axis === 'x' ? g.x : g.z;
    const spans = [[a, at - g.w / 2], [at + g.w / 2, b]];
    for (const [p, q] of spans) {
      const k = Math.floor(q - p + 1e-6);
      // whole panels out from the gateway; a solid post closes what's left at the wall
      const from = q === b ? p : q - k;
      for (let i = 0; i < k; i++) {
        const m = r2(from + i + 0.5);
        n.push(prefab('cage-panel', axis === 'x' ? m : line, axis === 'x' ? line : m, { id: `depot-cage-${axis}-${n.length + 1}`, ...(axis === 'z' && { yaw: 90 }) }));
      }
      const rest = q === b ? [p + k, q] : [p, q - k];
      if (rest[1] - rest[0] > 0.02) n.push({ id: `depot-cage-post-${n.length + 1}`, ...box(...(axis === 'x' ? [rest[0], line - 0.03, rest[1], line + 0.03] : [line - 0.03, rest[0], line + 0.03, rest[1]]), 0, 2.9, LOOK.steel) });
    }
    // the gateway's head
    // the gate: shut until the release in sort control lifts it, a lamp by its head telling which
    const out = axis === 'x' ? [0, -1] : [-1, 0], face = line - 0.03;
    n.push({ type: 'door', id: `depot-cage-gate-${axis}`, name: 'Cage gate', pos: axis === 'x' ? [at, FLOOR_TOP, line] : [line, FLOOR_TOP, at], yaw: axis === 'x' ? 180 : -90, size: [g.w, 2.38], thickness: 0.06, color: LOOK.steel, look: g.w > 1.6 ? 'cage-gate' : 'cage-gate-narrow', rollUp: true, lamp: { pos: [0, 2.86, 0], size: [0.26, 0.12, 0.08] } });
    n.push(...['RELEASE', 'SORT CONTROL'].flatMap((t, k) => paint(t, { at: axis === 'x' ? [at, 2.67 - k * 0.2, face] : [face, 2.67 - k * 0.2, at], out, cell: 0.024, color: '#d8d3c2', off: 0, depth: 0.008, fine: true }).map((q, i) => ({ id: `depot-cage-word-${axis}-${k + 1}-${i + 1}`, ...q }))));
    n.push({ id: `depot-cage-head-${axis}`, ...box(...(axis === 'x' ? [at - g.w / 2, line - 0.03, at + g.w / 2, line + 0.03] : [line - 0.03, at - g.w / 2, line + 0.03, at + g.w / 2]), 2.4, 2.9, LOOK.steel) });
  };
  run('x', 256, 165.03, X1 - T);
  run('z', 165, 256 - 0.03, Z1 - T);
  return n;
}

/** The cage's release: one press lifts both gates for the raid, with a short clack at the gates, never an alarm over the map (the user's call). */
const release = () => [
  prefab('gate-release', RELEASE[0], RELEASE[1], { id: 'depot-cage-release', yaw: 180, switch: { name: 'Cage gates', useTime: 2, rows: [{ opens: 'depot-cage-gate-x', openNoise: 'gate-release' }, { opens: 'depot-cage-gate-z' }] } }, FLOOR + 1.1),
];

/** The warehouse's bones, y 0 the hall's floor. */
export function depotBones() {
  const { openings, doors } = ways();
  const stair = uStair();
  const inner = [X0 + T, Z0 + T, X1 - T, 216 + T];
  return [
    ...ided('depot-plinth', union([grow(HALL, T)], [], -DOCK, 0, LOOK.plinth)),
    ...roomWalls({ rooms: [{ r: HALL, yb: 0, yt: TOP }], segs: WALLS, openings, inside: LOOK.inside, outside: LOOK.outside, floor: LOOK.floor }),
    ...doors, ...docks(), ...stair.nodes, ...catwalk(), ...cage(), ...release(),
    ...ided('depot-office-floor', union([inner], [stair.hole], CEIL, FLOOR, LOOK.floor)),
    ...ided('depot-roof', union([grow(HALL, 0.3)], [], TOP, TOP + 0.3, LOOK.roof)),
    ...steps('depot-steps-staff', 'z', X0, 213.5, -1), ...steps('depot-steps-returns', 'z', X0, 261, -1), ...steps('depot-steps-dispatch', 'x', Z0, 166.2, -1),
    { type: 'ramp', id: 'depot-ramp', color: LOOK.plinth, pos: [162.5, YARD, r3((Z1 + T + 274) / 2)], yaw: 180, size: [3.4, -YARD, r3(274 - Z1 - T)] },
  ];
}

/** The gate office: one room, y 0 the ground. */
export function depotGate() {
  const top = 3;
  const door = ([axis, c, at, w]) => ({ axis, c, at, w, y: 0, h: 2.3 });
  return [
    ...roomWalls({
      rooms: [{ r: GATE, yb: 0, yt: top }], inside: LOOK.inside, outside: LOOK.outside, floor: LOOK.floor, floorTop: GATE_FLOOR,
      openings: [...GATE_WAYS.doors.map(door), ...GATE_WAYS.windows.map(([axis, c, at, w]) => ({ axis, c, at, w, y: 0.95, h: 1.4, glass: LOOK.glass }))],
    }),
    ...ided('depot-gate-door', GATE_WAYS.doors.map(([axis, c, at, w]) => ({ type: 'door', pos: axis === 'x' ? [at, 0, c] : [c, 0, at], ...(axis === 'z' && { yaw: 90 }), size: [r2(w - 0.04), 2.28], color: LOOK.steel }))),
    ...ided('depot-gate-roof', union([grow(GATE, 0.4)], [], top, top + 0.25, LOOK.roof)),
  ];
}
