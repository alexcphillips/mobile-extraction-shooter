// The big props of Blackwater's ship and berth (HB-2, M4), at the sizes its plan gives them
// (blackwater-ship-plan.mjs): vehicles in transit, the berth's machines, what stands on deck and in the
// engine room. The cabins' furniture is blackwater-ship-cabin-kit.mjs. No loot in them.
//
//   node scripts/blackwater-ship-kit.mjs [--dry]
//
// - export-suv, export-city-van: new cars on their way to a dealer, white film over the hood and roof.
// - freight-trailer: a box trailer on its landing legs, 13 m. cargo-van: a long panel van, 6.4 m.
// - reach-stacker: the berth's container handler, boom down. Fronts of all vehicles on +z.
// - berth-crane: the landmark, a rail crane 31 m tall, its boom out along +x over the ship with a
//   container on the hook. Its legs and sills stop you; nobody climbs it.
// - ship-main-engine, ship-generator: long along z. ship-winch, ship-vent-house (-small),
//   ship-funnel, lashing-rack: on deck, fronts on +z.
// Writes through mapkit/prefab-writer.mjs.
import { along } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r = (v) => Math.round(v * 1000) / 1000;
/** A solid from its corners [x0, y0, z0] to [x1, y1, z1]; `d` the same, drawn only. */
export const b = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({ type: 'box', pos: [r((x0 + x1) / 2), r(y0), r((z0 + z1) / 2)], size: [r(x1 - x0), r(y1 - y0), r(z1 - z0)], color, ...extra });
export const d = (...a) => ({ ...b(...a), collide: false });
/** Cylinders by their middle: standing (from its foot), or lying along x or z. */
export const cy = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [r(x), r(y), r(z)], radius, height, color, sides: 12, collide: false, ...extra });
export const cx = (x, y, z, radius, len, color, extra = {}) => cy(x, y - len / 2, z, radius, len, color, { roll: 90, ...extra });
export const cz = (x, y, z, radius, len, color, extra = {}) => cy(x, y - len / 2, z, radius, len, color, { pitch: 90, ...extra });
const mirror = (f) => [-1, 1].flatMap(f);
/** A drawn box from x = `a` to `c` out from the middle on side `s`. */
export const sd = (s, a, y0, z0, c, y1, z1, color, extra) => d(Math.min(s * a, s * c), y0, z0, Math.max(s * a, s * c), y1, z1, color, extra);
export const make = (id, name, tags, colors, nodes, extra = {}) => ({ formatVersion: 3, id, name, tags, front: 0, colors, nodes, ...extra });
/** A road wheel on side `s`, its hub out. */
const wheel = (s, x, z, rad, w) => [cx(s * x, rad, z, rad, w, 'tire', { sides: 14 }), cx(s * (x + w / 2), rad, z, rad * 0.55, 0.04, 'hub', { sides: 8 })];

const CAR = { paint: '#6f7f8a', film: '#dfe3e2', glass: '#2c3e50', tire: '#232425', hub: '#9aa0a4', trim: '#2f3337', lamp: '#dcd8c6', tail: '#93302b' };
/** What both cars share: sills, arches, wheels, lamps, bumpers; `len` long, `w` wide. */
const carBody = (w, len, axle, rad) => [
  ...mirror((s) => [...[axle, -axle].flatMap((z) => [sd(s, w / 2 - 0.3, 0.32, z - 0.46, w / 2 + 0.012, 0.84, z + 0.46, 'trim', { top: [0.312, 0.56] }), ...wheel(s, w / 2 - 0.12, z, rad, 0.22)]), sd(s, w / 2 - 0.1, 0.3, -axle + 0.5, w / 2 + 0.02, 0.44, axle - 0.5, 'trim')]),
  d(-w / 2 + 0.02, 0.3, len / 2 - 0.14, w / 2 - 0.02, 0.52, len / 2 + 0.06, 'trim'), d(-w / 2 + 0.02, 0.3, -len / 2 - 0.06, w / 2 - 0.02, 0.54, -len / 2 + 0.14, 'trim'),
  d(-0.5, 0.6, len / 2 - 0.05, 0.5, 0.78, len / 2 + 0.035, 'trim'), ...mirror((s) => [sd(s, 0.54, 0.64, len / 2 - 0.08, w / 2 - 0.06, 0.8, len / 2 + 0.03, 'lamp'), sd(s, w / 2 - 0.26, 0.68, -len / 2 - 0.03, w / 2 - 0.05, 0.98, -len / 2 + 0.06, 'tail')]),
];
const suv = make('export-suv', 'New car, SUV', ['vehicle', 'industrial'], CAR, [
  b(-0.9, 0.36, -2.15, 0.9, 0.92, 2.15, 'paint'), d(-0.89, 0.92, 0.95, 0.89, 1.06, 2.13, 'paint', { top: [1.6, 1.05], lean: [0, -0.05] }), d(-0.72, 1.06, 1.05, 0.72, 1.08, 1.95, 'film'),
  b(-0.86, 0.92, -2.1, 0.86, 1.62, 0.95, 'glass', { top: [1.42, 2.4], lean: [0, -0.16] }),
  d(-0.73, 1.62, -1.96, 0.73, 1.68, 0.44, 'paint'), d(-0.6, 1.68, -1.75, 0.6, 1.7, 0.25, 'film'),
  ...[[0.42, -0.1], [-0.62, 0], [-1.72, 0.06]].map(([z, l]) => d(-0.885, 0.92, z - 0.07, 0.885, 1.63, z + 0.07, 'paint', { top: [1.45, 0.12], lean: [0, l] })),
  ...mirror((s) => [sd(s, 0.56, 1.7, -1.8, 0.62, 1.76, 0.2, 'trim'), sd(s, 0.86, 1, 0.52, 1.02, 1.14, 0.66, 'trim'), ...[-0.45, 0.6].map((z) => sd(s, 0.85, 0.46, z, 0.908, 0.9, z + 0.02, 'trim'))]),
  ...carBody(1.8, 4.3, 1.34, 0.36),
]);
const cityVan = make('export-city-van', 'New car, city van', ['vehicle', 'industrial'], { ...CAR, paint: '#b9bdb8' }, [
  b(-0.9, 0.36, -2.15, 0.9, 1.05, 2.15, 'paint'), d(-0.88, 1.05, 1.2, 0.88, 1.2, 2.1, 'paint', { top: [1.55, 0.8], lean: [0, -0.05] }), d(-0.7, 1.2, 1.3, 0.7, 1.22, 1.9, 'film'),
  b(-0.89, 1.05, -2.14, 0.89, 1.84, -0.3, 'paint', { top: [1.66, 1.8] }), b(-0.87, 1.05, -0.3, 0.87, 1.8, 1.24, 'glass', { top: [1.5, 0.95], lean: [0, -0.28] }),
  d(-0.8, 1.84, -2.02, 0.8, 1.88, -0.2, 'film'), d(-0.77, 1.8, -0.32, 0.77, 1.85, 0.5, 'paint'),
  ...mirror((s) => [sd(s, 0.84, 1.05, -0.36, 0.895, 1.8, -0.22, 'paint'), sd(s, 0.86, 1.12, 0.66, 1.02, 1.3, 0.8, 'trim'), sd(s, 0.86, 1.02, -1.9, 0.912, 1.06, -0.4, 'trim'), sd(s, 0.86, 0.5, -0.5, 0.908, 1, -0.48, 'trim')]),
  d(-0.02, 0.6, -2.165, 0.02, 1.78, -2.1, 'trim'), d(-0.6, 1.25, -2.16, -0.12, 1.65, -2.1, 'glass'), d(0.12, 1.25, -2.16, 0.6, 1.65, -2.1, 'glass'),
  ...carBody(1.8, 4.3, 1.34, 0.34),
]);
const cargoVan = make('cargo-van', 'Cargo van, long', ['vehicle', 'industrial'], { ...CAR, paint: '#d3d2c8', band: '#49657a' }, [
  b(-1.02, 0.42, -3.2, 1.02, 1.3, 3.2, 'paint', { top: [2.02, 6.3] }), b(-1, 1.3, -3.17, 1, 2.62, 1.5, 'paint', { top: [1.84, 4.5] }), b(-0.98, 1.3, 1.5, 0.98, 2.4, 2.72, 'glass', { top: [1.7, 0.5], lean: [0, -0.34] }),
  d(-0.9, 2.4, 1.2, 0.9, 2.58, 1.95, 'paint', { top: [1.7, 0.5], lean: [0, -0.12] }), d(-0.96, 1.3, 2.45, 0.96, 1.42, 3.12, 'paint', { top: [1.7, 0.6], lean: [0, -0.05] }),
  ...mirror((s) => [sd(s, 0.96, 1.05, -3.1, 1.035, 1.24, 3, 'band'), sd(s, 0.95, 0.6, 0.05, 1.03, 2.3, 0.08, 'trim'), sd(s, 0.95, 0.6, 1.42, 1.03, 2.3, 1.45, 'trim'), sd(s, 0.98, 1.5, 2.15, 1.2, 1.9, 2.3, 'trim'), sd(s, 0.9, 0.62, -3.24, 1, 1.5, -3.15, 'tail')]),
  d(-0.015, 0.6, -3.21, 0.015, 2.5, -3.15, 'trim'), ...mirror((s) => [sd(s, 0.05, 1.3, -3.24, 0.11, 1.62, -3.16, 'trim')]),
  ...mirror((s) => [2.1, -1.95].flatMap((z) => [sd(s, 0.7, 0.4, z - 0.5, 1.03, 0.92, z + 0.5, 'trim', { top: [0.33, 0.62] }), ...wheel(s, 0.9, z, 0.38, 0.24)])),
  d(-1, 0.36, 3.08, 1, 0.62, 3.28, 'trim'), d(-1, 0.38, -3.3, 1, 0.56, -3.1, 'trim'), d(-0.55, 0.74, 3.12, 0.55, 1, 3.23, 'trim'), ...mirror((s) => [sd(s, 0.62, 0.78, 3.1, 0.94, 1.02, 3.225, 'lamp')]),
]);

const freight = make('freight-trailer', 'Freight trailer', ['vehicle', 'industrial'], { paint: '#c8cac4', band: '#7d3b34', rail: '#8f9499', frame: '#34383b', tire: '#232425', hub: '#9aa0a4', tail: '#93302b', lamp: '#c98a35' }, [
  b(-1.25, 1.25, -6.5, 1.25, 3.85, 6.5, 'paint'), b(-1.1, 0.95, -6.45, 1.1, 1.25, 6.3, 'frame'),
  // rails round its edges, posts down its sides, the band
  ...mirror((s) => [sd(s, 1.2, 3.75, -6.52, 1.275, 3.9, 6.52, 'rail'), sd(s, 1.19, 1.18, -6.52, 1.28, 1.36, 6.52, 'rail'), sd(s, 1.21, 2.2, -6.4, 1.262, 2.75, 6.4, 'band'), ...[-5, -2.5, 0, 2.5, 5].map((z) => sd(s, 1.22, 1.36, z - 0.04, 1.272, 3.75, z + 0.04, 'rail')), sd(s, 1.02, 0.55, -2.3, 1.12, 0.92, 3.1, 'rail'), ...[-1.6, 0.4, 2.4].map((z) => sd(s, 1.03, 0.6, z, 1.1, 0.97, z + 0.08, 'frame'))]),
  // its doors: two leaves, their locking bars and handles, the lamps under them
  d(-1.2, 1.36, -6.54, 1.2, 3.75, -6.48, 'paint'), d(-0.015, 1.36, -6.56, 0.015, 3.75, -6.5, 'frame'), ...mirror((s) => [0.32, 0.82].flatMap((x) => [cy(s * x, 1.4, -6.58, 0.025, 2.3, 'rail', { sides: 6 }), sd(s, x - 0.06, 2.05, -6.62, x + 0.18, 2.11, -6.55, 'frame')])),
  d(-1.2, 0.62, -6.56, 1.2, 0.8, -6.4, 'rail'), ...mirror((s) => [sd(s, 0.8, 0.7, -6.45, 0.9, 1, -6.38, 'frame'), sd(s, 0.86, 0.64, -6.6, 1.16, 0.78, -6.54, 'tail')]),
  // three axles, the landing legs, the refrigerator at the front
  ...[-5.2, -3.95, -2.7].flatMap((z) => [d(-1, 0.4, z - 0.07, 1, 0.55, z + 0.07, 'frame'), ...mirror((s) => [...wheel(s, 1.02, z, 0.49, 0.36), sd(s, 0.62, 0.48, z - 0.05, 0.72, 0.98, z + 0.05, 'frame')])]),
  ...mirror((s) => [b(s * 0.85 - 0.08, 0.08, 3.6, s * 0.85 + 0.08, 0.98, 3.76, 'frame'), sd(s, 0.7, 0, 3.52, 1, 0.08, 3.84, 'frame')]), d(-0.8, 0.5, 3.63, 0.8, 0.58, 3.73, 'frame'),
  d(-0.95, 2.35, 6.5, 0.95, 3.7, 6.78, 'rail', { top: [1.7, 0.28] }), ...[0, 1, 2, 3].map((i) => d(-0.7, 2.6 + i * 0.22, 6.76, 0.7, 2.7 + i * 0.22, 6.8, 'frame')), ...mirror((s) => [sd(s, 1.24, 1.42, 5.9, 1.29, 1.5, 6.05, 'lamp')]),
], { front: 0 });

const reach = make('reach-stacker', 'Reach stacker', ['vehicle', 'industrial'], { paint: '#c4742c', dark: '#34383b', glass: '#2c3e50', tire: '#232425', hub: '#c9a04a', steel: '#8b9195', warn: '#d9b33a' }, [
  b(-1.05, 0.75, -3.6, 1.05, 1.65, 2.6, 'paint'), b(-1.5, 0.95, -3.7, 1.5, 1.95, -2.5, 'paint', { top: [2.7, 1] }), d(-1.3, 1.05, -3.74, 1.3, 1.35, -3.66, 'warn'),
  d(-0.95, 1.65, -2.5, 0.95, 2, -0.9, 'dark'), ...[0, 1, 2, 3].map((i) => d(-0.7, 2, -2.35 + i * 0.35, 0.7, 2.03, -2.2 + i * 0.35, 'steel')),
  ...mirror((s) => [cx(s * 1.35, 0.86, 1.75, 0.86, 0.62, 'tire', { sides: 14, collide: true }), cx(s * 1.68, 0.86, 1.75, 0.44, 0.05, 'hub', { sides: 8 }), cx(s * 1.3, 0.68, -2.1, 0.68, 0.5, 'tire', { sides: 14 }), cx(s * 1.56, 0.68, -2.1, 0.34, 0.05, 'hub', { sides: 8 }), sd(s, 1.02, 1.72, 0.9, 1.7, 1.8, 2.6, 'paint'), sd(s, 1.03, 0.8, -1.2, 1.4, 1.3, 0.7, 'dark'), sd(s, 1.03, 0.62, -1, 1.45, 0.7, 0.5, 'steel')]),
  // the cab, forward on the left of the boom, on its bracket
  b(-1.4, 1.35, -0.62, -0.55, 1.8, 0.68, 'dark'),
  b(-1.45, 1.8, -0.7, -0.5, 3.1, 0.75, 'glass', { top: [0.85, 1.2] }), d(-1.47, 3.1, -0.68, -0.48, 3.2, 0.72, 'paint'), ...[[-1.44, -0.66], [-1.44, 0.68], [-0.56, 0.68], [-0.56, -0.66]].map(([x, z]) => d(x - 0.03, 1.8, z - 0.03, x + 0.03, 3.1, z + 0.03, 'paint')),
  // the boom: pivot at the back, two sections, its rams, the spreader hanging low at the front
  b(0, 1.9, -2.9, 0.7, 2.75, -2.1, 'paint'), along([0.35, 2.55, -2.6], [0.35, 3.95, 2.6], 0.62, 0.62, 'paint', { collide: true }), along([0.35, 3.8, 2.1], [0.35, 4.4, 4.4], 0.46, 0.46, 'steel'), ...[0.02, 0.68].map((x) => along([x, 1.75, 0.3], [x, 3.05, 0.6], 0.14, 0.14, 'steel')),
  d(0.12, 2.9, 4.2, 0.58, 4.5, 4.6, 'dark'), b(-2.4, 2.56, 4.12, 2.4, 2.9, 4.68, 'warn'), ...mirror((s) => [sd(s, 2.4, 2.6, 3.9, 2.6, 2.84, 4.9, 'warn'), sd(s, 2.42, 2.3, 3.92, 2.58, 2.6, 4.08, 'dark'), sd(s, 2.42, 2.3, 4.72, 2.58, 2.6, 4.88, 'dark')]),
  d(-1.02, 3.2, -0.08, -0.9, 3.34, 0.04, 'warn'), ...mirror((s) => [sd(s, 0.7, 1.35, 2.58, 0.95, 1.55, 2.66, 'warn')]),
]);

/** The crane stands on the plan's square (16 × 12), its boom over x = +31. */
function crane() {
  const n = [], LX = 7.5, LZ = 5.5, G = 20, B = 31, A = 30.4;
  for (const x of [-LX, LX]) {
    n.push(b(x - 0.45, 1.1, -LZ - 0.7, x + 0.45, 2.1, LZ + 0.7, 'paint')); // the sill on its bogies
    for (const z of [-LZ, LZ]) n.push(b(x - 0.5, 2.1, z - 0.5, x + 0.5, G, z + 0.5, 'paint', { top: [0.8, 0.8] }), b(x - 0.34, 0.12, z - 1.05, x + 0.34, 0.9, z + 1.05, 'dark'), d(x - 0.2, 0.9, z - 0.35, x + 0.2, 1.1, z + 0.35, 'steel'), ...[-0.62, 0.62].map((q) => cx(x, 0.24, z + q, 0.24, 0.3, 'steel', { sides: 10 })), d(x - 0.52, 2.5, z - 0.52, x + 0.52, 3.1, z + 0.52, 'warn'));
    n.push(d(x - 0.35, 13.2, -LZ + 0.4, x + 0.35, 14.1, LZ - 0.4, 'paint'), d(x - 0.4, G - 0.9, -LZ + 0.4, x + 0.4, G - 0.05, LZ - 0.4, 'paint'));
    for (const s of [-1, 1]) n.push(along([x, 14, s * (LZ - 0.3)], [x, 19.2, 0], 0.3, 0.3, 'steel'));
  }
  for (const z of [-LZ, LZ]) n.push(d(-LX + 0.42, 13.3, z - 0.33, LX - 0.42, 14, z + 0.33, 'paint'), along([-LX + 0.3, 14, z], [LX - 0.3, 19.3, z], 0.34, 0.34, 'steel'));
  // the boom: two girders, ties between them, a walkway with a rail down one side
  for (const z of [-1.7, 1.7]) n.push(d(-12, G, z - 0.4, B, G + 1.3, z + 0.4, 'paint'));
  for (let x = -11.7; x < B; x += 6) n.push(d(x, G + 0.3, -1.3, x + 0.35, G + 1, 1.3, 'steel'));
  n.push(d(-12, G + 0.9, 2.1, B, G + 0.97, 2.85, 'dark'), d(-12, G + 1.9, 2.78, B, G + 1.96, 2.84, 'warn')); for (let x = -11.9; x <= B; x += 4.29) n.push(d(x, G + 0.97, 2.78, x + 0.06, G + 1.9, 2.84, 'warn'));
  // the apex over the water-side legs, and its stays
  for (const z of [-1.7, 1.7]) n.push(along([LX - 0.4, G + 1.3, z * 1.3], [LX, A, z * 0.35], 0.5, 0.5, 'paint'), along([LX, A - 0.2, z * 0.4], [19.5, G + 1.3, z], 0.18, 0.18, 'steel'), along([LX, A - 0.1, z * 0.4], [B - 0.8, G + 1.3, z], 0.18, 0.18, 'steel'), along([LX, A - 0.2, z * 0.4], [-9.6, G + 1.3, z], 0.18, 0.18, 'steel'));
  n.push(d(LX - 0.5, A - 0.5, -0.9, LX + 0.5, A + 0.2, 0.9, 'dark'), d(LX - 0.1, A + 0.2, -0.1, LX + 0.1, A + 0.75, 0.1, 'warn'));
  // the machinery house, its louvers
  n.push(d(-10.4, G + 1.3, -2.1, -3.2, G + 4, 2.05, 'house'), d(-10.6, G + 4, -2.3, -3, G + 4.2, 2.25, 'dark'), ...mirror((s) => [0, 1, 2].map((i) => d(-9.6 + i * 2.2, G + 2, s < 0 ? -2.15 : 2.03, -8.2 + i * 2.2, G + 3.2, s < 0 ? -2.08 : 2.1, 'dark'))));
  // the trolley, its cab, the ropes, the spreader and the box on it
  const X = 26.5, low = 15.4;
  n.push(d(X - 1.8, G - 0.45, -2.2, X + 1.8, G - 0.02, 2.2, 'dark'), d(X - 4, G - 2.7, -1, X - 2.1, G - 0.45, 1, 'glass'), d(X - 4.1, G - 0.45, -1.1, X - 1.8, G - 0.25, 1.1, 'paint'), d(X - 4.05, G - 2.85, -1.05, X - 2.05, G - 2.7, 1.05, 'paint'));
  for (const z of [-1.4, 1.4]) for (const x of [-0.9, 0.9]) n.push(d(X + x - 0.03, low + 0.5, z - 0.03, X + x + 0.03, G - 0.45, z + 0.03, 'dark'));
  n.push(d(X - 1.35, low, -3.9, X + 1.35, low + 0.5, 3.9, 'warn'), { type: 'prefab', prefab: 'shipping-container-stacked', pos: [X, r(low - 2.82), 0], colors: { paint: '#a65a3a', 'paint-dark': '#7f4229' } });
  // a zigzag of stairs up one land-side leg, drawn: nobody goes up
  for (let k = 0; k < 6; k++) { const y = 2.2 + k * 2.9, [p, q] = k % 2 ? [LZ - 0.6, LZ - 4.2] : [LZ - 4.2, LZ - 0.6]; n.push(along([-LX - 0.95, y, p], [-LX - 0.95, y + 2.9, q], 0.7, 0.14, 'dark'), d(-LX - 1.32, y + 2.86, q - 0.45, -LX - 0.5, y + 2.96, q + 0.45, 'dark')); }
  return make('berth-crane', 'Berth crane', ['industrial', 'landmark'], { paint: '#3f6a86', steel: '#9aa3a8', dark: '#343c42', warn: '#d9a233', house: '#d5d6cf', glass: '#2c3e50' }, n);
}

const engine = make('ship-main-engine', 'Ship main engine', ['industrial'], { paint: '#7c9284', dark: '#3b4744', steel: '#9ba19f', pipe: '#b9b6a9', hot: '#8a6a52', grate: '#5b6266', rail: '#c7a53a' }, [
  b(-1.05, 0, -4.4, 1.05, 0.5, 4.2, 'dark'), b(-0.95, 0.5, -4.2, 0.95, 1.7, 3.6, 'paint', { top: [1.7, 7.7] }), b(-0.72, 1.7, -4.05, 0.72, 2.35, 3.4, 'paint'),
  // crankcase doors down both sides, a head and its cover to each cylinder
  ...Array.from({ length: 7 }, (_, i) => -3.55 + i * 1.05).flatMap((z) => [...mirror((s) => [sd(s, 0.8, 0.7, z - 0.36, 0.965, 1.35, z + 0.36, 'steel')]), b(-0.6, 2.35, z - 0.42, 0.6, 2.7, z + 0.42, 'steel', { top: [1.1, 0.78] }), d(-0.36, 2.7, z - 0.3, 0.36, 2.92, z + 0.3, 'paint', { top: [0.6, 0.5] }), cx(0.86, 2.5, z, 0.12, 0.6, 'hot', { sides: 8 })]),
  cz(1.18, 2.55, -0.3, 0.24, 7.4, 'hot', { sides: 10 }), cz(-0.86, 2, -0.3, 0.13, 7.2, 'pipe', { sides: 8 }), cz(-0.98, 0.62, -0.3, 0.09, 7.4, 'pipe', { sides: 8 }),
  // the turbocharger on the exhaust's end, its duct up; the flywheel and shaft at the other
  cx(0.55, 2.7, 3.85, 0.52, 0.8, 'steel', { sides: 12 }), cx(1.12, 2.7, 3.85, 0.36, 0.4, 'dark', { sides: 12 }), b(0.1, 0.5, 3.6, 1, 2.2, 4.15, 'paint'), cy(1.18, 2.9, 3.85, 0.26, 1.2, 'hot', { sides: 10 }),
  cz(0, 0.98, -4.35, 0.8, 0.22, 'steel', { sides: 14 }), cz(0, 0.98, -4.62, 0.2, 0.4, 'steel', { sides: 10 }),
  // the walkway along the heads
  b(-1.55, 1.62, -4.1, -0.96, 1.7, 3.5, 'grate'), ...[-4, -1.5, 1, 3.42].flatMap((z) => [b(-1.55, 0, z - 0.04, -1.47, 1.62, z + 0.04, 'grate'), d(-1.55, 1.7, z - 0.03, -1.49, 2.7, z + 0.03, 'rail')]), d(-1.55, 2.66, -4.1, -1.49, 2.72, 3.5, 'rail'), d(-1.55, 2.18, -4.1, -1.5, 2.23, 3.5, 'rail'),
]);
const generator = make('ship-generator', 'Ship generator', ['industrial'], { paint: '#6d8a97', dark: '#3a4348', steel: '#9ba19f', hot: '#8a6a52', panel: '#d5d6cf', warn: '#c7a53a' }, [
  b(-0.7, 0, -1.85, 0.7, 0.28, 1.85, 'dark'), b(-0.5, 0.28, -0.7, 0.5, 1.25, 1.2, 'paint', { top: [0.8, 1.8] }), ...[-0.4, 0.05, 0.5, 0.95].map((z) => d(-0.28, 1.25, z - 0.17, 0.28, 1.5, z + 0.17, 'steel', { top: [0.46, 0.28] })),
  cz(0, 0.86, -1.25, 0.52, 1.1, 'paint', { sides: 12, collide: true }), cz(0, 0.86, -1.82, 0.36, 0.06, 'dark', { sides: 12 }), ...[-0.42, 0.34].map((x) => b(x, 0.28, -1.7, x + 0.08, 0.7, -0.8, 'dark')),
  b(-0.62, 0.28, 1.3, 0.62, 1.6, 1.72, 'dark'), ...[0, 1, 2, 3, 4].map((i) => d(-0.52, 0.45 + i * 0.22, 1.7, 0.52, 0.56 + i * 0.22, 1.76, 'steel')),
  cz(0.34, 1.38, 0.3, 0.1, 1.6, 'hot', { sides: 8 }), cy(0.34, 1.3, -0.5, 0.12, 1, 'hot', { sides: 8 }), d(-0.3, 1.36, -1.6, 0.3, 1.8, -1, 'panel'), d(-0.34, 1.46, -1.5, -0.29, 1.7, -1.1, 'dark'), d(-0.85, 0.28, -0.4, -0.5, 0.36, 0.9, 'warn'),
]);

const winch = make('ship-winch', 'Ship winch', ['industrial'], { paint: '#5f7d6d', dark: '#363d3b', steel: '#8b9195', rope: '#b9a57a' }, [
  b(-1.65, 0, -0.85, 1.65, 0.12, 0.85, 'dark'), ...[-1.05, 0.35].map((x) => b(x - 0.07, 0.12, -0.6, x + 0.07, 1.25, 0.6, 'paint', { top: [0.14, 0.5] })),
  cx(-0.35, 0.72, 0, 0.34, 1.26, 'rope', { sides: 12, collide: true }), ...[-0.94, 0.24].map((x) => cx(x, 0.72, 0, 0.56, 0.07, 'steel', { sides: 14 })), cx(-1.35, 0.72, 0, 0.26, 0.5, 'steel', { sides: 10 }), cx(-1.62, 0.72, 0, 0.36, 0.05, 'steel', { sides: 12 }),
  b(0.5, 0.12, -0.5, 1.05, 1.15, 0.5, 'paint', { top: [0.5, 0.8] }), cx(1.32, 0.66, 0, 0.26, 0.56, 'dark', { sides: 10 }), b(1.1, 0.12, -0.25, 1.55, 0.42, 0.25, 'dark'), d(0.62, 1.15, 0.28, 0.68, 1.6, 0.34, 'dark'), cy(0.65, 1.58, 0.31, 0.06, 0.1, 'rope', { sides: 6 }),
]);
const vent = (id, w) => make(id, w > 2 ? 'Ship vent house' : 'Ship vent house, small', ['industrial'], { paint: '#d3d5cf', dark: '#3b4347', trim: '#8f9698', base: '#6f7d74' }, [
  b(-w / 2, 0, -0.6, w / 2, 0.3, 0.6, 'base'), b(-w / 2 + 0.06, 0.3, -0.54, w / 2 - 0.06, 2.05, 0.54, 'paint'), b(-w / 2 - 0.05, 2.05, -0.68, w / 2 + 0.05, 2.2, 0.68, 'trim', { top: [w - 0.2, 0.9] }),
  ...[-1, 1].flatMap((s) => [...[0, 1, 2, 3, 4].map((i) => ({ ...d(-w / 2 + 0.24, 0.95 + i * 0.2, Math.min(s * 0.52, s * 0.6), w / 2 - 0.24, 1.06 + i * 0.2, Math.max(s * 0.52, s * 0.6), 'dark') })), ...[-1, 1].map((q) => sd(q, w / 2 - 0.24, 0.86, Math.min(s * 0.5, s * 0.58), w / 2 - 0.16, 1.94, Math.max(s * 0.5, s * 0.58), 'trim'))]),
  d(w / 2 - 0.08, 0.7, -0.2, w / 2 + 0.02, 1.1, 0.2, 'trim'), cx(w / 2 + 0.05, 0.9, 0, 0.15, 0.04, 'dark', { sides: 8 }),
]);
const funnel = make('ship-funnel', 'Ship funnel', ['industrial', 'landmark'], { paint: '#c4512f', band: '#e2e2da', dark: '#2f3538', trim: '#8f9698', pipe: '#5a5f61' }, [
  b(-1.5, 0, -1.4, 1.5, 1, 1.4, 'band'), b(-1.42, 1, -1.32, 1.42, 7.2, 1.32, 'paint', { top: [2.3, 2.1], lean: [0, -0.15] }), d(-1.33, 4, -1.36, 1.33, 5.1, 1.19, 'band', { top: [2.52, 2.4], lean: [0, -0.03] }), d(-1.22, 7.2, -1.27, 1.22, 7.55, 0.97, 'dark'),
  ...[[-0.55, 0.3], [0.1, -0.55], [0.6, 0.25]].map(([x, z], i) => cy(x, 7.5, z - 0.15, i ? 0.2 : 0.28, 1 + i * 0.2, 'pipe', { sides: 10 })),
  ...mirror((s) => [0, 1, 2, 3].map((i) => sd(s, 1.3, 1.5 + i * 0.3, -0.7, 1.45, 1.66 + i * 0.3, 0.7, 'dark'))), d(-0.35, 0.15, 1.38, 0.35, 0.95, 1.44, 'trim'),
]);
const lashing = make('lashing-rack', 'Lashing gear rack', ['industrial'], { frame: '#4a5257', bar: '#a19c8c', bin: '#b0692f', chain: '#73787a' }, [
  ...[-1.27, -0.03, 1.21].map((x) => b(x, 0, -0.32, x + 0.06, 1.9, 0.32, 'frame')), b(-1.21, 0.2, -0.3, 1.21, 0.26, 0.3, 'frame'), b(-1.21, 1.82, -0.3, 1.21, 1.88, 0.3, 'frame'), d(-1.21, 1.2, -0.3, 1.21, 1.28, -0.24, 'frame'), d(-1.21, 0.7, 0.24, 1.21, 0.76, 0.3, 'frame'),
  // lashing rods stood in their slots, turnbuckle bins, chains over the hooks
  ...Array.from({ length: 9 }, (_, i) => ({ ...cy(-1.08 + i * 0.12, 0.26, -0.06, 0.022, 1.45, 'bar', { sides: 6 }), pitch: -6 })), b(0.12, 0.26, -0.24, 0.62, 0.66, 0.24, 'bin'), b(0.68, 0.26, -0.24, 1.16, 0.66, 0.24, 'bin'), ...[0.2, 0.42, 0.64, 0.86, 1.06].map((x) => d(x, 0.8 + x * 0.12, 0.2, x + 0.07, 1.74, 0.31, 'chain')), d(0.03, 1.7, 0.2, 1.21, 1.78, 0.26, 'frame'),
]);

/** A closed lifeboat on its davits, for a roof's edge: the davits stand at −x, the boat hangs out over +x. */
const lifeboat = make('ship-lifeboat', 'Ship lifeboat', ['industrial'], { boat: '#d9602e', shade: '#b04a22', white: '#e2e2da', dark: '#2c3438', steel: '#8f979b' }, [
  b(-0.55, 1.05, -2.7, 0.95, 2.05, 2.7, 'boat', { top: [2.3, 6.6] }), d(-0.35, 0.93, -2.3, 0.75, 1.05, 2.3, 'shade'), d(-1.0, 2.05, -3.34, 1.4, 2.2, 3.34, 'white'), b(-0.9, 2.2, -3.1, 1.3, 3.05, 3.1, 'boat', { top: [1.4, 4.9] }), d(-0.35, 3.05, 0.5, 0.75, 3.5, 1.7, 'boat', { top: [0.8, 0.9] }),
  d(-0.28, 3.14, 1.35, 0.68, 3.36, 1.62, 'dark', { top: [0.6, 0.1], lean: [0, -0.12] }), ...mirror((s) => [-1.7, -0.9, -0.1].map((z) => d(0.2 + s * 1.0 - 0.06, 2.42, z, 0.2 + s * 1.0 + 0.06, 2.66, z + 0.45, 'dark', { lean: [-s * 0.12, 0] }))),
  ...[-2, 2].flatMap((z) => [b(-1.95, 0, z - 0.18, -1.45, 0.25, z + 0.18, 'steel'), along([-1.7, 0.2, z], [-1.55, 3.9, z], 0.24, 0.24, 'steel'), along([-1.62, 3.78, z], [0.34, 4.12, z], 0.22, 0.22, 'steel'), d(0.16, 2.9, z - 0.035, 0.24, 4.05, z + 0.035, 'dark'), d(-1.6, 1.35, z - 0.09, -0.6, 1.5, z + 0.09, 'steel')]),
  d(-1.78, 0.5, -1.9, -1.62, 0.62, 1.9, 'steel'),
]);
/** The bridge's mast: radars, aerials and lights on a tapering post, a platform half way. */
const mast = make('ship-bridge-mast', 'Ship bridge mast', ['industrial', 'landmark'], { paint: '#dcddd6', dark: '#34393c', steel: '#8f979b', lamp: '#d9b34a', red: '#a8463a' }, [
  b(-0.6, 0, -0.6, 0.6, 0.3, 0.6, 'steel'), b(-0.38, 0.3, -0.38, 0.38, 6.2, 0.38, 'paint', { top: [0.3, 0.3] }), d(-0.85, 2.9, -0.75, 0.85, 3, 0.95, 'steel'), ...mirror((s) => [along([s * 0.3, 2.2, 0], [s * 0.8, 2.92, 0], 0.09, 0.09, 'steel')]),
  cy(0, 3, 0.62, 0.17, 0.4, 'dark', { sides: 8 }), d(-1.3, 3.4, 0.52, 1.3, 3.62, 0.74, 'paint'), d(-0.9, 4.55, -0.05, 0.9, 4.65, 0.75, 'steel'), cy(0, 4.65, 0.5, 0.13, 0.3, 'dark', { sides: 8 }), d(-0.85, 4.95, 0.42, 0.85, 5.1, 0.58, 'paint'),
  d(-1.9, 5.55, -0.06, 1.9, 5.67, 0.06, 'steel'), ...[-1.8, -1.1, 1.1, 1.8].map((x, i) => cy(x, 5.67, 0, 0.03, i % 3 ? 1.1 : 1.8, 'dark', { sides: 6 })), ...[-1.45, 1.45].map((x) => cy(x, 5.3, 0, 0.11, 0.25, x < 0 ? 'red' : 'lamp', { sides: 8 })), cy(0, 6.2, 0, 0.12, 0.3, 'lamp', { sides: 8 }), cy(0, 6.5, 0, 0.03, 0.9, 'dark', { sides: 6 }),
  ...Array.from({ length: 9 }, (_, i) => d(-0.2, 0.7 + i * 0.27, -0.45 + i * 0.011, 0.2, 0.74 + i * 0.27, -0.3, 'steel')),
]);

if (import.meta.filename === process.argv[1])
  await writePrefabs([suv, cityVan, cargoVan, freight, reach, crane(), engine, generator, winch, vent('ship-vent-house', 2.4), vent('ship-vent-house-small', 1.5), funnel, lashing, lifeboat, mast], { by: 'scripts/blackwater-ship-kit.mjs', dryRun: process.argv.includes('--dry') });
