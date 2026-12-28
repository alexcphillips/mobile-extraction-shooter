// Blackwater draft A: a long strip of coast split along its length by a canal from the east sea,
// with land round the canal's head in the west. The canal is two straight reaches with a jog
// between them, so no reach is one long lane of water. North of it the shelf rises to a rock
// ridge in the north-west; south of it the quays run to the coast. Crossings: round the head,
// a footbridge, the jammed road bridge, the lock gate at the mouth. Both banks and the south
// coast are flat, paved to the quay walls, on a street grid, with placeholder blocks where
// buildings go. Tabled for port maps: each bank becomes one row of buildings walked end to end.
// Data for scripts/mapkit/terrain-plan.mjs; built by scripts/gen-blackwater.mjs a.
import { terrainPlan } from '../mapkit/terrain-plan.mjs';

/** The canal: the west reach (z 180–216) and the east reach (z 160–196), jogging at x 420–440. */
const CANAL = [[180, 180], [420, 180], [420, 160], [720, 160], [720, 196], [440, 196], [440, 216], [180, 216]];
const RIDGE = [[20, 14], [150, 8], [190, 40], [176, 70], [110, 82], [50, 72], [18, 44]];

export default terrainPlan({
  id: 'blackwater-a',
  name: 'Blackwater A: canal strip (draft)',
  title: 'Draft A: a long strip split by a canal',
  size: { w: 680, d: 340 },
  levels: { sea: -3, quay: 2, shelf: 8, ridge: 16 },
  land: [
    [10, 20], [200, 8], [400, 14], [560, 10], [648, 30],
    [664, 110], [668, 220], [650, 300], [620, 322], [120, 322], [60, 328],
    [20, 300], [8, 200], [14, 100],
  ],
  sea: [[4, 10]],
  basins: [CANAL],
  plateaus: [
    {
      name: 'shelf',
      level: 8,
      bank: 0.16,
      poly: [[20, 10], [620, 10], [630, 40], [560, 58], [470, 64], [400, 60], [330, 60], [250, 70], [170, 76], [90, 74], [20, 70]],
    },
    { name: 'ridge', level: 16, bank: 3, poly: RIDGE },
  ],
  hills: [{ x: 96, z: 250, r: 46, h: 5 }],
  quays: [CANAL.slice(0, 4), CANAL.slice(4).concat([CANAL[0]]), [[620, 322], [120, 322]]],
  ramps: [
    { id: 'ridge-east', a: [176, 44], b: [226, 70], w: 6 },
    { id: 'ridge-south', a: [120, 74], b: [130, 104], w: 4 },
    { id: 'ridge-west', a: [60, 66], b: [52, 100], w: 4 },
  ],
  // the streets: straight, on even meters, so the paving meets them in clean curbs
  roads: [
    { id: 'gate-road', w: 9, pts: [[380, 0], [376, 110]] },
    { id: 'canal-street', w: 8, pts: [[60, 110], [640, 110]] },
    { id: 'ridge-road', w: 7, pts: [[240, 110], [226, 70], [176, 44], [130, 34]] },
    // round the canal: along the north quays, round the head, back along the south quays to the lock
    { id: 'canal-loop', w: 8, r: 6, pts: [[640, 148], [410, 148], [410, 168], [160, 168], [140, 198], [160, 228], [450, 228], [450, 208], [640, 208]] },
    { id: 'n-cross-1', w: 8, pts: [[260, 110], [260, 168]] },
    { id: 'n-cross-2', w: 8, pts: [[340, 110], [340, 168]] },
    { id: 'n-cross-3', w: 8, pts: [[500, 110], [500, 148]] },
    { id: 'n-cross-4', w: 8, pts: [[580, 110], [580, 148]] },
    { id: 'coast-road', w: 8, r: 6, pts: [[155, 220.5], [120, 280], [160, 306], [620, 306]] },
    { id: 's-cross-1', w: 8, pts: [[260, 228], [260, 306]] },
    { id: 's-cross-2', w: 8, pts: [[340, 228], [340, 306]] },
    { id: 's-cross-3', w: 8, pts: [[500, 208], [500, 306]] },
    { id: 's-cross-4', w: 8, pts: [[580, 208], [580, 306]] },
    { id: 'middle-st', w: 8, pts: [[260, 266], [580, 266]] },
  ],
  // a and b lie on the roads each joins
  bridges: [
    { id: 'jammed-bridge', a: [400, 168], b: [400, 228], w: 12, jam: true },
    { id: 'footbridge', a: [300, 168], b: [300, 228], w: 4 },
  ],
  locks: [{ id: 'lock-gate', a: [640, 148], b: [640, 208], w: 3 }],
  paveArea: [[150, -10], [700, -10], [700, 400], [150, 400]],
  paveGap: 0.5,
  /** Placeholder blocks where buildings go: [x0, z0, x1, z1] on even meters, h tall. */
  buildings: [
    { n: 1, name: 'Canal warehouse', kind: 'mid', rect: [180, 118, 252, 160], h: 9 },
    { n: 2, name: 'Grain store', kind: 'mid', rect: [268, 118, 332, 160], h: 12 },
    { n: 3, name: 'Bonded store', kind: 'draw', rect: [348, 118, 402, 160], h: 10 },
    { n: 4, name: 'Pump house', kind: 'small', rect: [418, 118, 450, 140], h: 6 },
    { n: 5, name: 'Canal offices', kind: 'small', rect: [508, 118, 572, 140], h: 7 },
    { n: 6, name: 'Lock keeper', kind: 'small', rect: [588, 118, 620, 140], h: 5 },
    { n: 7, name: 'Customs post', kind: 'draw', rect: [176, 236, 252, 296], h: 10 },
    { n: 8, name: 'Shop row', kind: 'small', rect: [268, 236, 332, 258], h: 6 },
    { n: 8, name: '', kind: 'small', rect: [268, 274, 332, 298], h: 6 },
    { n: 9, name: 'Boatyard', kind: 'mid', rect: [348, 236, 440, 258], h: 8 },
    { n: 10, name: 'Fish market', kind: 'mid', rect: [348, 274, 492, 298], h: 7 },
    { n: 11, name: 'Ferry office', kind: 'small', rect: [508, 216, 572, 258], h: 7 },
    { n: 12, name: 'Cold store', kind: 'mid', rect: [508, 274, 572, 298], h: 9 },
    { n: 13, name: 'Ferry terminal', kind: 'draw', rect: [560, 312, 616, 320], h: 8 },
    { n: 14, name: 'Coast sheds', kind: 'small', rect: [200, 312, 300, 320], h: 6 },
  ],
  spawn: { id: 'west-hill', x: 96, z: 250, yaw: 90 },
  extract: { id: 'north-gate', name: 'North gate', points: [[374, 2], [388, 2], [388, 14], [374, 14]] },
  labels: [['Ridge', 100, 40, 16], ['Shelf', 470, 40, 8], ['Canal', 560, 178]],
  tags: [[80, 50, 'RIDGE +16'], [300, 40, 'SHELF +8'], [520, 40, 'SHELF +8'], [120, 140, 'QUAY +2'], [130, 316, 'QUAY +2'], [660, 178, 'CANAL'], [640, 334, 'SEA']],
  crossings: [
    'Round the canal head in the west, under the ridge: long but covered.',
    'A footbridge west of the middle: narrow, no cover on it.',
    'The jammed road bridge by the jog, cars in both lanes.',
    'The lock gate at the mouth in the east: narrow and exposed.',
  ],
  // inland, not built yet: rough boxes only
  boxes: [
    { n: 15, name: 'Grain silos', kind: 'draw', x: 92, z: 42, w: 40, d: 22, yaw: 8 },
    { n: 16, name: 'Workers\' huts', kind: 'small', x: 300, z: 40, w: 20, d: 12, yaw: 14 },
    { n: 17, name: 'Rail sidings', kind: 'mid', x: 520, z: 40, w: 80, d: 16, yaw: -4 },
  ],
});
