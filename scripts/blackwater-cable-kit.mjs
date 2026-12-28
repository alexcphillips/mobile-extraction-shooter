// Blackwater cable landing station's own pieces (HB-2): what its plan (blackwater-cable-plan.mjs) needs that
// no other kit has. No loot in any.
//
//   node scripts/blackwater-cable-kit.mjs [--dry]
//
// - cable-frame: 7 m of the vault's cable frame, long along z: steel uprights with a board down the
//   middle (it blocks sight), the sea cables strapped along both faces and turned up through the ceiling.
// - cable-coil: spare sea cable laid down in a ring, 1.8 m across.
// - splicing-bench: 4 m, long along z, its back to −x: a cable clamped along it, the joint in its cradle.
// - cable-battery-stand: three tiers of glass cells on a steel stand, 1.96 m along x, front +z.
// - cable-console: the watch desk, 2.4 m along x, the operator's side +z.
// - cable-route-board: the cable's route on a wall board, 3.2 m along x, back at z 0, facing +z.
// - cable-winch: the winch that hauls the cable ashore, its drum across x, 1.8 × 2 m.
// - cable-beacon: the landmark, a yellow board on two legs with an anchor struck out, facing +z.
// - beach-chamber: the concrete box the cable comes up through, two steel lids.
// - diesel-tank: a small tank on two saddles, long along z.
// - culvert-end: a pipe's mouth in its headwall, facing +z; the ground covers its back.
// Writes through mapkit/prefab-writer.mjs.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
/** A box from its extents: x0, y0, z0, x1, y1, z1. */
const b = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({
  type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...extra,
});
const d = (...a) => b(...a.slice(0, 7), { collide: false, ...a[7] });
const make = (id, name, tags, colors, nodes) => ({ formatVersion: 3, id, name, tags, colors, nodes });
const cyl = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y), r3(z)], radius, height, color, sides: 12, ...extra });
/** A cylinder lying along x or z, its middle at (x, y, z). */
const lying = (axis, x, y, z, radius, length, color, extra = {}) => cyl(x, y - length / 2, z, radius, length, color, { ...(axis === 'x' ? { roll: 90 } : { pitch: 90 }), ...extra });
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();

function frame() {
  const H = 2.2;
  return make('cable-frame', 'Sea cable frame', ['industrial', 'electrical'], { steel: '#59646a', board: '#8c8f86', cable: '#26282a', 'cable-2': '#3a3d3f', strap: '#b9b39c', tag: '#c9a63f' }, [
    b(-0.05, 0.1, -3.42, 0.05, H, 3.42, 'board'),
    ...each(6, (i) => { const z = -3.45 + i * 1.38; return [b(-0.1, 0, z - 0.05, 0.1, H + 0.06, z + 0.05, 'steel'), b(-0.38, 0, z - 0.05, 0.38, 0.08, z + 0.05, 'steel')]; }),
    b(-0.1, H, -3.4, 0.1, H + 0.06, 3.4, 'steel'),
    // the cables, one over another on both faces, each turning up to the ceiling at its own upright
    ...each(4, (i) => [-1, 1].flatMap((s) => {
      const y = 0.45 + i * 0.4, end = 3.1 - i * 0.62, c = i % 2 ? 'cable-2' : 'cable', x = s * 0.2;
      return [
        d(x - 0.055, y - 0.055, -3.5, x + 0.055, y + 0.055, end, c), d(x - 0.055, y + 0.055, end - 0.11, x + 0.055, 2.78, end, c),
        ...[-2.76, -1.38, 0].map((z) => d(s * 0.05 + (s < 0 ? -0.22 : 0), y - 0.09, z - 0.045, s * 0.05 + (s < 0 ? 0 : 0.22), y - 0.055, z + 0.045, 'strap')),
        d(x - 0.07, y - 0.07, -3.2, x + 0.07, y + 0.07, -3.08, 'tag'),
      ];
    })),
  ]);
}

const coil = () => make('cable-coil', 'Sea cable, coiled', ['industrial'], { cable: '#2b2d2f', 'cable-2': '#404346', middle: '#77736a', strap: '#b9b39c' }, [
  ...each(6, (i) => cyl(0, i * 0.12, 0, [0.88, 0.9, 0.87, 0.89, 0.86, 0.84][i], 0.12, i % 2 ? 'cable-2' : 'cable', { sides: 16 })),
  cyl(0, 0.72, 0, 0.42, 0.015, 'middle', { sides: 12, collide: false }),
  ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => d(x ? x * 0.66 - 0.26 : -0.05, 0.725, z ? z * 0.66 - 0.26 : -0.05, x ? x * 0.66 + 0.26 : 0.05, 0.745, z ? z * 0.66 + 0.26 : 0.05, 'strap')),
]);

const bench = () => make('splicing-bench', 'Cable splicing bench', ['industrial', 'furniture'], { steel: '#59646a', top: '#8b7657', cable: '#26282a', clamp: '#3f7f86', joint: '#a8752f', back: '#8c8f86' }, [
  b(-0.42, 0.84, -2, 0.42, 0.92, 2, 'top'),
  ...[-1.85, -0.62, 0.62, 1.85].flatMap((z) => [b(-0.38, 0, z - 0.04, -0.3, 0.84, z + 0.04, 'steel'), b(0.3, 0, z - 0.04, 0.38, 0.84, z + 0.04, 'steel')]),
  b(-0.36, 0.2, -1.8, 0.36, 0.25, 1.8, 'steel'),
  b(-0.42, 0.92, -2, -0.38, 1.4, 2, 'back'),
  // the cable runs the bench's whole length and off its end to the floor; the joint is bolted into its cradle
  d(-0.06, 1.04, -1.95, 0.06, 1.16, 2.06, 'cable'), d(-0.06, 0.02, 2.06, 0.06, 1.16, 2.18, 'cable'),
  ...[-1.5, -0.7, 0.7, 1.5].map((z) => b(-0.16, 0.92, z - 0.09, 0.16, 1.22, z + 0.09, 'clamp')),
  b(-0.11, 0.98, -0.42, 0.11, 1.22, 0.42, 'joint'), b(-0.2, 0.92, -0.3, 0.2, 0.98, 0.3, 'steel'),
]);

const batteries = () => make('cable-battery-stand', 'Battery stand', ['industrial', 'electrical'], { steel: '#5d666b', cell: '#c3cbc6', acid: '#8fa29b', cap: '#3a3e41', bus: '#a8752f' }, [
  ...[-0.94, 0.94].flatMap((x) => [-0.34, 0.34].map((z) => b(x - 0.04, 0, z - 0.04, x + 0.04, 2.05, z + 0.04, 'steel'))),
  b(-0.9, 1.99, -0.38, 0.9, 2.05, 0.38, 'steel'),
  ...[0.2, 0.82, 1.44].flatMap((y) => [
    b(-0.9, y - 0.06, -0.38, 0.9, y, 0.38, 'steel'),
    b(-0.88, y, -0.33, 0.88, y + 0.38, 0.33, 'acid'), b(-0.88, y + 0.38, -0.33, 0.88, y + 0.42, 0.33, 'cell'),
    // each cell's edge, its posts and the bar that joins them
    ...each(9, (i) => { const x = -0.88 + (i * 1.76) / 8; return [-1, 1].map((s) => d(x - 0.012, y, s < 0 ? -0.345 : 0.33, x + 0.012, y + 0.42, s < 0 ? -0.33 : 0.345, 'cell')); }),
    ...[-0.17, 0.17].map((z) => d(-0.82, y + 0.42, z - 0.035, 0.82, y + 0.45, z + 0.035, 'bus')),
  ]),
]);

function console_() {
  return make('cable-console', 'Cable watch desk', ['electrical', 'furniture'], { body: '#6f7a78', top: '#b8b4a4', panel: '#39444a', screen: '#1d2a2c', trace: '#6fb59a', lamp: '#d9a441', lamp2: '#5fa06b', trim: '#2f363a' }, [
    b(-1.18, 0, -0.36, 1.18, 0.08, 0.02, 'trim'), b(-1.2, 0.08, -0.42, 1.2, 0.72, 0.06, 'body'), b(-1.2, 0.72, -0.42, 1.2, 0.77, 0.42, 'top'),
    ...[-1.17, 1.17].map((x) => b(x - 0.03, 0, 0.3, x + 0.03, 0.72, 0.38, 'trim')),
    b(-1.2, 0.77, -0.42, 1.2, 1.2, -0.12, 'body'), b(-1.24, 1.2, -0.44, 1.24, 1.24, -0.1, 'trim'),
    ...[-0.8, 0, 0.8].flatMap((x) => [
      d(x - 0.36, 0.83, -0.12, x + 0.36, 1.16, -0.1, 'panel'), d(x - 0.24, 0.88, -0.1, x + 0.1, 1.12, -0.09, 'screen'),
      d(x - 0.22, 0.97, -0.09, x - 0.08, 0.985, -0.085, 'trace'), d(x - 0.08, 1.03, -0.09, x + 0.08, 1.045, -0.085, 'trace'),
      ...[0.9, 0.98, 1.06].map((y, i) => d(x + 0.18, y, -0.1, x + 0.22, y + 0.03, -0.085, i === 1 ? 'lamp' : 'lamp2')),
    ]),
  ]);
}

function board() {
  const n = [b(-1.6, 0.9, 0, 1.6, 2.4, 0.05, 'frame'), d(-1.54, 0.96, 0.05, 1.54, 2.34, 0.06, 'sea')];
  // two shores and the cable stepping across between them, a lamp at every repeater
  n.push(...[[-1.54, 0.96, -1.2, 2.34], [-1.2, 1.5, -1.02, 2.34], [1.12, 0.96, 1.54, 1.9], [1.3, 1.9, 1.54, 2.34]].map(([x0, y0, x1, y1]) => d(x0, y0, 0.06, x1, y1, 0.068, 'land')));
  const route = [[-1.1, 1.62], [-0.72, 1.62], [-0.72, 1.36], [-0.1, 1.36], [-0.1, 1.78], [0.62, 1.78], [0.62, 1.48], [1.2, 1.48]];
  route.slice(1).forEach(([x, y], i) => { const [a, c] = route[i]; n.push(d(Math.min(a, x) - 0.015, Math.min(c, y) - 0.015, 0.068, Math.max(a, x) + 0.015, Math.max(c, y) + 0.015, 0.0745 + (i % 2) * 0.002, 'line')); });
  n.push(...[[-0.4, 1.36], [0.26, 1.78], [0.92, 1.48]].map(([x, y]) => d(x - 0.035, y - 0.035, 0.0765, x + 0.035, y + 0.035, 0.09, 'good')), d(-0.755, 1.455, 0.0765, -0.685, 1.525, 0.09, 'fault'));
  return make('cable-route-board', 'Cable route board', ['electrical', 'wall'], { frame: '#3f484c', sea: '#2f5360', land: '#a59b7c', line: '#e3dcc6', good: '#5fa06b', fault: '#c2482f' }, n);
}

const winch = () => make('cable-winch', 'Cable winch', ['industrial', 'machine'], { frame: '#c07a2c', dark: '#3b3f42', drum: '#59646a', cable: '#26282a', 'cable-2': '#3a3d3f', house: '#8f979b' }, [
  b(-0.88, 0, -0.98, -0.72, 0.16, 0.98, 'dark'), b(0.72, 0, -0.98, 0.88, 0.16, 0.98, 'dark'), b(-0.72, 0, -0.98, 0.72, 0.12, -0.84, 'dark'), b(-0.72, 0, 0.84, 0.72, 0.12, 0.98, 'dark'),
  // its cheeks, the drum between them, the cable on it and away over the front roller
  ...[-1, 1].map((s) => b(s < 0 ? -0.86 : 0.74, 0.16, -0.3, s < 0 ? -0.74 : 0.86, 1.35, 0.55, 'frame')),
  lying('x', 0, 0.86, 0.12, 0.66, 0.08, 'drum', { pos: [-0.68, 0.82, 0.12] }), lying('x', 0, 0.86, 0.12, 0.66, 0.08, 'drum', { pos: [0.68, 0.82, 0.12] }),
  { ...lying('x', 0, 0.86, 0.12, 0.5, 1.26, 'cable'), pos: [0, 0.23, 0.12] },
  ...[-0.45, -0.15, 0.15, 0.45].map((x) => ({ ...lying('x', x, 0.86, 0.12, 0.52, 0.13, 'cable-2', { collide: false }), pos: [x, 0.795, 0.12] })),
  b(-0.7, 0.16, -0.84, 0.7, 1.2, -0.42, 'house'), d(-0.55, 0.45, -0.86, 0.1, 1, -0.84, 'dark'), b(0.36, 1.2, -0.7, 0.48, 1.6, -0.58, 'dark'),
  { ...lying('x', 0, 0.3, 0.8, 0.09, 1.44, 'drum', { collide: false }), pos: [0, -0.42, 0.8] },
]);

function beacon() {
  const n = [], [L, H] = [1.35, 8.4], y0 = 5;
  for (const x of [-L, L]) n.push(b(x - 0.13, 0, -0.13, x + 0.13, H, 0.13, 'post'), b(x - 0.35, 0, -0.35, x + 0.35, 0.35, 0.35, 'foot'));
  n.push(b(-L - 0.35, y0, 0.13, L + 0.35, H + 0.25, 0.21, 'board'));
  n.push(...[1.6, 3.3].map((y) => b(-L + 0.13, y, -0.05, L - 0.13, y + 0.12, 0.05, 'post')));
  const f = (x0, a, x1, c, color, z = 0) => d(x0, a, 0.21 + z, x1, c, 0.23 + z, color);
  // the board's edge, the anchor, and the bar through it
  n.push(f(-1.6, y0 + 0.1, 1.6, y0 + 0.25, 'mark'), f(-1.6, H, 1.6, H + 0.15, 'mark'), f(-1.6, y0 + 0.25, -1.45, H, 'mark'), f(1.45, y0 + 0.25, 1.6, H, 'mark'));
  n.push(f(-0.13, y0 + 0.75, 0.13, y0 + 2.45, 'mark'), f(-0.55, y0 + 2.05, -0.13, y0 + 2.25, 'mark'), f(0.13, y0 + 2.05, 0.55, y0 + 2.25, 'mark'), f(-0.24, y0 + 2.45, 0.24, y0 + 2.85, 'mark'));
  n.push(f(-0.85, y0 + 0.75, -0.13, y0 + 1, 'mark'), f(0.13, y0 + 0.75, 0.85, y0 + 1, 'mark'), f(-0.98, y0 + 1, -0.75, y0 + 1.45, 'mark'), f(0.75, y0 + 1, 0.98, y0 + 1.45, 'mark'));
  n.push({ type: 'box', pos: [0, y0 + 0.2, 0.245], size: [0.2, 3, 0.02], color: 'bar', collide: false, roll: 45 });
  return make('cable-beacon', 'Cable beacon', ['landmark', 'sign'], { post: '#d8d3c2', foot: '#8f8c83', board: '#d9a62c', mark: '#26282a', bar: '#b33a2b' }, n);
}

const chamber = () => make('beach-chamber', 'Beach manhole', ['industrial'], { wall: '#96938a', lid: '#5e6a70', rib: '#4c565b', word: '#c9a63f' }, [
  b(-1.3, 0, -0.9, 1.3, 0.42, 0.9, 'wall'),
  ...[-0.62, 0.62].flatMap((x) => [b(x - 0.56, 0.42, -0.74, x + 0.56, 0.47, 0.74, 'lid'), ...[-0.35, 0, 0.35].map((k) => d(x + k - 0.03, 0.47, -0.64, x + k + 0.03, 0.49, 0.64, 'rib'))]),
  d(-1.3, 0.12, 0.9, 1.3, 0.24, 0.915, 'word'),
]);

const tank = () => make('diesel-tank', 'Diesel tank', ['industrial'], { shell: '#8f979b', band: '#59646a', saddle: '#96938a', pipe: '#3b3f42', word: '#c07a2c' }, [
  { type: 'cylinder', pos: [0, r3(1.2 - 1.3), 0], radius: 0.72, height: 2.6, color: 'shell', sides: 14, pitch: 90 },
  ...[-0.85, 0.85].flatMap((z) => [b(-0.6, 0, z - 0.14, 0.6, 0.72, z + 0.14, 'saddle'), { type: 'cylinder', pos: [0, r3(1.2 - 0.05), z], radius: 0.745, height: 0.1, color: 'band', sides: 14, pitch: 90, collide: false }]),
  b(-0.16, 1.88, -0.16, 0.16, 2.05, 0.16, 'band'), d(-0.04, 0.05, 1.32, 0.04, 1.0, 1.4, 'pipe'), d(-0.04, 0.05, 1.4, 0.04, 0.13, 1.55, 'pipe'),
]);

const culvert = () => make('culvert-end', 'Culvert mouth', ['industrial'], { wall: '#96938a', cap: '#a8a397', rim: '#7d7a72', dark: '#1c1e1f' }, [
  b(-1.7, 0, -0.35, 1.7, 1.15, 0, 'wall'), b(-1.78, 1.15, -0.42, 1.78, 1.27, 0.07, 'cap'),
  { type: 'cylinder', pos: [0, 0.45 - 0.04, 0.02], radius: 0.56, height: 0.08, color: 'rim', sides: 14, pitch: 90, collide: false },
  { type: 'cylinder', pos: [0, 0.45 - 0.05, 0.02], radius: 0.45, height: 0.1, color: 'dark', sides: 14, pitch: 90, collide: false },
]);

await writePrefabs([frame(), coil(), bench(), batteries(), console_(), board(), winch(), beacon(), chamber(), tank(), culvert()], { by: 'scripts/blackwater-cable-kit.mjs', dryRun: process.argv.includes('--dry') });
