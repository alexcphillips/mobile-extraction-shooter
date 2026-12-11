// The tower crane's yard (roadmap PT-12), used by gen-port.mjs, in map meters: the wedge
// between the Storage Sheds' precast wall along the east road and the crane lane, from the
// gate on the cross road to the sheds' frontage. The crane works the sheds, so its yard holds
// its own gear (docs/features/maps/port.md → the tower crane), placed by purpose:
//
// - No cabins by the gate (the user's call: no portacabins on the Port).
// - Down the wedge, the heavy-lift gear, eye-height pieces from the lane's side and the
//   wall's in turn so no line runs the wedge: spare counterweights, a stack of crane mats,
//   wire rope on its drums, with a spreader beam on trestles (waist) between. The lane stays
//   clear: its line is the road's.
//
// - The corner inside the gate, between the wall and the lane (the user's note: empty): the
//   crane's power and spares. Its generator set by the wall, its cable run out to the foot;
//   two spare lengths of mast lying by, as they'd be lifted on; its slings and hoists on a
//   rack, and counterweights by the gate, the cover there. All of it stands well off the
//   wall, so nothing is a step over it.
//
// Loot: scripts/port-loot.mjs.
import { along, prefab } from './mapkit/nodes.mjs';

/** The tower crane's yard, in map meters. */
export function craneYard() {
  const n = [];
  // the gear down the wedge, its second stretch at 17.8°: across it is 72.2°, along it −17.8°
  const place = (id, name, x, z, yaw) => n.push(prefab(name, x, z, { id, yaw }));
  place('cy-weights', 'counterweight-stack', 424, 237, 72.2); // from the lane's side
  place('cy-beam', 'spreader-beam', 428.5, 238.6, -17.8); // waist, along the lane
  place('cy-mats', 'crane-mat-stack', 433, 231, 72.2); // from the wall's side
  place('cy-drum-1', 'cable-drum', 440, 238.5, 72); // the lane's side again
  place('cy-drum-2', 'cable-drum', 441.6, 236.6, 72);
  // the corner inside the gate
  place('cy-genset', 'container-genset', 401.4, 226.2, -6);
  place('cy-mast-1', 'crane-mast-section', 407.2, 229.4, -18.4);
  place('cy-mast-2', 'crane-mast-section', 408.6, 225.9, -18.4);
  place('cy-weights-2', 'counterweight-stack', 398.4, 230.6, 80);
  place('cy-slings', 'hoist-rack', 412.2, 225.3, 160);
  place('cy-drum-3', 'cable-drum-small', 404.2, 232, 20);
  // the generator's cable, over the ground to the crane's foot
  for (const [k, a, b] of [
    [1, [403.6, 227.9], [405, 232.7]],
    [2, [405, 232.7], [411.4, 235.2]],
  ])
    n.push({
      id: `cy-cable-${k}`,
      ...along([a[0], 0.06, a[1]], [b[0], 0.06, b[1]], 0.1, 0.05, '#2c2d2e'),
    });
  return n;
}
