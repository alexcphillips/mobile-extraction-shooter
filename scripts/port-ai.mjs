// Port's AI (roadmap PT-10), used by gen-port.mjs: scav spawns and their patrols, the PMCs'
// starts at the map's unused player spawns, and their points of interest in eight areas. The boss and
// his crew are the cargo ship's (scripts/port-ship.mjs).
//
// - Scavs at the places: a sector per place (its spawns share `oneOf`), each spawn inside one
//   of its buildings, walking a patrol through its floors; the smaller places only some
//   raids (`chance`). Wave slots like the edge's: most start full (PORT_SCAV_START_SHARE),
//   and a cleared place fills again later in the raid. Port's eight PMC squads cleared
//   places that were in only at the start within two minutes. Placed from each place's covered floor areas,
//   measured on the nav grid, two buildings or floors per place where it has them.
// - Groups at the main places (the user's call): a sector with chance 1 holds a group of
//   PORT_PLACE_GROUP scavs, who come in together and walk its floors as a squad behind their
//   leader (sim/waves.ts); the smaller places keep one.
// - Roamers (the user's call): single scavs walking out and back along the main roads
//   (ROAMER_ROADS), and along the land inside the perimeter fence (OUTSKIRTS), so the ground
//   between places isn't empty. Wave slots too.
// - Scavs from the edge: wave slots too. Each walks in from
//   the edge once, then loops round the nearest places' points of interest, so later in a
//   raid there's still someone crossing the ground between places.
// - PMCs (the user's call: eight squads): each squad at an unused player spawn
//   (gen-port.mjs SPAWNS), so they start apart and out of each other's sight as players do.
//   Each squad starts in its own area.
//
// World coordinates: x east, z south, y up (each spot's floor).

/** The places' scav sectors: spawns (the sector's spots) and the patrol through them. */
const SECTORS = [
  {
    id: 'customs', // Customs Office
    area: 'north',
    chance: 1,
    spawns: [
      [202.25, 0, 97.75],
      [199.25, 3.6, 87.75],
    ],
    stops: [
      [202.25, 0, 97.75],
      [175.75, 0, 97.75],
      [200.75, 0, 72.75],
      [199.25, 3.6, 87.75],
      [191.25, 3.6, 71.25],
    ],
  },
  {
    id: 'fuel', // Fuel Depot
    area: 'fuel',
    chance: 1,
    spawns: [
      [293.75, 0, 155.25],
      [287.25, 0, 99.25],
    ],
    stops: [
      [293.75, 0, 155.25],
      [272.75, 0, 155.25],
      [284.25, 0, 138.25],
      [287.25, 0, 99.25],
      [287.75, 0, 87.25],
      [280.75, 0, 92.75],
    ],
  },
  {
    id: 'containers', // Container Yard
    area: 'fuel',
    chance: 0.3,
    spawns: [
      [304.75, 0, 74.75],
      [304.75, 2.8, 69.75],
    ],
    stops: [
      [304.75, 0, 74.75],
      [304.25, 0, 62.25],
      [303.25, 0, 68.75],
      [304.75, 2.8, 69.75],
      [304.75, 2.8, 59.75],
      [303.25, 2.8, 64.75],
    ],
  },
  {
    id: 'docks', // Cargo Docks
    area: 'docks',
    chance: 0.4,
    spawns: [[452.75, 0, 97.75]],
    stops: [
      [452.75, 0, 97.75],
      [434.25, 0, 90.25],
      [450.75, 0, 78.25],
    ],
  },
  {
    id: 'shipyard', // Shipyard Workshop
    area: 'docks',
    chance: 1,
    spawns: [
      [479.75, 0, 183.25],
      [505.25, 0, 156.75],
    ],
    stops: [
      [479.75, 0, 183.25],
      [444.75, 0, 183.25],
      [462.75, 0, 160.75],
      [505.25, 0, 156.75],
      [500.75, 0, 141.75],
      [489.25, 0, 152.25],
    ],
  },
  {
    id: 'warehouse', // Main Warehouse
    area: 'warehouse',
    chance: 1,
    spawns: [
      [340.75, 0, 197.75],
      [316.25, 0, 250.25],
    ],
    stops: [
      [340.75, 0, 197.75],
      [316.75, 0, 167.75],
      [298.25, 0, 194.75],
      [316.25, 0, 250.25],
      [299.75, 0, 245.25],
      [290.75, 0, 250.25],
    ],
  },
  {
    id: 'dorms', // Dorms
    area: 'yard',
    chance: 1,
    spawns: [
      [141.25, 3.6, 188.25],
      [126.75, 0, 190.25],
    ],
    stops: [
      [141.25, 3.6, 188.25],
      [168.25, 3.6, 158.25],
      [129.75, 3.6, 168.75],
      [126.75, 0, 190.25],
      [139.75, 0, 169.75],
      [127.25, 0, 160.75],
      [191.25, 0, 160.25],
      [175.25, 0, 149.25],
      [165.25, 0, 159.75],
    ],
  },
  {
    id: 'maintenance', // Maintenance Facility
    area: 'yard',
    chance: 0.4,
    spawns: [
      [181.75, 0, 261.75],
      [198.25, 0, 197.25],
    ],
    stops: [
      [181.75, 0, 261.75],
      [145.75, 0, 261.75],
      [163.75, 0, 236.25],
      [198.25, 0, 197.25],
      [178.75, 0, 186.25],
      [167.25, 0, 196.75],
    ],
  },
  {
    id: 'ferry', // Ferry Terminal
    area: 'terminal',
    chance: 1,
    spawns: [
      [311.75, 0, 275.25],
      [315.75, 3.6, 275.75],
    ],
    stops: [
      [311.75, 0, 275.25],
      [275.25, 0, 275.25],
      [293.75, 0, 249.25],
      [315.75, 3.6, 275.75],
      [303.75, 3.6, 249.75],
    ],
  },
  {
    id: 'sheds', // Storage Sheds
    area: 'terminal',
    chance: 0.4,
    spawns: [
      [426.25, 0, 281.75],
      [477.75, 0, 282.75],
    ],
    stops: [
      [426.25, 0, 281.75],
      [403.25, 0, 281.75],
      [422.75, 0, 261.25],
      [477.75, 0, 282.75],
      [456.25, 0, 282.75],
      [467.25, 0, 268.75],
      [477.25, 0, 213.75],
      [468.25, 0, 199.25],
      [459.25, 0, 209.25],
    ],
  },
  {
    id: 'coastguard', // Coast Guard
    area: 'shore',
    chance: 0.3,
    spawns: [
      [137.25, 0, 322.25],
      [136.75, 3.6, 323.25],
    ],
    stops: [
      [137.25, 0, 322.25],
      [127.75, 0, 323.25],
      [133.25, 0, 315.25],
      [136.75, 3.6, 323.25],
      [132.25, 3.6, 315.25],
      [127.25, 3.6, 323.25],
    ],
  },
  {
    id: 'substation', // Substation
    area: 'west',
    chance: 0.3,
    spawns: [
      [61.75, 0.2, 40.25],
      [63.25, 3.6, 36.75],
    ],
    stops: [
      [61.75, 0.2, 40.25],
      [41.25, 0.2, 43.25],
      [56.75, 0.2, 27.25],
      [63.25, 3.6, 36.75],
      [61.25, 3.6, 25.75],
      [54.75, 3.6, 33.75],
    ],
  },
  {
    id: 'building-site', // Building Site
    area: 'west',
    chance: 0.3,
    spawns: [
      [98.25, 0.3, 166.25],
      [126.25, 0, 186.25],
    ],
    stops: [
      [98.25, 0.3, 166.25],
      [77.75, 0.3, 166.75],
      [89.25, 0.3, 166.75],
      [126.25, 0, 186.25],
      [126.75, 0, 165.75],
      [131.75, 0, 175.75],
    ],
  },
  {
    id: 'tugs', // Tug Base
    area: 'docks',
    chance: 0.3,
    spawns: [
      [517.75, 0, 158.75],
      [548.25, 0, 160.25],
    ],
    stops: [
      [517.75, 0, 158.75],
      [519.75, 0, 146.25],
      [507.25, 0, 154.25],
      [548.25, 0, 160.25],
      [554.25, 0, 152.25],
      [547.75, 0, 147.25],
    ],
  },
  {
    id: 'club', // Dockers Club
    area: 'shore',
    chance: 0.3,
    spawns: [
      [181.75, 0, 334.75],
      [183.25, 3.2, 335.75],
    ],
    stops: [
      [181.75, 0, 334.75],
      [160.25, 0, 327.75],
      [178.25, 0, 325.75],
      [183.25, 3.2, 335.75],
      [173.25, 3.2, 332.25],
      [180.75, 3.2, 326.25],
    ],
  },
];

/** Where the edge scavs walk in from. */
const EDGE_ENTRIES = [
  [3.75, 0.07, 262.75],
  [271.25, 0, 1.75],
  [573.25, 0, 300.25],
  [16.25, 0.05, 79.75],
  [247.25, 0, 318.75],
];

/** A main place's group: how many scavs come in together. */
export const PORT_PLACE_GROUP = 2;
/**
 * The chance in a raid of each scav between the places (roamers, and from the edge). Low: the
 * user found Port's scavs far too many, so their number was halved, the groups kept.
 */
const BETWEEN_CHANCE = 0.2;
/**
 * The places that hold a group, the biggest; the rest keep one scav. More groups kept PMCs
 * ground down by scavs and doubled the sim's cost (raid runner).
 */
const GROUP_PLACES = new Set(['customs', 'fuel', 'shipyard', 'warehouse', 'dorms', 'ferry']);

/**
 * The roads a roamer walks, one roamer each: a chain of roads (ids) or part of one
 * ([id, first point, last point]), walked out and back. Checked on the nav grid by the
 * raid runner (client/src/raid-runner.measure.test.ts reports patrol stops off it).
 */
const ROAMER_ROADS = [
  [['ring-road', 0, 21]],
  ['long-avenue'],
  // to the gate, not out through it
  [['east-road', 0, 8]],
  ['harbor-street', 'coast-loop'],
];

/** The land inside the perimeter fence, out of the places: a roamer walks each line. */
const OUTSKIRTS = [
  [
    [225, 0, 0],
    [250, 0, 0],
    [275, 0, 0],
    [300, 0, 0],
  ],
  // from the south end: its north end is under 30 m from the east-road player spawn
  [
    [587, 0, 398],
    [612, 0, 398],
    [612, 0, 350],
    [612, 0, 300],
    [612, 0, 250],
  ],
  [
    [0, 0, 223],
    [25, 0, 214],
    [50.75, 0, 205.45],
  ],
];

/** A roamer's stops along a road this far apart, at most. */
const ROAM_STEP = 36;

/** The map's middle, which the edge scavs face. */
const MIDDLE = [306, 199];

/**
 * PMC squads: their count, in eight squads, at the unused player spawns (sim/squads.ts), and
 * late squads (the user's call: the raid mustn't go dead once the first PMCs are dead or
 * gone): one comes in whenever too few are alive, from a few minutes in.
 */
export const PORT_PMCS = {
  count: [11, 16],
  squads: 8,
  late: { squads: 6, from: 300, every: 120, floor: 6 },
};
/** Each scav slot fills at most this many times a raid. */
export const PORT_SCAV_PER_SLOT = 3;
/** The share of scav slots in at raid start: the places mostly full, the rest in waves. */
export const PORT_SCAV_START_SHARE = 0.75;

/** h: the generator's helpers (group, r2) and the map's roads (ROADS). */
export function buildAi(h) {
  const { group, r2, roads } = h;
  const yawTo = ([x, , z], [tx, tz]) => r2((Math.atan2(-(tx - x), -(tz - z)) * 180) / Math.PI);
  const stop = (pos, wait = 4, radius = 1.5) => ({ pos, wait, radius });

  // A place's points of interest: its first two stops on separate floors or buildings (the
  // sector's spawns), for the PMCs' routes; loot, searched within 10 m.
  const pois = SECTORS.flatMap((s) =>
    s.spawns.map((pos, k) => ({
      type: 'poi',
      id: `poi-${s.id}-${k + 1}`,
      pos,
      kind: 'loot',
      radius: 10,
      area: s.area,
    })),
  );

  const places = SECTORS.flatMap((s) => [
    { type: 'patrol', id: `pt-${s.id}`, points: s.stops.map((p) => stop(p)), loop: true },
    ...s.spawns.map((pos, k) => ({
      type: 'enemySpawn',
      id: `scav-${s.id}-${k + 1}`,
      pos,
      yaw: 0,
      enemy: 'scav',
      patrol: `pt-${s.id}`,
      oneOf: `port-${s.id}`,
      radius: 1.5,
      ...(s.chance < 1 ? { chance: s.chance } : {}),
      ...(GROUP_PLACES.has(s.id) ? { group: PORT_PLACE_GROUP } : {}),
    })),
  ]);

  // Roamers: out and back along a line of stops, a short pause at each.
  const roamer = (id, line) => {
    const there = line.map((p) => stop(p.map(r2), 2, 3));
    const back = there.slice(1, -1).reverse();
    return [
      { type: 'patrol', id: `pt-${id}`, points: [...there, ...back], loop: true },
      {
        type: 'enemySpawn',
        id: `scav-${id}`,
        pos: line[0].map(r2),
        yaw: yawTo(line[0], [line[1][0], line[1][2]]),
        enemy: 'scav',
        patrol: `pt-${id}`,
        radius: 2,
        chance: BETWEEN_CHANCE,
      },
    ];
  };
  const roadLine = (chain) => {
    const pts = chain.flatMap((part) => {
      const [rid, a, b] = typeof part === 'string' ? [part] : part;
      const road = roads.find((r) => r.id === rid);
      if (!road) throw new Error(`port-ai: no road "${rid}"`);
      return road.points.slice(a ?? 0, b === undefined ? undefined : b + 1);
    });
    // every ROAM_STEP meters or so along it, at ground level
    const line = [[pts[0][0], 0, pts[0][1]]];
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (run >= ROAM_STEP || i === pts.length - 1) {
        line.push([pts[i][0], 0, pts[i][1]]);
        run = 0;
      }
    }
    return line;
  };
  const roamers = [
    ...ROAMER_ROADS.flatMap((chain, k) => roamer(`road-${k + 1}`, roadLine(chain))),
    ...OUTSKIRTS.flatMap((line, k) => roamer(`outskirts-${k + 1}`, line)),
  ];

  // Edge scavs: in from the edge once, then round the five nearest points of interest.
  const edge = EDGE_ENTRIES.flatMap((entry, k) => {
    const left = pois.map((p) => p.pos);
    const tour = [];
    let at = entry;
    for (let i = 0; i < 5 && left.length; i++) {
      left.sort(
        (a, b) => Math.hypot(a[0] - at[0], a[2] - at[2]) - Math.hypot(b[0] - at[0], b[2] - at[2]),
      );
      at = left.shift();
      tour.push(at);
    }
    const id = `edge-${k + 1}`;
    return [
      {
        type: 'patrol',
        id: `pt-${id}`,
        points: [stop(entry, 0, 2), ...tour.map((p) => stop(p, 3, 3))],
        repeatFrom: 1,
        loop: true,
      },
      {
        type: 'enemySpawn',
        id: `scav-${id}`,
        pos: entry,
        yaw: yawTo(entry, MIDDLE),
        enemy: 'scav',
        patrol: `pt-${id}`,
        radius: 2,
        chance: BETWEEN_CHANCE,
      },
    ];
  });

  return group('AI', [
    group('Scavs at the places', places),
    group('Scavs from the edge', edge),
    group('Roaming scavs', roamers),
    group('Points of interest', pois),
  ]);
}
