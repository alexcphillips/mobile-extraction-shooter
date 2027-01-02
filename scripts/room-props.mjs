// The furniture the user's notes on Downtown asked to have redrawn so it reads as what it is
// (docs/props.md → Room furniture), written into content/prefabs over the older versions:
//   stock and packing   carton-flow-rack, packing-bench, roll-cage, pick-rack
//   shops               glass-counter (real glass, loose finds inside), jewel-showcase (bulletproof,
//                       never opens), promo-table, display-partition, clothes-rail
//   guns and armor      gun-wall-rack, rifle-rack, vest-stand: empty, their loose spots hang the find
//   rooms               potted-plant, armchair, tv-unit, double-vanity, salon-station
// Each keeps the footprint and the cover its older version had, so the maps that use it don't move
// (the TV unit alone grew). Origin on the floor under the middle, front on +z.
//
//   node scripts/room-props.mjs [--dry-run]
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A solid box by its ends; `d` the same, drawn only. */
const b = (x0, x1, y0, y1, z0, z1, color, more = {}) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...more });
const d = (x0, x1, y0, y1, z0, z1, color, more = {}) => b(x0, x1, y0, y1, z0, z1, color, { collide: false, ...more });
/** A drawn box by its middle (x, z) and bottom. */
const at = (x, y, z, w, h, dp, color, more) => d(x - w / 2, x + w / 2, y, y + h, z - dp / 2, z + dp / 2, color, more);
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y), r3(z)], radius, height: r3(height), sides: 10, color, collide: false, ...more });
/** Cylinders lying along x and along z, their middle at (x, yc, z). */
const lieX = (x, yc, z, radius, length, color, more) => cyl(x, yc - length / 2, z, radius, length, color, { roll: 90, ...more });
const lieZ = (x, yc, z, radius, length, color, more) => cyl(x, yc - length / 2, z, radius, length, color, { pitch: 90, ...more });
const span = (n, from, to) => Array.from({ length: n }, (_, i) => r3(from + ((to - from) * i) / Math.max(1, n - 1)));
/** A taped carton: its tape runs over the top and down both ends, a label on the front. */
const carton = (x, y, z, w, h, dp, color = 'carton', label = true) => [
  b(x - w / 2, x + w / 2, y, y + h, z - dp / 2, z + dp / 2, color),
  at(x, y + 0.006, z, 0.05, h - 0.002, dp + 0.008, 'tape'),
  ...(label ? [at(x + w * 0.27, y + h * 0.42, z + dp / 2 + 0.002, w * 0.26, h * 0.3, 0.006, 'label')] : []),
];
/** A plastic tote with a rim and a hand hole. */
const tote = (x, y, z, w, h, dp) => [
  b(x - w / 2 + 0.02, x + w / 2 - 0.02, y, y + h - 0.04, z - dp / 2 + 0.02, z + dp / 2 - 0.02, 'tote'),
  at(x, y + h - 0.05, z, w, 0.05, dp, 'tote-rim'), at(x, y + h - 0.16, z + dp / 2 - 0.018, w * 0.34, 0.05, 0.008, 'tote-dark'),
];
const prefabs = [];
const add = (id, name, tags, colors, nodes, more = {}) => prefabs.push({ formatVersion: 3, id, name, tags, front: 0, ...more, colors, nodes });
const CARTON = { carton: '#b08f60', 'carton-dark': '#987849', tape: '#cdb98c', label: '#e8e3d4' };

// ---------------------------------------------------------------- stock and packing
// Four sloping levels of rollers between steel frames, cartons and totes run down to the front.
{
  const n = [];
  for (const x of [-1.17, 1.17]) {
    for (const z of [-0.41, 0.41]) n.push(b(x - 0.03, x + 0.03, 0, 2.3, z - 0.035, z + 0.035, 'frame'));
    for (const y of [0.12, 1.1, 2.18]) n.push(d(x - 0.02, x + 0.02, y, y + 0.05, -0.38, 0.38, 'frame'));
    for (const s of [-1, 1]) n.push({ ...at(x, 0.62 + (s > 0 ? 0.53 : 0), 0, 0.025, 0.035, 0.88, 'frame'), pitch: s * 34 });
  }
  const loads = [
    [['t', 0.42, 0.3], ['t', 0.42, 0.3], ['c', 0.5, 0.36], ['c', 0.44, 0.28], ['c', 0.34, 0.34]],
    [['c', 0.38, 0.3], ['c', 0.38, 0.3], ['d', 0.56, 0.38], ['t', 0.42, 0.3], ['d', 0.36, 0.26]],
    [['d', 0.5, 0.3], ['c', 0.32, 0.38], ['c', 0.32, 0.38], ['c', 0.5, 0.26], ['t', 0.42, 0.3]],
    [['c', 0.6, 0.32], ['d', 0.42, 0.36], ['c', 0.5, 0.24], ['d', 0.44, 0.34]],
  ];
  loads.forEach((row, k) => {
    const y = 0.2 + k * 0.52, gap = (2.2 - row.reduce((s, c) => s + c[1], 0)) / row.length;
    n.push(b(-1.14, 1.14, y - 0.06, y - 0.02, -0.4, 0.4, 'frame'), d(-1.14, 1.14, y - 0.075, y + 0.035, 0.4, 0.43, 'lip'));
    for (const z of [-0.3, -0.1, 0.1, 0.3]) n.push(lieX(0, y - 0.012, z, 0.018, 2.26, 'roller', { sides: 6 }));
    let x = -1.1;
    for (const [kind, w, h] of row) { const c = x + gap / 2 + w / 2; n.push(...(kind === 't' ? tote(c, y + 0.006, 0, w, h, 0.72) : carton(c, y + 0.006, 0.01, w, h, 0.72, kind === 'd' ? 'carton-dark' : 'carton'))); x += w + gap; }
  });
  n.push(d(-1.2, 1.2, 2.25, 2.31, -0.45, 0.45, 'frame'));
  add('carton-flow-rack', 'Carton-flow rack', ['industrial', 'store'], { frame: '#4d6376', lip: '#b9743c', roller: '#a4abaf', ...CARTON, tote: '#476c86', 'tote-rim': '#3a5a70', 'tote-dark': '#25394a' }, n, { instanced: true });
}

// Where orders are boxed: a roll of brown paper with its cutter over the bench, flat cartons
// stood in a divider below, one box open half filled. The packer stands at +z.
{
  const n = [b(-1, 1, 0.83, 0.9, -0.45, 0.45, 'top'), d(-1.005, 1.005, 0.84, 0.885, 0.45, 0.462, 'edge'), b(-0.95, 0.95, 0.16, 0.2, -0.4, 0.4, 'frame')];
  for (const x of [-0.95, 0.95]) {
    for (const z of [-0.4, 0.4]) n.push(d(x - 0.03, x + 0.03, 0.02, 0.83, z - 0.03, z + 0.03, 'frame'), cyl(x, 0, z, 0.045, 0.02, 'foot'));
    n.push(d(x - 0.02, x + 0.02, 0.7, 0.76, -0.37, 0.37, 'frame'), b(x - 0.03, x + 0.03, 0.9, 1.95, -0.445, -0.385, 'frame'));
    n.push({ ...at(x, 1.53, -0.27, 0.025, 0.03, 0.34, 'frame'), pitch: -35 });
  }
  // the back board and the shelf over it, with its flat-packed cartons
  n.push(b(-0.92, 0.92, 0.96, 1.5, -0.43, -0.405, 'board'), b(-0.98, 0.98, 1.62, 1.65, -0.45, -0.12, 'frame'), d(-0.98, 0.98, 1.65, 1.71, -0.135, -0.12, 'frame'));
  for (let i = 0; i < 5; i++) n.push(at(-0.5 + (i % 2) * 0.02, 1.652 + i * 0.022, -0.29, 0.84, 0.02, 0.28, i % 2 ? 'carton-dark' : 'carton'));
  n.push(...carton(0.5, 1.652, -0.29, 0.5, 0.24, 0.3));
  // the paper: the roll between two brackets, its loose end over the cutter bar
  n.push(lieX(0.25, 1.24, -0.27, 0.12, 1.1, 'paper', { sides: 14 }), lieX(0.25, 1.24, -0.27, 0.035, 1.24, 'foot'));
  for (const x of [-0.34, 0.84]) n.push(d(x - 0.012, x + 0.012, 1.12, 1.34, -0.41, -0.22, 'frame'));
  n.push(d(-0.28, 0.78, 0.98, 1.24, -0.157, -0.152, 'paper'), d(-0.32, 0.82, 0.99, 1.02, -0.175, -0.135, 'steel'));
  // the open box: four walls, paper stuffed in it, its flaps folded out
  const [x0, x1, z0, z1] = [-0.72, -0.18, -0.2, 0.24];
  n.push(b(x0 + 0.012, x1 - 0.012, 0.9, 1.0, z0 + 0.012, z1 - 0.012, 'carton-dark'), d(x0, x1, 0.9, 1.2, z0, z0 + 0.012, 'carton'), d(x0, x1, 0.9, 1.2, z1 - 0.012, z1, 'carton'), d(x0, x0 + 0.012, 0.9, 1.2, z0 + 0.012, z1 - 0.012, 'carton'), d(x1 - 0.012, x1, 0.9, 1.2, z0 + 0.012, z1 - 0.012, 'carton'));
  n.push({ ...at(x0 - 0.075, 1.15, 0.02, 0.17, 0.01, 0.42, 'carton'), roll: 35 }, { ...at(x1 + 0.075, 1.15, 0.02, 0.17, 0.01, 0.42, 'carton'), roll: -35 }, { ...at(-0.45, 1.15, z1 + 0.07, 0.52, 0.01, 0.16, 'carton'), pitch: 35 });
  for (const [x, z, s, yaw] of [[-0.58, -0.06, 0.2, 20], [-0.36, 0.06, 0.22, 50], [-0.5, 0.1, 0.16, -15], [-0.32, -0.1, 0.15, 5]]) n.push({ ...at(x, 1.0, z, s, 0.13, s * 0.8, 'paper'), top: [s * 0.5, s * 0.3], yaw });
  // the scale let into the top, and the bins below
  n.push(d(0.16, 0.72, 0.9, 0.915, -0.08, 0.36, 'steel'), d(0.14, 0.74, 0.895, 0.907, -0.1, 0.38, 'foot'));
  for (const x of [-0.8, -0.45, -0.1]) n.push(d(x - 0.012, x + 0.012, 0.2, 0.72, -0.36, 0.34, 'frame'));
  for (const [x, t] of [[-0.74, 0], [-0.68, 1], [-0.62, 0], [-0.55, 1], [-0.38, 1], [-0.32, 0], [-0.25, 1], [-0.18, 0]]) n.push(b(x - 0.022, x + 0.022, 0.2, t ? 0.62 : 0.68, -0.32, 0.3, t ? 'carton-dark' : 'carton'));
  n.push(...carton(0.24, 0.2, 0, 0.52, 0.4, 0.62), ...carton(0.7, 0.2, 0.02, 0.34, 0.3, 0.56, 'carton-dark'));
  // turned about: the box at the right hand, the scale clear at the left, where Calder's sorting room has its loot
  for (const k of n) { k.pos[0] = r3(-k.pos[0]); for (const t of ['yaw', 'roll']) if (k[t]) k[t] = -k[t]; if (k.lean) k.lean = [-k.lean[0], k.lean[1]]; }
  add('packing-bench', 'Packing bench', ['industrial', 'store'], { frame: '#5f6c77', foot: '#2b2f33', top: '#b39a72', edge: '#8d7752', board: '#8f979b', paper: '#c4a878', steel: '#a9b0b4', ...CARTON }, n);
}

// A tall cage on casters, barred on three sides and strapped across the front, full of parcels.
{
  const n = [b(-0.4, 0.4, 0.13, 0.17, -0.35, 0.35, 'metal-dark')];
  for (const x of [-0.38, 0.38]) {
    for (const z of [-0.33, 0.33]) n.push(cyl(x, 0.17, z, 0.018, 1.56, 'metal-dark', { sides: 6 }), lieX(x * 0.93, 0.055, z * 0.93, 0.055, 0.035, 'wheel'), at(x * 0.93, 0.06, z * 0.93, 0.055, 0.07, 0.05, 'metal'));
    for (const y of [0.55, 1.12]) n.push(at(x, y, 0, 0.014, 0.018, 0.66, 'metal'));
    n.push(at(x, 1.71, 0, 0.032, 0.032, 0.69, 'metal-dark'));
    for (const z of [-0.2, -0.07, 0.07, 0.2]) n.push(at(x, 0.17, z, 0.012, 1.55, 0.012, 'metal'));
  }
  n.push(at(0, 1.71, -0.33, 0.76, 0.032, 0.032, 'metal-dark'));
  for (const y of [0.55, 1.12]) n.push(at(0, y, -0.33, 0.76, 0.018, 0.014, 'metal'));
  for (const x of [-0.25, -0.125, 0, 0.125, 0.25]) n.push(at(x, 0.17, -0.33, 0.012, 1.55, 0.012, 'metal'));
  n.push(...carton(-0.02, 0.17, -0.01, 0.66, 0.42, 0.56, 'load'), ...carton(-0.17, 0.592, 0, 0.34, 0.36, 0.52, 'load-dark'), ...carton(0.175, 0.592, -0.01, 0.32, 0.44, 0.54, 'load'), ...carton(-0.165, 0.954, -0.02, 0.35, 0.3, 0.5, 'load', false), ...carton(0.17, 1.034, 0, 0.3, 0.3, 0.48, 'load-dark'), ...carton(-0.14, 1.256, -0.01, 0.4, 0.3, 0.46, 'load-dark'));
  for (const y of [0.78, 1.3]) n.push(at(0, y, 0.338, 0.77, 0.045, 0.006, 'strap'), at(0.24, y - 0.01, 0.344, 0.07, 0.065, 0.012, 'metal-dark'));
  add('roll-cage', 'Roll cage', ['industrial'], { metal: '#99a0a4', 'metal-dark': '#62696e', load: '#b7976a', 'load-dark': '#9c7d4f', wheel: '#26282b', strap: '#3f5f86', tape: CARTON.tape, label: CARTON.label }, n);
}

// A bay of pallet racking: two pallets of cartons stacked in courses, wrapped loads over them.
{
  const n = [];
  for (const x of [-1.17, 1.17]) {
    for (const z of [-0.54, 0.54]) n.push(b(x - 0.035, x + 0.035, 0, 2.6, z - 0.035, z + 0.035, 'frame'), at(x, 0, z, 0.13, 0.015, 0.13, 'frame'));
    for (const y of [0.3, 1.3, 2.3]) n.push(at(x, y, 0, 0.03, 0.04, 1.02, 'frame'));
    for (const [y, s] of [[0.8, 1], [1.8, -1]]) n.push({ ...at(x, y, 0, 0.025, 0.035, 1.36, 'frame'), pitch: s * 42 });
  }
  for (const y of [1.4, 2.5]) for (const z of [-0.54, 0.54]) n.push(d(-1.135, 1.135, y, y + 0.11, z - 0.025, z + 0.025, 'beam'));
  n.push(b(-1.13, 1.13, 1.47, 1.505, -0.51, 0.51, 'deck'));
  const pallet = (x, y) => [b(x - 0.52, x + 0.52, y + 0.1, y + 0.13, -0.52, 0.52, 'pallet'), ...[-0.47, 0, 0.47].map((o) => at(x + o, y, 0, 0.09, 0.1, 1.04, 'pallet-dark')), ...[-0.48, 0.48].map((z) => at(x, y, z, 1.04, 0.022, 0.1, 'pallet'))];
  const stack = (x, y, rows, h, colors) => Array.from({ length: rows }, (_, k) => {
    const w = k % 2 ? [0.32, 0.64] : [0.48, 0.48], left = x - 0.485;
    return w.flatMap((v, i) => carton(left + (i ? w[0] + 0.01 : 0) + v / 2, y + k * (h + 0.004), 0, v, h, 0.98, colors[(k + i) % 2], i === k % 2));
  }).flat();
  n.push(...pallet(-0.57, 0), ...pallet(0.57, 0), ...stack(-0.57, 0.13, 3, 0.4, ['carton', 'carton']), ...stack(0.57, 0.13, 3, 0.36, ['carton-dark', 'carton-dark']));
  n.push(...carton(-0.78, 1.505, 0, 0.6, 0.5, 0.94), ...carton(-0.8, 2.01, 0, 0.5, 0.3, 0.84, 'carton-dark'), ...carton(-0.16, 1.505, 0, 0.5, 0.78, 0.96, 'carton-dark'));
  for (const [x, y] of [[0.36, 1.505], [0.36, 1.825], [0.84, 1.505], [0.84, 1.825]]) n.push(...tote(x, y, 0, 0.44, 0.31, 0.92));
  n.push(d(-0.16, 0.16, 1.41, 1.5, 0.565, 0.571, 'label'));
  add('pick-rack', 'Pick rack', ['industrial', 'structure'], { frame: '#59656e', beam: '#b9743c', deck: '#9aa1a5', pallet: '#a5855c', 'pallet-dark': '#7f6442', ...CARTON, tote: '#5d6f7c', 'tote-rim': '#4a5a66', 'tote-dark': '#2e3941' }, n, { instanced: true });
}

// ---------------------------------------------------------------- shops
// A glazed counter: real panes on three sides over a paneled foot, two lined shelves, lit from under
// the top. Its finds lie loose inside, so the glass is broken to take them.
{
  const n = [b(-1.18, 1.18, 0.06, 0.4, -0.32, 0.3, 'wood'), d(-1.14, 1.14, 0, 0.06, -0.3, 0.26, 'dark'), b(-1.2, 1.2, 0.98, 1.03, -0.34, 0.34, 'wood'), d(-1.205, 1.205, 0.965, 0.985, -0.345, 0.345, 'brass'), d(-1.205, 1.205, 0.4, 0.425, -0.345, 0.345, 'brass')];
  for (const x of [-0.78, 0, 0.78]) n.push(d(x - 0.34, x + 0.34, 0.1, 0.36, 0.3, 0.312, 'panel'), d(x - 0.28, x + 0.28, 0.14, 0.32, 0.312, 0.318, 'wood'));
  n.push(b(-1.16, 1.16, 0.425, 0.965, -0.335, -0.315, 'panel'), d(-1.15, 1.15, 0.425, 0.432, -0.31, 0.29, 'lining'), b(-1.15, 1.15, 0.7, 0.715, -0.31, 0.02, 'lining'), d(-1.15, 1.15, 0.698, 0.718, 0.02, 0.028, 'brass'));
  for (const x of [-1.18, 1.18]) n.push(b(x - 0.016, x + 0.016, 0.425, 0.965, 0.29, 0.322, 'brass'));
  n.push(d(-0.4, -0.384, 0.425, 0.965, 0.306, 0.322, 'brass'), d(0.384, 0.4, 0.425, 0.965, 0.306, 0.322, 'brass'), d(-1.12, 1.12, 0.945, 0.965, 0.22, 0.27, 'lit'));
  for (const x of [-0.776, 0, 0.776]) n.push({ type: 'glass', pos: [x, 0.425, 0.3], size: [0.76, 0.54], thickness: 0.01, color: 'glass' });
  for (const x of [-1.17, 1.17]) n.push({ type: 'glass', pos: [x, 0.425, -0.012], yaw: 90, size: [0.6, 0.54], thickness: 0.01, color: 'glass' });
  for (const [k, x] of [-0.62, 0.62].entries()) n.push({ type: 'lootSpawn', id: `case-${k + 1}`, pos: [x, 0.434, 0.13], yaw: 0, mix: { blend: 'pawn-case' }, chance: 0.15 });
  add('glass-counter', 'Glass counter', ['store'], { wood: '#6b4c38', panel: '#7d5d45', dark: '#2c2622', glass: '#c2d3d4', lining: '#3b3348', lit: '#f1e8cf', brass: '#a98b4c' }, n);
}

// A jeweler's wall case behind bulletproof glass: necklaces on busts, watches on cuffs, rings in
// their trays. It never opens: what is in it is the shop's, for looking at.
{
  const n = [b(-1.5, 1.5, 0.06, 0.78, -0.225, 0.225, 'wood'), d(-1.45, 1.45, 0, 0.06, -0.2, 0.18, 'dark'), b(-1.5, 1.5, 0.78, 2.2, -0.225, -0.18, 'wood'), b(-1.5, 1.5, 1.95, 2.2, -0.18, 0.225, 'wood'), d(-1.52, 1.52, 2.2, 2.25, -0.225, 0.245, 'brass'), d(-1.46, 1.46, 0.78, 1.95, -0.18, -0.17, 'velvet'), d(-1.47, 1.47, 0.78, 0.79, -0.172, 0.2, 'velvet')];
  for (const x of [-1.48, -0.5, 0.5, 1.48]) n.push(b(x - 0.02, x + 0.02, 0.78, 1.95, -0.175, 0.23, 'brass'));
  for (const x of [-1, 0, 1]) n.push(d(x - 0.42, x + 0.42, 0.16, 0.68, 0.225, 0.237, 'panel'), d(x - 0.36, x + 0.36, 0.22, 0.62, 0.237, 0.243, 'wood'), d(x - 0.4, x + 0.4, 1.93, 1.95, 0.06, 0.14, 'lit'), { type: 'glass', pos: [x, 0.79, 0.205], size: [0.95, 1.14], thickness: 0.02, color: 'glass', bulletproof: true });
  // the necklaces: a bust, its chain in a V, the stone at its foot
  const bust = (x, y, s, gem) => [{ ...at(x, y, -0.05, 0.2 * s, 0.07, 0.13, 'cream') }, { ...at(x, y + 0.07, -0.05, 0.25 * s, 0.24 * s, 0.1, 'cream'), top: [0.3 * s, 0.07] }, { ...at(x, y + 0.07 + 0.24 * s, -0.05, 0.3 * s, 0.06, 0.07, 'cream'), top: [0.1, 0.06] }, cyl(x, y + 0.12 + 0.24 * s, -0.05, 0.045, 0.1, 'cream'),
    ...[-1, 1].map((q) => ({ ...at(x + q * 0.045 * s, y + 0.17 * s + 0.07, 0.004, 0.014, 0.17 * s, 0.01, 'gold'), roll: q * -28 })), at(x, y + 0.13 * s + 0.045, 0.012, 0.04, 0.05, 0.02, gem)];
  n.push(...bust(0, 1.12, 1.15, 'ruby'), at(0, 0.79, -0.05, 0.5, 0.33, 0.2, 'velvet-light'), ...bust(-0.3, 0.79, 0.9, 'ice').map((q) => q), ...bust(0.3, 0.79, 0.9, 'emerald'));
  // rings in trays on a glass shelf, each tray tipped to the front
  for (const [x, y] of [[-1.2, 0.79], [-0.79, 0.79], [-1, 1.32]]) {
    n.push(at(x, y, 0.0, 0.36, 0.09, 0.28, 'cream', { top: [0.34, 0.2], lean: [0, -0.02] }));
    for (const [i, q] of [-0.11, 0, 0.11].entries()) for (const [j, z] of [-0.05, 0.035].entries()) n.push(lieZ(x + q, y + 0.108, z, 0.018, 0.01, 'gold', { sides: 8 }), at(x + q, y + 0.122, z, 0.016, 0.016, 0.016, ['ice', 'ruby', 'emerald'][(i + j) % 3]));
  }
  // watches round their cuffs, on two levels
  for (const [x, y] of [[0.74, 0.79], [1, 0.79], [1.26, 0.79], [0.87, 1.32], [1.13, 1.32]]) n.push(at(x, y, 0, 0.16, 0.04, 0.16, 'velvet-light'), lieX(x, y + 0.11, 0, 0.065, 0.12, 'cream'), lieX(x, y + 0.11, 0, 0.07, 0.035, 'strap'), lieZ(x, y + 0.13, 0.068, 0.034, 0.016, 'gold'), lieZ(x, y + 0.13, 0.078, 0.026, 0.006, 'cream'));
  for (const x of [-1, 1]) n.push(d(x - 0.46, x + 0.46, 1.3, 1.32, -0.17, 0.12, 'brass'));
  add('jewel-showcase', 'Jeweler’s wall case, bulletproof', ['store'], { wood: '#3f2d2a', panel: '#553c36', dark: '#211a19', brass: '#b0904c', velvet: '#4a2436', 'velvet-light': '#6a3850', cream: '#e6ddc9', lit: '#f6edd4', glass: '#c2d3d4', gold: '#d9b04a', strap: '#3a2a22', ruby: '#b3263c', ice: '#d8eef4', emerald: '#2f8a5f' }, n);
}

// A sale table: shirts folded in piles on two steps, a tag on a stand over them.
{
  const n = [b(-0.83, 0.83, 0.68, 0.74, -0.48, 0.48, 'top'), d(-0.76, 0.76, 0.58, 0.68, -0.41, 0.41, 'table'), b(-0.72, 0.72, 0.16, 0.2, -0.36, 0.36, 'table'), b(-0.8, 0.8, 0.74, 0.9, -0.3, 0.0, 'table'), d(-0.81, 0.81, 0.9, 0.925, -0.31, 0.01, 'top')];
  for (const x of [-0.74, 0.74]) for (const z of [-0.4, 0.4]) n.push(b(x - 0.035, x + 0.035, 0, 0.68, z - 0.035, z + 0.035, 'table'));
  const shirts = (x, y, z, color, count) => Array.from({ length: count }, (_, i) => [{ ...at(x + (i % 2 ? 0.006 : -0.004), y + i * 0.036, z, 0.3, 0.034, 0.25, i % 3 === 1 ? 'goods-b' : color), bulge: [0.008, 0.008, 0, 0, 0, 0.012] }]).flat().concat([at(x, y + count * 0.036, z + 0.03, 0.13, 0.008, 0.07, 'collar')]);
  for (const [x, color, count] of [[-0.6, 'goods-a', 4], [-0.2, 'goods-c', 3], [0.2, 'goods-b', 4], [0.6, 'goods-a', 2]]) n.push(...shirts(x, 0.925, -0.15, color, count));
  for (const [x, color, count] of [[-0.6, 'goods-c', 3], [-0.2, 'goods-b', 2], [0.2, 'goods-a', 4], [0.6, 'goods-c', 3]]) n.push(...shirts(x, 0.74, 0.22, color, count));
  for (const [x, color] of [[-0.45, 'goods-a'], [0.02, 'goods-c'], [0.46, 'goods-b']]) n.push(b(x - 0.2, x + 0.2, 0.2, 0.44, -0.26, 0.26, 'box'), at(x, 0.4, 0, 0.42, 0.07, 0.54, color));
  n.push(cyl(0, 0.925, -0.28, 0.012, 0.52, 'metal', { sides: 6 }), at(0, 1.36, -0.28, 0.34, 0.22, 0.02, 'sign'), { ...at(0.0, 1.42, -0.268, 0.12, 0.1, 0.006, 'goods-a'), roll: 45 }, lieZ(0.045, 1.5, -0.264, 0.012, 0.008, 'sign', { sides: 8 }));
  add('promo-table', 'Sale table of folded shirts', ['store'], { table: '#8a6a4f', top: '#b08f66', 'goods-a': '#9a4f5c', 'goods-b': '#ddd5c3', 'goods-c': '#45688a', collar: '#f0ebdf', box: '#a88a5f', metal: '#8a9094', sign: '#efe9db' }, n);
}

// A free-standing display wall: a framed panel between steel posts, a picture on each face under two
// lamps. Tall enough to hide behind.
{
  const n = [b(-1.44, 1.44, 0.13, 2.3, -0.08, 0.08, 'panel'), d(-1.435, 1.435, 0.11, 0.22, -0.09, 0.09, 'metal'), d(-1.5, 1.5, 2.3, 2.4, -0.1, 0.1, 'metal')];
  for (const x of [-1.47, 1.47]) n.push(b(x - 0.03, x + 0.03, 0, 2.3, -0.1, 0.1, 'metal'), at(x, 0, 0, 0.1, 0.05, 0.3, 'foot'));
  for (const s of [-1, 1]) {
    const f = (x0, x1, y0, y1, z0, z1, color, more) => (s > 0 ? d(x0, x1, y0, y1, z0, z1, color, more) : d(-x1, -x0, y0, y1, -z1, -z0, color, more));
    n.push(f(-1.2, 0.5, 0.5, 2.05, 0.08, 0.105, 'metal'), f(-1.15, 0.45, 0.55, 2.0, 0.105, 0.11, 'sky'), f(-1.15, 0.45, 0.55, 0.95, 0.11, 0.116, 'accent'), f(-1.15, 0.45, 0.95, 1.02, 0.11, 0.114, 'shore'));
    n.push(lieZ(s * 0.02, 1.62, s * 0.1125, 0.15, 0.005, 'sun', { sides: 16 }));
    for (const [x, w, h, color, z] of [[-0.72, 0.7, 0.6, 'hill', 0.114], [-0.28, 0.8, 0.42, 'hill-light', 0.1175]]) n.push({ ...at(s * x, 0.99, s * z, w, h, 0.004, color), top: [0.1, 0.004] });
    // two smaller frames beside it
    for (const [y, a, c] of [[1.34, 'accent', 'sun'], [0.5, 'shore', 'hill']]) n.push(f(0.68, 1.3, y, y + 0.7, 0.08, 0.1, 'metal'), f(0.72, 1.26, y + 0.04, y + 0.66, 0.1, 0.105, 'mat'), f(0.8, 1.18, y + 0.13, y + 0.57, 0.105, 0.109, a), lieZ(s * 0.99, y + 0.35, s * 0.111, 0.11, 0.004, c, { sides: 12 }));
    for (const x of [-0.35, 0.99]) n.push(f(x - 0.015, x + 0.015, 2.32, 2.35, 0.1, 0.34, 'metal'), f(x - 0.12, x + 0.12, 2.25, 2.33, 0.28, 0.38, 'metal'), f(x - 0.1, x + 0.1, 2.24, 2.25, 0.295, 0.365, 'lit'));
  }
  add('display-partition', 'Display wall', ['store'], { panel: '#dcd8cd', metal: '#4b5157', foot: '#33383d', mat: '#efebe1', accent: '#3f6f9a', sky: '#c9d8dc', shore: '#cdb98f', sun: '#d68f4a', hill: '#4f6b66', 'hill-light': '#7d9484', lit: '#f6efdb' }, n);
}

// Clothes on hangers down a steel rail, long and short, each its own garment: the cover a full rail gives.
{
  const n = [];
  for (const x of [-1.15, 1.15]) n.push(b(x - 0.02, x + 0.02, 0.07, 1.62, -0.02, 0.02, 'frame'), b(x - 0.025, x + 0.025, 0.05, 0.09, -0.25, 0.25, 'frame'), ...[-0.21, 0.21].map((z) => lieX(x, 0.03, z, 0.03, 0.03, 'wheel', { sides: 8 })));
  n.push(lieX(0, 1.62, 0, 0.018, 2.34, 'frame', { sides: 8 }), d(-1.15, 1.15, 0.2, 0.23, -0.015, 0.015, 'frame'));
  const wear = [['a', 0.42, 0.5], ['a', 0.5, 0.48], ['c', 0.78, 0.44], ['b', 0.8, 0.44], ['b', 0.76, 0.42], ['a', 0.36, 0.5], ['c', 0.4, 0.5], ['c', 0.8, 0.44], ['b', 0.46, 0.46], ['a', 0.82, 0.42], ['a', 0.78, 0.44], ['c', 0.38, 0.5], ['b', 0.74, 0.44]];
  wear.forEach(([c, low, deep], i) => {
    const x = -1.02 + i * 0.17, t = i % 3 === 1 ? 0.15 : 0.12;
    n.push(b(x - t / 2, x + t / 2, low, 1.4, -deep / 2, deep / 2, `cloth-${c}`, { top: [t * 0.75, deep * 0.86] }), at(x, 1.4, 0, t * 0.75, 0.1, deep * 0.86, `cloth-${c}`, { top: [0.05, 0.12] }), at(x, 1.49, 0, 0.012, 0.13, 0.012, 'hook'));
    // a sleeve down each front edge, so an edge reads as a coat and not a board
    n.push(at(x, 0.84, deep / 2 - 0.012, t * 0.6, 0.5, 0.06, `cloth-${c}`, { top: [t * 0.5, 0.05], lean: [0, -0.02] }));
  });
  add('clothes-rail', 'Clothes rail', ['store'], { frame: '#555b61', wheel: '#26282b', hook: '#a4abaf', 'cloth-a': '#7c4552', 'cloth-b': '#cfc6b2', 'cloth-c': '#46607a' }, n);
}

// ---------------------------------------------------------------- guns and armor, empty
// A slatted board over drawers, six places for a gun on two pegs each. A find hangs on a pair.
{
  const n = [b(-1.5, 1.5, 0.08, 0.86, -0.25, 0.25, 'base'), d(-1.46, 1.46, 0, 0.08, -0.22, 0.2, 'dark'), b(-1.52, 1.52, 0.86, 0.9, -0.25, 0.27, 'dark'), b(-1.5, 1.5, 0.9, 2.3, -0.25, -0.15, 'board'), d(-1.52, 1.52, 2.3, 2.36, -0.25, 0.02, 'dark'), d(-1.4, 1.4, 2.28, 2.3, -0.06, -0.01, 'lit')];
  for (const x of [-1, 0, 1]) for (const [y, h] of [[0.12, 0.34], [0.48, 0.34]]) n.push(d(x - 0.47, x + 0.47, y, y + h, 0.25, 0.262, 'drawer'), d(x - 0.1, x + 0.1, y + h - 0.09, y + h - 0.065, 0.262, 0.285, 'peg'));
  for (let y = 1.0; y < 2.28; y += 0.14) n.push(d(-1.49, 1.49, y, y + 0.025, -0.15, -0.146, 'dark'));
  for (const x of [-1.5, 1.44]) n.push(d(x, x + 0.06, 0.9, 2.3, -0.15, -0.13, 'dark'));
  let k = 0;
  for (const y of [1.22, 1.6, 1.98]) for (const x of [-0.73, 0.73]) {
    for (const o of [-0.17, 0.17]) n.push(lieZ(x + o, y - 0.05, -0.095, 0.011, 0.11, 'peg', { sides: 6 }), at(x + o, y - 0.062, -0.042, 0.022, 0.045, 0.012, 'rubber'));
    n.push({ type: 'lootSpawn', id: `gun-${++k}`, pos: [x, y, -0.143], yaw: 0, hold: 'wall', lootTable: 'rack-guns', chance: 0.07 });
  }
  add('gun-wall-rack', 'Gun wall rack', ['store'], { base: '#3a3733', drawer: '#4a4641', dark: '#23252a', board: '#6b655b', peg: '#9aa1a5', rubber: '#1c1d1f', lit: '#f1e8cf' }, n);
}

// A steel rack with five places, the butts in a trough and a padded rail behind the barrels.
{
  const n = [b(-0.9, 0.9, 0, 0.06, -0.31, 0.31, 'frame'), b(-0.86, 0.86, 0.06, 0.22, -0.2, 0.28, 'frame'), d(-0.84, 0.84, 0.22, 0.235, -0.18, 0.26, 'rubber'), b(-0.86, 0.86, 0.26, 1.58, -0.1, -0.06, 'mesh'), d(-0.9, 0.9, 1.6, 1.68, -0.13, -0.01, 'frame')];
  for (const x of [-0.87, 0.87]) n.push(b(x - 0.03, x + 0.03, 0.06, 1.62, -0.13, -0.03, 'frame'), d(x - 0.03, x + 0.03, 0.22, 0.34, -0.03, 0.28, 'frame'));
  for (const x of span(9, -0.76, 0.76)) for (const y of [0.34, 0.66, 0.98, 1.3]) n.push(d(x - 0.03, x + 0.03, y, y + 0.16, -0.06, -0.057, 'hole'));
  n.push(d(-0.84, 0.84, 0.235, 0.33, 0.255, 0.28, 'frame'), d(-0.84, 0.84, 0.72, 0.79, -0.06, 0.02, 'frame'));
  const slots = span(5, -0.64, 0.64);
  for (const x of [...slots.map((s) => s - 0.16), 0.8]) n.push(d(x - 0.012, x + 0.012, 0.235, 0.33, -0.16, 0.255, 'frame'), d(x - 0.035, x + 0.035, 0.7, 0.81, 0.02, 0.11, 'rubber'));
  slots.forEach((x, k) => n.push({ type: 'lootSpawn', id: `gun-${k + 1}`, pos: [x, 0.236, 0.09], yaw: 0, hold: 'rack', lootTable: 'rack-guns', chance: 0.07 }));
  add('rifle-rack', 'Rifle rack', ['military', 'store'], { frame: '#454c53', mesh: '#646b70', hole: '#33383d', rubber: '#1e2022' }, n);
}

// A bare stand for a vest and its helmet: a turned post on a cross foot, a padded body form, a head.
{
  const n = [b(-0.3, 0.3, 0, 0.06, -0.05, 0.05, 'wood'), b(-0.05, 0.05, 0, 0.06, -0.28, 0.28, 'wood'), cyl(0, 0.05, 0, 0.05, 0.06, 'metal', { radiusTop: 0.03 }), cyl(0, 0.1, 0, 0.022, 0.96, 'metal', { sides: 8 }), cyl(0, 1.0, 0, 0.1, 0.035, 'wood')];
  n.push(b(-0.11, 0.11, 1.035, 1.3, -0.07, 0.07, 'form', { top: [0.27, 0.16] }), d(-0.135, 0.135, 1.3, 1.44, -0.08, 0.08, 'form', { top: [0.25, 0.13] }), d(-0.125, 0.125, 1.44, 1.5, -0.065, 0.065, 'form', { top: [0.1, 0.09] }));
  n.push(cyl(0, 1.49, 0, 0.042, 0.08, 'form'), cyl(0, 1.56, 0, 0.05, 0.08, 'form', { radiusTop: 0.078 }), cyl(0, 1.64, 0, 0.078, 0.09, 'form', { radiusTop: 0.07 }), cyl(0, 1.73, 0, 0.07, 0.035, 'form', { radiusTop: 0.035 }));
  n.push({ type: 'lootSpawn', id: 'vest', pos: [0, 1.05, 0], yaw: 0, hold: 'worn', lootTable: 'stand-vests', chance: 0.2 }, { type: 'lootSpawn', id: 'helmet', pos: [0, 1.56, 0], yaw: 0, hold: 'worn', lootTable: 'stand-helmets', chance: 0.2 });
  add('vest-stand', 'Stand for body armor', ['military', 'store'], { wood: '#6b4f38', metal: '#3a4046', form: '#8b8373' }, n);
}

// ---------------------------------------------------------------- rooms
// A rubber plant in a glazed pot: three stems, broad leaves folded down the middle that arch out.
{
  const leaf = (x, y, z, yaw, rise, length, wide, color) => {
    const a = (rise * Math.PI) / 180, p = (t, s, drop) => [r3(s), r3(length * t * Math.sin(a) - drop), r3(length * t * Math.cos(a))];
    return { type: 'hull', pos: [r3(x), r3(y), r3(z)], yaw, color, points: [p(0, 0, 0), p(0.42, wide / 2, -0.015), p(0.42, -wide / 2, -0.015), p(0.45, 0, 0.03), p(1, 0, length * 0.16), p(0.75, wide * 0.3, 0.02), p(0.75, -wide * 0.3, 0.02)] };
  };
  const n = [cyl(0, 0, 0, 0.19, 0.36, 'pot', { radiusTop: 0.26, sides: 12, collide: true }), cyl(0, 0.35, 0, 0.285, 0.05, 'rim', { sides: 12 }), cyl(0, 0.4, 0, 0.245, 0.006, 'soil', { sides: 12 })];
  for (const [x, z, h, lean] of [[0, 0, 0.85, [0.02, 0]], [-0.07, 0.05, 0.6, [-0.05, 0.03]], [0.07, -0.05, 0.68, [0.05, -0.05]]]) n.push(at(x, 0.4, z, 0.028, h, 0.028, 'stem', { lean }));
  for (let i = 0; i < 6; i++) n.push(leaf(0, 0.56 + (i % 2) * 0.06, 0, i * 60 + 10, 18 + (i % 3) * 9, 0.5, 0.2, i % 2 ? 'leaf' : 'leaf-dark'));
  for (let i = 0; i < 5; i++) n.push(leaf(0, 0.8 + (i % 2) * 0.07, 0, i * 72 + 40, 42 + (i % 2) * 8, 0.5, 0.2, i % 2 ? 'leaf-light' : 'leaf'));
  for (let i = 0; i < 4; i++) n.push(leaf(0.01, 1.05 + (i % 2) * 0.08, 0, i * 90 + 15, 62 + (i % 2) * 12, 0.44, 0.16, i % 2 ? 'leaf' : 'leaf-light'));
  add('potted-plant', 'Potted plant', ['store'], { pot: '#59636a', rim: '#4a5359', soil: '#3a2d22', stem: '#6b5a3c', 'leaf-dark': '#2f5a3a', leaf: '#3f7547', 'leaf-light': '#5d9159' }, n);
}

// A club chair: rolled arms, a loose seat cushion, a buttoned back that leans.
{
  const n = [b(-0.3, 0.3, 0.1, 0.32, -0.3, 0.36, 'cloth'), b(-0.27, 0.27, 0.32, 0.46, -0.22, 0.38, 'cushion', { bulge: [0, 0, 0, 0.025, 0, 0.02] }), b(-0.3, 0.3, 0.32, 0.92, -0.38, -0.22, 'cloth', { lean: [0, -0.05] }), d(-0.25, 0.25, 0.46, 0.84, -0.25, -0.17, 'cushion', { lean: [0, -0.04], bulge: [0, 0, 0, 0, 0, 0.03] }), lieX(0, 0.92, -0.345, 0.075, 0.68, 'cloth')];
  for (const s of [-1, 1]) n.push(b(s > 0 ? 0.28 : -0.42, s > 0 ? 0.42 : -0.28, 0.1, 0.56, -0.32, 0.36, 'cloth'), lieZ(s * 0.35, 0.57, 0.02, 0.085, 0.7, 'cloth'), lieZ(s * 0.35, 0.57, 0.373, 0.06, 0.008, 'cushion'), d(s * 0.35 - 0.055, s * 0.35 + 0.055, 0.14, 0.5, 0.36, 0.366, 'cushion'));
  for (const x of [-0.35, 0.35]) for (const z of [-0.28, 0.3]) n.push(cyl(x, 0, z, 0.02, 0.1, 'foot', { radiusTop: 0.032, sides: 8 }));
  add('armchair', 'Armchair', ['home'], { cloth: '#6a4f3d', cushion: '#7f624c', foot: '#2f241c' }, n);
}

// A 65-inch television on a long low unit: two deep drawers either side of an open bay.
{
  const n = [b(-1.15, 1.15, 0.12, 0.56, -0.25, 0.235, 'body-dark'), b(-1.17, 1.17, 0.56, 0.6, -0.26, 0.26, 'body'), d(-1.16, 1.16, 0.1, 0.13, -0.255, 0.25, 'body')];
  for (const x of [-1.05, 1.05]) for (const z of [-0.2, 0.19]) n.push(cyl(x, 0, z, 0.018, 0.1, 'metal', { radiusTop: 0.026, sides: 8 }));
  for (const s of [-1, 1]) for (const y of [0.145, 0.35]) n.push(d(s * 0.76 - 0.365, s * 0.76 + 0.365, y, y + 0.19, 0.235, 0.252, 'body'), d(s * 0.76 - 0.13, s * 0.76 + 0.13, y + 0.145, y + 0.16, 0.252, 0.27, 'metal'));
  n.push(d(-0.36, 0.36, 0.145, 0.545, 0.235, 0.239, 'inside'), d(-0.36, 0.36, 0.335, 0.355, 0.235, 0.252, 'body'), d(-0.26, 0.2, 0.355, 0.42, 0.239, 0.248, 'kit'), d(0.12, 0.15, 0.38, 0.39, 0.248, 0.251, 'led'));
  for (const x of [-0.24, -0.12, 0, 0.12, 0.24]) n.push(d(x - 0.008, x + 0.008, 0.145, 0.335, 0.239, 0.25, 'body-dark'));
  n.push(d(-0.34, 0.34, 0.6, 0.615, -0.17, 0.09, 'screen'), d(-0.07, 0.07, 0.615, 0.72, -0.1, -0.06, 'screen'), b(-0.74, 0.74, 0.69, 1.55, -0.09, -0.045, 'screen'), d(-0.715, 0.715, 0.72, 1.525, -0.045, -0.04, 'glass'), d(-0.5, 0.5, 0.9, 1.35, -0.13, -0.09, 'kit'), d(0.66, 0.69, 0.702, 0.71, -0.045, -0.038, 'led'), d(-0.5, 0.5, 0.6, 0.665, 0.11, 0.19, 'kit'), d(-0.49, 0.49, 0.606, 0.655, 0.19, 0.194, 'screen'));
  n.push({ type: 'lootSpawn', id: 'loose', pos: [0.95, 0.6, 0.02], mix: { blend: 'living-room' }, chance: 0.25 });
  add('tv-unit', 'TV unit', ['home'], { body: '#8a6a4a', 'body-dark': '#604830', inside: '#211b16', metal: '#3a3d42', screen: '#1d1e21', glass: '#10141a', kit: '#2c2f33', led: '#58c0a0' }, n);
}

// Two basins on a stone top with their own framed mirrors, over a slatted oak front: a restroom's or
// a good bathroom's washstand.
{
  const n = [b(-1.18, 1.18, 0.1, 0.8, -0.27, 0.22, 'base'), d(-1.12, 1.12, 0, 0.1, -0.25, 0.16, 'dark'), b(-1.23, 1.23, 0.8, 0.86, -0.28, 0.28, 'top'), d(-1.23, 1.23, 0.72, 0.8, 0.25, 0.28, 'top'), b(-1.23, 1.23, 0.86, 0.98, -0.28, -0.26, 'top')];
  for (const x of [-0.6, 0.6]) n.push(d(x - 0.02, x + 0.02, 0.96, 2.12, -0.279, -0.265, 'frame')); // what the mirrors and lamps hang from
  for (const x of span(27, -1.14, 1.14)) n.push(d(x - 0.03, x + 0.03, 0.12, 0.79, 0.22, 0.235, 'slat'));
  for (const x of [-0.6, 0.6]) {
    n.push(cyl(x, 0.86, 0.03, 0.14, 0.1, 'basin', { radiusTop: 0.2, sides: 16 }), cyl(x, 0.95, 0.03, 0.172, 0.012, 'basin-dark', { radiusTop: 0.178, sides: 16 }), cyl(x, 0.961, 0.03, 0.022, 0.003, 'tap'));
    n.push(cyl(x, 0.86, -0.2, 0.022, 0.24, 'tap'), lieZ(x, 1.1, -0.13, 0.017, 0.17, 'tap'), cyl(x, 1.055, -0.05, 0.015, 0.05, 'tap'), at(x + 0.055, 1.0, -0.2, 0.07, 0.018, 0.018, 'tap'));
    n.push(d(x - 0.42, x + 0.42, 1.18, 2.02, -0.28, -0.255, 'frame'), d(x - 0.39, x + 0.39, 1.21, 1.99, -0.255, -0.25, 'mirror'), { ...d(x - 0.2, x - 0.12, 1.25, 1.95, -0.25, -0.248, 'shine'), lean: [0.2, 0] });
    n.push(d(x - 0.03, x + 0.03, 2.08, 2.14, -0.28, -0.2, 'tap'), lieX(x, 2.11, -0.18, 0.03, 0.6, 'lit'));
  }
  add('double-vanity', 'Double washstand with mirrors', ['home', 'store'], { top: '#d9d4c8', base: '#4a3a2e', slat: '#8a6a4c', dark: '#2b2622', basin: '#f1f2ef', 'basin-dark': '#c9cfd0', tap: '#a98b4c', mirror: '#a9c6cc', shine: '#c3d9dd', frame: '#2f3236', lit: '#f8f1dc' }, n);
}

// A barber's place: the chair on its chrome pump, facing a lit mirror over a wall shelf of drawers.
// Back at -z; the chair stands 0.5 m out.
{
  const n = [b(-0.55, 0.55, 0.52, 0.84, -0.15, 0.1, 'wood'), b(-0.57, 0.57, 0.84, 0.88, -0.15, 0.13, 'top'), d(-0.5, 0.5, 0.96, 1.98, -0.15, -0.12, 'frame'), d(-0.44, 0.44, 1.02, 1.92, -0.12, -0.115, 'mirror'), { ...d(-0.25, -0.16, 1.06, 1.88, -0.115, -0.113, 'shine'), lean: [0.22, 0] }];
  for (const x of [-0.365, 0, 0.365]) n.push(d(x - 0.172, x + 0.172, 0.55, 0.81, 0.1, 0.112, 'drawer'), d(x - 0.06, x + 0.06, 0.74, 0.755, 0.112, 0.128, 'chrome'));
  for (const s of [-0.5, 0.5]) n.push(d(s - 0.02, s + 0.02, 0, 0.53, -0.14, -0.1, 'frame')); // its legs
  for (const s of [-0.47, 0.47]) for (const y of [1.14, 1.47, 1.8]) n.push(lieZ(s, y, -0.095, 0.028, 0.05, 'lit', { sides: 8 }));
  n.push(cyl(0, 0, 0.5, 0.27, 0.035, 'chrome', { sides: 16 }), cyl(0, 0.035, 0.5, 0.2, 0.03, 'chrome', { radiusTop: 0.07, sides: 16 }), cyl(0, 0.06, 0.5, 0.06, 0.34, 'chrome'), d(-0.17, 0.17, 0.38, 0.42, 0.33, 0.67, 'chrome'));
  n.push(b(-0.24, 0.24, 0.42, 0.53, 0.27, 0.72, 'leather', { bulge: [0, 0, 0, 0.02, 0.02, 0] }), b(-0.23, 0.23, 0.55, 1.0, 0.68, 0.77, 'leather', { lean: [0, 0.05], bulge: [0, 0, 0, 0, 0.02, 0] }), d(-0.24, 0.24, 0.56, 1.0, 0.765, 0.785, 'chrome', { lean: [0, 0.05] }));
  for (const y of [0.69, 0.84]) n.push(d(-0.2, 0.2, y, y + 0.012, 0.66, 0.7, 'seam'));
  n.push(d(-0.015, 0.015, 0.98, 1.1, 0.77, 0.79, 'chrome'), d(-0.13, 0.13, 1.05, 1.17, 0.74, 0.81, 'leather'));
  for (const s of [-1, 1]) n.push(d(s * 0.285 - 0.02, s * 0.285 + 0.02, 0.5, 0.68, 0.34, 0.38, 'chrome'), d(s * 0.285 - 0.02, s * 0.285 + 0.02, 0.5, 0.68, 0.62, 0.66, 'chrome'), d(s * 0.285 - 0.04, s * 0.285 + 0.04, 0.68, 0.73, 0.3, 0.7, 'leather'), d(s * 0.12 - 0.015, s * 0.12 + 0.015, 0.14, 0.42, 0.26, 0.29, 'chrome', { lean: [0, 0.05] }));
  n.push({ ...d(-0.19, 0.19, 0.12, 0.145, 0.17, 0.32, 'chrome'), pitch: 18 }, cyl(0.25, 0.2, 0.5, 0.014, 0.24, 'chrome', { sides: 6, roll: 55 }));
  add('salon-station', 'Barber’s chair and mirror', ['store'], { wood: '#5a4132', drawer: '#6f5240', top: '#d9d4c8', frame: '#33363a', mirror: '#a9c6cc', shine: '#c3d9dd', lit: '#f8efd2', chrome: '#a9b0b4', leather: '#6e2f2c', seam: '#54211f' }, n);
}

// Every one but the new ones redraws a piece made before the guarded writer, on purpose.
const files = await writePrefabs(prefabs, { by: import.meta.url, replace: true, dryRun: process.argv.includes('--dry-run') });
console.log(files.length, 'prefabs');
