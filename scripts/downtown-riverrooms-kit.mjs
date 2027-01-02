// The pieces the rooms in Downtown's riverwalk walls needed (docs/features/maps/downtown.md), written into
// content/prefabs: a hatter's wall of hats and one of helmets, a sugar boiler's copper pan, a costume rail and a
// rail of dive suits, a dressing table, a florist's stand, walls of guitars and of sweets, an ice cream case, sweet barrels, a meat rail and a drying rack.
// None holds loot.
//
//   node scripts/downtown-riverrooms-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes) => prefabs.push({ formatVersion: 3, id, name, tags, front: 0, colors, nodes });
const flat = { collide: false };
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, sides: 12, color, ...flat, ...more });
const rod = (a, b, w, color) => along(a, b, w, w, color, flat);
/** A solid between two flat outlines: `lo` and `hi` are [half width, half depth], `dz` how far the top leans. */
const loft = (x, y, z, h, lo, hi, color, dz = 0) => ({ type: 'hull', pos: [x, y, z], color, points: [[lo, 0, 0], [hi, h, dz]].flatMap(([[a, b], v, d]) => [[-a, v, d - b], [a, v, d - b], [-a, v, d + b], [a, v, d + b]]) });

/** A 2.4 m wall of stands, 0.5 deep: a cupboard low, three shelves over it, `head` drawing what sits at each place. */
const headWall = (head) => {
  const n = [box(-1.2, -0.25, 1.2, -0.2, 0, 2.3, 'back'), box(-1.2, -0.2, -1.14, 0.1, 0.6, 2.3, 'wood'), box(1.14, -0.2, 1.2, 0.1, 0.6, 2.3, 'wood'), box(-1.2, -0.2, 1.2, 0.22, 0.08, 0.56, 'wood'), box(-1.16, -0.2, 1.16, 0.17, 0, 0.08, 'dark'), box(-1.2, -0.2, 1.2, 0.25, 0.56, 0.6, 'top'), box(-1.2, -0.2, 1.2, 0.12, 2.3, 2.38, 'top')];
  for (let i = 0; i < 4; i++) n.push(drawn(-1.15 + i * 0.58, 0.22, -0.61 + i * 0.58, 0.235, 0.13, 0.51, 'panel'), drawn(-0.92 + i * 0.58, 0.235, -0.84 + i * 0.58, 0.255, 0.4, 0.425, 'brass'));
  for (const y of [1.14, 1.7]) n.push(box(-1.14, -0.2, 1.14, 0.1, y, y + 0.03, 'wood'));
  [0.6, 1.17, 1.73].forEach((y, r) => { for (let i = 0; i < 5; i++) head(n, -0.9 + i * 0.45, y, -0.02, r * 5 + i); });
  return n;
};
const STAND = { back: '#cbbfa4', wood: '#6b4c38', dark: '#33261f', panel: '#7d5c45', top: '#4f382b', brass: '#a98a4a' };

// Hats on turned stands: brimmed felts and straws, and a few bowlers.
add('hat-wall', 'Wall of hats', ['store'], { ...STAND, straw: '#cdb27c', brown: '#6a4632', gray: '#6f716f', black: '#2d2b2c', olive: '#5c5f47', band: '#2f2624', red: '#7a2f2a' }, headWall((n, x, y, z, i) => {
  const color = ['straw', 'brown', 'black', 'gray', 'straw', 'olive', 'straw', 'brown', 'black', 'gray', 'brown', 'gray', 'straw', 'olive', 'black'][i];
  n.push(cyl(x, y, z, 0.06, 0.02, 'top'), cyl(x, y + 0.02, z, 0.018, 0.16, 'top'));
  const b = y + 0.18, bowler = color === 'black';
  n.push(cyl(x, b, z, bowler ? 0.135 : 0.175, 0.018, color), cyl(x, b + 0.018, z, 0.098, 0.035, color === 'straw' ? 'red' : 'band'));
  if (bowler) n.push(cyl(x, b + 0.053, z, 0.095, 0.05, color, { radiusTop: 0.088 }), cyl(x, b + 0.103, z, 0.088, 0.03, color, { radiusTop: 0.05 }));
  else n.push(cyl(x, b + 0.053, z, 0.094, 0.07, color, { radiusTop: 0.078 }), loft(x, b + 0.123, z, 0.022, [0.055, 0.055], [0.022, 0.05], color));
}));

// The same wall with steel heads in it: old round helmets, some with a strap hanging.
add('helmet-wall', 'Wall of helmets', ['store'], { ...STAND, back: '#8a8272', green: '#4f5843', field: '#6a6a58', sand: '#a3946f', steel: '#5d666b', strap: '#3a2c20' }, headWall((n, x, y, z, i) => {
  const color = ['green', 'steel', 'field', 'sand', 'green', 'steel', 'green', 'sand', 'field', 'steel', 'field', 'green', 'steel', 'green', 'sand'][i];
  n.push(cyl(x, y, z, 0.07, 0.02, 'top'), cyl(x, y + 0.02, z, 0.085, 0.13, 'back'));
  const b = y + 0.13;
  n.push(cyl(x, b, z, 0.155, 0.02, color, { radiusTop: 0.142 }), cyl(x, b + 0.02, z, 0.138, 0.07, color, { radiusTop: 0.125 }), cyl(x, b + 0.09, z, 0.125, 0.05, color, { radiusTop: 0.088 }), cyl(x, b + 0.14, z, 0.088, 0.022, color, { radiusTop: 0.04 }));
  if (i % 2) n.push(rod([x - 0.12, b + 0.01, z + 0.05], [x - 0.03, b - 0.09, z + 0.11], 0.016, 'strap'), rod([x + 0.12, b + 0.01, z + 0.05], [x - 0.03, b - 0.09, z + 0.11], 0.016, 'strap'));
}));

// A sugar boiler's pan, 1.4 m: a copper bowl on an iron gas ring, a paddle turning in it from a motor at the back.
{
  const n = [box(-0.5, -0.4, 0.5, 0.42, 0, 0.82, 'iron', { invisible: true })];
  for (const [x, z] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.36], [0.4, 0.36]]) n.push(drawn(x - 0.035, z - 0.035, x + 0.035, z + 0.035, 0, 0.46, 'iron'));
  n.push(drawn(-0.44, -0.34, 0.44, -0.28, 0.4, 0.46, 'iron'), drawn(-0.44, 0.34, 0.44, 0.4, 0.4, 0.46, 'iron'), drawn(-0.44, -0.28, -0.38, 0.34, 0.4, 0.46, 'iron'), drawn(0.38, -0.28, 0.44, 0.34, 0.4, 0.46, 'iron'));
  n.push(rod([-0.4, 0.19, -0.3], [0.4, 0.19, 0.36], 0.035, 'iron'), rod([0.4, 0.205, -0.3], [-0.4, 0.205, 0.36], 0.035, 'iron'));
  n.push(cyl(0, 0.22, 0.03, 0.2, 0.07, 'dark'), cyl(0, 0.29, 0.03, 0.15, 0.02, 'steel'), rod([0, 0.24, 0.03], [0, 0.24, 0.44], 0.035, 'dark'), cyl(0, 0.2, 0.44, 0.03, 0.08, 'red'));
  n.push(cyl(0, 0.38, 0.03, 0.26, 0.12, 'scorched', { radiusTop: 0.4 }), cyl(0, 0.5, 0.03, 0.4, 0.3, 'copper', { radiusTop: 0.5 }), cyl(0, 0.8, 0.03, 0.53, 0.04, 'rim'), cyl(0, 0.84, 0.03, 0.47, 0.008, 'sugar'));
  for (const s of [-1, 1]) n.push(drawn(Math.min(s * 0.52, s * 0.66), -0.08, Math.max(s * 0.52, s * 0.66), -0.05, 0.78, 0.81, 'iron'), drawn(Math.min(s * 0.52, s * 0.66), 0.11, Math.max(s * 0.52, s * 0.66), 0.14, 0.78, 0.81, 'iron'), drawn(Math.min(s * 0.63, s * 0.66), -0.05, Math.max(s * 0.63, s * 0.66), 0.11, 0.78, 0.81, 'iron'));
  n.push(box(-0.1, -0.55, 0.1, -0.43, 0, 1.38, 'steel'), box(-0.16, -0.55, 0.16, -0.2, 1.38, 1.62, 'dark'), drawn(-0.07, -0.2, 0.07, 0.1, 1.44, 1.56, 'steel'), cyl(0, 0.9, 0.03, 0.022, 0.54, 'steel'), drawn(-0.3, 0.01, 0.3, 0.05, 0.848, 0.91, 'wood'), drawn(0.1, -0.56, 0.13, -0.44, 1.05, 1.2, 'red'));
  add('sugar-pan', 'Copper sugar pan', ['store', 'kitchen'], { iron: '#33373a', dark: '#26292c', steel: '#8f969b', copper: '#b06a42', scorched: '#7d4a30', rim: '#c98458', sugar: '#8a5426', wood: '#a9875c', red: '#a8382c' }, n);
}

/** A 2.4 m rail on two end frames, 0.6 deep. */
const rail = (metal) => {
  const n = [];
  for (const s of [-1, 1]) {
    const x = s * 1.15;
    n.push(box(x - 0.03, -0.03, x + 0.03, 0.03, 0.1, 1.86, metal), box(x - 0.03, -0.3, x + 0.03, 0.3, 0.07, 0.11, metal), drawn(x - 0.02, -0.28, x + 0.02, -0.2, 0, 0.07, 'dark'), drawn(x - 0.02, 0.2, x + 0.02, 0.28, 0, 0.07, 'dark'));
  }
  n.push(box(-1.12, -0.02, 1.12, 0.02, 1.8, 1.84, metal), box(-1.12, -0.04, 1.12, 0.04, 0.07, 0.11, metal));
  return n;
};
const hanger = (n, x, y) => n.push(rod([x, y, 0], [x, 1.84, 0], 0.014, 'dark'), rod([x, y, 0], [x, y - 0.06, 0.19], 0.02, 'wood'), rod([x, y, 0], [x, y - 0.06, -0.19], 0.02, 'wood'));

// A theater's costumes on a rail, hung side on: gowns, tailcoats and a soldier's tunic, hat boxes on the shelf over.
{
  const n = [...rail('metal'), box(-1.08, -0.2, 1.08, 0.2, 0.3, 1.68, 'dark', { invisible: true }), box(-1.18, -0.24, 1.18, 0.24, 1.9, 1.93, 'wood')];
  for (const s of [-1, 1]) n.push(drawn(s * 1.15 - 0.02, -0.02, s * 1.15 + 0.02, 0.02, 1.86, 1.9, 'metal'));
  const wear = [['red', 1.25, 0.3], ['black', 0.95, 0.19], ['cream', 1.3, 0.28], ['blue', 0.85, 0.2], ['gold', 1.2, 0.26], ['black', 1, 0.19], ['green', 1.3, 0.3], ['red', 0.8, 0.2], ['cream', 1.05, 0.22], ['blue', 1.28, 0.29]];
  wear.forEach(([color, h, flare], i) => {
    const x = -0.97 + i * 0.215, gown = h > 1.15, waist = 1.3;
    hanger(n, x, 1.74);
    n.push(loft(x, waist, 0, 0.38, [0.05, gown ? 0.13 : 0.18], [0.045, 0.2], color), loft(x, 1.68 - h, 0, waist - 1.68 + h, [gown ? 0.1 : 0.06, flare], [0.05, gown ? 0.13 : 0.18], color));
    if (gown) n.push(drawn(x - 0.055, -0.14, x + 0.055, 0.14, 1.28, 1.32, 'gold'));
    else n.push(loft(x, 1.05, 0.2, 0.58, [0.035, 0.035], [0.045, 0.05], color, -0.02), drawn(x - 0.04, 0.16, x + 0.04, 0.24, 1.05, 1.1, i === 3 || i === 7 ? 'gold' : 'cream'));
  });
  for (const [x, r, h, c] of [[-0.8, 0.2, 0.2, 'cream'], [-0.3, 0.17, 0.16, 'blue'], [0.72, 0.21, 0.22, 'red']]) n.push(cyl(x, 1.93, 0, r, h, c), cyl(x, 1.93 + h, 0, r + 0.012, 0.045, 'dark'));
  add('costume-rail', 'Costume rail', ['store', 'leisure'], { metal: '#777e83', dark: '#2a2628', wood: '#8a6a4c', red: '#7a2f33', black: '#2f2d31', cream: '#cfc3a6', blue: '#3b4c6b', gold: '#a98a4a', green: '#3f5a4a' }, n);
}

// Dive suits hung facing out on their rail, each a whole body of black rubber with a colored yoke, boots and fins under them.
{
  const n = [...rail('metal'), box(-1.08, -0.14, 1.08, 0.14, 0.3, 1.66, 'rubber', { invisible: true })];
  ['blue', 'yellow', 'gray', 'red', 'blue'].forEach((color, i) => {
    const x = -0.88 + i * 0.44;
    n.push(rod([x, 1.66, 0], [x, 1.84, 0], 0.014, 'metal'), loft(x, 1.6, 0, 0.07, [0.06, 0.06], [0.05, 0.05], 'rubber'), loft(x, 1.38, 0, 0.22, [0.15, 0.09], [0.13, 0.065], color), loft(x, 1.05, 0, 0.33, [0.115, 0.075], [0.145, 0.088], 'rubber'), loft(x, 0.92, 0, 0.13, [0.14, 0.085], [0.115, 0.075], 'rubber'));
    for (const s of [-1, 1]) n.push(loft(x + s * 0.165, 1, 0, 0.56, [0.03, 0.035], [0.04, 0.05], 'rubber'), drawn(x + s * 0.165 - 0.036, -0.042, x + s * 0.165 + 0.036, 0.042, 1.02, 1.07, color), loft(x + s * 0.072, 0.36, 0, 0.56, [0.045, 0.045], [0.066, 0.075], 'rubber'), drawn(x + s * 0.072 - 0.055, -0.056, x + s * 0.072 + 0.055, 0.056, 0.62, 0.72, 'pad'));
    n.push(drawn(x - 0.008, 0.088, x + 0.008, 0.096, 1.1, 1.56, 'metal'));
    if (i % 2 === 0) for (const s of [-1, 1]) n.push(loft(x + s * 0.09, 0.11, 0.05, 0.03, [0.075, 0.24], [0.05, 0.2], color), loft(x + s * 0.09, 0.14, -0.08, 0.09, [0.05, 0.09], [0.045, 0.06], 'rubber'));
  });
  add('dive-suit-rail', 'Dive suit rail', ['store'], { metal: '#8f969b', dark: '#2a2d30', rubber: '#26292d', pad: '#3a3f45', blue: '#39608a', yellow: '#c9a53a', gray: '#7f888c', red: '#a8382c' }, n);
}

// A theater's make-up table with its stool, sat at from +z: a mirror in a frame of bulbs, drawers each side of the knees.
{
  const n = [box(-0.55, -0.45, 0.55, 0.02, 0.72, 0.77, 'top'), box(-0.53, -0.43, -0.25, 0, 0, 0.72, 'wood'), box(0.25, -0.43, 0.53, 0, 0, 0.72, 'wood'), drawn(-0.25, -0.43, 0.25, -0.4, 0.3, 0.72, 'wood')];
  for (const s of [-1, 1]) for (const y of [0.06, 0.28, 0.5]) n.push(drawn(s * 0.39 - 0.12, 0, s * 0.39 + 0.12, 0.014, y, y + 0.19, 'panel'), drawn(s * 0.39 - 0.03, 0.014, s * 0.39 + 0.03, 0.032, y + 0.1, y + 0.12, 'brass'));
  n.push(box(-0.5, -0.45, 0.5, -0.39, 0.77, 1.75, 'wood'), drawn(-0.37, -0.39, 0.37, -0.382, 0.9, 1.62, 'glass'), drawn(-0.3, -0.382, -0.16, -0.376, 1.1, 1.55, 'shine'));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) n.push(drawn(s * 0.435 - 0.03, -0.39, s * 0.435 + 0.03, -0.335, 0.93 + i * 0.16, 0.99 + i * 0.16, 'bulb'));
  for (let i = 0; i < 4; i++) n.push(drawn(-0.27 + i * 0.16, -0.39, -0.21 + i * 0.16, -0.335, 1.655, 1.715, 'bulb'));
  n.push(cyl(0, 0, 0.27, 0.16, 0.03, 'brass'), cyl(0, 0.03, 0.27, 0.03, 0.38, 'brass'), cyl(0, 0.41, 0.27, 0.19, 0.09, 'seat', { collide: true }));
  add('dressing-table', 'Dressing table', ['leisure', 'furniture'], { top: '#8a6548', wood: '#5f4433', panel: '#71523d', brass: '#a98a4a', glass: '#a9bcc2', shine: '#c3d0d4', bulb: '#f3e2b0', seat: '#7a2f3a' }, n);
}

// A florist's stand, 2.4 m: three steps of zinc buckets, each full of one flower.
{
  const n = [], bloom = ['rose', 'butter', 'white', 'violet', 'coral'];
  for (let t = 0; t < 3; t++) {
    const z0 = -0.5 + t * 0.34, y = 0.62 - t * 0.24;
    n.push(box(-1.2, z0, 1.2, z0 + 0.34, 0, y, 'wood'), drawn(-1.22, z0 + 0.34, 1.22, z0 + 0.36, y - 0.06, y + 0.01, 'edge'));
    for (let i = 0; i < 5; i++) {
      const x = -0.94 + i * 0.47, z = z0 + 0.17, c = bloom[(i + t * 2) % 5], h = [0.3, 0.24, 0.34][(i + t) % 3];
      n.push(cyl(x, y, z, 0.1, 0.22, 'zinc', { radiusTop: 0.135 }), cyl(x, y + 0.22, z, 0.08, h - 0.05, 'leaf', { radiusTop: 0.16, sides: 7 }));
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + i, r = k ? 0.115 : 0, v = y + 0.17 + h + (k ? (k % 2) * 0.05 : 0.07); n.push(cyl(x + Math.cos(a) * r, v, z + Math.sin(a) * r, 0.05, 0.045, c, { radiusTop: 0.066, sides: 6 }), cyl(x + Math.cos(a) * r, v + 0.045, z + Math.sin(a) * r, 0.03, 0.02, c === 'white' ? 'butter' : c, { sides: 6 })); }
    }
  }
  add('flower-stand', 'Flower stand', ['store', 'nature'], { wood: '#7d5c40', edge: '#5a412b', zinc: '#98a1a3', leaf: '#4f7046', rose: '#a8485a', butter: '#d3b04f', white: '#e0dccb', violet: '#75588f', coral: '#c9714f' }, n);
}

// A 3 m wall of guitars on a slatted board, five of them hung by the head over a low bench of drawers.
{
  const n = [box(-1.5, -0.22, 1.5, -0.16, 0, 2.3, 'board'), box(-1.5, -0.16, 1.5, 0.22, 0, 0.5, 'wood'), box(-1.5, -0.16, 1.5, 0.25, 0.5, 0.54, 'top')];
  for (let i = 0; i < 5; i++) n.push(drawn(-1.46 + i * 0.59, 0.22, -0.9 + i * 0.59, 0.235, 0.07, 0.45, 'panel'), drawn(-1.23 + i * 0.59, 0.235, -1.13 + i * 0.59, 0.255, 0.33, 0.355, 'chrome'));
  for (let y = 0.7; y < 2.25; y += 0.2) n.push(drawn(-1.5, -0.16, 1.5, -0.154, y, y + 0.02, 'slat'));
  ['honey', 'red', 'black', 'honey', 'blue'].forEach((c, i) => {
    const x = -1.18 + i * 0.59, electric = c === 'red' || c === 'blue', d = electric ? 0.05 : 0.1, z = -0.1 + d / 2;
    // its body: a wide lower bout, a waist, a narrower upper one
    for (const [y, h, a, b] of [[0.78, 0.07, 0.11, 0.185], [0.85, 0.12, 0.185, 0.185], [0.97, 0.1, 0.185, 0.125], [1.07, 0.1, 0.125, 0.145], [1.17, 0.07, 0.145, 0.07]]) n.push(loft(x, y, z, h, [a, d / 2], [b, d / 2], c));
    const f = z + d / 2;
    if (electric) n.push(drawn(x - 0.05, f, x + 0.05, f + 0.008, 0.92, 0.945, 'chrome'), drawn(x - 0.05, f, x + 0.05, f + 0.008, 1, 1.025, 'chrome'), drawn(x + 0.05, f, x + 0.13, f + 0.006, 0.88, 0.97, 'pale'));
    else n.push({ ...cyl(x, 1.07, f, 0.052, 0.008, 'dark'), pitch: 90 }, drawn(x - 0.07, f, x + 0.07, f + 0.014, 0.9, 0.925, 'dark'));
    n.push(drawn(x - 0.026, f - 0.01, x + 0.026, f + 0.016, 1.14, 1.76, 'dark'), drawn(x - 0.04, f - 0.02, x + 0.04, f + 0.01, 1.76, 1.92, electric ? 'pale' : 'wood'), drawn(x - 0.003, f + 0.016, x + 0.003, f + 0.022, 0.93, 1.76, 'chrome'));
    for (const s of [-1, 1]) for (const y of [1.79, 1.84, 1.89]) n.push(drawn(x + s * 0.052 - 0.012, f - 0.012, x + s * 0.052 + 0.012, f + 0.002, y, y + 0.018, 'chrome'));
    n.push(drawn(x - 0.05, -0.154, x - 0.035, 0.02, 1.735, 1.755, 'chrome'), drawn(x + 0.035, -0.154, x + 0.05, 0.02, 1.735, 1.755, 'chrome'));
  });
  add('guitar-wall', 'Wall of guitars', ['store', 'leisure'], { board: '#8f7a62', slat: '#75634f', wood: '#4f382b', top: '#3b2a22', panel: '#5f4636', chrome: '#9aa1a5', honey: '#b9803f', red: '#8f2f2f', black: '#2a2829', blue: '#3a5a78', dark: '#2b211c', pale: '#d8cdb4' }, n);
}

// An ice cream case, 3 m, bought from at +z: two rows of steel tubs behind a low guard, cones stood at one end.
{
  const n = [box(-1.5, -0.38, 1.5, 0.3, 0, 0.84, 'body'), box(-1.46, 0.3, 1.46, 0.34, 0.12, 0.8, 'panel'), drawn(-1.48, 0.3, 1.48, 0.32, 0, 0.08, 'dark'), drawn(-1.5, 0.3, 1.5, 0.38, 0.84, 0.88, 'steel'), drawn(-1.5, -0.38, 1.5, -0.3, 0.84, 0.92, 'steel')];
  for (let i = 0; i < 7; i++) n.push(drawn(-1.4 + i * 0.41, 0.34, -1.37 + i * 0.41, 0.35, 0.14, 0.78, 'stripe'));
  const scoop = ['cream', 'pink', 'mint', 'cocoa', 'peach', 'berry'];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const x = -1.2 + i * 0.48, z = -0.15 + r * 0.29, c = scoop[(i + r * 2) % 6];
    n.push(drawn(x - 0.21, z - 0.13, x + 0.21, z + 0.13, 0.84, 0.9, 'steel'), cyl(x, 0.9, z, 0.13, 0.05, c, { radiusTop: 0.06, sides: 8 }), drawn(x - 0.19, z - 0.11, x + 0.19, z + 0.11, 0.9, 0.915, c));
  }
  // its guard: a low lip and a rail on posts, open over the tubs
  n.push(box(-1.5, 0.34, 1.5, 0.36, 0.88, 0.97, 'glass'), box(-1.5, 0.33, 1.5, 0.36, 1.2, 1.23, 'steel'));
  for (let i = 0; i < 4; i++) n.push(drawn(-1.5 + i * 0.99, 0.335, -1.47 + i * 0.99, 0.355, 0.97, 1.2, 'steel'));
  // cones in their stand at one end
  n.push(drawn(1.3, -0.36, 1.48, -0.3, 0.92, 1.06, 'cocoa'));
  for (let i = 0; i < 2; i++) n.push(cyl(1.345 + i * 0.09, 1.0, -0.33, 0.012, 0.16, 'peach', { radiusTop: 0.04, sides: 7 }));
  add('ice-cream-case', 'Ice cream case', ['store', 'kitchen'], { body: '#d8d5cb', panel: '#e3dccf', stripe: '#c8708a', dark: '#3a3d40', steel: '#a5adb0', glass: '#b9d3da', cream: '#e6dcc0', pink: '#d98aa0', mint: '#a3c9ab', cocoa: '#6f4a38', peach: '#dda673', berry: '#8f4a6a' }, n);
}

// A sweet shop's wall, 3 m: two rows of clear tubes of sweets, each a color, over sloped bins with scoops.
{
  const n = [box(-1.5, -0.25, 1.5, -0.19, 0, 2.3, 'back'), box(-1.5, -0.19, 1.5, 0.2, 0, 0.62, 'wood'), box(-1.5, -0.19, 1.5, 0.05, 1.03, 1.07, 'wood'), box(-1.5, -0.19, 1.5, 0.05, 1.66, 1.7, 'wood'), box(-1.5, -0.25, 1.5, 0.1, 2.3, 2.38, 'red')];
  const sweet = ['red', 'butter', 'mint', 'cocoa', 'orange', 'violet', 'white', 'pink'];
  for (let i = 0; i < 6; i++) {
    const x = -1.25 + i * 0.5;
    n.push({ type: 'hull', pos: [x, 0.62, 0], color: 'glass', points: [-0.235, 0.235].flatMap((u) => [[u, 0, -0.19], [u, 0, 0.25], [u, 0.34, -0.19], [u, 0.08, 0.25]]) });
    n.push(along([x, 0.955, -0.17], [x, 0.71, 0.22], 0.4, 0.02, sweet[(i * 3 + 1) % 8], flat), drawn(x - 0.1, 0.2, x + 0.1, 0.215, 0.3, 0.42, 'label'));
  }
  for (const [r, y] of [[0, 1.07], [1, 1.7]]) for (let i = 0; i < 10; i++) {
    const x = -1.305 + i * 0.29, full = 0.2 + ((i * 7 + r * 3) % 4) * 0.07;
    n.push(cyl(x, y, -0.07, 0.085, 0.05, 'steel', { radiusTop: 0.11 }), cyl(x, y + 0.05, -0.07, 0.11, full, sweet[(i * 3 + r * 5) % 8]), cyl(x, y + 0.05 + full, -0.07, 0.108, 0.46 - full, 'glass'), cyl(x, y + 0.51, -0.07, 0.118, 0.035, 'steel'));
  }
  add('candy-wall', 'Wall of sweets', ['store'], { back: '#e0d8c6', wood: '#8a5f45', red: '#a8382c', glass: '#c6d6d6', steel: '#a5adb0', label: '#eadfc8', butter: '#d9b04a', mint: '#8fbf9a', cocoa: '#5f3f30', orange: '#cf7a3a', violet: '#7d5a94', white: '#e6e0d3', pink: '#d4849a' }, n);
}

// Two sweet barrels, 0.7 across each, heaped with wrapped sweets and a scoop stuck in.
{
  const n = [];
  for (const [x, z, c, d] of [[-0.36, -0.06, 'red', 'butter'], [0.36, 0.06, 'mint', 'violet']]) {
    n.push(cyl(x, 0, z, 0.28, 0.4, 'wood', { radiusTop: 0.34, collide: true }), cyl(x, 0.4, z, 0.34, 0.4, 'wood', { radiusTop: 0.29, collide: true }), cyl(x, 0.1, z, 0.308, 0.05, 'iron', { radiusTop: 0.315 }), cyl(x, 0.66, z, 0.318, 0.05, 'iron', { radiusTop: 0.311 }), cyl(x, 0.8, z, 0.27, 0.05, c, { radiusTop: 0.14 }));
    for (let k = 0; k < 9; k++) { const a = k * 2.4, q = 0.07 + (k % 3) * 0.07; n.push(drawn(x + Math.cos(a) * q - 0.025, z + Math.sin(a) * q - 0.025, x + Math.cos(a) * q + 0.025, z + Math.sin(a) * q + 0.025, 0.8, 0.885 - (k % 3) * 0.012, k % 2 ? d : c)); }
    n.push(rod([x + 0.05, 0.83, z], [x + 0.2, 1.02, z + 0.06], 0.03, 'iron'));
  }
  add('candy-barrels', 'Sweet barrels', ['store'], { wood: '#8a5f45', iron: '#3a3d40', red: '#b5443a', butter: '#d9b04a', mint: '#8fbf9a', violet: '#7d5a94' }, n);
}

// A butcher's rail, 2.2 m: four sides of beef on hooks, drip trays under them.
{
  const n = [];
  for (const s of [-1, 1]) n.push(box(s * 1.07 - 0.03, -0.03, s * 1.07 + 0.03, 0.03, 0, 2.3, 'steel'), box(s * 1.07 - 0.03, -0.35, s * 1.07 + 0.03, 0.35, 0, 0.05, 'steel'));
  n.push(box(-1.1, -0.035, 1.1, 0.035, 2.23, 2.3, 'steel'), box(-1, -0.3, 1, 0.3, 0.05, 0.09, 'tray'));
  for (let i = 0; i < 4; i++) {
    const x = -0.78 + i * 0.52, t = (i % 2) * 0.05;
    n.push(rod([x, 2.02, 0], [x, 2.24, 0], 0.022, 'steel'), rod([x, 2.02, 0], [x, 1.98, 0.05], 0.022, 'steel'));
    // the shank at the hook, the heavy leg, the ribs, the neck
    for (const [y, h, a, b] of [[1.84, 0.2, [0.1, 0.1], [0.04, 0.045]], [1.45 - t, 0.39 + t, [0.16, 0.22], [0.1, 0.1]], [0.85 - t, 0.6, [0.13, 0.25], [0.16, 0.22]], [0.5 - t, 0.35, [0.07, 0.12], [0.13, 0.25]]]) n.push(loft(x, y, 0, h, a, b, y > 1.8 ? 'fat' : i % 2 ? 'beef' : 'aged'));
    n.push(loft(x, 0.88 - t, 0.235, 0.55, [0.06, 0.03], [0.07, 0.01], 'fat', -0.02));
    for (let k = 0; k < 4; k++) n.push(drawn(x + (k % 2 ? 0.1 : -0.15), -0.16, x + (k % 2 ? 0.15 : -0.1), 0.16, 0.94 - t + k * 0.11, 0.97 - t + k * 0.11, 'fat'));
  }
  add('meat-rail', 'Meat rail', ['store', 'kitchen'], { steel: '#8f989c', tray: '#a5adb0', beef: '#8a3f38', aged: '#6a2f2c', fat: '#d3bfa3' }, n);
}

// A conservator's drying rack, 2 m: shallow mesh trays on a steel frame, three high, a lamp over the top one.
{
  const n = [];
  for (const x of [-0.97, 0.97]) for (const z of [-0.33, 0.33]) n.push(box(x - 0.025, z - 0.025, x + 0.025, z + 0.025, 0, z < 0 ? 1.5 : 0.95, 'frame'));
  for (const y of [0.25, 0.58, 0.91]) {
    n.push(box(-0.945, -0.33, 0.945, 0.33, y, y + 0.02, 'mesh'));
    for (const z of [-0.345, 0.325]) n.push(drawn(-0.945, z, 0.945, z + 0.02, y - 0.01, y + 0.07, 'wood'));
    for (const x of [-0.94, -0.01, 0.92]) n.push(drawn(x, -0.325, x + 0.02, 0.325, y + 0.02, y + 0.06, 'wood'));
  }
  n.push(box(-0.945, -0.345, 0.945, -0.315, 1.46, 1.5, 'frame'));
  for (const x of [-0.5, 0.5]) n.push(rod([x, 1.48, -0.33], [x, 1.42, 0], 0.025, 'frame'), drawn(x - 0.3, -0.07, x + 0.3, 0.07, 1.35, 1.42, 'frame'), drawn(x - 0.27, -0.05, x + 0.27, 0.05, 1.335, 1.35, 'lamp'));
  add('drying-rack', 'Drying rack', ['store', 'workshop'], { frame: '#5f676c', mesh: '#8b9294', wood: '#8a6a4c', lamp: '#f3ecd6' }, n);
}

const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(files.length, 'prefabs');
