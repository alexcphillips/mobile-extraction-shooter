// The ship's berth (HB-2, M4), from its plan (blackwater-ship-plan.mjs): the quay she lies at. Used by
// gen-blackwater.mjs; map meters, y 0 the quay's ground, as in blackwater-ship.mjs. It builds:
// - The concrete, the asphalt lane from the road round to the ramp, the waiting lanes' lines, the
//   crane's rails, and the edge: its curb, its bollards with her lines on them, and the timber
//   fendering that fills the gap to her side, so nobody drops between ship and quay.
// - The berth office, one floor, two rooms; the lashing store, a shed open to the crane.
// - The crane, the waiting trucks, the container rows (YARD on the plan). Nothing stands here
//   that isn't on the plan. The office's and store's outsides are blackwater-ship-exterior.mjs.
import { BERTH, CRANE, OFFICE, OFFICE_PLAN, RAMP, SHIP, YARD } from './blackwater-ship-plan.mjs';
import { berthOfficeInterior, containers } from './blackwater-ship-interior.mjs';
import { ided, PAVE, ways } from './blackwater-ship.mjs';
import { piece } from './blackwater-dorms-interior.mjs';
import { along, box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const C = { concrete: '#a09d93', lane: '#4d4f51', white: '#dcdcd3', curb: '#c79a2b', rail: '#5a5e60', iron: '#3a4044', rope: '#b9a57a', timber: '#6e5f4a', wall: '#c8c4b6', inside: '#bfc1ba', floor: '#8b8c88', roof: '#626b70', shed: '#5f7884', steel: '#4f585e' };
const T = 0.1, EDGE = 575.4, QUAY = 576;
export const FLOOR = 0.2, HIGH = 3.4;
export const STORE = YARD.find((t) => t.name === 'lashing store').rect;
const grow = ([a, b, c, d], by) => [a - by, b - by, c + by, d + by];
/** The site's edge on the land side; the lane from its west side, round the waiting lanes, to the ramp. */
const SITE = [506, 290, EDGE, 404];
const LANE = [[506, 290.6, 550, 298.6], [541.4, 298.6, 550, 330], [550, RAMP[1], RAMP[0] + 0.4, RAMP[3]]];

function ground() {
  const mark = (x0, z0, x1, z1, color = C.white) => drawn(x0, z0, x1, z1, PAVE, PAVE + 0.02, color);
  const gaps = [[RAMP[1] - 0.4, RAMP[3] + 0.4], [381.8, 384.2]], runs = [[290, gaps[0][0]], [gaps[0][1], gaps[1][0]], [gaps[1][1], 404]];
  const bollards = [304, 312, 334, 352, 390, 400];
  return [
    ...ided('berth-slab', union([SITE], [grow(OFFICE, T), ...LANE], 0, PAVE, C.concrete)), ...ided('berth-lane', union(LANE, [], 0, PAVE, C.lane)),
    ...ided('berth-line', Array.from({ length: 6 }, (_, q) => mark(509, 302.44 + q * 5, 540.5, 302.56 + q * 5))), ...ided('berth-stop', Array.from({ length: 5 }, (_, q) => mark(540.6, 303 + q * 5, 541, 307 + q * 5))),
    ...ided('berth-crane-rail', [555.5, 570.5].map((x) => mark(x - 0.08, 331, x + 0.08, 376, C.rail))),
    // the edge: a painted curb with ways through it for the ramp and the gangplank
    ...ided('berth-curb', runs.map(([a, b]) => box(EDGE, a, QUAY, b, 0, 0.3, C.curb))), ...ided('berth-sill', gaps.map(([a, b]) => box(EDGE, a, QUAY, b, 0, PAVE, C.concrete))),
    { id: 'berth-fendering', ...box(QUAY, SHIP[1] + 10, SHIP[0] - T, SHIP[3] + T, -5, -0.12, C.timber) },
    ...ided('berth-bollard', bollards.flatMap((z) => [{ type: 'cylinder', pos: [574.6, PAVE, z], radius: 0.22, height: 0.5, color: C.iron, sides: 8 }, { type: 'cylinder', pos: [574.6, PAVE + 0.5, z], radius: 0.32, height: 0.14, color: C.iron, sides: 8, collide: false }])),
    // her lines: two from the bow, one from the stern
    ...ided('berth-mooring', [[304, [581.2, 5.6, 311.6]], [312, [579.2, 5.6, 314.4]], [400, [578, 5.35, 395.6]]].map(([z, to]) => along([574.6, PAVE + 0.5, z], to, 0.09, 0.09, C.rope))),
  ];
}

export function officeBones() {
  const w = ways('berth-office', OFFICE_PLAN, FLOOR), [a, b, c, d] = OFFICE, seg = (axis, at, p, q) => ({ axis, c: at, a: p, b: q, yb: FLOOR, yt: HIGH });
  return [
    ...ided('berth-office-floor', union([grow(OFFICE, T)], [], 0, FLOOR, C.floor)),
    ...ided('berth-office-wall', roomWalls({ rooms: [{ r: OFFICE, yb: FLOOR, yt: HIGH }], segs: [seg('x', b, a, c), seg('x', d, a, c), seg('z', a, b, d), seg('z', c, b, d), seg('z', 546, b, d)], openings: w.openings, inside: C.inside, outside: C.wall })), ...w.doors,
    ...ided('berth-office-roof', union([grow(OFFICE, 0.35)], [], HIGH, HIGH + 0.3, C.roof)),
  ];
}

/** The lashing store: three sheet walls and a roof, open to the crane. */
function store() {
  const [a, b, c, d] = STORE, h = 3.3, w = 0.12;
  return [
    ...ided('berth-store', [box(a, d - w, c, d, PAVE, h, C.shed), box(a, b, a + w, d - w, PAVE, h, C.shed), box(c - w, b, c, d - w, PAVE, h, C.shed), box(a - 0.3, b - 0.4, c + 0.3, d + 0.3, h, h + 0.16, C.roof)]),
    ...ided('berth-store-post', [1, 2].map((k) => { const x = a + ((c - a) * k) / 3; return box(x - 0.08, b, x + 0.08, b + 0.16, PAVE, h, C.steel); })),
    ...[0, 1, 2, 3].map((k) => prefab('lashing-rack', r2(a + 1.5 + k * 2.83), r2(d - w - 0.34), { id: `berth-store-rack-${k + 1}`, yaw: 180 }, PAVE)),
  ];
}

/** Plan names to prefabs: [id, yaw]. */
const PIECES = { truck: ['container-truck', 90], trailer: ['freight-trailer', 90], 'truck, loading': ['container-truck', 0], 'truck, boarding': ['container-truck', 90], 'reach stacker': ['reach-stacker', 180], 'hatch covers': ['hatch-cover-stack', 0], 'water tank': ['tank-container', 0], 'box, going aboard': ['shipping-container-sealed', 0] };
function plant() {
  let row = 0;
  return YARD.flatMap(({ name, rect }, k) => {
    if (name === 'crane leg' || name === 'lashing store') return [];
    // a row's color runs with its line, the pair of boxes back to back alike
    if (name === 'container') return containers(`berth-yard-${k + 1}`, rect, PAVE, 1, Math.floor(row++ / 4), true);
    const [id, yaw] = PIECES[name];
    // a stack made of other prefabs has no footprint of its own to fit: its middle is its rect's
    const p = name === 'hatch covers' ? { id, x: (rect[0] + rect[2]) / 2, z: (rect[1] + rect[3]) / 2 } : piece(id, rect, BERTH, { yaw });
    return [prefab(p.id, r2(p.x), r2(p.z), { id: `berth-yard-${k + 1}-${id}`, ...(p.yaw && { yaw: p.yaw }) }, PAVE)];
  });
}

export function berth() {
  const [[x0, z0, x1, z1]] = CRANE;
  return [...ground(), ...officeBones(), ...berthOfficeInterior(FLOOR), ...store(), ...plant(), prefab('berth-crane', (x0 + x1) / 2, (z0 + z1) / 2, { id: 'berth-crane' }, PAVE)];
}
