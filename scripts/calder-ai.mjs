// Calder's AI (CA-7), used by gen-calder.mjs: scavs at the places with their patrols, two
// roamers on the avenues, the PMC squads and their points of interest in five areas
// (docs/features/maps/calder.md → Enemies). A bit under Port's for its size, as its loot is.
//
// Map meters: x east, z south, y up (each spot's floor). The spawns come first in a sector's
// stops, and every stop is reachable on the nav grid (scripts/mapkit/calder-ai.test.mjs).
import { roamer, sectorPois, sectorScavs } from './mapkit/ai.mjs';
import { group } from './mapkit/nodes.mjs';

/** The floors: street slab, hotel upstairs, offices' third, the vault. */
const F = 0.15;
const U = 3.75;
const U3 = 7.35;
const V = -3.85;
/** The hunting store's upstairs. */
const HU = 4.35;
/** The museum's upper floors. */
const MU2 = 4.45;
const MU3 = 8.75;

/**
 * The places' scav sectors: spawns (the sector's spots) and the patrol through them. The
 * major places (calder.md → Major places) make major stops: PMC routes push to them late.
 */
export const SECTORS = [
  {
    id: 'hotel',
    area: 'center',
    major: true,
    chance: 1,
    spawns: [
      [187, F, 98],
      [182, U, 94.5],
    ],
    stops: [
      [187, F, 98],
      [168, F, 98],
      [168, F, 112],
      [203.4, F, 107],
      [189, U, 94], // east of the stair's well, on the hall floor
      [178, U, 98],
    ],
  },
  {
    id: 'office',
    area: 'south',
    major: true,
    chance: 1,
    spawns: [
      [161, F, 203.3],
      [156.5, U3, 204.5],
    ],
    stops: [
      [161, F, 203.3],
      [161, F, 224.5],
      [153, F, 218],
      [147.5, F, 212.5],
      [156.5, U3, 204.5],
      [169, U3, 215],
      [153, U3, 224],
    ],
  },
  {
    // the hall and the cash hall, the gallery, and the vault level from end to end
    id: 'bank',
    area: 'east',
    major: true,
    chance: 1,
    spawns: [
      [248, F, 189.8],
      [239, V, 155.6],
    ],
    stops: [
      [248, F, 189.8],
      [241, F, 173],
      [243, F, 157.4],
      [252, U, 180.6],
      [241, V, 179.6],
      [239, V, 155.6],
    ],
  },
  {
    id: 'market',
    area: 'east',
    major: true,
    chance: 1,
    spawns: [
      [250, F, 102],
      [238, F, 110],
    ],
    stops: [
      [250, F, 102],
      [254, F, 118],
      [243, F, 124],
      [237, F, 109],
      [238, F, 92],
    ],
  },
  {
    id: 'checkpoint', // the guarded lane: a group
    area: 'center',
    major: true,
    chance: 1,
    spawns: [
      [133, F, 116],
      [139, F, 117],
    ],
    stops: [
      [133, F, 116],
      [139, F, 117],
      [146, F, 128],
      [139, F, 126],
    ],
  },
  {
    // through both halls and the machine shop between them, and up on the deck
    id: 'depot',
    area: 'west',
    chance: 1,
    spawns: [
      [122, F, 198],
      [127, U, 218.4],
    ],
    stops: [
      [122, F, 198],
      [108.6, F, 218.4],
      [125.2, F, 226],
      [117.4, F, 246.6],
      [129.6, F, 251.8],
      [127, U, 218.4],
      [113, U, 211],
    ],
  },
  {
    // both floors: the sales floor, the stockroom, then up to the gunsmith, the office and
    // the mezzanine
    id: 'hunting',
    area: 'south',
    chance: 0.7,
    spawns: [
      [36, F, 289],
      [32.5, HU, 303],
    ],
    stops: [
      [36, F, 289],
      [29.5, F, 283],
      [28, F, 310],
      [45.5, F, 312.3],
      [32.5, HU, 303],
      [40, HU, 302.5],
      [26.5, HU, 296.5],
    ],
  },
  {
    // all three floors: up the atrium's stairs to the gallery, the store and the top walk
    id: 'museum',
    area: 'east',
    chance: 0.7,
    spawns: [
      [301, F, 232],
      [293, MU2, 235],
    ],
    stops: [
      [301, F, 232],
      [295, F, 221],
      [287, F, 236],
      [293, MU2, 235],
      [287, MU2, 233],
      [301, MU2, 248.2],
      [293, MU3, 235],
    ],
  },
  {
    id: 'pharmacy',
    area: 'west',
    chance: 0.6,
    spawns: [
      [63.5, F, 111],
      [62, F, 127],
    ],
    stops: [
      [63.5, F, 111],
      [54.8, F, 107],
      [52, F, 116],
      [62, F, 127],
    ],
  },
  {
    id: 'gas',
    area: 'east',
    chance: 0.6,
    spawns: [
      [309.5, F, 52.6],
      [307, F, 40],
    ],
    stops: [
      [309.5, F, 52.6],
      [307, F, 40],
      [318, F, 60.5],
    ],
  },
  // The inner ring round the hotel, offices and bank: a scav most raids that keeps to its
  // own place (the user's call), round the shop floor and the rooms behind or above it.
  {
    id: 'grocery',
    area: 'north',
    chance: 0.7,
    spawns: [[177, F, 57.5]],
    stops: [
      [177, F, 57.5],
      [181, F, 43.5],
      [185, F, 46.5],
      [184.5, F, 57.5],
      [174.2, U, 46],
      [176, U, 57],
      [184.5, U, 56.5],
    ],
  },
  {
    id: 'liquor',
    area: 'north',
    chance: 0.7,
    spawns: [[213, F, 57]],
    stops: [
      [213, F, 57],
      [209, F, 55.5],
      [224, F, 55],
      [224, F, 62],
      [210, F, 63],
    ],
  },
  // the decon point (CA-9): round its two loops, the hall, crew post and back rooms
  {
    id: 'laundromat',
    area: 'north',
    chance: 0.7,
    spawns: [[138.5, F, 62]],
    stops: [
      [138.5, F, 62],
      [144, F, 59],
      [133.5, F, 47],
      [133.5, F, 37],
      [145, F, 36],
      [140, F, 42],
      [140.5, F, 49],
      [145, F, 49.5],
    ],
  },
];

/** Points of interest with no scav of their own: the PMCs' stops at the smaller places. */
const STOPS = [
  { id: 'phone', area: 'east', spawns: [[284, F, 187]] },
  { id: 'pawn', area: 'west', spawns: [[48.5, F, 188]] },
  { id: 'restaurant', area: 'south', spawns: [[222, F, 293]] },
  { id: 'buses', area: 'south', spawns: [[176, F, 298]] },
];

/** The places that hold a group; the rest keep one scav. */
const GROUP_PLACES = new Set(['hotel', 'office', 'checkpoint']);
/** The chance in a raid of each scav between the places. */
const BETWEEN_CHANCE = 0.5;

/** The avenues, a roamer each, clear of the spawns at their ends. */
const ROAMS = [
  [
    [90, 0, 105],
    [90, 0, 150],
    [90, 0, 190],
    [90, 0, 245],
  ],
  [
    [270, 0, 60],
    [270, 0, 100],
    [270, 0, 145],
    [270, 0, 185],
  ],
];

/** PMC squads: one to each unused player spawn, all in from the start. */
export const CALDER_PMCS = {
  count: [4, 6],
  squads: 4,
};
/** Each scav slot fills at most this many times a raid. */
export const CALDER_SCAV_PER_SLOT = 2;
/** The share of scav slots in at raid start; the rest come in waves. */
export const CALDER_SCAV_START_SHARE = 0.7;

export const calderAi = () =>
  group('AI', [
    group('Scavs at the places', sectorScavs('calder', SECTORS, { groups: GROUP_PLACES })),
    group(
      'Roaming scavs',
      ROAMS.flatMap((line, k) => roamer(`avenue-${k + 1}`, line, BETWEEN_CHANCE)),
    ),
    group('Points of interest', sectorPois([...SECTORS, ...STOPS])),
  ]);
