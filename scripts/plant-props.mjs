// Vehicles and machines older than Downtown, redrawn so each reads as what it is (the user's notes,
// 2027-01-02: "older crude prefab, update"), written into content/prefabs over them:
//   box-van, box-van-closed   every livery (swift, orchard, hale-bros, tideway) is built on these two
//   bunker-generator, ups-cabinet
//   scaffold-stair            its head open to the deck beside it, railed at the end and the far side
// Each keeps the solids and footprint its older version had, so nothing placed moves. Origin on the floor
// under the middle; the van's nose, and a machine's front, on +z.
//
//   node scripts/plant-props.mjs [--dry-run]
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A solid box by its ends; `d` the same, drawn only; `s` a solid nobody sees, under a drawn shape. */
const b = (x0, x1, y0, y1, z0, z1, color, more = {}) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...more });
const d = (x0, x1, y0, y1, z0, z1, color, more = {}) => b(x0, x1, y0, y1, z0, z1, color, { collide: false, ...more });
const s = (...a) => ({ ...b(...a), invisible: true, stopsShots: true });
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y), r3(z)], radius, height: r3(height), sides: 10, color, collide: false, ...more });
const lieX = (x, yc, z, radius, length, color, more) => cyl(x, yc - length / 2, z, radius, length, color, { roll: 90, ...more });
/** A shape seen from the side, [z, y] round its outline, carried from x0 to x1. */
const side = (x0, x1, outline, color) => { const [z, y] = outline[0]; return { type: 'hull', pos: [r3(x0), r3(y), r3(z)], color, points: outline.flatMap(([a, c]) => [0, r3(x1 - x0)].map((x) => [x, r3(c - y), r3(a - z)])) }; };
const prefabs = [];
const add = (id, name, tags, colors, nodes, more = {}) => prefabs.push({ formatVersion: 3, id, name, tags, ...more, colors, nodes });

// ---------------------------------------------------------------- the box van
{
  const COLORS = { paint: '#d8dde0', box: '#c9ccce', dark: '#2f3337', glass: '#3a5566', trim: '#4a5058', light: '#c0503a', inside: '#8f8c86', stripe: '#2f5f8a', lamp: '#efe6c8', amber: '#d99a3a', hub: '#9aa1a5', seam: '#8d9397' };
  const body = [[1.8, 0.5], [3.24, 0.5], [3.3, 0.78], [3.24, 1.3], [2.98, 1.5], [1.8, 1.5]], top = [[1.8, 1.5], [2.98, 1.5], [2.56, 2.4], [2.4, 2.5], [1.8, 2.5]];
  const n = [
    s(-1.05, 1.05, 0.45, 1.7, 1.8, 3.3, 'paint'), s(-1.02, 1.02, 1.7, 2.5, 1.8, 2.9, 'paint'), // the cab: what a body meets is square
    side(-1.03, 1.03, body, 'paint'), side(-0.99, 0.99, top, 'paint'),
    side(-0.9, 0.9, [[2.975, 1.56], [2.6, 2.37], [2.55, 2.37], [2.9, 1.56]], 'glass'), // the windshield, a finger proud of its frame
    d(-0.84, -0.06, 1.53, 1.55, 2.99, 3.02, 'dark'), d(0.02, 0.8, 1.53, 1.55, 2.99, 3.02, 'dark'), // wipers
    d(-0.62, 0.62, 0.86, 1.2, 3.255, 3.31, 'dark'), ...[0.93, 1.02, 1.11].map((y) => d(-0.58, 0.58, y, y + 0.03, 3.31, 3.322, 'hub')), // grille
    d(-1.05, 1.05, 0.36, 0.62, 3.2, 3.42, 'trim'), d(-0.3, 0.3, 0.42, 0.55, 3.42, 3.428, 'lamp'), // bumper and a blank plate
  ];
  for (const x of [-1, 1]) {
    const q = (x0, x1, ...r) => d(Math.min(x * x0, x * x1), Math.max(x * x0, x * x1), ...r);
    n.push(q(0.68, 0.98, 0.88, 1.14, 3.25, 3.315, 'trim'), q(0.71, 0.95, 0.91, 1.11, 3.315, 3.325, 'lamp'), q(0.7, 0.96, 0.76, 0.83, 3.29, 3.315, 'amber'));
    const [p0, p1] = [x * 0.985, x * 1.005].sort((a, c) => a - c);
    n.push(side(p0, p1, [[1.95, 1.58], [2.84, 1.58], [2.5, 2.33], [1.95, 2.33]], 'glass'));
    n.push(q(1.03, 1.038, 0.72, 1.5, 1.88, 1.895, 'seam'), q(1.03, 1.038, 0.98, 1.5, 2.86, 2.875, 'seam'), q(1.03, 1.06, 1.3, 1.34, 1.98, 2.16, 'dark')); // the door, its handle
    n.push(q(0.99, 1.2, 1.66, 1.69, 2.72, 2.75, 'dark'), q(1.14, 1.26, 1.62, 2.02, 2.7, 2.76, 'dark'), q(1.15, 1.25, 1.66, 1.98, 2.69, 2.7, 'hub')); // mirror on its arm
    n.push(q(0.8, 1.06, 0.36, 0.44, 1.84, 1.98, 'trim')); // step
    for (const z of [2.4, -2]) {
      n.push(lieX(x * 0.92, 0.42, z, 0.42, 0.3, 'dark', { sides: 14 }), lieX(x * 1.05, 0.42, z, 0.23, 0.06, 'hub', { sides: 10 }), lieX(x * 1.085, 0.42, z, 0.08, 0.03, 'trim', { sides: 8 }));
      n.push(q(0.9, 1.065, 0.86, 0.91, z - 0.46, z + 0.46, 'trim')); // arch
    }
    n.push(q(0.94, 1, 0.1, 0.44, -2.53, -2.5, 'dark')); // mudflap
    n.push(q(0.96, 1, 0.36, 0.42, -1.4, 1.7, 'trim'), q(0.96, 1, 0.5 - 0.08, 0.46, -1.4, -1.34, 'trim'), q(0.7, 0.95, 0.33, 0.45, 0.9, 1.6, 'dark')); // side rail, fuel tank
    n.push(q(1.05, 1.058, 1.3, 1.6, -2.225, 1.375, 'stripe'));
    for (const [y0, y1] of [[0.95, 1.01], [2.9, 3]]) n.push(q(1.05, 1.07, y0, y1, -3.2, 1.75, 'trim')); // rails along the body, top and bottom
    for (const z of [-3.2, 1.69]) n.push(q(1.05, 1.07, 1.01, 2.9, z, z + 0.06, 'trim'));
    for (const z of [-3, -0.7, 1.5]) n.push(q(1.07, 1.08, 0.96, 1, z, z + 0.1, 'amber'));
    n.push(b(Math.min(x * 0.97, x * 1.05), Math.max(x * 0.97, x * 1.05), 0.95, 3, -3.2, 1.75, 'box'));
    n.push(q(0.78, 1, 0.5, 0.8, -3.23, -3.2, 'trim'), q(0.81, 0.97, 0.66, 0.77, -3.24, -3.23, 'light'), q(0.81, 0.97, 0.53, 0.63, -3.24, -3.23, 'amber'));
  }
  n.push(b(-1.05, 1.05, 0.45, 0.95, -3.2, 1.75, 'box'), b(-1.05, 1.05, 2.92, 3, -3.2, 1.75, 'box', {}), b(-0.97, 0.97, 0.95, 2.92, 1.67, 1.75, 'box'));
  n.push(side(-0.8, 0.8, [[1.78, 2.5], [2.5, 2.5], [1.95, 2.9], [1.78, 2.92]], 'box')); // the wind deflector
  for (const x of [-0.6, 0, 0.6]) n.push(d(x - 0.07, x + 0.07, 3, 3.03, 1.6, 1.68, 'amber'));
  const open = [
    d(-0.97, 0.97, 0.95, 0.97, -3.15, 1.67, 'inside'), ...[-2, -0.8, 0.4].flatMap((z) => [-0.97, 0.94].map((x) => d(x, x + 0.03, 1.1, 2.8, z, z + 0.06, 'inside'))), // floor, ribs
    ...[-1, 1].map((x) => d(Math.min(x * 0.94, x * 0.97), Math.max(x * 0.94, x * 0.97), 1.5, 1.58, -3, 1.6, 'trim')),
    lieX(0, 2.72, -2.98, 0.17, 1.86, 'trim', { sides: 12 }), d(-0.92, 0.92, 2.44, 2.6, -3.1, -3.07, 'trim'), // the door, rolled up
    b(-0.6, 0.6, 0, 0.64, -3.5, -3.2, 'trim'), b(-0.6, 0.6, 0, 0.32, -3.8, -3.5, 'trim'),
    d(-0.6, 0.6, 0.64, 0.655, -3.5, -3.44, 'amber'), d(-0.6, 0.6, 0.32, 0.335, -3.8, -3.74, 'amber'),
    { type: 'prefab', id: 'find', prefab: 'duffle-bag', pos: [0.45, 0.97, 0.9], yaw: 78, oneOf: { prefabs: { 'duffle-bag': 2, toolbox: 1, 'ems-bag': 0.7, footlocker: 1 }, empty: 6.7 } },
  ];
  const shut = [
    b(-0.97, 0.97, 0.95, 2.92, -3.18, -3.1, 'trim'), ...Array.from({ length: 7 }, (_, i) => d(-0.93, 0.93, 1.02 + i * 0.265, 1.255 + i * 0.265, -3.195, -3.18, 'seam')), // the door's slats
    d(-0.2, 0.2, 1.08, 1.16, -3.215, -3.195, 'dark'), b(-1.03, 1.03, 0.3, 0.5, -3.4, -3.2, 'dark'), d(-0.3, 0.3, 0.56, 0.69, -3.212, -3.2, 'lamp'),
  ];
  add('box-van', 'Box van', ['vehicle'], COLORS, [...n, ...open]);
  add('box-van-closed', 'Box van (closed)', ['vehicle'], COLORS, [...n, ...shut]);
}

// ---------------------------------------------------------------- the generator: an engine in a sound housing on its skid
{
  const n = [b(-1.85, 1.85, 0, 0.2, -0.85, 0.85, 'dark'), b(-1.8, 1.8, 0.2, 1.78, -0.8, 0.8, 'body'), side(-1.8, 1.8, [[-0.8, 1.78], [0.8, 1.78], [0.68, 1.9], [-0.68, 1.9]], 'body'), s(-1.8, 1.8, 1.78, 1.9, -0.7, 0.7, 'body')];
  for (const z of [-1, 1]) {
    const q = (x0, x1, y0, y1, o0, o1, color) => d(x0, x1, y0, y1, Math.min(z * o0, z * o1), Math.max(z * o0, z * o1), color);
    n.push(q(-1.85, 1.85, 0.2, 0.28, 0.8, 0.86, 'hazard'), q(-0.95, -0.55, 0.05, 0.15, 0.85, 0.856, 'seam'), q(0.55, 0.95, 0.05, 0.15, 0.85, 0.856, 'seam')); // the forklift's pockets
    // three doors a side: a raised leaf, two hinges and a latch each; the front's last one is the panel
    for (const [i, x] of [-1.68, -0.56, 0.56].entries()) {
      n.push(q(x, x + 1.06, 0.36, 1.7, 0.8, 0.82, 'body-dark'), q(x + 0.03, x + 1.03, 0.39, 1.67, 0.82, 0.832, 'body'));
      if (i === 2 && z > 0) continue;
      for (const y of [0.55, 1.45]) n.push(q(x + 0.02, x + 0.1, y, y + 0.1, 0.832, 0.85, 'dark'));
      n.push(q(x + 0.9, x + 0.98, 0.98, 1.16, 0.832, 0.856, 'dark'));
      if (i < 2) { n.push(q(x + 0.2, x + 0.84, 0.48, 0.92, 0.832, 0.836, 'dark')); for (let k = 0; k < 5; k++) n.push(q(x + 0.2, x + 0.84, 0.5 + k * 0.085, 0.545 + k * 0.085, 0.836, 0.856, 'body-dark')); } // louvers
    }
  }
  // the panel: a dark recess with a screen, two gauges, a key, a stop button, and sockets under it
  n.push(d(0.66, 1.52, 0.98, 1.6, 0.832, 0.842, 'dark'), d(0.72, 1.06, 1.3, 1.53, 0.842, 0.85, 'seam'), d(0.75, 1.03, 1.33, 1.5, 0.85, 0.854, 'screen'), d(0.72, 1.06, 1.06, 1.1, 0.842, 0.85, 'hazard'));
  for (const x of [1.19, 1.38]) n.push(cyl(x, 1.43 - 0.006, 0.848, 0.075, 0.012, 'dial', { pitch: 90, sides: 12 }), d(x - 0.006, x + 0.006, 1.43, 1.49, 0.854, 0.858, 'lamp'));
  n.push(cyl(1.38, 1.15 - 0.02, 0.862, 0.055, 0.04, 'lamp', { pitch: 90 }), cyl(1.19, 1.15 - 0.01, 0.852, 0.03, 0.02, 'hazard', { pitch: 90, sides: 8 }));
  for (const x of [0.72, 0.94, 1.16, 1.38]) n.push(d(x, x + 0.14, 0.58, 0.78, 0.832, 0.846, 'dark'), d(x + 0.03, x + 0.11, 0.62, 0.72, 0.846, 0.86, 'socket'));
  // the radiator's end, and the air intake at the other
  n.push(d(-1.83, -1.8, 0.42, 1.68, -0.68, 0.68, 'body-dark'), d(-1.836, -1.83, 0.48, 1.62, -0.62, 0.62, 'dark'));
  for (let i = 0; i < 9; i++) n.push(d(-1.85, -1.836, 0.5 + i * 0.125, 0.55 + i * 0.125, -0.62, 0.62, 'body-dark'));
  n.push(d(1.8, 1.82, 0.5, 1.6, -0.6, 0.6, 'body-dark'));
  for (let i = 0; i < 6; i++) n.push(d(1.82, 1.84, 0.6 + i * 0.16, 0.66 + i * 0.16, -0.5, 0.5, 'dark'));
  // the roof: a silencer, its pipe and rain cap, lifting eyes, the filler
  n.push(lieX(0.75, 2.04, 0, 0.14, 1.1, 'seam', { sides: 12 }), d(0.3, 0.4, 1.9, 1.96, -0.12, 0.12, 'dark'), d(1.1, 1.2, 1.9, 1.96, -0.12, 0.12, 'dark'), cyl(1.05, 2.15, 0, 0.055, 0.16, 'seam'), { ...d(0.97, 1.13, 2.31, 2.325, -0.08, 0.08, 'dark'), roll: 18 });
  for (const x of [-1.5, 1.5]) for (const z of [-0.5, 0.5]) n.push(d(x - 0.05, x + 0.05, 1.9, 1.98, z - 0.015, z + 0.015, 'hazard'));
  n.push(cyl(-1, 1.9, 0.35, 0.08, 0.05, 'dark'), d(-1.3, -0.3, 1.9, 1.925, -0.4, 0.15, 'body-dark'));
  add('bunker-generator', 'Generator', ['military', 'industrial'], { body: '#5d6a43', 'body-dark': '#47522f', dark: '#2a2c30', seam: '#6f7674', lamp: '#d0342c', hazard: '#d9a441', dial: '#e6e3d6', screen: '#6fb58f', socket: '#3f6f94' }, n, { front: 0 });
}

// ---------------------------------------------------------------- the UPS: two doors, the display on one, a vented head
{
  const n = [b(-0.6, 0.6, 0, 0.08, -0.425, 0.425, 'plinth'), b(-0.6, 0.6, 0.08, 1.95, -0.425, 0.425, 'body')];
  for (const [x0, x1] of [[-0.585, -0.01], [0.01, 0.585]]) n.push(d(x0, x1, 0.12, 1.78, 0.425, 0.44, 'panel'));
  for (const [x0, x1, y0, rows] of [[-0.53, -0.07, 0.2, 8], [0.07, 0.53, 0.2, 8], [0.07, 0.53, 1.02, 5]]) {
    n.push(d(x0, x1, y0, y0 + rows * 0.08 + 0.02, 0.44, 0.444, 'vent'));
    for (let i = 0; i < rows; i++) n.push(d(x0 + 0.02, x1 - 0.02, y0 + 0.02 + i * 0.08, y0 + 0.06 + i * 0.08, 0.444, 0.456, 'panel'));
  }
  n.push(d(-0.05, -0.02, 0.92, 1.2, 0.44, 0.47, 'steel'), d(0.02, 0.05, 0.92, 1.2, 0.44, 0.47, 'steel')); // handles
  // the display: its screen, the power's path as a lit line, four lamps and three keys
  n.push(d(-0.52, -0.1, 1.12, 1.66, 0.44, 0.452, 'bezel'), d(-0.48, -0.14, 1.4, 1.62, 0.452, 0.456, 'screen'), d(-0.45, -0.3, 1.55, 1.58, 0.456, 0.459, 'body'), d(-0.45, -0.24, 1.49, 1.51, 0.456, 0.459, 'body'), d(-0.45, -0.34, 1.44, 1.46, 0.456, 0.459, 'body'));
  n.push(d(-0.47, -0.15, 1.325, 1.335, 0.452, 0.456, 'led'), ...[-0.46, -0.36, -0.26, -0.18].map((x, i) => d(x, x + 0.03, 1.315, 1.345, 0.456, 0.461, i === 2 ? 'led-b' : 'led')), ...[-0.45, -0.34, -0.23].map((x) => d(x, x + 0.07, 1.19, 1.25, 0.452, 0.462, 'steel')));
  n.push(d(0.3, 0.52, 1.52, 1.66, 0.44, 0.446, 'stripe'), d(0.34, 0.48, 1.57, 1.61, 0.446, 0.449, 'bezel')); // a warning plate, no words
  n.push(d(-0.6, 0.6, 1.8, 1.93, 0.425, 0.44, 'body'), d(-0.56, 0.56, 1.83, 1.9, 0.44, 0.444, 'vent'), d(-0.6, 0.6, 1.785, 1.797, 0.425, 0.446, 'stripe'));
  for (const x of [-0.3, 0.3]) n.push(d(x - 0.22, x + 0.22, 1.95, 1.97, -0.22, 0.22, 'panel'), cyl(x, 1.97, 0, 0.17, 0.012, 'vent', { sides: 12 }), d(x - 0.17, x + 0.17, 1.982, 1.988, -0.012, 0.012, 'steel'), d(x - 0.012, x + 0.012, 1.988, 1.994, -0.17, 0.17, 'steel')); // fans
  for (const x of [-1, 1]) for (const y of [0.3, 1.3]) n.push(d(Math.min(x * 0.6, x * 0.612), Math.max(x * 0.6, x * 0.612), y, y + 0.4, -0.3, 0.3, 'vent'));
  add('ups-cabinet', 'UPS cabinet', ['industrial', 'office'], { plinth: '#2b2b2b', body: '#2f3338', panel: '#3a3f45', bezel: '#1d1e21', screen: '#5fd0a0', led: '#4fd07a', 'led-b': '#e8b33a', vent: '#1b1e21', stripe: '#c9a03a', steel: '#8b9196' }, n, { front: 0 });
}

// ---------------------------------------------------------------- the scaffold stair: up from -z to a head at +z
// The deck it serves is on -x, so that side of the head is open. The end and the far side are railed, and solid.
{
  const n = [{ type: 'stairs', pos: [0, 0, -0.6], size: [1, 3.3, 4.6], color: 'board', thickness: 0.12 }, b(-0.7, 0.7, 3.24, 3.3, 1.7, 2.9, 'board')];
  for (const x of [-0.75, 0.75]) {
    for (const [z, top] of [[-2.9, 1.2], [1.7, 4.4], [2.9, 4.4]]) n.push(cyl(x, 0, z, 0.04, top, 'tube'), d(x - 0.09, x + 0.09, 0, 0.02, z - 0.09, z + 0.09, 'tube'));
    n.push({ ...d(x - 0.025, x + 0.025, 2.575, 2.625, -3.4305, 2.2305, 'tube'), pitch: -35.655 }, { ...d(x - 0.02, x + 0.02, 2.1, 2.14, -3.4305, 2.2305, 'tube'), pitch: -35.655 });
    n.push(d(x - 0.02, x + 0.02, 0.3, 0.34, 1.7, 2.9, 'tube'), d(x - 0.02, x + 0.02, 3.14, 3.18, 1.7, 2.9, 'tube'));
  }
  const rail = (x0, x1, z0, z1) => n.push(b(x0, x1, 4.3, 4.35, z0, z1, 'tube'), d(x0, x1, 3.8, 3.84, z0, z1, 'tube'), b(x0, x1, 3.3, 3.45, z0, z1, 'toe'));
  rail(0.73, 0.77, 1.7, 2.88); rail(-0.75, 0.73, 2.88, 2.92);
  n.push(d(0.79, 0.81, 1.2, 1.5, 1.5, 1.9, 'tag'), d(-0.73, 0.73, 0.3, 0.34, 2.88, 2.92, 'tube'));
  add('scaffold-stair', 'Scaffold stair tower', ['construction', 'industrial'], { board: '#8a6a44', tube: '#9aa0a4', toe: '#c99a2e', tag: '#4c8a4a' }, n);
}

await writePrefabs(prefabs, { by: import.meta.url, replace: true, dryRun: process.argv.includes('--dry-run') });
