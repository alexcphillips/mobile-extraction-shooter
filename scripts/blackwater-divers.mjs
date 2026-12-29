// Blackwater's divers' workshop (HB-2), built from its plan (blackwater-middle-plan.mjs, `divers`), used by
// gen-blackwater.mjs in map meters, heights too: the biggest house of the harbor row, where salvage comes
// in off the quay by the cart door and divers go out by the chamber bay. A tall whitewashed shop
// under a slate gable to the road, navy trim, the diver's flag in the gable; behind it a low lean-to
// for the compressors and the suits. Its yard is the buoys stood close for paint, which the back lane
// bends round. No window at eye height: the light comes in high. Its loot is blackwater-loot.mjs.
import { BUILDINGS, PIECES, outline } from './blackwater-middle-plan.mjs';
import { planFurniture, planHouse, splitShared } from './blackwater-plan-house.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { along, box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';

const PLAN = BUILDINGS.find((b) => b.id === 'divers'), T = 0.1;
/** The ground, the floor over it, the tall shop's walls, the lean-to's. */
const GROUND = 2, FLOOR = 2.12, LOW = 3.8, TOP = r2(FLOOR + PLAN.h), EAVE = r2(FLOOR + LOW), PITCH = 27;
const C = { wash: '#cbc8bb', base: '#5b666e', navy: '#2f4a63', trim: '#3f5a70', slate: '#5f6c75', ridge: '#4c5861', door: '#2f4a63', floor: '#7b7d7a', inside: '#b9b7a8', lining: '#bbb9ab', ceiling: '#8f9188', glass: '#c2d0d2', step: '#a5a196', steel: '#59626a', dark: '#2c3236', white: '#e0ddd0', yellow: '#b8923a' };
const RECT = outline(PLAN), [X0, Z0, X1, Z1] = RECT;
const isLow = (r) => r.name === 'Compressor room' || r.name === 'Suit store';
/** Where the tall shop starts: the wall it shares with the lean-to. */
const MID = PLAN.rooms.find((r) => !isLow(r)).rect[0], CROSS = PLAN.rooms.find((r) => r.name === 'Workshop').rect[3];
const HALL = [MID, Z0, X1, Z1], LEAN = [X0, Z0, MID, Z1], ZC = (Z0 + Z1) / 2;
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

/** Windows over head height, for light and not for looking: down both long walls, and one to each low room. */
const HIGH = [
  ...[327.9, 332, 336.1].map((at) => ({ axis: 'x', c: Z0, at, w: 2.2, y: 3.6, h: 1.4 })),
  ...[328, 332].map((at) => ({ axis: 'x', c: Z1, at, w: 2.2, y: 3.6, h: 1.4 })),
  { axis: 'x', c: Z0, at: 321, w: 2, y: 2.4, h: 0.8 }, { axis: 'x', c: Z1, at: 321, w: 2, y: 2.4, h: 0.8 },
];

function outside(house) {
  const D = dresser({ id: 'divers', nodes: house.nodes, rooms: house.rooms, colors: [C.lining] });
  for (const f of D.faces) {
    const foot = f.yb < FLOOR + 0.1;
    D.cover(f, foot ? FLOOR + 0.7 : f.yb, f.yt, 0.02, C.wash, 'wash');
    if (foot) D.cover(f, FLOOR, FLOOR + 0.7, 0.06, C.base, 'base');
    D.skin(f, f.a, f.b, f.yt - 0.28, f.yt, 0.07, C.navy, 'band');
    if (foot && !f.alongZ) D.ribs(f, FLOOR + 0.7, f.yt - 0.28, { step: 4.1, w: 0.45, p: 0.12, color: C.wash, clear: 0.2 });
    D.trims(f, { color: C.trim, w: 0.12, p: 0.08 });
    D.bars(f, { color: C.trim, pane: 0.75, cross: true });
  }
  D.corners(cornersOf(HALL).filter(([x]) => x === X1), FLOOR + 0.7, TOP - 0.28, C.navy, 'hall-corner');
  D.corners(cornersOf(LEAN).filter(([x]) => x === X0), FLOOR + 0.7, EAVE - 0.28, C.navy, 'lean-corner');
  const front = D.face('+x', FLOOR + 1, X1), cart = front.ops.find((o) => o.w > 3);
  D.shutter(front, cart, { box: C.steel, curtain: C.trim, drop: 0.7, h: 0.4 });
  D.sign(front, 'DIVERS', ZC, FLOOR + 4.05, 0.26, { board: C.navy, color: C.white, p: 0.1 });
  D.sign(D.face('-x', FLOOR + 1, X0), 'DIVERS', 326.6, FLOOR + 1.9, 0.2, { board: C.navy, color: C.white, p: 0.1 });
  return D.out;
}

function roofs() {
  const [a, b, c, d] = [MID - T, Z0 - T, X1 + T, Z1 + T], eave = r2(TOP + 0.2);
  const { nodes, ridge } = buildingKit({ C: {} }).roof('divers-roof', a, c, b, d, eave, PITCH, { roof: C.slate, gable: C.wash });
  const lx = (a + c) / 2, n = [...nodes, { id: 'divers-ridge', ...drawn(a - 0.32, ZC - 0.15, c + 0.32, ZC + 0.15, ridge - 0.02, ridge + 0.13, C.ridge) }];
  // a lantern on the ridge: glass down its sides, a flat cap (drawn: nothing gets up there)
  n.push({ id: 'divers-lantern', ...drawn(lx - 3.6, ZC - 0.9, lx + 3.6, ZC + 0.9, ridge - 0.6, ridge + 0.75, C.trim) }, { id: 'divers-lantern-cap', ...drawn(lx - 3.8, ZC - 1.1, lx + 3.8, ZC + 1.1, ridge + 0.75, ridge + 0.9, C.ridge) });
  n.push(...ided('divers-lantern-glass', [-1, 1].flatMap((s) => [0, 1, 2, 3].map((k) => { const x = lx - 3.4 + k * 1.75, z = ZC + s * 0.9; return drawn(x, Math.min(z, z + s * 0.03), x + 1.55, Math.max(z, z + s * 0.03), ridge + 0.2, ridge + 0.65, C.glass); }))));
  // the diver's flag in the gable: white by the hoist, blue with a swallow tail
  const y = r2(eave + 0.6), x = c + 0.0, z = ZC + 1.05, flag = (z0, z1, y0, y1, color) => drawn(x, z0, x + 0.06, z1, y0, y1, color);
  n.push(...ided('divers-flag', [flag(z - 0.85, z, y, y + 1.4, C.white), flag(z - 1.7, z - 0.85, y, y + 1.4, '#2f5f9a'), flag(z - 2.1, z - 1.7, y + 0.95, y + 1.4, '#2f5f9a'), flag(z - 2.1, z - 1.7, y, y + 0.45, '#2f5f9a')]));
  // the shop's back wall where it stands over the lean-to: the wall itself is pale inside paint
  n.push({ id: 'divers-back', ...drawn(MID - T - 0.06, b, MID - T, d, r2(EAVE + 0.12), TOP - 0.28, C.wash) }, { id: 'divers-back-band', ...drawn(MID - T - 0.1, b - 0.07, MID - T, d + 0.07, TOP - 0.28, TOP, C.navy) });
  // the lean-to: a solid wedge up to the shop's wall, slates on its slope
  const y0 = r2(EAVE + 0.12), rise = 1.35, w = MID - T - 0.11 - (X0 - T), hx = X0 - T + w / 2;
  n.push({ id: 'divers-lean', type: 'hull', pos: [r3(hx), y0, r3(ZC)], color: C.wash, points: [[-w / 2, 0, b - ZC], [w / 2, 0, b - ZC], [w / 2, 0, d - ZC], [-w / 2, 0, d - ZC], [w / 2, rise, b - ZC], [w / 2, rise, d - ZC]].map((p) => p.map(r3)) });
  const s = rise / w, low = X0 - T - 0.2;
  n.push(along([low, r2(y0 + 0.09 - 0.2 * s), ZC], [r2(X0 - T + w), r2(y0 + 0.09 + rise), ZC], r2(d - b + 0.5), 0.15, C.slate, { id: 'divers-lean-roof', collide: true }));
  return n;
}

/** Overhead in the shop: roof beams, and the hoist's rail with its hook over the propeller. */
function overhead() {
  const prop = PLAN.rooms.flatMap((r) => r.things).find((t) => t.name === 'salvaged propeller').rect, x = (prop[0] + prop[2]) / 2, z = (prop[1] + prop[3]) / 2;
  return ided('divers-over', [
    ...[328.8, 335.4].map((q) => drawn(q - 0.12, Z0 + T, q + 0.12, CROSS - T, TOP - 0.36, TOP, C.steel)),
    drawn(MID + T, z - 0.09, X1 - T, z + 0.09, TOP - 0.58, TOP - 0.36, C.yellow),
    drawn(x - 0.3, z - 0.2, x + 0.3, z + 0.2, TOP - 0.94, TOP - 0.58, C.dark),
    drawn(x - 0.03, z - 0.03, x + 0.03, z + 0.03, FLOOR + 3.1, TOP - 0.94, C.dark),
    drawn(x - 0.12, z - 0.06, x + 0.12, z + 0.06, FLOOR + 2.8, FLOOR + 3.1, C.yellow),
  ]);
}

const KIT = { 'salvaged propeller': 'ship-propeller', workbench: 'ship-workbench', 'salvage racks': 'ship-spares-rack', 'decompression chamber': 'dive-chamber', compressor: 'dive-compressor', 'bottle racks': 'dive-bottle-rack', 'suit rack': 'ship-suit-rack', 'changing bench': 'ship-bench' };

/** Behind: the compressors' intake and exhaust on the wall, which ends the line down its face, and the buoys. */
function yard() {
  const x = X0 - T, z = 319.2;
  return [
    { id: 'divers-intake', ...box(x - 1, z, x, z + 1.5, GROUND, GROUND + 2.1, C.steel) },
    ...ided('divers-intake-slat', [0, 1, 2, 3, 4].map((k) => drawn(x - 1.04, z + 0.15, x - 1, z + 1.35, GROUND + 0.7 + k * 0.25, GROUND + 0.82 + k * 0.25, C.dark))),
    { id: 'divers-exhaust', ...box(x - 0.65, z + 0.6, x - 0.35, z + 0.9, GROUND + 2.1, EAVE + 2.6, C.steel) },
    { id: 'divers-exhaust-cap', ...drawn(x - 0.72, z + 0.53, x - 0.28, z + 0.97, EAVE + 2.6, EAVE + 2.72, C.dark) },
    ...PIECES.filter((t) => t.name === 'buoy').map(({ rect: [a, b, c, d] }, k) => prefab('mooring-buoy', r2((a + c) / 2), r2((b + d) / 2), { id: `divers-buoy-${k + 1}` }, GROUND)),
  ];
}

const HOUSE = { plan: PLAN, id: 'divers', ground: GROUND, floor: FLOOR, colors: C, high: HIGH, heights: Object.fromEntries(PLAN.rooms.filter(isLow).map((r) => [r.name, LOW])) };
export const DIVERS_RECTS = PLAN.rooms.map(({ rect: [a, b, c, d] }) => [a - T, b - T, c + T, d + T]);
export function diversWorkshop() {
  const house = planHouse(HOUSE);
  return [...splitShared(house), ...planFurniture({ plan: PLAN, id: 'divers', floor: FLOOR, kit: KIT }), ...outside(house), ...roofs(), ...overhead(), ...yard()];
}
