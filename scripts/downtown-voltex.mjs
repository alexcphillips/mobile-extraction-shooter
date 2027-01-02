// Downtown's Voltex headquarters, built for scripts/gen-downtown.mjs from the plan the user approved
// (scripts/downtown-voltex-plan.mjs: its rooms, ways through and every piece are read from there, so
// change the plan, not this builder). What stands where:
// - the ground floor, under a lobby three storeys high; the servers show through its back wall behind
//   bulletproof glass;
// - floor 2, shut: solid, but for the two folded stairs that climb through it;
// - floor 3 over the middle, with windows into the lobby and none over the plaza;
// - outside the chief's broken window, the window cleaners' cradle and the dock's canopy: each drop is
//   under 3.3 m, and nothing below reaches back up.
// The facade's trims, upstairs and roofs are the generator's. Its lockable things hold loot as they do
// on every map; the loot pass comes later. Map meters.
import { CRADLE, EAST_STAIR, FOOT, LIFTS, LOBBY, VOLTEX, WEST_STAIR } from './downtown-voltex-plan.mjs';
import { STREET as F } from './downtown-river-plan.mjs';
import { along, box, drawn, group, prefab, r3 } from './mapkit/nodes.mjs';
import { linings } from './mapkit/linings.mjs';
import { railing } from './mapkit/railing.mjs';
import { fullGaps, roomWalls, segments, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const [GROUND, THIRD] = VOLTEX.floors;
const C = {
  wall: '#6a7680', inside: '#d3d7d8', white: '#e4e7e6', dark: '#333c44', teal: '#1f9fa8', tealDark: '#17767d', ceiling: '#c4c9ca', steel: '#6a7177', iron: '#2f3438', glass: '#a8c8d8', lamp: '#f0f3ea',
  stone: '#b4b8b8', stoneDark: '#8e9596', carpet: '#5f6b75', vinyl: '#b9c1c2', concrete: '#8b8f8f', raised: '#7d868b', tile: '#a7aca6', wool: '#4d5661', oak: '#8a6a4c', walnut: '#5a4030', hazard: '#c9a53a', door: '#4d5f63', doorBoard: '#6b4c38',
};
/** What each group's rooms wear low on their walls, and stand on. */
const DADO = { visitors: C.stoneDark, staff: '#7d8a92', research: '#5c93a0', goods: '#7a7f80', machines: '#4a5a62', key: '#5c93a0', board: C.oak };
const FLOOR = { visitors: C.stone, staff: C.carpet, research: C.vinyl, goods: C.concrete, machines: C.raised, key: C.vinyl, board: C.wool };
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const at = (f, key) => f.rooms.find((r) => r.key === key).rect;
const id = (s) => `voltex-${s}`;
/** The ground floor's ceiling, floor 3 and its ceiling, and the lobby's. */
const CEIL = F + 3.6;
const U3 = F + 8;
const TOP3 = U3 + 3.4;
const LOBBY_TOP = F + 13.35;
/** The three wings the plan covers, half a wall out, by their part in downtown-plan.mjs, and how tall each is. */
const WINGS = { 0: [[134.9, 87.3, 156.7, 148.3], 17], 3: [[156.7, 114.6, 186.3, 154.5], 20.5], 4: [[186.3, 114.6, 216.8, 149.5], 17] };
const DROP = THIRD.doors.find((d) => d.style === 'drop');
const BREACH = GROUND.doors.find((d) => d.style === 'breach');
const DOCK = GROUND.doors.find((d) => d.x === FOOT[2] && d.style === 'outside');
/** The facade's drawn pieces keep clear of the broken window. */
export const VOLTEX_GAPS = [{ part: 4, r: [216.7, DROP.z - DROP.w / 2, 217.6, DROP.z + DROP.w / 2], y: [U3, U3 + 2.4] }];

const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
const height = (d) => (d === DOCK ? 2.9 : d === BREACH ? 2.7 : d.w > 2.2 ? 2.7 : 2.4);
/** A wing's openings on a side, for the facade's trims, and blind bays on the street sides between them. */
export const voltexFace = Object.fromEntries(Object.entries(WINGS).map(([k, [r]]) => [k, (side) => {
  const [axis, c, a, b] = { n: ['x', r[1] + 0.1, r[0], r[2]], s: ['x', r[3] - 0.1, r[0], r[2]], w: ['z', r[0] + 0.1, r[1], r[3]], e: ['z', r[2] - 0.1, r[1], r[3]] }[side];
  const on = (d) => d.axis === axis && Math.abs(line(d)[0] - c) < 0.01 && line(d)[1] > a && line(d)[1] < b;
  const ops = [
    ...GROUND.doors.filter((d) => ['outside', 'breach'].includes(d.style) && on(d)).map((d) => ({ at: line(d)[1], width: d.w, bottom: 0, top: height(d), ...(d === BREACH ? { raw: true } : {}), ...(side === 'e' ? { canopy: false } : {}) })),
    ...GROUND.windows.filter((w) => !w.proof && on(w)).map((w) => ({ at: line(w)[1], width: w.w, bottom: 0.55, top: 3, glass: C.glass })),
  ];
  if (!(side === 'w' && k === '0') && !(side === 's')) return ops;
  let runs = [[a, b]];
  for (const o of ops) runs = runs.flatMap(([p, q]) => [[p, Math.min(q, o.at - o.width / 2 - 0.5)], [Math.max(p, o.at + o.width / 2 + 0.5), q]]).filter(([p, q]) => q - p > 2.4);
  return [...ops, ...runs.flatMap(([p, q]) => { const n = Math.max(1, Math.floor((q - p) / 3.6)); return Array.from({ length: n }, (_, i) => ({ at: p + ((q - p) * (i + 0.5)) / n, width: Math.min(2.8, (q - p) / n - 0.8), bottom: 0.55, top: 3, glass: C.glass, blind: true })); })];
}]));

export function voltex() {
  const op = (d, y, h, extra = {}) => ({ axis: d.axis, c: line(d)[0], at: line(d)[1], w: d.w, y, h, ...extra });
  const ids = (name, list) => list.map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n }));
  const deco = [];
  const put = (...list) => list.forEach((n) => deco.push({ id: id(`fit-${deco.length + 1}`), ...n }));

  // ------------------------------------------------------------ walls
  // The lobby and the stairs stand in two lifts, split at floor 3, so its windows and the servers' share no wall.
  const tall = [LOBBY, WEST_STAIR, EAST_STAIR];
  const space = (f, y, yt) => f.rooms.filter((r) => r.kind !== 'sealed' && !tall.includes(r.rect)).map((r) => ({ r: r.rect, yb: y, yt, kind: r.kind, zone: r.zone }));
  const lower = [...space(GROUND, F, CEIL), ...tall.map((r) => ({ r, yb: F, yt: U3 }))];
  const upper = [...space(THIRD, U3, TOP3), { r: LOBBY, yb: U3, yt: LOBBY_TOP }, { r: WEST_STAIR, yb: U3, yt: TOP3 }, { r: EAST_STAIR, yb: U3, yt: TOP3 }];
  const ways = (f, y, boards) =>
    f.doors.filter((d) => !d.full).map((d) => {
      if (d.style === 'outside' || d.style === 'breach') return op(d, y, height(d));
      if (d.style === 'drop') return op(d, y, 2.3, { glass: C.glass });
      if (d.style === 'counter') return op(d, y, 2.6);
      if (d.style === 'locked') return op(d, y, 2.2, { door: { color: C.tealDark, name: 'Prototype store', key: 'voltex-server-key' } });
      if (d.style === 'door') return op(d, y, 2.2, { door: { color: boards ? C.doorBoard : C.door } });
      return op(d, y, d.w > 2.5 ? 2.9 : 2.4);
    });
  // the staff's hall is one L-shaped floor: its rects make no walls of their own between them
  const walls = [
    ...ids('wall', roomWalls({
      rooms: lower,
      segs: segments(lower.filter((r) => r.kind !== 'hall')),
      openings: [...ways(GROUND, F), ...GROUND.windows.map((w) => (w.proof ? op(w, F + 0.7, 2.6, { glass: C.glass, bulletproof: true }) : op(w, F + 0.55, 2.45, { glass: C.glass })))],
      inside: C.inside, outside: C.wall,
    })),
    ...ids('up-wall', roomWalls({ rooms: upper, segs: segments(upper, fullGaps(THIRD.doors)), openings: [...ways(THIRD, U3, true), ...THIRD.windows.map((w) => op(w, U3 + 0.95, 1.95, { glass: C.glass }))], inside: C.inside, outside: C.wall })),
    box(156.7, 110.6, 156.9, 114.6, F, CEIL, C.inside, { id: id('hall-end') }), // the hall's end against the tower
  ];
  // a wall with the street or solid floor behind it is the facade's color right through: line its room side
  const outer = (up) => walls.filter((n) => n.type === 'wall' && n.pos[1] < U3 - 1 !== up), bare = (n) => n.color !== C.wall;
  const lined = [...linings({ walls: outer(false), rooms: lower, paint: () => C.inside, bare }), ...linings({ walls: outer(true), rooms: upper, paint: () => C.inside, bare })];

  // ------------------------------------------------------------ floors, ceilings and the solid storeys over them
  const shell = [];
  const lay = (name, rects, holes, y0, y1, color, extra = {}) => shell.push(...ids(name, union(rects, holes, y0, y1, color, extra)));
  const flat = { collide: false };
  const inner = GROUND.rooms.filter((r) => r.kind !== 'sealed');
  for (const [zone, color] of Object.entries(FLOOR)) {
    const mine = inner.filter((r) => r.zone === zone);
    if (mine.length) lay(`floor-${zone}`, mine.map((r) => r.rect), [LIFTS], F, F + 0.03, color, flat);
  }
  for (const r of THIRD.rooms.filter((q) => ['room', 'hall'].includes(q.kind))) lay(`floor-3-${r.key ?? 'west'}`, [r.key !== 'west' ? r.rect : [...r.rect.slice(0, 3), WEST_STAIR[1] + 2.08]], [], U3, U3 + 0.02, r.kind === 'hall' ? C.stone : r.key === 'chief' || r.key === 'board' ? C.walnut : C.wool, flat);
  lay('ceiling', inner.filter((r) => r.kind !== 'stairwell' && r.rect !== LOBBY).map((r) => out(r.rect, -0.1)), [out(LOBBY, 0.1), LIFTS], CEIL - 0.03, CEIL, C.ceiling, flat);
  lay('ceiling-3', THIRD.rooms.filter((r) => ['room', 'hall'].includes(r.kind)).map((r) => out(r.key !== 'west' ? r.rect : [...r.rect.slice(0, 3), WEST_STAIR[3]], -0.1)), [], TOP3 - 0.03, TOP3, C.ceiling, flat);
  // the meeting rooms stand inside the lobby: a flat roof of their own
  const meet = at(GROUND, 'meet');
  lay('meet-ceiling', [[meet[0] + 0.1, meet[1] + 0.1, meet[2] - 0.1, meet[3] - 0.1]], [], CEIL - 0.03, CEIL, C.ceiling, flat);
  shell.push(box(meet[0] + 0.1, meet[1] - 0.1, meet[2] + 0.1, meet[3] - 0.1, CEIL, CEIL + 0.12, C.white, { id: id('meet-roof') }));
  const wings = [...Object.values(WINGS).map(([r]) => r), [156.7, 87.3, 156.9, 114.6]].slice(0, 3);
  const open3 = THIRD.rooms.filter((r) => ['room', 'hall'].includes(r.kind)).map((r) => out(r.rect, 0.1));
  lay('over', wings, tall.map((r) => out(r, 0.1)), CEIL, U3, C.wall);
  lay('over-3', wings, [...tall.map((r) => out(r, 0.1)), ...open3], U3, TOP3, C.wall);
  lay('over-4', wings, [out(LOBBY, 0.1)], TOP3, LOBBY_TOP, C.wall);
  for (const [k, [r, top]] of Object.entries(WINGS)) shell.push(box(...r, LOBBY_TOP, top, C.wall, { id: id(`top-${k}`) }));
  // the lifts' block, either side of the showroom's wall line, and their doors on the lobby
  shell.push(box(186.3, 134.6, 190.3, 135.9, F, CEIL, C.inside, { id: id('lifts-1') }), box(186.3, 136.1, 190.5, 140.1, F, CEIL, C.inside, { id: id('lifts-2') }));
  for (const z of [135, 138]) {
    put(drawn(186, z - 0.95, 186.1, z + 0.95, F + 0.03, F + 2.5, C.dark), drawn(185.97, z - 0.8, 186, z - 0.01, F + 0.04, F + 2.35, C.steel), drawn(185.97, z + 0.01, 186, z + 0.8, F + 0.04, F + 2.35, C.steel));
    put(drawn(185.98, z - 0.3, 186, z + 0.3, F + 2.4, F + 2.47, '#b5402f'));
  }

  // ------------------------------------------------------------ the two folded stairs, up through the shut second floor
  const stairs = [];
  for (const [name, r] of [['west', WEST_STAIR], ['east', EAST_STAIR]]) {
    const sid = (s) => id(`stair-${name}-${s}`);
    const [x0, z0, x1, z1] = out(r, -0.1);
    const [LANE, RISE] = [1.85, (U3 - F) / 4];
    const [za, zb] = [z0 + 2, z1 - 2.2];
    const flight = (k, x, y, yaw) => stairs.push({ id: sid(`flight-${k}`), type: 'stairs', pos: [x, y, (za + zb) / 2], size: [LANE, RISE, zb - za], ...(yaw ? { yaw } : {}), ...(k > 1 ? { thickness: 0.22 } : {}), steps: 11, color: C.steel });
    for (const k of [0, 1]) {
      const y = F + k * RISE * 2, mid = y + RISE;
      flight(k * 2 + 1, x0 + LANE / 2, y, 0);
      stairs.push(box(x0, zb, x1, z1, k ? mid - 0.22 : F, mid, C.concrete, { id: sid(`half-${k + 1}`) }));
      if (k) stairs.push(box(x0, za, x0 + LANE, za + 0.34, y - 0.22, y, C.steel, { id: sid('foot') }));
      flight(k * 2 + 2, x1 - LANE / 2, mid, 180);
      stairs.push(box(x0, z0, x1, za, y + RISE * 2 - 0.22, y + RISE * 2, C.concrete, { id: sid(`landing-${k + 1}`) }));
    }
    stairs.push(box(x0 + LANE, za, x1 - LANE, zb, F, U3, C.concrete, { id: sid('spine') }));
    // under the second flight: walled off at its foot, solid behind as high as the half landing
    stairs.push(box(x1 - LANE, za, x1, za + 0.14, F, F + RISE * 2 - 0.3, C.inside, { id: sid('closed') }), box(x1 - LANE, za + 0.14, x1, zb, F, F + RISE - 0.22, C.concrete, { id: sid('fill') }));
    // a handrail along the outer wall of each flight
    for (const k of [0, 1, 2, 3]) {
      const x = k % 2 ? x1 - 0.07 : x0 + 0.07, [from, to] = k % 2 ? [zb, za] : [za, zb], y = F + k * RISE + 0.95;
      put(along([x, y, from], [x, y + RISE, to], 0.05, 0.06, C.iron, { collide: false }));
    }
    stairs.push(...railing(sid('rail'), [x0, za - 0.02], [x1 - LANE, za - 0.02], U3, C.iron));
    // floor 2's door, shut for good: a steel leaf, a bar across it
    const [dx, y2] = [(x0 + x1) / 2, F + RISE * 2];
    put(drawn(dx - 0.62, z0, dx + 0.62, z0 + 0.05, y2, y2 + 2.25, C.dark), drawn(dx - 0.52, z0 + 0.05, dx + 0.52, z0 + 0.08, y2 + 0.03, y2 + 2.15, C.door), drawn(dx - 0.7, z0 + 0.08, dx + 0.7, z0 + 0.13, y2 + 0.95, y2 + 1.07, C.hazard));
  }

  put(prefab('wall-art-triptych', WEST_STAIR[0] + 0.13, 117.8, { yaw: 90 }, U3)); // the directors' landing

  // ------------------------------------------------------------ the lobby
  const [lx0, lz0, lx1, lz1] = out(LOBBY, -0.1);
  const columns = GROUND.rooms.find((r) => r.key === 'lobby').things.filter((t) => !t.prefab).map((t) => t.rect);
  for (const [k, c] of columns.entries()) {
    shell.push(box(...c, F, LOBBY_TOP, C.white, { id: id(`column-${k + 1}`) }));
    put(drawn(...out(c, 0.05), F, F + 0.35, C.dark), drawn(...out(c, 0.03), F + 3.3, F + 3.42, C.teal), drawn(...out(c, 0.03), U3 - 0.1, U3 + 0.02, C.teal));
  }
  // a dark runner from the doors to the desk, and bands of darker stone across the floor
  put(drawn(169.2, 141.6, 173.8, 149.4, F + 0.03, F + 0.044, C.stoneDark), drawn(169, 141.6, 169.2, 149.4, F + 0.03, F + 0.046, C.teal), drawn(173.8, 141.6, 174, 149.4, F + 0.03, F + 0.046, C.teal));
  // each storey's edge runs round the hall as a band, with fins standing between floor and roof
  for (const [y0, y1, d, color] of [[CEIL + 0.1, CEIL + 0.5, 0.12, C.dark], [CEIL + 0.5, CEIL + 0.56, 0.16, C.teal], [U3 - 0.35, U3 + 0.1, 0.12, C.dark], [U3 + 0.1, U3 + 0.16, 0.16, C.teal], [LOBBY_TOP - 0.5, LOBBY_TOP - 0.1, 0.12, C.dark]])
    put(drawn(lx0, lz0, lx1, lz0 + d, y0, y1, color), drawn(lx0, lz1 - d, lx1, lz1, y0, y1, color), drawn(lx0, lz0 + d, lx0 + d, lz1 - d, y0, y1, color), drawn(lx1 - d, lz0 + d, lx1, lz1 - d, y0, y1, color));
  for (let i = 1; i < 9; i++) { // tall panes of the shut floors on the two side walls and over the doors
    const z = lz0 + ((lz1 - lz0) * (i - 0.5)) / 8;
    for (const [a, b] of [[lx0, lx0 + 0.05], [lx1 - 0.05, lx1]]) for (const [y0, y1] of [[CEIL + 0.9, U3 - 0.6], [U3 + 0.6, LOBBY_TOP - 0.9]]) put(drawn(a, z - 1, b, z + 1, y0, y1, (i * 3 + Math.round(y0 + a)) % 5 ? '#3a4650' : '#c9b98a'));
  }
  for (let i = 0; i < 9; i++) { const x = lx0 + ((lx1 - lx0) * (i + 0.5)) / 9; for (const [y0, y1] of [[CEIL + 0.9, U3 - 0.6], [U3 + 0.6, LOBBY_TOP - 0.9]]) put(drawn(x - 1.2, lz1 - 0.05, x + 1.2, lz1, y0, y1, C.glass)); }
  // the mark over the servers' glass: the bolt, on a dark panel
  {
    const [x, y, z] = [171.5, 6.05, lz0];
    put(drawn(x - 1.6, z, x + 1.6, z + 0.08, CEIL + 0.75, U3 - 0.45, C.dark));
    const bolt = [[0.7, 1.9], [-1.1, -0.3], [-0.1, -0.3], [0.2, 1.9]], low = bolt.map(([a, b]) => [-a, -b]);
    for (const q of [bolt, low]) put({ type: 'hull', pos: [x, y, z + 0.08], color: C.teal, points: q.flatMap(([a, b]) => [[a * 0.8, b * 0.8, 0], [a * 0.8, b * 0.8, 0.08]].map((p) => p.map((v) => Math.round(v * 100) / 100))) });
  }
  // long lights hung on wires over the floor
  for (const [k, x] of [161, 166.2, 176.8, 182].entries()) {
    const y = k % 3 ? 8.4 : 9.6;
    put(drawn(x - 0.12, 136.5, x + 0.12, 150.5, y, y + 0.16, C.dark), drawn(x - 0.08, 136.6, x + 0.08, 150.4, y - 0.03, y, C.lamp));
    for (const z of [138, 149]) put(drawn(x - 0.012, z - 0.012, x + 0.012, z + 0.012, y + 0.16, LOBBY_TOP, C.iron));
  }
  // the frame round the servers' glass, a mullion every 3 m on both faces
  const show = GROUND.windows.find((w) => w.proof), [sa, sb] = [show.x - show.w / 2, show.x + show.w / 2];
  for (const z of [132.86, 133.1]) {
    put(drawn(sa - 0.15, z, sb + 0.15, z + 0.04, F + 0.58, F + 0.7, C.dark), drawn(sa - 0.15, z, sb + 0.15, z + 0.04, F + 3.3, F + 3.42, C.dark));
    for (let i = 0; i <= 5; i++) put(drawn(sa + i * 3 - 0.05, z, sa + i * 3 + 0.05, z + 0.04, F + 0.7, F + 3.3, C.dark));
  }

  // ------------------------------------------------------------ the server hall: a tiled raised floor, trays over the rows, a light along each
  const [hx0, hz0, hx1, hz1] = out(at(GROUND, 'servers'), -0.1);
  for (let x = hx0 + 1.2; x < hx1; x += 1.2) put(drawn(x - 0.01, hz0, x + 0.01, hz1, F + 0.03, F + 0.042, C.dark));
  for (let z = hz0 + 1.2; z < hz1; z += 1.2) put(drawn(hx0, z - 0.01, hx1, z + 0.01, F + 0.03, F + 0.05, C.dark));
  for (const t of GROUND.rooms.find((r) => r.key === 'servers').things.filter((q) => q.prefab === 'server-row')) {
    const x = t.at[0];
    put(drawn(x - 0.25, 123.2, x + 0.25, 130.8, F + 2.75, F + 2.83, C.steel), drawn(x - 0.2, 123.3, x - 0.05, 130.7, F + 2.83, F + 2.91, C.iron), drawn(x + 0.02, 123.3, x + 0.18, 130.7, F + 2.83, F + 2.89, C.teal));
    for (const z of [124, 127, 130]) put(drawn(x - 0.015, z - 0.015, x + 0.015, z + 0.015, F + 2.91, CEIL, C.iron));
  }
  put(drawn(hx0, hz0 + 0.5, hx1, hz0 + 1.1, F + 2.95, F + 3.35, C.steel));

  // ------------------------------------------------------------ the kitchen's counter, the canteen, the dock and the power room
  const pass = GROUND.doors.find((d) => d.style === 'counter');
  shell.push(box(pass.x - pass.w / 2, pass.z - 0.35, pass.x + pass.w / 2, pass.z + 0.35, F, F + 1.02, C.white, { id: id('counter') }), box(pass.x - pass.w / 2, pass.z - 0.42, pass.x + pass.w / 2, pass.z + 0.42, F + 1.02, F + 1.08, C.dark, { id: id('counter-top') }));
  for (let i = 0; i < 5; i++) put(drawn(pass.x - pass.w / 2 + 0.2 + i * 2, pass.z + 0.35, pass.x - pass.w / 2 + 1.8 + i * 2, pass.z + 0.38, F + 0.15, F + 0.9, i % 2 ? C.teal : C.inside));
  put(drawn(pass.x - pass.w / 2, pass.z + 0.1, pass.x + pass.w / 2, pass.z + 0.18, F + 2.6, F + 3.1, C.dark));
  const [dz0, dz1] = [DOCK.z - DOCK.w / 2, DOCK.z + DOCK.w / 2];
  put(drawn(216.22, dz0 - 0.1, 216.58, dz1 + 0.1, F + 2.95, CEIL - 0.03, C.steel));
  for (const z of [dz0 - 0.08, dz1]) put(drawn(216.4, z, 216.6, z + 0.08, F, F + 2.95, C.steel));
  for (const z of [116.9, 120.3]) put(drawn(206, z, 216.5, z + 0.1, F + 0.03, F + 0.04, C.hazard));
  // louvers for the generator's air, on the street
  for (const z of [127.6, 130.6]) {
    put(drawn(216.8, z - 1.1, 216.86, z + 1.1, F + 0.8, F + 2.9, C.dark));
    for (let i = 0; i < 8; i++) put(drawn(216.86, z - 1, 216.92, z + 1, F + 0.9 + i * 0.25, F + 1.03 + i * 0.25, C.steel));
  }
  const gen = GROUND.rooms.find((r) => r.key === 'power').things.find((t) => t.prefab === 'bunker-generator').at;
  shell.push(box(gen[0] + 1.1, gen[1] - 0.15, gen[0] + 1.4, gen[1] + 0.15, F + 2.3, CEIL, C.iron, { id: id('exhaust') }));

  // ------------------------------------------------------------ the rammed wall: broken courses, bent frames, rubble
  {
    const [a, b, x, h] = [BREACH.z - BREACH.w / 2, BREACH.z + BREACH.w / 2, BREACH.x, height(BREACH)];
    const jag = [0.34, 0.14, 0.26, 0.4, 0.18, 0.3, 0.12, 0.36, 0.2];
    for (let i = 0; i < 9; i++) for (const s of [0, 1]) { const d = jag[(i * (s ? 4 : 1) + s) % 9], y = F + i * 0.3; put(s ? drawn(x - 0.098, b - d, x + 0.098, b, y + 0.01, y + 0.29, i % 2 ? '#7b868f' : '#59646d') : drawn(x - 0.098, a, x + 0.098, a + d, y + 0.01, y + 0.29, i % 2 ? '#59646d' : '#7b868f')); }
    for (let i = 0; i < 6; i++) put(drawn(x - 0.098, a + i * 0.6 + 0.01, x + 0.098, a + i * 0.6 + 0.59, F + h - jag[i] * 0.8, F + h, i % 2 ? '#7b868f' : '#59646d'));
    for (const [dx, z, s, yaw] of [[-0.7, a + 0.3, 0.3, 20], [-1.1, b - 0.35, 0.26, 60], [0.6, a + 0.5, 0.28, -25], [0.9, b - 0.5, 0.34, 10], [1.3, b + 0.2, 0.2, 45], [-0.5, b - 0.1, 0.22, -40], [0.5, b - 0.2, 0.24, 70]]) put({ type: 'box', pos: [x + dx, F, z], size: [s, 0.08, s * 0.7], yaw, color: s > 0.27 ? '#7b868f' : '#a9b0b3', collide: false });
  }

  // ------------------------------------------------------------ out of the chief's window, its glass whole till someone breaks it: the cradle on its cables, the dock's canopy
  {
    const [a, b] = [DROP.z - DROP.w / 2, DROP.z + DROP.w / 2];
    put(drawn(216.68, a, 216.82, a + 0.07, U3, U3 + 2.3, C.dark), drawn(216.68, b - 0.07, 216.82, b, U3, U3 + 2.3, C.dark), drawn(216.68, a + 0.07, 216.82, b - 0.07, U3 + 2.23, U3 + 2.3, C.dark));
    const [x0, z0, x1, z1] = CRADLE, y = 5.45;
    const s = (n, k) => shell.push({ ...n, id: id(`cradle-${k}`) });
    s(box(x0, z0, x1, z1, y - 0.12, y, C.steel), 'deck');
    // its rails stand on three sides; the south end swung loose
    s(box(x1 - 0.05, z0, x1, z1 - 0.5, y, y + 1, C.hazard, { invisible: true }), 'stop-1'); s(box(x0, z0, x1 - 0.05, z0 + 0.05, y, y + 1, C.hazard, { invisible: true }), 'stop-2');
    for (const h of [0.5, 0.95]) put(drawn(x1 - 0.05, z0, x1, z1 - 0.5, y + h, y + h + 0.05, C.hazard), drawn(x0, z0, x1 - 0.05, z0 + 0.05, y + h, y + h + 0.05, C.hazard));
    for (const z of [z0, z0 + 1.3, z1 - 0.55]) put(drawn(x1 - 0.05, z, x1, z + 0.05, y, y + 0.95, C.hazard));
    put(drawn(x1 - 0.06, z0 + 0.05, x1 - 0.055, z1 - 0.5, y, y + 0.2, C.steel));
    for (const z of [z0 + 0.25, z1 - 0.35]) put(drawn(x1 - 0.2, z - 0.015, x1 - 0.17, z + 0.015, y, 18, C.iron), drawn(216, z - 0.06, x1 - 0.1, z + 0.06, 18, 18.14, C.steel), drawn(216.3, z - 0.06, 216.42, z + 0.06, 17.7, 18, C.steel));
    shell.push(box(216.8, 118, 219.3, 126, 3.12, 3.4, C.dark, { id: id('dock-canopy') }));
    put(drawn(219.3, 118, 219.34, 126, 3.18, 3.34, C.teal));
    for (const z of [118.3, 125.7]) put(drawn(216.8, z - 0.05, 218.6, z + 0.05, 2.9, 3.12, C.steel));
  }

  // ------------------------------------------------------------ floor 3's fittings
  const [bx0, bz0, bx1, bz1] = at(THIRD, 'board');
  put(drawn(bx0 + 3.2, bz0 + 2.4, bx1 - 4, bz1 - 2.4, U3 + 0.02, U3 + 0.032, C.tealDark));
  const [cx0, cz0, cx1, cz1] = at(THIRD, 'chief');
  put(drawn(cx0 + 2.6, cz0 + 2.2, cx1 - 2.4, cz1 - 2, U3 + 0.02, U3 + 0.032, C.wool));
  put(drawn(cx0 + 0.115, cz0 + 4, cx0 + 0.16, cz1 - 1.6, U3 + 1.1, U3 + 2.4, C.dark), drawn(cx0 + 0.16, cz0 + 4.2, cx0 + 0.18, cz1 - 1.8, U3 + 1.2, U3 + 2.3, '#8fa3ab'));

  // the chief's collection along the long wall, and two more stood on the floor, waiting to be hung (the user's ask)
  const art = (n) => shell.push({ ...n, id: id(n.id) });
  for (const [k, name] of ['painting-gilt-lake', 'painting-gilt-still-life', 'painting-gilt-harbor', 'painting-gilt-abstract'].entries()) art(prefab(name, cx0 + 2.3 + k * 3.35, cz0 + 0.116, { id: `chief-painting-${k + 1}` }, U3));
  for (const k of [0, 2]) art({ type: 'lootSpawn', id: `chief-painting-loose-${k / 2 + 1}`, pos: [r3(cx0 + 3.975 + k * 3.35), U3 + 0.04, r3(cz0 + 0.22)], yaw: 0, lootTable: 'all-paintings', chance: 0.12 });

  // ------------------------------------------------------------ lamps, drawn: the light is the map's lighting pass
  for (const [f, y] of [[GROUND, CEIL], [THIRD, TOP3]])
    for (const r of f.rooms.filter((q) => ['room', 'hall'].includes(q.kind) && q.rect !== LOBBY)) {
      const [x0, z0, x1, z1] = r.rect;
      const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / 4.8)), Math.max(1, Math.round((z1 - z0) / 4.8))];
      const [a, b] = x1 - x0 >= z1 - z0 ? [0.9, 0.14] : [0.14, 0.9];
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const [x, z] = [x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz];
          if (r.key === 'servers' && Math.abs(z - hz0 - 0.8) < 0.6) continue;
          if ((r.minus ?? []).some(([p, q, u, v]) => x + a > p - 0.1 && x - a < u + 0.1 && z + b > q - 0.1 && z - b < v + 0.1)) continue;
          put(drawn(x - a, z - b, x + a, z + b, y - 0.1, y - 0.03, C.steel), drawn(x - a + 0.03, z - b + 0.03, x + a - 0.03, z + b - 0.03, y - 0.12, y - 0.1, C.lamp));
        }
    }

  // ------------------------------------------------------------ furniture: every piece is the plan's
  const furniture = [];
  const count = new Map();
  for (const [f, y] of [[GROUND, F], [THIRD, U3]])
    for (const r of f.rooms)
      for (const t of r.things.filter((q) => q.prefab)) {
        const k = `${r.key}-${t.prefab}`;
        count.set(k, (count.get(k) ?? 0) + 1);
        // the lootable server's origin is off its middle: set back so it stands in its row's line
        const x = t.at[0] - (t.prefab === 'loot-server' ? 0.16 : 0);
        furniture.push(prefab(t.prefab, x, t.at[1], { id: id(`${k}-${count.get(k)}`), ...(t.yaw ? { yaw: t.yaw } : {}) }, y + (t.up ?? 0)));
      }

  // the bag check's screens: a low panel and glass over it, from the walls to the machines
  GROUND.rooms.find((r) => r.key === 'bags').things.filter((t) => t.name === 'screen').forEach(({ rect: [x0, z0, x1, z1] }, k) => {
    const [a, b] = [Math.max(z0, 114.8), Math.min(z1, 125.9)], s = (n, part) => shell.push({ ...n, id: id(`bags-${part}-${k + 1}`) });
    s(box(x0, a, x1, b, F, F + 1, C.steel), 'panel'); s(box(x0, a, x1, b, F + 2.3, F + 2.38, C.dark), 'head');
    for (const [n, z] of [a, (a + b) / 2 - 0.03, b - 0.06].entries()) s(box(x0, z, x1, z + 0.06, F + 1, F + 2.3, C.dark), `post-${n + 1}`);
    for (const [n, p, q] of [[1, a + 0.06, (a + b) / 2 - 0.03], [2, (a + b) / 2 + 0.03, b - 0.06]]) s({ type: 'glass', pos: [(x0 + x1) / 2, F + 1, (p + q) / 2], size: [Math.round((q - p) * 1000) / 1000, 1.3], yaw: 90, color: C.glass }, `glass-${n}`);
  });

  // each group's own band low on its walls
  const bands = Object.entries(DADO).flatMap(([zone, color]) => {
    const spaces = [...GROUND.rooms.filter((r) => r.zone === zone && r.kind !== 'stairwell').map((r) => ({ r: r.rect, yb: F, yt: CEIL })), ...THIRD.rooms.filter((r) => r.zone === zone && r.kind === 'room').map((r) => ({ r: r.rect, yb: U3, yt: TOP3 }))];
    return wallTrims({ walls, spaces, ground: -99, id: id(`dado-${zone}`), dado: color, trim: 'none' }).filter((n) => n.color === color);
  });
  return group('Voltex inside', [
    group('voltex-walls', [...walls, ...ids('lining', lined), ...bands]),
    group('voltex-shell', [...shell, ...stairs]),
    group('voltex-fittings', deco),
    group('voltex-furniture', furniture),
  ]);
}
