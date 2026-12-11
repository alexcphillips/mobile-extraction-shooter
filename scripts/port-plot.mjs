// The harbor plot (the user's call: the open run from the Old Quay north to the Back Lane and
// the Maintenance Facility needed something): the image's walled plot between the harbor street
// and the ring road, used by gen-port.mjs. The roads moved when the map was scaled, so the ring
// road now crosses where the image's row of sheds stood; what's left is a wedge, deeper toward
// the south road. Three unlike pieces in it (the user's rule: asymmetry and unique buildings):
//
// - Two lock-ups at the wedge's narrow west end, each its own width, depth and height: the wide
//   one an open garage with a car in it, the other a store with a door front and back, so the
//   pair is a way through from the ring road to the harbor street.
// - The café at the deep east end, where the image's hut stands by the south road: its door to
//   the road and a back door to the garden, so it's a way through, never a trap.
// - The garden between them, under the image's trees: a garden wall toward the ring road with a
//   gap in it, a low wall along the harbor street with a gate, the café's tables.
//
// Built in one frame: the map's axes, origin at world (215, 305). Loot: scripts/port-loot.mjs.
import { box, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w) => ({ axis, c, at, w, y: 1, h: 1.2, glass: C['ship-glass'] });

/** Where the plot's frame sits in the map. */
export const PLOT_AT = [215, 305];

/** The plot's rooms (its outside's dressing reads them, scripts/port-plot-exterior.mjs). */
export const PLOT_ROOMS = {
  lockupA: { r: [-16.5, -4, -9.5, 2.5], yb: 0, yt: 3.2 },
  lockupB: { r: [-9.5, -3.2, -3, 1.5], yb: 0, yt: 2.7 },
  cafe: { r: [6.5, -2.5, 15.5, 5], yb: 0, yt: 3.2 },
};
export const PLOT_LOCKUP_COLOR = '#b8ad98';

export function harborPlot({ C }) {
  const out = [];
  const wall = '#9a9488';

  // The lock-ups: A (x −16.5..−9.5) wide and tall, open to the ring road; B (x −9.5..−3)
  // shallower and lower, a door each side.
  const hB = 2.7;
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [PLOT_ROOMS.lockupA, PLOT_ROOMS.lockupB],
      openings: [
        { axis: 'x', c: 2.5, at: -13, w: 3.2, y: 0, h: 2.6 },
        { axis: 'x', c: 1.5, at: -6, w: 1.2, y: 0, h: 2.1, door: doorOf(C, 'Lock-up front') },
        { axis: 'x', c: -3.2, at: -7.8, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Lock-up back') },
        win(C, 'x', -4, -13, 1.6),
        win(C, 'z', -3, -0.8, 1.2),
      ],
      inside: C['ship-inside'],
      outside: PLOT_LOCKUP_COLOR,
    }),
  );
  // lock-up A's gabled roof is its outside's (port-plot-exterior.mjs)
  out.push(ided('plot-lockup-b-roof', box(-9.5, -3.5, -2.7, 1.8, hB, hB + 0.2, '#8a4f2f')));
  out.push(prefab('car', -13, -0.9, { id: 'plot-lockup-car' }));
  out.push(prefab('tool-chest', -15.9, -3.4, { id: 'plot-lockup-tools', yaw: 90 }));
  out.push(prefab('metal-shelving', -3.6, -1, { id: 'plot-lockup-shelf', yaw: -90 }));
  out.push(prefab('duffle-bag', -15.95, 1.35, { id: 'plot-lockup-duffle', yaw: 75 }));
  // the store: firewood racked along the far wall, split here
  out.push(prefab('firewood-rack', -9.1, -1.75, { id: 'plot-lockup-wood-1', yaw: 90 }));
  out.push(prefab('firewood-rack-low', -9.1, 0.25, { id: 'plot-lockup-wood-2', yaw: 90 }));
  out.push(prefab('firewood-rack-low', -5.4, -2.82, { id: 'plot-lockup-wood-3' }));
  out.push(prefab('chopping-block', -4.2, 0.7, { id: 'plot-lockup-block', yaw: -35 }));

  // The café (x 6.5..15.5, z −2.5..5): the door east to the south road, the back door west to
  // the garden, a wide window to the south.
  out.push(
    ...roomWalls({
      floor: '#8f7a5e',
      rooms: [PLOT_ROOMS.cafe],
      openings: [
        { axis: 'z', c: 15.5, at: 2.6, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Café front') },
        { axis: 'z', c: 6.5, at: 0.4, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Café back') },
        win(C, 'x', 5, 11, 3.2),
        win(C, 'x', -2.5, 13.6, 1.4),
        win(C, 'z', 15.5, -0.8, 1.2),
      ],
      inside: '#d8cdb8',
      outside: C.offices,
    }),
  );
  // the café's gabled roof is its outside's (port-plot-exterior.mjs)
  // the counter with the servery behind it on the back wall, the booths under the window, a
  // table in each corner by the road
  out.push(prefab('cafe-counter', 10.6, -0.6, { id: 'plot-cafe-counter' }));
  out.push(prefab('cafe-back-counter', 10.7, -2.1, { id: 'plot-cafe-back' }));
  out.push(
    prefab('menu-board', 10.7, -2.39, { id: 'plot-cafe-menu', colors: { board: '#3a3430' } }, 1.75),
  );
  out.push(prefab('fridge-v2', 7.0, -1.7, { id: 'plot-cafe-fridge' }));
  out.push(prefab('booth-seat', 8.6, 3.75, { id: 'plot-cafe-booth-1' }));
  out.push(prefab('booth-seat', 10.9, 3.75, { id: 'plot-cafe-booth-2' }));
  out.push(prefab('cafe-table', 13.9, 4.1, { id: 'plot-cafe-table-1', yaw: 90 }));
  out.push(prefab('cafe-table', 14.3, -0.9, { id: 'plot-cafe-table-2' }));

  // The garden: its wall toward the ring road with a gap, the wall from the café's corner to
  // it, the low wall along the harbor street with a gate (low enough to vault), the terrace.
  out.push(ided('plot-wall-s1', box(-2.5, 9.4, 0.5, 9.65, 0, 1.9, wall)));
  out.push(ided('plot-wall-s2', box(2.5, 9.4, 6.65, 9.65, 0, 1.9, wall)));
  out.push(ided('plot-wall-e', box(6.4, 5, 6.65, 9.4, 0, 1.9, wall)));
  out.push(ided('plot-wall-n1', box(-3, -4.3, 0.5, -4.05, 0, 0.9, wall)));
  out.push(ided('plot-wall-n2', box(2.5, -4.3, 6.5, -4.05, 0, 0.9, wall)));
  out.push(prefab('food-court-table', 3.6, -1.2, { id: 'plot-terrace-table-1' }));
  out.push(prefab('food-court-table', 3.4, 2.4, { id: 'plot-terrace-table-2' }));
  out.push(prefab('mall-bench', -0.8, 7.6, { id: 'plot-garden-bench' }));
  return out;
}

/**
 * The ring road's south verge across from the plot, where the run north from the Old Quay
 * meets the road (the user's call): a bus shelter along the road, eye-height cover to stop
 * at before crossing, and two trees in the open middle of the image's wooded triangle (the
 * random woods can't reach it: they keep clear of the Old Quay's pieces). In map coordinates.
 */
export function ringVerge() {
  return [
    // its open side to the road, its roof clear of the lane
    prefab('ad-shelter', 213.7, 329.4, { id: 'verge-bus-shelter', yaw: 157.6 }),
    prefab('broadleaf-tree', 207.5, 332, { id: 'verge-tree-1', yaw: 40 }),
    prefab('pine-tree', 219.6, 332.8, { id: 'verge-tree-2', yaw: 200 }),
  ];
}
