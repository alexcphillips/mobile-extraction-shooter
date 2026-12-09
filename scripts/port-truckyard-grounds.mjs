// The Truck Yard's grounds (roadmap PT-12d), used by gen-port.mjs, in map meters.
//
// - The lorry park: the paved triangle between the upper avenue, the docks road and the
//   Container Yard's south stacks, where trucks wait for the yard and the weighbridge. Three
//   trailers stand side by side, square to the yard's rows with lanes between them: a rig
//   with its tractor still on, ready to pull out for the junction, then two dropped. They
//   end the lines across the triangle and give the junction and the avenue a
//   counter-position from the lot. The Container Yard's ramp and the stacks' south faces
//   keep a lane.
// - The weighbridge: a container truck being weighed on the plate, eastbound, clear of the
//   hut's door and of the loose container past the plate's end.
//
// The north apron's line along the avenue is the road's own (features/maps/port.md → Main
// Warehouse), and the cross road's east verge is the Shipyard's grounds.
// No loot: loot is the user's to place.
import { prefab } from './mapkit/nodes.mjs';

const r2 = (v) => Math.round(v * 100) / 100;

/** The Truck Yard's grounds, in map meters. */
export function truckyardGrounds() {
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, r2(x), r2(z), { id: `tyg-${id}`, ...(yaw ? { yaw: r2(yaw) } : {}) }));

  // ---------------------------------------------------------------- the lorry park
  // facing south (+z, yaw 0) toward the avenue. The tractor's origin is its fifth wheel,
  // 4.41 m behind its front; the trailer's is 7.85 m behind that.
  const front = 145;
  put('semi-tractor', 382.5, front - 4.41, 'rig-tractor');
  put('reefer-trailer', 382.5, front - 4.41 - 7.85, 'rig-trailer');
  put('box-trailer', 390.5, 131.5, 'trailer-2');
  put('coil-trailer', 398, 134, 'trailer-3');

  // ---------------------------------------------------------------- the weighbridge
  // on the plate (its middle 360.6, 129.5, its length along yaw −13), facing east
  put('container-truck', 360.6, 129.5, 'weighed', 77);

  return out;
}
