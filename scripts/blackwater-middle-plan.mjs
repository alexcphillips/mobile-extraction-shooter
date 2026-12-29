// The next port map's middle (HB-2): the ground round the dock basin that no place stood on, as data
// in map meters (x east, z south, north up on the sheet), drawn as a sheet for the user's review
// before anything is built. The whole-map review found it bare: no careful way across, one spawn
// inland, and every way out in the north and west.
// - The harbor row: four small buildings that work for the ships, on the basin's west quay, with a
//   back lane behind them. So there are three ways north and south: the quay, the lane, the slope's pines.
// - The transit shed and its timber ground on the east bank: goods waiting for the ship, in rows.
// - Woods: pines down the west slope, birch over the tunnel, a stand on the east shelf. None on the
//   shelf's rim over the basin, or it would be a perch over all of it.
// - A pool of single spawns round the edge, and a pilot boat at the south quay as a way out.
//
//   node scripts/blackwater-middle-plan.mjs [out.png]   (default node_modules/.cache/blackwater-middle-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen } from './blackwater-depot-plan.mjs';
import PLAN from './blackwater-plans/c.mjs';
import { layTrees } from './mapkit/tree-layout.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
const room = (name, rect, things, windows = []) => ({ name, rect, kind: 'room', things, windows });

/** Each building: its rooms, doors (`outside`, `door`, `open`) and wide windows; `h` its wall height. */
export const BUILDINGS = [
  { id: 'canteen', name: 'Dockers\' canteen', h: 3.6, note: 'food', doors: [D(341, 287.6, 1.6, 'z', 'outside'), D(323, 289.6, 1.4, 'z', 'outside'), D(331.5, 284.4, 1.6, 'z', 'open'), D(329.4, 286.6, 1.4, 'x')],
    rooms: [
      room('Dining room', [331.5, 280, 341, 289.5], [
        T('serving counter', 333.3, 280.2, 334.2, 286.4), T('menu', 331.6, 280.6, 331.7, 282.9), ...[[335.5, 281], [338.4, 281], [335.5, 285.2]].map(([x, z]) => T('table', x, z, x + 1.6, z + 2.6))], [[341, 281.4, 341, 285.4]]),
      room('Kitchen', [323, 280, 331.5, 286.6], [T('ranges', 325, 280.2, 329.6, 281), T('prep table', 326.4, 283, 328.2, 283.8), T('sink', 323.1, 282.4, 323.8, 284.4)]),
      room('Dry store', [323, 286.6, 331.5, 292.5], [T('shelves', 325.2, 291.8, 331.3, 292.4, true), T('store shelf', 325.6, 288.8, 327.7, 289.4, true)]),
    ] },
  { id: 'pilots', name: 'Pilots\' office', h: 3.4, note: 'radios, charts', doors: [D(334.5, 299.6, 1.4, 'z', 'outside'), D(326, 305.4, 1.4, 'z', 'outside'), D(332.4, 304, 1.4, 'x', 'open')],
    rooms: [
      room('Duty room', [326, 298, 334.5, 304], [T('duty desk', 329.1, 300.25, 329.9, 301.75), T('chair', 328.1, 300.7, 328.7, 301.3), T('settle', 326.6, 303.2, 329.6, 303.8), T('tide board', 326.2, 299.4, 326.5, 302.4, true)], [[334.5, 301.2, 334.5, 303.2]]),
      room('Chart and radio room', [326, 304, 334.5, 310], [T('chart table', 329.2, 306, 331.6, 307.2), T('radio desk', 328, 309, 331.6, 309.8), T('chair', 329.5, 308.1, 330.1, 308.7), T('plan chest', 333.1, 306.6, 334.4, 308)]),
    ] },
  { id: 'divers', name: 'Divers\' workshop', h: 6, note: 'tools, salvage', doors: [D(338.5, 319, 4, 'z', 'outside'), D(336.8, 331, 1.6, 'x', 'outside'), D(316.5, 317.6, 1.4, 'z', 'outside'), D(325.5, 321.4, 1.6, 'z'), D(325.5, 328, 2, 'z', 'open'), D(331.6, 325, 5, 'x', 'open')],
    rooms: [
      room('Workshop', [325.5, 315, 338.5, 325], [
        T('salvaged propeller', 330.6, 318.6, 333.2, 320, true), T('workbench', 327.4, 315.2, 330.6, 316.2), T('workbench', 331, 315.2, 334.2, 316.2), T('salvage racks', 335.2, 324, 338, 324.8, true)]),
      room('Chamber bay', [325.5, 325, 338.5, 331], [T('decompression chamber', 329, 328.6, 334.4, 330.7, true)]),
      room('Compressor room', [316.5, 315, 325.5, 323], [T('compressor', 319.6, 319.4, 321, 320.1), T('compressor', 321.6, 319.4, 323, 320.1), T('bottle racks', 318, 322.2, 320.6, 322.8), T('bottle racks', 320.8, 322.2, 323.4, 322.8)]),
      room('Suit store', [316.5, 323, 325.5, 331], [...[323.2, 325.6, 328].map((z) => T('suit rack', 316.65, z, 317.25, z + 2.3, true)), T('suit rack', 317.9, 330.25, 320.2, 330.85, true), T('changing bench', 319.4, 325.4, 322.2, 325.85), T('changing bench', 319.4, 327.8, 322.2, 328.25)]),
    ] },
  { id: 'chandler', name: 'Ship chandler', h: 4, note: 'rope, hardware', doors: [D(332, 350, 1.6, 'z', 'outside'), D(321, 339.4, 1.6, 'z', 'outside'), D(328.6, 342, 1.6, 'x')],
    rooms: [
      room('Shop', [321, 342, 332, 354], [
        T('shelves', 323.4, 344, 324.2, 350, true), T('shelves', 326.8, 344.6, 327.6, 350.6, true), T('counter', 329, 346, 329.8, 349), T('shelves', 323, 353.1, 329, 353.8, true)], [[332, 344.4, 332, 348]]),
      room('Rope store', [321, 336.6, 330, 342], [T('rope pallets', 323.4, 340.9, 326.8, 341.9), T('rope pallets', 324, 336.8, 327.4, 337.8)]),
    ] },
  { id: 'transit-shed', name: 'Transit shed', h: 7, note: 'goods for the ship', doors: [
    D(452, 313.4, 4.4, 'z', 'outside'), D(470, 323.2, 4.4, 'z', 'outside'), D(448, 334.2, 4.4, 'z', 'outside'), D(468, 342.6, 4.4, 'z', 'outside'), D(464.4, 328, 4, 'x', 'open'), D(451.6, 348, 1.4, 'x'), D(448, 350.6, 1.4, 'z', 'outside')],
    rooms: [
      room('Timber hall', [452, 308, 470, 328], [
        ...[454.8, 459.7, 464.6].map((x) => T('timber', x, 308.2, x + 4.8, 310.76, true)), ...[[455.1, 314], [460, 314], [464.9, 314], [452.2, 319.8], [457.1, 319.8], [463.6, 319.8], [452.2, 325.3]].map(([x, z]) => T('timber', x, z, x + 4.8, z + 2.56, true))]),
      room('Paper hall', [448, 328, 468, 348], [
        ...[[451.8, 331.4], [455.8, 331.4], [448.5, 337.2], [454, 337.2], [458, 337.2], [462, 337.2], [451.6, 342.8], [455.6, 342.8], [461.2, 342.8]].map(([x, z]) => T('paper reels', x, z, x + 3.9, z + 2.6, true))]),
      room('Tally office', [448, 348, 455, 353], [T('tally counter', 452.5, 349.8, 453.3, 352.85), T('pigeonholes', 454.55, 350.6, 454.9, 352.3, true), T('chair', 453.5, 351, 454.1, 351.6), T('shelf', 448.3, 352.2, 451.3, 352.8, true), T('scale', 448.2, 348.2, 449.6, 349.5), T('notices', 453, 348.1, 454.5, 348.2)]),
    ] },
  { id: 'mooring-store', name: 'Mooring gang\'s store', h: 3.6, note: 'work gear', doors: [D(456, 407, 1.4, 'z', 'outside'), D(470, 410.4, 1.6, 'z', 'outside'), D(462, 406.2, 1.4, 'z')],
    rooms: [
      room('Mess', [456, 404, 462, 413], [T('table', 458.6, 408.2, 460, 409), T('table', 458.6, 410.2, 460, 411), T('bench', 457.4, 412.4, 460.2, 412.9), T('oilskins', 458, 404.1, 459.5, 404.7, true), T('board', 460.4, 404.1, 461.4, 404.2)], [[456, 409, 456, 411.6]]),
      room('Gear store', [462, 404, 470, 413], [T('hawser drum', 465.1, 407.6, 467.9, 409.4, true), T('lashing rack', 463.6, 404.1, 466.15, 404.8, true), T('lashing rack', 466.3, 404.1, 468.85, 404.8, true), T('hoist rack', 462.1, 408.2, 463.2, 411.2, true),
        T('splicing bench', 464, 411.9, 467.2, 412.9), T('rope coils', 467.7, 411.8, 468.8, 412.8)]),
    ] },
];
const r1 = (v) => Math.round(v * 10) / 10;
/** The stone wharf at the basin's head: walled bays, each open on one side and turned from the last, so there is a way
 * between any two and a pocket to stop in at each mouth. `open` is the mouth's side. */
export const STONE_BAYS = [
  { rect: [441.6, 270.4, 451.2, 279.2], open: 's' }, { rect: [453.6, 271.2, 463.2, 280], open: 'n' }, { rect: [465.6, 268.8, 475.2, 277.6], open: 's' },
  { rect: [477.6, 264, 487.2, 272.8], open: 'n' }, { rect: [490.4, 257.6, 499.2, 267.2], open: 'w' },
];
/** The breakwater's blocks, [z, x, how many]: pairs along the basin's quay for the crane, then courses over the
 * south-east quay, each set off half a stack from the last. The quay's edge past them stays open: it is the quick way, and bare. */
const SEA_BLOCKS = [
  [263.8, 385, 2], [264.6, 402, 2], [277, 422.4, 2], [291, 423.6, 2], [305, 422.4, 2], [340, 423.6, 2], [356, 422.4, 2],
  [361, 442, 3], [366.4, 455, 3], [397, 441, 3], [404, 423.6, 2], [424, 440, 3], [431, 452, 3],
  [389.5, 476, 3], [389.5, 490.5, 3], [398.5, 483.2, 3], [398.5, 497.7, 3], [407.5, 476, 3], [407.5, 490.5, 3], [407.5, 505, 3],
  [416.5, 483.2, 3], [416.5, 497.7, 3], [416.5, 526.7, 3], [425.5, 476, 3], [425.5, 490.5, 3], [407.5, 541.2, 3], [423.5, 541.2, 2],
];
/** Lanes where trailers wait for the ship, two ranks deep, every other place taken: [lane, rank, prefab]. */
export const TRAILER_LANES = { x0: 529.5, pitch: 5.5, count: 7, z0: 254, z1: 287, ranks: [254.8, 272.4] };
const WAITING = [[1, 0, 'box-trailer'], [3, 0, 'coil-trailer'], [5, 0, 'box-trailer'], [7, 0, 'box-trailer'], [2, 1, 'box-trailer'], [4, 1, 'box-trailer'], [6, 1, 'plate-trailer']];
/** Out of doors, each in its owner's yard, on one side of the lane and then the other so no line runs its length:
 * the canteen's delivery van, the pilots' cutter on her cradle, square across the lane's line so it goes round her bow, the divers' buoys stood close for paint, row and row about so nothing shows between them, with the
 * way to their door between, the chandler's crated stock behind and his anchors out front.
 * The timber ground: blocks of three stacks in courses, each course set off half a block from the last, so there is a
 * way through everywhere and a view down nowhere (no two courses' packs line up, or a slit shows between them). Two timber trailers wait on the verge by the berth's road. */
export const PIECES = [
  T('van', 311.6, 280.8, 314.3, 288, true),
  T('cutter', 302.6, 296, 312.6, 299.4, true),
  ...[[309.4, 308.4], [311.6, 309.5], [321, 311.6], [323.2, 310.5], [325.4, 311.6]].flatMap(([z, x0]) => [x0, x0 + 2.2].map((x) => T('buoy', x, z, x + 2.1, z + 2.1, true))),
  T('crated stock', 316.4, 342.4, 319, 349.4, true),
  ...[332.2, 336].map((x) => T('anchor', x, 337, x + 3.5, 340.5)),
  ...[[313, 472.6], [323, 479.6], [333, 470.3], [343, 480.2], [353, 472.1], [363, 479], [373, 473.2]].flatMap(([z, x0]) => [x0, x0 + 12.6].flatMap((x) => [0, 1, 2].map((k) => T('timber', x + k * 2.5, z, x + k * 2.5 + 2.4, z + 4.8, true)))),
  T('trailer', 514.2, 271.8, 517.1, 284.9, true), T('trailer', 509.2, 276.8, 512.1, 289.9, true),
  ...SEA_BLOCKS.flatMap(([z, x, n]) => Array.from({ length: n }, (_, k) => T('sea block', r1(x + k * 2.9), z, r1(x + k * 2.9 + 2.5), z + 2.5, true))),
  ...WAITING.map(([lane, rank, trailer]) => { const x = TRAILER_LANES.x0 + (lane - 0.5) * TRAILER_LANES.pitch, z = TRAILER_LANES.ranks[rank]; return { ...T(trailer.replace('-', ' '), x - 1.45, z, x + 1.45, z + 13.7, true), trailer }; }),
];
/** The back lane, for walking and for the cart: from the cross road to the west quay, round each yard. */
export const LANE = PLAN.trails.find((t) => t.id === 'back-lane').pts;

/** The woods this plan added, by their zone in the site plan's forest (scripts/blackwater-plans/c.mjs). */
export const NEW_WOODS = ['slope-pines', 'tunnel-birch', 'east-stand', 'quay-birch'];

/** The pool of spawns, one squad to each (scripts/blackwater-plans/c.mjs); `out` the ways out its squad may use besides the portal. */
export const SPAWNS = PLAN.spawns;
/** The ways out, for the sheet. The west portal needs its lever, so it is open to every squad. */
export const WAYS_OUT = [['north-gate', 307, 8, 'North gate'], ['cable-jetty', 32.5, 332, 'Cable jetty (released)'], ['west-portal', 350, 150, 'West portal (lever, any squad)'], ['pilot-boat', 534, 441, 'Pilot boat (new, always open)']];
/** The pilot boat: a pontoon under the quay wall, down a brow from where the wall steps back; a shelter with its
 * back to the quay hides whoever waits. `zone` is the way out, past the brow's foot; `board` its sign on the quay. */
export const BOAT = { brow: [520, 438, 527, 440], pontoon: [527, 438.3, 541, 443.3], shelter: [531.5, 438.26, 541.04, 441.2], launch: [528.6, 443.6, 539.2, 446.8], zone: [530, 438.3, 541, 443.3], board: [516.5, 436.6], light: [522.5, 436.8] };

export function outline(b) {
  const r = b.rooms.map((q) => q.rect);
  return [Math.min(...r.map((q) => q[0])), Math.min(...r.map((q) => q[1])), Math.max(...r.map((q) => q[2])), Math.max(...r.map((q) => q[3]))];
}

const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b' };
const halo = 'font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke"';
const poly = ({ px, py }, pts, attrs, tag = 'polyline') => `<${tag} points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" ${attrs}/>`;
function door({ R }, q) {
  return R(q.axis === 'x' ? [q.x - q.w / 2, q.z - 0.2, q.x + q.w / 2, q.z + 0.2] : [q.x - 0.2, q.z - q.w / 2, q.x + 0.2, q.z + q.w / 2], `fill="${DOOR[q.style]}"`);
}
function things({ R, Tx }, list, k) {
  return list.map((t) => {
    const [a, c, d, e] = t.rect, v = e - c > d - a, fits = Math.max(d - a, e - c) * k > t.name.length * 4.6;
    return R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#444"`) + (fits ? Tx((a + d) / 2 - (v ? 0.2 : 0), (c + e) / 2 + (v ? 0 : 0.2), t.name, 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, v) : '');
  }).join('');
}
/** One building, or the row with its yards, furnished at scale `k` over the area V. */
function close(list, V, k, ox, oy) {
  const p = pen(V, k, ox, oy), { R, Tx, L } = p, breaks = [];
  const inV = (t) => t.rect[0] < V[2] && t.rect[2] > V[0] && t.rect[1] < V[3] && t.rect[3] > V[1];
  let s = R(V, 'fill="#dcdcd4"');
  for (const r of PLAN.roads) s += poly(p, r.pts, `stroke="#a9a9a4" stroke-width="${r.w * k}" fill="none" stroke-linejoin="round"`);
  s += poly(p, LANE, `stroke="#c8b58c" stroke-width="${4 * k}" fill="none" stroke-linejoin="round"`) + things(p, PIECES.filter(inV), k);
  for (const b of list) {
    const got = rooms(b);
    for (const r of got) s += R(r.rect, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="3"');
    for (const r of got) for (const w of r.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="6"');
    for (const q of b.doors) s += door(p, q);
    for (const r of got) {
      s += things(p, r.things, k);
      const [a, c, d, e] = r.rect, at = LABEL[r.name] ?? [(a + d) / 2, (c + e) / 2];
      s += Tx(at[0], at[1], r.name, 11, halo) + Tx(at[0], at[1] + 11 / k, `${(d - a).toFixed(1)} x ${(e - c).toFixed(1)} m`, 9, `fill="${r.breaks.length ? '#c0392b' : '#333'}" ${halo}`);
      if (r.breaks.length) breaks.push(`${b.name}, ${r.name}: ${r.breaks.join(', ')}`);
    }
    const [a, c] = outline(b);
    s += `<text x="${p.px(a)}" y="${p.py(c) - 6}" font-size="13" ${halo}>${b.name} (${b.note})</text>`;
  }
  return { s: `<svg x="${ox}" y="${oy}" width="${(V[2] - V[0]) * k}" height="${(V[3] - V[1]) * k}" viewBox="${ox} ${oy} ${(V[2] - V[0]) * k} ${(V[3] - V[1]) * k}">${s}</svg>`, breaks };
}
/** Where a room's name goes when its middle is taken. */
const LABEL = {
  'Dining room': [337.2, 284.4], Kitchen: [327.2, 282], 'Dry store': [327.4, 290.6], 'Duty room': [332, 299.8], 'Chart and radio room': [330.2, 305.1], Workshop: [331.6, 322], 'Chamber bay': [331.8, 327], 'Compressor room': [321, 317],
  'Suit store': [321, 327.2], Shop: [325.6, 352.2], 'Rope store': [325.4, 339.2], 'Timber hall': [461, 312], 'Paper hall': [458, 335.2], 'Tally office': [451.6, 349.4], Mess: [457.6, 406.4], 'Gear store': [466, 406.6],
};
/** The whole map, with what is new in color. */
function whole(ox, oy, k) {
  const V = [0, 0, 600, 470], p = pen(V, k, ox, oy), { R, Tx, px, py } = p;
  let s = '';
  const st = 5;
  for (let x = 0; x < 600; x += st) for (let z = 0; z < 470; z += st) {
    const h = PLAN.heightAt(x + st / 2, z + st / 2), t = Math.max(0, Math.min(1, h / 16));
    s += R([x, z, x + st + 0.2, z + st + 0.2], `fill="${h < 0 ? '#86a9bd' : `rgb(${Math.round(205 + 35 * t)},${Math.round(213 + 22 * t)},${Math.round(186 + 36 * t)})`}"`);
  }
  for (const r of PLAN.roads) s += poly(p, r.pts, `stroke="#9a9a96" stroke-width="${r.w * k}" fill="none" stroke-linejoin="round"`);
  for (const r of PLAN.rails) s += poly(p, r.pts, 'stroke="#444" stroke-width="2.5" stroke-dasharray="3 2" fill="none"');
  for (const t of layTrees(PLAN)) {
    const isNew = NEW_WOODS.includes(t.zone);
    s += `<circle cx="${px(t.x)}" cy="${py(t.z)}" r="${isNew ? 3 : 2}" fill="${isNew ? '#1f7a3a' : '#9db08c'}"/>`;
  }
  for (const q of PLAN.sites) if (q.n !== 'm5') s += R(q.rect, 'fill="#e9e2cf" fill-opacity="0.9" stroke="#777"') + Tx((q.rect[0] + q.rect[2]) / 2, (q.rect[1] + q.rect[3]) / 2, q.name, 11, 'font-weight="700"');
  s += R([392, 146, 456, 154], 'fill="none" stroke="#777" stroke-width="1.5" stroke-dasharray="5 4"') + Tx(424, 152, 'tunnel below', 9);
  s += poly(p, LANE, 'stroke="#b07a1e" stroke-width="4" stroke-dasharray="7 4" fill="none"');
  for (const t of [...PIECES, ...STONE_BAYS]) s += R(t.rect, 'fill="#8b6b3d"');
  for (const b of BUILDINGS) for (const r of b.rooms) s += R(r.rect, 'fill="#d9622b" stroke="#7a2f0e"');
  s += R(BOAT.pontoon, 'fill="#2f8f5b"') + R(BOAT.launch, 'fill="#fff" stroke="#222"');
  SPAWNS.forEach((q, i) => { s += `<circle cx="${px(q.x)}" cy="${py(q.z)}" r="11" fill="#1f5fb2" stroke="#fff" stroke-width="2.5"/><text x="${px(q.x)}" y="${py(q.z) + 4.5}" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text>`; });
  for (const [id, x, z, n] of WAYS_OUT) s += R([x - 5, z - 4, x + 5, z + 4], 'fill="#2f8f5b" stroke="#fff" stroke-width="2"') + Tx(x + (id === 'cable-jetty' ? 32 : id === 'north-gate' ? 0 : id === 'west-portal' ? -44 : -4), z + (id === 'north-gate' ? 14 : id === 'pilot-boat' ? 20 : id === 'west-portal' ? 0 : 14), n, 11, `fill="#1f6f3f" ${halo}`);
  for (const [x, z, t] of [[256, 330, 'slope pines'], [424, 194, 'tunnel birch'], [566, 242, 'east stand'], [289, 318, 'back lane'], [324, 274, 'harbor row'], [459, 303, 'transit shed'], [486, 392, 'timber ground'], [462, 400, 'mooring store'], [470, 262, 'stone bays'], [500, 434, 'sea blocks'], [548, 251, 'waiting trailers'], [446, 222, 'rim kept bare']]) s += Tx(x, z, t, 12, `fill="#6b2a0c" ${halo}`);
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-middle-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const M = 40, top = 130, k = 2.75, x2 = M + 600 * k + 36, y2 = top + 470 * k + 50;
  const by = (...ids) => BUILDINGS.filter((b) => ids.includes(b.id));
  const row = close(by('canteen', 'pilots', 'divers', 'chandler'), [300, 274, 350, 366], 16, x2, top);
  const shed = close(by('transit-shed'), [440, 302, 506, 382], 10.4, M, y2), store = close(by('mooring-store'), [448, 398, 478, 424], 13.4, M + 60 * 13.4 + 36, y2);
  const width = x2 + 50 * 16 + M, height = y2 + 80 * 10.4 + 40, nx = M + 60 * 13.4 + 36, ny = y2 + 26 * 13.4 + 50;
  const notes = ['Squads and their two ways out (the farthest; one is always open):', ...SPAWNS.map((q, i) => `${i + 1}  ${q.id.replaceAll('-', ' ')}: ${q.out.map((o) => WAYS_OUT.find((w) => w[0] === o)[3].replace(/ \(.*/, '').toLowerCase()).join(', ')}`),
    '', 'The pilot boat lies at a pontoon under the quay wall, down a brow.', 'A roof over it hides whoever waits from the quay above.', '', 'Dark gray blocks a standing eye, light gray you see over.', 'Red is a way in, orange an inside door, white an open doorway, blue a window.'];
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222">
<text x="${M}" y="36" font-size="22" font-weight="700">Blackwater's middle, plan for review. North up, true to scale.</text>
<text x="${M}" y="62" font-size="14" fill="#444">New: orange buildings, brown rows of goods, dark green trees, blue spawns, the green pilot boat. Everything else stands today. Loot comes last, for the whole map; the words by each name are its theme.</text>
<text x="${M}" y="${top - 12}" font-size="17" font-weight="700">The whole map</text><text x="${x2}" y="${top - 12}" font-size="17" font-weight="700">The harbor row, the quay road to the east, the back lane to the west</text>
<text x="${M}" y="${y2 - 12}" font-size="17" font-weight="700">The transit shed and the timber ground</text><text x="${nx}" y="${y2 - 12}" font-size="17" font-weight="700">The mooring gang's store</text>
<svg x="0" y="0" width="${M + 600 * k}" height="${top + 470 * k}">${whole(M, top, k)}</svg>${row.s}${shed.s}${store.s}
${notes.map((t, i) => `<text x="${nx}" y="${ny + i * 24}" font-size="15" ${i ? '' : 'font-weight="700"'}>${t}</text>`).join('')}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-middle-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0;background:#fff">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const b of BUILDINGS) for (const r of b.rooms) {
    check(r.name, r.things);
    for (const t of r.things) if (t.rect[0] < r.rect[0] || t.rect[1] < r.rect[1] || t.rect[2] > r.rect[2] || t.rect[3] > r.rect[3]) console.log(`outside its room: ${t.name} in ${r.name}`);
  }
  check('outdoors', [...PIECES, ...STONE_BAYS.map((b) => T('stone bay', ...b.rect)), ...BUILDINGS.map((b) => T(b.name, ...outline(b))), ...PLAN.sites.map((q) => T(q.name, ...q.rect))]);
  const breaks = [row, shed, store].flatMap((q) => q.breaks);
  console.log(breaks.length ? `rule breaks (${RULE.narrowest} m, ${RULE.area} m2, ${RULE.walkable}% free):\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
