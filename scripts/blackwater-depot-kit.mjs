// Blackwater container depot's own pieces (HB-2): what its plan (blackwater-depot-plan.mjs) needs that no
// other kit has. No loot in any.
//
//   node scripts/blackwater-depot-kit.mjs [--dry]
//
// - dock-trailer: a box trailer backed up to a dock with its rear open, to walk into. Origin the
//   ground under its middle, long along z, its open rear on −z (as box-trailer's); its floor is
//   1.08 m up, a dock's height over the paving, and a lip runs 0.25 m past the body to the wall.
// - cage-panel: 1 m of a store's mesh wall, 2.9 m tall, long along x, origin the floor under its
//   middle; copies butt every meter. Its uprights collide 0.25 m apart, so you see and shoot through.
// - yard-gantry: the container yard's crane, the site's landmark: it straddles one double row, legs
//   in the lanes either side, a container on its spreader. Origin the ground under its middle, its
//   beams along z, 18 m tall.
// - cage-gate, cage-gate-narrow: the cage's roll-up mesh gates, 1.8 and 1.4 m, the look of a door a
//   switch opens; origin the floor under the middle. Drawn only: the door itself is what's solid.
// - gate-release: the wall box that lets them up. Origin its back's foot, facing +z.
// Writes through mapkit/prefab-writer.mjs.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
/** A box from its extents. */
const b = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
const d = (...a) => b(...a.slice(0, 7), { collide: false });
const make = (id, name, tags, colors, nodes) => ({ formatVersion: 3, id, name, tags, colors, nodes });

function trailer() {
  const [W, Y, TOP, REAR, NOSE] = [1.27, 1.08, 4, -6.7, 6.8];
  const wheels = [-5.4, -4.2, -3].flatMap((z) => [-0.95, 0.95].map((x) => ({ type: 'cylinder', pos: [x, 0.325, z], radius: 0.5, height: 0.35, color: 'wheel', sides: 10, roll: 90, collide: false })));
  return make('dock-trailer', 'Box trailer (at a dock, open)', ['vehicle'], {
    paint: '#c9ccce', inside: '#a9a79f', floor: '#7a6a52', chassis: '#2f3337', trim: '#4a5058', wheel: '#222427', stripe: '#8a3b2a',
  }, [
    b(-W, Y - 0.14, REAR, W, Y, NOSE, 'floor'), b(-1.1, Y - 0.1, REAR - 0.25, 1.1, Y, REAR, 'trim'), // the floor, and the dock's lip
    b(-W, Y, REAR, -W + 0.08, TOP, NOSE, 'paint'), b(W - 0.08, Y, REAR, W, TOP, NOSE, 'paint'),
    b(-W + 0.08, Y, NOSE - 0.08, W - 0.08, TOP, NOSE, 'paint'), b(-W + 0.08, TOP - 0.08, REAR, W - 0.08, TOP, NOSE - 0.08, 'inside'),
    // lashing rails down both sides inside, stripes outside
    ...[-1, 1].flatMap((s) => [
      d(s < 0 ? -W + 0.08 : W - 0.1, Y + 1.2, REAR + 0.1, s < 0 ? -W + 0.1 : W - 0.08, Y + 1.28, NOSE - 0.2, 'trim'),
      d(s < 0 ? -W - 0.01 : W, 1.5, REAR + 0.4, s < 0 ? -W : W + 0.01, 1.68, NOSE - 0.4, 'stripe'),
      b(s * 0.55 - 0.06, 0, 3.74, s * 0.55 + 0.06, Y - 0.24, 3.86, 'trim'),
    ]),
    b(-0.5, Y - 0.38, REAR + 0.1, 0.5, Y - 0.14, NOSE - 0.2, 'chassis'),
    ...wheels,
  ]);
}

const panel = () => make('cage-panel', 'Store cage panel', ['industrial'], { frame: '#4a5058', mesh: '#8a9094' }, [
  b(-0.5, 0, -0.03, -0.44, 2.9, 0.03, 'frame'), b(0.44, 0, -0.03, 0.5, 2.9, 0.03, 'frame'),
  b(-0.44, 0.05, -0.025, 0.44, 0.11, 0.025, 'frame'), b(-0.44, 2.84, -0.025, 0.44, 2.9, 0.025, 'frame'), b(-0.44, 1.42, -0.025, 0.44, 1.47, 0.025, 'frame'),
  ...[-0.22, 0, 0.22].flatMap((x) => [b(x - 0.008, 0.11, -0.008, x + 0.008, 1.42, 0.008, 'mesh'), b(x - 0.008, 1.47, -0.008, x + 0.008, 2.84, 0.008, 'mesh')]),
  ...[0.36, 0.62, 0.88, 1.14, 1.74, 2.0, 2.26, 2.52].map((y) => d(-0.44, y, -0.005, 0.44, y + 0.012, 0.005, 'mesh')),
]);

function gantry() {
  const [L, W, H] = [7.2, 3.9, 14.6]; // leg lines (z), legs along the line (x), the beams' underside
  return make('yard-gantry', 'Yard gantry', ['industrial'], {
    paint: '#46708f', dark: '#33536b', steel: '#5a6167', wheel: '#222427', cab: '#c9ccca', glass: '#3f5560', cable: '#26282a', load: '#7d5b34', 'load-dark': '#5f4527', warn: '#c49a3a',
  }, [
    ...[-1, 1].flatMap((s) => [
      b(-4.6, 0.75, s * L - 0.4, 4.6, 1.45, s * L + 0.4, 'dark'), // the sill beam on its wheels
      ...[-3.7, -2.3, 2.3, 3.7].map((x) => ({ type: 'cylinder', pos: [x, 0.35, s * L], radius: 0.55, height: 0.5, color: 'wheel', sides: 10, pitch: 90 })),
      ...[-1, 1].map((k) => b(k * W - 0.35, 1.45, s * L - 0.35, k * W + 0.35, H, s * L + 0.35, 'paint')),
      b(-W + 0.35, H - 1, s * L - 0.3, W - 0.35, H, s * L + 0.3, 'paint'),
      ...[-1, 1].map((k) => d(k * W - 0.36, 1.5, s * L - 0.36, k * W + 0.36, 2.5, s * L + 0.36, 'warn')),
    ]),
    // the two beams across, their walkway rails, the trolley on them
    ...[-1, 1].flatMap((k) => [
      b(k * 2.2 - 0.45, H, -8.6, k * 2.2 + 0.45, H + 1.5, 8.6, 'paint'),
      d(k * 2.6 - 0.03, H + 2.45, -8.5, k * 2.6 + 0.03, H + 2.51, 8.5, 'steel'),
      ...[-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4].map((z) => d(k * 2.6 - 0.03, H + 1.5, z - 0.03, k * 2.6 + 0.03, H + 2.45, z + 0.03, 'steel')),
    ]),
    ...[-8.2, 8.2].map((z) => b(-1.75, H + 0.3, z - 0.3, 1.75, H + 1.2, z + 0.3, 'dark')),
    b(-2.5, H + 1.5, -1.5, 2.5, H + 2.9, 1.5, 'steel'), d(-1.6, H + 2.9, -1, 1.6, H + 3.4, 1, 'dark'),
    // the cab under the beams, the ropes, the spreader and its load
    b(-2.5, H - 2.2, 2.6, -0.7, H, 4.4, 'cab'), d(-2.56, H - 1.7, 2.56, -0.64, H - 0.7, 4.2, 'glass'),
    ...[-1.3, 1.3].flatMap((x) => [-0.8, 0.8].map((z) => d(x - 0.03, 10.2, z - 0.03, x + 0.03, H + 1.5, z + 0.03, 'cable'))),
    b(-3.9, 9.9, -1.2, 3.9, 10.2, 1.2, 'warn'),
    b(-4, 7.1, -1.45, 4, 9.9, 1.45, 'load'),
    ...Array.from({ length: 13 }, (_, i) => -3.6 + i * 0.6).flatMap((x) => [-1, 1].map((s) => d(x - 0.12, 7.3, s > 0 ? 1.45 : -1.5, x + 0.12, 9.7, s > 0 ? 1.5 : -1.45, 'load-dark'))),
  ]);
}

const gate = (id, name, w) => {
  const h = w / 2, bars = Math.round((w - 0.12) / 0.11), step = (w - 0.12) / bars;
  return make(id, name, ['industrial'], { frame: '#4a5058', mesh: '#8a9094', edge: '#c9a63f' }, [
    d(-h, 0, -0.03, -h + 0.05, 2.38, 0.03, 'frame'), d(h - 0.05, 0, -0.03, h, 2.38, 0.03, 'frame'),
    d(-h + 0.05, 0.03, -0.025, h - 0.05, 0.13, 0.025, 'edge'), d(-h + 0.05, 1.2, -0.02, h - 0.05, 1.25, 0.02, 'frame'), d(-h + 0.05, 2.3, -0.025, h - 0.05, 2.38, 0.025, 'frame'),
    ...Array.from({ length: bars - 1 }, (_, i) => { const x = -h + 0.06 + step * (i + 1); return d(x - 0.008, 0.13, -0.008, x + 0.008, 2.3, 0.008, 'mesh'); }),
    ...[0.4, 0.67, 0.94, 1.5, 1.77, 2.04].map((y) => d(-h + 0.05, y, -0.006, h - 0.05, y + 0.012, 0.006, 'mesh')),
  ]);
};
const release = () => make('gate-release', 'Gate release', ['industrial', 'electrical'], { box: '#6d7a86', face: '#d8d3c2', button: '#3f9d5a', ring: '#2b2d30', conduit: '#8a9094' }, [
  b(-0.2, 0, 0, 0.2, 0.46, 0.13, 'box'), d(-0.16, 0.3, 0.13, 0.16, 0.42, 0.137, 'face'), d(-0.09, 0.06, 0.13, 0.09, 0.24, 0.145, 'ring'), d(-0.065, 0.085, 0.145, 0.065, 0.215, 0.18, 'button'),
  d(-0.02, 0.46, 0.02, 0.02, 1.6, 0.06, 'conduit'),
]);

await writePrefabs([trailer(), panel(), gantry(), gate('cage-gate', 'Cage gate', 1.8), gate('cage-gate-narrow', 'Cage gate, narrow', 1.4), release()], { by: 'scripts/blackwater-depot-kit.mjs', dryRun: process.argv.includes('--dry') });
