// The Customs Office's grounds (docs/exteriors.md → Grounds round a building), used by
// gen-port.mjs: in the building group's frame (port-customs.mjs), placed with it. Dressed by
// what the place is, a customs post on a port's ring road, and laid out so no strip is one
// line end to end (eye-height pieces from alternate sides). The paving under it is the map's
// Paving group's (gen-port.mjs customsPaving), square to the buildings out to the roads.
//
// - The front, on the upper avenue: the public's side. Visitors' parking along the avenue
//   (cars parked along it, the door's axis kept clear), planters either side of the way to the
//   doors, a bench, lamps, the Customs sign on a low plinth. In front of the shed, a truck
//   queuing for the drive-through, its lane coned, the STOP sign.
// - The search yard between the buildings (under the bridge): a run between cover, since the
//   house's west hall looks down on it. Its showpiece, a smuggler's car stripped on stands
//   (a quest spot in waiting); a container under search you run through; the guard booth and
//   barrier at the avenue.
// - The west verge, between the shed and the ring road: the shed's side yard, a skip and
//   empty pallets against its wall, pallets and a container waiting on the road side, the
//   breach's way to the Substation kept clear; a floodlight mast at the corner.
// - The impound lot, north of both buildings where the old wing stood: seized vehicles in
//   uneven rows, a seized boat, containers, lamps (no office cabin: no portacabins on Port).
// - The east strip, by the center road: staff parking along it, the smoking shelter and bins
//   by the staff door, the door and the fire escape's foot kept clear.
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { CUSTOMS_LOOK } from './port-customs-exterior.mjs';

/** @param {{ C: Record<string, any> }} h */
export function customsGrounds() {
  const n = [];
  const put = (pf, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(pf, r2(x), r2(z), { id, ...(yaw ? { yaw } : {}), ...extra }, r2(y)));
  const ided = (id, node) => n.push({ id, ...node });
  const L = CUSTOMS_LOOK;

  // ---------------------------------------------------------------- the front
  // nose-in bays off the avenue, either side of the doors' axis (x 236) for visitors and by
  // the shed for drivers: each car spans the forecourt's depth, so it breaks its run
  for (const [k, x] of [195.2, 197.8, 219.5, 222.1, 249.9, 252.5].entries())
    put('car', x, 132.6, `customs-grounds-visitor-car-${k + 1}`, k % 2 ? 180 : 0);
  put('dead-planter', 232.2, 127.3, 'customs-grounds-planter-1');
  put('dead-planter', 239.8, 127.3, 'customs-grounds-planter-2');
  // the visitors' shelters either side of the way to the doors
  put('ad-shelter', 230.6, 130.4, 'customs-grounds-shelter-1', 90);
  put('ad-shelter', 241.4, 130.4, 'customs-grounds-shelter-2', -90);
  put('mall-bench', 227, 126.1, 'customs-grounds-bench');
  for (const [k, x] of [221, 229, 243, 251].entries())
    put('street-lamp', x, 133.2, `customs-grounds-lamp-${k + 1}`);
  // the Customs sign on its low stone plinth, by the way in (waist cover, solid)
  ided('customs-grounds-sign-plinth', box(224.2, 130.2, 227.8, 130.8, 0, 0.9, L.stone));
  n.push(
    ...paint('CUSTOMS', { at: [226, 0.17, 130.8], out: [0, 1], cell: 0.11, color: L.burgundy }).map(
      (b, k) => ({ id: `customs-grounds-sign-${k + 1}`, ...b }),
    ),
  );
  // a truck queuing for the shed's south drive-through, its lane coned, the STOP sign
  put('container-truck', 181.5, 132.5, 'customs-grounds-queue-truck', 180);
  for (const [k, z] of [128.5, 131, 133.5].entries())
    put('traffic-cone', 178, z, `customs-grounds-queue-cone-${k + 1}`);
  for (const [k, x] of [175.6, 177.4].entries())
    ided(
      `customs-grounds-stop-post-${k + 1}`,
      box(x - 0.05, 128.95, x + 0.05, 129.05, 0, 3, L.trim),
    );
  ided('customs-grounds-stop-board', drawn(175.4, 129.05, 177.6, 129.1, 2.1, 3, L.burgundy));
  n.push(
    ...paint('STOP', { at: [176.5, 2.27, 129.1], out: [0, 1], cell: 0.11, color: '#efeadc' }).map(
      (b, k) => ({ id: `customs-grounds-stop-${k + 1}`, ...b }),
    ),
  );

  // ---------------------------------------------------------------- the search yard
  // Between the shed and the house, under the bridge. The house's west hall looks down on it
  // through its windows, so the crossing is a run between cover, set from alternate sides.
  // On the paving (the car's tarp and packets lie on the ground, under it otherwise).
  put('smuggler-car-stripped', 207, 117.5, 'customs-yard-car', 0, 0.03);
  put('shipping-container-open-no-doors', 207, 94, 'customs-yard-container');
  put('guard-booth', 214.2, 121.6, 'customs-yard-booth', -90);
  put('boom-barrier-post', 199.4, 124, 'customs-yard-barrier-post');
  put('boom-barrier', 199.4, 124, 'customs-yard-barrier');
  // anti-ram blocks either side of the yard's mouth, out on the forecourt
  for (const [k, x, z] of [
    [1, 197.4, 125.6],
    [2, 197.4, 127.1],
    [3, 216.8, 125.6],
    [4, 216.8, 127.1],
  ])
    put('barrier-block', x, z, `customs-yard-block-${k}`);
  for (const [k, x, z, yaw] of [
    [1, 201.6, 100.5, 20],
    [2, 212.6, 89.5, -25],
    [3, 212.4, 101.5, 10],
    [4, 202.2, 112.5, -15],
    [5, 201.8, 86, 0],
  ])
    put('jersey-barrier', x, z, `customs-yard-barrier-${k}`, yaw);
  put('tire-stack', 211.8, 112.4, 'customs-yard-tires');
  // a van waiting its turn along the house side, so the yard's east edge isn't one line
  put('box-van', 213.3, 96.5, 'customs-yard-van');
  for (const [k, x, z] of [
    [1, 204.2, 111.2],
    [2, 209.8, 111.4],
    [3, 204, 123],
  ])
    put('traffic-cone', x, z, `customs-yard-cone-${k}`);

  // ---------------------------------------------------------------- the west verge
  // the shed's side yard: against its wall a skip and empty pallets, on the road side pallets
  // and a container waiting for the hall; the breach (z 99..103) and its rubble kept clear
  put('skip-bin', 166.9, 86.5, 'customs-grounds-skip', 90);
  put('pallet-stack-empty', 167.9, 109.6, 'customs-grounds-pallets-1');
  put('pallet-stack-empty', 167.9, 110.8, 'customs-grounds-pallets-2');
  put('pallet-stack-empty', 159.6, 92, 'customs-grounds-pallets-3');
  put('pallet-stack-empty', 160.82, 92, 'customs-grounds-pallets-4');
  put('shipping-container-closed-doors', 160.2, 117.5, 'customs-grounds-verge-container');
  put('flood-light', 167, 79.4, 'customs-grounds-flood-nw');

  // ---------------------------------------------------------------- the impound lot
  // North of both buildings: seized vehicles parked in uneven rows, a seized boat on its
  // trailer. Cover for the run between the shed's north drive-through and
  // the house's service door, with a lane left clear of the shed's.
  for (const [k, pf, x, z, yaw] of [
    [2, 'car', 198.2, 72, 8],
    [3, 'car', 203, 73.4, -6],
    [4, 'boat-on-trailer', 215, 70.5, 90],
    [5, 'box-van', 228, 73.8, 90],
    [6, 'car', 238.5, 73.2, 20],
    // the north row, nearer the ring road: more seized cars, a trailer with its container
    [8, 'box-van', 191.5, 64.8, 0],
    [9, 'flatbed-trailer', 225.6, 68.2, 90],
    [10, 'shipping-container-closed-doors', 244.5, 66.9, 0],
    [11, 'car', 251, 65.4, 0],
    [12, 'shipping-container-closed-doors', 204, 64.5, 0],
    [7, 'car', 248, 73.6, -10],
  ])
    put(pf, x, z, `customs-impound-${k}`, yaw);
  // the three pines the lot was paved round (the map's Trees group) stand in soil pits
  for (const [k, x, z] of [
    [1, 212.36, 59.98],
    [2, 232.63, 62.97],
    [3, 231.11, 59.18],
  ]) {
    ided(
      `customs-impound-pit-${k}`,
      drawn(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 0.04, 0.05, '#4a3f33'),
    );
    ided(`customs-impound-pit-${k}-kerb`, drawn(x - 1, z - 1, x + 1, z + 1, 0.03, 0.035, L.stone));
  }
  // the trailer's seized container, still on it
  put('shipping-container-closed-doors', 225.6, 68.2, 'customs-impound-trailer-box', 90, 1.45);
  // no office cabin (the user's call: no portacabins on the Port)
  // a seized container set down in the lane along the buildings, ending its long line
  put('shipping-container-closed-doors', 220, 77.3, 'customs-impound-container', 90);
  put('box-van', 196, 77.6, 'customs-impound-van', -90);
  put('jersey-barrier', 209.5, 77.6, 'customs-impound-barrier');
  // anti-ram blocks along the lot's north edge, clear of the trees and of the lane out of
  // the shed's north drive-through (x 176..187)
  for (const [k, x] of [216.6, 229].entries())
    put('barrier-block', x, 61.8, `customs-impound-block-${k + 1}`);
  for (const [k, x, z] of [
    [1, 207, 64.5],
    [2, 236, 64.5],
  ])
    put('street-lamp', x, z, `customs-impound-lamp-${k}`);

  // ---------------------------------------------------------------- the east strip
  // staff parking along the center road; the smoking shelter and bins by the staff door
  // (z 100), the door and the fire escape's foot (z 106.5, x 256..257.6) kept clear
  put('car', 259.2, 86, 'customs-grounds-staff-car-1');
  put('car', 259.2, 121, 'customs-grounds-staff-car-2', 180);
  put('car', 258.9, 93.5, 'customs-grounds-staff-car-3');
  put('smoking-shelter', 259.3, 104, 'customs-grounds-smoking', 90);
  for (const [k, x] of [257, 257.8].entries())
    put('wheelie-bin', x, 83.2, `customs-grounds-bin-${k + 1}`);
  put('street-lamp', 260.6, 112.5, 'customs-grounds-lamp-e');
  return n;
}
