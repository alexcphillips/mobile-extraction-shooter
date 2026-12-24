// Harbor rail depot's own pieces (HB-2): what its plan (harbor-rail-plan.mjs) needs that no other
// kit has. No loot in them.
//
//   node scripts/harbor-rail-kit.mjs [--dry]
//
// - wheel-set: an engine's axle with its two wheels, standing on the rails. Origin the rail top
//   under its middle, the axle along z, the rails along x (0.72 m either side).
// - signal-lever-frame: the signal box's row of switch levers in their iron frame, worked from +z.
//   Origin the floor under its middle, long along x.
// Writes through mapkit/prefab-writer.mjs.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const cyl = (z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [0, 0.5 - height / 2, z], radius, height, color, sides: 14, pitch: 90, ...extra });
const wheelSet = {
  formatVersion: 3, id: 'wheel-set', name: 'Wheel set', tags: ['industrial', 'rail'],
  colors: { wheel: '#3f4245', tread: '#8b8f92', axle: '#5c6165', hub: '#7a4a2c' },
  nodes: [
    cyl(0, 0.09, 1.3, 'axle'),
    ...[-1, 1].flatMap((s) => [
      cyl(s * 0.72, 0.5, 0.12, 'wheel'), cyl(s * 0.65, 0.54, 0.03, 'tread', { collide: false }),
      cyl(s * 0.8, 0.17, 0.08, 'hub', { collide: false }), cyl(s * 0.93, 0.08, 0.2, 'axle', { collide: false }),
    ]),
  ],
};
const bx = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({ type: 'box', pos: [(x0 + x1) / 2, y0, (z0 + z1) / 2].map((v) => Math.round(v * 1000) / 1000), size: [x1 - x0, y1 - y0, z1 - z0].map((v) => Math.round(v * 1000) / 1000), color, ...extra });
/** Levers by what they work: switches black, signals red, locks blue, one spare white; two stand pulled. */
const LEVERS = ['red', 'red', 'black', 'black', 'blue', 'black', 'black', 'blue', 'white', 'black', 'red', 'red'];
const leverFrame = {
  formatVersion: 3, id: 'signal-lever-frame', name: 'Signal lever frame', tags: ['industrial', 'rail'],
  colors: { frame: '#3b4043', plate: '#5a6063', red: '#8e3a30', black: '#26282a', blue: '#3c5670', white: '#c9c6ba', grip: '#a3a6a6' },
  nodes: [
    bx(-2, 0, -0.32, 2, 0.5, 0.3, 'frame'), bx(-2, 0.5, -0.28, 2, 0.56, 0.26, 'plate', { collide: false }),
    ...LEVERS.flatMap((c, i) => {
      const x = -1.76 + i * 0.32, z = i === 2 || i === 5 ? 0.12 : -0.12;
      return [bx(x - 0.03, 0.56, z - 0.03, x + 0.03, 1.2, z + 0.03, c, { collide: false }), bx(x - 0.022, 1.2, z - 0.022, x + 0.022, 1.42, z + 0.022, 'grip', { collide: false })];
    }),
  ],
};
await writePrefabs([wheelSet, leverFrame], { by: 'scripts/harbor-rail-kit.mjs', dryRun: process.argv.includes('--dry') });
