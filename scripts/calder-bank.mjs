// Calder's bank (CA-5), built for scripts/gen-calder.mjs: low classical granite among the
// towers (docs/features/maps/calder.md → Bank). A portico on West Avenue, a two-storey
// banking hall with a teller line across it, offices round it, the staff's side toward the
// plaza with the armored-truck bay. The vault is downstairs, reached by the public stair and
// the staff one, so it's never a dead end; the safe deposit room off it is the key room.
//
// The vault level stands in terrain holes: its walls run up to the
// street, its ceilings fill between them, and the block slab above is open only over the two
// stairs (`bankOpenings`). Its rooms are on the terrain's 2 m cells. Map meters.
//
// The rooms, the ways through and every piece are the plan's (scripts/calder-bank-plan.mjs):
// change the plan, not this builder. What the plan closes off is solid on the street floor
// and never dug on the vault level.
import { BANK, FOOT, PUBLIC, STAFF } from './calder-bank-plan.mjs';
import { DEPOSIT_KEY } from './calder-loot.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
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

const [GROUND, VAULT] = BANK.floors;
const open = (f) => f.rooms.filter((r) => r.kind !== 'sealed');
const HALL = GROUND.rooms.find((r) => r.key === 'hall').rect;
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
/** The vault floor, below the block slab's top. */
export const RISE = 4;
/** The vault level's rooms: the terrain is dug out under these only. */
const BELOW = Object.fromEntries(open(VAULT).map((r) => [r.key, r.rect]));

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
  // the portico is outside, the hall two storeys: the rest are the plan's rooms
  const G = Object.fromEntries(
    open(GROUND)
      .filter((r) => r.key !== 'hall' && r.key !== 'portico')
      .map((r) => [r.key, r.rect]),
  );
  const spaces = [
    ...Object.values(G).map((r) => ({ r, yb: F, yt: CEIL })),
    { r: HALL, yb: F, yt: HALL_TOP },
  ];
  const walls = roomWalls({
    rooms: spaces,
    openings: [
      // the plan's ways through: the portico's doors and the truck bay's shutter stand taller,
      // and the way in on the avenue's wall is the accounts office's low window
      ...GROUND.doors
        .filter((d) => !(d.x === FOOT[0] && d.w > 10)) // the portico's open side has no wall
        .map((d) => {
          const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
          if (d.x === FOOT[0]) return win(d.axis, c, at, d.w, F + 0.9, 1.7);
          if (d.style === 'door') return door(d.axis, c, at);
          const h = d.style === 'outside' && d.w > 2 ? (d.w > 4 ? 3.1 : 3) : d.w >= 5 ? 2.9 : 2.4;
          return op(d.axis, c, at, d.w, F, h);
        }),
      ...GROUND.windows.map((w) =>
        w.axis === 'x' ? win('x', w.z, w.x, w.w) : win('z', w.x, w.z, w.w),
      ),
      // the hall's high windows over the portico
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
    // and its faces on the street carry the walls' base course
    ...GROUND.rooms
      .filter((r) => r.kind === 'sealed' && r.name)
      .flatMap((r, i) => {
        const [x0, z0, x1, z1] = r.rect;
        const [a, b, c, d] = out(FOOT, 0.1);
        const base = (k, rect) => drawn(...rect, F, F + 0.7, C.base, { id: id(`sealed-${i + 1}-base-${k}`) });
        return [
          x0 === FOOT[0] && base('w', [a - 0.08, z0, a, z1 + 0.18]),
          x1 === FOOT[2] && base('e', [c, z0, c + 0.08, z1 + 0.18]),
          z0 === FOOT[1] && base('n', [x0, b - 0.08, x1, b]),
          z1 === FOOT[3] && base('s', [x0 - 0.1, d, x1 - 0.1, d + 0.08]),
        ].filter(Boolean);
      }),
    // what the plan closes off on the street floor is solid, out to the building's face
    ...GROUND.rooms
      .filter((r) => r.kind === 'sealed' && r.name)
      .flatMap((r, i) =>
        union([[r.rect[0] - 0.1, r.rect[1] - 0.1, r.rect[2] - 0.1, r.rect[3] + 0.1]], [out(HALL, 0.1)], F, CEIL, C.granite).map(
          (n, k) => ({ id: id(`sealed-${i + 1}-${k + 1}`), ...n }),
        ),
      ),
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
    openings: VAULT.doors.map((d) => {
      const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
      return d.style === 'locked'
        ? op(d.axis, c, at, d.w, V, 2.2, {
            door: { color: C.bronze, name: 'Safe deposit room', key: DEPOSIT_KEY },
          })
        : op(d.axis, c, at, d.w, V, 2.3);
    }),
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
      [PUBLIC[0], PUBLIC[3] + WELL_LIP],
      [PUBLIC[2], PUBLIC[3] + WELL_LIP],
      F,
      C.brass,
    ),
    ...railing(
      id('rail-public-w'),
      [PUBLIC[0] - WELL_LIP, 142.2],
      [PUBLIC[0] - WELL_LIP, PUBLIC[3]],
      F,
      C.brass,
    ),
    ...railing(
      id('rail-staff-w'),
      [STAFF[0] - WELL_LIP, STAFF[1]],
      [STAFF[0] - WELL_LIP, STAFF[3]],
      F,
      C.brass,
    ),
    ...railing(
      id('rail-staff-n'),
      [STAFF[0], STAFF[1] - WELL_LIP],
      [129.8, STAFF[1] - WELL_LIP],
      F,
      C.brass,
    ),
  ];

  // the viewing room: booths where customers opened their boxes, until looters set up a drill
  // against the deposit room's wall
  // the viewing booths in the lobby: the plan's screens, on their carpet under the sign
  const lobby = VAULT.rooms.find((r) => r.key === 'lobby');
  const screens = lobby.things.filter((t) => !t.prefab && !t.name);
  vault.push(
    drawn(106.1, screens[0].rect[1], screens.at(-1).rect[2], 151.9, V, V + 0.02, C.carpet, {
      id: id('viewing-carpet'),
    }),
    ...screens.map((t, k) => box(...t.rect, V, V + 2.3, C.walnut, { id: id(`booth-side-${k + 1}`) })),
    ...paint('VIEWING ROOM', {
      at: [109.3, V + 2.46, 151.9],
      out: [0, -1],
      cell: 0.07,
      color: C.brass,
    }).map((n, k) => ({ id: id(`viewing-sign-${k + 1}`), ...n })),
  );

  // every piece is the plan's, named bank-<room>-<prefab>-<n>
  const furniture = [];
  const deep = [];
  const count = new Map();
  for (const [f, y, list] of [
    [GROUND, F, furniture],
    [VAULT, V, deep],
  ])
    for (const r of f.rooms)
      for (const t of r.things.filter((q) => q.prefab)) {
        const k = `${r.key}-${t.prefab}`;
        count.set(k, (count.get(k) ?? 0) + 1);
        list.push(
          prefab(
            t.prefab,
            t.at[0],
            t.at[1],
            { id: id(`${k}-${count.get(k)}`), ...(t.yaw ? { yaw: t.yaw } : {}) },
            y,
          ),
        );
      }
  // the hall's pillars, where the plan stands them
  const hall = GROUND.rooms.find((r) => r.key === 'hall');
  for (const [k, t] of hall.things.filter((q) => !q.prefab && !q.name).entries()) {
    const [x0, z0, x1, z1] = t.rect;
    mass.push(
      box(x0, z0, x1, z1, F, HALL_TOP, C.pale, { id: id(`pillar-${k + 1}`) }),
      drawn(x0 - 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06, F, F + 0.5, C.base, {
        id: id(`pillar-${k + 1}-foot`),
      }),
    );
  }
  furniture.push(prefab('chandelier', 112.4, 158, { id: id('hall-chandelier') }, HALL_TOP));
  deep.push(
    prefab('vault-door-frame', 120, 150, { id: id('vault-door-frame'), yaw: 90 }, V),
    prefab('vault-door-open', 120.75, 151.93, { id: id('vault-door-open'), yaw: 105 }, V),
  );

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
