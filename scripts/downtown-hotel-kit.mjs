// The pieces Downtown's hotel needed (docs/features/maps/downtown.md), written into content/prefabs: a rack of
// guests' bags, the porters' desk, a table of wedding gifts, the waiters' screen, a clipped hedge in a stone
// trough and a pair of lift doors. The gifts are searched; the rest hold nothing.
//
//   node scripts/downtown-hotel-kit.mjs [--dry-run]
import { box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes, more = {}) => prefabs.push({ formatVersion: 3, id, name, tags, ...more, colors, nodes });
const searched = (name, loot, nodes) => ({ type: 'group', name, pos: [0, 0, 0], loot, nodes });

// Three shelves of bags against a boarded back, 2.4 m along x. Never searched (the user's call).
{
  const n = [box(-1.2, -0.35, 1.2, -0.31, 0.04, 2.1, 'board')];
  for (const x of [-1.2, 1.15]) for (const z of [-0.31, 0.29]) n.push(box(x, z, x + 0.05, z + 0.05, 0, 2.1, 'frame'));
  for (const y of [0.1, 0.8, 1.46]) n.push(box(-1.15, -0.31, 1.15, 0.32, y, y + 0.05, 'shelf'), drawn(-1.15, 0.32, 1.15, 0.345, y - 0.02, y + 0.06, 'frame'));
  n.push(drawn(-1.16, -0.305, 1.16, 0.335, 2.07, 2.12, 'frame'));
  // each bag: where along the shelf, its width, height, depth and color
  const tiers = [
    [0.15, [[-1.1, 0.5, 0.58, 0.5, 'navy'], [-0.55, 0.3, 0.52, 0.54, 'tan'], [-0.2, 0.68, 0.46, 0.52, 'oxblood'], [0.54, 0.54, 0.6, 0.48, 'olive']]],
    [0.85, [[-1.08, 0.72, 0.42, 0.52, 'tan'], [-0.3, 0.46, 0.54, 0.5, 'olive'], [0.22, 0.3, 0.5, 0.54, 'navy'], [0.58, 0.5, 0.4, 0.5, 'oxblood']]],
    [1.51, [[-1.02, 0.52, 0.46, 0.5, 'oxblood'], [-0.42, 0.78, 0.36, 0.52, 'navy'], [0.46, 0.6, 0.42, 0.5, 'tan']]],
  ];
  for (const [y, bags] of tiers) for (const [x, w, h, d, color] of bags) {
    const z1 = -0.27 + d, m = x + w / 2;
    n.push(box(x, -0.27, x + w, z1, y, y + h, color), drawn(m - 0.1, z1, m + 0.1, z1 + 0.025, y + h * 0.56, y + h * 0.56 + 0.04, 'trim'));
    if (w > 0.45) for (const s of [0.1, w - 0.14]) n.push(drawn(x + s, -0.275, x + s + 0.04, z1 + 0.01, y + 0.005, y + h + 0.008, 'trim'));
    n.push(drawn(x + w - 0.1, z1, x + w - 0.04, z1 + 0.012, y + h * 0.2, y + h * 0.42, 'tag'));
  }
  add('luggage-rack', 'Luggage rack', ['store', 'home'], { frame: '#8c7340', board: '#5b4636', shelf: '#6e5642', navy: '#34495c', tan: '#94724c', oxblood: '#6b3532', olive: '#5b6049', trim: '#2b2622', tag: '#cfc7b2' }, n, { front: 0 });
}

// The porters' stand-up desk: a paneled front to +z, a sloped top, a brass rail at its foot.
add('bell-desk', 'Porters\' desk', ['office', 'home'], { wood: '#5e4332', 'wood-dark': '#4a3427', top: '#3f4a3e', brass: '#a98b4c' }, [
  box(-0.78, -0.3, 0.78, 0.3, 0.08, 1.06, 'wood'), box(-0.74, -0.26, 0.74, 0.26, 0, 0.08, 'wood-dark'), box(-0.82, -0.34, 0.82, 0.34, 1.06, 1.12, 'wood-dark'),
  box(-0.82, 0.14, 0.82, 0.34, 1.12, 1.26, 'wood'), drawn(-0.7, -0.28, 0.7, 0.1, 1.12, 1.132, 'top'), drawn(-0.84, 0.12, 0.84, 0.36, 1.26, 1.3, 'wood-dark'),
  ...[-0.5, 0, 0.5].map((x) => drawn(x - 0.2, 0.3, x + 0.2, 0.318, 0.22, 0.94, 'wood-dark')), ...[-0.5, 0, 0.5].map((x) => drawn(x - 0.16, 0.318, x + 0.16, 0.332, 0.27, 0.89, 'wood')),
  drawn(-0.78, 0.335, 0.78, 0.365, 0.12, 0.15, 'brass'),
], { front: 0 });

// A cloth-covered table of wrapped presents. One search for the table.
{
  const n = [box(-1.16, -0.41, 1.16, 0.41, 0, 0.74, 'cloth'), drawn(-1.2, -0.45, 1.2, 0.45, 0.72, 0.77, 'cloth-light'), drawn(-1.19, -0.44, 1.19, 0.44, 0.03, 0.08, 'cloth-light')];
  for (let i = 0; i < 6; i++) n.push(drawn(-0.99 + i * 0.38, 0.41, -0.93 + i * 0.38, 0.425, 0.08, 0.72, 'cloth-light'));
  for (const [x, z, w, d, y, h, paper] of [[-0.84, -0.1, 0.5, 0.46, 0.77, 0.34, 'sage'], [-0.84, -0.08, 0.34, 0.3, 1.11, 0.2, 'cream'], [-0.3, -0.16, 0.44, 0.4, 0.77, 0.26, 'rose'], [-0.26, 0.24, 0.3, 0.2, 0.77, 0.12, 'sage'], [0.24, -0.08, 0.5, 0.5, 0.77, 0.42, 'cream'], [0.82, -0.12, 0.46, 0.42, 0.77, 0.22, 'slate'], [0.82, -0.12, 0.34, 0.3, 0.99, 0.18, 'rose'], [0.74, 0.25, 0.34, 0.18, 0.77, 0.1, 'cream']]) {
    n.push(box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + h, paper), drawn(x - 0.03, z - d / 2 - 0.008, x + 0.03, z + d / 2 + 0.008, y, y + h + 0.008, 'ribbon'), drawn(x - w / 2 - 0.006, z - 0.025, x + w / 2 + 0.006, z + 0.025, y, y + h + 0.006, 'ribbon'), drawn(x - 0.08, z - 0.05, x + 0.08, z + 0.05, y + h + 0.008, y + h + 0.05, 'ribbon'));
  }
  add('gift-table', 'Table of wedding gifts', ['home', 'food'], { cloth: '#cfc8b8', 'cloth-light': '#ded8ca', sage: '#8b9a82', cream: '#d8cba8', rose: '#a8736e', slate: '#6d7f8c', ribbon: '#b3945a' }, [searched('Wedding gifts', { container: 'wedding-gifts', mix: { blend: 'confiscated-valuables', empty: 0.35 } }, n)], { front: 0 });
}

// Three hinged leaves of paneled screen, 2.6 m along x and zigzag, over eye height: what the waiters come out behind.
{
  const n = [];
  for (const [k, z] of [[0, -0.06], [1, 0.06], [2, -0.06]]) {
    const x0 = -1.3 + k * 0.867, x1 = x0 + 0.866;
    n.push(box(x0 + 0.02, z - 0.035, x1 - 0.02, z + 0.035, 0.12, 2, 'panel'), drawn(x0, z - 0.05, x0 + 0.06, z + 0.05, 0, 2.05, 'wood'), drawn(x1 - 0.06, z - 0.05, x1, z + 0.05, 0, 2.05, 'wood'));
    for (const y of [0.1, 0.8, 1.97]) n.push(drawn(x0 + 0.06, z - 0.048, x1 - 0.06, z + 0.048, y, y + 0.07, 'wood'));
  }
  add('kitchen-screen', 'Folding screen', ['food', 'home'], { panel: '#8c8a70', wood: '#4f382b' }, n, { front: 0 });
}

// A clipped hedge in a stone trough, 2.34 m along x: the trough stops bodies and low shots, the leaves only hide.
{
  const leaves = (x0, x1, z, y1, color) => ({ ...box(x0, z - 0.38, x1, z + 0.38, 0.54, y1, color), collide: false, foliage: true });
  add('hedge-trough', 'Hedge in a trough', ['street', 'nature'], { stone: '#a59c8b', lip: '#b9b1a0', soil: '#4a3b2e', leaves: '#51663a', 'leaves-dark': '#435630' }, [
    box(-1.17, -0.5, 1.17, 0.5, 0, 0.52, 'stone'), drawn(-1.175, -0.53, 1.175, -0.43, 0.46, 0.57, 'lip'), drawn(-1.175, 0.43, 1.175, 0.53, 0.46, 0.57, 'lip'),
    drawn(-1.16, -0.43, 1.16, 0.43, 0.52, 0.54, 'soil'), drawn(-1.178, -0.515, 1.178, 0.515, 0, 0.07, 'lip'),
    leaves(-1.17, -0.6, 0.01, 1.9, 'leaves'), leaves(-0.6, 0.02, -0.02, 1.84, 'leaves-dark'), leaves(0.02, 0.62, 0.02, 1.92, 'leaves'), leaves(0.62, 1.17, -0.01, 1.86, 'leaves-dark'),
  ], { front: 0 });
}

// A pair of brass lift doors in a stone surround, their dial over them: back on z 0, its foot at y 0. They never open.
{
  const n = [drawn(-0.95, 0, -0.72, 0.1, 0, 2.5, 'stone'), drawn(0.72, 0, 0.95, 0.1, 0, 2.5, 'stone'), drawn(-0.72, 0, 0.72, 0.1, 2.24, 2.5, 'stone'), drawn(-1.02, 0, 1.02, 0.14, 2.5, 2.6, 'stone')];
  for (const [a, b] of [[-0.72, -0.01], [0.01, 0.72]]) { n.push(drawn(a, 0, b, 0.04, 0, 2.24, 'brass')); for (const [y0, y1] of [[0.14, 0.98], [1.1, 2.1]]) n.push(drawn(a + 0.1, 0.04, b - 0.1, 0.055, y0, y1, 'brass-dark')); }
  n.push(drawn(-0.01, 0, 0.01, 0.02, 0, 2.24, 'gap'), drawn(-0.34, 0.1, 0.34, 0.115, 2.29, 2.45, 'gap'), drawn(-0.24, 0.115, -0.2, 0.125, 2.31, 2.43, 'brass'));
  n.push(drawn(0.95, 0, 1.07, 0.03, 1.05, 1.3, 'brass'), drawn(0.985, 0.03, 1.035, 0.04, 1.15, 1.2, 'gap'));
  add('lift-doors', 'Lift doors', ['office', 'home', 'wall'], { stone: '#8d8471', brass: '#a98b4c', 'brass-dark': '#8a7040', gap: '#25221e' }, n, { front: 0 });
}

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(files);
