// The fish smokehouse's grounds (docs/exteriors.md), used by gen-port.mjs, in the smokehouse's
// frame (x along the harbor street, the street on +z; scripts/port-smokehouse.mjs). The
// pavement in front is paved square to it out to the street by gen-port (mapkit/apron.mjs).
//
// - The shopfront: the A-board out on the pavement by the door, a bench against the yard's
//   wall for eating on the step, a street lamp at the gate.
// - The customers' parking: two bays on a hardstanding east of the yard's wall, off the
//   street, two cars in. The cars are low cover on the edge of the open ground to the east,
//   standing clear of the tree there.
// - The bus stop: a shelter on the street past the parking, on the pavement's run east.
// - The back: the fish-waste bins and the empty boxes waiting to be washed, against the
//   kilns' back wall, the yard's back gap kept clear.
import { box, drawn, prefab } from './mapkit/nodes.mjs';

export function smokehouseGrounds({ C, id, top }) {
  const out = [];
  const put = (name, x, z, pid, yaw = 0, y = 0, extra = {}) =>
    out.push(prefab(name, x, z, { id: `${id}-${pid}`, ...(yaw ? { yaw } : {}), ...extra }, y));
  const add = (node, pid) => out.push({ id: `${id}-${pid}`, ...node });

  // ---------------------------------------------------------------- the shopfront
  put('a-board', -6.3, 8.0, 'a-board');
  put('mall-bench', -0.6, 7.45, 'bench');
  put('street-lamp', 6.2, 8.9, 'lamp');

  // ---------------------------------------------------------------- the customers' parking
  // the hardstanding, square to the lot, out to the pavement; its bay lines
  add(box(10.15, -1.5, 16.9, 7.1, 0, top - 0.01, C.lot, { collide: false }), 'hardstanding');
  for (const [k, x] of [10.5, 13.2, 15.9].entries())
    add(
      drawn(x - 0.05, 0.2, x + 0.05, 5.4, top - 0.01, top + 0.005, '#d8d4c8'),
      `bay-line-${k + 1}`,
    );
  put('car', 11.85, 2.6, 'car-1', 180);
  put('car', 14.55, 3.2, 'car-2', 180, 0, { colors: { paint: '#5e6f78' } });

  // ---------------------------------------------------------------- the bus stop
  // on the street past the parking, facing it: eye-height cover in the open ground east of the
  // lot, on the pavement's run out from the shop
  put('ad-shelter', 26.0, 8.0, 'bus-shelter');

  // ---------------------------------------------------------------- the back
  put('wheelie-bin', 4.4, -7.65, 'bin-1', 180);
  put('wheelie-bin', 5.3, -7.65, 'bin-2', 180);
  put('fish-box-stack', 2.4, -7.75, 'empties-1');
  put('fish-box-stack', 0.4, -7.75, 'empties-2', 0, 0, {
    colors: { box: '#c96a2a', rim: '#a8551f' },
  });
  return out;
}
