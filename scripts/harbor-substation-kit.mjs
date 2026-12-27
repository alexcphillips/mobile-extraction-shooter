// Harbor substation's own piece (HB-2), used by harbor-substation.mjs: what the user's build
// (harbor-substation-build.json) has no prefab for. No loot in it.
//
//   node scripts/harbor-substation-kit.mjs [--dry]
//
// - transmission-pylon: the landmark, a lattice steel tower 26 m tall on four feet 5 m apart, with
//   three crossarms along x, an insulator under each end. Its legs stop you; the bracing is drawn.
//   Origin the ground under its middle. The wires hang from PYLON_TIPS.
// Writes through mapkit/prefab-writer.mjs.
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const HALF = [[0, 2.5], [14, 0.95], [26, 0.45]]; // [height, half its width there]
const half = (y) => { const k = y > 14 ? 1 : 0, [[y0, a], [y1, b]] = [HALF[k], HALF[k + 1]]; return a + ((b - a) * (y - y0)) / (y1 - y0); };
const ARMS = [[15.5, 4.6], [19, 5.2], [22.5, 4]]; // [height, how far out]
/** Where a wire hangs, in the tower's frame: [x, y], the lowest arm first, each side. */
export const PYLON_TIPS = ARMS.flatMap(([y, out]) => [-1, 1].map((s) => [s * (out - 0.15), y - 1.3]));

function pylon() {
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (k, y) => [corner[k % 4][0] * half(y), y, corner[k % 4][1] * half(y)];
  const levels = [0.4, 5, 9.5, 14, 17, 20, 23, 26];
  const n = [];
  for (let k = 0; k < 4; k++) {
    const [x, , z] = at(k, 0);
    n.push(box(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0, 0.4, 'foot'), along(at(k, 0.4), at(k, 14), 0.24, 0.24, 'steel'), along(at(k, 14), at(k, 26), 0.16, 0.16, 'steel', { collide: false }));
    for (let i = 1; i < levels.length; i++) {
      const [lo, hi] = [levels[i - 1], levels[i]];
      n.push(along(at(k, hi), at(k + 1, hi), 0.09, 0.09, 'brace', { collide: false }));
      n.push(along(at(k + (i % 2), lo), at(k + 1 - (i % 2), hi), 0.09, 0.09, 'brace', { collide: false }));
    }
  }
  for (const [y, out] of ARMS) for (const s of [-1, 1]) {
    for (const z of [-1, 1]) n.push(along([s * half(y), y, z * half(y)], [s * out, y, 0], 0.1, 0.1, 'steel', { collide: false }));
    n.push(along([s * half(y + 1.4), y + 1.4, 0], [s * out, y + 0.05, 0], 0.1, 0.1, 'steel', { collide: false }));
    n.push(drawn(s * (out - 0.15) - 0.09, -0.09, s * (out - 0.15) + 0.09, 0.09, y - 1.3, y, 'insulator'));
  }
  return { formatVersion: 3, id: 'transmission-pylon', name: 'Transmission pylon', tags: ['industrial', 'electrical', 'landmark'], colors: { steel: '#7d868b', brace: '#8b9499', foot: '#a8a49b', insulator: '#5a3a2e' }, nodes: n };
}
if (import.meta.filename === process.argv[1]) await writePrefabs([pylon()], { by: 'scripts/harbor-substation-kit.mjs', dryRun: process.argv.includes('--dry') });
