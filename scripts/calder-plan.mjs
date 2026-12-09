// Calder's plan (CA-2): the street grid, Corwin Way, the blocks, every place's footprint and
// ways in, the plaza, the inner checkpoint, the subway, the gates and spawns, and the
// extracts, as data. The review sheet (scripts/calder-plan-sheet.mjs) draws it; the
// generator builds from it once the user has approved the plan
// (docs/features/maps/calder.md).
//
// Map meters: x east 0..W, z south 0..D, the cordon fence on the edge. Rects are
// [x0, z0, x1, z1]. Sizes lean on Port's where it has one; the streets are New York
// inspired (our own city, not New York), nothing like Port's roads (the user's call).

export const W = 360;
export const D = 340;

/** Sidewalk width inside every block's curb (blocks are curb to curb). */
export const WALK = 4;

/**
 * Corwin Way: a diagonal promenade across the plaza only (the user's call: the diagonal street
 * through the blocks was removed). Its line still sets the plaza band and the checkpoint. z = at[1] + (x - at[0]) * slope. Its roadway is `road`
 * wide; the blocks either side keep a WALK sidewalk along it.
 */
export const DIAGONAL = { at: [180, 168], slope: 1.06, road: 12 };
const NORM = Math.hypot(1, DIAGONAL.slope);
/** Corwin Way's centerline z at x. */
export const diagonalZ = (x) => DIAGONAL.at[1] + (x - DIAGONAL.at[0]) * DIAGONAL.slope;
/** Signed distance from Corwin Way's centerline (positive south-west of it). */
export const fromDiagonal = (x, z) => (z - diagonalZ(x)) / NORM;

/**
 * Roadways, curb to curb. Avenues run north–south and are wide; streets run east–west (and
 * Mill Street north–south) and are narrower; the band is the cordon street round the edge.
 */
export const ROADS = [
  // the band: the cordon street inside the fence (3 m verge with the fence, 16 m roadway)
  { id: 'band-n', kind: 'band', r: [3, 3, W - 3, 19] },
  { id: 'band-s', kind: 'band', r: [3, D - 19, W - 3, D - 3] },
  { id: 'band-w', kind: 'band', r: [3, 3, 19, D - 3] },
  { id: 'band-e', kind: 'band', r: [W - 19, 3, W - 3, D - 3] },
  // avenues, 16 m
  { id: 'west-ave', name: 'West Avenue', kind: 'avenue', r: [82, 19, 98, D - 19] },
  { id: 'east-ave', name: 'East Avenue', kind: 'avenue', r: [262, 19, 278, D - 19] },
  // streets, 10 m
  { id: 'north-st', name: 'North Street', kind: 'street', r: [19, 70, W - 19, 80] },
  { id: 'delmar-st', name: 'Delmar Street', kind: 'street', r: [19, 262, W - 19, 272] },
  { id: 'mill-st', name: 'Mill Street', kind: 'street', r: [192, 19, 202, 70] },
  { id: 'ashby-st', name: 'Ashby Street', kind: 'street', r: [19, 162, 82, 172] },
  { id: 'haldane-st', name: 'Haldane Street', kind: 'street', r: [278, 198, W - 19, 208] },
  // the Service Alley: 8 m, no sidewalks, North Street to Corwin Way
  { id: 'service-alley', name: 'Service Alley', kind: 'alley', r: [216, 80, 224, 199] },
];

/** Blocks, curb to curb, before Corwin Way cuts them (the sheet clips them). */
export const BLOCKS = [
  { id: 'nw', r: [19, 19, 82, 70] },
  { id: 'n1', r: [98, 19, 192, 70] },
  { id: 'n2', r: [202, 19, 262, 70] },
  { id: 'ne', r: [278, 19, W - 19, 70] },
  { id: 'w-north', r: [19, 80, 82, 162] },
  { id: 'w-south', r: [19, 172, 82, 262] },
  { id: 'core-west', r: [98, 80, 216, 262] },
  { id: 'core-east', r: [224, 80, 262, 262] },
  { id: 'e-north', r: [278, 80, W - 19, 198] },
  { id: 'e-south', r: [278, 208, W - 19, 262] },
  { id: 'sw', r: [19, 272, 82, D - 19] },
  { id: 's', r: [98, 272, 262, D - 19] },
  { id: 'se', r: [278, 272, W - 19, D - 19] },
];

/**
 * The plaza: Corwin Way closed to cars between the hotel and the offices (`band`, as an x
 * range along it), and the open ground between their fronts (`r`). Paved for people.
 */
export const PLAZA = { band: [136, 222], r: [138, 126, 214, 192] };

/** The inner checkpoint across Corwin Way at the plaza's north-west mouth (an x range along it). */
export const CHECKPOINT = { id: 'checkpoint', name: 'Inner checkpoint', band: [124, 136] };

/**
 * Places. `kind`: major | minor (named stops, low tier included) | shut (boarded up, chained doors, barred windows: not enterable; space
 * between places). `h` roof height (m), `tower` an upper mass on a podium. `ways`: ways in,
 * [side n|s|e|w, along (m from the rect's west or north edge), what].
 */
export const PLACES = [
  // the center
  {
    id: 'hotel',
    name: 'Hotel (command post)',
    kind: 'major',
    // a courtyard hotel, built by scripts/calder-hotel.mjs: `r` is its outline, `court` the
    // open entry court in it
    r: [160, 84, 212, 122],
    court: [176, 100, 196, 122],
    h: 24,
    tower: { r: [160, 84, 212, 100], h: 75 },
    ways: [
      ['n', 41, 'service dock'],
      ['e', 26.6, 'alley door (subway stairs)'],
      ['s', 8, 'ballroom (plaza)'],
      ['s', 26, 'court: lobby, ballroom, bar'],
    ],
  },
  {
    id: 'office',
    name: 'Office building',
    kind: 'major',
    // built by scripts/calder-office.mjs: floors 1 and 3 enterable, 2 sealed
    r: [140, 196, 180, 228],
    h: 94,
    ways: [
      ['n', 21, 'lobby (plaza)'],
      ['s', 21, 'rear lobby'],
      ['s', 4, 'loading dock'],
      ['w', 19.35, 'bridge from the garage (deck 2)'],
      ['e', 25.5, 'fire exit'],
    ],
  },
  {
    id: 'bank',
    name: 'Bank',
    kind: 'major',
    // built by scripts/calder-bank.mjs, with its vault below ground
    r: [102, 142, 130, 174],
    h: 15,
    ways: [
      ['w', 16, 'front'],
      ['e', 28, 'staff door (plaza)'],
      ['n', 25, 'truck bay'],
    ],
  },
  {
    id: 'supermarket',
    name: 'Supermarket (aid depot)',
    kind: 'major',
    // built by scripts/calder-market.mjs, under flats
    r: [228, 84, 258, 130],
    h: 6,
    tower: { r: [230, 86, 254, 116], h: 38 },
    ways: [
      ['e', 35, 'front'],
      ['e', 17, 'side door'],
      ['n', 5, 'loading bay'],
      ['n', 13, 'loading bay'],
      ['w', 27, 'staff door'],
      ['s', 15, 'cut-through'],
    ],
  },
  {
    id: 'garage',
    name: 'Parking garage',
    kind: 'minor',
    // built by scripts/calder-garage.mjs: the ground floor and deck 2 enterable
    r: [102, 206, 134, 258],
    h: 22,
    ways: [
      ['w', 36, 'ramp'],
      ['s', 24, 'side door'],
      ['e', 5.5, 'stair'],
      ['e', 9.35, 'bridge to offices (deck 2)'],
    ],
  },
  // named stops round the center
  {
    id: 'pharmacy',
    name: 'Pharmacy',
    kind: 'minor',
    r: [23, 98, 70, 130],
    h: 5,
    ways: [
      ['e', 16, 'front'],
      ['n', 12, 'side'],
      ['w', 22, 'back'],
    ],
  },
  {
    id: 'liquor',
    name: 'Liquor store',
    kind: 'minor',
    r: [206, 44, 228, 66],
    h: 5,
    ways: [
      ['w', 11, 'front'],
      ['s', 14, 'side'],
    ],
  },
  {
    id: 'gas',
    name: 'Gas station',
    kind: 'minor',
    r: [300, 50, 326, 66],
    h: 4.5,
    canopy: [290, 24, 326, 44],
    ways: [
      ['n', 13, 'front'],
      ['w', 8, 'back'],
    ],
  },
  {
    id: 'restaurant',
    name: 'Restaurant',
    kind: 'minor',
    r: [216, 278, 258, 302],
    h: 6,
    ways: [
      ['w', 16, 'front'],
      ['n', 24, 'kitchen door'],
      ['s', 9, 'side'],
    ],
  },
  {
    id: 'laundromat',
    name: 'Laundromat',
    kind: 'minor',
    r: [130, 34, 148, 66],
    h: 9,
    ways: [
      ['s', 9, 'front'],
      ['n', 9, 'back'],
    ],
  },
  {
    id: 'pawn',
    name: 'Pawn shop',
    kind: 'minor',
    r: [23, 176, 56, 200],
    h: 6,
    ways: [
      ['e', 12, 'front'],
      ['s', 20, 'back'],
    ],
  },
  {
    id: 'phone-repair',
    name: 'Phone repair',
    kind: 'minor',
    r: [282, 166, 308, 194],
    h: 5,
    ways: [
      ['w', 14, 'front'],
      ['s', 13, 'back'],
    ],
  },
  {
    id: 'bus-lot',
    name: 'Bus lot',
    kind: 'minor',
    r: [150, 280, 212, 314],
    h: 0,
    lot: true,
    ways: [],
  },
  // one shop with a flat above is open, the corner grocery; the rest are shut (the user's call)
  {
    id: 'grocery',
    name: 'Corner grocery',
    kind: 'minor',
    r: [152, 23, 188, 62],
    h: 17,
    ways: [
      ['e', 33, 'front'],
      ['s', 26, 'side'],
    ],
  },
  // shut: boarded up, chained, barred
  ...[
    ['n1-a', [102, 23, 126, 66], 13],
    ['n2-a', [232, 23, 258, 58], 12],
    ['nw-a', [23, 42, 45, 66], 6],
    ['core-wedge', [134, 84, 150, 100], 7],
    ['core-corner', [196, 238, 212, 258], 6],
    ['w-a', [23, 134, 62, 158], 8],
    ['w-b', [23, 206, 70, 224], 14],
    ['e-b', [286, 124, 337, 160], 16],
    ['e-c', [282, 212, 312, 258], 13],
    ['sw-a', [23, 276, 48, 317], 12],
    ['s-a', [102, 276, 146, 317], 14],
    ['se-a', [322, 276, 337, 296], 9],
    ['garage-shops', [102, 184, 134, 205.8], 7],
    ['office-annex', [150, 238, 190, 258], 14],
    ['market-annex', [228, 134, 258, 152], 20],
    ['w-c', [23, 230, 74, 258], 10],
    ['ce-a', [228, 156, 258, 196], 11],
    ['e-a', [282, 84, 337, 118], 12],
    ['e-d', [316, 212, 337, 240], 9],
    ['sw-b', [52, 284, 78, 317], 8],
    // the corners that were bare lots
    ['se-b', [282, 276, 314, 296], 38],
    ['se-c', [290, 302, 337, 317], 45],
    ['ce-b', [228, 204, 258, 226], 34],
    ['ce-c', [228, 236, 245, 258], 41],
    ['nw-b', [52, 23, 78, 46], 36],
  ].map(([id, r, h]) => ({ id, name: 'Shut', kind: 'shut', r, h, ways: [] })),
];

/**
 * The subway as planned (built by scripts/calder-subway.mjs, which holds the exact layout): a New York-style
 * station on two levels under the plaza, spacious rather than long. The mezzanine (fare
 * control, token booth, transit police, lost property) takes all three entrances' short
 * stairs; below it, two side platforms either side of three tracks, a stalled train on the
 * middle (express) track to cross through or round, stairs down from the mezzanine at the
 * platforms' west end and a stair up to it at their east end. A short track tunnel past
 * each end: the west one a stub with an alcove, the east one the far exit, with a
 * crossover and a maintenance alcove. `y`: the levels' floors below the street.
 */
export const SUBWAY = {
  mezzanine: { r: [146, 140, 206, 158], y: -5 },
  platforms: { r: [146, 148, 266, 182], y: -10 },
  sides: [
    [146, 148, 266, 156],
    [146, 174, 266, 182],
  ],
  tracks: [
    [146, 156, 266, 162],
    [146, 162, 266, 168],
    [146, 168, 266, 174],
  ],
  train: [151, 163.5, 242, 166.5],
  stairs: [
    [150, 154, 'down to the platforms'],
    [240, 152, 'up from the platforms, east end'],
  ],
  entrances: [
    { id: 'hotel', at: [200, 104], to: [200, 140], name: 'hotel basement' },
    { id: 'plaza', at: [180, 131], to: [186, 140], name: 'plaza' },
    { id: 'pocket-square', at: [114, 128], to: [148, 140], name: 'pocket square by the bank' },
  ],
  tunnels: [
    { id: 'west-stub', r: [136, 154, 146, 176] },
    { id: 'east-exit', r: [266, 154, 294, 176] },
  ],
};

/** Gates in the cordon, each with its spawn just inside behind barriers. */
export const GATES = [
  { id: 'north-gate', at: [197, 0], spawn: [197, 11] },
  { id: 'west-gate', at: [0, 167], spawn: [11, 167] },
  { id: 'east-gate', at: [W, 203], spawn: [W - 11, 203] },
  { id: 'southwest-gate', at: [44, D], spawn: [44, D - 11] },
  { id: 'southeast-gate', at: [300, D], spawn: [300, D - 11] },
];

/** Extracts, each at a place a new player can name. `under`: below ground. */
export const EXTRACTS = [
  { id: 'gas-station', name: 'Gas station', r: [326, 24, 337, 44] },
  { id: 'subway-tunnel', name: 'Subway tunnel', r: [280, 156, 294, 174], under: true },
  { id: 'bus-lot', name: 'Bus lot', r: [160, 286, 204, 308] },
  { id: 'garage-ramp', name: 'Garage ramp', r: [86, 234, 98, 252] },
];

/**
 * Where each long straight line gets broken (wrecks, a stalled bus, army barricades,
 * sidewalk sheds), so no street is a 300 m lane: [x, z, along 'x' | 'z' | 'd' (across
 * Corwin Way)].
 */
export const BREAKERS = [
  [50, 167, 'z'],
  [90, 118, 'x'],
  [90, 214, 'x'],
  [90, 300, 'x'],
  [270, 120, 'x'],
  [270, 230, 'x'],
  [270, 40, 'x'],
  [140, 75, 'z'],
  [246, 75, 'z'],
  [150, 267, 'z'],
  [236, 267, 'z'],
  [110, 11, 'z'],
  [270, 11, 'z'],
  [11, 70, 'x'],
  [11, 250, 'x'],
  [W - 11, 80, 'x'],
  [W - 11, 280, 'x'],
  [130, D - 11, 'z'],
  [220, D - 11, 'z'],
  [176, D - 11, 'z'], // the south band: the two south spawns' line along it
];

/**
 * Junctions, crossings and T's alike: where a north–south road meets an east–west one,
 * the box is the first's x and the second's z. Signals where a street meets an avenue;
 * stop signs on the side streets, the alley and at the band.
 */
export function intersections() {
  const vertical = (r) => r.r[3] - r.r[1] > r.r[2] - r.r[0];
  const ns = ROADS.filter(vertical);
  const ew = ROADS.filter((r) => !vertical(r));
  const out = [];
  for (const a of ns)
    for (const b of ew) {
      const [ax0, az0, ax1, az1] = a.r;
      const [bx0, bz0, bx1, bz1] = b.r;
      // they meet if each one's span reaches the other's (touching counts: a T)
      if (ax1 < bx0 || ax0 > bx1 || bz1 < az0 || bz0 > az1) continue;
      if (a.kind === 'band' && b.kind === 'band') continue; // the band's own corners
      const r = [ax0, bz0, ax1, bz1];
      const avenue = a.kind === 'avenue' && b.kind === 'street';
      out.push({
        x: (r[0] + r[2]) / 2,
        z: (r[1] + r[3]) / 2,
        r,
        control: avenue ? 'signals' : 'stop',
        with: [a.id, b.id],
      });
    }
  return out;
}

/** Places whose footprint reaches into Corwin Way's roadway or sidewalks. */
export function diagonalClashes() {
  const keep = DIAGONAL.road / 2 + WALK;
  const out = [];
  for (const p of PLACES) {
    const [x0, z0, x1, z1] = p.r;
    const d = [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
    ].map(([x, z]) => fromDiagonal(x, z));
    if (Math.max(...d) > -keep && Math.min(...d) < keep) out.push(p.id);
  }
  return out;
}
