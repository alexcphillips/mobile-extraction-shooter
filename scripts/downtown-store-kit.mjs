// The pieces Downtown's department store needed (docs/features/maps/downtown.md), written into content/prefabs: a
// rail of furs, a heap of parcels, a toy railway, a giant bear and the desk where the air
// tubes end. The furs are searched; the rest hold nothing.
//
//   node scripts/downtown-store-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes) => prefabs.push({ formatVersion: 3, id, name, tags, front: 0, colors, nodes });
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, sides: 10, color, ...more });
const flat = { collide: false };

// Furs shoulder to shoulder on a heavy rail, 2.4 m along x. One search for the rail.
{
  const n = [box(-1.2, -0.3, -1.14, 0.3, 0, 1.95, 'frame'), box(1.14, -0.3, 1.2, 0.3, 0, 1.95, 'frame'), drawn(-1.14, -0.03, 1.14, 0.03, 1.84, 1.9, 'rail'), drawn(-1.14, -0.28, 1.14, 0.28, 0.08, 0.13, 'frame')];
  ['sable', 'fox', 'sable', 'mink', 'silver', 'mink', 'fox'].forEach((color, i) => {
    const x = -0.95 + i * 0.317, low = [0.34, 0.5, 0.28, 0.42, 0.36, 0.3, 0.46][i];
    n.push({ ...box(x - 0.15, -0.3, x + 0.15, 0.3, low, 1.66, color), top: [0.22, 0.42] }, drawn(x - 0.1, -0.16, x + 0.1, 0.16, 1.64, 1.78, color), drawn(x - 0.01, -0.01, x + 0.01, 0.01, 1.78, 1.84, 'rail'));
  });
  add('fur-rail', 'Rail of furs', ['store'], { frame: '#4a4540', rail: '#a98b4c', sable: '#3f3029', fox: '#8a5a3a', mink: '#5f4a3c', silver: '#85827c' }, [{ type: 'group', name: 'Fur coats', pos: [0, 0, 0], loot: { container: 'fur-coats', mix: { blend: 'confiscated-valuables', empty: 0.2 } }, nodes: n }]);
}

// Wrapped parcels heaped under a chute, a little over a meter high: what you land on, and can't climb back up from.
{
  const n = [box(-0.95, -0.95, 0.95, 0.95, 0, 0.42, 'paper'), box(-0.78, -0.72, 0.8, 0.8, 0.42, 0.84, 'paper-dark'), box(-0.56, -0.52, 0.52, 0.56, 0.84, 1.16, 'paper')];
  for (const [x0, z0, x1, z1, y0, y1] of [[-0.95, -0.95, 0.95, 0.95, 0, 0.42], [-0.78, -0.72, 0.8, 0.8, 0.42, 0.84], [-0.56, -0.52, 0.52, 0.56, 0.84, 1.16]]) {
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const s of [-0.48, 0.48]) { const [x, z] = [mx + (s * (x1 - x0)) / 2, mz + (s * (z1 - z0)) / 2]; n.push(drawn(x - 0.02, z0 - 0.008, x + 0.02, z1 + 0.008, y0 + 0.01, y1 + 0.026, 'string'), drawn(x0 - 0.008, z - 0.02, x1 + 0.008, z + 0.02, y0 + 0.01, y1 + 0.02, 'string')); }
    n.push(drawn(mx - 0.01, z0 - 0.012, mx + 0.01, z1 + 0.012, y0 + 0.016, y1 + 0.013, 'seam'), drawn(x0 - 0.012, mz - 0.01, x1 + 0.012, mz + 0.01, y0 + 0.016, y1 + 0.007, 'seam'));
  }
  add('parcel-heap', 'Heap of parcels', ['store', 'industrial'], { paper: '#a5855c', 'paper-dark': '#8f7350', string: '#d3c6a6', seam: '#6f583c' }, n);
}

// A model railway on its table, 3.4 m along x: an oval of track, a hill with a tunnel, a station and a train.
{
  const n = [box(-1.68, -0.83, 1.68, 0.83, 0.66, 0.8, 'wood'), drawn(-1.7, -0.85, 1.7, 0.85, 0.6, 0.66, 'wood-dark'), drawn(-1.62, -0.77, 1.62, 0.77, 0.8, 0.82, 'grass')];
  for (const x of [-1.5, 1.38]) for (const z of [-0.7, 0.58]) n.push(box(x, z, x + 0.12, z + 0.12, 0, 0.6, 'wood-dark'));
  for (const q of [[-1.1, 0.5, 1.1, 0.6], [-1.1, -0.6, 1.1, -0.5], [-1.45, -0.25, -1.35, 0.25], [1.35, -0.25, 1.45, 0.25]]) n.push(drawn(...q, 0.82, 0.835, 'track'));
  for (const [a, b] of [[[-1.1, 0.55], [-1.4, 0.25]], [[1.1, 0.55], [1.4, 0.25]], [[-1.1, -0.55], [-1.4, -0.25]], [[1.1, -0.55], [1.4, -0.25]]]) n.push(along([a[0], 0.827, a[1]], [b[0], 0.827, b[1]], 0.1, 0.012, 'track'));
  n.push({ ...drawn(0.2, -0.74, 1.1, -0.3, 0.82, 1.14, 'hill'), top: [0.4, 0.16] }, drawn(0.16, -0.62, 0.2, -0.48, 0.83, 0.97, 'wood-dark'), { ...drawn(-0.9, -0.2, -0.2, 0.2, 0.82, 1.02, 'house') }, { ...drawn(-0.96, -0.26, -0.14, 0.26, 1.02, 1.16, 'roof'), top: [0.7, 0.04] });
  ['engine', 'car', 'car', 'car'].forEach((color, i) => n.push(drawn(0.42 - i * 0.27, 0.505, 0.65 - i * 0.27, 0.595, 0.845, i ? 0.94 : 0.96, color)));
  n.push(drawn(0.44, 0.515, 0.52, 0.585, 0.96, 1.01, 'engine'), drawn(0.58, 0.535, 0.61, 0.565, 0.96, 1.02, 'track'));
  for (const [x, z] of [[1.2, 0.05], [-1.15, 0.0], [0.5, 0.15], [0.9, 0.2]]) n.push({ ...cyl(x, 0.82, z, 0.09, 0.24, 'tree', flat), radiusTop: 0.01, sides: 6 });
  add('train-table', 'Model railway', ['store', 'leisure'], { wood: '#6b4c38', 'wood-dark': '#4d3729', grass: '#66794a', track: '#3c3b3a', hill: '#7b7a5a', house: '#c5b391', roof: '#7a3f34', engine: '#2f5443', car: '#8a3b34', tree: '#435c38' }, n);
}

// A shop's giant bear, sitting, as tall as a man: round head and ears, a ribbon at its neck.
add('toy-bear', 'Giant bear', ['store', 'leisure'], { fur: '#8a6644', 'fur-light': '#b8966c', dark: '#2a2320', ribbon: '#7a2f34' }, [
  { ...box(-0.48, -0.42, 0.48, 0.38, 0, 1.18, 'fur'), top: [0.68, 0.56] }, { ...drawn(-0.3, 0.3, 0.3, 0.42, 0.16, 0.96, 'fur-light'), top: [0.36, 0.04] },
  box(-0.36, -0.34, 0.36, 0.32, 1.2, 1.84, 'fur'), drawn(-0.3, -0.38, 0.3, 0.36, 1.26, 1.78, 'fur'), drawn(-0.17, 0.32, 0.17, 0.5, 1.3, 1.54, 'fur-light'), drawn(-0.06, 0.5, 0.06, 0.53, 1.46, 1.54, 'dark'),
  ...[-0.2, 0.15].map((x) => drawn(x, 0.36, x + 0.05, 0.375, 1.6, 1.66, 'dark')), ...[-0.44, 0.2].map((x) => drawn(x, -0.14, x + 0.24, 0.04, 1.74, 2, 'fur')), ...[-0.39, 0.25].map((x) => drawn(x, 0.04, x + 0.14, 0.052, 1.79, 1.94, 'fur-light')),
  drawn(-0.37, -0.35, 0.37, 0.33, 1.15, 1.23, 'ribbon'), drawn(-0.14, 0.33, 0.14, 0.42, 1.1, 1.24, 'ribbon'),
  ...[[-0.66, -0.3], [0.3, 0.66]].map(([a, b]) => box(a, -0.02, b, 0.6, 0, 0.34, 'fur')), ...[[-0.6, -0.36], [0.36, 0.6]].map(([a, b]) => drawn(a, 0.6, b, 0.615, 0.06, 0.28, 'fur-light')), ...[[-0.68, -0.44], [0.44, 0.68]].map(([a, b]) => drawn(a, -0.12, b, 0.24, 0.52, 1.04, 'fur')),
]);

// Where the tubes come down: a bank of brass tubes at the back, a lit tray under each, a clerk's shelf to +z.
{
  const n = [box(-1.58, -0.43, 1.58, 0.1, 0, 0.9, 'wood'), box(-1.58, -0.43, 1.58, -0.17, 0.9, 2, 'panel'), box(-1.6, -0.42, 1.6, 0.43, 0.9, 0.96, 'top'), drawn(-1.6, -0.45, 1.6, -0.14, 2, 2.06, 'wood'), ...[-1.56, 1.5].map((x) => box(x, 0.1, x + 0.06, 0.4, 0, 0.9, 'wood'))];
  for (let i = 0; i < 7; i++) { const x = -1.29 + i * 0.43; n.push(cyl(x, 1.3, -0.08, 0.065, 2.29, 'brass', flat), drawn(x - 0.1, -0.17, x + 0.1, 0.02, 1.22, 1.3, 'steel'), drawn(x - 0.12, -0.17, x + 0.12, 0.06, 0.96, 1.0, 'steel')); }
  add('tube-desk', 'Air tube desk', ['store', 'office'], { wood: '#5e4332', panel: '#7a5e46', top: '#3f4a3e', brass: '#b08d45', steel: '#6a7177' }, n);
}

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(files.length, 'prefabs');
