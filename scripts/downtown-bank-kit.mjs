// The pieces Downtown's bank needed (docs/features/maps/downtown.md), written into content/prefabs:
// a teller's counter with its screen smashed out, the hole dug through a brick wall, the earth that
// came out of it, the cash lift's platform jammed in its shaft, and a luggage shop's display stand.
// None holds loot.
//
//   node scripts/downtown-bank-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes) => prefabs.push({ formatVersion: 3, id, name, tags, colors, nodes });

// The same counter as `teller-counter` (3 m along x, customers at +z), its bars and rail torn out:
// waist cover you can climb over. What's left of the frame leans, bent bars lie on the top.
{
  const n = [
    box(-1.5, -0.1, 1.5, 0.35, 0, 1, 'marble'),
    box(-1.5, -0.35, 1.5, 0.45, 1, 1.07, 'top'),
    drawn(-1.5, 0.35, 1.5, 0.37, 0, 0.12, 'wood'),
    drawn(-1.2, 0.35, -0.2, 0.37, 0.22, 0.85, 'panel'),
    drawn(0.2, 0.35, 1.2, 0.37, 0.22, 0.85, 'panel'),
    drawn(-1.5, -0.05, -1.42, 0.05, 1.07, 1.52, 'wood'),
    drawn(1.42, -0.05, 1.5, 0.05, 1.07, 1.34, 'wood'),
    along([-1.42, 1.5, 0], [-1.05, 1.42, 0.06], 0.07, 0.07, 'wood'),
    along([-1.3, 1.07, 0], [-1.22, 1.46, 0.09], 0.03, 0.03, 'brass'),
    along([-1.08, 1.07, 0], [-1.0, 1.34, -0.1], 0.03, 0.03, 'brass'),
    along([-0.6, 1.1, 0.18], [0.2, 1.1, -0.1], 0.03, 0.03, 'brass'),
    along([0.5, 1.1, -0.2], [1.2, 1.1, 0.1], 0.03, 0.03, 'brass'),
    along([1.28, 1.07, 0], [1.2, 1.28, 0.08], 0.03, 0.03, 'brass'),
  ];
  // a drawer left hanging out on the clerk's side
  n.push(drawn(-0.5, -0.34, 0.1, -0.1, 0.72, 0.9, 'panel'), drawn(-0.46, -0.31, 0.06, -0.12, 0.9, 0.92, 'dark'));
  add('teller-counter-smashed', "Teller's counter, screen smashed", ['bank', 'counter'], { marble: '#4a4f52', top: '#d9d4c8', brass: '#b08d45', panel: '#5f6568', wood: '#5a4030', dark: '#23272a' }, n);
}

// A hole dug through a 0.2 m wall: fits an opening 2.4 m wide and 2.4 m high, origin on the floor in
// its middle. The broken courses stand in from its sides and head, clear 1.8 m wide and 2 m high.
{
  const n = [];
  const H = 0.3;
  const left = [0.26, 0.12, 0.3, 0.17, 0.28, 0.08, 0.22, 0.38];
  const right = [0.1, 0.29, 0.16, 0.27, 0.06, 0.24, 0.14, 0.33];
  for (let k = 0; k < 8; k++) {
    const y = k * H;
    const c = k % 2 ? 'brick' : 'brick-dark';
    n.push(drawn(-1.2, -0.098, -1.2 + left[k], 0.098, y + 0.01, y + H - 0.01, c), drawn(1.2 - right[k], -0.098, 1.2, 0.098, y + 0.01, y + H - 0.01, c));
  }
  [[-0.82, -0.4, 0.3], [-0.4, 0.05, 0.16], [0.05, 0.45, 0.24], [0.45, 0.87, 0.34]].forEach(([a, b, d], k) => n.push(drawn(a, -0.098, b, 0.098, 2.4 - d, 2.4, k % 2 ? 'brick' : 'brick-dark')));
  // plaster gone round it, showing the courses on both faces
  for (const s of [-1, 1])
    for (const [a, b, y0, y1] of [[-1.62, -1.2, 0.3, 1.2], [-1.45, -1.2, 1.2, 2.1], [1.2, 1.5, 0, 0.9], [1.2, 1.7, 0.9, 1.8], [-0.9, 0.3, 2.4, 2.65], [0.3, 1.1, 2.4, 2.55]])
      n.push(drawn(a, s > 0 ? 0.1 : -0.108, b, s > 0 ? 0.108 : -0.1, y0, y1, y0 > 1 ? 'brick' : 'brick-dark'));
  // bricks along the foot, low enough to walk over
  for (const [x, z, a] of [[-0.95, 0.5, 20], [-0.7, 0.85, 70], [0.85, 0.45, -30], [0.6, 0.95, 10], [-0.8, -0.5, 50], [0.95, -0.6, -60], [0.1, 1.2, 35]])
    n.push({ type: 'box', pos: [x, 0, z], size: [0.26, 0.09, 0.13], yaw: a, color: x * z > 0 ? 'brick' : 'block', collide: false });
  add('wall-dug-through', 'Wall, dug through', ['structure', 'ruin'], { brick: '#9c5a3c', 'brick-dark': '#7e4630', block: '#bdb6a8' }, n);
}

// The earth out of the hole, heaped against a wall at -z: 3 m along x, 1.6 deep, waist high, with a
// spade stuck in it and three filled sacks.
{
  const heap = (x0, x1, z1, h, color, seed) => {
    const top = [[0.25, 0.5], [0.6, 0.62], [0.8, 0.35]].map(([u, v], i) => [x0 + (x1 - x0) * u, h * (1 - ((i + seed) % 3) * 0.14), -0.8 + (z1 + 0.8) * v * 0.8]);
    const foot = [[0, -0.8], [1, -0.8], [1, 0.1], [0.72, 1], [0.3, 0.92], [0, 0.15]].map(([u, v], i) => [x0 + (x1 - x0) * u, 0, i < 2 ? -0.8 : v * z1]);
    const back = [[0.12, 0.6], [0.88, 0.7]].map(([u, v]) => [x0 + (x1 - x0) * u, h * v, -0.8]);
    return { type: 'hull', pos: [0, 0, 0], color, points: [...foot, ...back, ...top].map((p) => p.map((q) => Math.round(q * 100) / 100)) };
  };
  // a hull is only drawn: what stops a body or a shot is these, inside it
  const solid = { invisible: true, stopsShots: true };
  const n = [box(-1.3, -0.8, 0.5, 0.2, 0, 0.72, 'soil', solid), box(0.5, -0.8, 1.2, 0.1, 0, 0.45, 'soil', solid), box(-1.1, 0.2, 0.3, 0.5, 0, 0.35, 'soil', solid), heap(-1.5, 0.7, 0.7, 1.05, 'soil', 0), { ...heap(-0.2, 1.45, 0.62, 0.7, 'soil-dark', 1), pos: [0, 0, 0.03] }];
  for (const [x, z, s, a] of [[-1.1, 0.68, 0.2, 20], [0.1, 0.72, 0.16, 50], [0.95, 0.66, 0.22, -15]]) n.push({ type: 'box', pos: [x, 0, z], size: [s, s * 0.6, s * 0.8], yaw: a, color: 'stone', collide: false });
  n.push(along([-0.55, 0.75, 0.05], [-0.32, 1.72, 0.2], 0.04, 0.04, 'handle'), along([-0.32, 1.7, 0.2], [-0.3, 1.8, 0.21], 0.14, 0.04, 'handle'));
  add('dug-earth', 'Dug earth, heaped', ['ruin', 'cover'], { soil: '#7a6248', 'soil-dark': '#655038', stone: '#8c877c', handle: '#8a6a44' }, n);
}

// A cash lift's platform, 3.4 along x by 2.2, origin at its underside's middle: a steel deck with a
// lip, its yoke and slack cables. Jammed in the shaft, so its floor is what you land on.
{
  const n = [box(-1.7, -1.1, 1.7, 1.1, 0, 0.18, 'steel'), drawn(-1.66, -1.06, 1.66, 1.06, 0.18, 0.19, 'deck'), drawn(-1.7, 1.02, 1.7, 1.1, 0.18, 0.2, 'hazard')];
  for (let i = 0; i < 6; i++) n.push(drawn(-1.5 + i * 0.55, 1.02, -1.25 + i * 0.55, 1.1, 0.2, 0.22, 'dark'));
  for (const x of [-1.62, 1.62]) n.push(drawn(x - 0.06, -1.02, x + 0.06, -0.88, 0.18, 2.5, 'steel'));
  n.push(drawn(-1.68, -1.02, 1.68, -0.88, 2.4, 2.56, 'steel'));
  for (const x of [-0.5, 0.5]) n.push(along([x, 2.56, -0.95], [x * 0.6, 4.4, -0.95], 0.03, 0.03, 'cable'));
  for (const z of [-0.6, 0.4]) n.push(drawn(-1.6, z, 1.6, z + 0.12, -0.12, 0, 'dark'));
  add('cash-lift-platform', 'Cash lift platform, jammed', ['bank', 'machine'], { steel: '#5e6468', deck: '#7b8084', hazard: '#d8b52e', dark: '#26282b', cable: '#1f2123' }, n);
}

// A luggage shop's display stand: 3 m along x by 0.9, a high step at the back (-z) and a low one in
// front. It's bare: the cases stood on it are the game's own suitcases, which can be searched.
{
  const n = [box(-1.5, -0.45, 1.5, 0, 0, 0.43, 'wood'), box(-1.5, 0, 1.5, 0.45, 0, 0.18, 'wood')];
  n.push(drawn(-1.5, -0.45, 1.5, 0.02, 0.43, 0.45, 'felt'), drawn(-1.5, 0.02, 1.5, 0.47, 0.18, 0.2, 'felt'));
  n.push(drawn(-1.44, 0, 1.44, 0.02, 0.24, 0.27, 'brass'), drawn(-1.44, 0.45, 1.44, 0.47, 0.07, 0.1, 'brass'));
  add('luggage-stand', 'Luggage display stand', ['shop'], { wood: '#5a4030', felt: '#8d8674', brass: '#b08d45' }, n);
}

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(`downtown-bank-kit: ${files.length} prefabs`);
