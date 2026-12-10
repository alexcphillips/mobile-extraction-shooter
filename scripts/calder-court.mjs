// Calder's ball court, built for scripts/gen-calder.mjs: a fenced city court on the
// north-west corner lot, where the army picked people up, and the corner's extract
// (docs/features/maps/calder.md → Extracts). Three gates, one each to the street, the
// avenue side and the parked cars, and the army's van and sandbags for cover inside. Map meters.
import { fenceRun } from './mapkit/fence.mjs';
import { drawn, prefab } from './mapkit/nodes.mjs';

/** The fence's lines: whole 3 m panels each way. */
export const COURT = [24, 24.5, 42, 39.5];
const C = { court: '#4d6a5c', key: '#8a4f42', line: '#dcdcd2' };
const ARMY = { paint: '#4f5a42', box: '#59654a', stripe: '#59654a', trim: '#3b4433' };
const LINE = 0.08;

export function ballCourt(street) {
  const [x0, z0, x1, z1] = COURT;
  const id = (s) => `court-${s}`;
  const put = (name, x, z, yaw, tag, extra = {}) =>
    prefab(name, x, z, { id: id(tag), ...(yaw ? { yaw } : {}), ...extra }, street);
  const run = (tag, a, b, gaps) =>
    fenceRun(id(`fence-${tag}`), a, b, { panel: 'court-fence', broken: null, gaps, y: street });

  // the painted floor: the court, a key at each end, and the lines over them
  const Y = street;
  const [a0, b0, a1, b1] = [x0 + 0.9, z0 + 0.9, x1 - 0.9, z1 - 0.9];
  const mid = (x0 + x1) / 2;
  const zc = (z0 + z1) / 2;
  const line = (tag, ...r) => drawn(...r, Y + 0.02, Y + 0.03, C.line, { id: id(`line-${tag}`) });
  const key = (tag, kx0, kx1) =>
    drawn(kx0, zc - 1.8, kx1, zc + 1.8, Y + 0.01, Y + 0.02, C.key, { id: id(`key-${tag}`) });
  const floor = [
    drawn(a0, b0, a1, b1, Y, Y + 0.01, C.court, { id: id('floor') }),
    key('w', a0 + LINE, a0 + 5),
    key('e', a1 - 5, a1 - LINE),
    line('n', a0, b0, a1, b0 + LINE),
    line('s', a0, b1 - LINE, a1, b1),
    line('w', a0, b0 + LINE, a0 + LINE, b1 - LINE),
    line('e', a1 - LINE, b0 + LINE, a1, b1 - LINE),
    line('mid', mid - LINE / 2, b0 + LINE, mid + LINE / 2, b1 - LINE),
    line('foul-w', a0 + 5 - LINE, zc - 1.8, a0 + 5, zc + 1.8),
    line('foul-e', a1 - 5, zc - 1.8, a1 - 5 + LINE, zc + 1.8),
  ];

  return [
    ...floor,
    ...run('n', [x0, z0], [x1, z0], [4]),
    ...run('s', [x0, z1], [x1, z1], []),
    ...run('w', [x0, z0], [x0, z1], [3]),
    ...run('e', [x1, z0], [x1, z1], [1]),
    put('basketball-hoop', x0 + 1.9, zc, 90, 'hoop-w'),
    put('basketball-hoop', x1 - 1.9, zc, -90, 'hoop-e'),
    // the army's pickup: its van pulled in off the street, sandbags toward the gates
    put('box-van', 32.6, 28.6, 80, 'van', { colors: ARMY }),
    put('sandbag-wall', 28.6, 35.4, 90, 'sandbags-1'),
    put('sandbag-wall', 37.6, 34.4, 70, 'sandbags-2'),
    put('park-bench', 31, 38.9, 180, 'bench-1'),
    put('park-bench', 35.4, 38.9, 180, 'bench-2'),
  ];
}
