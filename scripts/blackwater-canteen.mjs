// Blackwater's dockers' canteen (HB-2), built from its plan (blackwater-middle-plan.mjs, `canteen`), used by
// gen-blackwater.mjs in map meters, heights too: the north end of the harbor row, where the dock's shifts
// eat. The dining room is a tall square hall under a pyramid roof with a louvered vent on top; the
// kitchen and its dry store are a lower flat-roofed wing behind, with the ranges' flue. Dusty pink
// render over a dark tiled foot. Deliveries come in by the dry store, off the back lane, where the
// greengrocer's van stands: the lane's first bend. Its loot is blackwater-loot.mjs.
import { hip } from './blackwater-lock.mjs';
import { BUILDINGS, PIECES } from './blackwater-middle-plan.mjs';
import { planFurniture, planHouse, splitShared } from './blackwater-plan-house.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';

const PLAN = BUILDINGS.find((b) => b.id === 'canteen'), T = 0.1;
/** The ground, the floor over it, the hall's height (the plan's is the wing's), each one's walls' top. */
const GROUND = 2, FLOOR = 2.12, TALL = 4.6, TOP = r2(FLOOR + TALL), LOW = r2(FLOOR + PLAN.h);
const C = { render: '#b39786', tile: '#54393a', cream: '#d9d1bb', door: '#3f5b4c', floor: '#8b8376', inside: '#c0bba6', lining: '#c2bda8', ceiling: '#9b9684', glass: '#c4d1cc', step: '#a5a196', roof: '#66564d', flat: '#5c5a55', steel: '#7d8488', dark: '#2f3335', green: '#3f5b4c' };
const rectOf = (name) => PLAN.rooms.find((r) => r.name === name).rect;
const HALL = rectOf('Dining room'), K = rectOf('Kitchen'), S = rectOf('Dry store'), WING = [K[0], K[1], K[2], S[3]];
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

/** Light over head height: the hall's sides, and the kitchen's north wall over the ranges. */
const HIGH = [
  ...[334.4, 338.2].flatMap((at) => [HALL[1], HALL[3]].map((c) => ({ axis: 'x', c, at, w: 1.8, y: 2.7, h: 1.2 }))),
  { axis: 'x', c: K[1], at: 327.3, w: 2.4, y: 2.45, h: 0.7 },
];

function outside(house) {
  const D = dresser({ id: 'canteen', nodes: house.nodes, rooms: house.rooms, colors: [C.lining] });
  for (const f of D.faces) {
    D.cover(f, FLOOR + 0.78, f.yt, 0.02, C.render, 'render');
    D.cover(f, FLOOR, FLOOR + 0.78, 0.05, C.tile, 'tile');
    D.skin(f, f.a, f.b, f.yt - 0.22, f.yt, 0.08, C.cream, 'band');
    D.trims(f, { color: C.cream, w: 0.12, p: 0.08 });
    D.bars(f, { color: C.cream, pane: 0.95, cross: true });
  }
  D.corners(cornersOf(HALL).filter(([x]) => x === HALL[2]), FLOOR + 0.78, TOP - 0.22, C.cream, 'hall-corner');
  D.corners(cornersOf(WING).filter(([x]) => x === WING[0]), FLOOR + 0.78, LOW - 0.22, C.cream, 'wing-corner');
  D.sign(D.face('+x', FLOOR + 1, HALL[2]), 'CANTEEN', (HALL[1] + HALL[3]) / 2, FLOOR + 2.75, 0.24, { board: C.green, color: C.cream, p: 0.1 });
  D.sign(D.face('-x', FLOOR + 1, WING[0]), 'CANTEEN', 285.4, FLOOR + 2, 0.18, { board: C.green, color: C.cream, p: 0.1 });
  return D.out;
}

function roofs() {
  const [a, b, c, d] = [WING[0] - T, WING[1] - T, HALL[0] - T, WING[3] + T], w = 0.22, y = r2(LOW + 0.12), top = r2(LOW + 0.5);
  const hx = (HALL[0] + HALL[2]) / 2, hz = (HALL[1] + HALL[3]) / 2, rise = 2.3, eave = r2(TOP + 0.12), peak = r2(eave + 0.16 + rise);
  // the wing's parapet runs into the hall's taller wall, and round the end that stands past it
  const past = WING[2] + T, end = HALL[3] + T;
  const wall = [[a, b, c, b + w], [a, b + w, a + w, d], [a + w, d - w, past, d], [past - w, end, past, d - w]];
  return [
    ...hip('canteen-roof', HALL, eave, rise, C.roof),
    // the vent on the peak: louvers under a cap (drawn: nothing gets up there)
    { id: 'canteen-vent', ...drawn(hx - 0.6, hz - 0.6, hx + 0.6, hz + 0.6, peak - 0.45, peak + 0.7, C.cream) }, { id: 'canteen-vent-cap', ...drawn(hx - 0.8, hz - 0.8, hx + 0.8, hz + 0.8, peak + 0.7, peak + 0.82, C.roof) },
    ...ided('canteen-vent-slat', [0, 1, 2].flatMap((k) => [[hx - 0.5, hz - 0.63, hx + 0.5, hz - 0.6], [hx - 0.5, hz + 0.6, hx + 0.5, hz + 0.63], [hx - 0.63, hz - 0.5, hx - 0.6, hz + 0.5], [hx + 0.6, hz - 0.5, hx + 0.63, hz + 0.5]].map((r) => drawn(...r, peak + 0.05 + k * 0.2, peak + 0.15 + k * 0.2, C.dark)))),
    // the hall's back wall where it stands over the wing: the wall itself is pale inside paint
    { id: 'canteen-back', ...drawn(HALL[0] - T - 0.06, HALL[1] - T, HALL[0] - T, HALL[3] + T, y, TOP - 0.22, C.render) }, { id: 'canteen-back-band', ...drawn(HALL[0] - T - 0.1, HALL[1] - T, HALL[0] - T, HALL[3] + T, TOP - 0.22, TOP, C.cream) },
    ...ided('canteen-parapet', wall.map((r) => box(...r, y, top, C.render))), ...ided('canteen-coping', wall.map(([p, q, r, s]) => drawn(p - 0.04, q - 0.04, r + (r === c ? -0.12 : 0.04), s + 0.04, top, top + 0.08, C.cream))),
    // the ranges' flue, and the hood's fan box
    { id: 'canteen-fan', ...box(326.4, 281.2, 328, 282.4, y, y + 0.9, C.steel) }, { id: 'canteen-flue', ...drawn(327, 281.6, 327.4, 282, y + 0.9, y + 3.6, C.steel) }, { id: 'canteen-flue-cap', ...drawn(326.9, 281.5, 327.5, 282.1, y + 3.6, y + 3.72, C.dark) },
  ];
}

const KIT = { 'serving counter': ['dorm-serving-counter', 3], table: 'dorm-mess-table', ranges: ['ship-galley-range', 2], 'prep table': 'dorm-prep-table', sink: 'steel-sink', shelves: ['dorm-shelving-loaded', 3], 'store shelf': 'dorm-shelving-loaded' };

/** The greengrocer's van, her open tail to the south, toward the dry store's door. */
function yard() {
  const [a, b, c, d] = PIECES.find((t) => t.name === 'van').rect;
  return [prefab('box-van-orchard-closed', r2((a + c) / 2), r2((b + d) / 2 - 0.2), { id: 'canteen-van', yaw: 180 }, GROUND)];
}

export const CANTEEN_RECTS = PLAN.rooms.map(({ rect: [a, b, c, d] }) => [a - T, b - T, c + T, d + T]);
export function dockersCanteen() {
  const house = planHouse({ plan: PLAN, id: 'canteen', ground: GROUND, floor: FLOOR, colors: C, high: HIGH, heights: { 'Dining room': TALL } });
  return [...splitShared(house), ...planFurniture({ plan: PLAN, id: 'canteen', floor: FLOOR, kit: KIT, walls: { menu: 'menu-board' }, ups: { menu: 1.35 } }), ...outside(house), ...roofs(), ...yard()];
}
