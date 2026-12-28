// Calder's quest zones and markers (QC-3), built for scripts/gen-calder.mjs. Each is placed
// only for a quest that uses it (docs/reference/quest-plan.md): the places a
// quest sends you to discover, and the spots it has you investigate or stash at.
// The rooms' outlines are the building scripts' own (calder-office, -hotel, -bank, -market).
import { RISE } from './calder-bank.mjs';
import { DECK } from './calder-garage.mjs';
import * as P from './calder-plan.mjs';

/** A zone over a rectangle [x0, z0, x1, z1]; not an extraction, so it's quest-only and unseen. */
const zone = (id, name, [x0, z0, x1, z1]) => ({
  id,
  name,
  points: [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ],
});

const place = (id) => P.PLACES.find((p) => p.id === id).r;

/**
 * The zones: the places quests send you into (their outlines; height doesn't matter, every
 * floor counts)
 * and the inner checkpoint, over its line and search lane (its nodes' extent, without the
 * wings of blocks that run off to the bank and the shut building), padded a little.
 */
export function questZones(checkpointNodes) {
  const line = checkpointNodes.filter((n) => n.pos && !String(n.id).includes('wing'));
  const xs = line.map((n) => n.pos[0]);
  const zs = line.map((n) => n.pos[2]);
  const pad = 2;
  const r = (v) => Math.round(v * 10) / 10;
  return [
    zone('hotel', 'Hotel', place('hotel')),
    zone('office', 'Office building', place('office')),
    zone('bank', 'Bank', place('bank')),
    zone('supermarket', 'Supermarket', place('supermarket')),
    zone('museum', 'City museum', place('museum')),
    zone('hunting', 'Hunting store', place('hunting')),
    zone('laundromat', 'Laundromat', place('laundromat')),
    zone('checkpoint', 'Inner checkpoint', [
      r(Math.min(...xs) - pad),
      r(Math.min(...zs) - pad),
      r(Math.max(...xs) + pad),
      r(Math.max(...zs) + pad),
    ]),
  ];
}

/** The quest markers, on the floors they stand on (`street`: the blocks' slab). */
export function questMarkers(street) {
  const marker = (id, x, y, z) => ({ type: 'questMarker', id, pos: [x, y, z] });
  return [
    // the Voltex server room (floor 3, behind its key): among the racks, out of reach
    // through the shut door (scripts/quest-climb.mjs checks it)
    marker('calder-quest-servers', 177.8, street + 2 * DECK, 201.3),
    // its door from the corridor
    marker('calder-quest-server-door', 171.8, street + 2 * DECK, 202),
    // the hotel ballroom's registration desks
    marker('calder-quest-registration', 168, street, 110.2),
    // the supermarket's aid depot: among the pallets off the trucks
    marker('calder-quest-aid-depot', 239.6, street, 98.6),
    // the bank's safe deposit room (the vault level, behind its key): well inside, likewise
    marker('calder-quest-deposit', 117.2, street - RISE, 156.3),
    // its door from the vault lobby
    marker('calder-quest-deposit-door', 117, street - RISE, 150.8),
    // the laundromat's decontamination showers
    marker('calder-quest-showers', 134, street, 39.8),
    // the museum's back store upstairs: by the metal shelving
    marker('calder-quest-dead-drop', 298, street + 4.3, 247.6),
    // the hotel's command room (upstairs, behind its key): by the operations table
    marker('calder-quest-command-list', 167.3, street + 3.6, 89.3),
  ];
}
