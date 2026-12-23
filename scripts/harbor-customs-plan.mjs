// The next port map's Customs (HB-2): the customs house and the seizure building, two floors,
// offset on the diagonal and joined by a short glazed link on both floors, as data in map meters (x east, z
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
export const SHED = [312, 380, 338, 410];
export const BRIDGE = [298, 396.5, 312, 399.5]; // upper floor only, over the yard between the buildings
export const ANNEX = [262, 380, 270, 388]; // the goods-in bay, one floor, on the house's north face
export const FLOOR = 4.2; // the upper floor's height, both buildings, so the bridge runs level

// a piece: [label, x0, z0, x1, z1, tall]; tall is eye-height cover; a name in brackets is solid but unlabeled
const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
// a door: [x, z, width, the axis its wall runs along, style]; style: door, open, outside, hatch
// (vault over the counter), locked, gate (a barred or mesh gate)
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
const H = (why, rect, extra = {}) => ({ name: '', why, loot: '', rect, kind: 'hall', things: [], ...extra });

// Two buildings apart, offset on the diagonal, joined by an enclosed glazed bridge at the upper
// floor over the yard between them (Port's Customs shape). The customs house (west): front rooms
// and an open office floor below, a gallery round an atrium above; the NW stair and a U stair at the
// Long Room's east end, by the bridge. The seizure building (east): a lobby down its west face with
// its U stair, the rooms behind it (offices, the cage double height, the evidence store), a blank east wall.
// rooms: { name, why, loot (blend ids), rect, kind, walls: edges drawn as glass/bars/mesh, things, stair (measured), stairs (drawn) }
// kinds: room (held to the rule), restroom (size only), hall, void, bridge
export const FLOORS = [
  {
    name: 'Ground floor',
    doors: [
      // house
      D(274, 388, 3, 'x', 'outside'), // the front doors, off the forecourt, into the vestibule
      D(274, 393, 6, 'x', 'open'), // the vestibule open to the Long Room
      D(266, 380, 3, 'x', 'outside'), // the goods-in bay's roller door
      D(266, 388, 1.2, 'x'), D(270, 390.5, 1, 'z'),
      D(278, 390.5, 0.9, 'z'), D(283, 393, 0.9, 'x'),
      D(288, 390.5, 0.9, 'z'), D(290.5, 393, 0.9, 'x'),
      D(295, 388, 1, 'x', 'outside'), // staff door into the duty office
      D(262, 402, 1, 'z', 'outside'), // west door
      D(298, 398, 1.2, 'z', 'outside'), // east door, onto the yard between the buildings
      D(286, 412, 1.2, 'x', 'outside'), // the lab's intake door, from the yard
      D(274, 380.15, 0.01, 'z', 'hatch'),
      D(265, 403, 0.9, 'x'), D(273, 403, 1, 'x'), D(283, 403, 1.2, 'x'),
      D(268, 407, 0.9, 'z'),
      D(270.5, 407.6, 1, 'x', 'gate'), D(275.5, 407.6, 1, 'x', 'gate'),
      D(292.5, 403, 0.9, 'x'), D(295.5, 403, 0.9, 'x'),
      // seizure building
      D(318, 380, 1.6, 'x', 'outside'), // the lobby's front door, off the road
      D(312, 398, 1.6, 'z', 'outside'), // the lobby's yard door, under the bridge
      D(316, 410, 1.2, 'x', 'outside'), // south door
      D(320, 385, 1, 'z'), // the inspectors' office
      D(320, 396, 1.2, 'z', 'gate'), // the cage's gate, off the lobby
      D(334.5, 390, 1, 'x'), // the evidence store, through the inspectors' office
      D(320, 406, 1, 'z'), // the clearance office
      D(329, 406, 0.9, 'z'), // the supervisor, through the clearance office
    ],
    rooms: [
      {
        name: 'Long Room', why: 'the counter across the hall, desk blocks behind it; two open stairs', loot: 'office-desk; seized goods cases (loose)',
        rect: [262, 393, 298, 403], kind: 'room', label: [271, 395.2], stair: [262.4, 394, 264.8, 401, 'south'], stairs: [[292.6, 393.2, 298, 397.2, 'U east']],
        things: [
          T('(stair)', 292.6, 393.2, 298, 397.2),
          T('seized goods case', 266.5, 393.6, 267.7, 394.2), T('seized goods case', 284.5, 393.6, 285.7, 394.2),
          T('bench', 276, 395, 278.3, 395.7), T('bench', 280.5, 395, 282.8, 395.7),
          T('counter', 268, 397.5, 271.1, 398.3), T('counter', 271.6, 397.5, 274.7, 398.3), T('counter', 277, 397.5, 280.1, 398.3),
          T('desk block', 266, 400.2, 269.2, 402), T('desk block', 273, 400.2, 276.2, 402), T('desk block', 280, 400.2, 283.2, 402),
          T('desk block', 289, 399.5, 292.2, 401.3),
        ],
      },
      H('vestibule: screening', [270, 388, 278, 393], { things: [T('arch', 272.3, 389.6, 273.5, 390.3, true), T('arch', 274.5, 389.6, 275.7, 390.3, true)] }),
      {
        name: 'Property intake', why: 'seized goods logged in off the bay: counter, roll cages', loot: 'confiscated-bag',
        rect: [262, 388, 270, 393], kind: 'room',
        things: [T('intake counter', 265.5, 390.8, 268.6, 391.6), T('roll cage', 262.1, 388.2, 262.9, 389.1, true), T('roll cage', 262.1, 389.4, 262.9, 390.3, true)],
      },
      {
        name: 'Goods-in bay', why: 'one floor: the van bay, crates waiting to be logged', loot: 'contraband-freight',
        rect: ANNEX, kind: 'room',
        things: [T('crate', 262.3, 384, 264, 385.1), T('crate', 262.3, 385.6, 264, 386.7), T('pallet', 267.6, 385.6, 269.6, 387.6)],
      },
      {
        name: 'Security', why: 'the screening monitors; glazed onto the vestibule', loot: 'office-pc',
        rect: [278, 388, 288, 393], kind: 'room', walls: { w: 'glass' },
        things: [T('monitor desk', 280, 388.2, 283.2, 389.1), T('lockers', 287.45, 390.5, 287.95, 392.3, true)],
      },
      {
        name: 'Duty office', why: 'desks, lockers, the key board', loot: 'office-desk, guard lockers',
        rect: [288, 388, 298, 393], kind: 'room',
        things: [
          T('desk', 290, 389.5, 291.6, 390.4), T('desk', 293.5, 390, 295.1, 390.9),
          T('lockers', 297.45, 389.3, 297.95, 391.1, true),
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
        name: 'Lobby', why: 'down the west face: the U stair, reception, waiting benches', loot: 'seized goods cases (loose)',
        rect: [312, 380, 320, 410], kind: 'room', label: [316, 388.6], stair: [312.2, 380.2, 316.2, 385.6, 'U north'],
        things: [
          T('reception desk', 316.4, 392, 317.5, 396.1),
          T('bench', 312.6, 401, 313.3, 403.3), T('bench', 312.6, 404.5, 313.3, 406.8),
          T('seized goods case', 318.6, 400, 319.8, 401.2), T('water cooler', 319.5, 381, 319.9, 381.4),
        ],
      },
      {
        name: 'Inspectors\' office', why: 'desk blocks, the shift board, a scan console', loot: 'office-desk, office-intel',
        rect: [320, 380, 338, 390], kind: 'room',
        things: [
          T('desk block', 323, 382, 326.2, 383.8), T('desk block', 329, 382, 332.2, 383.8), T('desk block', 323, 386, 326.2, 387.8),
          T('console', 334.5, 380.1, 337.1, 381), T('filing', 337.35, 383, 337.95, 383.5), T('filing', 337.35, 383.6, 337.95, 384.1),
        ],
      },
      {
        name: 'Seizure cage', why: 'double height, mesh onto the lobby: tagged crates, the haul on a table', loot: 'seized-goods; smugglers-haul (loose)',
        rect: [320, 390, 331, 402], kind: 'room', walls: { w: 'mesh' },
        things: [
          T('roll cage', 330.15, 391, 330.95, 391.9, true), T('roll cage', 330.15, 392.3, 330.95, 393.2, true), T('roll cage', 330.15, 393.6, 330.95, 394.5, true),
          T('crate', 323, 391, 324.7, 392.1), T('crate', 326.5, 398, 328.2, 399.1), T('pallet', 327.5, 391.5, 329.5, 393.5),
          T('haul table', 323, 399.5, 324.8, 400.2),
        ],
      },
      {
        name: 'Evidence store', why: 'sealed evidence on shelves, the cataloging table', loot: 'records-cabinet, smuggler-bag',
        rect: [331, 390, 338, 402], kind: 'room',
        things: [
          T('evidence', 337.45, 392, 337.95, 393.2, true), T('evidence', 337.45, 393.6, 337.95, 394.8, true), T('evidence', 337.45, 395.2, 337.95, 396.4, true),
          T('evidence', 331.05, 398, 331.55, 399.2, true), T('cataloging table', 333.5, 396.5, 335.3, 397.7),
        ],
      },
      {
        name: 'Clearance office', why: 'agents\' desks, forms and stamps, the counter to the lobby', loot: 'office-desk',
        rect: [320, 402, 329, 410], kind: 'room',
        things: [T('desk', 322, 404.5, 323.6, 405.4), T('desk', 325, 404.5, 326.6, 405.4), T('desk', 322, 407.5, 323.6, 408.4), T('filing', 328.35, 402.3, 328.95, 402.8), T('filing', 328.35, 402.9, 328.95, 403.4)],
      },
      {
        name: 'Supervisor', why: 'desk, meeting table, the seizure ledger', loot: 'executive-desk',
        rect: [329, 402, 338, 410], kind: 'room',
        things: [T('desk', 334.5, 404, 336.1, 404.9), T('meeting table', 331, 407, 333.4, 408.2), T('bookcase', 337.45, 406, 337.95, 409.1, true)],
      },
    ],
  },
  {
    name: `Upper floor (+${FLOOR} m)`,
    doors: [
      D(285, 390.5, 1, 'z'), D(290, 393, 0.9, 'x'),
      D(282.5, 402, 0.9, 'x', 'locked'), // the director's door, on the gallery in sight of both stairs' heads and the bridge
      D(267, 405, 0.9, 'x'), D(272, 408.5, 0.9, 'z'), D(276.5, 405, 0.9, 'x'), D(284.5, 405, 0.9, 'x'),
      D(262, 409, 1, 'z', 'outside'), // the fire escape, down the west face
      D(293, 405, 1, 'x'), D(288, 408.5, 0.9, 'z'),
      D(298, 398, 1.6, 'z', 'open'), D(312, 398, 1.6, 'z', 'open'), // the bridge
      D(320, 385, 1, 'z'), // intelligence
      D(334.5, 390, 1, 'x'), // scanner control, through intelligence
      D(320, 406, 1, 'z'), // the conference room
    ],
    rooms: [
      H('gallery over the front rooms, windows on the road', [262, 388, 285, 393]),
      H('gallery', [262, 393, 267, 402], { stairs: [[262.4, 394, 264.8, 401, 'south']] }),
      H('gallery', [262, 402, 288, 405]),
      H('gallery: the bridge comes in', [288, 393, 298, 405], { stairs: [[292.6, 393.2, 298, 397.2, 'U east']] }),
      { name: '', why: 'open to the Long Room', loot: '', rect: [267, 393, 288, 397], kind: 'void', things: [] },
      { name: '', why: '', loot: '', rect: [267, 397, 280, 402], kind: 'void', things: [] },
      { name: '', why: '', loot: '', rect: [285, 397, 288, 402], kind: 'void', things: [] },
      {
        name: 'Director', why: 'locked; no outside wall', loot: 'office-safe (vault), executive-desk',
        rect: [280, 397, 285, 402], kind: 'room', key: true,
        things: [T('desk', 283.6, 397.5, 284.9, 399.9), T('safe', 284, 401, 284.8, 401.8), T('armchair', 280.3, 397.3, 281.2, 398.1)],
      },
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
        name: 'Records', why: 'shelving, the reading table', loot: 'records-cabinet, intel-files',
        rect: [272, 405, 281, 412], kind: 'room',
        things: [
          T('shelving', 273.5, 408.5, 276.6, 409.5, true), T('shelving', 277.5, 411.45, 280.6, 411.95, true),
          T('reading table', 277.5, 407, 279.3, 407.9),
          T('filing', 280.35, 405.3, 280.95, 405.8), T('filing', 280.35, 405.9, 280.95, 406.4),
        ],
      },
      {
        name: 'Break room', why: 'kitchen run, table, vending machine', loot: 'coat-pockets',
        rect: [281, 405, 288, 412], kind: 'room',
        things: [T('kitchen run', 287.4, 407, 288, 409.4), T('table', 282.5, 408.5, 284.3, 409.3), T('vending', 281.1, 411.1, 282.1, 411.9, true)],
      },
      {
        name: 'Officers\' floor', why: 'desk blocks, the board', loot: 'office-desk, office-intel',
        rect: [285, 388, 298, 393], kind: 'room',
        things: [T('desk block', 287, 389.2, 290.2, 391), T('desk block', 292, 389.2, 295.2, 391), T('filing', 297.35, 388.3, 297.95, 388.8), T('filing', 297.35, 388.9, 297.95, 389.4)],
      },
      {
        name: 'Briefing room', why: 'projector screen, rows of chairs', loot: '',
        rect: [288, 405, 298, 412], kind: 'room',
        things: [T('screen', 297.85, 406.5, 297.95, 410.5), T('chairs', 291, 406.5, 292, 410.5), T('chairs', 293.5, 406.5, 294.5, 410.5), T('lectern', 296, 408, 296.6, 408.6)],
      },
      { name: 'Bridge', why: 'enclosed, glazed both sides; cover staggered', loot: '', rect: BRIDGE, kind: 'bridge', walls: { n: 'glass', s: 'glass' },
        things: [T('crates', 300, 396.6, 301.7, 397.7), T('fallen shelving', 304, 398.9, 305.8, 399.4), T('barricade', 308.5, 396.6, 310.1, 397.5)] },
      {
        name: 'Upper lobby', why: 'the stair arrives, the bridge comes in; glazed down into the cage', loot: '',
        rect: [312, 380, 320, 410], kind: 'room', label: [316, 388.6], stair: [312.2, 380.2, 316.2, 385.6, 'U north'], walls: { e: 'glass' },
        things: [T('couch', 312.2, 402, 313.1, 403.5), T('couch', 312.2, 405, 313.1, 406.5), T('notice board', 319.9, 386.5, 320, 389)],
      },
      {
        name: 'Intelligence', why: 'the ops table, case boards', loot: 'office-intel, intel-files',
        rect: [320, 380, 338, 390], kind: 'room',
        things: [T('ops table', 325, 384, 328.1, 385.4), T('desk block', 331, 382, 334.2, 383.8), T('case board', 323, 380, 326, 380.1), T('filing', 337.35, 386, 337.95, 386.5), T('filing', 337.35, 386.6, 337.95, 387.1)],
      },
      { name: '', why: 'the cage below, double height', loot: '', rect: [320, 390, 331, 402], kind: 'void', things: [] },
      {
        name: 'Scanner control', why: 'the X-ray consoles, the scan wall', loot: 'office-pc',
        rect: [331, 390, 338, 402], kind: 'room',
        things: [T('console', 334, 393, 336.6, 393.9), T('console', 334, 397, 336.6, 397.9), T('scan wall', 337.9, 394, 338, 397)],
      },
      {
        name: 'Conference room', why: 'the long table, the screen', loot: '',
        rect: [320, 402, 338, 410], kind: 'room',
        things: [T('conference table', 325, 405.4, 331.4, 406.6), T('screen', 337.85, 404, 337.95, 408)],
      },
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
    const m = ['room', 'restroom'].includes(r.kind) ? measure({ rect: r.rect, things: r.things, stair: r.stair, doors }) : null;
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
const FILL = { yard: '#f7f7f4', room: '#e3d6b4', restroom: '#c9d3b2', hall: '#f4f2ec', void: '#8d939a', bridge: '#dfe7ee', key: '#d9b1a6', public: '#eceae2' };
const DOOR = { door: '#e8842c', open: '#f2c38f', outside: '#c0392b', hatch: '#b07cc6', locked: '#7a2e2e', gate: '#555' };
const EDGE = { glass: '#3d8fd1', bars: '#555', mesh: '#777', counter: '#b07cc6', 'no window north of the bridge': '#c0392b' };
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
  s += `<text x="${px(340)}" y="${py(396)}" font-size="12" fill="#777" text-anchor="middle" transform="rotate(90 ${px(340)} ${py(396)})">blank east wall; the dock road and the jammed bridge beyond</text>`;
  for (const r of list) {
    const fill = r.key ? FILL.key : r.name === 'Long Room' ? FILL.public : FILL[r.kind];
    s += R(r.rect, `fill="${fill}" stroke="#2b2d31" stroke-width="${r.kind === 'void' ? 1 : r.kind === 'yard' ? 0 : 3}"`);
    const [x0, z0, x1, z1] = r.rect;
    for (const [edge, what] of Object.entries(r.walls ?? {})) {
      const seg = { n: [x0, z0, x1, z0], s: [x0, z1, x1, z1], w: [x0, z0, x0, z1], e: [x1, z0, x1, z1] }[edge];
      const dash = what === 'glass' ? '' : 'stroke-dasharray="6 4"';
      s += `<line x1="${px(seg[0])}" y1="${py(seg[1])}" x2="${px(seg[2])}" y2="${py(seg[3])}" stroke="${EDGE[what]}" stroke-width="5" ${dash}/>`;
    }
    for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#8a8f96' : '#b9bec4'}" stroke="#555" stroke-width="1"`);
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
      for (let q = c + 0.28; q < e; q += 0.28) s += R([a, q, d, q + 0.03], 'fill="#3572b0"');
      s += `<text x="${px((a + d) / 2)}" y="${py((c + e) / 2)}" font-size="10" fill="#3572b0" font-weight="700" text-anchor="middle" transform="rotate(90 ${px((a + d) / 2)} ${py((c + e) / 2)})">stair, up to the ${up}</text>`;
    }
    if (r.breaks.length) notes.push(`${r.name}: ${r.breaks.join(', ')}`);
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
    if (r.kind === 'void' || (r.kind === 'hall' && !r.name)) {
      if (r.kind === 'void') s += Tx(cx, cy, r.why, 11, 'fill="#fff"');
      else if (r.why.startsWith('vestibule')) s += Tx(cx, cy + 4, r.why, 10, 'fill="#777"');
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
  s += R(HOUSE, 'fill="#c9b48a" stroke="#2b2d31" stroke-width="2"') + R(ANNEX, 'fill="#c9b48a" stroke="#2b2d31" stroke-width="1.5"') + R(SHED, 'fill="#a9b4bf" stroke="#2b2d31" stroke-width="2"') + R(BRIDGE, 'fill="#3d8fd1"');
  s += `<text x="${px(280)}" y="${py(401)}" font-size="12" text-anchor="middle" font-weight="700">house</text><text x="${px(322)}" y="${py(397)}" font-size="12" text-anchor="middle" font-weight="700">seizures</text>`;
  s += `<line x1="${px(338)}" y1="${py(380)}" x2="${px(338)}" y2="${py(412)}" stroke="#c0392b" stroke-width="4"/><text x="${px(352)}" y="${py(404)}" font-size="10" fill="#c0392b">blank east wall</text>`;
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
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray: tall furniture (eye-height cover). Light gray: low. Doors: orange inside, red outside, pale orange open, purple the counter's vault-over hatches, dark red locked, gray barred or mesh gates.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Wall lines: blue glass; gray dashed bars or mesh; red dashed: no window there. Pink: the key room. Brown text: loot blends.</text>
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
