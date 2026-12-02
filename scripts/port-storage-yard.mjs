// The storage sheds' yard (the user's call: the huts there were a poor row and went; the
// ground south of the sheds, down to the quay the moored ship lies at, is the sheds' working
// yard instead), used by gen-port.mjs. Everything is placed on purpose, none at random.
//
// Laid out in Shed 2's frame (u along the sheds' fronts, east +; v from Shed 2's middle
// toward the water), so the yard's rows share the sheds' grid:
// - Shed 2's two goods doors keep a clear lane out to the yard; Shed 1's open bay has its
//   pallets being worked by a forklift.
// - The long line down the sheds' fronts is broken every 15-20 m by something standing in
//   the front band (a forklift, a cable drum, a life-raft rack, a container end-on), each
//   leaving a lane along the fronts.
// - The middle of the yard holds the ship's spares: a propeller in its cradle, an open
//   container to walk through, a stacked one along the quay's line, life-raft racks.
// - The quay's edge: bollards, the anchor and its chain, mooring buoys brought ashore.
import { box, prefab } from './mapkit/nodes.mjs';

/** Shed 2's front (its south wall's outer face) in its frame. */
const FRONT = 16.9;

/**
 * The yard's nodes in Shed 2's frame. `quay` is the quay's edge as [u, v] points, west to
 * east; `color` the bollards' color.
 */
export function storageYard({ quay, color }) {
  const n = [];
  const at = (name, u, v, yaw, id, y = 0) =>
    n.push(prefab(name, u, v, { id: `yard-${id}`, yaw }, y));
  /** The quay's edge v at u, by the points. */
  const edge = (u) => {
    for (let k = 1; k < quay.length; k++) {
      const [u0, v0] = quay[k - 1];
      const [u1, v1] = quay[k];
      if (u <= u1 || k === quay.length - 1) return v0 + ((u - u0) / (u1 - u0)) * (v1 - v0);
    }
    return quay[0][1];
  };

  // Shed 1's bay: pallets being worked, the forklift backing out with a load.
  at('forklift', -40, FRONT + 7.5, 160, 'forklift-1');
  at('pallet-variation-1', -44.5, FRONT + 10.5, 4, 'pallet-1');
  at('pallet-variation-2', -42, FRONT + 11.2, -10, 'pallet-2');
  at('wood-pallet-boxes', -35.5, FRONT + 9.5, 12, 'crates-1');
  at('tool-chest', -46.8, FRONT + 8.4, 90, 'tools');

  // The front band, west to east: something every 15-20 m, a lane left along the fronts.
  at('wood-pallet-boxes', -24.5, FRONT + 4.6, 0, 'crates-2');
  at('cable-drum', -5, FRONT + 5.2, 90, 'drum-1');
  at('cable-drum-small', -2.9, FRONT + 6.6, 0, 'drum-2');
  at('liferaft-rack', 13.5, FRONT + 4.2, 0, 'rafts-1');
  // a container end-on to the fronts, a lane past its north end
  at('shipping-container-closed-doors', 30, FRONT + 8.2, 0, 'container-1');

  // The middle: the ship's spares, staggered so no line runs the yard's length.
  at('ship-propeller', -29, FRONT + 16, 20, 'propeller');
  // an open container along the yard, to walk through
  at('shipping-container-open-no-doors', -15.5, FRONT + 14.5, 90, 'container-2');
  at('liferaft-rack', -6.5, FRONT + 17.5, 0, 'rafts-2');
  at('liferaft-rack', -4.2, FRONT + 19.4, 6, 'rafts-3');
  // the user's arrangement: a stacked pair with one turned askew on top, an open container
  // toward the quay, forklifts working them
  at('forklift', 13.5, 37.5, -55, 'forklift-2');
  at('shipping-container-stacked', 5.5, 37.9, 90, 'container-3');
  at('shipping-container-stacked', 4, 32, 90, 'container-4');
  at('shipping-container-closed-doors', 4.5, 35, -165, 'container-5', 2.8);
  at('shipping-container-open-no-doors', 8.5, 40.92, 90, 'container-6');
  at('forklift', -14.5, 34, 90, 'forklift-3');
  for (const [k, du, dv] of [
    [1, 38.5, 19],
    [2, 39.3, 19.7],
    [3, 38.1, 20.4],
  ])
    at('steel-barrel', du, FRONT + dv, 0, `barrel-${k}`);

  // The quay's edge: bollards, uneven; the anchor and its chain; buoys brought ashore.
  [-47, -37.5, -25, -12, 0.5, 14, 27.5, 37].forEach((u, i) => {
    const v = edge(u) - 2.4; // on the last whole land cell, clear of the quay face
    n.push({
      id: `yard-bollard-${i + 1}`,
      ...box(u - 0.2, v - 0.2, u + 0.2, v + 0.2, 0, 0.5, color),
    });
  });
  at('ship-anchor', -42, edge(-42) - 4.5, 72, 'anchor');
  at('mooring-buoy', -33, edge(-33) - 3, 0, 'buoy-1');
  at('mooring-buoy', -9.5, edge(-9.5) - 3.4, 0, 'buoy-2');
  at('mooring-buoy', 21, edge(21) - 3.6, 0, 'buoy-3');
  return n;
}
