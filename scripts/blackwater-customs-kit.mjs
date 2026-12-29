// Blackwater Customs' own furniture (HB-2): the pieces its plan (blackwater-customs-plan.mjs) needs that
// no other kit has. No loot in any (the desk safe is made a container where it's placed), nothing small
// lying on a surface, no closed doors to try.
//
//   node scripts/blackwater-customs-kit.mjs [--dry]
//
// Frames (docs/props.md → Frame and shape rules): origin the floor under the middle, front on +z,
// long side along x, but the van, which is long along z with its nose on +z. The wall pieces
// (case-board, monitor-wall, wall-screen, cooling-unit, baby-change-shelf) have their back at
// z 0 and hang at their own height over the floor. roller-door-stuck stands in a 3.6 m opening's
// middle, its curtain 2.1 m up. Writes through mapkit/prefab-writer.mjs.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
const NO = { collide: false };
/** A box from its extents. */
const b = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
const d = (...a) => ({ ...b(...a.slice(0, 7)), ...NO, ...(a[7] ?? {}) });
/** A cylinder lying along x, its middle at (x, y, z). */
const axle = (x, y, z, radius, len, color, extra = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y - len / 2), r3(z)], radius, height: len, roll: 90, color, ...extra });
const legs = (w, dp, h, color, t = 0.05) => [-1, 1].flatMap((s) => [-1, 1].map((q) => d(s * (w / 2 - t) - t / 2, 0, q * (dp / 2 - t) - t / 2, s * (w / 2 - t) + t / 2, h, q * (dp / 2 - t) + t / 2, color)));

const C = {
  steel: '#8d9296', 'steel-dark': '#55595c', dark: '#2f3234', rubber: '#2a2b2b', screen: '#2c3a40', 'screen-lit': '#5d7f86',
  wood: '#7b6248', 'wood-pale': '#a48c69', paper: '#cfc9b8', cork: '#97805f', paint: '#a9aaa4', 'paint-dark': '#7f827e',
  white: '#c9cdca', glow: '#dfe6df', red: '#8a4038', green: '#4d6353', blue: '#53677a', carton: '#9c8566', concrete: '#96938a',
};
const make = (id, name, tags, nodes) => {
  const used = new Set(nodes.map((n) => n.color));
  return { formatVersion: 3, id, name, tags, colors: Object.fromEntries(Object.entries(C).filter(([k]) => used.has(k))), nodes };
};

const van = () => make('van-stripped', 'Small van, half stripped', ['vehicle', 'debris'], [
  // the chassis, up on blocks at the front left where the wheel is off
  b(-0.9, 0.38, -2.45, 0.9, 0.56, 2.3, 'dark'),
  b(-0.95, 0, 1.35, -0.6, 0.38, 1.75, 'concrete'),
  ...[[0.86, 1.55], [0.86, -1.6], [-0.86, -1.6]].flatMap(([x, z]) => [axle(x, 0.33, z, 0.33, 0.22, 'rubber'), axle(x + Math.sign(x) * 0.02, 0.33, z, 0.17, 0.22, 'steel', NO)]),
  // the nose, its hood off: the engine shows between the wings
  b(-0.95, 0.56, 1.45, -0.78, 1.08, 2.45, 'paint'), b(0.78, 0.56, 1.45, 0.95, 1.08, 2.45, 'paint'),
  b(-0.97, 0.4, 2.3, 0.97, 0.98, 2.48, 'paint-dark'),
  b(-0.5, 0.56, 1.55, 0.5, 0.94, 2.2, 'steel-dark'), d(-0.3, 0.94, 1.65, 0.3, 1.02, 2.1, 'dark'),
  ...[-0.68, 0.68].map((x) => d(x - 0.14, 0.7, 2.48, x + 0.14, 0.86, 2.5, 'glow')),
  // the cab: the driver's door is off
  b(-0.95, 0.56, 1.28, 0.95, 1.2, 1.45, 'paint'), b(0.87, 0.56, 0.45, 0.95, 1.2, 1.28, 'paint'),
  b(-0.9, 1.9, 0.4, 0.9, 1.98, 1.0, 'paint'),
  ...[-0.9, 0.9].map((x) => ({ ...b(x - 0.04, 1.17, 1.15, x + 0.04, 1.96, 1.23, 'paint'), pitch: -22 })),
  { ...d(-0.84, 1.18, 1.16, 0.84, 1.94, 1.18, 'screen'), pitch: -22 },
  b(-0.75, 0.56, 0.42, 0.75, 0.95, 0.95, 'dark'), b(-0.75, 0.95, 0.42, 0.75, 1.5, 0.56, 'dark'),
  // the cargo box: the right side whole, the left side's skin off its ribs
  b(-0.95, 0.56, 0.3, 0.95, 1.98, 0.38, 'paint-dark'),
  b(0.87, 0.56, -2.45, 0.95, 1.98, 0.3, 'paint'), b(-0.95, 1.9, -2.45, 0.87, 1.98, 0.3, 'paint'),
  ...[-2.41, -1.55, -0.65].map((z) => b(-0.95, 0.56, z - 0.04, -0.87, 1.9, z + 0.04, 'steel-dark')),
  d(-0.94, 1.2, -2.4, -0.89, 1.26, 0.3, 'steel-dark'),
  // cargo still aboard: it fills the box, so nobody climbs in
  b(-0.75, 0.56, -0.55, 0.8, 1.6, 0.25, 'carton'), b(-0.7, 0.56, -1.45, 0.82, 1.35, -0.6, 'wood-pale'), b(-0.6, 0.56, -2.3, 0.8, 1.05, -1.5, 'carton'),
  d(-0.76, 1.05, -0.56, 0.81, 1.12, 0.26, 'wood-pale'),
  // one back door hanging open, the other gone
  { ...b(0.9, 0.6, -3.0, 0.96, 1.9, -2.42, 'paint') }, d(0.89, 1.2, -2.8, 0.9, 1.6, -2.6, 'screen'),
  d(-0.9, 0.3, -2.5, 0.9, 0.42, -2.44, 'steel-dark'),
]);

const panels = () => make('van-panels', 'Van panels off, leaning', ['vehicle', 'debris'], [
  { ...b(-1.05, 0, -0.1, 0.5, 1.15, -0.05, 'paint'), pitch: -8 }, { ...b(-0.45, 0, 0.03, 1.05, 0.95, 0.08, 'paint-dark'), pitch: -10 },
  { ...d(-0.2, 0.5, 0.085, 0.45, 0.8, 0.095, 'screen'), pitch: -10 },
]);

const roller = () => make('roller-door-stuck', 'Roller door, stuck part open', ['industrial', 'structure'], [
  b(-1.79, 2.1, -0.04, 1.79, 3.18, 0.04, 'paint'),
  ...Array.from({ length: 6 }, (_, k) => d(-1.76, 2.24 + k * 0.17, -0.055, 1.76, 2.28 + k * 0.17, 0.055, 'paint-dark')),
  d(-1.79, 2.06, -0.06, 1.79, 2.16, 0.06, 'steel-dark'),
  ...[-1.75, 1.75].map((x) => d(x - 0.045, 0, -0.07, x + 0.045, 3.2, 0.07, 'steel-dark')),
]);

const xray = () => make('baggage-xray', 'Baggage X-ray', ['office', 'industrial'], [
  b(-1.0, 0, -0.42, 1.0, 0.62, 0.42, 'steel-dark'), b(-1.0, 0.62, -0.34, 1.0, 0.7, 0.34, 'rubber'),
  // the tunnel over the belt, lead curtains in its mouths
  b(-0.55, 0.7, -0.62, 0.55, 1.5, -0.36, 'paint'), b(-0.55, 0.7, 0.36, 0.55, 1.5, 0.62, 'paint'), b(-0.55, 1.28, -0.36, 0.55, 1.5, 0.36, 'paint'),
  ...[-0.5, 0.5].map((x) => b(x - 0.02, 0.7, -0.35, x + 0.02, 1.28, 0.35, 'dark')),
  d(-0.55, 0.05, 0.42, 0.55, 0.7, 0.6, 'paint-dark'), d(-0.55, 0.05, -0.6, 0.55, 0.7, -0.42, 'paint-dark'),
  // the operator's screen on an arm over it
  d(-0.03, 1.5, 0.3, 0.03, 1.62, 0.36, 'dark'), b(-0.34, 1.6, 0.3, 0.34, 2.0, 0.38, 'dark'), d(-0.3, 1.64, 0.38, 0.3, 1.96, 0.39, 'screen-lit'),
  d(-0.5, 1.02, 0.62, -0.38, 1.14, 0.63, 'red'),
]);

const examTable = () => make('exam-table', 'Inspection table, steel', ['office', 'industrial'], [
  b(-1.2, 0.84, -0.6, 1.2, 0.9, 0.6, 'steel'), b(-1.08, 0.2, -0.48, 1.08, 0.24, 0.48, 'steel-dark'), ...legs(2.3, 1.1, 0.84, 'steel-dark'),
  d(-1.12, 0.78, -0.52, 1.12, 0.84, 0.52, 'steel-dark'),
  { ...b(-1.0, 0.24, -0.35, -0.2, 0.62, 0.35, 'carton') },
]);

const confTable = () => make('conference-table-long', 'Conference table, long', ['office'], [
  b(-2.8, 0.7, -0.6, 2.8, 0.77, 0.6, 'wood'), d(-2.7, 0.64, -0.5, 2.7, 0.7, 0.5, 'dark'),
  ...[-2, 0, 2].flatMap((x) => [b(x - 0.3, 0.05, -0.12, x + 0.3, 0.64, 0.12, 'dark'), d(x - 0.4, 0, -0.42, x + 0.4, 0.05, 0.42, 'dark')]),
]);

const paintingRack = () => make('painting-rack', 'Painting rack, standing', ['office', 'store'], [
  b(-1.23, 0, -0.3, 1.23, 0.12, 0.3, 'steel-dark'), b(-1.23, 2.0, -0.3, 1.23, 2.06, 0.3, 'steel-dark'),
  ...[-1.2, -0.4, 0.4, 1.2].map((x) => b(x - 0.03, 0.12, -0.3, x + 0.03, 2.0, 0.3, 'steel-dark')),
  // framed canvases stood on edge between the uprights: their gilt edges face out
  ...[[-1.05, 1.5, 'wood'], [-0.88, 1.2, 'wood-pale'], [-0.72, 1.65, 'wood'], [-0.55, 1.35, 'paper'], [-0.24, 1.7, 'wood-pale'], [-0.02, 1.25, 'wood'], [0.2, 1.5, 'wood'], [0.56, 1.1, 'paper'], [0.74, 1.62, 'wood'], [0.92, 1.4, 'wood-pale'], [1.08, 1.7, 'wood']]
    .map(([x, h, c]) => b(x - 0.035, 0.12, -0.27, x + 0.035, 0.12 + h, 0.24, c)),
]);

const caseBoard = () => make('case-board', 'Case board', ['office', 'wall'], [
  d(-1.2, 0.9, 0, 1.2, 2.1, 0.03, 'cork'), d(-1.24, 0.86, 0, 1.24, 0.9, 0.045, 'wood'), d(-1.24, 2.1, 0, 1.24, 2.14, 0.045, 'wood'),
  ...[-1.22, 1.22].map((x) => d(x - 0.02, 0.9, 0, x + 0.02, 2.1, 0.045, 'wood')),
  ...[[-0.95, 1.6, 0.3, 0.34, 'paper'], [-0.5, 1.68, 0.24, 0.3, 'blue'], [-0.02, 1.42, 0.5, 0.52, 'paper'], [0.55, 1.7, 0.26, 0.28, 'paper'], [0.95, 1.55, 0.26, 0.4, 'blue'], [-0.85, 1.04, 0.28, 0.36, 'paper'], [0.5, 1.02, 0.34, 0.26, 'paper'], [0.96, 1.04, 0.22, 0.3, 'paper']]
    .map(([x, y, w, h, c]) => d(x - w / 2, y, 0.03, x + w / 2, y + h, 0.037, c)),
  // red string from card to card
  ...[[-0.72, 1.72, 0.52, 8], [0.28, 1.72, 0.6, 18], [-0.45, 1.36, 0.7, 32], [0.28, 1.3, 0.55, -34]].map(([x, y, l, roll]) => ({ ...d(x - l / 2, y, 0.038, x + l / 2, y + 0.012, 0.044, 'red'), roll })),
]);

const monitorWall = () => make('monitor-wall', 'Monitor wall', ['office', 'electronics', 'wall'], [
  d(-1.2, 1.0, 0, 1.2, 2.3, 0.04, 'steel-dark'),
  ...[-0.8, 0, 0.8].flatMap((x, i) => [1.05, 1.67].flatMap((y, j) => [d(x - 0.37, y, 0.04, x + 0.37, y + 0.56, 0.11, 'dark'), d(x - 0.33, y + 0.05, 0.11, x + 0.33, y + 0.51, 0.118, (i + j) % 3 === 1 ? 'screen-lit' : 'screen')])),
]);

const wallScreen = () => make('wall-screen', 'Wall screen, wide', ['office', 'electronics', 'wall'], [
  d(-1.3, 0.95, 0, 1.3, 2.4, 0.07, 'dark'), d(-1.25, 1.0, 0.07, 1.25, 2.35, 0.078, 'screen'),
]);

const coldShelf = () => make('cold-shelf', 'Cold store shelf, wire', ['medical', 'industrial'], [
  ...[-0.95, 0.95].flatMap((x) => [-0.24, 0.24].map((z) => b(x - 0.02, 0, z - 0.02, x + 0.02, 1.95, z + 0.02, 'steel'))),
  ...[0.25, 0.8, 1.35, 1.9].flatMap((y) => [b(-0.97, y, -0.26, 0.97, y + 0.03, 0.26, 'steel')]),
  // sealed insulated sample boxes, shelf-wide: storage, not things to pick up
  b(-0.88, 0.28, -0.22, -0.1, 0.66, 0.2, 'white'), b(0.0, 0.28, -0.22, 0.86, 0.62, 0.2, 'blue'),
  b(-0.86, 0.83, -0.22, 0.2, 1.2, 0.2, 'white'), b(-0.5, 1.38, -0.22, 0.84, 1.74, 0.2, 'white'),
  d(-0.82, 0.62, 0.2, -0.16, 0.64, 0.21, 'steel-dark'), d(-0.8, 1.14, 0.2, 0.14, 1.16, 0.21, 'steel-dark'), d(-0.44, 1.68, 0.2, 0.78, 1.7, 0.21, 'steel-dark'),
]);

const coolingUnit = () => make('cooling-unit', 'Cold store cooling unit', ['industrial', 'wall'], [
  d(-0.75, 2.55, 0, 0.75, 3.05, 0.42, 'white'), ...[-0.38, 0.38].flatMap((x) => [d(x - 0.27, 2.58, 0.42, x + 0.27, 3.02, 0.435, 'dark'), d(x - 0.27, 2.79, 0.435, x + 0.27, 2.81, 0.445, 'steel'), d(x - 0.01, 2.58, 0.435, x + 0.01, 3.02, 0.444, 'steel')]),
  d(0.6, 2.3, 0.06, 0.66, 2.55, 0.12, 'steel-dark'), d(-0.7, 2.5, 0.05, 0.7, 2.55, 0.4, 'steel'),
]);

const lightTable = () => make('light-table', 'Light table', ['office'], [
  b(-1.0, 0.72, -0.4, 1.0, 0.88, 0.4, 'paint-dark'), d(-0.92, 0.88, -0.32, 0.92, 0.89, 0.32, 'glow'),
  // two scans laid out on the glass
  d(-0.8, 0.89, -0.24, -0.1, 0.895, 0.24, 'screen'), d(0.08, 0.89, -0.2, 0.7, 0.895, 0.22, 'screen'),
  ...legs(1.9, 0.72, 0.72, 'steel-dark'), d(-0.9, 0.16, -0.03, 0.9, 0.2, 0.03, 'steel-dark'),
  ...[-0.9, 0.9].map((x) => d(x - 0.02, 0.15, -0.36, x + 0.02, 0.21, 0.36, 'steel-dark')),
]);

const babyChange = () => make('baby-change-shelf', 'Baby-change shelf', ['home', 'wall'], [
  b(-0.45, 0.82, 0, 0.45, 0.9, 0.5, 'white'), d(-0.45, 0.9, 0, 0.45, 1.35, 0.09, 'white'), d(-0.36, 0.9, 0.12, 0.36, 0.93, 0.44, 'blue'),
  ...[-0.38, 0.38].map((x) => d(x - 0.02, 0.6, 0, x + 0.02, 0.82, 0.3, 'steel', { top: [0.04, 0.3] })),
]);

const radioRack = () => make('radio-rack', 'Radio rack, open', ['office', 'electronics'], [
  ...[-0.45, 0.45].flatMap((x) => [-0.24, 0.24].map((z) => b(x - 0.025, 0, z - 0.025, x + 0.025, 2.0, z + 0.025, 'dark'))),
  b(-0.47, 0, -0.26, 0.47, 0.08, 0.26, 'dark'), b(-0.47, 1.96, -0.26, 0.47, 2.0, 0.26, 'dark'),
  ...[[0.14, 0.34, 'steel-dark'], [0.54, 0.24, 'green'], [0.84, 0.24, 'green'], [1.14, 0.3, 'steel-dark'], [1.5, 0.36, 'green']].flatMap(([y, h, c]) => [
    b(-0.42, y, -0.2, 0.42, y + h, 0.22, c), d(-0.34, y + 0.06, 0.22, -0.06, y + h - 0.06, 0.23, 'screen'),
    ...[0.1, 0.27].map((x) => d(x - 0.04, y + h / 2 - 0.04, 0.22, x + 0.04, y + h / 2 + 0.04, 0.245, 'dark'))]),
]);

const fileShelf = () => make('file-shelf', 'File shelf, box files', ['office'], [
  ...[-0.6, 0.6].map((x) => b(x - (x > 0 ? 0.03 : 0), 0, -0.23, x + (x > 0 ? 0 : 0.03), 1.95, 0.23, 'steel-dark')),
  ...[0.06, 0.52, 0.98, 1.44, 1.92].map((y) => b(-0.57, y, -0.23, 0.57, y + 0.03, 0.23, 'steel-dark')),
  // box files packed along each shelf, a gap here and there
  ...[[0.09, -0.55, 0.3, 'carton'], [0.09, 0.33, 0.55, 'green'], [0.55, -0.55, -0.12, 'blue'], [0.55, -0.1, 0.55, 'carton'], [1.01, -0.55, 0.05, 'carton'], [1.01, 0.2, 0.55, 'blue'], [1.47, -0.4, 0.55, 'green']]
    .flatMap(([y, x0, x1, c]) => [b(x0, y, -0.18, x1, y + 0.33, 0.17, c), ...Array.from({ length: Math.max(1, Math.round((x1 - x0) / 0.22)) }, (_, k, n = Math.max(1, Math.round((x1 - x0) / 0.22))) => { const x = x0 + ((k + 0.5) * (x1 - x0)) / n; return d(x - 0.04, y + 0.12, 0.17, x + 0.04, y + 0.24, 0.176, 'paper'); })]),
]);

const chartTable = () => make('chart-table', 'Chart table', ['office', 'port'], [
  b(-1.2, 0.84, -0.6, 1.2, 0.92, 0.6, 'wood'), d(-1.02, 0.92, -0.48, 1.02, 0.926, 0.48, 'paper'),
  // the harbor's water and channel drawn on the chart
  d(-0.9, 0.926, -0.1, 0.9, 0.931, 0.4, 'blue'), d(-0.3, 0.931, 0.0, 0.05, 0.936, 0.3, 'paper'), d(0.4, 0.926, -0.42, 0.44, 0.932, -0.1, 'red'),
  // plan drawers under it: shallow, the table's whole width
  b(-1.05, 0.3, -0.48, 1.05, 0.84, 0.48, 'wood-pale'), ...[0.48, 0.66].map((y) => d(-1.05, y, 0.48, 1.05, y + 0.015, 0.486, 'dark')), ...legs(2.1, 0.96, 0.3, 'dark', 0.08),
]);

/** A small safe for a desk or a shelf, wider than it is tall: `office-safe` in little (its colors and orange trim). `open` is its searched look. */
const SAFE = { plinth: '#1d1f22', body: '#2c2f34', door: '#3a3f46', steel: '#b9bfc4', accent: '#e8731a', inside: '#141518', goods: '#c9a43a', 'goods-b': '#6fa06a' };
const deskSafe = (open) => {
  const F = 0.19, x = 0.21, y0 = 0.05, y1 = 0.31;
  const nodes = [
    b(-0.26, 0, -F, 0.26, 0.02, F, 'plinth', open ? NO : {}), b(-0.26, 0.02, -F, 0.26, 0.34, F, 'body', open ? NO : {}),
    d(-x - 0.02, y1, F, x + 0.02, y1 + 0.014, F + 0.01, 'accent'), d(-x - 0.02, y0 - 0.014, F, x + 0.02, y0, F + 0.01, 'accent'),
    d(-x - 0.02, y0, F, -x - 0.006, y1, F + 0.01, 'accent'), d(x + 0.006, y0, F, x + 0.02, y1, F + 0.01, 'accent'),
    ...(open
      ? [
          d(-x, y0, F, x, y1, F + 0.005, 'inside'), d(-0.15, y0, F + 0.005, 0.02, y0 + 0.07, F + 0.02, 'goods-b'), d(0.06, y0, F + 0.005, 0.15, y0 + 0.05, F + 0.02, 'goods'),
          // the door swung out on its right side
          d(x + 0.006, y0, F + 0.012, x + 0.04, y1, F + 0.42, 'door'), d(x + 0.04, 0.17, F + 0.3, x + 0.055, 0.19, F + 0.38, 'steel'),
        ]
      : [
          d(-x, y0, F, x, y1, F + 0.008, 'door'),
          // the dial, and the lever beside it
          { type: 'cylinder', pos: [-0.07, 0.18, F + 0.014], radius: 0.04, height: 0.016, sides: 10, pitch: 90, color: 'steel', ...NO },
          d(0.07, 0.172, F + 0.008, 0.16, 0.19, F + 0.026, 'steel'),
        ]),
  ];
  const used = new Set(nodes.map((n) => n.color));
  return { formatVersion: 3, id: open ? 'desk-safe-open' : 'desk-safe', name: open ? 'Desk safe (open)' : 'Desk safe', tags: ['office'], colors: Object.fromEntries(Object.entries(SAFE).filter(([k]) => used.has(k))), front: 0, nodes };
};

await writePrefabs([deskSafe(false), deskSafe(true), van(), panels(), roller(), xray(), examTable(), confTable(), paintingRack(), caseBoard(), monitorWall(), wallScreen(), coldShelf(), coolingUnit(), lightTable(), babyChange(), radioRack(), fileShelf(), chartTable()], { by: 'scripts/blackwater-customs-kit.mjs', dryRun: process.argv.includes('--dry') });
