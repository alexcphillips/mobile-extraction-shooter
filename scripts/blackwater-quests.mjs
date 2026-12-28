// Blackwater's quest markers (HB-5), built for scripts/gen-blackwater.mjs. Each is placed only for a
// quest that uses it (docs/reference/quest-plan.md): the spots a quest has you read, mark,
// charge or stock, and the places a quest item lies. Every one stands on floor the nav grid
// reaches, a step off the piece it belongs to, in the map's own coordinates. None is behind a
// key, so scripts/quest-climb.mjs has no shut room to check here.
// The ship's zone (blackwater-ship.mjs) serves the quest that's fought aboard; no quest needs
// another zone.

const marker = (id, x, y, z) => ({ type: 'questMarker', id: `blackwater-quest-${id}`, pos: [x, y, z] });

/** The quest markers, each on the floor it stands on. */
export function questMarkers() {
  return [
    // the Substation: the two transformers in the yard's bays, the new one still on its
    // low-loader, and the enclosure in the control house: four stops in four parts of it
    marker('charge-yard-north', 341.75, 8.39, 47.75),
    marker('charge-yard-south', 341.75, 8.39, 56.75),
    marker('charge-low-loader', 347.25, 8.05, 76.75),
    marker('charge-control-house', 380.75, 8.2, 37.75),
    // the cable landing station: the control room's console, and the power room's switchgear
    marker('cable-console', 38.75, 4, 300.75),
    marker('cable-switchgear', 44.25, 4, 305.25),
    // the coast guard station, upstairs in the hub: the radio room's desks and the watch room
    marker('radio-log-desk', 89.25, 19.94, 55.75),
    marker('radio-log-watch', 70.75, 19.94, 55.25),
    // its sick bay, in the house: by the medicine cabinet and by the exam beds
    marker('patient-list-cabinet', 133.75, 16.14, 55.75),
    marker('patient-list-bed', 137.25, 16.14, 56.25),
    // the wagon stalled in the middle of the rail tunnel
    marker('dead-wagon', 423.75, 3, 147.75),
    // the pilots' office: the duty room's bench, where the launch's kit is kept
    marker('trauma-kit', 328.25, 2.14, 302.75),
    // Customs' seizure room, and the tally counter in the transit shed's office
    marker('seizure-room', 328.75, 2, 408.75),
    marker('tally-books', 452.25, 2.12, 351.25),
    // the ship's command deck: the Captain's desk and the bridge's chart table
    marker('ship-log-desk', 592.25, 10.5, 384.25),
    marker('ship-log-bridge', 589.25, 10.5, 374.75),
  ];
}
