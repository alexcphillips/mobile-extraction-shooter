// Harbor container depot's own pieces (HB-2): what its plan (harbor-depot-plan.mjs) needs that no
// other kit has. No loot in either.
//
//   node scripts/harbor-depot-kit.mjs [--dry]
//
// - dock-trailer: a box trailer backed up to a dock with its rear open, to walk into. Origin the
//   ground under its middle, long along z, its open rear on −z (as box-trailer's); its floor is
//   1.08 m up, a dock's height over the paving, and a lip runs 0.25 m past the body to the wall.
// - cage-panel: 1 m of a store's mesh wall, 2.9 m tall, long along x, origin the floor under its
//   middle; copies butt every meter. Its uprights collide 0.25 m apart, so you see and shoot through.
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

await writePrefabs([trailer(), panel()], { by: 'scripts/harbor-depot-kit.mjs', dryRun: process.argv.includes('--dry') });
