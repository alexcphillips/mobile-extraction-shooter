// The guard booth's prefab and the guard's jacket hung in it: `node scripts/guard-booth.mjs`
// writes content/prefabs/guard-booth.json and guard-jacket.json. The booth keeps its
// footprint and origin (floor under its middle, doorway on +x, service window on +z), since
// maps place it by them. The wall opposite the service window is solid, so the coat hooks
// never hang over glass; each hook rolls a jacket or nothing each raid (none to two).
import { writeFileSync } from 'node:fs';
import { paint } from './mapkit/lettering.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A box by its ends. */
const b = (x0, x1, y0, y1, z0, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
const d = (x0, x1, y0, y1, z0, z1, color, extra = {}) =>
  b(x0, x1, y0, y1, z0, z1, color, { collide: false, ...extra });
const cyl = (x, y, z, radius, height, color, extra = {}) => ({
  type: 'cylinder',
  pos: [x, y, z],
  radius,
  height,
  sides: 8,
  color,
  collide: false,
  ...extra,
});

const n = [];
const FLOOR = 0.12;
// ---------------------------------------------------------------- the shell
n.push(b(-0.9, 0.9, 0, FLOOR, -1.1, 1.1, 'frame'));
n.push(b(-0.9, 0.9, FLOOR, 2.75, -1.1, -1, 'body')); // the back, solid
n.push(b(-0.9, 0.9, FLOOR, 1, 1, 1.1, 'body'));
n.push(b(-0.9, 0.9, 2.1, 2.75, 1, 1.1, 'body'));
for (const s of [-1, 1]) {
  const [x0, x1] = s < 0 ? [-0.9, -0.7] : [0.7, 0.9];
  n.push(b(x0, x1, 1, 2.1, 1, 1.1, 'body'));
}
n.push({ type: 'glass', pos: [0, 1, 1.05], size: [1.4, 1.1], yaw: 0, color: 'glass' });
n.push(b(-0.9, -0.8, FLOOR, 1, -1, 1, 'body'));
n.push(b(-0.9, -0.8, 2.1, 2.75, -1, 1, 'body'));
n.push(b(-0.9, -0.8, 1, 2.1, -1, -0.6, 'body'));
n.push(b(-0.9, -0.8, 1, 2.1, 0.6, 1, 'body'));
n.push({ type: 'glass', pos: [-0.85, 1, 0], size: [1.2, 1.1], yaw: 90, color: 'glass' });
n.push(b(0.8, 0.9, FLOOR, 2.75, -1, -0.45, 'body'));
n.push(b(0.8, 0.9, FLOOR, 2.75, 0.45, 1, 'body'));
n.push(b(0.8, 0.9, 2.15, 2.75, -0.45, 0.45, 'body'));
// the roof: the slab, a deep fascia round it, a shallow cap
n.push(b(-1, 1, 2.75, 2.9, -1.2, 1.2, 'frame'));
n.push(d(-1.15, 1.15, 2.79, 2.93, -1.35, 1.35, 'trim'));
n.push(d(-1.1, 1.1, 2.93, 3.02, -1.3, 1.3, 'roof', { top: [1.1, 1.5] }));

// ---------------------------------------------------------------- outside
// a kick band and corner posts
const P = 0.02;
n.push(d(-0.82, 0.82, FLOOR, 0.4, 1.1, 1.1 + P, 'trim'));
n.push(d(-0.82, 0.82, FLOOR, 0.4, -1.1 - P, -1.1, 'trim'));
n.push(d(-0.9 - P, -0.9, FLOOR, 0.4, -1.02, 1.02, 'trim'));
for (const [z0, z1] of [
  [-1.02, -0.53],
  [0.53, 1.02],
])
  n.push(d(0.9, 0.9 + P, FLOOR, 0.4, z0, z1, 'trim'));
for (const sx of [-1, 1])
  for (const sz of [-1, 1]) {
    const [x0, x1] = sx < 0 ? [-0.93, -0.82] : [0.82, 0.93];
    const [z0, z1] = sz < 0 ? [-1.13, -1.02] : [1.02, 1.13];
    n.push(d(x0, x1, 0.02, 2.77, z0, z1, 'frame'));
  }
// the cladding's joints
for (const y of [0.62, 0.82]) {
  n.push(d(-0.82, 0.82, y, y + 0.015, 1.1, 1.108, 'joint'));
  n.push(d(-0.908, -0.9, y, y + 0.015, -1.02, 1.02, 'joint'));
}
for (let y = 0.62; y < 2.7; y += 0.2) n.push(d(-0.82, 0.82, y, y + 0.015, -1.108, -1.1, 'joint'));
n.push(d(-0.908, -0.9, 2.4, 2.415, -1.02, 1.02, 'joint'));
// the windows' frames, sills and mullions; the service window's ledge
for (const [x0, x1] of [
  [-0.76, -0.7],
  [0.7, 0.76],
  [0.17, 0.22],
])
  n.push(d(x0, x1, 1, 2.1, 1.1, 1.13, 'frame'));
n.push(d(-0.76, 0.76, 2.1, 2.16, 1.1, 1.13, 'frame'));
n.push(d(-0.8, 0.8, 0.93, 1, 1.1, 1.16, 'frame'));
n.push(d(-0.6, 0.12, 0.96, 1.0, 1.16, 1.34, 'steel'));
for (const x of [-0.5, 0]) n.push(d(x - 0.02, x + 0.02, 0.8, 0.96, 1.1, 1.26, 'steel'));
// the sliding pane's rail and pull
n.push(d(-0.7, 0.17, 1.0, 1.03, 1.0, 1.08, 'steel'));
n.push(d(0.1, 0.13, 1.4, 1.6, 1.06, 1.09, 'steel'));
for (const [z0, z1] of [
  [-0.66, -0.6],
  [0.6, 0.66],
  [-0.025, 0.025],
])
  n.push(d(-0.93, -0.9, 1, 2.1, z0, z1, 'frame'));
n.push(d(-0.93, -0.9, 2.1, 2.16, -0.66, 0.66, 'frame'));
n.push(d(-0.96, -0.9, 0.93, 1, -0.7, 0.7, 'frame'));
// SECURITY over the service window
n.push(d(-0.8, 0.8, 2.27, 2.63, 1.1, 1.13, 'trim'));
n.push(
  ...paint('SECURITY', {
    at: [0, 2.36, 1.13],
    out: [0, 1],
    cell: 0.036,
    color: 'sign',
    off: 0.005,
    depth: 0.01,
    fine: true,
  }),
);
// the doorway: its frame, the sliding door parked open on its rail, a step, a lamp
n.push(d(0.9, 0.94, FLOOR, 2.15, 0.45, 0.51, 'frame'));
n.push(d(0.9, 0.97, 2.19, 2.25, -1.06, 0.51, 'steel'));
n.push(d(0.92, 0.95, 0.14, 2.19, -1.06, -0.44, 'trim'));
n.push(d(0.95, 0.962, 1.2, 1.95, -0.94, -0.56, 'pane'));
n.push(d(0.95, 0.99, 1.0, 1.16, -0.52, -0.49, 'steel'));
n.push(d(0.9, 1.15, 0, 0.08, -0.45, 0.45, 'steel'));
n.push(d(0.9, 1.0, 2.4, 2.48, -0.12, 0.12, 'frame'));
n.push(d(0.91, 0.99, 2.37, 2.4, -0.1, 0.1, 'lamp'));
// an intercom by the door
n.push(d(0.9, 0.93, 1.3, 1.52, 0.6, 0.74, 'frame'));
n.push(d(0.93, 0.935, 1.43, 1.49, 0.63, 0.71, 'steel'));
n.push(d(0.93, 0.94, 1.34, 1.38, 0.65, 0.69, 'red'));
// the back: the air conditioner on its brackets, the fuse box and its conduit
n.push(d(-0.5, 0.2, 1.92, 2.36, -1.34, -1.1, 'white'));
for (const y of [2.0, 2.08, 2.16, 2.24])
  n.push(d(-0.42, -0.02, y, y + 0.03, -1.35, -1.34, 'frame'));
for (const x of [-0.42, 0.12]) n.push(d(x - 0.02, x + 0.02, 1.84, 1.92, -1.32, -1.1, 'steel'));
n.push(d(0.4, 0.7, 1.2, 1.62, -1.2, -1.1, 'steel'));
n.push(d(0.43, 0.67, 1.23, 1.59, -1.21, -1.2, 'counter'));
n.push(d(0.53, 0.57, 1.62, 2.75, -1.14, -1.1, 'steel'));
n.push(d(0.53, 0.57, 0.4, 1.2, -1.14, -1.1, 'steel'));
// two floodlights under the eave
for (const x of [-0.8, 0.8]) {
  n.push(d(x - 0.1, x + 0.1, 2.64, 2.75, 1.14, 1.26, 'frame'));
  n.push(d(x - 0.08, x + 0.08, 2.655, 2.735, 1.26, 1.27, 'lamp'));
}

// ---------------------------------------------------------------- inside
n.push(d(-0.8, 0.8, FLOOR, FLOOR + 0.008, -1, 1, 'lino'));
n.push(d(0.35, 0.78, FLOOR + 0.008, FLOOR + 0.02, -0.35, 0.35, 'frame')); // the mat
// the counter under the service window: a cabinet, a drawer unit, knee room between
n.push(b(-0.8, 0.8, 0.81, 0.86, 0.5, 1, 'wood'));
n.push(b(-0.8, -0.15, FLOOR, 0.81, 0.6, 1, 'counter'));
n.push(b(0.4, 0.8, FLOOR, 0.81, 0.6, 1, 'counter'));
for (const [x0, x1] of [
  [-0.78, -0.49],
  [-0.46, -0.17],
])
  n.push(d(x0, x1, 0.18, 0.78, 0.588, 0.6, 'cabinet'));
for (const x of [-0.52, -0.43]) n.push(d(x - 0.01, x + 0.01, 0.6, 0.72, 0.575, 0.588, 'steel'));
for (const y of [0.18, 0.39, 0.6]) {
  n.push(d(0.42, 0.78, y, y + 0.18, 0.588, 0.6, 'cabinet'));
  n.push(d(0.54, 0.66, y + 0.11, y + 0.13, 0.575, 0.588, 'steel'));
}
// on it: two CCTV monitors to the guard's hands, the keyboard, the phone, the log, a mug
for (const [k, x] of [-0.52, -0.12].entries()) {
  n.push(d(x - 0.09, x + 0.09, 0.86, 0.875, 0.82, 0.94, 'frame'));
  n.push(d(x - 0.02, x + 0.02, 0.875, 0.95, 0.88, 0.91, 'frame'));
  n.push(d(x - 0.18, x + 0.18, 0.93, 1.17, 0.86, 0.885, 'frame'));
  if (k === 0) {
    n.push(d(x - 0.16, x + 0.16, 0.95, 1.15, 0.852, 0.86, 'screen'));
  } else {
    // the cameras, four to the screen
    for (const [i, c] of ['cam1', 'cam2', 'cam2', 'cam1'].entries()) {
      const x0 = x - 0.16 + (i % 2) * 0.165;
      const y0 = 0.95 + (i > 1 ? 0.105 : 0);
      n.push(d(x0, x0 + 0.155, y0, y0 + 0.095, 0.852, 0.86, c));
    }
  }
}
n.push(d(-0.5, -0.16, 0.86, 0.875, 0.6, 0.72, 'frame'));
n.push(d(0.14, 0.4, 0.86, 0.872, 0.58, 0.92, 'paper', { yaw: 8 }));
n.push(d(0.16, 0.28, 0.872, 0.88, 0.6, 0.9, 'page', { yaw: 8 }));
n.push(d(0.48, 0.68, 0.86, 0.91, 0.78, 0.96, 'frame'));
n.push(d(0.5, 0.55, 0.91, 0.94, 0.79, 0.95, 'joint'));
n.push(cyl(0.6, 0.86, 0.6, 0.04, 0.1, 'red'));
// the stool
n.push(cyl(0.12, 0.128, 0.22, 0.2, 0.04, 'frame'));
n.push(cyl(0.12, 0.168, 0.22, 0.03, 0.4, 'steel'));
n.push(cyl(0.12, 0.568, 0.22, 0.19, 0.08, 'cushion'));
// under the side window: the heater, a ledge over it with the radio in its charger
n.push(d(-0.8, -0.71, 0.24, 0.72, -0.6, 0.2, 'white'));
for (let z = -0.54; z < 0.2; z += 0.1) n.push(d(-0.71, -0.7, 0.29, 0.67, z, z + 0.04, 'joint'));
n.push(d(-0.8, -0.62, 0.95, 0.985, -0.7, 0.45, 'wood'));
n.push(d(-0.76, -0.68, 0.985, 1.02, -0.55, -0.4, 'frame'));
n.push(d(-0.74, -0.7, 1.02, 1.16, -0.5, -0.45, 'frame'));
n.push(d(-0.73, -0.72, 1.16, 1.26, -0.5, -0.49, 'frame'));
n.push(d(-0.75, -0.65, 0.985, 1.13, -0.1, 0.02, 'steel'));
// the back wall: the coat rail and its two hooks, the key cabinet, a notice, the extinguisher
n.push(d(-0.72, 0.28, 1.74, 1.84, -1, -0.975, 'wood'));
const HOOKS = [-0.52, 0.06];
for (const x of HOOKS) {
  n.push(d(x - 0.015, x + 0.015, 1.765, 1.795, -0.975, -0.91, 'steel'));
  n.push(d(x - 0.015, x + 0.015, 1.795, 1.83, -0.925, -0.91, 'steel'));
}
n.push(d(0.36, 0.68, 1.55, 1.95, -1, -0.92, 'steel'));
n.push(d(0.38, 0.66, 1.57, 1.93, -0.92, -0.91, 'counter'));
n.push(d(0.63, 0.645, 1.72, 1.8, -0.91, -0.9, 'frame'));
n.push(d(0.4, 0.62, 1.15, 1.46, -1, -0.99, 'page'));
n.push(d(0.43, 0.59, 1.39, 1.42, -0.99, -0.986, 'trim'));
for (const y of [1.2, 1.26, 1.32]) n.push(d(0.43, 0.57, y, y + 0.012, -0.99, -0.986, 'joint'));
n.push(cyl(0.64, 0.4, -0.91, 0.07, 0.4, 'red'));
n.push(cyl(0.64, 0.8, -0.91, 0.03, 0.06, 'frame'));
n.push(cyl(-0.64, 0.128, -0.82, 0.13, 0.32, 'cabinet'));
// the first-aid box by the door, the light
n.push(d(0.72, 0.8, 1.4, 1.66, 0.6, 0.86, 'white'));
n.push(d(0.712, 0.72, 1.5, 1.56, 0.67, 0.79, 'red'));
n.push(d(0.711, 0.72, 1.47, 1.5, 0.71, 0.75, 'red'));
n.push(d(0.711, 0.72, 1.56, 1.59, 0.71, 0.75, 'red'));
n.push(d(-0.5, 0.5, 2.7, 2.75, -0.1, 0.1, 'lamp'));
// the jackets: each hook holds one or nothing each raid
for (const x of HOOKS)
  n.push({
    type: 'prefab',
    prefab: 'guard-jacket',
    pos: [x, 1.8, -0.97],
    oneOf: { prefabs: { 'guard-jacket': 1 }, empty: 1 },
  });

const booth = {
  formatVersion: 3,
  id: 'guard-booth',
  name: 'Guard booth',
  tags: ['industrial', 'structure', 'military'],
  colors: {
    body: '#d9d4c7',
    trim: '#3d5a73',
    roof: '#4a4f54',
    glass: '#9fc8d0',
    counter: '#8a8f93',
    screen: '#3f8fa6',
    sign: '#f2f2f2',
    lamp: '#f2ecd0',
    frame: '#34393e',
    steel: '#6d7478',
    joint: '#b9b4a6',
    lino: '#56595a',
    wood: '#7a5f43',
    cabinet: '#9ba0a3',
    white: '#e4e2db',
    pane: '#6f8d97',
    paper: '#2f3f52',
    page: '#ece8dc',
    red: '#9c3428',
    cushion: '#2b2d30',
    cam1: '#54646a',
    cam2: '#6c7c74',
  },
  nodes: n,
};

// ---------------------------------------------------------------- the jacket
// Hangs from the origin, its back against z 0: a navy guard's coat, its collar up, the
// sleeves down either side, a reflective band round the chest and cuffs.
const j = [];
j.push(d(-0.07, 0.07, -0.06, 0.02, 0.02, 0.12, 'navy-dark', { top: [0.1, 0.05] }));
j.push(d(-0.18, 0.18, -0.16, -0.05, 0.01, 0.13, 'navy', { top: [0.14, 0.08] }));
// (solid to be aimed at: a rolled container's solids aren't kept)
j.push(b(-0.17, 0.17, -0.72, -0.16, 0.01, 0.13, 'navy', { top: [0.35, 0.11] }));
j.push(d(-0.008, 0.008, -0.71, -0.1, 0.12, 0.138, 'navy-dark'));
j.push(d(-0.177, 0.177, -0.4, -0.345, 0.004, 0.139, 'band'));
for (const s of [-1, 1]) {
  const at = (a, w) => (s < 0 ? [-a - w, -a] : [a, a + w]);
  j.push(
    d(...at(0.165, 0.09), -0.66, -0.1, 0.03, 0.13, 'navy-dark', {
      lean: [-s * 0.04, 0],
      top: [0.07, 0.07],
    }),
  );
  j.push(d(...at(0.161, 0.098), -0.58, -0.54, 0.025, 0.136, 'band'));
  j.push(d(...at(0.04, 0.1), -0.62, -0.52, 0.12, 0.137, 'navy-dark'));
}
j.push(d(0.04, 0.12, -0.28, -0.22, 0.12, 0.138, 'band'));
const jacket = {
  formatVersion: 3,
  id: 'guard-jacket',
  name: 'Guard jacket',
  tags: ['office', 'military'],
  colors: { navy: '#2f3d54', 'navy-dark': '#263246', band: '#c3c8c2' },
  nodes: [{ type: 'group', pos: [0, 0, 0], loot: { container: 'guard-jacket' }, nodes: j }],
};

for (const p of [booth, jacket])
  writeFileSync(
    new URL(`../content/prefabs/${p.id}.json`, import.meta.url),
    JSON.stringify(p, null, 2) + '\n',
  );
