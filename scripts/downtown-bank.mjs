// Downtown's central bank, built for scripts/gen-downtown.mjs from the plan the user approved
// (scripts/downtown-bank-plan.mjs: its rooms, ways through and every piece are read from there, so
// change the plan, not this builder). Two floors:
// - the street floor: a double-height banking hall between the customers' rooms in the west and north
//   and the staff's and the money's along the south; everything over it is solid;
// - the vault level, dug out at the riverwalk's height. Its walls run up to the street's slab, its
//   ceilings fill between them, and the slab is open only over the two stairs and the lift.
// The luggage shop's front on the riverwalk is scripts/downtown-river.mjs's; its inside is here. The
// vault is shut until the break-in event is built (roadmap EV-1): the drill on the plan isn't placed.
// The facade's trims, upstairs and roof are the generator's. No loot yet. Map meters.
import { BANK, FOOT, PLATFORM, PUBLIC, SHAFT, STAFF } from './downtown-bank-plan.mjs';
import { STREET as F, WALK as V } from './downtown-river-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { fullGaps, roomWalls, segments, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const [UP, DOWN] = BANK.floors;
const C = {
  stone: '#c2baa6', inside: '#d8d0be', marble: '#c9c2b2', trim: '#8d7f63', brass: '#b8953a', ceiling: '#cfc8b8', beam: '#b7ae9a', wood: '#5a3c28', walnut: '#4a3222',
  tileA: '#b9b09c', tileB: '#8c8371', carpet: '#5d2f33', lino: '#8f9087', concrete: '#8b8f8f', concreteDark: '#6f7374', deep: '#a9aaa2', deepFloor: '#74777a', publicFloor: '#a49b88',
  shop: '#a98c78', shopFloor: '#7d5f48', steel: '#565c61', iron: '#2f3438', glass: '#a8c8d8', lamp: '#f3e6c0', hazard: '#c9a53a', door: '#4d5f63', bronze: '#6b5638',
};
/** What each part of the building wears low on its walls. */
const DADO = { public: '#6a5140', staff: '#7b8078', money: '#5b6a70', back: '#6b6560', shop: '#5a2f3a', key: '#6a5140', event: '#4f565b' };
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const at = (f, key) => f.rooms.find((r) => r.key === key);
const id = (s) => `bank-${s}`;
const HALL = at(UP, 'hall').rect;
const VESTIBULE = at(UP, 'vestibule').rect;
/** The ceilings: the back rooms', the hall's, the vault level's, and the building's top. */
const CEIL = F + 3.6;
const HALL_TOP = F + 8;
const TOP = 12.4;
/** Boxes are searchable on every map, so they hold loot before the map's loot pass: Calder's bank's own, fuller behind the lock. */
const HOLDS = (prefab, room) =>
  prefab === 'deposit-boxes' ? { container: prefab, mix: { blend: 'deposit-box', empty: room === 'private' ? 0.4 : 0.8 }, searched: 'deposit-boxes-open' }
  : prefab === 'office-safe' ? { container: prefab, mix: { blend: 'private-safe' }, searched: 'office-safe-open' } // the user's yes: safes-approved.json
  : null;
/** The cases on each luggage stand: along it, on its back step or front, turned by, and colors. */
const CASES = [
  [[-0.9, 1, 0, '#6b3540', '#54293a'], [0.7, 0, 0, '#3f5560', '#31434c']],
  [[-0.95, 1, 0, '#3f5560', '#31434c'], [0.1, 1, 0, '#8a6a44', '#6e5435'], [0.95, 0, 0, '#6b3540', '#54293a']],
];
const DEEP = V + 3.2;
/** The street slab's underside. */
const UNDER = -0.05;

const ROOMS = DOWN.rooms.filter((r) => r.kind !== 'sealed');
/** The vault level's outline in rects, walls and all: the ground is opened over these. */
export const bankBelow = ROOMS.map((r) => out(r.rect, 0.1));
/** Where the street's slab is open: the customers' stair, the staff's and the lift. */
export const bankWells = [
  [PUBLIC[0], PUBLIC[1], PUBLIC[2], 298.4],
  [STAFF[0][0], STAFF[0][1], STAFF[1][2], 305.4],
  out(SHAFT, -0.1),
];

const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
/** How high each way in from the street stands. */
const height = (d) => (d.w > 4 ? 3.3 : d.z === FOOT[1] ? 2.9 : 2.5);
/** A side's openings, for the facade's trims: `at` along it. */
export function bankFace(side) {
  const on = (d) => ({ n: d.axis === 'x' && d.z === FOOT[1], s: d.axis === 'x' && d.z === FOOT[3], w: d.axis === 'z' && d.x === FOOT[0], e: d.axis === 'z' && d.x === FOOT[2] })[side];
  return [
    ...UP.doors.filter((d) => d.style === 'outside' && on(d)).map((d) => ({ at: line(d)[1], width: d.w, bottom: 0, top: height(d) })),
    ...UP.windows.filter(on).map((w) => ({ at: line(w)[1], width: w.w, bottom: 1.1, top: 3.3, glass: C.glass })),
  ];
}

export function bank() {
  const op = (d, y, h, extra = {}) => ({ axis: d.axis, c: line(d)[0], at: line(d)[1], w: d.w, y, h, ...extra });
  const ids = (name, list) => list.map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n }));
  const flight = (name, [x0, z0, x1, z1], y, rise, yaw, color) => ({ id: id(name), type: 'stairs', pos: [(x0 + x1) / 2, y, (z0 + z1) / 2], size: [x1 - x0, rise, z1 - z0], ...(yaw ? { yaw } : {}), steps: Math.round(rise / 0.18), color });
  /** Each part's dado, from the walls its rooms share. */
  const dadoes = (name, walls, rooms, y, yt) =>
    Object.entries(DADO).flatMap(([zone, color]) => {
      const spaces = rooms.filter((r) => r.zone === zone && !r.minus?.length || (r.zone === zone && r.key !== 'vlobby')).map((r) => ({ r: r.rect, yb: y, yt }));
      if (rooms.some((r) => r.key === 'vlobby') && zone === 'money') spaces.push({ r: at(DOWN, 'vlobby').rect, yb: y, yt });
      return spaces.length ? wallTrims({ walls, spaces, ground: -99, id: id(`${name}-${zone}`), dado: color, trim: 'none' }).filter((n) => n.color === color) : [];
    });

  // ------------------------------------------------------------ the street floor
  const upRooms = UP.rooms.map((r) => ({ r: r.rect, yb: F, yt: r.key === 'hall' ? HALL_TOP : CEIL }));
  const upWalls = roomWalls({
    rooms: upRooms,
    openings: [
      ...UP.doors.map((d) => {
        if (d.style === 'outside') return op(d, F, height(d));
        if (d.style === 'counter') return op(d, F, 3.2);
        if (d.style === 'door') return op(d, F, 2.2, { door: { color: C.wood } });
        return op(d, F, d.w > 2.5 ? 2.8 : 2.4);
      }),
      ...UP.windows.map((w) => op(w, F + 1.1, 2.2, { glass: C.glass })),
    ],
    inside: C.inside,
    outside: C.stone,
  });
  const walls = ids('wall', upWalls);
  const shell = [];
  const lay = (name, rects, holes, y0, y1, color, extra = {}) => shell.push(...ids(name, union(rects, holes, y0, y1, color, extra)));
  const flat = { collide: false };
  const floors = { public: C.tileA, staff: C.lino, money: C.concrete };
  for (const [z, color] of Object.entries(floors))
    lay(`floor-${z}`, UP.rooms.filter((r) => r.zone === z && r.key !== 'vestibule').map((r) => r.rect), [...bankWells, ...UP.rooms.filter((r) => r.zone !== z).map((r) => r.rect).filter((q) => q[0] === SHAFT[0] && q[1] === SHAFT[1])], F, F + 0.04, color, flat);
  lay('over', [out(FOOT, 0.1)], [out(HALL, 0.1)], CEIL, TOP, C.stone);
  shell.push(box(...out(HALL, 0.1), HALL_TOP, TOP, C.ceiling, { id: id('hall-ceiling') }));
  shell.push(box(VESTIBULE[0] - 0.1, VESTIBULE[1] + 0.1, VESTIBULE[2] + 0.1, VESTIBULE[3] + 0.1, CEIL, CEIL + 0.3, C.marble, { id: id('vestibule-roof') }));
  shell.push(drawn(VESTIBULE[0] - 0.22, VESTIBULE[1] + 0.1, VESTIBULE[2] + 0.22, VESTIBULE[3] + 0.22, CEIL + 0.3, CEIL + 0.42, C.brass, { id: id('vestibule-cornice') }));

  // the hall: a tile border and a runner, pillars to the ceiling, beams, pilasters, a cornice, the clock
  const deco = [];
  const put = (n) => deco.push({ id: id(`fit-${deco.length + 1}`), ...n });
  const [hx0, hz0, hx1, hz1] = out(HALL, -0.1);
  for (let x = hx0 + 1.2, k = 0; x < hx1 - 1; x += 2.2, k++)
    for (let z = VESTIBULE[3] + 0.6, j = 0; z < hz1 - 0.8; z += 2.2, j++) if ((k + j) % 2) put(drawn(x, z, Math.min(x + 1.5, hx1), z + 1.5, F + 0.04, F + 0.046, C.tileB));
  const pillars = at(UP, 'hall').things.filter((t) => !t.prefab).map((t) => t.rect);
  for (const [x0, z0, x1, z1] of pillars) {
    shell.push(box(x0, z0, x1, z1, F, HALL_TOP, C.marble, { id: id(`pillar-${shell.length}`) }));
    put(drawn(x0 - 0.08, z0 - 0.08, x1 + 0.08, z1 + 0.08, F, F + 0.6, C.trim));
    put(drawn(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, F + 0.6, F + 0.68, C.brass));
    put(drawn(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, HALL_TOP - 0.95, HALL_TOP - 0.55, C.brass));
    put(drawn(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, HALL_TOP - 0.55, HALL_TOP - 0.42, C.marble));
  }
  const [px, pz] = [[...new Set(pillars.map((p) => (p[0] + p[2]) / 2))], [...new Set(pillars.map((p) => (p[1] + p[3]) / 2))]];
  for (const z of pz) put(drawn(hx0, z - 0.3, hx1, z + 0.3, HALL_TOP - 0.42, HALL_TOP, C.beam));
  for (const x of px) put(drawn(x - 0.28, hz0, x + 0.28, hz1, HALL_TOP - 0.38, HALL_TOP, C.beam));
  // a cornice between the two storeys and one under the ceiling
  for (const [y0, y1, d, color] of [[CEIL + 0.55, CEIL + 0.75, 0.14, C.trim], [CEIL + 0.75, CEIL + 0.83, 0.2, C.brass], [HALL_TOP - 0.36, HALL_TOP - 0.12, 0.16, C.trim]]) {
    put(drawn(hx0, hz1 - d, hx1, hz1, y0, y1, color)); put(drawn(hx0, hz0, hx1, hz0 + d, y0, y1, color));
    put(drawn(hx0, hz0 + d, hx0 + d, hz1 - d, y0, y1, color)); put(drawn(hx1 - d, hz0 + d, hx1, hz1 - d, y0, y1, color));
  }
  // tall blind windows over the cornice, between pilasters, on the two long walls
  for (const [z, s] of [[hz0, 1], [hz1, -1]])
    for (let i = 0; i < 6; i++) {
      const x = hx0 + ((hx1 - hx0) * (i + 0.5)) / 6;
      if (s < 0 && i > 1 && i < 4) continue; // the clock's place
      const p = (a, b, d, y0, y1, color) => put(drawn(a, Math.min(z, z + s * d), b, Math.max(z, z + s * d), y0, y1, color));
      p(x - 0.72, x + 0.72, 0.05, CEIL + 1.3, HALL_TOP - 0.9, C.trim);
      p(x - 0.6, x + 0.6, 0.07, CEIL + 1.42, HALL_TOP - 1.02, C.lamp);
      p(x - 0.03, x + 0.03, 0.09, CEIL + 1.42, HALL_TOP - 1.02, C.trim);
      p(x - 0.6, x + 0.6, 0.09, CEIL + 2.4, CEIL + 2.46, C.trim);
    }
  {
    const [x, y, z] = [245, CEIL + 2.35, hz1];
    put({ type: 'cylinder', pos: [x, y, z - 0.06], radius: 0.95, height: 0.12, sides: 16, pitch: 90, color: C.brass, collide: false });
    put({ type: 'cylinder', pos: [x, y, z - 0.1], radius: 0.82, height: 0.12, sides: 16, pitch: 90, color: '#efe8d6', collide: false });
    put(drawn(x - 0.035, z - 0.18, x + 0.035, z - 0.165, y - 0.05, y + 0.62, C.iron));
    put(drawn(x - 0.05, z - 0.18, x + 0.42, z - 0.165, y - 0.04, y + 0.03, C.iron));
  }
  put(drawn(HALL[0] + 1.6, 290.4, HALL[2] - 1.6, 290.52, F + 0.046, F + 0.052, C.brass));
  // the counter's pelmet, and the brass over the arch to the safe deposit desk
  put(drawn(hx0, hz1 - 0.12, hx1, hz1 + 0.12 + 0.1, F + 3.02, F + 3.2, C.walnut));
  put(drawn(HALL[0] + 0.1, 289.5, HALL[0] + 0.2, 292.9, F + 2.8, F + 3.05, C.brass));
  for (const x of [241.2, 248.8]) put(prefab('chandelier', x, 288.8, {}, HALL_TOP - 0.02));

  // outside, the money's blank wall on the south street: sunk panels in stone frames, a barred vent in each
  for (let i = 0; i < 5; i++) {
    const [a, b, z] = [236.4 + i * 3.7, 239.4 + i * 3.7, FOOT[3] + 0.1];
    for (const [x0, x1, y0, y1] of [[a, b, 0.75, 0.87], [a, b, 3.13, 3.25], [a, a + 0.12, 0.87, 3.13], [b - 0.12, b, 0.87, 3.13]]) put(drawn(x0, z, x1, z + 0.09, F + y0, F + y1, C.trim));
    put(drawn((a + b) / 2 - 0.55, z, (a + b) / 2 + 0.55, z + 0.05, F + 2.35, F + 2.85, C.iron));
    for (let k = 0; k < 6; k++) put(drawn((a + b) / 2 - 0.46 + k * 0.17, z + 0.05, (a + b) / 2 - 0.4 + k * 0.17, z + 0.09, F + 2.38, F + 2.82, C.steel));
  }

  // the truck bay: the shutter's drum, a painted lane, rubber stops, and the lift's gate frame
  put(drawn(255.75, 305.06, 260.85, 305.38, F + 3.3, CEIL, C.steel));
  for (const x of [255.72, 260.8]) put(drawn(x, 305.2, x + 0.08, 305.4, F, F + 3.3, C.steel));
  for (const x of [255.3, 258.72]) put(drawn(x, 297.4, x + 0.1, 305.3, F + 0.04, F + 0.05, C.hazard));
  put(drawn(SHAFT[0] - 0.14, 295.2, SHAFT[0] + 0.14, 295.32, F, F + 2.4, C.hazard)); put(drawn(SHAFT[0] - 0.14, 297.08, SHAFT[0] + 0.14, 297.2, F, F + 2.4, C.hazard));
  for (let i = 0; i < 4; i++) put(drawn(SHAFT[0] - 0.5, 295.35 + i * 0.45, SHAFT[0] - 0.14, 295.55 + i * 0.45, F + 0.04, F + 0.05, C.hazard));

  // ------------------------------------------------------------ the vault level
  const DUG = 2.4;
  const downRooms = ROOMS.map((r) => ({ r: r.key === 'shop' ? [r.rect[0], r.rect[1] - 0.1, r.rect[2], r.rect[3]] : r.rect, yb: V, yt: UNDER }));
  const shopFront = DOWN.doors.find((d) => d.style === 'outside');
  const gaps = fullGaps(DOWN.doors);
  const downWalls = roomWalls({
    rooms: downRooms,
    segs: segments(downRooms, gaps),
    openings: DOWN.doors.filter((d) => d !== shopFront && !d.full).map((d) => {
      if (d.style === 'breach') return op({ ...d, w: DUG }, V, DUG);
      if (d.style === 'vault') return op({ ...d, w: 1.8 }, V, 2.2);
      if (d.style === 'locked') return op(d, V, 2.2, { door: { color: C.bronze, name: 'Private vault', key: 'bank-deposit-key' } });
      if (d.style === 'door') return op(d, V, 2.2, { door: { color: C.door } });
      return op(d, V, d.w > 3 ? 2.9 : 2.4);
    }),
    inside: C.deep,
    outside: C.deep,
  }).filter((n) => !(n.type === 'wall' && !n.yaw && Math.abs(n.pos[2] - 271.4) < 0.01)); // the river's own wall stands there
  const below = [...ids('deep-wall', downWalls)];
  const floorOf = (r) => (r.zone === 'shop' ? C.shopFloor : ['public', 'key'].includes(r.zone) ? C.publicFloor : C.deepFloor);
  const COIN = at(DOWN, 'coin').rect;
  const plain = ROOMS.map((r) => ({ ...r, less: r.key === 'vlobby' ? [COIN] : r.key === 'cash' ? [SHAFT] : [] }));
  for (const [k, r] of plain.entries()) {
    below.push(...ids(`deep-floor-${k + 1}`, union([r.rect], r.less, V - 0.3, V, floorOf(r))));
    below.push(...ids(`deep-ceiling-${k + 1}`, union([out(r.rect, -0.1)], [...r.less.map((q) => out(q, 0.1)), ...bankWells], DEEP, UNDER, C.deep)));
  }
  // where two spaces run together with no wall between, the ceiling runs on across
  for (const [k, g] of gaps.entries()) below.push(box(g.a + 0.1, g.c - 0.1, g.b - 0.1, g.c + 0.1, DEEP, UNDER, C.deep, { id: id(`deep-ceiling-gap-${k + 1}`) }));
  // solid under the customers' stair's head; the staff's: a core between its flights, solid under the upper one
  const [w, e] = STAFF;
  const mid = (F + V) / 2;
  const end = 305.4;
  below.push(
    box(PUBLIC[0], 287.6, PUBLIC[2], PUBLIC[1], V, DEEP, C.deep, { id: id('stair-end') }),
    flight('stair-public', PUBLIC, V, F - V, 180, C.marble),
    box(w[0], w[1], w[2], end, V, mid, C.concrete, { id: id('stair-staff-under') }),
    box(w[2], w[3], e[2], end, V, mid, C.concrete, { id: id('stair-staff-landing') }),
    box(w[2], w[1], e[0], w[3], V, F + 1, C.inside, { id: id('stair-staff-core') }),
    drawn(w[2] - 0.04, w[1] - 0.04, e[0] + 0.04, w[3], F + 1, F + 1.07, C.wood, { id: id('stair-staff-cap') }),
    flight('stair-staff-up', w, mid, F - mid, 180, C.concrete),
    flight('stair-staff-down', e, V, mid - V, 0, C.concrete),
    ...railing(id('stair-staff-rail'), [e[0], e[1] - 0.02], [e[2], e[1] - 0.02], F, C.iron),
  );
  // the lift, jammed: its deck halfway, guide rails up the shaft
  const [p0, q0, p1, q1] = PLATFORM;
  below.push(prefab('cash-lift-platform', (p0 + p1) / 2, (q0 + q1) / 2, { id: id('lift') }, mid - 0.09));
  for (const x of [p0 + 0.02, p1 - 0.1]) below.push(drawn(x, 295.55, x + 0.08, 295.7, V, UNDER, C.steel, { id: id(`lift-guide-${x > 262 ? 2 : 1}`) }));

  // the blast wall by the vault's recess, and its steel edge
  const pier = [243.6, 293.4, 245, 295.4];
  below.push(box(...pier, V, DEEP, C.concrete, { id: id('blast-wall') }));
  for (const y of [0.5, 1.6, 2.7]) put(drawn(pier[0] - 0.02, pier[1] - 0.02, pier[2] + 0.02, pier[3], V + y, V + y + 0.06, C.concreteDark));
  put(drawn(pier[0] - 0.03, pier[1] - 0.03, pier[0] + 0.12, pier[1] + 0.12, V, V + 1.4, C.hazard)); put(drawn(pier[2] - 0.12, pier[1] - 0.03, pier[2] + 0.03, pier[1] + 0.12, V, V + 1.4, C.hazard));
  // the lobby's pillar
  for (const t of at(DOWN, 'lobby').things.filter((q) => !q.prefab)) {
    below.push(box(...t.rect, V, DEEP, C.marble, { id: id('lobby-pillar') }));
    put(drawn(...out(t.rect, 0.06), V, V + 0.4, C.trim)); put(drawn(...out(t.rect, 0.08), DEEP - 0.35, DEEP - 0.15, C.brass));
  }
  // the grilles: a steel frame in each opening, its leaf folded back flat on the money's side
  for (const d of DOWN.doors.filter((q) => q.style === 'gate')) {
    const [a, b] = [d.z - d.w / 2, d.z + d.w / 2];
    for (const z of [a, b - 0.07]) put(drawn(d.x - 0.13, z, d.x + 0.13, z + 0.07, V, V + 2.4, C.iron));
    put(drawn(d.x - 0.13, a, d.x + 0.13, b, V + 2.33, V + 2.4, C.iron));
    const [x0, x1, s] = [d.x + 0.13, d.x + 0.18, b + 0.04];
    const leaf = d.w - 0.45;
    for (const y of [0.08, 1.1, 2.2]) put(box(x0, s, x1, s + leaf, V + y, V + y + 0.07, C.iron));
    for (let i = 0; i <= 8; i++) put(box(x0 + 0.01, s + (i * (leaf - 0.04)) / 8, x1 - 0.01, s + (i * (leaf - 0.04)) / 8 + 0.04, V + 0.04, V + 2.3, C.iron));
  }
  const breach = DOWN.doors.find((d) => d.style === 'breach');
  const vault = DOWN.doors.find((d) => d.style === 'vault');
  const key = DOWN.doors.find((d) => d.style === 'locked');
  below.push(
    prefab('wall-dug-through', breach.x, breach.z, { id: id('hole') }, V),
    prefab('vault-door-round', vault.x, vault.z - 0.1, { id: id('vault-door'), yaw: 180 }, V),
    prefab('vault-door-frame', key.x, key.z, { id: id('private-frame'), yaw: 90 }, V),
  );
  // the staff's notices at their stair's foot
  put(prefab('notice-board', 250.63, 297.2, { yaw: 90 }, V));
  // carpet for the customers, a painted way for the money, pipes along the plant's ceiling
  const [lx0, lz0, lx1, lz1] = at(DOWN, 'lobby').rect;
  put(drawn(lx0 + 0.6, lz0 + 0.4, lx1 - 0.6, lz1 - 0.4, V, V + 0.02, C.carpet));
  const [bx0, bz0, bx1, bz1] = at(DOWN, 'boxes').rect;
  put(drawn(bx0 + 1, bz0 + 1, bx1 - 0.5, bz1 - 0.3, V, V + 0.02, C.carpet));
  for (const [a, b, c, d] of [[249.6, 293.1, 254.6, 293.2], [255.4, 293.1, 258.6, 293.2], [249.6, 294.3, 254.6, 294.4]]) put(drawn(a, b, c, d, V, V + 0.012, C.hazard));
  const [gx0, gz0, gx1, gz1] = at(DOWN, 'plant').rect;
  for (const [z, r, color] of [[gz0 + 0.5, 0.16, '#5b7f74'], [gz0 + 0.95, 0.1, '#8a6a4a'], [gz1 - 1.2, 0.12, '#7a4038']]) put({ type: 'box', pos: [(gx0 + gx1) / 2, DEEP - 0.55, z], size: [gx1 - gx0 - 0.2, r * 2, r * 2], color, collide: false });
  // each pump's own pipe, up from the river behind it to the run
  for (const x of [257.6, 260.6, 263.6]) put(drawn(x - 0.08, gz0 + 0.42, x + 0.08, gz0 + 0.58, V, DEEP - 0.5, '#5b7f74'));

  // ------------------------------------------------------------ lamps, drawn: the light is the map's lighting pass
  const lampAt = (x, z, y, long, len = 2) => {
    const [a, b] = long === 'z' ? [0.12, len / 2] : [len / 2, 0.12];
    put(drawn(x - a, z - b, x + a, z + b, y - 0.09, y, C.steel)); put(drawn(x - a + 0.03, z - b + 0.03, x + a - 0.03, z + b - 0.03, y - 0.11, y - 0.09, C.lamp));
  };
  for (const [f, y] of [[UP, CEIL], [DOWN, DEEP]])
    for (const r of f.rooms.filter((q) => q.kind !== 'sealed' && q.kind !== 'stairwell' && q.key !== 'hall')) {
      const [x0, z0, x1, z1] = r.rect;
      const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / 4.6)), Math.max(1, Math.round((z1 - z0) / 4.6))];
      const long = x1 - x0 >= z1 - z0 ? 'x' : 'z';
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const [x, z] = [x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz];
          const blocked = [...(r.minus ?? []), ...(r.key === 'plant' ? [[255, 279, 267, 280.4]] : [])].some(([a, b, c, d]) => x + 1.1 > a && x - 1.1 < c && z + 1.1 > b && z - 1.1 < d);
          if (!blocked) lampAt(x, z, y, long);
        }
    }

  // small plates by the doors, none of them big enough to read from the street
  const say = (text, x, z, y, to, cell = 0.05, color = C.brass) => paint(text, { at: [x, y, z], out: to, cell, color, off: 0, depth: 0.02 }).forEach((n) => put(n));
  say('SAFE DEPOSIT', HALL[0] + 0.2, 291.2, F + 3.0, [1, 0], 0.04, C.walnut);
  say('STAFF ONLY', 238 - 0.1, 291.7, V + 2.75, [-1, 0], 0.05);

  // ------------------------------------------------------------ furniture: every piece is the plan's
  const furniture = [];
  const count = new Map();
  for (const [f, y] of [[UP, F], [DOWN, V]])
    for (const r of f.rooms)
      for (const t of r.things.filter((q) => q.prefab && q.prefab !== 'vault-drill')) {
        const k = `${r.key}-${t.prefab}`;
        count.set(k, (count.get(k) ?? 0) + 1);
        const name = id(`${k}-${count.get(k)}`);
        if (t.prefab === 'display-partition') {
          // the viewing booths' screens: the bank's own joinery, over head height
          const [a, b, c, d] = t.rect;
          const x = (a + c) / 2;
          furniture.push(box(x - 0.06, b, x + 0.06, d, y, y + 2.2, C.wood, { id: name }), drawn(x - 0.09, b - 0.03, x + 0.09, d, y + 2.2, y + 2.27, C.brass, { id: `${name}-cap` }));
          for (const i of [0, 1, 2]) furniture.push(drawn(x - 0.075, b + (i + 0.5) * 0.98 - 0.38, x + 0.075, b + (i + 0.5) * 0.98 + 0.38, y + 0.3, y + 1.9, C.walnut, { id: `${name}-panel-${i + 1}` }));
          continue;
        }
        furniture.push(prefab(t.prefab, t.at[0], t.at[1], { id: name, ...(t.yaw ? { yaw: t.yaw } : {}), ...(HOLDS(t.prefab, r.key) ? { loot: HOLDS(t.prefab, r.key) } : {}) }, y));
        // the shop's stock is the game's own suitcase, so every one on show can be searched
        if (t.prefab === 'luggage-stand')
          CASES[count.get(k) - 1].forEach(([along, step, turn, shell, dark], i) => {
            const [a, out] = [(t.yaw * Math.PI) / 180, step ? -0.22 : 0.22];
            const x = t.at[0] + along * Math.cos(a) + out * Math.sin(a), z = t.at[1] - along * Math.sin(a) + out * Math.cos(a);
            furniture.push(prefab('suitcase', x, z, { id: `${name}-case-${i + 1}`, yaw: (t.yaw + turn + 360) % 360, colors: { shell, 'shell-dark': dark } }, y + (step ? 0.45 : 0.2)));
          });
      }

  const upTrims = dadoes('dado', walls, UP.rooms, F, CEIL).filter((n) => n.type === 'box');
  const downTrims = dadoes('deep-dado', below.filter((n) => n.type === 'wall'), ROOMS, V, UNDER);
  return group('Bank inside', [
    group('bank-street', [...walls, ...upTrims, ...shell]),
    group('bank-vaults', [...below, ...downTrims]),
    group('bank-fittings', deco),
    group('bank-furniture', furniture),
  ]);
}
