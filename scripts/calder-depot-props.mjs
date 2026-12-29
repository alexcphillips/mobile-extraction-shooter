// The mechanic depot's own props (scripts/calder-depot.mjs), written through the guarded writer.
// None holds loot. Origin on the floor under the middle, front on +z.
//   bus-on-lifts       a city bus with its wheels off on four column lifts, engine hatch up (long on z)
//   bus-shell          a bus body stripped to its ribs down one side, masked for paint, on dollies (long on z)
//   bus-wheel-rack     bus wheels in two tiers, along x: ends a line
//   bus-engine         a bus's diesel on a rolling stand, along x: waist
//   bus-parts-rack     gearboxes, radiators and drums on a heavy rack, a shelf bay left clear, along x: eye
//   engine-crate       a rebuilt engine boarded up to go out: eye
//   paint-mixing-bench a tinting machine and its drums, along x: waist
//   booth-filter-wall  a paint booth's extract wall, back at z = 0, along x
//
//   node scripts/calder-depot-props.mjs
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A solid box by its ends. */
const b = (x0, x1, y0, y1, z0, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
/** Drawn only. */
const d = (...a) => ({ ...b(...a), collide: false });
/** A drawn cylinder about its center: axis 'x', 'y' or 'z'. */
const cyl = (axis, x, y, z, radius, length, color, extra = {}) => ({
  type: 'cylinder',
  pos: [r3(x), r3(y - length / 2), r3(z)],
  radius,
  height: length,
  sides: 10,
  color,
  collide: false,
  ...(axis === 'x' ? { roll: 90 } : axis === 'z' ? { pitch: 90 } : {}),
  ...extra,
});
const both = (f) => [-1, 1].flatMap(f);

const STEEL = { steel: '#8d9296', dark: '#33373b', frame: '#565c61' };

// ---------------------------------------------------------------- the bus on its lifts
const Y = 0.78; // the body's underside
const busOnLifts = {
  id: 'bus-on-lifts',
  name: 'Bus on column lifts',
  tags: ['vehicle', 'industrial'],
  colors: { ...STEEL, paint: '#3f6f8f', 'paint-low': '#d8d3c4', roof: '#e4e0d5', glass: '#26343d', mask: '#b9a67c', lift: '#d08a2a', 'lift-dark': '#8a5a1c', sign: '#2b2d30', engine: '#6d7a5e', rust: '#7a5a44' },
  nodes: [
    b(-1.27, 1.27, Y, 3.2, -6, 6, 'paint'),
    d(-1.2, 1.2, 3.2, 3.36, -5.85, 5.85, 'roof'),
    d(-0.8, 0.8, 3.36, 3.66, -2.6, 0.2, 'steel'),
    // the skirt: left on forward, off behind where they're working
    d(-1.29, 1.29, Y + 0.02, Y + 0.5, 0.2, 5.98, 'paint-low'),
    ...[-4.9, -3.9, -1.9, -0.9].map((z) => d(-1.285, 1.285, Y + 0.03, Y + 0.5, z - 0.05, z + 0.05, 'frame')),
    d(-1.28, 1.28, Y + 0.08, Y + 0.44, -5.7, 0.1, 'dark'),
    // windows, two of them papered over
    d(-1.285, 1.285, 1.72, 2.82, -5.3, 4.1, 'glass'),
    ...[-3.6, -1.7, 0.2, 2.1].map((z) => d(-1.3, 1.3, 1.7, 2.84, z - 0.07, z + 0.07, 'paint')),
    ...[-2.65, 1.15].map((z) => d(-1.292, 1.292, 1.76, 2.78, z - 0.8, z + 0.8, 'mask')),
    // the doors' side
    ...[4.85, 1.15].map((z) => d(1.2, 1.31, Y + 0.12, 2.9, z - 0.55, z + 0.55, 'dark')),
    // the front: screen, blind, a panel off
    d(-1.16, 1.16, 1.6, 2.72, 5.9, 6.02, 'glass'),
    d(-1, 1, 2.8, 3.08, 5.9, 6.03, 'sign'),
    d(-0.5, 0.9, Y + 0.14, 1.42, 5.9, 6.015, 'dark'),
    ...both((s) => [d(s * 0.98 - 0.17, s * 0.98 + 0.17, Y + 0.55, Y + 0.75, 5.9, 6.04, 'roof')]),
    // behind: its window, route box and lamps
    d(-0.85, 0.85, 2.28, 2.8, -6.03, -5.9, 'glass'),
    d(-0.45, 0.45, 2.9, 3.1, -6.04, -5.9, 'sign'),
    ...both((s) => [d(s * 1.12 - 0.08, s * 1.12 + 0.08, 1.5, 1.95, -6.035, -5.9, 'rust')]),
    // the engine bay behind: open, its hatch propped up over it
    d(-1, 1, Y + 0.1, 2.05, -6.02, -5.9, 'dark'),
    d(-0.62, 0.5, Y + 0.16, 1.62, -6.16, -5.95, 'engine'),
    d(-0.5, 0.38, 1.62, 1.8, -6.12, -5.95, 'rust'),
    cyl('z', 0.72, 1.3, -6.08, 0.2, 0.16, 'steel'),
    { ...d(-1, 1, 2.08, 2.14, -7.1, -6, 'paint'), pitch: -14 },
    // chassis, axles, bare drums
    ...both((s) => [b(s * 0.55 - 0.08, s * 0.55 + 0.08, 0.5, Y, -5.7, 5.7, 'dark')]),
    ...[-4.6, -1.2, 1.4, 5].map((z) => d(-0.47, 0.47, 0.56, 0.7, z - 0.08, z + 0.08, 'frame')),
    ...[3.6, -2.9].flatMap((z) => [
      cyl('x', 0, 0.62, z, 0.1, 2.3, 'frame'),
      ...both((s) => [cyl('x', s * 1.12, 0.62, z, 0.27, 0.22, 'rust'), cyl('x', s * 1.25, 0.62, z, 0.09, 0.08, 'steel')]),
    ]),
    // nothing passes under it
    b(-0.45, 0.45, 0.12, 0.5, -5.6, 5.6, 'dark', { invisible: true }),
    // four columns, each with its foot, its carriage and its fork under the bus
    ...[3.6, -2.9].flatMap((z) =>
      both((s) => [
        b(s * 1.72 - 0.16, s * 1.72 + 0.16, 0.1, 2.5, z - 0.17, z + 0.17, 'lift'),
        d(s * 1.72 - 0.2, s * 1.72 + 0.2, 2.5, 2.62, z - 0.21, z + 0.21, 'lift-dark'),
        d(Math.min(s * 1.05, s * 1.9), Math.max(s * 1.05, s * 1.9), 0, 0.1, z - 0.5, z - 0.32, 'lift-dark'),
        d(Math.min(s * 1.05, s * 1.9), Math.max(s * 1.05, s * 1.9), 0, 0.1, z + 0.32, z + 0.5, 'lift-dark'),
        d(s * 1.72 - 0.17, s * 1.72 + 0.17, 0, 0.1, z - 0.32, z + 0.32, 'lift-dark'),
        d(s * 1.72 - 0.19, s * 1.72 + 0.19, 0.55, 1.0, z - 0.2, z + 0.2, 'steel'),
        d(Math.min(s * 0.6, s * 1.55), Math.max(s * 0.6, s * 1.55), 0.3, 0.38, z - 0.24, z - 0.14, 'steel'),
        d(Math.min(s * 0.6, s * 1.55), Math.max(s * 0.6, s * 1.55), 0.3, 0.38, z + 0.14, z + 0.24, 'steel'),
        d(Math.min(s * 1.5, s * 1.58), Math.max(s * 1.5, s * 1.58), 0.3, 0.6, z - 0.24, z + 0.24, 'steel'),
      ]),
    ),
  ],
};

// ---------------------------------------------------------------- the shell
const ribs = [-5.4, -4.2, -3, -1.8, -0.6, 0.6, 1.8, 3, 4.2, 5.4];
const busShell = {
  id: 'bus-shell',
  name: 'Bus body, stripped',
  tags: ['vehicle', 'industrial'],
  colors: { ...STEEL, primer: '#9a9c98', filler: '#b98a6a', roof: '#c9c7bf', mask: '#b9a67c', tape: '#4f7fa0', lining: '#c8b26a', inner: '#4a4c4b', dolly: '#a8452f', tire: '#232426' },
  nodes: [
    b(-1.24, 1.2, 0.55, 3.1, -6, 6, 'inner'),
    // the skinned side, its filler patches rubbed down
    d(-1.28, -1.2, 0.5, 3.12, -6.02, 6.02, 'primer'),
    ...[[-4.6, 0.8, 1.5], [0.9, 0.9, 1.3], [4.3, 0.7, 1.45]].map(([z, y0, y1]) => d(-1.29, -1.22, y0, y1, z - 0.6, z + 0.6, 'filler')),
    ...[-3.9, -1.6, 0.7, 3].flatMap((z) => [d(-1.3, -1.22, 1.62, 2.68, z - 1.06, z + 1.06, 'tape'), d(-1.31, -1.25, 1.68, 2.62, z - 1, z + 1, 'mask')]),
    // the stripped side: ribs and rails over the lining
    d(1.18, 1.215, 0.7, 1.5, -5.9, 2.4, 'lining'),
    ...ribs.map((z) => d(1.15, 1.29, 0.56, 3.06, z - 0.05, z + 0.05, 'frame')),
    d(1.15, 1.28, 0.5, 0.62, -6, 6, 'frame'),
    d(1.15, 1.275, 1.52, 1.62, -6, 6, 'frame'),
    d(1.15, 1.275, 2.7, 2.8, -6, 6, 'frame'),
    d(1.17, 1.3, 0.66, 1.5, 3.05, 5.35, 'primer'),
    // roof and ends
    d(-1.2, 1.18, 3.1, 3.24, -5.9, 5.9, 'roof'),
    ...[-3, 2.6].map((z) => d(-0.45, 0.45, 3.24, 3.32, z - 0.5, z + 0.5, 'dark')),
    d(-1.22, 1.18, 0.52, 1.5, 5.96, 6.05, 'primer'),
    d(-1.1, 1.06, 1.6, 2.75, 5.96, 6.03, 'tape'),
    d(-1.02, 0.98, 1.67, 2.68, 5.96, 6.045, 'mask'),
    d(-1.22, 1.18, 2.84, 3.08, 5.96, 6.05, 'primer'),
    d(-1.22, 1.18, 2.3, 3.08, -6.05, -5.96, 'primer'),
    d(-1, 0.96, 0.7, 2.2, -6.03, -5.96, 'dark'),
    // the dollies it's rolled about on
    ...[-4.2, 0, 4.2].flatMap((z) => [
      b(-1.1, 1.06, 0.3, 0.5, z - 0.35, z + 0.35, 'dolly'),
      ...both((s) => [d(s * 0.85 - 0.12, s * 0.85 + 0.12, 0.2, 0.3, z - 0.12, z + 0.12, 'dark'), cyl('x', s * 0.85, 0.15, z, 0.15, 0.12, 'tire')]),
    ]),
    b(-1, 0.96, 0.04, 0.3, -5.8, 5.8, 'dark', { invisible: true }),
  ],
};

// ---------------------------------------------------------------- the wheel rack
const wheel = (x, y) => [
  cyl('x', x, y, 0, 0.48, 0.28, 'tire', { sides: 12 }),
  cyl('x', x, y, 0, 0.27, 0.3, 'hub', { sides: 8 }),
  cyl('x', x, y, 0, 0.1, 0.33, 'dark', { sides: 6 }),
];
const wheelRack = {
  id: 'bus-wheel-rack',
  name: 'Bus wheel rack',
  tags: ['industrial', 'vehicle'],
  colors: { ...STEEL, tire: '#26272a', hub: '#b4b1a6', post: '#3f6f8f' },
  nodes: [
    ...both((s) => [-0.4, 0.4].map((z) => b(s * 1.41 - 0.05, s * 1.41 + 0.05, 0, 2.35, z - 0.05, z + 0.05, 'post'))),
    ...[0.12, 1.22].flatMap((y) => [-0.27, 0.27].map((z) => d(-1.36, 1.36, y, y + 0.08, z - 0.05, z + 0.05, 'frame'))),
    ...both((s) => [d(s * 1.41 - 0.035, s * 1.41 + 0.035, 1.14, 1.22, -0.35, 0.35, 'frame'), d(s * 1.41 - 0.035, s * 1.41 + 0.035, 2.2, 2.28, -0.35, 0.35, 'frame')]),
    d(-1.36, 1.36, 2.24, 2.32, 0.36, 0.43, 'frame'),
    d(-1.36, 1.36, 2.24, 2.32, -0.43, -0.36, 'frame'),
    ...[-1.12, -0.75, -0.38, 0, 0.38, 0.75, 1.12].flatMap((x) => wheel(x, 0.61)),
    ...[-1.12, -0.75, -0.38, 0, 0.75, 1.12].flatMap((x) => wheel(x, 1.71)),
    // two solid tiers of rubber: nothing sees or shoots through
    b(-1.34, 1.34, 0.14, 2.16, -0.36, 0.36, 'dark', { invisible: true }),
  ],
};

// ---------------------------------------------------------------- engines
const busEngine = {
  id: 'bus-engine',
  name: 'Bus engine on a stand',
  tags: ['industrial', 'vehicle'],
  colors: { ...STEEL, block: '#6d7a5e', 'block-dark': '#4f5946', rust: '#7a5a44', stand: '#a8452f', tire: '#232426', belt: '#1f2022' },
  nodes: [
    b(-0.72, 0.52, 0.42, 1.02, -0.3, 0.3, 'block'),
    d(-0.66, 0.46, 1.02, 1.16, -0.2, 0.2, 'block-dark'),
    ...[-0.5, -0.1, 0.3].map((x) => d(x - 0.13, x + 0.13, 1.16, 1.22, -0.15, 0.15, 'steel')),
    d(-0.56, 0.36, 0.3, 0.42, -0.22, 0.22, 'dark'),
    // manifold and turbo on the front, filters behind
    d(-0.6, 0.4, 0.84, 0.95, 0.28, 0.4, 'rust'),
    ...[-0.45, -0.1, 0.25].map((x) => d(x - 0.05, x + 0.05, 0.7, 0.85, 0.28, 0.36, 'rust')),
    cyl('x', 0.56, 0.93, 0.33, 0.14, 0.18, 'steel'),
    ...[-0.35, -0.08].map((x) => cyl('y', x, 0.66, -0.37, 0.08, 0.3, 'steel', { sides: 8 })),
    // flywheel one end, pulleys and belt the other
    cyl('x', 0.58, 0.64, 0, 0.27, 0.12, 'steel', { sides: 12 }),
    cyl('x', -0.77, 0.55, 0, 0.16, 0.1, 'dark'),
    cyl('x', -0.77, 0.9, 0.1, 0.1, 0.1, 'dark'),
    d(-0.8, -0.75, 0.55, 0.92, 0.12, 0.2, 'belt'),
    // the stand
    ...both((s) => [b(-0.85, 0.75, 0.14, 0.22, s * 0.36 - 0.05, s * 0.36 + 0.05, 'stand')]),
    ...[-0.6, 0.44].flatMap((x) => [d(x - 0.05, x + 0.05, 0.145, 0.215, -0.31, 0.31, 'stand'), ...both((s) => [d(x - 0.045, x + 0.045, 0.22, 0.56, s * 0.34 - 0.035, s * 0.34 + 0.035, 'stand')])]),
    ...[-0.75, 0.65].flatMap((x) => both((s) => [cyl('x', x, 0.07, s * 0.36, 0.07, 0.07, 'tire', { sides: 8 })])),
  ],
};
const engineCrate = {
  id: 'engine-crate',
  name: 'Crated engine',
  tags: ['industrial'],
  colors: { board: '#b08a58', 'board-dark': '#8b6b42', batten: '#c29c68', stencil: '#3a3027' },
  nodes: [
    ...[-0.5, 0, 0.5].map((x) => b(x - 0.07, x + 0.07, 0, 0.13, -0.5, 0.5, 'board-dark')),
    b(-0.6, 0.6, 0.13, 1.76, -0.46, 0.46, 'board'),
    // the boards' joints, battens round the edges, a brace across each long side
    ...[0.5, 0.86, 1.22].map((y) => d(-0.605, 0.605, y, y + 0.025, -0.465, 0.465, 'board-dark')),
    ...both((s) => [
      ...[-0.54, 0.54].map((x) => d(x - 0.07, x + 0.07, 0.14, 1.74, Math.min(s * 0.44, s * 0.5), Math.max(s * 0.44, s * 0.5), 'batten')),
      d(-0.47, 0.47, 0.14, 0.28, Math.min(s * 0.44, s * 0.495), Math.max(s * 0.44, s * 0.495), 'batten'),
      d(-0.47, 0.47, 1.6, 1.74, Math.min(s * 0.44, s * 0.495), Math.max(s * 0.44, s * 0.495), 'batten'),
      { ...d(-0.055, 0.055, 0.2, 1.7, Math.min(s * 0.44, s * 0.488), Math.max(s * 0.44, s * 0.488), 'batten'), roll: 34 },
    ]),
    d(-0.64, 0.64, 1.76, 1.82, -0.52, 0.52, 'board-dark'),
    ...[-0.4, 0.4].map((x) => d(x - 0.03, x + 0.03, 1.82, 1.835, -0.525, 0.525, 'stencil')),
    ...both((s) => [d(Math.min(s * 0.59, s * 0.612), Math.max(s * 0.59, s * 0.612), 0.92, 1.18, -0.2, 0.2, 'stencil')]),
  ],
};

// ---------------------------------------------------------------- the parts store's rack
const partsRack = {
  id: 'bus-parts-rack',
  name: 'Bus parts rack',
  tags: ['industrial', 'shelf'],
  front: 0,
  colors: { ...STEEL, post: '#3f6f8f', beam: '#c08a2e', board: '#9b835f', back: '#7d8385', cast: '#6d7a5e', drum: '#5b4d44', fin: '#40474b', carton: '#a98a5e', label: '#ddd6c4' },
  nodes: [
    ...both((s) => [
      ...[-0.5, 0.5].map((z) => b(s * 1.4 - 0.05, s * 1.4 + 0.05, 0, 2.7, z - 0.05, z + 0.05, 'post')),
      ...[0.5, 1.5, 2.5].map((y) => d(s * 1.4 - 0.03, s * 1.4 + 0.03, y, y + 0.06, -0.45, 0.45, 'post')),
    ]),
    // a mesh back down the middle that stops a shot and an eye, and the shelves either side of it
    b(-1.35, 1.35, 0.1, 2.62, -0.03, 0.03, 'back'),
    ...[0.12, 0.98, 1.84].flatMap((y) => [
      ...both((s) => [
        b(-1.35, 1.35, y, y + 0.04, Math.min(s * 0.035, s * 0.52), Math.max(s * 0.035, s * 0.52), 'board'),
        d(-1.35, 1.35, y - 0.1, y - 0.004, Math.min(s * 0.45, s * 0.54), Math.max(s * 0.45, s * 0.54), 'beam'),
      ]),
    ]),
    // the front: a gearbox and its bell on the floor shelf, radiators, one bay clear at the waist
    b(-1.2, -0.45, 0.16, 0.66, 0.08, 0.46, 'cast'),
    cyl('x', -0.36, 0.42, 0.27, 0.2, 0.2, 'steel', { sides: 12 }),
    ...[-1.0, -0.8, -0.6].map((x) => d(x - 0.02, x + 0.02, 0.2, 0.7, 0.07, 0.47, 'dark')),
    ...[0.15, 0.5, 0.85].map((x) => cyl('z', x + 0.05, 0.325, 0.27, 0.17, 0.36, 'drum', { sides: 12 })),
    ...[-1.15, -0.85, -0.55, -0.25].map((x) => b(x - 0.08, x + 0.08, 1.02, 1.66, 0.07, 0.47, 'fin')),
    ...[-1.15, -0.85, -0.55, -0.25].map((x) => d(x - 0.09, x + 0.09, 1.66, 1.71, 0.06, 0.48, 'steel')),
    ...[[-0.9, 0.5], [-0.25, 0.42], [0.7, 0.62]].flatMap(([x, h]) => [b(x - 0.27, x + 0.27, 1.88, 1.88 + h, 0.08, 0.45, 'carton'), d(x - 0.1, x + 0.1, 1.98, 2.12, 0.44, 0.456, 'label')]),
    // the back: axle hubs, a second gearbox high up, long shafts
    ...[-1, -0.55, -0.1].flatMap((x) => [cyl('y', x, 0.32, -0.28, 0.19, 0.32, 'drum', { sides: 12 }), cyl('y', x, 0.52, -0.28, 0.09, 0.08, 'steel', { sides: 8 })]),
    b(0.3, 1.2, 0.16, 0.62, -0.46, -0.08, 'carton'),
    ...[-0.4, -0.28, -0.16].map((z) => cyl('x', 0.1, 1.08, z, 0.05, 2.3, 'steel', { sides: 8 })),
    b(-0.5, 0.4, 1.88, 2.4, -0.46, -0.08, 'cast'),
    d(-0.52, -0.4, 1.94, 2.34, -0.48, -0.06, 'dark'),
  ],
};

// ---------------------------------------------------------------- the paint booth's
const mixingBench = {
  id: 'paint-mixing-bench',
  name: 'Paint mixing bench',
  tags: ['industrial'],
  front: 0,
  colors: { ...STEEL, top: '#a9adad', cabinet: '#5b666c', panel: '#d8d3c4', red: '#a8452f', blue: '#3f6f8f', yellow: '#d0a02a', white: '#e4e0d5' },
  nodes: [
    b(-1.2, 1.2, 0.86, 0.92, -0.4, 0.4, 'top'),
    b(-1.14, -0.3, 0.06, 0.86, -0.36, 0.34, 'cabinet'),
    d(-1.1, -0.34, 0, 0.06, -0.32, 0.28, 'dark'),
    ...[-0.92, -0.52].map((x) => d(x - 0.18, x + 0.18, 0.14, 0.78, 0.33, 0.365, 'steel')),
    ...both((s) => [b(1.1 - 0.04, 1.1 + 0.04, 0, 0.86, s * 0.33 - 0.04, s * 0.33 + 0.04, 'frame')]),
    d(-0.3, 1.14, 0.12, 0.18, -0.34, 0.32, 'frame'),
    // the drums it draws from, under the bench
    ...[['red', -0.02], ['blue', 0.4], ['yellow', 0.82]].flatMap(([c, x]) => [cyl('y', x, 0.43, 0, 0.19, 0.5, c), cyl('y', x, 0.69, 0, 0.17, 0.03, 'dark')]),
    b(-0.24, 1.02, 0.18, 0.7, -0.2, 0.2, 'dark', { invisible: true }),
    // the tinting machine: its body, the turret of nozzles, its tray
    b(-0.95, 0.05, 0.92, 1.5, -0.38, -0.02, 'panel'),
    d(-0.98, 0.08, 1.5, 1.58, -0.4, 0.02, 'cabinet'),
    d(-0.88, -0.02, 1.2, 1.44, -0.03, 0, 'dark'),
    cyl('y', -0.45, 1.2, 0.12, 0.2, 0.14, 'steel', { sides: 12 }),
    d(-0.53, -0.37, 1.27, 1.36, -0.02, 0.2, 'cabinet'),
    d(-0.66, -0.24, 0.92, 0.96, 0, 0.3, 'dark'),
    // the shaker at the other end
    b(0.45, 1.05, 0.92, 1.34, -0.34, 0.12, 'cabinet'),
    d(0.52, 0.98, 0.98, 1.28, 0.11, 0.15, 'white'),
    d(0.56, 0.94, 1.02, 1.24, 0.14, 0.165, 'dark'),
  ],
};
const filterWall = {
  id: 'booth-filter-wall',
  name: 'Paint booth extract wall',
  tags: ['industrial', 'structure'],
  front: 0,
  colors: { ...STEEL, panel: '#d9dad6', filter: '#a7ab9c', spray: '#7f8f98', light: '#f4f1df', stripe: '#d0a02a' },
  nodes: [
    b(-1.5, 1.5, 0, 3.2, 0, 0.3, 'panel'),
    d(-1.44, 1.44, 0.06, 0.32, 0.28, 0.325, 'stripe'),
    ...[-1.02, -0.34, 0.34, 1.02].flatMap((x, i) =>
      [0.42, 1.06, 1.7].flatMap((y, j) => [
        d(x - 0.31, x + 0.31, y, y + 0.58, 0.28, 0.33, 'frame'),
        d(x - 0.27, x + 0.27, y + 0.04, y + 0.54, 0.28, 0.345, (i + j) % 3 === 1 && j < 2 ? 'spray' : 'filter'),
      ]),
    ),
    d(-1.35, 1.35, 2.5, 2.72, 0.28, 0.36, 'light'),
    d(-1.42, 1.42, 2.44, 2.5, 0.28, 0.4, 'steel'),
    b(-0.5, 0.5, 3.2, 3.8, 0, 0.6, 'steel'),
    d(-0.54, 0.54, 3.46, 3.54, -0.01, 0.64, 'frame'),
  ],
};

const all = [busOnLifts, busShell, wheelRack, busEngine, partsRack, engineCrate, mixingBench, filterWall];
await writePrefabs(all.map(({ id, name, tags, colors, front, nodes }) => ({ formatVersion: 3, id, name, tags, ...(front === undefined ? {} : { front }), colors, nodes })), { by: import.meta.url });
console.log(all.map((p) => `${p.id} ${p.nodes.length}`).join(', '));
