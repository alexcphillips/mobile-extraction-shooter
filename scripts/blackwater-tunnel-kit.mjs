// Blackwater rail tunnel's own pieces (HB-2): what its plan (blackwater-tunnel-plan.mjs) needs that no other
// kit has. No loot in any.
//
//   node scripts/blackwater-tunnel-kit.mjs [--dry] [--replace]
//
// - crossing-timber-stack: the long timbers that go under switches, stacked for a job never done,
//   4.4 m along x and narrow enough for a tunnel's walk.
// - track-trolley-loaded: a platelayers' trolley on the rails, 3 m along x, piled with timbers and
//   rail chairs. Origin the floor under the track's bed.
// - tunnel-fan: the ventilation house's fan in its housing, 3.6 m along x, its grille facing -z.
// - relay-rack: 3 m of signal relays in open frames, along x, its back to -z.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
/** A box from its extents: x0, y0, z0, x1, y1, z1. */
const b = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...extra });
const d = (...a) => b(...a.slice(0, 7), { collide: false });
const make = (id, name, tags, colors, nodes) => ({ formatVersion: 3, id, name, tags, colors, nodes });
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
const disc = (x, y, z, radius, depth, color, extra = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y - depth / 2), r3(z)], radius, height: depth, color, sides: 14, pitch: 90, collide: false, ...extra });

function timbers() {
  const n = [], D = 2.05, rows = 7, w = D / rows, h = 0.27, tier = 0.31;
  for (let c = 0; c < 6; c++) {
    const y = 0.14 + c * tier;
    for (const x of [-1.5, 0, 1.5]) n.push(b(x - 0.05, c ? y - 0.04 : 0, -D / 2 + 0.03, x + 0.05, y, D / 2 - 0.03, 'spacer'));
    for (let r = 0; r < rows; r++) {
      const z = -D / 2 + r * w, s = [0, 0.05, -0.04, 0.02, -0.06][(c * 2 + r) % 5];
      n.push(b(-2.13 + s, y, z + 0.008, 2.13 + s, y + h, z + w - 0.008, (c * 3 + r) % 4 ? 'timber' : 'timber-2'));
    }
  }
  return make('crossing-timber-stack', 'Crossing timbers, stacked', ['industrial', 'rail'], { timber: '#5d4a38', 'timber-2': '#6e5943', spacer: '#8a7556' }, n);
}

const trolley = () => make('track-trolley-loaded', 'Track trolley, loaded', ['industrial', 'rail', 'vehicle'], { frame: '#b8872e', deck: '#6d5b43', steel: '#4a4e52', wheel: '#2f3235', timber: '#5d4a38', 'timber-2': '#6e5943', crate: '#7d6a4a', strap: '#b9b39c' }, [
  ...[-0.95, 0.95].flatMap((x) => [d(x - 0.04, 0.55, -0.85, x + 0.04, 0.63, 0.85, 'steel'), ...[-0.72, 0.72].map((z) => disc(x, 0.6, z, 0.2, 0.09, 'wheel'))]),
  b(-1.5, 0.66, -1.2, 1.5, 0.8, 1.2, 'frame'), b(-1.46, 0.8, -1.16, 1.46, 0.86, 1.16, 'deck'),
  ...[-1.44, 1.44].map((x) => b(x - 0.05, 0.46, -0.2, x + 0.05, 0.66, 0.2, 'steel')),
  // timbers along one side, crates of rail chairs along the other
  ...each(4, (c) => each(4, (r) => b(-1.35 + ((c + r) % 3) * 0.04, 0.86 + c * 0.29, -1.12 + r * 0.29, 1.3 + ((c * 2 + r) % 3) * 0.04, 1.13 + c * 0.29, -0.85 + r * 0.29, (c + r) % 3 ? 'timber' : 'timber-2'))),
  ...[-0.72, 0.68].flatMap((x, i) => [b(x - 0.62, 0.86, 0.14, x + 0.62, 1.42, 1.08, 'crate'), b(x - 0.58, 1.42, 0.18, x + 0.58, i ? 1.86 : 1.96, 1.04, 'crate'), ...[-0.4, 0.4].map((q) => d(x + q - 0.04, 0.86, 1.08, x + q + 0.04, 1.42, 1.095, 'steel'))]),
  ...[-0.9, 0.9].map((x) => d(x - 0.03, 2, -1.14, x + 0.03, 2.03, 0.02, 'strap')),
]);

const fan = () => make('tunnel-fan', 'Tunnel fan', ['industrial', 'machine'], { house: '#7f8a86', dark: '#2b2f31', blade: '#59646a', ring: '#5f6a67', base: '#96938a', duct: '#959e9b', warn: '#c9a63f' }, [
  b(-1.8, 0, -0.55, 1.8, 0.16, 0.55, 'base'), b(-1.75, 0.16, -0.42, 1.75, 2.2, 0.5, 'house'),
  ...[-0.82, 0.82].flatMap((x) => [disc(x, 1.18, -0.45, 0.74, 0.06, 'ring'), disc(x, 1.18, -0.475, 0.64, 0.03, 'dark'), { type: 'box', pos: [x, 0.62, -0.5], size: [0.17, 1.12, 0.02], color: 'blade', collide: false, roll: 20 }, { type: 'box', pos: [x, 0.62, -0.503], size: [0.17, 1.12, 0.02], color: 'blade', collide: false, roll: 110 }, disc(x, 1.18, -0.52, 0.13, 0.04, 'ring')]),
  d(-1.75, 0.2, -0.435, 1.75, 0.3, -0.42, 'warn'), b(-1.1, 2.2, -0.3, 1.1, 2.9, 0.42, 'duct'), ...[2.4, 2.65].map((y) => d(-1.12, y, -0.32, 1.12, y + 0.05, 0.44, 'ring')),
]);

const relays = () => make('relay-rack', 'Signal relay rack', ['industrial', 'electrical', 'rail'], { frame: '#4a5056', panel: '#6a7470', relay: '#c3c8bd', 'relay-2': '#a9b0a6', face: '#2c3234', wire: '#8f4f3c' }, [
  ...[-1.46, -0.5, 0.5, 1.46].map((x) => b(x - 0.03, 0, -0.33, x + 0.03, 2, 0.3, 'frame')), b(-1.43, 0.06, -0.325, 1.43, 1.94, -0.28, 'panel'), b(-1.46, 1.94, -0.33, 1.46, 2, 0.3, 'frame'),
  ...each(4, (r) => { const y = 0.2 + r * 0.43; return [b(-1.43, y - 0.05, -0.28, 1.43, y, 0.26, 'frame'), ...each(3, (g) => { const x = -0.98 + g * 0.98; return [b(x - 0.42, y, -0.2, x + 0.42, y + 0.27, 0.14, (r + g) % 2 ? 'relay' : 'relay-2'), ...each(5, (i) => d(x - 0.36 + i * 0.155, y + 0.05, 0.14, x - 0.26 + i * 0.155, y + 0.21, 0.155, 'face')), d(x - 0.42, y + 0.31, -0.28, x + 0.42, y + 0.33, -0.22, 'wire')]; })]; }),
]);

await writePrefabs([timbers(), trolley(), fan(), relays()], { by: 'scripts/blackwater-tunnel-kit.mjs', replace: process.argv.includes('--replace'), dryRun: process.argv.includes('--dry') });
