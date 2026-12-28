// Blackwater lock's own pieces (HB-2): what its plan (blackwater-lock-plan.mjs) needs that no other kit has.
// No loot in any; what the key board holds comes with the map's loot pass.
//
//   node scripts/blackwater-lock-kit.mjs [--dry] [--replace]
//
// - stop-log-stack, stop-log-stack-low: the great timber balks dropped in to dam a lock for repairs,
//   two or three courses of them on bearers, long along x.
// - spare-gate-leaf: a lock gate's leaf lying on bearers, 8 m along x.
// - gate-jack: the housing over a gate's ram at the quay's edge, 2.2 m along x.
// - lock-desk: the keeper's desk, 2.8 m along x, a lever for each gate; the operator's side +z.
// - lock-key-board: the keeper's keys on a wall board, back at z 0, facing +z.
// - lock-valve-rack: pipes, handwheels and gauges on a frame, 2.2 m along x, its back at z -0.3.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
/** A box from its extents: x0, y0, z0, x1, y1, z1. */
const b = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...extra });
const d = (...a) => b(...a.slice(0, 7), { collide: false });
const make = (id, name, tags, colors, nodes) => ({ formatVersion: 3, id, name, tags, colors, nodes });
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
/** A wheel or dial facing z, its middle at (x, y, z). */
const disc = (x, y, z, radius, depth, color) => ({ type: 'cylinder', pos: [r3(x), r3(y - depth / 2), r3(z)], radius, height: depth, color, sides: 12, pitch: 90, collide: false });

function logs(id, name, L, D, rows, courses) {
  const colors = { log: '#7a6446', 'log-2': '#6b573c', end: '#9a835e', iron: '#4a4744', bearer: '#54452f' }, w = D / rows, h = 0.44, n = [];
  for (const x of [-L * 0.36, 0, L * 0.36]) n.push(b(x - 0.12, 0, -D / 2, x + 0.12, 0.18, D / 2, 'bearer'));
  for (let c = 0; c < courses; c++) for (let r = 0; r < rows; r++) {
    // each balk lies a little off its neighbor's end
    const z = -D / 2 + r * w, y = 0.18 + c * (h + 0.02), s = [0, 0.09, -0.07, 0.05][(c * 3 + r) % 4], e = L / 2 - 0.1;
    n.push(b(-e + s, y, z + 0.015, e + s, y + h, z + w - 0.015, (c + r) % 2 ? 'log-2' : 'log'));
    for (const k of [-1, 1]) n.push(d(k < 0 ? -e + s - 0.01 : e + s, y + 0.03, z + 0.05, k < 0 ? -e + s : e + s + 0.01, y + h - 0.03, z + w - 0.05, 'end'));
    if (c === courses - 1) for (const k of [-1, 1]) n.push(d(k * (e - 0.6) + s - 0.05, y + h, z + 0.1, k * (e - 0.6) + s + 0.05, y + h + 0.05, z + w - 0.1, 'iron'));
  }
  for (const x of [-L * 0.25, L * 0.25]) for (const s of [-1, 1]) n.push(d(x - 0.04, 0.18, s < 0 ? -D / 2 - 0.005 : D / 2 - 0.015, x + 0.04, 0.18 + courses * (h + 0.02) - 0.02, s < 0 ? -D / 2 + 0.015 : D / 2 + 0.005, 'iron'));
  return make(id, name, ['industrial', 'port'], colors, n);
}

const leaf = () => make('spare-gate-leaf', 'Spare lock gate', ['industrial', 'port'], { plate: '#5b4f3d', rib: '#6e604b', iron: '#3f4346', bearer: '#54452f', rubber: '#26282a' }, [
  ...[-3, -1, 1, 3].map((x) => b(x - 0.2, 0, -1.15, x + 0.2, 0.4, 1.15, 'bearer')),
  b(-3.9, 0.4, -1.1, 3.9, 1.5, 1.1, 'plate'),
  ...each(6, (i) => { const x = -3.9 + i * 1.56 - (i === 5 ? 0.2 : 0) + (i === 0 ? 0 : 0); return [b(x, 1.5, -1.1, x + 0.2, 1.8, 1.1, 'rib'), ...[-1, 1].map((s) => b(x, 0.4, s < 0 ? -1.2 : 1.1, x + 0.2, 1.8, s < 0 ? -1.1 : 1.2, 'rib'))]; }),
  b(-3.7, 1.5, -0.12, 3.7, 1.72, 0.12, 'iron'), d(3.9, 0.45, -1, 3.98, 1.45, 1, 'rubber'),
]);

const jack = () => make('gate-jack', 'Lock gate jack', ['industrial', 'machine', 'port'], { house: '#3f6f63', dark: '#2c4f46', steel: '#8a9094', base: '#96938a', warn: '#c9a63f' }, [
  b(-1.1, 0, -0.8, 1.1, 0.15, 0.8, 'base'), b(-0.95, 0.15, -0.62, 0.95, 1.05, 0.62, 'house'), b(-0.75, 1.05, -0.45, 0.75, 1.36, 0.45, 'dark'),
  ...[-0.55, 0, 0.55].flatMap((x) => [-1, 1].map((s) => d(x - 0.2, 0.4, s < 0 ? -0.635 : 0.62, x + 0.2, 0.85, s < 0 ? -0.62 : 0.635, 'dark'))),
  d(-0.95, 0.18, 0.62, 0.95, 0.3, 0.64, 'warn'), d(-0.95, 0.18, -0.64, 0.95, 0.3, -0.62, 'warn'), b(0.95, 0.4, -0.16, 1.1, 0.72, 0.16, 'steel'),
]);

const desk = () => make('lock-desk', 'Lock keeper’s desk', ['industrial', 'furniture', 'port'], { wood: '#6e5638', top: '#8a6e48', plate: '#3c4a48', brass: '#b8923f', grip: '#8c2f26', dial: '#ddd7c4', trim: '#4e3d28' }, [
  b(-1.36, 0, -0.38, 1.36, 0.08, 0.3, 'trim'), b(-1.4, 0.08, -0.42, 1.4, 0.8, 0.34, 'wood'), b(-1.42, 0.8, -0.44, 1.42, 0.86, 0.44, 'top'),
  ...[-0.93, 0, 0.93].map((x) => d(x - 0.4, 0.16, 0.34, x + 0.4, 0.72, 0.355, 'trim')),
  // a lever and its dial for each of the four gates
  b(-1.3, 0.86, -0.4, 1.3, 1.02, -0.02, 'plate'),
  ...[-0.99, -0.33, 0.33, 0.99].flatMap((x, i) => { const z = i % 2 ? -0.3 : -0.16; return [d(x - 0.1, 1.02, -0.38, x - 0.06, 1.03, -0.06, 'brass'), b(x - 0.1, 1.02, z - 0.02, x - 0.06, 1.36, z + 0.02, 'brass'), b(x - 0.12, 1.36, z - 0.04, x - 0.04, 1.5, z + 0.04, 'grip'), disc(x + 0.16, 0.94, -0.012, 0.07, 0.02, 'dial')]; }),
]);

const keys = () => make('lock-key-board', 'Lock keeper’s key board', ['wall', 'port'], { frame: '#4e3d28', felt: '#4a5a4c', brass: '#b8923f', steel: '#9aa0a2', tag: '#d8d3c2' }, [
  b(-0.45, 1.05, 0, 0.45, 1.95, 0.04, 'frame'), d(-0.4, 1.1, 0.04, 0.4, 1.9, 0.048, 'felt'), d(-0.47, 1.95, 0, 0.47, 2, 0.08, 'frame'),
  ...[1.75, 1.5, 1.25].flatMap((y, r) => each(6, (i) => {
    const x = -0.325 + i * 0.13; if ((i * 5 + r * 3) % 7 === 0) return [d(x - 0.008, y, 0.048, x + 0.008, y + 0.016, 0.07, 'brass')];
    const c = (i + r) % 3 ? 'steel' : 'brass';
    return [d(x - 0.008, y, 0.048, x + 0.008, y + 0.016, 0.07, 'brass'), d(x - 0.022, y - 0.045, 0.052, x + 0.022, y, 0.06, c), d(x - 0.007, y - 0.13, 0.052, x + 0.007, y - 0.045, 0.06, c), ...((i + r) % 2 ? [d(x + 0.022, y - 0.08, 0.05, x + 0.05, y - 0.03, 0.056, 'tag')] : [])];
  })),
]);

const valves = () => make('lock-valve-rack', 'Valve rack', ['industrial', 'machine'], { frame: '#4a5056', pipe: '#3f6f63', 'pipe-2': '#8a9094', wheel: '#a3392c', dial: '#ddd7c4', plate: '#5d666b' }, [
  ...[-1.06, 1.06].flatMap((x) => [b(x - 0.04, 0, -0.28, x + 0.04, 2, -0.2, 'frame'), b(x - 0.04, 0, 0.12, x + 0.04, 2, 0.2, 'frame'), b(x - 0.04, 0, -0.2, x + 0.04, 0.06, 0.12, 'frame')]),
  b(-1.02, 0.1, -0.27, 1.02, 1.96, -0.22, 'plate'),
  ...[0.35, 1.05, 1.72].map((y, i) => b(-1.02, y - 0.09, -0.16, 1.02, y + 0.09, 0.02, i === 1 ? 'pipe-2' : 'pipe')),
  ...[-0.68, 0, 0.68].flatMap((x, i) => [b(x - 0.07, 0.44, -0.14, x + 0.07, 0.96, 0, 'pipe'), b(x - 0.07, 1.14, -0.14, x + 0.07, 1.63, 0, 'pipe-2'), d(x - 0.025, 0.675, 0, x + 0.025, 0.725, 0.16, 'frame'), disc(x, 0.7, 0.17, 0.17, 0.03, 'wheel'), d(x - 0.02, 1.38, 0, x + 0.02, 1.42, 0.05, 'frame'), disc(x, 1.4, 0.06, 0.1, 0.03, i === 1 ? 'wheel' : 'dial')]),
]);

await writePrefabs([logs('stop-log-stack', 'Lock balks, stacked', 6.4, 2.3, 4, 4), logs('stop-log-stack-low', 'Lock balks, low stack', 5.8, 1.3, 3, 2), leaf(), jack(), desk(), keys(), valves()], { by: 'scripts/blackwater-lock-kit.mjs', replace: process.argv.includes('--replace'), dryRun: process.argv.includes('--dry') });
