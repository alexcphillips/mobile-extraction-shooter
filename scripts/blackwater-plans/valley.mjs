// Blackwater site plan: a valley port. A river mouth cuts in from the south coast and stops a third
// of the way up; the valley floor carries on from it to the north-west, rising to an upper
// valley at the map's edge. A west shoulder (+12) and a larger north and east shoulder (+14)
// rise either side on walkable banks, rolling on top, and meet the sea as cliffs. A spur off
// the east shoulder and a rail embankment break the long view up the floor. Sites sit on the
// floor at both ends, on both shoulders and on the east headland; the middle is the valley
// floor, crossed by the rail.
// Data for scripts/mapkit/terrain-plan.mjs; drawn by scripts/blackwater-plan-sheet.mjs valley,
// built by scripts/gen-blackwater.mjs valley.
import { terrainPlan } from '../mapkit/terrain-plan.mjs';

const ESTUARY = [[312, 420], [372, 420], [366, 384], [356, 344], [342, 310], [326, 290], [314, 292], [308, 316], [312, 356], [306, 392]];
export default terrainPlan({
  id: 'blackwater-valley',
  name: 'Blackwater valley (draft)',
  title: 'Site plan: a valley port round a river mouth',
  size: { w: 520, d: 420 },
  levels: { sea: -3, quay: 2, upper: 6, spur: 9, west: 12, east: 14 },
  spacing: { major: 100, minor: 40 },
  land: [
    [10, 18], [180, 8], [350, 12], [512, 18], [516, 180], [512, 320], [498, 372], [468, 398],
    [410, 402], [370, 406], [315, 406], [262, 402], [200, 398], [130, 406], [70, 398], [26, 382],
    [12, 340], [8, 180],
  ],
  sea: [[5, 15]],
  basins: [ESTUARY],
  plateaus: [
    { name: 'west', level: 12, bank: 0.25, poly: [[0, 115], [52, 124], [112, 175], [168, 236], [202, 290], [212, 350], [204, 420], [0, 420]] },
    { name: 'east', level: 14, bank: 0.25, poly: [[185, 0], [520, 0], [520, 420], [446, 420], [432, 340], [396, 268], [340, 205], [280, 150], [222, 92], [196, 40]] },
    { name: 'upper', level: 6, bank: 0.06, poly: [[18, 0], [188, 0], [202, 52], [180, 96], [115, 114], [45, 96]] },
    // a spur off the east shoulder, pointing into the floor
    { name: 'spur', level: 9, bank: 0.25, poly: [[300, 148], [272, 166], [266, 180], [276, 190], [322, 188]] },
  ],
  // the shoulders' tops roll: rises and dips, so no top is a table
  rolls: [
    { x: 350, z: 105, r: 55, h: 3 },
    { x: 470, z: 245, r: 50, h: -2.5 },
    { x: 380, z: 20, r: 45, h: -2 },
    { x: 485, z: 150, r: 40, h: 2.5 },
    { x: 60, z: 320, r: 50, h: 3 },
    { x: 130, z: 290, r: 35, h: -2 },
    { x: 30, z: 160, r: 35, h: 2 },
  ],
  quays: [[[306, 392], [312, 356], [308, 316], [314, 292]], [[326, 290], [342, 310], [356, 344], [366, 384]], [[262, 402], [315, 406]]],
  grades: [
    // the rail on a low embankment across the lower floor, breaking the view up the valley
    { id: 'rail-bank', pts: [[262, 290, 5], [240, 248, 5]], w: 6, mode: 'fill', bank: 0.5 },
  ],
  rails: [{ id: 'valley-rail', pts: [[280, 340], [262, 290], [236, 240], [214, 200], [186, 160], [140, 120], [96, 70], [80, 0]] }],
  ramps: [
    { id: 'east-climb', a: [300, 252], b: [352, 196], w: 7 },
    { id: 'west-climb', a: [214, 234], b: [140, 240], w: 7 },
    { id: 'headland', a: [390, 382], b: [446, 362], w: 7 },
  ],
  roads: [
    { id: 'valley-road', w: 8, pts: [[86, 0], [100, 82], [160, 130], [222, 180], [262, 226], [282, 300], [284, 340]] },
    { id: 'shoulder-road', w: 8, pts: [[280, 0], [280, 86], [350, 122], [440, 160], [456, 296]] },
    { id: 'east-climb', w: 7, pts: [[272, 263], [300, 252], [352, 196], [366, 182]] },
    { id: 'west-climb', w: 7, pts: [[242, 203], [214, 234], [140, 240], [102, 236]] },
    { id: 'headland', w: 7, pts: [[376, 380], [390, 382], [446, 362], [456, 358]] },
  ],
  bridges: [{ id: 'jammed-bridge', a: [298, 380], b: [376, 380], w: 12, jam: true }],
  locks: [{ id: 'weir', a: [304, 302], b: [340, 302], w: 3 }],
  sites: [
    { n: 'M1', name: 'Valley head', kind: 'major', rect: [48, 30, 128, 82], level: 6, ground: 'Upper valley floor, where the rail and road leave', landmark: { what: 'Grain silo', h: 24 } },
    { n: 'M2', name: 'North shoulder', kind: 'major', rect: [240, 28, 315, 80], level: 14, ground: 'Shoulder top above the valley head', landmark: { what: 'Water tower', h: 26 } },
    { n: 'M3', name: 'North-east shoulder', kind: 'major', rect: [420, 50, 495, 104], level: 14, ground: 'Shoulder top, a rise to its east', landmark: { what: 'Radio mast', h: 40 } },
    { n: 'M4', name: 'East headland', kind: 'major', rect: [440, 296, 500, 350], level: 14, ground: 'Cliff top over the sea and the river mouth', landmark: { what: 'Lighthouse', h: 28 } },
    { n: 'M5', name: 'River mouth docks', kind: 'major', rect: [248, 340, 306, 395], level: 2, ground: 'Quay on the west bank of the river mouth', landmark: { what: 'Dock crane', h: 30 } },
    { n: 'M6', name: 'West shoulder', kind: 'major', rect: [32, 205, 102, 258], level: 12, ground: 'Shoulder top above the floor\'s bend', landmark: { what: 'Wind turbine', h: 36 } },
    { n: 'm1', name: 'Level crossing', kind: 'minor', rect: [226, 214, 254, 236], level: 2, ground: 'On the floor where road and rail cross' },
    { n: 'm2', name: 'River head', kind: 'minor', rect: [324, 262, 350, 282], level: 2, ground: 'At the head of the river mouth, by the weir' },
    { n: 'm3', name: 'Shoulder road stop', kind: 'minor', rect: [430, 195, 456, 215], level: 14, ground: 'On the east shoulder road' },
  ],
  spawn: { id: 'floor', x: 256, z: 316, yaw: 0 },
  extract: { id: 'valley-road-out', name: 'Valley road', points: [[78, 2], [96, 2], [96, 14], [78, 14]] },
  tags: [[24, 190, 'WEST +12'], [380, 60, 'EAST +14'], [130, 18, 'UPPER +6'], [214, 320, 'FLOOR +2'], [292, 172, 'SPUR +9'], [440, 412, 'SEA'], [322, 414, 'RIVER']],
  crossings: [
    'The jammed bridge over the river mouth, between the docks and the headland.',
    'The weir walkway at the river head: narrow and exposed.',
    'Round the river head, along the floor.',
  ],
});
