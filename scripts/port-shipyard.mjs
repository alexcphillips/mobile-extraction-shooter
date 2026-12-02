// The Port's Shipyard Workshop (roadmap PT-7), used by gen-port.mjs. Each building is built
// in its own frame (x along its length, z across it, origin at its middle on the ground) and
// turned to the image's angle there:
//
// - The workshop: the fabrication hall and the assembly bay along its east side, one
//   building. The hall's floor is open for plate work under an overhead crane: a hull panel,
//   plate stacks, the rolling machine, welding screens and cutting tables break it up. Along
//   its south side (the image's lower roof) a two-storey strip: the plate store, lockers,
//   the tool crib, the stair hall, the gas store and the welding stores below; the drawing
//   office, the break room, the foreman's office and a meeting room above, each opening onto
//   a railed balcony over the hall floor. The balcony is an exposed perch with its own stair
//   down; the stair hall is the other way up. The bay is taller, open at both ends, with a
//   hull block under construction in it (a walk-in maze of bulkheads) under a gantry crane.
// - The steel shed (north): open-sided on solid columns, cantilever racks of steel stock.
// - The paint shop (the red roof): the spray booth, the mixing room, an office.
// - The quay store: racks and an office. The site hut: one room.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

// The workshop, in its own frame.
const HX = 42.75; // the hall's half length
const HZ0 = -28.1; // the hall's north wall
const LZ = 17; // the hall's south wall, the strip's north
const HZ1 = 28.1; // the strip's south wall
const BZ = 15; // the balcony's edge
const HH = 12; // the hall's walls
const BX1 = 66.1; // the bay's east wall
const BZ0 = -34.35;
const BZ1 = 26.4;
const BH = 16;
const G = 4.2;
const U = 4.4;
const UT = 8.4;
const LANE = [7.8, 9.8]; // the stair hall's flight (x), rising north
const FLIGHT = [19, 26];
const BLANE = [-36, -33.6]; // the balcony's stair (x), rising south onto it

/** The workshop: the hall, its two-storey strip and balcony, the assembly bay. */
export function shipyardWorkshop({ C }) {
  const n = [];
  const steel = C.fence;
  const inside = C['ship-inside'];
  const glass = C['ship-glass'];
  const door = (name) => ({ color: steel, name });
  const win = (axis, c, at, w, y = 1) => ({ axis, c, at, w, y, h: 1.4, glass });

  const rooms = [
    { r: [-HX, HZ0, HX, LZ], yb: 0, yt: HH }, // the hall
    { r: [HX, BZ0, BX1, BZ1], yb: 0, yt: BH }, // the assembly bay
    // the strip, ground floor
    { r: [-HX, LZ, -28, HZ1], yb: 0, yt: G }, // plate store
    { r: [-28, LZ, -14, HZ1], yb: 0, yt: G }, // lockers
    { r: [-14, LZ, -2, HZ1], yb: 0, yt: G }, // tool crib
    { r: [-2, LZ, 10, HZ1], yb: 0, yt: G }, // stair hall
    { r: [10, LZ, 24, HZ1], yb: 0, yt: G }, // gas store
    { r: [24, LZ, HX, HZ1], yb: 0, yt: G }, // welding stores
    // upstairs
    { r: [-HX, LZ, -20, HZ1], yb: U, yt: UT }, // drawing office
    { r: [-20, LZ, -2, HZ1], yb: U, yt: UT }, // break room
    { r: [-2, LZ, 10, HZ1], yb: U, yt: UT }, // stair hall
    { r: [10, LZ, 26, HZ1], yb: U, yt: UT }, // foreman
    { r: [26, LZ, HX, HZ1], yb: U, yt: UT }, // meeting room
  ];
  const openings = [
    // the hall: two big doors north, a door west; through to the bay
    { axis: 'x', c: HZ0, at: -20, w: 8, y: 0, h: 7 },
    { axis: 'x', c: HZ0, at: 15, w: 8, y: 0, h: 7 },
    { axis: 'z', c: -HX, at: -10, w: 1.4, y: 0, h: 2.2, door: door('Workshop west') },
    { axis: 'z', c: HX, at: -10, w: 8, y: 0, h: 7 },
    win('z', -HX, 5, 6, 3),
    // the hall's south wall (one run to its top, so the floors' openings are staggered)
    { axis: 'x', c: LZ, at: -35, w: 5, y: 0, h: 3.8 },
    { axis: 'x', c: LZ, at: -16, w: 1, y: 0, h: 2.1, door: door('Lockers') },
    { axis: 'x', c: LZ, at: -8, w: 1.2, y: 0, h: 2.1, door: door('Tool crib') },
    { axis: 'x', c: LZ, at: 4, w: 2, y: 0, h: 2.3 },
    { axis: 'x', c: LZ, at: 14, w: 1, y: 0, h: 2.1, door: door('Gas store') },
    { axis: 'x', c: LZ, at: 28, w: 1, y: 0, h: 2.1, door: door('Welding stores') },
    { axis: 'x', c: LZ, at: -30, w: 1, y: U, h: 2.1, door: door('Drawing office') },
    win('x', LZ, -41, 2.5, U + 1),
    win('x', LZ, -25, 6, U + 1),
    { axis: 'x', c: LZ, at: -18, w: 1, y: U, h: 2.1, door: door('Break room') },
    win('x', LZ, -12, 5, U + 1),
    { axis: 'x', c: LZ, at: 1, w: 1.6, y: U, h: 2.3 },
    { axis: 'x', c: LZ, at: 11.5, w: 1, y: U, h: 2.1, door: door('Foreman') },
    win('x', LZ, 19.5, 7, U + 1),
    { axis: 'x', c: LZ, at: 30.5, w: 1, y: U, h: 2.1, door: door('Meeting room') },
    win('x', LZ, 37, 6, U + 1),
    // the strip's outside: the plate store's roller door, doors, windows
    { axis: 'x', c: HZ1, at: -35, w: 5, y: 0, h: 3.8 },
    { axis: 'x', c: HZ1, at: -26, w: 1.2, y: 0, h: 2.2, door: door('Lockers south') },
    { axis: 'x', c: HZ1, at: 0, w: 1.4, y: 0, h: 2.2, door: door('Workshop south') },
    win('x', HZ1, -8, 3),
    win('x', HZ1, 18, 3),
    win('x', HZ1, 33, 3),
    win('x', HZ1, -31, 6, U + 1),
    win('x', HZ1, -11, 6, U + 1),
    win('x', HZ1, 18, 6, U + 1),
    win('x', HZ1, 34, 6, U + 1),
    // between the upstairs rooms
    { axis: 'z', c: -20, at: 24, w: 1, y: U, h: 2.1 },
    { axis: 'z', c: -2, at: 22, w: 1, y: U, h: 2.1 },
    { axis: 'z', c: 10, at: 18, w: 1, y: U, h: 2.1 },
    { axis: 'z', c: 26, at: 24, w: 1, y: U, h: 2.1, door: door('Meeting room side') },
    // the bay: open both ends, a side door, the welding stores' door
    { axis: 'x', c: BZ0, at: (HX + BX1) / 2, w: 10, y: 0, h: 10 },
    { axis: 'x', c: BZ1, at: (HX + BX1) / 2, w: 10, y: 0, h: 10 },
    { axis: 'z', c: BX1, at: 0, w: 1.4, y: 0, h: 2.2, door: door('Assembly bay east') },
    { axis: 'z', c: HX, at: 22, w: 1.2, y: 0, h: 2.2, door: door('Bay stores') },
  ];
  n.push(...roomWalls({ floor: '#8a8780', rooms, openings, inside, outside: C.workshop }));

  // The strip's upper floor and the balcony, one slab; the roofs.
  n.push(
    ...union([[-HX, BZ, HX, HZ1]], [[LANE[0], FLIGHT[0], LANE[1], FLIGHT[1]]], G, U, C.deck).map(
      (b, k) => ided(`ws-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('ws-hall-roof', box(-HX - 0.3, HZ0 - 0.3, HX, LZ, HH, HH + 0.3, C.workshop)));
  n.push(ided('ws-strip-roof', box(-HX - 0.3, LZ, HX, HZ1 + 0.3, UT, UT + 0.3, C.workshop)));
  n.push(ided('ws-bay-roof', box(HX, BZ0 - 0.3, BX1 + 0.3, BZ1 + 0.3, BH, BH + 0.3, C.workshop)));

  // The stair hall's flight, walled below, railed round its hole above.
  n.push({
    type: 'stairs',
    id: 'ws-stairs',
    color: steel,
    pos: [(LANE[0] + LANE[1]) / 2, 0, (FLIGHT[0] + FLIGHT[1]) / 2],
    yaw: 180,
    size: [LANE[1] - LANE[0], U, FLIGHT[1] - FLIGHT[0]],
  });
  n.push(ided('ws-stairs-wall', box(LANE[0] - 0.1, FLIGHT[0], LANE[0], FLIGHT[1], 0, G, steel)));
  n.push(
    ided(
      'ws-stairs-rail',
      box(LANE[0] - 0.1, FLIGHT[0], LANE[0], FLIGHT[1] + 0.1, U, U + 1.1, C.crane),
    ),
  );
  n.push(
    ided(
      'ws-stairs-rail-s',
      box(LANE[0], FLIGHT[1], LANE[1], FLIGHT[1] + 0.1, U, U + 1.1, C.crane),
    ),
  );
  // The balcony: its stair up from the hall floor, its rail, the columns under it.
  n.push({
    type: 'stairs',
    id: 'ws-balcony-stairs',
    color: steel,
    pos: [(BLANE[0] + BLANE[1]) / 2, 0, BZ - 3.5],
    size: [BLANE[1] - BLANE[0], U, 7],
  });
  // Its upper half walled both sides: an open side there is a 3.9 m drop.
  n.push(
    ided('ws-balcony-stairs-side-w', box(BLANE[0] - 0.1, BZ - 4, BLANE[0], BZ, 0, U + 1.1, steel)),
  );
  n.push(
    ided('ws-balcony-stairs-side-e', box(BLANE[1], BZ - 4, BLANE[1] + 0.1, BZ, 0, U + 1.1, steel)),
  );
  n.push(ided('ws-balcony-rail-w', box(-HX + 0.1, BZ, BLANE[0], BZ + 0.1, U, U + 1.1, C.crane)));
  n.push(ided('ws-balcony-rail-e', box(BLANE[1], BZ, HX - 0.1, BZ + 0.1, U, U + 1.1, C.crane)));
  for (let k = 0; k < 9; k++) {
    const x = -38 + k * 9.5;
    if (x > BLANE[0] - 0.6 && x < BLANE[1] + 0.6) continue;
    n.push(
      ided(`ws-balcony-column-${k + 1}`, box(x - 0.2, BZ + 0.1, x + 0.2, BZ + 0.5, 0, G, steel)),
    );
  }

  // The overhead crane: columns along the north wall, its rails and bridge out of reach.
  for (let k = 0; k < 9; k++) {
    const x = -38 + k * 9.5;
    n.push(
      ided(`ws-crane-column-${k + 1}`, box(x - 0.3, HZ0 + 0.1, x + 0.3, HZ0 + 0.7, 0, 9.5, steel)),
    );
  }
  n.push(
    ided('ws-crane-rail-n', drawn(-HX + 0.1, HZ0 + 0.1, HX - 0.1, HZ0 + 0.7, 9.5, 10, C.crane)),
  );
  n.push(ided('ws-crane-rail-s', drawn(-HX + 0.1, LZ - 0.7, HX - 0.1, LZ - 0.1, 9.5, 10, C.crane)));
  n.push(ided('ws-crane-bridge', drawn(4, HZ0 + 0.7, 6, LZ - 0.7, 10, 11, C.crane)));
  n.push(ided('ws-crane-hook', drawn(4.6, -8.4, 5.4, -7.6, 7.5, 10, steel)));

  // The hall floor: the hull panel, plate stacks, the rolling machine, cutting tables,
  // welding screens, a container: each stands across a line down the hall.
  const solid = (id, x0, z0, x1, z1, h, color = steel) =>
    n.push(ided(id, box(x0, z0, x1, z1, 0, h, color)));
  solid('ws-hull-panel', -32, -20, -18, -12, 1.6, C.hull);
  solid('ws-plates-1', -8, -24, -2, -21.5, 1.2);
  solid('ws-plates-2', 22, -23, 28, -20.5, 1.2);
  solid('ws-plates-3', -26, 2, -20, 4.5, 1.2);
  solid('ws-rolling-machine', 8, -10, 16, -7, 2.2, C.crane);
  solid('ws-cutting-table-1', -12, -6, -2, -2, 0.9);
  solid('ws-cutting-table-2', 24, 2, 34, 6, 0.9);
  for (const [k, x0, z0, x1, z1] of [
    [1, -40, -4, -37, -3.9],
    [2, -37.1, -4, -37, -1],
    [3, -6, 6, -3, 6.1],
    [4, -3.1, 6, -3, 9],
    [5, 30, -12, 33, -11.9],
    [6, 29.9, -12, 30, -9],
    [7, 12, 6, 15, 6.1],
  ])
    solid(`ws-welding-screen-${k}`, x0, z0, x1, z1, 2);
  n.push(prefab('shipping-container-closed-doors', 36, -14, { id: 'ws-container', yaw: 90 }));
  n.push(prefab('forklift', -12, -16, { id: 'ws-forklift', yaw: 30 }));
  n.push(prefab('steel-barrel-pallet-1', 18, 11, { id: 'ws-drums' }));
  n.push(prefab('cable-drum', -30, 10, { id: 'ws-cable-drum' }));
  n.push(prefab('cable-drum-small', 2, -14, { id: 'ws-cable-drum-small' }));
  n.push(prefab('tool-chest', -40, 8, { id: 'ws-tool-chest-1', yaw: 90 }));
  n.push(prefab('tool-chest', 40.5, 10, { id: 'ws-tool-chest-2', yaw: -90 }));

  // The strip's rooms.
  n.push(prefab('wood-pallet-large', -38, 22, { id: 'ws-plate-pallet-1' }));
  solid('ws-plate-rack', -41.5, 19, -40, 27, 1.8);
  n.push(prefab('wood-pallet-large', -32, 24, { id: 'ws-plate-pallet-2' }));
  for (const [k, x] of [
    [1, -26],
    [2, -23.5],
    [3, -21],
  ])
    n.push(prefab('locker-bank', x, 27.4, { id: `ws-lockers-${k}`, yaw: 180 }));
  n.push(prefab('table-and-chairs', -18, 21, { id: 'ws-locker-table' }));
  n.push(prefab('steel-bar-fence', -8, 21.5, { id: 'ws-crib-cage' }));
  for (const [k, x] of [
    [1, -12.5],
    [2, -9],
    [3, -5.5],
  ])
    n.push(prefab('metal-shelving', x, 27.4, { id: `ws-crib-shelf-${k}`, yaw: 180 }));
  solid('ws-compressor', 11, 24, 15, 27.5, 1.8, C['ship-engine']);
  n.push(prefab('steel-barrel-pallet-1', 20, 25, { id: 'ws-gas-pallet' }));
  n.push(prefab('metal-shelving', 30, 27.4, { id: 'ws-stores-shelf-1', yaw: 180 }));
  n.push(prefab('metal-shelving', 34, 27.4, { id: 'ws-stores-shelf-2', yaw: 180 }));
  n.push(prefab('metal-desk', 38, 21, { id: 'ws-stores-desk' }));
  n.push(prefab('desk', -38, 24, { id: 'ws-drawing-desk-1' }, U));
  n.push(prefab('desk', -32, 24, { id: 'ws-drawing-desk-2' }, U));
  n.push(prefab('desk', -26, 24, { id: 'ws-drawing-desk-3' }, U));
  n.push(prefab('filing-cabinet', -42, 20, { id: 'ws-drawing-files', yaw: 90 }, U));
  n.push(prefab('table-and-chairs', -14, 23, { id: 'ws-break-table' }, U));
  n.push(prefab('vending-machine', -3, 27.4, { id: 'ws-break-vending', yaw: 180 }, U));
  n.push(prefab('metal-desk', 18, 25, { id: 'ws-foreman-desk', yaw: 180 }, U));
  n.push(prefab('filing-cabinet', 25.4, 20, { id: 'ws-foreman-files', yaw: -90 }, U));
  n.push(prefab('ops-table', 34, 23, { id: 'ws-meeting-table', yaw: 90 }, U));

  // The bay: the hull block (its bulkheads a maze, open at both ends) under the gantry.
  const mid = (HX + BX1) / 2;
  n.push(
    ...roomWalls({
      rooms: [
        // 12 m wide under the gantry, whose ground beams stand 13.1 m apart inside
        { r: [48.4, -20, 60.4, -12], yb: 0, yt: 6 },
        { r: [48.4, -12, 60.4, -4], yb: 0, yt: 6 },
        { r: [48.4, -4, 60.4, 4], yb: 0, yt: 6 },
      ],
      openings: [
        { axis: 'x', c: -20, at: 54.4, w: 7, y: 0, h: 5 },
        { axis: 'x', c: 4, at: 54.4, w: 7, y: 0, h: 5 },
        { axis: 'x', c: -12, at: 50.5, w: 1.2, y: 0, h: 2 },
        { axis: 'x', c: -4, at: 58.5, w: 1.2, y: 0, h: 2 },
      ],
      inside: C.hull,
      outside: C.hull,
    }).map((w, k) => ({ ...w, id: `ws-hull-${k + 1}` })),
  );
  n.push(prefab('gantry-crane', mid, -8, { id: 'ws-bay-gantry' }));
  solid('ws-bay-plates-1', 45, -30, 51, -27.5, 1.2);
  solid('ws-bay-plates-2', 57, 12, 63, 14.5, 1.2);
  n.push(prefab('cable-drum', 62, -26, { id: 'ws-bay-cable-drum' }));
  n.push(prefab('steel-barrel-pallet-1', 46, 18, { id: 'ws-bay-drums' }));
  n.push(prefab('forklift', 52, 18, { id: 'ws-bay-forklift', yaw: -20 }));
  return n;
}

/** The steel shed: open-sided, w × d, the roof at h on columns, a back wall, steel stock. */
export function steelShed({ C, w, d, h = 7 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const cols = Math.round(w / 7.5);
  for (let k = 0; k <= cols; k++) {
    const x = -hx + 0.3 + (k * (w - 0.6)) / cols;
    for (const z of [-hz + 0.3, hz - 0.3])
      n.push(
        ided(
          `ss-column-${k}-${z < 0 ? 'n' : 's'}`,
          box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, h, C.fence),
        ),
      );
  }
  n.push(ided('ss-roof', box(-hx, -hz, hx, hz, h, h + 0.3, C.shed)));
  n.push(
    ided('ss-back-wall', box(-hx + 0.6, -hz + 0.6, hx - 0.6, -hz + 0.8, 0, 3, C['shed-dark'])),
  );
  // Cantilever racks of steel stock, along x, a lane between each.
  for (const [k, z] of [
    [1, -5],
    [2, 1],
    [3, 7],
  ]) {
    n.push(ided(`ss-rack-${k}-w`, box(-hx + 2, z - 0.8, -2, z + 0.8, 0, 1.8, C.fence)));
    n.push(ided(`ss-rack-${k}-e`, box(2, z - 0.8, hx - 2, z + 0.8, 0, 1.4, C.crane)));
  }
  return n;
}

/** The paint shop: the spray booth, the mixing room, an office. */
export function paintShop({ C, w, d, h = 6 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const steel = C.fence;
  const bx = hx - 5.7; // the booth's east wall
  n.push(
    ...roomWalls({
      rooms: [
        { r: [-hx, -hz, bx, hz], yb: 0, yt: h },
        { r: [bx, -hz, hx, 0], yb: 0, yt: h },
        { r: [bx, 0, hx, hz], yb: 0, yt: h },
      ],
      openings: [
        { axis: 'x', c: hz, at: -3, w: 5, y: 0, h: 4.5 },
        {
          axis: 'z',
          c: bx,
          at: -5,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Mixing room' },
        },
        {
          axis: 'z',
          c: hx,
          at: -5,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Paint shop east' },
        },
        {
          axis: 'z',
          c: bx,
          at: 5,
          w: 1,
          y: 0,
          h: 2.1,
          door: { color: steel, name: 'Paint office' },
        },
        {
          axis: 'x',
          c: hz,
          at: bx + 3,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Paint office south' },
        },
        { axis: 'x', c: -hz, at: bx + 3, w: 2.5, y: 1, h: 1.3, glass: C['ship-glass'] },
      ],
      inside: C['ship-inside'],
      outside: C.shed,
    }),
  );
  n.push(ided('ps-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['red-roof'])));
  n.push(ided('ps-booth-part', box(-6, -4, 2, 2, 0, 1.4, C.hull)));
  n.push(prefab('steel-barrel', -8, -8, { id: 'ps-drum-1' }));
  n.push(prefab('steel-barrel', -7.2, -8.3, { id: 'ps-drum-2' }));
  n.push(prefab('metal-shelving', hx - 0.6, -7, { id: 'ps-mixing-shelf', yaw: -90 }));
  n.push(prefab('steel-barrel-pallet-1', bx + 2.5, -2.5, { id: 'ps-mixing-drums' }));
  n.push(prefab('metal-desk', bx + 3, hz - 1.2, { id: 'ps-office-desk', yaw: 180 }));
  return n;
}

/** The quay store: racks, an office in one end. */
export function quayStore({ C, w, d, h = 6 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const steel = C.fence;
  const ox = hx - 7; // the office's west wall
  n.push(
    ...roomWalls({
      rooms: [
        { r: [-hx, -hz, ox, hz], yb: 0, yt: h },
        { r: [ox, -hz, hx, hz], yb: 0, yt: h },
      ],
      openings: [
        { axis: 'x', c: -hz, at: -4, w: 4, y: 0, h: 4 },
        {
          axis: 'z',
          c: -hx,
          at: 4,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Quay store west' },
        },
        {
          axis: 'z',
          c: ox,
          at: 5,
          w: 1,
          y: 0,
          h: 2.1,
          door: { color: steel, name: 'Quay store office' },
        },
        {
          axis: 'x',
          c: hz,
          at: ox + 3.5,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Quay store south' },
        },
        { axis: 'z', c: hx, at: 0, w: 3, y: 1, h: 1.3, glass: C['ship-glass'] },
      ],
      inside: C['ship-inside'],
      outside: C.shed,
    }),
  );
  n.push(ided('qs-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.shed)));
  const racks = ['warehouse-rack-stocked-6', 'warehouse-rack', 'warehouse-rack-stocked-3'];
  [-5, 1.5].forEach((z, r) =>
    [-11, -8.1, -5.2, 2.3].forEach((x, k) =>
      n.push(prefab(racks[(r + k) % 3], x, z, { id: `qs-rack-${r + 1}-${k + 1}` })),
    ),
  );
  n.push(prefab('wood-pallet-boxes', -10, 7.5, { id: 'qs-pallet' }));
  n.push(prefab('metal-desk', ox + 3.5, -hz + 1.2, { id: 'qs-office-desk' }));
  n.push(prefab('filing-cabinet', hx - 0.6, 6, { id: 'qs-office-files', yaw: -90 }));
  return n;
}

/** The site hut: one room. */
export function siteHut({ C, w, d, h = 3.2 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const steel = C.fence;
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        {
          axis: 'x',
          c: hz,
          at: -2,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Site hut' },
        },
        { axis: 'x', c: -hz, at: 0, w: 3, y: 1, h: 1.2, glass: C['ship-glass'] },
        { axis: 'z', c: hx, at: 0, w: 2.5, y: 1, h: 1.2, glass: C['ship-glass'] },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(ided('sh-roof', box(-hx - 0.2, -hz - 0.2, hx + 0.2, hz + 0.2, h, h + 0.25, C.offices)));
  n.push(prefab('metal-desk', 2, -hz + 1.2, { id: 'sh-desk' }));
  n.push(prefab('locker-bank', -hx + 1.4, -hz + 0.6, { id: 'sh-lockers' }));
  n.push(prefab('table-and-chairs', 2, 2, { id: 'sh-table' }));
  return n;
}
