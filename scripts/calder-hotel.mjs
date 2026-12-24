// Calder's hotel (CA-4), built for scripts/gen-calder.mjs: a courtyard hotel
// (docs/features/maps/calder.md → Hotel). A tall stepped tower along North Street with two
// wings reaching toward the plaza round an entry court. Two floors are enterable; everything
// above is a sealed mass. Ground: the lobby and its open stair, a gallery along the tower's
// plaza side joining the ballroom (west wing, two storeys, the registration hall) and the
// waiting hall and bar (east wing), the banquet kitchen and the service dock behind. Upstairs:
// the command room, the stair hall, the signals suite, and the gallery over the court.
//
// Map meters. The ground floor stands on the block slab.
import { COMMAND_KEY } from './calder-loot.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const C = {
  stone: '#ddd6c8', // pale limestone
  tower: '#e6e0d4',
  pier: '#f0ebe0',
  granite: '#2b2d31', // the polished base, the marquee
  bronze: '#3a332d', // window bays
  trim: '#a98f5c', // champagne gold: cornices and bands
  window: '#2c3a48',
  glass: '#c2cdc8',
  inside: '#e0d8c8',
  floor: '#cfc7b8', // marble
  upper: '#34425a', // carpet
  dark: '#3d4148',
  wood: '#5a4030',
  brass: '#c8a24b',
  runner: '#6e2630',
  army: '#565f48',
  court: '#c2b8a4',
};

/** The tower bar's and the wings' outlines, on their walls' lines. */
const BAR = [160, 84, 212, 100];
const WEST = [160, 100, 176, 122];
const EAST = [196, 100, 212, 122];
const COURT = [176, 100, 196, 122];
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];

/** Storey height: the stairs' 3.6 m. */
const STOREY = 3.6;
const SLAB_T = 0.3;
/** The upper storey's walls: the staff stair core's reach. */
const UPPER = 3.4;

/**
 * The fallen floor over the dock (the ramp's foot, and the hole it left, out to the walls so
 * no strip of floor is left behind it), and the lobby's open stair: its foot and its well.
 */
const FALLEN = { at: [210.15, 85.9], hole: [208.45, 84.1, 211.9, 91.56] };
const LOBBY = { at: [186, 96.8], well: [184.7, 89.3, 187.3, 95] };

/** `street`: the block slab's top. */
export function hotel(street) {
  const F = street;
  const U = F + STOREY;
  const CEIL = U - SLAB_T;
  const TOP = U + UPPER;
  const BASE = TOP + 0.35; // the stone base's top
  const id = (s) => `hotel-${s}`;

  // ------------------------------------------------------------ walls
  const g = (r) => ({ r, yb: F, yt: CEIL });
  const u = (r) => ({ r, yb: U, yt: TOP });
  const R = {
    kitchen: [160, 84, 176, 96],
    lobby: [176, 84, 196, 100],
    dock: [196, 84, 212, 96],
    galleryW: [160, 96, 176, 100],
    galleryE: [196, 96, 212, 100],
    waiting: [196, 100, 212, 113],
    bar: [196, 113, 212, 122],
  };
  const UP = {
    command: [160, 84, 173, 96],
    hall: [173, 84, 192, 96],
    signals: [192, 84, 205, 96],
    landing: [205, 84, 212, 96],
    galleryW: [160, 96, 176, 100],
    galleryM: [176, 96, 196, 100],
    galleryE: [196, 96, 212, 100],
  };
  const op = (axis, c, at, w, y, h, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at, y = F) => op(axis, c, at, 1.4, y, 2.2, { door: { color: '#5a4030' } });
  const win = (axis, c, at, w, y, h) => op(axis, c, at, w, y, h, { glass: C.glass });
  const gw = (axis, c, at, w = 1.8) => win(axis, c, at, w, F + 1.2, 1.5);
  const uw = (axis, c, at, w = 1.8) => win(axis, c, at, w, U + 0.9, 1.6);
  const openings = [
    // ways in: the lobby, the ballroom's court and plaza doors, the bar, the alley, the dock
    op('x', 100, 186, 4, F, 2.8),
    op('z', 176, 112, 2.2, F, 2.6),
    op('x', 122, 168, 2.4, F, 2.6),
    op('z', 196, 118, 2.2, F, 2.6),
    op('z', 212, 110.6, 2.2, F, 2.4),
    op('x', 84, 201, 4.2, F, 3),
    // ground, inside. The gallery's two ends are staggered: no line runs its length.
    op('z', 176, 97.1, 1.8, F, 2.6),
    op('z', 196, 98.9, 1.8, F, 2.6),
    door('x', 96, 166),
    door('z', 176, 88.5),
    op('x', 100, 163.5, 2, F, 2.6),
    op('x', 100, 172.5, 2, F, 2.6),
    door('x', 96, 204),
    op('x', 100, 200, 3.4, F, 2.8),
    op('x', 113, 207.5, 2.2, F, 2.6),
    // ground windows
    ...[164, 172].map((x) => gw('x', 84, x)),
    ...[179.5, 192.5].map((x) => gw('x', 100, x, 3)),
    ...[181, 191].map((x) => gw('x', 84, x, 2.4)),
    ...[200.5, 207.5].map((x) => gw('x', 122, x, 2.6)),
    gw('z', 212, 118),
    gw('z', 160, 98),
    ...[106.2, 111.2, 116.2].map((z) => win('z', 160, z, 2.2, F + 1.2, 3.8)),
    ...[164, 172].map((x) => win('x', 122, x, 2, F + 1.2, 3.8)),
    win('z', 176, 105.5, 2, F + 1.2, 3.8),
    win('z', 176, 118, 2, F + 1.2, 3.8),
    // upstairs: the balcony over the ballroom, the gallery's ends (centered: the user's call),
    // the rooms
    op('x', 100, 168, 4, U, 2.4),
    op('z', 176, 98, 1.8, U, 2.4),
    op('z', 196, 98, 1.8, U, 2.4),
    op('z', 173, 93.5, 1.4, U, 2.2, {
      door: { color: C.army, name: 'Command room', key: COMMAND_KEY },
    }),
    op('x', 96, 182, 9, U, 2.8),
    op('x', 96, 194.2, 2, U, 2.4),
    op('x', 96, 207.5, 1.6, U, 2.4),
    op('z', 205, 93.5, 1.4, U, 2.2),
    // upstairs windows: over the court, and out to North Street and the sides
    ...[179, 183, 189, 193].map((x) => uw('x', 100, x, 2)),
    ...[163, 169, 177, 186, 195, 201].map((x) => uw('x', 84, x)),
    ...[87, 92, 98].map((z) => uw('z', 160, z)),
    uw('z', 212, 98),
  ];
  const walls = roomWalls({
    rooms: [...Object.values(R).map(g), ...Object.values(UP).map(u), { r: WEST, yb: F, yt: TOP }],
    openings,
    inside: C.inside,
    outside: C.stone,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  // the luggage room, off the waiting hall
  const luggage = roomWalls({
    rooms: [{ r: [206.1, 100, 212, 107.5], yb: F, yt: CEIL }],
    openings: [door('z', 206.1, 106)],
    inside: C.inside,
    outside: C.inside,
  })
    // two sides only: the hall's own walls are the other two
    .filter((n) => Math.abs(n.pos[0] - 206.1) < 0.01 || Math.abs(n.pos[2] - 107.5) < 0.01)
    .map((n, k) => ({ id: id(`luggage-${k + 1}`), ...n }));

  const floors = [
    ...union(
      [BAR, WEST, EAST].map((r) => out(r, 0.1)),
      [],
      F,
      F + 0.04,
      C.floor,
      { collide: false },
    ).map((n, k) => ({ id: id(`floor-${k + 1}`), ...n })),
    // the upper floor: the bar's slab and the east wing's lid, round the ballroom
    ...union(
      [
        [159.9, 83.9, 212.1, 99.9],
        [176.1, 99.9, 212.1, 100.1],
        [195.9, 100.1, 212.1, 122.1],
      ],
      // the lobby stair's head newels stand down through the slab's edge
      [
        FALLEN.hole,
        LOBBY.well,
        ...[-1.075, 1.075].map((dx) => [
          LOBBY.at[0] + dx - 0.15,
          LOBBY.at[1] - 7.72,
          LOBBY.at[0] + dx + 0.15,
          LOBBY.well[1],
        ]),
      ],
      CEIL,
      U,
      C.trim,
    ).map((n, k) => ({ id: id(`slab-${k + 1}`), ...n })),
    ...union([out(BAR, -0.1)], [FALLEN.hole, out(LOBBY.well, 0.2)], U, U + 0.02, C.upper, {
      collide: false,
    }).map((n, k) => ({ id: id(`carpet-${k + 1}`), ...n })),
  ];

  const trims = wallTrims({
    walls,
    spaces: [...Object.values(R).map(g), ...Object.values(UP).map(u), { r: WEST, yb: F, yt: TOP }],
    ground: F,
    id: id('trim'),
    dado: C.wood,
    trim: C.granite,
  });

  // ------------------------------------------------------------ stairs, balcony
  const [wx0, wz0, wx1, wz1] = LOBBY.well;
  const parapet = (name, x0, z0, x1, z1) => [
    box(x0, z0, x1, z1, U, U + 1, C.dark, { id: id(`${name}-rail`) }),
    drawn(x0 - 0.03, z0 - 0.03, x1 + 0.03, z1 + 0.03, U + 1, U + 1.06, C.brass, {
      id: id(`${name}-cap`),
    }),
  ];
  const stairs = [
    prefab('feature-stair-straight', ...LOBBY.at, { id: id('lobby-stair'), yaw: 180 }, F),
    ...parapet('well-w', wx0 - 0.2, wz0, wx0, wz1),
    ...parapet('well-e', wx1, wz0, wx1 + 0.2, wz1),
    ...parapet('well-s', wx0 - 0.2, wz1, wx1 + 0.2, wz1 + 0.2),
    prefab('collapsed-floor', ...FALLEN.at, { id: id('fallen-floor') }, F),
    box(160.1, 100.1, 175.9, 103.8, CEIL, U, C.trim, { id: id('balcony') }),
    ...parapet('balcony', 160.1, 103.6, 175.9, 103.8),
    ...[164, 172].map((x, k) =>
      box(x - 0.2, 103.2, x + 0.2, 103.6, F, CEIL, C.dark, { id: id(`balcony-column-${k + 1}`) }),
    ),
  ];

  const columns = [
    [181.4, 91.6],
    [190.6, 91.6],
    [181.4, 95.4],
    [190.6, 95.4],
  ].flatMap(([x, z], k) => [
    box(x - 0.35, z - 0.35, x + 0.35, z + 0.35, F, CEIL, C.stone, { id: id(`column-${k + 1}`) }),
    drawn(x - 0.4, z - 0.4, x + 0.4, z + 0.4, F, F + 0.5, C.dark, {
      id: id(`column-${k + 1}-foot`),
    }),
    drawn(x - 0.4, z - 0.4, x + 0.4, z + 0.4, CEIL - 0.25, CEIL, C.brass, {
      id: id(`column-${k + 1}-head`),
    }),
  ]);
  for (const [k, [x, z]] of [
    [162.6, 110.4],
    [173.4, 112.6],
    [168.6, 117.6],
  ].entries())
    columns.push(
      box(x - 0.35, z - 0.35, x + 0.35, z + 0.35, F, TOP, C.stone, {
        id: id(`ballroom-column-${k + 1}`),
      }),
      drawn(x - 0.4, z - 0.4, x + 0.4, z + 0.4, F, F + 0.5, C.dark, {
        id: id(`ballroom-column-${k + 1}-foot`),
      }),
    );

  // ------------------------------------------------------------ furniture (no loot: CA-7)
  const furniture = [];
  let fn = 0;
  const put = (name, x, z, yaw = 0, y = F) =>
    furniture.push(prefab(name, x, z, { id: id(`f${++fn}-${name}`), ...(yaw ? { yaw } : {}) }, y));
  /** A piece taken out: its number stays its own, so the loot pass's ids hold. */
  const gone = (k = 1) => (fn += k);
  // lobby: reception on the west wall, seating east, the bellhop's carts
  put('reception-desk', 178.4, 92.6, 90);
  put('luggage-cart', 182.2, 86, 20);
  put('luggage-cart', 194.6, 95.2, 90);
  put('couch', 195.3, 88, -90);
  put('couch', 192, 85, 0);
  put('lounge-table', 192.4, 88);
  put('potted-plant', 195, 85);
  put('potted-plant', 177.2, 85.2);
  put('folding-table-set', 193, 90.6, 180);
  put('velvet-rope', 180.2, 93.6, 90);
  put('velvet-rope', 180.2, 91, 90);
  // ballroom: the registration hall. Queue, desks, screens and shelves of files in two
  // staggered rows, with the stage end kept for the aid pallets.
  gone(2);
  put('registration-screen', 172.2, 107.4, 0);
  put('folding-table-set', 163, 108.4, 180);
  put('folding-table-set', 171, 109.4, 180);
  gone(2);
  put('metal-shelving', 162.2, 113, 90);
  put('metal-shelving', 162.2, 114.3, 90);
  put('folding-table-set', 170.6, 115.2, 0);
  put('crate-pallet', 163.4, 118.8, 8);
  put('crate-pallet', 165.2, 119.2, -5);
  put('wood-pallet-boxes', 171.8, 118.6, 4);
  gone();
  put('velvet-rope', 168, 105, 90);
  put('grand-piano', 174.2, 120, 0);
  for (const [x, z] of [
    [168, 108],
    [168, 116],
  ])
    put('chandelier', x, z, 0, TOP);
  // kitchen: ranges along North Street, sinks, prep tables down the middle
  put('kitchen-range', 166.6, 84.6);
  put('kitchen-range', 169.2, 84.6);
  put('steel-sink', 160.45, 90, 90);
  put('prep-table', 165, 89.6);
  put('prep-table', 170.5, 89.6);
  put('prep-table', 165.5, 92.4);
  put('metal-shelving', 171, 92.6);
  put('metal-shelving', 172.2, 92.6);
  put('metal-shelving', 175.5, 93.4, 90);
  put('fridge-v2', 161, 85.2);
  // dock
  put('crate-pallet', 198, 90.2, 90);
  put('crate-pallet', 198, 91.8, 90);
  put('wood-pallet-boxes', 203.6, 91, 10);
  put('metal-shelving', 196.5, 87, 90);
  put('luggage-cart', 206.8, 88, 80);
  put('crate-pallet', 206.6, 92.2, 0);
  // waiting hall and the luggage room
  put('notice-board', 204.2, 112.88, 180, F);
  put('potted-plant', 197, 112.2);
  put('couch', 211.4, 108.9, -90);
  put('metal-shelving', 208, 100.6);
  put('metal-shelving', 209.4, 100.6);
  put('metal-shelving', 211.4, 103.4, 90);
  put('luggage-cart', 208.6, 104.4, 60);
  put('luggage-cart', 203.6, 103, 10);
  put('velvet-rope', 203.4, 106.4, 90);
  // bar
  put('bar-counter', 209.6, 119.79, -90);
  put('cafe-table', 200, 115.2);
  put('cafe-table', 199.2, 120);
  put('cafe-table', 203.6, 119.8, 90);
  put('couch', 203, 114, 0);
  put('potted-plant', 197, 121.2);
  for (const z of [114.4, 116, 119.9, 121.2]) put('metal-shelving', 211.55, z, 90);
  put('pool-table', 204, 117, 90);
  // upstairs: the command room
  put('ops-table', 167.5, 92.5, 90, U);
  put('server-rack', 165, 84.6, 0, U);
  put('server-rack', 167, 84.6, 0, U);
  put('folding-table-set', 163, 93.6, 0, U);
  gone();
  put('metal-desk', 172, 86, -90, U);
  put('notice-board', 172.88, 89, -90, U);
  // stair hall: the hotel's bar upstairs (its furniture is at the end), turned army outpost
  gone(6);
  put('folding-table-set', 176.2, 91.4, 90, U);
  gone(4);
  put('folding-table-set', 190.4, 91.2, 90, U);
  gone();
  put('potted-plant', 191.2, 84.8, 0, U);
  // signals suite: cots and radios
  put('bunk-bed', 193.2, 86, 0, U);
  put('bunk-bed', 198, 86, 0, U);
  gone();
  put('folding-table-set', 200.6, 91.2, 180, U);
  put('server-rack', 192.28, 91, 90, U); // its back on the wall (the user's note)
  put('registration-screen', 196.6, 91.6, 90, U);
  // staff landing, and the gallery's own cover off its windows
  put('metal-shelving', 205.6, 88, 90, U);
  put('metal-shelving', 205.6, 89.4, 90, U);
  put('couch', 186, 99.3, 180, U);
  put('potted-plant', 181, 99.1, 0, U);
  put('luggage-cart', 208, 99.2, 0, U);
  put('wood-pallet-boxes', 162.2, 98.2, 0, U);
  // the waiting hall's seats: where guests sat for the buses, in two rings
  for (const z of [105, 109.8]) {
    put('couch', 198, z, 90);
    put('couch', 201.4, z, -90);
    put('coffee-table', 199.7, z, 90);
  }

  // the upstairs bar: the counter and its bottles on the window wall, laid tables left where
  // they were, then the army's post: sandbags over the stairhead, rounds, a map board
  put('back-bar', 181, 84.45, 0, U);
  put('bar-counter', 181, 86.9, 0, U);
  for (const x of [179.6, 180.9, 182.3]) put('bar-stool', x, 88, 0, U);
  put('fine-dining-table', 175.2, 86.2, 90, U);
  put('fine-dining-table', 179.4, 91.2, 0, U);
  put('sandbag-wall', 186, 86.4, 0, U);
  put('sandbag-wall', 183.4, 92.4, 90, U);
  put('ammo-can-stack', 189.2, 85, 0, U);
  put('wood-pallet-boxes', 190.6, 87.6, 0, U);
  put('notice-board', 191.88, 89.4, -90, U);
  put('floor-lamp', 174, 84.8, 0, U);
  // the balcony over the ballroom: laid for dinner
  for (const x of [163.2, 168, 172.8]) put('fine-dining-table', x, 102.2, 0, U);
  // the gallery's dead end: a sideboard dressed under its window
  put('banquet-sideboard', 160.65, 98, 90);
  // the command room's side table (its rare finds: calder-loot) and its screen
  furniture.push(
    prefab('folding-table', 160.51, 89.68, { id: id('command-folding-table'), yaw: -90 }, U),
    prefab('office-screen', 164, 89, { id: id('command-screen'), yaw: -90 }, U),
  );

  // ------------------------------------------------------------ the entry court
  const court = [
    drawn(COURT[0] + 0.1, COURT[1] + 0.1, COURT[2] - 0.1, 126, F, F + 0.012, C.court, {
      id: id('court-paving'),
    }),
    // the marquee over the lobby's doors: black and gold, out on rods
    box(181.5, 100.1, 190.5, 104, 3.2, 3.6, C.granite, { id: id('marquee') }),
    drawn(181.4, 104, 190.6, 104.05, 3.3, 3.5, C.brass, { id: id('marquee-edge') }),
    ...[182.2, 189.8].map((x, k) =>
      drawn(x - 0.04, 103, x + 0.04, 103.08, 3.6, 6.4, C.dark, { id: id(`marquee-rod-${k + 1}`) }),
    ),
    // gilded surrounds on the ways in from the plaza, a runner and planters at the lobby's
    ...[
      ['lobby', 186, 4, 2.8, 100.1],
      ['ballroom', 168, 2.4, 2.6, 122.1],
    ].flatMap(([name, x, w, h, z]) => [
      drawn(x - w / 2 - 0.4, z, x - w / 2, z + 0.12, F, F + h + 0.3, C.brass, {
        id: id(`portal-${name}-l`),
      }),
      drawn(x + w / 2, z, x + w / 2 + 0.4, z + 0.12, F, F + h + 0.3, C.brass, {
        id: id(`portal-${name}-r`),
      }),
      drawn(x - w / 2, z, x + w / 2, z + 0.12, F + h, F + h + 0.3, C.brass, {
        id: id(`portal-${name}-head`),
      }),
    ]),
    drawn(184.8, 100.2, 187.2, 106.6, F + 0.012, F + 0.03, C.runner, { id: id('runner') }),
    prefab('potted-plant', 183, 101, { id: id('court-plant-1') }, F),
    prefab('potted-plant', 189, 101, { id: id('court-plant-2') }, F),
    ...paint('HOTEL', { at: [186, 3.75, 103.9], out: [0, 1], cell: 0.16, color: C.brass }).map(
      (n, k) => ({ id: id(`marquee-sign-${k + 1}`), ...n }),
    ),
  ];
  const cover = (name, x, z, yaw = 0) =>
    court.push(
      prefab(name, x, z, { id: id(`court-${court.length}-${name}`), ...(yaw ? { yaw } : {}) }, F),
    );
  // the army's post in it: an armored van nosed across, blocks and sandbags at its mouth
  cover('armored-van', 183.6, 110.6, 72);
  cover('barrier-block', 179.2, 119);
  cover('barrier-block', 180.6, 119);
  cover('sandbag-wall', 190.6, 118.4);
  cover('sandbag-wall', 192.6, 107.6, 90);
  cover('luggage-cart', 178.2, 103.4, 30);

  // ------------------------------------------------------------ the masses above
  const look = [];
  const solid = (name, r, y0, y1, color) => look.push(box(...r, y0, y1, color, { id: id(name) }));
  // stone to the base's top, then its cornice
  solid('ceiling', out(BAR, 0.1), TOP, BASE, C.stone);
  solid('ballroom-ceiling', [159.9, 100.1, 176.1, 122.1], TOP, BASE, C.stone);
  solid('east-base', [195.9, 100.1, 212.1, 122.1], U, BASE, C.stone);
  const bands = (name, rects, y, d, h) =>
    union(
      rects.map((r) => out(r, d)),
      [],
      y,
      y + h,
      C.trim,
    ).forEach((n, k) => look.push({ id: id(`${name}-${k + 1}`), ...n }));
  bands('cornice', [BAR, WEST, EAST], BASE, 0.4, 0.5);
  const B = BASE + 0.5;
  const WING = 24;
  const TIER = [
    [[160.4, 84.4, 211.6, 99.6], B, 46, C.tower],
    [[166, 85.6, 206, 98.4], 46.6, 60, C.tower],
    [[174, 87, 198, 97], 60.6, 70, C.tower],
  ];
  const wings = [
    [160.4, 99.6, 175.6, 121.6],
    [196.4, 99.6, 211.6, 121.6],
  ];
  TIER.forEach(([r, y0, y1, color], k) => {
    solid(`tower-${k + 1}`, r, y0, y1, color);
    bands(`tower-${k + 1}-cornice`, [r], y1, 0.35, 0.6);
  });
  wings.forEach((r, k) => {
    solid(`wing-${k + 1}`, r, B, WING, C.tower);
    const [x0, , x1, z1] = r;
    solid(
      `wing-${k + 1}-cornice`,
      [x0 - 0.35, 99.6, x1 + 0.35, z1 + 0.35],
      WING,
      WING + 0.6,
      C.trim,
    );
  });
  // the crown: a limestone lantern under a gilded cap
  solid('crown-1', [177, 88.6, 195, 95.4], 70.6, 73.4, C.tower);
  solid('crown-2', [180, 90, 192, 94], 73.4, 76, C.brass);
  solid('mast', [185.8, 91.8, 186.2, 92.2], 76, 85, C.brass);

  // the facade: dark bronze bays running the height of each face, a pane a floor (every
  // 3.8 m), and pale piers standing proud between them
  let wn = 0;
  const panes = (axis, c, a, b, y0, y1, dir) => {
    const bays = Math.floor((b - a - 1.2) / 3.6);
    const start = (a + b) / 2 - ((bays - 1) * 3.6) / 2;
    const strip = (t, half, d0, d1, lo, hi, color) => {
      const [p, q] = dir > 0 ? [c + d0, c + d1] : [c - d1, c - d0];
      const extra = { id: id(`pane-${++wn}`) };
      look.push(
        axis === 'x'
          ? drawn(t - half, p, t + half, q, lo, hi, color, extra)
          : drawn(p, t - half, q, t + half, lo, hi, color, extra),
      );
    };
    for (let k = 0; k <= bays; k++) strip(start + (k - 0.5) * 3.6, 0.4, 0, 0.4, y0, y1, C.pier);
    for (let k = 0; k < bays; k++) {
      const t = start + k * 3.6;
      strip(t, 1, 0, 0.1, y0 + 0.6, y1 - 0.8, C.bronze);
      for (let y = y0 + 1; y + 2.6 < y1 - 0.8; y += 3.8)
        strip(t, 0.85, 0.1, 0.28, y, y + 2.6, C.window);
    }
  };
  for (const [[x0, z0, x1, z1], y0, y1] of TIER) {
    const first = y0 === B;
    panes('x', z0, x0, x1, y0, y1, -1);
    // the tower's plaza face: over the court from its foot, over the wings from their roofs;
    // its top floors carry the sign
    if (first) {
      panes('x', z1, 176, 196, y0, 40, 1);
      panes('x', z1, x0, 176, WING + 0.6, 40, 1);
      panes('x', z1, 196, x1, WING + 0.6, 40, 1);
    } else panes('x', z1, x0, x1, y0, y1, 1);
    panes('z', x0, z0, z1, y0, y1, -1);
    panes('z', x1, z0, z1, y0, y1, 1);
  }
  for (const [axis, c, dir, ats] of [
    ['x', 122.1, 1, [200.5, 204, 207.5]],
    ['z', 212.1, 1, [103, 108, 113, 118]],
    ['z', 195.9, -1, [103.5, 108, 112.5, 117]],
  ])
    for (const t of ats) {
      const [lo, hi] = dir > 0 ? [c, c + 0.03] : [c - 0.03, c];
      look.push(
        axis === 'x'
          ? drawn(t - 0.9, lo, t + 0.9, hi, U + 0.9, U + 2.5, C.window, { id: id(`pane-${++wn}`) })
          : drawn(lo, t - 0.9, hi, t + 0.9, U + 0.9, U + 2.5, C.window, {
              id: id(`pane-${++wn}`),
            }),
      );
    }
  for (const [x0, z0, x1, z1] of wings) {
    panes('z', x0, z0, z1, B, WING, -1);
    panes('z', x1, z0, z1, B, WING, 1);
    panes('x', z1, x0, x1, B, WING, 1);
  }
  look.push(
    ...paint('HOTEL', { at: [186, 41.2, 99.6], out: [0, 1], cell: 0.8, color: C.brass }).map(
      (n, k) => ({ id: id(`sign-${k + 1}`), ...n }),
    ),
  );
  // the army's banners down the wings' plaza ends, and floodlights on their roofs
  wings.forEach(([x0, , x1, z1], k) => {
    const x = (x0 + x1) / 2;
    look.push(
      drawn(x - 1.5, z1 + 0.45, x + 1.5, z1 + 0.55, 11, 22, C.army, { id: id(`banner-${k + 1}`) }),
      ...[...'EVAC'].flatMap((ch, i) =>
        paint(ch, {
          at: [x, 19.4 - i * 2.5, z1 + 0.6],
          out: [0, 1],
          cell: 0.36,
          color: '#d8d4c4',
        }).map((n, j) => ({ id: id(`banner-${k + 1}-${i + 1}-${j + 1}`), ...n })),
      ),
      prefab('flood-light', x, z1 - 1.5, { id: id(`floodlight-${k + 1}`), yaw: 180 }, WING + 0.6),
    );
  });

  // the kitchen's door off the gallery: staff only
  const staff = [
    drawn(166.95, 96.1, 167.95, 96.13, F + 1.45, F + 1.85, C.granite, { id: id('staff-sign') }),
    ...['EMPLOYEES', 'ONLY'].flatMap((line, k) =>
      paint(line, {
        at: [167.45, F + 1.67 - k * 0.15, 96.13],
        out: [0, 1],
        cell: 0.022,
        color: C.brass,
        depth: 0.01,
        off: 0.005,
      }).map((n, j) => ({ id: id(`staff-sign-${k + 1}-${j + 1}`), ...n })),
    ),
  ];

  return group('hotel', [
    group('hotel-structure', [
      ...walls,
      ...luggage,
      ...floors,
      ...stairs,
      ...columns,
      ...trims,
      ...staff,
    ]),
    group('hotel-furniture', furniture),
    group('hotel-court', court),
    group('hotel-outside', look),
  ]);
}
