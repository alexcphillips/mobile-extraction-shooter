// The Ferry Terminal's grounds (roadmap PT-12a; docs/exteriors.md → Grounds), used by
// gen-port.mjs: map meters, off the terminal's faces (the building's frame is at ferryPos).
// Dressed for a ferry terminal, laid out to break the long lanes round it:
//
// - The forecourt, between the long avenue's kerb and the north fronts, west to east: the
//   taxi rank and its shelter at the arrivals exit; a newsagent's kiosk and a planted bed; the
//   entrance plaza (the trolley shelter, kerb bollards, the line's flags), its path from the
//   avenue to the doors kept clear; a bus stop with a coach waiting, a second bed; short-stay parking with its
//   bays, cars along the lane. Eye-height pieces stand from the kerb and the facade in turn,
//   so no line runs the forecourt's length.
// - The annex's front: the harbor stores' yard (a skip, a shed, pallets, totes, a container),
//   the garage's vehicle lane and the loading door kept clear, yellow guards at the big doors.
// - The stores' lane east of the annex, by the storage shed: a chicane of the depot's stock.
// - The alley between the terminal and the annex: electrical kiosks from alternate walls,
//   clear of the plant room's breach and every door's swing.
// - The quay under the gate canopy: waiting seats and luggage carts (low things only by the
//   water: the harbor dock's rule).
//
// No loot: loot is the user's to place.
import { box, drawn, prefab } from './mapkit/nodes.mjs';

const PAVE = 0.03; // the paving's top
const LINE = '#e6e0d3';
const SOIL = '#4b3d30';
const KERB = '#8d8a82';
const TAXI = '#d9a441';
const TEAL = '#1f6f78';
const DEPOT = '#e0b23a'; // the annex's safety yellow

export function ferryGrounds() {
  const out = [];
  let k = 0;
  const put = (name, node) => out.push({ id: `ferry-gr-${name}-${++k}`, ...node });
  const pf = (name, id, x, z, extra = {}, y = 0) => put(name, prefab(id, x, z, extra, y));

  // A raised bed: a kerb to a walk-up step, soil on top, a tree in a pit to the ground.
  const bed = (name, x0, z0, x1, z1) => {
    const [tx, tz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const r = 0.45;
    for (const [a0, b0, a1, b1] of [
      [x0, z0, tx - r, z1],
      [tx + r, z0, x1, z1],
      [tx - r, z0, tx + r, tz - r],
      [tx - r, tz + r, tx + r, z1],
    ]) {
      put(`${name}-kerb`, box(a0, b0, a1, b1, 0, 0.42, KERB));
      put(
        `${name}-soil`,
        drawn(
          Math.max(a0, x0 + 0.2),
          Math.max(b0, z0 + 0.2),
          Math.min(a1, x1 - 0.2),
          Math.min(b1, z1 - 0.2),
          0.42,
          0.44,
          SOIL,
        ),
      );
    }
    put(`${name}-pit`, drawn(tx - r, tz - r, tx + r, tz + r, 0.3, 0.32, SOIL));
    pf('tree', 'broadleaf-tree', tx, tz, { yaw: Math.round(tx * 37) % 360 });
  };

  // ---------------------------------------------------------------- the forecourt
  // The taxi rank at the arrivals exit (its door at x 255): taxis along the kerb, a shelter.
  for (const x of [243.5, 249]) pf('taxi', 'car', x, 225.2, { yaw: 90, colors: { paint: TAXI } });
  pf('taxi-shelter', 'ad-shelter', 259.5, 229.6, { colors: { poster: TAXI } });
  // The newsagent's kiosk and a bed between the wing and the entrance.
  pf('kiosk', 'kiosk-booth', 269, 232.8);
  bed('bed-west', 272, 237.8, 276, 240.4);
  // The entrance plaza: the path from the avenue to the doors (x 282–286) stays clear.
  pf('totem', 'digital-billboard', 263.8, 229.5, { yaw: 90 });
  // the luggage trolleys' shelter beside the path, a few trolleys left by it
  pf('trolley-shelter', 'ad-shelter', 277.6, 235.2, { yaw: 90, colors: { poster: TEAL } });
  pf('totem', 'digital-billboard', 296, 233.5, { yaw: 90 });
  pf('trolley', 'luggage-cart', 279.7, 234.5, { yaw: 90 });
  pf('trolley', 'luggage-cart', 279.7, 236.2, { yaw: 90 });
  for (let x = 279; x <= 290; x += 2.2)
    put('bollard', box(x - 0.12, 224.9, x + 0.12, 225.14, 0, 0.9, '#3d4148'));
  [291.4, 292.9, 294.4].forEach((x, i) => {
    put('flagpole', drawn(x - 0.05, 236.75, x + 0.05, 236.85, 0, 9, '#c9ccce'));
    put('flag', drawn(x + 0.05, 236.79, x + 1.35, 236.81, 7.9, 8.75, i === 1 ? '#f2f2ee' : TEAL));
  });
  // Along the front, square to it on its blank stretches (never against a window): info
  // screens and the smokers' shelters, so no line runs down the facade.
  for (const x of [266, 272.8, 300.25]) pf('info', 'digital-billboard', x, 241.9, { yaw: 90 });
  for (const x of [294.25, 306])
    pf('smoking-shelter', 'ad-shelter', x, 240.85, { yaw: 90, colors: { poster: '#8d9296' } });
  // The bus stop at the kerb, a bed behind it, benches.
  pf('bus-stop', 'ad-shelter', 300, 230, { yaw: 90, colors: { poster: TEAL } });
  pf('coach', 'city-bus', 310.5, 229.2, { yaw: 90 });
  bed('bed-east', 296, 237.8, 300, 240.4);
  pf('bench', 'mall-bench', 290.5, 232.5, { yaw: 90 });
  pf('bench', 'mall-bench', 303.5, 233, { yaw: 90 });
  // Short-stay parking: cars along the lane in two staggered rows, the bays marked; the staff
  // door at x 321 kept clear.
  for (const x of [310.5, 316]) pf('car', 'car', x, 239, { yaw: 90 });
  pf('car', 'car', 313, 236.6, { yaw: 90, colors: { paint: '#5a6b7a' } });
  // the terminal's substation, in front of crew dispatch
  pf('substation', 'transformer-enclosure', 320.5, 234.6);
  for (let x = 307.75; x <= 318.8; x += 5.5)
    put('bay', drawn(x - 0.05, 237.8, x + 0.05, 240.4, PAVE + 0.01, PAVE + 0.02, LINE));
  for (const [x, z] of [
    [262, 226.5],
    [290, 227.4],
    [316, 231.2],
  ])
    pf('lamp', 'street-lamp', x, z);

  // ---------------------------------------------------------------- the annex's front
  // The harbor stores' yard; the garage's lane (x 337–344) stays clear.
  pf('skip', 'skip-bin', 331, 244);
  pf('shed', 'shed-small', 350, 244.3, { yaw: 180 }); // its doorway to the yard
  pf('pallets', 'wood-pallet-boxes', 355.4, 245, { yaw: 8 });
  pf('pallets', 'wood-pallet-boxes', 356.8, 245.2, { yaw: -6 });
  pf('totes', 'ibc-tote', 359.4, 245.6);
  pf('totes', 'ibc-tote', 360.7, 245.6);
  // the stores' loading door (x 362–366) stays clear
  pf('container', 'shipping-container-closed-doors', 380, 244.4, { yaw: 90 });
  pf('lamp', 'street-lamp', 358, 241.6);
  // Door guards: yellow bollards outside the big doors' jambs, a keep-clear box at the loading door.
  const guard = (x, z) => {
    put('door-bollard', box(x - 0.11, z - 0.11, x + 0.11, z + 0.11, 0, 0.95, DEPOT));
    put('door-bollard-cap', box(x - 0.11, z - 0.11, x + 0.11, z + 0.11, 0.95, 1.1, '#2b2d33'));
  };
  for (const x of [337.55, 343.45]) guard(x, 246.4);
  guard(337.55, 303.9); // the shore-power cabinet guards the south door's other jamb
  for (const x of [361.65, 366.55]) guard(x, 246.4);
  for (const [x0, z0, x1, z1] of [
    [362.1, 240.6, 366.1, 240.72],
    [362.1, 240.72, 362.22, 246.3],
    [365.98, 240.72, 366.1, 246.3],
  ])
    put('keep-clear', drawn(x0, z0, x1, z1, PAVE + 0.01, PAVE + 0.02, DEPOT));

  // ---------------------------------------------------------------- the stores' lane
  // The lane between the stores' east wall and the storage shed (which stands at an angle, so
  // the lane narrows southward) is a chicane: stock from each wall in turn, each piece past
  // the lane's middle so no line runs its length, a way past every one; the stores' east
  // door (z 262–264) kept clear.
  pf('gas-cage', 'gas-cylinder-cage', 388.8, 258.5, { yaw: 180 });
  pf('liferafts', 'liferaft-rack', 390.75, 269, { yaw: -8 });
  pf('stock', 'pallet-stack-double', 388.2, 277.8, { yaw: 3 });
  pf('cage', 'roll-cage', 389.15, 284.5, { yaw: -8 });

  // ---------------------------------------------------------------- the alley
  // Kiosks from alternate walls (the terminal's east face x 324.5, the annex's west 326.55):
  // clear of the breach (z 267–271), the café's door (289.4) and the annex's door (257).
  for (const [z, side] of [
    [250.5, 1],
    [263, -1],
    [279, 1],
    [293, -1],
  ]) {
    const x = side > 0 ? 324.5 + 0.45 + 0.03 : 326.55 - 0.45 - 0.03;
    pf('kiosk', 'switchgear-cabinet', x, z, { yaw: side > 0 ? 90 : -90 });
  }

  // ---------------------------------------------------------------- the quay under the canopy
  // Waiting seats and carts between the gate doors (x 276 and 298) and the canopy's columns.
  pf('seats', 'waiting-seats', 286.5, 301.2);
  pf('seats', 'waiting-seats', 309.5, 301.2);
  pf('cart', 'luggage-cart', 270.5, 301.6, { yaw: 15 });
  pf('cart', 'luggage-cart', 318, 301.8, { yaw: -10 });
  return out;
}
