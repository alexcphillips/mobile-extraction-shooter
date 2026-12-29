// The furniture of Blackwater's ship and its berth office (HB-2, M4), at the sizes the plan gives it
// (blackwater-ship-plan.mjs). The big props are blackwater-ship-kit.mjs. No loot in them, and nothing small
// left on a surface (docs/props.md). Origins on the floor under the middle, fronts on +z (where you
// stand or sit to use it), backs to the wall. The look is a working ship's: steel painted pale green
// or cream, wood only where the captain lives, everything with a raised edge or fixed to the deck.
//
//   node scripts/blackwater-ship-cabin-kit.mjs [--dry]
//
// - Bridge: ship-bridge-console (7.4 m), ship-pilot-chair, ship-chart-table.
// - Engine side: ship-control-desk (4.6 m), ship-switchboard (2.33 m, butts in a row),
//   ship-spares-rack, ship-workbench.
// - Radio room and offices: ship-radio-desk, ship-radio-rack, ship-office-desk, ship-plan-chest.
// - Crew: ship-bunk (its curtains half drawn), ship-mess-table (seats fixed to it), ship-settee,
//   ship-galley-range, ship-galley-counter, ship-serving-counter, ship-suit-rack, ship-bench,
//   ship-stall, ship-shower, ship-basins.
// - The captain: captain-desk, captain-bed, captain-wardrobe, captain-dining-table, captain-low-table.
// - The strongroom: bonded-locker, bonded-table. The berth: berth-counter, berth-seats, berth-board.
import { writePrefabs } from './mapkit/prefab-writer.mjs';
import { b, cx, cy, cz, d, make, sd } from './blackwater-ship-kit.mjs';

const mirror = (f) => [-1, 1].flatMap(f);
const C = { steel: '#a9b3a8', edge: '#86928a', dark: '#363d40', metal: '#8f979a', screen: '#4f8f82', lamp: '#d3ab4a', red: '#a8463a', cream: '#d8d3c1', wood: '#7a5a3f', 'wood-dark': '#5e4430', cloth: '#4d6174', white: '#e2e1d9' };
const pick = (...k) => Object.fromEntries(k.map((q) => [q, C[q]]));
const legs = (x, z, h, w, color, y = 0) => [-1, 1].flatMap((i) => [-1, 1].map((k) => b(i * x - w / 2, y, k * z - w / 2, i * x + w / 2, h, k * z + w / 2, color)));
const N = [];
const add = (id, name, tags, colors, nodes) => N.push(make(id, name, tags, colors, nodes));

// ---- the bridge ----
{
  const n = [b(-3.7, 0.1, -0.5, 3.7, 0.86, 0.2, 'steel', { top: [7.4, 0.62] }), b(-3.6, 0, -0.42, 3.6, 0.1, 0.1, 'dark'), b(-3.7, 0.86, -0.5, 3.7, 0.92, 0.36, 'edge'), b(-3.66, 0.92, -0.48, 3.66, 1.28, -0.06, 'steel', { top: [7.3, 0.16], lean: [0, -0.1] })];
  // five stations: a screen in each, sloped with the panel, the desk's keys and levers in front
  for (const [i, x] of [-2.95, -1.55, 0, 1.55, 2.95].entries()) {
    const w = i === 2 ? 0.62 : 0.5;
    n.push(d(x - w, 0.97, -0.24, x + w, 1.24, -0.02, 'dark', { top: [2 * w, 0.06], lean: [0, -0.13] }), d(x - w + 0.06, 1, -0.2, x + w - 0.06, 1.21, 0, i % 2 ? 'screen' : 'screen-dim', { top: [2 * w - 0.12, 0.04], lean: [0, -0.09] }));
    if (i !== 2) n.push(d(x - 0.42, 0.92, 0.08, x + 0.3, 0.945, 0.26, 'dark'), ...[0, 1, 2].map((q) => d(x - 0.34 + q * 0.2, 0.945, 0.13, x - 0.24 + q * 0.2, 0.965, 0.21, q ? 'metal' : 'lamp')));
    n.push(d(x - 0.55, 0.24, 0.12, x + 0.55, 0.78, 0.205, 'edge'), d(x - 0.14, 0.62, 0.2, x + 0.14, 0.66, 0.235, 'dark'));
  }
  // the helm in the middle: a small wheel on its column, the engine levers beside it
  n.push(d(-0.1, 0.92, 0.12, 0.1, 1.1, 0.3, 'dark'), cz(0, 1.12, 0.36, 0.23, 0.05, 'dark', { sides: 12 }), cz(0, 1.12, 0.39, 0.16, 0.04, 'steel', { sides: 12 }), cz(0, 1.12, 0.41, 0.05, 0.05, 'dark', { sides: 8 }), b(0.52, 0.92, 0.04, 0.84, 1.02, 0.32, 'dark'), ...[0.6, 0.72].map((x) => d(x, 1.02, 0.15, x + 0.05, 1.24, 0.2, 'metal')), ...[0.58, 0.7].map((x) => d(x, 1.22, 0.13, x + 0.09, 1.3, 0.22, 'red')));
  // the overhead rail everyone holds in a sea
  n.push(cx(0, 0.8, 0.41, 0.022, 7.2, 'metal', { sides: 6 }), ...[-3.5, -2.25, -0.8, 0.8, 2.25, 3.5].map((x) => d(x - 0.02, 0.78, 0.18, x + 0.02, 0.82, 0.41, 'metal')));
  add('ship-bridge-console', 'Bridge console', ['industrial', 'office'], { ...pick('steel', 'edge', 'dark', 'metal', 'screen', 'lamp', 'red'), 'screen-dim': '#3f7472' }, n);
}
add('ship-pilot-chair', 'Pilot chair', ['furniture'], { ...pick('dark', 'metal'), seat: '#4a4038' }, [
  b(-0.26, 0, -0.26, 0.26, 0.06, 0.26, 'metal'), cy(0, 0.06, 0, 0.07, 0.5, 'metal', { sides: 8 }), b(-0.27, 0.56, -0.26, 0.27, 0.7, 0.28, 'seat'), b(-0.26, 0.7, -0.33, 0.26, 1.34, -0.19, 'seat', { top: [0.42, 0.12], lean: [0, -0.07] }), d(-0.17, 1.34, -0.4, 0.17, 1.5, -0.28, 'seat'),
  ...mirror((s) => [sd(s, 0.27, 0.84, -0.22, 0.35, 0.9, 0.2, 'dark'), sd(s, 0.28, 0.62, -0.1, 0.33, 0.84, -0.03, 'metal')]), d(-0.2, 0.2, 0.24, 0.2, 0.25, 0.36, 'metal'), d(-0.03, 0.2, 0.05, 0.03, 0.25, 0.26, 'metal'),
]);
add('ship-chart-table', 'Chart table', ['furniture', 'office'], { ...pick('steel', 'edge', 'dark', 'wood', 'metal', 'lamp'), chart: '#d6d9cc', sea: '#8fb0ba', land: '#c9b98a' }, [
  b(-1.22, 0.1, -0.6, 1.22, 0.92, 0.6, 'steel'), b(-1.14, 0, -0.52, 1.14, 0.1, 0.52, 'dark'), b(-1.3, 0.92, -0.7, 1.3, 0.98, 0.7, 'wood'),
  ...mirror((s) => [d(Math.min(s * 1.24, s * 1.3), 0.98, -0.7, Math.max(s * 1.24, s * 1.3), 1.02, 0.7, 'wood'), d(-1.24, 0.98, Math.min(s * 0.64, s * 0.7), 1.24, 1.02, Math.max(s * 0.64, s * 0.7), 'wood')]),
  d(-1.05, 0.98, -0.52, 0.75, 0.99, 0.5, 'chart'), d(-0.98, 0.99, -0.46, 0.68, 0.997, 0.44, 'sea'), d(-0.98, 0.997, 0.02, -0.3, 1.003, 0.44, 'land', { top: [0.5, 0.3] }), d(0.2, 0.997, -0.46, 0.68, 1.003, -0.1, 'land'),
  ...[0, 1, 2, 3].flatMap((i) => [d(-1.1, 0.16 + i * 0.185, 0.6, 1.1, 0.32 + i * 0.185, 0.625, 'edge'), ...mirror((s) => [d(s * 0.6 - 0.12, 0.23 + i * 0.185, 0.625, s * 0.6 + 0.12, 0.255 + i * 0.185, 0.65, 'metal')])]),
  d(1.02, 1, -0.6, 1.08, 1.45, -0.54, 'dark'), d(0.62, 1.41, -0.62, 1.08, 1.46, -0.52, 'dark'), d(0.5, 1.33, -0.68, 0.74, 1.43, -0.46, 'lamp', { top: [0.12, 0.12] }),
]);

// ---- the engine side ----
{
  const n = [b(-2.3, 0.1, -0.5, 2.3, 0.84, 0.2, 'steel'), b(-2.2, 0, -0.44, 2.2, 0.1, 0.12, 'dark'), b(-2.3, 0.84, -0.5, 2.3, 0.9, 0.42, 'edge'), b(-2.26, 0.9, -0.48, 2.26, 1.4, -0.05, 'steel', { top: [4.5, 0.16], lean: [0, -0.12] })];
  // round gauges in rows on the slope, a row of lamps under them, the big telegraph lever
  for (const x of [-1.9, -1.5, -1.1, 0.6, 1, 1.4]) n.push({ ...cz(x, 1.2, -0.13, 0.14, 0.06, 'dark', { sides: 12 }), pitch: 73 }, { ...cz(x, 1.2, -0.105, 0.11, 0.05, 'white', { sides: 12 }), pitch: 73 });
  n.push(...[-1.95, -1.7, -1.45, -1.2, 0.55, 0.8, 1.05, 1.3].map((x, i) => d(x, 0.94, -0.12, x + 0.12, 1.02, -0.01, i % 3 ? 'lamp' : 'red')), d(-0.7, 0.96, -0.2, 0.3, 1.36, -0.03, 'dark', { top: [1, 0.06], lean: [0, -0.13] }), d(-0.62, 1, -0.17, 0.22, 1.32, -0.005, 'screen', { top: [0.84, 0.04], lean: [0, -0.09] }));
  n.push(b(1.72, 0.9, -0.1, 2.12, 1.3, 0.3, 'dark'), cx(1.92, 1.32, 0.1, 0.22, 0.3, 'metal', { sides: 12 }), d(1.88, 1.4, 0.12, 1.96, 1.78, 0.2, 'metal'), d(1.84, 1.74, 0.1, 2, 1.84, 0.22, 'red'));
  n.push(...[-1.72, -0.58, 0.58, 1.72].flatMap((x) => [d(x - 0.5, 0.2, 0.2, x + 0.5, 0.76, 0.225, 'edge'), d(x + 0.3, 0.46, 0.225, x + 0.36, 0.6, 0.25, 'dark')]), ...[-0.9, -0.5, -0.1].map((x) => d(x, 0.9, 0.1, x + 0.26, 0.925, 0.3, 'dark')));
  add('ship-control-desk', 'Engine control desk', ['industrial', 'office'], pick('steel', 'edge', 'dark', 'metal', 'screen', 'lamp', 'red', 'white'), n);
}
add('ship-switchboard', 'Ship switchboard', ['industrial'], pick('steel', 'edge', 'dark', 'metal', 'white', 'lamp', 'red'), [
  b(-1.165, 0.08, -0.33, 1.165, 2.1, 0.28, 'steel'), b(-1.13, 0, -0.28, 1.13, 0.08, 0.24, 'dark'), b(-1.165, 2.1, -0.33, 1.165, 2.16, 0.32, 'edge'),
  ...[-0.775, 0, 0.775].flatMap((x, i) => [d(x - 0.36, 0.14, 0.28, x + 0.36, 0.98, 0.31, 'edge'), d(x - 0.36, 1.04, 0.28, x + 0.36, 2.04, 0.31, 'edge'), ...[-0.18, 0.18].map((q) => cz(x + q, 1.8, 0.31, 0.12, 0.04, 'dark', { sides: 10 })), ...[-0.18, 0.18].map((q) => cz(x + q, 1.8, 0.335, 0.09, 0.02, 'white', { sides: 10 })), ...[-0.2, 0, 0.2].map((q, k) => d(x + q - 0.035, 1.5, 0.31, x + q + 0.035, 1.57, 0.34, (k + i) % 3 ? 'lamp' : 'red')), d(x - 0.09, 1.14, 0.31, x + 0.09, 1.4, 0.35, 'dark'), d(x - 0.025, 1.22, 0.35, x + 0.025, 1.4, 0.42, 'metal'), d(x + 0.26, 0.5, 0.31, x + 0.3, 0.7, 0.345, 'dark')]),
  cx(0, 1.02, 0.4, 0.022, 2.2, 'metal', { sides: 6 }), ...[-1.05, 0, 1.05].map((x) => d(x - 0.02, 1, 0.28, x + 0.02, 1.04, 0.4, 'metal')),
]);
add('ship-spares-rack', 'Engine spares rack', ['industrial', 'workshop'], { ...pick('edge', 'metal', 'dark', 'red'), ring: '#b3b6b0', brass: '#a68a4c' }, [
  ...[-1.2, 1.14].flatMap((x) => [-0.29, 0.23].map((z) => b(x, 0, z, x + 0.06, 1.9, z + 0.06, 'edge'))), ...[0.14, 0.86, 1.5].map((y) => b(-1.14, y, -0.28, 1.14, y + 0.05, 0.28, 'edge')), ...[0.23, 0.95, 1.59].map((y) => d(-1.14, y, 0.25, 1.14, y + 0.03, 0.28, 'metal')), d(-1.14, 0.19, -0.285, 1.14, 1.88, -0.26, 'dark'),
  // pistons standing, liner rings leaning in their slots, injectors in a rail; the middle shelf bare between the rings and the box, where a find lies in view
  ...[-0.85, -0.3, 0.25].flatMap((x) => [cy(x, 0.19, -0.02, 0.2, 0.44, 'ring', { sides: 12 }), cy(x, 0.5, -0.02, 0.205, 0.035, 'dark', { sides: 12 })]), b(0.6, 0.19, -0.2, 1.06, 0.6, 0.2, 'red'), ...[-0.9, -0.62, -0.34].map((x) => ({ ...cx(x, 1.16, -0.02, 0.25, 0.08, 'ring', { sides: 12 }) })), b(0.48, 0.91, -0.18, 1.08, 1.24, 0.18, 'dark'), b(-0.9, 1.55, -0.12, 0.9, 1.62, 0.12, 'dark'), ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((x) => cy(x, 1.6, 0, 0.05, 0.24, 'brass', { sides: 8 })),
]);
add('ship-workbench', 'Ship workbench', ['industrial', 'workshop'], { ...pick('edge', 'steel', 'dark', 'metal', 'wood'), vise: '#4b6a80' }, [
  b(-1.6, 0.84, -0.38, 1.6, 0.92, 0.4, 'wood'), b(-1.55, 0.08, -0.36, -0.55, 0.84, 0.32, 'steel'), b(0.75, 0.08, -0.36, 1.55, 0.84, 0.32, 'steel'), b(-0.55, 0.2, -0.34, 0.75, 0.26, 0.28, 'edge'), ...[[-1.5, -0.6], [0.8, 1.5]].map(([p, q]) => d(p, 0, -0.3, q, 0.08, 0.26, 'dark')),
  ...[0, 1, 2].flatMap((i) => [d(-1.5, 0.14 + i * 0.23, 0.32, -0.6, 0.34 + i * 0.23, 0.345, 'edge'), d(-1.2, 0.26 + i * 0.23, 0.345, -0.9, 0.29 + i * 0.23, 0.37, 'dark')]), d(0.8, 0.14, 0.32, 1.5, 0.8, 0.345, 'edge'), d(0.86, 0.44, 0.345, 0.9, 0.6, 0.37, 'dark'),
  d(-1.6, 0.92, -0.4, 1.6, 1.62, -0.36, 'steel'), ...[-1.3, -1.05, -0.8, -0.55].map((x, i) => d(x, 1.12 + i * 0.05, -0.36, x + 0.06, 1.5, -0.33, 'dark')), ...[0, 0.3, 0.6].map((x, i) => cz(x, 1.36, -0.345, 0.12 - i * 0.02, 0.03, 'metal', { sides: 10 })), d(-1.6, 1.62, -0.4, 1.6, 1.66, -0.28, 'edge'),
  b(1, 0.92, 0.02, 1.3, 1.02, 0.36, 'vise'), b(1.02, 1.02, 0.02, 1.28, 1.2, 0.14, 'vise'), d(1.02, 1.02, 0.26, 1.28, 1.2, 0.36, 'vise'), cz(1.15, 1.08, 0.44, 0.03, 0.2, 'metal', { sides: 6 }), d(1.02, 1.06, 0.52, 1.28, 1.09, 0.55, 'metal'),
]);

// ---- the radio room and the offices ----
add('ship-radio-desk', 'Ship radio desk', ['furniture', 'office'], { ...pick('steel', 'edge', 'dark', 'metal', 'screen', 'lamp', 'white'), set: '#5d6b60' }, [
  b(-1.8, 0.74, -0.4, 1.8, 0.8, 0.4, 'edge'), ...[-1.76, -0.6, 0.56, 1.7].map((x) => b(x, 0, -0.38, x + 0.06, 0.74, 0.34, 'steel')), b(-0.54, 0.08, -0.36, 0.56, 0.74, 0.3, 'steel'), ...[0, 1].map((i) => d(-0.48, 0.14 + i * 0.3, 0.3, 0.5, 0.4 + i * 0.3, 0.325, 'edge')), ...[0, 1].map((i) => d(-0.12, 0.28 + i * 0.3, 0.325, 0.14, 0.31 + i * 0.3, 0.35, 'dark')),
  // the sets, bolted along the back: two receivers, the transmitter, the distress panel
  b(-1.76, 0.8, -0.38, 1.76, 0.84, -0.02, 'dark'), b(-1.7, 0.84, -0.36, -0.85, 1.2, -0.04, 'set'), b(-0.78, 0.84, -0.36, 0.5, 1.42, -0.04, 'set'), b(0.57, 0.84, -0.36, 1.7, 1.2, -0.04, 'set'), b(-1.7, 1.2, -0.36, -0.85, 1.42, -0.08, 'steel'), b(0.57, 1.2, -0.36, 1.7, 1.42, -0.08, 'steel'),
  cz(-1.45, 1.03, -0.02, 0.11, 0.05, 'metal', { sides: 12 }), d(-1.24, 0.94, -0.04, -0.93, 1.13, -0.015, 'screen'), d(-0.7, 1.12, -0.04, -0.1, 1.36, -0.015, 'white'), ...[0.04, 0.22, 0.4].map((x) => cz(x, 1.24, -0.025, 0.06, 0.05, 'dark', { sides: 8 })), ...[-0.62, -0.44, -0.26, -0.08, 0.1, 0.28].map((x) => d(x, 0.9, -0.04, x + 0.1, 1, -0.01, 'dark')), d(0.66, 0.92, -0.04, 1.2, 1.12, -0.015, 'screen'), cz(1.42, 1.03, -0.02, 0.1, 0.05, 'metal', { sides: 12 }), ...[0.7, 0.9, 1.1, 1.3].map((x, i) => d(x, 1.27, -0.08, x + 0.08, 1.35, -0.055, i ? 'lamp' : 'white')),
  d(-1.55, 1.27, -0.08, -1, 1.35, -0.06, 'dark'), d(-0.3, 0.8, 0.04, 0.3, 0.825, 0.24, 'dark'),
]);
add('ship-radio-rack', 'Ship radio rack', ['industrial', 'office'], { ...pick('edge', 'dark', 'metal', 'screen', 'lamp'), set: '#5d6b60' }, [
  ...mirror((s) => [-0.32, 0.26].map((z) => b(s * 0.72 - 0.03, 0, z, s * 0.72 + 0.03, 2, z + 0.06, 'edge'))), b(-0.69, 0, -0.3, 0.69, 0.1, 0.3, 'dark'), b(-0.75, 2, -0.34, 0.75, 2.05, 0.34, 'edge'), b(-0.03, 0.1, -0.3, 0.03, 2, 0.3, 'edge'),
  ...mirror((s) => [[0.14, 0.5], [0.55, 0.95], [1, 1.26], [1.31, 1.6], [1.65, 1.94]].flatMap(([y0, y1], i) => { const x = s * 0.36, even = (i + (s > 0 ? 1 : 0)) % 2; return [b(x - 0.32, y0, -0.28, x + 0.32, y1, 0.26, even ? 'set' : 'dark'), d(x - 0.28, y1 - 0.13, 0.26, x + 0.02, y1 - 0.05, 0.28, even ? 'screen' : 'metal'), ...[0.1, 0.2].map((q) => cz(x + q, (y0 + y1) / 2, 0.27, 0.035, 0.04, even ? 'dark' : 'metal', { sides: 8 })), d(x - 0.28, y0 + 0.04, 0.26, x - 0.24, y0 + 0.08, 0.275, 'lamp')]; })),
]);
add('ship-office-desk', 'Ship office desk', ['furniture', 'office'], pick('steel', 'edge', 'dark', 'metal', 'wood'), [
  b(-0.9, 0.74, -0.4, 0.9, 0.79, 0.4, 'wood'), d(-0.92, 0.72, -0.42, 0.92, 0.745, 0.42, 'edge'), b(-0.86, 0.06, -0.36, -0.34, 0.72, 0.34, 'steel'), b(0.8, 0, -0.36, 0.86, 0.72, 0.34, 'steel'), d(-0.34, 0.3, -0.36, 0.8, 0.72, -0.32, 'steel'), d(-0.82, 0, -0.3, -0.38, 0.06, 0.28, 'dark'),
  ...[0, 1, 2].flatMap((i) => [d(-0.82, 0.1 + i * 0.205, 0.34, -0.38, 0.28 + i * 0.205, 0.365, 'edge'), d(-0.7, 0.2 + i * 0.205, 0.365, -0.5, 0.225 + i * 0.205, 0.39, 'metal')]), d(-0.92, 0.79, -0.42, 0.92, 0.83, -0.38, 'edge'),
]);

add('ship-plan-chest', 'Ship plan chest', ['furniture', 'office'], pick('steel', 'edge', 'dark', 'metal'), [
  b(-0.7, 0.08, -0.4, 0.7, 0.9, 0.37, 'steel'), d(-0.65, 0, -0.35, 0.65, 0.08, 0.32, 'dark'), b(-0.73, 0.9, -0.4, 0.73, 0.95, 0.4, 'edge'),
  ...[0, 1, 2, 3, 4].flatMap((i) => [d(-0.65, 0.12 + i * 0.155, 0.37, 0.65, 0.255 + i * 0.155, 0.39, 'edge'), ...mirror((s) => [d(s * 0.36 - 0.09, 0.175 + i * 0.155, 0.39, s * 0.36 + 0.09, 0.2 + i * 0.155, 0.415, 'metal')]), d(-0.05, 0.165 + i * 0.155, 0.39, 0.05, 0.215 + i * 0.155, 0.4, 'dark')]),
]);

// ---- the crew's ----
add('ship-bunk', 'Ship bunk', ['furniture', 'residential'], { ...pick('cream', 'edge', 'metal', 'wood', 'dark'), sheet: '#d9d6ca', blanket: '#4d6174', curtain: '#7d4a3a' }, [
  // long along z, its open side on +x: the wall side and both ends are panels
  b(-0.5, 0, -1, -0.45, 1.95, 1, 'cream'), ...mirror((s) => [b(-0.45, 0, Math.min(s * 0.95, s), 0.48, 1.95, Math.max(s * 0.95, s), 'cream')]), b(-0.45, 0.06, -0.95, 0.44, 0.4, 0.95, 'wood'), b(-0.45, 1.2, -0.95, 0.44, 1.3, 0.95, 'wood'), d(-0.5, 1.95, -1, 0.5, 2, 1, 'edge'),
  ...[0.4, 1.3].flatMap((y) => [b(-0.44, y, -0.93, 0.4, y + 0.13, 0.93, 'sheet', { bulge: [0, 0, 0, 0.02, 0, 0] }), d(-0.43, y + 0.12, -0.92, 0.42, y + 0.19, 0.35, 'blanket', { bulge: [0, 0, 0, 0.03, 0, 0] }), d(-0.32, y + 0.13, 0.5, 0.26, y + 0.24, 0.86, 'sheet', { bulge: [0, 0, 0, 0.04, 0, 0] })]),
  d(0.4, 0.38, -0.95, 0.46, 0.62, 0.4, 'wood'), d(0.4, 1.28, -0.95, 0.46, 1.52, 0.4, 'wood'), ...[-0.85, 0.05].map((z) => d(0.44, 0.12, z, 0.465, 0.36, z + 0.8, 'edge')),
  // the curtains on their rails, bunched to the head's end; the ladder
  ...[1.12, 1.88].map((y) => cz(0.45, y, 0, 0.014, 1.88, 'metal', { sides: 6 })), ...[[0.66, 1.11], [1.55, 1.87]].flatMap(([y0, y1]) => [0, 1, 2, 3].map((i) => d(0.425 + (i % 2) * 0.02, y0, 0.5 + i * 0.1, 0.465 + (i % 2) * 0.02, y1, 0.6 + i * 0.1, 'curtain'))),
  ...[-0.78, -0.46].map((z) => d(0.47, 0, z, 0.5, 1.6, z + 0.04, 'metal')), ...[0.3, 0.6, 0.9, 1.18].map((y) => d(0.47, y, -0.74, 0.5, y + 0.035, -0.46, 'metal')),
]);
add('ship-mess-table', 'Ship mess table', ['furniture'], { ...pick('edge', 'metal', 'dark'), top: '#b9b49f', seat: '#8a4b38' }, [
  b(-1.4, 0.72, -0.36, 1.4, 0.77, 0.36, 'top'), ...mirror((s) => [d(Math.min(s * 1.36, s * 1.41), 0.7, -0.37, Math.max(s * 1.36, s * 1.41), 0.8, 0.37, 'metal'), d(-1.36, 0.7, Math.min(s * 0.325, s * 0.37), 1.36, 0.8, Math.max(s * 0.325, s * 0.37), 'metal')]),
  ...[-0.85, 0.85].flatMap((x) => [b(x - 0.06, 0.05, -0.06, x + 0.06, 0.7, 0.06, 'metal'), d(x - 0.2, 0, -0.2, x + 0.2, 0.05, 0.2, 'dark')]),
  // three seats a side on arms off the frame, so they can't slide in a sea
  d(-1.2, 0.2, -0.05, 1.2, 0.28, 0.05, 'metal'), ...[-0.95, 0, 0.95].flatMap((x) => mirror((s) => [d(x - 0.03, 0.2, Math.min(s * 0.05, s * 0.64), x + 0.03, 0.26, Math.max(s * 0.05, s * 0.64), 'metal'), d(x - 0.03, 0.26, Math.min(s * 0.56, s * 0.64), x + 0.03, 0.42, Math.max(s * 0.56, s * 0.64), 'metal'), b(x - 0.19, 0.42, Math.min(s * 0.42, s * 0.78), x + 0.19, 0.49, Math.max(s * 0.42, s * 0.78), 'seat')])),
]);
add('ship-settee', 'Ship settee', ['furniture'], { ...pick('wood', 'wood-dark', 'cloth'), seam: '#3c4d5d' }, [
  b(-0.95, 0.06, -0.4, 0.95, 0.3, 0.4, 'wood'), d(-0.9, 0, -0.36, 0.9, 0.06, 0.34, 'wood-dark'), b(-0.89, 0.3, -0.3, 0.89, 0.46, 0.42, 'cloth', { bulge: [0, 0, 0, 0.03, 0, 0.02] }), b(-0.89, 0.46, -0.4, 0.89, 0.95, -0.16, 'cloth', { top: [1.78, 0.14], lean: [0, -0.04] }), ...mirror((s) => [b(Math.min(s * 0.89, s * 0.95), 0.3, -0.42, Math.max(s * 0.89, s * 0.95), 0.66, 0.42, 'wood')]), d(-0.95, 0.95, -0.45, 0.95, 1, -0.27, 'wood'),
  ...[-0.3, 0.3].flatMap((x) => [d(x - 0.012, 0.44, -0.12, x + 0.012, 0.497, 0.4, 'seam'), d(x - 0.012, 0.52, -0.2, x + 0.012, 0.93, -0.145, 'seam', { top: [0.024, 0.03], lean: [0, -0.045] })]), ...[-0.62, 0, 0.62].map((x) => d(x - 0.24, 0.12, 0.4, x + 0.24, 0.25, 0.415, 'wood-dark')),
]);
const galley = pick('steel', 'edge', 'dark', 'metal', 'red');
add('ship-galley-range', 'Galley range', ['furniture', 'industrial'], { ...galley, steel: '#b4b9b8', edge: '#8c9394' }, [
  b(-1.07, 0.1, -0.34, 1.07, 0.88, 0.3, 'steel'), d(-1.02, 0, -0.28, 1.02, 0.1, 0.24, 'dark'), b(-1.07, 0.88, -0.35, 1.07, 0.92, 0.34, 'edge'), ...[-0.8, -0.3].flatMap((x) => [-0.16, 0.14].map((z) => cy(x, 0.92, z, 0.13, 0.03, 'dark', { sides: 10 }))), d(0.05, 0.92, -0.26, 0.98, 0.945, 0.26, 'dark'),
  // the sea rail round the top, that holds a pot in a swell
  ...[-1.05, 1.02].map((x) => d(x, 0.92, -0.32, x + 0.03, 1.02, 0.34, 'metal')), ...[-0.02].map((x) => d(x, 0.92, -0.3, x + 0.03, 1.02, 0.32, 'metal')), d(-1.05, 0.99, 0.31, 1.05, 1.02, 0.35, 'metal'), d(-1.07, 0.92, -0.35, 1.07, 1.3, -0.31, 'steel'),
  ...[-0.55, 0.5].flatMap((x) => [d(x - 0.45, 0.18, 0.3, x + 0.45, 0.7, 0.33, 'edge'), d(x - 0.28, 0.28, 0.33, x + 0.28, 0.54, 0.342, 'dark'), d(x - 0.36, 0.63, 0.33, x + 0.36, 0.66, 0.375, 'metal')]), ...[-0.85, -0.65, -0.45, -0.25, 0.3, 0.5, 0.7].map((x, i) => cz(x, 0.79, 0.31, 0.035, 0.04, i === 4 ? 'red' : 'dark', { sides: 8 })),
  b(-1.07, 1.75, -0.35, 1.07, 2.1, 0.2, 'steel', { top: [1.8, 0.35], lean: [0, -0.1] }), d(-1.09, 1.69, -0.36, 1.09, 1.76, 0.22, 'edge'), d(-1.07, 1.3, -0.35, -0.98, 1.7, -0.31, 'edge'), d(0.98, 1.3, -0.35, 1.07, 1.7, -0.31, 'edge'),
]);
add('ship-galley-counter', 'Galley counter', ['furniture', 'industrial'], { ...galley, steel: '#b4b9b8', edge: '#8c9394' }, [
  b(-1.07, 0.1, -0.34, 1.07, 0.88, 0.28, 'steel'), d(-1.02, 0, -0.28, 1.02, 0.1, 0.22, 'dark'), b(-1.07, 0.88, -0.35, 1.07, 0.92, 0.33, 'edge'), d(-1.07, 0.92, -0.35, 1.07, 1.5, -0.31, 'steel'), d(-1.05, 0.92, 0.29, 1.05, 0.96, 0.33, 'metal'),
  d(-0.86, 0.92, -0.2, -0.14, 0.935, 0.2, 'metal'), d(-0.8, 0.935, -0.15, -0.2, 0.94, 0.15, 'dark'), d(-0.52, 0.92, -0.29, -0.48, 1.16, -0.25, 'metal'), d(-0.52, 1.14, -0.29, -0.48, 1.18, -0.04, 'metal'),
  ...[-0.71, 0, 0.71].flatMap((x) => [d(x - 0.33, 0.16, 0.28, x + 0.33, 0.82, 0.305, 'edge'), d(x + 0.2, 0.62, 0.305, x + 0.23, 0.78, 0.33, 'metal')]),
  b(-1.07, 1.5, -0.35, 1.07, 2.1, 0, 'steel'), ...[-0.535, 0.535].flatMap((x) => [d(x - 0.49, 1.54, 0, x + 0.49, 2.06, 0.02, 'edge'), d(x - 0.06, 1.58, 0.02, x + 0.06, 1.61, 0.04, 'dark')]),
]);
add('ship-serving-counter', 'Ship serving counter', ['furniture', 'industrial'], { ...galley, steel: '#b4b9b8', edge: '#8c9394', panel: '#6f8a80' }, [
  b(-1.1, 0.1, -0.3, 1.1, 0.9, 0.2, 'panel'), d(-1.05, 0, -0.24, 1.05, 0.1, 0.14, 'dark'), b(-1.1, 0.9, -0.35, 1.1, 0.95, 0.24, 'edge'), ...[0, 1, 2].map((i) => cx(0, 0.84, 0.27 + i * 0.05, 0.014, 2.16, 'metal', { sides: 6 })), ...[-0.95, 0, 0.95].map((x) => d(x - 0.02, 0.8, 0.2, x + 0.02, 0.84, 0.38, 'metal')),
  ...[-0.72, 0, 0.72].flatMap((x) => [d(x - 0.31, 0.95, -0.26, x + 0.31, 0.965, 0.08, 'metal'), d(x - 0.27, 0.965, -0.22, x + 0.27, 0.97, 0.04, 'dark')]), ...[-1.06, 1.03].map((x) => d(x, 0.95, 0.12, x + 0.03, 1.32, 0.15, 'metal')), d(-1.08, 1.32, -0.06, 1.08, 1.35, 0.2, 'edge'), ...[-0.55, 0.55].map((x) => d(x - 0.5, 0.2, 0.2, x + 0.5, 0.74, 0.22, 'edge')),
]);
add('ship-suit-rack', 'Immersion suit rack', ['furniture', 'industrial'], { ...pick('steel', 'edge', 'dark', 'metal', 'white'), suit: '#c8582c' }, [
  b(-1.1, 0, -0.3, 1.1, 0.12, 0.28, 'dark'), b(-1.1, 0.12, -0.3, 1.1, 2, -0.25, 'steel'), ...[-1.1, 1.04].map((x) => b(x, 0.12, -0.25, x + 0.06, 2, 0.26, 'steel')), b(-1.12, 2, -0.3, 1.12, 2.06, 0.3, 'edge'), cx(0, 1.93, -0.04, 0.02, 2.1, 'metal', { sides: 6 }),
  // four suits hanging open to the lobby from the one rail, so nothing reads as a locker to search
  ...[-0.78, -0.26, 0.26, 0.78].flatMap((x) => [b(x - 0.22, 0.95, -0.18, x + 0.22, 1.62, 0.1, 'suit', { bulge: [0.02, 0.02, 0, 0, 0, 0.05] }), ...mirror((s) => [b(Math.min(x + s * 0.02, x + s * 0.2), 0.28, -0.16, Math.max(x + s * 0.02, x + s * 0.2), 0.96, 0.06, 'suit'), d(Math.min(x + s * 0.02, x + s * 0.2), 0.12, -0.18, Math.max(x + s * 0.02, x + s * 0.2), 0.28, 0.14, 'dark')]), d(x - 0.13, 1.6, -0.16, x + 0.13, 1.9, 0.06, 'suit', { top: [0.18, 0.16] }), d(x - 0.225, 1.26, -0.185, x + 0.225, 1.33, 0.165, 'white')]),
]);
add('ship-bench', 'Ship bench', ['furniture'], { ...pick('metal', 'dark', 'wood') }, [
  ...[-0.2, -0.05, 0.1].map((z) => b(-1.4, 0.43, z, 1.4, 0.48, z + 0.12, 'wood')), ...[-1.1, 0, 1.1].flatMap((x) => [b(x - 0.03, 0.05, -0.18, x + 0.03, 0.43, 0.2, 'metal', { top: [0.06, 0.38] }), d(x - 0.08, 0, -0.22, x + 0.08, 0.05, 0.22, 'dark')]), d(-1.1, 0.14, -0.02, 1.1, 0.18, 0.03, 'metal'),
]);
add('ship-stall', 'Ship toilet stall', ['furniture'], { ...pick('steel', 'edge', 'metal', 'dark', 'white'), door: '#7f9a90' }, [
  // open at the front but for its door, standing ajar; the partitions are its sides
  ...mirror((s) => [b(Math.min(s * 0.46, s * 0.5), 0.12, -0.75, Math.max(s * 0.46, s * 0.5), 2, 0.72, 'steel'), d(Math.min(s * 0.45, s * 0.505), 0, 0.64, Math.max(s * 0.45, s * 0.505), 2.04, 0.75, 'edge'), d(Math.min(s * 0.45, s * 0.505), 0, -0.7, Math.max(s * 0.45, s * 0.505), 0.12, -0.6, 'edge')]), d(-0.5, 2, 0.66, 0.5, 2.06, 0.74, 'edge'),
  b(-0.44, 0.14, 0.1, -0.4, 1.9, 0.68, 'door'), d(-0.4, 0.98, 0.16, -0.36, 1.06, 0.22, 'metal'),
  b(-0.19, 0, -0.5, 0.19, 0.36, -0.1, 'white', { top: [0.38, 0.44], lean: [0, 0.04] }), b(-0.2, 0.36, -0.52, 0.2, 0.42, 0.02, 'white'), d(-0.18, 0.42, -0.48, 0.18, 0.45, 0, 'dark'), b(-0.2, 0.42, -0.74, 0.2, 0.86, -0.53, 'white'), d(-0.05, 0.86, -0.67, 0.05, 0.885, -0.6, 'metal'),
]);
add('ship-shower', 'Ship shower', ['furniture'], { ...pick('steel', 'edge', 'metal', 'dark', 'white'), curtain: '#8fa9a8' }, [
  b(-0.5, 0, -0.45, 0.5, 0.1, 0.45, 'white'), d(-0.08, 0.1, -0.08, 0.08, 0.11, 0.08, 'dark'), ...mirror((s) => [b(Math.min(s * 0.46, s * 0.5), 0.1, -0.45, Math.max(s * 0.46, s * 0.5), 2.05, 0.4, 'steel')]), b(-0.46, 0.1, -0.45, 0.46, 2.05, -0.41, 'steel'), cx(0, 1.98, 0.38, 0.015, 0.94, 'metal', { sides: 6 }),
  ...[0, 1, 2].map((i) => d(-0.45 + i * 0.09, 0.2, 0.355 + (i % 2) * 0.02, -0.36 + i * 0.09, 1.97, 0.39 + (i % 2) * 0.02, 'curtain')), d(-0.02, 1, -0.41, 0.02, 1.95, -0.38, 'metal'), d(-0.02, 1.92, -0.4, 0.02, 1.96, -0.15, 'metal'), cy(0, 1.87, -0.17, 0.08, 0.05, 'metal', { sides: 8 }), d(-0.1, 1.02, -0.41, 0.1, 1.09, -0.35, 'metal'),
]);
add('ship-basins', 'Ship basins', ['furniture'], { ...pick('steel', 'edge', 'metal', 'dark', 'white'), mirror: '#a9bcc0' }, [
  b(-0.8, 0.78, -0.25, 0.8, 0.88, 0.25, 'white'), b(-0.76, 0.5, -0.24, 0.76, 0.78, 0.14, 'steel'), ...[-0.72, 0.68].map((x) => b(x, 0, -0.2, x + 0.04, 0.5, 0.1, 'metal')), ...[-0.4, 0.4].flatMap((x) => [d(x - 0.27, 0.88, -0.12, x + 0.27, 0.886, 0.2, 'dark'), d(x - 0.25, 0.886, -0.1, x + 0.25, 0.892, 0.18, 'steel'), d(x - 0.02, 0.88, -0.21, x + 0.02, 1.04, -0.17, 'metal'), d(x - 0.02, 1.02, -0.21, x + 0.02, 1.06, -0.02, 'metal'), d(x - 0.3, 1.2, -0.25, x + 0.3, 1.85, -0.225, 'edge'), d(x - 0.26, 1.24, -0.225, x + 0.26, 1.81, -0.215, 'mirror')]), d(-0.76, 0.88, -0.25, 0.76, 1.2, -0.23, 'steel'),
]);

// ---- the captain's, in wood ----
const wood = pick('wood', 'wood-dark', 'metal', 'cloth');
wood.brass = '#b0924e';
add('captain-desk', "Captain's desk", ['furniture', 'office'], { ...wood, leather: '#3f5547' }, [
  b(-1.1, 0.74, -0.45, 1.1, 0.8, 0.45, 'wood'), d(-0.75, 0.8, -0.2, 0.75, 0.806, 0.36, 'leather'), ...mirror((s) => [b(Math.min(s * 0.55, s * 1.05), 0.08, -0.4, Math.max(s * 0.55, s * 1.05), 0.74, 0.38, 'wood'), d(Math.min(s * 0.58, s * 1.02), 0, -0.34, Math.max(s * 0.58, s * 1.02), 0.08, 0.32, 'wood-dark'), ...[0, 1, 2].flatMap((i) => [d(Math.min(s * 0.6, s * 1), 0.13 + i * 0.2, 0.38, Math.max(s * 0.6, s * 1), 0.3 + i * 0.2, 0.4, 'wood-dark'), d(s * 0.8 - 0.07, 0.2 + i * 0.2, 0.4, s * 0.8 + 0.07, 0.225 + i * 0.2, 0.425, 'brass')])]), d(-0.55, 0.25, -0.4, 0.55, 0.74, -0.36, 'wood-dark'),
  ...mirror((s) => [d(Math.min(s * 1.06, s * 1.1), 0.8, -0.45, Math.max(s * 1.06, s * 1.1), 0.84, 0.45, 'brass')]), d(-1.06, 0.8, -0.45, 1.06, 0.84, -0.41, 'brass'),
]);
add('captain-bed', "Captain's bed", ['furniture', 'residential'], { ...wood, sheet: '#dedacb', blanket: '#35495c' }, [
  // long along z, the head at −z
  b(-0.92, 0.06, -0.96, 0.92, 0.4, 0.96, 'wood'), d(-0.86, 0, -0.9, 0.86, 0.06, 0.88, 'wood-dark'), b(-0.86, 0.4, -0.88, 0.86, 0.6, 0.92, 'sheet', { bulge: [0, 0, 0, 0.03, 0, 0.02] }), d(-0.89, 0.56, -0.3, 0.89, 0.67, 0.94, 'blanket', { bulge: [0.01, 0.01, 0, 0.03, 0, 0.01] }), d(-0.89, 0.66, -0.36, 0.89, 0.7, -0.08, 'sheet'), ...mirror((s) => [d(s * 0.42 - 0.32, 0.6, -0.84, s * 0.42 + 0.32, 0.75, -0.44, 'sheet', { bulge: [0, 0, 0, 0.04, 0, 0] })]),
  b(-0.96, 0.06, -1, 0.96, 1.15, -0.94, 'wood'), d(-0.98, 1.15, -1, 0.98, 1.2, -0.92, 'wood-dark'), ...[-0.45, 0.45].flatMap((x) => [d(x - 0.4, 0.14, 0.96, x + 0.4, 0.34, 0.98, 'wood-dark'), d(x - 0.08, 0.225, 0.98, x + 0.08, 0.255, 1, 'brass')]),
]);
add('captain-wardrobe', "Captain's wardrobe", ['furniture', 'residential'], wood, [
  b(-1.1, 0.08, -0.35, 1.1, 2.1, 0.3, 'wood'), d(-1.04, 0, -0.3, 1.04, 0.08, 0.26, 'wood-dark'), b(-1.13, 2.1, -0.35, 1.13, 2.17, 0.35, 'wood-dark'), ...[-0.81, -0.27, 0.27, 0.81].flatMap((x, i) => [d(x - 0.25, 0.6, 0.3, x + 0.25, 2.04, 0.325, 'wood-dark'), ...Array.from({ length: 6 }, (_, k) => d(x - 0.19, 1.22 + k * 0.12, 0.325, x + 0.19, 1.29 + k * 0.12, 0.34, 'wood')), d(x + (i % 2 ? -0.22 : 0.19), 1, 0.325, x + (i % 2 ? -0.19 : 0.22), 1.16, 0.35, 'brass')]), ...[-0.54, 0.54].flatMap((x) => [d(x - 0.52, 0.14, 0.3, x + 0.52, 0.54, 0.325, 'wood-dark'), ...mirror((s) => [d(x + s * 0.25 - 0.07, 0.33, 0.325, x + s * 0.25 + 0.07, 0.36, 0.35, 'brass')])]),
]);
add('captain-dining-table', "Captain's dining table", ['furniture'], { ...wood, seat: '#7a3a34' }, [
  b(-1.05, 0.72, -0.45, 1.05, 0.78, 0.45, 'wood'), d(-0.99, 0.64, -0.39, 0.99, 0.72, 0.39, 'wood-dark'), ...legs(0.93, 0.33, 0.72, 0.09, 'wood-dark'), ...mirror((s) => [d(Math.min(s * 1.01, s * 1.05), 0.78, -0.45, Math.max(s * 1.01, s * 1.05), 0.8, 0.45, 'brass')]),
  // two chairs a side pushed in, one at each end
  ...[[-0.5, 1, 0], [0.5, 1, 0], [-0.5, -1, 0], [0.5, -1, 0]].flatMap(([x, s]) => { const z = s * 0.52, k = s * 0.7; return [b(x - 0.22, 0.42, z - 0.2, x + 0.22, 0.5, z + 0.2, 'seat'), b(x - 0.22, 0.5, Math.min(k, k + s * 0.05), x + 0.22, 0.98, Math.max(k, k + s * 0.05), 'wood'), ...[-0.18, 0.18].flatMap((p) => [-0.16, 0.18].map((q) => d(x + p - 0.025, 0, z + s * q - 0.025, x + p + 0.025, 0.42, z + s * q + 0.025, 'wood-dark'))), d(x - 0.17, 0.6, Math.min(k - s * 0.01, k), x + 0.17, 0.9, Math.max(k - s * 0.01, k), 'seat')]; }),
  ...mirror((s) => { const x = s * 1.12, k = s * 1.3; return [b(x - 0.2, 0.42, -0.22, x + 0.2, 0.5, 0.22, 'seat'), b(Math.min(k, k + s * 0.05), 0.5, -0.22, Math.max(k, k + s * 0.05), 0.98, 0.22, 'wood'), ...[-0.16, 0.18].flatMap((p) => [-0.18, 0.18].map((q) => d(x + s * p - 0.025, 0, q - 0.025, x + s * p + 0.025, 0.42, q + 0.025, 'wood-dark'))), d(Math.min(k - s * 0.01, k), 0.6, -0.17, Math.max(k - s * 0.01, k), 0.9, 0.17, 'seat')]; }),
]);
add('captain-low-table', "Captain's low table", ['furniture'], { ...wood, glass: '#9fb3b2' }, [
  b(-0.9, 0.36, -0.4, 0.9, 0.42, 0.4, 'wood'), d(-0.7, 0.42, -0.26, 0.7, 0.426, 0.26, 'glass'), ...legs(0.8, 0.3, 0.36, 0.08, 'wood-dark'), d(-0.76, 0.12, -0.28, 0.76, 0.16, 0.28, 'wood-dark'), ...mirror((s) => [d(Math.min(s * 0.86, s * 0.9), 0.42, -0.4, Math.max(s * 0.86, s * 0.9), 0.45, 0.4, 'brass')]),
]);

// ---- the strongroom ----
add('bonded-locker', 'Bonded stores locker', ['industrial', 'storage'], { ...pick('steel', 'edge', 'dark', 'metal'), steel: '#7d8a86', brass: '#b0924e' }, [
  b(-1.05, 0, -0.35, 1.05, 0.1, 0.3, 'dark'), b(-1.05, 0.1, -0.35, 1.05, 2.1, 0.28, 'steel'), b(-1.07, 2.1, -0.35, 1.07, 2.16, 0.33, 'edge'), ...[-0.7, 0, 0.7].flatMap((x) => [[0.14, 1.08], [1.14, 2.06]].flatMap(([y0, y1]) => [d(x - 0.32, y0, 0.28, x + 0.32, y1, 0.31, 'edge'), ...[0, 1, 2].map((i) => d(x - 0.2, y1 - 0.14 - i * 0.07, 0.31, x + 0.2, y1 - 0.11 - i * 0.07, 0.32, 'dark')), d(x + 0.14, (y0 + y1) / 2 - 0.12, 0.31, x + 0.24, (y0 + y1) / 2 + 0.08, 0.345, 'metal'), cz(x + 0.19, (y0 + y1) / 2 - 0.02, 0.35, 0.03, 0.03, 'brass', { sides: 8 })])),
  // the bar across each row, padlocked at its end
  ...[0.36, 1.36].flatMap((y) => [d(-1.09, y, 0.33, 1.09, y + 0.07, 0.37, 'metal'), ...mirror((s) => [d(Math.min(s * 1.03, s * 1.1), y - 0.04, 0.26, Math.max(s * 1.03, s * 1.1), y + 0.11, 0.38, 'dark')]), d(0.92, y - 0.1, 0.37, 1.02, y + 0.02, 0.42, 'brass')]),
]);
add('bonded-table', 'Bonded stores table', ['industrial', 'furniture'], { ...pick('steel', 'edge', 'dark', 'metal'), felt: '#3f5547' }, [
  b(-0.9, 0.82, -0.6, 0.9, 0.88, 0.6, 'edge'), d(-0.8, 0.88, -0.5, 0.8, 0.888, 0.5, 'felt'), ...legs(0.8, 0.5, 0.82, 0.09, 'steel'), b(-0.75, 0.25, -0.45, 0.75, 0.3, 0.45, 'steel'), d(-0.6, 0.66, 0.52, 0.6, 0.8, 0.58, 'steel'), ...[-0.3, 0.3].map((x) => d(x - 0.08, 0.72, 0.58, x + 0.08, 0.75, 0.605, 'metal')), ...mirror((s) => [d(s * 0.8 - 0.09, 0, -0.59, s * 0.8 + 0.09, 0.03, -0.41, 'dark'), d(s * 0.8 - 0.09, 0, 0.41, s * 0.8 + 0.09, 0.03, 0.59, 'dark')]),
]);

// ---- the berth office ----
add('berth-counter', 'Check-in counter', ['furniture', 'office'], { ...pick('wood', 'edge', 'dark', 'metal'), front: '#3f6a86', top: '#b7a98a', stripe: '#d9a233' }, [
  b(-2, 0.08, -0.3, 2, 1.02, 0.36, 'front'), d(-1.95, 0, -0.24, 1.95, 0.08, 0.28, 'dark'), b(-2.05, 1.02, -0.05, 2.05, 1.08, 0.45, 'top'), b(-2, 0.7, -0.45, 2, 0.76, -0.3, 'top'), ...[-1.98, 0, 1.92].map((x) => b(x, 0, -0.44, x + 0.06, 0.7, -0.3, 'edge')), d(-2, 0.2, 0.36, 2, 0.3, 0.375, 'stripe'), ...[-1.33, 0, 1.33].map((x) => d(x - 0.01, 0.3, 0.36, x + 0.01, 1.02, 0.372, 'dark')),
  // a glazed screen over each of its two windows
  ...[-1, 1].flatMap((x) => [d(x - 0.8, 1.08, 0.12, x - 0.76, 1.8, 0.16, 'metal'), d(x + 0.76, 1.08, 0.12, x + 0.8, 1.8, 0.16, 'metal'), d(x - 0.8, 1.8, 0.11, x + 0.8, 1.85, 0.17, 'metal'), d(x - 0.8, 1.26, 0.115, x + 0.8, 1.29, 0.165, 'metal')]),
]);
add('berth-seats', 'Waiting seats', ['furniture'], { ...pick('metal', 'dark'), seat: '#3f6a86' }, [
  b(-1.7, 0.3, -0.05, 1.7, 0.37, 0.05, 'metal'), ...[-1.25, 0, 1.25].flatMap((x) => [b(x - 0.04, 0.04, -0.05, x + 0.04, 0.3, 0.05, 'metal'), d(x - 0.05, 0, -0.33, x + 0.05, 0.04, 0.33, 'dark')]), ...[-1.36, -0.68, 0, 0.68, 1.36].flatMap((x) => [b(x - 0.27, 0.37, -0.2, x + 0.27, 0.44, 0.3, 'seat', { bulge: [0, 0, 0, 0.01, 0, 0.02] }), b(x - 0.26, 0.44, -0.3, x + 0.26, 0.9, -0.2, 'seat', { top: [0.46, 0.06], lean: [0, -0.06] })]), ...[-1.02, -0.34, 0.34, 1.02].map((x) => d(x - 0.025, 0.37, -0.16, x + 0.025, 0.62, 0.2, 'metal')),
]);
add('berth-board', 'Berth board', ['office', 'decor'], { ...pick('dark', 'metal'), board: '#dcdbd2', quay: '#a9a48f', sea: '#8fb0ba', ship: '#c4512f', ship2: '#3f6a86', line: '#5a6266' }, [
  // hangs on a wall, its back at z 0: the quay's plan with the week's ships as blocks along it
  d(-1.5, 0.95, 0, 1.5, 2.05, 0.04, 'metal'), d(-1.44, 1.01, 0.04, 1.44, 1.99, 0.05, 'board'), d(-1.38, 1.6, 0.05, 1.38, 1.93, 0.056, 'sea'), d(-1.38, 1.52, 0.05, 1.38, 1.6, 0.058, 'quay'), d(-1.1, 1.62, 0.056, -0.1, 1.76, 0.066, 'ship', { top: [0.9, 0.01] }), d(0.35, 1.62, 0.056, 1, 1.74, 0.066, 'ship2'), ...[0, 1, 2, 3, 4].map((i) => d(-1.38, 1.09 + i * 0.09, 0.05, 1.38, 1.1 + i * 0.09, 0.055, 'line')), ...[-0.7, 0, 0.7].map((x) => d(x, 1.06, 0.05, x + 0.012, 1.48, 0.058, 'line')), ...[[-1.3, 1.4, 0.5], [-0.62, 1.31, 0.4], [0.08, 1.4, 0.54], [0.78, 1.22, 0.45], [-1.3, 1.22, 0.36], [0.08, 1.13, 0.4]].map(([x, y, w], i) => d(x, y, 0.05, x + w, y + 0.045, 0.057, i % 2 ? 'ship2' : 'ship')), d(-1.4, 0.89, 0, 1.4, 0.95, 0.1, 'metal'),
]);

if (import.meta.filename === process.argv[1]) await writePrefabs(N, { by: 'scripts/blackwater-ship-cabin-kit.mjs', dryRun: process.argv.includes('--dry') });
