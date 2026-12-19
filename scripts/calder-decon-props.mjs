// The props Calder's decon point needs (CA-9, the laundromat rework): the walk-through
// decon shower, the canvas belongings bay and its shelf of tagged bags, jacket rails (the
// evacuees' and the crew's), the quarantine cart, the sample cooler, the crew's field radio
// desk and cots, the water heater, the coin changer and the intake desk.
// `node scripts/calder-decon-props.mjs` writes them to content/prefabs through the guarded
// writer. Every prefab's origin is the floor under its middle (a wall piece's, the floor at
// the wall under it) and it faces +z. Containers only where the user asked for them (the
// jackets); the rest of the place's loot is calder-loot.mjs's loose spots.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A box by its ends. */
const b = (x0, x1, y0, y1, z0, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
/** Drawn only. */
const d = (x0, x1, y0, y1, z0, z1, color, extra = {}) =>
  b(x0, x1, y0, y1, z0, z1, color, { collide: false, ...extra });
/** Cloth: hides you, stops nothing, can't be walked through (as the army tent's). */
const cloth = (x0, x1, y0, y1, z0, z1, color) =>
  b(x0, x1, y0, y1, z0, z1, color, { foliage: true, collide: false });
const cyl = (x, y, z, radius, height, color, extra = {}) => ({
  type: 'cylinder',
  pos: [r3(x), r3(y), r3(z)],
  radius,
  height,
  sides: 8,
  color,
  collide: false,
  ...extra,
});
const nest = (id, x, y, z, extra = {}) => ({ type: 'prefab', prefab: id, pos: [r3(x), r3(y), r3(z)], ...extra });
const prefab = (id, name, tags, colors, nodes, extra = {}) => ({
  formatVersion: 3,
  id,
  name,
  tags,
  colors,
  ...extra,
  nodes,
});

// ---------------------------------------------------------------- decon shower
// A field decon stall you walk through: in at −z, out at +z. A drained tray on the floor,
// four aluminum posts and a top frame, the spray bar across it with two roses, and PVC
// curtains down both sides that hide you and stop nothing. The water comes in by a hose down
// the back post. 1.3 × 2.3 × 1.5 m.
const HX = 0.65;
const HZ = 0.75;
const shower = prefab(
  'decon-shower',
  'Decon shower stall',
  ['military', 'medical'],
  {
    tray: '#5d6468',
    grate: '#3a3f42',
    post: '#b9bcbc',
    curtain: '#c9d4c2',
    'curtain-dark': '#a9b6a2',
    pipe: '#8a8f8f',
    hose: '#c2a12a',
  },
  [
    // the tray and its grate (the tray is what collides: a low step)
    b(-HX, HX, 0, 0.08, -HZ, HZ, 'tray'),
    d(-HX + 0.12, HX - 0.12, 0.08, 0.085, -HZ + 0.15, HZ - 0.15, 'grate'),
    // posts at the corners, on the tray
    ...[
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].map(([sx, sz]) =>
      b(sx * HX - 0.025, sx * HX + 0.025, 0.08, 2.3, sz * HZ - 0.025, sz * HZ + 0.025, 'post', {
        collide: false,
      }),
    ),
    // the top frame: rails along z on each side, cross rails at the ends
    ...[-1, 1].map((sx) => d(sx * HX - 0.02, sx * HX + 0.02, 2.24, 2.28, -HZ + 0.03, HZ - 0.03, 'post')),
    ...[-1, 1].map((sz) => d(-HX + 0.03, HX - 0.03, 2.24, 2.28, sz * HZ - 0.02, sz * HZ + 0.02, 'post')),
    // the spray bar across the middle and its two roses
    d(-HX + 0.03, HX - 0.03, 2.16, 2.2, -0.02, 0.02, 'pipe'),
    cyl(-0.25, 2.08, 0, 0.07, 0.08, 'pipe'),
    cyl(0.25, 2.08, 0, 0.07, 0.08, 'pipe'),
    // the curtains, the sides only: hung from the side rails, clear of the tray
    cloth(-HX + 0.03, -HX + 0.06, 0.25, 2.22, -HZ + 0.05, HZ - 0.05, 'curtain'),
    cloth(HX - 0.06, HX - 0.03, 0.25, 2.22, -HZ + 0.05, HZ - 0.05, 'curtain'),
    // a fold down each curtain, a shade darker, so they read as hung cloth
    d(-HX + 0.065, -HX + 0.075, 0.3, 2.18, -0.1, 0.08, 'curtain-dark'),
    d(HX - 0.075, HX - 0.065, 0.3, 2.18, 0.1, 0.28, 'curtain-dark'),
    // the hose down the back post to the bar
    d(HX - 0.02, HX + 0.03, 0.0, 2.16, -HZ - 0.07, -HZ - 0.03, 'hose'),
    d(HX - 0.02, HX + 0.03, 0.0, 0.05, -HZ - 0.4, -HZ - 0.03, 'hose'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- belongings shelf
// A wire shelf of tagged bags: what evacuees handed over before decon, one clear bag each
// with a yellow tag. Four levels; the loot pass puts its spots on the levels. 1.6 × 1.8 ×
// 0.5 m, its back at −z (against a wall or the bay's canvas).
const SW = 0.8;
const SD = 0.25;
const LEVELS = [0.15, 0.6, 1.05, 1.5];
const bagRow = (y, z0, seed) =>
  [-0.55, -0.12, 0.33].flatMap((x, k) => {
    const w = [0.32, 0.28, 0.34][(k + seed) % 3];
    const h = [0.16, 0.2, 0.14][(k + seed) % 3];
    return [
      d(x - w / 2, x + w / 2, y + 0.02, y + 0.02 + h, z0 - 0.17, z0 + 0.03, (k + seed) % 2 ? 'bag' : 'bag-dark', {
        bulge: [0.02, 0.02, 0, 0.03, 0.02, 0.02],
      }),
      // the tag, hung over the front lip
      d(x - 0.04, x + 0.04, y + 0.005, y + 0.1, z0 + 0.04, z0 + 0.046, 'tag'),
    ];
  });
const shelf = prefab(
  'belongings-shelf',
  'Shelf of tagged belongings',
  ['military', 'store'],
  {
    frame: '#8c9295',
    deck: '#a7adb0',
    bag: '#d9dfe0',
    'bag-dark': '#bcc4c6',
    tag: '#e2c23a',
  },
  [
    // the uprights at the corners
    ...[
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].map(([sx, sz]) =>
      d(sx * SW - 0.02, sx * SW + 0.02, 0, 1.8, sz * SD - 0.02, sz * SD + 0.02, 'frame'),
    ),
    // the decks (each a thin solid, so a hand and a shot meet them; the uprights are drawn)
    ...LEVELS.map((y) => b(-SW + 0.025, SW - 0.025, y, y + 0.02, -SD + 0.025, SD - 0.025, 'deck')),
    // a back rail between the decks so it reads as a wire shelf, not a table
    ...LEVELS.slice(0, 3).map((y) => d(-SW + 0.025, SW - 0.025, y + 0.25, y + 0.27, -SD - 0.005, -SD + 0.015, 'frame')),
    // the bags: three a level, the top one left half bare (taken already)
    ...bagRow(LEVELS[0], 0.12, 0),
    ...bagRow(LEVELS[1], 0.12, 1),
    ...bagRow(LEVELS[2], 0.12, 2).slice(0, 4),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- canvas bay
// An open-fronted canvas bay the army set up in the back hall: poles, a canvas back, sides
// and roof that hide what's in it and stop nothing, a painted number board on the front pole,
// and the shelf of tagged bags against its back. Open on +z. 2.8 × 2.3 × 2.8 m.
const BX = 1.4;
const BZ = 1.4;
const bay = prefab(
  'canvas-bay',
  'Canvas belongings bay',
  ['military'],
  {
    cloth: '#6c7656',
    'cloth-dark': '#5b6448',
    pole: '#3b3d38',
    board: '#d8d0b8',
    ink: '#2a2a26',
    frame: '#8c9295',
    deck: '#a7adb0',
    bag: '#d9dfe0',
    'bag-dark': '#bcc4c6',
    tag: '#e2c23a',
  },
  [
    // poles at the corners and at the middle of the back
    ...[
      [-BX, -BZ],
      [BX, -BZ],
      [-BX, BZ],
      [BX, BZ],
      [0, -BZ],
    ].map(([x, z]) => b(x - 0.04, x + 0.04, 0, 2.3, z - 0.04, z + 0.04, 'pole')),
    // ridge and eave poles
    d(-BX, BX, 2.26, 2.3, -BZ - 0.03, -BZ + 0.03, 'pole'),
    d(-BX, BX, 2.26, 2.3, BZ - 0.03, BZ + 0.03, 'pole'),
    // canvas: the back, the sides, the roof, each set just inside the poles
    cloth(-BX + 0.05, BX - 0.05, 0.02, 2.25, -BZ + 0.05, -BZ + 0.09, 'cloth'),
    cloth(-BX + 0.05, -BX + 0.09, 0.02, 2.25, -BZ + 0.09, BZ - 0.05, 'cloth'),
    cloth(BX - 0.09, BX - 0.05, 0.02, 2.25, -BZ + 0.09, BZ - 0.05, 'cloth'),
    d(-BX + 0.05, BX - 0.05, 2.32, 2.36, -BZ + 0.05, BZ - 0.05, 'cloth-dark'),
    // the front flap rolled up over the opening, tied at each side
    d(-BX + 0.1, BX - 0.1, 2.05, 2.22, BZ - 0.07, BZ + 0.07, 'cloth-dark', {
      bulge: [0, 0, 0.03, 0.03, 0.04, 0.04],
    }),
    // the number board on the front left pole (the map letters it)
    d(-BX - 0.3, -BX + 0.3, 1.5, 1.9, BZ + 0.045, BZ + 0.06, 'board'),
    d(-BX - 0.2, -BX + 0.2, 1.62, 1.78, BZ + 0.061, BZ + 0.066, 'ink'),
    // the shelf of bags against the back canvas
    nest('belongings-shelf', 0, 0, -BZ + 0.38),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- jacket rails
// A freestanding rail of hooks, jackets hung on it facing +z: the evacuees' coats, taken off
// in the strip room. Each jacket is a searchable container (the user asked for jackets).
// Feet and two uprights, the rail at 1.75 m. 1.8 × 1.8 × 0.5 m.
const RAIL = 1.75;
const railFrame = [
  ...[-0.85, 0.85].flatMap((x) => [
    b(x - 0.03, x + 0.03, 0, RAIL + 0.05, -0.03, 0.03, 'steel'),
    d(x - 0.04, x + 0.04, 0, 0.04, -0.25, 0.25, 'steel'),
  ]),
  d(-0.85, 0.85, RAIL, RAIL + 0.04, -0.02, 0.02, 'steel'),
];
const jacketRail = prefab(
  'jacket-rail',
  'Rail of evacuees’ jackets',
  ['home', 'store'],
  { steel: '#7d8285' },
  [
    ...railFrame,
    nest('hanging-jacket', -0.5, RAIL - 0.02, 0.03),
    nest('hanging-jacket', 0.05, RAIL - 0.02, 0.03, {
      colors: { jacket: '#6b4a3a', 'jacket-fold': '#56392c', 'jacket-light': '#7a5846' },
    }),
    nest('hanging-jacket', 0.55, RAIL - 0.02, 0.03, {
      colors: { jacket: '#3f4a3c', 'jacket-fold': '#323b30', 'jacket-light': '#4d5a49' },
    }),
  ],
  { front: 0 },
);
const crewRail = prefab(
  'jacket-rail-army',
  'Rail of crew jackets',
  ['military'],
  { steel: '#5e6359' },
  [
    ...railFrame,
    nest('guard-jacket', -0.42, RAIL - 0.02, 0.03),
    nest('guard-jacket', 0.42, RAIL - 0.02, 0.03),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- quarantine cart
// A wire cage cart of bags flagged as contaminated: yellow sealed sacks with hazard bands,
// a stenciled lid plate. Waist-high and solid in its cage. 1.2 × 1.2 × 0.8 m.
const QX = 0.6;
const QZ = 0.4;
const cart = prefab(
  'quarantine-cart',
  'Quarantine cart',
  ['military', 'medical'],
  {
    cage: '#6f7578',
    sack: '#d8b92c',
    'sack-dark': '#b99c22',
    band: '#2a2a28',
    wheel: '#26282a',
    plate: '#c9c4b4',
  },
  [
    // the base and its casters
    b(-QX, QX, 0.12, 0.17, -QZ, QZ, 'cage'),
    ...[
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].map(([sx, sz]) => cyl(sx * (QX - 0.08), 0.0, sz * (QZ - 0.08), 0.06, 0.12, 'wheel')),
    // the cage: corner posts and a top rail, the mesh drawn as two bars a side
    ...[
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].map(([sx, sz]) => d(sx * QX - 0.02, sx * QX + 0.02, 0.17, 1.2, sz * QZ - 0.02, sz * QZ + 0.02, 'cage')),
    ...[0.55, 0.95].flatMap((y) => [
      d(-QX, QX, y, y + 0.02, QZ - 0.01, QZ + 0.01, 'cage'),
      d(-QX, QX, y, y + 0.02, -QZ - 0.01, -QZ + 0.01, 'cage'),
    ]),
    d(-QX, QX, 1.18, 1.21, -QZ, QZ, 'cage'),
    // the sacks, tied and banded, two low and one on top
    b(-0.5, -0.02, 0.17, 0.72, -0.3, 0.3, 'sack', { bulge: [0.04, 0.04, 0, 0.06, 0.05, 0.05] }),
    b(0.02, 0.5, 0.17, 0.66, -0.3, 0.3, 'sack-dark', { bulge: [0.04, 0.04, 0, 0.06, 0.05, 0.05] }),
    d(-0.3, 0.25, 0.72, 1.05, -0.22, 0.22, 'sack', { bulge: [0.04, 0.04, 0, 0.08, 0.04, 0.04] }),
    d(-0.505, -0.015, 0.45, 0.5, -0.305, 0.305, 'band'),
    d(0.015, 0.505, 0.4, 0.45, -0.305, 0.305, 'band'),
    // the plate on the front rail
    // the plate wired to the front's lower rail
    d(-0.2, 0.2, 0.54, 0.72, QZ + 0.01, QZ + 0.018, 'plate'),
    d(-0.14, 0.14, 0.6, 0.64, QZ + 0.019, QZ + 0.023, 'band'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- sample cooler
// The sampling bench's cold box: a white cooler on a folding stand, its lid propped, a rack
// of capped vials on a tray beside it and a labeled sample log. A quest can send you here
// (Q1). 0.9 × 1.0 × 0.55 m.
const cooler = prefab(
  'sample-cooler',
  'Sample cooler',
  ['medical', 'military', 'office'],
  {
    stand: '#4d5254',
    box: '#e6e6e0',
    'box-dark': '#c8c9c2',
    lid: '#3b6e8f',
    vial: '#d4e6ea',
    cap: '#c0392b',
    log: '#d9c98e',
  },
  [
    // the stand: a top and four splayed legs
    b(-0.45, 0.45, 0.62, 0.66, -0.27, 0.27, 'stand'),
    ...[
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].map(([sx, sz]) => d(sx * 0.4 - 0.02, sx * 0.4 + 0.02, 0, 0.62, sz * 0.22 - 0.02, sz * 0.22 + 0.02, 'stand')),
    // the cooler, its band, and its lid tipped open at the back
    b(-0.42, 0.02, 0.66, 0.98, -0.22, 0.2, 'box'),
    d(-0.425, 0.025, 0.86, 0.9, -0.225, 0.205, 'box-dark'),
    d(-0.42, 0.02, 0.98, 1.0, -0.3, -0.18, 'lid', { pitch: -60 }),
    // the vial rack on its tray
    d(0.08, 0.42, 0.665, 0.68, -0.15, 0.15, 'box-dark'),
    ...[0.13, 0.21, 0.29, 0.37].flatMap((x) => [
      cyl(x, 0.68, -0.05, 0.015, 0.1, 'vial'),
      cyl(x, 0.78, -0.05, 0.017, 0.02, 'cap'),
      cyl(x, 0.68, 0.06, 0.015, 0.1, 'vial'),
    ]),
    // the sample log
    d(0.12, 0.38, 0.665, 0.675, 0.17, 0.25, 'log'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- field radio desk
// The crew's radio post: a folding table, the radio in its green case with its handset out,
// a logbook open beside it (Q2), a lamp, and the whip antenna on a stand behind. The
// operator sits on the +z side. 1.8 × 2.6 × 0.8 m.
const radio = prefab(
  'field-radio-desk',
  'Field radio desk',
  ['military', 'office'],
  {
    table: '#5a5f52',
    leg: '#3a3d38',
    case: '#4a5640',
    'case-dark': '#38412f',
    panel: '#2b2e2a',
    dial: '#d0c49a',
    log: '#e0d9c2',
    ink: '#3a3a52',
    lamp: '#2f3230',
    bulb: '#f2dca0',
  },
  [
    // the table top and its legs
    b(-0.9, 0.9, 0.72, 0.76, -0.38, 0.38, 'table'),
    ...[-0.82, 0.82].flatMap((x) => [
      d(x - 0.02, x + 0.02, 0, 0.72, -0.3, -0.26, 'leg'),
      d(x - 0.02, x + 0.02, 0, 0.72, 0.26, 0.3, 'leg'),
    ]),
    // the radio in its case, the front panel, two dials, the handset on its cord
    b(-0.75, -0.15, 0.76, 1.06, -0.32, 0.02, 'case'),
    d(-0.76, -0.14, 0.98, 1.08, -0.33, 0.03, 'case-dark'),
    d(-0.7, -0.2, 0.8, 0.96, 0.02, 0.028, 'panel'),
    cyl(-0.6, 0.86, 0.03, 0.03, 0.02, 'dial', { roll: 90 }),
    cyl(-0.45, 0.86, 0.03, 0.025, 0.02, 'dial', { roll: 90 }),
    d(-0.1, 0.12, 0.76, 0.8, 0.0, 0.08, 'case-dark'),
    // the logbook, open
    d(0.2, 0.62, 0.762, 0.775, -0.05, 0.25, 'log'),
    d(0.405, 0.415, 0.776, 0.78, -0.03, 0.23, 'ink'),
    // the lamp
    d(0.7, 0.8, 0.76, 0.78, -0.25, -0.15, 'lamp'),
    d(0.74, 0.76, 0.78, 1.15, -0.21, -0.19, 'lamp'),
    d(0.66, 0.84, 1.1, 1.18, -0.24, -0.08, 'lamp'),
    d(0.68, 0.82, 1.095, 1.1, -0.22, -0.1, 'bulb'),
    // the antenna on its tripod behind the table
    d(-0.42, -0.38, 0, 2.6, -0.58, -0.54, 'leg'),
    ...[-1, 1].map((s) => d(-0.4 + s * 0.15, -0.4 + s * 0.15 + 0.03, 0, 0.5, -0.58, -0.55, 'leg', { roll: s * 18 })),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- army cot
// A folding cot: canvas bed on a steel frame, a rolled blanket at its head. 0.75 × 0.45 ×
// 1.9 m, long along z.
const cot = prefab(
  'army-cot',
  'Army cot',
  ['military', 'home'],
  { frame: '#4a4f45', canvas: '#6f7a58', blanket: '#56604a' },
  [
    b(-0.36, 0.36, 0.36, 0.42, -0.95, 0.95, 'canvas'),
    ...[-1, 1].map((s) => d(s * 0.37 - 0.02, s * 0.37 + 0.02, 0.38, 0.43, -0.97, 0.97, 'frame')),
    ...[-0.8, 0, 0.8].flatMap((z) => [
      d(-0.33, -0.3, 0, 0.38, z - 0.02, z + 0.02, 'frame', { roll: 20 }),
      d(0.3, 0.33, 0, 0.38, z - 0.02, z + 0.02, 'frame', { roll: -20 }),
    ]),
    d(-0.3, 0.3, 0.42, 0.56, -0.9, -0.62, 'blanket', { bulge: [0.02, 0.02, 0, 0.04, 0.03, 0.03] }),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- water heater
// A commercial water heater: a tall tank on its stand, a flue up to the ceiling, the pipes
// out of its top and a gauge. 0.8 × 2.2 × 0.8 m (to the flue's top 3.6).
const heater = prefab(
  'water-heater',
  'Water heater',
  ['industrial', 'structure'],
  { tank: '#d6d4cc', band: '#a9a79e', pipe: '#9a6a3c', flue: '#8a8f8f', gauge: '#f2efe4' },
  [
    b(-0.38, 0.38, 0, 0.18, -0.38, 0.38, 'band'),
    { ...cyl(0, 0.18, 0, 0.38, 1.9, 'tank'), sides: 10, collide: true },
    { ...cyl(0, 0.3, 0, 0.385, 0.06, 'band'), sides: 10 },
    { ...cyl(0, 1.95, 0, 0.385, 0.06, 'band'), sides: 10 },
    cyl(0, 2.08, 0, 0.1, 1.5, 'flue'),
    d(0.18, 0.24, 2.08, 2.4, -0.03, 0.03, 'pipe'),
    d(-0.24, -0.18, 2.08, 2.4, -0.03, 0.03, 'pipe'),
    cyl(0, 1.2, 0.39, 0.06, 0.02, 'gauge', { pitch: 90 }),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- coin changer
// The laundromat's wall changer: a steel box on the wall, its note slot and coin cup, a
// price card. Back on the wall at z = 0, bottom at 1 m. 0.5 × 0.8 × 0.3 m.
const changer = prefab(
  'coin-changer',
  'Coin changer',
  ['store'],
  { body: '#9aa2a6', face: '#2f3a44', slot: '#141618', card: '#ece6cf', cup: '#c8a24b' },
  [
    b(-0.25, 0.25, 1.0, 1.8, 0.0, 0.28, 'body'),
    d(-0.2, 0.2, 1.3, 1.72, 0.28, 0.29, 'face'),
    d(-0.12, 0.12, 1.55, 1.58, 0.29, 0.295, 'slot'),
    d(-0.15, 0.15, 1.33, 1.48, 0.29, 0.295, 'card'),
    d(-0.08, 0.08, 1.06, 1.16, 0.28, 0.34, 'cup'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- intake desk
// Where evacuees signed in for decon: two folding tables end to end, a box of tags, a tray
// of clipboards, a stack of clear bags and a stenciled board on the front. The clerk sits on
// −z; the queue faces it from +z. 3 × 1.1 × 0.8 m.
const intake = prefab(
  'intake-desk',
  'Decon intake desk',
  ['military', 'office'],
  {
    table: '#6b6e62',
    leg: '#3a3d38',
    board: '#d8d0b8',
    ink: '#2a2a26',
    tag: '#e2c23a',
    bag: '#d9dfe0',
    paper: '#ece8da',
    clip: '#7a5a3a',
  },
  [
    b(-1.5, 1.5, 0.72, 0.76, -0.38, 0.38, 'table'),
    ...[-1.42, -0.05, 0.05, 1.42].flatMap((x) => [
      d(x - 0.02, x + 0.02, 0, 0.72, -0.3, -0.26, 'leg'),
      d(x - 0.02, x + 0.02, 0, 0.72, 0.26, 0.3, 'leg'),
    ]),
    // the front board, down from the top's edge
    d(-1.3, 1.3, 0.3, 0.7, 0.38, 0.4, 'board'),
    d(-0.9, 0.9, 0.42, 0.58, 0.401, 0.405, 'ink'),
    // the tag box and the bags
    d(-1.3, -0.9, 0.76, 0.86, -0.2, 0.1, 'tag'),
    d(-0.75, -0.25, 0.76, 0.88, -0.25, 0.1, 'bag', { bulge: [0.01, 0.01, 0, 0.02, 0.01, 0.01] }),
    // clipboards in a tray
    d(0.2, 0.7, 0.76, 0.78, -0.2, 0.2, 'leg'),
    d(0.25, 0.47, 0.78, 0.79, -0.15, 0.15, 'clip'),
    d(0.27, 0.45, 0.791, 0.795, -0.12, 0.13, 'paper'),
    d(0.5, 0.67, 0.78, 0.79, -0.12, 0.17, 'paper'),
  ],
  { front: 0 },
);

await writePrefabs(
  [shower, shelf, bay, jacketRail, crewRail, cart, cooler, radio, cot, heater, changer, intake],
  { by: import.meta.url },
);
