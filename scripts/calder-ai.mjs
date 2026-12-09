// Calder's AI (CA-7), used by gen-calder.mjs: scavs at the places with their patrols, two
// roamers on the avenues, the PMC squads and their points of interest in five areas
// (docs/features/maps/calder.md → Enemies). Few, as it's the beginner map.
//
// Map meters: x east, z south, y up (each spot's floor). The spawns come first in a sector's
// stops, and every stop is reachable on the nav grid (scripts/mapkit/calder-ai.test.mjs).
import { roamer, sectorPois, sectorScavs } from './mapkit/ai.mjs';
import { group } from './mapkit/nodes.mjs';

/** The floors: street slab, hotel upstairs, offices' third, the vault, the subway. */
const F = 0.15;
const U = 3.75;
const U3 = 7.35;
const V = -3.85;
const P = -9.7;

/** The places' scav sectors: spawns (the sector's spots) and the patrol through them. */
export const SECTORS = [
  {
    id: 'hotel',
    area: 'center',
    chance: 1,
    spawns: [
      [187, F, 98],
      [182, U, 94.5],
    ],
    stops: [
      [187, F, 98],
      [168, F, 98],
      [168, F, 112],
      [202, F, 109],
      [186, U, 94.5],
      [178, U, 98],
    ],
  },
  {
    id: 'office',
    area: 'south',
    chance: 1,
    spawns: [
      [157, F, 205],
      [156, U3, 203],
    ],
    stops: [
      [157, F, 205],
      [161, F, 224.5],
      [153, F, 218],
      [156, U3, 203],
      [169, U3, 215],
      [158, U3, 224],
    ],
  },
  {
    id: 'bank',
    area: 'west',
    chance: 0.7,
    spawns: [
      [109, F, 158],
      [112, V, 149],
    ],
    stops: [
      [109, F, 158],
      [122, F, 158],
      [110, F, 166],
      [112, V, 149.5],
      [123, V, 150],
    ],
  },
  {
    id: 'market',
    area: 'east',
    chance: 0.7,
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
    id: 'subway',
    area: 'center',
    chance: 0.4,
    spawns: [
      [185, P, 152],
      [185, P, 178],
    ],
    stops: [
      [185, P, 152],
      [230, P, 152],
      [230, P, 178],
      [185, P, 178],
    ],
  },
  {
    id: 'garage',
    area: 'south',
    chance: 0.3,
    spawns: [
      [114, F, 228],
      [122, U, 244],
    ],
    stops: [
      [114, F, 228],
      [122, F, 216],
      [122, U, 244],
      [114, U, 222],
    ],
  },
  {
    id: 'pharmacy',
    area: 'west',
    chance: 0.3,
    spawns: [
      [63.5, F, 111],
      [62, F, 127],
    ],
    stops: [
      [63.5, F, 111],
      [54, F, 106],
      [62, F, 127],
      [53, F, 126.5],
    ],
  },
  {
    id: 'gas',
    area: 'east',
    chance: 0.3,
    spawns: [
      [307, F, 57],
      [307, F, 40],
    ],
    stops: [
      [307, F, 57],
      [307, F, 40],
      [318, F, 60.5],
    ],
  },
];

/** Points of interest with no scav of their own: the PMCs' stops at the smaller places. */
const STOPS = [
  { id: 'grocery', area: 'north', spawns: [[179, F, 55]] },
  { id: 'laundromat', area: 'north', spawns: [[139, F, 64]] },
  { id: 'liquor', area: 'north', spawns: [[213, F, 57]] },
  { id: 'phone', area: 'east', spawns: [[284, F, 187]] },
  { id: 'pawn', area: 'west', spawns: [[50, F, 190]] },
  { id: 'restaurant', area: 'south', spawns: [[222, F, 293]] },
  { id: 'buses', area: 'south', spawns: [[176, F, 298]] },
];

/** The places that hold a group; the rest keep one scav. */
const GROUP_PLACES = new Set(['hotel', 'checkpoint']);
/** The chance in a raid of each scav between the places. */
const BETWEEN_CHANCE = 0.25;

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

/** PMC squads: one to each unused player spawn, and a couple late in the raid. */
export const CALDER_PMCS = {
  count: [4, 6],
  squads: 4,
  late: { squads: 3, from: 300, every: 180, floor: 2 },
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
