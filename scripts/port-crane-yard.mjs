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
// Loot: scripts/port-loot.mjs.
import { prefab } from './mapkit/nodes.mjs';

/** The tower crane's yard, in map meters. */
export function craneYard({ C }) {
  const n = [];
  // the gear down the wedge, its second stretch at 17.8°: across it is 72.2°, along it −17.8°
  const place = (id, name, x, z, yaw) => n.push(prefab(name, x, z, { id, yaw }));
  place('cy-weights', 'counterweight-stack', 424, 237, 72.2); // from the lane's side
  place('cy-beam', 'spreader-beam', 428.5, 238.6, -17.8); // waist, along the lane
  place('cy-mats', 'crane-mat-stack', 433, 231, 72.2); // from the wall's side
  place('cy-drum-1', 'cable-drum', 440, 238.5, 72); // the lane's side again
  place('cy-drum-2', 'cable-drum', 441.6, 236.6, 72);
  return n;
}
