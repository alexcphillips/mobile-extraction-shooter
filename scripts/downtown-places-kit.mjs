// The pieces Downtown's small places needed (docs/features/maps/downtown.md), written into content/prefabs:
// a brewery's copper vessel and its steel fermenter, a record store's bin and a locksmith's key cutter.
// None holds loot.
//
//   node scripts/downtown-places-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes) => prefabs.push({ formatVersion: 3, id, name, tags, colors, nodes });
const can = (x, z, r, y0, y1, color, extra = {}) => ({ type: 'cylinder', pos: [x, y0, z], radius: r, height: y1 - y0, sides: 12, color, ...extra });
const flat = { collide: false };

// The brewhouse's vessel for the mash or the boil: copper on a brick plinth, its flue up to the ceiling.
add('mash-tun', 'Copper brewing vessel', ['brewery', 'industrial'], { brick: '#7e4630', copper: '#b06a3f', 'copper-dark': '#8c5230', steel: '#8d9498', iron: '#2f3438', dial: '#e6e1d2' }, [
  can(0, 0, 1.28, 0, 0.35, 'brick'), can(0, 0, 1.2, 0.35, 1.95, 'copper'), can(0, 0, 1.24, 0.5, 0.6, 'copper-dark', flat), can(0, 0, 1.24, 1.72, 1.82, 'copper-dark', flat),
  can(0, 0, 0.95, 1.95, 2.2, 'copper'), can(0, 0, 0.55, 2.2, 2.45, 'copper-dark'), can(0, 0, 0.2, 2.45, 3.55, 'copper'),
  drawn(-0.3, 1.1, 0.3, 1.26, 0.8, 1.4, 'copper-dark'), drawn(-0.24, 1.26, 0.24, 1.29, 0.86, 1.34, 'steel'), drawn(-0.04, 1.29, 0.04, 1.35, 1.0, 1.2, 'iron'),
  { type: 'cylinder', pos: [0.62, 1.5, 1.02], radius: 0.12, height: 0.08, sides: 10, pitch: 90, color: 'dial', collide: false },
  drawn(-0.06, 1.15, 0.06, 1.27, 0.35, 0.57, 'steel'), drawn(-0.16, 1.27, 0.16, 1.3, 0.48, 0.52, 'iron'),
]);

// A fermenter: a tall steel tank on four legs, its hatch low on the front.
{
  const n = [can(0, 0, 0.45, 0.35, 0.6, 'dark'), can(0, 0, 0.7, 0.6, 0.85, 'steel'), can(0, 0, 0.92, 0.85, 2.7, 'steel'), can(0, 0, 0.7, 2.7, 2.9, 'steel'), can(0, 0, 0.2, 2.9, 3.1, 'dark')];
  for (const y of [1.05, 1.75, 2.45]) n.push(can(0, 0, 0.945, y, y + 0.05, 'dark', flat));
  for (const [x, z] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]) n.push(box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 0.95, 'dark'));
  n.push(drawn(-0.24, 0.84, 0.24, 0.96, 1.18, 1.62, 'dark'), drawn(-0.19, 0.96, 0.19, 0.99, 1.23, 1.57, 'steel'), drawn(0.3, 0.84, 0.5, 0.94, 1.9, 2.2, 'panel'), drawn(0.34, 0.94, 0.46, 0.95, 2.05, 2.15, 'lit'));
  n.push(along([0, 0.45, 0.4], [0, 0.45, 0.85], 0.08, 0.08, 'dark', flat), drawn(-0.1, 0.83, 0.1, 0.87, 0.47, 0.5, 'panel'));
  add('brew-tank', 'Fermenting tank', ['brewery', 'industrial'], { steel: '#aab1b4', dark: '#6c7478', panel: '#3c4449', lit: '#4fbf8a' }, n);
}

// A record store's bin: 2.4 m of sleeves standing in four trays, browsed from both sides.
{
  const n = [box(-1.2, -0.45, 1.2, 0.45, 0.1, 0.72, 'wood'), drawn(-1.12, -0.38, 1.12, 0.38, 0, 0.1, 'dark'), box(-1.2, -0.45, 1.2, 0.45, 0.72, 0.78, 'rim')];
  for (const s of [-1, 1]) {
    n.push(drawn(-1.2, s > 0 ? 0.41 : -0.45, 1.2, s > 0 ? 0.45 : -0.41, 0.78, 0.9, 'rim'));
    for (let i = 0; i < 4; i++) {
      const x = -0.9 + i * 0.6;
      for (let k = 0; k < 4; k++) n.push(drawn(x - 0.25, s * 0.1 + s * k * 0.075 - 0.03, x + 0.25, s * 0.1 + s * k * 0.075 + 0.03, 0.78, 1.0 - k * 0.02, ['sleeve-a', 'sleeve-b', 'sleeve-c', 'sleeve-d'][(i + k * 3 + (s > 0 ? 1 : 0)) % 4]));
    }
  }
  for (const x of [-1.2, -0.62, -0.02, 0.58, 1.16]) n.push(drawn(x, -0.41, x + 0.04, 0.41, 0.78, 0.92, 'rim'));
  add('record-bin', 'Record bin', ['store', 'leisure'], { wood: '#7a573c', rim: '#5d412d', dark: '#2f2a26', 'sleeve-a': '#7f5247', 'sleeve-b': '#54697a', 'sleeve-c': '#b3a684', 'sleeve-d': '#4b5a4c' }, n);
}

// A locksmith's key cutter on its bench (user at +z): the machine, its guard and the blanks behind it.
{
  const n = [box(-0.8, -0.35, 0.8, 0.35, 0.8, 0.88, 'top'), box(-0.78, -0.3, -0.7, 0.3, 0, 0.8, 'steel'), box(0.7, -0.3, 0.78, 0.3, 0, 0.8, 'steel'), box(-0.7, -0.3, 0.7, -0.24, 0.1, 0.8, 'steel'),
    box(-0.5, -0.2, 0.22, 0.18, 0.88, 1.12, 'paint'), box(-0.5, -0.2, -0.18, 0.1, 1.12, 1.34, 'paint'), drawn(-0.46, 0.18, 0.18, 0.2, 0.93, 1.06, 'dark'),
    { type: 'cylinder', pos: [0.02, 1.2, -0.02], radius: 0.09, height: 0.07, sides: 12, pitch: 90, color: 'steel', collide: false }, drawn(-0.18, -0.06, 0.2, 0, 1.17, 1.23, 'dark'), drawn(0.3, -0.1, 0.5, 0.1, 0.88, 1.0, 'dark'),
    drawn(-0.78, -0.35, 0.78, -0.31, 0.88, 1.75, 'board')];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) n.push(drawn(-0.68 + i * 0.16, -0.31, -0.63 + i * 0.16, -0.295, 1.42 + r * 0.1, 1.5 + r * 0.1, r % 2 ? 'brass' : 'steel'));
  add('key-cutter', 'Key cutting machine', ['store', 'workshop'], { top: '#8a6a4c', steel: '#7d858a', paint: '#4f6b5a', dark: '#2f3438', board: '#4a4f4c', brass: '#b8954a' }, n);
}

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(files);
