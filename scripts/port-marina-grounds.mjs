// The marina's grounds (docs/exteriors.md), used by gen-port.mjs, in the marina's frame
// (scripts/port-marina.mjs: x along the east road, east; z across it, toward the inlet).
//
// - The car and trailer park across the road (north): the berth-holders' boats on their road
//   trailers in a row, a few cars, the aisle to the road; timber bollards along the road with
//   one way in, and the lot's sign. The field's tree is kept, in a planted island. The
//   trailers are eye-height cover across the open field north of the road.
// - East of the yard, before the East extraction: the marina's store container, two boats
//   on trailers waiting to come in, the yard security cabin by the shore: the last cover on
//   the way out, none of it closing the road.
// - By the office: the gas cage and the bins in the alley, an A-board at the chandlery.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { FLOOR_TOP, union } from './mapkit/rooms.mjs';
import { MARINA_LOOK } from './port-marina.mjs';

/** The east road's north edge, x 0..46 (from the map's road). */
const roadNorth = (x) => -26 + x * 0.133;

export function marinaGrounds() {
  const out = [];
  const L = MARINA_LOOK;
  let k = 0;
  const add = (node, name) => out.push({ id: `marina-gr-${name}-${++k}`, ...node });
  const put = (name, x, z, id, yaw = 0, extra = {}) =>
    out.push(prefab(name, x, z, { id: `marina-gr-${id}`, ...(yaw ? { yaw } : {}), ...extra }));

  // ---------------------------------------------------------------- the car and trailer park
  const [LX0, LX1, LZ0] = [1, 31, -40];
  const island = [4.9, -39.3, 7.9, -36.3]; // round the field's tree
  for (let x = LX0; x < LX1; x += 3)
    for (const b of union([[x, LZ0, x + 3, roadNorth(x) - 0.4]], [island], 0, FLOOR_TOP, L.yard, {
      collide: false,
    }))
      add(b, 'lot');
  // the tree's planted island: a kerb round it
  const [ix0, iz0, ix1, iz1] = island;
  for (const [x0, z0, x1, z1] of [
    [ix0, iz0, ix1, iz0 + 0.15],
    [ix0, iz1 - 0.15, ix1, iz1],
    [ix0, iz0 + 0.15, ix0 + 0.15, iz1 - 0.15],
    [ix1 - 0.15, iz0 + 0.15, ix1, iz1 - 0.15],
  ])
    add(box(x0, z0, x1, z1, 0, 0.15, L.concrete), 'kerb');
  // the boats on their trailers in a row, hitches to the aisle; cars at the west end
  for (const [j, [x, yaw, hull, anti]] of [
    [10.5, 0, '#e8e6e0', '#2f4a5c'],
    [13.7, 2, '#e8e6e0', '#7a3b2e'],
    [20.1, -1, '#2f4a3a', '#26282b'],
    [26.5, 1, '#e8e6e0', '#2f4a5c'],
    [29.7, -2, '#c96a2a', '#26282b'],
  ].entries())
    put('boat-on-trailer', x, -35.0, `trailer-${j + 1}`, yaw, {
      colors: { hull, antifoul: anti },
    });
  put('car', 23.3, -34.2, 'lot-car-1', 0, { colors: { paint: '#5e6f78' } });
  put('car', 2.4, -33.5, 'lot-car-2', 180);
  put('car', 5.2, -33.2, 'lot-car-3', 180, { colors: { paint: '#8a8f84' } });
  // timber bollards along the road, one way in
  for (let x = LX0 + 0.5; x < LX1; x += 2) {
    if (x > 12.5 && x < 19.5) continue;
    const z = roadNorth(x) - 0.3;
    add(box(x - 0.09, z - 0.09, x + 0.09, z + 0.09, 0, 0.8, '#6e5038'), 'bollard');
  }
  // the lot's sign by its way in
  {
    const [sx, sz] = [11.6, roadNorth(11.6) - 0.6];
    add(box(sx - 0.06, sz - 0.06, sx + 0.06, sz + 0.06, 0, 2.2, L.steel), 'sign-post');
    const text = 'MARINA PARKING';
    const cell = 0.045;
    const len = textLength(text, cell);
    add(
      drawn(sx - len / 2 - 0.15, sz + 0.06, sx + len / 2 + 0.15, sz + 0.1, 1.6, 2.1, L.sign),
      'sign',
    );
    paint(text, { at: [sx, 1.72, sz + 0.1], out: [0, 1], cell, color: L.white, off: 0.01 }).forEach(
      (b) => add(b, 'sign-letter'),
    );
  }

  // ---------------------------------------------------------------- east of the yard
  put('shipping-container-closed-doors', 52.5, -6.5, 'store', 90);
  put('boat-on-trailer', 50.0, 4.0, 'waiting-1', 10, { colors: { hull: '#e8e6e0' } });
  put('boat-on-trailer', 54.6, 2.2, 'waiting-2', -8, { colors: { hull: '#26405f' } });

  // ---------------------------------------------------------------- by the office
  put('gas-cylinder-cage', -30.0, -1.6, 'gas', 90);
  put('wheelie-bin', -30.0, -10.6, 'bin-1', 90);
  put('wheelie-bin', -30.0, -9.7, 'bin-2', 90);
  put('a-board', -23.4, -12.9, 'a-board');
  return out;
}
