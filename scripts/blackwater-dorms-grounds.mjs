// The Dorms' grounds on Blackwater (HB-2, M6), from their plan (blackwater-dorms-grounds-plan.mjs), used by
// gen-blackwater.mjs. Map coordinates, y 0 the ground. The blocks themselves are never touched here
// (the user's call): the paving meets their walls and outside stairs at the height they were built to.
//
// - Paths, a concrete apron round each block, the lot and its lines; the drive is a road in the map's plan.
// - The power compound: brick walls, two gates standing open, the roofed switch room and its plant.
// - What there is to search or fight round: the moving van, the shuttle bus, the garden shed and
//   the plots, the boat over the cove, the parked cars; the water tower, the landmark.
// - Hedges and single trees by hand from the plan; the woods up to the lot by the forest's own rule.
// The containers go in with the map's loot pass (SEARCH on the plan).
import { GATES, NORTH_WOODS, ONE, PATHS, PIECES, POWER, STAIRS, SWITCH, TOWER, TWO, WOODS } from './blackwater-dorms-grounds-plan.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { union } from './mapkit/rooms.mjs';
import { inPoly, layClutter, layTrees, layUnder } from './mapkit/tree-layout.mjs';

/** The paving's top: the height the blocks' doors and steel stairs were built to. The lot lies a curb lower. */
const PAVE = 0.12, LOT = 0.06;
const LOT_RECT = [106, 389, 128, 405];
const C = { path: '#a39f94', lot: '#4f5153', line: '#d8d7cd', brick: '#85604f', base: '#6f5145', cap: '#a19b8d', steel: '#566066', roof: '#6b675f', floor: '#8f8c84', soil: '#54463a', timber: '#5f4d3b', sign: '#c9a63f', ink: '#2b2b2b', plate: '#7b7f7e' };
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const grow = ([a, b, c, d], m) => [a - m, b - m, c + m, d + m];
const mid = ([a, b, c, d]) => [r2((a + c) / 2), r2((b + d) / 2)];
const named = (name) => PIECES.filter((t) => t.name === name).map((t) => t.rect);

function paving() {
  const blocks = [ONE, ...TWO];
  const cars = [107, ...Array.from({ length: 7 }, (_, k) => r2(109.8 + k * 2.8))];
  return [
    ...ided('dorms-path', union([...PATHS, ...blocks.map((r) => grow(r, 0.8)), ...STAIRS.map((r) => grow(r, 0.4))], [...blocks.map((r) => grow(r, 0.1)), grow(POWER, 0.15), LOT_RECT], -0.1, PAVE, C.path)),
    { id: 'dorms-lot', ...box(...LOT_RECT, -0.1, LOT, C.lot) },
    ...ided('dorms-bay', cars.filter((x) => x < 128).flatMap((x) => [[389.2, 393.8], [400.2, 404.8]].map(([a, b]) => drawn(x - 0.05, a, x + 0.05, b, LOT, LOT + 0.015, C.line)))),
    { id: 'dorms-tower-pad', ...box(...TOWER, -0.1, PAVE, C.path) },
    // the low wall between the lot and block 1's end
    ...named('low wall').flatMap(([a, b, c, d]) => [{ id: 'dorms-low-wall', ...box(a, b, c, d, -0.1, 0.92, C.brick) }, { id: 'dorms-low-wall-cap', ...box(a - 0.05, b - 0.05, c + 0.05, d + 0.05, 0.92, 1, C.cap) }]),
  ];
}

function power() {
  const [x0, z0, x1, z1] = POWER, [, , sx, sz] = SWITCH, W = 0.3, HIGH = 2.5, ROOM = 2.9;
  const [[, ez, ew], [, wz, ww], [dx, , dw]] = GATES, n = [];
  const [e0, e1, w0, w1] = [ez - ew / 2, ez + ew / 2, wz - ww / 2, wz + ww / 2];
  // the yard wall, run by run, coped; a pier each side of a gate
  const runs = [[sx, z0, x1, z0 + W], [x1 - W, z0 + W, x1, e0], [x1 - W, e1, x1, z1 - W], [x0, z1 - W, x1, z1], [x0, w1, x0 + W, z1 - W], [x0, sz, x0 + W, w0]];
  n.push(...ided('dorms-power-wall', runs.map((r) => box(...r, PAVE, HIGH, C.brick))));
  n.push(...ided('dorms-power-cap', union(runs.map((r) => grow(r, 0.06)), [grow(SWITCH, 0.001)], HIGH, HIGH + 0.1, C.cap)));
  for (const [x, zs] of [[x1 - W / 2, [e0 - 0.4, e1]], [x0 + W / 2, [w0 - 0.4, w1]]]) n.push(...ided(`dorms-power-pier-${x > 100 ? 'e' : 'w'}`, zs.flatMap((z) => [box(x - 0.22, z, x + 0.22, z + 0.4, PAVE, 2.7, C.base), box(x - 0.28, z - 0.06, x + 0.28, z + 0.46, 2.7, 2.8, C.cap)])));
  n.push({ id: 'dorms-power-floor', ...box(...grow(POWER, 0.15), -0.1, PAVE, C.floor) });
  // the gates, standing open against the wall inside: a frame, a sheet, two rails
  const leaf = (x, a, b) => [box(x - 0.025, a, x + 0.025, b, PAVE + 0.06, 2.2, C.steel), ...[0.5, 1.8].map((y) => drawn(x - 0.045, a, x + 0.045, b, y, y + 0.08, C.plate))];
  n.push(...ided('dorms-power-gate', [...leaf(x1 - W - 0.13, e1 + 0.05, e1 + 0.05 + ew), ...leaf(x0 + W + 0.13, w0 - 0.05 - ww + 0.12, w0 - 0.05)]));
  // the switch room: its walls to a flat roof, one doorway, louvers in the lane's side
  const [d0, d1] = [r2(dx - dw / 2), r2(dx + dw / 2)];
  n.push(...ided('dorms-switch-wall', [box(x0, z0, sx, z0 + W, PAVE, ROOM, C.brick), box(x0, z0 + W, x0 + W, sz, PAVE, ROOM, C.brick), box(sx - W, z0 + W, sx, sz, PAVE, ROOM, C.brick), box(x0 + W, sz - W, d0, sz, PAVE, ROOM, C.brick), box(d1, sz - W, sx - W, sz, PAVE, ROOM, C.brick), box(d0, sz - W, d1, sz, 2.2, ROOM, C.brick)]));
  n.push({ id: 'dorms-switch-roof', ...box(...grow(SWITCH, 0.18), ROOM, ROOM + 0.18, C.roof) }, { id: 'dorms-switch-lintel', ...drawn(d0 - 0.15, sz, d1 + 0.15, sz + 0.03, 2.2, 2.38, C.cap) });
  n.push(...ided('dorms-switch-door', [box(d0 - dw - 0.02, sz, d0 - 0.04, sz + 0.05, PAVE + 0.02, 2.18, C.steel), drawn(d0 - dw + 0.1, sz + 0.05, d0 - 0.16, sz + 0.065, 1.35, 1.75, C.sign)]));
  n.push(...ided('dorms-switch-louver', [drawn(sx, 403.6, sx + 0.03, 404.6, 1.7, 2.5, C.steel), ...[0, 1, 2, 3].map((k) => drawn(sx + 0.03, 403.66, sx + 0.055, 404.54, r2(1.78 + k * 0.18), r2(1.86 + k * 0.18), C.plate))]));
  // the plant, and the cable trench from the room to the transformer under its plates
  const [ta, tc] = [named('transformer')[0], named('generator')[0]].map(mid);
  named('switchgear').forEach((r, k) => n.push(prefab('busbar-frame', x0 + W + 0.42, mid(r)[1], { id: `dorms-busbar-${k + 1}`, yaw: 90 }, PAVE)));
  n.push(prefab('substation-control-panel', 101.2, z0 + W, { id: 'dorms-switch-panel' }, PAVE), prefab('yard-transformer', ta[0], ta[1], { id: 'dorms-transformer' }, PAVE), prefab('bunker-generator', tc[0], tc[1], { id: 'dorms-generator', yaw: 180, colors: { body: '#7a7f74', 'body-dark': '#5f6459' } }, PAVE));
  n.push(...ided('dorms-trench', Array.from({ length: 3 }, (_, k) => drawn(101.55, r2(sz + 0.12 + k * 0.98), 102.05, r2(sz + 1.06 + k * 0.98), PAVE, PAVE + 0.02, C.plate))));
  // a warning board beside each gate, outside
  for (const [id, x, s, z] of [['e', x1, 1, e1 + 1.25], ['w', x0, -1, w1 + 1.25]]) n.push({ id: `dorms-danger-${id}`, ...drawn(...(s > 0 ? [x, z - 0.62, x + 0.03, z + 0.62] : [x - 0.03, z - 0.62, x, z + 0.62]), 1.45, 1.95, C.sign) }, ...ided(`dorms-danger-word-${id}`, paint('DANGER', { at: [x + s * 0.03, 1.56, z], out: [s, 0], cell: 0.05, color: C.ink, off: 0, depth: 0.01, fine: true })));
  return n;
}

function pieces(ground) {
  const n = [], put = (name, rect, id, extra = {}, y = 0) => n.push(prefab(name, ...mid(rect), { id, ...extra }, y));
  const [[va, vb, vc]] = named('moving van');
  n.push(prefab('moving-van', (va + vc) / 2, vb + 3.24, { id: 'dorms-moving-van' }, PAVE));
  put('city-bus-open', named('shuttle bus, open')[0], 'dorms-shuttle-bus', { yaw: 90 });
  put('garden-shed', named('garden shed')[0], 'dorms-garden-shed', { yaw: 90 });
  named('plot').forEach((r, k) => put(k % 2 ? 'garden-bed-greens' : 'garden-bed-beans', r, `dorms-plot-${k + 1}`));
  put('hostel-water-tower', TOWER, 'dorms-water-tower', {}, PAVE);
  // nose in: the north row to block 1's end, the south row to the woods
  named('car').forEach((r, k) => put('car', r, `dorms-car-${k + 1}`, r[1] < 397 ? { yaw: 180 } : {}, LOT));
  // the boat, hauled up onto the bank, level on two timbers
  const [boat] = named('fishing boat'), hs = [boat[0], boat[2]].flatMap((x) => [boat[1], mid(boat)[1], boat[3]].map((z) => ground(x, z)));
  const y = r2(Math.max(...hs) + 0.16);
  put('inshore-boat', boat, 'dorms-boat', {}, y);
  n.push(...ided('dorms-boat-timber', [mid(boat)[1] - 1.9, mid(boat)[1] + 1.5].map((z) => box(boat[0] - 0.1, r2(z - 0.13), boat[2] + 0.1, r2(z + 0.13), r2(Math.min(...hs) - 0.2), y, C.timber))));
  // the yard's two trees, each in a brick bed
  for (const [id, name, scale] of [['raised bed, oak', 'tree-oak-1', 0.85], ['raised bed, birch', 'tree-birch-1', 1]]) {
    const [r] = named(id), [a, b, c, d] = r, w = 0.25, key = name.slice(5, -2);
    n.push(...ided(`dorms-bed-${key}`, [box(a, b, c, b + w, -0.1, 0.5, C.brick), box(a, d - w, c, d, -0.1, 0.5, C.brick), box(a, b + w, a + w, d - w, -0.1, 0.5, C.brick), box(c - w, b + w, c, d - w, -0.1, 0.5, C.brick), box(a + w, b + w, c - w, d - w, -0.1, 0.42, C.soil)]));
    put(name, r, `dorms-tree-${key}`, { yaw: 40, ...(scale !== 1 && { scale }) }, 0.42);
  }
  // clipped hedges, in runs of one length
  named('hedge').forEach(([a, b, c, d], k) => { const m = Math.round((c - a) / 2.3); for (let i = 0; i < m; i++) n.push(prefab('hedge-run', a + 2.3 * (i + 0.5), (b + d) / 2, { id: `dorms-hedge-${k + 1}-${i + 1}`, ...(i % 2 && { yaw: 180 }) })); });
  // the planted row, and the woods' edge by the tower
  const own = PIECES.filter((t) => !inPoly(WOODS, ...mid(t.rect)));
  own.filter((t) => t.name === 'tree').forEach((t, k) => put(t.rect[1] > 371 && t.rect[1] < 372 ? 'tree-oak-1' : ['tree-birch-2', 'tree-pine-1', 'tree-spruce-1', 'tree-birch-1'][k % 4], t.rect, `dorms-tree-${k + 1}`, { yaw: (k * 67) % 360, ...(k < 4 && { scale: [0.8, 0.86, 0.78, 0.84][k] }) }, -0.05));
  named('screen tree').forEach((r, k) => put('tree-oak-1', r, `dorms-screen-${k + 1}`, { yaw: 75 * k + 20, scale: 0.85 }));
  own.filter((t) => t.name === 'undergrowth').forEach(({ rect: [a, b, c, d] }, k) => [0.2, 0.75].forEach((t, i) => n.push(prefab('bush-tall', a + (c - a) * t, (b + d) / 2, { id: `dorms-under-${k + 1}-${i + 1}`, yaw: 80 * i + 30 * k }))));
  return n;
}

/** The woods from the east up to the lot, and past the tower, laid by the forest's rule in the plan's outline; `P` is the map's plan. */
function woods(P, poly, tag, density = 'medium') {
  const Q = { ...P, sites: P.sites.filter((s) => s.n !== 'M6'), clearings: [], buildings: [...P.buildings, { rect: grow(LOT_RECT, -2) }, { rect: grow(POWER, -1) }], forest: { seed: 418, density, mix: 'mixed', poly } };
  const trees = layTrees(Q), sit = (kind, y) => ({ prefab: name, x, z, yaw, scale }, k) => prefab(name, x, z, { id: `dorms-${tag}-${kind}-${k + 1}`, yaw, ...(scale !== 1 && { scale }) }, y);
  return [...trees.map(sit('tree', -0.1)), ...layUnder(Q, trees).map(sit('under', -0.06)), ...layClutter(Q, trees).map(sit('clutter', -0.02))];
}

/** `ground(x, z)` is the ground's height over the Dorms' own. */
export const dormsGrounds = (P, ground) => [...paving(), ...power(), ...pieces(ground), ...woods(P, WOODS, 'wood'), ...woods(P, NORTH_WOODS, 'north-wood', 'dense')];
