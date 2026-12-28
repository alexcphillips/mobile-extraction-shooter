// The coast guard station's grounds (HB-2), from its plan (blackwater-coastguard-plan.mjs), used by
// gen-blackwater.mjs. y 0 is the buildings' floor, as in blackwater-coastguard.mjs. It builds:
// - The court, the asphalt lane from the main gate, the vehicle stand, the helipad and its markings.
// - The wall where no building is the wall, its piers at the main gate, the gates standing open.
// - The fuel yard with its curb and firewall, the radar mast, and everything parked or stored
//   (PLANT on the plan). Nothing here is placed that isn't on the plan.
import { BOTTOM, CG_RECTS, COURT } from './blackwater-coastguard.mjs';
import { CREW, GAPS, HANGAR, MAST, OPS, PAD, PLANT, YARD } from './blackwater-coastguard-plan.mjs';
import { piece } from './blackwater-dorms-interior.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { union } from './mapkit/rooms.mjs';
import { LIVERY } from './blackwater-coastguard-exterior.mjs';

const C = { court: '#a19e94', stand: '#8f8e88', lane: '#4d4f51', pad: '#777a79', white: '#e2e2da', wall: '#b9b6aa', cap: '#8e8c83', steel: '#59626a', bund: '#96938a' };
const HALF = 0.15, HIGH = 2.6; // the wall
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const [X0, Z0, X1, Z1] = YARD;
const gap = (side) => { const [, at, w] = GAPS.find((g) => g[0] === side); return [at - w / 2, at + w / 2]; };
const [MAIN, SOUTH, WEST] = [gap('e'), gap('s'), gap('w')];

function court() {
  const inner = [X0 + HALF, Z0 + HALF, X1 - HALF, Z1 - HALF];
  const stand = [108.5, Z0 + HALF, 129, 60], lane = [[122.5, 87, X1 - HALF, 93], [122.5, 60, 128.5, 87], [X1 - HALF, MAIN[0], X1 + 1.3, MAIN[1]]]; // out over the bluff road's end;
  const sills = [[SOUTH[0], Z1 - HALF, SOUTH[1], Z1 + HALF], [X0 - HALF, WEST[0], X0 + HALF, WEST[1]]];
  const slab = (rects, holes, color) => union(rects, holes, BOTTOM, COURT, color);
  const [px, pz, pr] = PAD, disc = (r, top, color, extra) => ({ type: 'cylinder', pos: [px, COURT, pz], radius: r, height: r2(top - COURT), color, sides: 32, collide: false, ...extra });
  const mark = (x0, z0, x1, z1) => drawn(x0, z0, x1, z1, 0.0, 0.03, C.white);
  return [
    ...ided('cg-court', slab([inner, ...sills], [...CG_RECTS, stand, ...lane], C.court)), ...ided('cg-stand', slab([stand], [], C.stand)), ...ided('cg-lane', slab(lane, [], C.lane)),
    { id: 'cg-pad-ring', ...disc(pr, -0.015, C.white) }, { id: 'cg-pad', ...disc(pr - 0.5, 0.01, C.pad) },
    ...ided('cg-pad-h', [mark(px - 2.6, pz - 3, px - 1.8, pz + 3), mark(px + 1.8, pz - 3, px + 2.6, pz + 3), mark(px - 1.8, pz - 0.4, px + 1.8, pz + 0.4)]),
    // the bays' lines
    ...ided('cg-bay', [109.9, 114.45, 118.95, 123.45, 127.95].map((x) => drawn(x - 0.06, 49, x + 0.06, 57.6, COURT, COURT + 0.02, C.white))),
    // a step outside the crew block's door over the bluff
    ...ided('cg-step', [box(CREW[2] + 0.1, 60.4, CREW[2] + 1.4, 62.6, BOTTOM, COURT, C.court)]),
  ];
}

/** The wall and its coping, run by run: [axis, line, from, to]. */
function wall() {
  const T = 0.1, P = 0.6;
  const runs = [
    ['x', Z0, X0 - HALF, OPS[0] - T], ['x', Z0, OPS[2] + T, CREW[0] - T],
    ['z', X0, Z0 + HALF, WEST[0]], ['z', X0, WEST[1], HANGAR[1] - T],
    ['x', Z1, HANGAR[2] + T, SOUTH[0]], ['x', Z1, SOUTH[1], X1 + HALF],
    ['z', X1, CREW[3] + T, MAIN[0] - P], ['z', X1, MAIN[1] + P, Z1 - HALF],
  ];
  const at = (axis, c, a, b, h, y0, y1, color, make = box) => (axis === 'x' ? make(a, c - h, b, c + h, y0, y1, color) : make(c - h, a, c + h, b, y0, y1, color));
  const pier = (z) => [box(X1 - 0.3, z, X1 + 0.3, z + P, BOTTOM, 3.1, C.wall), box(X1 - 0.38, z - 0.08, X1 + 0.38, z + P + 0.08, 3.1, 3.25, C.cap)];
  /** A gate's leaf: a steel frame of upright bars you see the wall through, solid to walk into. */
  const leaf = (axis, c, a, b, h) => {
    const n = Math.max(2, Math.round((b - a) / 0.32)), w = 0.07;
    return [
      { ...at(axis, c, a, b, 0.03, 0.05, h, C.steel), invisible: true },
      ...[[0.05, 0.17], [h - 0.1, h]].map(([y0, y1]) => at(axis, c, a, b, 0.05, y0, y1, C.steel, drawn)),
      ...[a, b - w].map((u) => at(axis, c, u, u + w, 0.045, 0.17, h - 0.1, C.steel, drawn)),
      ...Array.from({ length: n - 1 }, (_, k) => { const u = a + ((b - a) * (k + 1)) / n; return at(axis, c, u - 0.02, u + 0.02, 0.02, 0.17, h - 0.1, C.steel, drawn); }),
    ];
  };
  return [
    ...ided('cg-wall', runs.map(([axis, c, a, b]) => at(axis, c, a, b, HALF, BOTTOM, HIGH, C.wall))), ...ided('cg-coping', runs.map(([axis, c, a, b]) => at(axis, c, a, b, HALF + 0.06, HIGH, HIGH + 0.12, C.cap))),
    ...ided('cg-pier', [...pier(MAIN[0] - P), ...pier(MAIN[1])]),
    // piers up its outside, and the station's name beside the main gate
    ...ided('cg-wall-rib', runs.flatMap(([axis, c, a, b]) => { const n = Math.max(1, Math.round((b - a) / 3.2)), s = c === X0 || c === Z0 ? -1 : 1, [p, q] = s < 0 ? [c - HALF - 0.06, c - HALF] : [c + HALF, c + HALF + 0.06]; return Array.from({ length: n - 1 }, (_, k) => { const u = a + ((k + 1) * (b - a)) / n; return axis === 'x' ? drawn(u - 0.18, p, u + 0.18, q, -0.14, HIGH, C.cap) : drawn(p, u - 0.18, q, u + 0.18, -0.14, HIGH, C.cap); }); })),
    { id: 'cg-name-board', ...drawn(X1 + HALF, 77.7, X1 + HALF + 0.09, 84.3, 0.95, 2.05, LIVERY.navy) }, ...ided('cg-name', paint('COAST GUARD', { at: [X1 + HALF + 0.09, 1.18, 81], out: [1, 0], cell: 0.13, color: LIVERY.white, off: 0 })),
    // the gates, open: the main one slid along the wall inside, the foot gates folded against it outside
    ...ided('cg-gate', [...leaf('z', X1 - 0.42, MAIN[0] - P - 7.1, MAIN[0] - P, 2.4), ...leaf('x', Z1 + 0.25, SOUTH[1] + 0.05, SOUTH[1] + 2, 2.2), ...leaf('z', X0 - 0.25, WEST[0] - 2, WEST[0] - 0.05, 2.2)]),
  ];
}

const VAN = { paint: '#c4512f', stripe: '#dcdedb', box: '#dcdedb' };
/** Plan names to prefabs: [id, yaw, extra]. */
const PIECES = {
  helicopter: ['rescue-helicopter', 90], 'fuel tank': ['oil-tank-horizontal'], pump: ['pump-set', 180], 'fuel truck': ['fuel-truck', 0], 'rescue truck': ['box-van-closed', 0, { colors: VAN }], pickup: ['car-pickup', 0], 'boat on its trailer': ['boat-on-trailer', 0],
  'fire tender': ['fire-tender', 90], generator: ['bunker-generator', 180], 'stores container': ['shipping-container-sealed', 90], 'rescue truck, leaving': ['box-van', 90, { colors: VAN }], 'guard booth': ['guard-booth', 90], sandbags: ['sandbag-wall'],
};
/** A concrete wall standing on its own: coping, a buttress every few meters on both faces, the station's orange along its foot. */
function freeWall([x0, z0, x1, z1], id) {
  const long = x1 - x0 > z1 - z0, [a, b] = long ? [x0, x1] : [z0, z1], n = Math.max(1, Math.round((b - a) / 3.6)), w = 0.35;
  const at = (p, q, out, y0, y1, color, make = box) => (long ? make(p, z0 - out, q, z1 + out, y0, y1, color) : make(x0 - out, p, x1 + out, q, y0, y1, color));
  return [
    { id, ...at(a, b, 0, BOTTOM, HIGH, C.wall) }, { id: `${id}-cap`, ...at(a, b, 0.06, HIGH, HIGH + 0.12, C.cap) },
    ...ided(`${id}-buttress`, Array.from({ length: n + 1 }, (_, i) => { const u = a + ((b - a - w) * i) / n; return at(r2(u), r2(u + w), 0.2, BOTTOM, 1.5, C.cap); })),
    { id: `${id}-band`, ...at(a, b, 0.02, 1.7, 1.95, LIVERY.orange, drawn) },
  ];
}
function plant() {
  return PLANT.flatMap(({ name, rect }, k) => {
    if (name === 'firewall') return [...ided('cg-fuel-name', paint('JET FUEL', { at: [rect[2], 1.3, 67.6], out: [1, 0], cell: 0.13, color: LIVERY.orange, off: 0 })), { id: 'cg-firewall', ...box(rect[0], OPS[3] + 0.1, rect[2], rect[3], COURT, HIGH, C.wall) }];
    if (/ wall$/.test(name)) return freeWall(rect, `cg-${name.replace(' ', '-')}-${k + 1}`);
    const [id, yaw, extra] = PIECES[name], p = piece(id, rect, YARD, yaw == null ? {} : { yaw });
    return [prefab(p.id, p.x, p.z, { id: `cg-yard-${k + 1}-${id}`, ...(p.yaw && { yaw: p.yaw }), ...extra }, id === 'rescue-helicopter' ? 0.01 : COURT)];
  });
}

export function coastguardGrounds() {
  const [a, b, c, d] = [76.3, 62.9, 83.9, 69.6], w = 0.2, top = 0.3; // the curb round the tanks
  return [
    ...court(), ...wall(), ...plant(),
    ...ided('cg-bund', [box(a, b, c, b + w, COURT, top, C.bund), box(a, d - w, c, d, COURT, top, C.bund), box(a, b + w, a + w, d - w, COURT, top, C.bund), box(c - w, b + w, c, d - w, COURT, top, C.bund)]),
    prefab('radar-mast', (MAST[0] + MAST[2]) / 2, (MAST[1] + MAST[3]) / 2, { id: 'cg-radar-mast' }, COURT),
    ...[[65.2, 74.8, 135], [99.2, 63.2, 45], [131.6, 49.4, -45], [144.8, 94.8, -135]].map(([x, z, yaw], k) => prefab('flood-light', x, z, { id: `cg-flood-${k + 1}`, yaw }, COURT)),
  ];
}
