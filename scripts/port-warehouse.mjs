// The Port's Main Warehouse (roadmap PT-4), used by gen-port.mjs. Built in its own frame
// (x along its length, west to east; z across, north to south; origin at its middle on the
// ground) and turned to the image's angle:
//
// - The shell: walls to 11 m, a flat roof out of reach. Ways in: a big opening at each end,
//   five loading bays on the south side (three open, two shuttered) under the canopy the
//   image shows, two staff doors on the north side, the offices' outside door on the west.
// - The rack hall in the middle: four double rows of stocked racks, each split by a cross
//   aisle at a different place, so no aisle runs the hall's length and no line runs far;
//   forklifts and pallets left in the aisles.
// - The cold store in the east third (the user's call): an insulated block inside the shell,
//   a cold corridor down its middle (in from the rack hall, out through the east end door),
//   chill and freezer rooms off it, the plant room and the packing room, and the dispatch
//   lane along the south behind the two east loading bays.
// - The offices at the west end, one storey; their roof is a railed mezzanine reached by
//   stairs from the hall, an exposed perch over the racks that the AI follows you onto.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

/** @param {{ C: Record<string, any>, w: number, d: number, h?: number }} o */
export function mainWarehouse({ C, w, d, h = 11 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const steel = C.fence;
  const BAYS = [-14, -2, 10, 22, 34];
  const SHUT = new Set([-14]);
  const CX = 19; // the cold store's west wall

  // ---------------------------------------------------------------- the shell
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'z', c: hx, at: -2, w: 6, y: 0, h: 4.5 },
        { axis: 'z', c: -hx, at: 14, w: 5, y: 0, h: 4.5 },
        {
          axis: 'z',
          c: -hx,
          at: 2,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Warehouse west' },
        },
        {
          axis: 'x',
          c: -hz,
          at: -20,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Warehouse north 1' },
        },
        {
          axis: 'x',
          c: -hz,
          at: 25,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Warehouse north 2' },
        },
        ...BAYS.map((x) => ({ axis: 'x', c: hz, at: x, w: 4, y: 0, h: 4.5 })),
      ],
      inside: C['ship-inside'],
      outside: C.warehouse,
    }),
  );
  n.push(ided('wh-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.warehouse)));
  // The shuttered bays: the shutter down inside the opening.
  for (const x of SHUT)
    n.push(ided(`wh-shutter-${x + 20}`, box(x - 2, hz - 0.08, x + 2, hz + 0.08, 0, 4.5, steel)));
  // The canopy over the bays (the image's white strip), on solid posts.
  const cz = [hz, hz + 6];
  n.push(ided('wh-canopy', box(BAYS[0] - 5, cz[0] + 0.1, BAYS[4] + 5, cz[1], 5.6, 5.9, C.shed)));
  for (const x of [BAYS[0] - 4.6, 4, BAYS[4] + 4.6])
    n.push(
      ided(
        `wh-canopy-post-${Math.round(x + 30)}`,
        box(x - 0.15, cz[1] - 0.4, x + 0.15, cz[1] - 0.1, 0, 5.6, steel),
      ),
    );
  // Bay bumpers, drawn.
  for (const x of BAYS)
    n.push(
      ided(
        `wh-bay-mark-${x + 20}`,
        drawn(x - 2.1, hz + 0.1, x + 2.1, hz + 0.3, 0.04, 0.05, C.crane),
      ),
    );
  // A container truck backed up to the middle bay.
  n.push(prefab('container-truck', 10, hz + 8.5, { id: 'wh-truck', yaw: 180 }));

  // ---------------------------------------------------------------- the offices and mezzanine
  const OF = { x0: -hx + 0.3, x1: -hx + 13, z0: -hz + 0.3, z1: -hz + 26 };
  const OH = 3.6;
  n.push(
    ...roomWalls({
      rooms: [
        { r: [OF.x0, OF.z0, OF.x1, -hz + 12], yb: 0, yt: OH },
        { r: [OF.x0, -hz + 12, OF.x1, OF.z1], yb: 0, yt: OH },
      ],
      openings: [
        {
          axis: 'z',
          c: OF.x1,
          at: -hz + 6,
          w: 1,
          y: 0,
          h: 2.1,
          door: { color: steel, name: 'Warehouse office 1' },
        },
        {
          axis: 'z',
          c: OF.x1,
          at: -hz + 15,
          w: 1,
          y: 0,
          h: 2.1,
          door: { color: steel, name: 'Warehouse office 2' },
        },
        { axis: 'x', c: -hz + 12, at: OF.x0 + 3, w: 1, y: 0, h: 2.1 },
        { axis: 'z', c: OF.x1, at: -hz + 9.5, w: 3, y: 1, h: 1.2, glass: C['ship-glass'] },
        { axis: 'z', c: OF.x1, at: -hz + 22.5, w: 3, y: 1, h: 1.2, glass: C['ship-glass'] },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  // The mezzanine: the offices' roof, railed along its open sides, stairs up from the hall.
  const MZ = OH;
  n.push(
    ided(
      'wh-mezzanine',
      box(OF.x0 - 0.1, OF.z0 - 0.1, OF.x1 + 0.1, OF.z1 + 0.1, MZ, MZ + 0.2, C.deck),
    ),
  );
  const top = MZ + 0.2;
  // the east edge, open where the stairs' landing meets it
  n.push(
    ided(
      'wh-mz-rail-e-1',
      box(OF.x1, OF.z0 + 0.2, OF.x1 + 0.1, OF.z1 - 10, top, top + 1.1, C.crane),
    ),
  );
  n.push(
    ided('wh-mz-rail-e-2', box(OF.x1, OF.z1 - 6.5, OF.x1 + 0.1, OF.z1, top, top + 1.1, C.crane)),
  );
  n.push(
    ided(
      'wh-mz-rail-s',
      box(OF.x0 + 0.2, OF.z1, OF.x1 + 0.1, OF.z1 + 0.1, top, top + 1.1, C.crane),
    ),
  );
  // Stairs up along the east face of the offices, from the hall's floor (climbing north).
  n.push({
    type: 'stairs',
    id: 'wh-mz-stairs',
    color: steel,
    pos: [OF.x1 + 1, 0, OF.z1 - 3.3],
    yaw: 180,
    size: [1.6, top, 6.4],
    sides: 1,
  });
  n.push(
    ided('wh-mz-landing', box(OF.x1 + 0.1, OF.z1 - 10, OF.x1 + 1.8, OF.z1 - 6.5, 0, top, steel)),
  );
  n.push(
    ided(
      'wh-mz-rail-stairs',
      box(OF.x1 + 1.8, OF.z1 - 10, OF.x1 + 1.9, OF.z1 - 0.1, 0, top + 1.1, C.crane),
    ),
  );
  n.push(
    ided(
      'wh-mz-landing-rail',
      box(OF.x1 + 0.1, OF.z1 - 10.1, OF.x1 + 1.8, OF.z1 - 10, top, top + 1.1, C.crane),
    ),
  );
  // Office furniture, no loot.
  n.push(prefab('metal-desk', OF.x0 + 4, -hz + 4, { id: 'wh-of-desk-1' }));
  n.push(prefab('metal-desk', OF.x0 + 8, -hz + 4, { id: 'wh-of-desk-2' }));
  n.push(prefab('metal-shelving', OF.x0 + 0.6, -hz + 8, { id: 'wh-of-shelf', yaw: 90 }));
  n.push(prefab('locker-bank', OF.x0 + 6, -hz + 25.3, { id: 'wh-of-lockers', yaw: 180 }));
  n.push(prefab('metal-desk', OF.x0 + 5, -hz + 18, { id: 'wh-of-desk-3', yaw: 90 }));

  // ---------------------------------------------------------------- the rack hall
  // Four double rows along x; each row's cross aisle (a 4.5 m gap) at a different x.
  // One bay in three emptied (the port's abandoned), the rest the lighter stocked looks.
  const RACKS = ['warehouse-rack', 'warehouse-rack-stocked-6', 'warehouse-rack-stocked-3'];
  const RX = [-37, 15];
  const rows = [
    { z: -20, gap: -24 },
    { z: -11, gap: -2 },
    { z: -2, gap: -15 },
    { z: 7, gap: 6 },
  ];
  rows.forEach((row, r) => {
    for (const side of [-1, 1]) {
      const rz = row.z + side * 0.56;
      for (let x = RX[0]; x + 2.9 <= RX[1]; x += 2.9) {
        if (x + 2.9 > row.gap - 2.25 && x < row.gap + 2.25) continue;
        n.push(
          prefab(
            RACKS[(((r * 3 + Math.round(x / 2.9) + (side > 0 ? 1 : 0)) % 3) + 3) % 3],
            x + 1.45,
            rz,
            {
              id: `wh-rack-${r + 1}-${side > 0 ? 's' : 'n'}-${Math.round(x + 40)}`,
              ...(side > 0 ? { yaw: 180 } : {}),
            },
          ),
        );
      }
    }
  });
  // Left in the aisles: forklifts, pallets of stock.
  n.push(prefab('forklift', -8, -15.5, { id: 'wh-forklift-1', yaw: 90 }));
  n.push(prefab('forklift', 8, 2.5, { id: 'wh-forklift-2', yaw: -80 }));
  for (const [k, x, z] of [
    [1, -28, -6.5],
    [2, 2, -15.5],
    [3, -18, 11.5],
  ])
    n.push(prefab('wood-pallet-boxes', x, z, { id: `wh-aisle-pallet-${k}` }));

  // Stretch-wrapped stock stacked in the aisles, above eye height, each from one side, the
  // next from the other: you weave through, and no line runs down an aisle (level-design
  // principle 5). Aisles' edges are the rack rows' faces.
  const face = (row, side) => rows[row].z + side * 1.11;
  const WRAP = '#b8c3c9';
  const stack = (id, x, za, zb) =>
    x < CX - 0.8 &&
    n.push(
      ided(
        `wh-stack-${id}`,
        box(x - 0.6, Math.min(za, zb), x + 0.6, Math.max(za, zb), 0, 2.1, WRAP),
      ),
    );
  const aisle = (k, zn, zs, xs) =>
    xs.forEach(([x, fromNorth], j) =>
      stack(`${k}-${j + 1}`, x, fromNorth ? zn + 0.1 : zs - 0.1, fromNorth ? zn + 5.1 : zs - 5.1),
    );
  aisle('n', -hz + 0.3, face(0, -1), [
    [-36, true],
    [-14, false],
    [8, true],
    [30, false],
  ]);
  aisle('1', face(0, 1), face(1, -1), [
    [-30, true],
    [-16, false],
    [6, true],
    [26, false],
  ]);
  aisle('2', face(1, 1), face(2, -1), [
    [-20, true],
    [-4, false],
    [10, true],
    [30, true],
  ]);
  aisle('3', face(2, 1), face(3, -1), [
    [-30, false],
    [-12, true],
    [3, false],
    [20, false],
  ]);
  aisle('s', face(3, 1), hz - 7, [
    [-30, true],
    [-6, false],
    [16, true],
    [44, true],
  ]);

  // The wide lane along the bays: two more staggered bands, clear in front of each bay.
  for (const [k, x, za, zb] of [
    [1, -20, 13.2, 18.2],
    [2, 2, 13.2, 18.2],
    [3, 26, 12.5, 17.5],
    [4, -26, 22.3, 29.2],
    [5, 4, 22.3, 29.2],
    [6, 28, 22.3, 29.2],
    [7, 46, 13, 18],
    [8, -40, 17, 22],
    [9, -8, 8.2, 13.2],
    [10, 16, 24, 29.2],
    [11, -8, 24, 29.2],
  ])
    stack(`b-${k}`, x, za, zb);

  // ---------------------------------------------------------------- the cold store
  n.push(...coldStore({ C, hx, hz, CX }));
  // Strip lights under the roof, drawn (out of reach).
  for (const x of [-30, -10, 10, 30])
    n.push(
      ided(
        `wh-light-${x + 40}`,
        drawn(x - 6, -0.15, x + 6, 0.15, h - 0.6, h - 0.5, C.superstructure),
      ),
    );
  // The floor's painted lanes, drawn.
  n.push(
    ...union([[RX[0] - 1, 16.5, CX - 0.5, 16.7]], [], 0.04, 0.05, C.crane, { collide: false }).map(
      (b, k) => ided(`wh-lane-${k + 1}`, b),
    ),
  );
  return n;
}

/**
 * The cold store: the warehouse's east third from x = CX, inset 0.3 m from the shell's walls
 * (the shell's openings there get a matching one in its own wall).
 */
function coldStore({ C, hx, hz, CX }) {
  const n = [];
  const H = 5;
  const [X1, Z0, Z1] = [hx - 0.3, -hz + 0.3, hz - 0.3];
  const door = (name) => ({ color: C.fence, name });
  n.push(
    ...roomWalls({
      rooms: [
        { r: [CX, Z0, 37, -6], yb: 0, yt: H }, // chill room
        { r: [37, Z0, X1, -6], yb: 0, yt: H }, // freezer 1
        { r: [CX, -6, X1, 2], yb: 0, yt: H }, // the cold corridor
        { r: [CX, 2, 37, 12], yb: 0, yt: H }, // freezer 2
        { r: [37, 2, 46, 12], yb: 0, yt: H }, // plant room
        { r: [46, 2, X1, 12], yb: 0, yt: H }, // packing
        { r: [CX, 12, X1, Z1], yb: 0, yt: H }, // dispatch
      ],
      openings: [
        { axis: 'z', c: CX, at: -2, w: 3, y: 0, h: 3.5 },
        { axis: 'z', c: X1, at: -2, w: 6, y: 0, h: 4.5 },
        { axis: 'x', c: Z0, at: 25, w: 1.2, y: 0, h: 2.2 },
        { axis: 'x', c: -6, at: 28, w: 2, y: 0, h: 3, door: door('Chill room') },
        { axis: 'x', c: -6, at: 46, w: 2, y: 0, h: 3, door: door('Freezer 1') },
        { axis: 'x', c: 2, at: 28, w: 2, y: 0, h: 3, door: door('Freezer 2') },
        { axis: 'x', c: 12, at: 30, w: 2, y: 0, h: 3 },
        { axis: 'x', c: 2, at: 41.5, w: 1.2, y: 0, h: 2.2, door: door('Plant room') },
        { axis: 'x', c: 2, at: 50, w: 1.6, y: 0, h: 2.4 },
        { axis: 'x', c: 12, at: 51, w: 2.4, y: 0, h: 3 },
        { axis: 'z', c: CX, at: 20.5, w: 4, y: 0, h: 4 },
        { axis: 'x', c: Z1, at: 22, w: 4, y: 0, h: 4.5 },
        { axis: 'x', c: Z1, at: 34, w: 4, y: 0, h: 4.5 },
      ],
      inside: '#dfe5e8',
      outside: '#c8d0d4',
    }),
  );
  n.push(ided('cs-roof', box(CX, Z0, X1, Z1, H, H + 0.3, '#c8d0d4')));
  // the strip curtain in from the rack hall, drawn
  n.push(ided('cs-curtain', drawn(CX - 0.12, -3.5, CX - 0.08, -0.5, 0.2, 3.5, '#9fb8c4')));
  // racks: back to back down the chill room and freezer 1, one row in freezer 2; one bay in
  // three empty, as in the rack hall
  const RACKS = ['warehouse-rack', 'warehouse-rack-stocked-6', 'warehouse-rack-stocked-3'];
  const row = (id, x0, count, z, back) => {
    for (let k = 0; k < count; k++)
      n.push(
        prefab(RACKS[k % 3], x0 + 1.4 + k * 2.8, z, {
          id: `${id}-${k + 1}`,
          ...(back ? { yaw: 180 } : {}),
        }),
      );
  };
  row('cs-chill-n', CX + 1, 5, -19.6, false);
  row('cs-chill-s', CX + 1, 5, -18.5, true);
  row('cs-freezer-1-n', 38, 6, -19.6, false);
  row('cs-freezer-1-s', 38, 6, -18.5, true);
  row('cs-freezer-2', CX + 1, 5, 11.2, true);
  // the plant room's compressors, the packing benches, the dispatch lane's pallets
  n.push(ided('cs-compressor-1', box(38, 8, 41, 11.5, 0, 2, C['ship-engine'])));
  n.push(ided('cs-compressor-2', box(42, 8, 45, 11.5, 0, 2, C['ship-engine'])));
  n.push(prefab('electrical-cabinet', 45.4, 3, { id: 'cs-plant-cabinet', yaw: -90 }));
  n.push(prefab('metal-desk', 50, 9, { id: 'cs-packing-bench-1' }));
  n.push(prefab('metal-desk', 53, 9, { id: 'cs-packing-bench-2' }));
  n.push(prefab('wood-pallet-large', 27, 20, { id: 'cs-dispatch-pallet-1' }));
  n.push(prefab('crate', 26.5, 19.6, { id: 'cs-dispatch-crate-1' }, 0.2));
  n.push(prefab('crate', 27.5, 20.4, { id: 'cs-dispatch-crate-2' }, 0.2));
  n.push(prefab('wood-pallet-large', 42, 24, { id: 'cs-dispatch-pallet-2' }));
  n.push(prefab('forklift', 46, 18, { id: 'cs-forklift', yaw: 90 }));
  return n;
}
