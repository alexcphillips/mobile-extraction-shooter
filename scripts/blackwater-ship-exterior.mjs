// The ship's and her berth's outsides (HB-2, after the bones; docs/exteriors.md), dressed from the
// walls blackwater-ship.mjs and blackwater-berth.mjs built. Used by gen-blackwater.mjs; y 0 the quay's ground.
//
// - Her livery: a navy side with a white line at the deck and the company's name along it, red
//   under the water, a white house with one orange band, the funnel's color. Her own name over the
//   bridge's windows and across her stern.
// - On the house: the bridge's roof rail and mast, a lifeboat on davits each side, its plant. None
//   of it can be reached: the house's roof has no way up.
// - Along the walls: closed deadlights where the small cabins are, frames and canopies.
// - Under the deck: its beams and lamps, over head and truck height, and the lanes' lines.
// - The berth office: low, its name to the quay. The lashing store: ribbed sheet, a sign.
import { C as BERTH, FLOOR, HIGH, officeBones, STORE } from './blackwater-berth.mjs';
import { LOOK, PAVE, shipBones } from './blackwater-ship.mjs';
import { BOW, HOUSE, LEVELS, OFFICE, SHIP } from './blackwater-ship-plan.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';

const C = { orange: '#c4512f', white: '#e2e2da', trim: '#8f979b', plant: '#9aa1a3', dark: '#343c41', lamp: '#ece8d2', line: '#c9a63f', name: '#2f4656' };
const T = 0.1, SKIN = 0.03, [W, , E, STERN] = SHIP, [V, TOP, COMMAND, ROOF] = LEVELS, [, HN, , HS] = HOUSE, FORE = BOW - T, MID = (W + E) / 2;
/** The company, along her side; her own name. */
export const COMPANY = 'MERIDIAN LINE', NAME = 'MERIDIAN TERN';

/** A cooling unit on a roof. */
function cooler(put, x, z, y) {
  put(box(x - 1, z - 0.6, x + 1, z + 0.6, r2(y + 0.15), r2(y + 1.15), C.plant), 'cooler');
  for (const s of [-0.7, 0.7]) put(box(x + s - 0.1, z - 0.6, x + s + 0.1, z + 0.6, y, r2(y + 0.15), C.dark), 'cooler');
  for (const s of [-1, 1]) put(drawn(x - 0.8, s < 0 ? z - 0.63 : z + 0.6, x + 0.8, s < 0 ? z - 0.6 : z + 0.63, r2(y + 0.35), r2(y + 0.95), C.dark), 'cooler');
  put({ type: 'cylinder', pos: [x, r2(y + 1.15), z], radius: 0.45, height: 0.12, color: C.dark, sides: 10, collide: false }, 'cooler');
}

function hull(put) {
  const face = { w: W - T - SKIN, e: E + T + SKIN, s: STERN + T + SKIN }, p = 0.03, y0 = TOP - 0.34, y1 = TOP - 0.1;
  // the white line at the deck, and the plates' seams down her side
  put(drawn(face.w - p, FORE, face.w, face.s + p, y0, y1, C.white), 'sheer'); put(drawn(face.e, FORE, face.e + p, face.s + p, y0, y1, C.white), 'sheer'); put(drawn(face.w, face.s, face.e, face.s + p, y0, y1, C.white), 'sheer');
  for (const [x, s] of [[face.w, -1], [face.e, 1]]) for (let z = 332; z < STERN - 1; z += 6) if (Math.abs(z - 383) > 1.6) put(drawn(s < 0 ? x - 0.02 : x, z - 0.05, s < 0 ? x : x + 0.02, z + 0.05, V + 0.1, y0, '#3a5263'), 'seam');
  const words = [paint(COMPANY, { at: [face.w - 0.02, 2.2, 345], out: [-1, 0], cell: 0.32, color: C.white, off: 0.01 }), paint(COMPANY, { at: [face.e + 0.02, 2.2, 345], out: [1, 0], cell: 0.32, color: C.white, off: 0.01 }), paint(NAME, { at: [MID, 2.6, face.s], out: [0, 1], cell: 0.2, color: C.white, off: 0.01 })];
  for (const w of words) for (const n of w) put(n, 'letter');
  // an anchor stowed at each side of the bow, in its pocket
  for (const s of [-1, 1]) { const x = s < 0 ? face.w : face.e, q = (a, b) => (s < 0 ? [x - b, x - a] : [x + a, x + b]), A = (a, b, z0, z1, y, h, color) => { const [m, n] = q(a, b); put(drawn(m, z0, n, z1, y, y + h, color), 'anchor'); }; A(0, 0.04, 318.7, 321.2, 2.1, 2.3, C.dark); A(0.04, 0.24, 319.85, 320.05, 2.6, 1.6, C.trim); A(0.04, 0.28, 319.1, 320.8, 2.35, 0.3, C.trim); A(0.04, 0.24, 319.1, 319.35, 2.65, 0.6, C.trim); A(0.04, 0.24, 320.55, 320.8, 2.65, 0.6, C.trim); }
}

function house(D, put) {
  const near = (a, b) => Math.abs(a - b) < 0.05, on = (f) => (f.alongZ ? (near(f.c, HOUSE[0]) && f.s < 0) || (near(f.c, HOUSE[2]) && f.s > 0) : (near(f.c, HN) && f.s < 0) || (near(f.c, HS) && f.s > 0));
  for (const f of D.faces.filter(on)) {
    D.trims(f, { color: C.trim, w: 0.1, p: 0.06 }); D.bars(f, { color: C.trim, pane: 1.8, cross: false });
    for (const o of f.ops) if (o.door) D.skin(f, o.a - 0.25, o.b + 0.25, o.top + 0.13, o.top + 0.23, 0.6, C.trim, 'canopy');
    if (near(f.yb, TOP)) D.skin(f, f.a, f.b, COMMAND - 0.3, COMMAND, 0.05, C.orange, 'band');
    // the small cabins' deadlights, shut
    if (near(f.yb, TOP) && f.alongZ) for (const z of f.s < 0 ? [383.4, 385.2, 388, 389.8] : [388.4, 389.8]) { D.skin(f, z - 0.27, z + 0.27, TOP + 1.35, TOP + 1.89, 0.05, C.trim, 'deadlight'); D.skin(f, z - 0.19, z + 0.19, TOP + 1.43, TOP + 1.81, 0.08, C.plant, 'deadlight'); }
  }
  D.corners(cornersOf(HOUSE), TOP, ROOF, C.white);
  const front = D.face('-z', COMMAND + 0.5, HN);
  D.sign(front, NAME, MID, ROOF - 0.62, 0.09, { board: C.white, color: C.name, pad: 0.12, p: 0.09 });
  const y = r2(ROOF + 0.25), rail = (id, a, b) => railing(`ship-roof-rail-${id}`, a, b, y, LOOK.white).forEach((n) => D.out.push(n));
  rail('n', [580, HN + 0.3], [594, HN + 0.3]); rail('w', [580, HN + 0.45], [580, 377]); rail('e', [594, HN + 0.45], [594, 377]);
  put(prefab('ship-bridge-mast', MID, 375, { id: 'ship-bridge-mast', yaw: 180 }, y));
  for (const [id, x, yaw] of [['w', W + 0.4, 180], ['e', E - 0.4, 0]]) put(prefab('ship-lifeboat', x, 384.6, { id: `ship-lifeboat-${id}`, ...(yaw && { yaw }) }, y));
  cooler(put, 584, 387.6, y); cooler(put, 590, 387.6, y);
  // the galley's flue, over the range
  put({ type: 'cylinder', pos: [594.6, y, 375.4], radius: 0.24, height: 1.6, color: C.trim, sides: 8 }, 'flue');
}

function holds(put) {
  const under = TOP - 0.2;
  for (const z of [321.8, 326.2, 330.8, 335.4, 340, 349.6, 354.2, 358.8, 363.4, 367.6]) put(drawn(W + T, z - 0.13, E - T, z + 0.13, under - 0.24, under, LOOK.hold), 'beam');
  for (const z of [324, 333.1, 342.4, 351.9, 361.1]) for (const x of [582.8, 591.2]) put(drawn(x - 0.12, z - 0.9, x + 0.12, z + 0.9, under - 0.09, under, C.lamp), 'lamp');
  const line = (x, z0, z1) => put(drawn(x - 0.06, z0, x + 0.06, z1, V, V + 0.02, C.line), 'lane');
  for (const x of [582.75, 587, 591.25]) line(x, 331, 344.4);
  line(591.25, 347.5, 369);
}

export function shipExterior(bones = shipBones()) {
  const D = dresser({ id: 'ship', nodes: bones, rooms: [{ r: HOUSE, yb: TOP, yt: COMMAND }, { r: HOUSE, yb: COMMAND, yt: ROOF }], colors: [LOOK.house] });
  const put = (n, name) => (n.type === 'prefab' ? D.out.push(n) : D.put(n, name));
  hull(put); house(D, put); holds(put);
  return D.out;
}

export function berthExterior(bones = officeBones()) {
  const D = dresser({ id: 'berth-office', nodes: bones, rooms: [{ r: OFFICE, yb: FLOOR, yt: HIGH }], colors: [BERTH.wall] }), S = dresser({ id: 'berth-store', nodes: [], rooms: [], colors: [] });
  for (const f of D.faces) {
    D.cover(f, FLOOR, FLOOR + 0.55, 0.04, C.name, 'base'); D.trims(f, { color: C.trim, w: 0.1, p: 0.06 }); D.bars(f, { color: C.trim, pane: 1.4, cross: false });
    for (const o of f.ops) if (o.door) D.skin(f, o.a - 0.3, o.b + 0.3, o.top + 0.13, o.top + 0.25, 0.8, C.name, 'canopy');
  }
  D.corners(cornersOf(OFFICE), FLOOR + 0.55, HIGH, C.white);
  D.sign(D.face('-z', 1.5, OFFICE[1]), 'BERTH 4', 544.6, 2.74, 0.09, { board: C.white, color: C.name, pad: 0.1 }); D.sign(D.face('+x', 1.5, OFFICE[2]), 'CHECK-IN', 382.3, 2.6, 0.08, { board: C.white, color: C.name, pad: 0.1 });
  const y = r2(HIGH + 0.3); cooler(D.put, 541, 389, y); cooler(D.put, 550.5, 384, y);
  // the store: ribs up its sheet walls, its name on the beam over its mouth
  const [a, b, c, d] = STORE, rib = '#6d8691', roof = 3.3;
  for (let x = a + 0.4; x < c; x += 0.76) S.put(drawn(x - 0.05, d, x + 0.05, d + 0.04, PAVE, roof, rib), 'rib');
  for (let z = b + 0.4; z < d; z += 0.76) { S.put(drawn(a - 0.04, z - 0.05, a, z + 0.05, PAVE, roof, rib), 'rib'); S.put(drawn(c, z - 0.05, c + 0.04, z + 0.05, PAVE, roof, rib), 'rib'); }
  S.put(box(a, b - 0.14, c, b - 0.02, 2.66, roof, C.name), 'beam');
  for (const n of paint('LASHING STORE', { at: [(a + c) / 2, 2.77, b - 0.14], out: [0, -1], cell: 0.08, color: C.white, off: 0 })) S.put(n, 'letter');
  // the quay's lamps, one at each corner of what's worked at night, turned in to it
  const lamps = [[507.4, 336.4, 527, 354], [543.6, 377.6, 527, 354], [552.4, 333, 563, 344], [573.4, 394, 563, 380]].map(([x, z, tx, tz], k) => prefab('flood-light', x, z, { id: `berth-flood-${k + 1}`, yaw: Math.round((Math.atan2(tx - x, tz - z) * 180) / Math.PI) }, PAVE));
  return [...D.out, ...S.out, ...lamps];
}
