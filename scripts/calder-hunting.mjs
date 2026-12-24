// Calder's hunting store (CA-10), built for scripts/gen-calder.mjs from the plan the user
// approved (scripts/calder-south-plan.mjs): two storeys, a pretty open sales floor (the
// user's call) with a mezzanine of clothing down its west side, the stockroom, restroom and
// returns behind, the gunsmith's bench, office and staff room upstairs. Two ways up: the open
// stair off the sales floor and the stockroom's back stair. Three ways in: the front on
// Delmar Street, the delivery roller on the west sidewalk and the side door into the gap.
// The south wall, toward the south-west spawn, has no door and no window you can see out of.
// The gun racks are empty: the army took the guns, though the loot pass can leave one it missed.
// No loot here (scripts/calder-loot.mjs). Map meters.
import { paint } from './mapkit/lettering.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const C = {
  timber: '#6b4f36',
  inside: '#d9d2c2',
  upper: '#cfc6b2',
  floor: '#8c8476',
  boards: '#7a6248',
  slab: '#9a958a',
  green: '#2f4a38',
  roof: '#3c4a3e',
  gable: '#5d4430',
  steel: '#3d4448',
  glass: '#c2cdc8',
  sign: '#e8dcc0',
  stair: '#6f6a60',
  dado: '#4a3a2c',
};

export const FOOT = [23, 276, 48, 317];
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
/** The open stair off the sales floor (climbing west) and the stockroom's (climbing south). */
const FEATURE = [36, 295.8, 46, 297.9];
const BACK = [33.8, 306, 35.8, 315];

/** `street`: the block slab's top. */
export function hunting(street) {
  const F = street;
  const U = F + 4.2;
  const CEIL = U - 0.3;
  const TOP = U + 3.4;
  const ROOF = TOP + 0.35;
  const id = (s) => `hunting-${s}`;
  const op = (axis, c, at, w, y = F, h = 2.4, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at, y = F, w = 1.2) =>
    op(axis, c, at, w, y, 2.2, { door: { color: C.green } });
  const win = (axis, c, at, w, y = F + 0.9, h = 1.6) =>
    op(axis, c, at, w, y, h, { glass: C.glass });

  // ------------------------------------------------------------ rooms
  const G = {
    hall: [23, 300, 48, 304],
    nook: [43, 304, 48, 309],
    stock: [23, 304, 38, 317],
    wc: [38, 304, 43, 309],
    returns: [38, 309, 48, 317],
  };
  const UP = {
    gunsmith: [23, 300, 36, 317],
    office: [36, 300, 48, 308],
    staff: [36, 308, 48, 317],
  };
  const SALES = [23, 276, 48, 300];
  const spaces = [
    ...Object.values(G).map((r) => ({ r, yb: F, yt: CEIL })),
    ...Object.values(UP).map((r) => ({ r, yb: U, yt: TOP })),
    { r: SALES, yb: F, yt: TOP },
  ];
  const walls = roomWalls({
    rooms: spaces,
    openings: [
      // ways in
      op('x', 276, 33, 3, F, 2.6),
      op('z', 23, 311, 3, F, 3),
      door('z', 48, 306.5),
      // the shop front: low enough that the mezzanine sees only the sidewalk through it
      win('x', 276, 27.2, 5.6, F + 0.4, 2.6),
      win('x', 276, 41.3, 8, F + 0.4, 2.6),
      // ground, inside
      op('x', 300, 27, 2, F, 2.4),
      door('x', 300, 45),
      op('x', 304, 31, 2.4, F, 2.6),
      door('x', 304, 40.5, F, 0.9),
      op('x', 304, 45.5, 4.6, F, 2.9),
      door('x', 309, 45.5),
      // the stockroom's back aisle, past the stair, comes out in returns: no dead end
      door('z', 38, 315.9, F, 1),
      // ground windows
      ...[280, 292].map((z) => win('z', 23, z, 1.6)),
      ...[282, 294].map((z) => win('z', 48, z, 1.6)),
      win('z', 48, 315, 1.2),
      win('x', 317, 44, 1.2, F + 1.9, 0.6),
      // upstairs, off the rail walk, and between the rooms
      door('x', 300, 31, U),
      door('x', 300, 40.5, U),
      door('x', 308, 42, U),
      door('z', 36, 316, U),
      win('z', 23, 303.5, 1.6, U + 1, 1.3),
      win('z', 48, 303.5, 1.6, U + 1, 1.3),
      win('z', 48, 311.5, 1.6, U + 1, 1.3),
    ],
    inside: C.inside,
    outside: C.timber,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  const trims = wallTrims({
    walls,
    spaces,
    ground: F,
    id: id('trim'),
    dado: C.dado,
    trim: C.green,
  });

  // ------------------------------------------------------------ floors and stairs
  const floors = [
    ...union([out(FOOT, 0.1)], [], F, F + 0.04, C.floor, { collide: false }).map((n, k) => ({
      id: id(`floor-${k + 1}`),
      ...n,
    })),
    // the mezzanine, the stair's landing and the rail walk, and the upstairs rooms' floor
    ...union(
      [
        [22.9, 275.9, 30, 300],
        [30, FEATURE[1], 36, 300],
        [36, 298, 48.1, 300],
        [22.9, 300, 48.1, 317.1],
      ],
      [BACK],
      CEIL,
      U,
      C.slab,
    ).map((n, k) => ({ id: id(`slab-${k + 1}`), ...n })),
    ...union(
      [
        [23.1, 276.1, 30, 299.9],
        [30, FEATURE[1], 36, 299.9],
        [36, 298, 47.9, 299.9],
      ],
      [],
      U,
      U + 0.02,
      C.boards,
      { collide: false },
    ).map((n, k) => ({ id: id(`boards-${k + 1}`), ...n })),
    box(...out(FOOT, 0.1), TOP, ROOF, C.slab, { id: id('roof-slab') }),
  ];
  const stairs = [
    {
      id: id('feature-stair'),
      type: 'stairs',
      pos: [(FEATURE[0] + FEATURE[2]) / 2, F, (FEATURE[1] + FEATURE[3]) / 2],
      size: [FEATURE[3] - FEATURE[1], U - F, FEATURE[2] - FEATURE[0]],
      yaw: -90,
      steps: 24,
      thickness: 0.3,
      color: C.stair,
    },
    {
      id: id('back-stair'),
      type: 'stairs',
      pos: [(BACK[0] + BACK[2]) / 2, F, (BACK[1] + BACK[3]) / 2],
      size: [BACK[2] - BACK[0], U - F, BACK[3] - BACK[1]],
      steps: 24,
      color: C.stair,
    },
    // solid from the back stair's top to the wall past it: no pocket under its landing
    box(BACK[0], BACK[3], BACK[2], 316.9, F, CEIL, C.inside, { id: id('back-stair-end') }),
  ];
  const rails = [
    ...railing(id('rail-mezzanine'), [30.05, 276.1], [30.05, FEATURE[1] - 0.05], U, C.steel),
    ...railing(id('rail-landing'), [30.05, FEATURE[1] - 0.05], [36, FEATURE[1] - 0.05], U, C.steel),
    ...railing(id('rail-stair'), [46, FEATURE[1] - 0.05], [36, FEATURE[1] - 0.05], F, C.steel, U),
    ...railing(id('rail-walk'), [36, 297.95], [47.9, 297.95], U, C.steel),
    ...railing(id('rail-well-w'), [BACK[0] - 0.05, BACK[1]], [BACK[0] - 0.05, BACK[3]], U, C.steel),
    ...railing(id('rail-well-n'), [BACK[0], BACK[1] - 0.05], [BACK[2], BACK[1] - 0.05], U, C.steel),
  ];

  // ------------------------------------------------------------ furniture (no loot: calder-loot)
  const furniture = [];
  let fn = 0;
  const put = (name, x, z, yaw = 0, y = F) =>
    furniture.push(prefab(name, x, z, { id: id(`f${++fn}-${name}`), ...(yaw ? { yaw } : {}) }, y));
  // the sales floor: the till by the door, a canoe and tents to walk round, the optics case,
  // the gun counter with its emptied racks, shelving islands staggered so no aisle runs through
  put('till-counter', 40.5, 279.5, 180);
  put('canoe-rack', 41, 282.5);
  put('ridge-tent', 32.6, 283.6, 90);
  put('pawn-case', 39, 286.2);
  for (const z of [284, 287, 291.6]) put('pawn-case', 44.6, z, -90);
  for (const z of [286.5, 290.6]) put('gun-rack-empty', 47.9, z, -90);
  put('deer-mount', 47.9, 288.55, -90, F + 0.8);
  put('outdoor-shelf-low', 32.2, 290.4);
  put('outdoor-shelf-low', 35.8, 292.4);
  put('outdoor-shelf-low', 39.4, 290.4);
  put('store-shelf', 33.2, 294.4);
  // the camp set up by the tent, the decoys by the till, the target under the landing, the
  // bows by the stair's foot, the bear at the back
  put('camp-display', 33, 287.6);
  put('decoy-shelf', 36, 279.6);
  put('archery-target', 32.5, 299.4, 180);
  put('bow-rack', 47.9, 297.5, -90);
  put('bear-mount', 25.6, 297.3, 180);
  // under the mezzanine: clothing on racks, boots on the wall
  for (const z of [280.6, 285.4]) put('round-rack', 26.6, z);
  put('mannequin', 28.8, 278.2);
  put('retail-wall-shelf', 23.35, 286, 90);
  put('retail-wall-shelf', 23.35, 296.4, 90);
  put('mannequin', 28.6, 291.4, -90);
  // the staff hall: dropped stock along it, from alternate sides
  put('carton-display', 29.2, 303.4);
  put('pallet-jack', 38, 300.9, 90);
  // the stockroom
  put('bond-shelf', 27, 316.4, 180);
  put('bond-shelf', 30.4, 316.4, 180);
  put('bond-shelf', 25.9, 307, 90);
  put('stock-crate', 30.8, 309.6);
  // the restroom: one, for everyone
  put('toilet', 42.4, 306.5, -90);
  put('restroom-basin', 38.3, 306.5, 90);
  // returns and repairs
  put('issue-counter', 42.6, 311.6);
  put('store-shelf', 43, 316.4, 180);
  put('workbench', 38.5, 313.4, 90);
  // upstairs: the mezzanine's racks and the trophies over them
  for (const z of [284.5, 289]) put('round-rack', 26.2, z, 0, U);
  put('kayak-rack', 27.5, 280.5, 90, U);
  put('fishing-rod-rack', 23.35, 279.2, 90, U);
  put('boot-wall', 23.3, 292, 90, U);
  put('retail-wall-shelf', 23.35, 285.6, 90, U);
  put('mannequin', 28.4, 294.2, -90, U);
  put('deer-mount', 26.5, 276.1, 0, U);
  // the gunsmith's bench: scopes being fitted
  put('workbench', 23.6, 307, 90, U);
  put('repair-bench', 27, 316.5, 180, U);
  put('tool-chest', 30.6, 316.6, 180, U);
  put('hardware-shelf', 26.5, 300.45, 0, U);
  // the office
  put('metal-desk', 43.8, 304.2, 0, U);
  put('office-chair', 43.8, 305.2, 180, U);
  put('filing-cabinet', 47.55, 301, -90, U);
  // the staff room
  put('wooden-table', 42, 312.6, 0, U);
  put('fridge-v2', 47.2, 309.1, -90, U);
  put('couch', 40, 316.5, 180, U);
  // added after the user's notes (new pieces go last: calder-loot names them by number).
  // The stockroom: two stock cabinets, a shelf down the back aisle
  put('metal-cabinet', 32.7, 316.66, 180);
  put('metal-cabinet', 23.35, 305, 90);
  put('bond-shelf', 37.55, 310, -90);
  // the office is the manager's: the store's cameras, the notices (its safe taken out: the
  // user's note, one safe too many on the map)
  put('monitor-desk', 36.45, 304, 90, U);
  put('office-chair', 37.4, 304, -90, U);
  ++fn;
  put('notice-board', 38.6, 307.96, 180, U);
  put('water-cooler', 36.45, 300.5, 0, U);
  // the staff room is the break room: its kitchen, chairs round the table, a low table
  put('kitchen-run', 45.3, 308.35, 0, U);
  put('folding-chair', 41.2, 312.6, 90, U);
  put('folding-chair', 42.8, 312.6, -90, U);
  put('folding-chair', 42, 313.45, 180, U);
  put('coffee-table', 40, 315.3, 0, U);

  return group('hunting', [
    group('hunting-inside', [...walls, ...trims, ...floors, ...stairs, ...rails]),
    group('hunting-furniture', furniture),
    group('hunting-outside', huntingOutside(F, ROOF)),
  ]);
}

/** The outside: a lodge's gabled roof facing Delmar Street, its sign, the door's canopy. */
function huntingOutside(F, ROOF) {
  const id = (s) => `hunting-ext-${s}`;
  const [x0, z0, x1, z1] = FOOT;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const hx = (x1 - x0) / 2 + 0.1;
  const hz = (z1 - z0) / 2 + 0.1;
  const look = [];
  // the roof, ridge north–south so its gable ends face the street and the band: built along
  // x in its own frame and turned
  const kit = buildingKit({ C: {} });
  const eave = ROOF + 0.2;
  const r = kit.roof(id('roof'), -hz, hz, -hx, hx, eave, 18, { roof: C.roof, gable: C.gable });
  look.push({ type: 'group', pos: [cx, 0, cz], yaw: 90, nodes: r.nodes });
  // the fascia round the top, closing the strip between the flat slab and the eaves
  look.push(drawn(...out(FOOT, 0.45), ROOF - 0.05, eave + 0.05, C.green, { id: id('fascia') }));
  // the sign board over the shop front, and the name on it
  look.push(
    drawn(25.5, z0 - 0.22, 44.5, z0 - 0.1, F + 3.15, F + 4.05, C.green, { id: id('sign-board') }),
  );
  paint('HUNTING AND OUTDOORS', {
    at: [35, F + 3.35, z0 - 0.22],
    out: [0, -1],
    cell: 0.1,
    color: C.sign,
  }).forEach((n, k) => look.push({ id: id(`sign-${k + 1}`), ...n }));
  // the door's canopy, over the door head
  look.push(box(30.6, z0 - 2.2, 35.4, z0 - 0.1, F + 2.85, F + 3.0, C.green, { id: id('canopy') }));
  // the delivery roller's shutter, half up, out of the way
  look.push(
    drawn(x0 - 0.16, 309.5, x0 - 0.1, 312.5, F + 2.4, F + 3, C.steel, { id: id('roller') }),
  );
  look.push(
    drawn(x0 - 0.45, 309.3, x0 - 0.1, 312.7, F + 3, F + 3.45, C.steel, { id: id('roller-box') }),
  );
  // timber corner posts just outside the walls' corners, and a plinth of dark boards along
  // the south side, which has no doors
  for (const [k, [x, z]] of [
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1],
  ].entries()) {
    const sx = x === x0 ? -1 : 1;
    const sz = z === z0 ? -1 : 1;
    const xa = x + sx * 0.1;
    const xb = x + sx * 0.4;
    const za = z + sz * 0.1;
    const zb = z + sz * 0.4;
    look.push(
      box(
        Math.min(xa, xb),
        Math.min(za, zb),
        Math.max(xa, xb),
        Math.max(za, zb),
        F,
        ROOF,
        C.gable,
        {
          id: id(`post-${k + 1}`),
        },
      ),
    );
  }
  look.push(
    drawn(x0 + 0.4, z1 + 0.1, x1 - 0.4, z1 + 0.16, F, F + 0.7, C.dado, { id: id('plinth-s') }),
  );
  return look;
}
