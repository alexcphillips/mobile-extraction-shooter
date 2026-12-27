// Calder's city museum (CA-10, cut down in CA-15), built for scripts/gen-calder.mjs from the
// plan the user approved (scripts/calder-museum-plan.mjs: its rooms, ways through, windows and
// every piece of furniture are read from there): three floors round an atrium open to a
// skylight, one block in from the south-east corner (the user's call). Ground: the city
// history hall, the entrance hall, the atrium with the founders' statue, the shop and the
// loading dock. Floor 2: one gallery down the west walk and the collection store. Floor 3:
// the director's room with the archive in it; south of it is floor 2's roof, out of reach.
// The rest of each floor is closed off (the user's call: far too much floor): walled all
// round with no way in and no window.
//
// Two ways up inside (the atrium's open stairs, the dock's back stair to floor 2) and one
// outside (the fire escape in the gap to the east, to floors 2 and 3). Upper windows sit high:
// you fight for a room, not from it. No loot here (scripts/calder-loot.mjs). Map meters.
import { ATRIUM, BACK, FLOORS, FOOT, LANDING, UP1, UP2, VOID } from './calder-museum-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const C = {
  stone: '#c9c2b0',
  pale: '#dcd6c8',
  base: '#8a8478',
  inside: '#e7e2d6',
  gallery: '#d8d0c0',
  floor: '#a89f90',
  parquet: '#8a6c4c',
  slab: '#b8b1a3',
  trim: '#6b5a44',
  dark: '#3a3d40',
  glass: '#c2cdc8',
  stair: '#a39c8e',
  rail: '#4a4d50',
  banner: '#7a2e2a',
  letter: '#4a3e2c',
};

export { FOOT };
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
/** The fire escape outside the east wall: two flights side by side and their landings. */
const ESC1 = [313.4, 229, 314.6, 241];
const ESC2 = [312.2, 229, 313.4, 241];
const ESC_L2 = [312.1, 241, 314.6, 243.4];
const ESC_L3 = [312.1, 226.6, 313.4, 229];

/** Throws if two openings on one wall line overlap along it, at any height (rooms.mjs can't). */
function checkLines(openings) {
  const lines = new Map();
  for (const o of openings) {
    const k = `${o.axis}${o.c}`;
    if (!lines.has(k)) lines.set(k, []);
    lines.get(k).push([o.at - o.w / 2, o.at + o.w / 2, o.y]);
  }
  for (const [k, list] of lines) {
    list.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < list.length; i++)
      if (list[i][0] < list[i - 1][1] + 0.1)
        throw new Error(
          `museum: openings overlap on line ${k} at ${list[i - 1][0]}..${list[i][1]}`,
        );
  }
}

/**
 * Floor 3's south walls meet the atrium's full-height wall end to end on one line, and their
 * ends lap over its end by the walls' thickness, which tears: stop each short at the atrium.
 */
const clearAtrium = (U3) => (n) => {
  if (n.yaw || Math.abs(n.pos[2] - ATRIUM[3]) > 0.01 || Math.abs(n.pos[1] - U3) > 0.01) return n;
  let x0 = n.pos[0] - n.size[0] / 2;
  let x1 = n.pos[0] + n.size[0] / 2;
  if (x1 > ATRIUM[0] - 0.15 && x1 < ATRIUM[0] + 0.15) x1 = ATRIUM[0] - 0.1;
  if (x0 > ATRIUM[2] - 0.15 && x0 < ATRIUM[2] + 0.15) x0 = ATRIUM[2] + 0.1;
  const r = (v) => Math.round(v * 1000) / 1000;
  return {
    ...n,
    pos: [r((x0 + x1) / 2), n.pos[1], n.pos[2]],
    size: [r(x1 - x0), n.size[1], n.size[2]],
  };
};

/** `street`: the block slab's top. */
export function museum(street) {
  const F = street;
  const U2 = F + 4.3;
  const U3 = F + 8.6;
  const CEIL1 = U2 - 0.3;
  const CEIL2 = U3 - 0.3;
  const TOP = U3 + 3.8;
  const ROOF = TOP + 0.4;
  const id = (s) => `museum-${s}`;
  const op = (axis, c, at, w, y = F, h = 2.4, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at, y = F, w = 1.2) =>
    op(axis, c, at, w, y, 2.2, { door: { color: C.trim } });
  const win = (axis, c, at, w, y = F + 0.9, h = 1.8) =>
    op(axis, c, at, w, y, h, { glass: C.glass });
  /** An upper window, its sill over head height. */
  const hi = (axis, c, at, w, y) => win(axis, c, at, w, y + 1.9, 1);

  // ------------------------------------------------------------ rooms, from the plan
  const LEVEL = [F, U2, U3];
  const HEAD = [CEIL1, CEIL2, TOP];
  const same = (p, q) => p.every((v, k) => v === q[k]);
  /** Every space but the atrium, the closed-off ones too: walled like the rest, no way in. */
  const planned = FLOORS.flatMap((f, i) =>
    f.rooms.filter((r) => !same(r.rect, ATRIUM)).map((r) => ({ ...r, yb: LEVEL[i], yt: HEAD[i] })),
  );
  const spaces = [
    ...planned.map(({ rect, yb, yt }) => ({ r: rect, yb, yt })),
    { r: ATRIUM, yb: F, yt: TOP },
  ];
  const openSpaces = [
    ...planned.filter((r) => r.kind !== 'sealed').map(({ rect, yb, yt }) => ({ r: rect, yb, yt })),
    { r: ATRIUM, yb: F, yt: TOP },
  ];
  const openings = FLOORS.flatMap((f, i) => {
    const y = LEVEL[i];
    const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
    return [
      ...f.doors.map((d) => {
        const [c, at] = line(d);
        if (d.style === 'open') return op(d.axis, c, at, d.w, y, d.w >= 4 ? 3 : 2.8);
        // a wide way in from outside stands open (the front, the dock's roller)
        if (d.style === 'outside' && d.w > 2) return op(d.axis, c, at, d.w, y, d.h ?? 3);
        return door(d.axis, c, at, y, d.w);
      }),
      ...f.windows.map((w) => {
        const [c, at] = line(w);
        if (i > 0) return hi(w.axis, c, at, w.w, y);
        return w.high ? win(w.axis, c, at, w.w, F + 2, 0.8) : win(w.axis, c, at, w.w);
      }),
    ];
  });
  checkLines(openings);
  const walls = roomWalls({
    rooms: spaces,
    openings,
    inside: C.inside,
    outside: C.stone,
  })
    .map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }))
    .map(clearAtrium(U3));
  const trims = wallTrims({ walls, spaces: openSpaces, ground: F, id: id('trim'), dado: C.base, trim: C.trim });

  // ------------------------------------------------------------ floors, stairs, balconies
  const north = [281.9, 211.9, 312.1, 246];
  const floors = [
    ...union([out(FOOT, 0.1)], [], F, F + 0.04, C.floor, { collide: false }).map((n, k) => ({
      id: id(`floor-${k + 1}`),
      ...n,
    })),
    // floor 2 round the void (the landing reaching into it), the back stair's well
    ...union(
      [out(FOOT, 0.1)],
      [
        [VOID[0], VOID[1], LANDING[0], VOID[3]],
        [LANDING[0], LANDING[3], LANDING[2], VOID[3]],
        [LANDING[2], VOID[1], VOID[2], VOID[3]],
        BACK,
      ],
      CEIL1,
      U2,
      C.slab,
    ).map((n, k) => ({ id: id(`slab2-${k + 1}`), ...n })),
    // floor 3 round the void, and floor 2's roof to the south of it
    ...union([north], [VOID], CEIL2, U3, C.slab).map((n, k) => ({
      id: id(`slab3-${k + 1}`),
      ...n,
    })),
    box(281.9, 246, 312.1, 258.1, CEIL2, U3, C.slab, { id: id('roof-low') }),
    // the roof over floor 3, open over the void for the skylight
    ...union([north], [VOID], TOP, ROOF, C.slab).map((n, k) => ({ id: id(`roof-${k + 1}`), ...n })),
  ];
  // parquet in the gallery upstairs
  const gallery = planned.find((r) => r.key === 'gallery');
  floors.push(
    drawn(...out(gallery.rect, -0.1), U2, U2 + 0.02, C.parquet, { id: id('parquet-2') }),
  );
  const flight = (name, [x0, z0, x1, z1], y, north) => ({
    id: id(name),
    type: 'stairs',
    pos: [(x0 + x1) / 2, y, (z0 + z1) / 2],
    size: [x1 - x0, 4.3, z1 - z0],
    ...(north ? { yaw: 180 } : {}),
    steps: 24,
    thickness: 0.3,
    color: C.stair,
  });
  const stairs = [
    flight('stair-1', UP1, F, true),
    flight('stair-2', UP2, U2, false),
    {
      id: id('back-stair'),
      type: 'stairs',
      pos: [(BACK[0] + BACK[2]) / 2, F, (BACK[1] + BACK[3]) / 2],
      size: [BACK[2] - BACK[0], 4.3, BACK[3] - BACK[1]],
      steps: 24,
      color: C.stair,
    },
    // solid from the back stair's top to the wall past it: no pocket under its landing
    box(BACK[0], BACK[3], BACK[2], 257.9, F, CEIL1, C.inside, { id: id('back-stair-end') }),
  ];
  // stone parapets round the void on each upper floor, open where a stair arrives
  const parapets = [];
  const wall = (name, x0, z0, x1, z1, y) =>
    parapets.push(
      box(x0, z0, x1, z1, y, y + 1, C.pale, { id: id(`${name}-parapet`) }),
      drawn(x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04, y + 1, y + 1.07, C.trim, {
        id: id(`${name}-cap`),
      }),
    );
  const [vx0, vz0, vx1, vz1] = VOID;
  // floor 2: the first flight arrives at the north edge, the landing leaves from it
  wall('f2-n1', UP1[2] + 0.05, vz0, LANDING[0] - 0.05, vz0 + 0.2, U2);
  wall('f2-n2', LANDING[2] + 0.05, vz0, vx1, vz0 + 0.2, U2);
  wall('f2-w', vx0, vz0, vx0 + 0.2, vz1, U2);
  wall('f2-e', vx1 - 0.2, vz0 + 0.2, vx1, vz1, U2);
  wall('f2-s', vx0 + 0.2, vz1 - 0.2, vx1 - 0.2, vz1, U2);
  wall('f2-landing-w', LANDING[0] - 0.2, vz0 + 0.2, LANDING[0], LANDING[3], U2);
  wall('f2-landing-e', LANDING[2], vz0 + 0.2, LANDING[2] + 0.2, LANDING[3], U2);
  // floor 3: the second flight arrives at the south edge
  wall('f3-n', vx0, vz0, vx1, vz0 + 0.2, U3);
  wall('f3-w', vx0, vz0 + 0.2, vx0 + 0.2, vz1, U3);
  wall('f3-e', vx1 - 0.2, vz0 + 0.2, vx1, vz1, U3);
  wall('f3-s1', vx0 + 0.2, vz1 - 0.2, UP2[0] - 0.05, vz1, U3);
  wall('f3-s2', UP2[2] + 0.05, vz1 - 0.2, vx1 - 0.2, vz1, U3);
  const rails = [
    ...railing(id('rail-1w'), [UP1[0] - 0.05, UP1[3]], [UP1[0] - 0.05, UP1[1]], F, C.rail, U2),
    ...railing(id('rail-1e'), [UP1[2] + 0.05, UP1[3]], [UP1[2] + 0.05, UP1[1]], F, C.rail, U2),
    ...railing(id('rail-2w'), [UP2[0] - 0.05, UP2[1]], [UP2[0] - 0.05, UP2[3]], U2, C.rail, U3),
    ...railing(id('rail-2e'), [UP2[2] + 0.05, UP2[1]], [UP2[2] + 0.05, UP2[3]], U2, C.rail, U3),
    ...railing(id('rail-back-w'), [BACK[0] - WELL_LIP, BACK[1]], [BACK[0] - WELL_LIP, BACK[3]], U2, C.rail),
    ...railing(id('rail-back-e'), [BACK[2] + WELL_LIP, BACK[1]], [BACK[2] + WELL_LIP, BACK[3]], U2, C.rail),
    ...railing(id('rail-back-n'), [BACK[0], BACK[1] - WELL_LIP], [BACK[2], BACK[1] - WELL_LIP], U2, C.rail),
  ];

  // ------------------------------------------------------------ furniture (no loot: calder-loot)
  // every piece the plan draws, named by its room: museum-<room>-<prefab>-<n>
  const furniture = [];
  const count = new Map();
  const put = (room, name, x, z, yaw = 0, y = F, extra = {}) => {
    const k = `${room}-${name}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    furniture.push(
      prefab(name, x, z, { id: id(`${k}-${count.get(k)}`), ...(yaw ? { yaw } : {}), ...extra }, y),
    );
  };
  FLOORS.forEach((f, i) => {
    for (const r of f.rooms)
      for (const t of r.things) put(r.key, t.prefab, t.at[0], t.at[1], t.yaw, LEVEL[i]);
  });
  // what hangs on the walls (not on the plan: nothing to walk round)
  const art = (room, x, z, yaw, y, k) =>
    put(room, 'framed-painting', x, z, yaw, y, { colors: PAINTINGS[k % PAINTINGS.length] });
  // the history hall: the founders' portrait between two views of the old city
  [288.9, 303.9].forEach((x, k) => art('history', x, 212.1, 0, F, k));
  put('history', 'portrait-gilt', 297, 212.1);
  // the gallery's north wall, over the cases
  art('gallery', 287, 224.1, 0, U2, 2);
  // the director's west wall
  put('director', 'tapestry', 282.1, 231.5, 90, U3);

  return group('museum', [
    group('museum-inside', [...walls, ...trims, ...floors, ...stairs, ...parapets, ...rails]),
    group('museum-furniture', furniture),
    group('museum-outside', museumOutside(F, U2, U3, ROOF)),
  ]);
}

/** The paintings' colors, so no two neighbors hang the same picture. */
const PAINTINGS = [
  { frame: '#8f7440', sky: '#b9b79f', sea: '#51707a', hill: '#5f6650' },
  { frame: '#6b4a2a', sky: '#c9b98a', sea: '#7a5a3a', hill: '#4f5a3a' },
  { frame: '#a08a50', sky: '#8fa3b5', sea: '#3f5a6a', hill: '#6a6a5a' },
  { frame: '#4a3a2a', sky: '#d8c8a0', sea: '#8a3a2a', hill: '#3a4a3a' },
  { frame: '#8f7440', sky: '#a5b5a0', sea: '#5a7050', hill: '#7a6a4a' },
];

/** The outside: a stone civic front on East Avenue, its cornice, the atrium's skylight. */
function museumOutside(F, U2, U3, ROOF) {
  const id = (s) => `museum-ext-${s}`;
  const [x0, z0, x1, z1] = FOOT;
  const look = [];
  // the cornice round the tall part and the low part's coping: out of reach
  // a rim round the edge only (a slab over the whole roof hid the skylight's opening)
  const RIM = 0.9;
  look.push(
    box(x0 - 0.5, z0 - 0.5, x1 + 0.5, z0 + RIM - 0.5, ROOF, ROOF + 0.5, C.pale, {
      id: id('cornice-n'),
    }),
    box(x0 - 0.5, 246 - RIM, x1 + 0.5, 246, ROOF, ROOF + 0.5, C.pale, { id: id('cornice-s') }),
    box(x0 - 0.5, z0 + RIM - 0.5, x0 + RIM - 0.5, 246 - RIM, ROOF, ROOF + 0.5, C.pale, {
      id: id('cornice-w'),
    }),
    box(x1 - RIM + 0.5, z0 + RIM - 0.5, x1 + 0.5, 246 - RIM, ROOF, ROOF + 0.5, C.pale, {
      id: id('cornice-e'),
    }),
  );
  // the low part's coping: a rim round its three outer edges
  look.push(
    box(x0 - 0.3, 246, x0 + 0.1, z1 + 0.3, U3, U3 + 0.6, C.pale, { id: id('coping-w') }),
    box(x1 - 0.1, 246, x1 + 0.3, z1 + 0.3, U3, U3 + 0.6, C.pale, { id: id('coping-e') }),
    box(x0 + 0.1, z1 - 0.1, x1 - 0.1, z1 + 0.3, U3, U3 + 0.6, C.pale, { id: id('coping-s') }),
  );
  // the skylight (the user's call): a glazed lantern over the void, on a stone kerb round
  // its edge. Its sides are real glass in bays between posts; its top is glazing bars over
  // open sky (glass can only stand upright), so the atrium floor sees sky through a grid and
  // sun falls in. Out of reach.
  const [vx0, vz0, vx1, vz1] = VOID;
  const KERB = 0.3;
  const G0 = ROOF + 0.5;
  const G1 = ROOF + 1.7;
  const POST = 0.14;
  const BAR = 0.08;
  const mid = (vx0 + vx1) / 2;
  look.push(
    box(vx0 - KERB, vz0 - KERB, vx1 + KERB, vz0, ROOF, G0, C.stone, { id: id('kerb-n') }),
    box(vx0 - KERB, vz1, vx1 + KERB, vz1 + KERB, ROOF, G0, C.stone, { id: id('kerb-s') }),
    box(vx0 - KERB, vz0, vx0, vz1, ROOF, G0, C.stone, { id: id('kerb-w') }),
    box(vx1, vz0, vx1 + KERB, vz1, ROOF, G0, C.stone, { id: id('kerb-e') }),
    // the top: an edge beam on the posts, a spine down the long way, bars across
    box(vx0 - KERB, vz0 - KERB, vx1 + KERB, vz0, G1, G1 + 0.2, C.dark, { id: id('beam-n') }),
    box(vx0 - KERB, vz1, vx1 + KERB, vz1 + KERB, G1, G1 + 0.2, C.dark, { id: id('beam-s') }),
    box(vx0 - KERB, vz0, vx0, vz1, G1, G1 + 0.2, C.dark, { id: id('beam-w') }),
    box(vx1, vz0, vx1 + KERB, vz1, G1, G1 + 0.2, C.dark, { id: id('beam-e') }),
    drawn(mid - BAR, vz0, mid + BAR, vz1, G1 + 0.04, G1 + 0.16, C.dark, { id: id('spine') }),
  );
  for (let z = vz0 + 1.5, k = 1; z < vz1 - 0.5; z += 1.5, k++)
    look.push(
      drawn(vx0, z - BAR / 2, vx1, z + BAR / 2, G1 + 0.07, G1 + 0.13, C.dark, {
        id: id(`bar-${k}`),
      }),
    );
  // the posts on the kerb's middle line, each corner once, and a pane in every bay
  const lx0 = vx0 - KERB / 2;
  const lx1 = vx1 + KERB / 2;
  const lz0 = vz0 - KERB / 2;
  const lz1 = vz1 + KERB / 2;
  const post = (x, z, name) =>
    look.push(
      box(x - POST / 2, z - POST / 2, x + POST / 2, z + POST / 2, G0, G1, C.dark, {
        id: id(`lantern-post-${name}`),
      }),
    );
  const pane = (a, b, at, alongX, name) =>
    look.push({
      id: id(`lantern-pane-${name}`),
      type: 'glass',
      pos: alongX ? [(a + b) / 2, G0, at] : [at, G0, (a + b) / 2],
      ...(alongX ? {} : { yaw: 90 }),
      size: [b - a, G1 - G0],
      thickness: 0.03,
      color: C.glass,
    });
  for (const [x, z, k] of [
    [lx0, lz0, 'nw'],
    [lx1, lz0, 'ne'],
    [lx0, lz1, 'sw'],
    [lx1, lz1, 'se'],
  ])
    post(x, z, k);
  for (const [a, b, at, alongX, side] of [
    [lx0, lx1, lz0, true, 'n'],
    [lx0, lx1, lz1, true, 's'],
    [lz0, lz1, lx0, false, 'w'],
    [lz0, lz1, lx1, false, 'e'],
  ]) {
    const n = Math.round((b - a) / 2.1);
    const step = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const p0 = a + i * step;
      const p1 = p0 + step;
      if (i > 0) post(alongX ? p0 : at, alongX ? at : p0, `${side}${i}`);
      pane(p0 + POST / 2, p1 - POST / 2, at, alongX, `${side}${i + 1}`);
    }
  }
  // the front: pilasters either side of the doors, the entablature and a stepped pediment over
  for (const [k, z] of [229.6, 232.6, 237.4, 240.4].entries())
    look.push(
      box(x0 - 0.45, z - 0.35, x0 - 0.1, z + 0.35, F, U2 + 0.6, C.pale, {
        id: id(`pilaster-${k + 1}`),
      }),
    );
  look.push(
    box(x0 - 0.6, 228.9, x0 - 0.1, 241.1, U2 + 0.6, U2 + 1.4, C.pale, { id: id('entablature') }),
    box(x0 - 0.5, 230.4, x0 - 0.1, 239.6, U2 + 1.4, U2 + 2, C.pale, { id: id('pediment-1') }),
    box(x0 - 0.5, 232.6, x0 - 0.1, 237.4, U2 + 2, U2 + 2.6, C.pale, { id: id('pediment-2') }),
  );
  paint('CITY MUSEUM', {
    at: [x0 - 0.6, U2 + 0.75, 235],
    out: [-1, 0],
    cell: 0.09,
    color: C.letter,
  }).forEach((n, k) => look.push({ id: id(`name-${k + 1}`), ...n }));
  // two banners hung from the upper front, either side of the pediment
  for (const [k, z] of [226, 244].entries())
    look.push(
      drawn(x0 - 0.16, z - 0.7, x0 - 0.1, z + 0.7, U2 + 1.2, U3 + 1.6, C.banner, {
        id: id(`banner-${k + 1}`),
      }),
    );
  // a base course of darker stone round the foot, cut at the ways in
  const ways = {
    w: [[233.25, 236.75]],
    s: [[288.1, 289.9]],
    e: [[250.25, 253.75]],
    n: [[299.3, 300.7]],
  };
  const runs = (a, b, gaps) => {
    const out = [];
    let s = a;
    for (const [g0, g1] of gaps) {
      if (g0 > s) out.push([s, g0]);
      s = g1;
    }
    if (b > s) out.push([s, b]);
    return out;
  };
  runs(z0, z1, ways.w).forEach(([a, b], k) =>
    look.push(drawn(x0 - 0.16, a, x0 - 0.1, b, F, F + 0.6, C.base, { id: id(`base-w${k}`) })),
  );
  runs(z0, z1, ways.e).forEach(([a, b], k) =>
    look.push(drawn(x1 + 0.1, a, x1 + 0.16, b, F, F + 0.6, C.base, { id: id(`base-e${k}`) })),
  );
  runs(x0, x1, ways.n).forEach(([a, b], k) =>
    look.push(drawn(a, z0 - 0.16, b, z0 - 0.1, F, F + 0.6, C.base, { id: id(`base-n${k}`) })),
  );
  runs(x0, x1, ways.s).forEach(([a, b], k) =>
    look.push(drawn(a, z1 + 0.1, b, z1 + 0.16, F, F + 0.6, C.base, { id: id(`base-s${k}`) })),
  );
  look.push(...fireEscape(F, U2, U3));
  return look;
}

/** The fire escape: steel flights up the east wall in the gap, landings at floors 2 and 3. */
function fireEscape(F, U2, U3) {
  const id = (s) => `museum-escape-${s}`;
  const steel = C.rail;
  const flight = (name, [x0, z0, x1, z1], y, north) => ({
    id: id(name),
    type: 'stairs',
    pos: [(x0 + x1) / 2, y, (z0 + z1) / 2],
    size: [x1 - x0, U2 - F, z1 - z0],
    ...(north ? { yaw: 180 } : {}),
    steps: 24,
    thickness: 0.12,
    color: steel,
  });
  return [
    flight('flight-1', ESC1, F, false),
    flight('flight-2', ESC2, U2, true),
    box(...ESC_L2, U2 - 0.12, U2, steel, { id: id('landing-2') }),
    box(...ESC_L3, U3 - 0.12, U3, steel, { id: id('landing-3') }),
    ...railing(id('rail-1'), [ESC1[2] + 0.05, ESC1[1]], [ESC1[2] + 0.05, ESC1[3]], F, steel, U2),
    ...railing(
      id('rail-l2e'),
      [ESC_L2[2] + 0.05, ESC_L2[1]],
      [ESC_L2[2] + 0.05, ESC_L2[3]],
      U2,
      steel,
    ),
    ...railing(
      id('rail-l2s'),
      [ESC_L2[0], ESC_L2[3] + 0.05],
      [ESC_L2[2], ESC_L2[3] + 0.05],
      U2,
      steel,
    ),
    ...railing(id('rail-2'), [ESC2[2] + 0.05, ESC2[3]], [ESC2[2] + 0.05, ESC2[1]], U2, steel, U3),
    ...railing(
      id('rail-l3e'),
      [ESC_L3[2] + 0.05, ESC_L3[1]],
      [ESC_L3[2] + 0.05, ESC_L3[3]],
      U3,
      steel,
    ),
    ...railing(
      id('rail-l3n'),
      [ESC_L3[0], ESC_L3[1] - 0.05],
      [ESC_L3[2], ESC_L3[1] - 0.05],
      U3,
      steel,
    ),
  ];
}
