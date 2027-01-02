// The pieces Downtown's police station needed (docs/features/maps/downtown.md), written into content/prefabs:
// the service's star, a police van, the yard's sliding gate and a piece of wall pulled out by a truck.
// None holds loot.
//
//   node scripts/downtown-police-kit.mjs [--dry-run]
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes, more = {}) => prefabs.push({ formatVersion: 3, id, name, tags, ...more, colors, nodes });
const flat = { collide: false };

// The service's star on a navy plate, to hang on a wall or a van's side: back on z 0, its foot at y 0.
{
  const rows = ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.'], c = 0.06;
  const n = [drawn(-0.35, 0, 0.35, 0.02, 0, 0.62, 'plate')];
  rows.forEach((row, j) => { for (const m of row.matchAll(/#+/g)) n.push(drawn((m.index - 4.5) * c, 0.02, (m.index + m[0].length - 4.5) * c, 0.04, 0.07 + (7 - j) * c, 0.07 + (8 - j) * c, 'star')); });
  add('police-star', 'Police star', ['office', 'wall'], { plate: '#24508f', star: '#dfe0da' }, n);
}

// The long cargo van in the station's colors, with a light bar and the star on each side.
{
  add('police-van', 'Police van', ['vehicle', 'street'], { bar: '#2c3034', blue: '#3f7fe0', red: '#c23a36' }, [
    prefab('cargo-van', 0, 0, { colors: { paint: '#e1e3e0', band: '#24508f' } }),
    prefab('police-star', -0.97, -0.9, { yaw: -90 }, 1.5), prefab('police-star', 0.97, -0.9, { yaw: 90 }, 1.5),
    drawn(-0.72, 0.6, 0.72, 0.9, 2.6, 2.68, 'bar'), drawn(-0.7, 0.62, -0.14, 0.88, 2.68, 2.82, 'blue'), drawn(0.14, 0.62, 0.7, 0.88, 2.68, 2.82, 'red'),
  ], { front: 0 });
}

// One leaf of a sliding yard gate, 5.3 m long on its wheels: solid plate low down, bars over it.
{
  const L = 2.65, n = [box(-L, -0.05, L, 0.05, 0.12, 1.1, 'plate'), box(-L, -0.05, L, 0.05, 2.5, 2.62, 'frame'), drawn(-L - 0.012, -0.062, L + 0.012, 0.062, 1.1, 1.2, 'frame'), drawn(-L - 0.012, -0.062, L + 0.012, 0.062, 0.1, 0.2, 'frame')];
  for (let i = 0; i <= 18; i++) { const x = -L + 0.03 + (i * (2 * L - 0.06)) / 18; n.push(box(x - 0.03, -0.03, x + 0.03, 0.03, 1.2, 2.5, 'frame')); }
  for (const x of [-L - 0.012, -0.05, L - 0.088]) n.push(drawn(x, -0.075, x + 0.1, 0.075, 0.2, 1.1, 'frame'));
  for (const x of [-2, 2]) n.push({ type: 'cylinder', pos: [x, 0.07, 0], radius: 0.1, height: 0.06, sides: 10, pitch: 90, color: 'wheel', ...flat });
  for (let i = 0; i < 5; i++) n.push(drawn(-0.9 + i * 0.4, i === 2 ? -0.087 : -0.062, -0.7 + i * 0.4, i === 2 ? 0.087 : 0.062, 0.5, 0.78, 'stripe'));
  add('sliding-gate-leaf', 'Sliding gate leaf', ['industrial', 'structure'], { frame: '#3b444c', plate: '#56616a', wheel: '#25282b', stripe: '#c9a53a' }, n);
}

// A cell's outer wall, lying where a truck dragged it: its barred window still in it, chains on the bars
// (the truck stands toward -x).
{
  const n = [box(-1.05, -1, -0.45, 1, 0, 0.24, 'wall'), box(0.25, -1, 1.1, 1, 0, 0.24, 'wall'), box(-0.45, -1, 0.25, -0.55, 0, 0.24, 'wall'), box(-0.45, 0.55, 0.25, 1, 0, 0.24, 'wall')];
  for (let i = 0; i < 6; i++) n.push(drawn(-0.41, -0.47 + i * 0.18, 0.21, -0.43 + i * 0.18, 0.1, 0.15, 'bar'));
  for (const q of [[-0.47, -0.57, -0.4, 0.57], [0.2, -0.57, 0.27, 0.57], [-0.4, -0.57, 0.2, -0.5], [-0.4, 0.5, 0.2, 0.57]]) n.push(drawn(...q, 0.02, 0.27, 'bar'));
  // broken courses along its edges, and lumps knocked off it
  for (const [x, z, w, d, h] of [[1.2, -0.7, 0.24, 0.4, 0.2], [1.17, 0.1, 0.18, 0.5, 0.16], [1.22, 0.75, 0.28, 0.3, 0.21], [-0.7, 1.08, 0.5, 0.2, 0.18], [0.6, 1.1, 0.6, 0.24, 0.15], [0.8, -1.08, 0.5, 0.2, 0.19]]) n.push(drawn(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, h, 'core'));
  for (const [x, z, s, yaw] of [[1.7, -0.5, 0.3, 25], [1.9, 0.6, 0.22, 60], [1.5, 1.2, 0.26, -20], [0.2, 1.5, 0.2, 40], [1.6, -1.2, 0.18, 10]]) n.push({ type: 'box', pos: [x, 0, z], size: [s, s * 0.5, s * 0.8], yaw, color: 'core', ...flat });
  for (const z of [-0.28, 0.26]) for (let i = 0; i < 9; i++) { const at = (k) => [-0.44 - k * 0.3, 0.27 + (k / 9) * 0.27 - Math.sin((k / 9) * Math.PI) * 0.1, z * (1 - k / 14)]; n.push(along(at(i), at(i + 1.1), i % 2 ? 0.03 : 0.07, i % 2 ? 0.07 : 0.03, 'chain')); }
  add('wall-pulled-out', 'Wall pulled out', ['structure', 'ruin'], { wall: '#a3a6a6', core: '#8b8c88', bar: '#34393d', chain: '#73797d' }, n);
}

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(files);
