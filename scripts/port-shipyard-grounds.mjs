// The Shipyard Workshop's grounds (docs/exteriors.md → Grounds round a building), used by
// gen-port.mjs, in the workshop's frame (scripts/port-shipyard.mjs: x along the hall, z
// across it, the hall's north wall at z −28.1, the strip's south wall at z 28.1, the bay's
// east wall at x 66.1). Placed by area, on purpose (no random scatter):
//
// - The north lot, between the hall and the Cargo Docks' long shed: the bulk gas compound
//   that feeds the plate shop's cutting (a tank and its vaporizer behind palisade, open
//   toward the hall), a scrap skip, and the image's trees between the two
//   big doors' aprons, which stay clear.
// - The east yard, the quay strip between the bay and the water: the ship's outfitting waiting
//   to go out to the slipway (no hull blocks: the user's call). Her mast on trestles, the
//   goliath's spreader beam, a drum of her cable, a frame.
// - The west apron, between the cross road and the delivery door: plate coming in on a trailer
//   parked to screen the door, a forklift, racked plate, a container off the strip, a shelter
//   by the west door, and a SHIPYARD sign where the docks road meets the cross road.
// - The south front on the east road: a palisade fence with a vehicle gate at the main door
//   (the guard booth inside it) and a gap for people further east, both ends open. Inside,
//   the yard's propeller and anchor on show by the gate, and staff cars parked along the
//   fence, so the strip has no line down its length.
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';

const place = (id, name, x, z, yaw = 0, extra = {}) => prefab(name, x, z, { id, yaw, ...extra });

/** A palisade run along x at z from x0, n panels (3.1 m each). */
function palisade(id, x0, z, count) {
  const n = [];
  for (let k = 0; k < count; k++)
    n.push(place(`${id}-${k + 1}`, 'palisade-fence', x0 + 1.55 + k * 3.1, z));
  return n;
}
/** A palisade run along z at x from z0. */
function palisadeZ(id, x, z0, count) {
  const n = [];
  for (let k = 0; k < count; k++)
    n.push(place(`${id}-${k + 1}`, 'palisade-fence', x, z0 + 1.55 + k * 3.1, 90));
  return n;
}

/** The shipyard's grounds, in the workshop's frame. */
export function shipyardGrounds() {
  const n = [];

  // The north lot. The gas compound by the docks road, its open side toward the hall.
  n.push(place('sg-gas-tank', 'bulk-gas-tank', -36, -38));
  n.push(place('sg-gas-cylinders', 'gas-cylinder-cage', -33, -35.2));
  n.push(...palisade('sg-gas-fence-n', -41, -41.3, 3));
  n.push(...palisadeZ('sg-gas-fence-w', -41.15, -41.3, 2));
  n.push(...palisadeZ('sg-gas-fence-e', -31.55, -41.3, 1));
  n.push(place('sg-scrap-skip', 'skip-bin', -10, -36, 90));
  for (const [k, x, z] of [
    [1, -6, -44],
    [2, -1, -39.5],
    [3, 3, -47],
    [4, 7, -41.5],
    [5, -12, -47.5],
  ])
    n.push(place(`sg-tree-${k}`, 'broadleaf-tree', x, z, k * 67));
  n.push(place('sg-flood-n', 'flood-light', -24, -46));
  n.push(place('sg-flood-ne', 'flood-light', 21.5, -31));

  // The stockyard north of the steel shed, in the open ground before the Cargo Docks' long
  // shed and terminal: plate in A-frame racks and stacks, a container of consumables.
  n.push(place('sg-stock-rack-1', 'plate-rack-a-frame', 22, -64, 90));
  n.push(place('sg-stock-rack-2', 'plate-rack-a-frame', 36, -72, 90));
  n.push(place('sg-stock-plates-1', 'plate-stack', 30, -60));
  n.push(place('sg-stock-plates-2', 'plate-stack', 16, -72));
  n.push(place('sg-stock-container', 'shipping-container-sealed', 44, -62, 90));
  n.push(place('sg-flood-stock', 'flood-light', 28, -78));

  // The east yard: outfitting waiting for the ship on the slip (the user's call: no more hull
  // blocks on the ground). Her mast on trestles, the goliath's spreader beam and slings, a
  // drum of her cable, a frame.
  const white = '#e4e1d8';
  const steel = '#6f7270';
  for (const [k, x] of [
    [1, 97],
    [2, 103.5],
  ]) {
    n.push({ id: `sg-trestle-${k}`, ...box(x - 0.15, -17.9, x + 0.15, -16.1, 0.8, 0.95, steel) });
    for (const [j, z] of [
      [1, -17.85],
      [2, -16.15],
    ])
      n.push({
        id: `sg-trestle-${k}-leg-${j}`,
        ...box(x - 0.1, z - 0.05, x + 0.1, z + 0.05, 0, 0.8, steel),
      });
  }
  n.push({ id: 'sg-mast', ...box(95, -17.25, 104.4, -16.75, 0.95, 1.45, white) });
  n.push({ id: 'sg-topmast', ...box(104.6, -17.15, 106.5, -16.85, 1.05, 1.35, white) });
  n.push({ id: 'sg-mast-foot', ...box(94.8, -17.7, 95, -16.3, 0.5, 1.9, steel) });
  n.push({ id: 'sg-mast-yard', ...box(101.9, -18.8, 102.1, -15.2, 1.05, 1.3, white) });
  n.push({ id: 'sg-mast-platform', ...box(104.4, -17.8, 104.6, -16.2, 0.5, 2.0, white) });
  n.push({ id: 'sg-mast-radar', ...drawn(104.6, -18.2, 104.8, -15.8, 1.6, 1.8, '#2f3235') });
  n.push(place('sg-spreader', 'spreader-beam', 78, -9));
  n.push(place('sg-cable-trailer', 'cable-drum-trailer', 78.5, -15));
  n.push(place('sg-yard-frame', 'web-frame', 89, -13, 90));
  n.push(place('sg-yard-plates', 'plate-stack', 70, -22, 90));
  n.push(place('sg-flood-e', 'flood-light', 108, -28));

  // The west apron, between the cross road and the hall's delivery door: plate coming in. The
  // trailer stands parallel to the wall clear of the door, screening it from the road; the
  // forklift unloads it in the pocket between. The lines down the apron's road side are the
  // cross road's own.
  n.push(place('sg-plate-trailer', 'plate-trailer', -52.5, 0.5));
  n.push(place('sg-west-forklift', 'forklift', -48.5, -2, 90)); // out across the pocket: the way past is by the wall
  n.push(place('sg-west-rack', 'plate-rack-a-frame', -54, 13)); // across the apron's road side, south of the door
  n.push(place('sg-west-rack-2', 'plate-rack-a-frame', -46, 10.5)); // closes the pocket's south end: the way past is at its west end
  n.push(place('sg-west-container', 'shipping-container-sealed', -48, 23)); // off the strip's west wall
  n.push(place('sg-west-shelter', 'smoking-shelter', -47.5, -16, 90)); // by the hall's west door, on the line down the wall
  n.push(place('sg-west-skip', 'skip-bin', -50, 31, 90));
  // the yard's sign where the docks road meets the cross road, SHIPYARD both ways (what it is,
  // no company name)
  for (const [k, z] of [
    [1, -13.6],
    [2, -10.4],
  ])
    n.push({
      id: `sg-sign-post-${k}`,
      ...box(-53.12, z - 0.12, -52.88, z + 0.12, 0, 2.55, '#3b4044'),
    }); // under the board
  n.push({ id: 'sg-sign-board', ...drawn(-53.06, -14.8, -52.94, -9.2, 2.7, 3.8, '#3b4044') });
  for (const [x, s] of [
    [-53.06, -1],
    [-52.94, 1],
  ])
    n.push(
      ...paint('SHIPYARD', {
        at: [x, 3.0, -12],
        out: [s, 0],
        cell: 0.1,
        color: '#e4e1d8',
        off: 0.01,
      }),
    );
  n.push({ id: 'sg-sign-stripe', ...drawn(-53.08, -14.8, -52.92, -9.2, 2.55, 2.7, '#7d4636') });

  // The south front: the fence, the gate at the main door, a gap for people.
  const F = 35.8;
  n.push(...palisade('sg-fence-w', -27.4, F, 7)); // clear of the bus on the verge, to x −5.7
  n.push(...palisade('sg-fence-m', 2.1, F, 11)); // the gate between, to x 36.2
  n.push(...palisade('sg-fence-e', 38.2, F, 7)); // the gap between, to x 59.9
  n.push(place('sg-guard-booth', 'guard-booth', 5, 32.6, 180));
  n.push(place('sg-propeller', 'ship-propeller', -12, 32));
  n.push(place('sg-anchor', 'ship-anchor', -19, 32.6));
  for (const [k, x] of [
    [1, 12],
    [2, 17.5],
    [3, 26],
  ])
    n.push(place(`sg-car-${k}`, 'car', x, 33.4, 90));
  return n;
}
