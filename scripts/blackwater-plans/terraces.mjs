// Blackwater site plan: a terraced hillside port. The sea along the south only; the land climbs
// north in three broad steps (+7, +12, +18) whose edges wander, so no step is a straight strip.
// A gully cuts down through every step from the north edge to the docks, and a jammed road bridge
// crosses it on the middle step: the map's middle, crossed over or under. Sites sit on every
// level, from the quay to the hilltop. Sheet only for now.
// Data for scripts/mapkit/terrain-plan.mjs; drawn by scripts/blackwater-plan-sheet.mjs terraces.
import { terrainPlan } from '../mapkit/terrain-plan.mjs';

export default terrainPlan({
  id: 'blackwater-terraces',
  name: 'Blackwater terraces (draft)',
  title: 'Site plan: a terraced hillside port',
  size: { w: 600, d: 460 },
  levels: { sea: -3, quay: 2, t1: 7, t2: 12, t3: 18 },
  land: [
    [10, 18], [200, 10], [400, 16], [592, 14], [596, 200], [590, 380], [570, 428], [500, 438],
    [420, 432], [340, 440], [260, 436], [180, 442], [100, 436], [40, 420], [14, 380], [8, 200],
  ],
  sea: [[5, 13]],
  basins: [],
  plateaus: [
    {
      name: 't1', level: 7, bank: 0.25,
      poly: [[0, 0], [600, 0], [600, 300], [540, 322], [470, 336], [420, 322], [370, 302], [250, 302], [200, 326], [165, 352], [150, 400], [140, 460], [0, 460]],
    },
    {
      name: 't2', level: 12, bank: 0.25,
      poly: [[0, 0], [600, 0], [600, 150], [520, 170], [470, 190], [400, 200], [340, 192], [280, 198], [220, 214], [170, 240], [120, 230], [60, 250], [0, 245]],
    },
    { name: 't3', level: 18, bank: 0.25, poly: [[0, 0], [240, 0], [250, 60], [232, 130], [180, 150], [100, 160], [40, 170], [0, 165]] },
  ],
  quays: [[[500, 438], [420, 432], [340, 440], [260, 436]]],
  grades: [
    // the gully, falling from the north edge to the docks through every step
    { id: 'gully', pts: [[300, 0, 9], [300, 100, 8], [295, 200, 5], [298, 290, 3], [300, 372, 2]], w: 40, mode: 'cut', bank: 0.35 },
  ],
  ramps: [
    { id: 'quay-t1-east', a: [565, 352], b: [565, 305], w: 7 },
    { id: 't1-t2-east', a: [455, 250], b: [455, 180], w: 7 },
    { id: 'quay-t1-west', a: [190, 390], b: [140, 375], w: 7 },
    { id: 't1-t2-west', a: [205, 280], b: [195, 205], w: 6 },
    { id: 't2-t3-west', a: [150, 195], b: [140, 140], w: 6 },
    { id: 'gully-t3', a: [262, 92], b: [205, 92], w: 5 },
  ],
  roads: [
    { id: 'coast-road', w: 8, pts: [[190, 400], [230, 362], [280, 357], [420, 356], [540, 358], [585, 350]] },
    { id: 'gully-road', w: 7, pts: [[300, 96], [298, 200], [297, 290], [302, 357]] },
    { id: 't2-road', w: 8, pts: [[100, 200], [180, 192], [262, 170], [338, 170], [420, 176], [500, 150], [600, 140]] },
    { id: 't1-road', w: 7, pts: [[600, 240], [520, 262], [430, 286], [372, 288]] },
  ],
  bridges: [{ id: 'jammed-bridge', a: [262, 170], b: [338, 170], w: 12, jam: true }],
  sites: [
    { n: 'M1', name: 'Hilltop', kind: 'major', rect: [40, 40, 120, 100], level: 18, ground: 'Top step, banks on two sides', landmark: { what: 'Water tower' } },
    { n: 'M2', name: 'Gully head', kind: 'major', rect: [260, 40, 340, 95], level: 8, ground: 'A bowl where the gully starts, steps rising round it', landmark: { what: 'Works chimney' } },
    { n: 'M3', name: 'East terrace', kind: 'major', rect: [480, 60, 560, 120], level: 12, ground: 'Middle step, open to the north woods', landmark: { what: 'Radio mast' } },
    { n: 'M4', name: 'East berth', kind: 'major', rect: [475, 370, 555, 420], level: 2, ground: 'Quay apron on the sea', landmark: { what: 'Moored ship and crane', x: 515, z: 450 } },
    { n: 'M5', name: 'Gully mouth docks', kind: 'major', rect: [260, 370, 340, 425], level: 2, ground: 'Quay where the gully meets the sea', landmark: { what: 'Dock crane' } },
    { n: 'M6', name: 'West cliff terrace', kind: 'major', rect: [40, 335, 120, 395], level: 7, ground: 'Low step ending in cliffs over the sea', landmark: { what: 'Lighthouse' } },
    { n: 'm1', name: 'West terrace stop', kind: 'minor', rect: [70, 195, 100, 220], level: 12, ground: 'Middle step, below the hilltop' },
    { n: 'm2', name: 'East terrace stop', kind: 'minor', rect: [505, 250, 535, 275], level: 7, ground: 'Low step, on the east road' },
    { n: 'm3', name: 'Gully culvert', kind: 'minor', rect: [285, 244, 315, 268], level: 4, ground: 'In the gully below the bridge' },
  ],
  tags: [[150, 60, 'T3 +18'], [420, 100, 'T2 +12'], [430, 255, 'T1 +7'], [400, 395, 'QUAY +2'], [300, 452, 'SEA'], [306, 140, 'GULLY']],
  crossings: [
    'The jammed bridge over the gully on the middle step.',
    'Down through the gully, under the bridge.',
    'Round the gully head, on the top steps.',
  ],
});
