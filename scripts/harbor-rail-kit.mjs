// Harbor rail depot's own pieces (HB-2): what its plan (harbor-rail-plan.mjs) needs that no other
// kit has. No loot in them.
//
//   node scripts/harbor-rail-kit.mjs [--dry]
//
// - wheel-set: an engine's axle with its two wheels, standing on the rails. Origin the rail top
//   under its middle, the axle along z, the rails along x (0.72 m either side).
// - signal-lever-frame: the signal box's row of switch levers in their iron frame, worked from +z.
//   Origin the floor under its middle, long along x.
// - sleeper-stack: timber sleepers in crossed layers, 4.4 x 2.6 m, 2 m tall. Long along x.
// - track-panel-stack: made-up lengths of track stacked four high, 6 x 2.6 m. Long along x.
// - wagon-body, wagon-body-open: an old boxcar's body set down on sleepers as a store, 13.2 m along
//   x; the open one has its doors slid back both sides, to walk through.
// - coaling-tower: the yard's landmark, a concrete bin on four legs astride the tracks, with the
//   conveyor that fills it rising from -z. Origin the ground under its middle, tracks along x.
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
const dr = (...a) => bx(...a, { collide: false });
const prefabOf = (id, name, tags, colors, nodes) => ({ formatVersion: 3, id, name, tags, colors, nodes });

const sleeperStack = prefabOf('sleeper-stack', 'Stacked sleepers', ['industrial', 'rail'], { core: '#3d3228', tie: '#54463a', 'tie-worn': '#625243' }, [
  bx(-2.1, 0, -1.2, 2.1, 1.96, 1.2, 'core'),
  // crossed layers: ends show on two sides, lengths on the other two
  ...Array.from({ length: 7 }, (_, k) => k).flatMap((k) => {
    const y = k * 0.28, c = k % 3 ? 'tie' : 'tie-worn';
    return k % 2
      ? [-1, 1].map((s) => dr(-2.2, y + 0.02, s > 0 ? 1.2 : -1.27, 2.2, y + 0.26, s > 0 ? 1.27 : -1.2, c))
      : [-1, 1].flatMap((s) => Array.from({ length: 8 }, (_, i) => dr(-2.05 + i * 0.53, y + 0.02, s > 0 ? 1.2 : -1.3, -2.05 + i * 0.53 + 0.36, y + 0.26, s > 0 ? 1.3 : -1.2, c)));
  }),
  ...[-1.35, -0.45, 0.45, 1.35].map((x, i) => dr(x - 0.4, 1.96, -1.25, x + 0.4, 2.02 + (i % 2) * 0.03, 1.25, 'tie-worn')),
]);

const panelStack = prefabOf('track-panel-stack', 'Stacked track panels', ['industrial', 'rail'], { core: '#2f2b28', tie: '#54463a', rail: '#7a5a48' }, [
  bx(-2.9, 0, -1.2, 2.9, 1.76, 1.2, 'core'),
  ...[0, 1, 2, 3].flatMap((k) => [
    ...[-1, 1].flatMap((s) => Array.from({ length: 8 }, (_, i) => dr(-2.85 + i * 0.78, k * 0.44 + 0.04, s > 0 ? 1.2 : -1.32, -2.85 + i * 0.78 + 0.24, k * 0.44 + 0.22, s > 0 ? 1.32 : -1.2, 'tie'))),
    ...[-1, 1].map((s) => dr(-3, k * 0.44 + 0.26, s > 0 ? 1.2 : -1.24, 3, k * 0.44 + 0.42, s > 0 ? 1.24 : -1.2, 'rail')),
  ]),
  // the ends: each layer's last tie, and the rails' own ends over it
  ...[0, 1, 2, 3].flatMap((k) => [-1, 1].flatMap((s) => [
    dr(s > 0 ? 2.9 : -2.96, k * 0.44 + 0.04, -1.2, s > 0 ? 2.96 : -2.9, k * 0.44 + 0.22, 1.2, 'tie'),
    ...[-0.72, 0.72].map((z) => dr(s > 0 ? 2.9 : -3, k * 0.44 + 0.26, z - 0.05, s > 0 ? 3 : -2.9, k * 0.44 + 0.42, z + 0.05, 'rail')),
  ])),
  ...[-0.72, 0.72].map((z) => dr(-3, 1.76, z - 0.05, 3, 1.88, z + 0.05, 'rail')),
]);

const wagonBody = (open) => {
  const [L, W, F, H] = [6.6, 1.7, 0.3, 3.1], D = 1.4;
  const wall = (s, a, b) => bx(a, F, s > 0 ? W - 0.1 : -W, b, H, s > 0 ? W : -W + 0.1, 'paint');
  return prefabOf(open ? 'wagon-body-open' : 'wagon-body', open ? 'Old wagon body (open)' : 'Old wagon body', ['industrial', 'rail'], { paint: '#7c5a45', dark: '#5e4334', roof: '#6b6d6a', floor: '#6d5a43', tie: '#4f4033', steel: '#4a4642' }, [
    ...[-5.6, -2, 2, 5.6].map((x) => bx(x - 0.15, 0, -1.6, x + 0.15, 0.2, 1.6, 'tie')),
    bx(-L, 0.2, -W, L, F, W, 'floor'),
    ...[-1, 1].map((s) => bx(s > 0 ? L - 0.1 : -L, F, -W + 0.1, s > 0 ? L : -L + 0.1, H, W - 0.1, 'paint')),
    ...[-1, 1].flatMap((s) => (open ? [wall(s, -L, -D), wall(s, D, L)] : [wall(s, -L, L)])),
    { ...bx(-L - 0.05, H, -W - 0.08, L + 0.05, H + 0.14, W + 0.08, 'roof') },
    ...[-1, 1].flatMap((s) => {
      const z = (p) => (s > 0 ? [W, W + p] : [-W - p, -W]);
      const out = (a, b, y0, y1, p, c) => dr(a, y0, z(p)[0], b, y1, z(p)[1], c);
      const door = open ? [1.45, 4.25] : [-D, D];
      return [
        ...[-6.3, -5.2, -3.9, -2.7].flatMap((x) => [out(x - 0.05, x + 0.05, F, H - 0.15, 0.04, 'dark'), ...(open && x > -5 ? [] : [out(-x - 0.05, -x + 0.05, F, H - 0.15, 0.04, 'dark')])]),
        out(door[0], door[1], F + 0.05, H - 0.15, 0.09, 'dark'), out(-1.5, 4.4, H - 0.13, H - 0.04, 0.12, 'steel'),
      ];
    }),
  ]);
};

function coalingTower() {
  const legs = [-1, 1].flatMap((i) => [-1, 1].map((k) => bx(i < 0 ? -3.4 : 2, 0, k < 0 ? -7.5 : 6.1, i < 0 ? -2 : 3.4, 8.4, k < 0 ? -6.1 : 7.5, 'concrete')));
  // the conveyor's gallery, a tilted box from the bunkers up to the head
  const [y0, z0, y1, z1] = [2.9, -14.5, 17, -1.2];
  const long = Math.hypot(y1 - y0, z1 - z0), pitch = (-Math.atan2(y1 - y0, z1 - z0) * 180) / Math.PI;
  const r = (v) => Math.round(v * 1000) / 1000;
  const tilt = (w, h, up, color, extra = {}) => {
    const a = Math.atan2(y1 - y0, z1 - z0);
    return { type: 'box', pos: [4.6, r((y0 + y1) / 2 - h / 2 + up * Math.cos(a)), r((z0 + z1) / 2 - up * Math.sin(a))], size: [w, h, r(long)], pitch: r(pitch), color, ...extra };
  };
  return prefabOf('coaling-tower', 'Coaling tower', ['industrial', 'rail', 'structure'], {
    concrete: '#a39d8f', dark: '#878173', stain: '#6f6a5f', steel: '#565c5f', sheet: '#7e6a55', glass: '#53666c', roof: '#5d6265',
  }, [
    ...legs, ...legs.map((l) => ({ ...l, pos: [l.pos[0], 0, l.pos[2]], size: [l.size[0] + 0.3, 0.5, l.size[2] + 0.3], color: 'dark', collide: false })),
    ...[-1, 1].map((i) => bx(i < 0 ? -3.4 : 2, 8.4, -7.5, i < 0 ? -2 : 3.4, 9.6, 7.5, 'dark')), // the beams along z
    bx(-2, 8.6, -7.3, 2, 9.6, -6.2, 'dark'), bx(-2, 8.6, 6.2, 2, 9.6, 7.3, 'dark'),
    bx(-3.4, 9.6, -5.4, 3.4, 17.4, 5.4, 'concrete'),
    ...[-5.4, -1.8, 1.8, 5.4].flatMap((z) => [-1, 1].map((i) => dr(i < 0 ? -3.6 : 3.4, 9.6, z - (z > 5 ? 0.5 : z < -5 ? 0 : 0.25), i < 0 ? -3.4 : 3.6, 17.4, z + (z < -5 ? 0.5 : z > 5 ? 0 : 0.25), 'dark'))),
    ...[-3.6, 0, 3.6].map((z) => dr(3.4, 9.7, z - 0.9, 3.44, 12.2, z + 0.9, 'stain')), ...[-3.6, 0, 3.6].map((z) => dr(-3.44, 9.7, z - 0.9, -3.4, 12.2, z + 0.9, 'stain')),
    bx(-1.9, 8, -5, 1.9, 9.6, 5, 'steel'), // the hoppers' underside
    ...[-3.4, 0, 3.4].map((z) => dr(-0.45, 6.4, z - 0.45, 0.45, 8, z + 0.45, 'steel')), // a chute over each track
    bx(-3.6, 17.4, -5.6, 3.6, 17.75, 5.6, 'dark'),
    bx(-2.3, 17.75, -3.4, 2.3, 20.9, 3.4, 'sheet'), bx(-2.6, 20.9, -3.7, 2.6, 21.2, 3.7, 'roof'),
    ...[-1, 1].flatMap((i) => [-2, 0, 2].map((z) => dr(i < 0 ? -2.34 : 2.3, 18.7, z - 0.6, i < 0 ? -2.3 : 2.34, 19.9, z + 0.6, 'glass'))),
    // the head house on the side, where the conveyor arrives
    bx(3.6, 14.6, -2.6, 5.8, 18.8, 0.6, 'sheet'), bx(3.61, 18.8, -2.9, 6.1, 19.05, 0.9, 'roof'),
    tilt(1.6, 1.7, 0, 'sheet'), tilt(1.9, 0.12, 0.95, 'roof', { collide: false }),
    bx(3.9, 0, -14.9, 5.3, 2.4, -14.2, 'steel'), ...[3.95, 5.05].map((x) => bx(x, 0, -9.6, x + 0.2, 6.9, -9.4, 'steel')), // the foot, and the trestle it rests on
    // caged ladder up a leg
    ...[-0.25, 0.25].map((x) => dr(-2.7 + x - 0.03, 0.3, 7.5, -2.7 + x + 0.03, 9.6, 7.56, 'steel')), ...Array.from({ length: 22 }, (_, i) => dr(-2.95, 0.6 + i * 0.41, 7.5, -2.45, 0.64 + i * 0.41, 7.55, 'steel')),
  ]);
}
await writePrefabs([wheelSet, leverFrame, sleeperStack, panelStack, wagonBody(false), wagonBody(true), coalingTower()], { by: 'scripts/harbor-rail-kit.mjs', dryRun: process.argv.includes('--dry') });
