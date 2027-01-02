// The pieces Downtown's small places on the far bank needed (docs/features/maps/downtown.md), written into
// content/prefabs: a low band stage, a drum kit, a broadcast desk, a sewing table, instrument cases and a rooftop radio mast.
// None holds loot.
//
//   node scripts/downtown-farbank-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes) => prefabs.push({ formatVersion: 3, id, name, tags, front: 0, colors, nodes });
const flat = { collide: false };
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, sides: 12, color, ...more });
const rod = (a, b, w, color) => along(a, b, w, w, color, flat);

// A small club's stage, 4 m along x and low enough to step onto: boards, a dark skirt, a strip of brass.
{
  const n = [box(-2, -1.3, 2, 1.3, 0, 0.26, 'skirt'), box(-2, -1.3, 2, 1.3, 0.26, 0.3, 'board'), drawn(-2.02, 1.3, 2.02, 1.32, 0.24, 0.32, 'brass')];
  for (let i = 1; i < 10; i++) n.push(drawn(-2 + i * 0.4 - 0.01, -1.3, -2 + i * 0.4 + 0.01, 1.3, 0.3, 0.31, 'joint'));
  add('band-stage', 'Band stage', ['leisure', 'structure'], { board: '#7a5a3c', joint: '#5a412b', skirt: '#2b2530', brass: '#b08d45' }, n);
}

// A drum kit, played from -z looking at +z: bass drum, two toms on it, floor tom, snare, hi-hat, two cymbals, stool.
{
  const n = [];
  const drum = (x, y, z, r, h) => n.push(cyl(x, y, z, r, h, 'shell'), cyl(x, y + h, z, r - 0.02, 0.012, 'skin', flat), cyl(x, y + h - 0.036, z, r + 0.012, 0.03, 'chrome', flat), cyl(x, y + 0.006, z, r + 0.012, 0.03, 'chrome', flat));
  const legs = (x, z, r, y) => [0, 1, 2].forEach((i) => { const a = (i * 2 * Math.PI) / 3 + 0.4; n.push(rod([x + Math.cos(a) * r, 0, z + Math.sin(a) * r], [x, y, z], 0.022, 'chrome')); });
  // the bass drum on its side, its head to the room
  n.push(box(-0.2, 0.02, 0.2, 0.42, 0, 0.5, 'shell', { invisible: true }), { ...cyl(0, 0.28, 0.02, 0.27, 0.4, 'shell', flat), pitch: 90 }, { ...cyl(0, 0.28, 0.42, 0.25, 0.012, 'skin', flat), pitch: 90 }, { ...cyl(0, 0.28, 0.39, 0.285, 0.035, 'chrome', flat), pitch: 90 }, { ...cyl(0, 0.28, 0.02, 0.285, 0.035, 'chrome', flat), pitch: 90 });
  for (const s of [-1, 1]) n.push(rod([s * 0.3, 0, 0.36], [s * 0.2, 0.14, 0.3], 0.022, 'chrome'), cyl(s * 0.18, 0.62, 0.16, 0.14, 0.2, 'shell', flat), cyl(s * 0.18, 0.82, 0.16, 0.13, 0.012, 'skin', flat), rod([s * 0.06, 0.5, 0.2], [s * 0.16, 0.68, 0.17], 0.025, 'chrome'));
  drum(0.56, 0.2, -0.22, 0.2, 0.36); legs(0.56, -0.22, 0.24, 0.24);
  drum(-0.42, 0.5, -0.22, 0.17, 0.14); legs(-0.42, -0.22, 0.2, 0.5);
  const cymbal = (x, z, y, r) => { legs(x, z, 0.2, 0.3); n.push(drawn(x - 0.011, z - 0.011, x + 0.011, z + 0.011, 0.3, y, 'chrome'), { ...cyl(x, y, z, r, 0.014, 'brass', flat) }); };
  cymbal(-0.62, 0.3, 1.1, 0.22); cymbal(0.62, 0.34, 1.16, 0.25); cymbal(-0.72, -0.12, 0.78, 0.17);
  n.push(cyl(-0.72, 0.8, -0.12, 0.17, 0.014, 'brass', flat), cyl(0, 0, -0.56, 0.05, 0.46, 'chrome'), cyl(0, 0.46, -0.56, 0.17, 0.08, 'seat'));
  add('drum-kit', 'Drum kit', ['leisure'], { shell: '#7a2f3a', skin: '#ddd8c8', chrome: '#8f969b', brass: '#b9974f', seat: '#2b2829' }, n);
}

// A studio's table, 2.6 m: a small mixer before the host (+z), two microphones over on sprung arms, headphones.
{
  const n = [box(-1.3, -0.5, 1.3, 0.5, 0.7, 0.75, 'top'), drawn(-1.32, -0.52, 1.32, 0.52, 0.715, 0.735, 'edge'), box(-1.1, -0.34, -1.02, 0.34, 0, 0.7, 'leg'), box(1.02, -0.34, 1.1, 0.34, 0, 0.7, 'leg'), box(-1.02, -0.03, 1.02, 0.03, 0.25, 0.7, 'leg')];
  n.push({ type: 'hull', pos: [0, 0.75, 0.16], color: 'kit', points: [-0.34, 0.34].flatMap((x) => [[x, 0, -0.2], [x, 0, 0.2], [x, 0.14, -0.2], [x, 0.05, 0.2]]) });
  for (let i = 0; i < 6; i++) n.push(along([-0.27 + i * 0.108, 0.868, 0.06], [-0.27 + i * 0.108, 0.815, 0.3], 0.02, 0.012, 'trim', flat), drawn(-0.285 + i * 0.108, 0.1 + (i % 3) * 0.05, -0.255 + i * 0.108, 0.13 + (i % 3) * 0.05, 0.84, 0.885, i % 2 ? 'red' : 'trim'));
  for (const [x, z, s] of [[-0.7, 0.3, -1], [0.7, 0.3, -1], [0, -0.38, 1]]) {
    const b = [x + 0.34, 0.75, z + s * 0.3], k = [x + 0.3, 1.2, z + s * 0.24], m = [x, 1.12, z];
    n.push(drawn(b[0] - 0.04, b[2] - 0.04, b[0] + 0.04, b[2] + 0.04, 0.75, 0.79, 'leg'), rod(b, k, 0.022, 'leg'), rod(k, m, 0.022, 'leg'), cyl(x, 0.95, z, 0.045, 0.17, 'kit', flat), cyl(x, 1.0, z, 0.052, 0.02, 'red', flat));
  }
  for (const x of [-1, 1]) n.push(drawn(x - 0.1, 0.06, x - 0.05, 0.16, 0.75, 0.85, 'kit'), drawn(x + 0.05, 0.06, x + 0.1, 0.16, 0.75, 0.85, 'kit'), drawn(x - 0.09, 0.1, x + 0.09, 0.12, 0.85, 0.875, 'trim'));
  add('broadcast-desk', 'Broadcast desk', ['office', 'electronics'], { top: '#8a6a4c', edge: '#4f382b', leg: '#33383d', kit: '#25282c', trim: '#8f969b', red: '#b5402f' }, n);
}

// A tailor's sewing table, sewn at from +z: the machine on it, its treadle under it, cloth half through.
{
  const n = [box(-0.65, -0.35, 0.65, 0.35, 0.7, 0.75, 'top'), drawn(-0.25, -0.05, 0.25, 0.2, 0.08, 0.12, 'iron')];
  for (const x of [-0.56, 0.5]) n.push(box(x, -0.28, x + 0.06, -0.22, 0, 0.7, 'iron'), box(x, 0.22, x + 0.06, 0.28, 0, 0.7, 'iron'), drawn(x, -0.22, x + 0.06, 0.22, 0.12, 0.17, 'iron'), drawn(x, -0.22, x + 0.06, 0.22, 0.5, 0.55, 'iron'));
  n.push(drawn(-0.5, 0.06, 0.5, 0.1, 0.09, 0.12, 'iron'));
  n.push(box(-0.24, -0.16, 0.26, 0.04, 0.75, 0.79, 'body'), box(0.14, -0.13, 0.26, 0.01, 0.79, 1.06, 'body'), drawn(-0.24, -0.11, 0.14, -0.01, 0.97, 1.07, 'body'), drawn(-0.24, -0.11, -0.16, -0.01, 0.87, 0.97, 'body'), drawn(-0.206, -0.066, -0.194, -0.054, 0.79, 0.87, 'steel'), { ...cyl(0.26, 0.96, -0.06, 0.08, 0.03, 'steel', flat), roll: -90 }, drawn(-0.16, -0.112, 0.12, -0.11, 1, 1.03, 'gold'), cyl(0.04, 1.07, -0.06, 0.025, 0.07, 'cloth', flat));
  n.push(drawn(-0.55, -0.2, -0.26, 0.28, 0.75, 0.772, 'cloth'), drawn(-0.55, 0.35, -0.26, 0.365, 0.42, 0.76, 'cloth'), drawn(-0.55, 0.28, -0.26, 0.365, 0.75, 0.772, 'cloth'));
  add('sewing-table', 'Sewing table', ['store', 'workshop'], { top: '#7d5c40', iron: '#2b2e31', body: '#26292c', steel: '#9aa1a5', gold: '#b9974f', cloth: '#4f5f78' }, n);
}

// Instrument cases stood against a wall, 1.7 m: a double bass's, a guitar's, and two small ones stacked.
{
  const n = [];
  const shape = (x, h, w, d, color) => {
    // a wide lower body, a waist, shoulders and a long neck
    const out = [[0.34, 0], [0.5, 0.1], [0.5, 0.26], [0.36, 0.38], [0.42, 0.52], [0.3, 0.62], [0.16, 0.68], [0.13, 1]];
    for (const [[a, y0], [b, y1]] of out.slice(1).map((q, i) => [out[i], q])) n.push({ type: 'hull', pos: [x, y0 * h, -0.26 + d / 2], color, points: [-d / 2, d / 2].flatMap((z) => [[-a * w, 0, z], [a * w, 0, z], [-b * w, (y1 - y0) * h, z], [b * w, (y1 - y0) * h, z]]) });
    for (const y of [0.18, 0.47, 0.84]) n.push(drawn(x - 0.05, -0.26 + d, x + 0.05, -0.245 + d, y * h - 0.03, y * h + 0.03, 'latch'));
  };
  shape(-0.48, 1.85, 0.72, 0.42, 'black'); shape(0.14, 1.12, 0.42, 0.18, 'brown');
  n.push(box(0.42, -0.25, 0.84, 0.2, 0, 0.24, 'tan'), drawn(0.41, -0.26, 0.85, 0.21, 0.11, 0.14, 'latch'), drawn(0.57, 0.2, 0.69, 0.23, 0.15, 0.18, 'black'), box(0.46, -0.22, 0.8, 0.14, 0.24, 0.42, 'black'), drawn(0.45, -0.23, 0.81, 0.15, 0.32, 0.345, 'latch'), drawn(0.57, 0.14, 0.69, 0.17, 0.35, 0.38, 'brown'));
  add('instrument-cases', 'Instrument cases', ['leisure'], { black: '#26272b', brown: '#5b3a28', tan: '#8a6a45', latch: '#b9974f' }, n);
}

// A station's mast, 9 m over its roof: three legs laced together, banded red and white, dishes and a lamp.
{
  const n = [box(-0.8, -0.8, 0.8, 0.8, 0, 0.2, 'base')];
  const leg = (k, y) => { const a = (k * 2 * Math.PI) / 3, r = 0.55 - (y / 9) * 0.4; return [Math.cos(a) * r, 0.2 + y, Math.sin(a) * r]; };
  for (let i = 0; i < 6; i++) {
    const [y0, y1] = [i * 1.5, (i + 1) * 1.5], color = i % 2 ? 'white' : 'red';
    for (let k = 0; k < 3; k++) n.push(along(leg(k, y0), leg(k, y1), 0.08, 0.08, color), rod(leg(k, y0), leg((k + 1) % 3, y1), 0.04, color), rod(leg(k, y1), leg((k + 1) % 3, y1), 0.04, color));
  }
  n.push(drawn(-0.03, -0.03, 0.03, 0.03, 9.2, 11, 'dark'), drawn(-0.09, -0.09, 0.09, 0.09, 11, 11.2, 'lamp'));
  for (const y of [6.2, 7, 7.8]) n.push(rod([0, y, 0.15], [0, y, 0.75], 0.05, 'dark'), drawn(-0.03, 0.7, 0.03, 0.76, y - 0.35, y + 0.35, 'dark'));
  for (const [x, y] of [[-0.5, 4.6], [0.5, 5.3]]) n.push({ ...cyl(x, y, 0.3, 0.32, 0.16, 'white', flat), pitch: 90 }, rod([0, y, 0], [x, y, 0.36], 0.06, 'dark'));
  add('radio-mast', 'Radio mast', ['structure', 'electronics'], { base: '#6f7275', red: '#a8382c', white: '#d3d4cf', dark: '#33383d', lamp: '#d8503f' }, n);
}

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(files.length, 'prefabs');
