// Blackwater's AI (HB-3), as data in map meters: scavs held inside the places and the close woods, and
// the PMC squads' stops in seven areas (docs/features/maps/blackwater.md). Drawn and measured for review
// by blackwater-ai-plan.mjs, which holds every scav's stop to a limit on how open it is.
//
// Map meters: x east, z south, y up (each spot's floor). The spawns come first in a sector's stops.
import { roamer, sectorPois, sectorScavs, stop, yawTo } from './mapkit/ai.mjs';
import { group } from './mapkit/nodes.mjs';

/**
 * The scav sectors: spawns (the sector's spots) and the patrol through them, all under a roof or
 * against cover. A major place makes major stops: PMC routes push to them late.
 */
export const SECTORS = [
  // Customs' public side, ground floor: declarations, the lobby, the search bay
  { id: 'customs', area: 'customs', major: true, chance: 1, group: true,
    spawns: [[290.75, 2, 410.75], [312.75, 2, 414.25]],
    stops: [[290.75, 2, 410.75], [312.75, 2, 414.25], [315.75, 2, 402.75], [287.75, 2, 391.25], [285.75, 2, 393.75]] },
  // and one upstairs, in the offices
  { id: 'customs-upper', area: 'customs', major: true, chance: 0.6,
    spawns: [[294.75, 6.2, 396.75], [322.75, 6.2, 393.75]],
    stops: [[294.75, 6.2, 396.75], [281.25, 6.2, 395.75], [283.75, 6.2, 405.75], [322.75, 6.2, 393.75], [329.75, 6.2, 410.75]] },
  { id: 'depot', area: 'depot', major: true, chance: 1, group: true,
    spawns: [[156.75, 9.2, 246.25], [174.75, 9.2, 209.75]],
    stops: [[156.75, 9.2, 246.25], [151.75, 9.2, 261.75], [166.75, 9.2, 258.75], [174.75, 9.2, 209.75], [163.25, 9.2, 209.75], [167.75, 13.4, 210.75]] },
  // one or two in the container yard's lanes, past its three open containers
  { id: 'containers', area: 'depot', chance: 0.6, size: [1, 2],
    spawns: [[234.75, 8.32, 221.75], [237.25, 8.32, 257.75]],
    stops: [[234.75, 8.32, 221.75], [247.75, 8.32, 219.25], [247.75, 8.32, 233.75], [247.75, 8.32, 243.25], [237.25, 8.32, 257.75], [231.75, 8.32, 243.25], [231.75, 8.32, 231.25]] },
  { id: 'coastguard', area: 'coastguard', major: true, chance: 1, group: true,
    spawns: [[81.75, 16.14, 60.75], [81.75, 16.14, 77.25]],
    stops: [[81.75, 16.14, 60.75], [69.75, 16.14, 56.75], [91.75, 19.94, 55.75], [70.75, 19.94, 52.75], [81.75, 16.14, 77.25], [65.25, 16.14, 79.75]] },
  { id: 'coastguard-crew', area: 'coastguard', major: true, chance: 0.5,
    spawns: [[137.75, 16.14, 74.75]],
    stops: [[137.75, 16.14, 74.75], [133.75, 16.14, 55.25], [142.75, 16.14, 49.25]] },
  { id: 'rail', area: 'rail', major: true, chance: 1, group: true,
    spawns: [[550.75, 3.14, 153.75], [533.75, 3.14, 129.75]],
    stops: [[550.75, 3.14, 153.75], [533.75, 3.14, 129.75], [536.25, 3.14, 130.75], [555.25, 3.14, 130.75], [548.25, 8.14, 130.75], [536.25, 8.14, 127.75]] },
  { id: 'dorms', area: 'southwest', major: true, chance: 1, group: true,
    spawns: [[84.75, 2, 417.75], [91.75, 5.6, 426.75]],
    stops: [[84.75, 2, 417.75], [92.75, 2, 417.75], [91.75, 5.6, 426.75], [77.75, 5.97, 426.75], [84.25, 9.2, 426.75], [80.25, 9.2, 419.75]] },
  { id: 'dorms-one', area: 'southwest', major: true, chance: 0.5,
    spawns: [[81.25, 2, 388.75]],
    stops: [[81.25, 2, 388.75], [75.25, 2, 387.75], [90.75, 2, 380.25], [85.75, 5.6, 387.75], [83.75, 5.6, 380.75]] },
  { id: 'substation', area: 'north', major: true, chance: 1, group: true,
    spawns: [[357.75, 9.2, 47.75], [388.75, 8.2, 55.75]],
    stops: [[357.75, 9.2, 47.75], [334.75, 8.2, 38.75], [374.25, 8.2, 48.75], [388.75, 8.2, 55.75], [382.25, 11.6, 50.25], [375.75, 8.2, 75.75]] },
  { id: 'cable', pmcs: false, chance: 0.6,
    spawns: [[36.75, 4, 299.75]],
    stops: [[36.75, 4, 299.75], [29.25, 4, 302.75], [33.75, 1, 300.75]] },
  { id: 'tunnel', area: 'rail', chance: 0.6,
    spawns: [[433.25, 3, 154.75]],
    stops: [[433.25, 3, 154.75], [439.75, 3, 158.75], [408.75, 3, 153.75]] },
  { id: 'transit', area: 'southeast', chance: 0.7,
    spawns: [[466.75, 2.12, 332.75], [455.75, 2, 348.75]],
    stops: [[466.75, 2.12, 332.75], [478.25, 2, 335.75], [468.25, 2.09, 341.75], [455.75, 2, 348.75], [450.75, 2.12, 351.75]] },
  // the row by its backs and alleys, never the basin edge
  { id: 'row-north', area: 'customs', chance: 0.6,
    spawns: [[329.75, 2.12, 280.75], [328.75, 2.14, 301.75]],
    stops: [[329.75, 2.12, 280.75], [325.75, 2.12, 290.75], [328.75, 2.14, 301.75], [333.75, 2.14, 308.75]] },
  { id: 'divers', area: 'customs', chance: 0.5,
    spawns: [[326.75, 2.12, 317.75]],
    stops: [[326.75, 2.12, 317.75], [334.75, 2.12, 316.25], [327.25, 2.12, 329.75], [324.75, 2.12, 329.75]] },
  { id: 'chandler', area: 'customs', chance: 0.5,
    spawns: [[322.75, 2.14, 337.25]],
    stops: [[322.75, 2.14, 337.25], [330.75, 2.14, 343.75], [321.75, 2.14, 352.75]] },
];

/** The PMCs' stops with no scav of their own. */
export const STOPS = [
  // the Captain's: an area of its own, or his ground would take the whole south-east out of the squads' areas
  { id: 'ship', area: 'ship', major: true, spawns: [[586.25, 2.5, 377.75], [578.75, 7.3, 382.75], [594.75, 7.3, 371.75]] },
  { id: 'timber-ground', area: 'southeast', spawns: [[454.25, 2.12, 310.75]] },
  // a first stop near each spawn, on the side away from its neighbors: without one, squads set off
  // for places a hundred meters away and met the next spawn's player in the open in under a minute
  { id: 'cache-quay', area: 'customs', spawns: [[217.75, 2, 421.75]] },
  { id: 'cache-north', area: 'north', spawns: [[261.75, 8, 39.75]] },
  { id: 'cache-north-east', area: 'rail', spawns: [[479.75, 8, 83.75]] },
  { id: 'cache-shelf', area: 'rail', spawns: [[529.75, 2.49, 200.25]] },
  // the Dorms' own small stops: a squad from the quay works these, not the ground at field-walls
  { id: 'bus', area: 'southwest', spawns: [[136.75, 2.36, 394.75]] },
  { id: 'switch', area: 'southwest', spawns: [[100.75, 2.12, 400.75]] },
  { id: 'berth', area: 'ship', spawns: [[538.75, 2.2, 383.75]] },
  { id: 'railend', area: 'north', spawns: [[365.75, 4.3, 228.75]] },
  { id: 'signal', area: 'rail', spawns: [[516.75, 3, 133.25]] },
  { id: 'vent', area: 'rail', spawns: [[445.75, 8.14, 159.75]] },
  { id: 'rock', area: 'depot', spawns: [[147.75, 7.76, 287.75]] },
  { id: 'giant', area: 'coastguard', spawns: [[82.75, 4.42, 249.75]] },
  { id: 'oak', area: 'north', spawns: [[271.25, 7.87, 128.75]] },
];

/** Every place the squads stop at. The cable station isn't one: the way there runs past field-walls. */
export const PMC_PLACES = [...SECTORS.filter((s) => s.pmcs !== false), ...STOPS];

/** Covered points on the long walks: a squad stops and watches here before the next open stretch. */
export const CHOKES = [
  { id: 'west-wood', area: 'coastguard', at: [104.75, 8.53, 164.75] },
  { id: 'depot-wood', area: 'depot', at: [150.25, 9.65, 170.25] },
  { id: 'tunnel-west', area: 'north', at: [368.75, 3, 179.75] },
  { id: 'tunnel-east', area: 'rail', at: [479.75, 5.88, 159.75] },
  { id: 'trailers', area: 'southeast', at: [539.75, 2, 281.75] },
  { id: 'mooring-wall', area: 'southeast', at: [484.75, 2, 389.75] },
  { id: 'timber', area: 'southeast', at: [495.25, 2, 342.75] },
  { id: 'customs-yard', area: 'customs', at: [300.75, 2.32, 432.75] },
];

/** Roamers, one line each, in the close woods only. */
export const ROAMS = [
  { id: 'west-wood', chance: 0.5, line: [[164.75, 8, 169.75], [154.75, 8.78, 159.75], [144.75, 9.9, 169.75], [150.25, 8.89, 184.75], [157.75, 8, 194.75]] },
  { id: 'tunnel-wood', chance: 0.5, line: [[473.75, 4.38, 143.25], [456.25, 3.88, 155.75], [473.75, 3.25, 149.75], [497.75, 3, 161.75], [503.75, 3.31, 131.75]] },
];

/**
 * The Marshal's men (HB-4, docs/features/bosses/marshal.md): one circuit through the pines
 * between the Substation, the container depot and Customs, walked with a halt at each stop.
 * No stop sees a player spawn or has long views round it (scripts/mapkit/blackwater-ai.test.mjs
 * holds every patrol stop to both), and the first is the one furthest from the spawns; none
 * stands against a place's fence. `chance` is how many raids they're in.
 */
export const MARSHAL = {
  chance: 0.4,
  circuit: [[305.75, 2, 249.75], [291.75, 2, 327.75], [239.75, 8, 304.75], [269.75, 6.43, 275.75], [267.75, 7.48, 204.75], [259.75, 8, 169.75], [271.75, 7.59, 116.75], [301.75, 8, 157.75], [317.75, 2, 199.75]],
};
const marshal = () => [
  { type: 'patrol', id: 'pt-marshal', points: MARSHAL.circuit.map((p) => stop(p, 8, 3)), loop: true },
  { type: 'enemySpawn', id: 'boss-marshal', pos: MARSHAL.circuit[0], yaw: yawTo(MARSHAL.circuit[0], [MARSHAL.circuit[1][0], MARSHAL.circuit[1][2]]), enemy: 'marshal', patrol: 'pt-marshal', chance: MARSHAL.chance },
];

/** PMC squads: one to each unused player spawn, all in from the start. */
export const BLACKWATER_PMCS = { count: [5, 7], squads: 5 };
/** Each scav slot fills at most this many times a raid. */
export const BLACKWATER_SCAV_PER_SLOT = 3;
/** The share of scav slots in at raid start; the rest come in waves. */
export const BLACKWATER_SCAV_START_SHARE = 0.7;

export const blackwaterAi = () =>
  group('AI', [
    group('Scavs at the places', sectorScavs('blackwater', SECTORS, { groups: new Set(SECTORS.filter((s) => s.group).map((s) => s.id)) })),
    group('Roaming scavs', ROAMS.flatMap((r) => roamer(r.id, r.line, r.chance))),
    group('The Marshal', marshal()),
    group('Points of interest', [
      ...sectorPois(PMC_PLACES),
      ...CHOKES.map((c) => ({ type: 'poi', id: `poi-${c.id}`, pos: c.at, kind: 'choke', radius: 3, area: c.area })),
    ]),
  ]);
