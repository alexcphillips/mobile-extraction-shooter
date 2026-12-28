// Blackwater's stone wharf's own piece (HB-2), used by scripts/blackwater-stone.mjs. No loot.
//
//   node scripts/blackwater-stone-kit.mjs [--dry] [--replace]
//
// - sea-block: a grooved concrete block for a breakwater, 2.5 m each way: tapered, a groove down
//   the middle of every side, two lifting loops, its weight stenciled on two sides. Origin its foot.
import { paint } from './mapkit/lettering.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
const H = 2.5, FOOT = 1.25, HEAD = 1.13, GROOVE = 0.27, DEEP = 0.16, WET = 0.34;
/** Half the block's width at a height. */
const half = (y) => FOOT + ((HEAD - FOOT) * y) / H;
/** One corner between two grooves, from y0 to y1; `chamfer` draws its top in. */
const corner = (sx, sz, y0, y1, color, chamfer = 0) => {
  const ring = (y, c) => { const o = half(y) - c; return [[GROOVE, GROOVE], [o, GROOVE], [o, o - 0.12], [o - 0.12, o], [GROOVE, o]].map(([x, z]) => [r3(sx * x), r3(y), r3(sz * z)]); };
  return { type: 'hull', pos: [0, 0, 0], color, points: [...ring(y0, 0), ...(chamfer ? ring(y1 - chamfer, 0) : []), ...ring(y1, chamfer)] };
};
const four = (f) => [-1, 1].flatMap((x) => [-1, 1].map((z) => f(x, z)));
const core = (y) => half(y) - DEEP;
const loop = (x) => [[-0.16, -0.12, 0, 0.16], [0.12, 0.16, 0, 0.16], [-0.16, 0.16, 0.16, 0.2]].map(([z0, z1, y0, y1]) => ({ type: 'box', pos: [x, r3(H - 0.04 + y0), r3((z0 + z1) / 2)], size: [0.04, r3(y1 - y0), r3(z1 - z0)], color: 'steel', collide: false }));

const block = {
  formatVersion: 3, id: 'sea-block', name: 'Breakwater block', tags: ['industrial', 'port'],
  colors: { concrete: '#9c9a90', groove: '#84827a', wet: '#7c7b70', steel: '#6b5a4c', word: '#5a5d5c' },
  nodes: [
    // what stops you and a shot: hulls are drawn only
    { type: 'box', pos: [0, 0, 0], size: [2.36, H, 2.36], color: 'concrete', invisible: true, stopsShots: true },
    { type: 'hull', pos: [0, 0, 0], color: 'groove', points: [0, H - 0.04].flatMap((y) => four((x, z) => [r3(x * core(y)), r3(y), r3(z * core(y))])) },
    ...four((x, z) => corner(x, z, 0, WET, 'wet')), ...four((x, z) => corner(x, z, WET, H, 'concrete', 0.1)),
    ...[-0.55, 0.55].flatMap(loop),
    ...[1, -1].flatMap((s) => paint('34T', { at: [s * 0.7, 1.5, s * half(1.5)], out: [0, s], cell: 0.05, color: 'word', off: 0.012, depth: 0.02, fine: true })),
  ],
};
if (import.meta.filename === process.argv[1]) await writePrefabs([block], { by: 'scripts/blackwater-stone-kit.mjs', replace: process.argv.includes('--replace'), dryRun: process.argv.includes('--dry') });
