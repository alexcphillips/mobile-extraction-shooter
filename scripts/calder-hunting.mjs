// Calder's hunting store (CA-10), built for scripts/gen-calder.mjs: two storeys, a pretty
// open sales floor (the user's call) with a mezzanine of clothing down its west side, the
// stockroom, restroom and service desk behind, the gunsmith's workshop and the office
// upstairs. Two ways up: the open stair off the sales floor and the stockroom's back stair.
// Three ways in: the front on Delmar Street, the delivery roller on the west sidewalk and the
// side door into the gap. The south wall, toward the south-west spawn, has no door or window.
// The rooms, the ways through, the windows and every piece are the plan's
// (scripts/calder-hunting-plan.mjs): change the plan, not this builder. What the plan closes
// off is solid. The gun racks are empty: the army took the guns, though the loot pass can
// leave one it missed. No loot here (scripts/calder-loot.mjs). Map meters.
import { BACK, FEATURE, FOOT, HUNTING } from './calder-hunting-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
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

export { FOOT };
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
/** The open stair off the sales floor (climbing west) and the stockroom's (climbing south). */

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
  // the plan's rooms: the sales floor is two storeys, and the mezzanine, landing and walk are
  // its upper level, so none of them is a room of its own here
  const [GROUND, UPSTAIRS] = HUNTING.floors;
  const open = (f, keys) =>
    f.rooms.filter((r) => r.kind !== 'sealed' && !keys.includes(r.key)).map((r) => r.rect);
  const SALES = GROUND.rooms.find((r) => r.key === 'sales').rect;
  const spaces = [
    ...open(GROUND, ['sales']).map((r) => ({ r, yb: F, yt: CEIL })),
    ...open(UPSTAIRS, ['mezzanine', 'landing', 'walk', 'feature']).map((r) => ({ r, yb: U, yt: TOP })),
    { r: SALES, yb: F, yt: TOP },
  ];
  const cw = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
  const through = (d, y) => {
    const [c, at] = cw(d);
    if (d.style === 'door' || (d.style === 'outside' && d.w < 3)) return door(d.axis, c, at, y, d.w);
    if (d.style === 'outside') return op(d.axis, c, at, d.w, y, d.axis === 'z' ? 3 : 2.6);
    return op(d.axis, c, at, d.w, y, d.w >= 4 ? 2.9 : d.w >= 2.4 ? 2.6 : 2.4);
  };
  const walls = roomWalls({
    rooms: spaces,
    openings: [
      ...GROUND.doors.map((d) => through(d, F)),
      ...UPSTAIRS.doors.map((d) => through(d, U)),
      // the front's two shop windows stand taller than the side ones
      ...GROUND.windows.map((w) =>
        w.axis === 'x' ? win('x', w.z, w.x, w.w, F + 0.4, 2.6) : win('z', w.x, w.z, w.w),
      ),
    ],
    inside: C.inside,
    outside: C.timber,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  // what the plan closes off is solid, out to the building's face
  const edge = (v, lo, hi, side) => (v === lo ? v - 0.1 : v === hi ? v + 0.1 : v + side * 0.1);
  const sealed = [
    [GROUND, F, CEIL],
    [UPSTAIRS, U, TOP],
  ].flatMap(([f, yb, yt], level) =>
    f.rooms
      .filter((r) => r.kind === 'sealed' && r.name)
      .map(({ rect: [x0, z0, x1, z1] }, i) =>
        box(
          edge(x0, FOOT[0], FOOT[2], 1),
          edge(z0, FOOT[1], FOOT[3], 1),
          edge(x1, FOOT[0], FOOT[2], -1),
          edge(z1, FOOT[1], FOOT[3], -1),
          yb,
          yt,
          C.timber,
          { id: id(`sealed-${level + 1}-${i + 1}`) },
        ),
      ),
  );
  // blind windows where the floor behind is closed off, so the walls keep their rhythm
  const blind = (k, axis, c, at, w, y, h) => {
    const o = c === FOOT[0] || c === FOOT[1] ? -1 : 1;
    const [f0, f1] = [c + o * 0.1, c + o * 0.14].sort((a, b) => a - b);
    const r = axis === 'z' ? [f0, at - w / 2, f1, at + w / 2] : [at - w / 2, f0, at + w / 2, f1];
    const [b0, b1] = [c + o * 0.1, c + o * 0.2].sort((p, q) => p - q);
    const bar = axis === 'z' ? [b0, at - w / 2 - 0.15, b1, at + w / 2 + 0.15] : [at - w / 2 - 0.15, b0, at + w / 2 + 0.15, b1];
    return [
      drawn(...r, y, y + h, C.glass, { id: id(`blind-${k}`) }),
      drawn(...bar, y - 0.12, y, C.green, { id: id(`blind-${k}-sill`) }),
      drawn(...bar, y + h, y + h + 0.12, C.green, { id: id(`blind-${k}-head`) }),
    ];
  };
  const blinds = [
    ...blind('w-up', 'z', 23, 303.5, 1.6, U + 1, 1.3),
    ...blind('e-up-1', 'z', 48, 303.5, 1.6, U + 1, 1.3),
    ...blind('e-up-2', 'z', 48, 311.5, 1.6, U + 1, 1.3),
    ...blind('e-ground', 'z', 48, 315, 1.2, F + 0.9, 1.6),
  ];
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
    ...railing(id('rail-well-w'), [BACK[0] - WELL_LIP, BACK[1]], [BACK[0] - WELL_LIP, BACK[3]], U, C.steel),
  ];

  // ------------------------------------------------------------ furniture (no loot: calder-loot)
  // every piece is the plan's, named hunting-<room>-<prefab>-<n>
  const furniture = [];
  const count = new Map();
  for (const [f, y] of [
    [GROUND, F],
    [UPSTAIRS, U],
  ])
    for (const r of f.rooms)
      for (const t of r.things.filter((q) => q.prefab)) {
        const k = `${r.key}-${t.prefab}`;
        count.set(k, (count.get(k) ?? 0) + 1);
        furniture.push(
          prefab(
            t.prefab,
            t.at[0],
            t.at[1],
            { id: id(`${k}-${count.get(k)}`), ...(t.yaw ? { yaw: t.yaw } : {}) },
            y,
          ),
        );
      }
  // what hangs on a wall is placed by its back, so it stays here
  const hang = (name, n, x, z, yaw, y) =>
    furniture.push(prefab(name, x, z, { id: id(`${name}-${n}`), ...(yaw ? { yaw } : {}) }, y));
  hang('gun-rack-empty', 1, 47.9, 286.5, -90, F);
  hang('gun-rack-empty', 2, 47.9, 290.6, -90, F);
  hang('deer-mount', 1, 47.9, 288.55, -90, F + 0.8);
  hang('bow-rack', 1, 47.9, 297.5, -90, F);
  hang('deer-mount', 2, 26.5, 276.1, 0, U);
  hang('notice-board', 1, 42.35, 305.88, 180, U);

  return group('hunting', [
    group('hunting-inside', [...walls, ...sealed, ...trims, ...floors, ...stairs, ...rails]),
    group('hunting-furniture', furniture),
    group('hunting-outside', [...huntingOutside(F, ROOF), ...blinds]),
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
