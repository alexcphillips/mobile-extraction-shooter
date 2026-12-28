// Blackwater's lock (HB-2, m3), built from its plan (blackwater-lock-plan.mjs), used by gen-blackwater.mjs in
// map meters, heights too. It builds:
// - The island pier up out of the water, and the two pairs of gates either side of it.
// - The walks over the gates: the inner one with open rails, the outer one behind its gates' tall
//   side, solid toward the dock.
// - The keeper's house, the gear house and the accumulator tower: yellow stock brick with red bands
//   and slate roofs, the dock company's own style, unlike Customs' or the sheds'.
// Its props are blackwater-lock-kit.mjs. Its loot is blackwater-loot.mjs.
import { BANKS, FLOOR as PLAN_FLOOR, HOUSE, ISLAND, PIECES, WALKS } from './blackwater-lock-plan.mjs';
import { onWall, piece, settle } from './blackwater-dorms-interior.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

/** The paving's top round the dock, the house's floor over it, the walls' top, the sea bed. */
const QUAY = 2.12, FLOOR = 2.24, TOP = r2(FLOOR + 3), BED = -3, T = 0.1;
/** How far a walk reaches over each bank, and where the banks' faces leave open water for the gates. */
const BEARING = 2.5, WATER = [361.4, 416.6];
const C = { stone: '#a19c8e', coping: '#b8b2a2', deck: '#5a6064', gate: '#6b5a3e', rib: '#57482f', rail: '#4a5056', brick: '#b59d6a', red: '#8f4f3c', slate: '#565d63', inside: '#c2bda9', floor: '#7d776a', door: '#2f4f46', steel: '#5a6166', glass: '#c2cdc8', white: '#d8d4c6', dark: '#2e3234', louver: '#4c5a55' };
const grow = ([a, b, c, d], by) => [a - by, b - by, c + by, d + by];
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const seg = (axis, c, a, b) => ({ axis, c, a, b, yb: FLOOR, yt: TOP });
const mid = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2];

function island() {
  const [x0, z0, x1, z1] = ISLAND, w = 0.45;
  const edge = [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w, x0 + w, z1 - w], [x1 - w, z0 + w, x1, z1 - w]];
  return [
    { id: 'lock-island', ...box(x0 + w, z0 + w, x1 - w, z1 - w, BED, QUAY, C.stone) },
    ...ided('lock-island-edge', edge.map((r) => box(...r, BED, QUAY, C.coping))),
    // timber fenders down its corners, where ships would rub
    ...ided('lock-fender', [z0 + 1.2, z0 + 3.2, z1 - 3.4, z1 - 1.4].flatMap((z) => [[x0 - 0.25, x0], [x1, x1 + 0.25]].map(([a, b]) => box(a, z - 0.2, b, z + 0.2, BED, QUAY - 0.1, C.rib)))),
    ...[[x0 + 1, z0 + 1], [x1 - 1, z0 + 1], [x0 + 1, z1 - 1], [x1 - 1, z1 - 1]].map(([x, z], k) => prefab('quay-bollard', x, z, { id: `lock-bollard-${k + 1}` }, QUAY)),
  ];
}

function walks() {
  const n = [];
  for (const [key, { z, w, side }] of Object.entries(WALKS)) for (const [s, wet, end, isle] of [['w', WATER[0], BANKS.west, ISLAND[0]], ['e', WATER[1], BANKS.east, ISLAND[2]]]) {
    const id = `lock-${key}-${s}`, span = (a, b) => [Math.min(a, b), Math.max(a, b)], out = end < isle ? -1 : 1;
    const [d0, d1] = span(end + out * BEARING, isle), [g0, g1] = span(wet, isle), [r0, r1] = span(end, isle), m = (g0 + g1) / 2;
    n.push({ id: `${id}-deck`, ...box(d0, z - w / 2, d1, z + w / 2, QUAY - 0.1, QUAY, C.deck) });
    // two leaves meeting in the middle, ribbed on both faces
    n.push(...ided(`${id}-leaf`, [[g0, m - 0.04], [m + 0.04, g1]].map(([a, b]) => box(a, z - 0.6, b, z + 0.6, BED, QUAY - 0.1, C.gate))));
    const ribs = Math.round((g1 - g0) / 2.4);
    n.push(...ided(`${id}-rib`, Array.from({ length: ribs }, (_, i) => g0 + ((i + 0.5) * (g1 - g0)) / ribs).flatMap((x) => [[z - 0.8, z - 0.6], [z + 0.6, z + 0.8]].map(([a, b]) => box(x - 0.12, a, x + 0.12, b, BED, QUAY - 0.1, C.rib)))));
    const line = (q, k) => railing(`${id}-rail-${k}`, [r0 + WELL_LIP, q], [r1 - WELL_LIP, q], QUAY, C.rail);
    n.push(...line(z + w / 2 - WELL_LIP, 's'));
    if (!side) { n.push(...line(z - w / 2 + WELL_LIP, 'n')); continue; }
    // the outer gates stand taller on the dock's side: a wall to walk behind
    n.push({ id: `${id}-side`, ...box(r0, z - w / 2 - 0.2, r1, z - w / 2, QUAY - 0.1, QUAY + side, C.gate) }, { id: `${id}-side-cap`, ...box(r0, z - w / 2 - 0.26, r1, z - w / 2 + 0.06, QUAY + side, QUAY + side + 0.08, C.rib) });
    n.push(...ided(`${id}-side-rib`, Array.from({ length: ribs }, (_, i) => r0 + ((i + 0.5) * (r1 - r0)) / ribs).flatMap((x) => [drawn(x - 0.09, z - w / 2, x + 0.09, z - w / 2 + 0.06, QUAY + 0.02, QUAY + side, C.rib), drawn(x - 0.09, z - w / 2 - 0.26, x + 0.09, z - w / 2 - 0.2, QUAY - 0.1, QUAY + side, C.rib)])));
  }
  return n;
}

/** A hipped roof over a rectangle: a slab at y, slopes up to a ridge (a point on a square). */
export function hip(id, r, y, rise, color = C.slate) {
  const [a, b, c, d] = grow(r, 0.4), [x, z] = mid(r), W = (c - a) / 2, D = (d - b) / 2, k = Math.max(0, D - W), j = Math.max(0, W - D);
  const top = [[-j, -k], [j, -k], [j, k], [-j, k]].filter(([p, q], i, l) => l.findIndex(([u, v]) => u === p && v === q) === i);
  return [{ id: `${id}-eave`, ...box(a, b, c, d, y, y + 0.16, color) }, { id: `${id}-hip`, type: 'hull', pos: [r3(x), r3(y + 0.16), r3(z)], color: color, points: [...[[-W, -D], [W, -D], [W, D], [-W, D]].map(([p, q]) => [r3(p + Math.sign(p) * -0.06), 0, r3(q + Math.sign(q) * -0.06)]), ...top.map(([p, q]) => [r3(p), rise, r3(q)])] }];
}

function houseBones() {
  const [a, b, c, d] = HOUSE, wall = PLAN_FLOOR.rooms[0].rect[3], openings = [], doors = [];
  for (const q of PLAN_FLOOR.doors) {
    const [line, at] = q.axis === 'x' ? [q.z, q.x] : [q.x, q.z], h = q.style === 'open' ? 2.4 : 2.2;
    openings.push({ axis: q.axis, c: line, at, w: q.w, y: FLOOR, h });
    if (q.style !== 'open') doors.push({ type: 'door', pos: [q.x, FLOOR, q.z], yaw: 90, size: [r2(q.w - 0.04), r2(h - 0.02)], color: C.door });
  }
  for (const r of PLAN_FLOOR.rooms) for (const [x, z0, , z1] of r.windows ?? []) openings.push({ axis: 'z', c: x, at: r3((z0 + z1) / 2), w: r2(z1 - z0), y: r2(FLOOR + 1), h: 1.2, glass: C.glass });
  return [
    ...ided('lock-house-floor', union([grow(HOUSE, T)], [], QUAY, FLOOR, C.floor)),
    ...roomWalls({ rooms: [{ r: HOUSE, yb: FLOOR, yt: TOP }], segs: [seg('x', b, a, c), seg('x', d, a, c), seg('x', wall, a, c), seg('z', a, b, d), seg('z', c, b, d)], openings, inside: C.inside, outside: C.brick }), ...ided('lock-house-door', doors),
    ...ided('lock-house-sill', doors.map(({ pos: [x, , z] }) => { const s = x < mid(HOUSE)[0] ? -1 : 1, e = x + s * T, f = e + s * 0.5; return box(Math.min(e, f), z - 0.85, Math.max(e, f), z + 0.85, QUAY, QUAY + 0.06, C.coping); })),
  ];
}

function houseOutside(bones) {
  const D = dresser({ id: 'lock-house', nodes: bones, rooms: [{ r: HOUSE, yb: FLOOR, yt: TOP }], colors: [C.brick] });
  for (const f of D.faces) {
    D.cover(f, FLOOR, FLOOR + 0.5, 0.05, C.red, 'base'); D.skin(f, f.a, f.b, TOP - 0.3, TOP, 0.06, C.red, 'band');
    D.trims(f, { color: C.white, w: 0.12, p: 0.06 }); D.bars(f, { color: C.white, pane: 0.8, cross: true });
  }
  D.corners(cornersOf(HOUSE), FLOOR + 0.5, TOP - 0.3, C.red);
  D.sign(D.face('-z', FLOOR + 1, HOUSE[1]), 'LOCK', 391, FLOOR + 1.1, 0.16, { board: C.door, color: C.white, p: 0.06 });
  D.sign(D.face('+z', FLOOR + 1, HOUSE[3]), 'LOCK', 391, FLOOR + 1.1, 0.16, { board: C.door, color: C.white, p: 0.06 });
  const chimney = [[388.2, 429.4, 389, 430.2]].flatMap(([a, b, c, d]) => [box(a, b, c, d, TOP + 0.6, TOP + 3, C.brick), box(a - 0.07, b - 0.07, c + 0.07, d + 0.07, TOP + 3, TOP + 3.14, C.red)]);
  return [...D.out, ...hip('lock-house-roof', HOUSE, TOP, 2), ...ided('lock-house-chimney', chimney)];
}

const named = (n) => PIECES.find((t) => t.name === n);
/** A windowless brick block: a stone base, corner piers and bands standing off it. */
function block(id, r, top, bands) {
  const [a, b, c, d] = r, P = 0.45, o = 0.08, body = [a + o, b + o, c - o, d - o];
  const n = [{ id: `${id}-base`, ...box(a, b, c, d, QUAY, QUAY + 0.5, C.coping) }, { id: `${id}-body`, ...box(...body, QUAY + 0.5, top, C.brick) }];
  const piers = [[a, b], [c - P, b], [a, d - P], [c - P, d - P]];
  n.push(...ided(`${id}-pier`, piers.flatMap(([x, z]) => { const [w, e] = [x === a, z === b]; return [drawn(w ? x : c - o, z, w ? a + o : c, z + P, QUAY + 0.5, top, C.red), drawn(x + (w ? o : 0), e ? b : d - o, x + P - (w ? 0 : o), e ? b + o : d, QUAY + 0.5, top, C.red)]; })));
  for (const [i, y] of bands.entries()) n.push(...ided(`${id}-band-${i + 1}`, [[a + P, b, c - P, b + o], [a + P, d - o, c - P, d], [a, b + P, a + o, d - P], [c - o, b + P, c, d - P]].map((q) => drawn(...q, y, y + 0.22, C.red))));
  return n;
}
/** Slats over a dark recess on each face, middle at height y. */
const louvers = (id, [a, b, c, d], y, w, h) => { const [x, z] = mid([a, b, c, d]), k = Math.round(h / 0.24); return ided(id, [[x - w / 2, b + 0.02, x + w / 2, b + 0.08, 0, -1], [x - w / 2, d - 0.08, x + w / 2, d - 0.02, 0, 1], [a + 0.02, z - w / 2, a + 0.08, z + w / 2, -1, 0], [c - 0.08, z - w / 2, c - 0.02, z + w / 2, 1, 0]].flatMap(([p, q, u, v, sx, sz]) => [drawn(p, q, u, v, y, y + h, C.dark), ...Array.from({ length: k }, (_, i) => drawn(sx ? (sx < 0 ? p - 0.03 : u) : p + 0.04, sz ? (sz < 0 ? q - 0.03 : v) : q + 0.04, sx ? (sx < 0 ? p : u + 0.03) : u - 0.04, sz ? (sz < 0 ? q : v + 0.03) : v - 0.04, r2(y + 0.05 + (i * (h - 0.05)) / k), r2(y + 0.17 + (i * (h - 0.05)) / k), C.louver))])); };

function gearHouse() {
  const { rect, h } = named('gear house'), top = r2(QUAY + h);
  return [...block('lock-gear', rect, top, [top - 0.3]), ...louvers('lock-gear-louver', rect, QUAY + 1.1, 1.6, 0.96), ...hip('lock-gear-roof', rect, top, 0.9)];
}
function tower() {
  const { rect, h } = named('accumulator tower'), top = r2(QUAY + h), n = block('lock-tower', rect, top, [5.6, 9.2, 12.8]);
  // blind slits up each face, a corbelled head, the roof and its vane
  n.push(...louvers('lock-tower-low', rect, 6.7, 0.5, 1.68), ...louvers('lock-tower-mid', rect, 10.2, 0.5, 1.68), ...louvers('lock-tower-high', rect, 13.8, 1.7, 1.2));
  n.push({ id: 'lock-tower-head', ...box(...grow(rect, 0.12), top, top + 0.35, C.red) }, ...hip('lock-tower-roof', rect, r2(top + 0.35), 2.6));
  const [x, z] = mid(rect), y = r2(top + 3.05);
  n.push({ id: 'lock-tower-pole', ...drawn(x - 0.04, z - 0.04, x + 0.04, z + 0.04, y, y + 1.6, C.dark) }, { id: 'lock-tower-vane', ...drawn(x - 0.7, z - 0.02, x + 0.5, z + 0.02, y + 1.05, y + 1.25, C.dark) });
  return n;
}

const INSIDE = { 'gate desk': 'lock-desk', chair: 'office-chair', 'chart table': 'chart-table', pump: 'pump-set', 'valve rack': 'lock-valve-rack' };
const inside = () => PLAN_FLOOR.rooms.flatMap((r, i) => {
  const laid = r.things.map((t) => (t.name === 'key board' ? { ...onWall('lock-key-board', t.rect, r.rect), wall: true } : piece(INSIDE[t.name], t.rect, r.rect, t.name === 'gate desk' ? { yaw: 0 } : {})));
  settle(laid, r.rect);
  return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `lock-room-${i + 1}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }) }, FLOOR));
});

const OUTSIDE = { 'low timber balks': 'stop-log-stack-low', 'timber balks': 'stop-log-stack', 'spare gate leaf': 'spare-gate-leaf', 'gate jack': 'gate-jack' };
const outside = () => [
  ...PIECES.filter((t) => OUTSIDE[t.name]).map((t, k) => { const [x, z] = mid(t.rect), bank = x < BANKS.west || x > BANKS.east; return prefab(OUTSIDE[t.name], r2(x), r2(z), { id: `lock-out-${k + 1}-${OUTSIDE[t.name]}` }, bank ? 2 : QUAY); }),
  prefab('flood-light', 397.2, 434.9, { id: 'lock-flood', yaw: -90 }, QUAY),
];

export const LOCK_RECTS = [grow(HOUSE, T)];
export function lockHouse() { const bones = houseBones(); return [...bones, ...inside(), ...houseOutside(bones)]; }
export const lockWorks = () => [...island(), ...walks(), ...gearHouse(), ...tower(), ...outside()];
