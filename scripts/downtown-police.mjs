// Downtown's police station, built for scripts/gen-downtown.mjs from the plan the user approved
// (scripts/downtown-police-plan.mjs: rooms, ways through and every piece are read from there, so change the
// plan, not this builder). One open ground floor, solid above its ceiling, in an L round a walled yard that
// is open to the sky; the facade's trims, upstairs and roof are the generator's. LOOK gives each room its
// paint, dado and floor, FIT what is fixed in it. Lockable things hold loot as they do on every map; the loot
// pass and the lighting come later. Map meters.
import { FOOT, POLICE, YARD } from './downtown-police-plan.mjs';
import { STREET as F } from './downtown-river-plan.mjs';
import { along, box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { linings } from './mapkit/linings.mjs';
import { planSegments, roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const CEIL = F + 3.6, YARD_WALL = F + 3.4;
const C = { wall: '#a3a6a6', trim: '#7c8285', blue: '#2f5fa8', navy: '#2b3f5c', inside: '#5c656b', door: '#46586a', steel: '#6a7177', iron: '#2f3438', glass: '#a8c8d8', dark: '#28313a', lamp: '#f3ecd6', ceiling: '#c9c6bd', hazard: '#c9a53a', white: '#d3d4cf', asphalt: '#4a4d4f', core: '#8b8c88', concrete: '#8b8c88' };
/** A room's walls, the band low on them, its floor, and a second color where the floor is laid in squares. */
const LOOK = {
  front: ['#d4d6d1', C.blue, '#b9bab3', '#9ba0a0'], desk: ['#c3c9c6', C.navy, '#5d6668'], pass: ['#ccd0cb', C.navy, '#8d928f'],
  booking: ['#cfcdb9', '#6f7f6a', '#93958c'], cells: ['#c6c6b2', '#6f7f6a', '#868980'], interview: ['#a9aea6', '#58635a', '#6c706b'], cell: ['#bcbba8', '#8a8f7c', '#7c7f77'],
  property: ['#c9c4b2', '#7a6c52', '#8a867a'], evidence: ['#bdbfb8', '#7a6c52', C.concrete], lockers: ['#c5cccb', '#47647a', '#a2a7a5', '#8f9595'],
  armory: ['#8e969a', '#3c464e', '#6d7274'], squad: ['#cdc9b8', '#6b5a45', '#59636b'], brief: ['#c8c6b8', C.navy, '#626a6e'],
};
const look = (key) => LOOK[key.startsWith('cell-') ? 'cell' : key];

const [STATION] = POLICE.floors;
const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const inside = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
const [GATE, BREACH] = [STATION.doors.find((d) => d.style === 'outside' && d.x === FOOT[0]), STATION.doors.find((d) => d.style === 'breach')];
const ways = STATION.doors.filter((d) => d !== GATE);
const height = (d) => (d === BREACH ? 2.7 : 2.5);
const PANE = [1.1, 2.8];
/** The spaces indoors, an L-shaped hall's two rects under one key so no wall parts them. */
const SPACES = STATION.rooms.filter((r) => r.key !== 'yard').map((r) => ({ r: r.rect, yb: F, yt: CEIL, key: r.key.replace(/2$/, ''), things: r.things ?? [] }));

/** The two wings round the yard, as their outer faces: the building's parts in downtown-plan.mjs. */
export const WINGS = [[FOOT[0], YARD[3], FOOT[2], FOOT[3]], [YARD[2], FOOT[1], FOOT[2], YARD[3]]].map((r, k) => (k ? [r[0] - 0.1, r[1] - 0.1, r[2] + 0.1, r[3] - 0.1] : out(r, 0.1)));
/** Each wing's openings by side, for the facade's trims. The stores' and armory's windows are bricked up behind their bars. */
const BLIND = { n: [56.5, 61, 65.5, 71.5, 76], e: [182.5] };
const faceOf = (k) => (side) => {
  if (k && side === 's') return []; // against the street wing
  const r = WINGS[k], [axis, c, a, b] = { n: ['x', r[1], r[0], r[2]], s: ['x', r[3], r[0], r[2]], w: ['z', r[0], r[1], r[3]], e: ['z', r[2], r[1], r[3]] }[side];
  // only what lies on this face in the open: past the yard's corner the same line is a wall indoors
  const on = (d) => d.axis === axis && Math.abs(line(d)[0] - c) < 0.15 && line(d)[1] > a && line(d)[1] < b && !(k === 0 && side === 'n' && line(d)[1] > YARD[2]);
  return [
    ...ways.filter((d) => ['outside', 'open', 'breach'].includes(d.style) && on(d)).map((d) => ({ at: line(d)[1], width: d.w, bottom: 0, top: height(d), ...(d === BREACH ? { raw: true } : {}) })),
    ...STATION.windows.filter(on).map((w) => ({ at: line(w)[1], width: w.w, bottom: PANE[0], top: PANE[1], glass: C.glass })),
    ...(k ? (BLIND[side] ?? []).map((at) => ({ at, width: 2, bottom: PANE[0], top: PANE[1], glass: C.glass, blind: true })) : []),
  ];
};
export const policeFaces = { 0: faceOf(0), 1: faceOf(1) };
/** Where along each wing's sides its outside doors are, as the shares downtown-plan.mjs gives them. */
export const wingDoors = (k) => 'snwe'.split('').flatMap((side) => {
  const r = WINGS[k], [a, b] = 'ns'.includes(side) ? [r[0], r[2]] : [r[1], r[3]];
  return faceOf(k)(side).filter((o) => !o.glass && !o.raw).map((o) => [side, (o.at - a) / (b - a)]);
});

/** What is fixed in a room: `put` takes nodes, `hang` a wall piece at [side, along it, up]. */
const FIT = {
  front: ({ put, hang }) => {
    // the line to wait behind, and the service's star over the counter
    put(drawn(53, 204.8, 59, 204.9, F + 0.03, F + 0.05, C.blue));
    put(drawn(52.7, 203.1, 59.3, 203.14, F + 2.86, F + 3.3, C.blue));
    put(prefab('police-star', 56, 203.13, {}, F + 2.76));
    hang('notice-board', 'w', 211.6); hang('notice-board', 'e', 204.6);
  },
  desk: ({ hang }) => { hang('cctv-wall', 'n', 54.4); hang('cctv-wall', 'n', 58.1); hang('notice-board', 'e', 200.6); },
  // the height lines prisoners are photographed against
  booking: ({ put }) => { for (let i = 0; i < 5; i++) put(drawn(45.9, 200.87, 48.3, 200.885, F + 1.1 + i * 0.22, F + 1.13 + i * 0.22, '#5d6a58')); put(drawn(45.9, 199.2, 48.3, 199.3, F + 0.03, F + 0.045, C.hazard)); },
  // the watched side of the glass
  interview: ({ put }) => put(drawn(46.1, 201.1, 49.4, 201.15, F + 1.05, F + 2.15, C.iron), drawn(46.18, 201.15, 49.32, 201.165, F + 1.13, F + 2.07, '#4d5d66')),
  cells: ({ put }) => put(drawn(37.5, 206.3, 49.6, 206.4, F + 0.03, F + 0.045, C.hazard)),
  evidence: ({ put }) => put(drawn(53.4, 184.9, 66.6, 185, F + 0.03, F + 0.045, C.hazard), drawn(54.9, 178.5, 55, 184.9, F + 0.03, F + 0.045, C.hazard)),
  lockers: ({ hang }) => hang('notice-board', 'e', 191.6),
  armory: ({ put }) => put(drawn(71, 186.5, 73, 186.6, F + 0.03, F + 0.045, C.hazard)),
  squad: ({ hang }) => { hang('case-board', 's', 72.6); hang('notice-board', 'n', 69); },
  brief: ({ hang }) => { hang('wall-screen', 'w', 206.9); hang('case-board', 'n', 70.2); },
};

/** The station in `b`, its building in downtown-plan.mjs. */
export function police(b) {
  const id = (s) => `pd-${s}`;
  const ids = (name, list) => list.map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n }));
  const op = (d, y, h, extra = {}) => ({ axis: d.axis, c: line(d)[0], at: line(d)[1], w: d.w, y, h, ...extra });
  const corners = (i) => SPACES.flatMap(({ r }) => [r[i], r[i + 2]]);
  const walls = ids('wall', roomWalls({
    rooms: SPACES,
    segs: planSegments({ xs: corners(0), zs: corners(1), spaceAt: (x, z) => SPACES.find(({ r }) => inside(r, x, z))?.key ?? null, yb: F, yt: CEIL }),
    openings: [
      ...ways.filter((d) => !(d.x === 45 && d.style === 'open')).map((d) => {
        if (d.style === 'counter') return op(d, F, 2.8);
        if (d.style === 'locked') return op(d, F, 2.2, { door: { color: C.iron, name: 'Police armory', key: 'police-armory-key' } });
        if (d.style === 'door') return op(d, F, 2.2, { door: { color: C.door } });
        return op(d, F, d.style === 'gate' ? 2.4 : height(d));
      }),
      ...STATION.windows.map((w) => op(w, F + PANE[0], PANE[1] - PANE[0], { glass: C.glass })),
    ],
    inside: C.inside, outside: b.wall, // what the linings leave bare: the doorways' reveals
  }));
  const skins = ids('lining', linings({ walls, rooms: SPACES, paint: (r) => look(r.key)[0] }));
  const bands = SPACES.flatMap((r, k) => wallTrims({ walls, spaces: [r], ground: -99, id: id(`band-${k + 1}`), dado: look(r.key)[1], trim: 'none' }).filter((n) => n.color === look(r.key)[1]));

  const deco = [], shell = [];
  const put = (...list) => list.forEach((n) => deco.push({ id: id(`fit-${deco.length + 1}`), ...n }));
  for (const [k, { r, key }] of SPACES.entries()) {
    const [x0, z0, x1, z1] = r, [, , floor, second] = look(key);
    shell.push(...ids(`floor-${k + 1}`, union([r], [], F, F + 0.03, floor, { collide: false })), drawn(x0, z0, x1, z1, CEIL - 0.03, CEIL, C.ceiling, { id: id(`ceiling-${k + 1}`) }));
    if (second) for (let x = x0 + 0.1, i = 0; x < x1 - 0.3; x += 1.1, i++) for (let z = z0 + 0.1, j = 0; z < z1 - 0.3; z += 1.1, j++) if ((i + j) % 2) put(drawn(x, z, Math.min(x + 1.1, x1 - 0.1), Math.min(z + 1.1, z1 - 0.1), F + 0.03, F + 0.04, second));
    const hang = (piece, side, at, y = 0) => { const d = 0.13, [x, z, yaw] = { n: [at, z0 + d, 0], s: [at, z1 - d, 180], w: [x0 + d, at, 90], e: [x1 - d, at, -90] }[side]; put(prefab(piece, x, z, yaw ? { yaw } : {}, F + y)); };
    if (SPACES.findIndex((s) => s.key === key) === k) FIT[key]?.({ r, put, hang });
    // tubes, drawn: the light is the map's lighting pass
    const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / 4.6)), Math.max(1, Math.round((z1 - z0) / 4.6))], [a, c] = x1 - x0 >= z1 - z0 ? [0.8, 0.13] : [0.13, 0.8];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [x, z] = [x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz];
      put(drawn(x - a, z - c, x + a, z + c, CEIL - 0.1, CEIL - 0.03, C.steel), drawn(x - a + 0.03, z - c + 0.03, x + a - 0.03, z + c - 0.03, CEIL - 0.12, CEIL - 0.1, C.lamp));
    }
  }
  b.parts.forEach(({ h }, k) => shell.push(box(...WINGS[k], CEIL, h, b.wall, { id: id(`over-${k + 1}`) })));

  // the grilles: a steel frame in each opening, its barred leaf slid back flat along the wall. `side` is the
  // room it stands in, past the opening's far end
  const grille = (d, side) => {
    const [c, m] = line(d), [a, e] = [m - d.w / 2, m + d.w / 2], leaf = d.w - 0.45, s0 = e + 0.04;
    const at = (p, q, n0, n1, y0, y1, make = drawn) => put(d.axis === 'x' ? make(p, c + n0, q, c + n1, F + y0, F + y1, C.iron) : make(c + n0, p, c + n1, q, F + y0, F + y1, C.iron));
    at(a, a + 0.07, -0.13, 0.13, 0.03, 2.4); at(e - 0.07, e, -0.13, 0.13, 0.03, 2.4); at(a + 0.07, e - 0.07, -0.13, 0.13, 2.33, 2.4);
    const [n0, n1] = side > 0 ? [0.14, 0.19] : [-0.19, -0.14];
    for (const y of [0.08, 1.1, 2.2]) at(s0, s0 + leaf, n0, n1, y, y + 0.07, box);
    for (let i = 0; i <= 8; i++) at(s0 + (i * (leaf - 0.04)) / 8, s0 + (i * (leaf - 0.04)) / 8 + 0.04, n0 + 0.01, n1 - 0.01, 0.04, 2.3, box);
  };
  for (const d of ways.filter((q) => q.style === 'gate')) grille(d, -1);
  // the counters' shutters, rolled up over them on the staff's side
  for (const [d, s] of ways.filter((q) => q.style === 'counter').map((q) => [q, -1])) put(drawn(d.x - d.w / 2 - 0.1, d.z + s * 0.4, d.x + d.w / 2 + 0.1, d.z + s * 0.12, F + 2.82, F + 3.15, C.steel));

  // the pulled-out cell wall: broken edges, rubble, the piece itself on the sidewalk and the truck it's chained to
  {
    const [a, e, x, h] = [BREACH.z - BREACH.w / 2, BREACH.z + BREACH.w / 2, BREACH.x, height(BREACH)], jag = [0.3, 0.12, 0.24, 0.36, 0.16, 0.28, 0.1, 0.34, 0.2], tone = (i) => (i % 2 ? '#7f8583' : C.core);
    for (let i = 0; i < 9; i++) { const y = F + i * 0.3; put(drawn(x - 0.098, a, x + 0.098, a + jag[i], y + 0.01, y + 0.29, tone(i)), drawn(x - 0.098, e - jag[(i * 4 + 1) % 9], x + 0.098, e, y + 0.01, y + 0.29, tone(i + 1))); }
    for (let i = 0; i < 4; i++) put(drawn(x - 0.098, a + 0.36 + i * 0.37, x + 0.098, a + 0.72 + i * 0.37, F + h - jag[i] * 0.8, F + h, tone(i)));
    for (const [dx, z, s, yaw] of [[0.5, a + 0.3, 0.26, 20], [0.8, e - 0.4, 0.2, 60], [-0.4, e - 0.3, 0.3, -25], [-0.6, a + 0.5, 0.22, 45], [1.2, a + 1, 0.16, 10]]) put({ type: 'box', pos: [x + dx, F + (dx > 0 ? 0.03 : 0), z], size: [s, 0.09, s * 0.7], yaw, color: tone(yaw), collide: false });
  }
  const street = [prefab('wall-pulled-out', BREACH.x - 2.5, BREACH.z, { id: id('pulled-wall'), yaw: 4 }, F), prefab('car-pickup', BREACH.x - 7.7, BREACH.z + 0.3, { id: id('tow-truck'), yaw: -90, colors: { paint: '#7a3f34' } }, F)];

  // ------------------------------------------------------------ the yard: a high wall with piers and wire on it, its gate rolled back
  const yard = [], y = (...list) => list.forEach((n) => yard.push({ id: id(`yard-${yard.length + 1}`), ...n }));
  {
    const [x0, z0, x1, z1] = [YARD[0] - 0.1, YARD[1] - 0.1, YARD[2] - 0.1, YARD[3] - 0.1], t = 0.3, [g0, g1] = [GATE.z - GATE.w / 2, GATE.z + GATE.w / 2];
    y(box(x0, z0, x1, z0 + t, F, YARD_WALL, b.wall), box(x0, z0 + t, x0 + t, g0, F, YARD_WALL, b.wall), box(x0, g1, x0 + t, z1, F, YARD_WALL, b.wall));
    const cope = (...r) => y(drawn(...r, YARD_WALL, YARD_WALL + 0.12, b.trim));
    cope(x0 - 0.08, z0 - 0.08, x1, z0 + t + 0.08); cope(x0 - 0.08, z0 + t + 0.08, x0 + t + 0.08, g0); cope(x0 - 0.08, g1, x0 + t + 0.08, z1);
    // a plinth and a blue line outside, and piers
    for (const [lo, hi, color, d] of [[0, 0.5, b.trim, 0.09], [2.7, 2.95, b.accent, 0.05]]) y(drawn(x0 - d, z0 - d, x1, z0, F + lo, F + hi, color), drawn(x0 - d, z0, x0, g0 - 0.45, F + lo, F + hi, color), drawn(x0 - d, g1 + 0.45, x0, z1, F + lo, F + hi, color));
    for (const x of [x0 + 4, x0 + 8, x0 + 12]) y(drawn(x - 0.25, z0 - 0.14, x + 0.25, z0, F, YARD_WALL, b.trim));
    for (const z of [g0 - 0.45, g1]) y(box(x0 - 0.14, z, x0 + t + 0.1, z + 0.45, F, YARD_WALL + 0.35, b.trim));
    y(drawn(x0 + 0.1, g0, x0 + 0.16, g1, F, F + 0.03, C.iron)); // the gate's rail
    y(prefab('sliding-gate-leaf', x0 + t + 0.22, g1 + 2.95, { yaw: 90 }, F));
    // three strands on leaning irons
    const iron = (x, z, dx, dz) => y(along([x, YARD_WALL + 0.1, z], [x + dx * 0.25, YARD_WALL + 0.62, z + dz * 0.25], 0.04, 0.04, C.iron));
    for (let x = x0 + 0.3; x < x1; x += 2.1) iron(x, z0 + 0.15, 0, -1);
    for (const z of [z0 + 1.2, g0 - 0.6, g1 + 0.6, g1 + 2.6, g1 + 4.6]) iron(x0 + 0.15, z, -1, 0);
    for (const k of [0.3, 0.6, 0.95]) {
      const [d, h] = [0.25 * k, YARD_WALL + 0.1 + 0.52 * k];
      y(drawn(x0 + 0.15 - d, z0 + 0.14 - d, x1, z0 + 0.16 - d, h, h + 0.02, C.steel), drawn(x0 + 0.14 - d, z0 + 0.16 - d, x0 + 0.16 - d, g0 - 0.45, h, h + 0.02, C.steel), drawn(x0 + 0.14 - d, g1 + 0.45, x0 + 0.16 - d, z1, h, h + 0.02, C.steel));
    }
    // tarmac, with the vans' bays painted on it and a light over each door
    y(drawn(x0 + t, z0 + t, x1, z1, F, F + 0.045, C.asphalt)); // over the doors' thresholds
    for (const r of [[37.9, 187.9, 45, 188], [37.9, 191.2, 45, 191.3], [45, 187.9, 45.1, 191.2], [50, 185.8, 50.1, 191.2], [50.1, 185.8, 52.7, 185.9]]) y(drawn(...r, F + 0.045, F + 0.057, C.white));
    for (let i = 0; i < 4; i++) y(drawn(45.2 + i * 0.6, 191.1, 45.5 + i * 0.6, 191.5, F + 0.045, F + 0.057, C.hazard));
    y(prefab('wall-light', 43.8, 191.88, { yaw: 180 }, F + 2.7), prefab('wall-light', 52.88, 184, { yaw: -90 }, F + 2.7), prefab('wall-light', 47, z0 + t + 0.02, {}, F + 2.7));
  }

  const count = new Map();
  const furniture = STATION.rooms.flatMap((r) => (r.things ?? []).map((t) => {
    const k = `${r.key}-${t.prefab}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    return prefab(t.prefab, t.at[0], t.at[1], { id: id(`${k}-${count.get(k)}`), ...(t.yaw ? { yaw: t.yaw } : {}) }, F);
  }));
  return group('Police station inside', [group('Police walls', [...walls, ...skins, ...bands]), group('Police shell', shell), group('Police fittings', deco), group('Police yard', yard), group('Police furniture', furniture), group('Police street', street)]);
}
