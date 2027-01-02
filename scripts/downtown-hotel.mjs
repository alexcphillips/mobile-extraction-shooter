// Downtown's hotel, built for scripts/gen-downtown.mjs from the plan the user approved
// (scripts/downtown-hotel-plan.mjs: rooms, ways through and every piece are read from there, so change the
// plan, not this builder). One open ground floor round a garden court that is open to the sky, solid above its
// ceiling; the facade's trims, upstairs and roof are the generator's. The lobby and the ballroom stand taller
// than the rest. LOOK gives each room its paint, dado and floor, FIT what is fixed in it. The loot pass and
// the lighting come later. Map meters.
import { COURT, FOOT, HOTEL, LIFTS } from './downtown-hotel-plan.mjs';
import { hung, SIDES } from './downtown-exteriors.mjs';
import { STREET as F } from './downtown-river-plan.mjs';
import { along, box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { linings } from './mapkit/linings.mjs';
import { planSegments, roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const CEIL = F + 3.6;
const C = { inside: '#4f382b', door: '#5e4332', steel: '#6a7177', iron: '#2f3438', glass: '#a8c8d8', lamp: '#f3ecd6', ceiling: '#cdc7b8', plaster: '#d9d1bd', brass: '#a98b4c', walnut: '#4f382b', oak: '#7c5d43', red: '#6f2c2a', hazard: '#c9a53a', concrete: '#8b8c88', stone: '#aca28e', core: '#8f7f6c', cloth: '#d8d0be' };
/** A room's walls, the band low on them, its floor, and a second color where the floor is laid in squares. */
const LOOK = {
  lobby: ['#d3c5a4', C.walnut, '#c3baa6', '#8c8270'], bar: ['#4f5a4c', C.walnut, '#6b4a34'], bags: ['#c6b797', C.oak, '#6a5a49'], foyer: ['#cdbf9f', C.walnut, '#b8ae98', '#857a68'],
  cloak: ['#8f6f5a', C.walnut, '#5f4634'], ball: ['#d8ccb0', '#a8977a', '#8a6646'], cards: ['#5a2f2c', C.walnut, '#4b372a'], office: ['#b9b196', C.oak, '#5f5a49'],
  suite: ['#b7bda8', '#8a7a62', '#7d6a55'], bath: ['#dad9d0', '#7f9a98', '#cfcfc6', '#9fb0ad'], linen: ['#cfd2ca', '#8b9a92', '#a3a59c', '#8f928a'],
  kitchen: ['#d9dbd6', '#a3aeac', '#9a5b45', '#8d523e'], dock: ['#bdb9ac', '#77736a', C.concrete], stock: ['#c6c2b7', '#8b857b', '#8f8b82'], fashion: ['#dcd8ce', '#b5ada0', '#a89a86'],
};
const kind = (key) => key.replace(/-\d$/, '');
/** Rooms taller than the rest, and the rooms lit by hanging lamps or chandeliers rather than tubes. */
const TALL = { lobby: F + 4.8, ball: F + 5.4 };
const HANGING = new Set(['bar', 'cards', 'cloak', 'suite', 'foyer', 'fashion']);
/** Coats in the cloakroom, this season's suits in the shop: quieter cloth than the prefabs' own. */
const CLOTH = { cloak: { 'cloth-a': '#3d3a38', 'cloth-b': '#7d6a52', 'cloth-c': '#47525c' }, stock: { 'cloth-a': '#4c5560', 'cloth-b': '#b3a68e', 'cloth-c': '#5f4a44' }, fashion: { cloth: '#3f4a57' } };

const [GROUND] = HOTEL.floors;
const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const inside = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
const openAir = (x, z) => inside(COURT, x, z) || !inside(FOOT, x, z);
const height = (d) => ({ outside: d.w > 2.9 ? 2.9 : 2.5, breach: 2.5, door: 2.2, locked: 2.2, open: d.w > 2.5 ? 2.8 : 2.4 })[d.style];
/** The street front's glass comes down to a low wall; any other window starts at the chest. */
const pane = (w) => (w.axis === 'x' && w.z === FOOT[3] ? [0.55, 3] : [1.1, 2.9]);
/** A room less the piece cut out of its corner, as rects. */
const cut = (r, [hole]) => (hole ? (hole[1] === r[1] ? [[r[0], r[1], hole[0], r[3]], [hole[0], hole[3], r[2], r[3]]] : [[r[0], r[1], r[2], hole[1]], [hole[2], hole[1], r[2], r[3]]]) : [r]);
/** The spaces indoors; a room round a corner is two rects under one key, so no wall parts them. */
const SPACES = GROUND.rooms.filter((r) => r.key && r.key !== 'court').flatMap((r) => cut(r.rect, r.minus ?? []).map((rect) => ({ r: rect, yb: F, yt: CEIL, key: r.key })));

/** The building's parts in downtown-plan.mjs, as outer faces: the front, the wedding's, the staff's, the suites'. */
export const PARTS = [[FOOT[0] - 0.1, COURT[3] - 0.1, COURT[2] - 0.1, FOOT[3] + 0.1], [COURT[2] - 0.1, FOOT[1] - 0.1, FOOT[2] + 0.1, FOOT[3] + 0.1], [FOOT[0] - 0.1, FOOT[1] - 0.1, COURT[0] + 0.1, COURT[3] - 0.1], [COURT[0] + 0.1, FOOT[1] - 0.1, COURT[2] - 0.1, COURT[1] + 0.1]];
/** Curtained windows, drawn on solid wall: [part, side, where along it]. */
const BLIND = [[2, 'n', 243], [2, 'n', 251], [2, 'n', 254.2], [3, 'n', 258.8], [3, 'n', 263.9], [3, 'n', 268.8], [3, 'n', 273.9], [1, 'n', 296], [1, 'n', 305], [1, 'e', 179.5], [1, 'e', 187.6], [0, 'w', 199], [3, 's', 257.5], [3, 's', 264.6], [3, 's', 267.5], [3, 's', 274]];
const faceOf = (k) => (side) => {
  const r = PARTS[k], [axis, c, a, b, s] = { n: ['x', r[1], r[0], r[2], -1], s: ['x', r[3], r[0], r[2], 1], w: ['z', r[0], r[1], r[3], -1], e: ['z', r[2], r[1], r[3], 1] }[side];
  const on = (d) => { const [q, t] = line(d); return d.axis === axis && Math.abs(q - c) < 0.15 && t > a && t < b && openAir(...(axis === 'x' ? [t, c + s * 0.5] : [c + s * 0.5, t])); };
  return [
    ...GROUND.doors.filter(on).map((d) => ({ at: line(d)[1], width: d.w, bottom: 0, top: height(d) })),
    ...GROUND.windows.filter(on).map((w) => ({ at: line(w)[1], width: w.w, bottom: pane(w)[0], top: pane(w)[1], glass: C.glass })),
    ...BLIND.filter(([p, q]) => p === k && q === side).map(([, , at]) => ({ at, width: 1.6, bottom: 1.1, top: 2.9, glass: C.glass, blind: true })),
  ];
};
export const hotelFaces = Object.fromEntries(PARTS.map((_, k) => [k, faceOf(k)]));
/** Where along each part's sides its outside doors are, as the shares downtown-plan.mjs gives them; the front door first. */
export const partDoors = (k) => 'snwe'.split('').flatMap((side) => {
  const r = PARTS[k], [a, b] = 'ns'.includes(side) ? [r[0], r[2]] : [r[1], r[3]];
  return faceOf(k)(side).filter((o) => !o.glass).map((o) => [side, (o.at - a) / (b - a)]);
});

/** What is fixed in a room: `put` takes nodes, `hang` a wall piece at [side, along it, up], `rug` a carpet. */
const FIT = {
  lobby: ({ put, hang, rug }) => {
    rug([261.4, 193.3, 263.6, 206.7], C.red); rug([253.6, 197.2, 261.4, 198.6], C.red);
    for (const z of [194.35, 196.75]) put(prefab('lift-doors', LIFTS[0] - 0.12, z, { yaw: -90 }, F + 0.03));
    hang('framed-painting', 'w', 195.2); hang('framed-painting', 'e', 200.4);
  },
  bar: ({ hang, rug }) => { rug([241.2, 197.8, 250, 206.2], '#5a3a34'); hang('wall-art-triptych', 'w', 199.4); },
  bags: ({ hang, rug }) => { rug([274.6, 203.1, 279.8, 206.2], C.red); hang('notice-board', 'n', 277); },
  foyer: ({ hang, rug }) => { rug([287.5, 193.3, 289.7, 206.7], C.red); hang('portrait-gilt', 'e', 196); },
  cloak: ({ put }) => put(drawn(286.72, 203.2, 287.28, 206, F + 1.05, F + 1.11, C.walnut)),
  office: ({ hang }) => { hang('notice-board', 's', 250.8); },
  cards: ({ hang, rug }) => { rug([240.8, 183.8, 247.2, 192], '#35503f'); hang('framed-painting', 'n', 242.6); },
  'suite-1': ({ hang, rug }) => { rug([256.9, 177, 260.9, 181.4], '#8b7a5e'); hang('framed-painting', 'w', 178.4); },
  'suite-2': ({ hang, rug }) => { rug([266.9, 177, 270.9, 181.4], '#8b7a5e'); hang('framed-painting', 'w', 178.4); },
  ball: ({ put }) => {
    // the dance floor, squared in two woods before the couple's table
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) put(drawn(280.9 + i * 0.95, 187.9 + j * 0.95, 281.85 + i * 0.95, 188.85 + j * 0.95, F + 0.03, F + 0.042, '#a8825c'));
    const top = TALL.ball;
    for (const x of [280.8, 288.4]) for (const z of [180.6, 189.2]) put({ type: 'cylinder', pos: [x, F, z], radius: 0.4, radiusTop: 0.34, height: top - F, sides: 10, color: C.plaster }, drawn(x - 0.47, z - 0.47, x + 0.47, z + 0.47, F + 0.03, F + 0.3, C.walnut), drawn(x - 0.5, z - 0.5, x + 0.5, z + 0.5, top - 0.35, top - 0.04, '#a8977a'));
    // the wedding's cloth, swagged from column to column and up to the walls
    const swag = (a, b, y = F + 3.9) => { const at = (t) => [a[0] + (b[0] - a[0]) * t, y - Math.sin(t * Math.PI) * 0.55, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < 6; i++) put(along(at(i / 6), at((i + 1) / 6), 0.08, 0.26, C.cloth)); };
    swag([281.2, 180.6], [288, 180.6]); swag([281.2, 189.2], [288, 189.2]); swag([280.8, 181], [280.8, 188.8]); swag([288.4, 181], [288.4, 188.8]);
    swag([276.15, 180.6], [280.4, 180.6]); swag([288.8, 180.6], [293.85, 180.6]);
  },
  dock: ({ put }) => put(drawn(295.4, 177.9, 304.9, 178, F + 0.03, F + 0.045, C.hazard), drawn(297.9, 176.2, 298, 177.9, F + 0.03, F + 0.045, C.hazard), drawn(303, 176.2, 303.1, 177.9, F + 0.03, F + 0.045, C.hazard)),
  kitchen: ({ hang }) => hang('notice-board', 'w', 189.4),
  fashion: ({ hang, rug }) => { rug([296.2, 201.8, 305, 204.8], '#7d6f60'); hang('wall-art-triptych', 'n', 300.4); },
};

/** The hotel in `b`, its building in downtown-plan.mjs. */
export function hotel(b) {
  const id = (s) => `ho-${s}`;
  const ids = (name, list) => list.map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n }));
  const op = (d, y, h, extra = {}) => ({ axis: d.axis, c: line(d)[0], at: line(d)[1], w: d.w, y, h, ...extra });
  const corners = (i) => SPACES.flatMap(({ r }) => [r[i], r[i + 2]]);
  const walls = ids('wall', roomWalls({
    rooms: SPACES,
    segs: planSegments({ xs: corners(0), zs: corners(1), spaceAt: (x, z) => SPACES.find(({ r }) => inside(r, x, z))?.key ?? null, yb: F, yt: CEIL }),
    openings: [
      ...GROUND.doors.map((d) => {
        if (d.style === 'counter') return op(d, F + 1.05, 1.55); // over the cloakroom's counter
        if (d.style === 'locked') return op(d, F, 2.2, { door: { color: C.walnut, name: 'Staff only', key: 'hotel-card-room-key' } });
        return op(d, F, height(d), d.style === 'door' ? { door: { color: C.door } } : {});
      }),
      ...GROUND.windows.map((w) => op(w, F + pane(w)[0], pane(w)[1] - pane(w)[0], { glass: C.glass })),
    ],
    inside: C.inside, outside: b.wall,
  }));
  const look = (key) => LOOK[kind(key)];
  const skins = ids('lining', linings({ walls, rooms: SPACES, paint: (r) => look(r.key)[0] }));
  const bands = SPACES.flatMap((r, k) => wallTrims({ walls, spaces: [r], ground: -99, id: id(`band-${k + 1}`), dado: look(r.key)[1], trim: 'none' }).filter((n) => n.color === look(r.key)[1]));

  const deco = [], shell = [];
  const put = (...list) => list.forEach((n) => deco.push({ id: id(`fit-${deco.length + 1}`), ...n }));
  for (const [k, { r, key }] of SPACES.entries()) {
    const [x0, z0, x1, z1] = r, [paint, , floor, second] = look(key), top = TALL[key] ?? CEIL;
    shell.push(...ids(`floor-${k + 1}`, union([r], [], F, F + 0.03, floor, { collide: false })), drawn(x0, z0, x1, z1, top - 0.03, top, TALL[key] ? C.plaster : C.ceiling, { id: id(`ceiling-${k + 1}`) }));
    if (second) for (let x = x0 + 0.1, i = 0; x < x1 - 0.3; x += 1.1, i++) for (let z = z0 + 0.1, j = 0; z < z1 - 0.3; z += 1.1, j++) if ((i + j) % 2) put(drawn(x, z, Math.min(x + 1.1, x1 - 0.1), Math.min(z + 1.1, z1 - 0.1), F + 0.03, F + 0.04, second));
    // a tall room's walls go on up past the others' ceiling, with a molding on the line and one under its own
    if (TALL[key]) for (const s of 'nswe') {
      const [n, a, e, dir] = { n: [z0 + 0.1, x0, x1, 1], s: [z1 - 0.1, x0, x1, -1], w: [x0 + 0.1, z0, z1, 1], e: [x1 - 0.1, z0, z1, -1] }[s];
      const flat = 'ns'.includes(s), open = (t) => { const q = n - dir * 0.3; const [x, z] = flat ? [t, q] : [q, t]; return SPACES.some((o) => o.key === key && inside(o.r, x, z)); };
      const stops = [a, ...SPACES.filter((o) => o.key === key).flatMap(({ r: q }) => (flat ? [q[0], q[2]] : [q[1], q[3]])).filter((t) => t > a && t < e), e].sort((p, q) => p - q);
      for (let i = 1; i < stops.length; i++) if (stops[i] - stops[i - 1] > 0.1 && !open((stops[i] + stops[i - 1]) / 2)) {
        const at = (d, y0, y1, color) => { const [lo, hi] = dir > 0 ? [n, n + d] : [n - d, n]; put(flat ? drawn(stops[i - 1], lo, stops[i], hi, y0, y1, color) : drawn(lo, stops[i - 1], hi, stops[i], y0, y1, color)); };
        at(0.015, CEIL, top - 0.03, paint); at(flat ? 0.09 : 0.1, CEIL - 0.1, CEIL + 0.04, C.plaster); at(flat ? 0.15 : 0.16, top - 0.2, top - 0.03, C.plaster);
      }
    }
    if (SPACES.findIndex((s) => s.key === key) !== k) continue;
    const whole = GROUND.rooms.find((q) => q.key === key), [u0, v0, u1, v1] = whole.rect, held = whole.minus?.[0];
    const hang = (piece, side, at, y = 0) => { const d = 0.13, [x, z, yaw] = { n: [at, v0 + d, 0], s: [at, v1 - d, 180], w: [u0 + d, at, 90], e: [u1 - d, at, -90] }[side]; put(prefab(piece, x, z, yaw ? { yaw } : {}, F + y)); };
    FIT[key]?.({ put, hang, rug: (q, color) => put(drawn(...q, F + 0.03, F + 0.055, color)) });
    // lamps, drawn: the light is the map's lighting pass
    if (TALL[key]) { for (const [x, z] of key === 'ball' ? [[284.6, 180.6], [284.6, 185], [284.6, 189.2], [278.5, 185], [291, 185]] : [[258.6, 200], [264.2, 202.4]]) put(prefab('chandelier', x, z, {}, top - 0.03)); continue; }
    const [nx, nz] = [Math.max(1, Math.round((u1 - u0) / 4.6)), Math.max(1, Math.round((v1 - v0) / 4.6))], [a, c] = u1 - u0 >= v1 - v0 ? [0.8, 0.13] : [0.13, 0.8];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [x, z] = [u0 + ((u1 - u0) * (i + 0.5)) / nx, v0 + ((v1 - v0) * (j + 0.5)) / nz];
      if (held && inside(out(held, 0.9), x, z)) continue;
      if (HANGING.has(kind(key))) put(drawn(x - 0.015, z - 0.015, x + 0.015, z + 0.015, F + 2.85, CEIL - 0.03, C.brass), drawn(x - 0.2, z - 0.2, x + 0.2, z + 0.2, F + 2.67, F + 2.85, C.brass), drawn(x - 0.15, z - 0.15, x + 0.15, z + 0.15, F + 2.63, F + 2.67, C.lamp));
      else put(drawn(x - a, z - c, x + a, z + c, CEIL - 0.1, CEIL - 0.03, C.steel), drawn(x - a + 0.03, z - c + 0.03, x + a - 0.03, z + c - 0.03, CEIL - 0.12, CEIL - 0.1, C.lamp));
    }
  }
  // the mass over the ground floor, hollow where the lobby and ballroom reach up into it
  const roomsOf = (key) => SPACES.filter((s) => s.key === key).map(({ r }) => r);
  const over = (k, hole, top) => [...(hole.length ? union([PARTS[k]], hole, CEIL, top, b.wall) : []), box(...PARTS[k], hole.length ? top : CEIL, b.parts[k].h, b.wall)];
  const [main, side] = roomsOf('lobby'), [ball] = roomsOf('ball');
  shell.push(...ids('over-front', over(0, [[main[0] + 0.1, main[1] + 0.1, main[2] - 0.1, main[3] - 0.1], [side[0] - 0.1, side[1] + 0.1, side[2] - 0.1, side[3] - 0.1]], TALL.lobby)), ...ids('over-wedding', over(1, [out(ball, -0.1)], TALL.ball)), ...ids('over-staff', over(2, [])), ...ids('over-suites', over(3, [])));
  shell.push(box(...out(LIFTS, -0.1), F, CEIL, C.inside, { id: id('lifts') }));
  shell.push(box(LIFTS[0] + 0.1, LIFTS[1] - 0.1, LIFTS[2] - 0.1, LIFTS[1] + 0.1, F, CEIL, b.wall, { id: id('lifts-court') })); // the court sees the wall, not the core

  // the dock's shutter, rolled up inside over its door
  const gate = GROUND.doors.find((d) => d.style === 'outside' && d.w > 2.9 && d.z === FOOT[1]), [g0, g1] = [gate.x - gate.w / 2, gate.x + gate.w / 2];
  put(drawn(g0 - 0.1, FOOT[1] + 0.12, g1 + 0.1, FOOT[1] + 0.45, F + 2.95, F + 3.4, C.steel));
  for (const x of [g0 - 0.1, g1]) put(drawn(x, FOOT[1] + 0.12, x + 0.1, FOOT[1] + 0.2, F + 0.03, F + 2.95, C.steel));

  // the hole the looters broke from the foyer into the shop: ragged edges, and its bricks on the foyer's floor
  {
    const d = GROUND.doors.find((q) => q.style === 'breach'), [a, e, x, h] = [d.z - d.w / 2, d.z + d.w / 2, d.x, height(d)], jag = [0.28, 0.12, 0.22, 0.34, 0.16, 0.26, 0.1, 0.3, 0.2], tone = (i) => (i % 2 ? '#7f6f5e' : C.core);
    for (let i = 0; i < 9; i++) { const y = F + i * 0.276; put(drawn(x - 0.098, a, x + 0.098, a + jag[i], y + 0.01, y + 0.266, tone(i)), drawn(x - 0.098, e - jag[(i * 4 + 1) % 9], x + 0.098, e, y + 0.01, y + 0.266, tone(i + 1))); }
    for (let i = 0; i < 3; i++) put(drawn(x - 0.098, a + 0.36 + i * 0.43, x + 0.098, a + 0.77 + i * 0.43, F + h - jag[i] * 0.8, F + h, tone(i)));
    for (const [dx, z, s, yaw] of [[-0.5, a + 0.3, 0.26, 20], [-0.9, e - 0.4, 0.2, 60], [0.4, e - 0.3, 0.3, -25], [-0.6, a + 1.1, 0.22, 45], [-1.2, a + 0.8, 0.16, 10]]) put({ type: 'box', pos: [x + dx, F + 0.03, z], size: [s, 0.09, s * 0.7], yaw, color: tone(yaw), collide: false });
  }

  // ------------------------------------------------------------ the garden court, and what hangs outside
  const yard = [], y = (...list) => list.forEach((n) => yard.push({ id: id(`court-${yard.length + 1}`), ...n }));
  {
    const [x0, z0, x1, z1] = [COURT[0] + 0.1, COURT[1] + 0.1, COURT[2] - 0.1, COURT[3] - 0.1];
    y(drawn(x0, z0, x1, z1, F, F + 0.045, C.stone)); // over the doors' thresholds
    // the suites' terraces are boarded, the diners' half flagged
    for (const [a, b2] of [[x0 + 1.5, 262.1], [267.3, 272.1]]) for (let i = 0; i < 9; i++) y(drawn(a, z0 + 0.1 + i * 0.37, b2, z0 + 0.43 + i * 0.37, F + 0.045, F + 0.07, i % 3 ? '#86684b' : '#7a5e44'));
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) y(drawn(x0 + 0.3 + i * 1.2, 188 + j * 1.15, x0 + 1.5 + i * 1.2, 189.15 + j * 1.15, F + 0.045, F + 0.057, '#978d7a'));
    y(hung(SIDES.s(PARTS[1]), 'blade-sign-hanger', 300.15, F + 4.25, 0.02, { colors: { board: '#39404a' } }));
  }

  const count = new Map();
  const furniture = GROUND.rooms.flatMap((r) => (r.things ?? []).filter((t) => t.prefab).map((t) => {
    const k = `${r.key}-${t.prefab}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    return prefab(t.prefab, t.at[0], t.at[1], { id: id(`${k}-${count.get(k)}`), ...(t.yaw ? { yaw: t.yaw } : {}), ...(/clothes-rail|mannequin/.test(t.prefab) ? { colors: CLOTH[r.key] } : {}), ...(t.prefab === 'office-safe' ? { loot: { container: t.prefab, mix: { blend: 'private-safe' }, searched: 'office-safe-open' } } : {}) }, F + (r.key === 'court' ? 0.045 : 0));
  }));
  return group('Hotel inside', [group('Hotel walls', [...walls, ...skins, ...bands]), group('Hotel shell', shell), group('Hotel fittings', deco), group('Hotel court', yard), group('Hotel furniture', furniture)]);
}
