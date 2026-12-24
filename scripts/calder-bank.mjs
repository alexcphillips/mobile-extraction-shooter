// Calder's bank (CA-5), built for scripts/gen-calder.mjs: low classical granite among the
// towers (docs/features/maps/calder.md → Bank). A portico on West Avenue, a two-storey
// banking hall with a teller line across it, offices round it, the staff's side toward the
// plaza with the armored-truck bay. The vault is downstairs, reached by the public stair and
// the staff one, so it's never a dead end; the safe deposit room off it is the key room.
//
// The vault level stands in terrain holes: its walls run up to the
// street, its ceilings fill between them, and the block slab above is open only over the two
// stairs (`bankOpenings`). Its rooms are on the terrain's 2 m cells. Map meters.
import { DEPOSIT_KEY } from './calder-loot.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const C = {
  granite: '#a3a09a',
  pale: '#b9b6ae',
  base: '#55575a',
  inside: '#d3cbb9',
  floor: '#b5ac9a',
  vault: '#8b9094',
  vaultFloor: '#6f7376',
  copper: '#5f8070',
  bronze: '#6b5638',
  brass: '#b08d45',
  dark: '#2f353a',
  glass: '#c2cdc8',
  stair: '#8f8b82',
  walnut: '#553a2a',
  carpet: '#5b3f3c',
};

const FOOT = [102, 142, 130, 174];
const HALL = [106, 148, 120, 168];
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
/** The vault floor, below the block slab's top. */
export const RISE = 4;
/** The stairs' wells: the public one climbs east, the staff one south. */
const PUBLIC = [112, 142.1, 118.4, 144.7];
const STAFF = [127.3, 154.5, 129.9, 160.9];
const BELOW = {
  lobby: [106, 142, 120, 152],
  booths: [106, 152, 114, 162],
  deposit: [114, 152, 120, 162],
  cash: [120, 148, 130, 164],
};

/** Where the vault's stairs open in the street slab. */
export const bankOpenings = () => [{ r: PUBLIC }, { r: STAFF }];

/** Terrain cells under the bank to leave out. */
export function bankHoles(origin, cell) {
  const cells = new Set();
  for (const [x0, z0, x1, z1] of Object.values(BELOW))
    for (let x = x0; x < x1; x += cell)
      for (let z = z0; z < z1; z += cell)
        cells.add(`${(x - origin[0]) / cell},${(z - origin[1]) / cell}`);
  return [...cells].map((k) => k.split(',').map(Number));
}

/** `street`: the block slab's top. */
export function bank(street) {
  const F = street;
  const V = F - RISE;
  const CEIL = F + 3.6;
  const HALL_TOP = F + 8;
  const ROOF = 11;
  const id = (s) => `bank-${s}`;
  const op = (axis, c, at, w, y = F, h = 2.4, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at) => op(axis, c, at, 1.4, F, 2.2, { door: { color: '#4f3a2a' } });
  const win = (axis, c, at, w, y = F + 1.2, h = 1.6) =>
    op(axis, c, at, w, y, h, { glass: C.glass });

  // ------------------------------------------------------------ the ground floor
  const G = {
    accounts: [102, 142, 110, 148],
    stair: [110, 142, 120, 148],
    loans: [102, 168, 112, 174],
    manager: [112, 168, 120, 174],
    corrN: [120, 142, 124, 153],
    corrM: [120, 153, 124, 164],
    corrS: [120, 164, 124, 174],
    truck: [124, 142, 130, 154],
    cash: [124, 154, 130, 164],
    staff: [124, 164, 130, 174],
  };
  const spaces = [
    ...Object.values(G).map((r) => ({ r, yb: F, yt: CEIL })),
    { r: HALL, yb: F, yt: HALL_TOP },
  ];
  const walls = roomWalls({
    rooms: spaces,
    openings: [
      // ways in: the portico's doors, the truck bay's shutter, the staff door
      op('z', 106, 158, 2.6, F, 3),
      op('x', 142, 127, 4.2, F, 3.1),
      op('z', 130, 170, 1.6),
      // the accounts office's low window onto the avenue: a way in for a player
      win('z', 102, 145, 2.2, F + 0.9, 1.7),
      // inside
      door('x', 148, 108),
      op('x', 148, 114.8, 5, F, 2.9),
      op('x', 168, 109, 1.6),
      door('x', 168, 116),
      door('z', 120, 171),
      op('z', 120, 166, 1.6),
      op('z', 120, 150, 1.6),
      op('x', 153, 121.2, 1.4),
      op('x', 164, 122.8, 1.4),
      op('z', 124, 150.5, 1.6),
      op('z', 124, 162.4, 1.6),
      door('z', 124, 168.5),
      // windows
      win('z', 102, 171, 2.2),
      ...[106, 116].map((x) => win('x', 174, x, 2.2)),
      win('x', 142, 106, 2.2),
      ...[154, 162].map((z) => win('z', 106, z, 2.2, F + 4.2, 2.8)),
    ],
    inside: C.inside,
    outside: C.granite,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  const trims = wallTrims({
    walls,
    spaces,
    ground: F,
    id: id('trim'),
    dado: C.base,
    trim: C.base,
  });

  const recess = [101.9, 152, 105.9, 164];
  const mass = [
    drawn(102, 152, 105.9, 164, F, F + 0.03, C.pale, { id: id('portico-floor') }),
    ...union([out(FOOT, 0.1)], [PUBLIC, STAFF, recess], F, F + 0.04, C.floor, {
      collide: false,
    }).map((n, k) => ({ id: id(`floor-${k + 1}`), ...n })),
    // the side rooms' ceilings and the solid stone over them, round the hall and the portico
    ...union([out(FOOT, 0.1)], [out(HALL, 0.1), recess], CEIL, ROOF, C.granite).map((n, k) => ({
      id: id(`mass-${k + 1}`),
      ...n,
    })),
    box(...out(HALL, 0.1), HALL_TOP, ROOF, C.pale, { id: id('hall-ceiling') }),
    // the portico's solid ends, its columns and what they carry
    box(101.9, 148.1, 105.9, 152, F, CEIL, C.granite, { id: id('end-n') }),
    box(101.9, 164, 105.9, 167.9, F, CEIL, C.granite, { id: id('end-s') }),
    box(101.9, 152, 105.9, 164, 9, ROOF, C.pale, { id: id('entablature') }),
    ...[153.2, 155.9, 160.1, 162.8].flatMap((z, k) => [
      {
        id: id(`column-${k + 1}`),
        type: 'cylinder',
        pos: [102.8, F + 0.4, z],
        radius: 0.5,
        height: 8.6 - F,
        sides: 10,
        color: C.pale,
      },
      box(102.2, z - 0.6, 103.4, z + 0.6, F, F + 0.4, C.pale, { id: id(`column-${k + 1}-foot`) }),
    ]),
  ];

  // ------------------------------------------------------------ the vault level
  const below = roomWalls({
    rooms: Object.values(BELOW).map((r) => ({ r, yb: V, yt: 0 })),
    openings: [
      op('x', 152, 110, 1.6, V),
      op('x', 152, 117, 1.4, V, 2.2, {
        door: { color: C.bronze, name: 'Safe deposit room', key: DEPOSIT_KEY },
      }),
      op('z', 120, 150, 2, V, 2.3),
    ],
    inside: C.vault,
    outside: C.vault,
  }).map((n, k) => ({ id: id(`vault-wall-${k + 1}`), ...n }));
  const rooms = Object.values(BELOW).map((r) => out(r, -0.1));
  const vault = [
    ...below,
    // the floors out to the walls' middles, so two meet in the doorway between them
    ...Object.values(BELOW).map((r, k) =>
      box(...r, V - 0.4, V, C.vaultFloor, { id: id(`vault-floor-${k + 1}`) }),
    ),
    ...union(rooms, [PUBLIC, STAFF], V + 2.9, 0, C.vault).map((n, k) => ({
      id: id(`vault-ceiling-${k + 1}`),
      ...n,
    })),
    {
      id: id('public-stair'),
      type: 'stairs',
      pos: [(PUBLIC[0] + PUBLIC[2]) / 2, V, (PUBLIC[1] + PUBLIC[3]) / 2],
      size: [PUBLIC[3] - PUBLIC[1], RISE, PUBLIC[2] - PUBLIC[0]],
      yaw: 90,
      steps: 22,
      color: C.stair,
    },
    {
      id: id('staff-stair'),
      type: 'stairs',
      pos: [(STAFF[0] + STAFF[2]) / 2, V, (STAFF[1] + STAFF[3]) / 2],
      size: [STAFF[2] - STAFF[0], RISE, STAFF[3] - STAFF[1]],
      steps: 22,
      color: C.stair,
    },
  ];
  // solid from each stair's top to the wall past it: no pocket under the stair
  vault.push(
    box(PUBLIC[2], 142.1, 119.9, PUBLIC[3], V, V + 2.9, C.vault, { id: id('public-stair-end') }),
    box(STAFF[0], STAFF[3], 129.9, 163.9, V, V + 2.9, C.vault, { id: id('staff-stair-end') }),
  );
  const rails = [
    ...railing(
      id('rail-public-s'),
      [PUBLIC[0], PUBLIC[3] + 0.05],
      [PUBLIC[2], PUBLIC[3] + 0.05],
      F,
      C.brass,
    ),
    ...railing(
      id('rail-public-w'),
      [PUBLIC[0] - 0.05, 142.2],
      [PUBLIC[0] - 0.05, PUBLIC[3]],
      F,
      C.brass,
    ),
    ...railing(
      id('rail-staff-w'),
      [STAFF[0] - 0.05, STAFF[1]],
      [STAFF[0] - 0.05, STAFF[3]],
      F,
      C.brass,
    ),
    ...railing(
      id('rail-staff-n'),
      [STAFF[0], STAFF[1] - 0.05],
      [129.8, STAFF[1] - 0.05],
      F,
      C.brass,
    ),
  ];

  // the viewing room: booths where customers opened their boxes, until looters set up a drill
  // against the deposit room's wall
  const booths = [153.4, 156.2, 159, 161.8];
  vault.push(
    drawn(106.1, 152.1, 113.9, 161.9, V, V + 0.02, C.carpet, { id: id('viewing-carpet') }),
    ...booths.map((z, k) =>
      box(106.1, z - 0.06, 108.6, z + 0.06, V, V + 2.3, C.walnut, {
        id: id(`booth-side-${k + 1}`),
      }),
    ),
    ...booths.slice(0, 3).flatMap((z, k) => [
      box(108.48, z + 0.06, 108.6, z + 0.74, V, V + 2.3, C.walnut, { id: id(`booth-${k + 1}-l`) }),
      box(108.48, z + 2.06, 108.6, z + 2.74, V, V + 2.3, C.walnut, { id: id(`booth-${k + 1}-r`) }),
      drawn(108.46, z + 0.74, 108.62, z + 2.06, V + 2.2, V + 2.3, C.brass, {
        id: id(`booth-${k + 1}-rail`),
      }),
    ]),
    ...paint('VIEWING ROOM', {
      at: [110, V + 2.46, 151.9],
      out: [0, -1],
      cell: 0.07,
      color: C.brass,
    }).map((n, k) => ({ id: id(`viewing-sign-${k + 1}`), ...n })),
  );

  // ------------------------------------------------------------ furniture (no loot: CA-7)
  const furniture = [];
  const deep = [];
  let fn = 0;
  const put = (name, x, z, yaw = 0, y = F) =>
    (y === V ? deep : furniture).push(
      prefab(name, x, z, { id: id(`f${++fn}-${name}`), ...(yaw ? { yaw } : {}) }, y),
    );
  // the hall: the teller line, open at both ends, the queue and the writing desks before it
  for (const z of [152.6, 155.6, 158.6, 161.6]) put('teller-counter', 116, z, -90);
  put('writing-island', 110.2, 153, 90);
  put('writing-island', 110.2, 163.4, 90);
  for (const z of [156.4, 159.4]) put('velvet-rope', 113.2, z, 90);
  put('couch', 106.7, 166.2, 90);
  put('potted-plant', 107, 149);
  put('potted-plant', 119.2, 149.2);
  for (const [k, [x, z]] of [
    [109, 151],
    [109, 165.6],
    [118.4, 154.2],
    [118.4, 162.2],
  ].entries())
    mass.push(
      box(x - 0.4, z - 0.4, x + 0.4, z + 0.4, F, HALL_TOP, C.pale, { id: id(`pillar-${k + 1}`) }),
      drawn(x - 0.46, z - 0.46, x + 0.46, z + 0.46, F, F + 0.5, C.base, {
        id: id(`pillar-${k + 1}-foot`),
      }),
    );
  put('chandelier', 112.4, 158, 0, HALL_TOP);
  // offices
  put('metal-desk', 104.4, 144.4, 90);
  put('office-chair', 103.4, 144.4, 90);
  put('metal-desk', 104.8, 171.6);
  put('metal-desk', 110.4, 171.8);
  put('metal-shelving', 102.5, 173.4, 90);
  put('metal-shelving', 112.5, 172.8, 90);
  put('potted-plant', 119.2, 173.2);
  // the staff's side
  put('cash-bag-cage', 123.3, 146, 0);
  put('metal-shelving', 120.5, 144.4, 90);
  put('cash-bag-cage', 120.8, 160.4, 90);
  put('metal-shelving', 123.5, 172.6, 90);
  put('armored-van', 127.2, 148.6);
  put('cash-pallet', 129.2, 153.2, 90);
  put('cash-counting-table', 125.4, 156.6, 90);
  put('cash-shelf', 124.5, 159.2, 90);
  put('folding-table-set', 127.6, 166.6);
  put('vending-machine', 129.4, 165, -90);
  put('couch', 124.9, 172.6, 90);
  put('fridge-v2', 126.6, 173.2, 180);
  // below: the lobby's desk and gate, the booths
  put('reception-desk', 109.4, 148, 90, V);
  put('velvet-rope', 113.4, 148.4, 90, V);
  put('potted-plant', 106.8, 151.2, 0, V);
  put('metal-desk', 112.8, 160.6, 180, V);
  // the safe deposit room: boxes on its walls, a row down the middle
  put('deposit-boxes', 119.6, 155.2, -90, V);
  put('deposit-boxes', 119.6, 158.3, -90, V);
  put('deposit-boxes', 114.4, 156.4, 90, V);
  put('deposit-boxes', 114.4, 159.5, 90, V);
  put('deposit-boxes', 117, 161.6, 180, V);
  // the cash vault: its door hangs open, its stacks half carried off
  put('vault-door-frame', 120, 150, 90, V);
  put('vault-door-open', 120.75, 151.93, 105, V);
  for (const [x, z, yaw] of [
    [124, 151, 0],
    [125.4, 151.2, 6],
    [123.4, 155.8, 90],
    [123.4, 157.2, 84],
    [124.2, 161.6, 0],
  ])
    put('cash-pallet', x, z, yaw, V);
  put('cash-shelf', 120.5, 157, 90, V);
  put('cash-shelf', 120.5, 158.4, 90, V);
  put('cash-shelf', 126.4, 149, 0, V);
  put('cash-shelf', 127.8, 149, 0, V);
  put('cash-bag-cage', 125.4, 157.4, 20, V);
  put('cash-counting-table', 126, 162.6, 0, V);
  fn++; // a box bank taken out: its number stays its own
  for (const z of [154.8, 157.6, 160.4]) {
    put('desk', 106.52, z, 90, V);
    put('office-chair', 107.4, z, -90, V);
  }
  put('vault-drill', 113.9, 156.6, -90, V);
  put('cable-drum-small', 113, 153.8, 90, V);
  put('wood-pallet-boxes', 113.2, 158.8, 90, V);
  // added after the user's notes (new pieces go last: calder-loot names them by number).
  // The loans office: each officer at their desk facing the door, a client's chair across it
  put('office-chair', 104.8, 172.55, 180);
  put('office-chair', 110.4, 172.75, 180);
  put('wooden-chair', 104.8, 170.45);
  put('wooden-chair', 110.4, 170.65);
  put('potted-plant', 102.7, 168.7);
  put('notice-board', 111.96, 170.6, -90);

  // ------------------------------------------------------------ outside
  const look = [];
  const [x0, z0, x1, z1] = out(FOOT, 0.1);
  look.push(
    box(...out(FOOT, 0.7), ROOF, ROOF + 0.8, C.pale, { id: id('cornice') }),
    box(107, 146, 125, 170, ROOF + 0.8, ROOF + 3.4, C.granite, { id: id('attic') }),
    box(106.6, 145.6, 125.4, 170.4, ROOF + 3.4, ROOF + 3.9, C.pale, { id: id('attic-cap') }),
    ...[
      [6.4, 1.6],
      [5.4, 1.2],
      [3.8, 1],
      [1.2, 1.8],
    ].reduce(
      (acc, [radius, height], k) => {
        acc.nodes.push({
          id: id(`dome-${k + 1}`),
          type: 'cylinder',
          pos: [116, acc.y, 158],
          radius,
          height,
          sides: 16,
          color: C.copper,
        });
        acc.y += height;
        return acc;
      },
      { y: ROOF + 3.9, nodes: [] },
    ).nodes,
    // the pediment over the portico, stepped
    box(101.4, 151, 104.4, 165, ROOF + 0.8, ROOF + 1.5, C.pale, { id: id('pediment-1') }),
    box(101.4, 153.4, 104.4, 162.6, ROOF + 1.5, ROOF + 2.2, C.pale, { id: id('pediment-2') }),
    box(101.4, 156, 104.4, 160, ROOF + 2.2, ROOF + 2.9, C.pale, { id: id('pediment-3') }),
    ...paint('BANK', { at: [x0, 9.5, 158], out: [-1, 0], cell: 0.22, color: C.bronze }).map(
      (n, k) => ({ id: id(`sign-${k + 1}`), ...n }),
    ),
    drawn(105.8, 156.2, 105.9, 156.7, F, F + 3.3, C.bronze, { id: id('door-l') }),
    drawn(105.8, 159.3, 105.9, 159.8, F, F + 3.3, C.bronze, { id: id('door-r') }),
    drawn(105.8, 156.7, 105.9, 159.3, F + 3, F + 3.3, C.bronze, { id: id('door-head') }),
  );
  // tall blind windows between flat pilasters, up the other three sides and the ends
  const bay = (axis, c, t, dir) => {
    const face = (d0, d1) => (dir > 0 ? [c + d0, c + d1] : [c - d1, c - d0]);
    const put2 = (name, half, d0, d1, y0, y1, color, at = t) => {
      const [p, q] = face(d0, d1);
      const extra = { id: id(`bay-${axis}${Math.round(c)}-${Math.round(t)}-${name}`) };
      look.push(
        axis === 'x'
          ? drawn(at - half, p, at + half, q, y0, y1, color, extra)
          : drawn(p, at - half, q, at + half, y0, y1, color, extra),
      );
    };
    put2('sill', 1.2, 0, 0.14, 4.6, 4.8, C.pale);
    put2('pane', 0.9, 0, 0.1, 4.8, 9, C.dark);
    put2('bar', 0.9, 0.1, 0.18, 6.8, 6.95, C.bronze);
    put2('head', 1.2, 0, 0.14, 9, 9.3, C.pale);
  };
  for (const x of [105, 110.5, 116, 121.5, 127]) {
    bay('x', z0, x, -1);
    bay('x', z1, x, 1);
  }
  for (const z of [146, 152, 158, 164, 170]) bay('z', x1, z, 1);
  for (const z of [146.5, 169.5]) bay('z', x0, z, -1);

  return group('bank', [
    group('bank-ground', [...walls, ...trims, ...mass, ...rails, ...furniture]),
    group('bank-vault', [...vault, ...deep]),
    group('bank-outside', look),
  ]);
}
