// Downtown's construction site, built for scripts/gen-downtown.mjs from the plan the user approved
// (scripts/downtown-site-plan.mjs: rooms, ways through and every piece are read from there, so change the
// plan, not this builder). A concrete frame of two walkable decks over an open ground floor: blockwork
// between the slabs, three ways up, drops down every edge, and the hoist whose gate the switch in site
// power frees. The earth and the crane are the generator's. The loot pass and the lighting come later.
// Map meters.
import { FALLEN, FENCE, FOOT, GROUND, HOIST, SCAFFOLD_EAST, SCAFFOLD_WEST, SECOND, SHAFT, STAIR, THIRD, TOP, YARD } from './downtown-site-plan.mjs';
import { STREET as F } from './downtown-river-plan.mjs';
import { linings } from './mapkit/linings.mjs';
import { paint } from './mapkit/lettering.mjs';
import { along, box, drawn, group, prefab, yawAlongX } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { fullGaps, roomWalls, segments, union } from './mapkit/rooms.mjs';

const STOREY = 3.2, SLAB = 0.3, UP = F + STOREY, HIGH = UP + STOREY, WALL = STOREY - SLAB;
/** How high the blockwork has got on the third deck. */
const LAID = 2.6;
const C = { concrete: '#a7a39a', joint: '#8d897f', block: '#a37a66', block2: '#a98573', steel: '#8d9296', iron: '#2f3438', ply: '#b08a58', rail: '#c98a2e', bar: '#7a4a32', plank: '#a5824f', lamp: '#f3ecd6', cable: '#c9a53a', white: '#d8d3c2' };
/** The finished rooms' paint and floor; the rest is bare block on bare concrete. */
const LOOK = { office: ['#cfcabb', '#7d7f7a'], canteen: ['#c9cdbd', '#8a7f6a'], lobby: ['#c4beb0', '#99948a'], tools: [C.ply, '#77736a'], power: ['#b3b8b6', '#6f7270'], survey: [C.ply, '#9a7a4c'] };
const PIECE = {
  props: ['slab-props'], blocks: ['block-pallet'], glass: ['glass-stillage'], ducts: ['duct-stack'], form: ['column-form'], boards: ['board-stack'], beams: ['steel-beams'], 'steel mats': ['steel-mats'], level: ['survey-level'],
  panels: ['concrete-wall-panel', 90], 'mixer truck': ['mixer-truck'], 'wheel wash': ['wheel-wash'], container: ['shipping-container-sealed'], scaffold: ['scaffold-bay'], pier: ['footing-pier'],
};
/** How far a piece's middle stands in front of its own origin. */
const SHIFT = { 'plan-chest': 0.2, 'mini-excavator': 0.9 };
const id = (s) => `site-${s}`.replaceAll('.', '-');
const ids = (name, list) => list.map((n, k) => ({ ...n, id: id(`${name}-${k + 1}`) }));
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const mid = ([x0, z0, x1, z1]) => [(x0 + x1) / 2, (z0 + z1) / 2];
const within = (r, t) => r[0] >= t[0] && r[1] >= t[1] && r[2] <= t[2] && r[3] <= t[3];
const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);

const LEVELS = [
  { f: GROUND, y: F, h: WALL, name: 'ground' }, { f: SECOND, y: UP, h: WALL, name: 'second', only: TOP }, { f: THIRD, y: HIGH, h: LAID, name: 'third', only: TOP },
];

/** Halls run into each other: no wall on an edge two of them share, as the plan's sheet draws it. */
const openEdges = (halls) => halls.flatMap((a, i) => halls.slice(i + 1).flatMap((b) => [['x', 1, 0], ['z', 0, 1]].flatMap(([axis, k, j]) => {
  const c = [[a, b], [b, a]].map(([p, q]) => (p.rect[k + 2] === q.rect[k] ? q.rect[k] : null)).find((v) => v !== null), [from, to] = [Math.max(a.rect[j], b.rect[j]), Math.min(a.rect[j + 2], b.rect[j + 2])];
  return c !== undefined && to > from ? [{ axis, c, a: from, b: to }] : [];
})));
/** A deck's blockwork; what stands open to the sky has none. */
function wallsOf({ f, y, h, name, only }) {
  const inside = f.rooms.filter((r) => !only || within(r.rect, only)), open = openEdges(inside.filter((r) => r.kind === 'hall'));
  const rooms = inside.map((r, k) => ({ r: r.rect, yb: y, yt: y + h, key: r.key ?? `bare-${k}` }));
  const has = (d) => { const [c, at] = line(d); return !only || (d.axis === 'x' ? c >= only[1] && c <= only[3] && at > only[0] && at < only[2] : c >= only[0] && c <= only[2] && at > only[1] && at < only[3]); };
  const doors = f.doors.filter(has).filter((d) => { const [c, at] = line(d); return !open.some((g) => g.axis === d.axis && g.c === c && at > g.a && at < g.b); });
  const openings = doors.filter((d) => !d.full).map((d) => {
    const [c, at] = line(d), leaf = d.style === 'door' || !d.style;
    return { axis: d.axis, c, at, w: d.w, y, h: leaf ? 2.2 : 2.4, ...(leaf ? { door: { color: '#6f7f86' } } : {}) };
  });
  const walls = roomWalls({ rooms, openings, segs: segments(rooms, [...fullGaps(doors), ...open]), inside: C.block2, outside: C.block });
  const skins = linings({ walls, rooms, paint: (r) => LOOK[r.key]?.[0] });
  const floors = rooms.filter((r) => LOOK[r.key]).flatMap((r) => union([r.r], [], y, y + 0.03, LOOK[r.key][1], { collide: false }));
  return [...ids(`${name}-wall`, walls), ...ids(`${name}-skin`, skins), ...ids(`${name}-floor`, floors)];
}

/** The slabs, each a hole short: the stair, the shaft's (never one over another) and the fallen bay's. */
function decks() {
  const [sx0, , sx1, sz1] = STAIR, stairHole = [sx0 + 0.1, STAIR[1] + 0.1, sx1 - 0.1, sz1 - 1.4], shaft = (a, b) => [SHAFT[0] + 0.1, a, SHAFT[2] - 0.1, b];
  const fallen = [FALLEN[0] - 0.6, FALLEN[1] - 0.9, FALLEN[2] + 0.6, FALLEN[3]], [low, high] = [shaft(42.4, 44.4), shaft(SHAFT[1] + 0.1, 42.4)];
  const ledge = THIRD.rooms.find((r) => r.rect[3] > TOP[3]).rect;
  const slab = (rects, holes, y) => union(rects, holes, y - SLAB, y, C.concrete);
  const n = [
    ...ids('slab-second', slab([out(FOOT, 0.1)], [stairHole, low, fallen], UP)),
    ...ids('slab-third', slab([out(TOP, 0.1), ledge], [stairHole, high], HIGH)),
    ...ids('slab-ground', union([out(FOOT, 0.1)], GROUND.rooms.filter((r) => LOOK[r.key]).map((r) => r.rect), F, F + 0.03, '#99958b', { collide: false })),
  ];
  const put = (...list) => list.forEach((q) => n.push({ id: id(`deck-${n.length + 1}`), ...q }));
  // the pour's joint round each slab's edge: a strip a side, never a sheet, which would lie across the stair and the shaft too
  for (const [r, y] of [[FOOT, UP], [TOP, HIGH]]) {
    const [[a, b, c, d], [e, f, g, h]] = [out(r, 0.115), out(r, 0.1)];
    for (const s of [[a, b, c, f], [a, h, c, d], [a, f, e, h], [g, f, c, h]]) put(drawn(...s, y - 0.2, y - 0.16, C.joint));
  }
  // planks laid over the shaft on the second deck, between the joists: the slab there reads as boarded
  for (let i = 0; i < 6; i++) put(drawn(SHAFT[0] + 0.14, 36.3 + i, SHAFT[2] - 0.14, 37.2 + i, UP, UP + 0.02, C.plank));
  put(drawn(SHAFT[0] + 0.14, 44.44, SHAFT[2] - 0.14, 44.54, UP, UP + 0.02, C.cable), drawn(SHAFT[0] + 0.14, 42.44, SHAFT[2] - 0.14, 42.54, HIGH, HIGH + 0.02, C.cable));
  // bars standing out of the broken edge
  for (let i = 0; i < 7; i++) { const x = fallen[0] + 0.5 + i * 0.7; put(along([x, UP - 0.12, fallen[1] + 0.05], [x + (i % 2 ? 0.12 : -0.1), UP - 0.3 - (i % 3) * 0.12, fallen[1] + 0.6], 0.03, 0.03, C.bar)); }
  for (const [x, s] of [[fallen[0], 1], [fallen[2], -1]]) for (let i = 0; i < 9; i++) { const z = fallen[1] + 0.6 + i * 0.95; put(along([x, UP - 0.14, z], [x + s * (0.3 + (i % 3) * 0.08), UP - 0.3 - (i % 2) * 0.1, z + 0.1], 0.03, 0.03, C.bar)); }
  // columns: bare on the terraces' edges for the floor that never came, and as piers on the ground floor's outside
  for (const z of [23, 31, 38.6, 47.4]) for (const x of [FOOT[0] + 0.55, FOOT[2] - 0.55]) n.push(prefab('site-column', x, z, { id: id(`column-${x < 300 ? 'w' : 'e'}-${z}`) }, UP));
  for (const x of [280.55, 288.4, 296.2, 304, 311.6, 319.4, 327.45]) n.push(prefab('site-column', x, FOOT[3] - 0.55, { id: id(`column-s-${x}`) }, UP));
  for (const z of [24, 33, 40, 50.6]) for (const s of [0, 1]) if (!(s === 0 && z === 40)) put(s ? box(FOOT[2] + 0.1, z - 0.3, FOOT[2] + 0.4, z + 0.3, F, UP - SLAB, C.concrete) : box(FOOT[0] - 0.4, z - 0.3, FOOT[0] - 0.1, z + 0.3, F, UP - SLAB, C.concrete));
  for (const x of [284, 292, 308, 319.6, 325]) put(box(x - 0.3, FOOT[3] + 0.1, x + 0.3, FOOT[3] + 0.4, F, UP - SLAB, C.concrete));
  for (const x of [311, 325]) put(box(x - 0.3, 29.7, x + 0.3, 30.3, F, UP - SLAB, C.concrete));
  // the frame carried up through the second storey and to the third deck's wall heads
  for (const z of [24, 32, 37, 45]) for (const [x, s] of [[TOP[0], -1], [TOP[2], 1]]) { if (s > 0 && z > 32) continue; put(s < 0 ? box(x - 0.4, z - 0.3, x - 0.1, z + 0.3, UP, HIGH - SLAB, C.concrete) : box(x + 0.1, z - 0.3, x + 0.4, z + 0.3, UP, HIGH - SLAB, C.concrete)); }
  // starter bars over the third deck's walls
  for (const [x, z] of [[288, 22], [296, 22], [310, 22], [320, 22], [288, 34], [320, 42], [288, 45.8], [320, 45.8]]) for (const [a, b] of [[-0.06, -0.06], [0.06, 0.06], [-0.06, 0.06], [0.06, -0.06]]) put(drawn(x + a - 0.015, z + b - 0.015, x + a + 0.015, z + b + 0.015, HIGH + LAID, HIGH + LAID + 0.8 + a * 2, C.bar));
  // lids: the stair's, and the surveyors' boarded room
  put(box(...out(STAIR, 0.1), HIGH + LAID, HIGH + LAID + 0.2, C.concrete), box(...out(THIRD.rooms.find((r) => r.key === 'survey').rect, 0.2), HIGH + LAID, HIGH + LAID + 0.08, C.ply, {}));
  return group('Site decks', n);
}

/** The stairs: the core's, folded twice over, and the two scaffold towers. */
function stairs() {
  const [x0, z0, x1, z1] = out(STAIR, -0.1), za = z0 + 1.9, zb = z1 - 1.3, m = (x0 + x1) / 2, W = m - 0.1 - x0, half = STOREY / 2, n = [];
  for (const [k, y] of [F, UP].entries()) {
    const under = k ? { thickness: 0.22 } : {}, flight = (s, x, b, yaw) => ({ id: id(`stair-${k + 1}-${s}`), type: 'stairs', pos: [x, b, (za + zb) / 2], size: [W, half, zb - za], yaw, steps: 9, color: C.concrete, ...under });
    n.push(flight('a', x0 + W / 2, y, 180), flight('b', x1 - W / 2, y + half, 0), box(x0, z0, x1, za, k ? y + half - 0.22 : y, y + half, C.concrete, { id: id(`stair-${k + 1}-half`) }));
    if (!k) n.push(box(x1 - W, za, x1, zb, y, y + half, C.concrete, { id: id('stair-under') }));
  }
  n.push(box(m - 0.1, za, m + 0.1, zb, F, HIGH + 1, C.block2, { id: id('stair-spine') }), ...railing(id('stair-rail'), [x0 + 0.05, zb + 0.03], [m - 0.14, zb + 0.03], HIGH, C.rail));
  n.push(prefab('scaffold-stair', FOOT[0] - 0.8, SCAFFOLD_WEST[1] + 2.94, { id: id('scaffold-west'), yaw: 180 }, F), prefab('scaffold-stair', TOP[2] + 0.8, SCAFFOLD_EAST[3] - 2.94, { id: id('scaffold-east') }, UP));
  // a board from each tower's head to the slab's edge
  n.push(box(FOOT[0] - 0.36, SCAFFOLD_WEST[1] + 0.1, FOOT[0] - 0.1, SCAFFOLD_WEST[1] + 1.2, UP - 0.06, UP + 0.02, C.plank, { id: id('scaffold-board-west') }), box(TOP[2] + 0.1, SCAFFOLD_EAST[3] - 1.2, TOP[2] + 0.36, SCAFFOLD_EAST[3] - 0.1, HIGH - 0.06, HIGH + 0.02, C.plank, { id: id('scaffold-board-east') }));
  n.push(prefab('fallen-bay', ...mid(FALLEN), { id: id('fallen-bay') }, F));
  return group('Site stairs', n);
}

/** Guard rails on the open edges, with bays left out: those are the drops. */
function rails() {
  const n = [], run = (name, a, b, y) => n.push(...railing(id(`rail-${name}`), a, b, y, C.rail));
  const [x0, z0, x1, z1] = out(FOOT, -0.04), T = out(TOP, 0);
  run('w1', [x0, z0], [x0, 29], UP); run('w2', [x0, 32.6], [x0, 41], UP); run('w3', [x0, 42.7], [x0, 50], UP); run('w4', [x0, 53.4], [x0, z1], UP);
  run('s1', [x0 + 0.1, z1], [291, z1], UP); run('s2', [294.6, z1], [306, z1], UP); run('s3', [309.4, z1], [321, z1], UP); run('s4', [324.6, z1], [x1, z1], UP);
  run('e1', [x1, z0], [x1, 32.2], UP); run('e2', [x1, 35.6], [x1, 48.6], UP); run('e3', [x1, 52], [x1, z1 - 0.1], UP);
  run('n1', [x0 + 0.1, z0], [284, z0], UP); run('n2', [324, z0], [x1 - 0.1, z0], UP);
  run('t1', [T[0] + 2.1, T[3] - 0.04], [295, T[3] - 0.04], HIGH); run('t2', [313.2, T[3] - 0.04], [317.9, T[3] - 0.04], HIGH);
  run('t3', [300.05, 48.84], [304.2, 48.84], HIGH); run('t4', [300.05, 46.15], [300.05, 48.74], HIGH);
  run('shaft', [SHAFT[2], SHAFT[1] + 0.2], [SHAFT[2], 42.3], HIGH); // the third deck's side of the shaft: the drop is off its north edge
  return group('Site rails', n);
}

/** The hoist, its gate on the third deck, and the switch on the ground that frees it: a clack at the gate, never an alarm. */
function hoist() {
  const [x] = mid(HOIST), gate = THIRD.doors.find((d) => d.style === 'gate'), at = GROUND.rooms.find((r) => r.key === 'power').things.find((t) => t.name === 'HOIST SWITCH').rect, sz = (at[1] + at[3]) / 2, wall = FOOT[0] + 0.115;
  const words = (rows, p, o, face) => rows.flatMap((t, k) => paint(t, { at: [p[0], p[1] - k * 0.17, p[2]], out: o, cell: 0.02, color: C.white, off: 0, depth: 0.008, fine: true })).map((q, i) => ({ ...q, id: id(`${face}-${i + 1}`) }));
  const head = [gate.x, HIGH + 2.3, gate.z + 0.1];
  return group('Site hoist', [
    prefab('materials-hoist', x, TOP[1] - 0.1 - 2.1, { id: id('hoist') }, F),
    { type: 'door', id: id('hoist-gate'), name: 'Hoist gate', pos: [gate.x, HIGH, gate.z + 0.02], yaw: 0, size: [1.96, 2.38], thickness: 0.06, color: C.steel, look: 'cage-gate', rollUp: true, lamp: { pos: [0, 2.44, 0.12], size: [0.26, 0.1, 0.08] } },
    prefab('gate-release', wall, sz, { id: id('hoist-switch'), yaw: 90, switch: { name: 'Hoist power', useTime: 2, rows: [{ opens: id('hoist-gate'), openNoise: 'gate-release' }] } }, F + 1.1),
    drawn(wall, sz - 1.35, wall + 0.02, sz - 0.35, F + 1.42, F + 1.78, '#39506b', { id: id('hoist-plate') }), ...words(['HOIST POWER', 'DECK 3'], [wall + 0.02, F + 1.63, sz - 0.85], [1, 0], 'hoist-word'),
    box(gate.x + 1.35, gate.z + 0.1, gate.x + 2.75, gate.z + 0.12, HIGH + 1.4, HIGH + 1.8, '#39506b', { id: id('gate-plate'), collide: false }), ...words(['NO POWER', 'SWITCH: GROUND, WEST'].map((t) => t.replace(/[:,]/g, '')), [gate.x + 2.05, HIGH + 1.63, gate.z + 0.12], [0, 1], 'gate-word'),
  ]);
}

/** Every piece of the plan, and the site's cable lamps. */
function pieces() {
  const count = new Map(), n = [];
  const place = (t, y) => {
    const [name, turn = 0] = t.prefab ? [t.prefab, t.yaw] : PIECE[t.name] ?? [];
    if (!name) { if (!/^(up|down|crane|HOIST|$)/.test(t.name)) throw new Error(`the site's plan has a piece with no prefab: ${t.name}`); return; }
    count.set(name, (count.get(name) ?? 0) + 1);
    const [w, d] = [t.rect[2] - t.rect[0], t.rect[3] - t.rect[1]], yaw = name === 'scaffold-bay' && d > w ? 90 : turn, a = (yaw * Math.PI) / 180, s = SHIFT[name] ?? 0, [x, z] = t.at ?? mid(t.rect);
    n.push(prefab(name, x - Math.sin(a) * s, z - Math.cos(a) * s, { id: id(`${name}-${count.get(name)}`), ...(yaw ? { yaw } : {}) }, y));
  };
  for (const { f, y } of LEVELS) for (const r of f.rooms) for (const t of r.things) if (!(t.name === '' && !t.prefab) || r.kind === 'hall') { if (t.name === '' && !t.prefab && r.kind === 'hall' && !r.key) n.push(box(...t.rect, F, UP - SLAB, C.concrete, { id: id(`column-hall-${n.length}`) })); else place(t, y); }
  for (const r of YARD.floors[0].rooms) for (const t of r.things) place(t, F);
  return group('Site pieces', n);
}
function lamps() {
  const n = [], put = (...l) => l.forEach((q) => n.push({ ...q, id: id(`lamp-${n.length + 1}`) }));
  for (const [f, y, all] of [[GROUND, UP - SLAB, true], [SECOND, HIGH - SLAB, false]]) for (const r of f.rooms) {
    if (r.kind === 'stairwell' || r.rect[0] === SHAFT[0] || (!all && !within(r.rect, TOP))) continue;
    const [x0, z0, x1, z1] = r.rect, nx = Math.max(1, Math.round((x1 - x0) / 7)), z = (z0 + z1) / 2 + 0.6, key = r.key === 'fallen' || r.key === 'hole';
    if (key) continue;
    put(drawn(x0 + 0.2, z - 0.015, x1 - 0.2, z + 0.015, y - 0.05, y - 0.02, C.cable));
    for (let i = 0; i < nx; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / nx; put(drawn(x - 0.07, z - 0.07, x + 0.07, z + 0.07, y - 0.12, y - 0.05, C.iron), drawn(x - 0.1, z - 0.1, x + 0.1, z + 0.1, y - 0.3, y - 0.12, C.lamp)); }
  }
  return group('Site lamps', n);
}
const fence = () => group('Site fence', FENCE.flatMap(([a, b], r) => {
  const n = Math.max(1, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.7));
  return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return prefab('site-fence', a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, { id: id(`fence-${r + 1}-${i + 1}`), yaw: yawAlongX(a, b) }, F); });
}));

/** The building and its yard; the generator adds the earth and the crane. */
export const siteBuild = () => [group('Site building', [group('Site walls', LEVELS.flatMap(wallsOf)), decks(), stairs(), rails(), hoist(), lamps()]), pieces(), fence()];
