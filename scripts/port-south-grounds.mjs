// The south's in-between (roadmap PT-12a; docs/exteriors.md → Grounds), used by gen-port.mjs:
// map meters. Each place's ground dressed by what it is, placed on purpose (the user's call:
// no random scatter; only the woods are random), to break its long lanes:
//
// - The ferry berth (the South extraction's apron and pier, by the Pilot Station): the berth
//   office on the zone's side toward the harbor dock across the water,
//   so its cover faces the dock rather than walling it off (the dock is its contested
//   overwatch); containers, a cable drum and pallets on the working apron; light masts;
//   bollards along the water.
// - The old quay: harbor junk along the shore path behind the Dockers' Club (a ship's propeller, an
//   anchor, mooring buoys, rocks, rusted drums) and trees by the road, so the strip is
//   crossed cover to cover.
// - The Coast Guard station: its crew's vehicles by the land doors, the rescue boat on its
//   trailer, the equipment container, the helipad and its windsock out on the west field,
//   the radio mast; trees and rocks on the open grass.
// - The Cash Van's junction stays open on purpose (a dangerous crossing, level-design.md
//   Principle 11); only the verges north of it get trees. West of it the
//   avenue dead-ends at the car park's T-walls, with a small camp in their lee.
//
// No loot: loot is the user's to place.
import { paint as letter } from './mapkit/lettering.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';

/** A container's paint: its two orange slots, recolored. */
const paint = (main, shade) => ({
  colors: { 'shipping-container-orange-dark': main, 'shipping-container-orange-shade': shade },
});
const CG = {
  white: '#f2f2ee',
  orange: '#d9782b',
  blue: '#24324a',
  pad: '#8d8a82',
  mark: '#e6e0d3',
};

export function southGrounds() {
  const out = [];
  let k = 0;
  const put = (name, node) => out.push({ id: `south-gr-${name}-${++k}`, ...node });
  const pf = (name, id, x, z, extra = {}, y = 0) => put(name, prefab(id, x, z, extra, y));
  const bollard = (x, z) =>
    put('bollard', box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 0.5, '#3d4148'));

  // ---------------------------------------------------------------- the ferry berth
  pf('container', 'shipping-container-closed-doors', 258, 361.6, { yaw: 90 });
  pf('container', 'shipping-container-closed-doors', 281, 366, {
    yaw: 90,
    ...paint('#2e5a8a', '#22446a'),
  });
  pf('container', 'shipping-container-closed-doors', 291, 372.5, paint('#8a3a2e', '#6a2c22'));
  pf('berth-office', 'guard-booth', 268.5, 370.5, { yaw: 180 });
  pf('drum', 'cable-drum', 279, 372.5);
  pf('pallets', 'wood-pallet-boxes', 284.5, 361.5);
  pf('pallets', 'wood-pallet-boxes', 286, 361.9, { yaw: 15 });
  pf('mast', 'flood-light', 240.5, 365);
  pf('mast', 'flood-light', 295, 361);
  for (const z of [361, 367, 373, 379]) bollard(297.2, z);
  for (const z of [384, 390]) bollard(269.4, z);
  for (const x of [226, 236, 246, 256, 266]) bollard(x, 392.4);

  // ---------------------------------------------------------------- the old quay (the Dockers' Club)
  // the shore path behind the Dockers' Club: harbor junk along it, cover by the water
  pf('propeller', 'ship-propeller', 173.7, 342.4, { yaw: 30 });
  pf('anchor', 'ship-anchor', 204, 327, { yaw: -20 });
  pf('buoy', 'mooring-buoy', 192, 330, { yaw: 20 });
  pf('buoy', 'mooring-buoy', 190.8, 332.8, { yaw: 70 });
  pf('rock', 'rock-large', 230, 338, { yaw: 40 });
  pf('rock', 'rock-large', 159.1, 335.8, { yaw: 110 });
  // its west half, by the Coast Guard: buoys ashore for painting, a rack of dinghies, crab
  // pots, along the land side of the edge (the sea's bed is deep past it)
  pf('buoy', 'mooring-buoy', 145.2, 335.2, { yaw: 15 });
  pf('buoy', 'mooring-buoy', 147.8, 334.1, { yaw: 60 });
  pf('dinghies', 'dinghy-rack', 155.2, 337.4, { yaw: 75 });
  pf('pots', 'crab-pot-stack', 163.4, 338.2, { yaw: 100 });
  for (const [x, z] of [
    [138, 338.6],
    [152, 337.6],
    [159.5, 339.2],
    [167.5, 340.4],
  ])
    pf('bollard', 'quay-bollard', x, z);
  pf('drum', 'sideways-steel-barrel', 210, 352, { yaw: 30 });
  pf('drum', 'sideways-steel-barrel', 211, 353.2, { yaw: 75 });
  pf('drum', 'steel-barrel', 209.2, 353.6);
  for (const [x, z, t] of [
    [222, 338, 'pine-tree'],
    [232, 352, 'broadleaf-tree'],
    [199, 337, 'pine-tree'],
  ])
    pf('tree', t, x, z, { yaw: Math.round(x * 41) % 360 });

  // ---------------------------------------------------------------- the Coast Guard station
  // Its crew's vehicles by the land doors (east), the rescue boat on its trailer and the
  // equipment container in the west yard.
  // Its yards: sandbags and a barrier where the road comes in, the duty generator by the west
  // wall, the rescue tent and stores pitched out by the rescue boat, its flag at the front.
  pf('sandbags', 'sandbag-wall', 143.6, 313.2, { yaw: -8 });
  pf('sandbags', 'sandbag-wall', 102.4, 314.6, { yaw: 6 });
  pf('sandbags', 'sandbag-wall', 113, 314.4, { yaw: -4 });
  pf('jersey', 'jersey-barrier', 148.6, 312.6, { yaw: 12 });
  pf('generator', 'bunker-generator', 116.6, 316.2, { yaw: -90 });
  pf('tent', 'army-tent', 111.5, 331.2);
  pf('tent-stores', 'stock-crate', 106.8, 330.2, { yaw: 12 });
  pf('tent-stores', 'stock-crate', 106.6, 332, { yaw: -8 });
  pf('rafts', 'liferaft-rack', 114.6, 326.2, { yaw: -90 });
  for (const x of [104, 114, 134, 142]) pf('bollard', 'quay-bollard', x, 337.4);
  put('flagpole', drawn(141.96, 312.36, 142.04, 312.44, 0, 9, '#c9ccce'));
  put('flag', drawn(142.04, 312.38, 144, 312.42, 7.7, 8.9, CG.white));
  put('flag-stripe', drawn(142.5, 312.36, 142.9, 312.44, 7.7, 8.9, '#d9582b'));
  put('flag-stripe', drawn(143, 312.36, 143.15, 312.44, 7.7, 8.9, CG.blue));
  for (const z of [318, 325]) pf('vehicle', 'car', 147, z, { colors: { paint: CG.white } });
  {
    // the rescue boat on its trailer, along z
    const [x, z] = [108, 320];
    put('trailer', drawn(x - 0.9, z - 3.6, x + 0.9, z + 3.6, 0.35, 0.5, '#3d4148'));
    for (const s of [-1, 1])
      put(
        'wheel',
        drawn(x + s * 1.05 - 0.12, z - 0.4, x + s * 1.05 + 0.12, z + 0.4, 0, 0.7, '#222222'),
      );
    put('hull', box(x - 1.2, z - 3.4, x + 1.2, z + 3.4, 0.5, 1.4, CG.orange, { top: [2.0, 6.4] }));
    put('hull-band', drawn(x - 1.22, z - 3.2, x + 1.22, z + 3.2, 1.1, 1.25, CG.blue));
    // its number on both tubes, low where the side's slope barely moves it
    for (const s of [-1, 1])
      for (const b of letter('CG 5', {
        at: [x + s * 1.18, 0.6, z - 1.5],
        out: [s, 0],
        cell: 0.06,
        off: 0,
        color: CG.white,
      }))
        put('number', b);
    put('console', box(x - 0.5, z - 0.6, x + 0.5, z + 0.6, 1.4, 2.1, CG.white));
    put('screen', drawn(x - 0.45, z - 0.65, x + 0.45, z - 0.6, 1.75, 2.05, '#2c3e50'));
    put('outboard', box(x - 0.25, z + 3.4, x + 0.25, z + 3.9, 0.6, 1.8, '#2b2d33'));
  }
  pf('container', 'shipping-container-closed-doors', 100, 330, {
    yaw: 90,
    ...paint(CG.orange, '#a85a20'),
  });
  // The helipad on the west field, its windsock and lights.
  put('helipad', drawn(70, 315, 86, 331, 0, 0.05, CG.pad));
  put('helipad-ring', drawn(71.5, 316.5, 84.5, 316.8, 0.05, 0.06, CG.mark));
  put('helipad-ring', drawn(71.5, 329.2, 84.5, 329.5, 0.05, 0.06, CG.mark));
  put('helipad-ring', drawn(71.5, 316.8, 71.8, 329.2, 0.05, 0.06, CG.mark));
  put('helipad-ring', drawn(84.2, 316.8, 84.5, 329.2, 0.05, 0.06, CG.mark));
  for (const x of [75.6, 79.4])
    put('helipad-h', drawn(x - 0.3, 320, x + 0.3, 326, 0.05, 0.06, CG.mark));
  put('helipad-h', drawn(75.9, 322.7, 79.1, 323.3, 0.06, 0.07, CG.mark));
  put('windsock-pole', drawn(88.95, 313.95, 89.05, 314.05, 0, 6, '#c9ccce'));
  put('windsock', drawn(89.05, 313.85, 90.6, 314.15, 5.5, 5.8, CG.orange, { top: [1.55, 0.15] }));
  pf('mast', 'flood-light', 95.5, 313.5);
  pf('mast', 'flood-light', 66, 331);
  // The radio mast east of the station: a lattice on a plinth, out of reach.
  {
    const [x, z] = [151, 331];
    put('mast-plinth', box(x - 0.8, z - 0.8, x + 0.8, z + 0.8, 0, 0.6, CG.pad));
    for (const [dx, dz] of [
      [-0.45, -0.45],
      [0.45, -0.45],
      [-0.45, 0.45],
      [0.45, 0.45],
    ])
      put(
        'mast-leg',
        drawn(x + dx - 0.05, z + dz - 0.05, x + dx + 0.05, z + dz + 0.05, 0.6, 18, '#c0392b', {
          top: [0.1, 0.1],
        }),
      );
    // Its top: a service platform and rail, a tapering cap, the aerials and two dishes.
    put('mast-platform', drawn(x - 1, z - 1, x + 1, z + 1, 17.4, 17.5, '#8d9296'));
    for (const s of [-1, 1]) {
      put('mast-rail', drawn(x - 1, z + s - 0.03, x + 1, z + s + 0.03, 18.3, 18.36, '#8d9296'));
      put('mast-rail', drawn(x + s - 0.03, z - 1, x + s + 0.03, z + 1, 18.3, 18.36, '#8d9296'));
      for (const t of [-1, 1])
        put(
          'mast-rail',
          drawn(x + s - 0.03, z + t - 0.03, x + s + 0.03, z + t + 0.03, 17.5, 18.3, '#8d9296'),
        );
      put(
        'mast-whip',
        drawn(x + s - 0.02, z - 0.02, x + s + 0.02, z + 0.02, 18.36, 20.6, CG.white),
      );
    }
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      put(
        'mast-cap',
        drawn(
          x + dx * 0.45 - 0.05,
          z + dz * 0.45 - 0.05,
          x + dx * 0.45 + 0.05,
          z + dz * 0.45 + 0.05,
          18,
          21,
          '#c0392b',
          {
            lean: [-dx * 0.4, -dz * 0.4],
          },
        ),
      );
    put('mast-cap-ring', drawn(x - 0.32, z - 0.32, x + 0.32, z + 0.32, 19.4, 19.48, CG.white));
    put('mast-pole', drawn(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 20.8, 24, CG.white));
    for (const [y, s] of [
      [15.6, -1],
      [13.2, 1],
    ])
      put('mast-dish', {
        type: 'cylinder',
        pos: [x, y, z + s * 0.75],
        radius: 0.7,
        height: 0.3,
        sides: 10,
        pitch: 90,
        color: CG.white,
        collide: false,
      });
    for (let y = 2; y < 17; y += 3)
      put('mast-ring', drawn(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y, y + 0.08, CG.white));
    put('mast-light', drawn(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 24, 24.25, '#c0392b'));
  }
  // Trees and rocks on the open grass round it (placed, not scattered).
  for (const [x, z, t, yaw] of [
    [90, 296, 'broadleaf-tree', 20],
    [112, 297, 'pine-tree', 80],
    [128, 300, 'broadleaf-tree', 140],
    [70, 291, 'pine-tree', 200],
    [155, 305, 'broadleaf-tree', 260],
    [96, 334, 'pine-tree', 300],
    [58, 319, 'pine-tree', 10],
  ])
    pf('tree', t, x, z, { yaw });
  for (const [x, z, t, yaw] of [
    [100, 300, 'rock-large', 35],
    [80, 302, 'rock', 120],
    [62, 333.6, 'rock-large', 70],
    [88, 336.5, 'rock', 15],
  ])
    pf('rock', t, x, z, { yaw });

  // ---------------------------------------------------------------- the Cash Van's verges
  for (const [x, z, t] of [
    [212, 206, 'broadleaf-tree'],
    [230, 199, 'pine-tree'],
    [212, 192, 'pine-tree'],
    [230, 190.5, 'broadleaf-tree'], // south of the pallet depot's yard
  ])
    pf('tree', t, x, z, { yaw: Math.round(z * 29) % 360 });
  // the camp at the avenue's dead end (the user's call): three tents round a fire, their
  // doors to it
  pf('campfire', 'campfire', 203, 215.2);
  pf('camp-tent', 'ridge-tent', 200.2, 213.2, { yaw: 55 });
  pf('camp-tent', 'ridge-tent', 200.4, 217.8, {
    yaw: 135,
    colors: { cloth: '#7a5f4c', 'cloth-dark': '#63503f' },
  });
  pf('camp-tent', 'ridge-tent', 203.8, 219.2, {
    yaw: 191,
    colors: { cloth: '#55626b', 'cloth-dark': '#455058' },
  });
  pf('camp-chair', 'folding-chair', 204.6, 214.2, { yaw: -60 });
  pf('camp-chair', 'folding-chair', 204.5, 216.3, { yaw: -126 });
  pf('camp-crate', 'crate', 200.4, 215.4, { yaw: 12 });
  return out;
}
