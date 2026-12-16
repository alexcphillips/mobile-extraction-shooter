// The Port's Customs Office (roadmap PT-5), used by gen-port.mjs: two buildings either side
// of a search yard, joined by a bridge (the user's call: every room its own identity and its
// reason to be there; a building too big to fill that way is split or made smaller). Built
// in map coordinates (square to the map, as the image) and moved whole, at the Dorms' storey
// heights (scripts/port-barracks.mjs), so the feature stair fits.
//
// - The Inspection Shed (west, industrial): the primary way in from the west. The breach
//   from the Substation comes into its hall between two examination docks of seized cargo;
//   a truck and a van are in the lane, the gantry over it. A gallery runs along the hall's
//   east side over the walkway, up a steel stair; its door opens onto the lean-to's roof,
//   and from there the bridge crosses the yard to the Customs House's upper floor. The
//   lean-to below: the seized goods store (mesh cages, the weapons cage), the evidence lab,
//   and the drivers' room, glazed onto the hall, out to the yard.
// - The yard between them, crossed overhead by the bridge: exposed, a 3.6 m drop.
// - The Customs House (east, civic, two storeys), laid out round its Long Room (the
//   customs house's public hall, double height) with halls along its outside walls, large
//   windows down them, and the rooms in the middle, each with two or more ways in:
//   - Ground: the entrance hall at the front (the front desks, the screening lane, the
//     seized-goods displays), the Long Room through its arch (the duty office's counter
//     hatches, the public restrooms), custody off the west hall (the sally port from the
//     yard door, barred cells with the prisoners' property store behind, the interview room under the observation room's one-way glass),
//     the staff lockers, the firearms supply room (its cage and issue counter), the duty
//     office, the security room glazed onto the entrance hall, the mess.
//   - Upstairs: halls round three sides again, the briefing room, the seized cash room
//     (glazed onto the west hall and the Long Room), the conference room, intelligence, and
//     the gallery over the Long Room's north end, where the stair arrives. The director's
//     office opens off the gallery by one locked door (a key room, level-design principle
//     3), the stair's landing clear in front of it: between the bridge's way in (west) and the east
//     routes, in sight of the stair, both links and the Long Room. It has no outside wall.
//   - The roof of the front rooms is a terrace over the avenue, from the upper halls' ends
//     and a fire escape up the east face.
//
// Every way up (level-design principles 1, 2, 7), all followed by the AI:
// - the shed's gallery stair; the gallery is a perch over the hall, its rail a 3.6 m drop.
// - the lean-to's roof and the bridge: a route, exposed to the yard both ways.
// - the Long Room's stair to the gallery, set back from the front doors.
// - the fire escape to the terrace on the house's east face.
//
// Loot is the user's but for the director's vault safe and his key's three loose spots.
import { readFileSync } from 'node:fs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { FLOOR, G, TYPES as DORM_TYPES, U, UT, shared } from './port-barracks.mjs';

const ided = (id, node) => ({ id, ...node });

// The shed: its hall x 169.2..190, its lean-to x 190..198. The yard x 198..216. The house.
const SX0 = 169.2;
const HX = 190; // the hall's east wall
const SX1 = 198;
const SZ0 = 81;
const SZ1 = 124.65;
const HX0 = 216;
const HX1 = 256;
const HZ0 = 82;
const HZ1 = 124.65;
/** The upper floor's south edge: the front rooms below it are one storey, the terrace on top. */
const UZ1 = 113;
/** The Long Room (x0, z0, x1, z1), double height. */
const LR = [229, 92, 243, UZ1];
/** The gallery over its north end, at U, and the stair onto its south edge. */
const LGAL = [229, 92, 243, 99];
const LSTAIR_X = 239.5;
/** The fire escape up the east face onto the terrace: its flight (z) and landing. */
const FIRE = { x: [256.25, 257.55], foot: 106.5, top: 111.7, landing: [111.7, 115] };
/** The building's middle as it was first laid out, pinned so a new outline doesn't move it. */
export const CUSTOMS_MIDDLE = [209.5, 94.95];
/** The director's office key (content/items). */
export const DIRECTOR_KEY = 'customs-director-key';

const YELLOW = '#c9a227'; // safety yellow: the shed's rails
const DARK = '#3d4148'; // stair rails, columns
const GRATE = '#5d6166'; // steel stairs, the gallery and bridge decks
const ROOF = '#7d7a72';
export const SHED = '#8e9590'; // the shed's cladding, apart from the house's stone
const BRASS = '#c8a24b';

/** The shed's gallery (x0, z0, x1, z1) at U, and its stair (climbs −z onto its south end). */
const GALLERY = [185.5, 96, HX - 0.1, 114];
const GSTAIR = { x: [185.6, 187.1], foot: 119.2, top: 114 };
/**
 * The bridge (z), at U: enclosed, glazed down both sides, from the shed hall's gallery door
 * over the lean-to's roof and across the yard to the house's west hall.
 */
const BRIDGE = [104.75, 109.75];
/** The frame, for the outside's builder (port-customs-exterior.mjs). */
export const CUSTOMS_FRAME = { SX0, HX, SX1, SZ0, SZ1, HX0, HX1, HZ0, HZ1, UZ1, LR, BRIDGE };
const BZ = (BRIDGE[0] + BRIDGE[1]) / 2;

/** Opening types: the Dorms' and this building's own. */
const TYPES = {
  ...DORM_TYPES,
  steel: { w: 1, h: 2.1, leaf: true, steel: true }, // custody and secure doors
  cell: { w: 0.9, h: 2.1, leaf: true, steel: true },
  entrance: { w: 2.4, h: 2.6, leaf: true, steel: true },
  sdoor: { w: 1.4, h: 2.3, leaf: true, steel: true }, // steel outside doors
  drive: { w: 6, h: 4.6 }, // the drive-through, its shutters up
  roller: { w: 3.5, h: 3 }, // a loading door, its shutter up
  bay: { w: 2.6, h: 2.8 },
  iglass: { w: 2, y: 0.9, h: 1.3, glass: true }, // inside glazing
  bars: { w: 0.9, y: 0.15, h: 1.95, bars: true }, // a cell's barred front
  hatch: { w: 1.4, y: 0.95, h: 1 }, // counter hatches: vault through, player only
  arch6: { w: 6, h: 3 }, // the Long Room's arch from the entrance hall
};

/**
 * The plan, floor by floor. Rooms: id → [x0, z0, x1, z1, kind, { noWin, tall, hall }] (tall
 * rooms run both storeys; halls get large windows). out: [room, side, at, type] (side n −z,
 * s +z, w −x, e +x). links: [a, b, type, at, w?] through their shared wall. furn: [prefab, x,
 * z, yaw, extra?] or [prefab, '@side', room, at, extra?] against that wall of that room;
 * extra.y lifts it.
 */
const PLAN = {
  floors: [
    {
      rooms: {
        // the shed
        hall: [SX0, SZ0, HX, SZ1, 'inspection hall', { tall: true }],
        store: [HX, SZ0, SX1, 101, 'seized goods store', { noWin: ['n', 'e'] }],
        lab: [HX, 101, SX1, 111, 'evidence lab'],
        drv: [HX, 111, SX1, SZ1, "drivers' room"],
        // the house: its halls along the outside walls
        wh: [HX0, HZ0, 219, HZ1, 'west hall', { hall: true }],
        nh: [219, HZ0, 253, 85, 'north hall', { hall: true }],
        eh: [253, HZ0, HX1, HZ1, 'east hall', { hall: true }],
        // the Long Room and the front
        lr: [...LR, 'Long Room', { tall: true }],
        ent: [227, UZ1, 245, HZ1, 'entrance hall'],
        sec: [219, UZ1, 227, HZ1, 'security room'],
        mess: [245, UZ1, 253, HZ1, 'mess'],
        // custody (west)
        // four barred cells on the passage, the prisoners' property store behind them
        cella: [222.9, 85, 226.5, 87.25, 'cell'],
        cellb: [222.9, 87.25, 226.5, 89.5, 'cell'],
        cellc: [222.9, 89.5, 226.5, 91.75, 'cell'],
        celld: [222.9, 91.75, 226.5, 94, 'cell'],
        prop: [219, 85, 222.9, 94, 'property store'],
        int: [219, 94, 226.5, 99.5, 'interview room'],
        obs: [219, 99.5, 226.5, 104, 'observation room'],
        cpass: [226.5, 85, 229, 104, 'custody passage'],
        cdesk: [219, 104, 229, UZ1, 'custody desk'],
        // the middle north and east
        lockers: [229, 85, 243, 92, 'locker room'],
        arms: [243, 85, 253, 97, 'firearms supply'],
        rlobby: [243, 97, 246, 104, 'restroom lobby'],
        wcm: [246, 97, 253, 100.5, "men's restroom"],
        wcw: [246, 100.5, 253, 104, "women's restroom"],
        duty: [243, 104, 253, UZ1, 'duty office'],
      },
      links: [
        ['hall', 'store', 'bay', 92],
        ['hall', 'lab', 'door', 104],
        ['hall', 'drv', 'steel', 114],
        ['hall', 'drv', 'iglass', 118.5],
        ['store', 'lab', 'door', 192.5],
        ['lab', 'drv', 'door', 192.5],
        // the halls meet at the corners
        ['wh', 'nh', 'gap', 83.5, 2.2],
        ['nh', 'eh', 'gap', 83.5, 2.2],
        // custody: in from the west hall (the yard door's sally port), out to the north hall
        ['wh', 'cdesk', 'steel', 108.5],
        ['cdesk', 'cpass', 'steel', 227.75],
        ['nh', 'cpass', 'steel', 227.75],
        ['cpass', 'cella', 'cell', 85.65],
        ['cpass', 'cella', 'bars', 86.6],
        ['cpass', 'cellb', 'cell', 87.9],
        ['cpass', 'cellb', 'bars', 88.85],
        ['cpass', 'cellc', 'cell', 90.15],
        ['cpass', 'cellc', 'bars', 91.1],
        ['cpass', 'celld', 'cell', 92.4],
        ['cpass', 'celld', 'bars', 93.35],
        ['wh', 'prop', 'steel', 90],
        ['prop', 'int', 'door', 221],
        ['cpass', 'int', 'door', 96.75],
        ['cpass', 'obs', 'door', 101.75],
        ['obs', 'int', 'iglass', 222.75],
        // lockers, between the north hall and the Long Room
        ['nh', 'lockers', 'door', 232],
        ['nh', 'lockers', 'door', 240],
        ['lockers', 'lr', 'door', 236],
        // firearms: from the north hall and the east hall
        ['nh', 'arms', 'steel', 248],
        ['eh', 'arms', 'steel', 91],
        // the restrooms off the Long Room, by one lobby
        ['lr', 'rlobby', 'door', 100.5],
        ['rlobby', 'wcm', 'door', 98.75],
        ['rlobby', 'wcw', 'door', 102.25],
        // the duty office: its hatches and gate onto the Long Room, its door to the east hall
        ['lr', 'duty', 'hatch', 107],
        ['lr', 'duty', 'hatch', 110],
        ['lr', 'duty', 'door', 112.2],
        ['eh', 'duty', 'door', 108.5],
        // the front
        ['ent', 'lr', 'arch6', 236],
        ['wh', 'sec', 'door', 118],
        ['sec', 'ent', 'door', 122.2],
        ['sec', 'ent', 'iglass', 117, 3],
        ['eh', 'mess', 'door', 118],
        ['mess', 'duty', 'door', 249],
      ],
      out: [
        ['hall', 's', 181.5, 'drive'],
        ['hall', 'n', 181.5, 'drive'],
        ['hall', 'w', 101, 'big'],
        ['hall', 's', 173, 'sdoor'],
        ['store', 'e', 87.5, 'roller'],
        ['drv', 'e', 118, 'sdoor'],
        ['wh', 'w', BZ, 'sdoor'], // the yard door
        ['nh', 'n', 236, 'sdoor'], // the service door
        ['eh', 'e', 100, 'sdoor'], // the staff car park's door
        ['ent', 's', 236, 'entrance'],
      ],
      furn: [
        // the seized goods store's open floor (the cages are below)
        ['crate-pallet', 191.2, 83.5, 0],
        ['stock-wrapped', 192.5, 83.5, 0],
        ['pallet-jack', 192, 97, 0],
        ['metal-shelving', '@n', 'store', 194],
        // the evidence lab, where seizures are tested: an island of lab benches, a bench on
        // the north wall, fume hoods on the south, the sealed evidence on its shelves
        ['lab-bench', 194.3, 105.6, 0],
        ['lab-bench', 194.3, 106.4, 180],
        ['lab-bench', '@n', 'lab', 195.8],
        ['fume-hood', '@s', 'lab', 195.2],
        ['fume-hood', '@s', 'lab', 196.9],
        ['evidence-shelf', '@w', 'lab', 108.5],
        ['evidence-shelf', '@w', 'lab', 109.75],
        ['medical-cart', 191.4, 106.5, 90],
        // the drivers' room: the seats facing the hall's glass, a table, the machine
        ['waiting-seats', 192.5, 118.5, 90],
        ['table-and-chairs', 195.5, 115, 0],
        ['vending-machine', '@e', 'drv', 122.5],
        ['water-cooler', 191, 123.9, 0],
        ['notice-board', '@n', 'drv', 196],
        // the entrance hall: the screening lane inside the doors, the two front desks either
        // side of the arch, waiting seats, the tables bags are opened on
        ['metal-detector-arch', 236, 120.6, 0],
        ['conveyor-belt', 238.4, 120.6, 90],
        ['reception-desk', 231.3, 116.4, 0],
        ['reception-desk', 240.7, 116.4, 0],
        ['office-chair', 231.3, 115.3, 0],
        ['office-chair', 240.7, 115.3, 0],
        ['waiting-seats', 228.6, 119, 90],
        ['folding-table', 243.9, 118.5, 90],
        ['folding-table', 243.9, 121.5, 90],
        ['potted-plant', 227.6, 124, 0],
        ['potted-plant', 244.4, 124, 0],
        // the Long Room: the counters' queue seats, standing desks to fill in forms, the
        // tariff board on its axis, the crest in the floor
        ['clearance-counter', 232, 104.5, 90],
        ['clearance-counter', 232, 109.5, 90],
        ['waiting-seats', 236, 111, 0],
        ['digital-billboard', 234.39, 103, 0],
        ['digital-billboard', 236.81, 103, 0],
        // custody: the desk facing the sally port, property lockers, the bench
        ['reception-desk', 223, 108.5, -90],
        ['office-chair', 224.1, 108.5, -90],
        ['locker-bank', '@s', 'cdesk', 221],
        ['locker-bank', '@s', 'cdesk', 225.5],
        ['locker-bench', '@w', 'cdesk', 111.6],
        ['notice-board', '@n', 'cdesk', 221],
        ['cell-bench', 224.1, 85.55, 0],
        ['cell-bench', 224.1, 87.8, 0],
        ['cell-toilet', 223.4, 86.75, 90],
        ['cell-toilet', 223.4, 89, 90],
        ['interview-table', 222.75, 96.8, 90],
        ['metal-desk', 222.75, 100.05, 0],
        ['office-chair', 222.75, 101, 180],
        // the locker room: banks back to back, benches
        ['locker-bank', 233, 88.2, 0],
        ['locker-bank', 233, 88.75, 180],
        ['locker-bank', 239, 88.2, 0],
        ['locker-bank', 239, 88.75, 180],
        ['locker-bench', 236, 86.6, 0],
        ['locker-bench', 236, 90.4, 0],
        // the firearms supply room: the cleaning bench, the clearing barrel and kit on the
        // issue side (the cage is below)
        ['workbench', '@e', 'arms', 87],
        ['steel-barrel', 250.5, 93, 0],
        ['ammo-can-stack', 251.6, 95.8, 0],
        ['rifle-case-stack', 249, 96.3, 0],
        // the duty office: the clerks' desks back from the hatches, files
        ['metal-desk', 247.5, 106.6, 0],
        ['metal-desk', 247.5, 110.4, 180],
        ['office-chair', 247.5, 107.6, 180],
        ['office-chair', 247.5, 109.4, 0],
        ['bookcase-tall', '@n', 'duty', 249.6],
        ['metal-shelving', '@s', 'duty', 245.6],
        // the restroom lobby
        ['water-cooler', 243.5, 103.5, 0],
        // the security room: the CCTV wall and its desk, the briefing table, lockers
        ['cctv-wall', '@w', 'sec', 114.8, { y: 0.9 }],
        ['monitor-desk', 219.55, 114.8, 90],
        ['office-chair', 220.6, 114.8, -90],
        ['ops-table', 223.5, 120, 90],
        ['locker-bank', '@s', 'sec', 221],
        // the mess: the kitchen on the east wall, tables, the sofa and TV
        ['kitchen-run', '@e', 'mess', 120.4],
        ['kitchen-run', '@e', 'mess', 122.85],
        ['fridge-v2', '@e', 'mess', 115.4],
        ['table-and-chairs', 248, 116.5, 0],
        ['table-and-chairs', 248, 120.3, 0],
        ['tv-unit', '@w', 'mess', 121],
        ['couch', 248.6, 124.1, 180],
        ['vending-machine', '@n', 'mess', 246.4],
        // (ids go by a piece's place in this list, and the loot pass names some: add at the end)
        ['cell-bench', 224.1, 90.05, 0],
        ['cell-bench', 224.1, 92.3, 0],
        ['cell-toilet', 223.4, 91.25, 90],
        ['cell-toilet', 223.4, 93.5, 90],
        // the property store: what was on the prisoners, tagged and shelved
        ['evidence-shelf', '@e', 'prop', 86],
        ['evidence-shelf', '@e', 'prop', 87.3],
        ['evidence-shelf', '@w', 'prop', 86],
        ['evidence-shelf', '@w', 'prop', 87.3],
        ['deposit-boxes', '@e', 'prop', 91, { id: 'customs-prop-boxes' }],
        ['duffle-bag', 219.6, 88.6, 80, { id: 'customs-prop-bag' }],
        ['suitcase', 219.55, 92.6, 90, { id: 'customs-prop-case' }],
        // the interview room: the witness's chair, the files, the kit
        ['folding-chair', 219.6, 95.6, 90],
        ['filing-cabinet', '@e', 'int', 98.9],
        ['water-cooler', '@e', 'int', 94.4],
        // the observation room: the recorders, the cells' cameras and their desk, the files
        ['server-rack', '@w', 'obs', 100.3],
        ['server-rack', '@w', 'obs', 101.1],
        ['cctv-wall', '@s', 'obs', 221.6, { y: 1.15 }],
        ['monitor-desk', 221.6, 103.15, 180],
        ['office-chair', 221.6, 102, 0],
        ['couch', '@s', 'obs', 224.6],
        ['filing-cabinet', '@n', 'obs', 225.9],
        ['coat-rack', '@n', 'obs', 220.4],
        // the duty office: the cashier's files behind the hatches, goods held for duty
        null, // the safe, taken out (the user: one safe a place)
        ['filing-cabinet', '@n', 'duty', 245.9],
        ['filing-cabinet', '@n', 'duty', 246.5],
        ['metal-desk', 252.2, 111.3, -90, { id: 'customs-duty-cash-desk' }],
        ['metal-shelving', '@e', 'duty', 106.3],
        ['stock-cartons', 251.8, 104.9, 0],
        ['suitcase', 246.9, 112.3, 170, { id: 'customs-duty-case' }],
        ['notice-board', '@e', 'duty', 109.9],
        ['floor-rug', 247.5, 108.5, 90, { y: 0.04, colors: { rug: '#5a3f42', border: '#b7b0a2' } }],
        ['mail-pigeonholes', '@s', 'duty', 247.2, { y: 1.1 }],
      ],
    },
    {
      rooms: {
        uwh: [HX0, HZ0, 219, UZ1, 'west hall', { hall: true }],
        unh: [219, HZ0, 253, 85, 'north hall', { hall: true }],
        ueh: [253, HZ0, HX1, UZ1, 'east hall', { hall: true }],
        bridge: [HX, BRIDGE[0], HX0, BRIDGE[1], 'bridge', { hall: true }],
        // over the shed's lean-to, between the hall's gallery and the bridge: where the trucks'
        // X-ray scans are read
        scan: [HX, 96, SX1, BRIDGE[0], 'scanner control room', { noWin: ['n'] }],
        brief: [219, 85, 235, 92, 'briefing room'],
        dir: [235, 85, 243, 92, "director's office"],
        conf: [243, 85, 253, 95, 'conference room'],
        wlink: [219, 92, 229, 95, 'west link'],
        elink: [243, 95, 253, 99, 'east link'],
        cash: [219, 95, 229, UZ1, 'seized cash room'],
        intel: [243, 99, 253, UZ1, 'intelligence room'],
      },
      links: [
        ['bridge', 'uwh', 'arch', BZ],
        ['bridge', 'scan', 'door', 194],
        ['uwh', 'unh', 'gap', 83.5, 2.2],
        ['unh', 'ueh', 'gap', 83.5, 2.2],
        ['uwh', 'brief', 'door', 88.5],
        ['unh', 'brief', 'door', 226],
        ['uwh', 'wlink', 'gap', 93.5, 2.2],
        ['uwh', 'cash', 'door', 103],
        ['uwh', 'cash', 'iglass', 99],
        ['uwh', 'cash', 'iglass', 109],
        ['wlink', 'cash', 'door', 224],
        ['unh', 'conf', 'door', 248],
        ['ueh', 'conf', 'door', 90],
        ['conf', 'elink', 'door', 248],
        ['ueh', 'elink', 'gap', 97, 2.2],
        ['elink', 'intel', 'door', 248],
        ['ueh', 'intel', 'door', 106],
      ],
      out: [
        ['uwh', 's', 217.5, 'door'], // onto the terrace
        ['ueh', 's', 254.5, 'door'],
      ],
      furn: [
        // the scanner control room: the operators' console facing the scan on the north wall,
        // the manifest desk at the yard windows, the image server, flagged scans pinned up
        ['scan-display-wall', '@n', 'scan', 194, { y: 1.0 }],
        ['scanner-console', 194, 98.4, 0],
        ['office-chair', 193.2, 99.6, 180],
        ['office-chair', 194.8, 99.6, 180],
        ['metal-desk', '@e', 'scan', 102.2],
        ['office-chair', 196.6, 102.2, 90],
        ['server-rack', '@w', 'scan', 104],
        ['ups-cabinet', '@n', 'scan', 191.2],
        ['metal-shelving', '@n', 'scan', 197.1],
        ['notice-board', '@s', 'scan', 191.6],
        // briefing: the projector's screen on the east wall, the lectern by it, the boards
        ['projector-screen', '@e', 'brief', 88.5, { y: 0.75 }],
        ['notice-board', '@n', 'brief', 222],
        ['notice-board', '@n', 'brief', 230],
        ['lectern', 233.4, 86.1, -90],
        // the seized cash room: counting tables in two rows, the count desks, shelves of
        // strapped bricks, the cage of pallets, bag cages waiting by the wall
        ['cash-counting-table', 221.6, 99.2, 0],
        ['cash-counting-table', 226.2, 99.2, 0],
        ['cash-counting-table', 223.5, 103.05, 0],
        ['cash-counting-table', 223.5, 103.95, 180],
        ['metal-desk', 220.6, 96.3, 0],
        ['metal-desk', 227.4, 96.3, 0],
        ['office-chair', 220.6, 97.2, 180],
        ['office-chair', 227.4, 97.2, 180],
        ['cash-shelf', '@w', 'cash', 105.4],
        ['cash-shelf', '@w', 'cash', 106.7],
        ['cash-shelf', '@w', 'cash', 111.6],
        ['site-fence', 226.95, 108.8, 0],
        ['site-fence', 224.4, 110.85, 90],
        ['cash-pallet', 226.4, 111.4, 0],
        ['cash-pallet', 228.1, 110.3, 90],
        ['cash-pallet', 221.8, 108.4, 0],
        ['cash-bag-cage', 221, 112.2, 180],
        ['cash-bag-cage', 222.1, 112.2, 180],
        ['notice-board', '@n', 'cash', 227],
        // the conference room: the table, its chairs, the screen
        ['ops-table', 248, 90, 90],
        ['office-chair', 246.6, 89, 90],
        ['office-chair', 246.6, 91, 90],
        ['office-chair', 249.4, 89, -90],
        ['office-chair', 249.4, 91, -90],
        [], // gone; the ids count places
        ['bookcase-tall', '@n', 'conf', 251.2],
        // intelligence: desks in pairs, the screens, the map table, the case wall
        ['metal-desk', 246, 102.6, 180],
        ['metal-desk', 246, 103.4, 0],
        ['metal-desk', 250.3, 102.6, 180],
        ['metal-desk', 250.3, 103.4, 0],
        [],
        ['ops-table', 248, 109.2, 0],
        ['notice-board', '@w', 'intel', 110],
        ['metal-shelving', '@s', 'intel', 245.2],
        ['metal-shelving', '@s', 'intel', 251],
        // the director's office: his desk facing the door, the sofa, his shelves
        ['executive-desk', 239, 87.3, 0],
        ['office-chair', 239, 86.1, 0],
        ['bookcase-tall', '@e', 'dir', 88.5],
        ['couch', 236.2, 90.5, 90],
        ['floor-rug', 239, 89.8, 0],
        ['potted-plant', 242.5, 91.5, 0],
      ],
    },
  ],
};

const floorY = (f) => (f ? [U, UT] : [0, G]);

/** A prefab's solid footprint at yaw 0: [x0, x1, z0, z1] (its collide parts). */
const FOOT = new Map();
function footprint(pf) {
  if (FOOT.has(pf)) return FOOT.get(pf);
  const p = JSON.parse(readFileSync(new URL(`../content/prefabs/${pf}.json`, import.meta.url)));
  const f = [Infinity, -Infinity, Infinity, -Infinity];
  const walk = (nodes, ox, oz) => {
    for (const n of nodes) {
      const [x, , z] = n.pos ?? [0, 0, 0];
      if (n.nodes) {
        walk(n.nodes, ox + x, oz + z);
        continue;
      }
      if (n.collide === false || !n.size) continue;
      let [sx, , sz] = n.size;
      if (n.type === 'cylinder') sx = sz = 2 * (n.radius ?? n.size[0] / 2);
      if (Math.abs(Math.abs(n.yaw ?? 0) - 90) < 1) [sx, sz] = [sz, sx];
      f[0] = Math.min(f[0], ox + x - sx / 2);
      f[1] = Math.max(f[1], ox + x + sx / 2);
      f[2] = Math.min(f[2], oz + z - (sz ?? 0) / 2);
      f[3] = Math.max(f[3], oz + z + (sz ?? 0) / 2);
    }
  };
  walk(p.nodes, 0, 0);
  // drawn-only prefabs (boards, screens) hang on the wall
  if (!Number.isFinite(f[0])) f.splice(0, 4, -0.5, 0.5, -0.05, 0.05);
  FOOT.set(pf, f);
  return f;
}

/** A prefab against a room's wall, its front to the room: its position and yaw. */
function againstWall(pf, [x0, z0, x1, z1], side, at) {
  const [, , fz0] = footprint(pf);
  const gap = 0.13;
  if (side === 'n') return [at, z0 + gap - fz0, 0];
  if (side === 's') return [at, z1 - gap + fz0, 180];
  if (side === 'w') return [x0 + gap - fz0, at, 90];
  return [x1 - gap + fz0, at, -90];
}

/** Spans [a, b] less [s0, s1]. */
const cut = (spans, s0, s1) =>
  spans.flatMap(([u, v]) =>
    [
      [u, Math.min(v, s0)],
      [Math.max(u, s1), v],
    ].filter(([p, q]) => q - p > 1e-6),
  );

/** @param {{ C: Record<string, any> }} h */
export function customsOffice({ C }) {
  const n = [];
  const steel = C.fence;
  const wood = '#7a6048';
  const glass = C['ship-glass'];
  const wallRooms = [];
  const openings = [];
  let breaches = 0;
  let cellBars = 0;
  const put = (pf, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(pf, r2(x), r2(z), { id, ...(yaw ? { yaw } : {}), ...extra }, r2(y)));

  // Every room with walls, both floors, to tell an outside wall from an inside one.
  PLAN.floors.forEach((fl, f) => {
    const [yb, yt] = floorY(f);
    for (const [k, r] of Object.entries(fl.rooms)) {
      if (r[0] >= r[2] || r[1] >= r[3]) throw new Error(`customs floor ${f} ${k}: bad rect`);
      const o = r[5] ?? {};
      wallRooms.push({ r: r.slice(0, 4), yb, yt: o.tall ? UT : yt });
    }
  });
  const inside = (x, z, y) =>
    wallRooms.some(
      ({ r: [x0, z0, x1, z1], yb, yt }) => x > x0 && x < x1 && z > z0 && z < z1 && y > yb && y < yt,
    );

  PLAN.floors.forEach((fl, f) => {
    const [yb] = floorY(f);
    const tag = f ? 'upper' : 'ground';
    const R = fl.rooms;
    const open = (axis, c, at, type, w, name) => {
      const t = TYPES[type];
      if (!t) throw new Error(`customs: no opening type ${type}`);
      const o = { axis, c, at, w: w ?? t.w, y: yb + (t.y ?? 0), h: t.h };
      if (t.glass) o.glass = glass;
      if (t.leaf) o.door = { color: t.steel ? steel : wood, name };
      openings.push(o);
      if (t.bars)
        for (let k = 0; k < 6; k++) {
          const b = at - o.w / 2 + (k + 0.5) * (o.w / 6);
          const id = `customs-cell-bar-${++cellBars}`;
          const e = 0.025;
          const [x, z] = axis === 'x' ? [b, c] : [c, b];
          n.push(ided(id, box(x - e, z - e, x + e, z + e, o.y, o.y + o.h, DARK)));
        }
      if (t.dress) {
        const [x, z] = axis === 'x' ? [at, c] : [c, at];
        put(t.dress, x, z, `customs-breach-${++breaches}`, axis === 'x' ? 0 : 90, yb);
      }
    };
    for (const [a, b, type, at, w] of fl.links) {
      if (!R[a] || !R[b]) throw new Error(`customs ${tag}: no room ${R[a] ? b : a}`);
      const s = shared(R[a], R[b]);
      if (!s) throw new Error(`customs ${tag}: ${a} and ${b} share no wall`);
      const half = (w ?? TYPES[type].w) / 2;
      if (at - half < s.a + 0.1 || at + half > s.b - 0.1)
        throw new Error(
          `customs ${tag}: ${a}–${b} ${type} at ${at} is off their wall ${s.a}..${s.b}`,
        );
      open(s.axis, s.c, at, type, w, `Customs ${tag} ${a}-${b}`);
    }
    for (const [k, side, at, type] of fl.out) {
      const [x0, z0, x1, z1] = R[k];
      const [axis, c] = { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
      open(axis, c, at, type, undefined, `Customs ${k} outside`);
    }
  });

  // The tall halls' own openings at the upper floor. The shed: the gallery's door out onto
  // the lean-to's roof, high windows west either side of the breach. The Long Room: the links
  // onto its gallery from the west and east, the briefing room's door onto it, the
  // director's locked door off it, glass from the cash room and intelligence over it, and
  // slots high in its south wall over the terrace.
  const up = (axis, c, at, w, h, y, o = {}) => openings.push({ axis, c, at, w, y, h, ...o });
  up('z', HX, BZ, 1.2, 2.2, U, { door: { color: steel, name: 'Customs gallery' } });
  // the scanner control room: its door onto the gallery, its glass over the hall
  up('z', HX, 99, 1, 2.1, U, { door: { color: steel, name: 'Customs scanner control' } });
  up('z', HX, 102, 2, 1.3, U + 0.9, { glass });
  for (const at of [88, 114]) up('z', SX0, at, 6, 1.5, 4.5, { glass });
  const [lx0, lz0, lx1, lz1] = LR;
  up('z', lx0, 93.5, 2.2, 2.2, U);
  up('z', lx1, 97, 2.2, 2.2, U);
  up('x', lz0, 231, 1, 2.1, U, { door: { color: wood, name: 'Customs briefing room' } });
  up('x', lz0, 239, 1, 2.1, U, {
    door: { color: steel, name: "Director's office", key: DIRECTOR_KEY },
  });
  up('z', lx0, 106, 3, 1.3, U + 0.9, { glass });
  up('z', lx1, 103, 3, 1.3, U + 0.9, { glass });
  for (const at of [230.6, 241.4]) up('x', lz1, at, 2, 0.6, U + 1.9, { glass });

  // Windows: each room's outside walls (open air beyond them at its height), in the
  // stretches its openings leave. Halls get large ones close together.
  PLAN.floors.forEach((fl, f) => {
    const [yb, yt] = floorY(f);
    const ym = (yb + yt) / 2;
    for (const [x0, z0, x1, z1, kind, o = {}] of Object.values(fl.rooms)) {
      if (o.tall || kind === 'cell') continue;
      for (const [side, axis, c, a, b, out] of [
        ['n', 'x', z0, x0, x1, -0.3],
        ['s', 'x', z1, x0, x1, 0.3],
        ['w', 'z', x0, z0, z1, -0.3],
        ['e', 'z', x1, z0, z1, 0.3],
      ]) {
        if (o.noWin?.includes(side)) continue;
        let free = [];
        for (let t = a + 0.5; t <= b - 0.5 + 1e-6; t += 0.25) {
          const [x, z] = axis === 'x' ? [t, c + out] : [c + out, t];
          if (inside(x, z, ym)) continue;
          if (free.length && t - free.at(-1)[1] < 0.3) free.at(-1)[1] = t;
          else free.push([t, t]);
        }
        for (const p of openings)
          if (p.axis === axis && Math.abs(p.c - c) < 1e-6 && p.y < yt && p.y + p.h > yb)
            free = cut(free, p.at - p.w / 2 - 0.4, p.at + p.w / 2 + 0.4);
        // the fire escape stands against the east hall's wall
        if (axis === 'z' && Math.abs(c - HX1) < 1e-6)
          free = cut(free, FIRE.foot - 1, FIRE.landing[1] + 0.5);
        const [step, wMax, wh] = o.hall ? [4, 3, 1.6] : [5, 2, 1.3];
        for (const [u, v] of free) {
          const len = v - u;
          if (len < 1.4) continue;
          const k = Math.max(1, Math.floor(len / step));
          const w = r2(Math.min(wMax, len / k - 0.6));
          for (let i = 0; i < k; i++)
            openings.push({
              axis,
              c,
              at: r2(u + ((i + 0.5) * len) / k),
              w,
              y: yb + 0.9,
              h: wh,
              glass,
            });
        }
      }
    }
  });

  // The kit colors a whole run of wall as outside if any of it is, so a run that starts
  // outside and carries on between rooms is split where it goes in (as the Ferry Terminal's).
  const edges = { x: new Set(), z: new Set() };
  for (const { r } of wallRooms) {
    edges.x.add(r[0]).add(r[2]);
    edges.z.add(r[1]).add(r[3]);
  }
  const recolor = (w) => {
    if (w.type !== 'wall') return [w];
    const [cx, y0, cz] = w.pos;
    const L = w.size[0];
    const ys = w.size[1] === UT ? [1.7, U + 1.7] : [y0 + w.size[1] / 2];
    const zAxis = w.yaw === 90;
    const at = (t, s) => (zAxis ? [cx + s * 0.3, cz - t] : [cx + t, cz + s * 0.3]);
    const runs = [];
    for (let t = -L / 2 + 0.25; t < L / 2; t += 0.5) {
      const o = ys.some((ym) => [-1, 1].some((s) => !inside(...at(t, s), ym)));
      if (runs.length && runs.at(-1).o === o) runs.at(-1).b = t;
      else runs.push({ o, a: t, b: t });
    }
    const shed = cx < SX1 + 0.2;
    const color = (o) => (o ? (shed ? SHED : C.customs) : y0 > 1 ? C.offices : C['ship-inside']);
    if (runs.length === 1) return [{ ...w, color: color(runs[0].o) }];
    const corners = [...(zAxis ? edges.z : edges.x)].map((v) => (zAxis ? cz - v : v - cx));
    const cuts = runs.slice(1).map((r, i) => {
      const mid = (runs[i].b + r.a) / 2;
      return corners.reduce((p, q) => (Math.abs(q - mid) < Math.abs(p - mid) ? q : p));
    });
    const ends = [-L / 2, ...cuts, L / 2];
    // Pieces are cut at rounded world positions, so neighbors meet exactly (rounding each
    // piece's middle and length apart left centimeter overlaps that tore).
    const world = (t) => r2(zAxis ? cz - t : cx + t);
    const r3 = (v) => Math.round(v * 1000) / 1000;
    return runs.map((r, i) => {
      const [a, b] = [ends[i], ends[i + 1]];
      const ops = (w.openings ?? []).filter((o) => o.along > a && o.along < b);
      for (const o of ops)
        if (o.along - o.width / 2 < a || o.along + o.width / 2 > b)
          throw new Error(`customs: an opening straddles a wall's color change at ${cx}, ${cz}`);
      const [wa, wb] = [world(a), world(b)];
      const mid = (wa + wb) / 2;
      const c = zAxis ? cz - mid : mid - cx;
      return {
        ...w,
        pos: zAxis ? [cx, y0, r3(mid)] : [r3(mid), y0, cz],
        size: [r3(Math.abs(wb - wa)), ...w.size.slice(1)],
        color: color(r.o),
        openings: ops.map((o) => ({ ...o, along: r3(o.along - c) })),
      };
    });
  };
  // Where a one-storey wall runs on over a corner into a tall wall's end on the same line
  // (the Long Room's front corners), the two overlap in one plane in two colors and tear
  // (coplanar-faces.mjs): the lower one is cut back to the tall one's end.
  const trimUnderTall = (walls) => {
    const ws = walls.filter((w) => w.type === 'wall');
    const span = (w) => {
      const c = w.yaw === 90 ? -w.pos[2] : w.pos[0];
      return [c - w.size[0] / 2, c + w.size[0] / 2];
    };
    for (const lo of ws)
      for (const hi of ws) {
        if (lo === hi || (lo.yaw ?? 0) !== (hi.yaw ?? 0) || hi.size[1] <= lo.size[1]) continue;
        const line = (w) => (w.yaw === 90 ? w.pos[0] : w.pos[2]);
        if (Math.abs(line(lo) - line(hi)) > 1e-6 || lo.pos[1] >= hi.pos[1] + hi.size[1]) continue;
        const [a0, a1] = span(lo);
        const [b0, b1] = span(hi);
        let cut0 = 0;
        let cut1 = 0;
        if (a1 > b0 && a1 - b0 < 0.3 && a0 < b0) cut1 = a1 - b0; // lo's far end runs into hi
        if (b1 > a0 && b1 - a0 < 0.3 && a1 > b1) cut0 = b1 - a0; // lo's near end runs into hi
        if (!cut0 && !cut1) continue;
        apply(lo, cut0, cut1);
      }
    // The bridge's side walls run on over the house's west wall, their ends flush with its
    // face in another color: they stop inside it instead.
    for (const w of ws)
      if (
        !w.yaw &&
        w.pos[1] === U &&
        BRIDGE.includes(w.pos[2]) &&
        Math.abs(w.pos[0] + w.size[0] / 2 - (HX0 + 0.1)) < 1e-6
      )
        apply(w, 0, 0.1);
    return walls;
  };
  /** Cuts a wall back by cut0 at its near end and cut1 at its far end (along its axis). */
  function apply(lo, cut0, cut1) {
    const len = lo.size[0] - cut0 - cut1;
    const shift = (cut0 - cut1) / 2;
    if (lo.yaw === 90) lo.pos = [lo.pos[0], lo.pos[1], r2(lo.pos[2] - shift)];
    else lo.pos = [r2(lo.pos[0] + shift), lo.pos[1], lo.pos[2]];
    lo.size = [r2(len), ...lo.size.slice(1)];
    for (const o of lo.openings ?? []) o.along = r2(o.along - shift);
  }
  n.push(
    ...trimUnderTall(
      roomWalls({
        rooms: wallRooms,
        openings,
        inside: C['ship-inside'],
        outside: C.customs,
        floor: '#9a958a',
      }).flatMap(recolor),
    ),
  );

  // ---------------------------------------------------------------- slabs and roofs
  // The house's upper floor and the terrace over its front rooms, round the Long Room; its
  // roof. The shed's hall roof, high; the lean-to's, a walkable deck from the gallery's door
  // to the bridge, a low parapet on its yard edge (open where the bridge meets it).
  n.push(
    ...union([[HX0, HZ0, HX1, HZ1]], [LR], G, U, FLOOR).map((b, k) =>
      ided(`customs-floor-${k + 1}`, b),
    ),
  );
  n.push(
    ided('customs-house-roof', box(HX0 - 0.3, HZ0 - 0.3, HX1 + 0.3, UZ1 + 0.1, UT, UT + 0.3, ROOF)),
  );
  n.push(
    ided('customs-shed-roof', box(SX0 - 0.3, SZ0 - 0.3, HX + 0.1, SZ1 + 0.3, UT, UT + 0.3, ROOF)),
  );
  n.push(ided('customs-leanto-roof', box(HX + 0.1, SZ0 - 0.1, SX1 + 0.1, SZ1 + 0.1, G, U, GRATE)));
  const parapet = (id, a, b, c, d, color = SHED) =>
    n.push(ided(id, box(a, b, c, d, U, U + 1.0, color)));
  parapet('customs-leanto-parapet-n', HX + 0.1, SZ0 - 0.1, SX1 + 0.1, SZ0 + 0.2);
  parapet('customs-leanto-parapet-s', HX + 0.1, SZ1 - 0.2, SX1 + 0.1, SZ1 + 0.1);
  parapet('customs-leanto-parapet-e1', SX1 - 0.2, SZ0 + 0.2, SX1 + 0.1, 95.85);
  parapet('customs-leanto-parapet-e2', SX1 - 0.2, BRIDGE[1] + 0.1, SX1 + 0.1, SZ1 - 0.2);
  // the terrace's parapet, open on the east where the fire escape lands
  const S = C.customs;
  parapet('customs-terrace-parapet-s', HX0 - 0.1, HZ1 - 0.2, HX1 + 0.1, HZ1 + 0.1, S);
  parapet('customs-terrace-parapet-w', HX0 - 0.1, UZ1 + 0.1, HX0 + 0.2, HZ1 - 0.2, S);
  parapet('customs-terrace-parapet-e2', HX1 - 0.2, FIRE.landing[1], HX1 + 0.1, HZ1 - 0.2, S);
  // the shed gallery's deck in the hall
  const [gx0, gz0, gx1, gz1] = GALLERY;
  n.push(ided('customs-gallery-deck', box(gx0, gz0, gx1, gz1, U - 0.2, U, GRATE)));

  // ---------------------------------------------------------------- the bridge
  // Enclosed and glazed down both sides (the user's call: wider, and riskier for its
  // windows): its walls and windows are a room's (the plan's `bridge`), from the shed
  // hall's gallery door over the lean-to's roof to the house's west hall. Its deck over the
  // yard, its roof, two pairs of columns. The lean-to's roof either side of it is reached
  // only by breaking a window: a player's flank over the yard.
  const [bz0, bz1] = BRIDGE;
  n.push(ided('customs-bridge', box(SX1 + 0.1, bz0, HX0 - 0.1, bz1, U - 0.2, U, GRATE)));
  n.push(
    ided('customs-bridge-roof', box(HX + 0.1, bz0 - 0.1, HX0 - 0.1, bz1 + 0.1, UT, UT + 0.3, ROOF)),
  );
  n.push(ided('customs-scan-roof', box(HX + 0.1, 95.9, SX1 + 0.1, bz0 - 0.1, UT, UT + 0.3, ROOF)));
  for (const x of [203, 211])
    for (const [k, z] of [
      ['n', bz0 + 0.2],
      ['s', bz1 - 0.2],
    ])
      n.push(
        ided(
          `customs-bridge-column-${x}-${k}`,
          box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0, U - 0.2, DARK),
        ),
      );
  // Cover inside, staggered so no side is one line: crates dragged across with a plank laid
  // up one side (walk up it going east, vault it going west), steel shelving on the south
  // side with one knocked over in front of it, the staff's barricade at the house end. Each
  // leaves a way past for the AI; the house end's arch is held from behind the barricade.
  put('plank-ramp-barricade', 201.5, bz0 + 1.65, 'customs-bridge-crates', -90, U);
  put('metal-shelving', 207, bz1 - 1.95, 'customs-bridge-shelf-1', 90, U);
  put('metal-shelving', 207, bz1 - 0.73, 'customs-bridge-shelf-2', 90, U);
  put('shelving-fallen', 205, bz1 - 1.45, 'customs-bridge-shelf-fallen', 70, U);
  put('corridor-barricade', 212.5, bz0 + 1.55, 'customs-bridge-barricade', 90, U);
  // the lean-to's roof: plant and skylights over the store, waist high at most
  for (const [k, x, z] of [
    [1, 193.5, 90],
    [2, 194.7, 90],
    [3, 194, 119],
  ])
    put('ac-condenser', x, z, `customs-leanto-unit-${k}`, 0, U);
  for (const [k, z] of [
    [1, 85],
    [2, 92.2],
  ])
    n.push(
      ided(
        `customs-leanto-skylight-${k}`,
        box(193, z - 1.5, 195.5, z + 1.5, U, U + 0.35, '#9fb7bd'),
      ),
    );

  // ---------------------------------------------------------------- the Long Room's gallery
  // Over its north end at U: the stair (free-standing, two flights and a landing) climbs
  // north onto its edge from well inside the room, away from the front doors. The edge in
  // the stair's finish, glass between dark posts under a brass cap, open at the stair's
  // head; columns under it. The landing in front of the director's door is kept clear.
  {
    const [ax0, az0, ax1, az1] = LGAL;
    n.push(
      ided('customs-lr-gallery', box(ax0 + 0.1, az0 + 0.1, ax1 - 0.1, az1, U - 0.2, U, FLOOR)),
    );
    put('feature-stair-straight', LSTAIR_X, az1 + 7.5, 'customs-stairs-long-room', 180);
    [231.5, 235].forEach((x, k) =>
      n.push(
        ided(
          `customs-lr-column-${k + 1}`,
          box(x - 0.25, az1 - 0.6, x + 0.25, az1 - 0.1, 0, U - 0.2, C.offices),
        ),
      ),
    );
    let posts = 0;
    for (const [x0, x1] of [
      [ax0 + 0.15, LSTAIR_X - 1.36],
      [LSTAIR_X + 1.36, ax1 - 0.15],
    ]) {
      const k = Math.max(1, Math.round((x1 - x0) / 3));
      const xs = Array.from({ length: k + 1 }, (_, i) => x0 + ((x1 - x0) * i) / k);
      xs.forEach((x) =>
        n.push(
          ided(
            `customs-lr-post-${++posts}`,
            box(x - 0.125, az1 - 0.3, x + 0.125, az1 - 0.05, U, U + 1.06, DARK),
          ),
        ),
      );
      for (let i = 0; i < k; i++) {
        const [a, b] = [xs[i] + 0.125, xs[i + 1] - 0.125];
        n.push({
          type: 'glass',
          id: `customs-lr-glass-${posts}-${i + 1}`,
          pos: [r2((a + b) / 2), U, az1 - 0.175],
          size: [r2(b - a), 1],
          color: '#9fd0d8',
        });
      }
      n.push(
        ided(
          `customs-lr-cap-${posts}`,
          box(x0 - 0.16, az1 - 0.335, x1 + 0.16, az1 - 0.015, U + 1.06, U + 1.12, BRASS, {
            collide: false,
          }),
        ),
      );
    }
    put('potted-plant', 229.7, 92.7, 'customs-gallery-plant-1', 0, U);
    put('potted-plant', 242.3, 92.7, 'customs-gallery-plant-2', 0, U);
    // visitors wait on the gallery for the director, under the service's notices
    put('waiting-seats', 234.6, 92.75, 'customs-gallery-seats', 0, U);
    put('notice-board', 234.6, 92.15, 'customs-gallery-board', 0, U);
  }
  // the cells: days scratched on the wall over the bench, a blanket, a meal tray
  for (const [k, z0] of [85, 87.25, 89.5, 91.75].entries()) {
    const days = [7, 3, 11, 5][k];
    for (let d = 0; d < days; d++) {
      const x = 224.4 + d * 0.07 + Math.floor(d / 5) * 0.08;
      n.push(
        ided(
          `customs-cell-${k + 1}-day-${d + 1}`,
          drawn(x, z0 + 0.1, x + 0.02, z0 + 0.106, 1.2, 1.36, '#6d685e'),
        ),
      );
    }
    n.push(
      ided(
        `customs-cell-${k + 1}-blanket`,
        drawn(224.6, z0 + 0.2, 225.05, z0 + 0.9, 0.53, 0.58, '#6f6a5f'),
      ),
    );
    if (k % 2 === 0) {
      n.push(
        ided(
          `customs-cell-${k + 1}-tray`,
          drawn(225.5, z0 + 1.5, 225.9, z0 + 1.78, 0.04, 0.07, '#9a5a3a'),
        ),
      );
      n.push(
        ided(
          `customs-cell-${k + 1}-cup`,
          drawn(225.76, z0 + 1.55, 225.84, z0 + 1.63, 0.07, 0.17, '#e9e5da'),
        ),
      );
    }
  }
  // the interview room's sound panels, the observation room's carpet
  for (const [k, z] of [95.2, 96.8, 98.4].entries())
    n.push(
      ided(
        `customs-interview-panel-${k + 1}`,
        drawn(219.11, z - 0.65, 219.16, z + 0.65, 0.9, 2.6, '#5a6068'),
      ),
    );
  n.push(
    ided('customs-observe-carpet', drawn(219.15, 99.65, 226.35, 103.85, 0.04, 0.05, '#4a4f58')),
  );
  // the customs crest set in the Long Room's floor, drawn
  n.push({
    type: 'cylinder',
    id: 'customs-lr-crest',
    pos: [233.5, 0.045, 107],
    radius: 1.6,
    height: 0.01,
    sides: 16,
    color: '#b89a5a',
    collide: false,
  });

  // ---------------------------------------------------------------- the fire escape
  // Up the house's east face from the staff car park onto the terrace: a steel flight along
  // the wall (only its outer rail: the wall is the other side), a landing on posts, railed.
  {
    const [s0, s1] = FIRE.x;
    const len = FIRE.top - FIRE.foot;
    n.push({
      type: 'stairs',
      id: 'customs-fire-escape',
      color: GRATE,
      pos: [r2((s0 + s1) / 2), 0, r2((FIRE.foot + FIRE.top) / 2)],
      size: [r2(s1 - s0), U, r2(len)],
      steps: 20,
      thickness: 0.25,
    });
    n.push(
      ...railing(
        'customs-fire-escape-rail',
        [s1 - 0.06, FIRE.foot],
        [s1 - 0.06, FIRE.top],
        0,
        YELLOW,
        U,
      ),
    );
    const [l0, l1] = FIRE.landing;
    n.push(ided('customs-fire-landing', box(HX1 + 0.1, l0, s1 + 0.1, l1, U - 0.2, U, GRATE)));
    for (const [k, z] of [
      [1, l0 + 0.2],
      [2, l1 - 0.1],
    ])
      n.push(
        ided(
          `customs-fire-post-${k}`,
          box(s1 - 0.08, z - 0.08, s1 + 0.08, z + 0.08, 0, U - 0.2, DARK),
        ),
      );
    n.push(...railing('customs-fire-rail-e', [s1 + 0.05, l0], [s1 + 0.05, l1 - 0.05], U, YELLOW));
    n.push(...railing('customs-fire-rail-s', [HX1 + 0.15, l1 - 0.05], [s1, l1 - 0.05], U, YELLOW));
  }

  // ---------------------------------------------------------------- the shed's stair
  {
    const [s0, s1] = GSTAIR.x;
    const len = GSTAIR.foot - GSTAIR.top;
    n.push({
      type: 'stairs',
      id: 'customs-stairs-gallery',
      color: GRATE,
      pos: [r2((s0 + s1) / 2), 0, r2((GSTAIR.foot + GSTAIR.top) / 2)],
      yaw: 180,
      size: [r2(s1 - s0), U, r2(len)],
      steps: 20,
      thickness: 0.25,
    });
    for (const [k, x] of [
      ['w', s0 + 0.06],
      ['e', s1 - 0.06],
    ])
      n.push(
        ...railing(
          `customs-stairs-gallery-rail-${k}`,
          [x, GSTAIR.foot],
          [x, GSTAIR.top],
          0,
          YELLOW,
          U,
        ),
      );
  }

  // ---------------------------------------------------------------- the inspection hall
  // The gallery over the walkway: railed along its open edges; the stair lands at its
  // south-west corner. Columns under its edge.
  n.push(
    ...railing(
      'customs-gallery-rail-w',
      [gx0 + 0.05, gz0 + 0.05],
      [gx0 + 0.05, gz1 - 0.05],
      U,
      YELLOW,
    ),
  );
  n.push(
    ...railing(
      'customs-gallery-rail-n',
      [gx0 + 0.1, gz0 + 0.05],
      [gx1 - 0.05, gz0 + 0.05],
      U,
      YELLOW,
    ),
  );
  n.push(
    ...railing(
      'customs-gallery-rail-s',
      [GSTAIR.x[1] + 0.05, gz1 - 0.05],
      [gx1 - 0.05, gz1 - 0.05],
      U,
      YELLOW,
    ),
  );
  [98, 104, 111].forEach((z, k) =>
    n.push(
      ided(
        `customs-gallery-column-${k + 1}`,
        box(gx0 + 0.1, z - 0.15, gx0 + 0.4, z + 0.15, 0, U - 0.2, DARK),
      ),
    ),
  );
  // Two examination docks along the west wall, the breach's way in between them, steps up
  // from the lane at the gap. Goods off the trucks in islands on them.
  const D = 1.1;
  const docks = [
    ['n', [SX0 + 0.15, 83, 177, 98.5]],
    ['s', [SX0 + 0.15, 103.5, 177, 121]],
  ];
  for (const [k, [a, b, c, d]] of docks)
    n.push(ided(`customs-dock-${k}`, box(a, b, c, d, 0, D, '#a39e92')));
  for (const [k, z] of [
    [1, 86],
    [2, 93],
    [3, 109],
    [4, 116],
  ])
    n.push(
      ided(`customs-dock-bumper-${k}`, drawn(177, z - 0.3, 177.15, z + 0.3, 0.6, 0.95, '#1e1f22')),
    );
  n.push({
    type: 'stairs',
    id: 'customs-dock-steps-n',
    color: '#a39e92',
    pos: [175.4, 0, 99.3],
    yaw: 180,
    size: [2.4, D, 1.6],
    steps: 6,
  });
  n.push({
    type: 'stairs',
    id: 'customs-dock-steps-s',
    color: '#a39e92',
    pos: [175.4, 0, 102.7],
    size: [2.4, D, 1.6],
    steps: 6,
  });
  // the lane: a container truck in for search, a van behind it; the gantry over the lane
  put('container-truck', 181.5, 102, 'customs-hall-truck');
  put('box-van', 181.5, 88.5, 'customs-hall-van', 180);
  for (const [k, x] of [
    [1, 177.6],
    [2, 185.2],
  ])
    n.push(ided(`customs-gantry-leg-${k}`, box(x - 0.3, 113.7, x + 0.3, 114.3, 0, 5.6, C.crane)));
  n.push(ided('customs-gantry-beam', box(177.3, 113.6, 185.5, 114.4, 5.6, 6.2, C.crane)));
  // pallets set down off the van, either side of the lane between the two
  put('crate-pallet', 177.95, 95, 'customs-lane-1');
  put('crate-pallet', 184.8, 94.5, 'customs-lane-2', 180);
  // the north dock: a container's load out, the scale, the search table
  put('contraband-pallet', 171, 85, 'customs-dock-n-1', 0, D);
  put('contraband-pallet', 172.3, 85, 'customs-dock-n-2', 0, D);
  put('lashing-cage', 175.2, 85.5, 'customs-dock-n-3', 90, D);
  put('platform-scale', 171.5, 89.5, 'customs-dock-n-4', 0, D);
  put('packing-bench', 175, 91.5, 'customs-dock-n-5', 90, D);
  put('crate-pallet', 171, 94.5, 'customs-dock-n-6', 0, D);
  put('stock-wrapped', 172.3, 96, 'customs-dock-n-7', 0, D);
  // the south dock: opened crates, cages, the pallet truck
  put('crate-pallet', 172, 106.5, 'customs-dock-s-1', 0, D);
  put('roll-cage', 175.6, 108, 'customs-dock-s-2', 0, D);
  put('roll-cage', 175.6, 108.8, 'customs-dock-s-3', 0, D);
  put('wood-pallet-boxes', 171.5, 111.5, 'customs-dock-s-4', 0, D);
  put('contraband-pallet', 175.4, 113, 'customs-dock-s-5', 0, D);
  put('lashing-cage', 171.6, 116.5, 'customs-dock-s-6', 0, D);
  put('pallet-jack', 175.5, 118.6, 'customs-dock-s-7', 90, D);
  put('crate-pallet', 192.7, 89.5, 'customs-store-door-crates');
  // a cage across each dock's middle, so neither is one line end to end
  put('lashing-cage', 173.9, 88, 'customs-dock-n-8', 0, D);
  put('lashing-cage', 173.9, 110.3, 'customs-dock-s-9', 0, D);
  put('crate-pallet', 173.5, 119.8, 'customs-dock-s-8', 0, D);
  // the walkway under the gallery: kit parked from alternate sides
  put('forklift', 188.2, 88, 'customs-walk-forklift', 180);
  put('locker-bank', HX - 0.38, 100, 'customs-walk-lockers', -90);
  put('roll-cage', 186.4, 108.5, 'customs-walk-cage-1');
  put('roll-cage', 186.4, 109.3, 'customs-walk-cage-2');
  put('crate-pallet', 189, 121.5, 'customs-walk-crates');
  // the breach: rubble outside it
  put('ceiling-debris', SX0 - 2.2, 97, 'customs-breach-rubble-out', 80);
  for (const [k, z] of [
    [1, 92],
    [2, 108],
  ])
    n.push(
      ided(`customs-hall-light-${k}`, drawn(179, z, 184, z + 0.3, 6.6, 6.7, C.superstructure)),
    );

  // ---------------------------------------------------------------- the seized goods store
  // Two mesh cages along its east wall (the weapons cage and the contraband cage), each
  // gated at its front: you see and shoot through the mesh, but go round by the gates.
  const fence = (id, x, z, yaw, y = 0) => put('site-fence', x, z, id, yaw, y);
  fence('customs-cage-front-a', 194.4, 90.25, 90);
  fence('customs-cage-front-b', 194.4, 97.25, 90);
  fence('customs-cage-end-a', 196.2, 89.4, 0); // past the roller door, or it opens in behind
  fence('customs-cage-mid', 196.2, 95.5, 0);
  put('rifle-rack', 196.5, 91.8, 'customs-cage-a-rack', 90);
  put('rifle-case-stack', 197.4, 94.6, 'customs-cage-a-cases', 0);
  put('contraband-pallet', 197, 97.5, 'customs-cage-b-1');
  put('contraband-pallet', 197, 98.7, 'customs-cage-b-2');
  put('stock-crate', 195.6, 98.2, 'customs-cage-b-3');

  // ---------------------------------------------------------------- the firearms supply cage
  // Mesh along the room's west part with the issue counter in it and a gate at its south
  // end: the racks, cases and ammunition behind it, seen and shot through, reached by the
  // gate or over the counter.
  fence('customs-armory-mesh-n', 247, 86.95, 90);
  put('issue-counter', 247, 90.3, 'customs-armory-counter', 90);
  fence('customs-armory-mesh-s', 247, 93.65, 90);
  put('rifle-rack', 243.45, 87.6, 'customs-armory-rack-1', 90);
  put('rifle-rack', 243.45, 91.6, 'customs-armory-rack-2', 90);
  put('rifle-case-stack', 243.55, 95.2, 'customs-armory-cases', 90);
  put('ammo-can-stack', 245.9, 85.75, 'customs-armory-ammo');

  // ---------------------------------------------------------------- the halls' breaks
  // Things that belong there, from alternate sides, over half the width, so no hall is one
  // line end to end: barricades the staff threw up, cages parked between jobs.
  const cages = (id, x, z, along = 'x', y = 0) => {
    const d = along === 'x' ? [0.82, 0] : [0, 0.72];
    put('roll-cage', x - d[0] / 2, z - d[1] / 2, `${id}-1`, 0, y);
    put('roll-cage', x + d[0] / 2, z + d[1] / 2, `${id}-2`, 0, y);
  };
  // the west hall (cages on the window side, a barricade on the inside)
  cages('customs-wh-cages-1', 216.95, 91);
  put('corridor-barricade', 218.2, 100, 'customs-wh-barricade-1', 90);
  cages('customs-wh-cages-2', 216.95, 113.2);
  put('corridor-barricade', 218.2, 121.5, 'customs-wh-barricade-2', 90);
  // the north hall
  put('corridor-barricade', 224, 82.95, 'customs-nh-barricade-1');
  cages('customs-nh-cages-1', 230.3, 84.12, 'z');
  put('corridor-barricade', 244, 82.95, 'customs-nh-barricade-2');
  cages('customs-nh-cages-2', 250.8, 84.12, 'z');
  // the east hall
  cages('customs-eh-cages-1', 255.05, 90);
  put('corridor-barricade', 253.95, 104, 'customs-eh-barricade-1', 90);
  cages('customs-eh-cages-2', 255.05, 113);
  put('corridor-barricade', 253.95, 122, 'customs-eh-barricade-2', 90);
  // upstairs
  cages('customs-uwh-cages-1', 216.95, 90, 'x', U);
  put('corridor-barricade', 218.2, 96.5, 'customs-uwh-barricade', 90, U);
  put('roll-cage', 216.54, 111.5, 'customs-uwh-cages-2-1', 0, U);
  put('corridor-barricade', 231, 82.95, 'customs-unh-barricade', 0, U);
  cages('customs-unh-cages', 240, 84.12, 'z', U);
  cages('customs-ueh-cages-1', 255.05, 92, 'x', U);
  put('corridor-barricade', 253.95, 102, 'customs-ueh-barricade', 90, U);
  cages('customs-ueh-cages-2', 255.05, 110, 'x', U);

  // ---------------------------------------------------------------- restrooms
  // Off one lobby by the Long Room. Men's: two walled stalls on the east wall, two urinals on
  // the north, basins on the south; women's: three stalls, basins on the north.
  for (const [k, z] of [97.7, 98.9].entries()) {
    put('toilet-stall', HX1 - 3.95, z, `customs-men-stall-${k + 1}`, -90);
    put('toilet', HX1 - 3.5, z, `customs-men-toilet-${k + 1}`, -90);
  }
  for (const [k, x] of [248.6, 249.8].entries()) put('urinal', x, 97.35, `customs-urinal-${k + 1}`);
  put('bathroom-sink-counter', 248.4, 100.09, 'customs-men-basins', 180);
  for (const [k, z] of [101.12, 102.25, 103.38].entries()) {
    put('toilet-stall', HX1 - 3.95, z, `customs-women-stall-${k + 1}`, -90);
    put('toilet', HX1 - 3.5, z, `customs-women-toilet-${k + 1}`, -90);
  }
  put('bathroom-sink-counter', 248.4, 100.91, 'customs-women-basins');

  // (the search yard and the impound lot are the grounds': port-customs-grounds.mjs)

  // ---------------------------------------------------------------- the terrace
  for (const [k, x, z] of [
    [1, 222, 116],
    [2, 223.2, 116],
    [3, 249, 116],
  ])
    put('ac-condenser', x, z, `customs-terrace-unit-${k}`, 0, U);
  put('mall-bench', 236, 123.6, 'customs-terrace-bench', 180, U);

  // ---------------------------------------------------------------- furnishings
  PLAN.floors.forEach((fl, f) => {
    const [yb] = floorY(f);
    fl.furn.forEach((piece, k) => {
      if (!piece) return; // a piece taken out, its place kept so the ids after it don't move
      const [pf, x, z, yaw, extra = {}] = piece;
      if (!pf) return;
      let [px, pz, py] = [x, z, yaw];
      let ex = extra;
      if (typeof x === 'string') {
        [px, pz, py] = againstWall(pf, fl.rooms[z], x.slice(1), yaw);
        ex = (typeof extra === 'object' && extra) || {};
      }
      const { y = 0, ...rest } = ex ?? {};
      put(pf, px, pz, `customs-${f ? 'u' : 'g'}-${k + 1}-${pf}`, py, yb + y, rest);
    });
  });
  // the briefing room's rows of chairs, facing the screen on its east wall
  put('ceiling-projector', 227.4, 88.5, 'customs-brief-projector', 90, UT);
  put('folding-table', 220.6, 90.9, 'customs-brief-table', 0, U);
  put('coat-rack', 224, 85.35, 'customs-brief-coats', 0, U);
  n.push(ided('customs-brief-carpet', drawn(219.15, 85.15, 234.85, 91.85, U, U + 0.01, '#4a4f58')));
  // dark panels either side of the screen, so its light reads
  for (const [k, z0, z1] of [
    [1, 85.15, 86.1],
    [2, 90.9, 91.85],
  ])
    n.push(
      ided(`customs-brief-panel-${k}`, drawn(234.84, z0, 234.88, z1, U + 0.1, U + 3.2, '#33373d')),
    );
  for (const [r, x] of [222.6, 224.6, 226.6, 228.6].entries())
    for (const [c, z] of [86.5, 87.4, 89.6, 90.5].entries())
      put('folding-chair', x, z, `customs-brief-chair-${r + 1}-${c + 1}`, 90, U);

  // ---------------------------------------------------------------- the director's safe
  // The prize: a safe in the director's office, which has one door, locked, off the Long
  // Room's gallery between the bridge's way in and the east links, in sight of the stair,
  // both links and the Long Room below (level-design principle 8: the rich room is the
  // watched one). No outside wall, so no window to leave by. The one safe the game has,
  // its back on the wall; port-loot.mjs gives it the director's high-tier loot.
  put('office-safe', 235.53, 87, 'customs-director-safe', 90, U, {
    loot: { container: 'office-safe', searched: 'office-safe-open' },
  });
  // His key, loose, in one of three places, now and then (as the captain's on the ship).
  for (const [k, x, y, z] of [
    ['custody', 223, 1.2, 107.5],
    ['duty', 247.5, 0.8, 106.6],
    ['security', 223.5, 1, 120],
  ])
    n.push({
      type: 'lootSpawn',
      id: `customs-key-${k}`,
      pos: [x, y, z],
      lootTable: DIRECTOR_KEY,
      oneOf: 'customs-director-key',
      chance: 0.5,
    });
  return n;
}
