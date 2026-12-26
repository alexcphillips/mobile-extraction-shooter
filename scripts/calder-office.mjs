// Calder's office building (CA-4), built for scripts/gen-calder.mjs: two offset glass slabs
// on a dark base (docs/features/maps/calder.md → Office building). Floors 1 and 3 are
// enterable. Floor 2 is a sealed mass between them: the elevators are out of order, so the
// only way up is two emergency stairs, which pass floor 2's blocked doors. The bridge from
// the garage's deck 2 runs through the mass into the west stair's landing.
//
// Its rooms, ways through, windows and every piece of furniture are read from the plan the
// user approved (scripts/calder-office-plan.mjs): change the plan, not this. The ground is one
// lobby hall round the elevator core with the cafe, the print shop, the mail room, the dock and
// security off it; floor 3 is Voltex north and east and the law firm down the west, a passage
// each side of the core joined only through Voltex's sales floor. What the plan closes off is
// walled all round with no way in.
// Map meters. The ground floor stands on the block slab.
import { VOLTEX_KEY } from './calder-loot.mjs';
import { FLOORS, FOOT } from './calder-office-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';
import { BRIDGE, DECK } from './calder-garage.mjs';

const C = {
  base: '#5a6066',
  trim: '#43484d',
  inside: '#cfd2d0',
  floor: '#8f949a',
  carpet: '#5f6f7c',
  concrete: '#8d8f8c',
  dark: '#2b3138',
  glass: '#c2cdc8',
  slab: '#6f8ea0',
  slabLow: '#62808f',
  line: '#43596a',
  mullion: '#a9bec9',
  steel: '#8f959a',
  voltex: '#3fa0e0',
  walnut: '#4f3728',
  rug: '#5f2f2c',
  yellow: '#d9b43a',
};

const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const SLAB_T = 0.3;
/** The stairwells' inside corners: 5.8 × 7.8 m, landings at the north. */
const WELL = { w: 5.8, d: 7.8, landing: 2.5, run: 2.9, lane: 2.7 };
const WEST = [145.1, 214.1];
const EAST = [171.1, 220.1];
const wellRect = ([x, z]) => [x, z, x + WELL.w, z + WELL.d];

/** `street`: the block slab's top. */
export function office(street) {
  const F = street;
  const CEIL = F + DECK - SLAB_T;
  const U2 = F + DECK;
  const U3 = F + 2 * DECK;
  const TOP = U3 + 3.4;
  const BASE = TOP + 0.35;
  const id = (s) => `office-${s}`;

  // ------------------------------------------------------------ walls
  const LEVEL = [F, U3];
  const HEAD = [CEIL, TOP];
  const op = (axis, c, at, w, y = F, h = 2.4, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at, y = F, w = 1.4) =>
    op(axis, c, at, w, y, 2.2, { door: { color: '#59666e' } });
  const win = (axis, c, at, w) => op(axis, c, at, w, F + 1.2, 1.6, { glass: C.glass });
  // the third floor's windows: slots too narrow to climb through, either way
  const slot = (axis, c, at) => op(axis, c, at, 0.6, U3 + 0.9, 1.7, { glass: C.glass });
  /** Every space the plan draws, the closed-off ones too; a room of several parts is each part. */
  const planned = FLOORS.flatMap((f, i) =>
    f.rooms.flatMap((r) =>
      (r.parts ?? [r.rect]).map((rect) => ({ kind: r.kind, r: rect, yb: LEVEL[i], yt: HEAD[i] })),
    ),
  );
  const spaces = planned.map(({ r, yb, yt }) => ({ r, yb, yt }));
  const openSpaces = planned.filter((q) => q.kind !== 'sealed').map(({ r, yb, yt }) => ({ r, yb, yt }));
  /** Halls run into each other, and a room's parts are one room: no wall where two meet. */
  const joins = FLOORS.flatMap((f, i) => {
    const found = [];
    const sets = [
      f.rooms.filter((r) => r.kind === 'hall').map((r) => r.rect),
      ...f.rooms.filter((r) => r.parts).map((r) => r.parts),
    ];
    const tall = HEAD[i] - LEVEL[i];
    for (const set of sets)
      for (const m of set)
        for (const n of set) {
          const [x0, x1] = [Math.max(m[0], n[0]), Math.min(m[2], n[2])];
          const [z0, z1] = [Math.max(m[1], n[1]), Math.min(m[3], n[3])];
          if (m[3] === n[1] && x1 - x0 > 0.5)
            found.push(op('x', m[3], (x0 + x1) / 2, x1 - x0 - 0.2, LEVEL[i], tall));
          if (m[2] === n[0] && z1 - z0 > 0.5)
            found.push(op('z', m[2], (z0 + z1) / 2, z1 - z0 - 0.2, LEVEL[i], tall));
        }
    return found;
  });
  const openings = [
    ...joins,
    ...FLOORS.flatMap((f, i) => {
      const y = LEVEL[i];
      const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
      return [
        ...f.doors.map((d) => {
          const [c, at] = line(d);
          if (d.style === 'door') return door(d.axis, c, at, y, d.w);
          if (d.style === 'locked')
            return op(d.axis, c, at, d.w, y, 2.2, {
              door: { color: '#3f7fc4', name: 'Voltex server room', key: VOLTEX_KEY },
            });
          return op(d.axis, c, at, d.w, y, d.h ?? 2.4);
        }),
        ...f.windows.map((w) => {
          const [c, at] = line(w);
          return i ? slot(w.axis, c, at) : win(w.axis, c, at, w.w);
        }),
      ];
    }),
  ];
  const walls = roomWalls({ rooms: spaces, openings, inside: C.inside, outside: C.base }).map(
    (n, k) => ({ id: id(`wall-${k + 1}`), ...n }),
  );
  const trims = wallTrims({ walls, spaces: openSpaces, ground: F, id: id('trim'), trim: C.trim });

  // ------------------------------------------------------------ floors, the sealed floor 2
  const wells = [wellRect(WEST), wellRect(EAST)];
  // the bridge's way through floor 2 to the west stair's landing
  const passage = [139.9, BRIDGE.z0, WEST[0], BRIDGE.z1];
  const mass = (name, holes, y0, y1) =>
    union([out(FOOT, 0.1)], holes, y0, y1, C.concrete).map((n, k) => ({
      id: id(`floor-2-${name}-${k + 1}`),
      ...n,
    }));
  const floors = [
    drawn(...out(FOOT, 0.1), F, F + 0.04, C.floor, { id: id('floor') }),
    ...mass('a', wells, CEIL, U2),
    ...mass('b', [...wells, passage], U2, U2 + 2.6),
    ...mass('c', wells, U2 + 2.6, U3),
    // out under the stairwells' walls: level with their faces its edge tears
    ...union(
      [out(FOOT, -0.1)],
      wells.map((w) => out(w, 0.05)),
      U3,
      U3 + 0.02,
      C.carpet,
      { collide: false },
    ).map((n, k) => ({
      id: id(`carpet-${k + 1}`),
      ...n,
    })),
    box(...out(FOOT, 0.1), TOP, BASE, C.trim, { id: id('ceiling') }),
  ];

  // ------------------------------------------------------------ the emergency stairs
  const stairs = [];
  const well = (name, [x0, z0]) => {
    const sid = (s) => id(`${name}-${s}`);
    const x1 = x0 + WELL.w;
    const za = z0 + WELL.landing;
    const zb = za + WELL.run;
    const z1 = z0 + WELL.d;
    const flight = (k, x, y, yaw, under) =>
      stairs.push({
        id: sid(`flight-${k}`),
        type: 'stairs',
        pos: [x, y, (za + zb) / 2],
        size: [WELL.lane, DECK / 2, WELL.run],
        ...(yaw ? { yaw } : {}),
        ...(under ? { thickness: 0.22 } : {}),
        steps: 10,
        color: C.steel,
      });
    for (const k of [0, 1]) {
      const y = F + k * DECK;
      const mid = y + DECK / 2;
      // up the east side to the middle landing, back up the west to the next floor's
      flight(k * 2 + 1, x1 - WELL.lane / 2, y, 0, k > 0);
      stairs.push(
        box(x0, zb, x1, z1, k ? mid - 0.22 : F, mid, C.concrete, { id: sid(`mid-${k + 1}`) }),
      );
      if (k)
        // the flight's foot runs on under its first step: no slit between it and the landing
        stairs.push(
          box(x1 - WELL.lane, za, x1, za + 0.34, y - SLAB_T, y, C.steel, { id: sid('foot-3') }),
        );
      flight(k * 2 + 2, x0 + WELL.lane / 2, mid, 180, true);
      stairs.push(
        box(x0, z0, x1, za, y + DECK - SLAB_T, y + DECK, C.concrete, { id: sid(`top-${k + 1}`) }),
      );
    }
    stairs.push(
      box(x0 + WELL.lane, za, x1 - WELL.lane, zb, F, U3, C.concrete, { id: sid('spine') }),
    );
    // on up past the third floor, the way barricaded with the floor's furniture: the flight's
    // whole space is shut to movement, and the spine runs to the ceiling beside it
    const mid = U3 + DECK / 2;
    flight(5, x1 - WELL.lane / 2, U3, 0, true);
    stairs.push(
      box(x0, zb, x1, z1, mid - 0.22, mid, C.concrete, { id: sid('mid-3') }),
      box(x0 + WELL.lane, za, x1 - WELL.lane, zb, U3, TOP, C.concrete, { id: sid('spine-3') }),
      {
        id: sid('flight-6'),
        type: 'stairs',
        pos: [x0 + WELL.lane / 2, mid, zb - 1.3],
        size: [WELL.lane, TOP - mid, 2.6],
        yaw: 180,
        thickness: 0.22,
        steps: 9,
        color: C.steel,
      },
      prefab('stair-barricade', x1 - WELL.lane / 2, za - 0.55, { id: sid('barricade') }, U3),
      box(x1 - WELL.lane, za - 0.25, x1, za + 0.2, U3, TOP, C.steel, {
        id: sid('barricade-stop'),
        invisible: true,
      }),
    );
  };
  well('west-stair', WEST);
  well('east-stair', EAST);
  // floor 2's doors: chained on the west stair, chained and blocked on the east
  stairs.push(
    prefab('chained-fire-door', 150.85, 215.35, { id: id('floor-2-door-w'), yaw: -90 }, U2),
    prefab('chained-fire-door', 171.15, 221.35, { id: id('floor-2-door-e'), yaw: 90 }, U2),
    prefab('metal-shelving', 171.6, 221.35, { id: id('floor-2-block'), yaw: 90 }, U2),
  );
  for (const [k, x, z, text, y, o] of [
    [1, 150.89, 217.2, '2', U2, [-1, 0]],
    [2, 171.11, 219.95 + 3, '2', U2, [1, 0]],
    [3, 150.89, 217.2, '3', U3, [-1, 0]],
    [4, 171.11, 223, '3', U3, [1, 0]],
  ])
    stairs.push(
      ...paint(text, { at: [x, y + 1.5, z], out: o, cell: 0.14, color: C.yellow }).map((n, j) => ({
        id: id(`floor-number-${k}-${j + 1}`),
        ...n,
      })),
    );
  // the elevators, out of order: steel doors on the core, tape across
  for (const [f, y] of [
    [1, F],
    [3, U3],
  ])
    for (const [k, x] of [157.6, 161, 164.4].entries())
      stairs.push(
        drawn(x - 0.85, 207.84, x + 0.85, 207.9, y, y + 2.4, C.trim, { id: id(`lift-${f}-${k}`) }),
        drawn(x - 0.7, 207.8, x - 0.02, 207.84, y, y + 2.25, C.steel, {
          id: id(`lift-${f}-${k}-l`),
        }),
        drawn(x + 0.02, 207.8, x + 0.7, 207.84, y, y + 2.25, C.steel, {
          id: id(`lift-${f}-${k}-r`),
        }),
        drawn(x - 0.9, 207.77, x + 0.9, 207.8, y + 1.05, y + 1.2, C.yellow, {
          id: id(`lift-${f}-${k}-tape`),
        }),
      );
  // Voltex's name inside its own wing only, on the wall behind its reception, facing the
  // lifts (the building is general offices: calder.md → Decisions)
  const [sx0, sz0, sx1, sz1] = FLOORS[1].rooms.flatMap((r) => r.things).find((t) => t.sign).rect;
  stairs.push(
    box(sx0, sz0, sx1, sz1, U3, U3 + 3, C.base, { id: id('voltex-wall') }),
    ...paint('VOLTEX', {
      at: [(sx0 + sx1) / 2, U3 + 2.3, sz1],
      out: [0, 1],
      cell: 0.12,
      color: C.voltex,
    }).map((n, k) => ({ id: id(`sign-${k + 1}`), ...n })),
  );

  // ------------------------------------------------------------ furniture (no loot: CA-7)
  // every piece the plan draws, named by its room: office-<room>-<prefab>-<n>
  const furniture = [];
  const count = new Map();
  const put = (room, name, x, z, yaw = 0, y = F) => {
    const k = `${room}-${name}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    furniture.push(
      prefab(name, x, z, { id: id(`${k}-${count.get(k)}`), ...(yaw ? { yaw } : {}) }, y),
    );
  };
  FLOORS.forEach((f, i) => {
    for (const r of f.rooms)
      for (const t of r.things)
        if (t.prefab) put(r.key, t.prefab, t.at[0], t.at[1], t.yaw, LEVEL[i]);
  });
  // what hangs on the walls (not on the plan: nothing to walk round): the guards' screens over
  // their desk, the rear lobby's notice board, the boardroom's screen, the server room's keypad
  put('security', 'cctv-wall', 175.32, 212.14, 0, F + 0.2);
  put('rear', 'notice-board', 157.2, 222.1, 0, F);
  put('board', 'scan-display-wall', 175.6, 208.14, 0, U3 + 1.2);
  put('sales', 'door-keypad', 172.9, 203.1, -90, U3 + 1.3);
  // the partner's office: walnut panels, a rug, and sometimes a painting worth taking
  furniture.push(
    ...[
      [140.1, 222.1, 150.9, 222.13],
      [140.1, 227.87, 150.9, 227.9],
      [140.1, 222.13, 140.13, 227.87],
      [150.87, 222.13, 150.9, 224.1],
      [150.87, 225.9, 150.9, 227.87],
    ].map((r, k) => drawn(...r, U3 + 0.02, U3 + 0.85, C.walnut, { id: id(`panel-${k + 1}`) })),
    drawn(146.6, 222.4, 149.8, 224.8, U3 + 0.02, U3 + 0.04, C.rug, { id: id('partner-rug') }),
    {
      type: 'lootSpawn',
      id: id('partner-painting'),
      pos: [140.195, U3 + 0.02, 223.4],
      yaw: 90,
      lootTable: 'house-paintings',
      chance: 0.2,
    },
  );

  const look = [];
  const [x0, z0, x1, z1] = out(FOOT, 0.1);
  // floor 2's dark windows, round the base
  const y0 = U2 + 0.7;
  const y1 = U2 + 2.5;
  look.push(
    drawn(x0 + 0.6, z0 - 0.04, x1 - 0.6, z0, y0, y1, C.dark, { id: id('band-n') }),
    drawn(x0 + 0.6, z1, x1 - 0.6, z1 + 0.04, y0, y1, C.dark, { id: id('band-s') }),
    drawn(x1, z0 + 0.6, x1 + 0.04, z1 - 0.6, y0, y1, C.dark, { id: id('band-e') }),
    drawn(x0 - 0.04, z0 + 0.6, x0, BRIDGE.z0 - 0.6, y0, y1, C.dark, { id: id('band-w1') }),
    drawn(x0 - 0.04, BRIDGE.z1 + 0.6, x0, z1 - 0.6, y0, y1, C.dark, { id: id('band-w2') }),
  );
  for (let x = 144; x < 180; x += 4)
    for (const [side, z] of [
      ['n', z0 - 0.06],
      ['s', z1],
    ])
      look.push(
        drawn(x - 0.1, z, x + 0.1, z + 0.06, y0, y1, C.base, { id: id(`band-${side}-${x}`) }),
      );
  look.push(
    // a canopy over each lobby's doors
    box(157.5, z0 - 2.6, 164.5, z0, 3.1, 3.4, C.trim, { id: id('canopy-n') }),
    box(158.5, z1, 163.5, z1 + 1.8, 3.1, 3.4, C.trim, { id: id('canopy-s') }),
  );
  // the two slabs: a line at every floor, mullions up each face
  const tower = (name, [a0, b0, a1, b1], bottom, top, color) => {
    look.push(box(a0, b0, a1, b1, bottom, top, color, { id: id(name) }));
    let n = 0;
    for (let y = bottom + 3.8; y < top - 1; y += 3.8)
      look.push(
        drawn(a0 - 0.05, b0 - 0.05, a1 + 0.05, b1 + 0.05, y, y + 0.5, C.line, {
          id: id(`${name}-floor-${++n}`),
        }),
      );
    n = 0;
    for (let x = a0 + 2; x < a1; x += 3)
      for (const z of [b0 - 0.1, b1])
        look.push(
          drawn(x, z, x + 0.18, z + 0.1, bottom, top, C.mullion, { id: id(`${name}-m${++n}`) }),
        );
    for (let z = b0 + 2; z < b1; z += 3)
      for (const x of [a0 - 0.1, a1])
        look.push(
          drawn(x, z, x + 0.1, z + 0.18, bottom, top, C.mullion, { id: id(`${name}-m${++n}`) }),
        );
    look.push(
      box(a0 - 0.2, b0 - 0.2, a1 + 0.2, b1 + 0.2, top, top + 0.8, C.trim, {
        id: id(`${name}-cap`),
      }),
    );
  };
  tower('tower-a', [144, 198, 165.8, 225], BASE, 90, C.slab);
  tower('tower-b', [166.2, 200, 178, 222], BASE, 70, C.slabLow);
  look.push(
    // the joint between them, a dark seam
    box(165.8, 201, 166.2, 221, BASE, 69, C.dark, { id: id('seam') }),
    box(149, 203, 161, 219, 90.8, 94.5, C.base, { id: id('plant') }),
    prefab('ac-condenser', 171, 208, { id: id('ac-1') }, 70.8),
    prefab('ac-condenser', 173, 214, { id: id('ac-2') }, 70.8),
  );

  return group('office', [
    group('office-structure', [...walls, ...trims, ...floors, ...stairs]),
    group('office-furniture', furniture),
    group('office-outside', look),
  ]);
}
