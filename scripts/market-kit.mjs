// Night market stalls, written into content/prefabs: a grill, a noodle bar, a drinks stall and
// a popcorn stall. One timber frame under a striped tent roof, each with its own trade built
// in. Origin on the floor under the middle, the counter facing +z, a way in at the back's +x
// end. Recolor `canvas`. None holds loot, and nothing on a counter is small enough to pass for it.
// Three more are as an evacuated market leaves them: the grill with its front let down, the drinks
// stall with its front posts snapped and its roof over the counter, the noodle bar's stools kicked over.
//
//   node scripts/market-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const cyl = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, sides: 10, color, collide: false, ...extra });
const hull = (color, points) => ({ type: 'hull', pos: [0, 0, 0], color, points });
const BASE = { timber: '#6b4c35', 'timber-dark': '#4a3425', plank: '#8f6b48', top: '#b08a5c', canvas: '#a8382c', stripe: '#ead9b8', board: '#2f2620', icon: '#f0dfb4', glow: '#f6c66a', iron: '#2b2e31' };

const ICONS = {
  flame: ['....#....', '....##...', '...###...', '..####.#.', '.#######.', '.###.###.', '.##...##.', '..##.##..', '...###...'],
  bowl: ['......#.#', '.....#.#.', '....#.#..', '#########', '#########', '.#######.', '.#######.', '..#####..', '...###...'],
  cup: ['......##.', '.....#...', '#########', '.#######.', '.#.....#.', '.#.....#.', '.#######.', '..#####..', '..#####..'],
  corn: ['..##.##..', '.#######.', '#########', '.........', '##.###.##', '##.###.##', '.#.###.#.', '.#.###.#.', '.#.###.#.'],
};

/** The stall every trade shares: 3.6 m along x, 2.7 m deep under its roof. */
function frame(icon, state) {
  if (state === 'down') return fallen(icon);
  const n = [];
  const [X, F, B] = [1.7, 1.1, -1.1];
  for (const x of [-X, X]) {
    for (const z of [F, B]) n.push(box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 2.4, 'timber'));
    n.push(drawn(x - 0.05, B, x + 0.05, F, 2.3, 2.415, 'timber-dark'));
    // knee braces under the front beam, and the king post that carries the ridge
    n.push(along([x - Math.sign(x) * 0.02, 1.95, F], [x - Math.sign(x) * 0.45, 2.36, F], 0.07, 0.08, 'timber-dark'));
    n.push(drawn(x - 0.04, -0.04, x + 0.04, 0.04, 2.41, 3.02, 'timber'));
  }
  n.push(drawn(-X, F - 0.05, X, F + 0.05, 2.31, 2.43, 'timber-dark'), drawn(-X, B - 0.05, X, B + 0.05, 2.31, 2.43, 'timber-dark'));
  n.push(drawn(-1.86, -0.05, 1.86, 0.05, 3, 3.09, 'timber-dark'));
  // the roof: seven stripes a slope, each with its own pointed tail over the counter
  const w = 3.92 / 7;
  for (let i = 0; i < 7; i++) {
    const [a, b] = [-1.96 + i * w, -1.96 + (i + 1) * w];
    const c = i % 2 ? 'stripe' : 'canvas';
    for (const s of [-1, 1]) {
      n.push(hull(c, [[a, 3.12, 0], [b, 3.12, 0], [a, 3.17, 0], [b, 3.17, 0], [a, 2.42, s * 1.45], [b, 2.42, s * 1.45], [a, 2.47, s * 1.45], [b, 2.47, s * 1.45]]));
      n.push(hull(c, [[a, 2.46, s * 1.42], [b, 2.46, s * 1.42], [a, 2.46, s * 1.46], [b, 2.46, s * 1.46], [a, 2.3, s * 1.42], [b, 2.3, s * 1.42], [a, 2.3, s * 1.46], [b, 2.3, s * 1.46], [(a + b) / 2, 2.17, s * 1.44]]));
    }
  }
  // the counter: boarded front on a plinth, a thick worn top with a lip, a flap end at −x
  n.push(box(-1.64, 0.72, 1.64, 1.2, 0, 0.94, 'plank'), box(-1.74, 0.62, 1.74, 1.34, 0.94, 1.02, 'top'));
  n.push(drawn(-1.66, 1.2, 1.66, 1.24, 0, 0.14, 'timber-dark'), drawn(-1.66, 1.2, 1.66, 1.235, 0.8, 0.94, 'timber-dark'));
  for (let i = 0; i < 6; i++) n.push(drawn(-1.4 + i * 0.56 - 0.02, 1.2, -1.4 + i * 0.56 + 0.02, 1.215, 0.14, 0.8, 'timber-dark'));
  n.push(box(-1.64, -0.55, -1.2, 0.72, 0, 0.94, 'plank'), box(-1.7, -0.6, -1.14, 0.62, 0.94, 1.02, 'top'));
  // the back: boards to the beam, short of the way in
  n.push(box(-1.64, -1.13, 0.45, -1.07, 0, 2.31, 'plank'), box(0.4, -1.16, 0.52, -1.04, 0, 2.31, 'timber'));
  for (const y of [0.5, 1.5]) n.push(drawn(-1.64, -1.07, 0.4, -1.03, y, y + 0.12, 'timber-dark'), drawn(-1.64, -1.17, 0.4, -1.13, y, y + 0.12, 'timber-dark'));
  // the picture board over the front, on two posts from the beam
  for (const x of [-0.5, 0.5]) n.push(drawn(x - 0.035, 1.05, x + 0.035, 1.12, 2.4, 3.3, 'timber'));
  n.push(drawn(-0.62, 1.12, 0.62, 1.19, 2.62, 3.72, 'timber'), drawn(-0.55, 1.19, 0.55, 1.215, 2.69, 3.65, 'board'));
  ICONS[icon].forEach((row, r) => {
    for (const q of row.matchAll(/#+/g)) n.push(drawn(-0.41 + q.index * 0.091, 1.215, -0.41 + (q.index + q[0].length) * 0.091, 1.24, 3.5 - r * 0.091, 3.591 - r * 0.091, 'icon'));
  });
  if (state === 'shut') {
    // the front let down from the eaves and lashed: stripes to knee height, a batten along the foot
    for (let i = 0; i < 7; i++) n.push(drawn(-1.72 + i * (3.44 / 7), 1.385, -1.72 + (i + 1) * (3.44 / 7), 1.41, 0.5, 2.44, i % 2 ? 'stripe' : 'canvas'));
    n.push(drawn(-1.76, 1.37, 1.76, 1.425, 0.44, 0.5, 'timber-dark'), drawn(-1.72, 1.41, 1.72, 1.43, 1.3, 1.33, 'iron'));
    return n;
  }
  // paper lanterns under the front corners
  for (const x of [-1.42, 1.42]) n.push(drawn(x - 0.012, 1.248, x + 0.012, 1.272, 2.18, 2.44, 'iron'), cyl(x, 1.88, 1.26, 0.09, 0.3, 'glow', { sides: 8 }), cyl(x, 1.95, 1.26, 0.135, 0.16, 'glow', { sides: 8 }), cyl(x, 2.17, 1.26, 0.07, 0.03, 'iron', { sides: 8 }), cyl(x, 1.85, 1.26, 0.07, 0.03, 'iron', { sides: 8 }));
  return n;
}
/** The same stall with both front posts snapped: the back stands, the roof slopes over the counter to the ground. */
function fallen(icon) {
  const n = [];
  const [X, F, B] = [1.7, 1.1, -1.1];
  for (const x of [-X, X]) {
    n.push(box(x - 0.06, B - 0.06, x + 0.06, B + 0.06, 0, 2.4, 'timber'), box(x - 0.06, F - 0.06, x + 0.06, F + 0.06, 0, x > 0 ? 0.62 : 0.94, 'timber'));
    n.push(hull('timber', [[x - 0.06, x > 0 ? 0.62 : 0.94, F - 0.06], [x + 0.06, x > 0 ? 0.62 : 0.94, F - 0.06], [x - 0.06, x > 0 ? 0.62 : 0.94, F + 0.06], [x + 0.06, x > 0 ? 0.62 : 0.94, F + 0.06], [x - 0.02, x > 0 ? 0.78 : 1.12, F - 0.05]]));
  }
  n.push(drawn(-X, B - 0.05, X, B + 0.05, 2.31, 2.43, 'timber-dark'));
  // the counter and the boarded back, as they stood
  n.push(box(-1.64, 0.72, 1.64, 1.2, 0, 0.94, 'plank'), box(-1.74, 0.62, 1.74, 1.34, 0.94, 1.02, 'top'), drawn(-1.66, 1.2, 1.66, 1.24, 0, 0.14, 'timber-dark'));
  n.push(box(-1.64, -0.55, -1.2, 0.72, 0, 0.94, 'plank'), box(-1.7, -0.6, -1.14, 0.62, 0.94, 1.02, 'top'));
  n.push(box(-1.64, -1.13, 0.45, -1.07, 0, 2.31, 'plank'), box(0.4, -1.16, 0.52, -1.04, 0, 2.31, 'timber'));
  for (const y of [0.5, 1.5]) n.push(drawn(-1.64, -1.07, 0.4, -1.03, y, y + 0.12, 'timber-dark'), drawn(-1.64, -1.17, 0.4, -1.13, y, y + 0.12, 'timber-dark'));
  // the canvas: back edge on its beam, sagging to the counter's lip, then down to the paving; lower to the +x side
  const w = 3.92 / 7;
  const line = [[2.47, -1.45], [2.3, -0.6], [1.86, 0.5], [1.6, 1.36], [0.03, 1.78]];
  const at = (x, k) => [line[k][0] - (k > 0 && k < 4 ? ((x + 1.96) / 3.92) * 0.1 * k : 0), line[k][1] + (k === 4 ? Math.sin(x * 2.3) * 0.09 : 0)];
  for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) {
    const [a, b] = [-1.96 + i * w, -1.96 + (i + 1) * w];
    const t = k === 3 ? [0, 0.045] : [0.05, 0];
    n.push(hull(i % 2 ? 'stripe' : 'canvas', [[a, k], [b, k], [a, k + 1], [b, k + 1]].flatMap(([x, q]) => { const [y, z] = at(x, q); return [[x, y, z], [x, y + t[0], z + t[1]]]; }).map((p) => p.map((v) => Math.round(v * 1000) / 1000))));
  }
  n.push(drawn(-1.66, -1.475, 1.66, -1.45, 2.28, 2.47, 'canvas'));
  // what came down with it: the front beam and the picture board, flat on the paving
  n.push({ ...drawn(-1.5, 2.1, 1.5, 2.2, 0, 0.1, 'timber-dark'), yaw: 7 });
  n.push(drawn(-0.62, 2.45, 0.62, 3.55, 0, 0.07, 'timber'), drawn(-0.55, 2.52, 0.55, 3.48, 0.07, 0.09, 'board'));
  ICONS[icon].forEach((row, r) => {
    for (const q of row.matchAll(/#+/g)) n.push(drawn(-0.41 + q.index * 0.091, 2.6 + r * 0.091, -0.41 + (q.index + q[0].length) * 0.091, 2.691 + r * 0.091, 0.09, 0.105, 'icon'));
  });
  return n;
}
const add = (id, name, icon, colors, nodes, state) => prefabs.push({ formatVersion: 3, id, name, tags: ['food', 'street'], colors: { ...BASE, ...colors }, nodes: [...frame(icon, state), ...nodes] });

// The grill: a coal bed let into the counter, and a range with a hood whose flue clears the roof.
{
  const n = [box(-0.9, 0.68, 1.3, 1.16, 1.02, 1.24, 'steel'), drawn(-0.83, 0.74, 1.23, 1.1, 1.24, 1.25, 'coal')];
  for (let i = 0; i < 5; i++) n.push(drawn(-0.76 + i * 0.41, 0.79 + (i % 2) * 0.09, -0.5 + i * 0.41, 0.97 + (i % 2) * 0.09, 1.25, 1.27, 'ember'));
  for (let i = 0; i < 12; i++) n.push(drawn(-0.79 + i * 0.179, 0.7, -0.76 + i * 0.179, 1.14, 1.29, 1.31, 'steel'));
  for (const z of [0.7, 1.12]) n.push(drawn(-0.9, z, 1.3, z + 0.03, 1.24, 1.31, 'steel'));
  n.push(box(-1.05, -1.02, 0.2, -0.45, 0, 0.92, 'steel'), drawn(-1.08, -1.03, 0.23, -0.42, 0.92, 0.97, 'iron'), drawn(-0.95, -0.45, 0.1, -0.43, 0.25, 0.72, 'iron'), drawn(-0.85, -0.43, 0, -0.39, 0.74, 0.78, 'top'));
  n.push(hull('steel', [[-1.1, 1.75, -1.03], [0.25, 1.75, -1.03], [-1.1, 1.75, -0.35], [0.25, 1.75, -0.35], [-1.1, 1.88, -1.03], [0.25, 1.88, -1.03], [-1.1, 1.88, -0.35], [0.25, 1.88, -0.35], [-0.6, 2.3, -0.9], [-0.25, 2.3, -0.9], [-0.6, 2.3, -0.6], [-0.25, 2.3, -0.6]]));
  n.push(cyl(-0.425, 2.28, -0.75, 0.13, 1.45, 'iron'), cyl(-0.425, 3.73, -0.75, 0.22, 0.1, 'iron', { radiusTop: 0.08 }));
  add('market-stall-grill', 'Market stall, grill', 'flame', { canvas: '#a8382c', steel: '#8b9094', coal: '#231d1b', ember: '#ef6a2c' }, n);
  add('market-stall-grill-shut', 'Market stall, grill, shut', 'flame', { canvas: '#a8382c', steel: '#8b9094', coal: '#231d1b', ember: '#3a322e' }, n, 'shut');
}
// The noodle bar: two great pots in the counter, a tower of steamers, three stools before it.
{
  const n = [];
  for (const x of [-0.55, 0.25]) n.push(cyl(x, 1.02, 0.95, 0.3, 0.4, 'steel', { sides: 12, collide: true }), cyl(x, 1.4, 0.95, 0.325, 0.05, 'iron', { sides: 12 }), cyl(x, 1.45, 0.95, 0.3, 0.05, 'top', { sides: 12, radiusTop: 0.26 }), drawn(x - 0.12, 0.92, x + 0.12, 0.98, 1.5, 1.56, 'timber-dark'));
  for (let i = 0; i < 4; i++) n.push(cyl(1.08, 1.02 + i * 0.17, 0.95, 0.29, 0.13, 'bamboo', { sides: 12, collide: true }), cyl(1.08, 1.15 + i * 0.17, 0.95, 0.31, 0.04, 'top', { sides: 12 }));
  n.push(cyl(1.08, 1.7, 0.95, 0.29, 0.12, 'bamboo', { sides: 12, radiusTop: 0.1 }));
  for (const x of [-1.05, 0, 1.05]) n.push(cyl(x, 0, 1.72, 0.17, 0.04, 'iron'), cyl(x, 0.04, 1.72, 0.04, 0.55, 'iron', { collide: true }), cyl(x, 0.57, 1.72, 0.19, 0.08, 'canvas'));
  // the stove behind, and two cloth curtains over the way in
  n.push(box(-1.05, -1.02, 0.2, -0.45, 0, 0.92, 'steel'), drawn(-1.08, -1.03, 0.23, -0.42, 0.92, 0.97, 'iron'), cyl(-0.42, 0.97, -0.74, 0.18, 0.12, 'iron', { radiusTop: 0.38, sides: 12 }));
  for (const [a, b] of [[0.55, 1.07], [1.11, 1.62]]) n.push(drawn(a, -1.13, b, -1.1, 1.75, 2.31, 'canvas'), drawn(a, -1.135, b, -1.095, 1.74, 1.81, 'stripe'));
  add('market-stall-noodles', 'Market stall, noodle bar', 'bowl', { canvas: '#2f6b69', steel: '#969b9e', bamboo: '#cda566' }, n);
  // the same, left in a hurry: its three stools on their sides before it
  const kept = n.filter((q) => q.pos[2] !== 1.72);
  for (const [x, z, yaw] of [[-1.1, 1.85, 20], [0.15, 2.05, 100], [1.2, 1.8, -35]]) {
    const [s, c] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
    const on = (d, r, h, color) => kept.push({ ...cyl(Math.round((x + s * (d + h / 2)) * 1000) / 1000, 0.19 - h / 2, Math.round((z + c * (d + h / 2)) * 1000) / 1000, r, h, color), pitch: 90, yaw });
    on(0, 0.17, 0.04, 'iron'); on(0.04, 0.04, 0.53, 'iron'); on(0.57, 0.19, 0.08, 'canvas');
  }
  add('market-stall-noodles-left', 'Market stall, noodle bar, left in a hurry', 'bowl', { canvas: '#2f6b69', steel: '#969b9e', bamboo: '#cda566' }, kept);
}
// Drinks: casks racked on their sides behind, and three tall glass coolers on the counter.
{
  const n = [box(-1.1, -1.02, 0.3, -0.42, 0, 0.42, 'timber'), drawn(-1.12, -0.44, 0.32, -0.4, 0.28, 0.43, 'timber-dark')];
  const cask = (x, y) => n.push({ ...cyl(x, y + 0.29 - 0.31, -0.72, 0.29, 0.62, 'plank', { sides: 12 }), pitch: 90 }, ...[-0.98, -0.52].map((z) => ({ ...cyl(x, y + 0.29 - 0.03, z, 0.305, 0.06, 'iron', { sides: 12 }), pitch: 90 })), drawn(x - 0.03, -0.42, x + 0.03, -0.3, y + 0.12, y + 0.18, 'brass'), drawn(x - 0.015, -0.34, x + 0.015, -0.31, y + 0.18, y + 0.26, 'brass'));
  cask(-0.75, 0.42); cask(-0.1, 0.42); cask(-0.425, 0.94);
  n.push(box(-1.05, -1, 0.2, -0.44, 0.42, 1.0, 'plank', { invisible: true, stopsShots: true }));
  [['red', -0.75], ['gold', 0], ['green', 0.75]].forEach(([c, x]) => n.push(box(x - 0.24, 0.76, x + 0.24, 1.14, 1.02, 1.14, 'timber'), cyl(x, 1.14, 0.95, 0.2, 0.44, c, { sides: 12, collide: true }), cyl(x, 1.58, 0.95, 0.215, 0.05, 'iron', { sides: 12 }), cyl(x, 1.63, 0.95, 0.1, 0.05, 'iron', { sides: 12, radiusTop: 0.04 }), drawn(x - 0.025, 1.13, x + 0.025, 1.24, 1.18, 1.23, 'brass')));
  add('market-stall-drinks', 'Market stall, drinks', 'cup', { canvas: '#d9a32f', brass: '#c8a24b', red: '#c0453f', gold: '#e0a63a', green: '#6f9f52' }, n);
  // its coolers went over the counter when the roof came down
  add('market-stall-drinks-down', 'Market stall, drinks, fallen in', 'cup', { canvas: '#d9a32f', brass: '#c8a24b', red: '#c0453f', gold: '#e0a63a', green: '#6f9f52' }, n.filter((q) => q.pos[2] < 0), 'down');
}
// Popcorn: a red and gold machine with its glass full, and sacks of corn behind.
{
  const [x0, x1, z0, z1] = [-0.55, 0.55, 0.7, 1.22];
  const n = [box(x0, z0, x1, z1, 1.02, 1.24, 'red'), drawn(x0 - 0.03, z0 - 0.03, x1 + 0.03, z1 + 0.03, 1.24, 1.28, 'brass'), box(x0 + 0.03, z0 + 0.03, x1 - 0.03, z1 - 0.03, 1.28, 1.95, 'red', { invisible: true })];
  for (const x of [x0 + 0.02, x1 - 0.02]) for (const z of [z0 + 0.02, z1 - 0.02]) n.push(drawn(x - 0.025, z - 0.025, x + 0.025, z + 0.025, 1.28, 1.95, 'brass'));
  n.push(hull('corn', [[-0.5, 1.28, 0.74], [0.5, 1.28, 0.74], [-0.5, 1.28, 1.18], [0.5, 1.28, 1.18], [-0.5, 1.45, 0.76], [0.5, 1.42, 0.76], [-0.5, 1.4, 1.16], [0.5, 1.47, 1.16], [-0.12, 1.62, 0.95], [0.22, 1.58, 1]]));
  n.push(drawn(-0.015, 0.945, 0.015, 0.975, 1.85, 1.95, 'iron'), cyl(0, 1.7, 0.96, 0.17, 0.16, 'steel', { radiusTop: 0.19 }));
  n.push(drawn(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, 1.95, 2.02, 'brass'), hull('red', [[-0.58, 2.02, 0.67], [0.58, 2.02, 0.67], [-0.58, 2.02, 1.25], [0.58, 2.02, 1.25], [-0.34, 2.2, 0.84], [0.34, 2.2, 0.84], [-0.34, 2.2, 1.08], [0.34, 2.2, 1.08]]));
  // sacks of corn, slumped against the back boards
  for (const [x, y, z, w] of [[-0.75, 0, -0.72, 0.62], [-0.05, 0, -0.75, 0.6], [-0.42, 0.5, -0.76, 0.6]]) n.push({ ...box(x - w / 2, z - 0.24, x + w / 2, z + 0.24, y, y + 0.5, 'sack'), bulge: [0.05, 0.05, 0, 0.04, 0.05, 0.05] }, drawn(x - 0.17, z + 0.27, x + 0.17, z + 0.3, y + 0.17, y + 0.35, 'red'));
  add('market-stall-popcorn', 'Market stall, popcorn', 'corn', { canvas: '#7a3f8a', red: '#b5302a', brass: '#d8b04e', corn: '#f3e2a6', steel: '#9aa0a3', sack: '#b89c6e' }, n);
}
const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(`market-kit: ${files.length} prefabs`);
