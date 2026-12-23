// The next port map's Customs (HB-2): the customs house and the seizure building, two floors,
// apart on the diagonal and joined by an enclosed bridge at the upper floor, as data in map meters (x east, z
// south, north up on the sheet), every piece of furniture at its prefab's size, drawn as a sheet
// for the user's review before anything is built. Each room's numbers (area, narrowest, ways in,
// walkable floor) are measured the way the Dorms plan measures its rooms (harbor-dorms-plan.mjs),
// and held to the room rule: no room smaller than the Dorms' smallest bedroom.
//
//   node scripts/harbor-customs-plan.mjs [out.png]   (default node_modules/.cache/harbor-customs-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { measure } from './harbor-dorms-plan.mjs';

export const HOUSE = [262, 388, 298, 412];
export const SHED = [312, 380, 338, 407];
export const BRIDGE = [298, 398, 312, 401]; // upper floor only, over the yard between the buildings
export const SHED_UPPER = [312, 380, 338, 402]; // the seizure building's upper floor: the lobby below has a flat roof
export const FLOOR = 4.2; // the upper floor's height, both buildings, so the bridge runs level

// stairwells are walled all round, a door at the stair's foot and one at its head
// a piece: [label, x0, z0, x1, z1, tall]; tall is eye-height cover; a name in brackets is solid but unlabeled
const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
// a door: [x, z, width, the axis its wall runs along, style]; style: door, open, outside, hatch
// (vault over the counter), locked, gate (a barred or mesh gate)
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
const H = (why, rect, extra = {}) => ({ name: '', why, loot: '', rect, kind: 'hall', things: [], ...extra });

// Two buildings apart, offset on the diagonal, joined by an enclosed glazed bridge at the upper
// floor over the yard between them (Port's Customs shape). The customs house (west): front rooms
// and an open office floor below, a gallery round an atrium above; the NW stair and a U stair at the
// Long Room's east end, by the bridge. The seizure building (east): a lobby along its south face, its
// wide stair at the east end, the rooms behind it (offices, the seizure room, the
// evidence store), no windows on its east wall.
// rooms: { name, why, loot (blend ids), rect, kind, walls: edges drawn as glass/bars/mesh, things, stair (measured), stairs (drawn), ramps (a collapsed floor, measured as a stair) }
// kinds: room (held to the rule), restroom (size only), hall, void, bridge, roof (walkable, unmeasured)
export const FLOORS = [
  {
    name: 'Ground floor',
    doors: [
      // house
      D(274, 388, 3, 'x', 'outside'), // the front doors, off the forecourt, into the vestibule
      D(269, 393, 12, 'x', 'open'), // the entrance hall open to the Long Room
      D(278, 390.5, 0.9, 'z'), D(283, 393, 0.9, 'x'),
      D(288, 390.5, 0.9, 'z'), D(290.5, 393, 0.9, 'x'),
      D(290.5, 388, 1, 'x', 'outside'), // staff door into the duty office
      D(296.7, 393, 2.2, 'x', 'open'), // the stairwell's foot, open to the Long Room (no door in front of a stair)
      D(262, 402, 1, 'z', 'outside'), // west door
      D(298, 398, 1.2, 'z', 'outside'), // east door, onto the yard between the buildings
      D(286, 412, 1.2, 'x', 'outside'), // the lab's intake door, from the yard
      D(274, 380.15, 0.01, 'z', 'hatch'),
      D(265, 403, 0.9, 'x'), D(273, 403, 1, 'x'), D(283, 403, 1.2, 'x'),
      D(268, 407, 0.9, 'z'),
      D(270.5, 407.6, 1, 'x', 'gate'), D(275.5, 407.6, 1, 'x', 'gate'),
      D(292.5, 403, 0.9, 'x'), D(295.5, 403, 0.9, 'x'),
      // seizure building
      D(322, 407, 1.6, 'x', 'outside'), // the front doors, into the lobby from the yard
      D(312, 404.5, 1.2, 'z', 'outside'), // the lobby's west door, onto the yard between the buildings
      D(326.2, 380, 1.2, 'x', 'outside'), // the north door, off the road, down the evidence store's hall
      D(338, 389.8, 1.6, 'z', 'outside'), // the east door, at the cross hall's end
      D(312, 389.8, 1.6, 'z', 'outside'), // the west door, at the cross hall's other end
      D(325, 391, 0.9, 'x'), D(330.3, 391, 0.9, 'x'), D(335.5, 391, 0.9, 'x'), // the offices along the cross hall
      D(316, 402, 1, 'x'), // the clearance office
      D(327.5, 402, 1.2, 'x'), // the seizure room's main door, off the lobby (unlocked)
      D(322.4, 397.6, 1, 'z'), // the seizure room's west door, off the hallway
      D(321.2, 402, 2.4, 'x', 'open'), // the hallway, open to the lobby
      D(335.5, 402, 5, 'x', 'open'), // the stair's foot, open to the lobby
      D(325, 384, 1, 'z'), // the bonded store, off the north hall
      D(327.4, 384, 1, 'z'), // the evidence store, off the north hall
    ],
    rooms: [
      {
        name: 'Long Room', why: 'the counter across the hall, desk blocks behind it; two open stairs', loot: 'office-desk; seized goods cases (loose)',
        rect: [262, 393, 298, 403], kind: 'room', label: [271, 395.2], stair: [262.4, 394, 264.8, 401, 'south'], 
        things: [
          T('seized goods case', 266.5, 393.6, 267.7, 394.2), T('seized goods case', 284.5, 393.6, 285.7, 394.2),
          T('bench', 276, 395, 278.3, 395.7), T('bench', 280.5, 395, 282.8, 395.7),
          T('counter', 268, 397.5, 271.1, 398.3), T('counter', 271.6, 397.5, 274.7, 398.3), T('counter', 277, 397.5, 280.1, 398.3),
          T('desk block', 266, 400.2, 269.2, 402), T('desk block', 273, 400.2, 276.2, 402), T('desk block', 280, 400.2, 283.2, 402),
          T('desk block', 289, 399.5, 292.2, 401.3),
        ],
      },
      { name: 'Stairwell', why: '', loot: '', rect: [293, 388, 298, 393], kind: 'stairwell', things: [], stairs: [[293.2, 388.2, 297.8, 392.8, 'U north']] },
      H('vestibule: the entrance hall, screening at the doors', [262, 388, 278, 393], { things: [T('arch', 272.3, 389.6, 273.5, 390.3, true), T('arch', 274.5, 389.6, 275.7, 390.3, true)] }),
      {
        name: 'Security', why: 'the screening monitors; glazed onto the vestibule', loot: 'office-pc',
        rect: [278, 388, 288, 393], kind: 'room', walls: { w: 'glass' },
        things: [T('monitor desk', 280, 388.2, 283.2, 389.1), T('lockers', 287.45, 390.5, 287.95, 392.3, true)],
      },
      {
        name: 'Duty office', why: 'desks, lockers, the key board', loot: 'office-desk, guard lockers',
        rect: [288, 388, 293, 393], kind: 'room',
        things: [
          T('desk', 289.5, 390, 291.1, 390.9),
          T('lockers', 292.45, 389.3, 292.95, 391.1, true),
          T('filing', 288.1, 388.1, 288.7, 388.6), T('filing', 288.8, 388.1, 289.4, 388.6),
        ],
      },
      {
        name: 'Interview', why: 'table, chairs, the observer\'s desk', loot: '',
        rect: [262, 403, 268, 412], kind: 'room',
        things: [
          T('table', 263.5, 406, 264.4, 408.7),
          T('chair', 262.9, 406.7, 263.35, 407.15), T('chair', 264.6, 406.7, 265.05, 407.15), T('chair', 264.6, 407.7, 265.05, 408.15),
          T('observer desk', 266.2, 410.9, 267.8, 411.8),
        ],
      },
      {
        name: 'Custody', why: 'the custody desk, the prisoners\' property', loot: 'confiscated-bag',
        rect: [268, 403, 278, 407.6], kind: 'room',
        things: [T('custody desk', 274.5, 403.2, 276.1, 404.1), T('property cabinet', 277.35, 404.5, 277.95, 405.8)],
      },
      { name: 'Cell', why: 'bench, toilet', loot: '', rect: [268, 407.6, 273, 412], kind: 'room', walls: { n: 'bars' },
        things: [T('bench', 268.05, 409, 268.65, 411), T('wc', 272.2, 411.2, 272.9, 411.7)] },
      { name: 'Cell', why: 'bench, toilet', loot: '', rect: [273, 407.6, 278, 412], kind: 'room', walls: { n: 'bars' },
        things: [T('bench', 277.35, 409, 277.95, 411), T('wc', 273.1, 411.2, 273.8, 411.7)] },
      {
        name: 'Evidence lab', why: 'seizures tested: benches, fume hoods, sealed evidence', loot: 'lab-kit, smuggler-bag',
        rect: [278, 403, 288, 412], kind: 'room',
        things: [
          T('fume hood', 279.5, 411.05, 281.1, 411.95, true), T('fume hood', 281.6, 411.05, 283.2, 411.95, true),
          T('lab bench', 280, 405.5, 282.4, 406.3), T('lab bench', 280, 408, 282.4, 408.8),
          T('evidence', 287.45, 404, 287.95, 405.2, true), T('evidence', 287.45, 405.6, 287.95, 406.8, true), T('evidence', 287.45, 407.2, 287.95, 408.4, true),
          T('intake desk', 284, 409, 285.6, 409.9),
        ],
      },
      {
        name: 'Men\'s', why: 'stalls, urinals, basins', loot: '', rect: [288, 403, 293, 412], kind: 'restroom',
        things: [
          T('stall', 291.1, 405, 293, 406, true), T('stall', 291.1, 406, 293, 407, true), T('stall', 291.1, 407, 293, 408, true),
          T('urinal', 288.05, 405, 288.55, 405.6), T('urinal', 288.05, 406, 288.55, 406.6), T('urinal', 288.05, 407, 288.55, 407.6),
          T('basins', 288.5, 411.4, 291, 412),
        ],
      },
      {
        name: 'Women\'s', why: 'stalls, basins', loot: '', rect: [293, 403, 298, 412], kind: 'restroom',
        things: [
          T('stall', 296.1, 405, 298, 406, true), T('stall', 296.1, 406, 298, 407, true), T('stall', 296.1, 407, 298, 408, true), T('stall', 296.1, 408, 298, 409, true),
          T('basins', 293.5, 411.4, 296, 412),
        ],
      },
      H('the yard between the buildings: a run between cover (grounds pass)', [298, 380, 312, 412], { kind: 'yard' }),
      {
        name: 'Lobby', why: 'along the south face: reception, waiting benches; the stair and the hallway open off it', loot: 'seized goods cases (loose)',
        rect: [312, 402, 338, 407], kind: 'room', label: [317, 403.6],
        things: [
          T('reception desk', 319.95, 403.8, 324.05, 404.9),
          T('bench', 313.5, 406.2, 315.8, 406.9), T('bench', 329.5, 406.2, 331.8, 406.9),
          T('seized goods case', 312.3, 402.4, 313.5, 403), T('water cooler', 329.4, 402.3, 329.8, 402.7),
        ],
      },
      {
        name: 'Bonded store', why: 'racks of goods held in bond, pallets waiting to be logged', loot: 'bonded-store',
        rect: [312, 380, 325, 388.6], kind: 'room',
        things: [
          T('rack', 313.5, 381, 316.4, 382.1, true), T('rack', 316.9, 381, 319.8, 382.1, true),
          T('rack', 313.5, 384.6, 316.4, 385.7, true), T('rack', 316.9, 384.6, 319.8, 385.7, true),
          T('pallet', 321, 381.5, 323, 383.5), T('crate', 321, 386.4, 322.7, 387.5),
        ],
      },
      {
        name: 'Evidence store', why: 'rows of sealed evidence, the cataloging table; scanner control\'s floor has come down into it', loot: 'records-cabinet, smuggler-bag',
        rect: [327.4, 380, 338, 388.6], kind: 'room',
        things: [
          ...[329.5, 332.5].map((x) => T('evidence shelves', x, 381, x + 1, 384.6, true)),
          T('cataloging table', 335.6, 381, 336.8, 382.8), T('rubble', 336, 386.2, 337.4, 387.6),
        ],
        // the collapsed slab from scanner control comes down here: its high end at the west, its foot at the east
        ramps: [[327.8, 385.4, 335.2, 387.8, 'collapsed floor, up west']],
      },
      H('hall to the north door', [325, 380, 327.4, 388.6]),
      H('cross hall to the east door', [312, 388.6, 338, 391]),
      {
        name: 'Clearance office', why: 'agents\' desks, forms and stamps', loot: 'office-desk',
        rect: [312, 391, 320, 402], kind: 'room',
        things: [T('desk', 313.5, 394, 315.1, 394.9), T('desk', 316.8, 394, 318.4, 394.9), T('desk', 313.5, 398, 315.1, 398.9), T('filing', 319.35, 392, 319.95, 392.5), T('filing', 319.35, 392.6, 319.95, 393.1)],
      },
      {
        name: 'Seizure room', why: 'unlocked, two doors (lobby and hallway): shelves of tagged seizures, the latest haul on a table', loot: 'confiscated-bag, contraband-freight; one seized-goods crate',
        rect: [322.4, 395.6, 333, 402], kind: 'room',
        things: [
          T('shelving', 323, 395.7, 326.1, 396.2, true), T('shelving', 327, 395.7, 330.1, 396.2, true), T('shelving', 332.45, 396.5, 332.95, 399.6, true),
          T('crate', 323, 399.5, 324.7, 400.6), T('pallet', 329.5, 399.3, 331.5, 401.3),
          T('haul table', 326, 398.3, 327.8, 399),
        ],
      },
      H('hallway', [320, 391, 322.4, 402]),
      { name: 'Stair', why: '', loot: '', rect: [333, 395.6, 338, 402], kind: 'stairwell', things: [], stairs: [[333, 395.6, 338, 402, 'north']] },
      {
        name: 'Case officer', why: 'desk, the case files', loot: 'office-desk',
        rect: [322.4, 391, 327.7, 395.6], kind: 'room',
        things: [T('desk', 323.2, 393.8, 324.8, 394.7), T('filing', 327.05, 394.8, 327.65, 395.3), T('filing', 326.4, 394.8, 327, 395.3)],
      },
      {
        name: 'Seizure clerk', why: 'desk, the seizure log', loot: 'records-cabinet',
        rect: [327.7, 391, 333, 395.6], kind: 'room',
        things: [T('desk', 330.8, 393.8, 332.4, 394.7), T('cabinet', 328.2, 394.95, 329.5, 395.55)],
      },
      {
        name: 'Copy room', why: 'under the landing: the photocopier, paper on a shelf, a sorting table', loot: '',
        rect: [333, 391, 338, 395.6], kind: 'room',
        things: [T('photocopier', 336.6, 391.3, 337.9, 392.2), T('shelving', 337.45, 393, 337.95, 395.4, true), T('sorting table', 333.6, 394.1, 335.4, 394.9)],
      },
    ],
  },
  {
    name: `Upper floor (+${FLOOR} m)`,
    doors: [
      D(264.5, 392, 0.9, 'x'), D(275, 392, 0.9, 'x'), // the store and the radio room, off the galleries
      D(284.2, 390.4, 1, 'x'), // the case room, off the hall along the north face
      D(267, 391.2, 0.9, 'z'), // the maintenance store through to the radio room
      D(294.3, 393, 2.2, 'x', 'open'), // the stairwell's head, open to the gallery (no door in front of a stair)
      D(267, 405, 0.9, 'x'), D(272, 408.5, 0.9, 'z'), // seized cash, off the gallery and through records
      D(272, 403.5, 1, 'z'), D(288, 403.5, 1, 'z'), // records, off the west part of the south gallery and the east gallery: the way round the atrium's south side
      D(262, 409, 1, 'z', 'outside'), // the fire escape, down the west face
      D(291, 405, 1, 'x'), // the director's office, off the east gallery, near the bridge and the U stair's head
      D(294, 410.5, 0.9, 'z', 'locked'), // the director's strongroom, only through the director's office
      D(298, 399.5, 1.6, 'z', 'open'), D(312, 399.5, 1.6, 'z', 'open'), // the bridge, into the house's east gallery and the west hall
      D(313.2, 402, 1.2, 'x', 'window'), // the west hall's end: a window over the lobby's roof
      D(335.5, 395.6, 5, 'x', 'open'), // the stair's head, open to the cross hall
      D(323.8, 386, 1, 'z'), D(319, 393.2, 1, 'x'), // intelligence, off the middle hallway and the cross hall
      D(326.2, 385.1, 1, 'z'), // scanner control, off the middle hallway
      D(331.1, 382.4, 7.4, 'x', 'open'), D(335.6, 384.9, 3.4, 'z', 'open'), // scanner control's collapsed north and east walls
      D(330.5, 393.2, 1, 'x'), // scan review, off the cross hall
      D(316, 395.6, 1, 'x'), // the conference room, off the cross hall
      D(326, 395.6, 1, 'x'), // the analysts, off the cross hall
    ],
    rooms: [
      H('gallery', [262, 392, 267, 402], { stairs: [[262.4, 394, 264.8, 401, 'south']] }),
      // the gallery snakes round the case room: up past the radio room, along the north face, down to the east gallery
      H('north gallery', [267, 392, 280.4, 394.4]),
      H('', [278, 388, 280.4, 392]),
      H('hall along the north face, windows on the road', [280.4, 388, 293, 390.4]),
      H('', [288, 390.4, 293, 393]),
      H('gallery', [262, 402, 272, 405]),
      H('gallery: the bridge comes in', [288, 393, 298, 405]),
      { name: 'Stairwell', why: '', loot: '', rect: [293, 388, 298, 393], kind: 'stairwell', things: [], stairs: [[293.2, 388.2, 297.8, 392.8, 'U north']] },
      // the atrium over the Long Room: walled round, three wide windows down into it, each where it
      // earns its place: over the counter from the north gallery, from the south gallery's doors,
      // and from the east gallery where the bridge and the U stair come in; the west side blank
      { name: '', why: 'open to the Long Room', loot: '', rect: [267, 394.4, 288, 402], kind: 'void', things: [],
        walls: { n: 'wall', w: 'wall', s: 'wall', e: 'wall' }, windows: [[272, 394.4, 278, 394.4], [276, 402, 282, 402], [288, 395, 288, 399.5]] },
      {
        name: 'Seized cash', why: 'counting tables, strapped cash on pallets and shelves', loot: 'cash-room',
        rect: [262, 405, 272, 412], kind: 'room',
        things: [
          T('counting table', 264, 407.5, 265.9, 408.4), T('counting table', 267.5, 407.5, 269.4, 408.4),
          T('cash pallet', 264, 410.5, 265.2, 411.5), T('cash pallet', 266, 410.5, 267.2, 411.5),
          T('cash shelf', 271.45, 409.5, 271.95, 410.7, true), T('bag cage', 269.5, 411.1, 270.4, 411.9, true),
        ],
      },
      {
        name: 'Records', why: 'the records hall: shelving rows, reading tables; a wide window into the atrium', loot: 'records-cabinet, intel-files',
        rect: [272, 402, 288, 412], kind: 'room',
        things: [
          ...[274, 277.5, 281].map((x) => T('shelving', x, 407.5, x + 1, 411.5, true)),
          T('reading table', 284, 405.6, 286.6, 406.8), T('reading table', 284, 408.6, 286.6, 409.8),
          T('filing', 287.35, 410.9, 287.95, 411.4), T('filing', 287.35, 411.45, 287.95, 411.95),
        ],
      },
      // three long, shallow rooms along the north face, windows on the road, each off the north gallery
      {
        name: 'Maintenance store', why: 'shelving of spares, a tool chest and the workbench; through to the radio room', loot: 'tool-chest, toolbox',
        rect: [262, 388, 267, 392], kind: 'room',
        things: [
          T('shelving', 262.6, 388.1, 265.7, 388.6, true),
          T('tool chest', 262.1, 390.6, 262.8, 391.6), T('workbench', 266.2, 388.7, 266.9, 390.5),
        ],
      },
      {
        name: 'Radio room', why: 'the radio desk along the windows, the map table, equipment racks', loot: 'tech-desk',
        rect: [267, 388, 278, 392], kind: 'room',
        things: [T('map table', 269, 389.6, 271.4, 390.8), T('radio desk', 272.3, 388.3, 276.3, 389.1), T('equipment rack', 277.3, 388.4, 277.9, 389.4, true), T('equipment rack', 277.3, 389.5, 277.9, 390.5, true)],
      },
      {
        name: 'Case room', why: 'against the atrium\'s wall, the hall round it: case boards, a desk block', loot: 'office-desk, office-intel',
        rect: [280.4, 390.4, 288, 394.4], kind: 'room', label: [284.2, 391.5],
        things: [T('case board', 280.4, 391.2, 280.5, 393.6), T('desk block', 282.4, 392.5, 285.6, 394.3), T('filing', 287.35, 390.7, 287.95, 391.2), T('filing', 287.35, 391.3, 287.95, 391.8)],
      },
      {
        name: 'Director', why: 'the corner office, no windows: desk, meeting table; the strongroom door behind it', loot: 'executive-desk',
        rect: [288, 405, 294, 412], kind: 'room', walls: { s: 'no window' },
        things: [
          T('desk', 290.2, 409.6, 292.6, 410.7), T('armchair', 291, 410.9, 291.8, 411.7), T('bookcase', 288.1, 409, 288.5, 411.5, true),
          T('meeting table', 289.4, 406.3, 291.2, 407.5),
        ],
      },
      {
        name: 'Strongroom', why: 'locked, through the director\'s office only: the vault, a jewelry case, high-value loot loose on the shelves', loot: 'office-safe (vault); jewelry-case (boosted: few empty picks); high-value (loose, several)',
        rect: [294, 405, 298, 412], kind: 'room', key: true, walls: { s: 'no window', e: 'no window' },
        things: [
          T('vault', 296.4, 410.3, 297.9, 411.9, true), T('jewelry case', 294.6, 405.2, 296.4, 405.8),
          T('shelving', 297.4, 405.3, 297.9, 408.4, true),
        ],
      },
      { name: 'Bridge', why: 'enclosed, glazed both sides; cover staggered', loot: '', rect: BRIDGE, kind: 'bridge', walls: { n: 'glass', s: 'glass' },
        things: [T('crates', 300, 398.1, 301.7, 399.2), T('fallen shelving', 304, 400.4, 305.8, 400.9), T('barricade', 308.5, 398.1, 310.1, 399)] },
      {
        name: 'Lobby roof', why: 'flat, walkable, a parapet round it; no way up yet (a flank angle for the grounds pass)', loot: '',
        rect: [312, 402, 338, 407], kind: 'roof', things: [],
      },
      // a hall round the west, north and east edges; the two large rooms in the middle of the north
      // half with a hallway between them, down to a cross hall that meets both edge halls: one loop
      H('hall, windows on the yard', [312, 380, 314.4, 402]),
      H('hall, windows on the road', [314.4, 380, 338, 382.4]),
      H('hall, blank east wall', [335.6, 382.4, 338, 393.2]),
      H('hallway', [323.8, 382.4, 326.2, 393.2]),
      H('cross hall: the stair arrives', [314.4, 393.2, 338, 395.6]),
      {
        name: 'Intelligence', why: 'the ops table, case boards', loot: 'office-intel, intel-files',
        rect: [314.4, 382.4, 323.8, 393.2], kind: 'room',
        things: [
          T('case board', 316, 382.4, 319, 382.5), T('ops table', 317.5, 384.3, 320.6, 385.7),
          T('desk block', 315.5, 389.8, 318.7, 391.6), T('desk block', 319.9, 389.8, 323.1, 391.6),
          T('filing', 314.45, 383, 315.05, 383.5), T('filing', 314.45, 383.6, 315.05, 384.1),
        ],
      },
      {
        name: 'Scanner control', why: 'wrecked: north and east walls down, the floor collapsed into the evidence store', loot: 'office-pc',
        rect: [326.2, 382.4, 335.6, 387.8], kind: 'room',
        things: [
          T('wall stub', 326.2, 382.4, 327.4, 382.65, true), T('wall stub', 334.8, 382.4, 335.6, 382.65, true),
          T('wall stub', 335.35, 382.4, 335.6, 383.2, true), T('wall stub', 335.35, 386.6, 335.6, 387.8, true),
          T('console', 327.5, 382.9, 330.1, 383.8),
          T('rubble', 333.8, 382.9, 335.1, 383.8),
        ],
        ramps: [[327.8, 385.4, 335.2, 387.8, 'collapsed floor, down east']],
      },
      {
        name: 'Scan review', why: 'desks where the scans are read, the light table', loot: 'office-desk',
        rect: [326.2, 387.8, 335.6, 393.2], kind: 'room',
        things: [
          T('desk', 328, 389.4, 329.6, 390.3), T('desk', 331.5, 389.4, 333.1, 390.3),
          T('light table', 332.6, 391.8, 334.6, 392.6), T('filing', 334.95, 388.3, 335.55, 388.8),
        ],
      },
      {
        name: 'Conference room', why: 'the long table, the screen', loot: '',
        rect: [314.4, 395.6, 323.8, 402], kind: 'room',
        things: [T('conference table', 315.9, 398.2, 322.3, 399.4), T('screen', 314.4, 397, 314.5, 400.6)],
      },
      {
        name: 'Analysts', why: 'over the seizure room: desks, the seizure files', loot: 'office-desk, intel-files',
        rect: [323.8, 395.6, 333, 402], kind: 'room',
        things: [T('desk block', 325, 398, 328.2, 399.8), T('desk', 329.5, 398.5, 331.1, 399.4), T('filing', 332.35, 396, 332.95, 396.5), T('filing', 332.35, 396.6, 332.95, 397.1)],
      },
      { name: 'Stair', why: '', loot: '', rect: [333, 395.6, 338, 402], kind: 'stairwell', things: [], stairs: [[333, 395.6, 338, 402, 'north']] },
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
    const m = ['room', 'restroom'].includes(r.kind) ? measure({ rect: r.rect, things: r.things, stair: r.stair ?? r.ramps?.[0], doors }) : null;
    const breaks = [];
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
const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b', hatch: '#b07cc6', locked: '#7a2e2e', gate: '#555', window: '#3d8fd1' };
const EDGE = { glass: '#3d8fd1', bars: '#555', mesh: '#777', counter: '#b07cc6', 'no window north of the bridge': '#c0392b', 'no window': '#c0392b' };
const S = 18;
const VIEW = [260, 376, 342, 416];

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
    const fill = r.key ? FILL.key : r.name === 'Long Room' ? FILL.public : FILL[r.kind];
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
  // atrium's and Records') is one wall, and its window shows from both sides
  for (const r of list)
    for (const [a, c, d, e] of r.windows ?? []) s += `<line x1="${px(a)}" y1="${py(c)}" x2="${px(d)}" y2="${py(e)}" stroke="#3d8fd1" stroke-width="5"/>`;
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
      if (r.kind === 'void') s += Tx(cx, cy, r.why, 11, 'fill="#fff"');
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
  s += `<line x1="${px(338)}" y1="${py(380)}" x2="${px(338)}" y2="${py(412)}" stroke="#c0392b" stroke-width="4"/><text x="${px(352)}" y="${py(404)}" font-size="10" fill="#c0392b">no windows east</text>`;
  // the jammed bridge's line west: stopped by the shed
  s += `<polygon points="${px(346)},${py(378)} ${px(338)},${py(380)} ${px(338)},${py(390)} ${px(346)},${py(390)}" fill="#c0392b" opacity="0.25"/>`;
  s += `<text x="${px(278)}" y="${py(368.8)}" font-size="11" text-anchor="middle" fill="#fff">west-quay road</text>`;
  s += `<text x="${px(300)}" y="${py(424)}" font-size="12" text-anchor="middle" fill="#555">search yard and impound (the grounds pass)</text>`;
  s += `<text x="${px(300)}" y="${py(450)}" font-size="12" text-anchor="middle" fill="#fff">sea</text><text x="${px(390)}" y="${py(420)}" font-size="12" text-anchor="middle" fill="#fff">basin</text>`;
  return { svg: s, h: (V[3] - V[1]) * K, w: (V[2] - V[0]) * K };
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/harbor-customs-plan.png');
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
  const legend = `<text x="${M}" y="34" font-size="18" font-weight="700">Harbor Customs, plan for review. North up; floors at 1 m = ${S} px. Both buildings two floors, apart, the bridge between them at +${FLOOR} m.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray: tall furniture (eye-height cover). Light gray: low. Doors: orange inside, red outside, a gap in the wall an opening with no door, purple the counter's vault-over hatches, dark red locked, gray barred or mesh gates, blue short marks windows.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Wall lines: blue glass or a window; gray dashed bars or mesh; red dashed: no window there. Pink: the key room. Brown text: loot blends.</text>
<text x="${M}" y="98" font-size="13" fill="#444">Room rule (the user's call: the Dorms' rooms are the smallest): every room at least ${RULE.narrowest} m wide and ${RULE.area} m², at least ${RULE.walkable}% walkable; restrooms by size only. Red numbers break it.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${svg}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('harbor-customs-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(report.length ? `rule breaks:\n  ${report.join('\n  ')}` : 'no rule breaks');
}
