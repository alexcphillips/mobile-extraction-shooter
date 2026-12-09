// The south's in-between (roadmap PT-12a; docs/exteriors.md → Grounds), used by gen-port.mjs:
// map meters. Each place's ground dressed by what it is, placed on purpose (the user's call:
// no random scatter; only the woods are random), to break its long lanes:
//
// - The ferry berth (the South extraction's apron and pier, by the Pilot Station): the berth
//   office and the waiting shelter on the zone's side toward the harbor dock across the water,
//   so its cover faces the dock rather than walling it off (the dock is its contested
//   overwatch); containers, a cable drum and pallets on the working apron; light masts;
//   bollards along the water.
// - The old quay: harbor junk along the shore path behind the Dockers' Club (a ship's propeller, an
//   anchor, holed wall panels, rocks, rusted drums) and trees by the road, so the strip is
//   crossed cover to cover.
// - The Coast Guard station: its crew's vehicles by the land doors, the rescue boat on its
//   trailer, the equipment container, the helipad and its windsock out on the west field,
//   the radio mast; trees and rocks on the open grass.
// - The Cash Van's junction stays open on purpose (a dangerous crossing, level-design.md
//   Principle 11); only the verges north of it get trees.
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
  pf('waiting-shelter', 'ad-shelter', 250, 371.2, { colors: { poster: '#1f6f78' } });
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
  pf('wall-panel', 'concrete-wall-panel-holed', 192, 330, { yaw: 65 });
  pf('wall-panel', 'concrete-wall-panel', 214, 333, { yaw: -15 });
  pf('rock', 'rock-large', 230, 338, { yaw: 40 });
  pf('rock', 'rock-large', 159.1, 335.8, { yaw: 110 });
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
    for (let y = 2; y < 18; y += 3)
      put('mast-ring', drawn(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y, y + 0.08, CG.white));
    put('mast-light', drawn(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 18, 18.25, '#c0392b'));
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
  return out;
}
