// The mechanic depot's outside (scripts/calder-depot.mjs), a brick New York bus works: the sawtooth
// roof over the bus hall, the sealed works over the rest with its steel windows between brick piers,
// the vehicle doors' shutters, and the signs. Its low walls' dressing reads the builder's own walls.
// All out of reach or drawn on a solid wall. Map meters.
import { FOOT } from './calder-depot-plan.mjs';
import { dresser, cornersOf } from './mapkit/cladding.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';

const K = {
  pier: '#7d6254',
  panel: '#8f7262',
  stone: '#b3ab9b',
  base: '#7c776d',
  sash: '#3f4b49',
  pane: '#2b3437',
  board: '#2d4757',
  letter: '#e6e0cf',
  shutter: '#7f868a',
  housing: '#4a5054',
  roof: '#6d716f',
  cap: '#a39d90',
  hazard: '#c9a53a',
};
const [X0, Z0, X1, Z1] = FOOT;
/** Where the sealed works begin: the bus hall's south wall. */
const BACK = 208;
const ROOF = 22;
/** The sawtooth's glazed lines, north to south, and how high each stands. */
const TEETH = [184, 190, 196, 202];
const RISE = 2.1;

/** The bus hall's roof: four teeth, glass to the north, each sloping down to the next one's foot. */
export function sawtooth({ TOP, along }) {
  const id = (s) => `depot-roof-${s}`;
  const out = [];
  TEETH.forEach((z, k) => {
    const south = (TEETH[k + 1] ?? BACK) - 0.1;
    const width = X1 - X0 + 0.2;
    const n = 6;
    const bay = width / n;
    out.push(
      {
        id: id(`glass-${k + 1}`),
        type: 'wall',
        pos: [(X0 + X1) / 2, TOP, z],
        size: [width, RISE, 0.2],
        color: K.cap,
        openings: Array.from({ length: n }, (_, i) => ({ along: Math.round((i - (n - 1) / 2) * bay * 1000) / 1000, width: Math.round((bay - 0.3) * 100) / 100, bottom: 0.25, top: RISE - 0.2, glass: '#c2cdc8' })),
      },
      // its ends, sloped under the roof
      ...[X0, X1].map((x, i) => ({ id: id(`end-${k + 1}-${i + 1}`), type: 'ramp', pos: [x, TOP, (z + 0.1 + south) / 2], size: [0.2, RISE, south - z - 0.1], yaw: 180, color: K.panel })),
      // the slope: over the glass by a hand, down to the valley
      along([(X0 + X1) / 2, TOP + RISE + 0.24, z - 0.25], [(X0 + X1) / 2, TOP + 0.15, south], width + 0.3, 0.14, K.roof, { collide: true, id: id(`slope-${k + 1}`) }),
    );
    // the beam each glazed line stands on, and the sash bars
    if (k) out.push(box(X0 + 0.1, z - 0.15, X1 - 0.1, z + 0.15, TOP - 0.45, TOP, K.housing, { id: id(`beam-${k + 1}`) }));
    for (let i = 0; i < n; i++)
      for (let j = 1; j < 4; j++) {
        const x = X0 - 0.1 + i * bay + 0.15 + ((bay - 0.3) * j) / 4;
        out.push(drawn(x - 0.03, z - 0.06, x + 0.03, z + 0.06, TOP + 0.25, TOP + RISE - 0.2, K.sash, { id: id(`bar-${k + 1}-${i + 1}-${j}`) }));
      }
  });
  return out;
}

export function depotExterior({ F, TOP, walls, spaces, brick }) {
  const D = dresser({ id: 'depot', nodes: walls, rooms: spaces, colors: [brick] });
  const { put, skin } = D;

  // ------------------------------------------------------------ the walls players walk along
  for (const f of D.faces) {
    if (f.yb < F + 1) D.cover(f, F, F + 0.7, 0.05, K.base, 'base');
    D.trims(f, { color: K.stone, w: 0.12, p: 0.05 });
    D.bars(f, { color: K.sash, pane: 0.95 });
  }
  D.corners(cornersOf(FOOT), F, TOP, K.pier, 'corner', 0.16);
  // brick piers up the long walls, between the openings
  for (const f of D.faces) if (f.yt > TOP - 0.1 && f.b - f.a > 8) D.ribs(f, Math.max(f.yb, F + 0.7), TOP - 0.05, { step: 6.4, w: 0.55, p: 0.09, color: K.pier, clear: 0.25 });

  // ------------------------------------------------------------ the vehicle doors
  const doorOf = (dir, at, y = F + 1) => {
    for (const f of D.faces.filter((q) => q.alongZ === (dir[1] === 'x') && q.s === (dir[0] === '+' ? 1 : -1) && y >= q.yb && y <= q.yt)) {
      const o = f.ops.find((q) => Math.abs((q.a + q.b) / 2 - at) < 0.05 && q.bottom < F + 0.1);
      if (o) return [f, o];
    }
    throw new Error(`depot exterior: no door ${dir} at ${at}`);
  };
  for (const [dir, at, drop] of [['-x', 190, 0.5], ['-x', 204, 0.7], ['-z', 127, 0.4], ['+z', 118, 0.5], ['+x', 254, 0.4], ['+x', 230, 0.25]]) {
    const [f, o] = doorOf(dir, at);
    D.shutter(f, o, { box: K.housing, curtain: K.shutter, drop });
    // hazard sleeves where a bumper would hit
    for (const u of [o.a - 0.075, o.b + 0.075]) skin(f, u - 0.09, u + 0.09, F, F + 1.1, 0.12, K.hazard, 'sleeve');
  }
  // the middle bus door, shut: its curtain down to the floor, in slats
  {
    const f = doorOf('-x', 190)[0];
    const [a, b, top] = [194.9, 199.1, F + 3.9];
    skin(f, a, b, F, top, 0.07, K.shutter, 'shut');
    for (let y = F + 0.35; y < top - 0.1; y += 0.35) skin(f, a, b, y, y + 0.03, 0.085, K.housing, 'slat');
    skin(f, a - 0.15, b + 0.15, top, top + 0.4, 0.32, K.housing, 'shutter-box');
    for (const u of [a - 0.075, b + 0.075]) {
      skin(f, u - 0.075, u + 0.075, F + 1.1, top, 0.1, K.housing, 'guide');
      skin(f, u - 0.09, u + 0.09, F, F + 1.1, 0.12, K.hazard, 'sleeve');
    }
  }

  // ------------------------------------------------------------ the signs
  // the boards stand proud of the brick piers, so none cuts through a name
  const PROUD = 0.14;
  const front = doorOf('-x', 190)[0];
  // each bay's number, on a plate over its door
  [[190, '1'], [197, '2'], [204, '3']].forEach(([z, n]) => D.sign(front, n, z, F + 4.45, 0.13, { board: K.board, color: K.letter, w: 0.95, p: PROUD }));
  D.sign(front, 'CALDER BUS WORKS', 196, TOP - 1.18, 0.15, { board: K.board, color: K.letter, pad: 0.24, p: PROUD });
  const sign = (dir, at, text, y, cell) => D.sign(doorOf(dir, at)[0], text, at, y, cell, { board: K.board, color: K.letter, pad: 0.16, p: PROUD });
  sign('+z', 118, 'SERVICE', F + 4.35, 0.14);
  sign('-z', 127, 'TOWING', F + 4.65, 0.13);
  sign('+x', 254, 'BODY AND PAINT', F + 3.7, 0.08);
  sign('+x', 230, 'STOCK', F + 3.2, 0.055);
  sign('-x', 214, 'PARTS', F + 2.5, 0.09);

  // ------------------------------------------------------------ the sealed works over the deck
  const m = [X0 - 0.1, BACK - 0.1, X1 + 0.1, Z1 + 0.1];
  put(box(...m, TOP, ROOF, K.panel), 'mass');
  const G0 = TOP + 1.1, STOREYS = 4, TALL = (ROOF - 0.9 - G0) / STOREYS;
  /** A strip of one face: u along it, y up it, out from p0 to p1. */
  const on = (side) => (u0, u1, y0, y1, p, color, name, p0 = 0) => {
    const [a, b, c, d] = m;
    const r = { n: [u0, b - p, u1, b - p0], s: [u0, d + p0, u1, d + p], w: [a - p, u0, a - p0, u1], e: [c + p0, u0, c + p, u1] }[side];
    put(drawn(...r, y0, y1, color), name);
  };
  for (const side of ['n', 's', 'w', 'e']) {
    const face = on(side);
    const [from, to] = side === 'n' || side === 's' ? [m[0], m[2]] : [m[1], m[3]];
    const bays = Math.round((to - from) / 5);
    const step = (to - from) / bays;
    // the north face's top storey is blank brick, for the painted sign
    const storeys = side === 'n' ? STOREYS - 1 : STOREYS;
    const top = G0 + storeys * TALL;
    for (let i = 0; i < bays; i++) {
      const [a, b] = [from + i * step + 0.35, from + (i + 1) * step - 0.35];
      face(a, b, G0 + 0.05, top - 0.1, 0.03, K.pane, 'pane');
      for (const t of [0.25, 0.5, 0.75]) face(a + (b - a) * t - 0.04, a + (b - a) * t + 0.04, G0 + 0.05, top - 0.1, 0.06, K.sash, 'mullion');
      for (let s = 0; s < storeys; s++) {
        const y = G0 + s * TALL;
        face(a, b, y + 0.85 + (TALL - 0.85) * 0.62, y + 0.92 + (TALL - 0.85) * 0.62, 0.075, K.sash, 'transom');
        face(a, b, y, y + 0.72, 0.1, K.panel, 'spandrel');
        face(a - 0.02, b + 0.02, y + 0.72, y + 0.85, 0.15, K.stone, 'sill');
      }
    }
    const inset = side === 'n' || side === 's' ? 0 : 0.002;
    for (let i = 0; i <= bays; i++) {
      const u = from + i * step;
      face(Math.max(from + inset, u - 0.38), Math.min(to - inset, u + 0.38), side === 'n' ? TOP + 0.2 : TOP + 0.3, ROOF - 0.4, 0.2, K.pier, 'pier');
    }
    // a stone band where the works begin, and the cornice
    if (side !== 'n') face(from - 0.28, to + 0.28, TOP - 0.05, TOP + 0.3, 0.28, K.stone, 'band');
    face(from - 0.4, to + 0.4, ROOF - 0.4, ROOF + 0.35, 0.4, K.stone, 'cornice');
  }
  // painted on the brick over the sawtooth, seen from West Avenue and the plaza
  {
    const cell = 0.34;
    const y = G0 + (STOREYS - 1) * TALL + 0.75;
    on('n')(118 - textLength('BUS WORKS', cell) / 2 - 0.7, 118 + textLength('BUS WORKS', cell) / 2 + 0.7, y - 0.4, y + 5 * cell + 0.4, 0.24, K.board, 'ghost');
    paint('BUS WORKS', { at: [118, y, m[1] - 0.24], out: [0, -1], cell, color: K.letter, off: 0, depth: 0.03 }).forEach((n) => put(n, 'ghost-letter'));
  }
  // on the roof: the tank, the stair's head, the shop's extractors
  put(prefab('water-tank-tower', 128, 214.5, {}, ROOF), 'tank');
  put(box(106, 212, 111, 217, ROOF, ROOF + 3, K.pier), 'bulkhead');
  put(box(105.8, 211.8, 111.2, 217.2, ROOF + 3, ROOF + 3.2, K.stone), 'bulkhead-cap');
  for (const [k, z] of [228, 238, 248].entries()) {
    put(box(116 + k, z, 119 + k, z + 2.4, ROOF, ROOF + 1.5, K.shutter), 'unit');
    put(drawn(116.4 + k, z + 0.4, 118.6 + k, z + 2, ROOF + 1.5, ROOF + 1.7, K.housing), 'unit-fan');
  }
  // the paint booth's stack, up the east side
  put(box(X1 - 2.2, 238, X1 - 1.4, 238.8, ROOF, ROOF + 4.5, K.shutter), 'stack');
  return D.out;
}
