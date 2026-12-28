// The next port map's Dorms (HB-2): two blocks, block 1 of two floors and block 2 of three, as
// data in each block's own meters (x along the block, east; z across it, south; north up on the
// sheet), every piece of furniture at its real size, drawn as a sheet for the user's review before
// anything is built. Each room's numbers (area, narrowest, doors, walkable floor) are worked out
// here the way scripts/room-measure.mjs measures a built room.
//
//   node scripts/blackwater-dorms-plan.mjs [out.png]   (default node_modules/.cache/blackwater-dorms-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const BODY = 0.35; // a character's radius
const CELL = 0.1;

// ---- furniture, in a room's own frame: u across the bay (0 at the door's side wall), v in from
// the hall (0 at the hall wall, D at the outside wall, where the window is) ----
const P = (name, u, v, w, d, tall = false) => ({ name, u, v, w, d, tall });

/** Bedrooms, a few kinds, so no two rooms in a row are alike; W x D is the room. */
const BED = {
  single: (W, D) => [
    P('bed', W - 0.95, D - 2.05, 0.9, 2.0),
    P('nightstand', W - 1.45, D - 0.5, 0.45, 0.45),
    P('wardrobe', 0.05, D - 1.75, 0.6, 1.1, true),
    P('desk', 0.9, D - 0.65, 1.2, 0.6),
    P('chair', 1.3, D - 1.15, 0.45, 0.45),
  ],
  double: (W, D) => [
    P('bed', 0.05, D - 2.05, 0.9, 2.0),
    P('bed', W - 0.95, D - 2.05, 0.9, 2.0),
    P('table', W / 2 - 0.4, D - 0.65, 0.8, 0.6),
    P('locker', W - 1.05, 0.1, 0.5, 0.5, true),
    P('locker', W - 0.55, 0.1, 0.5, 0.5, true),
  ],
  messy: (W, D) => [
    P('mattress (floor)', 0.3, D - 2.2, 0.9, 2.0),
    P('table', W - 0.9, D - 0.7, 0.8, 0.6), // the squatter's table, the camp chair by it
    P('camp chair', W - 1.6, D - 1.9, 0.55, 0.55),
    P('wardrobe', W - 0.65, 0.9, 0.6, 1.1, true),
  ],
  desk: (W, D) => [
    P('bed', 0.05, D - 2.05, 0.9, 2.0),
    P('desk', W - 0.65, D - 1.85, 0.6, 1.4),
    P('chair', W - 1.15, D - 1.35, 0.45, 0.45),
    P('bookcase', W - 0.45, 0.9, 0.4, 0.9, true),
    P('nightstand', 1.0, D - 0.5, 0.45, 0.45),
  ],
};

const ROOMS = {
  /** Two single all-gender bathrooms side by side: toilet, sink, shower stall each. */
  bath: (W, D) => [P('toilet', W - 0.55, D - 0.75, 0.45, 0.7), P('sink', 0.05, D - 0.5, 0.5, 0.45), P('shower stall', W - 0.95, 1.5, 0.9, 0.9, true)],
  /** A washroom: walled stalls along the outside wall, showers in their own stalls, sinks on a wall. */
  // the back wall one row: stalls from the near corner, then single basins in what's left, so no slot is
  // left over; the showers down the far side wall by the door, facing the open floor; nothing stands in
  // front of a stall's or a shower's door (a stall run into a shower, a shower across a stall's door, or a
  // slot too narrow to use reads as a mistake)
  washroom: (W, D) => {
    const free = W - 0.2;
    const stalls = free >= 3 * 0.98 + 0.55 ? 3 : 2;
    // basins share the back wall only with room round each; else they line the side wall across
    // from the showers, between the door's swing and the stalls' doors (never squeezed in a corner)
    const left = free - stalls * 0.98;
    const back = Math.floor((left - 0.3) / 0.85);
    const spare = (left - back * 0.55) / (back + 1);
    const basins = back > 0
      ? Array.from({ length: back }, (_, k) => P('sink', 0.1 + stalls * 0.98 + spare * (k + 1) + k * 0.55, D - 0.45, 0.55, 0.45))
      : (() => {
          // between the door's swing (to 1.5 m in) and the floor kept in front of the stalls (0.6 m)
          const span = D - 1.5 - 0.6 - 1.5;
          const n = Math.max(1, Math.min(2, Math.floor((span + 0.07) / 0.62)));
          return Array.from({ length: n }, (_, k) => P('sink', 0.05, 1.5 + (n > 1 ? (k * (span - 0.55)) / (n - 1) : 0), 0.45, 0.55));
        })();
    return [
      ...Array.from({ length: stalls }, (_, k) => P('stall', 0.1 + k * 0.98, D - 1.5, 0.98, 1.5, true)),
      ...basins,
      P('shower', W - 1.07, 0.35, 0.97, 0.97, true), P('shower', W - 1.07, 1.37, 0.97, 0.97, true),
    ];
  },
  warden: (W, D) => [
    P('desk', W / 2 - 0.7, D - 1.6, 1.4, 0.7), P('chair', W / 2 - 0.22, D - 0.85, 0.45, 0.45),
    P('key board (wall)', W - 0.15, 1.0, 0.1, 1.2), P('filing cabinet', 0.05, D - 0.6, 0.5, 0.55, true), P('filing cabinet', 0.05, D - 1.2, 0.5, 0.55, true),
    P('bench', W - 0.5, D - 2.0, 0.45, 1.4),
  ],
  laundry: (W, D) => [
    P('washers', 0.05, D - 2.7, 0.65, 2.6), P('dryers', W - 0.7, D - 2.7, 0.65, 2.6),
    P('folding table', W / 2 - 0.6, D - 0.75, 1.2, 0.65), P('baskets', W - 0.7, 0.9, 0.6, 0.6),
  ],
  lobby: (W, D) => [
    P('pigeonholes', W - 0.35, 1.0, 0.3, 1.6, true), P('bench', W - 0.5, D - 2.1, 0.45, 1.4), P('notice board (wall)', 2.5, D - 0.1, 1.2, 0.08),
  ],
  /** The front lobby: the front desk along one side with the key board behind it, a few seats by the door. */
  reception: (W, D) => [
    P('front desk', W - 1.75, 1.0, 0.6, 2.2), P('key board (wall)', W - 0.12, 1.2, 0.08, 1.4), P('stool', W - 1.0, 1.8, 0.45, 0.45),
    P('chairs', 0.1, 2.0, 0.5, 1.2),
  ],
  /** A front lobby with a TV corner, for a wider room. */
  receptionTv: (W, D) => [
    P('front desk', W - 1.75, 0.9, 0.6, 2.6), P('key board (wall)', W - 0.12, 1.2, 0.08, 1.4), P('stool', W - 1.0, 1.8, 0.45, 0.45),
    P('couch', 0.1, D - 1.0, 2.0, 0.9), P('TV', 0.1, 0.9, 0.4, 1.0), P('coffee table', 0.9, D - 2.0, 1.0, 0.6),
  ],
  /** A lounge open to the hall: seats and low cover; a wider one adds a vending machine and a bookcase for eye-height cover. */
  lounge: (W, D) => [
    P('couch', 0.6, D - 0.95, 2.0, 0.9), P('armchair', 0.2, 1.4, 0.8, 0.8),
    ...(W >= 6
      ? [P('low table', 1.1, D - 2.2, 1.0, 0.6), P('armchair', 3.0, D - 1.0, 0.8, 0.8), P('vending machine', W - 0.95, D - 0.9, 0.9, 0.85, true), P('bookcase', W - 0.45, 1.4, 0.4, 1.2, true), P('planter', 0.2, 0.6, 0.5, 0.5)]
      : [P('bookcase', W - 0.45, 0.9, 0.4, 1.2, true)]),
  ],
  /** A bay that fits the stair like a glove: open to the hall, nothing else in it. */
  stairwell: () => [],
  landing: (W, D) => [P('couch', W - 0.95, D - 2.3, 0.9, 1.9)],
  common: (W, D) => [
    P('prep table (steel)', 0.05, D - 0.7, 1.8, 0.65), P('range', 1.95, D - 0.7, 0.8, 0.65), P('prep table (steel)', 2.85, D - 0.7, 1.4, 0.65),
    P('fridge', 0.05, D - 2.0, 0.7, 0.7, true), P('fridge', 0.05, D - 2.75, 0.7, 0.7, true),
    P('dining table', W - 3.2, 1.0, 1.8, 0.9), P('chairs', W - 3.4, 0.5, 2.2, 0.4), P('chairs', W - 3.4, 2.0, 2.2, 0.4),
    P('couch', W - 0.95, D - 2.3, 0.9, 1.9), P('TV', W - 2.6, D - 0.45, 1.0, 0.4),
  ],
  kitchen: (W, D) => [
    P('prep table (steel)', 0.05, D - 0.7, 1.8, 0.65), P('range', 1.95, D - 0.7, 1.0, 0.65), P('prep table (steel)', 3.05, D - 0.7, 1.3, 0.65),
    P('fridge', W - 0.75, 0.9, 0.7, 0.7, true), P('fridge', W - 0.75, 1.65, 0.7, 0.7, true),
  ],
  // shelving clear of the door's swing, so the door open still leaves the way in
  pantry: (W, D) => [P('shelving', 0.05, 1.9, 0.5, D - 2.0, true), P('shelving', W - 0.55, 1.9, 0.5, D - 2.0, true), P('shelving', 1.2, D - 0.55, W - 2.4, 0.5, true)],
  mess: (W, D) => [
    // long tables with benches, across the room, as many as fit with 1.8 m between
    ...Array.from({ length: Math.floor((W - 1.4) / 3.4) }, (_, k) => P('long table + benches', 1.9 + k * 3.4, 1.2, 1.4, 2.6)),
    P('serving counter', 0.05, 0.4, 0.6, 2.0),
  ],
  rec: (W, D) => [P('pool table', 1.2, 1.4, 1.4, 2.5), ...(D >= 6 ? [P('couch', W - 0.95, 1.2, 0.9, 2.0), P('couch', W - 3.1, D - 0.95, 2.0, 0.9)] : [P('bench', W - 0.6, 1.0, 0.45, 1.6)]), P('TV', W - 0.45, D - 2.2, 0.4, 1.0)],
  tv: (W, D) => [P('couch', 0.3, D - 0.95, 2.0, 0.9), P('armchair', W - 1.0, D - 2.2, 0.8, 0.8), P('TV', 1.0, 1.4, 1.0, 0.4), P('coffee table', 1.0, D - 2.0, 1.0, 0.6)],
  utility: (W, D) => [P('boiler', 0.1, D - 1.3, 1.2, 1.2, true), P('water heater', 1.5, D - 0.8, 0.7, 0.7, true), P('pipework (wall)', 0.05, 0.9, 0.2, 2.0), P('workbench', W - 0.75, D - 2.0, 0.7, 1.6), P('tool rack (wall)', W - 0.15, 0.9, 0.1, 1.0)],
  linen: (W, D) => [P('shelving', 0.05, 1.9, 0.5, D - 2.0, true), P('shelving', W - 0.55, 1.9, 0.5, D - 2.0, true), P('shelving', 1.2, D - 0.55, W - 2.4, 0.5, true)],
  /** A flat of two bays, open inside: sleeping at one end, living and a kitchenette at the other. */
  flat: (W, D) => [
    P('double bed', 0.05, D - 2.05, 1.4, 2.0), P('nightstand', 1.5, D - 0.5, 0.45, 0.45), // the wardrobe out of the door's swing: on the back wall, or in a small flat on the far side wall
    W >= 5.7 ? P('wardrobe', 2.0, D - 0.65, 1.2, 0.6, true) : P('wardrobe', W - 0.65, 1.5, 0.6, 1.2, true),
    P('kitchenette', W - 2.45, D - 0.65, 2.4, 0.6), P('fridge', W - 0.7, D - 1.35, 0.65, 0.65, true),
    ...(W >= 8 ? [P('table + 2 chairs', W - 2.4, 1.2, 1.0, 1.2)] : []), ...(W * D >= 30 ? [P('couch', W / 2 - 0.2, 0.9, 0.9, 1.9)] : []),
  ],
  supervisor: (W, D) => [
    P('bed', 0.05, D - 2.05, 1.4, 2.0), P('wardrobe', 1.55, D - 0.65, 1.2, 0.6, true),
    P('desk', W - 2.2, D - 0.75, 1.6, 0.7), P('chair', W - 1.6, D - 1.3, 0.45, 0.45),
    P('bookcase', W - 0.45, 1.6, 0.4, 1.2, true), // no safe: the user took it out
    P('armchair', W / 2 - 0.4, 1.0, 0.8, 0.8), P('side table', W / 2 + 0.5, 1.15, 0.5, 0.5),
  ],
  bathPair: null,
};

// ---- the blocks ----
// A room: { num, name, loot, rect [x0, z0, x1, z1], kind, door: { wall: 'n'|'s'|'e'|'w', at, w, open },
// stair, key, closed }. `kind` names a BED or ROOMS template; a closed room is a door that never
// opens, drawn on a solid wall, with nothing behind it to search.
const HALL = 2.4;
const R = (num, name, loot, rect, kind, door, extra = {}) => ({ num, name, loot, rect, kind, door, ...extra });
const CLOSED = (num, rect, door) => R(num, 'closed', '', rect, 'closed', door, { closed: true });

/** Rooms along one side of a hall running along x: [num, name, loot, x0, x1, kind, door at, extra]. */
function alongX(side, D, zHall, list) {
  return list.map(([num, name, loot, x0, x1, kind, at, extra = {}]) => {
    const rect = side === 'n' ? [x0, zHall - D, x1, zHall] : [x0, zHall + HALL, x1, zHall + HALL + D];
    const { door: doorExtra, ...rest } = extra;
    const door = { wall: side === 'n' ? 's' : 'n', at, ...(doorExtra ?? {}) };
    return kind === 'closed' ? CLOSED(num, rect, door) : R(num, name, loot, rect, kind, door, rest);
  });
}
/** Rooms along one side of a hall running along z (west or east of it): [num, name, loot, z0, z1, kind, door at, extra]. */
function alongZ(side, D, xHall, list) {
  return list.map(([num, name, loot, z0, z1, kind, at, extra = {}]) => {
    const rect = side === 'w' ? [xHall - D, z0, xHall, z1] : [xHall + HALL, z0, xHall + HALL + D, z1];
    const { door: doorExtra, ...rest } = extra;
    const door = { wall: side === 'w' ? 'e' : 'w', at, ...(doorExtra ?? {}) };
    return kind === 'closed' ? CLOSED(num, rect, door) : R(num, name, loot, rect, kind, door, rest);
  });
}

/**
 * A piece dragged out of a closed room into an upstairs hall, against its north or south wall: something to
 * stop behind on the way along. Two to a long hall, on opposite sides, never by a door that opens or the stair.
 */
const H = (name, wall, x0, z0, x1, z1) => ({ name, wall, rect: [x0, z0, x1, z1] });

const OPEN = (w) => ({ door: { w, open: true } });

/** Block 1: two floors, the singles; a straight bar 29 x 12 m. One room size: 4 x 4.8. */
const B1D = 4.8;
const B1 = {
  id: '1', title: 'Block 1 (two floors): the singles', size: '29 x 12 m; rooms 4 x 4.8 m',
  bbox: [0, 0, 29, 12],
  outside: [[-1.6, 2.2, -0.2, 9.8], [29.2, 2.2, 30.6, 9.8]],
  endDoors: [[-0.1, 5.6, 0.1, 6.4], [28.9, 5.6, 29.1, 6.4]],
  // the east end door swings to the north wall: open the other way, its leaf lay across the bathroom's door
  // (and the washroom's upstairs), and the AI's nav grid, which keeps clear of every open leaf, lost both rooms
  endHinge: ['right', undefined],
  fire: [],
  floors: [
    {
      name: 'ground floor',
      halls: [[0, 4.8, 29, 7.2]],
      rooms: [
        ...alongX('n', B1D, 4.8, [
          ['1-101', 'single', 'bedside, wardrobe', 0, 4, 'bed:single', 2.7],
          ['1-102', 'double', 'worker-locker ×2', 4, 8, 'bed:double', 0.4],
          ['1-103', 'single, desk', 'bedside', 8, 12, 'bed:desk', 0.4],
          ['1-104', 'squatted', 'personal-bag', 12, 16, 'bed:messy', 0.4],
          ['', 'Lobby, front desk', 'the key board (keys), office-desk', 16, 20, 'reception', 0.3, { ...OPEN(2.0), front: 17.4 }],
          ['', 'Common kitchen', 'kitchen, fridge', 20, 29, 'common', 1.2],
        ]),
        ...alongX('s', B1D, 4.8, [
          // hinged on its far side: the leaf then opens against the shower's side, not across the way past it
          ['', 'Bathroom', 'unisex, one person', 0, 2.4, 'bath', 0.75, { door: { hinge: 'right' } }],
          ['1-105', 'double', 'worker-locker ×2', 2.4, 7.2, 'bed:double', 3.4],
          ['', 'Laundry', 'coat-pockets in the baskets', 7.2, 11.4, 'laundry', 2.9],
          ['', 'Stair', '', 11.4, 15.2, 'stairwell', 0.1, { ...OPEN(3.6), stair: [11.5, 7.8, 15.1, 11.8] }],
          ['1-106', 'single', 'bedside', 15.2, 19.4, 'bed:single', 0.4],
          ['1-107', 'double', 'worker-locker ×2', 19.4, 24.2, 'bed:double', 3.4],
          ['1-108', '', '', 24.2, 29, 'closed', 0.4, { door: { style: 'boarded' } }],
        ]),
      ],
    },
    {
      name: 'floor 2 (+3.6 m)',
      halls: [[0, 4.8, 29, 7.2]],
      hall: [H('beds on end', 'n', 8.5, 4.9, 9.6, 6.06), H('loaded shelves', 's', 22.6, 5.9, 23.1, 7.1)],
      rooms: [
        ...alongX('n', B1D, 4.8, [
          ['', "Men's washroom", '', 0, 4, 'washroom', 2.7],
          ['1-201', 'double', 'worker-locker ×2', 4, 8, 'bed:double', 0.4],
          ['1-202', '', '', 8, 12, 'closed', 2.7, { door: { style: 'barricaded' } }],
          ['1-203', 'squatted, broken through', 'personal-bag; in only through the wall', 12, 16, 'bed:messy', 0.4, { door: { style: 'boarded' }, links: [[15.9, 1.0, 16.1, 2.4, 15.5, 1.7]] }],
          ['', 'Sitting area (open)', 'living-room', 16, 20, 'lounge', 0.2, { ...OPEN(3.6), links: [[15.9, 1.0, 16.1, 2.4, 16.5, 1.7]] }],
          ['1-205', '', '', 20, 24.5, 'closed', 0.4, { door: { style: 'chained' } }],
          ['1-206', 'single', 'bedside', 24.5, 29, 'bed:single', 2.7],
        ]),
        ...alongX('s', B1D, 4.8, [
          ['', "Women's washroom", '', 0, 4, 'washroom', 0.4],
          ['1-207', 'single', 'bedside', 4, 8, 'bed:single', 2.7],
          ['1-208', '', '', 8, 11.4, 'closed', 0.4, { door: { style: 'boarded' } }],
          ['', 'Stair', '', 11.4, 15.2, 'stairwell', 0.1, { ...OPEN(3.6), stair: [11.5, 7.8, 15.1, 11.8] }],
          ['1-209', 'single, desk', 'bedside', 15.2, 19.4, 'bed:desk', 2.9],
          ['1-210', 'LOCKED flat (1-210 key)', 'locked-flat', 19.4, 29, 'flat', 0.4, { key: true }],
        ]),
      ],
    },
  ],
};

/**
 * Block 2: three floors, the mess and the flats; an L of two wings, 25.6 m each way, 12.4 deep.
 * The one stair stands at the elbow, so each floor's hall is two short wings meeting at a corner.
 * One room size in the wings: 4.4 x 5.
 */
const B3D = 5;
const wingW = (north, south) => [...alongX('n', B3D, 5, north), ...alongX('s', B3D, 5, south)];
const wingS = (west, east) => [...alongZ('w', B3D, 18.2, west), ...alongZ('e', B3D, 18.2, east)];
// the west wing's hall runs through to the corner's outer wall, where the steel stair stands
const B2HALLS = [[0, 5, 25.6, 7.4], [18.2, 7.4, 20.6, 21.2]];
const B2 = {
  id: '2', title: 'Block 2 (three floors): the mess and the flats, an L', size: 'an L, 25.6 m by 21.2 m, wings 12.4 m deep; rooms 4.4 x 5 m',
  bbox: [0, 0, 25.6, 21.2],
  shape: [[0, 0], [25.6, 0], [25.6, 21.2], [13.2, 21.2], [13.2, 12.4], [0, 12.4]],
  outside: [[-1.6, 2.4, -0.2, 10], [25.8, 0.8, 27.2, 7.4]],
  endDoors: [[-0.1, 5.8, 0.1, 6.6], [25.5, 5.8, 25.7, 6.6]],
  // the east end door swings to the north wall, clear of the women's washroom's door beside it (as block 1's)
  endHinge: ['right', undefined],
  // the corner's steel stair runs north along its wall, away from the south wing
  endToward: [undefined, -1],
  // the south wing's end: a door on the ground floor only, no stair
  groundDoors: [[19.0, 21.1, 19.8, 21.3]],
  fire: [],
  floors: [
    {
      name: 'ground floor',
      halls: B2HALLS,
      rooms: [
        ...wingW(
          [
            ['', 'Kitchen', 'kitchen, fridges', 0, 4.4, 'kitchen', 3.1],
            ['', 'Mess hall', 'galley leftovers; the open fight', 4.4, 14.4, 'mess', 5.6, OPEN(2.4)],
          ],
          [
            ['', 'Pantry', 'groceries on the shelves', 0, 4.4, 'pantry', 3.3],
          ],
        ),
        // the front door faces the yard inside the L; the lobby sits across the hall from the stair, offset west
        R('', 'Lobby, front desk, TV', 'the key board (keys), living-room', [4.4, 7.4, 13.2, 12.4], 'receptionTv', { wall: 'n', at: 0.4, w: 2.4, open: true }, { front: 7.6 }),
        R('', 'Stair', '', [14.4, 0, 18.2, 5], 'stairwell', { wall: 's', at: 0.1, w: 3.6, open: true }, { stair: [14.5, 0.2, 18.1, 4.4] }),
        R('', "Men's washroom", '', [18.2, 0, 21.9, 5], 'washroom', { wall: 's', at: 0.3 }),
        R('', "Women's washroom", '', [21.9, 0, 25.6, 5], 'washroom', { wall: 's', at: 2.6 }),
        R('', 'Rec room', 'living-room', [20.6, 7.4, 25.6, 12.4], 'rec', { wall: 'w', at: 0.6, w: 1.6, open: true }),
        R('2-101', "caretaker's room", 'bedside, toolbox', [13.2, 7.4, 18.2, 12.4], 'bed:desk', { wall: 'n', at: 3.6 }),
        ...wingS(
          [
            ['2-102', 'double', 'worker-locker ×2', 12.4, 16.8, 'bed:double', 0.4],
            ['', 'Boiler room', 'toolbox, hand tools', 16.8, 21.2, 'utility', 2.0, { add: [['toolbox', [14.64, 20.82, 15.2, 21.08]]] }],
          ],
          [
            ['2-103', 'single', 'bedside', 12.4, 16.8, 'bed:single', 3.1, { place: { desk: [20.7, 13.2, 21.3, 14.4], chair: [21.36, 13.58, 21.81, 14.03] } }],
            ['2-104', '', '', 16.8, 21.2, 'closed', 0.4, { door: { style: 'barricaded' } }],
          ],
        ),
      ],
    },
    {
      name: 'floor 2 (+3.6 m)',
      halls: B2HALLS,
      hall: [H('couch on end', 's', 8.4, 6.14, 9.6, 7.3), H('loaded shelves', 'n', 21.6, 5.1, 22.1, 6.3)],
      rooms: [
        ...wingW(
          [
            ['', "Men's washroom", '', 0, 4.4, 'washroom', 3.0],
            ['2-201', 'single', 'bedside', 4.4, 10, 'bed:single', 0.4, { place: { desk: [9.35, 3.2, 9.95, 4.4], chair: [8.8, 3.58, 9.25, 4.03] } }],
            ['2-202', 'double', 'worker-locker ×2', 10, 14.4, 'bed:double', 3.1],
          ],
          [
            ['', "Women's washroom", '', 0, 4.4, 'washroom', 0.4],
            ['2-203', 'LOCKED flat (2-203 key)', 'locked-flat-kit', 4.4, 13.2, 'flat', 0.4, { key: true }],
          ],
        ),
        R('', 'Stair', '', [14.4, 0, 18.2, 5], 'stairwell', { wall: 's', at: 0.1, w: 3.6, open: true }, { stair: [14.5, 0.2, 18.1, 4.4] }),
        R('2-205', 'flat', 'home, kitchen', [18.2, 0, 25.6, 5], 'flat', { wall: 's', at: 0.4 }),
        R('', 'Lounge (open to the hall)', 'living-room; seats and low cover', [20.6, 7.4, 25.6, 12.4], 'lounge', { wall: 'w', at: 0.1, w: 4.6, open: true }, { opens: [[20.7, 7.3, 25.3, 7.5, 23, 8.2]] }),
        CLOSED('2-204', [13.2, 7.4, 18.2, 12.4], { wall: 'n', at: 0.4, style: 'boarded' }),
        ...wingS(
          [
            ['2-207', 'single, desk', 'bedside', 12.4, 16.8, 'bed:desk', 0.4],
            ['2-208', 'squatted', 'personal-bag', 16.8, 21.2, 'bed:messy', 3.1],
          ],
          [
            ['2-209', 'double', 'worker-locker ×2', 12.4, 16.8, 'bed:double', 3.1],
            ['2-210', 'squatted', 'personal-bag', 16.8, 21.2, 'bed:messy', 0.4],
          ],
        ),
      ],
    },
    {
      name: 'floor 3 (+7.2 m)',
      halls: B2HALLS,
      hall: [H('beds on end', 'n', 8.3, 5.1, 9.4, 6.26), H('couch on end', 's', 21.6, 6.14, 22.8, 7.3)],
      rooms: [
        ...wingW(
          [
            ['', 'Washroom', '', 0, 4.4, 'washroom', 3.0],
            ['2-301', 'double', 'worker-locker ×2', 4.4, 10, 'bed:double', 0.4],
            ['2-302', 'single', 'bedside', 10, 14.4, 'bed:single', 3.1],
          ],
          [
            ['', 'Linen store', 'household on the shelves', 0, 4.4, 'linen', 3.0],
            ['2-303', 'single', 'bedside', 4.4, 8.8, 'bed:single', 0.4],
            ['2-304', 'single, desk', 'bedside', 8.8, 13.2, 'bed:desk', 3.1],
          ],
        ),
        R('', 'Stair', '', [14.4, 0, 18.2, 5], 'stairwell', { wall: 's', at: 0.1, w: 3.6, open: true }, { stair: [14.5, 0.2, 18.1, 4.4] }),
        R('2-306', "Supervisor's flat", 'the dorm ledger', [18.2, 0, 25.6, 5], 'supervisor', { wall: 's', at: 0.4 }),
        R('2-307', 'LOCKED flat (2-307 key)', 'locked-flat-armory', [20.6, 7.4, 25.6, 12.4], 'flat', { wall: 'w', at: 1.4 }, { key: true }),
        // its door is gone, and its east wall has fallen in onto the south wing's hall
        R('2-305', 'squatted, broken through', 'personal-bag', [13.2, 7.4, 18.2, 12.4], 'bed:messy', { wall: 'n', at: 0.4, style: 'missing' }, { links: [[18.1, 9.2, 18.3, 10.8, 17.6, 10.0]] }),
        ...wingS(
          [
            ['2-308', 'double', 'worker-locker ×2', 12.4, 16.8, 'bed:double', 0.4],
            ['2-309', '', '', 16.8, 21.2, 'closed', 3.1, { door: { style: 'chained' } }],
          ],
          [
            ['2-310', 'single, desk', 'bedside', 12.4, 16.8, 'bed:desk', 3.1],
            ['2-311', 'double', 'worker-locker ×2', 16.8, 21.2, 'bed:double', 0.4],
          ],
        ),
      ],
    },
  ],
};

export const BLOCKS = [B1, B2];

// ---- a room's frame: u along its door wall, v in from it ----

/** The room's furniture, doors and stair, in block meters. */
export function layoutFloor(b, f) {
  return f.rooms.map((r) => {
    const [x0, z0, x1, z1] = r.rect;
    const wall = r.door.wall;
    const alongXw = wall === 'n' || wall === 's';
    const W = alongXw ? x1 - x0 : z1 - z0, D = alongXw ? z1 - z0 : x1 - x0;
    const at = r.door.at, dw = r.door.w ?? 0.9;
    // a point (u, v) of the room's frame in block meters
    const pt = (u, v) => (wall === 'n' ? [x0 + u, z0 + v] : wall === 's' ? [x0 + u, z1 - v] : wall === 'w' ? [x0 + v, z0 + u] : [x1 - v, z0 + u]);
    const rect = (u, v, w, d) => {
      const [ax, az] = pt(u, v), [bx, bz] = pt(u + w, v + d);
      return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
    };
    const make = r.kind.startsWith('bed:') ? BED[r.kind.slice(4)] : ROOMS[r.kind];
    const mirror = at + dw / 2 > W / 2 && r.kind !== 'bath';
    const things = r.closed ? [] : (make ? make(W, D) : []).map((p) => ({ name: p.name, rect: rect(mirror ? W - p.u - p.w : p.u, p.v, p.w, p.d), tall: p.tall }));
    // a room's own changes to its template, in block meters (the user's notes): `place` moves the first
    // piece of a name, `add` adds pieces
    for (const [name, at] of Object.entries(r.place ?? {})) {
      const t = things.find((x) => x.name === name);
      if (!t) throw new Error(`${r.num || r.name}: no ${name} to move`);
      t.rect = at;
    }
    for (const [name, at, tall = false] of r.add ?? []) things.push({ name, rect: at, tall });
    // a door's look: each closed room names its own (boarded, barricaded or chained; this pick by number is a fallback); squatted
    // rooms have lost their door; a room may be boarded from the hall and entered another way
    const LOOKS = ['boarded', 'barricaded', 'chained'];
    const digits = [...(r.num ?? '')].reduce((a, c) => a + (Number(c) || 0), 0);
    const style = r.door.style ?? (r.closed ? LOOKS[digits % 3] : r.kind === 'bed:messy' ? 'missing' : r.door.open ? 'open' : 'door');
    const entry = !r.closed && style !== 'boarded';
    // where a body steps in: along the whole of a wide opening, the middle of a door
    const seeds = entry ? (dw >= 2 ? Array.from({ length: Math.floor(dw / 0.5) + 1 }, (_, k) => pt(at + Math.min(dw, k * 0.5), 0.5)) : [pt(at + dw / 2, 0.5)]) : [];
    const doors = [{ rect: rect(at, -0.1, dw, 0.2), open: r.door.open, style, closed: !entry, inward: seeds[0], seeds, hinge: r.door.hinge }];
    for (const [a, c, d, e, ix, iz] of r.links ?? []) doors.push({ rect: [a, c, d, e], style: 'broken', inward: [ix, iz] });
    // a second wall opened onto a hall (the corner lounge, open on both its hall sides)
    for (const [a, c, d, e, ix, iz] of r.opens ?? []) doors.push({ rect: [a, c, d, e], open: true, style: 'open', inward: [ix, iz] });
    // the mess hall's serving door from the kitchen, on its wall toward x0
    if (r.kind === 'mess') doors.push({ rect: [x0 - 0.1, z0 + 1.2, x0 + 0.1, z0 + 2.1], inward: [x0 + 0.5, z0 + 1.65] });
    // the entrance halls' outside door, on the block's face
    if (r.front !== undefined) {
      const outer = wall === 's' ? z0 : wall === 'n' ? z1 : undefined;
      doors.push({ rect: [r.front - 0.75, outer - 0.1, r.front + 0.75, outer + 0.1], outside: true });
    }
    return { ...r, things, doors, wall };
  });
}

/** A room's numbers: area, narrowest, doors, and walkable floor (a body's clearance, reached from a door). */
export function measure(room) {
  const [x0, z0, x1, z1] = room.rect;
  const W = Math.round((x1 - x0) / CELL), H = Math.round((z1 - z0) / CELL);
  const solid = [...room.things.map((t) => t.rect), ...(room.stair ? [room.stair] : [])];
  const inR = (r, x, z, pad) => x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;
  const free = new Uint8Array(W * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
      const edge = Math.min(x - x0, x1 - x, z - z0, z1 - z);
      free[j * W + i] = edge >= BODY && !solid.some((r) => inR(r, x, z, BODY)) ? 1 : 0;
    }
  // flood from each door's inside
  const seen = new Uint8Array(W * H);
  const q = [];
  for (const d of room.doors) {
    if (d.outside || !d.inward) continue;
    for (const [sx, sz] of d.seeds ?? [d.inward]) {
      const i = Math.floor((sx - x0) / CELL), j = Math.floor((sz - z0) / CELL);
      const k = j * W + i;
      if (i >= 0 && j >= 0 && i < W && j < H && free[k] && !seen[k]) { seen[k] = 1; q.push(k); }
    }
  }
  let n = 0;
  while (q.length) {
    const k = q.pop(); n++;
    for (const m of [k + 1, k - 1, k + W, k - W]) if (m >= 0 && m < W * H && free[m] && !seen[m]) { seen[m] = 1; q.push(m); }
  }
  // the floor a body could stand on in the empty room: away from the walls, off the stair
  let open = 0;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
      if (Math.min(x - x0, x1 - x, z - z0, z1 - z) >= BODY && !(room.stair && inR(room.stair, x, z, BODY))) open++;
    }
  const area = (x1 - x0) * (z1 - z0);
  return {
    area: Math.round(area * 10) / 10,
    narrowest: Math.round(Math.min(x1 - x0, z1 - z0) * 10) / 10,
    doors: room.doors.filter((d) => !d.outside).length,
    walkable: Math.round((n / Math.max(1, open)) * 100),
  };
}

/** The rules a room is held to (the proposal under review), by kind. */
export function rule(room) {
  const small = ['bath', 'washroom', 'linen', 'pantry', 'utility'].includes(room.kind);
  const bedroom = room.kind.startsWith('bed:');
  if (room.kind === 'stairwell') return { narrowest: 0, area: 0, walkable: 0 };
  return { narrowest: small ? 1.5 : 3, area: small ? 0 : bedroom ? 16 : 12, walkable: room.kind === 'washroom' || room.kind === 'bath' ? 0 : 55 };
}

// ---- the sheet ----
const S = 24;
const FILL = { bed: '#e3d6b4', service: '#c9d3b2', open: '#eceae2', key: '#d9b1a6', hall: '#f4f2ec', stair: '#fff' };
const fillOf = (r) => (r.key ? FILL.key : r.kind.startsWith('bed:') || r.kind === 'flat' || r.kind === 'supervisor' ? FILL.bed : ['mess', 'rec', 'lobby', 'landing', 'stairwell', 'common', 'reception', 'receptionTv', 'lounge'].includes(r.kind) ? FILL.open : FILL.service);

function panel(b, f, ox, oy) {
  const px = (x) => ox + x * S, py = (z) => oy + z * S;
  const R = ([x0, z0, x1, z1], a) => `<rect x="${px(x0)}" y="${py(z0)}" width="${(x1 - x0) * S}" height="${(z1 - z0) * S}" ${a}/>`;
  const T = (x, y, s, size, a = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${a}>${s}</text>`;
  const rooms = layoutFloor(b, f);
  let s = `<text x="${ox}" y="${oy - 46}" font-size="19" font-weight="700">${b.title}: ${f.name}</text>`;
  s += `<text x="${ox}" y="${oy - 26}" font-size="12" fill="#666">${b.size}; hall ${HALL} m; one stair inside; the front door into a lobby across the hall from the stair; steel stairs outside on the short faces</text>`;
  for (const h of f.halls) s += R(h, `fill="${FILL.hall}" stroke="#2b2d31" stroke-width="3"`);
  // where two halls meet (an L's corner) they are one floor: paint over the outline drawn between them
  for (const [i, h] of f.halls.entries()) for (const g of f.halls.slice(i + 1)) {
    const x0 = Math.max(h[0], g[0]), z0 = Math.max(h[1], g[1]), x1 = Math.min(h[2], g[2]), z1 = Math.min(h[3], g[3]);
    if (x1 < x0 || z1 < z0) continue;
    const vert = x1 - x0 < 1e-6, k = 2.5;
    s += vert
      ? `<rect x="${px(x0) - k}" y="${py(z0) + 1.5}" width="${2 * k}" height="${(z1 - z0) * S - 3}" fill="${FILL.hall}"/>`
      : `<rect x="${px(x0) + 1.5}" y="${py(z0) - k}" width="${(x1 - x0) * S - 3}" height="${2 * k}" fill="${FILL.hall}"/>`;
  }
  for (const t of f.hall ?? []) s += R(t.rect, 'fill="#8a8f96" stroke="#555"') + T(px((t.rect[0] + t.rect[2]) / 2), py(t.wall === 'n' ? t.rect[3] : t.rect[1]) + (t.wall === 'n' ? 12 : -5), t.name, 9);
  // hall-end doors, the outside stairs, fire doors across the hall
  for (const d of [...b.endDoors, ...(b.groundDoors ?? [])]) s += R(d, 'fill="#e8842c"');
  for (const o of b.outside) {
    s += R(o, 'fill="#fff" stroke="#3572b0" stroke-width="2" stroke-dasharray="4 3"');
    const [a, c, d, e] = o, vert = e - c > d - a, cx = px((a + d) / 2), cy = py((c + e) / 2);
    s += `<text x="${cx}" y="${cy + 3}" font-size="10" fill="#3572b0" text-anchor="middle" ${vert ? `transform="rotate(-90 ${cx} ${cy + 3})"` : ''}>steel stair (outside)</text>`;
  }
  for (const [a, c, d, e] of b.fire) s += R([a - 0.12, c, d + 0.12, e], 'fill="#c0392b"') + T(px(a), py(c) - 4 + (e - c) * S + 16, 'fire door', 9, 'fill="#c0392b"');
  const notes = [];
  for (const r of rooms) {
    s += R(r.rect, `fill="${r.closed ? 'url(#hatch)' : fillOf(r)}" stroke="#2b2d31" stroke-width="3"`);
    for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#8a8f96' : '#b9bec4'}" stroke="#555" stroke-width="1"`);
    if (r.stair) {
      const [a, c, d, e] = r.stair;
      s += R(r.stair, 'fill="#fff" stroke="#3572b0" stroke-width="2"');
      s += R([(a + d) / 2 - 0.05, c + 1.0, (a + d) / 2 + 0.05, e], 'fill="#3572b0"');
      for (let q = c + 1.2; q < e; q += 0.28) s += R([a, q, d, q + 0.03], 'fill="#3572b0"');
      s += T(px((a + d) / 2), py(c + 0.6) + 4, 'U stair', 10, 'fill="#3572b0" font-weight="700"');
    }
    const DOOR = { door: '#e8842c', open: '#f2c38f', missing: '#f2c38f', boarded: '#8a5a2b', barricaded: '#7a2e2e', chained: '#555', broken: '#c9a27a' };
    for (const d of r.doors) {
      s += R(d.rect, `fill="${DOOR[d.style] ?? '#e8842c'}"`);
      if (['boarded', 'barricaded', 'chained', 'missing', 'broken'].includes(d.style)) {
        const [a, c, e, f] = d.rect;
        s += T(px((a + e) / 2), py((c + f) / 2) + (r.wall === 's' ? -5 : r.wall === 'n' ? 12 : 3), d.style === 'missing' ? 'no door' : d.style === 'broken' ? 'broken wall' : d.style, 8, `fill="${DOOR[d.style]}" font-weight="700"`);
      }
    }
    const m = measure(r), lim = rule(r);
    const bad = !r.closed && (m.narrowest < lim.narrowest || m.area < lim.area || m.walkable < lim.walkable);
    if (bad) notes.push(`${r.num || r.name}: ${m.narrowest < lim.narrowest ? `narrow ${m.narrowest}` : ''} ${m.area < lim.area ? `small ${m.area}` : ''} ${m.walkable < lim.walkable ? `walkable ${m.walkable}%` : ''}`);
    const [x0, z0, x1, z1] = r.rect;
    const cx = px((x0 + x1) / 2), top = py((z0 + z1) / 2) - 12;
    if (r.closed) { s += T(cx, top + 10, `${r.num} closed`, 10.5, 'font-weight="700" fill="#444"'); continue; }
    s += T(cx, top, r.num ? `${r.num} ${r.name}` : r.name, 10.5, 'font-weight="700"');
    s += T(cx, top + 12, `${m.area} m² · walk ${m.walkable}%`, 9.5, bad ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"');
    if (r.loot) s += T(cx, top + 23, r.loot, 9, 'fill="#7a5a1e"');
  }
  // small furniture labels in the larger rooms only
  for (const r of rooms) for (const t of r.things) {
    const [a, c, d, e] = t.rect;
    if ((d - a) * (e - c) < 0.9) continue;
    s += T(px((a + d) / 2), py((c + e) / 2) + 3, t.name, 7.5, 'fill="#222"');
  }
  return { svg: s, notes, rooms };
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-dorms-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  let svg = '', oy = 200, width = 0;
  const report = [];
  for (const b of BLOCKS)
    for (const f of b.floors) {
      const p = panel(b, f, 80, oy);
      svg += p.svg;
      report.push(...p.notes.map((n) => `${b.id} ${f.name}: ${n}`));
      for (const r of p.rooms) {
        const m = measure(r);
        if (process.env.ROOMS) console.log(b.id, f.name.padEnd(18), (r.num || r.name).padEnd(22), m);
      }
      oy += (b.bbox[3] - b.bbox[1]) * S + 140;
      width = Math.max(width, 80 * 2 + (b.bbox[2] + 3) * S + 40);
    }
  const height = oy;
  const legend = `<text x="80" y="32" font-size="17" font-weight="700">Blackwater Dorms, plan for review. North up, 1 m = ${S} px.</text>
<text x="80" y="54" font-size="13" fill="#444">Dark gray: tall furniture (eye-height cover). Light gray: low (waist). Orange: doors; pale orange: open doorways. Blue: stairs. Hatched: closed rooms (a door that never opens: boarded, barricaded or chained). Red: fire doors; red numbers break the room rules.</text>
<text x="80" y="74" font-size="13" fill="#444">Walkable: share of the open floor (away from the walls, off the stair) a body can reach from the door; an empty room is 100%.</text>
<text x="80" y="94" font-size="13" fill="#444">Proposed rules: rooms at least 3 m wide and 55% walkable; bedrooms at least 16 m², other rooms 12 m²; a bedroom holds bed(s), one tall piece and a desk or table, never a fridge or counter.</text>
`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#d5d5d2"/><line x1="0" y1="0" x2="0" y2="8" stroke="#aaa" stroke-width="3"/></pattern></defs><rect width="100%" height="100%" fill="#fff"/>${legend}${svg}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-dorms-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(report.length ? `rule breaks:\n  ${report.join('\n  ')}` : 'no rule breaks');
}
