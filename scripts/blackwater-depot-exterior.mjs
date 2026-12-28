// The container depot's outsides (HB-2, after the bones; docs/exteriors.md), dressed from the walls
// blackwater-depot.mjs built. Used by gen-blackwater.mjs. The warehouse is y 0 its floor, the gate office
// y 0 the ground.
//
// - The two halls: ribbed sand-colored sheet under a sawtooth roof, its glass to the north, the
//   shape that says a works from across the shelf.
// - The offices at the north end: smooth pale panels behind a parapet, the stair's tower over the
//   corner, DEPOT toward the road.
// - The docks: a pad round each opening that closes on the trailer, a canopy down each row of them
//   with the docks' numbers on its edge.
// - The gate office: the same panels, small.
//
// Trims, ribs, glass and letters are drawn; pads, canopies, parapet and roof are solid, and every
// new top is out of a jump's reach.
import { DOCK, DOCKS, FLOOR, GATE, HALL } from './blackwater-depot-plan.mjs';
import { depotBones, depotGate, GATE_FLOOR, LOOK, TOP } from './blackwater-depot.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';

const C = { sheet: '#a89e86', rib: '#988e76', panel: '#c2bdac', green: '#3e5a50', letter: '#e6e1d2', roof: '#626a69', glass: '#9fb4b3', pad: '#2c2f31', frame: '#4b5553' };
const [X0, Z0, X1, Z1] = HALL;
const [OFFICE, T, DECK] = [216, 0.1, TOP + 0.3]; // the offices' south wall, half a wall, the roof slab's top
const LOW = r2(0.12 - DOCK); // the yard's paving

/** One bay of the sawtooth: a wall of glass to the north, the roof sloping down behind it. */
function tooth(put, z0, z1, h) {
  const [a, b] = [X0 - 0.1, X1 + 0.1];
  const wedge = (x0, x1, y0, dz, top, color) => ({ type: 'hull', pos: [r3((x0 + x1) / 2), DECK, r3(z0)], points: [x0, x1].flatMap((x) => [[0, y0], [0, y0 + top], [dz, y0]].map(([z, y]) => [r3(x - (x0 + x1) / 2), r3(y), r3(z)])), color });
  put(wedge(a, b, 0, z1 - z0, h, C.sheet), 'tooth');
  // the roof sheet over the slope, a hand's breadth proud of the cheeks
  const slope = [[-0.12, h + 0.02], [-0.12, h + 0.16], [z1 - z0 - 0.02, 0.16], [z1 - z0 - 0.02, 0.05]];
  put({ type: 'hull', pos: [r3((a + b) / 2), DECK, r3(z0)], points: [a - 0.2, b + 0.2].flatMap((x) => slope.map(([z, y]) => [r3(x - (a + b) / 2), r3(y), r3(z)])), color: C.roof }, 'roof');
  put(drawn(a + 0.4, z0 - 0.03, b - 0.4, z0, DECK + 0.45, DECK + h - 0.2, C.glass), 'glass');
  for (let i = 0; i <= 10; i++) {
    const x = a + 0.4 + (i * (b - a - 0.8)) / 10;
    put(drawn(x - 0.05, z0 - 0.07, x + 0.05, z0 - 0.03, DECK + 0.4, DECK + h - 0.15, C.frame), 'mullion');
  }
  put(drawn(a + 0.3, z0 - 0.09, b - 0.3, z0, DECK + 0.3, DECK + 0.45, C.frame), 'sill');
}

function warehouse(bones) {
  const D = dresser({ id: 'depot', nodes: bones, rooms: [{ r: HALL, yb: 0, yt: TOP }], colors: [LOOK.outside] });
  const { put } = D;
  /** The part of a face over the halls, and over the offices. */
  const cut = (f, a, b) => ({ ...f, a: Math.max(f.a, a), b: Math.min(f.b, b), ops: f.ops.filter((o) => o.b > a && o.a < b) });
  for (const f of D.faces) {
    const [halls, office] = f.alongZ ? [cut(f, OFFICE, Z1 + 1), cut(f, Z0 - 1, OFFICE)] : f.s > 0 ? [f, null] : [null, f];
    if (halls) {
      D.cover(halls, 0, TOP - 0.4, 0.04, C.sheet, 'sheet');
      D.ribs(halls, 0.05, TOP - 0.45, { step: 0.8, w: 0.12, p: 0.08, color: C.rib, clear: 0.12 });
      D.skin(halls, halls.a, halls.b, TOP - 0.4, TOP, 0.12, C.green, 'eaves');
    }
    if (office) {
      D.cover(office, 0, FLOOR - 0.25, 0.05, C.panel, 'panel');
      D.skin(office, office.a, office.b, FLOOR - 0.25, FLOOR + 0.15, 0.1, C.green, 'band');
      D.cover(office, FLOOR + 0.15, TOP, 0.05, C.panel, 'panel');
    }
    const docks = f.alongZ ? (o) => o.w > 2.9 && o.bottom < 0.5 : () => false;
    D.trims({ ...f, ops: f.ops.filter((o) => !docks(o)) }, { color: C.green, w: 0.1, p: 0.1 });
    D.bars(f, { color: C.frame, pane: 1.25, cross: false });
    for (const o of f.ops) if (o.door && o.w < 1.7) D.skin(f, o.a - 0.35, o.b + 0.35, o.top + 0.25, o.top + 0.35, 1.2, C.green, 'canopy');
  }
  D.corners(cornersOf(HALL), 0, TOP - 0.4, C.green);

  // the halls' sawtooth: five bays, two over the sorting hall and three over the racks and the cage
  const bay = (Z1 + T - OFFICE - 0.1) / 5;
  for (let i = 0; i < 5; i++) tooth(put, OFFICE + 0.1 + i * bay, OFFICE + 0.1 + (i + 1) * bay, 2.5);
  // the offices' flat roof: parapet and coping, the stair's tower at the corner, three condensers in a line
  const wall = (x0, z0, x1, z1) => {
    put(box(x0, z0, x1, z1, DECK, DECK + 1.1, C.panel), 'parapet');
    put(drawn(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, DECK + 1.1, DECK + 1.2, C.green), 'coping');
  };
  const tower = [X0 - 0.1, Z0 - 0.1, 155.1, 211.1];
  wall(tower[2] + 0.06, Z0 - 0.1, X1 - 0.16, Z0 + 0.1);
  wall(X1 - 0.1, Z0 - 0.1, X1 + 0.1, OFFICE - 0.06);
  wall(X0 - 0.1, tower[3] + 0.06, X0 + 0.1, OFFICE - 0.06);
  put(box(...tower, DECK, DECK + 3.4, C.panel), 'tower');
  put(drawn(tower[0] - 0.15, tower[1] - 0.15, tower[2] + 0.15, tower[3] + 0.15, DECK + 3.4, DECK + 3.65, C.green), 'tower');
  for (const y of [0.9, 1.3, 1.7, 2.1]) put(drawn(151.4, tower[1] - 0.04, 153.6, tower[1], DECK + y, DECK + y + 0.22, C.frame), 'louver');
  for (const [k, x] of [160, 165, 170].entries()) put(prefab('rooftop-condenser', x, 210.5, { id: `depot-condenser-${k + 1}` }, DECK), 'condenser');

  // the docks: pads, and the canopy with their numbers
  DOCKS.forEach(([x, z, what], k) => {
    const s = x === X0 ? -1 : 1;
    const deep = what === 'trailer' ? 0.12 : 0.24; // a parked trailer's rear stands closer than one with its lip out
    const at = (u0, u1, y0, y1, p0, p1, color, make) => {
      const [p, q] = [x + s * (T + p0), x + s * (T + p1)].sort((m, n) => m - n);
      put(make(p, z + u0, q, z + u1, y0, y1, color), 'dock');
    };
    for (const side of [-1, 1]) {
      at(...[side * 1.24, side * 1.75].sort((m, n) => m - n), 0, 2.86, 0, deep, C.pad, box);
      at(...[side * 1.95, side * 1.8].sort((m, n) => m - n), 0, 3.4, 0, 0.12, C.green, drawn);
      at(...[side * 0.7, side * 1.1].sort((m, n) => m - n), -0.5, -0.12, 0, 0.12, C.pad, drawn); // bumpers under the sill
    }
    at(-1.75, 1.75, 2.86, 3.4, 0, deep, C.pad, box);
    D.letters(D.face(s < 0 ? '-x' : '+x', 1), String(k + 1), z, 3.86, 0.1, C.letter, 1.62);
  });
  for (const s of [-1, 1]) for (const [a, b] of [[217.6, 233.4], [240.8, 251.2]]) {
    const [p, q] = [(s < 0 ? X0 : X1) + s * (T + 0.09), (s < 0 ? X0 : X1) + s * (T + 1.6)].sort((m, n) => m - n);
    put(box(p, a, q, b, 3.8, 4.42, C.green), 'dock-canopy');
  }

  // names: toward the road, over the ramp, and at the three doors
  D.letters(D.face('+x', 1), 'DEPOT', 211, 5.1, 0.42, C.green, 0.06);
  D.sign(D.face('+z', 1), 'GOODS IN', 162.5, 4.3, 0.16, { board: C.green, color: C.letter, p: 0.14 });
  D.sign(D.face('-z', 1), 'DISPATCH', 166.2, 2.85, 0.1, { board: C.green, color: C.letter, p: 0.14, pad: 0.16 });
  D.sign(D.face('-x', 1), 'STAFF', 213.5, 2.85, 0.1, { board: C.green, color: C.letter, p: 0.14, pad: 0.16 });
  D.sign(D.face('-x', 1), 'RETURNS', 261, 2.85, 0.1, { board: C.green, color: C.letter, p: 0.14, pad: 0.16 });
  // the ramp's rails
  for (const [k, x] of [160.77, 164.23].entries()) D.out.push(...railing(`depot-ramp-rail-${k + 1}`, [x, Z1 + 0.25], [x, 273.8], 0, C.frame, LOW));
  return D.out;
}

function gateOffice(bones) {
  const D = dresser({ id: 'depot-gate', nodes: bones, rooms: [{ r: GATE, yb: 0, yt: 3 }], colors: [LOOK.outside] });
  for (const f of D.faces) {
    D.cover(f, GATE_FLOOR, 0.7, 0.07, C.green, 'base');
    D.cover(f, 0.7, 3, 0.04, C.panel, 'panel');
    D.trims(f, { color: C.green, w: 0.08, p: 0.09 });
    D.bars(f, { color: C.frame, pane: 1.3, cross: false });
    for (const o of f.ops) if (o.door) D.skin(f, o.a - 0.3, o.b + 0.3, o.top + 0.2, o.top + 0.3, 0.9, C.green, 'canopy');
  }
  const [a, b, c, d] = GATE.map((v, i) => v + (i < 2 ? -0.44 : 0.44));
  for (const r of [[a, b, c, b + 0.04], [a, d - 0.04, c, d], [a, b + 0.04, a + 0.04, d - 0.04], [c - 0.04, b + 0.04, c, d - 0.04]]) D.put(drawn(...r, 2.95, 3.35, C.green), 'fascia');
  D.put(box(200, 208.5, 202, 210, 3.25, 3.95, C.frame), 'plant');
  D.sign(D.face('+x', 1), 'GATE', 211, 3.35, 0.14, { board: C.green, color: C.letter, p: 0.5, pad: 0.2 });
  return D.out;
}

/** The warehouse's outside, y 0 its floor. */
export const depotExterior = (bones = depotBones()) => warehouse(bones);
/** The gate office's, y 0 the ground. */
export const depotGateExterior = (bones = depotGate()) => gateOffice(bones);
