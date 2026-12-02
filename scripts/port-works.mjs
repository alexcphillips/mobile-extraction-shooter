// The Port's Maintenance Facility, Storage Sheds and North Checkpoint (roadmap PT-9), used by
// gen-port.mjs. Each building is built in its own frame (x along its length, z across it,
// origin at its middle on the ground) and turned to the image's angle:
//
// - The maintenance garage: a vehicle hall with three big doors east (the image's arches), two
//   lifts with cars up on them (you walk under), a truck in for work; a lean-to of parts store,
//   office and lockers down its west side.
// - The maintenance workshop: three bays through from one to the next, each with a big door
//   north to the yard; a lean-to of stores, office, break room and lockers along the south.
// - The oil store (the red roof): one room of drums and shelves.
// - Storage shed 1: an enclosed store (the image's dark roof) beside an open-sided bay on
//   columns (its light roof). Storage shed 2: an enclosed hall of rack rows with an office.
//   The huts: three small lock-up huts in a row.
// - The checkpoint (map coordinates): a canopy over the lane, a boom barrier, the guard booth,
//   a guardhouse, palisade wings either side.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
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

/** The oil store (the red roof): one room. */
export function oilStore({ C, L, D, h = 3.2 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: -hz, at: 3, w: 2.4, y: 0, h: 2.4, door: doorOf(C, 'Oil store') },
        { axis: 'z', c: -hx, at: 0, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Oil store west') },
      ],
      inside: C['ship-inside'],
      outside: C.maintenance,
    }),
  );
  n.push(
    ided('os-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.25, C['red-roof'])),
  );
  n.push(prefab('steel-barrel', -5, 2.5, { id: 'os-drums-1-1' }));
  n.push(prefab('steel-barrel', -5 + 0.7, 2.5 + 0.2, { id: 'os-drums-1-2' }));
  n.push(prefab('steel-barrel', -2, 2.5, { id: 'os-drums-2-1' }));
  n.push(prefab('steel-barrel', -2 + 0.7, 2.5 + 0.2, { id: 'os-drums-2-2' }));
  n.push(prefab('metal-shelving', 6, hz - 0.5, { id: 'os-shelf', yaw: 180 }));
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

/** The huts: three small lock-ups in a row along z, L × D overall. */
export function storageHuts({ C, L, D }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const huts = [
    [-hz + 0.5, -hz + 8.5],
    [-4, 4],
    [hz - 8.5, hz - 0.5],
  ];
  huts.forEach(([z0, z1], k) => {
    const r = [-hx + 3, z0, -hx + 10, z1];
    n.push(
      ...roomWalls({
        rooms: [{ r, yb: 0, yt: 2.8 }],
        openings: [
          {
            axis: 'z',
            c: r[2],
            at: (z0 + z1) / 2,
            w: 1.2,
            y: 0,
            h: 2.1,
            door: doorOf(C, `Hut ${k + 1}`),
          },
          { axis: 'x', c: z0, at: r[0] + 3.5, w: 1.6, y: 1, h: 1, glass: C['ship-glass'] },
        ],
        inside: C.offices,
        outside: C.offices,
      }).map((w, j) => ({ ...w, id: `hut-${k + 1}-wall-${j + 1}` })),
    );
    n.push(
      ided(
        `hut-${k + 1}-roof`,
        box(r[0] - 0.2, z0 - 0.2, r[2] + 0.2, z1 + 0.2, 2.8, 3.05, C.offices),
      ),
    );
    n.push(
      prefab('metal-shelving', r[0] + 0.5, (z0 + z1) / 2, { id: `hut-${k + 1}-shelf`, yaw: 90 }),
    );
  });
  n.push(prefab('freight-crate', hx - 3, -6, { id: 'huts-pallet' }));
  n.push(prefab('steel-barrel', hx - 3.5, 7, { id: 'huts-drums-1' }));
  n.push(prefab('steel-barrel', hx - 3.5 + 0.7, 7 + 0.2, { id: 'huts-drums-2' }));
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
