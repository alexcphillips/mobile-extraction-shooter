// Blackwater's rail end and the railway's way in from inland (HB-2, m1), from their plan
// (blackwater-railend-plan.mjs), used by gen-blackwater.mjs. Map coordinates, y 0 the rails' bed (+3).
//
// - The west portal: a bore under the harbor road behind a steel gate, with the way out's room
//   off its north side. The gate is a door that the lever in the rail depot's signal box opens for a
//   short while (blackwater-rail-interior.mjs); a lamp over it says shut, open or about to shut.
// - The junction where the branch leaves the main line: one bed, long ties, a track each.
// - The loading platform with its canopy, the wagons, the goods, the truck and its yard.
// - The rail stock beside the bend.
// The containers go in with the map's loot pass (SEARCH on the plan).
import { GATE } from './blackwater-railend-kit.mjs';
import { BAYS, EXTRACT, GATE_ID, LINE, PIECES, PLATFORM, PORTAL, RAMP, ROOF, ROOM, STEPS, TOP, TUNNEL, YARD } from './blackwater-railend-plan.mjs';
import { along, box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { railing } from './mapkit/railing.mjs';

/** Half how deep a wall light is, off its wall. */
const LIGHT = 0.08;
const C = { go: '#2f6b4a', concrete: '#9a978d', slab: '#a8a397', edge: '#c9c3b0', ballast: '#6a6560', tie: '#4f4033', rail: '#5a5552', steel: '#4f5a60', frame: '#3c4449', plate: '#5e6a70', word: '#d8d3c2', stripe: '#c9a63f', roof: '#77706a', post: '#46525a', lot: '#4f5153', line: '#d8d7cd', rubber: '#26282a' };
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const mid = ([a, b, c, d]) => [r2((a + c) / 2), r2((b + d) / 2)];
const named = (name) => PIECES.filter((t) => t.name === name).map((t) => t.rect);

/** The bore's clear height, its roof slab, its walls, and how far its hole in the ground is covered past them. */
const CLEAR = 4.48, LID = 0.6, WALL = 1.2, OVER = 3.5, FACE = 2;
/** The terrain's cells (2 m) opened for the bore and its room. */
export function portalCells(cell = 2) {
  const out = [], add = (x0, z0, x1, z1) => { for (let j = z0 / cell; j < z1 / cell; j++) for (let i = x0 / cell; i < x1 / cell; i++) out.push([i, j]); };
  add(PORTAL.back, LINE - 6, PORTAL.mouth, LINE + 6);
  add(PORTAL.back, 138, PORTAL.mouth - FACE, LINE - 6);
  return out;
}

function portal() {
  const { mouth, gate, back, half } = PORTAL, [N, S] = [LINE - half, LINE + half], w = mouth - FACE, roof = CLEAR, top = CLEAR + LID, [ra, rb, rc] = ROOM, n = [];
  const add = (id, ...a) => n.push({ id: `portal-${id}`, ...box(...a, C.concrete) });
  // floors: a walk each side of the track's bed, and the room's
  add('floor-s', back, LINE + 1.6, mouth, S, -0.2, 0); add('floor-n', back, N, mouth, LINE - 1.6, -0.2, 0); add('floor-room', ra, rb, rc, N, -0.2, 0);
  // walls: the bore's, open to the room on the north
  add('wall-s', back, S, w, S + 2.4, -0.2, roof); add('wall-n-1', back, N - WALL, ra, N, -0.2, roof); add('wall-n-2', rc, N - WALL, w, N, -0.2, roof); add('wall-back', back - 0.8, N - WALL, back, S + 2.4, -0.2, roof);
  add('room-w', ra - WALL, rb, ra, N - WALL, -0.2, roof); add('room-e', rc, rb, rc + WALL, N - WALL, -0.2, roof); add('room-back', ra - WALL, rb - WALL, rc + WALL, rb, -0.2, roof);
  // roofs, just over the ground above and out past the holes
  add('roof', back - 0.8, N - OVER, w, S + 2.6, roof, top); add('roof-room', back - 0.8, 137.4, w, N - OVER, roof, top);
  // the face: a lintel, and wings across the banks
  add('lintel', w, N, mouth, S, roof - 0.3, top + 0.2); add('wing-n', w, LINE - 14, mouth, N, -0.5, top + 0.2); add('wing-s', w, S, mouth, LINE + 11, -0.5, top + 0.2);
  n.push(...railing('portal-rail', [mouth - 0.12, LINE - 13.9], [mouth - 0.12, LINE + 10.9], top + 0.2, C.post));
  n.push({ type: 'door', id: GATE_ID, name: 'Inland gate', pos: [gate, 0, LINE], yaw: 90, size: [GATE.w, GATE.h], thickness: GATE.t, color: C.steel, look: 'inland-gate', rollUp: true, lamp: { pos: [-7, 4.1, mouth - gate + 0.06], size: [0.7, 0.2, 0.12] } });
  // its lamp stands over the notice: over the mouth, the wagons hide it from the tunnel.
  // The drum it rolls up on, and where it's worked from, on the wing beside the mouth
  n.push({ id: 'portal-gate-drum', ...box(gate - 0.5, N, gate - 0.08, S, GATE.h, roof, C.frame) });
  n.push({ id: 'portal-notice', ...drawn(mouth, LINE + 4.9, mouth + 0.04, LINE + 9.1, 3, 4, C.frame) });
  n.push(...['GATE WORKED FROM', 'DEPOT SIGNAL BOX'].flatMap((t, k) => ided(`portal-notice-${k + 1}`, paint(t, { at: [mouth + 0.04, 3.57 - k * 0.42, LINE + 7], out: [1, 0], cell: 0.055, color: C.word, off: 0, depth: 0.01, fine: true }))));
  // the way out's room: lit, and named on its back wall
  n.push({ id: 'portal-way-out', ...drawn(ra + 1.5, rb, rc - 1.5, rb + 0.04, 2.1, 2.8, C.go) }, ...ided('portal-way-out-word', paint('WAY OUT', { at: [(ra + rc) / 2, 2.28, rb + 0.04], out: [0, 1], cell: 0.07, color: C.word, off: 0, depth: 0.01, fine: true })));
  n.push(...[ra + 0.8, rc - 0.8].map((x, k) => prefab('wall-light', x, rb + LIGHT, { id: `portal-light-${k + 1}` }, 2.2)));
  // the far end: the line's inner gate, the same steel
  n.push(...gateLeaves('portal-inner', back + 0.14, 1));
  return n;
}

/** Two steel leaves shut across the bore at x, framed and ribbed, clear of the rails. */
function gateLeaves(id, x, s) {
  const n = [], [N, S] = [LINE - PORTAL.half, LINE + PORTAL.half], H = CLEAR - 0.34, x0 = x - 0.06, x1 = x + 0.06;
  for (const [k, a, b, bed] of [['n', N + 0.02, LINE - 0.02, [LINE - 1.62, LINE - 0.02]], ['s', LINE + 0.02, S - 0.02, [LINE + 0.02, LINE + 1.62]]]) {
    n.push({ id: `${id}-${k}`, ...box(x0, a, x1, b, 0.43, H, C.steel) }, { id: `${id}-${k}-skirt`, ...box(x0, k === 'n' ? a : bed[1], x1, k === 'n' ? bed[0] : b, 0.02, 0.43, C.steel) });
    const face = (z0, z1, y0, y1, c, d = 0.04) => drawn(...(s > 0 ? [x1, z0, x1 + d, z1] : [x0 - d, z0, x0, z1]), y0, y1, c);
    n.push(...ided(`${id}-${k}-frame`, [face(a, a + 0.14, 0.43, H, C.frame), face(b - 0.14, b, 0.43, H, C.frame), face(a + 0.14, b - 0.14, 0.43, 0.57, C.frame), face(a + 0.14, b - 0.14, H - 0.14, H, C.frame), face(a + 0.14, b - 0.14, 2.02, 2.14, C.frame)]));
    n.push(...ided(`${id}-${k}-rib`, [1, 2, 3, 4].flatMap((i) => { const z = r3(a + 0.14 + ((b - a - 0.28) * i) / 5); return [face(z - 0.03, z + 0.03, 0.57, 2.02, C.plate, 0.025), face(z - 0.03, z + 0.03, 2.14, H - 0.14, C.plate, 0.025)]; })));
  }
  return n;
}

/** The junction at the tunnel's mouth, from where the straight pieces end to where the tunnel's begin. */
export const JUNCTION = 374;
function junction() {
  const n = [], X0 = JUNCTION, X1 = TUNNEL, R = 30, bend = (x) => { const s = (X1 - x) / R; return LINE + R * (1 - Math.sqrt(1 - s * s)); }, B0 = X1 - R / 2;
  const hull = (id, pts) => { const [cx, cz] = pts[0]; n.push({ type: 'hull', id, pos: [cx, -0.2, cz], points: pts.flatMap(([x, z]) => [[r3(x - cx), 0, r3(z - cz)], [r3(x - cx), 0.45, r3(z - cz)]]), color: C.ballast }); };
  n.push({ id: 'junction-bed', ...box(X0, LINE - 1.6, X1, LINE + 1.6, -0.2, 0.25, C.ballast) });
  hull('junction-bed-branch', [[X1, LINE + 1.6], [377.82, 155.4], [376.22, 152.64], [376.2, LINE + 1.6]]);
  for (let x = X0 + 0.375, k = 0; x < X1; x += 0.75, k++) {
    const spans = [[LINE - 1.25, LINE + 1.25], ...(x > B0 + 0.5 ? [[bend(x) - 1.25, bend(x) + 1.25]] : [])];
    if (spans[1] && spans[1][0] < spans[0][1] + 0.3) spans.splice(0, 2, [spans[0][0], spans[1][1]]);
    spans.forEach(([a, b], i) => n.push({ id: `junction-tie-${k + 1}-${i + 1}`, ...drawn(r3(x - 0.11), r3(a), r3(x + 0.11), r3(b), 0.2, 0.32, C.tie) }));
  }
  for (const [s, o] of [-0.72, 0.72].entries()) {
    n.push({ id: `junction-rail-main-${s + 1}`, ...drawn(X0, LINE + o - 0.04, X1, LINE + o + 0.04, 0.3, 0.4, C.rail) });
    const pt = (a) => [r3(X1 - (R - o) * Math.sin(a)), r3(LINE + R - (R - o) * Math.cos(a))], K = 6;
    for (let k = 0; k < K; k++) { const [p, q] = [pt((k / K) * (Math.PI / 6)), pt(((k + 1) / K) * (Math.PI / 6))]; n.push({ id: `junction-rail-branch-${s + 1}-${k + 1}`, ...along([p[0], 0.408, p[1]], [q[0], 0.408, q[1]], 0.08, 0.1, C.rail) }); }
  }
  return n;
}

function platform() {
  const [a, b, c, d] = PLATFORM, n = [{ id: 'railend-platform', ...box(a, b, c, d, -0.3, TOP, C.slab) }];
  const [ra, rb, rc, rd] = RAMP, [sa, sb, sc, sd] = STEPS;
  n.push({ type: 'ramp', id: 'railend-ramp', color: C.slab, pos: [r3((ra + rc) / 2), 0, r3((rb + rd) / 2)], size: [r2(rc - ra), TOP, r2(rd - rb)] });
  n.push({ type: 'stairs', id: 'railend-steps', color: C.slab, pos: [r3((sa + sc) / 2), 0, r3((sb + sd) / 2)], yaw: 180, size: [r2(sc - sa), TOP, r2(sd - sb)] });
  // a worn edge line along both sides, and rubber at the truck bays
  n.push(...ided('railend-edge', [[a + 0.06, a + 0.18], [c - 0.18, c - 0.06]].map(([x0, x1]) => drawn(x0, b + 0.06, x1, d - 0.06, TOP, TOP + 0.015, C.edge))));
  n.push(...ided('railend-bumper', BAYS.flatMap((z) => [z - 0.95, z + 0.95].map((q) => drawn(c, q - 0.14, c + 0.12, q + 0.14, 0.75, 1.2, C.rubber)))));
  // steel plates across to the open wagon's floor, level, and down into the truck's, which stands lower
  const [z] = BAYS, DROP = 0.27, Q = 370.2;
  n.push({ id: 'railend-plate-wagon', ...box(363.2, z - 1, a + 0.3, z + 1, TOP, TOP + 0.03, C.plate) });
  n.push({ type: 'ramp', id: 'railend-plate-truck', color: C.plate, pos: [r3((c + Q) / 2), r2(TOP - DROP), z], yaw: -90, size: [1.7, DROP, r3(Q - c)] });
  // the canopy: posts down the truck side only, beams out over the platform to the wagons
  const [ea, eb, ec, ed] = ROOF, px = 368.72, Y = TOP + 3.2, posts = [205.9, 211.1, 214.6, 221.1];
  n.push(...ided('railend-post', posts.map((z) => box(px - 0.1, z - 0.1, px + 0.1, z + 0.1, TOP, Y - 0.2, C.post))));
  n.push({ id: 'railend-plate', ...box(px - 0.1, eb + 0.1, px + 0.1, ed - 0.1, Y - 0.2, Y, C.post) });
  n.push(...ided('railend-beam', posts.map((z) => box(ea + 0.1, z - 0.07, px - 0.1, z + 0.07, Y - 0.18, Y, C.post))));
  n.push(...ided('railend-brace', posts.map((z) => along([px - 0.1, Y - 1, z], [px - 1.3, Y - 0.12, z], 0.08, 0.08, C.post))));
  n.push({ id: 'railend-roof', ...box(ea, eb, ec, ed, Y, Y + 0.1, C.roof) });
  n.push(...ided('railend-fascia', [drawn(ea - 0.03, eb - 0.03, ea, ed + 0.03, Y - 0.14, Y + 0.14, C.post), drawn(ec, eb - 0.03, ec + 0.03, ed + 0.03, Y - 0.14, Y + 0.14, C.post)]));
  return n;
}

function goods() {
  const n = [], put = (name, x, z, id, yaw = 0) => n.push(prefab(name, x, z, { id: `railend-${id}`, ...(yaw && { yaw }) }, TOP));
  // each row one cargo, as it came off one wagon: timber, wrapped pallets, and cable on drums
  put('timber-package-stack', 367.7, 208.05, 'timber', 90);
  for (let k = 0; k < 5; k++) put('pallet-stack-double', 367.75, r2(215.45 + k * 1.1), `pallets-${k + 1}`);
  for (let k = 0; k < 3; k++) for (const [i, x] of [364.95, 366.4].entries()) put('cable-drum', x, r2(223.75 + k * 1.9), `drum-${k + 1}-${i + 1}`);
  return n;
}

function yard() {
  const [[a, b, c, d]] = YARD, [[ta, tb, tc, td]] = named('truck, open'), Y = 0.06;
  return [
    { id: 'railend-yard', ...box(a, b, c, d, -0.2, Y, C.lot) },
    ...ided('railend-bay', BAYS.flatMap((z) => [z - 1.75, z + 1.75].map((q) => drawn(a + 0.3, q - 0.05, a + 7.5, q + 0.05, Y, Y + 0.015, C.line)))),
    prefab('box-van', (ta + tc) / 2, (tb + td) / 2, { id: 'railend-truck', yaw: 90 }, Y),
  ];
}

const wagons = () => [['boxcar', 'standing wagon', 0], ['flatcar-logs', 'log wagon', 90], ['boxcar-open', 'open wagon', 90], ['boxcar', 'wagon', 90]].map(([name, at, yaw]) => prefab(name, ...mid(named(at)[0]), { id: `railend-${at.replaceAll(' ', '-')}`, ...(yaw && { yaw }) }));
const stock = () => [...named('sleepers').map((r, k) => prefab('sleeper-stack', ...mid(r), { id: `railend-sleepers-${k + 1}`, yaw: 90 })), prefab('track-panel-stack', ...mid(named('track panels')[0]), { id: 'railend-track-panels', yaw: 90 })];

/** `y` 0 is the rails' bed. */
/** The way out behind the gate: nothing opens it but the gate. `ground` is the rails' bed on the map. */
export const portalZone = (ground) => ({ id: 'west-portal', name: 'West portal', points: [[EXTRACT[0], EXTRACT[1]], [EXTRACT[2], EXTRACT[1]], [EXTRACT[2], EXTRACT[3]], [EXTRACT[0], EXTRACT[3]]], extraction: { y: ground, height: 3 } });
export const westPortal = () => [...portal(), ...junction()];
export const railEnd = () => [...platform(), ...goods(), ...yard(), ...wagons(), ...stock()];
