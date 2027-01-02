// Downtown's Voltex headquarters, its plan: rooms, ways through and every piece of furniture, as a
// sheet for review (docs/features/maps/downtown.md). scripts/downtown-voltex.mjs builds from it, so change
// the plan, not the builder.
// Laid out as an electronics maker's head office runs, each group with its own side of the building:
// - visitors, from the plaza (south): lobby, reception, showroom;
// - staff, from the west street: bag check, their hall and stair, canteen, security;
// - goods, from the east street: truck dock, goods in, then the showroom's stock or the parts store;
// - research, at the quiet north end: repairs, test lab, prototype lab, prototype store (the key room);
// - machines: the server hall in the middle, its power by the dock;
// - the board, on floor 3 over the middle, between the staff's stair and the fire stair.
// The company shows its servers off behind bulletproof glass across the back of the lobby: from
// reception you see who is in there and can't shoot them, so you go round by the west or the east.
// Floor 3 looks into the lobby and never over the plaza, so nobody holds the fountain from it.
// Map meters, north up; the plaza is south. The tower north of the middle stays shut.
//
//   node scripts/downtown-voltex-plan.mjs [out.png]   (default node_modules/.cache/downtown-voltex-plan.png)
//   node scripts/downtown-voltex-plan.mjs --watch     who can watch what, and how far each way in is, instead
import { resolve } from 'node:path';
import { D, P, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';
import { walk, watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [135, 87.4, 216.7, 154.4];
export const LOBBY = [156.8, 133, 186.2, 154.4];
/** The canteen's kitchen, and the visitors' meeting rooms that stand out into the lobby. */
const KITCHEN = [135, 133, 147.8, 138.6];
const MEETING = [156.8, 141, 163, 154.4];
/** The lab's clean room, behind glass. */
const CLEAN = [148.6, 87.4, 156.8, 96];
/** The two stairs, folded, past the shut second floor: foot and head both at the north end. */
export const WEST_STAIR = [152.6, 118.5, 156.8, 127.5];
export const EAST_STAIR = [186.2, 125.5, 190.4, 134.5];
/** The visitors' lifts, out of order: they take the showroom's corner. */
export const LIFTS = [186.2, 134.5, 190.4, 140];
/** The window cleaners' cradle, stuck below the chief's window and above the dock's canopy. */
export const CRADLE = [217.2, 119.9, 218.5, 123.1];

const T = placer({
  'reception-desk': [4.1, 1.1], 'office-chair': [0.62, 0.65], 'leather-sofa': [2.34, 1.02], couch: [1.5, 0.82], 'lounge-table': [1, 0.95], 'coffee-table': [1.1, 0.6], 'potted-plant': [0.95, 0.97],
  'tree-planter': [3.4, 2.8], 'digital-billboard': [2.5, 0.5, true], 'metal-detector-arch': [1.2, 0.66, true], 'baggage-xray': [2, 1.25, true], 'gate-desk': [2.72, 0.95, true],
  'vending-machine': [1, 0.81, true], 'water-cooler': [0.42, 0.41], 'food-court-table': [1.72, 1.72], 'cafe-counter': [3.76, 0.88], 'kitchen-run': [2.44, 0.64, true], 'kitchen-range': [2.5, 0.88, true], 'fridge-v2': [0.86, 0.83, true],
  'console-bank': [3.64, 0.9], 'metal-cabinet': [1.32, 0.65], 'locker-bench': [1.9, 0.42], 'metal-desk': [1.5, 0.76],
  'server-row': [4, 0.86, true], 'server-row-short': [3, 0.86, true], 'loot-server': [0.62, 0.64, true], 'server-rack': [0.68, 0.8, true], 'ups-cabinet': [1.2, 0.86, true], 'battery-rack': [2.4, 0.8], 'bunker-generator': [3.7, 1.71, true],
  'lab-bench': [2.44, 0.81], 'fab-table': [2.4, 1.2], 'xray-set': [1.8, 0.9, true], 'repair-bench': [2.3, 0.8, true], 'relay-rack': [2.98, 0.63, true], 'metal-shelving': [1.2, 0.5, true], 'stock-cartons': [1.2, 1], 'pick-rack': [2.46, 1.16, true],
  'packing-bench': [2, 0.9, true], 'roll-cage': [0.86, 0.76, true], 'crate-pallet': [1.2, 1, true], 'carton-flow-rack': [2.4, 0.9, true], 'cargo-van': [2.56, 6.58, true], 'pallet-jack': [0.56, 1.63],
  'tech-display-table': [2.8, 1.1], 'tech-wall-display': [3, 0.3, true], 'till-counter': [3.1, 0.85], 'car-wagon': [1.96, 4.3],
  'conference-table-long': [5.6, 1.2], 'projector-screen': [4.6, 0.1, true], 'executive-desk': [3.2, 1.31], 'bookcase-tall': [3.08, 0.46, true], 'drinks-cabinet': [1.88, 0.55], 'compact-shelving': [2.8, 2.04, true], desk: [1.6, 0.76], photocopier: [1.22, 0.73],
});
const zone = (z, s) => ({ ...s, zone: z });
const pillar = (x, z) => P('', x - 0.45, z - 0.45, 0.9, 0.9, true);
const box = (name, [a, b, c, d], tall) => P(name, a, b, c - a, d - b, tall);
const sealed = (rect, name = '', label) => space(name, 'sealed', rect, label ? { label } : {});
const flights = ([a, b, c, d], up) => [box(up, [a + 0.15, b + 1.5, a + 2, d - 1.6]), box('', [c - 2, b + 1.5, c - 0.15, d - 1.6])];
/** The bag check's glazed screens, wall to machines. */
const SCREEN = (a, b) => box('screen', [142.34, a, 142.46, b]);
const seats = (x, z) => [T('leather-sofa', x, z - 1.7, 0), T('lounge-table', x, z), T('couch', x - 0.95, z + 1.6, 180), T('couch', x + 0.95, z + 1.6, 180)];
/**
 * A row of servers across the hall's depth, 7.6 m long: racks that open now and then stand at one
 * end, turn and turn about, so half of them are in reach of the glass and half are out of its sight.
 */
const servers = (x, i) => {
  const s = i % 2 ? 1 : -1, z = 127;
  return [T('server-row', x, z + s * 1.82, 90), T('server-row-short', x, z - s * 1.68, 90), T('loot-server', x, z - s * 3.5, 90)];
};

const GROUND = {
  name: 'Ground floor',
  foot: FOOT,
  edge: LOBBY,
  outside: [[135, 148.2, 156.8, 154.4], [186.2, 149.4, 216.7, 154.4]],
  context: [['Main street, the plaza beyond', [135, 154.6, 216.7, 159]], ['West street', [130.5, 87.4, 134.8, 148.2]], ['North street', [135, 83.4, 156.6, 87.2]], ['East street', [216.9, 87.4, 222, 149.4]]],
  flows: [
    ['visitors', [[165.6, 156], [165.6, 145.6], [169.4, 142.2], [178, 145.2], [188, 144.2], [193.6, 142]]],
    ['staff', [[133, 118.6], [145, 118.6], [146.6, 123.4], [150.6, 123.4], [150.6, 117.4], [153.6, 117.4], [153.6, 119.6]]],
    ['staff', [[150.6, 123.4], [150.6, 129], [154.9, 131], [154.9, 137.6]]],
    ['goods', [[219, 122.6], [206, 122.6], [205.4, 117.4], [187.4, 117.4], [184.6, 118.8], [170.4, 119.9], [168.6, 118.2], [158, 116.6], [150.4, 113], [147.6, 112.6], [138.6, 108], [138.6, 102.8]]],
    ['goods', [[197, 117.4], [197, 134], [200.6, 135], [200.6, 138]]],
  ],
  doors: [
    D(165.6, 154.4, 2.6, 'x', 'outside'), D(177.4, 154.4, 2.6, 'x', 'outside'), // the plaza doors
    D(135, 118.6, 2, 'z', 'outside'), // staff
    D(146.8, 87.4, 1.6, 'x', 'outside'), // the lab's fire exit
    D(216.7, 122, 5, 'z', 'outside'), // the dock's shutter
    D(197.6, 149.4, 2.4, 'x', 'outside'), // the showroom's own door
    D(216.7, 143, 3.6, 'z', 'breach'), // rammed through
    D(163, 150.6, 1.6, 'z'), D(159.8, 141, 1.6, 'x'), // the meeting rooms, from both ends of the lobby
    D(156.8, 137, 3.6, 'z', 'open'), // lobby to canteen
    D(186.2, 146, 3.2, 'z', 'open'), // lobby to showroom
    D(154.9, 133, 2.4, 'x', 'open'), // canteen to the staff's hall
    D(140.6, 138.6, 10, 'x', 'counter'), D(147.8, 135, 1.4, 'z'), // the kitchen's serving counter and its door
    D(148.6, 123.4, 2.4, 'z', 'open'), // bag check to the hall
    D(148.6, 130, 1.4, 'z'), D(140.4, 126, 1.4, 'x'), // security: to the hall and to the bag check
    D(153.65, 118.5, 1.8, 'x', 'open'), // the west stair's foot
    D(148.6, 112.6, 1.6, 'z'), // hall to test lab
    D(138.6, 104, 1.6, 'x'), // test lab to prototype lab
    D(148.6, 94, 1.6, 'z'), D(154, 96, 1.6, 'x'), // the clean room's two doors
    D(152.7, 104, 1.4, 'x', 'locked'), // the prototype store
    D(156.8, 116.6, 1.6, 'z'), // hall to repairs
    D(169.6, 119.9, 1.6, 'z', 'open'), // repairs to parts
    D(186.2, 117.2, 1.6, 'z'), // parts to goods in
    D(156.8, 130.6, 1.6, 'z'), // the server hall: from the staff's hall,
    D(186.2, 123.6, 1.6, 'z'), // from goods in,
    D(159.3, 121.3, 1.4, 'x'), // and from repairs
    D(204, 117.4, 3.6, 'z', 'open'), // dock to goods in, behind the van
    D(187.3, 125.5, 1.8, 'x', 'open'), // the fire stair's foot
    D(197, 125.5, 2.4, 'x', 'open'), // goods in to stock
    D(207, 125.5, 1.4, 'x'), D(204, 134, 1.4, 'z'), // power: from the dock and from stock
    D(200.6, 136, 1.6, 'x'), // stock to showroom
  ],
  windows: [
    { ...W(171.5, 133, 15, 'x'), proof: true }, // the servers, on show
    W(171.5, 154.4, 7, 'x'), W(159.8, 154.4, 4, 'x'), W(182.6, 154.4, 4.4, 'x'), W(141, 148.2, 6, 'x'), W(150.6, 148.2, 6, 'x'), W(135, 141, 5, 'z'),
    W(191.4, 149.4, 5.4, 'x'), W(205, 149.4, 6, 'x'), W(212.4, 149.4, 5, 'x'), W(135, 96, 3, 'z'), W(135, 109.6, 2.4, 'z'),
  ],
  rooms: [
    zone('visitors', space('Lobby', 'room', LOBBY, {
      key: 'lobby', why: 'three storeys high; the servers on show behind the desk', loot: 'dropped bags', label: [174.6, 146.6], minus: [MEETING],
      things: [
        T('reception-desk', 169.3, 140.2, 0, 'reception'), T('reception-desk', 173.7, 140.2, 0, 'reception'), T('office-chair', 169.3, 139, 0), T('office-chair', 173.7, 139, 0),
        ...seats(181.4, 141.6), pillar(163.6, 137.6), pillar(179.6, 137.6), pillar(179.6, 150.4), T('tree-planter', 171.5, 151.2),
        T('digital-billboard', 166, 135.6, 0), T('digital-billboard', 177, 135.6, 0),
      ],
    })),
    zone('visitors', space('Meeting rooms', 'room', MEETING, {
      key: 'meet', why: 'as far in as most visitors get', loot: 'laptops, briefcases', label: [159.9, 149.6],
      things: [T('conference-table-long', 159.6, 147.2, 90), ...[-1.8, 0, 1.8].flatMap((o) => [T('office-chair', 158.5, 147.2 + o, 90), T('office-chair', 160.7, 147.2 + o, -90)]), T('leather-sofa', 158.6, 153.6, 180), T('potted-plant', 162.2, 153.6)],
    })),
    zone('visitors', space('Showroom', 'room', [186.2, 136, 216.7, 149.4], {
      key: 'show', hot: true, why: 'the flagship shop; someone drove a car through its side', loot: 'BUSY ROOM: gadgets, phones, laptops', label: [205.6, 147.6], minus: [LIFTS],
      things: [
        ...row(3, 4.6, (o) => T('tech-display-table', 195.4 + o, 140.2, 0)), ...row(3, 4.6, (o) => T('tech-display-table', 195.4 + o, 143.6, 0)), T('tech-display-table', 210.2, 147, 0),
        T('tech-wall-display', 194, 136.35, 0), T('tech-wall-display', 197.2, 136.35, 0), T('tech-wall-display', 212, 136.35, 0), T('till-counter', 205.6, 137.4, 0, 'till'),
        T('car-wagon', 213.2, 143, -90, 'car'),
      ],
    })),
    sealed(LIFTS, 'Lifts, shut', [188.3, 137.4]),
    zone('staff', space('Canteen', 'room', [135, 133, 156.8, 148.2], {
      minus: [KITCHEN],
      key: 'canteen', why: 'everyone eats here, guests too: open to the lobby', loot: 'food and drink', label: [146.4, 144.2],
      things: [
        ...row(5, 3.6, (o) => T('food-court-table', 137.4 + o, 142.2)), ...row(5, 3.6, (o) => T('food-court-table', 137.4 + o, 146)), T('vending-machine', 156.2, 143.4, -90), T('vending-machine', 156.2, 144.5, -90),
      ],
    })),
    zone('staff', space('Kitchen', 'room', KITCHEN, {
      key: 'kitchen', why: 'serves over the counter', loot: 'food', label: [141, 136.6],
      things: [...row(3, 2.46, (o) => T('kitchen-run', 136.5 + o, 133.5, 0)), T('kitchen-range', 143.95, 133.6, 0), T('fridge-v2', 145.8, 133.6, 0), T('fridge-v2', 146.7, 133.6, 0)],
    })),
    zone('staff', space('Security', 'room', [135, 126, 148.6, 133], {
      key: 'security', why: 'cameras and the guards\' lockers, by the staff\'s door', loot: 'guns and armor', label: [141.6, 130],
      things: [T('console-bank', 137.4, 126.7, 0, 'cameras'), T('office-chair', 137.4, 127.8, 180), ...row(4, 1.4, (o) => T('metal-cabinet', 136.4 + o, 132.5, 180)), T('locker-bench', 138.6, 131, 0), T('metal-desk', 145, 126.6, 0), T('office-chair', 145, 127.5, 180)],
    })),
    zone('staff', space('Bag check', 'room', [135, 114.6, 148.6, 126], {
      key: 'bags', why: 'nobody takes a prototype home', loot: 'confiscated things', label: [145.6, 116.6],
      things: [
        SCREEN(114.7, 117.82), T('metal-detector-arch', 142.4, 118.6, 90, 'arch'), T('baggage-xray', 142.4, 120.4, 90, 'x-ray'), T('metal-detector-arch', 142.4, 122.2, 90, 'arch'), SCREEN(122.9, 126),
        T('gate-desk', 138, 115.4, 0, 'desk'), T('vending-machine', 135.6, 122.6, 90), T('vending-machine', 135.6, 123.7, 90),
      ],
    })),
    zone('staff', space('', 'hall', [148.6, 110.5, 152.6, 133], { key: 'hall' })), zone('staff', space('', 'hall', [152.6, 110.5, 156.8, 118.5])), zone('staff', space('', 'hall', [152.6, 127.5, 156.8, 133])),
    zone('staff', space('', 'stairwell', WEST_STAIR, { key: 'west-foot', things: [...flights(WEST_STAIR, 'up'), T('metal-shelving', 155.75, 120.2, 180)] })),
    zone('research', space('Prototype lab', 'room', [135, 87.4, 156.8, 104], {
      key: 'lab', hot: true, why: 'next year\'s boards, built and probed by hand', loot: 'computer parts, lab kit', label: [142.6, 99], minus: [CLEAN],
      things: [
        ...[90.6, 93.8, 97].flatMap((z) => row(3, 3.2, (o) => T('lab-bench', 138 + o, z, 0))), T('fab-table', 143.4, 101.6, 0), T('fab-table', 148, 101.6, 0), T('relay-rack', 156.3, 98.6, -90), ...row(4, 1.24, (o) => T('metal-shelving', 137 + o, 87.9, 0)),
      ],
    })),
    zone('research', space('Clean room', 'room', CLEAN, {
      key: 'clean', why: 'boards go together here, in white suits', loot: 'finished boards', label: [152.7, 93.2],
      things: [T('fab-table', 152.6, 91.4, 0), T('xray-set', 156.1, 90, -90, 'x-ray'), ...row(3, 1.24, (o) => T('metal-shelving', 150 + o, 87.9, 0))],
    })),
    zone('research', space('Test lab', 'room', [135, 104, 148.6, 114.6], {
      key: 'test', why: 'where they break them on purpose', loot: 'parts, tools', label: [142.4, 107.6],
      things: [...row(3, 2.6, (o) => T('repair-bench', 137 + o, 114, 180)), T('relay-rack', 143.4, 104.6, 0), T('server-rack', 145.6, 104.7, 0), T('server-rack', 146.4, 104.7, 0), T('fab-table', 141.4, 111.2, 0), T('ups-cabinet', 135.7, 108.4, 90)],
    })),
    zone('key', space('Prototype store', 'room', [148.6, 104, 156.8, 110.5], {
      key: 'proto', hot: true, why: 'no window, one lock: what isn\'t announced yet', loot: 'KEY ROOM: top electronics', label: [152.7, 107.6],
      things: [...row(5, 1.24, (o) => T('metal-shelving', 149.5 + o, 110.1, 180)), T('fab-table', 149.5, 106.4, 90)],
    })),
    zone('research', space('Repairs', 'room', [156.8, 114.7, 169.6, 121.3], {
      key: 'repairs', why: 'what customers send back', loot: 'tools, broken electronics', label: [164.4, 117.4],
      things: [...row(4, 2.5, (o) => T('repair-bench', 160.6 + o, 115.3, 0)), ...row(3, 1.24, (o) => T('metal-shelving', 163.6 + o, 120.9, 180))],
    })),
    zone('goods', space('Parts store', 'room', [169.6, 114.7, 186.2, 121.3], {
      key: 'parts', why: 'feeds the repair benches and the labs', loot: 'computer parts, in bulk', label: [178.4, 118.6],
      things: [...row(5, 2.7, (o) => T('pick-rack', 172 + o, 116.2, 90)), ...row(5, 1.24, (o) => T('metal-shelving', 175.6 + o, 120.9, 180))],
    })),
    zone('machines', space('Server hall', 'room', [156.8, 121.3, 186.2, 133], {
      key: 'servers', hot: true, why: 'on show to the lobby behind bulletproof glass', loot: 'MAIN PRIZE, every raid: server parts', label: [171.5, 122.6],
      things: [...row(8, 2.9, (o) => servers(161.6 + o, Math.round(o / 2.9))).flat(), ...row(3, 1.24, (o) => T('ups-cabinet', 185.6, 127.4 + o, -90)), T('metal-desk', 157.4, 125.6, 90, 'desk'), T('office-chair', 158.4, 125.6, -90)],
    })),
    zone('goods', space('Goods in', 'room', [186.2, 114.7, 204, 125.5], {
      key: 'goods', why: 'unpacked, checked and sent on: stock south, parts west', loot: 'crates', label: [195.2, 121.2],
      things: [...row(3, 2.6, (o) => T('packing-bench', 191.4 + o, 115.3, 0)), ...row(3, 1, (o) => T('roll-cage', 191.4 + o, 124.9, 180)), T('crate-pallet', 200.4, 124.6), T('crate-pallet', 202, 124.6), T('crate-pallet', 202, 123.2), T('pallet-jack', 200.4, 122.8), T('metal-desk', 203.2, 121.6, -90)],
    })),
    zone('goods', space('Truck dock', 'room', [204, 114.7, 216.7, 125.5], {
      key: 'dock', why: 'a van half unloaded when they left', loot: 'crates', label: [212.4, 123.6],
      things: [T('cargo-van', 210.4, 118.6, 90, 'van'), ...row(3, 1, (o) => T('roll-cage', 211.4 + o, 115.3, 0)), T('crate-pallet', 204.9, 124.6)],
    })),
    zone('machines', space('Power', 'room', [204, 125.5, 216.7, 136], {
      key: 'power', why: 'keeps the servers up when the city goes dark', loot: 'fuel, tools, batteries', label: [208.6, 132.6],
      things: [T('bunker-generator', 212.6, 129.4, 0, 'generator'), ...row(4, 1.24, (o) => T('ups-cabinet', 210.6 + o, 135.4, 180)), T('battery-rack', 216.1, 129.9, 90), T('battery-rack', 206.6, 129.6, 90)],
    })),
    zone('goods', space('Stock', 'room', [190.4, 125.5, 204, 136], {
      key: 'stock', why: 'boxed, for the shop next door', loot: 'boxed gadgets', label: [197.4, 129],
      things: [...[128.6, 131.4].flatMap((z) => [T('carton-flow-rack', 192.6, z, 0), T('carton-flow-rack', 201.6, z, 0)]), T('carton-flow-rack', 195.6, 133.6, 0), T('carton-flow-rack', 193.1, 133.6, 0), T('roll-cage', 203.4, 126.4, -90)],
    })),
    zone('goods', space('', 'stairwell', EAST_STAIR, { key: 'east-foot', things: [...flights(EAST_STAIR, 'up'), T('stock-cartons', 189.6, 126.95, 180)] })),
    sealed([156.8, 87.4, 216.7, 114.7], 'The tower: shut', [186, 100]),
  ],
};

const THIRD = {
  name: 'Floor 3, over the middle',
  foot: [150.6, 112, 216.7, 136],
  edge: [156.8, 123, 174, 133],
  outside: [[156.8, 133, 186.2, 136]],
  context: [['Open down to the lobby', [156.8, 133.2, 186.2, 142]], ['', CRADLE]],
  flows: [['board', [[155.7, 119.6], [155.7, 116.6], [160, 118.6], [161, 121.4], [161, 125]]], ['board', [[163, 119.6], [170, 119.6], [184, 121], [188, 120.6], [192.6, 122.4], [199, 118], [205, 118]]]],
  doors: [
    { ...D(154.7, 118.5, 4.2, 'x', 'open'), full: true }, // the west stair's head, open to its landing
    D(156.8, 116.4, 2.4, 'z', 'open'),
    D(161, 123, 1.6, 'x'), // reception to the boardroom
    D(169, 119.8, 1.6, 'z'), // reception to patents
    D(174, 130.4, 1.6, 'z'), // boardroom to lounge
    D(177, 123, 1.6, 'x'), // patents to lounge
    D(186.2, 116.8, 1.6, 'z'), D(186.2, 124.2, 1.6, 'z', 'open'), // both onto the east landing
    D(189.35, 125.5, 1.8, 'x', 'open'), // the fire stair's head
    D(191, 122.4, 1.5, 'z'), // the assistants
    D(201, 117.4, 1.5, 'z'), // the chief
    D(216.7, 121.5, 1.8, 'z', 'drop'), // out through the glass, onto the cradle
  ],
  windows: [W(165.4, 133, 8, 'x'), W(180, 133, 5, 'x')],
  rooms: [
    sealed([150.6, 112, 152.6, 127.5]), sealed([152.6, 112, 156.8, 114.7]), sealed([190.4, 125.5, 216.7, 136], 'Offices: shut', [203, 131]), sealed([150.6, 127.5, 156.8, 136]), sealed([156.8, 112, 216.7, 114.7]),
    space('', 'hall', [152.6, 114.7, 156.8, 118.5], { key: 'west', things: [T('potted-plant', 153.3, 115.4)] }),
    zone('board', space('', 'stairwell', WEST_STAIR, { things: flights(WEST_STAIR, 'down') })), zone('board', space('', 'stairwell', EAST_STAIR, { things: flights(EAST_STAIR, 'down') })),
    zone('board', space('Directors\' reception', 'room', [156.8, 114.7, 169, 123], {
      key: 'wait', why: 'where you wait to be seen', loot: 'plain', label: [164.8, 120.9],
      things: [T('reception-desk', 163.4, 116.6, 0, 'reception'), T('office-chair', 163.4, 115.4, 0), T('leather-sofa', 166.4, 122.3, 180), T('potted-plant', 168.4, 115.3), T('potted-plant', 157.5, 122.3)],
    })),
    zone('board', space('Boardroom', 'room', [156.8, 123, 174, 133], {
      key: 'board', why: 'looks down on the lobby, and the lobby up at it', loot: 'laptops, briefcases', label: [165.6, 130.6],
      things: [T('conference-table-long', 165, 128, 0), ...[-2.1, -0.7, 0.7, 2.1].flatMap((o) => [T('office-chair', 165 + o, 127, 0), T('office-chair', 165 + o, 129, 180)]), { ...T('projector-screen', 157, 128, 90), up: 0.55 }, T('drinks-cabinet', 169.6, 123.5, 0), T('potted-plant', 173.4, 132.3)],
    })),
    zone('board', space('Patents', 'room', [169, 114.7, 186.2, 123], {
      key: 'patents', why: 'the drawings, the contracts, the lawyers', loot: 'documents, some secret', label: [181, 121],
      things: [T('compact-shelving', 173, 116.14, 90, 'files'), T('compact-shelving', 176.6, 116.14, 90, 'files'), T('compact-shelving', 180.2, 116.14, 90, 'files'), T('desk', 171.6, 122.4, 180), T('desk', 182.6, 122.4, 180), T('office-chair', 171.6, 121.6, 0), T('office-chair', 182.6, 121.6, 0), T('photocopier', 184.6, 115.3, 0)],
    })),
    zone('board', space('Lounge', 'room', [174, 123, 186.2, 133], {
      key: 'lounge', why: 'drinks for the people upstairs', loot: 'top-shelf bottles', label: [180.2, 131.6],
      things: [T('leather-sofa', 178.4, 127.2, 0), T('coffee-table', 178.4, 128.6), T('leather-sofa', 178.4, 130, 180), ...row(2, 1.95, (o) => T('drinks-cabinet', 185.7, 127.6 + o, -90)), T('potted-plant', 174.8, 132.3)],
    })),
    space('', 'hall', [186.2, 114.7, 191, 125.5], { key: 'landing' }),
    zone('board', space('Assistants', 'room', [191, 114.7, 201, 125.5], {
      key: 'pa', why: 'nobody walks in on the chief', loot: 'desks', label: [196.4, 122.4],
      things: [T('desk', 194, 118.6, 90), T('office-chair', 195, 118.6, -90), T('desk', 197.6, 118.6, 90), T('office-chair', 198.6, 118.6, -90), ...row(3, 1.24, (o) => T('metal-shelving', 194.6 + o, 125.1, 180)), T('photocopier', 192.4, 115.3, 0)],
    })),
    zone('board', space('The chief\'s office', 'room', [201, 114.7, 216.7, 125.5], {
      key: 'chief', hot: true, why: 'far from every way in, and one quick way out', loot: 'TOP PRIZE: on and in the desk', label: [208.6, 122.6],
      things: [T('executive-desk', 211.4, 119.4, -90, 'desk'), T('office-chair', 212.8, 119.4, -90), T('drinks-cabinet', 202.4, 125.1, 180), ...row(2, 3.1, (o) => T('bookcase-tall', 205.4 + o, 125.1, 180)), T('leather-sofa', 205.4, 119.6, 90), T('coffee-table', 207, 119.6, 90), T('potted-plant', 216, 115.4)],
    })),
  ],
};

export const VOLTEX = { name: 'Voltex headquarters', scale: 17, floors: [GROUND, THIRD] };

if (import.meta.filename === process.argv[1]) {
  if (!process.argv.includes('--watch')) await sheet(VOLTEX, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-voltex-plan.png'));
  else {
    const at = (f, k) => f.rooms.find((r) => r.key === k);
    const shut = (f) => [...walls(f, f.edge), ...(f.outside ?? []), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect)];
    const eye = (f) => watcher([...shut(f), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))]);
    // glass you can see through and can't pass: taken out of the walls for the eye alone
    const through = (f, wins) => watcher([...shut({ ...f, doors: [...f.doors, ...wins.map((w) => ({ ...w, style: 'open' }))] }), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))]);
    const g = eye(GROUND), u = eye(THIRD), n = (v) => Math.round(v);

    const servers = at(GROUND, 'servers'), doors = { 'west door': [157.2, 130.6], 'east door': [185.8, 123.6], 'repairs door': [159.3, 121.7] };
    const ways = Object.values(doors);
    console.log(`server hall: all three doors at once from ${g.together(servers, ways)}% of it;`, Object.entries(doors).map(([k, p]) => `${k} seen from ${g.together(servers, [p])}%`).join(', '), '; two at once:', [[0, 1], [0, 2], [1, 2]].map(([a, b]) => g.together(servers, [ways[a], ways[b]]) + '%').join(' '));
    const glass = through(GROUND, [GROUND.windows[0]]), spots = g.spots(servers), lobby = at(GROUND, 'lobby'), seen = spots.filter((s) => g.spots(lobby).some((q) => glass.sees(q, s)));
    const desk = [171.5, 137.4];
    console.log(`  through the glass: ${n((100 * seen.length) / spots.length)}% of the hall shows to someone moving about the lobby, ${n((100 * spots.filter((s) => glass.sees(desk, s)).length) / spots.length)}% to someone standing behind reception`);
    console.log(`lobby: both plaza doors at once from ${g.together(lobby, [[165.6, 153.8], [177.4, 153.8]])}%, plaza doors and both side openings from ${g.together(lobby, [[165.6, 153.8], [177.4, 153.8], [157.4, 137], [185.6, 146]])}%`);
    for (const [f, e] of [[GROUND, g], [THIRD, u]]) for (const r of f.rooms.filter((q) => q.key && q.kind === 'room')) { const b = e.best(r, e.spots(r)); console.log(`  ${r.name}: best spot sees ${b.share}% of it`); }
    for (const [name, room, spot] of [['west stair\'s head', 'wait', [155.75, 117.6]], ['fire stair\'s head', 'landing', [189.35, 124.6]], ['chief\'s door', 'pa', [200.4, 117.4]]]) console.log(`  floor 3, ${name}: seen from`, THIRD.rooms.filter((r) => r.key).map((r) => [r.name || 'landing', u.spots(r).filter((q) => u.sees(q, spot)).length]).filter(([, c]) => c).map((p) => p.join(' ')).join(', '), 'm²');

    const solid = (f) => [...shut(f), ...f.rooms.flatMap((r) => r.things.filter((t) => !/^(up|down)/.test(t.name) && r.kind !== 'stairwell').map((t) => t.rect))];
    const [gs, us] = [solid(GROUND), solid(THIRD)], far = (f, s, a, b) => walk(f.foot, s, a, b);
    const inn = { 'plaza doors': [165.6, 153.4], 'staff door': [136, 118.6], 'lab exit': [146.8, 88.8], dock: [215.6, 123.6], 'showroom door': [197.6, 148.4], 'rammed wall': [216, 145.3] };
    const west = [153.65, 118], east = [187.3, 125], CLIMB = 32; // two storeys up a folded stair
    const prizes = { servers: [171.8, 131.8], showroom: [200, 141.9], lab: [147.4, 95], 'prototype store': [152.7, 105.4], security: [141.6, 129.4], parts: [178.4, 119] };
    console.log('meters on foot', [...Object.keys(prizes), 'chief\'s office'].join(' | '));
    const up = { w: far(THIRD, us, [155.75, 118], [204, 121.6]), e: far(THIRD, us, [189.35, 125], [204, 121.6]) };
    for (const [k, p] of Object.entries(inn)) console.log(`  ${k}:`, [...Object.values(prizes).map((q) => n(far(GROUND, gs, p, q))), n(Math.min(far(GROUND, gs, p, west) + CLIMB + up.w, far(GROUND, gs, p, east) + CLIMB + up.e))].join(' | '));
  }
}
