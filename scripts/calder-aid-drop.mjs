// The aid drop in Calder's supermarket (the aid-depot quest's stash spot): a chest-high
// collection bin of folded blankets under a red cross board that shows over the pallets round
// it from either side. `node scripts/calder-aid-drop.mjs` writes it to content/prefabs through
// the guarded writer. Origin on the floor under its middle, facing +z. Not a container, and
// nothing small lies on it to read as loot.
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
const d = (...a) => b(...a.slice(0, 7), { collide: false, ...a[7] });

/** A red cross on a white card, on the face at `z` looking along `s` (1 or -1). */
const cross = (y, half, z, s) => {
  const slab = (x0, x1, y0, y1, near, far, color) =>
    d(x0, x1, y0, y1, Math.min(z + s * near, z + s * far), Math.max(z + s * near, z + s * far), color);
  const arm = half * 0.3;
  const long = half * 0.78;
  return [
    slab(-half, half, y - half, y + half, 0, 0.008, 'white'),
    slab(-arm, arm, y - long, y + long, 0.008, 0.016, 'red'),
    slab(-long, -arm, y - arm, y + arm, 0.008, 0.016, 'red'),
    slab(arm, long, y - arm, y + arm, 0.008, 0.016, 'red'),
  ];
};

const drop = {
  formatVersion: 3,
  id: 'aid-drop',
  name: 'Aid drop bin',
  tags: ['medical', 'military'],
  colors: {
    shell: '#66705c',
    rim: '#4f5848',
    post: '#8e9498',
    white: '#e3e2dc',
    red: '#a43232',
    blanket: '#8d8a7c',
    fold: '#77756a',
  },
  front: 0,
  nodes: [
    // the bin, on two skids, its rim proud of the sides
    b(-0.6, 0.6, 0.08, 0.86, -0.36, 0.36, 'shell'),
    d(-0.5, -0.36, 0, 0.08, -0.34, 0.34, 'rim'),
    d(0.36, 0.5, 0, 0.08, -0.34, 0.34, 'rim'),
    b(-0.63, 0.63, 0.86, 0.94, -0.39, 0.39, 'rim'),
    // folded blankets heaped to over the rim, in two stacks
    d(-0.52, -0.03, 0.94, 1.06, -0.28, 0.28, 'blanket'),
    d(-0.5, -0.05, 1.06, 1.16, -0.26, 0.26, 'fold'),
    d(0.03, 0.52, 0.94, 1.05, -0.28, 0.28, 'fold'),
    // the board on its two posts, up the back
    b(-0.52, -0.46, 0, 2.5, -0.46, -0.4, 'post'),
    b(0.46, 0.52, 0, 2.5, -0.46, -0.4, 'post'),
    b(-0.46, 0.46, 1.7, 2.5, -0.45, -0.41, 'rim'),
    ...cross(2.1, 0.36, -0.41, 1),
    ...cross(2.1, 0.36, -0.45, -1),
    ...cross(0.46, 0.26, 0.36, 1),
  ],
};

await writePrefabs([drop], { by: import.meta.url });
