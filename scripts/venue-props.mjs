// Venue and shop pieces older than Downtown that it reuses, redrawn so each reads as what it is (the
// user's notes, 2027-01-02: "crude prefab, what is this?"), written into content/prefabs over them:
//   fun and sport   photo-booth, disco-ball, dartboard, arcade-cabinet, dumbbell-rack, weight-bench, treadmill
//   food            pizza-oven, espresso-bar
//   shops, offices  fitting-rooms, tech-wall-display, tech-display-table, digital-billboard, lounge-table, tree-planter,
//                   and four painting-gilt-* canvases (new)
//   others          cell-bench, medical-cart, and a city street-mailbox (new)
// Each keeps the footprint its older version had, so nothing placed moves. Origin on the floor under the
// middle (the disco ball's at the ceiling), front on +z.
//
//   node scripts/venue-props.mjs [--dry-run]
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A solid box by its ends; `d` the same, drawn only. */
const b = (x0, x1, y0, y1, z0, z1, color, more = {}) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...more });
const d = (x0, x1, y0, y1, z0, z1, color, more = {}) => b(x0, x1, y0, y1, z0, z1, color, { collide: false, ...more });
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y), r3(z)], radius, height: r3(height), sides: 10, color, collide: false, ...more });
/** Cylinders lying along x and along z, their middle at (x, yc, z). */
const lieX = (x, yc, z, radius, length, color, more) => cyl(x, yc - length / 2, z, radius, length, color, { roll: 90, ...more });
const lieZ = (x, yc, z, radius, length, color, more) => cyl(x, yc - length / 2, z, radius, length, color, { pitch: 90, ...more });
const prefabs = [];
const add = (id, name, tags, colors, nodes, more = {}) => prefabs.push({ formatVersion: 3, id, name, tags, front: 0, ...more, colors, nodes });

// ---------------------------------------------------------------- fun and sport
// The camera's cabinet on the left, a stool behind a half-drawn curtain on the right.
{
  const n = [b(-1.1, -0.1, 0.06, 2.2, -0.6, 0.6, 'body'), b(-0.1, 1.1, 0.06, 2.2, -0.6, -0.54, 'body'), b(1.03, 1.1, 0.06, 2.2, -0.54, 0.6, 'body'), b(-0.1, 1.03, 2.06, 2.2, -0.54, 0.6, 'body'), b(-1.08, 1.08, 0, 0.06, -0.58, 0.58, 'dark')];
  n.push(d(-1.12, 1.12, 1.94, 2.17, 0.6, 0.66, 'trim'), d(-1.06, 1.06, 1.975, 2.135, 0.66, 0.675, 'lit')); // the lit sign, no words
  n.push(d(-0.96, -0.5, 0.95, 1.8, 0.6, 0.615, 'trim'));
  for (const [i, y] of [0.99, 1.19, 1.39, 1.59].entries()) n.push(d(-0.92, -0.54, y, y + 0.17, 0.615, 0.622, i % 2 ? 'photo' : 'photo-b'), d(-0.79, -0.67, y, y + 0.08, 0.622, 0.628, 'skin'), d(-0.765, -0.695, y + 0.08, y + 0.145, 0.622, 0.628, 'skin'));
  n.push(d(-0.4, -0.2, 1.1, 1.45, 0.6, 0.625, 'dark'), d(-0.33, -0.27, 1.34, 1.35, 0.625, 0.63, 'trim'), d(-0.37, -0.23, 1.15, 1.25, 0.625, 0.632, 'lit'));
  n.push(d(-0.42, -0.18, 0.5, 0.86, 0.6, 0.625, 'trim'), d(-0.38, -0.22, 0.54, 0.82, 0.625, 0.63, 'dark'));
  n.push(d(-0.1, 1.03, 2, 2.03, 0.52, 0.55, 'trim'));
  for (let i = 0; i < 6; i++) n.push(d(0.42 + i * 0.1, 0.52 + i * 0.1, 0.62, 2, 0.5 + (i % 2) * 0.03, 0.54 + (i % 2) * 0.03, i % 2 ? 'curtain' : 'fold'));
  n.push(d(-0.1, 1.03, 0.9, 2.02, -0.54, -0.53, 'fold'), cyl(0.5, 0.06, -0.2, 0.2, 0.03, 'dark'), cyl(0.5, 0.09, -0.2, 0.035, 0.4, 'trim', { sides: 6 }), cyl(0.5, 0.49, -0.2, 0.19, 0.07, 'dark', { collide: true }));
  n.push(d(-0.1, -0.09, 1.05, 1.5, -0.35, 0.1, 'dark'), d(-0.09, -0.08, 1.15, 1.4, -0.27, 0.02, 'lit'));
  add('photo-booth', 'Photo booth', ['street', 'leisure'], { body: '#3f5862', dark: '#23292d', trim: '#b9b4a6', lit: '#f3e6c2', curtain: '#8a3a3f', fold: '#6e2d33', photo: '#8fa3a8', 'photo-b': '#b8a58a', skin: '#5b4a42' }, n);
}

// Six bands of mirror tiles round a ball half a meter across, on a short rod from its motor.
{
  const R = 0.27, mid = -0.66, n = [d(-0.09, 0.09, -0.07, 0, -0.09, 0.09, 'cord'), cyl(0, -0.4, 0, 0.012, 0.34, 'cord', { sides: 6 }), cyl(0, mid + R - 0.02, 0, 0.05, 0.03, 'cord', { sides: 8 })];
  for (let i = 0; i < 6; i++) {
    const [p, q] = [i, i + 1].map((k) => ((k * 30 - 90) * Math.PI) / 180), y0 = mid + R * Math.sin(p), y1 = mid + R * Math.sin(q);
    n.push(cyl(0, y0, 0, r3(Math.max(0.03, R * Math.cos(p))), y1 - y0, ['mirror', 'mirror-b', 'mirror-c'][i % 3], { radiusTop: r3(Math.max(0.03, R * Math.cos(q))), sides: 14 }));
  }
  for (const [a, y, c] of [[20, 0.05, 'glint'], [75, -0.1, 'glint-b'], [130, 0.08, 'glint'], [190, -0.06, 'glint-b'], [245, 0.1, 'glint'], [310, -0.11, 'glint-b'], [345, 0.13, 'glint']]) {
    const s = (a * Math.PI) / 180, r = Math.sqrt(R * R - y * y) - 0.008;
    n.push({ type: 'box', pos: [r3(Math.sin(s) * r), r3(mid + y - 0.03), r3(Math.cos(s) * r)], size: [0.07, 0.06, 0.02], yaw: a, color: c, collide: false });
  }
  add('disco-ball', 'Disco ball', ['leisure'], { mirror: '#cfd6da', 'mirror-b': '#aab4ba', 'mirror-c': '#e4e8ea', glint: '#f6fbff', 'glint-b': '#8fb8c8', cord: '#2a2c30' }, n, { front: undefined });
}

// A bristle board in its surround: numbers' ring, doubles, trebles and the bull.
{
  const y = 1.73, n = [d(-0.4, 0.4, 1.33, 2.13, 0, 0.03, 'cabinet'), d(-0.37, 0.37, 1.36, 2.1, 0.03, 0.036, 'felt')];
  const disc = (r, z, color, sides = 20) => n.push(lieZ(0, y, z, r, 0.03, color, { sides }));
  disc(0.27, 0.05, 'ring'); disc(0.212, 0.053, 'red'); disc(0.2, 0.056, 'board');
  for (let i = 0; i < 5; i++) n.push({ ...d(-0.016, 0.016, y - 0.196, y + 0.196, 0.071, 0.073, 'cream'), roll: 9 + i * 36 });
  disc(0.118, 0.0602, 'green'); disc(0.106, 0.0622, 'board');
  for (let i = 0; i < 5; i++) n.push({ ...d(-0.01, 0.01, y - 0.1, y + 0.1, 0.077, 0.079, 'cream'), roll: 9 + i * 36 });
  disc(0.03, 0.068, 'green', 10); disc(0.014, 0.07, 'red', 8);
  for (const s of [-1, 1]) n.push(d(s * 0.385 - 0.015, s * 0.385 + 0.015, 1.33, 2.13, 0.03, 0.05, 'wood'), d(-0.37, 0.37, y + s * 0.385 - 0.015, y + s * 0.385 + 0.015, 0.03, 0.05, 'wood'));
  add('dartboard', 'Dartboard', ['leisure'], { cabinet: '#3a2a20', felt: '#2f3b34', wood: '#6a4a34', ring: '#16171a', board: '#24262a', cream: '#d9cfb2', red: '#a8332c', green: '#3c6b4a' }, n);
}

// Upright cabinet: side panels that step in under the screen, a lit marquee, a stick and buttons.
{
  const n = [b(-0.36, 0.36, 0.08, 1.85, -0.36, 0.2, 'body'), d(-0.34, 0.34, 0, 0.08, -0.34, 0.16, 'panel'), b(-0.36, 0.36, 0.78, 0.96, 0.2, 0.42, 'body')];
  for (const s of [-1, 1]) n.push(d(s * 0.385 - 0.015, s * 0.385 + 0.015, 0.02, 1.87, -0.37, 0.25, 'accent'), d(s * 0.385 - 0.015, s * 0.385 + 0.015, 0.74, 1, 0.25, 0.45, 'accent'), d(s * 0.385 - 0.015, s * 0.385 + 0.015, 1.62, 1.87, 0.25, 0.33, 'accent'));
  n.push(b(-0.36, 0.36, 1.64, 1.85, 0.2, 0.32, 'body'), d(-0.33, 0.33, 1.67, 1.82, 0.32, 0.328, 'lit'), d(-0.33, 0.33, 1.02, 1.6, 0.2, 0.212, 'panel'), d(-0.27, 0.27, 1.08, 1.53, 0.212, 0.22, 'screen'));
  n.push(d(-0.2, -0.08, 1.4, 1.46, 0.22, 0.224, 'lit'), d(0.06, 0.12, 1.28, 1.34, 0.22, 0.224, 'accent'), d(-0.04, 0.04, 1.13, 1.17, 0.22, 0.224, 'lit')); // the game
  n.push(d(-0.33, 0.33, 0.96, 0.972, 0.22, 0.41, 'panel'), cyl(-0.18, 0.97, 0.31, 0.012, 0.08, 'lit', { sides: 6 }), cyl(-0.18, 1.04, 0.31, 0.028, 0.045, 'accent', { sides: 8 }));
  for (const [x, z] of [[0.04, 0.34], [0.13, 0.31], [0.22, 0.31]]) n.push(cyl(x, 0.972, z, 0.025, 0.014, 'accent', { sides: 8 }));
  n.push(d(-0.17, 0.17, 0.26, 0.6, 0.2, 0.212, 'panel'), d(-0.09, -0.05, 0.47, 0.53, 0.212, 0.22, 'lit'), d(0.05, 0.09, 0.47, 0.53, 0.212, 0.22, 'lit'));
  add('arcade-cabinet', 'Arcade cabinet', ['leisure'], { body: '#25232e', accent: '#a8447f', screen: '#3f9c96', panel: '#3b3f46', lit: '#e9d9a6' }, n);
}

// Two sloping shelves of hex dumbbells, heavy ones below.
{
  const n = [b(-1.2, 1.2, 0, 0.08, -0.25, 0.2, 'frame', { collide: false }), b(-1.17, 1.17, 0.3, 0.36, -0.2, 0.25, 'frame'), b(-1.17, 1.17, 0.76, 0.82, -0.25, 0.16, 'frame')];
  for (const s of [-1, 1]) n.push(b(s * 1.17 - 0.03, s * 1.17 + 0.03, 0.08, 1, -0.25, -0.15, 'frame'), d(s * 1.17 - 0.03, s * 1.17 + 0.03, 0.08, 0.3, 0.12, 0.2, 'frame'));
  const bell = (x, y, z, r, l) => n.push(lieZ(x, y + r, z, 0.018, 0.34, 'grip', { sides: 6 }), lieZ(x, y + r, z - 0.14, r, l, 'weight', { sides: 6 }), lieZ(x, y + r, z + 0.14, r, l, 'weight', { sides: 6 }));
  for (let i = 0; i < 7; i++) bell(-0.96 + i * 0.32, 0.36, 0.02, 0.115 - i * 0.004, 0.12);
  for (let i = 0; i < 9; i++) bell(-1 + i * 0.25, 0.82, -0.04, 0.082 - i * 0.003, 0.09);
  add('dumbbell-rack', 'Dumbbell rack', ['leisure'], { frame: '#3b4046', weight: '#26282c', grip: '#a0a6aa' }, n);
}

// A padded bench on a steel spine under a loaded bar.
{
  const n = [b(-0.16, 0.16, 0.36, 0.45, -0.62, 0.65, 'pad', { bulge: [0, 0, 0, 0.015, 0, 0] }), d(-0.03, 0.03, 0.26, 0.36, -0.6, 0.58, 'frame'), b(-0.25, 0.25, 0, 0.06, 0.48, 0.56, 'frame', { collide: false }), d(-0.03, 0.03, 0.06, 0.3, 0.49, 0.55, 'frame'), d(-0.14, 0.14, 0.452, 0.462, -0.02, 0, 'seam')];
  n.push(d(-0.55, 0.55, 0, 0.06, -0.63, -0.57, 'frame'));
  for (const s of [-1, 1]) n.push(b(s * 0.55 - 0.03, s * 0.55 + 0.03, 0, 1.06, -0.63, -0.57, 'frame'), d(s * 0.55 - 0.03, s * 0.55 + 0.03, 0.96, 1.16, -0.57, -0.53, 'frame'), d(s * 0.55 - 0.03, s * 0.55 + 0.03, 0, 0.05, -0.8, -0.3, 'frame'));
  n.push(lieX(0, 1.1, -0.6, 0.015, 1.9, 'bar', { sides: 8 }));
  for (const s of [-1, 1]) n.push(lieX(s * 0.76, 1.1, -0.6, 0.225, 0.045, 'plate', { sides: 16 }), lieX(s * 0.765, 1.1, -0.6, 0.12, 0.05, 'bar', { sides: 12 }), lieX(s * 0.815, 1.1, -0.6, 0.17, 0.04, 'plate', { sides: 16 }), lieX(s * 0.87, 1.1, -0.6, 0.032, 0.05, 'bar', { sides: 8 }));
  add('weight-bench', 'Weight bench', ['leisure'], { pad: '#6a2f2c', seam: '#4f2220', frame: '#4a5056', bar: '#a9afb3', plate: '#1f2124' }, n);
}

// The belt between its two footboards, the motor's hood, handrails and a screen to run at.
{
  const n = [b(-0.4, 0.4, 0.04, 0.17, -0.68, 0.9, 'deck'), d(-0.27, 0.27, 0.17, 0.178, -0.52, 0.88, 'belt'), b(-0.38, 0.38, 0.06, 0.3, -0.9, -0.52, 'hood', { collide: false }), d(-0.3, 0.3, 0.3, 0.306, -0.84, -0.6, 'deck')];
  for (const s of [-1, 1]) {
    n.push(d(s * 0.335 - 0.055, s * 0.335 + 0.055, 0.17, 0.185, -0.52, 0.88, 'rail'), { ...d(s * 0.36 - 0.03, s * 0.36 + 0.03, 0.25, 1.14, -0.79, -0.71, 'rail'), lean: [0, 0.1] });
    n.push(d(s * 0.36 - 0.025, s * 0.36 + 0.025, 0.96, 1.01, -0.72, -0.12, 'grip'), d(s * 0.36 - 0.03, s * 0.36 + 0.03, 0, 0.04, -0.85, -0.7, 'deck'), d(s * 0.36 - 0.03, s * 0.36 + 0.03, 0, 0.04, 0.7, 0.85, 'deck'));
  }
  n.push(d(-0.39, 0.39, 1.08, 1.17, -0.84, -0.52, 'hood'), { ...d(-0.3, 0.3, 1.17, 1.5, -0.8, -0.75, 'hood'), lean: [0, -0.04] }, { ...d(-0.25, 0.25, 1.21, 1.46, -0.75, -0.744, 'screen'), lean: [0, -0.03] }, d(-0.05, 0.05, 1.17, 1.185, -0.66, -0.58, 'stop'));
  add('treadmill', 'Treadmill', ['leisure'], { deck: '#26282c', belt: '#17181a', hood: '#3b4046', rail: '#8f969a', grip: '#2f3236', screen: '#4f7f86', stop: '#a8332c' }, n);
}

// ---------------------------------------------------------------- food
// A brick dome on a stone counter: an arched mouth with the fire in it, logs kept underneath.
{
  const n = [b(-1.1, 1.1, 0, 0.84, -0.7, 0.58, 'brick-dark'), b(-1.14, 1.14, 0.84, 0.93, -0.72, 0.72, 'stone')];
  for (const y of [0.2, 0.42, 0.64]) n.push(d(-1.105, 1.105, y, y + 0.014, -0.69, 0.584, 'mortar'));
  n.push(d(-0.56, 0.56, 0.12, 0.66, 0.58, 0.586, 'mouth'));
  for (const [x, y] of [[-0.42, 0.22], [-0.2, 0.22], [0.02, 0.22], [0.24, 0.22], [0.45, 0.22], [-0.31, 0.4], [-0.09, 0.4], [0.13, 0.4], [0.35, 0.4]]) n.push(lieZ(x, y, 0.52, 0.095, 0.17, 'log', { sides: 7 }), lieZ(x, y, 0.53, 0.07, 0.17, 'log-end', { sides: 7 }));
  for (const [y, h, r, t] of [[0.93, 0.36, 0.68, 0.68], [1.29, 0.24, 0.68, 0.56], [1.53, 0.17, 0.56, 0.34], [1.7, 0.08, 0.34, 0.14]]) n.push(cyl(0, y, -0.04, r, h, y > 1.6 ? 'brick-dark' : 'brick', { radiusTop: t, sides: 14, collide: y < 1.6 }));
  // the front arch: upright, so its mouth lies flat on it
  n.push(b(-0.62, 0.62, 0.93, 1.5, 0.3, 0.64, 'brick'), d(-0.46, 0.46, 1.5, 1.62, 0.3, 0.63, 'brick'), d(-0.36, 0.36, 0.935, 1.24, 0.64, 0.646, 'mouth'), d(-0.29, 0.29, 1.24, 1.33, 0.64, 0.646, 'mouth'), d(-0.17, 0.17, 1.33, 1.38, 0.64, 0.646, 'mouth'));
  n.push(d(-0.24, 0.24, 0.96, 1.03, 0.646, 0.652, 'ember'), d(-0.18, -0.06, 1.03, 1.13, 0.646, 0.65, 'fire'), d(-0.02, 0.1, 1.03, 1.19, 0.646, 0.65, 'fire'), d(0.13, 0.21, 1.03, 1.1, 0.646, 0.65, 'fire'));
  for (const [x, y, roll] of [[-0.41, 1, 0], [-0.41, 1.12, 0], [-0.38, 1.26, -28], [-0.27, 1.37, -52], [-0.1, 1.43, -80], [0.1, 1.43, 80], [0.27, 1.37, 52], [0.38, 1.26, 28], [0.41, 1.12, 0], [0.41, 1, 0]]) n.push({ ...d(x - 0.055, x + 0.055, y - 0.045, y + 0.045, 0.64, 0.665, 'brick-dark'), roll: -roll });
  n.push(b(-0.12, 0.12, 1.66, 3.1, -0.26, -0.02, 'steel'), d(-0.15, 0.15, 1.74, 1.8, -0.29, 0.01, 'steel-dark'), d(-0.15, 0.15, 2.5, 2.55, -0.29, 0.01, 'steel-dark'));
  add('pizza-oven', 'Pizza oven', ['food'], { brick: '#96553c', 'brick-dark': '#77412f', mortar: '#a08a78', stone: '#a7a298', mouth: '#1b1a1a', fire: '#e0902e', ember: '#b8481f', log: '#5f4733', 'log-end': '#b08f63', steel: '#8f969a', 'steel-dark': '#63696e' }, n);
}

// Paneled front to the customers; the machine's working side, and the barista, at the back (-z).
{
  const n = [b(-1.68, 1.68, 0.1, 1, -0.36, 0.36, 'body'), d(-1.64, 1.64, 0, 0.1, -0.32, 0.3, 'kick'), b(-1.75, 1.75, 1, 1.05, -0.45, 0.45, 'top')];
  for (let i = 0; i < 12; i++) n.push(d(-1.64 + i * 0.275, -1.4 + i * 0.275, 0.16, 0.94, 0.36, 0.375, i % 2 ? 'slat' : 'slat-b'));
  n.push(lieX(0, 0.2, 0.42, 0.018, 3.2, 'brass', { sides: 8 }));
  for (const x of [-1.4, 0, 1.4]) n.push(d(x - 0.015, x + 0.015, 0.185, 0.215, 0.37, 0.42, 'brass'));
  // the machine: back to the customers, two groups over a drip tray
  n.push(b(-1.25, -0.35, 1.09, 1.52, -0.12, 0.22, 'machine'), d(-1.28, -0.32, 1.5, 1.54, -0.3, 0.25, 'chrome'), d(-1.25, -0.35, 1.07, 1.13, -0.36, -0.12, 'chrome'), d(-1.25, -0.35, 1.36, 1.5, -0.3, -0.12, 'machine'), d(-1.15, -0.45, 1.2, 1.24, 0.22, 0.228, 'brass'), d(-1.15, -0.45, 1.38, 1.42, 0.22, 0.228, 'brass'));
  for (const x of [-1.02, -0.58]) n.push(cyl(x, 1.3, -0.22, 0.05, 0.07, 'chrome'), lieZ(x, 1.3, -0.34, 0.016, 0.16, 'kick', { sides: 6 }));
  for (const s of [-1.22, -0.4]) n.push(d(s, s + 0.02, 1.16, 1.4, -0.27, -0.25, 'chrome'));
  for (const s of [-1.24, -0.4]) for (const z of [-0.3, 0.18]) n.push(d(s, s + 0.05, 1.05, 1.1, z, z + 0.05, 'kick'));
  // the grinder and its hopper of beans
  n.push(b(-0.12, 0.08, 1.05, 1.36, -0.2, 0.08, 'machine'), cyl(-0.02, 1.36, -0.06, 0.06, 0.14, 'beans', { radiusTop: 0.1 }), cyl(-0.02, 1.5, -0.06, 0.105, 0.025, 'kick'));
  add('espresso-bar', 'Espresso bar', ['food'], { body: '#4a382d', slat: '#7a5a42', 'slat-b': '#6b4e3a', kick: '#26221f', top: '#d3ccbd', brass: '#a98b4c', machine: '#8e3b34', chrome: '#b3b9bc', beans: '#4a3020' }, n);
}

// ---------------------------------------------------------------- shops and offices
// Three curtained stalls: the outer two drawn shut, the middle one open on its mirror and seat.
{
  const n = [b(-1.8, -0.58, 0, 2.2, -0.75, 0.66, 'wall'), b(0.58, 1.8, 0, 2.2, -0.75, 0.66, 'wall'), b(-0.58, 0.58, 0, 2.2, -0.75, -0.69, 'wall'), b(-0.58, 0.58, 2.1, 2.2, -0.69, 0.66, 'wall'), d(-1.82, 1.82, 2.2, 2.28, -0.77, 0.77, 'trim')];
  for (const x of [-1.77, -0.6, 0.6, 1.77]) n.push(b(x - 0.03, x + 0.03, 0, 2.2, 0.66, 0.75, 'trim'));
  n.push(d(-1.74, 1.74, 2.08, 2.11, 0.69, 0.72, 'rod'));
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) n.push(d(s * 1.185 - 0.55 + i * 0.1375, s * 1.185 - 0.4125 + i * 0.1375, 0.12, 2.08, 0.665 + (i % 2) * 0.022, 0.7 + (i % 2) * 0.022, i % 2 ? 'curtain' : 'fold'));
  for (let i = 0; i < 3; i++) n.push(d(0.33 + i * 0.075, 0.405 + i * 0.075, 0.12, 2.08, 0.665 + (i % 2) * 0.03, 0.71 + (i % 2) * 0.03, i % 2 ? 'fold' : 'curtain'));
  n.push(d(-0.34, 0.34, 0.5, 1.95, -0.69, -0.67, 'trim'), d(-0.3, 0.3, 0.54, 1.91, -0.67, -0.664, 'mirror'), { ...d(-0.12, -0.04, 0.58, 1.87, -0.664, -0.661, 'shine'), lean: [0.15, 0] });
  n.push(b(-0.58, -0.28, 0.42, 0.47, -0.62, 0.2, 'seat'), d(-0.57, -0.32, 0.3, 0.42, -0.58, -0.54, 'trim'), d(-0.57, -0.32, 0.3, 0.42, 0.12, 0.16, 'trim'), d(0.5, 0.58, 1.66, 1.7, -0.3, -0.26, 'rod'));
  add('fitting-rooms', 'Fitting rooms', ['store'], { wall: '#d8d2c4', trim: '#4a3a2e', rod: '#a98b4c', curtain: '#7a3a4a', fold: '#64303e', mirror: '#a9c6cc', shine: '#c3d9dd', seat: '#6f5240' }, n);
}

// A demonstration wall: three lit screens over a run of drawers.
{
  const n = [b(-1.5, 1.5, 0.2, 2.6, -0.07, 0.05, 'panel'), b(-1.48, 1.48, 0, 0.84, -0.05, 0.2, 'base'), d(-1.5, 1.5, 0.84, 0.88, -0.05, 0.23, 'shelf'), d(-1.46, 1.46, 2.42, 2.46, 0.05, 0.065, 'glow')];
  for (let i = 0; i < 4; i++) n.push(d(-1.44 + i * 0.725, -0.735 + i * 0.725, 0.1, 0.44, 0.2, 0.21, 'panel'), d(-1.44 + i * 0.725, -0.735 + i * 0.725, 0.46, 0.8, 0.2, 0.21, 'panel'));
  for (const [i, x] of [-0.97, 0, 0.97].entries()) {
    n.push(d(x - 0.44, x + 0.44, 1.3, 2.02, 0.05, 0.085, 'screen'), d(x - 0.41, x + 0.41, 1.33, 1.99, 0.085, 0.09, ['view', 'view-b', 'view-c'][i]), d(x - 0.25, x + 0.25, 1.1, 1.14, 0.05, 0.06, 'glow'));
    if (i === 1) n.push(d(x - 0.1, x + 0.1, 1.44, 1.88, 0.09, 0.094, 'screen'), d(x - 0.085, x + 0.085, 1.47, 1.85, 0.094, 0.097, 'glow'));
    else n.push(d(x - 0.41, x + 0.41, 1.33, 1.52, 0.09, 0.094, 'hill'), d(x - 0.1, x + 0.41, 1.52, 1.64, 0.09, 0.094, 'hill'), d(x - 0.3, x - 0.19, 1.77, 1.88, 0.09, 0.094, 'sun'));
  }
  add('tech-wall-display', 'Tech wall display', ['store'], { panel: '#dcdfe0', base: '#b9bec0', shelf: '#2b2d33', screen: '#1d1f23', glow: '#6fc4bb', view: '#5a8fa3', 'view-b': '#2c3a46', 'view-c': '#b87f5a', hill: '#3d5f5a', sun: '#ead9a8' }, n);
}

// A lit advertising panel on a plinth, a phone over a city on both faces.
{
  const n = [b(-1.2, 1.2, 0.26, 2.6, -0.16, 0.16, 'frame'), b(-1.25, 1.25, 0, 0.26, -0.25, 0.25, 'frame-dark')];
  for (const s of [-1, 1]) {
    const q = (x0, x1, y0, y1, k, color) => n.push(d(x0, x1, y0, y1, ...(s > 0 ? [0.16 + k - 0.006, 0.16 + k] : [-0.16 - k, -0.16 - k + 0.006]), color));
    q(-1.1, 1.1, 0.36, 2.5, 0.006, 'sky'); q(-1.1, 1.1, 0.36, 1.1, 0.012, 'ground');
    for (const [x, w, h] of [[-1.05, 0.28, 0.5], [-0.72, 0.2, 0.8], [-0.47, 0.22, 0.34], [0.34, 0.22, 0.62], [0.6, 0.26, 0.95], [0.9, 0.18, 0.42]]) q(x, x + w, 1.1, 1.1 + h, 0.012, 'tower');
    q(-0.3, 0.3, 0.62, 1.92, 0.018, 'frame-dark'); q(-0.26, 0.26, 0.68, 1.86, 0.024, 'glow'); q(-0.14, 0.14, 1.28, 1.56, 0.03, 'sky'); q(-0.2, 0.2, 0.82, 0.9, 0.03, 'tower'); q(-0.2, 0.06, 0.98, 1.06, 0.03, 'tower');
  }
  n.push(d(-1.2, 1.2, 2.6, 2.64, -0.19, 0.19, 'frame-dark'));
  add('digital-billboard', 'Digital billboard', ['street'], { frame: '#4a4f55', 'frame-dark': '#26282c', sky: '#2f6269', ground: '#264a52', tower: '#1f3b45', glow: '#8fd0c6' }, n);
}

// A round low table: stone top in a brass band, on a turned column.
add('lounge-table', 'Lounge table', ['leisure', 'home'], { base: '#a98b4c', dark: '#3a322b', top: '#cfc8ba' }, [
  cyl(0, 0, 0, 0.32, 0.025, 'base', { sides: 16 }), cyl(0, 0.025, 0, 0.27, 0.05, 'dark', { radiusTop: 0.09, sides: 16 }), cyl(0, 0.075, 0, 0.07, 0.27, 'dark'), cyl(0, 0.345, 0, 0.08, 0.055, 'dark', { radiusTop: 0.34, sides: 16 }),
  cyl(0, 0.4, 0, 0.49, 0.04, 'base', { sides: 16, collide: true }), cyl(0, 0.44, 0, 0.475, 0.012, 'top', { sides: 16 }),
]);

// A street tree in a low stone box: a forked trunk under a crown in three flaring tiers.
{
  const n = [b(-0.9, 0.9, 0, 0.34, -0.9, -0.74, 'stone'), b(-0.9, 0.9, 0, 0.34, 0.74, 0.9, 'stone'), b(-0.9, -0.74, 0, 0.34, -0.74, 0.74, 'stone'), b(0.74, 0.9, 0, 0.34, -0.74, 0.74, 'stone'), b(-0.74, 0.74, 0, 0.3, -0.74, 0.74, 'soil')];
  n.push(d(-0.93, 0.93, 0.34, 0.39, -0.93, -0.72, 'cap'), d(-0.93, 0.93, 0.34, 0.39, 0.72, 0.93, 'cap'), d(-0.93, -0.72, 0.34, 0.39, -0.72, 0.72, 'cap'), d(0.72, 0.93, 0.34, 0.39, -0.72, 0.72, 'cap'));
  for (const [x, z, r] of [[-0.45, 0.42, 0.24], [0.48, -0.4, 0.26], [0.42, 0.46, 0.2], [-0.5, -0.38, 0.22]]) n.push(cyl(x, 0.3, z, r, 0.16, 'leaf-dark', { radiusTop: r * 0.6, sides: 7, foliage: true }));
  n.push(cyl(0, 0.3, 0, 0.14, 2.4, 'bark', { radiusTop: 0.1, sides: 8, collide: true }), { ...cyl(0.24, 2.45, 0.05, 0.07, 0.9, 'bark', { sides: 6 }), roll: -32 }, { ...cyl(-0.22, 2.45, -0.06, 0.07, 0.9, 'bark', { sides: 6 }), roll: 30 });
  for (const [x, y, z, r, h, t, c] of [[0, 2.85, 0, 0.9, 0.5, 1.45, 'leaf-dark'], [0, 3.35, 0, 1.45, 0.7, 1.3, 'leaf'], [0.08, 4.05, -0.05, 1.3, 0.65, 0.9, 'leaf'], [0.1, 4.7, 0, 0.95, 0.55, 0.4, 'leaf-light'], [0.75, 3.1, 0.55, 0.55, 0.8, 0.5, 'leaf-light'], [-0.8, 3.3, -0.5, 0.55, 0.85, 0.45, 'leaf-dark']]) n.push(cyl(x, y, z, r, h, c, { radiusTop: t, sides: 9, foliage: true }));
  add('tree-planter', 'Tree in a planter', ['street'], { stone: '#a09a8d', cap: '#b8b2a4', soil: '#4f4236', bark: '#5f4b39', leaf: '#61804a', 'leaf-dark': '#50703f', 'leaf-light': '#74925a' }, n, { front: undefined });
}

// ---------------------------------------------------------------- others
// A cast bunk with a steel edge: a thin mattress in two folds, a pillow, a blanket at its foot.
add('cell-bench', 'Cell bench', ['structure'], { concrete: '#9f9b91', dark: '#6f6c65', steel: '#7f868a', mattress: '#3f566b', seam: '#32465a', pillow: '#b9b9b0', blanket: '#6b6454', 'blanket-b': '#7d7563' }, [
  b(-1, 1, 0.1, 0.42, -0.4, 0.4, 'concrete'), d(-0.96, 0.96, 0, 0.1, -0.38, 0.32, 'dark'), d(-1.005, 1.005, 0.38, 0.45, 0.36, 0.41, 'steel'), d(-0.96, 0.96, 0.42, 0.53, -0.38, 0.35, 'mattress', { bulge: [0, 0, 0, 0.012, 0, 0] }),
  ...[-0.32, 0.32].map((x) => d(x - 0.008, x + 0.008, 0.43, 0.548, -0.382, 0.354, 'seam')), d(-0.9, -0.52, 0.54, 0.63, -0.28, 0.26, 'pillow', { bulge: [0.02, 0.02, 0, 0.03, 0.02, 0.02] }),
  d(0.56, 0.92, 0.545, 0.6, -0.3, 0.28, 'blanket'), d(0.57, 0.91, 0.6, 0.65, -0.29, 0.27, 'blanket-b'), ...[-0.7, 0.7].map((x) => cyl(x, 0.2, 0.4, 0.03, 0.04, 'steel', { pitch: 90, sides: 8 })),
]);

// A treatment cart: five drawers between posts on casters, a push bar, a lipped steel top.
{
  const n = [b(-0.32, 0.32, 0.14, 0.93, -0.23, 0.23, 'body'), b(-0.35, 0.35, 0.93, 0.95, -0.25, 0.25, 'top')];
  for (const s of [-1, 1]) for (const z of [-0.2, 0.2]) n.push(lieX(s * 0.28, 0.05, z, 0.05, 0.03, 'dark', { sides: 10 }), d(s * 0.28 - 0.02, s * 0.28 + 0.02, 0.08, 0.14, z - 0.02, z + 0.02, 'top'));
  for (const [y, h] of [[0.17, 0.2], [0.385, 0.2], [0.6, 0.095], [0.71, 0.095], [0.82, 0.095]]) n.push(d(-0.295, 0.295, y, y + h, 0.23, 0.244, h > 0.1 ? 'drawer' : 'drawer-b'), d(-0.12, 0.12, y + h - 0.04, y + h - 0.02, 0.244, 0.262, 'dark'));
  for (const s of [-1, 1]) n.push(d(s * 0.343 - 0.007, s * 0.343 + 0.007, 0.95, 0.99, -0.25, 0.25, 'top'), d(0.35, 0.43, 0.8, 0.825, s * 0.17 - 0.012, s * 0.17 + 0.012, 'top'));
  n.push(d(-0.336, 0.336, 0.95, 0.99, -0.25, -0.236, 'top'), lieZ(0.43, 0.812, 0, 0.014, 0.4, 'dark', { sides: 8 }));
  n.push({ type: 'lootSpawn', id: 'loose', pos: [0, 0.96, 0], mix: { tables: { meds: 1 } }, chance: 0.5 });
  add('medical-cart', 'Medical cart', ['medical'], { body: '#d9dcda', drawer: '#4f7f8a', 'drawer-b': '#a8564a', top: '#9aa1a5', dark: '#2f3236' }, n);
}

// A city mailbox: a rounded blue box on four feet, its pull-down door and the pickup card.
{
  const n = [b(-0.3, 0.3, 0.14, 0.98, -0.28, 0.28, 'body'), d(-0.305, 0.305, 0.12, 0.2, -0.285, 0.285, 'dark'), lieX(0, 0.98, 0, 0.28, 0.6, 'body', { sides: 16, collide: true }), lieX(0, 0.98, 0, 0.286, 0.03, 'dark', { sides: 16 })];
  for (const x of [-0.25, 0.25]) for (const z of [-0.23, 0.23]) n.push(d(x - 0.035, x + 0.035, 0, 0.14, z - 0.035, z + 0.035, 'dark'));
  n.push({ ...d(-0.22, 0.22, 0.98, 1.16, 0.235, 0.26, 'door'), lean: [0, -0.06] }, d(-0.12, 0.12, 0.95, 0.975, 0.28, 0.315, 'steel'), d(-0.13, 0.13, 0.5, 0.78, 0.28, 0.286, 'card'), d(-0.1, 0.1, 0.72, 0.755, 0.286, 0.289, 'dark'), d(-0.1, 0.06, 0.66, 0.68, 0.286, 0.289, 'door'), d(-0.1, 0.08, 0.61, 0.63, 0.286, 0.289, 'door'), d(-0.24, 0.24, 0.24, 0.44, 0.28, 0.288, 'door'));
  add('street-mailbox', 'Street mailbox', ['street'], { body: '#2f4f74', dark: '#233c59', door: '#3b5f88', steel: '#a9afb3', card: '#d3d0c4' }, n);
}

// A shop's display table: an oak top on white frames, drawers between them, every gadget on its stand.
// The two loose spots lie on the clear front and back of the top.
{
  const n = [b(-1.4, 1.4, 0.8, 0.86, -0.55, 0.55, 'top'), d(-1.34, 1.34, 0.77, 0.8, -0.49, 0.49, 'edge'), b(-0.95, 0.95, 0.1, 0.76, -0.3, 0.3, 'side'), d(-0.9, 0.9, 0, 0.1, -0.25, 0.25, 'device'), d(-0.97, 0.97, 0.74, 0.77, -0.32, 0.32, 'edge')];
  for (const x of [-1, 1]) {
    const [p, q] = [x * 1.28, x * 1.18].sort((a, c) => a - c);
    for (const z of [-0.48, 0.38]) n.push(b(p, q, 0, 0.77, z, z + 0.1, 'side'));
    n.push(d(p, q, 0.06, 0.14, -0.38, 0.38, 'side'), d(p, q, 0.69, 0.77, -0.38, 0.38, 'side'));
  }
  for (const z of [-1, 1]) for (const x of [-0.92, -0.3, 0.32]) {
    const f = (o) => [z * o[0], z * o[1]].sort((a, c) => a - c);
    n.push(d(x, x + 0.6, 0.14, 0.43, ...f([0.3, 0.312]), 'drawer'), d(x, x + 0.6, 0.45, 0.72, ...f([0.3, 0.312]), 'drawer'), d(x + 0.2, x + 0.4, 0.385, 0.4, ...f([0.312, 0.325]), 'edge'), d(x + 0.2, x + 0.4, 0.675, 0.69, ...f([0.312, 0.325]), 'edge'));
  }
  // a laptop at each end, open to its own side; a tablet and two phones on posts down the middle
  for (const [x, z] of [[-1.02, 1], [1.02, -1]]) {
    const f = (a, c) => [z * a, z * c].sort((p, q) => p - q);
    n.push(d(x - 0.19, x + 0.19, 0.86, 0.874, ...f(0.1, 0.38), 'metal'), d(x - 0.16, x + 0.16, 0.874, 0.876, ...f(0.13, 0.26), 'device'), d(x - 0.055, x + 0.055, 0.874, 0.876, ...f(0.28, 0.36), 'edge'));
    n.push({ ...d(x - 0.19, x + 0.19, 0.872, 1.122, ...f(0.055, 0.067), 'metal'), pitch: -z * 14 }, { ...d(x - 0.175, x + 0.175, 0.89, 1.107, ...f(0.068, 0.072), 'screen'), pitch: -z * 14 });
  }
  const post = (x, w, h, turn, screen) => {
    n.push(cyl(x, 0.86, 0, 0.055, 0.012, 'metal', { sides: 12 }), cyl(x, 0.872, 0, 0.014, 0.1, 'metal', { sides: 6 }));
    for (const z of [-1, 1]) { const f = (a, c) => [z * a, z * c].sort((p, q) => p - q); n.push({ ...d(x - w / 2, x + w / 2, 0.95, 0.95 + h, ...f(0.012, 0.022), 'device'), pitch: -z * turn }, { ...d(x - w / 2 + 0.012, x + w / 2 - 0.012, 0.962, 0.938 + h, ...f(0.0225, 0.026), screen), pitch: -z * turn }); }
  };
  post(-0.45, 0.09, 0.17, 8, 'screen-b'); post(0, 0.26, 0.19, 8, 'screen'); post(0.45, 0.09, 0.17, 8, 'screen-b');
  n.push({ type: 'lootSpawn', id: 'loose', pos: [0.3, 0.88, 0.32], mix: { blend: 'tech-shop' }, chance: 0.45 }, { type: 'lootSpawn', id: 'loose-2', pos: [-0.4, 0.88, -0.32], mix: { blend: 'tech-shop' }, chance: 0.35 });
  add('tech-display-table', 'Tech display table', ['store'], { top: '#b8966a', edge: '#8d6f4b', side: '#dfe2e4', drawer: '#d0d4d6', device: '#1d1e21', metal: '#9aa0a5', screen: '#5b8f9c', 'screen-b': '#c08a5a' }, n, { front: undefined });
}

// ---------------------------------------------------------------- pictures for a rich office's wall: gilt frames, each its own canvas
// Hung: the origin is the floor under the middle, its back on the wall at z 0. Never one of the game's loot paintings.
{
  const W = 1.05, [B, T] = [1.22, 2.62], y = (B + T) / 2, [cw, c0, c1] = [W - 0.2, B + 0.2, T - 0.2]; // the canvas: 1.7 by 1 m
  const GILT = { gilt: '#a8863f', 'gilt-dark': '#7a5d2a', slip: '#2b231c', lamp: '#caa85a', plate: '#c2a257' };
  /** A flat shape on the canvas: [x, y] from its lower left corner, 0 to 1.7 and 0 to 1, at a depth of `k` layers. */
  const poly = (k, color, ...pts) => { const z = 0.05 + k * 0.003, [px, py] = pts[0]; return { type: 'hull', pos: [r3(px - cw), r3(c0 + py), z], color, points: pts.flatMap(([a, c]) => [[r3(a - px), r3(c - py), 0], [r3(a - px), r3(c - py), 0.003]]) }; };
  const rect = (k, color, x0, x1, y0, y1) => d(x0 - cw, x1 - cw, c0 + y0, c0 + y1, 0.05 + k * 0.003, 0.053 + k * 0.003, color);
  const sun = (k, color, x, yy, r, sides = 14) => cyl(x - cw, c0 + yy - 0.0015, 0.0515 + k * 0.003, r, 0.003, color, { pitch: 90, sides });
  const painting = (id, name, colors, canvas) => {
    const n = [d(-W, W, B, T, 0, 0.03, 'gilt-dark'), d(-cw - 0.03, cw + 0.03, c0 - 0.03, c1 + 0.03, 0.03, 0.05, 'slip')];
    for (const [x0, x1, y0, y1, z] of [[-W, W, T - 0.09, T, 0.075], [-W, W, B, B + 0.09, 0.075], [-W, -W + 0.09, B + 0.09, T - 0.09, 0.075], [W - 0.09, W, B + 0.09, T - 0.09, 0.075]]) n.push(d(x0, x1, y0, y1, 0.03, z, 'gilt'));
    for (const [x0, x1, y0, y1] of [[-W + 0.09, W - 0.09, T - 0.17, T - 0.09], [-W + 0.09, W - 0.09, B + 0.09, B + 0.17], [-W + 0.09, -W + 0.17, B + 0.17, T - 0.17], [W - 0.17, W - 0.09, B + 0.17, T - 0.17]]) n.push(d(x0, x1, y0, y1, 0.03, 0.06, 'gilt-dark'));
    for (const x of [-W, W]) for (const c of [B, T]) n.push({ ...d(x * 0.957 - 0.06, x * 0.957 + 0.06, (c === B ? B + 0.045 : T - 0.045) - 0.06, (c === B ? B + 0.045 : T - 0.045) + 0.06, 0.075, 0.09, 'gilt'), roll: 45 });
    n.push(d(-0.12, 0.12, B + 0.02, B + 0.07, 0.075, 0.08, 'plate'), d(-0.015, 0.015, T, T + 0.1, 0.02, 0.05, 'lamp'), d(-0.015, 0.015, T + 0.07, T + 0.1, 0.05, 0.19, 'lamp'), lieX(0, T + 0.08, 0.2, 0.028, 0.6, 'lamp', { sides: 8 }));
    add(id, name, ['office', 'home', 'wall'], { ...GILT, ...colors }, [...n, ...canvas]);
  };
  // dawn over a mountain lake
  painting('painting-gilt-lake', 'Gilt-framed painting, mountain lake', { sky: '#c9a98a', 'sky-b': '#8fa3ad', far: '#7c8a96', near: '#4d5b62', snow: '#e6ddd0', lake: '#6f8c95', glint: '#c9b79d', shore: '#3a4636', pine: '#26352b' }, [
    rect(0, 'sky', 0, 1.7, 0.3, 0.72), rect(0, 'sky-b', 0, 1.7, 0.72, 1), rect(0, 'lake', 0, 1.7, 0, 0.3), sun(1, 'snow', 1.24, 0.6, 0.06),
    poly(1, 'far', [0, 0.3], [0.9, 0.3], [0.62, 0.62], [0.42, 0.74], [0.15, 0.52], [0, 0.48]), poly(2, 'far', [0.7, 0.3], [1.7, 0.3], [1.7, 0.5], [1.5, 0.56], [1.2, 0.42]),
    poly(3, 'near', [0.42, 0.3], [1.36, 0.3], [0.96, 0.78], [0.84, 0.86], [0.7, 0.66]), poly(4, 'snow', [0.77, 0.755], [0.84, 0.86], [0.96, 0.78], [1.02, 0.7], [0.9, 0.73], [0.86, 0.67]),
    poly(1, 'near', [0.5, 0.3], [1.3, 0.3], [0.96, 0.08], [0.84, 0.04]), rect(2, 'glint', 1.1, 1.44, 0.2, 0.212), rect(2, 'glint', 1.16, 1.36, 0.14, 0.15), rect(2, 'glint', 1.2, 1.3, 0.25, 0.26),
    poly(5, 'shore', [0, 0], [0.7, 0], [0.42, 0.1], [0, 0.18]), poly(5, 'shore', [1.3, 0], [1.7, 0], [1.7, 0.14], [1.5, 0.08]),
    ...[[0.1, 0.12, 0.44], [0.24, 0.08, 0.34], [0.36, 0.06, 0.24], [1.6, 0.06, 0.38]].flatMap(([x, p, h]) => [poly(6, 'pine', [x - 0.07, p], [x + 0.07, p], [x, p + h * 0.6]), poly(7, 'pine', [x - 0.05, p + h * 0.35], [x + 0.05, p + h * 0.35], [x, p + h])]),
  ]);
  // two ships at their moorings, evening
  painting('painting-gilt-harbor', 'Gilt-framed painting, harbor', { sky: '#b9825a', 'sky-b': '#6e5a63', 'sky-c': '#d8ab72', sea: '#3f5560', glint: '#d8ab72', hull: '#2c211c', sail: '#dccdb0', 'sail-b': '#b8a37f', town: '#4d4247', lit: '#e8c37a', quay: '#54463c' }, [
    rect(0, 'sky', 0, 1.7, 0.48, 0.78), rect(0, 'sky-b', 0, 1.7, 0.78, 1), rect(0, 'sky-c', 0, 1.7, 0.34, 0.48), rect(0, 'sea', 0, 1.7, 0, 0.34), sun(1, 'lit', 0.98, 0.42, 0.075),
    poly(2, 'town', [1.2, 0.34], [1.7, 0.34], [1.7, 0.58], [1.52, 0.6], [1.3, 0.46]), rect(3, 'town', 1.42, 1.5, 0.5, 0.72), poly(3, 'town', [1.4, 0.72], [1.52, 0.72], [1.46, 0.82]), ...[[1.34, 0.4], [1.56, 0.5], [1.62, 0.42], [1.45, 0.62]].map(([x, v]) => rect(4, 'lit', x, x + 0.022, v, v + 0.03)),
    ...[0.29, 0.24, 0.18, 0.11].map((v, i) => rect(1, 'glint', 0.9 - i * 0.03, 1.06 + i * 0.04, v, v + 0.012)),
    poly(4, 'hull', [0.2, 0.22], [0.82, 0.22], [0.94, 0.33], [0.14, 0.33]), rect(3, 'hull', 0.34, 0.352, 0.33, 0.84), rect(3, 'hull', 0.58, 0.594, 0.33, 0.93), rect(3, 'hull', 0.79, 0.8, 0.33, 0.74),
    poly(5, 'sail', [0.23, 0.42], [0.44, 0.42], [0.42, 0.6], [0.26, 0.6]), poly(5, 'sail-b', [0.26, 0.62], [0.42, 0.62], [0.4, 0.77], [0.28, 0.77]), poly(5, 'sail', [0.47, 0.42], [0.72, 0.42], [0.69, 0.63], [0.5, 0.63]), poly(5, 'sail-b', [0.5, 0.65], [0.68, 0.65], [0.66, 0.84], [0.52, 0.84]), poly(5, 'sail', [0.81, 0.4], [1, 0.36], [0.81, 0.7]),
    poly(4, 'hull', [1.1, 0.27], [1.28, 0.27], [1.32, 0.32], [1.08, 0.32]), poly(5, 'sail-b', [1.19, 0.33], [1.3, 0.33], [1.19, 0.52]), poly(5, 'quay', [0, 0], [0.62, 0], [0.5, 0.08], [0, 0.12]), rect(6, 'hull', 0.1, 0.13, 0.08, 0.19), rect(6, 'hull', 0.36, 0.39, 0.06, 0.16),
  ]);
  // a still life: a jug, a bowl of fruit and a knife on a cloth
  painting('painting-gilt-still-life', 'Gilt-framed painting, still life', { wall: '#3a2e28', 'wall-b': '#4b3b31', table: '#5c4030', cloth: '#c9bda4', 'cloth-b': '#a3967c', jug: '#6b7f86', 'jug-b': '#8fa3a8', bowl: '#8a5a3a', red: '#9a3b2e', gold: '#c2923e', green: '#6d7a3e', steel: '#b9bcb8' }, [
    rect(0, 'wall', 0, 1.7, 0.3, 1), poly(1, 'wall-b', [0, 0.3], [0.8, 0.3], [0.45, 1], [0, 1]), rect(0, 'table', 0, 1.7, 0, 0.3), poly(1, 'cloth', [0.5, 0.06], [1.5, 0], [1.6, 0.24], [0.66, 0.3]), poly(2, 'cloth-b', [0.5, 0.06], [0.86, 0.04], [0.8, 0.28], [0.66, 0.3]),
    poly(3, 'jug', [0.36, 0.2], [0.6, 0.2], [0.68, 0.42], [0.56, 0.62], [0.4, 0.62], [0.28, 0.42]), rect(3, 'jug', 0.42, 0.54, 0.62, 0.76), poly(4, 'jug-b', [0.38, 0.76], [0.6, 0.76], [0.54, 0.7], [0.42, 0.7]), poly(4, 'jug-b', [0.34, 0.42], [0.4, 0.3], [0.44, 0.52], [0.4, 0.57]), rect(2, 'jug', 0.64, 0.73, 0.58, 0.61), rect(2, 'jug', 0.7, 0.73, 0.4, 0.58),
    sun(3, 'red', 0.98, 0.45, 0.1), sun(4, 'gold', 1.14, 0.48, 0.105), sun(3, 'green', 1.3, 0.44, 0.095), sun(5, 'red', 1.05, 0.41, 0.085), sun(6, 'gold', 1.24, 0.4, 0.08), poly(7, 'bowl', [0.84, 0.38], [1.44, 0.38], [1.3, 0.2], [0.98, 0.2]), rect(7, 'bowl', 1.04, 1.24, 0.16, 0.2), sun(4, 'red', 0.78, 0.2, 0.08), sun(5, 'gold', 1.5, 0.17, 0.07), poly(4, 'steel', [0.86, 0.1], [1.2, 0.07], [1.2, 0.09], [0.88, 0.13]),
  ]);
  // the one he bought for the price: blocks of color and a single arc of gold
  painting('painting-gilt-abstract', 'Gilt-framed painting, abstract', { ground: '#d3c9b4', ink: '#22262b', rust: '#9c4a32', teal: '#3b6a70', sand: '#b99a68', gold: '#cfa348' }, [
    rect(0, 'ground', 0, 1.7, 0, 1), poly(1, 'teal', [0, 0], [0.74, 0], [0.56, 0.7], [0, 0.56]), poly(2, 'ink', [0.42, 0], [1.1, 0], [0.94, 0.44], [0.52, 0.34]), poly(1, 'rust', [0.8, 0.4], [1.5, 0.56], [1.38, 1], [0.94, 1]), poly(3, 'sand', [0.98, 0.14], [1.52, 0.06], [1.46, 0.42], [1.06, 0.48]), rect(4, 'ink', 1.56, 1.6, 0.1, 0.92), rect(4, 'ink', 0.14, 0.5, 0.8, 0.83),
    sun(3, 'gold', 0.62, 0.66, 0.2, 18), sun(4, 'ground', 0.66, 0.69, 0.15, 18), sun(5, 'ink', 1.24, 0.72, 0.05),
  ]);
}

const clean = prefabs.map((p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)));
const files = await writePrefabs(clean, { by: import.meta.url, replace: true, dryRun: process.argv.includes('--dry-run') });
console.log(files.length, 'prefabs');
