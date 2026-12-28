// A map's AI, as nodes: scav sectors at its places with the patrols through them, points of
// interest for the PMCs' routes, and roamers between places. Port's and Calder's
// (scripts/calder-ai.mjs) are written with it.
//
// A sector: { id, area, chance, spawns: [[x, y, z], …], stops: [[x, y, z], …] }. Its spawns
// share `oneOf`, so they're one wave slot; under a chance of 1 it's in only some raids.
import { r2 } from './nodes.mjs';

/** A patrol stop. */
export const stop = (pos, wait = 4, radius = 1.5) => ({ pos, wait, radius });

/** The yaw that faces from [x, y, z] to [x, z]. */
export const yawTo = ([x, , z], [tx, tz]) => r2((Math.atan2(-(tx - x), -(tz - z)) * 180) / Math.PI);

/**
 * A point of interest at each of a sector's spawns: loot, searched within `radius` m; a
 * sector with `major` makes major stops (routes push to them later in the raid).
 */
export const sectorPois = (sectors, radius = 10) =>
  sectors.flatMap((s) =>
    s.spawns.map((pos, k) => ({
      type: 'poi',
      id: `poi-${s.id}-${k + 1}`,
      pos,
      kind: 'loot',
      radius,
      area: s.area,
      ...(s.major && { major: true }),
    })),
  );

/** The sectors' patrols and scavs; `groups` (sector ids) come in as `size` together, a sector's own `size` first ([fewest, most] rolls it). */
export const sectorScavs = (map, sectors, { groups = new Set(), size = 2 } = {}) =>
  sectors.flatMap((s) => [
    { type: 'patrol', id: `pt-${s.id}`, points: s.stops.map((p) => stop(p)), loop: true },
    ...s.spawns.map((pos, k) => ({
      type: 'enemySpawn',
      id: `scav-${s.id}-${k + 1}`,
      pos,
      yaw: 0,
      enemy: 'scav',
      patrol: `pt-${s.id}`,
      oneOf: `${map}-${s.id}`,
      radius: 1.5,
      ...(s.chance < 1 ? { chance: s.chance } : {}),
      ...(s.size || groups.has(s.id) ? { group: s.size ?? size } : {}),
    })),
  ]);

/** A single scav walking out and back along a line of stops, a short pause at each. */
export function roamer(id, line, chance) {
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
      chance,
    },
  ];
}
