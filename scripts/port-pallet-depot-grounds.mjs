// The pallet depot's grounds (docs/exteriors.md → Grounds round a building), used by
// gen-port.mjs. In the depot's frame (port-pallet-depot.mjs):
//
// - The lot paved square to the buildings, to the yard's fence and out toward the roads but
//   never onto them, a centimeter under the map's paving (in its color, so where the two
//   overlap they read as one).
// - The yard: the forklifts' gas cage against its east fence, well away from the kiln; a
//   no-smoking sign by the kiln; the depot's board on the fence by the vehicle gate.
// - The passage between the shed and the office: the bins, out of the doors' way.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { DEPOT_LOOK } from './port-pallet-depot-exterior.mjs';
import { FENCE } from './port-pallet-depot.mjs';

export function depotGrounds({ C, top }) {
  const n = [];
  let k = 0;
  const add = (node, name) => n.push({ id: `depot-gr-${name}-${++k}`, ...node });
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id: `depot-gr-${id}`, ...(yaw ? { yaw } : {}) }, y));

  // the paving, out to the center road's edge and kept off the roads either side: the
  // buildings' half out to the west road for
  // the trucks (its north-east corner held back from the road's bend), the kiln's side, the
  // yard to its fence
  const W = -13.2; // the center road's edge
  for (const [x0, z0, x1, z1] of [
    [W, -19.8, 9.5, 0],
    [9.5, -17.5, 11.35, 0],
    [W, 0, 10.9, 6.2],
    [W, 6.2, FENCE.e + 0.15, FENCE.s + 0.15],
  ])
    add(box(x0, z0, x1, z1, 0, top - 0.01, C.lot, { collide: false }), 'paving');

  // the yard
  put('gas-cylinder-cage', FENCE.e - 0.75, 19.2, 'gas-cage', -90);
  put('wheelie-bin', -9.8, -3.5, 'bin-1', 90);
  put('wheelie-bin', -9.8, -2.6, 'bin-2', 90);
  // the no-smoking sign on the kiln's yard side, on a post by its door
  add(box(1.3, 4.6, 1.42, 4.72, 0, 2.2, DEPOT_LOOK.black), 'sign-post');
  add(drawn(1.2, 4.35, 1.25, 5.45, 1.5, 2.1, DEPOT_LOOK.white), 'no-smoking');
  for (const [word, y] of [
    ['NO', 1.84],
    ['SMOKING', 1.6],
  ])
    paint(word, { at: [1.2, y, 4.9], out: [-1, 0], cell: 0.03, color: '#a83a2e' }).forEach((b) =>
      add(b, 'no-smoking-letter'),
    );
  // the depot's board on the fence by the vehicle gate
  const text = 'PALLET DEPOT';
  const cell = 0.05;
  const len = textLength(text, cell);
  const [bx, bz] = [FENCE.e + 0.06, 7.6]; // on the panel north of the gate, its face to the road
  add(
    drawn(
      bx,
      bz - len / 2 - 0.2,
      bx + 0.05,
      bz + len / 2 + 0.2,
      1.2,
      1.2 + 5 * cell + 0.3,
      DEPOT_LOOK.navy,
    ),
    'gate-board',
  );
  paint(text, { at: [bx + 0.05, 1.35, bz], out: [1, 0], cell, color: DEPOT_LOOK.white }).forEach(
    (b) => add(b, 'gate-letter'),
  );
  return n;
}
