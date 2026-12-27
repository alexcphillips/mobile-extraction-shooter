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
//   node scripts/harbor-middle-plan.mjs [out.png]   (default node_modules/.cache/harbor-middle-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen } from './harbor-depot-plan.mjs';
import PLAN from './harbor-plans/c.mjs';
import { layTrees } from './mapkit/tree-layout.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
const room = (name, rect, things, windows = []) => ({ name, rect, kind: 'room', things, windows });

/** Each building: its rooms, doors (`outside`, `door`, `open`) and wide windows; `h` its wall height. */
export const BUILDINGS = [
  { id: 'canteen', name: 'Dockers\' canteen', h: 3.6, note: 'food', doors: [D(340, 289, 1.6, 'z', 'outside'), D(322, 283.4, 1.4, 'z', 'outside'), D(329, 284.6, 1.6, 'z', 'open'), D(325.6, 286.6, 1.4, 'x')],
    rooms: [
      room('Dining room', [329, 280, 340, 292], [
        T('serving counter', 330.8, 282.2, 331.8, 287.4), ...[281.4, 285, 288.6].map((z) => T('table', 334, z, 336.2, z + 1.4)), T('dresser', 331, 291, 334.4, 291.8, true)], [[340, 281.4, 340, 286.6]]),
      room('Kitchen', [322, 280, 329, 286.6], [T('ranges', 323.6, 280.2, 328, 281.2), T('prep table', 324.8, 283.2, 327.2, 284.2)]),
      room('Dry store', [322, 286.6, 329, 292], [T('shelves', 322.2, 288.4, 323, 291.6, true), T('shelves', 325, 291, 328.6, 291.8, true)]),
    ] },
  { id: 'pilots', name: 'Pilots\' office', h: 3.4, note: 'radios, charts', doors: [D(340, 299.2, 1.4, 'z', 'outside'), D(331.5, 306.8, 1.4, 'z', 'outside'), D(338, 303, 1.4, 'x', 'open')],
    rooms: [
      room('Duty room', [331.5, 297, 340, 303], [T('duty desk', 334.4, 298.6, 335.4, 301.4), T('settle', 332, 302.2, 335, 302.8), T('tide board', 331.7, 298.4, 332, 301.4, true)], [[340, 300.4, 340, 302.4]]),
      room('Chart and radio room', [331.5, 303, 340, 309], [T('chart table', 334.6, 305, 336.8, 306.6), T('radio desk', 334, 308, 338, 308.8), T('plan chest', 339, 304.6, 339.8, 307)]),
    ] },
  { id: 'divers', name: 'Divers\' workshop', h: 6, note: 'tools, salvage', doors: [D(337, 318, 4, 'z', 'outside'), D(328, 330, 1.6, 'x', 'outside'), D(318, 318, 1.4, 'z', 'outside'), D(325, 316, 1.6, 'z'), D(325, 327, 2, 'z', 'open')],
    rooms: [
      room('Workshop', [325, 314, 337, 330], [
        T('decompression chamber', 329, 321.4, 334.6, 323.6, true), T('workbench', 336, 324, 336.8, 329), T('workbench', 326.6, 314.2, 332, 315)]),
      room('Compressor room', [318, 314, 325, 321.5], [T('compressor', 320.6, 316.4, 322.8, 317.8, true), T('bottle racks', 319.4, 320.6, 323.8, 321.3, true)]),
      room('Suit store', [318, 321.5, 325, 330], [T('suit rack', 319.6, 324.2, 323, 325, true), T('suit rack', 319.6, 327.4, 323, 328.2, true)], [[318, 323.6, 318, 326]]),
    ] },
  { id: 'chandler', name: 'Ship chandler', h: 4, note: 'rope, hardware', doors: [D(340, 348, 1.6, 'z', 'outside'), D(322, 343.6, 1.6, 'z', 'outside'), D(329, 340.4, 1.6, 'z')],
    rooms: [
      room('Shop', [329, 337, 340, 352], [
        T('shelves', 331.6, 339, 332.4, 344.4, true), T('shelves', 335, 341, 335.8, 346.4, true), T('counter', 331, 348.4, 335, 349.4), T('shelves', 330.6, 351.1, 336, 351.8, true)], [[340, 338.6, 340, 344]]),
      room('Rope store', [322, 338.4, 329, 347], [T('rope pallets', 324, 345.4, 328.6, 346.7), T('rope pallets', 324.4, 341, 326.8, 342.3)]),
    ] },
  { id: 'transit-shed', name: 'Transit shed', h: 7, note: 'goods for the ship', doors: [
    D(448, 314.8, 4.4, 'z', 'outside'), D(470, 325.2, 4.4, 'z', 'outside'), D(448, 341.6, 4.4, 'z', 'outside'), D(470, 348.2, 4.4, 'z', 'outside'), D(462, 332, 4, 'x', 'open'), D(454, 353, 1.4, 'z'), D(448, 354, 1.4, 'z', 'outside')],
    rooms: [
      room('Timber hall', [448, 308, 470, 332], [
        ...[450, 455.4, 460.8].map((x) => T('timber', x, 308.4, x + 4.8, 310.8, true)), ...[450.2, 455.6, 463.6].map((x) => T('timber', x, 318.8, x + 4.8, 321.2, true)), ...[448.6, 454].map((x) => T('timber', x, 329.2, x + 4.8, 331.6, true))]),
      { ...room('Paper hall', [448, 332, 470, 356], [
        ...[[451, 336.6], [457, 336.6], [453.6, 345], [459.6, 345], [465.2, 336.6], [457.6, 352.8], [463.6, 352.8]].map(([x, z]) => T('paper reels', x, z, x + 3.9, z + 2.6, true))]), minus: [[448, 350, 454, 356]] },
      room('Tally office', [448, 350, 454, 356], [T('desk', 450.4, 351.2, 452.6, 352.2), T('shelf', 450, 355.1, 452.6, 355.8, true)]),
    ] },
  { id: 'mooring-store', name: 'Mooring gang\'s store', h: 3.6, note: 'work gear', doors: [D(456, 407, 1.4, 'z', 'outside'), D(470, 410.4, 1.6, 'z', 'outside'), D(462, 406.2, 1.4, 'z')],
    rooms: [
      room('Mess', [456, 404, 462, 413], [T('table', 458.2, 408.6, 460.4, 410), T('bench', 457.4, 412.2, 461, 412.8)], [[456, 409, 456, 411.6]]),
      room('Gear store', [462, 404, 470, 413], [T('hawser reels', 464.4, 408.4, 467.8, 409.8, true), T('shelves', 464, 404.2, 469, 405, true)]),
    ] },
];
/** Out of doors, each in its owner's row: buoys up for paint behind the divers', anchors behind the chandler's,
 * a pilot cutter on her cradle, and the timber ground: two rows of stacks, each with a way through, not opposite. */
export const PIECES = [
  ...[312, 316.5, 321, 325.5, 330].map((z) => T('buoy', 310, z, 312.4, z + 2.4, true)),
  ...[338, 342.2, 346.4].map((z) => T('anchor', 312, z, 315.5, z + 3.5)),
  T('cutter', 312, 293, 315.4, 303, true),
  ...[[480, 4], [490, 9]].flatMap(([x, gap]) => Array.from({ length: 13 }, (_, i) => i).filter((i) => i !== gap).map((i) => T('timber', x, 312 + i * 5.4, x + 2.4, 312 + i * 5.4 + 4.8, true))),
];
/** The back lane, for walking and for the cart: from the cross road to the west quay. */
export const LANE = [[318, 243], [312, 262], [306.5, 284], [306.5, 336], [310, 352], [318, 364]];

/** The forest's outline with the slope and the shelf over the tunnel taken in, and their zones. */
const F = PLAN.forest;
export const FOREST_POLY = [
  [0, 0], [536, 0], [536, 92], [488, 104], [488, 196], [468, 206], [420, 202], [398, 176], [374, 158], [350, 140], [350, 104], [328, 150],
  [332, 178], [334, 222], [312, 246], [303, 270], [300, 300], [300, 340], [290, 356], [206, 358], [182, 344], [176, 330], [156, 352], [112, 366], [60, 368], [0, 366],
];
export const ZONES = [
  { id: 'slope-pines', density: 'medium', mix: 'pine', job: 'Pines down the slope to the harbor row: the careful way between the depot, Customs and the rail end', poly: [[252, 192], [302, 180], [332, 178], [336, 224], [303, 270], [300, 340], [290, 358], [200, 360], [176, 330], [200, 312], [262, 292], [262, 250], [238, 206]] },
  { id: 'tunnel-birch', density: 'medium', mix: 'birch', job: 'Birch grown back over the tunnel: cover from the Substation to the ventilation house, none on the rim', poly: [[384, 92], [420, 102], [480, 106], [490, 104], [490, 198], [468, 208], [418, 204], [396, 176], [348, 142], [348, 104]] },
];
/** A stand by itself on the east shelf, round the east spawn. */
export const EAST_STAND = { id: 'east-stand', density: 'medium', mix: 'pine', poly: [[536, 176], [568, 176], [568, 232], [536, 236]] };

/** The pool: one squad to each point; `out` the two ways out its squad may use. */
export const SPAWNS = [
  { id: 'west-wood', x: 16, z: 170, out: ['boat', 'gate'] }, { id: 'field-walls', x: 108, z: 316, out: ['boat', 'gate'] },
  { id: 'north-spruce', x: 240, z: 14, out: ['boat', 'jetty'] }, { id: 'north-east-wood', x: 520, z: 20, out: ['jetty', 'boat'] },
  { id: 'east-shelf', x: 556, z: 216, out: ['jetty', 'gate'] }, { id: 'lock-quay', x: 452, z: 419, out: ['gate', 'jetty'] },
];
/** The ways out, for the sheet. The west portal needs its lever, so it is open to every squad. */
export const WAYS_OUT = [['gate', 307, 8, 'North gate'], ['jetty', 32.5, 332, 'Cable jetty (released)'], ['portal', 350, 150, 'West portal (lever, any squad)'], ['boat', 533, 442, 'Pilot boat (new, always open)']];
/** The pilot boat: a pontoon below the quay, down a brow along the wall; its roof hides whoever waits from the quay above. */
export const BOAT = { brow: [512, 439.4, 524, 441.2], pontoon: [524, 439.4, 538, 444.4], launch: [525, 444.8, 537, 448.4], zone: [528, 439.4, 538, 444.4] };

/** The plan's woods laid by the forest's own rule. The tunnel lies under the shelf, so only its house and mouths keep trees off. */
export function trees() {
  const P = {
    ...PLAN, spawn: null,
    sites: PLAN.sites.filter((s) => s.n !== 'm5'),
    buildings: [...PLAN.buildings, ...BUILDINGS.map((b) => ({ rect: outline(b) })), { rect: [444, 156, 454, 163] }, { rect: [386, 142, 394, 158] }, { rect: [454, 142, 462, 158] }],
    woodMarks: [...PLAN.woodMarks, ...SPAWNS.map((s) => ({ x: s.x, z: s.z, clear: 4 }))],
    trails: [...PLAN.trails, { w: 3, pts: LANE }],
    forest: { ...F, poly: FOREST_POLY, zones: [...ZONES, ...F.zones] },
  };
  return [...layTrees(P), ...layTrees({ ...P, forest: { seed: F.seed + 9, ...EAST_STAND, zones: [] } })];
}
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
  'Dining room': [335.2, 283.6], Kitchen: [325.5, 282.3], 'Dry store': [326, 289], 'Duty room': [337.4, 301.2], 'Chart and radio room': [335.4, 304.1], Workshop: [331, 318.4], 'Compressor room': [321.6, 319.3],
  'Suit store': [321.6, 326.2], Shop: [333.8, 346.8], 'Rope store': [325.6, 344], 'Timber hall': [459, 314.6], 'Paper hall': [460, 342], 'Tally office': [451, 353.4], Mess: [459.2, 406.6], 'Gear store': [466, 406.9],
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
  const zone = [...ZONES, EAST_STAND];
  for (const t of trees()) s += `<circle cx="${px(t.x)}" cy="${py(t.z)}" r="${zone.some((q) => q.id === t.zone) || t.zone === 'forest' && t.x > 530 && t.z > 170 ? 3 : 2}" fill="${zone.some((q) => q.id === t.zone) || (t.zone === 'forest' && t.x > 530 && t.z > 170) ? '#1f7a3a' : '#9db08c'}"/>`;
  for (const q of PLAN.sites) if (q.n !== 'm5') s += R(q.rect, 'fill="#e9e2cf" fill-opacity="0.9" stroke="#777"') + Tx((q.rect[0] + q.rect[2]) / 2, (q.rect[1] + q.rect[3]) / 2, q.name, 11, 'font-weight="700"');
  s += R([392, 146, 456, 154], 'fill="none" stroke="#777" stroke-width="1.5" stroke-dasharray="5 4"') + Tx(424, 152, 'tunnel below', 9);
  s += poly(p, LANE, 'stroke="#b07a1e" stroke-width="4" stroke-dasharray="7 4" fill="none"');
  for (const t of PIECES) s += R(t.rect, 'fill="#8b6b3d"');
  for (const b of BUILDINGS) for (const r of b.rooms) s += R(r.rect, 'fill="#d9622b" stroke="#7a2f0e"');
  s += R(BOAT.pontoon, 'fill="#2f8f5b"') + R(BOAT.launch, 'fill="#fff" stroke="#222"');
  SPAWNS.forEach((q, i) => { s += `<circle cx="${px(q.x)}" cy="${py(q.z)}" r="11" fill="#1f5fb2" stroke="#fff" stroke-width="2.5"/><text x="${px(q.x)}" y="${py(q.z) + 4.5}" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text>`; });
  for (const [id, x, z, n] of WAYS_OUT) s += R([x - 5, z - 4, x + 5, z + 4], 'fill="#2f8f5b" stroke="#fff" stroke-width="2"') + Tx(x + (id === 'jetty' ? 32 : id === 'gate' ? 0 : id === 'portal' ? -44 : -4), z + (id === 'gate' ? 14 : id === 'boat' ? 20 : id === 'portal' ? 0 : 14), n, 11, `fill="#1f6f3f" ${halo}`);
  for (const [x, z, t] of [[256, 330, 'slope pines'], [424, 194, 'tunnel birch'], [566, 242, 'east stand'], [289, 318, 'back lane'], [324, 274, 'harbor row'], [459, 303, 'transit shed'], [486, 392, 'timber ground'], [470, 400, 'mooring store'], [446, 222, 'rim kept bare']]) s += Tx(x, z, t, 12, `fill="#6b2a0c" ${halo}`);
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/harbor-middle-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const M = 40, top = 130, k = 2.75, x2 = M + 600 * k + 36, y2 = top + 470 * k + 50;
  const by = (...ids) => BUILDINGS.filter((b) => ids.includes(b.id));
  const row = close(by('canteen', 'pilots', 'divers', 'chandler'), [300, 274, 350, 366], 16, x2, top);
  const shed = close(by('transit-shed'), [440, 302, 500, 362], 13.4, M, y2), store = close(by('mooring-store'), [448, 398, 478, 424], 13.4, M + 60 * 13.4 + 36, y2);
  const width = x2 + 50 * 16 + M, height = y2 + 60 * 13.4 + 40, nx = M + 60 * 13.4 + 36, ny = y2 + 26 * 13.4 + 50;
  const notes = ['Squads and their two ways out (the farthest; one is always open):', ...SPAWNS.map((q, i) => `${i + 1}  ${q.id.replaceAll('-', ' ')}: ${q.out.map((o) => WAYS_OUT.find((w) => w[0] === o)[3].replace(/ \(.*/, '').toLowerCase()).join(', ')}`),
    '', 'The pilot boat lies at a pontoon under the quay wall, down a brow.', 'A roof over it hides whoever waits from the quay above.', '', 'Dark gray blocks a standing eye, light gray you see over.', 'Red is a way in, orange an inside door, white an open doorway, blue a window.'];
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222">
<text x="${M}" y="36" font-size="22" font-weight="700">Harbor's middle, plan for review. North up, true to scale.</text>
<text x="${M}" y="62" font-size="14" fill="#444">New: orange buildings, brown rows of goods, dark green trees, blue spawns, the green pilot boat. Everything else stands today. Loot comes last, for the whole map; the words by each name are its theme.</text>
<text x="${M}" y="${top - 12}" font-size="17" font-weight="700">The whole map</text><text x="${x2}" y="${top - 12}" font-size="17" font-weight="700">The harbor row, the quay road to the east, the back lane to the west</text>
<text x="${M}" y="${y2 - 12}" font-size="17" font-weight="700">The transit shed and the timber ground</text><text x="${nx}" y="${y2 - 12}" font-size="17" font-weight="700">The mooring gang's store</text>
<svg x="0" y="0" width="${M + 600 * k}" height="${top + 470 * k}">${whole(M, top, k)}</svg>${row.s}${shed.s}${store.s}
${notes.map((t, i) => `<text x="${nx}" y="${ny + i * 24}" font-size="15" ${i ? '' : 'font-weight="700"'}>${t}</text>`).join('')}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('harbor-middle-plan');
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
  check('outdoors', [...PIECES, ...BUILDINGS.map((b) => T(b.name, ...outline(b))), ...PLAN.sites.map((q) => T(q.name, ...q.rect))]);
  const breaks = [row, shed, store].flatMap((q) => q.breaks);
  console.log(breaks.length ? `rule breaks (${RULE.narrowest} m, ${RULE.area} m2, ${RULE.walkable}% free):\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
