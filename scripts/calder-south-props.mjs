// The props Calder's two south places need (CA-10): the city museum's display case, bust,
// founders' statue, city model and painting crate, and the hunting store's deer mount, canoe
// rack and emptied gun rack. `node scripts/calder-south-props.mjs` writes them to
// content/prefabs through the guarded writer. Every prefab's origin is the floor under its
// middle (a wall piece's, the floor at the wall under it) and it faces +z. No loot: the
// places' loot is calder-loot.mjs's.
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
/** An invisible collider. */
const solid = (x0, x1, y0, y1, z0, z1) => b(x0, x1, y0, y1, z0, z1, '#000000', { invisible: true });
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
const prefab = (id, name, tags, colors, nodes, extra = {}) => ({
  formatVersion: 3,
  id,
  name,
  tags,
  colors,
  ...extra,
  nodes,
});

/** A glass box's four panes and its corner posts, from y0 to y1 over half sizes hx, hz. */
function glassBox(hx, hz, y0, y1) {
  const t = 0.01;
  const p = 0.025;
  // the posts stand a little proud of the panes, so no two faces share a plane
  const q = 0.006;
  return [
    d(-hx + p, hx - p, y0, y1, hz - t, hz, 'glass'),
    d(-hx + p, hx - p, y0, y1, -hz, -hz + t, 'glass'),
    d(-hx, -hx + t, y0, y1, -hz + p, hz - p, 'glass'),
    d(hx - t, hx, y0, y1, -hz + p, hz - p, 'glass'),
    ...[
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].map(([sx, sz]) =>
      d(
        sx < 0 ? -hx - q : hx - p,
        sx < 0 ? -hx + p : hx + q,
        y0,
        y1,
        sz < 0 ? -hz - q : hz - p,
        sz < 0 ? -hz + p : hz + q,
        'frame',
      ),
    ),
  ];
}

/**
 * glassBox with real panes (seen through, shot out, solid to a hand until broken) in place
 * of drawn ones: four upright panes, the same posts at the corners.
 */
function realGlassBox(hx, hz, y0, y1) {
  const t = 0.01;
  const p = 0.025;
  const pane = (x, z, yaw, width) => ({
    type: 'glass',
    pos: [r3(x), r3(y0), r3(z)],
    ...(yaw ? { yaw } : {}),
    size: [r3(width), r3(y1 - y0)],
    thickness: t,
    color: 'glass',
  });
  return [
    pane(0, hz - t / 2, 0, 2 * (hx - p)),
    pane(0, -hz + t / 2, 0, 2 * (hx - p)),
    pane(-hx + t / 2, 0, 90, 2 * (hz - p)),
    pane(hx - t / 2, 0, 90, 2 * (hz - p)),
    ...glassBox(hx, hz, y0, y1).filter((n) => n.color === 'frame'),
  ];
}

// ---------------------------------------------------------------- museum display case
// A plinth of dark wood with a glass case on it: a row of coins and their card on the felt,
// room beside them for the piece loot puts in (calder-loot, on the felt). The panes are real
// glass, so what's inside is seen, and taking it means breaking the glass (the user's call:
// smash to loot, loud). The lid is solid. Waist-high where it collides (the plinth).
const vitrine = prefab(
  'museum-vitrine',
  'Museum display case',
  ['store', 'office'],
  {
    base: '#4a3a2e',
    trim: '#2c2724',
    frame: '#8f8a7c',
    glass: '#c2cdc8',
    felt: '#3e4a5a',
    silver: '#c4c6c4',
    gold: '#c2a14c',
    card: '#e4dfcf',
  },
  [
    b(-0.5, 0.5, 0, 0.9, -0.35, 0.35, 'base'),
    d(-0.52, 0.52, 0.01, 0.1, -0.37, 0.37, 'trim'),
    d(-0.52, 0.52, 0.86, 0.898, -0.37, 0.37, 'trim'),
    b(-0.47, 0.47, 0.9, 0.92, -0.32, 0.32, 'felt'),
    ...realGlassBox(0.5, 0.35, 0.905, 1.65),
    b(-0.52, 0.52, 1.65, 1.69, -0.37, 0.37, 'frame'),
    // the coins, and their card
    ...[-0.02, 0.1, 0.22, 0.34].map((x) => cyl(x, 0.92, 0.22, 0.025, 0.008, 'gold')),
    d(0.28, 0.42, 0.92, 0.925, -0.25, -0.17, 'card'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- a bust on its plinth
const bust = prefab(
  'museum-bust',
  'Bust on a plinth',
  ['office', 'home'],
  { stone: '#cfc9bc', trim: '#a8a294', bronze: '#6b5638' },
  [
    b(-0.22, 0.22, 0, 1.1, -0.22, 0.22, 'stone'),
    d(-0.26, 0.26, 0.01, 0.09, -0.26, 0.26, 'trim'),
    d(-0.26, 0.26, 1.1, 1.15, -0.26, 0.26, 'trim'),
    d(-0.2, 0.2, 1.15, 1.35, -0.1, 0.1, 'bronze', { bulge: [0.03, 0.03, 0, 0.04, 0.02, 0.04] }),
    cyl(0, 1.35, 0, 0.06, 0.09, 'bronze'),
    d(-0.09, 0.09, 1.43, 1.67, -0.1, 0.1, 'bronze', { bulge: [0.02, 0.02, 0, 0.02, 0.02, 0.02] }),
    d(-0.02, 0.02, 1.52, 1.57, 0.1, 0.13, 'bronze'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- the founders' statue
// A bronze figure in a long coat on a stepped stone pedestal, one arm forward with a scroll:
// eye-high solid stone, the figure solid as one mass over it.
const statue = prefab(
  'founders-statue',
  "Founders' statue",
  ['street', 'office'],
  { stone: '#bdb7aa', step: '#a49e91', bronze: '#55604f', plaque: '#8a7a4c' },
  [
    b(-1, 1, 0, 0.3, -1, 1, 'step'),
    b(-0.8, 0.8, 0.3, 1.6, -0.8, 0.8, 'stone'),
    d(-0.85, 0.85, 1.6, 1.7, -0.85, 0.85, 'step'),
    d(-0.4, 0.4, 0.8, 1.2, 0.8, 0.82, 'plaque'),
    solid(-0.3, 0.3, 1.7, 3.35, -0.2, 0.2),
    d(-0.2, -0.04, 1.7, 2.45, -0.1, 0.1, 'bronze'),
    d(0.04, 0.2, 1.7, 2.45, -0.06, 0.14, 'bronze'),
    d(-0.29, 0.29, 2.1, 3.0, -0.17, 0.17, 'bronze', {
      top: [0.5, 0.3],
      bulge: [0.03, 0.03, 0.06, 0, 0.03, 0.04],
    }),
    d(-0.08, 0.08, 3.0, 3.08, -0.07, 0.07, 'bronze'),
    d(-0.12, 0.12, 3.08, 3.36, -0.13, 0.13, 'bronze', { bulge: [0.02, 0.02, 0, 0.03, 0.02, 0.02] }),
    // the raised arm, out in front, and the scroll in its hand
    d(0.22, 0.34, 2.72, 2.86, -0.06, 0.5, 'bronze'),
    d(0.2, 0.36, 2.7, 2.9, 0.5, 0.6, 'bronze'),
    d(-0.34, -0.22, 2.3, 2.96, -0.06, 0.08, 'bronze'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- the city model
// The city in miniature under glass on a long table (the user's note: the first one was
// crude): its street grid, blocks of towers and walk-ups in three finishes, the bank's dome,
// the plaza with its statue, a park with trees, the river along one side with a bridge over
// it, and a brass placard on the front. Streets one way sit a hair over the other way's, so
// the crossings never share a plane.
const MODEL = 0.87;
/** The grid: columns between the north-south streets, rows between the east-west ones. */
const COLS = [
  [-1.46, -0.78],
  [-0.72, -0.08],
  [-0.02, 0.62],
  [0.68, 1.46],
];
const ROWS = [
  [-0.96, -0.38],
  [-0.32, 0.06],
  [0.12, 0.43],
];
/** Lots' heights, a cell at a time (row by row): 0 leaves a lot open. */
const LOTS = [
  [0.34, 0.2, 0.12, 0.26],
  [0.42, 0.16, 0.22, 0.3],
  [0.12, 0.18, 0.1, 0.24],
  [0.28, 0.38, 0.16, 0.2],
  [0.14, 0.1, 0.18, 0.12],
  [0.22, 0.12, 0.16, 0.1],
  [0.3, 0.12, 0.2, 0.36],
  [0.08, 0.12, 0.1, 0.14],
  [0.1, 0.14, 0.08, 0.12],
  [0.18, 0.1, 0.12, 0.22],
];
/** The cells that aren't lots: the park, the plaza, the bank. */
const SPECIAL = { '1,1': 'park', '2,1': 'plaza', '2,0': 'bank' };
const TONES = ['tower', 'tower2', 'brick'];
function cityModel() {
  const out = [];
  let lot = 0;
  ROWS.forEach(([z0, z1], r) =>
    COLS.forEach(([x0, x1], c) => {
      const kind = SPECIAL[`${c},${r}`];
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      if (kind === 'park') {
        out.push(d(x0, x1, MODEL, MODEL + 0.008, z0, z1, 'park'));
        for (const [tx, tz] of [
          [-0.2, -0.1],
          [0.15, -0.08],
          [-0.05, 0.1],
          [0.22, 0.12],
        ])
          out.push(cyl(mx + tx, MODEL + 0.008, mz + tz, 0.045, 0.07, 'tree', { sides: 6 }));
        return;
      }
      if (kind === 'plaza') {
        out.push(d(x0, x1, MODEL, MODEL + 0.006, z0, z1, 'plaza'));
        out.push(cyl(mx, MODEL + 0.006, mz, 0.03, 0.03, 'tower2', { sides: 6 }));
        out.push(cyl(mx, MODEL + 0.036, mz, 0.012, 0.06, 'dome', { sides: 6 }));
        return;
      }
      if (kind === 'bank') {
        out.push(d(x0 + 0.04, x1 - 0.04, MODEL, MODEL + 0.12, z0 + 0.04, z1 - 0.04, 'tower'));
        out.push(cyl(mx, MODEL + 0.12, mz, 0.12, 0.05, 'tower2', { sides: 10 }));
        out.push(cyl(mx, MODEL + 0.17, mz, 0.09, 0.06, 'dome', { sides: 10 }));
        return;
      }
      // four lots, a gap between them like the alleys
      const hs = LOTS[lot++];
      const g = 0.025;
      [
        [x0, mx - g / 2, z0, mz - g / 2],
        [mx + g / 2, x1, z0, mz - g / 2],
        [x0, mx - g / 2, mz + g / 2, z1],
        [mx + g / 2, x1, mz + g / 2, z1],
      ].forEach(([a0, a1, b0, b1], k) => {
        const h = hs[k];
        if (!h) return;
        out.push(
          d(a0 + 0.01, a1 - 0.01, MODEL, MODEL + h, b0 + 0.01, b1 - 0.01, TONES[(lot + k) % 3]),
        );
        // the tall ones get their roof plant
        if (h >= 0.26)
          out.push(
            d(a0 + 0.05, a1 - 0.05, MODEL + h, MODEL + h + 0.025, b0 + 0.05, b1 - 0.05, 'roof'),
          );
      });
    }),
  );
  // the streets: east-west ones a hair under the north-south ones
  for (const z of [-0.35, 0.09])
    out.push(d(-1.46, 1.46, MODEL, MODEL + 0.004, z - 0.03, z + 0.03, 'street'));
  for (const x of [-0.75, -0.05, 0.65])
    out.push(d(x - 0.03, x + 0.03, MODEL, MODEL + 0.006, -0.96, 0.45, 'street'));
  // the river, its quay, and the bridge carrying the middle street over it
  out.push(d(-1.46, 1.46, MODEL, MODEL + 0.003, 0.47, 0.96, 'river'));
  out.push(d(-1.46, 1.46, MODEL, MODEL + 0.012, 0.45, 0.47, 'quay'));
  out.push(d(-0.09, -0.01, MODEL + 0.02, MODEL + 0.03, 0.45, 0.96, 'street'));
  for (const z of [0.6, 0.8])
    out.push(d(-0.08, -0.02, MODEL, MODEL + 0.02, z - 0.02, z + 0.02, 'quay'));
  return out;
}
const model = prefab(
  'city-model-table',
  'City model under glass',
  ['office'],
  {
    base: '#4a3a2e',
    trim: '#2c2724',
    frame: '#8f8a7c',
    glass: '#c2cdc8',
    ground: '#9da08f',
    street: '#5f625e',
    river: '#5d7d8a',
    quay: '#c9c2b0',
    tower: '#d8d4c8',
    tower2: '#b7b2a4',
    brick: '#a0705a',
    roof: '#6f6a62',
    park: '#6f8f5a',
    tree: '#4f6b3a',
    plaza: '#c9c2b0',
    dome: '#6f8f80',
    brass: '#b89a4a',
    letter: '#3a2f28',
  },
  [
    b(-1.5, 1.5, 0, 0.85, -1, 1, 'base'),
    d(-1.52, 1.52, 0.01, 0.1, -1.02, 1.02, 'trim'),
    solid(-1.48, 1.48, 0.85, 1.34, -0.98, 0.98),
    d(-1.46, 1.46, 0.85, MODEL, -0.96, 0.96, 'ground'),
    ...cityModel(),
    // real glass round it, so the city shows through (drawn glass is opaque); glass only
    // stands upright, so the top is an open rim over the model, the solid above keeping
    // hands out
    ...realGlassBox(1.5, 1, 0.855, 1.35),
    d(-1.52, 1.52, 1.35, 1.38, -1.02, -0.97, 'frame'),
    d(-1.52, 1.52, 1.35, 1.38, 0.97, 1.02, 'frame'),
    d(-1.52, -1.47, 1.35, 1.38, -0.97, 0.97, 'frame'),
    d(1.47, 1.52, 1.35, 1.38, -0.97, 0.97, 'frame'),
    // the placard on the front: brass, the city's name and a line under it
    d(-0.4, 0.4, 0.5, 0.72, 1, 1.006, 'brass'),
    d(-0.3, 0.3, 0.63, 0.67, 1.006, 1.01, 'letter'),
    d(-0.24, 0.24, 0.56, 0.58, 1.006, 1.01, 'letter'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- a painting's crate
// A flat timber crate standing on edge, battened round both faces, an arrow stenciled up.
const crate = prefab(
  'painting-crate',
  "Painting's crate",
  ['store', 'industrial'],
  { wood: '#b08a5e', batten: '#8e6c46', stencil: '#2f2f2f' },
  [
    b(-0.8, 0.8, 0, 1.3, -0.14, 0.14, 'wood'),
    ...[-1, 1].flatMap((s) => {
      const z0 = s < 0 ? -0.17 : 0.14;
      const z1 = s < 0 ? -0.14 : 0.17;
      return [
        d(-0.82, 0.82, 0.02, 0.12, z0, z1, 'batten'),
        d(-0.82, 0.82, 1.18, 1.28, z0, z1, 'batten'),
        d(-0.82, -0.72, 0.12, 1.18, z0, z1, 'batten'),
        d(0.72, 0.82, 0.12, 1.18, z0, z1, 'batten'),
      ];
    }),
    d(-0.04, 0.04, 0.5, 0.85, 0.17, 0.175, 'stencil'),
    d(-0.12, 0.12, 0.85, 0.92, 0.17, 0.175, 'stencil', { top: [0, 0.005] }),
  ],
);

// ---------------------------------------------------------------- a deer's head on the wall
// Hangs on a wall: the origin is the floor at the wall under it, the head out along +z.
const deer = prefab(
  'deer-mount',
  'Deer head mount',
  ['store', 'home', 'wall'],
  { plaque: '#5c3f2a', hide: '#7a5a3c', muzzle: '#3a2a20', antler: '#d9ccb0' },
  [
    d(-0.24, 0.24, 2.1, 2.7, 0, 0.04, 'plaque', { top: [0.36, 0.04] }),
    d(-0.13, 0.13, 2.2, 2.52, 0.04, 0.3, 'hide', { bulge: [0.02, 0.02, 0, 0.02, 0, 0.02] }),
    d(-0.1, 0.1, 2.36, 2.56, 0.3, 0.52, 'hide', { top: [0.16, 0.18] }),
    d(-0.06, 0.06, 2.34, 2.46, 0.52, 0.66, 'muzzle', { top: [0.1, 0.12] }),
    ...[-1, 1].flatMap((s) => [
      d(s * 0.1 - 0.06, s * 0.1 + 0.06, 2.52, 2.6, 0.38, 0.42, 'hide', { lean: [s * 0.08, 0] }),
      d(s * 0.06 - 0.02, s * 0.06 + 0.02, 2.56, 2.86, 0.4, 0.44, 'antler', {
        lean: [s * 0.16, -0.06],
      }),
      d(s * 0.2 - 0.015, s * 0.2 + 0.015, 2.72, 2.96, 0.36, 0.4, 'antler', {
        lean: [s * 0.06, 0.04],
      }),
      d(s * 0.16 - 0.015, s * 0.16 + 0.015, 2.66, 2.82, 0.42, 0.46, 'antler', {
        lean: [-s * 0.02, 0.08],
      }),
    ]),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- a canoe on its rack
// Two steel cradles carrying a canoe at chest height, its length along x.
const canoe = prefab(
  'canoe-rack',
  'Canoe on a rack',
  ['store', 'leisure'],
  { steel: '#3d4448', hull: '#2f6a4a', gunwale: '#8b6a44', seat: '#a07a4e' },
  [
    ...[-1.3, 1.3].flatMap((x) => [
      b(x - 0.05, x + 0.05, 0, 1.0, -0.4, -0.32, 'steel'),
      b(x - 0.05, x + 0.05, 0, 1.0, 0.32, 0.4, 'steel'),
      d(x - 0.05, x + 0.05, 0.94, 1.0, -0.32, 0.32, 'steel'),
      d(x - 0.2, x + 0.2, 0, 0.04, -0.45, 0.45, 'steel'),
    ]),
    b(-2, 2, 1.0, 1.36, -0.3, 0.3, 'hull', { top: [4, 0.8] }),
    d(-2.4, -2, 1.12, 1.38, -0.2, 0.2, 'hull', { top: [0.02, 0.06], lean: [-0.2, 0] }),
    d(2, 2.4, 1.12, 1.38, -0.2, 0.2, 'hull', { top: [0.02, 0.06], lean: [0.2, 0] }),
    d(-2, 2, 1.36, 1.4, -0.41, -0.37, 'gunwale'),
    d(-2, 2, 1.36, 1.4, 0.37, 0.41, 'gunwale'),
    d(-1.1, -0.9, 1.3, 1.34, -0.37, 0.37, 'seat'),
    d(0.9, 1.1, 1.3, 1.34, -0.37, 0.37, 'seat'),
  ],
);

// ---------------------------------------------------------------- the emptied gun rack
// Hangs on the wall behind the gun counter: a board of paired pegs with nothing on them, the
// lock bar swung open, the price tags still hanging. The army took the guns.
const rack = prefab(
  'gun-rack-empty',
  'Emptied gun rack',
  ['store', 'wall'],
  { board: '#5c4632', peg: '#2a2d30', bar: '#8d9296', tag: '#e4dfcf' },
  [
    d(-1.2, 1.2, 1.0, 2.3, 0, 0.04, 'board'),
    d(-1.22, 1.22, 0.96, 1.0, 0, 0.08, 'peg'),
    ...[-1.0, -0.6, -0.2, 0.2, 0.6, 1.0].flatMap((x) => [
      d(x - 0.02, x + 0.02, 1.35, 1.39, 0.04, 0.16, 'peg'),
      d(x - 0.02, x + 0.02, 1.95, 1.99, 0.04, 0.16, 'peg'),
      d(x + 0.05, x + 0.11, 1.22, 1.3, 0.04, 0.045, 'tag'),
    ]),
    d(-1.15, -0.1, 1.62, 1.66, 0.05, 0.08, 'bar', { lean: [0, 0] }),
  ],
  { front: 0 },
);

// ================================================================ the second batch
// More for both places to be read by (the user's ask): the museum's pieces of the city's past
// and its shop, the hunting store's displays.

/** A disc facing +z, its middle at (x, y, z): a cylinder tipped onto its face. */
const disc = (x, y, z, radius, t, color, extra = {}) =>
  cyl(x, y - t / 2, z, radius, t, color, { pitch: 90, sides: 12, ...extra });
/** A wheel turning about x, its middle at (x, y, z). */
const wheel = (x, y, z, radius, t, color, extra = {}) =>
  cyl(x, y - t / 2, z, radius, t, color, { roll: 90, sides: 10, ...extra });

// ---------------------------------------------------------------- a suit of armor
const armor = prefab(
  'armor-stand',
  'Suit of armor on a stand',
  ['store', 'home'],
  { base: '#4a3a2e', steel: '#a8adb0', dark: '#5c6266', slit: '#1e2124', plume: '#7a2e2a' },
  [
    b(-0.32, 0.32, 0, 0.14, -0.3, 0.3, 'base'),
    solid(-0.26, 0.26, 0.14, 1.9, -0.17, 0.17),
    d(-0.17, -0.04, 0.14, 0.9, -0.08, 0.08, 'steel', { top: [0.1, 0.14] }),
    d(0.04, 0.17, 0.14, 0.9, -0.08, 0.08, 'steel', { top: [0.1, 0.14] }),
    d(-0.2, -0.02, 0.14, 0.2, -0.06, 0.16, 'dark'),
    d(0.02, 0.2, 0.14, 0.2, -0.06, 0.16, 'dark'),
    d(-0.2, 0.2, 0.9, 1.08, -0.12, 0.12, 'dark', { top: [0.36, 0.22] }),
    d(-0.22, 0.22, 1.08, 1.5, -0.13, 0.13, 'steel', { bulge: [0.02, 0.02, 0, 0.02, 0.02, 0.06] }),
    ...[-1, 1].flatMap((sx) => [
      d(sx * 0.3 - 0.09, sx * 0.3 + 0.09, 1.38, 1.52, -0.12, 0.12, 'steel', { top: [0.14, 0.2] }),
      d(sx * 0.3 - 0.05, sx * 0.3 + 0.05, 0.98, 1.38, -0.05, 0.05, 'dark'),
      d(sx * 0.3 - 0.06, sx * 0.3 + 0.06, 0.86, 0.98, -0.05, 0.07, 'steel'),
    ]),
    d(-0.06, 0.06, 1.5, 1.56, -0.06, 0.06, 'dark'),
    d(-0.12, 0.12, 1.56, 1.84, -0.13, 0.13, 'steel', { top: [0.2, 0.22] }),
    d(-0.08, 0.08, 1.68, 1.7, 0.13, 0.14, 'slit'),
    d(-0.015, 0.015, 1.84, 1.98, -0.08, 0.04, 'plume', { lean: [0, -0.06] }),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- the founding's cannon
const cannon = prefab(
  'antique-cannon',
  'Antique cannon',
  ['street', 'military'],
  { wood: '#6b4a2e', iron: '#2f3336', band: '#4a4f52' },
  [
    b(-0.32, -0.2, 0.25, 0.7, -0.9, 0.5, 'wood', { top: [0.12, 1.0] }),
    b(0.2, 0.32, 0.25, 0.7, -0.9, 0.5, 'wood', { top: [0.12, 1.0] }),
    d(-0.2, 0.2, 0.3, 0.42, -0.85, 0.4, 'wood'),
    wheel(-0.42, 0.4, 0.2, 0.4, 0.08, 'wood'),
    wheel(0.42, 0.4, 0.2, 0.4, 0.08, 'wood'),
    wheel(-0.42, 0.4, 0.2, 0.08, 0.14, 'iron'),
    wheel(0.42, 0.4, 0.2, 0.08, 0.14, 'iron'),
    d(-0.5, 0.5, 0.36, 0.44, 0.16, 0.24, 'iron'),
    solid(-0.18, 0.18, 0.5, 0.9, -0.9, 1.3),
    cyl(0, 0.75 - 0.95, 0.2, 0.16, 1.9, 'iron', { pitch: 84, sides: 10 }),
    cyl(0, 0.75 - 0.06, -0.6, 0.18, 0.12, 'band', { pitch: 84, sides: 10 }),
    cyl(0, 0.75 - 0.05, 1.08, 0.18, 0.1, 'band', { pitch: 84, sides: 10 }),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- the city's first press
const press = prefab(
  'printing-press',
  'Old printing press',
  ['industrial', 'office'],
  { iron: '#2f3336', wood: '#6b4a2e', brass: '#b08d45', paper: '#ece6d4' },
  [
    b(-0.7, 0.7, 0, 0.75, -0.45, 0.45, 'wood'),
    solid(-0.52, 0.52, 0.75, 1.95, -0.3, 0.3),
    d(-0.55, -0.43, 0.75, 1.95, -0.25, 0.25, 'iron'),
    d(0.43, 0.55, 0.75, 1.95, -0.25, 0.25, 'iron'),
    d(-0.6, 0.6, 1.95, 2.1, -0.28, 0.28, 'iron', { top: [1.0, 0.4] }),
    cyl(0, 1.3, 0, 0.06, 0.65, 'brass'),
    d(-0.4, 0.4, 1.16, 1.26, -0.24, 0.24, 'iron'),
    d(0.06, 0.62, 1.66, 1.7, -0.02, 0.02, 'iron', { lean: [0, 0] }),
    cyl(0.62, 1.62, 0, 0.05, 0.12, 'brass'),
    d(-0.5, 0.5, 0.75, 0.82, -0.42, 0.42, 'iron'),
    d(-0.3, 0.3, 0.82, 0.83, -0.2, 0.2, 'paper'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- a grandfather clock
const clock = prefab(
  'grandfather-clock',
  'Grandfather clock',
  ['home', 'office'],
  { wood: '#5a3a24', dark: '#2e2018', face: '#ece6d4', brass: '#b08d45', hand: '#1e2124' },
  [
    b(-0.24, 0.24, 0, 0.3, -0.16, 0.16, 'wood'),
    b(-0.19, 0.19, 0.3, 1.5, -0.13, 0.13, 'wood'),
    d(-0.24, 0.24, 1.5, 2.0, -0.16, 0.16, 'wood'),
    d(-0.27, 0.27, 2.0, 2.12, -0.19, 0.19, 'dark', { top: [0.4, 0.3] }),
    d(-0.1, 0.1, 0.5, 1.35, 0.13, 0.14, 'dark'),
    cyl(0, 0.62, 0.147, 0.06, 0.01, 'brass', { pitch: 90, sides: 10 }),
    d(-0.01, 0.01, 0.68, 1.3, 0.141, 0.146, 'brass'),
    disc(0, 1.75, 0.165, 0.17, 0.01, 'face'),
    d(-0.005, 0.005, 1.75, 1.88, 0.172, 0.176, 'hand'),
    d(0, 0.09, 1.745, 1.755, 0.172, 0.176, 'hand'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- a globe on its stand
const globe = prefab(
  'globe-stand',
  'Globe on a stand',
  ['home', 'office'],
  { wood: '#5a3a24', sea: '#6f8fa0', land: '#a89a6a', brass: '#b08d45' },
  [
    solid(-0.32, 0.32, 0, 1.25, -0.32, 0.32),
    ...[0, 120, 240].map((a) => {
      const r = (a * Math.PI) / 180;
      return d(-0.03, 0.03, 0, 0.62, -0.03, 0.03, 'wood', {
        pos: [r3(Math.sin(r) * 0.16), 0, r3(Math.cos(r) * 0.16)],
        lean: [r3(-Math.sin(r) * 0.14), r3(-Math.cos(r) * 0.14)],
      });
    }),
    cyl(0, 0.6, 0, 0.08, 0.1, 'wood'),
    cyl(0, 0.68, 0, 0.18, 0.06, 'sea', { sides: 10 }),
    cyl(0, 0.74, 0, 0.28, 0.4, 'sea', { sides: 10 }),
    cyl(0, 1.14, 0, 0.18, 0.06, 'sea', { sides: 10 }),
    d(-0.2, 0.06, 0.86, 1.04, 0.2, 0.3, 'land', { lean: [0.02, 0] }),
    d(0.08, 0.22, 0.78, 0.98, -0.3, -0.14, 'land'),
    cyl(0, 0.7, 0, 0.33, 0.025, 'brass', { roll: 90, sides: 12, pos: [-0.0125, 0.6, 0] }),
  ],
);

// ---------------------------------------------------------------- a founder's portrait, gilt
const portrait = prefab(
  'portrait-gilt',
  'Gilt-framed portrait',
  ['office', 'home', 'wall'],
  { gilt: '#b8973e', ground: '#3a3228', coat: '#1f2226', face: '#d6b896', collar: '#e8e2d0' },
  [
    d(-0.62, 0.62, 0.9, 2.5, 0.02, 0.05, 'ground'),
    d(-0.72, 0.72, 0.8, 0.9, 0, 0.08, 'gilt'),
    d(-0.72, 0.72, 2.5, 2.6, 0, 0.08, 'gilt'),
    d(-0.72, -0.62, 0.9, 2.5, 0, 0.08, 'gilt'),
    d(0.62, 0.72, 0.9, 2.5, 0, 0.08, 'gilt'),
    d(-0.42, 0.42, 0.9, 1.75, 0.05, 0.06, 'coat', { top: [0.6, 0.01] }),
    d(-0.08, 0.08, 1.72, 1.8, 0.055, 0.065, 'collar'),
    d(-0.14, 0.14, 1.8, 2.16, 0.055, 0.065, 'face', { top: [0.2, 0.01] }),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- an abstract bronze
const sculpture = prefab(
  'sculpture-abstract',
  'Abstract sculpture',
  ['office', 'street'],
  { stone: '#cfc9bc', trim: '#a8a294', bronze: '#7a5a34', patina: '#5f8070' },
  [
    b(-0.3, 0.3, 0, 0.8, -0.3, 0.3, 'stone'),
    d(-0.34, 0.34, 0.8, 0.85, -0.34, 0.34, 'trim'),
    d(-0.14, 0.04, 0.85, 1.55, -0.08, 0.08, 'bronze', { lean: [0.18, 0.04] }),
    d(-0.04, 0.14, 0.85, 1.35, -0.06, 0.1, 'patina', { lean: [-0.16, -0.06] }),
    d(-0.2, 0.22, 1.5, 1.6, -0.05, 0.07, 'bronze', { lean: [0.06, 0] }),
  ],
);

// ---------------------------------------------------------------- the old guild's tapestry
const tapestry = prefab(
  'tapestry',
  'Wall tapestry',
  ['home', 'office', 'wall'],
  { rod: '#2f3336', cloth: '#7a2e2a', band: '#b8973e', field: '#3f5a4a', fringe: '#d8c8a0' },
  [
    d(-1.3, 1.3, 2.62, 2.66, 0.02, 0.06, 'rod'),
    d(-1.2, 1.2, 0.9, 2.62, 0.01, 0.03, 'cloth'),
    d(-1.1, 1.1, 1.0, 2.52, 0.03, 0.035, 'field'),
    ...[1.25, 1.75, 2.25].map((y) => d(-1.1, 1.1, y, y + 0.06, 0.035, 0.04, 'band')),
    d(-0.3, 0.3, 1.45, 2.05, 0.04, 0.045, 'band', { top: [0, 0.005] }),
    d(-1.2, 1.2, 0.8, 0.9, 0.015, 0.025, 'fringe'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- an exhibit's info panel
const panel = prefab(
  'info-panel',
  'Exhibit info panel',
  ['office', 'store'],
  { panel: '#e8e2d0', frame: '#3a3d40', head: '#7a2e2a', text: '#5a5a58', picture: '#8a9a8a' },
  [
    b(-0.6, 0.6, 0.3, 2.1, -0.04, 0.04, 'panel'),
    d(-0.64, 0.64, 2.1, 2.16, -0.06, 0.06, 'frame'),
    ...[-0.5, 0.5].map((x) => b(x - 0.05, x + 0.05, 0, 0.3, -0.25, 0.25, 'frame')),
    ...[-1, 1].flatMap((sz) => {
      const z0 = sz > 0 ? 0.04 : -0.046;
      const z1 = sz > 0 ? 0.046 : -0.04;
      return [
        d(-0.5, 0.5, 1.82, 1.98, z0, z1, 'head'),
        d(-0.5, 0.0, 1.15, 1.7, z0, z1, 'picture'),
        ...[1.6, 1.45, 1.3, 1.15].map((y) => d(0.06, 0.5, y, y + 0.04, z0, z1, 'text')),
        ...[0.95, 0.8, 0.65, 0.5].map((y) => d(-0.5, 0.5, y, y + 0.04, z0, z1, 'text')),
      ];
    }),
  ],
);

// ---------------------------------------------------------------- the shop's postcard spinner
const cardColors = ['c1', 'c2', 'c3', 'c4'];
const spinner = prefab(
  'postcard-spinner',
  'Postcard spinner',
  ['store'],
  { steel: '#8d9296', c1: '#d9c89a', c2: '#8fb0c0', c3: '#c48a6a', c4: '#9ab08a' },
  [
    cyl(0, 0, 0, 0.25, 0.04, 'steel', { sides: 10 }),
    b(-0.03, 0.03, 0.04, 1.75, -0.03, 0.03, 'steel'),
    solid(-0.2, 0.2, 0.5, 1.7, -0.2, 0.2),
    ...[0.55, 0.95, 1.35].flatMap((y, k) => [
      d(-0.2, 0.2, y, y + 0.3, 0.12, 0.13, cardColors[k % 4]),
      d(-0.2, 0.2, y, y + 0.3, -0.13, -0.12, cardColors[(k + 1) % 4]),
      d(0.12, 0.13, y, y + 0.3, -0.2, 0.2, cardColors[(k + 2) % 4]),
      d(-0.13, -0.12, y, y + 0.3, -0.2, 0.2, cardColors[(k + 3) % 4]),
    ]),
    d(-0.06, 0.06, 1.75, 1.8, -0.06, 0.06, 'steel'),
  ],
);

// ---------------------------------------------------------------- the donation box
const donation = prefab(
  'donation-box',
  'Donation box',
  ['store', 'office'],
  {
    base: '#4a3a2e',
    trim: '#2c2724',
    frame: '#8f8a7c',
    glass: '#c4d6da',
    note: '#7a9a6a',
    coin: '#c2a14c',
    card: '#e4dfcf',
  },
  [
    b(-0.2, 0.2, 0, 0.9, -0.2, 0.2, 'base'),
    d(-0.22, 0.22, 0.01, 0.08, -0.22, 0.22, 'trim'),
    solid(-0.17, 0.17, 0.9, 1.38, -0.17, 0.17),
    ...glassBox(0.18, 0.18, 0.9, 1.38),
    d(-0.19, 0.19, 1.38, 1.4, -0.19, 0.19, 'frame'),
    d(-0.14, 0.12, 0.9, 0.96, -0.12, 0.13, 'note', { lean: [0.01, 0] }),
    d(-0.1, 0.06, 0.96, 1.0, -0.1, 0.06, 'note'),
    ...[-0.08, 0.02, 0.1].map((x) => cyl(x, 0.9, 0.1, 0.02, 0.01, 'coin')),
    d(-0.15, 0.15, 0.62, 0.8, 0.2, 0.205, 'card'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- the conservator's easel
const easel = prefab(
  'conservation-easel',
  "Conservator's easel",
  ['office', 'workshop'],
  {
    wood: '#8b6a44',
    canvas: '#c9b98a',
    paint: '#51707a',
    paint2: '#7a5a3a',
    steel: '#3d4448',
    lamp: '#f2ecd0',
  },
  [
    d(-0.4, -0.34, 0, 1.9, -0.2, -0.14, 'wood', { lean: [0.16, 0.12] }),
    d(0.34, 0.4, 0, 1.9, -0.2, -0.14, 'wood', { lean: [-0.16, 0.12] }),
    d(-0.03, 0.03, 0, 1.8, -0.5, -0.44, 'wood', { lean: [0, 0.3] }),
    d(-0.42, 0.42, 0.78, 0.84, -0.12, 0.0, 'wood'),
    b(-0.45, 0.45, 0.84, 1.66, -0.08, -0.04, 'canvas'),
    d(-0.38, 0.38, 1.0, 1.3, -0.04, -0.035, 'paint'),
    d(-0.2, 0.3, 1.3, 1.55, -0.04, -0.035, 'paint2'),
    d(0.55, 0.59, 0, 1.75, -0.32, -0.28, 'steel'),
    d(0.2, 0.59, 1.75, 1.79, -0.32, -0.28, 'steel', { lean: [0, 0] }),
    d(0.14, 0.26, 1.66, 1.75, -0.36, -0.24, 'lamp'),
    cyl(0.57, 0, -0.3, 0.16, 0.03, 'steel'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- the hunting store's displays
const target = prefab(
  'archery-target',
  'Archery target',
  ['store', 'leisure'],
  {
    hay: '#c9b06a',
    band: '#6b4a2e',
    white: '#ece6d4',
    black: '#2a2d30',
    blue: '#3f6f9f',
    red: '#a83a2a',
    gold: '#d8b23a',
  },
  [
    b(-0.6, 0.6, 0, 1.2, -0.3, 0.3, 'hay'),
    d(-0.62, 0.62, 0.28, 0.33, -0.32, 0.32, 'band'),
    d(-0.62, 0.62, 0.88, 0.93, -0.32, 0.32, 'band'),
    disc(0, 0.62, 0.31, 0.45, 0.01, 'white'),
    disc(0, 0.62, 0.32, 0.36, 0.01, 'black'),
    disc(0, 0.62, 0.33, 0.27, 0.01, 'blue'),
    disc(0, 0.62, 0.34, 0.18, 0.01, 'red'),
    disc(0, 0.62, 0.35, 0.09, 0.01, 'gold'),
  ],
  { front: 0 },
);

const bowRack = prefab(
  'bow-rack',
  'Bows on a wall rack',
  ['store', 'wall'],
  { board: '#5c4632', bow: '#3a3d40', bow2: '#6b4a2e', string: '#d8d2c0', peg: '#2a2d30' },
  [
    d(-1.2, 1.2, 1.0, 2.3, 0, 0.04, 'board'),
    ...[-0.85, -0.3, 0.3, 0.85].flatMap((x, k) => [
      d(x - 0.02, x + 0.02, 1.15, 1.2, 0.04, 0.12, 'peg'),
      d(x - 0.02, x + 0.02, 2.1, 2.15, 0.04, 0.12, 'peg'),
      d(x - 0.03, x + 0.03, 1.15, 1.45, 0.1, 0.13, k % 2 ? 'bow' : 'bow2', { lean: [-0.06, 0] }),
      d(x - 0.06, x + 0.03, 1.45, 1.85, 0.1, 0.13, k % 2 ? 'bow' : 'bow2'),
      d(x - 0.03, x + 0.03, 1.85, 2.15, 0.1, 0.13, k % 2 ? 'bow' : 'bow2', { lean: [0.06, 0] }),
      d(x + 0.04, x + 0.045, 1.15, 2.15, 0.105, 0.11, 'string'),
    ]),
  ],
  { front: 0 },
);

const rods = prefab(
  'fishing-rod-rack',
  'Fishing rod rack',
  ['store', 'leisure'],
  { wood: '#8b6a44', rod: '#2f3336', rod2: '#6f4a2e', reel: '#8d9296', cork: '#c9a87a' },
  [
    b(-0.7, 0.7, 0, 0.2, -0.22, 0.22, 'wood'),
    d(-0.7, 0.7, 1.1, 1.18, -0.18, -0.1, 'wood'),
    d(-0.7, -0.62, 0.2, 1.1, -0.18, -0.1, 'wood'),
    d(0.62, 0.7, 0.2, 1.1, -0.18, -0.1, 'wood'),
    ...[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].flatMap((x, k) => [
      d(x - 0.012, x + 0.012, 0.2, 2.2, -0.02, 0.0, k % 2 ? 'rod' : 'rod2', { lean: [0, -0.1] }),
      d(x - 0.02, x + 0.02, 0.2, 0.45, -0.03, 0.01, 'cork'),
      cyl(x, 0.5, 0.04, 0.04, 0.05, 'reel', { roll: 90, sides: 8 }),
    ]),
  ],
);

const boots = prefab(
  'boot-wall',
  'Boot wall',
  ['store'],
  {
    frame: '#5c4632',
    shelf: '#8b6a44',
    boot: '#4a3a2c',
    boot2: '#6b5a3a',
    boot3: '#3a4a3a',
    sole: '#1e2124',
  },
  [
    b(-1.2, 1.2, 0, 2.0, -0.2, -0.16, 'frame'),
    b(-1.2, -1.16, 0, 2.0, -0.16, 0.2, 'frame'),
    b(1.16, 1.2, 0, 2.0, -0.16, 0.2, 'frame'),
    ...[0.1, 0.55, 1.0, 1.45].flatMap((y, k) => [
      b(-1.16, 1.16, y, y + 0.03, -0.16, 0.2, 'shelf'),
      ...[-0.8, -0.27, 0.27, 0.8].flatMap((x, j) => [
        d(
          x - 0.14,
          x - 0.02,
          y + 0.03,
          y + 0.3,
          -0.06,
          0.02,
          ['boot', 'boot2', 'boot3'][(k + j) % 3],
        ),
        d(
          x - 0.14,
          x - 0.02,
          y + 0.03,
          y + 0.12,
          0.02,
          0.15,
          ['boot', 'boot2', 'boot3'][(k + j) % 3],
        ),
        d(
          x + 0.02,
          x + 0.14,
          y + 0.03,
          y + 0.3,
          -0.06,
          0.02,
          ['boot', 'boot2', 'boot3'][(k + j) % 3],
        ),
        d(
          x + 0.02,
          x + 0.14,
          y + 0.03,
          y + 0.12,
          0.02,
          0.15,
          ['boot', 'boot2', 'boot3'][(k + j) % 3],
        ),
      ]),
    ]),
  ],
  { front: 0 },
);

const bear = prefab(
  'bear-mount',
  'Standing bear (taxidermy)',
  ['store', 'home'],
  {
    base: '#5c4632',
    fur: '#3e2a1c',
    fur2: '#4e3624',
    snout: '#6b5040',
    nose: '#14110f',
    claw: '#d8ccb0',
  },
  [
    b(-0.6, 0.6, 0, 0.2, -0.5, 0.5, 'base'),
    d(-0.62, 0.62, 0.2, 0.24, -0.52, 0.52, 'fur2', { top: [1.2, 1.0] }),
    solid(-0.36, 0.36, 0.24, 2.2, -0.26, 0.26),
    d(-0.32, -0.08, 0.24, 0.9, -0.16, 0.16, 'fur'),
    d(0.08, 0.32, 0.24, 0.9, -0.16, 0.16, 'fur'),
    d(-0.4, 0.4, 0.8, 1.8, -0.28, 0.24, 'fur', {
      top: [0.6, 0.4],
      bulge: [0.04, 0.04, 0, 0, 0.02, 0.08],
    }),
    ...[-1, 1].flatMap((sx) => [
      d(sx * 0.42 - 0.1, sx * 0.42 + 0.1, 1.45, 2.05, -0.06, 0.14, 'fur2', {
        lean: [sx * 0.12, 0.08],
      }),
      d(sx * 0.52 - 0.08, sx * 0.52 + 0.08, 2.05, 2.1, 0.18, 0.28, 'claw'),
    ]),
    d(-0.2, 0.2, 1.8, 2.15, -0.16, 0.18, 'fur', { top: [0.34, 0.3] }),
    d(-0.09, 0.09, 1.86, 2.02, 0.18, 0.34, 'snout', { top: [0.14, 0.12] }),
    d(-0.04, 0.04, 1.96, 2.02, 0.34, 0.36, 'nose'),
    ...[-1, 1].map((sx) => d(sx * 0.14 - 0.05, sx * 0.14 + 0.05, 2.15, 2.24, -0.04, 0.04, 'fur2')),
  ],
  { front: 0 },
);

const camp = prefab(
  'camp-display',
  'Camp display',
  ['store', 'leisure'],
  {
    mat: '#5f6650',
    frame: '#2f3336',
    sling: '#3f5a6a',
    sling2: '#7a2e2a',
    cooler: '#c9cdd0',
    lid: '#3f6f9f',
    lantern: '#f2ecd0',
    stone: '#8a8478',
  },
  [
    b(-1.2, 1.2, 0, 0.06, -0.9, 0.9, 'mat'),
    ...[
      [-0.6, 'sling', 20],
      [0.6, 'sling2', -20],
    ].flatMap(([x, c]) => [
      b(x - 0.28, x + 0.28, 0.38, 0.44, -0.2, 0.22, c),
      b(x - 0.28, x + 0.28, 0.44, 0.95, -0.24, -0.18, c, { lean: [0, -0.1] }),
      d(x - 0.3, x - 0.26, 0.06, 0.42, -0.22, 0.24, 'frame'),
      d(x + 0.26, x + 0.3, 0.06, 0.42, -0.22, 0.24, 'frame'),
    ]),
    b(-0.3, 0.3, 0.06, 0.46, 0.45, 0.8, 'cooler'),
    d(-0.31, 0.31, 0.46, 0.52, 0.44, 0.81, 'lid'),
    cyl(0.12, 0.52, 0.62, 0.06, 0.2, 'lantern'),
    ...[0, 60, 120, 180, 240, 300].map((a) => {
      const r = (a * Math.PI) / 180;
      const x = r3(Math.sin(r) * 0.3);
      const z = r3(-0.45 + Math.cos(r) * 0.3);
      return d(x - 0.07, x + 0.07, 0.06, 0.16, z - 0.06, z + 0.06, 'stone');
    }),
  ],
);

const decoys = prefab(
  'decoy-shelf',
  'Duck decoys on a stand',
  ['store', 'leisure'],
  {
    wood: '#8b6a44',
    body: '#6b5a3a',
    body2: '#3a4a3a',
    head: '#2f5a3a',
    head2: '#6b4a2e',
    bill: '#c9a03a',
  },
  [
    b(-0.75, 0.75, 0, 0.5, -0.3, 0.3, 'wood'),
    b(-0.75, 0.75, 0.5, 0.85, -0.3, 0, 'wood'),
    ...[
      [-0.45, 0.5, 0.15],
      [0, 0.5, 0.15],
      [0.45, 0.5, 0.15],
      [-0.45, 0.85, -0.15],
      [0, 0.85, -0.15],
      [0.45, 0.85, -0.15],
    ].flatMap(([x, y, z], k) => [
      d(x - 0.16, x + 0.16, y, y + 0.12, z - 0.08, z + 0.08, k % 2 ? 'body' : 'body2', {
        bulge: [0.03, 0.02, 0, 0.03, 0.01, 0.01],
      }),
      d(x + 0.08, x + 0.16, y + 0.12, y + 0.22, z - 0.04, z + 0.04, k % 2 ? 'head2' : 'head'),
      d(x + 0.16, x + 0.22, y + 0.15, y + 0.18, z - 0.02, z + 0.02, 'bill'),
    ]),
  ],
  { front: 0 },
);

const kayak = prefab(
  'kayak-rack',
  'Kayak on a rack',
  ['store', 'leisure'],
  { steel: '#3d4448', hull: '#c8642a', deck: '#a8501e', rim: '#1e2124', seat: '#2f3336' },
  [
    ...[-1.1, 1.1].flatMap((x) => [
      b(x - 0.05, x + 0.05, 0, 0.8, -0.32, -0.26, 'steel'),
      b(x - 0.05, x + 0.05, 0, 0.8, 0.26, 0.32, 'steel'),
      d(x - 0.05, x + 0.05, 0.74, 0.8, -0.26, 0.26, 'steel'),
      d(x - 0.18, x + 0.18, 0, 0.04, -0.38, 0.38, 'steel'),
    ]),
    b(-1.7, 1.7, 0.8, 1.06, -0.26, 0.26, 'hull', { top: [3.4, 0.56] }),
    d(-2.1, -1.7, 0.86, 1.06, -0.16, 0.16, 'hull', { top: [0.02, 0.04], lean: [-0.15, 0] }),
    d(1.7, 2.1, 0.86, 1.06, -0.16, 0.16, 'hull', { top: [0.02, 0.04], lean: [0.15, 0] }),
    d(-1.6, 1.6, 1.06, 1.12, -0.24, 0.24, 'deck', { top: [2.6, 0.1] }),
    d(-0.42, 0.42, 1.12, 1.16, -0.22, 0.22, 'rim'),
    d(-0.34, 0.34, 1.13, 1.14, -0.16, 0.16, 'seat'),
  ],
);

// ---------------------------------------------------------------- the museum's back rooms
// (the user's notes: the curator's office read as any office, the conservation lab as a
// science lab.) A conservation table, where a painting lies face up under a magnifier while
// it's cleaned; a card catalog, the curator's oak cabinet of index drawers; a cataloging table
// with finds on trays, their tags, gloves and the ledger. Origin on the floor under the
// middle, front on +z. Muted finishes (the house's plain-finish rule).
/** A magnifier on a clamped post, its arm reaching +z over the work, the lens at (x, y, z). */
const magnifier = (x, z0, y0, reach, y, color) => [
  d(x - 0.04, x + 0.04, y0, y0 + 0.05, z0 - 0.04, z0 + 0.04, color),
  cyl(x, y0 + 0.05, z0, 0.015, y + 0.12 - y0 - 0.05, color),
  d(x - 0.015, x + 0.015, y + 0.12, y + 0.15, z0, z0 + reach, color),
  cyl(x, y, z0 + reach, 0.11, 0.035, 'lens', { sides: 12 }),
  d(x - 0.015, x + 0.015, y + 0.035, y + 0.12, z0 + reach - 0.015, z0 + reach + 0.015, color),
];

const conservationTable = prefab(
  'conservation-table',
  'Conservation table',
  ['office'],
  {
    steel: '#8a8e90',
    felt: '#c9c6bc',
    frame: '#8a6a3a',
    sky: '#8fa3a8',
    land: '#5e6a48',
    lamp: '#3c4043',
    lens: '#b8d2d8',
    jar: '#d8d4c8',
    amber: '#8a5a24',
    brush: '#6b4a2e',
  },
  [
    // steel legs and a slab top, the padded felt over it: you work standing, it's waist cover
    ...[
      [-1.14, -0.54],
      [1.14, -0.54],
      [-1.14, 0.54],
      [1.14, 0.54],
    ].map(([x, z]) => b(x - 0.03, x + 0.03, 0, 0.8, z - 0.03, z + 0.03, 'steel')),
    d(-1.11, 1.11, 0.15, 0.18, -0.52, -0.5, 'steel'),
    d(-1.11, 1.11, 0.15, 0.18, 0.5, 0.52, 'steel'),
    b(-1.2, 1.2, 0.8, 0.84, -0.6, 0.6, 'steel'),
    b(-1.17, 1.17, 0.84, 0.86, -0.57, 0.57, 'felt'),
    // the painting face up, mid-cleaning: its frame, the sky and the land, a cleaned patch
    d(-1.0, 0.0, 0.86, 0.89, -0.38, 0.38, 'frame'),
    d(-0.93, -0.07, 0.89, 0.895, -0.31, 0.0, 'sky'),
    d(-0.93, -0.07, 0.89, 0.895, 0.0, 0.31, 'land'),
    d(-0.6, -0.36, 0.895, 0.898, -0.24, -0.08, 'felt'),
    ...magnifier(-0.5, -0.56, 0.86, 0.5, 1.2, 'lamp'),
    // the brushes in their jar, the solvents
    cyl(0.7, 0.86, -0.38, 0.05, 0.12, 'jar'),
    ...[
      [0.68, -0.39],
      [0.72, -0.37],
      [0.7, -0.4],
    ].map(([x, z]) => d(x - 0.006, x + 0.006, 0.98, 1.1, z - 0.006, z + 0.006, 'brush')),
    cyl(0.92, 0.86, -0.42, 0.04, 0.16, 'amber'),
    cyl(1.04, 0.86, -0.36, 0.035, 0.12, 'amber'),
  ],
  { front: 0 },
);

const cardCatalog = prefab(
  'card-catalog',
  'Card catalog',
  ['office'],
  { oak: '#7a5a38', dark: '#3e2e20', brass: '#b0904a', card: '#e4dfcf' },
  (() => {
    const W = 0.9;
    const H = 1.35;
    const D = 0.5;
    const rows = 5;
    const cols = 3;
    const fz = D / 2;
    const n = [
      b(-W / 2, W / 2, 0, H, -D / 2, D / 2, 'oak'),
      d(-W / 2 - 0.02, W / 2 + 0.02, H, H + 0.04, -D / 2 - 0.02, D / 2 + 0.02, 'oak'),
      d(-W / 2 + 0.02, W / 2 - 0.02, 0, 0.09, fz, fz + 0.004, 'dark'),
    ];
    const y0 = 0.12;
    const rowH = (H - 0.05 - y0) / rows;
    const colW = (W - 0.06) / cols;
    // the gaps between drawers, as dark lines on the front
    for (let r = 0; r <= rows; r++)
      n.push(
        d(
          -W / 2 + 0.03,
          W / 2 - 0.03,
          y0 + r * rowH - 0.006,
          y0 + r * rowH,
          fz,
          fz + 0.004,
          'dark',
        ),
      );
    for (let c = 1; c < cols; c++) {
      const x = -W / 2 + 0.03 + c * colW;
      n.push(d(x - 0.004, x + 0.004, y0, y0 + rows * rowH - 0.006, fz, fz + 0.004, 'dark'));
    }
    // a pull and a label card on each drawer; one drawer pulled out, its cards showing
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = -W / 2 + 0.03 + (c + 0.5) * colW;
        const y = y0 + (r + 0.5) * rowH;
        if (r === 2 && c === 0) continue;
        n.push(d(x - 0.03, x + 0.03, y - 0.03, y - 0.012, fz + 0.004, fz + 0.024, 'brass'));
        n.push(d(x - 0.035, x + 0.035, y + 0.01, y + 0.04, fz + 0.004, fz + 0.007, 'card'));
      }
    {
      const x = -W / 2 + 0.03 + 0.5 * colW;
      const y = y0 + 2 * rowH;
      n.push(
        d(
          x - colW / 2 + 0.01,
          x + colW / 2 - 0.01,
          y + 0.005,
          y + rowH - 0.01,
          fz,
          fz + 0.3,
          'oak',
        ),
      );
      n.push(
        d(
          x - colW / 2 + 0.03,
          x + colW / 2 - 0.03,
          y + rowH - 0.01,
          y + rowH + 0.03,
          fz + 0.04,
          fz + 0.26,
          'card',
        ),
      );
      n.push(
        d(
          x - 0.03,
          x + 0.03,
          y + rowH / 2 - 0.03,
          y + rowH / 2 - 0.012,
          fz + 0.3,
          fz + 0.32,
          'brass',
        ),
      );
    }
    return n;
  })(),
  { front: 0 },
);

const catalogingTable = prefab(
  'cataloging-table',
  'Cataloging table',
  ['office'],
  {
    wood: '#6b5038',
    tray: '#2e3134',
    shard: '#a8784c',
    pot: '#8c5a3a',
    tag: '#e6e2d6',
    glove: '#eeeae0',
    ledger: '#3d4a3a',
    page: '#e4dfcf',
    lamp: '#3c4043',
    lens: '#b8d2d8',
  },
  [
    ...[
      [-0.86, -0.36],
      [0.86, -0.36],
      [-0.86, 0.36],
      [0.86, 0.36],
    ].map(([x, z]) => b(x - 0.03, x + 0.03, 0, 0.72, z - 0.03, z + 0.03, 'wood')),
    b(-0.9, 0.9, 0.72, 0.76, -0.4, 0.4, 'wood'),
    // two trays of finds, each with its tag
    d(-0.78, -0.3, 0.76, 0.79, -0.3, 0.05, 'tray'),
    d(-0.7, -0.6, 0.79, 0.81, -0.22, -0.14, 'shard', { yaw: 20 }),
    d(-0.52, -0.42, 0.79, 0.8, -0.2, -0.1, 'shard', { yaw: -35 }),
    d(-0.66, -0.54, 0.79, 0.805, -0.06, 0.02, 'shard', { yaw: 50 }),
    cyl(-0.4, 0.79, -0.05, 0.05, 0.1, 'pot', { sides: 10 }),
    d(-0.76, -0.68, 0.76, 0.762, 0.08, 0.13, 'tag'),
    d(-0.2, 0.25, 0.76, 0.79, -0.3, 0.0, 'tray'),
    ...[-0.12, -0.02, 0.08, 0.18].map((x) => cyl(x, 0.79, -0.15, 0.022, 0.008, 'shard')),
    d(-0.18, -0.1, 0.76, 0.762, 0.03, 0.08, 'tag'),
    // the ledger open, the gloves laid by it
    d(0.35, 0.85, 0.76, 0.775, 0.0, 0.33, 'ledger'),
    d(0.37, 0.595, 0.775, 0.785, 0.02, 0.31, 'page'),
    d(0.605, 0.83, 0.775, 0.785, 0.02, 0.31, 'page'),
    d(0.4, 0.5, 0.76, 0.775, -0.3, -0.18, 'glove', { yaw: 15 }),
    d(0.55, 0.65, 0.76, 0.775, -0.28, -0.16, 'glove', { yaw: -10 }),
    ...magnifier(-0.05, -0.37, 0.76, 0.22, 1.05, 'lamp'),
  ],
  { front: 0 },
);

// ---------------------------------------------------------------- the archive
// The museum archive's own pieces (the user's note: the room was only filing cabinets).
/** A cylinder lying along z, its middle at (x, yc, zc). */
const lyingZ = (x, yc, zc, radius, length, color, extra = {}) =>
  cyl(x, yc - length / 2, zc, radius, length, color, { pitch: 90, ...extra });

// Rolling compact shelving, closed up but for one gap: four steel carriages on floor rails,
// long along z, each with its handwheel and label card on the +z end. The gap between the
// middle two is too narrow to step into (0.5 m); through it the archive boxes show on their
// shelves. The two closed pairs collide as blocks set back from the gap.
const CARRIAGES = [
  [-1.3, -0.8],
  [-0.8, -0.25],
  [0.25, 0.8],
  [0.8, 1.3],
];
function compactShelving() {
  const out = [];
  // the rails the carriages roll on
  for (const z of [-0.7, -0.25, 0.25, 0.7])
    out.push(d(-1.4, 1.4, 0, 0.015, z - 0.02, z + 0.02, 'rail'));
  // the two closed pairs
  out.push(
    b(-1.3, -0.45, 0.015, 2.2, -0.95, 0.95, 'steel'),
    b(0.45, 1.3, 0.015, 2.2, -0.95, 0.95, 'steel'),
  );
  // the shelves facing the gap, and the boxes on them, a label on each
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-0.45, -0.27] : [0.27, 0.45];
    for (const y of [0.1, 0.55, 1.0, 1.45]) {
      out.push(d(x0, x1, y - 0.02, y, -0.95, 0.95, 'steel'));
      for (const z of [-0.6, 0, 0.6]) {
        out.push(d(x0 + 0.005, x1 - 0.005, y, y + 0.27, z - 0.25, z + 0.25, 'box'));
        const lx = s < 0 ? x1 - 0.005 : x0 + 0.005;
        out.push(
          d(
            Math.min(lx, lx - s * 0.004),
            Math.max(lx, lx - s * 0.004),
            y + 0.15,
            y + 0.22,
            z - 0.06,
            z + 0.06,
            'label',
          ),
        );
      }
    }
    // the shelves' tops under the carriages' lids
    out.push(d(x0, x1, 1.9, 1.92, -0.95, 0.95, 'steel'));
  }
  // each carriage's end panels, its handwheel and label card on the front
  for (const [x0, x1] of CARRIAGES) {
    const mx = (x0 + x1) / 2;
    out.push(d(x0 + 0.005, x1 - 0.005, 0.03, 2.2, 0.95, 0.975, 'panel'));
    out.push(d(x0 + 0.005, x1 - 0.005, 0.03, 2.2, -0.975, -0.95, 'panel'));
    out.push(lyingZ(mx, 1.1, 0.985, 0.13, 0.02, 'wheel', { sides: 10 }));
    out.push(lyingZ(mx, 1.1, 0.997, 0.1, 0.004, 'panel', { sides: 10 }));
    out.push(lyingZ(mx, 1.1, 1.01, 0.03, 0.03, 'steel'));
    out.push(d(mx + 0.07, mx + 0.1, 1.08, 1.12, 0.995, 1.06, 'wheel'));
    out.push(d(mx - 0.08, mx + 0.08, 1.6, 1.7, 0.975, 0.979, 'label'));
  }
  return out;
}
const compact = prefab(
  'compact-shelving',
  'Compact archive shelving',
  ['office'],
  {
    rail: '#5a5f63',
    steel: '#8f969b',
    panel: '#d9d4c4',
    wheel: '#3a3d40',
    box: '#7f8a8e',
    label: '#ece8dc',
  },
  compactShelving(),
  { front: 0 },
);

// A plan chest: wide shallow drawers of maps and drawings, one pulled out with its map, a
// map weighted flat on the top. Front +z.
function planChest() {
  const out = [
    b(-0.62, 0.62, 0, 0.08, -0.45, 0.45, 'dark'),
    b(-0.65, 0.65, 0.08, 0.9, -0.475, 0.475, 'wood'),
  ];
  [0.78, 0.66, 0.42, 0.3, 0.18].forEach((y) =>
    out.push(
      d(-0.6, 0.6, y, y + 0.1, 0.475, 0.49, 'wood2'),
      d(-0.12, 0.12, y + 0.04, y + 0.06, 0.49, 0.5, 'brass'),
    ),
  );
  // the one pulled out: its tray, its front, its pull, the map in it
  const y = 0.54;
  out.push(
    d(-0.6, 0.6, y, y + 0.08, 0.1, 0.84, 'wood2'),
    d(-0.6, 0.6, y, y + 0.1, 0.84, 0.855, 'wood2'),
    d(-0.12, 0.12, y + 0.04, y + 0.06, 0.855, 0.865, 'brass'),
    d(-0.5, 0.5, y + 0.08, y + 0.083, 0.5, 0.82, 'map'),
    d(-0.3, 0.1, y + 0.083, y + 0.085, 0.58, 0.7, 'ink'),
  );
  // on the top: a map held flat by two weights
  out.push(
    d(-0.58, 0.3, 0.9, 0.903, -0.42, 0.3, 'map'),
    d(-0.4, 0.05, 0.903, 0.905, -0.25, 0.1, 'ink'),
    cyl(-0.5, 0.903, -0.35, 0.035, 0.04, 'brass'),
    cyl(0.22, 0.903, 0.22, 0.035, 0.04, 'brass'),
  );
  return out;
}
const chest = prefab(
  'plan-chest',
  'Plan chest',
  ['office'],
  {
    dark: '#2e2a26',
    wood: '#6b5038',
    wood2: '#7a5c40',
    brass: '#b89a4a',
    map: '#e4dcc4',
    ink: '#8a7a5a',
  },
  planChest(),
  { front: 0 },
);

// The archive's reading table: an old volume open on a foam wedge, white gloves, an archive
// box with its lid off, a green-shaded lamp. Long along x; the reader sits at +z. The free
// end (+x, front) is left clear for what the loot pass lays there.
const WEDGE = 10;
function readingTable() {
  const out = [
    ...[
      [-0.86, -0.4],
      [0.86, -0.4],
      [-0.86, 0.4],
      [0.86, 0.4],
    ].map(([x, z]) => b(x - 0.03, x + 0.03, 0, 0.72, z - 0.03, z + 0.03, 'wood')),
    b(-0.9, 0.9, 0.72, 0.76, -0.45, 0.45, 'wood'),
  ];
  // the wedge tips its top to the reader; the book lies on it, offset along its tipped up
  const t = (WEDGE * Math.PI) / 180;
  const up = (k) => [Math.cos(t) * k, Math.sin(t) * k];
  const cy = 0.76 + 0.07;
  const cz = -0.08;
  const wedge = (x0, x1, h, k, color) => {
    const [dy, dz] = up(k);
    return d(x0, x1, cy + dy - h / 2, cy + dy + h / 2, cz + dz - 0.17, cz + dz + 0.17, color, {
      pitch: WEDGE,
    });
  };
  out.push(
    wedge(-0.6, 0.0, 0.08, 0, 'foam'),
    wedge(-0.6, 0.0, 0.015, 0.0475, 'leather'),
    wedge(-0.585, -0.31, 0.02, 0.065, 'page'),
    wedge(-0.29, -0.015, 0.02, 0.065, 'page'),
  );
  // the gloves, the archive box and its lid, the lamp
  out.push(
    d(0.1, 0.2, 0.76, 0.775, 0.1, 0.3, 'glove', { yaw: 12 }),
    d(0.24, 0.34, 0.76, 0.775, 0.12, 0.32, 'glove', { yaw: -8 }),
    d(0.1, 0.48, 0.76, 0.98, -0.42, -0.1, 'box'),
    d(0.12, 0.46, 0.98, 0.99, -0.4, -0.12, 'page'),
    d(0.52, 0.88, 0.76, 0.78, -0.42, -0.08, 'box'),
    cyl(-0.75, 0.76, -0.3, 0.07, 0.02, 'brass', { sides: 10 }),
    cyl(-0.75, 0.78, -0.3, 0.012, 0.26, 'brass'),
    d(-0.86, -0.64, 1.0, 1.06, -0.3, -0.18, 'shade'),
    d(-0.76, -0.74, 1.0, 1.04, -0.31, -0.3, 'brass'),
  );
  return out;
}
const readingDesk = prefab(
  'archive-reading-table',
  'Archive reading table',
  ['office'],
  {
    wood: '#6b5038',
    foam: '#5a5f63',
    leather: '#5a2e22',
    page: '#e6dcc4',
    glove: '#eeeae0',
    box: '#7f8a8e',
    brass: '#b89a4a',
    shade: '#2f6a4a',
  },
  readingTable(),
  { front: 0 },
);

// A public restroom's basin (the user's note: the steel kitchen sink read wrong): a wall-hung
// basin on a tiled splashback, its mirror, soap and paper towels, a bin under the towels.
// Faces +z with its back on the wall at z −0.25; everything hangs from the splashback.
const restroomBasin = prefab(
  'restroom-basin',
  'Restroom basin',
  ['home', 'office'],
  {
    tile: '#c9cfcc',
    porcelain: '#e6e4dd',
    bowl: '#c8ccc9',
    steel: '#a3a9ae',
    dark: '#3b3e42',
    mirror: '#9db0b8',
    white: '#d9d9d3',
  },
  [
    d(-0.85, 0.5, 0.74, 1.12, -0.25, -0.23, 'tile'),
    b(-0.28, 0.28, 0.68, 0.86, -0.245, 0.2, 'porcelain'),
    d(-0.22, 0.22, 0.86, 0.862, -0.17, 0.14, 'bowl'),
    d(-0.2, -0.17, 0.46, 0.68, -0.245, 0.02, 'steel'),
    d(0.17, 0.2, 0.46, 0.68, -0.245, 0.02, 'steel'),
    cyl(0, 0.36, -0.15, 0.025, 0.32, 'steel'),
    d(-0.02, 0.02, 0.862, 0.98, -0.2, -0.16, 'steel'),
    d(-0.02, 0.02, 0.95, 0.98, -0.16, -0.07, 'steel'),
    d(-0.32, 0.32, 1.1, 1.75, -0.248, -0.235, 'steel'),
    d(-0.29, 0.29, 1.13, 1.72, -0.235, -0.231, 'mirror'),
    d(0.36, 0.46, 1.0, 1.2, -0.23, -0.15, 'white'),
    d(0.4, 0.42, 0.96, 1.0, -0.19, -0.17, 'dark'),
    d(-0.8, -0.48, 1.04, 1.44, -0.23, -0.1, 'white'),
    d(-0.74, -0.54, 1.06, 1.08, -0.1, -0.096, 'dark'),
    b(-0.79, -0.49, 0, 0.62, -0.245, 0.05, 'steel'),
    d(-0.8, -0.48, 0.62, 0.65, -0.255, 0.06, 'dark'),
  ],
  { front: 0 },
);

await writePrefabs(
  [
    vitrine,
    restroomBasin,
    compact,
    chest,
    readingDesk,
    conservationTable,
    cardCatalog,
    catalogingTable,
    bust,
    statue,
    model,
    crate,
    deer,
    canoe,
    rack,
    armor,
    cannon,
    press,
    clock,
    globe,
    portrait,
    sculpture,
    tapestry,
    panel,
    spinner,
    donation,
    easel,
    target,
    bowRack,
    rods,
    boots,
    bear,
    camp,
    decoys,
    kayak,
  ],
  {
    by: import.meta.url,
  },
);
