// The Calder bank's outside (scripts/calder-bank.mjs): two buildings that don't match, on purpose.
// The old hall is low classical stone under a copper dome among the towers, its doors on East Avenue
// between columns under a pediment; the secure wing is a later concrete box, ribbed and all but
// blind. Everything here is out of reach or drawn on a solid wall, but the columns, which collide.
// Map meters.
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { union } from './mapkit/rooms.mjs';

const K = {
  pale: '#cbc5b7',
  base: '#6a6860',
  copper: '#5f8070',
  copperDark: '#4d6a5d',
  bronze: '#6b5638',
  pane: '#2b3437',
  fin: '#a3a5a0',
  wingBase: '#5c6063',
  slab: '#b4b5b0',
  steel: '#7f868a',
  lead: '#6d716f',
  housing: '#4a5054',
  board: '#33424a',
  letter: '#e6e0cf',
};

export function bankExterior({ F, ROOF, WING, OLD, wing, old }) {
  const D = dresser({ id: 'bank-old', nodes: old.walls, rooms: old.spaces, colors: [old.color] });
  const W = dresser({ id: 'bank-wing', nodes: wing.walls, rooms: wing.spaces, colors: [wing.color] });
  const { put } = D;

  // ------------------------------------------------------------ the old hall
  for (const f of D.faces) {
    if (f.yb < F + 1) D.cover(f, F, F + 0.8, 0.06, K.base, 'base');
    D.trims(f, { color: K.pale, w: 0.16, p: 0.07 });
    D.bars(f, { color: K.bronze, pane: 0.9 });
  }
  D.corners(cornersOf(OLD), F, ROOF, K.pale, 'corner', 0.18);
  const [x0, z0, x1, z1] = [OLD[0] - 0.1, OLD[1] - 0.1, OLD[2] + 0.1, OLD[3] + 0.1];
  /** A strip of one face: u along it, y up it, out from p0 to p1. */
  const strip = (r, add) => (side) => (u0, u1, y0, y1, p, color, name, p0 = 0) => {
    const [a, b, c, d] = r;
    add(drawn(...{ n: [u0, b - p, u1, b - p0], s: [u0, d + p0, u1, d + p], w: [a - p, u0, a - p0, u1], e: [c + p0, u0, c + p, u1] }[side], y0, y1, color), name);
  };
  const on = strip([x0, z0, x1, z1], put);
  // blind windows in the storey over the side rooms, between flat pilasters; the hall's own faces
  // (east and south, past the offices) have real ones
  const HEAD = 8.35;
  const blind = { n: [231, 236, 241, 246, 254.5], w: [171, 176, 181, 186, 192], s: [232] };
  for (const [side, list] of Object.entries(blind)) {
    const face = on(side);
    for (const u of list) {
      face(u - 0.8, u + 0.8, 4.7, 7.5, 0.04, K.pane, 'pane');
      face(u - 1, u + 1, 4.5, 4.7, 0.16, K.pale, 'sill');
      face(u - 1, u + 1, 7.5, 7.72, 0.14, K.pale, 'head');
      face(u - 0.03, u + 0.03, 4.7, 7.5, 0.07, K.bronze, 'mullion');
      face(u - 0.8, u + 0.8, 6.3, 6.38, 0.06, K.bronze, 'bar');
    }
  }
  const piers = { n: [228.6, 233.5, 238.5, 249.2, 257.4], w: [168.6, 178.5, 183.5 - 0.4, 189, 195.4], s: [228.6, 236.2, 243.4, 250.6, 257.4], e: [168.6, 178.2, 187.05, 195.4] };
  for (const [side, list] of Object.entries(piers))
    for (const u of list) {
      on(side)(u - 0.3, u + 0.3, F + 0.8, HEAD, 0.11, K.pale, 'pilaster');
      on(side)(u - 0.38, u + 0.38, HEAD - 0.35, HEAD, 0.16, K.pale, 'capital');
    }
  for (const side of ['n', 's', 'w', 'e']) {
    const [a, b] = side === 'n' || side === 's' ? [x0, x1] : [z0, z1];
    on(side)(a - 0.2, b + 0.2, HEAD, HEAD + 0.4, 0.2, K.pale, 'architrave');
  }
  // the cornice, the attic and the dome
  union([[x0 - 0.6, z0 - 0.6, x1 + 0.6, z1 + 0.6]], [[x0, z0, x1, z1]], ROOF - 0.4, ROOF + 0.4, K.pale).forEach((n) => put(n, 'cornice'));
  put(box(x0, z0, x1, z1, ROOF, ROOF + 0.25, K.lead), 'roof');
  put(box(232, 172, 254, 192.4, ROOF + 0.25, ROOF + 2.4, old.color), 'attic');
  put(box(231.6, 171.6, 254.4, 192.8, ROOF + 2.4, ROOF + 2.9, K.pale), 'attic-cap');
  let y = ROOF + 2.9;
  for (const [k, [radius, height, color]] of [[7, 1.5, old.color], [6.4, 1.5, K.copper], [5.2, 1.3, K.copper], [3.6, 1, K.copperDark], [1.1, 1.7, K.pale], [1.3, 0.35, K.copper]].entries()) {
    put({ type: 'cylinder', pos: [243, y, 182.4], radius, height, sides: k > 3 ? 8 : 16, color }, 'dome');
    y += height;
  }
  // the portico: two columns, what they carry, the name
  const DOOR = 190.5;
  const PX = x1 + 0.95;
  for (const [k, z] of [DOOR - 2.3, DOOR + 2.3].entries()) {
    put({ type: 'cylinder', pos: [PX, F + 0.4, z], radius: 0.42, height: 6.35, sides: 12, color: K.pale }, `column-${k + 1}`);
    put(box(PX - 0.52, z - 0.52, PX + 0.52, z + 0.52, F, F + 0.4, K.pale), 'column-foot');
    put(box(PX - 0.52, z - 0.52, PX + 0.52, z + 0.52, F + 6.75, F + 7.05, K.pale), 'column-head');
  }
  put(box(x1, DOOR - 3.1, PX + 0.65, DOOR + 3.1, F + 7.05, HEAD + 0.4, K.pale), 'entablature');
  for (const [k, h] of [3.3, 2.2, 1.1].entries()) put(box(x1 + 0.6, DOOR - h, PX + 0.8, DOOR + h, HEAD + 0.4 + k * 0.5, HEAD + 0.9 + k * 0.5, k % 2 ? old.color : K.pale), 'pediment');
  const say = (text, at, out, cell, color) => paint(text, { at, out, cell, color, off: 0, depth: 0.04 }).forEach((n) => put(n, 'letter'));
  say('BANK', [PX + 0.65, F + 7.3, DOOR], [1, 0], 0.17, K.bronze);
  // the name along the avenue and over the side doors
  on('e')(171.2, 186.2, HEAD + 0.55, HEAD + 1.5, 0.1, old.color, 'frieze');
  say('BANK OF CALDER', [x1 + 0.1, HEAD + 0.72, 178.7], [1, 0], 0.13, K.bronze);
  say('BANK OF CALDER', [243, HEAD + 0.72, z1 + 0.02], [0, 1], 0.13, K.bronze);
  // a lamp each side of the doors
  for (const z of [DOOR - 1.75, DOOR + 1.75]) put(drawn(x1, z - 0.1, x1 + 0.26, z + 0.1, F + 2.4, F + 2.95, K.bronze), 'lamp');
  D.sign(D.face('-x', F + 1, 228), 'CASH 24H', 193.6, F + 2.75, 0.08, { board: K.board, color: K.letter, pad: 0.16, p: 0.09 });

  // ------------------------------------------------------------ the secure wing
  const TOP = ROOF + 1.6;
  const HIGH = F + 3.9;
  for (const f of W.faces) {
    W.cover(f, F, F + 0.5, 0.05, K.wingBase, 'base');
    W.trims(f, { color: K.housing, w: 0.12, p: 0.05 });
    W.bars(f, { color: K.housing, pane: 1.2, cross: false });
  }
  const w = [WING[0] - 0.1, WING[1] - 0.1, WING[2] + 0.1, WING[3] + 0.1];
  const wall = strip(w, W.put);
  for (const side of ['s', 'w', 'e']) {
    const face = wall(side);
    const [a, b] = side === 's' ? [w[0], w[2]] : [w[1], w[3]];
    // a band where the blind storeys begin, then upright fins with a slit of glass in every third bay
    face(a - 0.18, b + 0.18, HIGH - 0.05, HIGH + 0.35, 0.18, K.slab, 'band');
    const n = Math.round((b - a) / 1.5);
    for (let i = 0; i <= n; i++) {
      const u = Math.min(b - 0.14, Math.max(a + 0.14, a + ((b - a) * i) / n));
      face(u - 0.14, u + 0.14, HIGH + 0.35, TOP - 0.7, 0.24, K.fin, 'fin');
      if (i < n && i % 3 === 1) {
        const m = a + ((b - a) * (i + 0.5)) / n;
        face(m - 0.22, m + 0.22, HIGH + 1.2, TOP - 1.5, 0.03, K.pane, 'slit');
      }
    }
    face(a - 0.3, b + 0.3, TOP - 0.7, TOP + 0.3, 0.3, K.slab, 'crown');
  }
  // the dock's shutter, half up
  const dock = W.faces.find((f) => !f.alongZ && f.s > 0 && f.ops.some((o) => Math.abs((o.a + o.b) / 2 - 240) < 0.1 && o.w > 3));
  W.shutter(dock, dock.ops.find((o) => o.w > 3), { box: K.housing, curtain: K.steel, drop: 0.6 });
  // roof plant and the aerial
  W.put(prefab('ac-condenser', 233, 153, {}, TOP), 'plant');
  W.put(prefab('ac-condenser', 236.4, 153, {}, TOP), 'plant');
  W.put(box(248, 150.6, 254, 156.4, TOP, TOP + 2.6, K.fin), 'plant-room');
  W.put(box(247.8, 150.4, 254.2, 156.6, TOP + 2.6, TOP + 2.8, K.slab), 'plant-cap');
  W.put(drawn(250.9, 153.4, 251.1, 153.6, TOP + 2.8, TOP + 8.4, K.steel), 'aerial');
  for (const [k, h] of [4.6, 5.6, 6.6].entries()) W.put(drawn(251 - 0.9 + k * 0.2, 153.46, 251 + 0.9 - k * 0.2, 153.54, TOP + h, TOP + h + 0.08, K.steel), 'aerial-arm');
  return [...D.out, ...W.out];
}
