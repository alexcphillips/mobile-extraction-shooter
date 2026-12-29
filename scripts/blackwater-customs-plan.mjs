// The next port map's Customs (HB-2): the customs house and the seizure building, two floors,
// apart on the diagonal and joined by an enclosed bridge at the upper floor, as data in map meters (x east, z
// south, north up on the sheet), every piece of furniture at its prefab's size, drawn as a sheet
// for the user's review before anything is built. Each room's numbers (area, narrowest, ways in,
// walkable floor) are measured the way the Dorms plan measures its rooms (blackwater-dorms-plan.mjs),
// and held to the room rule: no room smaller than the Dorms' smallest bedroom.
//
//   node scripts/blackwater-customs-plan.mjs [out.png]   (default node_modules/.cache/blackwater-customs-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { measure } from './blackwater-dorms-plan.mjs';

export const HOUSE = [262, 388, 298, 412];
export const SHED = [312, 390.8, 338, 417.8];
export const BRIDGE = [298, 401, 312, 404]; // upper floor only, over the yard between the buildings
export const SHED_UPPER = [312, 390.8, 338, 412.8]; // the seizure building's upper floor: the lobby below has a flat roof
export const FLOOR = 4.2; // the upper floor's height, both buildings, so the bridge runs level
/** The two key rooms' keys (content/items): for the doors in blackwater-customs.mjs. */
export const STRONGROOM_KEY = 'blackwater-strongroom-key';
export const ANTIQUITIES_KEY = 'blackwater-antiquities-key';

// stairwells are walled all round, a door at the stair's foot and one at its head
// a piece: [label, x0, z0, x1, z1, tall]; tall is eye-height cover; a name in brackets is solid but unlabeled
const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
// a door: [x, z, width, the axis its wall runs along, style]; style: door, open, outside, hatch; gone: no wall there at all, floor to ceiling
// (vault over the counter), locked, gate (a barred or mesh gate)
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
const H = (why, rect, extra = {}) => ({ name: '', why, loot: '', rect, kind: 'hall', things: [], ...extra });

// Two buildings apart, offset on the diagonal, joined by an enclosed glazed bridge at the upper
// floor over the yard between them (Port's Customs shape). The customs house (west): one
// open hall below, a gallery round an atrium above; the NW stair and a U stair at the
// Long Room's east end, by the bridge. The seizure building (east): a lobby along its south face, its
// wide stair at the east end, the rooms behind it (offices, the seizure room, the
// evidence store), no windows on its east wall.
// rooms: { name, why, loot (blend ids), rect, kind, walls: edges drawn as glass/bars/mesh, things, bulletproof (panes in its west or east wall), minus (the rooms cut out of it), stair (measured), stairs (drawn), ramps (a collapsed floor, measured as a stair) }
// kinds: room (held to the rule), restroom (size only), hall, void, bridge, roof (walkable, unmeasured)
export const FLOORS = [
  {
    name: 'Ground floor',
    doors: [
      // house
      D(274, 388, 3, 'x', 'outside'), // the front doors, off the forecourt, onto the screening bay
      D(290.5, 388, 1, 'x', 'outside'), // staff door, down the passage by the U stair
      D(296.7, 393, 2.2, 'x', 'open'), // the stairwell's foot, open to the hall (no door in front of a stair)
      D(262, 409.5, 1, 'z', 'outside'), // west door, at the southwest corner, across from the plant block's west opening
      D(298, 398, 1.2, 'z', 'outside'), // east door, onto the yard between the buildings
      D(286, 412, 1.2, 'x', 'outside'), // south door, into the hall west of inspection
      // the rooms round the hall have no doors: a wide opening framed by the front wall's two ends
      D(266.6, 392, 3.6, 'x', 'open'), // waiting room
      D(282.5, 395, 4.6, 'x', 'open'), // declarations
      D(290, 393, 2.6, 'x', 'open'), // duty office
      D(276, 404, 5, 'x', 'open'), D(269, 408, 5, 'z', 'open'), // the plant block: a wide opening centered on its north and west walls, bulletproof glass the same size on the east
      D(293.4, 401.5, 3, 'x', 'open'), // inspection, off the hall
      D(289, 409.6, 1.6, 'z', 'open'), // inspection's side opening, by the south door
      // seizure building
      D(322, 417.8, 1.6, 'x', 'outside'), // the front doors, into the lobby from the yard
      D(312, 415.3, 1.2, 'z', 'outside'), // the lobby's west door, onto the yard between the buildings
      D(326.2, 390.8, 1.2, 'x', 'outside'), // the north door, off the road, down the evidence store's hall
      D(338, 400.6, 1.6, 'z', 'outside'), // the east door, at the cross hall's end
      D(312, 400.6, 1.6, 'z', 'outside'), // the west door, at the cross hall's other end
      D(325, 401.8, 0.9, 'x'), D(330.3, 401.8, 0.9, 'x'), D(335.5, 401.8, 0.9, 'x'), // the offices along the cross hall
      D(317.6, 412.8, 1, 'x'), // the vehicle search bay, off the lobby
      D(312, 407.6, 3.6, 'z', 'outside'), // its roller door, onto the yard, stuck part open
      D(320, 404.4, 1.2, 'z'), // its door to the middle hallway
      D(327.5, 412.8, 1.2, 'x'), // the seizure room's main door, off the lobby (unlocked)
      D(322.4, 408.4, 1, 'z'), // the seizure room's west door, off the hallway
      D(321.2, 412.8, 2.4, 'x', 'open'), // the hallway, open to the lobby
      D(335.5, 412.8, 5, 'x', 'open'), // the stair's foot, open to the lobby
      D(325, 395.1, 8.6, 'z', 'gone'), D(321.5, 399.4, 7, 'x', 'gone'), // the bonded store, open to the north hall and the cross hall (the user's call)
      D(318, 395.1, 1.2, 'z', 'locked'), // the antiquities room, only through the bonded store
      D(327.4, 394.8, 1, 'z'), // the evidence store, off the north hall
    ],
    rooms: [
      // one open floor: the hall, and rooms round it walled on three sides with a wide framed opening
      // and no doors. Rooms come first and the hall is what is left (the user's call: rooms you can
      // tell apart, never loose walls)
      {
        name: 'Long Room', why: 'the public hall, double height in the middle, every room open onto it', loot: 'seized goods cases (loose)',
        rect: [262, 388, 298, 412], kind: 'room', label: [277, 398.6], stair: [262.4, 394, 264.8, 401, 'south'],
        minus: [[293, 388, 298, 393], [262, 388, 270, 392], [278, 388, 287, 395], [287, 388, 293, 393], [269, 404, 283, 412], [289, 401.5, 298, 412]],
        things: [T('arch', 272.3, 389.6, 273.5, 390.3, true), T('arch', 274.5, 389.6, 275.7, 390.3, true), T('seized goods case', 288.2, 401.8, 288.88, 403.8),
          // columns under the upper floor's corners: the atrium's west two, the archive's, the closed block's, the security post's. Each stands in from the floor's edge so its head is whole under it
          ...[[266.75, 394.15], [266.75, 402.25], [280.25, 398.15], [288.25, 398.15], [292, 398.4]].map(([x, z]) => T('(column)', x - 0.25, z - 0.25, x + 0.25, z + 0.25, true))],
      },
      {
        name: 'Waiting room', why: 'benches round the walls, by the front doors', loot: '', rect: [262, 388, 270, 392], kind: 'room', label: [266.4, 389.9],
        things: [T('bench', 262.1, 388.8, 262.8, 391.2), T('bench', 264.2, 388.1, 267, 388.8), T('vending', 269.1, 388.1, 269.9, 389.1, true)],
      },
      {
        name: 'Declarations', why: 'where forms are filled and stamped: a row of desks', loot: 'office-pc', rect: [278, 388, 287, 395], kind: 'room', label: [282.5, 392.2],
        things: [T('desk', 279.2, 389.6, 280.8, 390.5), T('desk', 281.7, 389.6, 283.3, 390.5), T('desk', 284.2, 389.6, 285.8, 390.5), T('forms shelf', 278.05, 392, 278.5, 394, true),
          T('queue rope', 280, 391.75, 281.9, 391.81), T('queue rope', 283.1, 391.75, 285, 391.81), T('notices', 278.05, 389.6, 278.15, 391.1), T('poster', 286.85, 390.4, 286.95, 391.6), T('plant', 286.1, 393.9, 286.7, 394.5)],
      },
      {
        name: 'Duty office', why: 'inside the staff door: desk, key board', loot: 'office-desk', rect: [287, 388, 293, 393], kind: 'room', label: [289.8, 391.3],
        things: [T('desk', 287.8, 389.3, 288.7, 390.9), T('lockers', 292.45, 388.8, 292.95, 391, true)],
      },
      {
        // part of the hall, not a room of its own (the user's call): walls framing a wide opening on each side
        name: '', why: 'part of the Long Room, open north and west, bulletproof glass the same size in its east wall; the building\'s standby power and its one server: plant that reads as plant, never door-fronted cabinets', loot: 'server', rect: [269, 404, 283, 412], kind: 'room', label: [276, 405.4], bulletproof: [[283, 405.5, 283, 410.5]],
        things: [T('bunker-generator', 274.15, 407.2, 277.85, 408.9, true), T('battery-rack', 271.6, 411.15, 274, 411.95, true), T('battery-rack', 274.8, 411.15, 277.2, 411.95, true), T('battery-rack', 278, 411.15, 280.4, 411.95, true), T('cable-drum', 269.2, 404.2, 270.3, 405.7, true), T('server', 281.25, 411.2, 281.9, 411.9, true)],
      },
      {
        name: 'Inspection', why: 'goods brought in by the south and yard doors, opened on the tables', loot: 'smuggler-bag', rect: [289, 401.5, 298, 412], kind: 'room', label: [293.5, 404.4],
        things: [T('x-ray', 296.4, 402.2, 297.9, 404.2, true), T('exam table', 290.8, 406.6, 293.2, 407.8), T('exam table', 294.4, 406.6, 296.8, 407.8), T('crates', 295.7, 410.7, 297.9, 411.9, true), T('evidence shelves', 290.5, 411.45, 294.5, 411.95, true)],
      },
      { name: 'Stairwell', why: '', loot: '', rect: [293, 388, 298, 393], kind: 'stairwell', things: [], stairs: [[293.2, 388.2, 297.8, 392.8, 'U north']] },
      // the yard's north end is closed off from the road by a solid impound fence (sheeted, above eye
      // height) with a sliding gate slid back to leave a van's width, and a short return to the seizure building's
      // corner: together with that building they keep the jammed bridge's line off the house and the yard
      H('the yard between the buildings: a run between cover (grounds pass)', [298, 380, 312, 412], {
        kind: 'yard',
        things: [
          T('impound fence', 298, 387.9, 301.5, 388.1, true), T('impound gate, slid back', 298.05, 387.55, 301.6, 387.75, true),
          T('impound fence', 305, 387.9, 312, 388.1, true), T('fence return', 311.9, 388, 312.1, 390.8, true),
        ],
      }),
      {
        name: 'Lobby', why: 'along the south face: reception, waiting benches; the stair and the hallway open off it', loot: 'seized goods cases (loose)',
        rect: [312, 412.8, 338, 417.8], kind: 'room', label: [317, 414.4],
        things: [
          T('reception desk', 319.95, 414.6, 324.05, 415.7),
          T('bench', 313.5, 417, 315.8, 417.7), T('bench', 329.5, 417, 331.8, 417.7),
          T('seized goods case', 312.3, 413.2, 313.5, 413.8), T('water cooler', 329.4, 413.1, 329.8, 413.5),
        ],
      },
      {
        name: 'Bonded store', why: 'racks of goods held in bond along the north wall, pallets waiting to be logged stacked by the west one, the floor clear to the halls; the antiquities room\'s locked door', loot: 'bonded-store',
        rect: [318, 390.8, 325, 399.4], kind: 'room',
        things: [
          T('rack', 318.6, 391, 321.5, 392.1, true), T('rack', 321.9, 391, 324.8, 392.1, true),
          T('pallet', 318.2, 396.2, 319.4, 398.8), T('crate', 319.75, 396.65, 320.85, 398.35),
        ],
      },
      {
        name: 'Antiquities', why: 'locked, through the bonded store only, no windows: seized paintings racked, statues and relics in cases and crates', loot: 'museum-case (cases); museum-crate (crates); a piece or two loose',
        rect: [312, 390.8, 318, 399.4], kind: 'room', key: true, walls: { n: 'no window', w: 'no window' },
        things: [
          T('painting racks', 312.5, 391, 317.5, 391.6, true),
          T('display case', 313, 394, 314.2, 396.2), T('statue plinth', 312.2, 392.3, 313, 393.1),
          T('relic crate', 313, 397.6, 314.6, 398.8), T('relic crate', 315.6, 397.8, 317, 398.9),
        ],
      },
      {
        name: 'Evidence store', why: 'rows of sealed evidence, the cataloging table; scanner control\'s floor has come down into it', loot: 'records-cabinet, smuggler-bag',
        rect: [327.4, 390.8, 338, 399.4], kind: 'room',
        things: [
          ...[329.5, 332.5].map((x) => T('evidence shelves', x, 391.8, x + 1, 394.2, true)),
          T('cataloging table', 335.6, 391.8, 336.8, 393.6), T('rubble', 336, 397, 337.4, 398.4),
        ],
        // the collapsed slab from scanner control comes down here: its high end at the west, its foot at the east
        ramps: [[327.8, 396.05, 335.2, 398.45, 'collapsed floor, up west']],
      },
      H('hall to the north door', [325, 390.8, 327.4, 399.4]),
      H('cross hall to the east door', [312, 399.4, 338, 401.8]),
      {
        name: 'Vehicle search bay', why: 'a van driven in from the yard, its panels off and cargo half out; a roller door stuck part open', loot: 'contraband-freight (cargo); tool-chest',
        rect: [312, 401.8, 320, 412.8], kind: 'room', label: [316, 403.6],
        things: [
          T('van, half stripped', 313.4, 406.6, 318.4, 408.7, true), T('cargo pallet', 314.2, 409.9, 315.6, 411.1),
          T('workbench', 312.6, 402, 314.8, 402.7), T('tool chest', 315.1, 402, 316, 402.6), T('van panels', 319.45, 409.4, 319.95, 411.6),
        ],
      },
      {
        name: 'Seizure room', why: 'unlocked, two doors (lobby and hallway): shelves of tagged seizures, the latest haul on a table', loot: 'confiscated-bag, contraband-freight; one seized-goods crate',
        rect: [322.4, 406.4, 333, 412.8], kind: 'room',
        things: [
          T('shelving', 323, 406.5, 326.1, 407, true), T('shelving', 327, 406.5, 330.1, 407, true), T('shelving', 332.45, 407.3, 332.95, 410.4, true),
          T('crate', 323, 411.55, 324.7, 412.65), T('pallet', 329.5, 410.1, 331.5, 412.1),
          T('haul table', 326, 409.1, 327.8, 409.8),
        ],
      },
      H('hallway', [320, 401.8, 322.4, 412.8]),
      { name: 'Stair', why: '', loot: '', rect: [333, 406.4, 338, 412.8], kind: 'stairwell', things: [], stairs: [[333, 406.4, 338, 412.8, 'north']] },
      {
        name: 'Case officer', why: 'desk, the case files', loot: 'office-desk',
        rect: [322.4, 401.8, 327.7, 406.4], kind: 'room',
        things: [T('desk', 323.2, 404.6, 324.8, 405.5), T('filing', 327.02, 405.6, 327.52, 406.2)],
      },
      {
        name: 'Seizure clerk', why: 'desk, the seizure log', loot: 'records-cabinet',
        rect: [327.7, 401.8, 333, 406.4], kind: 'room',
        things: [T('desk', 330.8, 404.6, 332.4, 405.5), T('cabinet', 328.2, 405.75, 329.5, 406.35)],
      },
      {
        name: 'Restroom', why: 'one all-gender room under the landing: a toilet, a basin, a baby-change shelf', loot: '',
        rect: [333, 401.8, 338, 406.4], kind: 'restroom',
        things: [T('toilet', 337.2, 405.2, 337.95, 406.2), T('basin', 337.4, 402.6, 337.95, 403.4), T('baby-change shelf', 333.05, 404.6, 333.6, 405.8)],
      },
    ],
  },
  {
    name: `Upper floor (+${FLOOR} m)`,
    doors: [
      D(264.5, 392, 0.9, 'x'), D(275, 392, 0.9, 'x'), // the store and the radio room, off the galleries
      D(281.4, 394.4, 0.9, 'x'), // the archive, off the north gallery
      D(285.2, 390.4, 1, 'x'), // the case room, off the hall along the north face
      D(267, 391.2, 0.9, 'z'), // the maintenance store through to the radio room
      D(294.3, 393, 2.2, 'x', 'open'), // the stairwell's head, open into the security post (no door in front of a stair)
      D(292, 394.3, 1.6, 'z', 'open'), D(293.1, 398.4, 1.6, 'x', 'open'), // the security post, open to the gallery on two sides
      D(265, 405, 0.9, 'x'), D(272, 408.5, 0.9, 'z'), // seized cash, off the gallery and through the drug lab
      D(282, 409.5, 1.1, 'z'), // the cold store, off the lab's back corner
      D(272, 403.5, 3, 'z', 'gone'), D(288, 403.5, 3, 'z', 'gone'), // the drug lab, open at both ends to the galleries: the way round the atrium's south side (the user's call)
      D(291, 405, 1, 'x'), // the director's office, off the east gallery, near the bridge and the U stair's head
      D(294, 410.5, 0.9, 'z', 'locked'), // the director's strongroom, only through the director's office
      D(298, 402.5, 1.6, 'z', 'open'), D(312, 402.5, 1.6, 'z', 'open'), // the bridge, into the house's east gallery and the west hall
      D(313.2, 412.8, 1.2, 'x', 'window'), // the west hall's end: a window over the lobby's roof
      D(335.5, 406.4, 5, 'x', 'open'), // the stair's head, open to the cross hall
      D(323.8, 399, 1, 'z'), D(319, 404, 1, 'x'), // the conference room, off the middle hallway and the cross hall
      D(314.4, 400.6, 4.4, 'z', 'open'), // its west wall, collapsed onto the hall where the bridge lands
      D(316, 397.2, 0.9, 'x'), // the file room, only through the conference room (unlocked)
      D(331.1, 393.2, 7.4, 'x', 'open'), D(335.6, 395.7, 3.4, 'z', 'open'), // scanner control's collapsed north and east walls
      D(330.9, 404, 9.4, 'x', 'gone'), D(335.6, 401.3, 5.4, 'z', 'gone'), // scan review, open to the cross hall and the east hall (the user's call)
      D(316, 406.4, 1, 'x'), // intelligence, off the cross hall
      D(326, 406.4, 1, 'x'), // the analysts, off the cross hall
    ],
    rooms: [
      H('gallery', [262, 392, 267, 402], { stairs: [[262.4, 394, 264.8, 401, 'south']] }),
      // the gallery snakes round the case room: up past the radio room, along the north face, down to the east gallery
      H('north gallery', [267, 392, 283, 394.4]),
      H('', [278, 388, 283, 392]),
      H('hall along the north face, windows on the road', [283, 388, 293, 390.4]),
      H('', [288, 390.4, 293, 393]),
      H('gallery', [262, 402, 272, 405]),
      H('gallery: the bridge comes in', [288, 393, 298, 405]),
      {
        name: 'Security post', why: 'the U stair comes up into it; wide windows over a waist-high sill onto the bridge door and the gallery: the guards watched the crossing', loot: 'office-pc',
        rect: [292, 393, 298, 398.4], kind: 'room', label: [295.6, 394.6],
        windows: [[292, 395.6, 292, 398], [294.3, 398.4, 297.6, 398.4]], // two wide windows over a waist-high sill: onto the gallery, onto the bridge door
        things: [
          T('security desk', 294.5, 397.4, 297, 398.3), T('monitor wall', 297.8, 394, 297.95, 396.4, true),
          T('bench', 296, 393.1, 297.9, 393.6),
        ],
      },
      { name: 'Stairwell', why: '', loot: '', rect: [293, 388, 298, 393], kind: 'stairwell', things: [], stairs: [[293.2, 388.2, 297.8, 392.8, 'U north']] },
      // the atrium over the Long Room: walled round, three wide windows down into it, each where it
      // earns its place: over the counter from the north gallery, from the south gallery's doors,
      // and from the east gallery where the bridge and the U stair come in; the west side blank
      { name: '', why: 'open to the Long Room', loot: '', rect: [267, 394.4, 288, 402], kind: 'void', things: [], label: [274, 398.6],
        walls: { n: 'wall', w: 'wall', s: 'wall', e: 'wall' }, windows: [[272, 394.4, 278, 394.4], [276, 402, 282, 402], [288, 398.8, 288, 401.6]] },
      // a closed block in the atrium's northeast corner, under the case room: the open part is an L
      { name: '', why: 'closed, no way in', loot: '', rect: [285, 394.4, 288, 398.4], kind: 'solid', things: [] },
      {
        name: 'Archive', why: 'off the north gallery, against the atrium: file shelving and a server; no cabinet, since it has no desk', loot: 'documents; server',
        rect: [280, 394.4, 285, 398.4], kind: 'room',
        things: [
          T('shelving', 280.05, 395.6, 280.55, 398.35, true), T('shelving', 281.2, 397.85, 284.4, 398.35, true),
          T('server', 284.25, 395.05, 284.9, 395.75, true),
        ],
      },
      {
        name: 'Seized cash', why: 'counting tables, strapped cash on pallets and shelves', loot: 'cash, the `seized-cash` blend',
        rect: [262, 405, 272, 412], kind: 'room',
        things: [
          T('counting table', 264, 407.5, 265.9, 408.4), T('counting table', 267.5, 407.5, 269.4, 408.4),
          T('cash pallet', 264, 410.5, 265.2, 411.5), T('cash pallet', 266, 410.5, 267.2, 411.5),
          T('cash shelf', 271.45, 409.5, 271.95, 410.7, true), T('bag cage', 269.5, 411.1, 270.4, 411.9, true),
        ],
      },
      {
        name: 'Drug lab', why: 'the testing lab for seized narcotics: bench rows, fume hoods, the cold store in its corner; a wide window into the atrium; the way round the atrium\'s south side', loot: 'lab-kit',
        rect: [272, 402, 288, 412], kind: 'room', label: [280, 403.6], minus: [[282, 407, 288, 412]],
        things: [
          T('lab bench', 274, 406.4, 279, 407.3), T('lab bench', 274, 409, 279, 409.9), T('lab bench', 282.8, 406.05, 287.7, 406.9),
          T('fume hood', 274, 411.2, 275.6, 411.95, true), T('fume hood', 276.2, 411.2, 277.8, 411.95, true),
          T('chemical shelving', 278.4, 411.45, 281.4, 411.95, true),
        ],
      },
      {
        name: 'Cold store', why: 'the walk-in refrigerated store for drug samples: insulated panel walls, a heavy steel door (unlocked), wire shelves; only through the lab', loot: 'pharmacy',
        rect: [282, 407, 288, 412], kind: 'room', label: [285, 409.2], walls: { s: 'no window' },
        things: [T('wire shelves', 283.4, 407.05, 287.4, 407.65, true), T('wire shelves', 283.4, 411.35, 287.4, 411.95, true)],
      },
      // three long, shallow rooms along the north face, windows on the road, each off the north gallery
      {
        name: 'Maintenance store', why: 'shelving of spares, a tool chest and the workbench; through to the radio room', loot: 'tool-chest, toolbox',
        rect: [262, 388, 267, 392], kind: 'room',
        things: [
          T('shelving', 262.6, 388.1, 265.7, 388.6, true),
          T('tool chest', 262.1, 390.6, 262.8, 391.6), T('workbench', 266, 388.1, 266.9, 390.5),
        ],
      },
      {
        name: 'Radio room', why: 'the radio desk along the windows, equipment racks', loot: 'tech-desk',
        rect: [267, 388, 278, 392], kind: 'room',
        things: [T('equipment rack', 267.1, 388.2, 267.7, 389.2, true), T('equipment rack', 267.1, 389.3, 267.7, 390.3, true), T('radio desk', 272.3, 388.3, 276.3, 389.1), T('equipment rack', 277.3, 388.4, 277.9, 389.4, true), T('equipment rack', 277.3, 389.5, 277.9, 390.5, true)],
      },
      {
        name: 'Case room', why: 'against the atrium\'s wall, the hall round it: a case board, a desk', loot: 'office-desk, secrets-desk',
        rect: [283, 390.4, 288, 394.4], kind: 'room', label: [285.5, 391.5],
        things: [T('case board', 283, 391.2, 283.1, 393.6), T('desk', 284.8, 393.3, 286.6, 394.2)],
      },
      {
        name: 'Director', why: 'the corner office, no windows: the desk with a small safe on it; the strongroom door behind it', loot: 'executive-desk; desk-safe',
        rect: [288, 405, 294, 412], kind: 'room', walls: { s: 'no window' },
        things: [
          T('desk', 289.3, 409.1, 292.5, 410.4), T('bookcase', 288.1, 405.9, 288.6, 409, true),
        ],
      },
      {
        name: 'Strongroom', why: 'locked, through the director\'s office only: the vault by the door; behind a barred grille, its gate slid open, the evidence server, the light table where valuables are examined, high-value loot loose on the shelves', loot: 'office-safe (vault); server-highend; high-value (loose, several)',
        rect: [294, 405, 298, 412], kind: 'room', key: true, walls: { s: 'no window', e: 'no window' },
        things: [
          T('vault', 296.4, 410.3, 297.9, 411.9, true), T('server', 294.6, 405.2, 295.3, 406, true),
          T('shelving', 297.4, 405.3, 297.9, 408.4, true), T('light table', 294.15, 406.05, 295, 408.05),
          T('grille', 295.9, 408.6, 297.9, 408.75, true),
        ],
      },
      { name: 'Bridge', why: 'enclosed, glazed both sides; cover staggered', loot: '', rect: BRIDGE, kind: 'bridge', walls: { n: 'glass', s: 'glass' },
        things: [T('crates', 300, 401.1, 301.7, 402.2), T('crates', 304, 402.8, 305.2, 403.8), T('barricade', 308.5, 401.1, 310.1, 402)] },
      {
        name: 'Lobby roof', why: 'flat, walkable, a parapet round it; out through intelligence\'s and the analysts\' windows (players only)', loot: '',
        rect: [312, 412.8, 338, 417.8], kind: 'roof', things: [],
      },
      // a hall round the west, north and east edges; the two large rooms in the middle of the north
      // half with a hallway between them, down to a cross hall that meets both edge halls: one loop
      H('hall, windows on the yard', [312, 390.8, 314.4, 412.8]),
      H('hall, windows on the road', [314.4, 390.8, 338, 393.2]),
      H('hall, blank east wall', [335.6, 393.2, 338, 404]),
      H('hallway', [323.8, 393.2, 326.2, 404]),
      H('cross hall: the stair arrives', [314.4, 404, 338, 406.4]),
      {
        name: 'Conference room', why: 'the long table, the screen; its west wall fallen in, open to the hall where the bridge lands; the file room behind it', loot: '',
        rect: [314.4, 397.2, 323.8, 404], kind: 'room', label: [319.6, 398.5],
        things: [
          T('conference table', 316.8, 400, 322.4, 401.2), T('screen', 323.7, 400.6, 323.8, 403.4),
          T('wall stub', 314.4, 397.2, 314.65, 398.4, true), T('wall stub', 314.4, 402.8, 314.65, 404, true), T('rubble', 314.9, 401.6, 316.2, 402.6),
        ],
      },
      {
        name: 'File room', why: 'the case files, shelved: unlocked, reached only through the conference room', loot: 'secrets-cabinet',
        rect: [314.4, 393.2, 323.8, 397.2], kind: 'room', label: [320, 394.5],
        things: [
          T('file shelves', 315.6, 393.25, 321, 393.75, true), T('file shelves', 318, 395.1, 321.8, 395.6, true),
          T('filing', 323.15, 394, 323.75, 394.5),
        ],
      },
      {
        name: 'Scanner control', why: 'wrecked: north and east walls down, the floor collapsed into the evidence store', loot: 'office-pc',
        rect: [326.2, 393.2, 335.6, 398.6], kind: 'room',
        things: [
          T('wall stub', 326.2, 393.2, 327.4, 393.45, true), T('wall stub', 334.8, 393.2, 335.6, 393.45, true),
          T('wall stub', 335.35, 393.2, 335.6, 394, true), T('wall stub', 335.35, 397.4, 335.6, 398.6, true),
          T('console', 327.5, 393.7, 330.1, 394.6),
          T('rubble', 333.8, 393.7, 335.1, 394.6),
        ],
        ramps: [[327.8, 396.05, 335.2, 398.45, 'collapsed floor, down east']],
      },
      {
        name: 'Scan review', why: 'desks where the scans are read, the light table', loot: 'office-desk',
        rect: [326.2, 398.6, 335.6, 404], kind: 'room',
        things: [
          T('desk', 328, 400.2, 329.6, 401.1), T('desk', 331.5, 400.2, 333.1, 401.1),
          T('light table', 332.6, 402.6, 334.6, 403.4),
        ],
      },
      {
        name: 'Intelligence', why: 'the ops table, a case board, desks; two windows you climb out of onto the lobby roof', loot: 'secrets-desk',
        rect: [314.4, 406.4, 323.8, 412.8], kind: 'room', label: [317.6, 407.8],
        windows: [[315.2, 412.8, 317.2, 412.8], [320.8, 412.8, 322.8, 412.8]], // low sills: climbed through onto the roof (players only: the AI doesn't vault)
        things: [
          T('case board', 314.4, 407.8, 314.5, 410.8), T('ops table', 315.8, 409.2, 318.9, 410.4),
          T('desk block', 320.2, 409.2, 323, 410.8), T('server', 318.65, 412, 319.35, 412.75, true),
        ],
      },
      {
        name: 'Analysts', why: 'over the seizure room: the case files shelved along the blank wall, the berth board, and the chart table, plotter and plan chest they followed the ships with; the last desk left in use; two windows you climb out of onto the lobby roof', loot: 'office-desk, secrets-cabinet',
        rect: [323.8, 406.4, 333, 412.8], kind: 'room',
        windows: [[324.6, 412.8, 326.6, 412.8], [329.6, 412.8, 331.6, 412.8]], // low sills onto the roof, like intelligence's
        things: [T('file shelves', 323.85, 407.3, 324.35, 412.25, true), T('desk', 329.5, 409.3, 331.1, 410.2),
          T('map table', 326.2, 409.1, 328.6, 410.3), T('plotter', 328.2, 406.55, 329.9, 407.25), T('plan chest', 330.3, 406.55, 331.6, 407.9), T('berth board', 332.85, 408.1, 332.95, 411.1)],
      },
      { name: 'Stair', why: '', loot: '', rect: [333, 406.4, 338, 412.8], kind: 'stairwell', things: [], stairs: [[333, 406.4, 338, 412.8, 'north']] },
    ],
  },
];

/** The room rule (the user's call: the Dorms' rooms are the smallest any room may be). */
export const RULE = { narrowest: 4, area: 19, walkable: 55 };

/** A room's doors from its floor's list: those on its walls, each seeded half a meter inside. */
function roomDoors(room, doors) {
  const [x0, z0, x1, z1] = room.rect;
  const out = [];
  for (const d of doors) {
    if (d.style === 'window') continue; // a window is no way in
    const onX = d.axis === 'x' && (Math.abs(d.z - z0) < 1e-6 || Math.abs(d.z - z1) < 1e-6) && d.x > x0 && d.x < x1;
    const onZ = d.axis === 'z' && (Math.abs(d.x - x0) < 1e-6 || Math.abs(d.x - x1) < 1e-6) && d.z > z0 && d.z < z1;
    if (!onX && !onZ) continue;
    const n = Math.max(1, Math.floor(d.w / 0.5));
    const seeds = Array.from({ length: n }, (_, k) => {
      const t = d.w > 1.2 ? -d.w / 2 + 0.3 + (k * (d.w - 0.6)) / Math.max(1, n - 1) : 0;
      return onX ? [d.x + t, Math.abs(d.z - z0) < 1e-6 ? z0 + 0.5 : z1 - 0.5] : [Math.abs(d.x - x0) < 1e-6 ? x0 + 0.5 : x1 - 0.5, d.z + t];
    });
    out.push({ ...d, inward: seeds[0], seeds });
  }
  return out;
}

/** Every room's numbers and whether it keeps the rule. */
export function rooms(floor) {
  return floor.rooms.map((r) => {
    const doors = roomDoors(r, floor.doors);
    const m = ['room', 'restroom'].includes(r.kind) ? measure({ rect: r.rect, things: [...r.things, ...(r.minus ?? []).map((rect) => ({ rect }))], stair: r.stair ?? r.ramps?.[0], doors }) : null;
    const breaks = [];
    if (m && r.minus) {
      // the rooms cut out of it are not its floor: walkable is a share of what is left
      const bare = measure({ rect: r.rect, things: r.minus.map((rect) => ({ rect })), stair: r.stair, doors });
      m.area = Math.round(m.area - r.minus.reduce((n, [a, c, d, e]) => n + (d - a) * (e - c), 0));
      m.walkable = Math.round((100 * m.walkable) / bare.walkable);
    }
    if (m) {
      if (m.narrowest < RULE.narrowest) breaks.push(`narrow ${m.narrowest}`);
      if (m.area < RULE.area) breaks.push(`small ${m.area}`);
      if (r.kind === 'room' && m.walkable < RULE.walkable) breaks.push(`walkable ${m.walkable}%`);
      if (!doors.length) breaks.push('no way in');
    }
    return { ...r, doors, m, breaks };
  });
}

// ---- the sheet ----
const FILL = { solid: '#9a9a96', stairwell: '#ffffff', yard: '#f7f7f4', room: '#e3d6b4', restroom: '#c9d3b2', hall: '#f4f2ec', void: '#8d939a', bridge: '#dfe7ee', roof: '#d6d3cb', key: '#d9b1a6', public: '#eceae2' };
const DOOR = { gone: '#f4f2ec', door: '#e8842c', open: '#f4f2ec', outside: '#c0392b', hatch: '#b07cc6', locked: '#7a2e2e', gate: '#555', window: '#3d8fd1' };
const EDGE = { glass: '#3d8fd1', bars: '#555', mesh: '#777', counter: '#b07cc6', 'no window north of the bridge': '#c0392b', 'no window': '#c0392b' };
const S = 18;
const VIEW = [260, 376, 342, 420];

function floorPanel(floor, ox, oy) {
  const px = (x) => ox + (x - VIEW[0]) * S, py = (z) => oy + (z - VIEW[1]) * S;
  const R = ([x0, z0, x1, z1], a) => `<rect x="${px(x0)}" y="${py(z0)}" width="${(x1 - x0) * S}" height="${(z1 - z0) * S}" ${a}/>`;
  const Tx = (x, y, s, size, a = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${a}>${s}</text>`;
  let s = `<text x="${ox}" y="${oy - 16}" font-size="20" font-weight="700">${floor.name}</text>`;
  const list = rooms(floor);
  const notes = [];
  // the lane and the road edges for bearings
  
  s += Tx(px(280), py(386.6), 'forecourt, the west-quay road beyond (north)', 12, 'fill="#777"');
  s += `<text x="${px(340)}" y="${py(396)}" font-size="12" fill="#777" text-anchor="middle" transform="rotate(90 ${px(340)} ${py(396)})">east wall: no windows, one door; the dock road and the jammed bridge beyond</text>`;
  // halls are one open floor: filled first with no line between them, so only rooms' walls show
  for (const r of list) if (r.kind === 'hall') s += R(r.rect, `fill="${FILL.hall}"`);
  for (const r of list) {
    const fill = r.key ? FILL.key : r.name === 'Long Room' || (r.kind === 'room' && !r.name) ? FILL.public : FILL[r.kind];
    if (r.kind !== 'hall') s += R(r.rect, `fill="${fill}" stroke="#2b2d31" stroke-width="${r.kind === 'void' ? 1 : r.kind === 'yard' ? 0 : r.kind === 'roof' ? 2 : 3}"${r.kind === 'roof' ? ' stroke-dasharray="5 3"' : ''}`);
    const [x0, z0, x1, z1] = r.rect;
    for (const [edge, what] of Object.entries(r.walls ?? {})) {
      const seg = { n: [x0, z0, x1, z0], s: [x0, z1, x1, z1], w: [x0, z0, x0, z1], e: [x1, z0, x1, z1] }[edge];
      if (what === 'wall') {
        s += `<line x1="${px(seg[0])}" y1="${py(seg[1])}" x2="${px(seg[2])}" y2="${py(seg[3])}" stroke="#2b2d31" stroke-width="5"/>`;
        continue;
      }
      const dash = what === 'glass' ? '' : 'stroke-dasharray="6 4"';
      s += `<line x1="${px(seg[0])}" y1="${py(seg[1])}" x2="${px(seg[2])}" y2="${py(seg[3])}" stroke="${EDGE[what]}" stroke-width="5" ${dash}/>`;
    }
    for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#8a8f96' : '#b9bec4'}" stroke="#555" stroke-width="1"`);
    for (const [a, c, d, e, what] of r.ramps ?? []) {
      s += R([a, c, d, e], 'fill="#b9a58a" stroke="#6b5a45" stroke-width="2"');
      for (let q = a + 0.5; q < d; q += 0.5) s += `<line x1="${px(q)}" y1="${py(c)}" x2="${px(q)}" y2="${py(e)}" stroke="#6b5a45" stroke-width="1" opacity="0.6"/>`;
      s += Tx(px((a + d) / 2), py((c + e) / 2) + 4, what, 9.5, 'fill="#3b2f22" font-weight="700"');
    }
    for (const st of [...(r.stair ? [r.stair] : []), ...(r.stairs ?? [])]) {
      const [a, c, d, e, up] = st;
      s += R([a, c, d, e], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
      if (up.startsWith('U ')) {
        // a U stair: two flights side by side, the half landing at the far end
        const far = up.slice(2), L = 1.4, alongX = far === 'east' || far === 'west';
        const land = { east: [d - L, c, d, e], west: [a, c, a + L, e], north: [a, c, d, c + L], south: [a, e - L, d, e] }[far];
        s += R(land, 'fill="#dbe8f5" stroke="#3572b0" stroke-width="1"');
        if (alongX) {
          const m = (c + e) / 2, x0 = far === 'east' ? a : a + L, x1 = far === 'east' ? d - L : d;
          s += R([x0, m - 0.05, x1, m + 0.05], 'fill="#3572b0"');
          for (let q = x0 + 0.28; q < x1; q += 0.28) s += R([q, c, q + 0.03, e], 'fill="#3572b0"');
        } else {
          const m = (a + d) / 2, z0 = far === 'south' ? c : c + L, z1 = far === 'south' ? e - L : e;
          s += R([m - 0.05, z0, m + 0.05, z1], 'fill="#3572b0"');
          for (let q = z0 + 0.28; q < z1; q += 0.28) s += R([a, q, d, q + 0.03], 'fill="#3572b0"');
        }
        s += Tx(px((a + d) / 2), py(e) + 12, 'U stair', 10, 'fill="#3572b0" font-weight="700"');
        continue;
      }
      if (up === 'east' || up === 'west') {
        for (let q = a + 0.28; q < d; q += 0.28) s += R([q, c, q + 0.03, e], 'fill="#3572b0"');
        s += Tx(px((a + d) / 2), py(c) - 4, `stair ${(e - c).toFixed(1)} m wide, up to the ${up}`, 10, 'fill="#3572b0" font-weight="700"');
        continue;
      }
      for (let q = c + 0.28; q < e; q += 0.28) s += R([a, q, d, q + 0.03], 'fill="#3572b0"');
      s += `<text x="${px((a + d) / 2)}" y="${py((c + e) / 2)}" font-size="10" fill="#3572b0" font-weight="700" text-anchor="middle" transform="rotate(90 ${px((a + d) / 2)} ${py((c + e) / 2)})">stair, up to the ${up}</text>`;
    }
    if (r.breaks.length) notes.push(`${r.name}: ${r.breaks.join(', ')}`);
  }
  for (const b of [HOUSE, floor === FLOORS[0] ? SHED : SHED_UPPER]) s += R(b, 'fill="none" stroke="#2b2d31" stroke-width="3"');
  // wide windows set in a wall, drawn over every room's outline: a wall two rooms share (the
  // atrium's and the drug lab's) is one wall, and its window shows from both sides
  for (const r of list)
    for (const [a, c, d, e] of r.windows ?? []) s += `<line x1="${px(a)}" y1="${py(c)}" x2="${px(d)}" y2="${py(e)}" stroke="#3d8fd1" stroke-width="5"/>`;
  // bulletproof panes: a thick green band with a wire grid across it, so it never reads as plain glass
  for (const r of list)
    for (const [a, c, d, e] of r.bulletproof ?? []) {
      const g = [a - 0.2, c, d + 0.2, e];
      s += R(g, 'fill="#bfe3da" stroke="#1f7a6d" stroke-width="2"');
      for (let q = c + 0.4; q < e; q += 0.4) s += R([g[0], q, g[2], q + 0.06], 'fill="#1f7a6d"');
    }
  for (const d of floor.doors) {
    const rect = d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.22, d.x + d.w / 2, d.z + 0.22] : [d.x - 0.22, d.z - d.w / 2, d.x + 0.22, d.z + d.w / 2];
    s += R(rect, `fill="${DOOR[d.style]}"`);
    if (['locked', 'hatch'].includes(d.style)) s += Tx(px(d.x) - (d.style === 'hatch' ? 0 : 26), py(d.z) + 4, d.style === 'locked' ? 'locked' : '', 9, `fill="${DOOR[d.style]}" font-weight="700"`);
  }
  for (const r of list) {
    const [x0, z0, x1, z1] = r.rect;
    const cx = px((x0 + x1) / 2), cy = py((z0 + z1) / 2);
    const big = (x1 - x0) * (z1 - z0) > 40;
    if (r.kind === 'stairwell') continue;
    if (r.kind === 'solid') { s += Tx(cx, cy + 4, r.why, 9, 'fill="#fff"'); continue; }
    if (r.kind === 'void' || (r.kind === 'hall' && !r.name)) {
      if (r.kind === 'void') s += Tx(r.label ? px(r.label[0]) : cx, r.label ? py(r.label[1]) : cy, r.why, 11, 'fill="#fff"');
      else if (r.why.startsWith('vestibule') || r.why.startsWith('landing:')) s += Tx(cx, cy + 4, r.why, 10, 'fill="#777"');
      continue;
    }
    if (r.kind === 'roof') {
      s += Tx(cx, cy - 2, r.name, 12, 'font-weight="700"') + Tx(cx, cy + 12, r.why, 9.5, 'fill="#555"');
      continue;
    }
    if (r.kind === 'yard') {
      s += `<text x="${cx}" y="${cy}" font-size="11" fill="#888" text-anchor="middle" transform="rotate(90 ${cx} ${cy})">${r.why}</text>`;
      continue;
    }
    const y = r.label ? py(r.label[1]) : cy - 10;
    const x = r.label ? px(r.label[0]) : cx;
    s += Tx(x, y, r.name, 12, 'font-weight="700"');
    const a = r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"';
    const ways = r.m ? `${r.m.doors} way${r.m.doors > 1 ? 's' : ''}` : '';
    if (r.m && x1 - x0 >= 7) s += Tx(x, y + 13, `${r.m.area} m² · ${r.m.narrowest} m · walk ${r.m.walkable}% · ${ways}`, 9.5, a);
    else if (r.m) s += Tx(x, y + 13, `${r.m.area} m² · ${r.m.narrowest} m`, 9.5, a) + Tx(x, y + 24, `walk ${r.m.walkable}% · ${ways}`, 9.5, a);
    if (r.loot && big) s += Tx(x, y + 25, r.loot, 9, 'fill="#7a5a1e"');
  }
  for (const r of list) for (const t of r.things) {
    const [a, c, d, e] = t.rect;
    if ((d - a) * (e - c) < 0.8 || t.name.startsWith('(')) continue;
    const vert = e - c > d - a * 1.0 && e - c > 2;
    const cx = px((a + d) / 2), cy = py((c + e) / 2) + 3;
    s += `<text x="${cx}" y="${cy}" font-size="8" text-anchor="middle" fill="#222" ${vert ? `transform="rotate(90 ${cx} ${cy - 3})"` : ''}>${t.name}</text>`;
  }
  return { svg: s, notes, list };
}

function sitePanel(ox, oy) {
  const V = [236, 360, 446, 452], K = 4.2;
  const px = (x) => ox + (x - V[0]) * K, py = (z) => oy + (z - V[1]) * K;
  const R = ([x0, z0, x1, z1], a) => `<rect x="${px(x0)}" y="${py(z0)}" width="${(x1 - x0) * K}" height="${(z1 - z0) * K}" ${a}/>`;
  let s = `<text x="${ox}" y="${oy - 16}" font-size="20" font-weight="700">Site (draft C, M5): the seizure building screens the house from the jammed bridge</text>`;
  s += R(V, 'fill="#e7e4d8"');
  s += R([360, V[1], 420, 446], 'fill="#7fa7c4"') + R([V[0], 446, V[2], V[3]], 'fill="#7fa7c4"');
  s += R([V[0], 364, 350, 372], 'fill="#9a9a96"') + R([342, V[1], 350, 434], 'fill="#9a9a96"');
  s += R([346, 378, 434, 390], 'fill="#b5b1a6" stroke="#555"');
  for (const x of [366, 382, 398, 414]) s += R([x, 379.5, x + 4.5, 382], 'fill="#666"') + R([x + 6, 386, x + 10.5, 388.5], 'fill="#666"');
  s += `<text x="${px(400)}" y="${py(376)}" font-size="12" text-anchor="middle">jammed bridge (cars both lanes)</text>`;
  s += R([346, 428.5, 434, 431.5], 'fill="#5a4a3a"') + `<text x="${px(400)}" y="${py(436)}" font-size="11" text-anchor="middle" fill="#fff">lock gate</text>`;
  s += R([258, 376, 344, 440], 'fill="none" stroke="#a03a2a" stroke-width="1.5" stroke-dasharray="5 3"');
  s += R(HOUSE, 'fill="#c9b48a" stroke="#2b2d31" stroke-width="2"') + R(SHED, 'fill="#a9b4bf" stroke="#2b2d31" stroke-width="2"') + R(BRIDGE, 'fill="#3d8fd1"');
  s += `<text x="${px(280)}" y="${py(401)}" font-size="12" text-anchor="middle" font-weight="700">house</text><text x="${px(322)}" y="${py(397)}" font-size="12" text-anchor="middle" font-weight="700">seizures</text>`;
  s += `<line x1="${px(338)}" y1="${py(390.8)}" x2="${px(338)}" y2="${py(417.8)}" stroke="#c0392b" stroke-width="4"/><text x="${px(352)}" y="${py(404)}" font-size="10" fill="#c0392b">no windows east</text>`;
  // the jammed bridge's line west: stopped by the shed
  s += `<polyline points="${px(298)},${py(388)} ${px(301.5)},${py(388)}" stroke="#2b2d31" stroke-width="3" fill="none"/><polyline points="${px(305)},${py(388)} ${px(312)},${py(388)} ${px(312)},${py(390.8)}" stroke="#2b2d31" stroke-width="3" fill="none"/><text x="${px(305)}" y="${py(386.4)}" font-size="9" text-anchor="middle">impound gate</text>`;
  s += `<polygon points="${px(346)},${py(378)} ${px(338)},${py(390.8)} ${px(338)},${py(390.8)} ${px(346)},${py(390)}" fill="#c0392b" opacity="0.25"/>`;
  s += `<text x="${px(278)}" y="${py(368.8)}" font-size="11" text-anchor="middle" fill="#fff">west-quay road</text>`;
  s += `<text x="${px(300)}" y="${py(424)}" font-size="12" text-anchor="middle" fill="#555">search yard and impound (the grounds pass)</text>`;
  s += `<text x="${px(300)}" y="${py(450)}" font-size="12" text-anchor="middle" fill="#fff">sea</text><text x="${px(390)}" y="${py(420)}" font-size="12" text-anchor="middle" fill="#fff">basin</text>`;
  return { svg: s, h: (V[3] - V[1]) * K, w: (V[2] - V[0]) * K };
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-customs-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const M = 60;
  let oy = 150;
  const site = sitePanel(M, oy);
  let svg = site.svg;
  oy += site.h + 90;
  const report = [];
  for (const f of FLOORS) {
    const p = floorPanel(f, M, oy);
    svg += p.svg;
    report.push(...p.notes.map((n) => `${f.name}: ${n}`));
    if (process.env.ROOMS) for (const r of p.list) if (r.m) console.log(f.name.padEnd(20), r.name.padEnd(18), r.m);
    oy += (VIEW[3] - VIEW[1]) * S + 80;
  }
  const width = Math.max(site.w, (VIEW[2] - VIEW[0]) * S) + 2 * M;
  const height = oy;
  const legend = `<text x="${M}" y="34" font-size="18" font-weight="700">Blackwater Customs, plan for review. North up; floors at 1 m = ${S} px. Both buildings two floors, apart, the bridge between them at +${FLOOR} m.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray: tall furniture (eye-height cover). Light gray: low. Doors: orange inside, red outside, a gap in the wall an opening with no door, purple the counter's vault-over hatches, dark red locked, gray barred or mesh gates, blue short marks windows.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Wall lines: blue glass or a window; green ladder bulletproof glass; gray dashed bars or mesh; red dashed: no window there. Pink: the key room. Brown text: loot blends.</text>
<text x="${M}" y="98" font-size="13" fill="#444">Room rule (the user's call: the Dorms' rooms are the smallest): every room at least ${RULE.narrowest} m wide and ${RULE.area} m², at least ${RULE.walkable}% walkable; restrooms by size only. Red numbers break it.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${svg}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-customs-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(report.length ? `rule breaks:\n  ${report.join('\n  ')}` : 'no rule breaks');
}
