// Downtown's department store, built for scripts/gen-downtown.mjs from the plan the user approved
// (scripts/downtown-store-plan.mjs: rooms, ways through and every piece are read from there, so change the
// plan, not this builder). Two open floors, solid round and over them; the grand hall is open through both,
// with the escalators in it. The facade's trims, upstairs and roof are the generator's. LOOK gives each room its
// paint, dado and floor, FIT what is fixed in it, TUBES the brass pipes that lead from the tills to the
// cash room. The loot pass and the lighting come later. Map meters.
import { hung, SIDES } from './downtown-exteriors.mjs';
import { STREET as F } from './downtown-river-plan.mjs';
import { CHUTE, ESCALATOR, FOOT, STAIR, STORE, WELL } from './downtown-store-plan.mjs';
import { along, box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { linings } from './mapkit/linings.mjs';
import { railing } from './mapkit/railing.mjs';
import { planSegments, roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

/** The ground floor's ceiling, the second floor and its ceiling. */
const CEIL = F + 3.6, UP = F + 4, TOP = UP + 3.6;
const C = { inside: '#4d3c30', door: '#5e4332', steel: '#6a7177', iron: '#2f3438', glass: '#a8c8d8', lamp: '#f3ecd6', ceiling: '#cfcabb', plaster: '#ddd6c5', brass: '#b08d45', walnut: '#4f382b', oak: '#7c5d43', blue: '#39506b', concrete: '#8b8c88', stone: '#c4bba6', hazard: '#c9a53a', sky: '#dbe7ea' };
/** A room's walls, the band low on them, its floor, and a second color where the floor is laid in squares. */
const LOOK = {
  grand: ['#dbd2bd', '#9c8c74', '#cbc2ae', '#a59a86'], food: ['#d3d6c6', '#4f6b5a', '#d0cbbd', '#6f7f72'], salon: ['#bfb0a8', C.walnut, '#7c6a62'], workroom: ['#c9c5b6', C.oak, '#8a7a66'], vault: ['#a9b4b8', '#6f7d84', '#858d90'],
  travel: ['#c8bfa4', '#5f6b4a', '#8a7156'], crossing: ['#bdb9ac', '#77736a', C.concrete], stock: ['#bdb9ac', '#77736a', C.concrete], dock: ['#b5b2a7', '#77736a', C.concrete], stair: ['#bdb9ac', '#77736a', C.concrete],
  landing: ['#dbd2bd', '#9c8c74', '#8a6f58'], toys: ['#cdb98a', '#8a3b34', '#7f6a52'], tea: ['#b9c4b4', '#5d7566', '#8d7459'], furniture: ['#c9bda6', C.oak, '#75604c'], staff: ['#c3c1b4', '#77736a', '#8a8d8a'], packing: ['#c3bfb1', '#7f7460', '#8d877b'], cash: ['#b3b89f', '#4d5a44', '#5f5a49'],
};
/** Rooms lit by hanging lamps rather than tubes. */
const HANGING = new Set(['grand', 'salon', 'landing', 'toys', 'tea', 'furniture']);

const [GROUND, UPPER] = STORE.floors;
const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const inside = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
const height = (d) => ({ outside: d.w > 2.9 ? 2.9 : 2.5, door: 2.2, locked: 2.2, gate: 2.4, open: d.w > 2.5 ? 2.8 : 2.4 })[d.style];
/** A plan's wide window as the panes a facade would have, each under its own awning. */
const panes = GROUND.windows.flatMap((w) => { const n = Math.round(w.w / 3.4) || 1, each = Math.min(3, w.w / n - 0.4); return Array.from({ length: n }, (_, i) => { const at = ((i + 0.5) / n - 0.5) * w.w; return { ...w, w: each, ...(w.axis === 'x' ? { x: w.x + at } : { z: w.z + at }) }; }); });
const PANE = [0.55, 3];

/** Each floor's spaces. Upstairs, the landing, its turn and the well are one space, so only rails part them. */
const spaces = (f, y) => f.rooms.filter((r) => r.kind !== 'sealed').map((r) => ({ r: r.rect, yb: y, yt: y + 3.6, key: r.kind === 'stairwell' ? 'stair' : ['turn', 'well'].includes(r.key) ? 'landing' : r.key, well: r.key === 'well' }));
const LOW = spaces(GROUND, F), HIGH = spaces(UPPER, UP);

/** The building's parts in downtown-plan.mjs, as outer faces: west wing, avenue front, the block behind, the dock. */
export const STORE_PARTS = [[247.9, 91.14, 261.9, 149.1], [261.9, 124.9, 302.1, 149.1], [261.9, 99.82, 288.1, 124.9], [288.1, 112.9, 302.1, 124.9]];
/** Curtained windows, drawn on solid wall: [part, side, where along it]. */
const BLIND = [[0, 'w', 96], [0, 'w', 101], [0, 'w', 106], [0, 'w', 111], [0, 'w', 116], [0, 'w', 122], [2, 'n', 265], [2, 'n', 270], [2, 'n', 275], [2, 'n', 280], [2, 'n', 285], [2, 'e', 103], [2, 'e', 108]];
const faceOf = (k) => (side) => {
  const r = STORE_PARTS[k], [axis, c, a, b, s] = { n: ['x', r[1], r[0], r[2], -1], s: ['x', r[3], r[0], r[2], 1], w: ['z', r[0], r[1], r[3], -1], e: ['z', r[2], r[1], r[3], 1] }[side];
  const on = (d) => { const [q, t] = line(d), [x, z] = axis === 'x' ? [t, c + s * 0.5] : [c + s * 0.5, t]; return d.axis === axis && Math.abs(q - c) < 0.15 && t > a && t < b && !STORE_PARTS.some((p) => inside(p, x, z)); };
  return [
    ...GROUND.doors.filter((d) => d.style === 'outside' && on(d)).map((d) => ({ at: line(d)[1], width: d.w, bottom: 0, top: height(d) })),
    ...panes.filter(on).map((w) => ({ at: line(w)[1], width: w.w, bottom: PANE[0], top: PANE[1], glass: C.glass })),
    ...BLIND.filter(([p, q]) => p === k && q === side).map(([, , at]) => ({ at, width: 1.8, bottom: 1.1, top: 2.9, glass: C.glass, blind: true })),
  ];
};
export const storeFaces = Object.fromEntries(STORE_PARTS.map((_, k) => [k, faceOf(k)]));
/** Where along each part's sides its outside doors are, as the shares downtown-plan.mjs gives them. */
export const storeDoors = (k) => 'snwe'.split('').flatMap((side) => {
  const r = STORE_PARTS[k], [a, b] = 'ns'.includes(side) ? [r[0], r[2]] : [r[1], r[3]];
  return faceOf(k)(side).filter((o) => !o.glass).map((o) => [side, (o.at - a) / (b - a)]);
});

/** The air tubes, each run as [height over its floor's ceiling, points]: the tills' to the riser by the crossing, then up to the cash room. */
const RISER = [283.5, 126];
const TUBES = [
  [CEIL, [[261.5, 146.8], [283.5, 146.8], RISER]], [CEIL, [[297.6, 146.8], [283.78, 146.8]]], [CEIL, [[273, 125.5], [283.5, 125.5]]],
  [TOP, [RISER, [283.5, 134.1], [297.4, 134.1], [297.4, 137.6]]], [TOP, [[272.6, 125.5], [283.5, 125.5], [283.5, 125.72]]],
];

/** What is fixed in a room: `put` takes nodes, `hang` a wall piece at [side, along it, up], `rug` a carpet. */
const FIT = {
  grand: ({ rug }) => { rug([271.4, 139.6, 274.6, 145.8], C.blue); },
  food: ({ put }) => { for (const x of [250.6, 256]) put(drawn(x - 0.9, 141.9, x + 0.9, 142.1, F + 2.5, F + 3, '#4f6b5a'), drawn(x - 0.7, 141.98, x - 0.68, 142.02, F + 3, CEIL, C.iron), drawn(x + 0.68, 141.98, x + 0.7, 142.02, F + 3, CEIL, C.iron)); },
  salon: ({ rug, hang }) => { rug([249.6, 126.4, 261, 132.8], '#8f5f5a'); hang('portrait-gilt', 'n', 254.6); },
  workroom: ({ hang }) => hang('notice-board', 'n', 262.4),
  travel: ({ put, hang }) => { hang('wall-poster', 'n', 289.2); put(drawn(284.14, 140.1, 284.16, 141.9, F + 1.3, F + 2.5, '#5f7d5a')); },
  stock: ({ put }) => put(drawn(289, 129.2, 301.6, 129.3, F + 0.03, F + 0.045, C.hazard)),
  dock: ({ put, hang }) => { put(drawn(292.9, 113.2, 293, 122.8, F + 0.03, F + 0.045, C.hazard), drawn(297.8, 113.2, 297.9, 122.8, F + 0.03, F + 0.045, C.hazard)); hang('notice-board', 'e', 121.4); },
  landing: ({ rug }) => rug([271.4, 127, 274.6, 130.8], C.blue),
  toys: ({ rug }) => rug([262.8, 132, 267.2, 148.2], '#5f7d8a'),
  tea: ({ hang }) => hang('wall-art-triptych', 'e', 144.2),
  furniture: ({ rug, hang }) => { rug([278.9, 141.6, 282.4, 146.4], '#6a4f43'); rug([284, 145.2, 288, 148], '#5a6358'); hang('framed-painting', 'e', 146.6); },
  cash: ({ hang }) => hang('notice-board', 'e', 141.4),
  staff: ({ hang }) => hang('notice-board', 's', 286.6),
};

/** The store in `b`, its building in downtown-plan.mjs. */
export function store(b) {
  const id = (s) => `ds-${s}`;
  const ids = (name, list) => list.map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n }));
  const op = (d, y, h, extra = {}) => ({ axis: d.axis, c: line(d)[0], at: line(d)[1], w: d.w, y, h, ...extra });
  const look = (key) => LOOK[key];
  const walls = [[GROUND, LOW, F, 'wall'], [UPPER, HIGH, UP, 'up-wall']].flatMap(([f, rooms, y, name]) => {
    // the crossing and the stair it's the foot of are one space
    const key = (x, z) => { const k = rooms.find(({ r }) => inside(r, x, z))?.key ?? null; return k === 'crossing' ? 'stair' : k; };
    // a way between two parts of one space has no wall to be cut in
    const real = f.doors.filter((d) => { const [x, z] = [d.x, d.z], e = 0.2; return d.axis === 'x' ? key(x, z - e) !== key(x, z + e) : key(x - e, z) !== key(x + e, z); });
    return ids(name, roomWalls({
      rooms,
      segs: planSegments({ xs: rooms.flatMap(({ r }) => [r[0], r[2]]), zs: rooms.flatMap(({ r }) => [r[1], r[3]]), spaceAt: key, yb: y, yt: y + 3.6 }),
      openings: [
        ...real.map((d) => (d.style === 'locked' ? op(d, y, 2.2, { door: { color: C.steel, name: 'Fur vault', key: 'fur-vault-key' } }) : op(d, y, height(d), d.style === 'door' ? { door: { color: C.door } } : {}))),
        ...(f === GROUND ? panes.map((w) => op(w, y + PANE[0], PANE[1] - PANE[0], { glass: C.glass })) : f.windows.map((w) => op(w, y + 0.95, 1.9, { glass: C.glass }))),
      ],
      inside: C.inside, outside: b.wall,
    }));
  });
  const all = [...LOW, ...HIGH];
  const skins = ids('lining', linings({ walls, rooms: all, paint: (r) => look(r.key)[0] }));
  const bands = all.filter((r) => !r.well).flatMap((r, k) => wallTrims({ walls: walls.filter((w) => Math.abs(w.pos[1] - r.yb) < 0.1), spaces: [r], ground: -99, id: id(`band-${k + 1}`), dado: look(r.key)[1], trim: 'none' }).filter((n) => n.color === look(r.key)[1]));

  // ------------------------------------------------------------ the mass: round the ground floor, between the floors, round and over the second
  const shell = [], lay = (name, rects, holes, y0, y1, color, extra) => shell.push(...ids(name, union(rects, holes, y0, y1, color, extra)));
  const flat = { collide: false };
  const well = [WELL[0] + 0.1, WELL[1], WELL[2] - 0.1, WELL[3] - 0.1], shaft = out(STAIR, -0.1);
  lay('round', STORE_PARTS, LOW.map(({ r }) => out(r, 0.1)), F, CEIL, b.wall);
  lay('between', STORE_PARTS, [well, shaft, CHUTE], CEIL, UP, b.wall);
  lay('round-up', STORE_PARTS, HIGH.map(({ r }) => out(r, 0.1)), UP, TOP, b.wall);
  b.parts.slice(0, 4).forEach(({ h }, k) => shell.push(box(...STORE_PARTS[k], TOP, h, b.wall, { id: id(`over-${k + 1}`) })));

  const deco = [];
  const put = (...list) => list.forEach((n) => deco.push({ id: id(`fit-${deco.length + 1}`), ...n }));
  for (const [k, { r, yb: y, yt, key, well: open }] of all.entries()) {
    const [x0, z0, x1, z1] = r, [, , floor, second] = look(key), low = y === F;
    if (key === 'stair' && !low) continue;
    if (!open && !(key === 'stair')) lay(`floor-${k + 1}`, [r], key === 'packing' ? [CHUTE] : [], y, y + 0.03, floor, flat);
    if (key === 'stair') lay(`floor-${k + 1}`, [[x0, z1 - 1, x1, z1]], [], y, y + 0.03, floor, flat);
    else lay(`ceiling-${k + 1}`, [r], key === 'grand' ? [well] : key === 'stock' ? [CHUTE] : [], yt - 0.03, yt, key === 'grand' || key === 'landing' ? C.plaster : C.ceiling, flat);
    if (second) for (let x = x0 + 0.1, i = 0; x < x1 - 0.3; x += 1.1, i++) for (let z = z0 + 0.1, j = 0; z < z1 - 0.3; z += 1.1, j++) if ((i + j) % 2) put(drawn(x, z, Math.min(x + 1.1, x1 - 0.1), Math.min(z + 1.1, z1 - 0.1), y + 0.03, y + 0.04, second));
    if (open || key === 'stair' || (key === 'landing' && z0 > 130)) continue;
    const hang = (piece, side, at, up = 0) => { const d = 0.13, [x, z, yaw] = { n: [at, z0 + d, 0], s: [at, z1 - d, 180], w: [x0 + d, at, 90], e: [x1 - d, at, -90] }[side]; put(prefab(piece, x, z, yaw ? { yaw } : {}, y + up)); };
    FIT[key]?.({ put, hang, rug: (q, color) => put(drawn(...q, y + 0.03, y + 0.055, color)) });
    // lamps, drawn: the light is the map's lighting pass
    const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / 4.6)), Math.max(1, Math.round((z1 - z0) / 4.6))], [a, c] = x1 - x0 >= z1 - z0 ? [0.8, 0.13] : [0.13, 0.8];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [x, z] = [x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz];
      if ((key === 'grand' && inside(out(WELL, 0.6), x, z)) || (['stock', 'packing'].includes(key) && inside(out(CHUTE, 0.9), x, z))) continue;
      if (HANGING.has(key)) put(drawn(x - 0.015, z - 0.015, x + 0.015, z + 0.015, y + 2.95, yt - 0.03, C.brass), { type: 'cylinder', pos: [x, y + 2.72, z], radius: 0.24, height: 0.23, sides: 8, color: C.lamp, collide: false }, { type: 'cylinder', pos: [x, y + 2.95, z], radius: 0.1, height: 0.06, sides: 8, color: C.brass, collide: false });
      else put(drawn(x - a, z - c, x + a, z + c, yt - 0.1, yt - 0.03, C.steel), drawn(x - a + 0.03, z - c + 0.03, x + a - 0.03, z + c - 0.03, yt - 0.12, yt - 0.1, C.lamp));
    }
  }

  // ------------------------------------------------------------ the grand hall: its columns, the well's edge, the skylight and the escalators
  for (const t of GROUND.rooms.find((r) => r.key === 'grand').things.filter((q) => !q.prefab && !q.name)) {
    const [x, z] = [(t.rect[0] + t.rect[2]) / 2, (t.rect[1] + t.rect[3]) / 2];
    put({ type: 'cylinder', pos: [x, F, z], radius: 0.36, height: CEIL - F, sides: 10, color: C.plaster }, drawn(x - 0.44, z - 0.44, x + 0.44, z + 0.44, F + 0.05, F + 0.32, C.walnut), drawn(x - 0.46, z - 0.46, x + 0.46, z + 0.46, CEIL - 0.3, CEIL - 0.03, C.brass));
  }
  const [wx0, wz0, wx1, wz1] = well;
  for (const q of [[wx0, wz0, wx1, wz0 + 0.03], [wx0, wz1 - 0.03, wx1, wz1], [wx0, wz0 + 0.03, wx0 + 0.03, wz1 - 0.03], [wx1 - 0.03, wz0 + 0.03, wx1, wz1 - 0.03]]) if (q[1] > wz0) put(drawn(...q, CEIL - 0.06, UP - 0.02, C.plaster));
  put(drawn(wx0 + 0.6, wz0 + 0.6, wx1 - 0.6, wz1 - 0.6, TOP - 0.06, TOP - 0.03, C.sky));
  for (let i = 0; i <= 4; i++) { const x = wx0 + 0.6 + ((wx1 - wx0 - 1.3) * i) / 4; put(drawn(x, wz0 + 0.5, x + 0.1, wz1 - 0.5, TOP - 0.14, TOP - 0.06, C.brass)); }
  for (let i = 0; i <= 4; i++) { const z = wz0 + 0.6 + ((wz1 - wz0 - 1.3) * i) / 4; put(drawn(wx0 + 0.5, z, wx1 - 0.5, z + 0.1, TOP - 0.12, TOP - 0.08, C.brass)); }
  const stairs = [], [ex0, ez0, ex1, ez1] = ESCALATOR, side = 0.15, mid = (ex0 + ex1) / 2, run = ez1 - ez0, rise = UP - F;
  const lanes = [[ex0 + side, mid - side / 2], [mid + side / 2, ex1 - side]];
  lanes.forEach(([a, c], i) => {
    stairs.push({ id: id(`escalator-${i + 1}`), type: 'stairs', pos: [(a + c) / 2, F, (ez0 + ez1) / 2], yaw: 180, size: [c - a, rise, run], steps: 20, color: '#565d62' });
    for (const x of [a, c - 0.05]) put(along([x + 0.025, F + 0.08, ez1], [x + 0.025, UP + 0.08, ez0], 0.05, 0.05, C.hazard));
  });
  // their sides: solid in steps under a sloped panel and its rubber rail, over the landing's edge at the top
  for (const [i, x] of [ex0, mid - side / 2, ex1 - side].entries()) {
    for (let s = 0; s < 8; s++) { const [z1, z0] = [ez1 - (run * s) / 8, ez1 - (run * (s + 1)) / 8], y = F + (rise * (s + 0.5)) / 8; stairs.push(box(x, z0, x + side, z1, F, y + 0.85, C.steel, { id: id(`escalator-side-${i + 1}-${s + 1}`), invisible: true })); }
    const c = x + side / 2;
    stairs.push({ id: id(`escalator-panel-${i + 1}`), type: 'hull', pos: [c, F, ez1], color: '#8f9694', points: [-side / 2, side / 2].flatMap((d) => [[d, 0, 0.35], [d, 0.95, 0.35], [d, 0.95, 0], [d, rise + 0.95, -run], [d, 0, -run]]) });
    put(along([c, F + 1.0, ez1], [c, UP + 1.0, ez0], side + 0.04, 0.08, C.iron), drawn(c - side / 2 - 0.02, ez1, c + side / 2 + 0.02, ez1 + 0.38, F + 0.95, F + 1.03, C.iron));
  }
  stairs.push(...railing(id('well-rail-west'), [wx0, WELL[1] - 0.05], [ex0 - 0.03, WELL[1] - 0.05], UP, C.brass), ...railing(id('well-rail-east'), [ex1 + 0.03, WELL[1] - 0.05], [WELL[2] + 0.05, WELL[1] - 0.05], UP, C.brass), ...railing(id('well-rail-turn'), [WELL[2] + 0.05, WELL[1] + 0.05], [WELL[2] + 0.05, 135.9], UP, C.brass));

  // ------------------------------------------------------------ the staff stair, folded: in at the south end on both floors
  {
    const [x0, z0, x1, z1] = shaft, LANE = 1.85, half = rise / 2, za = z0 + 1.95, zb = z1 - 0.95, flight = (k, x, y, yaw, more) => stairs.push({ id: id(`stair-flight-${k}`), type: 'stairs', pos: [x, y, (za + zb) / 2], size: [LANE, half, zb - za], ...(yaw ? { yaw } : {}), steps: 11, color: C.steel, ...more });
    flight(1, x0 + LANE / 2, F, 180); flight(2, x1 - LANE / 2, F + half, 0);
    stairs.push(box(x0, z0, x1, za, F, F + half, C.concrete, { id: id('stair-half') }), box(x1 - LANE, za, x1, z1, F, F + half, C.concrete, { id: id('stair-under') }), box(x0 + LANE, za, x1 - LANE, zb, F, UP + 0.95, C.concrete, { id: id('stair-spine') }));
    stairs.push(box(x1 - LANE, zb, x1, z1, F + half, UP, C.concrete, { id: id('stair-head') }), box(x0, zb, x1 - LANE, z1, CEIL, UP, C.concrete, { id: id('stair-lintel') }));
    stairs.push(...railing(id('stair-rail'), [x0, zb - 0.02], [x1 - LANE - 0.32, zb - 0.02], UP, C.iron));
    put(along([x0 + 0.07, F + 0.95, zb], [x0 + 0.07, F + half + 0.95, za], 0.05, 0.06, C.iron), along([x1 - 0.07, F + half + 0.95, za], [x1 - 0.07, UP + 0.95, zb], 0.05, 0.06, C.iron), drawn(x0, z0, x1, z1, TOP - 0.03, TOP, C.ceiling));
  }

  // ------------------------------------------------------------ the parcel chute: a steel hopper upstairs, open to the west, and its skirt under the stock room's ceiling (short: a body standing on the heap must clear it, or it is trapped)
  {
    const [x0, z0, x1, z1] = CHUTE, t = 0.06;
    for (const [y0, y1, open] of [[UP, UP + 0.85, true], [CEIL - 0.3, CEIL, false]]) for (const q of [[x0 - t, z0 - t, x1 + t, z0], [x0 - t, z1, x1 + t, z1 + t], [x1, z0, x1 + t, z1], ...(open ? [] : [[x0 - t, z0, x0, z1]])]) stairs.push(box(...q, y0, y1, C.steel, { id: id(`chute-${stairs.length}`) }));
    put(drawn(x0 - 0.35, z0, x0 - 0.02, z1, UP + 0.03, UP + 0.045, C.hazard));
  }

  // ------------------------------------------------------------ the air tubes, three abreast, with a brass collar every few meters
  for (const [top, pts] of TUBES) for (let i = 1; i < pts.length; i++) {
    const [[ax, az], [bx, bz]] = [pts[i - 1], pts[i]], flatX = az === bz, y = top - 0.26, [lo, hi] = flatX ? [Math.min(ax, bx), Math.max(ax, bx)] : [Math.min(az, bz), Math.max(az, bz)], c = flatX ? az : ax;
    const on = (p, q, n0, n1, y0, y1, color) => put(flatX ? drawn(p, c + n0, q, c + n1, y0, y1, color) : drawn(c + n0, p, c + n1, q, y0, y1, color));
    for (const n of [-0.13, 0, 0.13]) on(lo - 0.13, hi + 0.13, n - 0.04, n + 0.04, y - (flatX ? 0 : 0.012), y + (flatX ? 0.08 : 0.068), C.brass);
    for (let t = lo + 1; t < hi - 0.4; t += 2.6) on(t, t + 0.1, -0.2, 0.2, y - 0.03, y + 0.1, C.walnut);
  }
  // down to each till, through the floor by the crossing, and down to the desk they end at
  for (const [x, z, y0, y1] of [[261.5, 146.8, F + 1.2, CEIL - 0.2], [273, 125.5, F + 1.2, CEIL - 0.2], [297.6, 146.8, F + 1.2, CEIL - 0.2], [272.6, 125.5, UP + 1.2, TOP - 0.2], [RISER[0], RISER[1], CEIL - 0.26, CEIL], [RISER[0], RISER[1], UP, TOP - 0.2], [297.4, 137.6, UP + 2, TOP - 0.2]]) for (const n of [-0.13, 0, 0.13]) put(drawn(x + n - 0.035, z - 0.035, x + n + 0.035, z + 0.035, y0, y1, C.brass));

  // the dock's shutter, rolled up over its door, and the cash room's grille, folded back
  const gate = GROUND.doors.find((d) => d.style === 'outside' && d.z === FOOT[1]), [g0, g1] = [gate.x - gate.w / 2, gate.x + gate.w / 2];
  put(drawn(g0 - 0.1, FOOT[1] + 0.12, g1 + 0.1, FOOT[1] + 0.45, F + 2.95, F + 3.4, C.steel));
  for (const x of [g0 - 0.1, g1]) put(drawn(x, FOOT[1] + 0.12, x + 0.1, FOOT[1] + 0.2, F + 0.03, F + 2.95, C.steel));
  {
    const d = UPPER.doors.find((q) => q.style === 'gate'), [a, e] = [d.z - d.w / 2, d.z + d.w / 2];
    for (const z of [a, e - 0.06]) put(drawn(d.x - 0.13, z, d.x + 0.13, z + 0.06, UP + 0.03, UP + 2.4, C.iron));
    for (const [i, y] of [0.1, 1.1, 2.15].entries()) stairs.push(box(d.x + 0.15, e + 0.05, d.x + 0.2, e + 1.3, UP + y, UP + y + 0.06, C.iron, { id: id(`grille-bar-${i + 1}`) }));
    for (let i = 0; i < 8; i++) stairs.push(box(d.x + 0.16, e + 0.06 + i * 0.17, d.x + 0.19, e + 0.1 + i * 0.17, UP + 0.04, UP + 2.3, C.iron, { id: id(`grille-${i + 1}`) }));
  }

  const street = [{ id: id('sign-food'), ...hung(SIDES.s(STORE_PARTS[0]), 'blade-sign-basket', 256.6, F + 4.25, 0.02, { colors: { board: '#3f5a4a' } }) }, prefab('box-van-closed', 293.6, 108.2, { id: id('truck'), yaw: 180 }, F)];
  const count = new Map();
  const furniture = [[GROUND, F], [UPPER, UP]].flatMap(([f, y]) => f.rooms.flatMap((r) => (r.things ?? []).filter((t) => t.prefab).map((t) => {
    const k = `${r.key}-${t.prefab}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    const loot = t.prefab === 'deposit-boxes' ? { loot: { container: t.prefab, mix: { blend: 'deposit-box', empty: 0.4 }, searched: 'deposit-boxes-open' } } : {};
    return prefab(t.prefab, t.at[0], t.at[1], { id: id(`${k}-${count.get(k)}`), ...(t.yaw ? { yaw: t.yaw } : {}), ...loot }, y);
  })));
  return group('Department store inside', [group('Store walls', [...walls, ...skins, ...bands]), group('Store shell', shell), group('Store stairs', stairs), group('Store fittings', deco), group('Store furniture', furniture), group('Store street', street)]);
}
