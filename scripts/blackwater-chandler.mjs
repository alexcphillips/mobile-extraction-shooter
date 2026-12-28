// Blackwater's ship chandler (HB-2), built from its plan (blackwater-middle-plan.mjs, `chandler`), used by
// gen-blackwater.mjs in map meters, heights too: the shop that fits ships out, with its rope store beside
// it. A shopfront and not a shed: sea-green boards under a flat roof behind a stepped parapet, a wide
// window under an awning, its name over it. Its yard is the back lane's southern bend: crated stock
// two high along the back wall, and the anchors for sale in the bay out front. Its loot is blackwater-loot.mjs.
import { BUILDINGS, PIECES, outline } from './blackwater-middle-plan.mjs';
import { ROW_PAVING, planFurniture, planHouse } from './blackwater-plan-house.mjs';
import { dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';

const PLAN = BUILDINGS.find((b) => b.id === 'chandler'), T = 0.1;
/** The ground, the floor over it, the walls' top. */
const GROUND = 2, FLOOR = 2.14, TOP = r2(FLOOR + PLAN.h);
const C = { board: '#51706a', lap: '#5a7a73', base: '#77736a', cream: '#d8d0b8', door: '#7a4632', floor: '#7d6f5b', inside: '#bcb39b', lining: '#beb59d', ceiling: '#96907e', glass: '#c2d0cc', step: '#a5a196', roof: '#5b5a55', awning: '#8a4438', stripe: '#cfc6ae', dark: '#2d3331' };
const rectOf = (name) => PLAN.rooms.find((r) => r.name === name).rect, SHOP = rectOf('Shop'), ROPE = rectOf('Rope store');
const X0 = outline(PLAN)[0], FRONT = SHOP[2], ZC = (SHOP[1] + SHOP[3]) / 2;
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

/** Light in the rope store, over head height. */
const HIGH = [{ axis: 'x', c: ROPE[1], at: 325.5, w: 2.4, y: 2.5, h: 0.8 }];

function outside(house) {
  const D = dresser({ id: 'chandler', nodes: house.nodes, rooms: house.rooms, colors: [C.lining] });
  for (const f of D.faces) {
    D.cover(f, FLOOR + 0.5, TOP, 0.02, C.board, 'board');
    D.cover(f, FLOOR, FLOOR + 0.5, 0.07, C.base, 'base');
    D.laps(f, FLOOR + 0.5, TOP - 0.2, { step: 0.32, p: 0.045, color: C.lap });
    D.skin(f, f.a, f.b, TOP - 0.2, TOP, 0.1, C.cream, 'cornice');
    D.trims(f, { color: C.cream, w: 0.14, p: 0.08 });
    D.bars(f, { color: C.cream, pane: 0.9, cross: false });
  }
  const [a, b, , d] = SHOP, [ra, rb, rc] = ROPE, y0 = FLOOR + 0.5, y1 = TOP - 0.2;
  D.corners([[FRONT, b, 1, -1], [FRONT, d, 1, 1], [a, d, -1, 1]], y0, y1, C.cream, 'shop-corner');
  D.corners([[ra, rb, -1, -1], [rc, rb, 1, -1]], y0, y1, C.cream, 'rope-corner');
  D.sign(D.face('-x', FLOOR + 1, X0), 'CHANDLER', 351, FLOOR + 2.4, 0.16, { board: C.cream, color: C.door, p: 0.1 });
  return D.out;
}

/** The flat roof's parapet, stepped up over the shopfront with the name on it, a skylight and the awning. */
function roof() {
  const w = 0.25, y = r2(TOP + 0.12), top = r2(TOP + 0.7), high = r2(TOP + 1.75);
  const [a, b, c, d] = [SHOP[0] - T, SHOP[1] - T, SHOP[2] + T, SHOP[3] + T], [, e, f] = [0, ROPE[1] - T, ROPE[2] + T];
  const wall = [
    [a, e, f, e + w], [a, e + w, a + w, d], [f - w, e + w, f, b + w], [f, b, c - w, b + w], [a + w, d - w, c - w, d],
  ];
  const front = [[b, b + 2.4, top], [b + 2.4, d - 2.4, high], [d - 2.4, d, top]];
  const n = [
    ...ided('chandler-parapet', wall.map((r) => box(...r, y, top, C.board))), ...ided('chandler-front', front.map(([p, q, t]) => box(c - w, p, c, q, y, t, C.board))),
    ...ided('chandler-coping', [...wall.map(([p, q, r, s]) => drawn(p - 0.04, q - 0.04, r + 0.04, s + 0.04, top, top + 0.08, C.cream)), ...front.map(([p, q, t]) => drawn(c - w - 0.05, p - (t === high ? 0.05 : 0), c + 0.06, q + (t === high ? 0.05 : 0), t, t + 0.09, C.cream))]),
    { id: 'chandler-roof', ...drawn(a + w, b + w, c - w, d - w, y, y + 0.03, C.roof) }, { id: 'chandler-roof-rope', ...drawn(a + w, e + w, f - w, b + w, y, y + 0.03, C.roof) },
    { id: 'chandler-skylight', ...box(324, ZC - 1.4, 328.4, ZC + 1.4, y, y + 0.5, C.cream) }, { id: 'chandler-skylight-glass', ...drawn(324.15, ZC - 1.25, 328.25, ZC + 1.25, y + 0.5, y + 0.54, C.glass) },
  ];
  // the name, across the raised middle of the front
  const D = dresser({ id: 'chandler-name', nodes: [{ type: 'wall', pos: [c - T, y, ZC], yaw: 90, size: [d - b, r2(high - y), 0.2], color: 'name', openings: [] }], rooms: [{ r: [c - 4, b, c - T, d], yb: y - 1, yt: high + 1 }], colors: ['name'] });
  D.sign(D.faces.find((q) => q.s > 0), 'CHANDLER', ZC, y + 0.12, 0.2, { board: C.cream, color: C.door, p: 0.05 });
  // the awning over the window, over head height
  const [wz0, wz1] = PLAN.rooms.find((r) => r.name === 'Shop').windows[0].filter((_, i) => i % 2), k = 6, s = (wz1 - wz0 + 0.6) / k;
  const slats = Array.from({ length: k }, (_, i) => { const z = wz0 - 0.3 + (i + 0.5) * s, len = Math.hypot(1.2, 0.5); return { type: 'box', pos: [r2(c + 0.72), r2(FLOOR + 2.42), r2(z)], size: [r2(s), 0.05, r2(len)], yaw: 90, pitch: r2((Math.atan2(0.5, 1.2) * 180) / Math.PI), color: i % 2 ? C.stripe : C.awning, collide: false }; });
  return [...n, ...D.out, ...ided('chandler-awning', slats)];
}

const KIT = { shelves: ['hardware-shelf', 2], counter: 'tire-counter', 'rope pallets': ['rope-coil-pallet', 3] };

/** Outside: the crates against the back wall, two high so nothing sees over them, and the anchors. */
function yard() {
  const of = (name) => PIECES.filter((t) => t.name === name), [[x0, z0, x1, z1]] = of('crated stock').map((t) => t.rect), rows = 6, step = (z1 - z0) / rows;
  const stock = Array.from({ length: rows }, (_, i) => z0 + (i + 0.5) * step).flatMap((z) => [x0 + 0.65, x1 - 0.65].flatMap((x) => [0, 1].map((k) => prefab('stock-crate', r2(x), r2(z), {}, r2(GROUND + k * 1.2)))));
  return [...ided('chandler-stock', stock.map(({ id, ...n }) => n)), ...of('anchor').map(({ rect: [a, b, c, d] }, k) => prefab('ship-anchor', r2((a + c) / 2), r2((b + d) / 2), { id: `chandler-anchor-${k + 1}` }, ROW_PAVING))];
}

export const CHANDLER_RECTS = PLAN.rooms.map(({ rect: [a, b, c, d] }) => [a - T, b - T, c + T, d + T]);
export function shipChandler() {
  const house = planHouse({ plan: PLAN, id: 'chandler', ground: GROUND, floor: FLOOR, colors: C, high: HIGH });
  return [...house.nodes, ...planFurniture({ plan: PLAN, id: 'chandler', floor: FLOOR, kit: KIT }), ...outside(house), ...roof(), ...yard()];
}
