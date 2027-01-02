// Downtown's hotel, its plan: rooms, ways through and every piece of furniture, as a sheet
// (docs/features/maps/downtown.md). scripts/downtown-hotel.mjs builds from it, so change the plan, not the builder.
// A grand old hotel that emptied in the middle of a wedding. One floor, each group with its own way in:
// - guests, from the forecourt (south): lobby, reception, and through the court to two garden suites;
// - their bags, by the porters' door: the luggage room, full of what nobody came back for;
// - the wedding, by its own door: foyer, cloakroom, ballroom;
// - drinkers and players, from the west: the bar, and behind it the card room (the key room);
// - staff and goods, from the north street: housekeeping and the back office; the dock and the kitchen.
// The parts meet at the lobby, the foyer and the court. The middle is a garden court, open to the sky, so the
// floor has no hall without a use, and the suites have something to look at.
// The corner shop is let to a fashion house; looters came at it through the foyer's wall.
//
//   node scripts/downtown-hotel-plan.mjs [out.png]   (default node_modules/.cache/downtown-hotel-plan.png)
//   node scripts/downtown-hotel-plan.mjs --watch     who can watch what, and how far each way in is, instead
import { resolve } from 'node:path';
import { D, P, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';
import { walk, watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [240, 176, 307, 207];
/** The garden court, open to the sky: the building's mass leaves it out. */
export const COURT = [256, 183, 276, 193];
/** The guests' lifts, out of order, in the lobby's corner. */
export const LIFTS = [266, 193, 270, 198];
const CLOAK = [282, 201, 287, 207];

const SIZE = {
  'office-safe': [0.9, 0.84],
  'reception-desk': [4.1, 1.1], 'office-chair': [0.62, 0.65], 'leather-sofa': [2.34, 1.02], couch: [1.5, 0.82], armchair: [0.9, 0.82], 'lounge-table': [1, 0.95], 'coffee-table': [1.1, 0.6], 'potted-plant': [0.95, 0.97], 'tree-planter': [3.4, 2.8], 'grand-piano': [1.5, 2.7],
  'luggage-cart': [1.3, 0.7], 'luggage-rack': [2.4, 0.7, true], 'bell-desk': [1.6, 0.7], 'bar-counter': [4.1, 1.4], 'back-bar': [4, 0.5, true], 'poker-table': [1.8, 1.8], 'wooden-chair': [0.43, 0.45], 'drinks-cabinet': [1.9, 0.6],
  'hotel-bed': [3.5, 2.2], wardrobe: [1.9, 0.7, true], 'tv-unit': [2.34, 0.52], bathtub: [0.8, 1.7], toilet: [0.4, 0.6], 'double-vanity': [2.46, 0.56], 'fine-dining-table': [2.1, 1.1], 'banquet-sideboard': [3.3, 0.7], 'gift-table': [2.4, 0.9], 'speaker-stack': [1.1, 1, true],
  'clothes-rail': [2.4, 0.5, true], 'round-rack': [1.3, 1.3], mannequin: [0.6, 0.4], 'till-counter': [3.1, 0.85], 'clothes-wall-shelf': [3.04, 0.52, true], 'hat-wall': [2.4, 0.5, true],
  'kitchen-run': [2.44, 0.64, true], 'kitchen-range': [2.5, 0.9, true], 'fridge-v2': [0.86, 0.83, true], 'steel-sink': [1.9, 0.6], 'packing-bench': [2, 0.9, true], 'washer-row': [2.2, 0.8], 'dryer-bank': [2.2, 0.9, true], 'laundry-cart': [1, 0.7], 'metal-shelving': [1.2, 0.5, true],
  'folding-table': [1.8, 0.8], 'locker-bank': [1.8, 0.5, true], 'metal-cabinet': [1.32, 0.65], 'file-shelf': [1.2, 0.5, true], desk: [1.6, 0.76], 'keg-stack': [1.2, 1], 'crate-pallet': [1.2, 1, true], 'roll-cage': [0.86, 0.76, true], 'velvet-rope': [2.4, 0.4], 'hedge-trough': [2.34, 1.06, true], 'bar-stool': [0.4, 0.4], 'kitchen-screen': [2.6, 0.3, true],
};
const T = placer(SIZE);
const back = (side, [x0, z0, x1, z1], prefab, at, name = '') => {
  const d = SIZE[prefab][1] / 2 + 0.14;
  return { n: () => T(prefab, at, z0 + d, 0, name), s: () => T(prefab, at, z1 - d, 180, name), w: () => T(prefab, x0 + d, at, 90, name), e: () => T(prefab, x1 - d, at, -90, name) }[side]();
};
const room = (zone, key, name, rect, why, loot, label, make, more = {}) => ({ ...space(name, 'room', rect, { key, why, loot, label, things: make((side, prefab, at, note) => back(side, rect, prefab, at, note)), ...more }), zone });
const seats = (x, z) => [T('leather-sofa', x, z - 1.5, 0), T('lounge-table', x, z), T('armchair', x - 0.7, z + 1.4, 180), T('armchair', x + 0.7, z + 1.4, 180)];
/** A garden suite: the bed's head on the north wall, its bathroom walled off beside it. */
const suite = (n, x) => [
  room('guests', `suite-${n}`, `Suite ${n}`, [x, 176, x + 5.8, 183], 'its own door onto the court', n === 1 ? 'watches, jewelry' : 'a guest\'s pistol', [x + 2.6, 180.4], (on) => [on('n', 'hotel-bed', x + 2), on('w', 'tv-unit', 181.4), on('e', 'wardrobe', 181.6)]),
  room('guests', `bath-${n}`, 'Bath', [x + 5.8, 176, x + 10, 183], '', 'toiletries', [x + 7.9, 181], (on) => [on('n', 'bathtub', x + 6.6), on('e', 'double-vanity', 180.6), on('n', 'toilet', x + 8.8)]),
];

const GROUND = {
  name: 'Ground floor',
  foot: FOOT,
  context: [['Forecourt and garden', [240, 207.3, 307, 211.4]], ['', [229.6, 176, 239.7, 195.3]], ['West street', [229.6, 195.5, 239.7, 207]], ['North street', [240, 171.6, 307, 175.7]], ['East street', [307.3, 176, 312, 207]]],
  flows: [
    ['guests', [[262.5, 210.6], [262.5, 205], [256.4, 198.4]]], ['guests', [[262.5, 205], [261.4, 196], [261.4, 190.6], [259.6, 184.6], [259.6, 182.4]]],
    ['luggage', [[273.5, 210.6], [273.5, 203.6], [271, 203.6], [264, 203.6]]], ['wedding', [[290.6, 210.6], [290.6, 205], [288.6, 200.5], [288.6, 190]]],
    ['players', [[232, 203.6], [243, 203.6], [244, 199], [244.2, 194], [244.2, 190.6]]],
    ['staff', [[247, 172.6], [247, 180], [252, 181.6], [252, 190], [254, 192], [254, 194.4]]], ['goods', [[300.5, 172.6], [300.5, 181], [299, 184], [296.6, 186.4], [293.2, 186.4], [292.6, 184]]],
  ],
  doors: [
    D(262.5, 207, 3, 'x', 'outside'), D(273.5, 207, 1.8, 'x', 'outside'), D(290.6, 207, 2.4, 'x', 'outside'), // the front, the porters, the wedding
    D(240, 203.6, 1.8, 'z', 'outside'), D(247, 176, 1.6, 'x', 'outside'), D(300.5, 176, 4, 'x', 'outside'), // the bar's street door, the staff's, the dock
    D(298.6, 207, 2, 'x', 'outside'), D(307, 195.6, 1.5, 'z', 'outside'), // the fashion house: its front, its stock
    D(252, 199, 3.4, 'z', 'open'), D(244.2, 193, 1.5, 'x', 'locked'), // bar to lobby; the card room
    D(254, 193, 1.5, 'x'), D(261.4, 193, 2.4, 'x', 'open'), D(270, 203.6, 2.2, 'z', 'open'), // lobby: back office, court, luggage
    D(252, 183, 1.6, 'x'), D(256, 184.6, 1.5, 'z'), // housekeeping to the back office, and out to the court
    ...[259.6, 269.6].map((x) => D(x, 183, 1.4, 'x')), ...[261.8, 271.8].map((x) => D(x, 178.8 + 0.6, 1.2, 'z')), // the suites and their baths
    D(273.6, 193, 1.5, 'x'), D(282, 197.4, 1.8, 'z', 'open'), // luggage to the court, and to the foyer
    D(287, 204.6, 2.6, 'z', 'counter'), D(284.5, 201, 1.4, 'x'), // the cloakroom
    D(288.6, 193, 3, 'x', 'open'), D(276, 187.2, 1.8, 'z', 'open'), D(294, 186.4, 1.6, 'z'), // ballroom: foyer, court, kitchen
    D(298, 183, 1.8, 'x', 'open'), // the dock to the kitchen
    D(294, 200.6, 2, 'z', 'breach'), D(304, 198.4, 1.5, 'x'), // through the foyer's wall into the shop; its stock
  ],
  windows: [W(246, 207, 5, 'x'), W(256, 207, 4, 'x'), W(264.4, 193, 2.2, 'x'), W(258.2, 193, 2.4, 'x'), W(280, 176, 3, 'x'), W(286, 176, 3, 'x'), W(303.4, 207, 4, 'x'), W(307, 203, 4, 'z')],
  rooms: [
    room('staff', 'linen', 'Housekeeping', [240, 176, 256, 183], 'sheets washed, pressed and sent up', 'fabric, soap, uniforms', [249.4, 179.6], (on) => [
      ...row(2, 2.24, (o) => on('w', 'washer-row', 178.3 + o, 'washers')), on('n', 'dryer-bank', 242.9, 'dryers'), T('folding-table', 243.8, 180, 0, 'folding'), T('laundry-cart', 246.4, 181.9), ...row(4, 1.22, (o) => on('n', 'metal-shelving', 250.4 + o, 'linen')), ...row(2, 1.84, (o) => on('s', 'locker-bank', 247.4 + o, 'lockers'))]),
    ...suite(1, 256), ...suite(2, 266),
    room('key', 'cards', 'Card room', [240, 183, 248, 193], 'the private game behind the bar: one door, no window', 'KEY ROOM: cash, watches, a pistol', [243.8, 187.4], (on) => [
      T('poker-table', 242.6, 185), T('poker-table', 245.6, 189.2), ...[[242.6, 185], [245.6, 189.2]].flatMap(([x, z]) => [[0, -1.25, 0], [0, 1.25, 180], [-1.25, 0, 90], [1.25, 0, -90]].map(([a, b, y]) => T('wooden-chair', x + a, z + b, y))), on('e', 'drinks-cabinet', 186), on('n', 'drinks-cabinet', 246.4), on('w', 'office-safe', 188.6, 'safe')]),
    room('staff', 'office', 'Back office', [248, 183, 256, 193], 'the manager, the wages, the room keys', 'papers, the room keys', [251.6, 187.6], (on) => [on('w', 'desk', 187, 'manager'), T('office-chair', 249.9, 187, -90), T('desk', 252.2, 188.8, 90, 'books'), T('office-chair', 253.2, 188.8, -90), on('w', 'metal-cabinet', 184.6), ...row(3, 1.24, (o) => on('e', 'file-shelf', 188.9 + o))]),
    room('garden', 'court', 'Garden court', COURT, 'breakfast under the trees; open to the sky', 'little', [264, 189], () => [
      T('tree-planter', 264.6, 185), T('tree-planter', 267.4, 190.6), T('fine-dining-table', 258.4, 190.9), T('fine-dining-table', 273.2, 190.8),
      // clipped hedges: each suite's own terrace, out of the diners' sight
      ...row(2, 2.36, (o) => T('hedge-trough', 258.6 + o, 187.2, 0, o ? '' : 'hedge')), ...row(2, 2.36, (o) => T('hedge-trough', 268.6 + o, 187.2, 0, o ? '' : 'hedge'))]),
    room('guests', 'bar', 'Bar', [240, 193, 252, 207], 'open to the street and the lobby', 'bottles, tips', [247.6, 203], (on) => [
      T('bar-counter', 249.2, 195.9, 0, 'bar'), on('n', 'back-bar', 249.2, 'bottles'), ...row(4, 0.9, (o) => T('bar-stool', 247.8 + o, 196.95)), ...[[242.4, 198.8], [248.6, 205], [244.6, 205]].flatMap(([x, z]) => [T('lounge-table', x, z), T('armchair', x - 1.05, z, 90), T('armchair', x + 1.05, z, -90)])]),
    room('guests', 'lobby', 'Lobby', [252, 193, 270, 207], 'everyone crosses it', 'plain: dropped bags', [260.6, 201.2], (on) => [
      T('reception-desk', 256.4, 196.2, 0, 'reception'), ...seats(255.4, 203.2), T('grand-piano', 267.6, 200.8, 0, 'piano'), T('luggage-cart', 266.8, 205.9), on('s', 'potted-plant', 260), on('s', 'potted-plant', 265.2)], { minus: [LIFTS] }),
    space('Lifts: dead', 'sealed', LIFTS, { label: [268, 195.5] }),
    room('guests', 'bags', 'Luggage room', [270, 193, 282, 207], 'tagged, racked and never collected', 'loose bags on the carts', [275.6, 198.4], (on) => [
      ...[196.6, 200.2].flatMap((z, i) => row(3, 2.42, (o) => [T('luggage-rack', 273.2 + o + i * 0.3, z, 180), T('luggage-rack', 273.2 + o + i * 0.3, z + 0.72, 0)])).flat(), ...row(3, 2.42, (o) => on('e', 'luggage-rack', 200.4 + o)), T('bell-desk', 277.2, 204.6, 0, 'porter'), T('luggage-cart', 279, 194.3), T('luggage-cart', 271.1, 206.2, 90)]),
    room('events', 'foyer', 'Foyer', [282, 193, 294, 207], 'coats off, a glass in hand', 'handbags', [288.4, 197.6], (on) => [on('e', 'banquet-sideboard', 196, 'champagne'), T('velvet-rope', 289, 203.2, 90), on('s', 'potted-plant', 293.2), on('e', 'couch', 204.6)], { minus: [CLOAK] }),
    room('events', 'cloak', 'Cloakroom', CLOAK, 'coats and what was left in them', 'pockets; sometimes the CARD ROOM KEY', [284.5, 203.4], (on) => [on('w', 'clothes-rail', 202.6, 'coats'), on('w', 'clothes-rail', 205.3, 'coats'), T('clothes-rail', 284.2, 205.3, 90, 'coats'), on('s', 'hat-wall', 285.6, 'hats')]),
    room('events', 'ball', 'Ballroom', [276, 176, 294, 193], 'the wedding breakfast, left on the tables', 'wedding gifts, jewelry, wine', [285, 184.5], (on) => [
      ...[278.9, 282.7, 286.5, 290.3].flatMap((x, i) => [182.6, 186.6].map((z) => T('fine-dining-table', x, z + (i % 2 ? 0.5 : 0), 0))), T('fine-dining-table', 286, 178.6, 0, 'bride, groom'), on('e', 'gift-table', 189.7, 'gifts'), on('s', 'gift-table', 292, 'gifts'), T('grand-piano', 279.4, 178.2, 90, 'piano'), on('n', 'speaker-stack', 277),
      // the waiters' screen before the kitchen door, and the four columns under the tower
      T('kitchen-screen', 292.2, 186.4, 90, 'screen'), ...[280.8, 288.4].flatMap((x) => [180.6, 189.2].map((z) => P('', x - 0.45, z - 0.45, 0.9, 0.9, true))), ...row(2, 3.34, (o) => on('s', 'banquet-sideboard', 279.6 + o, 'buffet'))]),
    room('goods', 'kitchen', 'Kitchen', [294, 183, 307, 193], 'goods in at one end, plates out at the other', 'food, knives', [300.4, 189.9], (on) => [
      ...row(3, 2.52, (o) => T('kitchen-range', 299 + o, 187.6, 0, 'ranges')), ...row(3, 2.46, (o) => on('s', 'kitchen-run', 297.4 + o)), ...row(2, 0.9, (o) => T('fridge-v2', 300.9 + o, 183.75)), on('e', 'steel-sink', 190.9), on('n', 'packing-bench', 303.6)]),
    room('goods', 'dock', 'Dock', [294, 176, 307, 183], 'the truck backs up to the north street', 'crates, drink', [298.6, 180], (on) => [on('w', 'keg-stack', 181.8), on('w', 'keg-stack', 180.4), ...row(2, 1.3, (o) => on('e', 'crate-pallet', 178 + o)), T('roll-cage', 305.6, 181.8), T('roll-cage', 304.6, 181.8), on('w', 'metal-shelving', 177.4)]),
    room('shop', 'stock', 'Stock', [294, 193, 307, 198.4], 'this season, still in its bags', 'designer clothes', [300, 196], (on) => [...row(3, 2.46, (o) => on('n', 'clothes-rail', 296 + o)), ...row(2, 2.46, (o) => T('clothes-rail', 298.2 + o, 195.9)), on('w', 'metal-shelving', 196.8), ...row(2, 1.24, (o) => on('s', 'metal-shelving', 297 + o))]),
    room('shop', 'fashion', 'Fashion house', [294, 198.4, 307, 207], 'handbags, watches, suits', 'designer bags, a watch case', [300.6, 203.6], (on) => [
      T('till-counter', 301.2, 200.2, 0, 'till'), T('round-rack', 297.2, 203.2), T('round-rack', 303.6, 203.6), on('w', 'clothes-wall-shelf', 204), ...[301.6, 303, 304.4].map((x) => on('s', 'mannequin', x))]),
  ],
};
export const HOTEL = { name: 'Hotel', scale: 23, floors: [GROUND] };

if (import.meta.filename === process.argv[1]) {
  if (!process.argv.includes('--watch')) await sheet(HOTEL, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-hotel-plan.png'));
  else {
    const f = GROUND, things = (q) => f.rooms.flatMap((r) => (r.things ?? []).filter(q).map((t) => t.rect));
    const e = watcher([...walls(f, FOOT), LIFTS, ...things((t) => t.tall)]), solid = [...walls(f, FOOT), LIFTS, ...things(() => true)];
    for (const r of f.rooms.filter((q) => q.key)) {
      const [x0, z0, x1, z1] = r.rect, near = (v, c) => Math.abs(v - c) < 0.05;
      const ways = f.doors.filter((d) => d.style !== 'counter' && (d.axis === 'x' ? (near(d.z, z0) || near(d.z, z1)) && d.x > x0 && d.x < x1 : (near(d.x, x0) || near(d.x, x1)) && d.z > z0 && d.z < z1))
        .map((d) => (d.axis === 'x' ? [d.x, d.z + (near(d.z, z0) ? 0.5 : -0.5)] : [d.x + (near(d.x, x0) ? 0.5 : -0.5), d.z]));
      const b = e.best(r, e.spots(r));
      console.log(`${r.name}: ${ways.length} ways in, all watched at once from ${e.together(r, ways)}%; best spot sees ${b.share}%`);
    }
    const out = { front: [262.5, 207.8], porters: [273.5, 207.8], wedding: [290.6, 207.8], 'bar street': [239.2, 203.6], staff: [247, 175.2], dock: [300.5, 175.2], 'shop front': [298.6, 207.8], 'shop stock': [307.8, 195.6] };
    const names = Object.keys(out), side = (p) => (p[1] > 207 ? 's' : p[1] < 176 ? 'n' : p[0] < 240 ? 'w' : 'e');
    names.forEach((a, i) => names.slice(i + 1).forEach((b) => side(out[a]) !== side(out[b]) && e.sees(out[a], out[b]) && console.log(`STRAIGHT THROUGH: ${a} to ${b}`)));
    const inn = Object.fromEntries(Object.entries(out).map(([k, p]) => [k, { s: [p[0], p[1] - 1.6], n: [p[0], p[1] + 1.6], w: [p[0] + 1.6, p[1]], e: [p[0] - 1.6, p[1]] }[side(p)]]));
    const prizes = { bags: [276.4, 198.9], 'card door': [244.2, 194], office: [250.4, 190.4], 'suite 1': [260.6, 181.6], 'suite 2': [270.6, 181.6], gifts: [292, 189.7], shop: [300, 202] };
    console.log('meters on foot |', Object.keys(prizes).join(' | '));
    for (const [k, p] of Object.entries(inn)) console.log(`  ${k} |`, Object.values(prizes).map((q) => Math.round(walk(FOOT, solid, p, q))).join(' | '));
  }
}
