// The props of Blackwater's Dorms' grounds (HB-2, M6), at the sizes their plan gives them
// (blackwater-dorms-grounds-plan.mjs). Fronts on +z. No loot in them: the containers go in with the map's loot pass.
//
//   node scripts/blackwater-dorms-grounds-kit.mjs [--dry]
//
// - hostel-water-tower: the Dorms' landmark, 22 m: a tank on four braced legs over its riser. No way up.
// - moving-van: a box van with its rear open and its ramp down, to walk into; the load left at the
//   cab end is solid. Its rear on −z, the ramp reaching 2.2 m past the body.
// - inshore-boat: a small fishing boat, 6.4 m, open aft with a wheelhouse forward; you can climb
//   in over her side. Origin the ground under her keel, bow on +z; she wants bearers under her.
// - garden-shed: walk-in, one doorway, a potting bench at the back.
// - garden-bed-greens, garden-bed-beans: a raised bed, 4.8 m long along x, its frame solid.
// - hedge-run: 2.3 m of clipped hedge along x, over eye height. Foliage: it hides and it stops you, but a shot passes.
// - busbar-frame: an open switch frame, 2.4 m along x: bars, insulators and breakers, no doors.
// - yard-transformer: an oil-filled transformer with its cooling fins and bushings.
// Writes through mapkit/prefab-writer.mjs.
import { b, cx, cy, cz, d, make, sd } from './blackwater-ship-kit.mjs';
import { along } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r = (v) => Math.round(v * 1000) / 1000;
const mirror = (f) => [-1, 1].flatMap(f);
const solidAlong = (a, c, w, h, color) => along(a, c, w, h, color, { collide: true });

function tower() {
  const L = 3, Y = 14.2, n = [];
  for (const x of [-L, L]) for (const z of [-L, L]) {
    n.push(b(x - 0.5, 0, z - 0.5, x + 0.5, 0.5, z + 0.5, 'concrete'), b(x - 0.16, 0.5, z - 0.16, x + 0.16, Y, z + 0.16, 'steel'));
  }
  // girts between the legs and one brace a bay on each side
  for (const [k, y] of [4.9, 9.4, Y - 0.24].entries()) {
    for (const s of [-L, L]) n.push(d(-L + 0.16, y, s - 0.08, L - 0.16, y + 0.2, s + 0.08, 'steel'), d(s - 0.08, y, -L + 0.16, s + 0.08, y + 0.2, L - 0.16, 'steel'));
    const [y0, y1, f] = [k ? [4.9, 9.4][k - 1] + 0.2 : 0.7, y, k % 2 ? -1 : 1];
    for (const s of [-L, L]) n.push(along([-f * (L - 0.16), y0, s], [f * (L - 0.16), y1, s], 0.07, 0.07, 'steel-dark'), along([s, y0, f * (L - 0.16)], [s, y1, -f * (L - 0.16)], 0.07, 0.07, 'steel-dark'));
  }
  // the riser, its valve box, the tank with its walkway and roof
  n.push({ ...cy(0, 0, 0, 0.9, 13.4, 'riser'), collide: true, sides: 12 }, b(-0.55, 0, 0.75, 0.55, 1.1, 1.5, 'steel'), d(-0.45, 0.2, 1.5, 0.45, 0.9, 1.53, 'steel-dark'));
  const T = (r, y0, y1, color, extra) => n.push(cy(0, y0, 0, r, y1 - y0, color, { sides: 16, ...extra }));
  T(1.9, 13.4, 13.9, 'tank-dark'); T(3.1, 13.9, Y + 0.1, 'tank-dark');
  T(4.75, Y + 0.1, Y + 0.22, 'steel-dark'); T(3.85, Y + 0.22, 19.4, 'tank'); T(3.9, 15.9, 17.3, 'band'); T(3.95, 19.4, 19.6, 'tank-dark');
  T(3.3, 19.6, 20.15, 'roof'); T(2.2, 20.15, 20.7, 'roof'); T(1.05, 20.7, 21.2, 'roof'); T(0.3, 21.2, 21.9, 'tank-dark');
  const R = 4.62, P = 16, at = (k) => [Math.sin((k / P) * 2 * Math.PI) * R, Math.cos((k / P) * 2 * Math.PI) * R];
  for (let k = 0; k < P; k++) {
    const [x, z] = at(k + 0.5), [p, q] = at(k + 1.5);
    n.push(d(x - 0.03, Y + 0.22, z - 0.03, x + 0.03, Y + 1.25, z + 0.03, 'steel'), along([x, Y + 1.28, z], [p, Y + 1.28, q], 0.05, 0.05, 'steel'), along([x, Y + 0.75, z], [p, Y + 0.75, q], 0.035, 0.035, 'steel'));
  }
  return make('hostel-water-tower', 'Hostel water tower', ['industrial', 'structure'], { steel: '#6a6f70', 'steel-dark': '#4d5354', concrete: '#97948a', riser: '#83898a', tank: '#b8b3a3', 'tank-dark': '#8b887c', band: '#8a4a40', roof: '#7a6f66' }, n);
}

const van = make('moving-van', 'Moving van, open', ['vehicle'], { paint: '#c9c4b3', box: '#d0ccbe', dark: '#2f3337', glass: '#3a5566', trim: '#4a5058', lamp: '#d9d4bf', light: '#93302b', inside: '#8f8c86', floor: '#7a6a52', stripe: '#3f6b5c', hub: '#9aa0a4', tire: '#232425', blanket: '#5f6b74', sofa: '#6b5a4c', cushion: '#7d6b5a', wood: '#6f5640', strap: '#b08a3a' }, [
  // the cab: hood-less, its glass raked
  b(-1.03, 0.45, 2, 1.03, 1.55, 3.3, 'paint'), b(-1.02, 1.55, 2, 1.02, 2.4, 3.26, 'glass', { top: [1.86, 0.92], lean: [0, -0.17] }), d(-0.94, 2.4, 1.99, 0.94, 2.48, 2.92, 'paint'),
  ...mirror((s) => [sd(s, 0.97, 1.5, 1.98, 1.045, 2.42, 2.12, 'paint'), sd(s, 1.03, 0.6, 2.75, 1.045, 1.5, 2.77, 'trim'), sd(s, 1.04, 1.65, 2.86, 1.26, 2.05, 3, 'trim'), sd(s, 0.6, 0.72, 3.28, 0.95, 0.92, 3.33, 'lamp')]),
  d(-1.04, 0.36, 3.2, 1.04, 0.64, 3.36, 'trim'), d(-0.5, 0.75, 3.29, 0.5, 1.1, 3.325, 'trim'),
  // the body: floor, sides, nose, roof; lashing rails inside, a stripe outside
  b(-1.05, 0.72, -3.24, 1.05, 0.95, 1.9, 'floor'), b(-0.5, 0.45, -3, 0.5, 0.72, 2, 'dark'),
  ...mirror((s) => [b(s < 0 ? -1.05 : 0.98, 0.95, -3.24, s < 0 ? -0.98 : 1.05, 2.95, 1.9, 'box'), sd(s, 0.95, 1.75, -3, 0.98, 1.83, 1.7, 'trim'), sd(s, 1.05, 1.25, -3.1, 1.062, 1.6, 1.8, 'stripe'), sd(s, 0.72, 0.5, -3.27, 1, 0.68, -3.2, 'light')]),
  b(-0.98, 0.95, 1.82, 0.98, 2.95, 1.9, 'box'), b(-1.05, 2.95, -3.24, 1.05, 3.03, 1.9, 'box'), d(-0.96, 2.62, -3.2, 0.96, 2.95, -2.75, 'trim'),
  // the ramp down to the ground
  solidAlong([0, 0.94, -3.2], [0, 0.03, -5.42], 1.5, 0.07, 'trim'), ...mirror((s) => [along([s * 0.72, 1.0, -3.24], [s * 0.72, 0.09, -5.42], 0.06, 0.07, 'dark')]),
  // what was loaded first: a wardrobe in blankets, strapped, and a table on its side
  b(-0.94, 0.95, 1.05, 0.12, 2.75, 1.78, 'blanket'), d(-0.96, 1.5, 1.035, 0.14, 1.56, 1.79, 'strap'), d(-0.96, 2.2, 1.035, 0.14, 2.26, 1.79, 'strap'),
  // a sofa stood on its end beside it
  b(0.2, 0.95, 1.42, 0.92, 2.7, 1.78, 'sofa'), b(0.2, 0.95, 1.08, 0.92, 1.13, 1.42, 'sofa'), b(0.2, 2.52, 1.08, 0.92, 2.7, 1.42, 'sofa'), d(0.24, 1.15, 1.3, 0.88, 1.82, 1.42, 'cushion'), d(0.24, 1.84, 1.3, 0.88, 2.5, 1.42, 'cushion'),
  b(0.83, 0.95, -0.5, 0.93, 1.72, 0.85, 'wood'), d(0.75, 1.02, -0.4, 0.83, 1.1, 0.75, 'wood'), d(0.75, 1.55, -0.4, 0.83, 1.63, 0.75, 'wood'),
  ...mirror((s) => [2.55, -1.9].flatMap((z) => [cx(s * 0.92, 0.42, z, 0.42, 0.26, 'tire', { sides: 14 }), cx(s * 1.05, 0.42, z, 0.23, 0.04, 'hub', { sides: 8 })])),
]);

/** A drawn slab from its outline [x, z], y0 to y1. */
const prism = (pts, y0, y1, color) => ({ type: 'hull', pos: [0, 0, 0], points: [y0, y1].flatMap((y) => pts.map(([x, z]) => [x, y, z])), color });
function boat() {
  const K = 0.3, G = 1.12, S = 1.2, n = []; // keel's height over the ground, the gunwale's over it all, where the bow starts
  // the aft body: floor, sides leaning out, transom
  n.push(b(-0.1, 0, -3, 0.1, K, 2.2, 'keel'), b(-0.78, K + 0.03, -3.05, 0.78, K + 0.14, S, 'deck'));
  for (const s of [-1, 1]) {
    n.push(b(Math.min(s * 0.78, s * 0.88), K, -3.05, Math.max(s * 0.78, s * 0.88), G, S, 'hull', { lean: [s * 0.2, 0] }), sd(s, 0.94, G, -3.1, 1.12, G + 0.06, S, 'rail'));
    // the bow: each side drawn in to the stem
    const wall = (y0, x0, x1, z1, color, w) => solidAlong([s * x0, y0, S - 0.04], [s * x1, y0, z1], w, 0.42, color);
    n.push(wall(K + 0.23, 0.83, 0.05, 2.75, 'hull', 0.12), wall(K + 0.63, 0.98, 0.05, 3.1, 'hull', 0.12), along([s * 1.03, G + 0.03, S], [s * 0.04, G + 0.03, 3.2], 0.16, 0.06, 'rail'));
  }
  n.push(b(-0.9, K, -3.12, 0.9, G, -3.02, 'hull'), d(-1.02, G, -3.16, 1.02, G + 0.06, -2.98, 'rail'), d(-0.07, K - 0.05, 2.7, 0.07, G + 0.14, 3.16, 'keel', { lean: [0, 0.12] }));
  n.push(b(-0.58, K + 0.03, S, 0.58, K + 0.14, 1.6, 'deck'), prism([[-0.79, 1.52], [0.79, 1.52], [0.03, 3.02], [-0.03, 3.02]], G - 0.1, G - 0.03, 'deck'));
  // the wheelhouse: three sides and a roof, open aft
  const [a, c, H] = [0.35, 1.5, 2.3];
  n.push(b(-0.62, K + 0.14, c - 0.06, 0.62, 1.45, c, 'house'), b(-0.62, 1.45, c - 0.05, 0.62, H - 0.08, c - 0.01, 'glass'), ...mirror((s) => [b(s < 0 ? -0.62 : 0.56, K + 0.14, a, s < 0 ? -0.56 : 0.62, 1.45, c - 0.06, 'house'), b(s < 0 ? -0.61 : 0.57, 1.45, a + 0.1, s < 0 ? -0.57 : 0.61, H - 0.08, c - 0.14, 'glass'), sd(s, 0.555, 1.45, a, 0.625, H - 0.08, a + 0.1, 'house'), sd(s, 0.555, 1.45, c - 0.12, 0.625, H - 0.08, c + 0.005, 'house')]), d(-0.03, 1.45, c - 0.06, 0.03, H - 0.08, c + 0.004, 'house'));
  n.push(b(-0.74, H - 0.08, a - 0.12, 0.74, H, c + 0.16, 'rail'), cy(0.4, H, 1.0, 0.03, 0.9, 'steel', { sides: 6 }), d(0.32, H + 0.9, 0.92, 0.48, H + 1, 1.08, 'lamp'), d(-0.45, 1.0, c - 0.3, 0.45, 1.12, c - 0.06, 'rail'), cz(0, 1.2, c - 0.34, 0.17, 0.04, 'steel', { sides: 10 }));
  // the outboard, tipped up, and a stripe along her side
  n.push(d(-0.17, G + 0.02, -3.5, 0.17, G + 0.5, -3.12, 'steel', { top: [0.28, 0.3] }), along([0, G + 0.08, -3.34], [0, G - 0.42, -3.75], 0.1, 0.14, 'steel'), ...mirror((s) => [d(Math.min(s * 1.0, s * 1.045), G - 0.22, -3.04, Math.max(s * 1.0, s * 1.045), G - 0.1, S, 'stripe', { lean: [s * 0.03, 0] })]));
  return make('inshore-boat', 'Fishing boat, small', ['vehicle', 'port'], { hull: '#4c6670', keel: '#5a4636', deck: '#8b8474', rail: '#d3cfc0', house: '#c8c4b5', glass: '#3a4f58', steel: '#3b4043', lamp: '#d9d4bf', stripe: '#b7663f' }, n);
}

function shed() {
  const [W, D, H] = [1.7, 1.4, 2.2], n = [];
  n.push(b(-W, 0, -D, W, 0.08, D, 'floor'));
  n.push(b(-W, 0.08, -D, W, H, -D + 0.09, 'board'), b(-W, 0.08, -D + 0.09, -W + 0.09, H, D - 0.09, 'board'));
  // the right side has a window; the front a doorway
  const w = [W - 0.09, W];
  n.push(b(w[0], 0.08, -D + 0.09, w[1], 1.1, D - 0.09, 'board'), b(w[0], 1.85, -D + 0.09, w[1], H, D - 0.09, 'board'), b(w[0], 1.1, -D + 0.09, w[1], 1.85, -0.55, 'board'), b(w[0], 1.1, 0.55, w[1], 1.85, D - 0.09, 'board'), { type: 'glass', pos: [W - 0.045, 1.1, 0], size: [1.1, 0.75], yaw: 90, color: 'glass' });
  n.push(b(-W, 0.08, D - 0.09, -0.95, H, D, 'board'), b(0.15, 0.08, D - 0.09, W, H, D, 'board'), b(-0.95, 2.08, D - 0.09, 0.15, H, D, 'board'));
  // laps in the boarding, corner posts, the door frame, the door hooked back against the front
  for (const y of [0.5, 0.92, 1.34, 1.76]) n.push(d(-W, y, -D - 0.015, W, y + 0.03, -D, 'lap'), d(-W - 0.015, y, -D, -W, y + 0.03, D, 'lap'), d(-W, y, D, -1.03, y + 0.03, D + 0.015, 'lap'));
  for (const x of [-W, W]) for (const z of [-D, D]) n.push(d(x - 0.06, 0, z - 0.06, x + 0.06, H, z + 0.06, 'trim'));
  n.push(d(-1.02, 0.08, D, -0.95, 2.14, D + 0.03, 'trim'), d(0.15, 0.08, D, 0.22, 2.14, D + 0.03, 'trim'), d(-0.95, 2.08, D, 0.15, 2.14, D + 0.03, 'trim'), d(0.26, 0.12, D + 0.02, 1.34, 2.05, D + 0.07, 'door'), ...[0.4, 1.6].map((y) => d(0.3, y, D + 0.07, 1.3, y + 0.12, D + 0.09, 'lap')));
  // one roof falling to the back
  n.push(b(-W, H, D - 0.09, W, H + 0.42, D, 'board'), ...mirror((s) => [b(s < 0 ? -W : W - 0.09, H, -D + 0.09, s < 0 ? -W + 0.09 : W, H + 0.38, D - 0.09, 'board', { top: [0.09, 0.06], lean: [0, D - 0.12] })]), solidAlong([0, H + 0.52, D + 0.3], [0, H + 0.02, -D - 0.25], 3.76, 0.08, 'roof'), along([0, H + 0.53, D + 0.32], [0, H + 0.41, D + 0.31], 3.8, 0.05, 'trim'));
  // the potting bench across the back, tools hung on the left wall
  n.push(b(-1.55, 0.84, -1.28, 0.7, 0.92, -0.72, 'wood'), ...[-1.5, 0.58].map((x) => b(x, 0.08, -1.24, x + 0.08, 0.84, -0.76, 'wood')), d(-1.45, 0.3, -1.2, 0.58, 0.35, -0.8, 'wood'), d(-1.55, 0.92, -1.31, 0.7, 1.12, -1.28, 'wood'));
  for (const [z, h, kind] of [[-0.3, 0.32, 'spade'], [0.05, 0.3, 'fork'], [0.4, 0.12, 'rake']]) n.push(d(-1.6, 0.75, z - 0.018, -1.565, 1.85, z + 0.018, 'wood'), d(-1.6, 0.75 - h, z - (kind === 'rake' ? 0.2 : 0.1), -1.575, 0.76, z + (kind === 'rake' ? 0.2 : 0.1), 'steel'));
  n.push(d(-1.61, 1.62, -0.45, -1.56, 1.68, 0.55, 'trim'));
  return make('garden-shed', 'Garden shed', ['home', 'structure'], { board: '#6f7a63', lap: '#5e6853', trim: '#b9b39f', roof: '#4b4d4b', door: '#5c6652', floor: '#857a68', wood: '#7a6048', glass: '#3a4048', steel: '#54595b' }, n);
}

/** A raised bed: boards on posts, soil, and what grows in it. */
const bed = (id, name, grow) => make(id, name, ['nature', 'home'], { board: '#75614a', post: '#5d4c3a', soil: '#4d4034', leaf: '#5f7845', leaf2: '#74894f', pale: '#8b9a66', cane: '#9a8560' }, [
  b(-2.4, 0, -0.75, 2.4, 0.36, -0.69, 'board'), b(-2.4, 0, 0.69, 2.4, 0.36, 0.75, 'board'), b(-2.4, 0, -0.69, -2.34, 0.36, 0.69, 'board'), b(2.34, 0, -0.69, 2.4, 0.36, 0.69, 'board'), b(-2.34, 0, -0.69, 2.34, 0.3, 0.69, 'soil'),
  ...[-2.42, 0, 2.42].flatMap((x) => mirror((s) => [d(x - 0.05, 0, s * 0.77 - 0.04, x + 0.05, 0.42, s * 0.77 + 0.04, 'post')])), ...grow,
]);
const greens = bed('garden-bed-greens', 'Garden bed, greens', [-0.42, 0, 0.42].flatMap((z, j) => Array.from({ length: 9 }, (_, i) => {
  const x = -2.06 + i * 0.515, big = (i * 5 + j * 3) % 7, s = 0.16 + (big % 3) * 0.02;
  return big === 0 ? [] : [cy(x, 0.3, z, s, 0.13, j === 1 ? 'pale' : 'leaf', { sides: 7 }), cy(x, 0.43, z, s * 0.62, 0.09, j === 1 ? 'leaf2' : 'pale', { sides: 6 })];
}).flat()));
const beans = bed('garden-bed-beans', 'Garden bed, beans on canes', [
  ...Array.from({ length: 6 }, (_, i) => -2 + i * 0.8).flatMap((x) => [along([x, 0.3, -0.42], [x, 1.85, 0.04], 0.03, 0.03, 'cane'), along([x, 0.3, 0.42], [x, 1.85, -0.04], 0.03, 0.03, 'cane')]), along([-2.15, 1.78, 0], [2.15, 1.78, 0], 0.035, 0.035, 'cane'),
  ...Array.from({ length: 6 }, (_, i) => -2 + i * 0.8).flatMap((x, i) => mirror((s) => [d(x - 0.24, 0.32, s * 0.36 - 0.1, x + 0.24, 0.85 + ((i * 3) % 4) * 0.06, s * 0.36 + 0.1, i % 2 ? 'leaf' : 'leaf2', { top: [0.34, 0.14], lean: [0, -s * 0.12] }), ...((i + s) % 3 ? [d(x - 0.18, 0.95, s * 0.2 - 0.08, x + 0.18, 1.45 + (i % 3) * 0.07, s * 0.2 + 0.08, i % 2 ? 'leaf2' : 'leaf', { top: [0.24, 0.1], lean: [0, -s * 0.1] })] : [])])),
]);

const hedge = make('hedge-run', 'Clipped hedge', ['nature'], { leaves: '#51663a', 'leaves-dark': '#435630', stem: '#4d3f30' }, [
  // lumps a clipper left, each its own size, over a darker body
  d(-1.16, 0.12, -0.38, 1.16, 1.5, 0.38, 'leaves-dark', { top: [2.32, 0.8] }),
  ...[[-1.17, -0.5, 0.5, 1.84, 0.02], [-0.56, 0.12, 0.38, 1.76, -0.03], [0.05, 0.66, 0.56, 1.88, 0.03], [0.6, 1.17, 0.44, 1.8, -0.01]].map(([x0, x1, y0, y1, z]) => d(x0, y0, z - 0.45, x1, y1, z + 0.45, 'leaves', { top: [r((x1 - x0) * 0.86), 0.72] })),
  ...[-0.8, 0, 0.8].map((x) => d(x - 0.04, 0, -0.04, x + 0.04, 0.14, 0.04, 'stem')),
  // too thick to push through; a shot still passes
  b(-1.17, 0, -0.4, 1.17, 1.8, 0.4, 'leaves', { invisible: true }),
]);

const busbar = make('busbar-frame', 'Busbar and breaker frame', ['industrial'], { frame: '#565c5e', plinth: '#4a4b4d', bar: '#a06a42', insulator: '#8a4f3f', breaker: '#7d8588', dark: '#2f3335', handle: '#a8493c', plate: '#b9bcb6' }, [
  b(-1.2, 0, -0.38, 1.2, 0.12, 0.38, 'plinth'),
  ...[-1.17, -0.4, 0.4, 1.17].map((x) => b(x - 0.03, 0.12, -0.36, x + 0.03, 2.2, -0.3, 'frame')), ...[-1.17, 1.17].map((x) => b(x - 0.03, 0.12, 0.26, x + 0.03, 2.2, 0.32, 'frame')),
  b(-1.2, 2.2, -0.36, 1.2, 2.26, -0.3, 'frame'), b(-1.2, 2.2, 0.26, 1.2, 2.26, 0.32, 'frame'), ...[-1.17, 1.17].map((x) => d(x - 0.03, 2.2, -0.3, x + 0.03, 2.26, 0.26, 'frame')),
  // three bars across the top on their insulators, a breaker in each bay fed from them
  ...[-0.2, 0, 0.2].map((z) => d(-1.12, 1.98, z - 0.012, 1.12, 2.05, z + 0.012, 'bar')), ...[-0.95, 0, 0.95].flatMap((x) => [-0.2, 0, 0.2].map((z) => cy(x, 2.05, z, 0.04, 0.15, 'insulator', { sides: 8 }))),
  ...[-0.95, 0, 0.95].map((x) => d(x - 0.03, 2.2, -0.3, x + 0.03, 2.24, 0.26, 'frame')),
  ...[-0.78, 0, 0.78].flatMap((x) => [b(x - 0.27, 0.62, -0.3, x + 0.27, 1.32, 0.16, 'breaker'), d(x - 0.2, 1.05, 0.16, x + 0.2, 1.24, 0.175, 'plate'), d(x - 0.035, 0.74, 0.16, x + 0.035, 0.98, 0.24, 'handle'), ...[-0.15, 0, 0.15].flatMap((q) => [cy(x + q, 1.32, -0.06, 0.035, 0.12, 'insulator', { sides: 8 }), d(x + q - 0.012, 1.44, -0.075, x + q + 0.012, 1.99, -0.045, 'bar'), d(x + q - 0.03, 0.12, -0.1, x + q + 0.03, 0.62, -0.04, 'dark')])]),
  b(-1.14, 0.12, -0.28, 1.14, 0.5, -0.22, 'dark'),
]);

const transformer = make('yard-transformer', 'Transformer, oil filled', ['industrial'], { plinth: '#8d8a81', tank: '#6d7a74', fin: '#5d6964', lid: '#7b8882', bushing: '#8a4f3f', bar: '#a06a42', sign: '#c9a63f', ink: '#2b2b2b', dark: '#3d4446' }, [
  b(-1.4, 0, -1.15, 1.4, 0.16, 1.15, 'plinth'), ...[-0.6, 0.6].map((x) => b(x - 0.1, 0.16, -0.7, x + 0.1, 0.3, 0.7, 'dark')), b(-0.95, 0.3, -0.62, 0.95, 1.75, 0.62, 'tank'), b(-1.02, 1.75, -0.69, 1.02, 1.85, 0.69, 'lid'),
  // the cooling fins down both long sides, one solid behind them
  ...mirror((s) => [b(-0.74, 0.5, Math.min(s * 0.62, s * 0.92), 0.74, 1.55, Math.max(s * 0.62, s * 0.92), 'fin', { top: [1.48, 0.3] }), ...Array.from({ length: 8 }, (_, i) => d(-0.8 + i * 0.22, 0.44, Math.min(s * 0.63, s * 1.02), -0.74 + i * 0.22, 1.62, Math.max(s * 0.63, s * 1.02), 'tank'))]),
  ...[-0.5, 0, 0.5].flatMap((x) => [cy(x, 1.85, 0.2, 0.1, 0.2, 'bushing', { sides: 10 }), cy(x, 2.05, 0.2, 0.065, 0.32, 'bushing', { sides: 10 }), cy(x, 2.37, 0.2, 0.025, 0.12, 'bar', { sides: 6 })]),
  cx(0, 2.2, -0.38, 0.2, 1.5, 'lid', { sides: 12 }), ...[-0.5, 0.5].map((x) => d(x - 0.05, 1.85, -0.43, x + 0.05, 2.02, -0.33, 'dark')),
  b(0.95, 0.75, -0.3, 1.18, 1.45, 0.3, 'lid'), d(1.18, 0.95, -0.16, 1.19, 1.25, 0.16, 'sign', {}), d(1.19, 1.0, -0.03, 1.197, 1.2, 0.03, 'ink'),
]);

if (import.meta.filename === process.argv[1])
  await writePrefabs([tower(), van, boat(), shed(), greens, beans, hedge, busbar, transformer], { by: 'scripts/blackwater-dorms-grounds-kit.mjs', dryRun: process.argv.includes('--dry') });
