// Blackwater's pilot boat (HB-2): the launch that takes players out from the south quay, built for
// scripts/blackwater-boat.mjs. No loot.
//
//   node scripts/blackwater-boat-kit.mjs [--dry] [--replace]
//
// - pilot-launch: 10.6 m along x, bow to +x, 3.2 m across: a dark hull with a pale rub rail, a white
//   wheelhouse with raked windows, PILOT on both its sides, a radar mast. Origin its keel, 0.85 m under
//   the water it floats in.
// - launch-cradle: what the launch stands on ashore (scripts/blackwater-pilots.mjs): keel blocks down her
//   length, bearers across, shores up each side. She stands CRADLE_H up on it, on the same origin.
import { paint } from './mapkit/lettering.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
/** A box from its extents: x0, y0, z0, x1, y1, z1. */
const b = (x0, y0, z0, x1, y1, z1, color, extra = {}) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...extra });
const d = (...a) => b(...a.slice(0, 7), { collide: false, ...a[7] });
const cy = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, color, sides: 8, collide: false, ...extra });
const both = (f) => [1, -1].flatMap(f);
const hull = (points, color) => ({ type: 'hull', pos: [0, 0, 0], color, points });

const DECK = 1.65, ROOF = 3.62;
/** The hull's outline at a height: half its beam aft, where it starts to draw in, the stem. */
const ring = (y, half, x1, stem) => [[-5.2, y, -half], [-5.2, y, half], [x1, y, half], [x1, y, -half], [stem - 0.9, y, half * 0.52], [stem - 0.9, y, -half * 0.52], [stem, y, 0.05], [stem, y, -0.05]];
const launch = {
  formatVersion: 3, id: 'pilot-launch', name: 'Pilot launch', tags: ['industrial', 'vehicle'],
  colors: { hull: '#26394a', boot: '#7d3b32', rub: '#c9c5b6', deck: '#7f837d', house: '#e1e0d8', roof: '#c96a2b', glass: '#2c3a42', steel: '#8f979b', dark: '#2b2f31', word: '#26394a', white: '#ecebe3', red: '#b0382f' },
  nodes: [
    hull([...ring(0, 0.75, 1.4, 4.1), ...ring(0.75, 1.42, 2, 4.75)], 'boot'), hull([...ring(0.75, 1.42, 2, 4.75), ...ring(DECK, 1.55, 2.2, 5.25)], 'hull'),
    // what stops you: plain blocks inside the hull
    b(-5.1, 0.2, -1.36, 2.1, DECK - 0.03, 1.36, 'hull'), b(2.1, 0.8, -0.85, 4.1, DECK - 0.03, 0.85, 'hull'),
    hull([...ring(DECK, 1.42, 2.15, 5.05), ...ring(DECK + 0.03, 1.42, 2.15, 5.05)], 'deck'),
    // the rub rail down each side and round the bow
    ...both((s) => [d(-5.25, 1.36, s > 0 ? 1.5 : -1.62, 2.2, 1.52, s > 0 ? 1.62 : -1.5, 'rub'), d(-4.4, 0.86, s > 0 ? 1.5 : -1.6, -3.9, 1.36, s > 0 ? 1.6 : -1.5, 'dark'), d(-0.3, 0.86, s > 0 ? 1.5 : -1.6, 0.2, 1.36, s > 0 ? 1.6 : -1.5, 'dark')]),
    d(-5.3, 1.36, -1.5, -5.18, 1.52, 1.5, 'rub'),
    // the wheelhouse: its lower part, the windows' dark band leaning back, the roof
    b(-1.9, DECK + 0.01, -1.05, 1.9, 2.62, 1.05, 'house'), b(-1.84, 2.62, -0.99, 1.78, ROOF - 0.14, 0.99, 'glass', { top: [3.3, 1.86] }),
    ...both((s) => [-1.72, -0.62, 0.42].map((x) => d(x, 2.62, s > 0 ? 0.93 : -1.02, x + 0.12, ROOF - 0.14, s > 0 ? 1.02 : -0.93, 'house'))),
    b(-2.1, ROOF - 0.14, -1.12, 1.85, ROOF, 1.12, 'roof'),
    // its door aft, a step to it, the engine's hatch
    d(-1.93, DECK + 0.05, -0.4, -1.9, 2.58, 0.4, 'steel'), b(-4.3, DECK + 0.01, -0.7, -2.7, 2.05, 0.7, 'house'), d(-4.36, 2.05, -0.76, -2.64, 2.1, 0.76, 'steel'),
    ...paint('PILOT', { at: [0, 1.88, 1.05], out: [0, 1], cell: 0.095, color: 'word', off: 0.004, depth: 0.012, fine: true }), ...paint('PILOT', { at: [0, 1.88, -1.05], out: [0, -1], cell: 0.095, color: 'word', off: 0.004, depth: 0.012, fine: true }),
    // grab rails along the roof, pulpit round the bow, posts aft
    ...both((s) => [d(-1.8, ROOF + 0.12, s * 0.95 - 0.02, 1.4, ROOF + 0.16, s * 0.95 + 0.02, 'steel'), ...[-1.7, -0.2, 1.3].map((x) => d(x - 0.02, ROOF, s * 0.95 - 0.02, x + 0.02, ROOF + 0.12, s * 0.95 + 0.02, 'steel'))]),
    ...both((s) => [[2.3, 1.3], [3.4, 0.98], [4.3, 0.66]].map(([x, z]) => cy(x, DECK, s * z, 0.025, 0.75, 'steel'))),
    ...both((s) => [[-5, 1.36], [-3.6, 1.36], [-2.4, 1.36]].map(([x, z]) => cy(x, DECK, s * z, 0.025, 0.75, 'steel'))), ...both((s) => [d(-5.02, DECK + 0.72, s * 1.36 - 0.02, -2.38, DECK + 0.76, s * 1.36 + 0.02, 'steel')]),
    // the mast: radar, the pilots' white over red lights
    cy(-1.2, ROOF, 0, 0.06, 1.7, 'steel'), d(-1.65, ROOF + 0.75, -0.55, -1.0, ROOF + 0.87, 0.55, 'white'), cy(-1.2, ROOF + 1.35, 0, 0.11, 0.16, 'red'), cy(-1.2, ROOF + 1.6, 0, 0.11, 0.16, 'white'), cy(-1.75, ROOF, 0.7, 0.018, 2, 'dark', { sides: 6 }),
  ],
};
/** How high the cradle holds her keel, m. */
export const CRADLE_H = 0.5;
const cradle = {
  formatVersion: 3, id: 'launch-cradle', name: 'Launch cradle', tags: ['industrial'],
  colors: { timber: '#7b6a50', beam: '#65563f', pad: '#4a4238', steel: '#5b6166' },
  nodes: [
    // the keel blocks close the view under her
    ...[-4.4, -2.9, -1.4, 0.1, 1.6, 3.1].map((x) => b(x, 0, -0.3, x + 1.3, CRADLE_H - 0.01, 0.3, 'timber')),
    ...[-3.05, -0.05, 2.95].map((x) => b(x, 0, -1.72, x + 0.14, 0.24, 1.72, 'beam')),
    // shores: a post to her side with a pad, and a brace back to the bearer
    ...both((s) => [-2.98, 0.02].flatMap((x) => { const z = (a, c) => [Math.min(s * a, s * c), Math.max(s * a, s * c)], [p, q] = z(1.56, 1.72), [u, v] = z(1.5, 1.56); return [b(x - 0.08, 0.24, p, x + 0.08, 1.75, q, 'timber'), d(x - 0.16, 1.5, u, x + 0.16, 1.75, v, 'pad')]; })),
    ...both((s) => [[-2.98, 1.64], [0.02, 1.64]].map(([x, z]) => d(x + 0.08, 0.9, s * z - 0.04, x + 0.9, 0.98, s * z + 0.04, 'steel'))),
  ],
};
if (import.meta.filename === process.argv[1]) await writePrefabs([launch, cradle], { by: 'scripts/blackwater-boat-kit.mjs', replace: process.argv.includes('--replace'), dryRun: process.argv.includes('--dry') });
