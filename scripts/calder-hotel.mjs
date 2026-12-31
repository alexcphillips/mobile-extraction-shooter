// Calder's hotel (CA-4), built for scripts/gen-calder.mjs: a courtyard hotel
// (docs/features/maps/calder.md → Hotel). A tall stepped tower along North Street with two
// wings reaching toward the plaza round an entry court. Two floors are enterable; everything
// above is a sealed mass. Ground: the lobby and its open stair, a gallery along the tower's
// plaza side joining the ballroom (west wing, two storeys, the registration hall) and the
// waiting hall and bar (east wing), the banquet kitchen and the service dock behind. Upstairs:
// the command room, the stair hall, the signals suite, and the gallery over the court.
//
// Map meters. The ground floor stands on the block slab.
//
// The rooms, the ways through, the windows and every piece are the plan's
// (scripts/calder-hotel-plan.mjs): change the plan, not this builder. What the plan closes
// off is solid.
import { HOTEL } from './calder-hotel-plan.mjs';
import { fitting } from './calder-lights.mjs';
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
  // the plan's rooms: the ballroom is two storeys and the court is outside, so neither is here;
  // upstairs the balcony is the ballroom's own
  const [GROUND, UPSTAIRS] = HOTEL.floors;
  const rects = (f, skip) =>
    Object.fromEntries(
      f.rooms.filter((r) => r.kind !== 'sealed' && !skip.includes(r.key)).map((r) => [r.key, r.rect]),
    );
  const R = rects(GROUND, ['ballroom', 'court']);
  const UP = rects(UPSTAIRS, ['balcony']);
  const op = (axis, c, at, w, y, h, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at, y = F) => op(axis, c, at, 1.4, y, 2.2, { door: { color: '#5a4030' } });
  const win = (axis, c, at, w, y, h) => op(axis, c, at, w, y, h, { glass: C.glass });
  const gw = (axis, c, at, w = 1.8) => win(axis, c, at, w, F + 1.2, 1.5);
  const uw = (axis, c, at, w = 1.8) => win(axis, c, at, w, U + 0.9, 1.6);
  const cw = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
  // a ballroom window stands the hall's two storeys
  const tall = (w) => (w.axis === 'z' ? w.x <= 176 && w.z > 100 : w.z === 122 && w.x < 176);
  const openings = [
    // the plan's ways through on the ground: the dock's and the lobby's stand tallest
    ...GROUND.doors
      .filter((d) => d.w < 10) // the court's open side has no wall
      .map((d) => {
        const [c, at] = cw(d);
        if (d.style === 'door') return door(d.axis, c, at);
        const h = d.style === 'outside' ? (d.z === 84 ? 3 : d.w >= 4 ? 2.8 : d.x === 212 ? 2.4 : 2.6) : d.w >= 3 ? 2.8 : 2.6;
        return op(d.axis, c, at, d.w, F, h);
      }),
    ...GROUND.windows.map((w) =>
      tall(w) ? win(w.axis, ...cw(w), w.w, F + 1.2, 3.8) : gw(w.axis, ...cw(w), w.w),
    ),
    // upstairs: the command room's door is the key's
    ...UPSTAIRS.doors.map((d) => {
      const [c, at] = cw(d);
      if (d.style === 'locked')
        return op(d.axis, c, at, d.w, U, 2.2, {
          door: { color: C.army, name: 'Command room', key: COMMAND_KEY },
        });
      return op(d.axis, c, at, d.w, U, d.w >= 9 ? 2.8 : d.w <= 1.4 ? 2.2 : 2.4);
    }),
    ...UPSTAIRS.windows.map((w) => uw(w.axis, ...cw(w), w.w)),
  ];
  const walls = roomWalls({
    rooms: [...Object.values(R).map(g), ...Object.values(UP).map(u), { r: WEST, yb: F, yt: TOP }],
    openings,
    inside: C.inside,
    outside: C.stone,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  // blind windows where a room behind has none (the closed-off kitchen end, the command room):
  // dark panes with the real windows' sills and heads, so the corner keeps the front's rhythm
  const blind = (k, axis, at, y, h, w = 1.8) => {
    const face = (d0, d1) =>
      axis === 'x' ? [at - w / 2 - d1 * 0, BAR[1] - 0.1 - d1, at + w / 2, BAR[1] - 0.1 - d0] : [BAR[0] - 0.1 - d1, at - w / 2, BAR[0] - 0.1 - d0, at + w / 2];
    const bar = (d1) =>
      axis === 'x' ? [at - w / 2 - 0.15, BAR[1] - 0.1 - d1, at + w / 2 + 0.15, BAR[1] - 0.1] : [BAR[0] - 0.1 - d1, at - w / 2 - 0.15, BAR[0] - 0.1, at + w / 2 + 0.15];
    return [
      drawn(...face(0, 0.03), y, y + h, C.window, { id: id(`blind-${k}`) }),
      drawn(...bar(0.1), y - 0.14, y, C.granite, { id: id(`blind-${k}-sill`) }),
      drawn(...bar(0.1), y + h, y + h + 0.14, C.granite, { id: id(`blind-${k}-head`) }),
    ];
  };
  const blinds = [
    ...blind('kitchen', 'x', 164, F + 1.2, 1.5),
    ...[163, 169].flatMap((x) => blind(`command-n-${x}`, 'x', x, U + 0.9, 1.6)),
    ...[87, 92].flatMap((z) => blind(`command-w-${z}`, 'z', z, U + 0.9, 1.6)),
  ];

  // what the plan closes off on the ground is solid, out to the building's face, with the
  // walls' base course on its street faces
  const sealed = GROUND.rooms
    .filter((r) => r.kind === 'sealed' && r.name)
    .flatMap((r, i) => {
      const [x0, z0, x1, z1] = r.rect;
      const [a, b] = [x0 === BAR[0] ? x0 - 0.1 : x0 + 0.1, z0 === BAR[1] ? z0 - 0.1 : z0 + 0.1];
      const base = (k, rect) =>
        drawn(...rect, F, F + 0.7, C.granite, { id: id(`sealed-${i + 1}-base-${k}`) });
      return [
        box(a, b, x1 - 0.1, z1 - 0.1, F, CEIL, C.stone, { id: id(`sealed-${i + 1}`) }),
        x0 === BAR[0] && base('w', [a - 0.08, b - 0.08, a, z1 - 0.1]),
        z0 === BAR[1] && base('n', [a, b - 0.08, x1 - 0.1, b]),
      ].filter(Boolean);
    });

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
  // every piece is the plan's, named hotel-<room>-<prefab>-<n>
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
  // what hangs: the ballroom's chandeliers and the notice boards on their walls; and the
  // command room's side table and its screen, which the loot pass dresses (calder-loot)
  furniture.push(
    ...[108, 116].map((z, k) => prefab('chandelier', 168, z, { id: id(`ballroom-chandelier-${k + 1}`) }, TOP)),
    ...[108, 116].map((z, k) => ({
      id: id(`ballroom-chandelier-light-${k + 1}`),
      ...fitting([167.85, z - 0.15, 168.15, z + 0.15], TOP - 1.33, '#fbeed2', F, 4),
    })),
    prefab('notice-board', 199.5, 112.88, { id: id('waiting-notice-board'), yaw: 180 }, F),
    prefab('notice-board', 172.88, 89, { id: id('command-notice-board'), yaw: -90 }, U),
    prefab('notice-board', 191.88, 89.4, { id: id('hall-notice-board'), yaw: -90 }, U),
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
      ...sealed,
      ...blinds,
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
