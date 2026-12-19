// The glass display case (pawn shop, phone repair, hunting store counters): `node scripts/pawn-case.mjs`
// writes content/prefabs/pawn-case.json. A counter along x, front on +z, origin on the floor
// under its middle; maps place it by those, so they stay. The front is three panes of real
// glass between the posts, so what the loot pass lays on the felt shows through and taking
// it means breaking a pane (loud), as with museum-vitrine. The lid, the ends and the felt
// back are solid, so it's waist cover, nothing climbs into it, and the front is the only way in.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A box by its bottom middle and size, as prefab nodes are; drawn only with `nocol`. */
const box = (pos, size, color, extra = {}) => ({ type: 'box', pos, size, color, ...extra });
const nocol = { collide: false };

/** Glass panes across the front, between the end panels and the posts. */
const FRONT_Z = 0.285;
const PANE_T = 0.01;
const pane = (x0, x1) => ({
  type: 'glass',
  pos: [r3((x0 + x1) / 2), 0.55, FRONT_Z],
  size: [r3(x1 - x0), 0.45],
  thickness: PANE_T,
  color: 'glass',
});

// the trays on the felt, and what stands on the glass shelf
const trays = [-1.05, -0.75, -0.45, -0.15, 0.15, 0.45, 0.75, 1.05].flatMap((x, i) => [
  box([x, 0.57, 0.1], [0.17, 0.05, 0.15], 'dark', { ...nocol, pitch: 12 }),
  box([x, 0.61, 0.1], [0.1, 0.02, 0.07], i % 3 === 0 ? 'goods2' : 'goods', {
    ...nocol,
    pitch: 12,
  }),
  box([x, 0.57, 0.215], [0.06, 0.03, 0.008], 'tag', nocol),
]);
const shelf = [-0.95, -0.57, -0.19, 0.19, 0.57, 0.95].flatMap((x, i) =>
  i % 2 === 0
    ? [
        box([x, 0.785, -0.12], [0.2, 0.11, 0.1], 'goods2', nocol),
        box([x, 0.8, -0.067], [0.1, 0.08, 0.01], 'dark', nocol),
      ]
    : [
        { type: 'cylinder', pos: [x, 0.785, -0.12], radius: 0.06, height: 0.02, sides: 8, color: 'dark', ...nocol },
        { type: 'cylinder', pos: [x, 0.805, -0.12], radius: 0.04, height: 0.11, sides: 8, color: 'goods', ...nocol, radiusTop: 0.02 },
      ],
);

const pawnCase = {
  formatVersion: 3,
  id: 'pawn-case',
  name: 'Glass display case',
  tags: ['store'],
  colors: {
    base: '#5a4636',
    frame: '#8a7c62',
    glass: '#a9c4cc',
    goods: '#b08d45',
    goods2: '#8d9296',
    panel: '#4a3a2d',
    dark: '#2a2d30',
    felt: '#4b4a52',
    tag: '#e4dfcf',
  },
  nodes: [
    // the cabinet below, and its plinth
    box([0, 0, 0], [2.4, 0.55, 0.6], 'base'),
    box([0, 0, 0.004], [2.42, 0.07, 0.61], 'dark', nocol),
    // the lid: a solid strip at the back, and the glass top over the front as an unseen solid
    box([0, 1, -0.2], [2.44, 0.048, 0.24], 'frame'),
    box([0, 1, 0.099], [2.44, 0.05, 0.438], '#000000', { invisible: true }),
    // inside: the felt floor and back (the back solid: the staff side is closed), a glass shelf
    // the felt floor stops short of the panes: against them, it flickers through the glass
    box([0, 0.55, -0.005], [2.36, 0.02, 0.55], 'felt', nocol),
    box([0, 0.57, -0.284], [2.36, 0.43, 0.028], 'felt'),
    box([0, 0.77, -0.12], [2.3, 0.015, 0.28], 'glass', nocol),
    // the frame: the ends solid, the rails and posts drawn, posts a hair proud of the panes
    box([0, 1.002, 0.3], [2.44, 0.046, 0.04], 'frame', nocol),
    box([-1.2, 0.55, 0], [0.03, 0.45, 0.596], 'frame'),
    box([-1.199, 1, 0.1], [0.038, 0.048, 0.42], 'frame', nocol),
    box([1.2, 0.55, 0], [0.03, 0.45, 0.596], 'frame'),
    box([1.199, 1, 0.1], [0.038, 0.048, 0.42], 'frame', nocol),
    box([-0.4, 0.55, 0.29], [0.025, 0.45, 0.025], 'frame', nocol),
    box([-0.4, 1, 0.1], [0.03, 0.045, 0.4], 'frame', nocol),
    box([0.4, 0.55, 0.29], [0.025, 0.45, 0.025], 'frame', nocol),
    box([0.4, 1, 0.1], [0.03, 0.045, 0.4], 'frame', nocol),
    // the front glass, a pane each side of the posts
    pane(-1.184, -0.413),
    pane(-0.387, 0.387),
    pane(0.413, 1.184),
    // the cabinet doors below
    ...[-0.8, 0, 0.8].flatMap((x) => [
      box([x, 0.12, 0.302], [0.68, 0.36, 0.01], 'panel', nocol),
      box([x, 0.28, 0.31], [0.1, 0.025, 0.02], 'frame', nocol),
    ]),
    ...trays,
    ...shelf,
  ],
};

await writePrefabs([pawnCase], { by: import.meta.url, replace: true });
console.log('pawn-case: written');
