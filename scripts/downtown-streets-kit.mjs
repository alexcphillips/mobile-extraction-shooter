// The pieces Downtown's small places on the streets needed (docs/features/maps/downtown.md), written into
// content/prefabs: a coffee roaster, a boxing ring and a punch bag. None holds loot.
//
//   node scripts/downtown-streets-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes) => prefabs.push({ formatVersion: 3, id, name, tags, front: 0, colors, nodes });
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, sides: 12, color, ...more });
const flat = { collide: false };

// A shop roaster, 2.2 m along x: the drum's housing with a hopper over it and a flue to the ceiling, a round
// tray in front of it where the beans cool, and its control box. Worked from +z.
{
  const n = [box(-1.05, -0.7, 0.15, 0.1, 0.35, 1.5, 'body'), ...[-1, 0.02].flatMap((x) => [-0.66, -0.02].map((z) => box(x, z, x + 0.08, z + 0.08, 0, 0.35, 'iron'))), drawn(-1.08, -0.73, 0.18, 0.13, 1.5, 1.55, 'brass'), drawn(-1.08, -0.73, 0.18, 0.13, 0.33, 0.38, 'brass')];
  // the drum's round door on the front, its sight glass and handle
  const ring = (radius, z0, z1, color) => { for (let i = 0; i < 12; i++) { const at = (k) => [-0.45 + radius * Math.cos((k * Math.PI) / 6), 0.95 + radius * Math.sin((k * Math.PI) / 6), (z0 + z1) / 2]; n.push(along(at(i), at(i + 1), z1 - z0, 0.07, color, flat)); } };
  ring(0.4, 0.1, 0.17, 'brass');
  n.push(drawn(-0.72, 0.1, -0.18, 0.13, 0.68, 1.22, 'iron'), drawn(-0.55, 0.13, -0.35, 0.145, 0.86, 1.06, 'glass'), drawn(-0.24, 0.13, -0.2, 0.24, 0.8, 1.1, 'brass'));
  // hopper, flue and the fan box beside it
  n.push({ type: 'hull', pos: [-0.45, 1.55, -0.3], color: 'brass', points: [[-0.15, 0, -0.15], [0.15, 0, -0.15], [-0.15, 0, 0.15], [0.15, 0, 0.15], [-0.34, 0.5, -0.34], [0.34, 0.5, -0.34], [-0.34, 0.5, 0.34], [0.34, 0.5, 0.34]] });
  n.push(drawn(-0.75, -0.6, -0.15, 0, 2.05, 2.08, 'bean'), cyl(0, 1.55, -0.55, 0.09, 2.02, 'steel', flat), box(0.25, -0.7, 0.8, -0.2, 0, 1.15, 'body'), drawn(0.23, -0.72, 0.82, -0.18, 1.15, 1.19, 'brass'), drawn(0.33, -0.2, 0.72, -0.185, 0.72, 1.05, 'iron'));
  for (const [x, c] of [[0.42, 'go'], [0.52, 'lamp'], [0.62, 'stop']]) n.push(drawn(x - 0.025, -0.185, x + 0.025, -0.17, 0.92, 0.97, c));
  // the cooling tray on its foot, half full
  n.push(cyl(0.6, 0, 0.36, 0.14, 0.62, 'iron'), cyl(0.6, 0.62, 0.36, 0.46, 0.18, 'steel'), cyl(0.6, 0.8, 0.36, 0.41, 0.025, 'bean', flat), drawn(0.2, 0.34, 1, 0.38, 0.825, 0.86, 'iron'), cyl(0.6, 0.825, 0.36, 0.05, 0.12, 'brass', flat));
  n.push(along([0.05, 0.72, 0.1], [0.3, 0.82, 0.3], 0.16, 0.05, 'steel', flat));
  add('coffee-roaster', 'Coffee roaster', ['store', 'kitchen'], { body: '#7a3b30', iron: '#2f3236', brass: '#b08d45', steel: '#8b9195', glass: '#c98a3f', bean: '#4a3024', go: '#4f8a55', stop: '#a8382c', lamp: '#e0b24a' }, n);
}

// A gym's training ring, 5 m square, its floor 0.6 m up behind a canvas skirt: two steps at the front (+z)
// climb to a gap in the ropes; the other sides' ropes stop a body, not a look.
{
  const n = [box(-2.5, -2.8, 2.5, 2.2, 0, 0.56, 'skirt'), box(-2.54, -2.84, 2.54, 2.24, 0.56, 0.6, 'apron'), drawn(-2.2, -2.5, 2.2, 1.9, 0.6, 0.612, 'canvas'), box(-0.5, 2.24, 0.5, 2.52, 0, 0.4, 'wood'), box(-0.5, 2.52, 0.5, 2.8, 0, 0.2, 'wood')];
  const P = [[-2.35, -2.65, 'red'], [2.35, -2.65, 'white'], [2.35, 2.05, 'blue'], [-2.35, 2.05, 'white']];
  for (const [x, z, pad] of P) n.push(box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0.6, 2, 'iron'), drawn(x - 0.12 * Math.sign(x) - 0.11, z - 0.12 * (z < 0 ? -1 : 1) - 0.11, x - 0.12 * Math.sign(x) + 0.11, z - 0.12 * (z < 0 ? -1 : 1) + 0.11, 0.9, 1.9, pad));
  [[1.05, 'red'], [1.4, 'white'], [1.75, 'blue']].forEach(([y, color]) => {
    n.push(box(-2.29, -2.67, 2.29, -2.63, y, y + 0.045, color), box(-2.37, -2.59, -2.33, 1.99, y, y + 0.045, color), box(2.33, -2.59, 2.37, 1.99, y, y + 0.045, color), box(-2.29, 2.03, -0.6, 2.07, y, y + 0.045, color), box(0.6, 2.03, 2.29, 2.07, y, y + 0.045, color));
  });
  for (const x of [-0.64, 0.6]) n.push(box(x, 2.01, x + 0.04, 2.09, 0.6, 1.82, 'iron'));
  add('boxing-ring', 'Boxing ring', ['leisure'], { skirt: '#2f3a4a', apron: '#7a2f2a', canvas: '#b9c0bd', wood: '#7a5a3f', iron: '#3a3f44', red: '#a8382c', white: '#d8d5cb', blue: '#2f5f9a' }, n);
}

// A heavy bag on its chain from the ceiling, hanging still.
add('punch-bag', 'Punch bag', ['leisure'], { leather: '#7a3a2c', band: '#2f2b29', chain: '#7f868a' }, [
  cyl(0, 0.62, 0, 0.19, 1.25, 'leather'), cyl(0, 0.8, 0, 0.196, 0.06, 'band', flat), cyl(0, 1.62, 0, 0.196, 0.06, 'band', flat), cyl(0, 1.87, 0, 0.1, 0.05, 'band', flat),
  drawn(-0.015, -0.015, 0.015, 0.015, 1.92, 3.5, 'chain'), drawn(-0.14, -0.14, 0.14, 0.14, 3.5, 3.58, 'band'),
]);

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(files.length, 'prefabs');
