// The Port's Maintenance Facility, Storage Sheds and North Checkpoint (roadmap PT-9), used by
// gen-port.mjs. Each building is built in its own frame (x along its length, z across it,
// origin at its middle on the ground) and turned to the image's angle:
//
// - The maintenance garage: a vehicle hall with three big doors east (the image's arches), two
//   lifts with cars up on them (you walk under), a truck in for work; a lean-to of parts store,
//   office and lockers down its west side.
// - The maintenance workshop: three bays through from one to the next, each with a big door
//   north to the yard; a lean-to of stores, office, break room and lockers along the south.
// - The oil store (the red roof): a gabled store and storeman's office, a canopied drum bay
//   south, the waste-oil tank in its bund.
// - Storage shed 1: an enclosed store (the image's dark roof) beside an open-sided bay on
//   columns (its light roof). Storage shed 2: an enclosed hall of rack rows with an office.
//   The huts: three small lock-up huts in a row.
// - The checkpoint (map coordinates): a canopy over the lane, a boom barrier, the guard booth,
//   a guardhouse, palisade wings either side.
//
// No loot yet: loot comes last, from the user.
import { buildingKit } from './mapkit/building.mjs';
import { along, box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });

/** The maintenance garage, L × D. */
export function maintenanceGarage({ C, L, D, h = 8 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const SX = -hx + 8; // the lean-to's inner wall
  const LH = 3.6;
  const glass = C['ship-glass'];
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [
        { r: [SX, -hz, hx, hz], yb: 0, yt: h }, // the hall
        { r: [-hx, -hz, SX, -6], yb: 0, yt: LH }, // parts store
        { r: [-hx, -6, SX, 8], yb: 0, yt: LH }, // office
        { r: [-hx, 8, SX, hz], yb: 0, yt: LH }, // lockers
      ],
      openings: [
        ...[-14, 0, 14].map((z) => ({ axis: 'z', c: hx, at: z, w: 5.5, y: 0, h: 5 })),
        { axis: 'x', c: -hz, at: 4, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Garage north') },
        { axis: 'x', c: hz, at: 10, w: 4.5, y: 0, h: 4.4 },
        { axis: 'z', c: SX, at: -14, w: 1.6, y: 0, h: 2.2, door: doorOf(C, 'Parts store') },
        { axis: 'z', c: SX, at: 2, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Garage office') },
        { axis: 'z', c: SX, at: 4.5, w: 3, y: 1, h: 1.2, glass },
        { axis: 'z', c: SX, at: 16, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Garage lockers') },
        { axis: 'z', c: -hx, at: 0, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Garage west') },
        { axis: 'z', c: -hx, at: 5, w: 2.5, y: 1, h: 1.2, glass },
      ],
      inside: C['ship-inside'],
      outside: C.maintenance,
    }),
  );
  n.push(ided('mg-roof', box(SX, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.maintenance)));
  n.push(
    ided('mg-lean-to-roof', box(-hx - 0.3, -hz - 0.3, SX, hz + 0.3, LH, LH + 0.25, C.maintenance)),
  );
  // Two lifts with cars up on them: posts each side, the car's sill at 1.8 m.
  for (const [k, z] of [
    [1, -14],
    [2, 0],
  ]) {
    const x = hx - 9;
    for (const [s, dz] of [
      ['n', -1.7],
      ['s', 1.7],
    ])
      n.push(
        ided(
          `mg-lift-${k}-${s}`,
          box(x - 0.3, z + dz - 0.2, x + 0.3, z + dz + 0.2, 0, 3.8, C.crane),
        ),
      );
    n.push(ided(`mg-lift-${k}-arms`, drawn(x - 2, z - 1.5, x + 2, z + 1.5, 1.6, 1.7, C.fence)));
    n.push(prefab('car', x, z, { id: `mg-lift-car-${k}`, yaw: 90 }, 1.7));
  }
  n.push(prefab('container-truck', hx - 10, 14, { id: 'mg-truck', yaw: 90 }));
  n.push(prefab('tool-chest', SX + 0.6, -4, { id: 'mg-tool-chest-1', yaw: 90 }));
  n.push(prefab('tool-chest', SX + 0.6, 10, { id: 'mg-tool-chest-2', yaw: 90 }));
  n.push(prefab('truck-tire-1', SX + 2, -20, { id: 'mg-tire-1' }, 0.4));
  n.push(prefab('truck-tire-1', SX + 3.8, -20.3, { id: 'mg-tire-2' }, 0.4));
  n.push(prefab('steel-barrel', SX + 2.5, 20, { id: 'mg-drums-1' }));
  n.push(prefab('steel-barrel', SX + 2.5 + 0.7, 20 + 0.2, { id: 'mg-drums-2' }));
  n.push(ided('mg-bench', box(SX + 0.2, -10, SX + 1.2, -6.5, 0, 0.95, C.fence)));
  for (const [k, z] of [
    [1, -21],
    [2, -17],
  ])
    n.push(prefab('metal-shelving', -hx + 0.6, z, { id: `mg-parts-shelf-${k}`, yaw: 90 }));
  n.push(prefab('metal-desk', -hx + 3, 2, { id: 'mg-office-desk', yaw: 90 }));
  n.push(prefab('filing-cabinet', -hx + 0.5, -5, { id: 'mg-office-files', yaw: 90 }));
  n.push(prefab('locker-bank', -hx + 0.6, 14, { id: 'mg-lockers', yaw: 90 }));
  return n;
}

/** The maintenance workshop, L × D: three bays, a lean-to along the south. */
export function maintenanceShop({ C, L, D, h = 7 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const SZ = hz - 8; // the lean-to's inner wall
  const LH = 3.6;
  const BX = [-hx, -12.5, 12.5, hx]; // the bays' walls
  const LX = [-hx, -20, -5, 8, 22, hx]; // the lean-to's rooms' walls
  const glass = C['ship-glass'];
  const rooms = [];
  const openings = [];
  for (let k = 0; k < 3; k++) {
    rooms.push({ r: [BX[k], -hz, BX[k + 1], SZ], yb: 0, yt: h });
    openings.push({ axis: 'x', c: -hz, at: (BX[k] + BX[k + 1]) / 2, w: 6, y: 0, h: 5.5 });
  }
  openings.push({ axis: 'z', c: BX[1], at: 2, w: 4, y: 0, h: 4 });
  openings.push({ axis: 'z', c: BX[2], at: -4, w: 4, y: 0, h: 4 });
  const names = ['Shop stores', 'Shop office', 'Shop break room', 'Shop lockers', 'Shop parts'];
  for (let k = 0; k < 5; k++) {
    rooms.push({ r: [LX[k], SZ, LX[k + 1], hz], yb: 0, yt: LH });
    openings.push({
      axis: 'x',
      c: SZ,
      at: LX[k] + 2,
      w: 1.2,
      y: 0,
      h: 2.2,
      door: doorOf(C, names[k]),
    });
    openings.push({
      axis: 'x',
      c: hz,
      at: (LX[k] + LX[k + 1]) / 2 + 1,
      w: 2.5,
      y: 1,
      h: 1.2,
      glass,
    });
  }
  openings.push({ axis: 'x', c: hz, at: -3, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shop south') });
  openings.push({ axis: 'z', c: -hx, at: -6, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shop west') });
  openings.push({ axis: 'z', c: hx, at: -8, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shop east') });
  n.push(...roomWalls({ rooms, openings, inside: C['ship-inside'], outside: C.maintenance }));
  n.push(ided('ms-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, SZ, h, h + 0.3, C.maintenance)));
  n.push(
    ided('ms-lean-to-roof', box(-hx - 0.3, SZ, hx + 0.3, hz + 0.3, LH, LH + 0.25, C.maintenance)),
  );
  // The bays: the machine shop, the heavy bay with a truck in, fabrication.
  const solid = (id, x0, z0, x1, z1, top, color = C.fence) =>
    n.push(ided(id, box(x0, z0, x1, z1, 0, top, color)));
  solid('ms-lathe-1', -33, -6, -27, -4.5, 1.5, C['ship-engine']);
  solid('ms-lathe-2', -33, 2, -27, 3.5, 1.5, C['ship-engine']);
  solid('ms-bench-1', -33, SZ - 1.2, -25, SZ - 0.2, 0.95); // clear of the office door
  solid('ms-press', -18, -10, -15, -7, 2.4, C.crane);
  n.push(prefab('container-truck', 0, -2, { id: 'ms-truck' }));
  n.push(prefab('forklift', 8, 6, { id: 'ms-forklift', yaw: -30 }));
  solid('ms-welding-screen-1', 16, -6, 20, -5.9, 2);
  solid('ms-welding-screen-2', 19.9, -6, 20, -2, 2);
  solid('ms-plates', 24, 2, 30, 4.5, 1.2);
  solid('ms-bench-2', 28, SZ - 1.2, 36, SZ - 0.2, 0.95);
  n.push(prefab('steel-barrel', 34, -14, { id: 'ms-drums-1' }));
  n.push(prefab('steel-barrel', 34 + 0.7, -14 + 0.2, { id: 'ms-drums-2' }));
  n.push(prefab('tool-chest', -11, SZ - 0.6, { id: 'ms-tool-chest', yaw: 180 }));
  // The lean-to's rooms.
  for (const [k, x] of [
    [1, -36],
    [2, -32],
    [3, -28],
  ])
    n.push(prefab('metal-shelving', x, hz - 0.5, { id: `ms-store-shelf-${k}`, yaw: 180 }));
  n.push(prefab('metal-desk', -12.5, hz - 1.2, { id: 'ms-office-desk', yaw: 180 }));
  n.push(prefab('table-and-chairs', 1.5, hz - 4, { id: 'ms-break-table' }));
  n.push(prefab('vending-machine', 7, SZ + 0.6, { id: 'ms-break-vending', yaw: 180 }));
  n.push(prefab('locker-bank', 15, hz - 0.5, { id: 'ms-lockers', yaw: 180 }));
  n.push(prefab('metal-shelving', 30, hz - 0.5, { id: 'ms-parts-shelf', yaw: 180 }));
  return n;
}

/**
 * The oil store (the red roof), L × D, north (−z) to the garage, south (+z) to the open strip
 * before the rail yard. A gabled store with the storeman's office in its east end (an issue
 * hatch to the garage's alley, a hatch window into the store), the store (the lube tank bank,
 * a drum rack, spill pallets, a locked flammables cage), a goods door south onto a canopied
 * drum bay, and the waste-oil tank in its bund beside the office.
 */
export function oilStore({ C, L, D, h = 3.6 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const PX = 4.6; // the office partition
  const GX = -3.5; // the goods door's middle
  const counter = '#5a5d60';
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [
        { r: [-hx, -hz, PX, hz], yb: 0, yt: h }, // the store
        { r: [PX, -hz, hx, hz], yb: 0, yt: h }, // the office
      ],
      openings: [
        { axis: 'x', c: -hz, at: 1.5, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Oil store') },
        { axis: 'x', c: -hz, at: 7, w: 1.6, y: 1, h: 1 }, // the issue hatch
        { axis: 'x', c: hz, at: GX, w: 3.2, y: 0, h: 3 }, // the goods door, shutter up
        { axis: 'z', c: -hx, at: 0, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Oil store west') },
        { axis: 'z', c: PX, at: -3.2, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Oil store office') },
        { axis: 'z', c: PX, at: 1.6, w: 1.8, y: 1, h: 1 }, // the hatch into the store
        { axis: 'z', c: hx, at: 0, w: 1.4, y: 1, h: 1.1, glass: C['ship-glass'] },
      ],
      inside: C['ship-inside'],
      outside: C.maintenance,
    }),
  );
  const { roof } = buildingKit({ C: {} });
  n.push(
    ...roof('os-roof', -hx, hx, -hz, hz, h, 18, { roof: C['red-roof'], gable: C.maintenance })
      .nodes,
  );
  // the goods door's shutter, rolled up inside over the door
  n.push(ided('os-shutter', drawn(GX - 1.7, hz - 0.45, GX + 1.7, hz - 0.1, 3.05, 3.4, C.fence)));
  // flammable diamonds by the doors: red plates turned 45°, a white middle
  const diamond = (id, x, z, out) => {
    n.push({
      type: 'box',
      id: `${id}-plate`,
      pos: [x, 1.5, z],
      size: [0.42, 0.42, 0.02],
      roll: 45,
      color: '#b8322a',
      collide: false,
    });
    n.push({
      type: 'box',
      id: `${id}-mid`,
      pos: [x, 1.57, z + out * 0.015],
      size: [0.28, 0.28, 0.02],
      roll: 45,
      color: '#e6e1d6',
      collide: false,
    });
  };
  diamond('os-sign-n', 0.3, -hz - 0.12, -1);
  diamond('os-sign-s', GX + 2.4, hz + 0.12, 1);

  // The store. The lube tank bank on the north wall, the shelves beside it.
  n.push(prefab('lube-tank-bank', -3.4, -hz + 0.57, { id: 'os-lube-bank' }));
  n.push(prefab('metal-shelving', -7.6, -hz + 0.3, { id: 'os-shelf-1' }));
  n.push(prefab('metal-shelving', -6.3, -hz + 0.3, { id: 'os-shelf-2' }));
  // the flammables cage in the south-west corner, locked: seen through, not walked into
  n.push(prefab('steel-bar-fence', -7.5, 1.9, { id: 'os-cage-n' }));
  n.push(prefab('steel-bar-fence', -5.8, 3.45, { id: 'os-cage-e', yaw: 90 }));
  n.push(prefab('hazard-barrel-red', -8.5, 4.4, { id: 'os-cage-drum-1' }));
  n.push(prefab('hazard-barrel-red', -7.8, 4.55, { id: 'os-cage-drum-2' }));
  n.push(prefab('metal-shelving', -8.8, 3.1, { id: 'os-cage-shelf', yaw: 90 }));
  // a drum rack beside the goods door, a spill pallet by the office, the middle's stock
  n.push(prefab('drum-rack', 0.6, hz - 0.5, { id: 'os-rack-in', yaw: 180 }));
  n.push(prefab('spill-pallet-drums', 3.3, hz - 0.9, { id: 'os-spill-1' }));
  n.push(prefab('spill-pallet-drums', 0.2, -0.6, { id: 'os-spill-2' }));
  n.push(prefab('ibc-tote', 1.9, -0.9, { id: 'os-tote-1', yaw: 90 }));
  n.push(prefab('ibc-tote', -7.4, -1.9, { id: 'os-tote-2' }));

  // The office: the issue counter under the hatch, the counter under the hatch into the
  // store, the storeman's desk, files and shelf.
  n.push(ided('os-counter-n', box(6.1, -hz + 0.1, 7.9, -hz + 0.65, 0, 0.98, counter)));
  n.push(ided('os-counter-w', box(PX + 0.1, 0.6, PX + 0.65, 2.6, 0, 0.98, counter)));
  n.push(prefab('metal-desk', hx - 0.55, 3, { id: 'os-desk', yaw: -90 }));
  n.push(prefab('office-chair', hx - 1.35, 3, { id: 'os-chair', yaw: 90 }));
  n.push(prefab('filing-cabinet', hx - 0.5, hz - 0.45, { id: 'os-files-1', yaw: 180 }));
  n.push(prefab('filing-cabinet', hx - 1.05, hz - 0.45, { id: 'os-files-2', yaw: 180 }));
  n.push(prefab('metal-shelving', hx - 0.35, -2.6, { id: 'os-office-shelf', yaw: -90 }));

  // The drum bay: a canopy on columns over the goods door and the store's west half, its
  // lane to the door kept clear; racks and totes either side.
  const [CX0, CX1, CZ] = [-hx - 0.2, 1.3, hz + 5.1];
  n.push({
    ...along(
      [(CX0 + CX1) / 2, 3.25, hz + 0.14],
      [(CX0 + CX1) / 2, 2.86, CZ],
      r2(CX1 - CX0),
      0.12,
      C.fence,
    ),
    id: 'os-canopy',
    collide: true,
  });
  n.push(ided('os-canopy-beam', box(CX0 + 0.1, CZ - 0.3, CX1 - 0.1, CZ - 0.1, 2.6, 2.8, C.fence)));
  for (const [k, x] of [
    [1, CX0 + 0.25],
    [2, GX - 2.1],
    [3, CX1 - 0.25],
  ])
    n.push(ided(`os-canopy-col-${k}`, box(x - 0.1, CZ - 0.3, x + 0.1, CZ - 0.1, 0, 2.6, C.fence)));
  n.push(prefab('drum-rack', -7.6, hz + 0.62, { id: 'os-rack-out' }));
  n.push(prefab('ibc-tote', -8.4, hz + 3.4, { id: 'os-tote-3', yaw: 4 }));
  n.push(prefab('ibc-tote', -7, hz + 3.7, { id: 'os-tote-4', yaw: -6 }));
  n.push(prefab('spill-pallet-drums', -0.6, hz + 0.95, { id: 'os-spill-3' }));
  n.push(prefab('ibc-tote', 0.1, hz + 3.3, { id: 'os-tote-5', yaw: 87 }));

  // The waste-oil tank on its saddles in a low bund, against the office's south wall.
  const [BX0, BX1, BZ0, BZ1] = [3.4, 7.8, hz + 0.15, hz + 2.45];
  const bund = '#8c8a84';
  n.push(ided('os-bund-n', box(BX0, BZ0, BX1, BZ0 + 0.15, 0, 0.45, bund)));
  n.push(ided('os-bund-s', box(BX0, BZ1 - 0.15, BX1, BZ1, 0, 0.45, bund)));
  n.push(ided('os-bund-w', box(BX0, BZ0 + 0.15, BX0 + 0.15, BZ1 - 0.15, 0, 0.45, bund)));
  n.push(ided('os-bund-e', box(BX1 - 0.15, BZ0 + 0.15, BX1, BZ1 - 0.15, 0, 0.45, bund)));
  const [TX, TZ, TR, TL, TY] = [(BX0 + BX1) / 2, (BZ0 + BZ1) / 2, 0.75, 3, 1.3];
  for (const [k, dx] of [
    [1, -0.9],
    [2, 0.9],
  ])
    n.push(
      ided(
        `os-tank-saddle-${k}`,
        box(TX + dx - 0.15, TZ - 0.5, TX + dx + 0.15, TZ + 0.5, 0, 0.62, C.fence),
      ),
    );
  // a cylinder lying along x: yaw 90, pitch 90 turns it about its middle
  n.push({
    type: 'cylinder',
    id: 'os-tank',
    pos: [r2(TX), r2(TY - TL / 2), r2(TZ)],
    yaw: 90,
    pitch: 90,
    radius: TR,
    height: TL,
    sides: 12,
    color: '#3f5a3a',
  });
  n.push({
    type: 'cylinder',
    id: 'os-tank-band',
    pos: [r2(TX), r2(TY - 0.2), r2(TZ)],
    yaw: 90,
    pitch: 90,
    radius: TR + 0.01,
    height: 0.4,
    sides: 12,
    color: '#c9a227',
    collide: false,
  });
  n.push({
    type: 'cylinder',
    id: 'os-tank-fill',
    pos: [r2(TX + 0.8), r2(TY + TR - 0.05), r2(TZ)],
    radius: 0.08,
    height: 0.3,
    sides: 6,
    color: C.fence,
    collide: false,
  });

  // Out in the strip toward the rail yard: the forklift that works the bay, the skip of
  // empty drums.
  n.push(prefab('forklift', GX + 0.3, hz + 7.1, { id: 'os-forklift', yaw: 200 }));
  n.push(prefab('skip-bin', 5.2, hz + 4.8, { id: 'os-skip', yaw: -8 }));
  return n;
}

/** Storage shed 1: an enclosed store beside an open-sided bay. */
export function storageShedOne({ C, L, D, h = 6 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const WX = -2; // the store's east wall, the bay's west
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, WX, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: hz, at: -10, w: 5, y: 0, h: 4.5 },
        { axis: 'x', c: -hz, at: -12, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed store north') },
        { axis: 'z', c: WX, at: 4, w: 3, y: 0, h: 3 },
      ],
      inside: C['ship-inside'],
      outside: C['shed-dark'],
    }),
  );
  n.push(
    ided('s1-store-roof', box(-hx - 0.3, -hz - 0.3, WX, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );
  n.push(ided('s1-bay-roof', box(WX, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.shed)));
  for (const z of [-hz + 0.3, -hz / 3, hz / 3, hz - 0.3])
    n.push(
      ided(
        `s1-column-${Math.round(z + 50)}`,
        box(hx - 0.5, z - 0.2, hx - 0.1, z + 0.2, 0, h, C.fence),
      ),
    );
  const racks = ['warehouse-rack-stocked-6', 'warehouse-rack', 'warehouse-rack-stocked-3'];
  [-12, -4].forEach((z, r) =>
    [-17, -14.1, -11.2, -8.3].forEach((x, k) =>
      n.push(prefab(racks[(r + k) % 3], x, z, { id: `s1-rack-${r + 1}-${k + 1}` })),
    ),
  );
  // the open bay: pallets of stock and a forklift
  n.push(prefab('concrete-bag-pallet-1', 4, -10, { id: 's1-bags-1' }));
  n.push(prefab('concrete-bag-pallet-1', 6.4, -9.6, { id: 's1-bags-2', yaw: 10 }));
  n.push(prefab('freight-crate', 10, 4, { id: 's1-pallet-1' }));
  n.push(prefab('freight-crate', 14, -4, { id: 's1-crate-1' }));
  n.push(prefab('freight-crate', 14, -2.6, { id: 's1-crate-2', yaw: 5 }));
  n.push(prefab('forklift', 6, 10, { id: 's1-forklift', yaw: 60 }));
  return n;
}

/** Storage shed 2: an enclosed hall of rack rows with an office in a corner. */
export function storageShedTwo({ C, L, D, h = 7 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const glass = C['ship-glass'];
  const of = [hx - 10, hz - 8, hx - 1, hz - 1];
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: hz, at: -14, w: 5, y: 0, h: 4.6 },
        { axis: 'x', c: hz, at: 4, w: 5, y: 0, h: 4.6 },
        { axis: 'x', c: -hz, at: -4, w: 5, y: 0, h: 4.6 },
        { axis: 'z', c: -hx, at: 6, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed hall west') },
        { axis: 'z', c: hx, at: -10, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed hall east') },
      ],
      inside: C['ship-inside'],
      outside: C['shed-dark'],
    }),
  );
  n.push(
    ...roomWalls({
      rooms: [{ r: of, yb: 0, yt: 3 }],
      openings: [
        {
          axis: 'z',
          c: of[0],
          at: of[1] + 1.5,
          w: 1,
          y: 0,
          h: 2.1,
          door: doorOf(C, 'Shed office'),
        },
        { axis: 'x', c: of[1], at: of[0] + 5, w: 3, y: 1, h: 1.1, glass },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(
    ided(
      's2-office-roof',
      box(of[0] - 0.1, of[1] - 0.1, of[2] + 0.1, of[3] + 0.1, 3, 3.15, C.offices),
    ),
  );
  n.push(
    ided('s2-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );
  // Rack rows along x, back to back in pairs, a cross aisle in the middle; one bay in three empty.
  const racks = ['warehouse-rack-stocked-6', 'warehouse-rack-stocked-3', 'warehouse-rack'];
  [-14, -12.7, -3, -1.7].forEach((z, r) =>
    [-22, -19.2, -16.4, -13.6, -10.8, 2.2, 5, 7.8, 10.6, 13.4].forEach((x, k) =>
      n.push(
        prefab(racks[(r + k) % 3], x, z, {
          id: `s2-rack-${r + 1}-${k + 1}`,
          ...(r % 2 ? { yaw: 180 } : {}),
        }),
      ),
    ),
  );
  n.push(prefab('forklift', -4, 8, { id: 's2-forklift', yaw: 20 }));
  n.push(prefab('freight-crate', -18, 10, { id: 's2-pallet-1' }));
  n.push(prefab('freight-crate', -15.8, 10.4, { id: 's2-pallet-2', yaw: 12 }));
  n.push(prefab('metal-desk', of[0] + 4, of[3] - 1.2, { id: 's2-office-desk', yaw: 180 }));
  return n;
}

/**
 * The north checkpoint in map coordinates, on the checkpoint road (x `rx`, `w` wide).
 * @param {{ C: Record<string, any>, rx: number, w: number }} o
 */
export function checkpoint({ C, rx, w }) {
  const n = [];
  const [x0, x1] = [rx - w / 2 - 0.6, rx + w / 2 + 0.6];
  // the canopy over the lane, on four columns
  for (const [k, x, z] of [
    [1, x0, 9],
    [2, x1, 9],
    [3, x0, 19],
    [4, x1, 19],
  ])
    n.push(ided(`cp-column-${k}`, box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 5.2, C.fence)));
  n.push(ided('cp-canopy', box(x0 - 0.6, 8.2, x1 + 0.6, 19.8, 5.2, 5.5, C.offices)));
  n.push(ided('cp-canopy-band', drawn(x0 - 0.62, 8.18, x1 + 0.62, 19.82, 4.9, 5.2, C.crane)));
  // (the graded road stands about 0.2 m over the map's zero here, as the booth does)
  n.push(prefab('boom-barrier', rx, 11, { id: 'cp-boom' }, 0.25));
  // the guardhouse west of the lane
  const gh = [x0 - 9.5, 12, x0 - 2.5, 17];
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      floorTop: 0.3, // over the road's grading here (about 0.2 m), which it stands in
      rooms: [{ r: gh, yb: 0, yt: 3 }],
      openings: [
        { axis: 'z', c: gh[2], at: 15.5, w: 1.1, y: 0, h: 2.1, door: doorOf(C, 'Guardhouse') },
        { axis: 'z', c: gh[2], at: 13.2, w: 1.6, y: 1, h: 1.1, glass: C['ship-glass'] },
        { axis: 'x', c: gh[1], at: gh[0] + 3.5, w: 2.4, y: 1, h: 1.1, glass: C['ship-glass'] },
      ],
      inside: C.offices,
      outside: C.offices,
    }).map((wl, j) => ({ ...wl, id: `cp-guardhouse-wall-${j + 1}` })),
  );
  n.push(
    ided(
      'cp-guardhouse-roof',
      box(gh[0] - 0.2, gh[1] - 0.2, gh[2] + 0.2, gh[3] + 0.2, 3, 3.25, C.offices),
    ),
  );
  n.push(prefab('metal-desk', gh[0] + 3.5, gh[1] + 1, { id: 'cp-guardhouse-desk' }));
  n.push(prefab('locker-bank', gh[0] + 0.6, gh[3] - 1.5, { id: 'cp-guardhouse-lockers', yaw: 90 }));
  // palisade wings out from the lane either side
  for (let k = 0; k < 4; k++) {
    n.push(prefab('palisade-fence', gh[0] - 1.55 - k * 3.1, 8, { id: `cp-fence-w-${k + 1}` }));
    // the first panel stands on the road's graded edge
    n.push(
      prefab('palisade-fence', x1 + 4.55 + k * 3.1, 8, { id: `cp-fence-e-${k + 1}` }, k ? 0 : 0.12),
    );
  }
  return n;
}
