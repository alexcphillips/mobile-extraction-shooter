// What's been dragged out of the closed rooms into the Blackwater Dorms' upstairs halls (HB-2, M6): solid
// pieces to stop behind, at the sizes their plan gives them (blackwater-dorms-plan.mjs: `hall`). Each stands
// with −x to the hall's wall, z along the hall. No loot, and nothing with a door to look searchable.
//
//   node scripts/blackwater-dorms-halls-kit.mjs [--dry]
//
// - dorm-shelving-loaded: steel shelving, 1.2 m, its back a solid sheet, rolled mattresses on it; pulled half across the hall.
// - dorm-beds-on-end: three bed frames and four mattresses stood on end, front to back.
// - dorm-couch-on-end: a couch stood on its arm, a mattress against it.
// Writes through mapkit/prefab-writer.mjs.
import { b, cx, d, make } from './blackwater-ship-kit.mjs';
import { along } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const shelves = make('dorm-shelving-loaded', 'Dorm shelving, loaded', ['home'], { shelf: '#6d7679', 'shelf-dark': '#535b5d', roll: '#a59d8a', 'roll-end': '#8b8372', strap: '#5c5a52', gray: '#7c8280' }, [
  b(-0.6, 0.06, -0.25, 0.6, 1.92, -0.22, 'shelf-dark'),
  // the back's ribs and cross brace, seen from the hall's other end
  ...[0.1, 0.7, 1.3, 1.84].map((y) => d(-0.6, y, -0.265, 0.6, y + 0.06, -0.25, 'shelf')), along([-0.56, 0.18, -0.258], [0.56, 1.82, -0.258], 0.04, 0.012, 'shelf'), along([-0.56, 1.82, -0.272], [0.56, 0.18, -0.272], 0.04, 0.012, 'shelf'),
  ...[-0.6, 0.57].map((x) => b(x, 0, -0.22, x + 0.03, 1.92, 0.25, 'shelf')),
  ...[0.12, 0.72, 1.32, 1.86].map((y) => b(-0.57, y, -0.22, 0.57, y + 0.03, 0.24, 'shelf')),
  // rolled mattresses, two to a shelf, end on to the uprights
  ...[[0.15, 0.2, 'roll'], [0.75, 0.21, 'gray'], [1.35, 0.19, 'roll']].flatMap(([y, r, color], k) => [
    { ...cx(0, y + r, 0, r, 1.02, color, { sides: 12 }), collide: false },
    ...[-0.28, 0.28].map((x) => ({ ...cx(x, y + r, 0, r + 0.008, 0.05, 'strap', { sides: 12 }), collide: false })),
    d(-0.5, y, -0.2, 0.5, y + 0.02, 0.2, 'roll-end'),
  ]),
]);

/** A bed frame on end, its slats at z: the two rails, the head and foot bars across. */
const frame = (z, x) => [
  ...[-0.46, 0.42].map((q) => d(x + q, 0, z, x + q + 0.04, 2, z + 0.06, 'frame')),
  ...[0.02, 0.5, 1, 1.5, 1.94].map((y) => d(x - 0.42, y, z + 0.01, x + 0.42, y + 0.04, z + 0.05, 'frame-dark')),
];
/** A mattress on end, ticking stripes down both faces, piped round its edge. */
const mattress = (z, x, h, color) => [
  b(x - 0.43, 0, z, x + 0.43, h, z + 0.17, color), d(x - 0.44, 0.02, z + 0.07, x + 0.44, h + 0.01, z + 0.1, 'piping'),
  ...[-0.3, -0.1, 0.1, 0.3].map((q) => d(x + q - 0.025, 0.03, z - 0.004, x + q + 0.025, h - 0.03, z + 0.174, 'stripe')),
];
const TICK = { mattress: '#a49a84', 'mattress-2': '#8c8f88', stripe: '#5f6b74', piping: '#c1b9a6' };
// pushed together unevenly, so between them they reach further out than any one
const beds = make('dorm-beds-on-end', 'Dorm beds, stood on end', ['home', 'debris'], { frame: '#5b6866', 'frame-dark': '#434d4c', ...TICK }, [
  ...frame(-0.55, -0.12), ...mattress(-0.46, 0.14, 1.9, 'mattress'), ...mattress(-0.27, -0.14, 1.86, 'mattress-2'), ...frame(-0.07, 0.12), ...mattress(0.02, -0.13, 1.88, 'mattress'), ...mattress(0.22, 0.13, 1.9, 'mattress-2'), ...frame(0.42, -0.1),
]);

const couch = make('dorm-couch-on-end', 'Dorm couch, stood on end', ['home', 'debris'], { fabric: '#7b5a47', 'fabric-dark': '#5e4537', leg: '#2f302d', web: '#8a7a62', ...TICK }, [
  b(-0.57, 0.02, -0.5, 0.31, 1.98, -0.12, 'fabric-dark'), ...[0, 1.82].map((y) => b(-0.58, y, -0.12, 0.32, y + 0.18, 0.12, 'fabric')), b(-0.58, 0.18, -0.12, -0.4, 1.82, 0.3, 'fabric-dark'),
  ...[0.19, 1.01].map((y) => d(-0.39, y, -0.12, 0.31, y + 0.8, 0.01, 'fabric')), ...[-0.52, 0.21].flatMap((x) => [0.06, 1.88].map((y) => d(x, y, -0.6, x + 0.05, y + 0.05, -0.5, 'leg'))),
  // the webbing under its seat, now facing along the hall
  ...[-0.38, -0.13, 0.12].map((x) => d(x - 0.04, 0.1, -0.508, x + 0.04, 1.9, -0.5, 'web')), ...[0.4, 0.8, 1.2, 1.6].map((y) => d(-0.5, y - 0.04, -0.514, 0.24, y + 0.04, -0.508, 'web')),
  // a mattress stood against it, reaching further out
  ...mattress(0.31, 0.14, 1.9, 'mattress'),
]);

if (import.meta.filename === process.argv[1])
  await writePrefabs([shelves, beds, couch], { by: 'scripts/blackwater-dorms-halls-kit.mjs', dryRun: process.argv.includes('--dry') });
