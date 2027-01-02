// Downtown's department store, its plan: rooms, ways through and every piece of furniture, as a sheet
// (docs/features/maps/downtown.md). scripts/downtown-store.mjs builds from it, so change the plan, not the builder.
// A grand old store that sent every till's money upstairs by air tube: brass pipes run along the ceilings from
// each counter to the cash room, so whoever looks up knows where the money went. Two floors, and who uses them:
// - customers, by the avenue's doors: the grand hall, then up the escalators to toys, tea and furniture;
// - food shoppers, by their own door on the avenue; travelers, by the east one;
// - ladies with furs, by a quiet door on the west street: the salon, the furrier's workroom, and the cold
//   vault the furs summered in (the key room);
// - goods and staff, from the north: dock, stock, and the staff stair; what's bought upstairs is wrapped in
//   the packing room and comes back down to dispatch by a chute: a way down, never up.
// The parts meet in the grand hall, and upstairs at the escalators' head.
//
//   node scripts/downtown-store-plan.mjs [out.png]   (default node_modules/.cache/downtown-store-plan.png)
//   node scripts/downtown-store-plan.mjs --watch     who can watch what, and how far each way in is, instead
import { resolve } from 'node:path';
import { D, P, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';
import { walk, watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [248, 113, 302, 149];
/** The staff stair, one storey, folded: foot and head both at its south end. */
export const STAIR = [284, 125, 288.2, 132];
/** The grand hall's upper half, open through the second floor, and the escalators that climb it to the north. */
export const WELL = [268, 131, 278, 142];
export const ESCALATOR = [271.6, 131, 274.4, 139.2];
/** The parcel chute: its hopper in the packing room, its foot on the heap in the stock room below. */
export const CHUTE = [299.6, 123.8, 301.4, 125.6];

const SIZE = {
  'glass-counter': [2.4, 0.7], 'till-counter': [3.1, 0.85], 'display-partition': [3.04, 0.3, true], mannequin: [0.6, 0.4], 'retail-wall-shelf': [3, 0.5, true], 'retail-gondola-tall': [3, 0.7, true], 'retail-gondola': [3, 0.9], 'promo-tower': [1.2, 1.2, true], 'potted-plant': [0.95, 0.97],
  'cafe-counter': [3.76, 0.88], 'supermarket-shelf': [3, 0.9, true], 'fish-counter': [3, 0.8], 'produce-stand': [2.4, 1.1], 'liquor-shelf': [2.5, 0.7, true],
  'round-rack': [1.3, 1.3], 'clothes-rail': [2.4, 0.5, true], 'fur-rail': [2.4, 0.7, true], 'fitting-rooms': [3.6, 1.6, true], 'leather-sofa': [2.34, 1.02], 'mirror-stand': [0.8, 0.3], 'cataloging-table': [1.8, 0.8], 'packing-bench': [2, 0.9, true], 'metal-shelving': [1.2, 0.5, true], 'plan-chest': [1.3, 1.34], desk: [1.6, 0.76], 'office-chair': [0.62, 0.65], 'deposit-boxes': [3, 0.5, true],
  'camp-display': [2.4, 1.8], 'outdoor-shelf-low': [3, 0.9], 'kayak-rack': [4.2, 0.8], 'dumbbell-rack': [2.4, 0.6], 'pick-rack': [2.46, 1.16, true], 'roll-cage': [0.86, 0.76, true], 'crate-pallet': [1.2, 1, true], 'pallet-jack': [0.56, 1.63], 'stock-cartons': [1.2, 1], 'parcel-heap': [1.9, 1.9],
  'train-table': [3.4, 1.7], 'toy-bear': [1.4, 1.3, true], 'hotel-bed': [3.5, 2.2], 'bed-double': [1.8, 2.2], wardrobe: [1.9, 0.7, true], couch: [1.5, 0.82], armchair: [0.9, 0.82], 'coffee-table': [1.1, 0.6], 'fine-dining-table': [2.1, 1.1], 'bookcase-tall': [3.08, 0.46, true], 'tv-unit': [2.34, 0.52], 'surplus-wall-shelf': [3.04, 0.52, true], 'clothes-wall-shelf': [3.04, 0.52, true], 'toy-wall-shelf': [3.04, 0.52, true],
  'tube-desk': [3.2, 0.9, true], 'cash-counting-table': [1.9, 0.9], 'cash-shelf': [1.2, 0.5, true], 'file-shelf': [1.2, 0.5, true], 'locker-bank': [1.8, 0.5, true],
};
const T = placer(SIZE);
const back = (side, [x0, z0, x1, z1], prefab, at, name = '') => {
  const d = SIZE[prefab][1] / 2 + 0.14;
  return { n: () => T(prefab, at, z0 + d, 0, name), s: () => T(prefab, at, z1 - d, 180, name), w: () => T(prefab, x0 + d, at, 90, name), e: () => T(prefab, x1 - d, at, -90, name) }[side]();
};
const room = (zone, key, name, rect, why, loot, label, make, more = {}) => ({ ...space(name, 'room', rect, { key, why, loot, label, things: make((side, prefab, at, note) => back(side, rect, prefab, at, note)), ...more }), zone });
const sealed = (rect, name = '', label) => space(name, 'sealed', rect, label ? { label } : {});
const hall = (zone, key, rect, things = []) => ({ ...space('', 'hall', rect, { key, things }), zone });
const box = (name, [a, b, c, d], tall) => P(name, a, b, c - a, d - b, tall);
const pillar = (x, z) => P('', x - 0.4, z - 0.4, 0.8, 0.8, true);
const flights = ([a, b, c, d], way) => [box(way, [a + 0.15, b + 1.5, a + 2, d - 0.1]), box('', [c - 2, b + 1.5, c - 0.15, d - 0.1])];
/** Glass counters round a clerk, open at one end. */
const island = (x, z, open = 1) => [T('glass-counter', x, z - 1.5, 180), T('glass-counter', x, z + 1.5, 0), T('glass-counter', x - open * 1.55, z, open * -90)];

const GROUND = {
  name: 'Ground floor',
  foot: FOOT,
  outside: [],
  context: [['Avenue, the plaza to the west', [248, 149.3, 302, 153.4]], ['West street', [243.6, 113, 247.7, 149]], ['Loading apron, off the north street', [288.2, 108.6, 302, 112.7]], ['', [302.3, 117.2, 306, 140.1]], ['East street', [302.3, 140.3, 306, 149]]],
  flows: [
    ['customers', [[266.6, 152], [266.6, 147.2], [270.2, 145.4], [272.2, 140.6], [272.2, 133]]], ['customers', [[279.4, 152], [279.4, 147.2], [282.8, 145], [286, 142.8], [287.2, 141], [290, 141]]],
    ['customers', [[255, 152], [255, 146.6], [259, 138.6], [263.4, 138.4]]],
    ['furs', [[244.6, 130.4], [253, 130.4], [258.4, 127.6], [258.4, 121.6], [255, 121.4], [252.6, 121.4]]],
    ['goods', [[295.4, 109.6], [295.4, 120], [293.4, 124.6], [290.6, 133.2], [286.6, 133.8], [285.1, 131], [285.1, 127.6]]], ['parcels', [[300.5, 125], [298, 124.6], [297.4, 116.8], [296.4, 112]]],
  ],
  doors: [
    D(266.6, 149, 2.4, 'x', 'outside'), D(279.4, 149, 2.4, 'x', 'outside'), // the avenue's doors
    D(255, 149, 2, 'x', 'outside'), D(302, 145, 2, 'z', 'outside'), // food; travel
    D(248, 130.4, 1.6, 'z', 'outside'), D(295.4, 113, 4, 'x', 'outside'), // furs; the dock
    D(262, 138.4, 2.8, 'z', 'open'), D(262, 129, 2.4, 'z', 'open'), D(284, 143.6, 3, 'z', 'open'), // the hall to food, furs and travel
    D(251.2, 135, 2, 'x', 'open'), D(259, 125, 1.5, 'x'), D(264.6, 125, 1.4, 'x'), // food to furs; the workroom's two doors
    D(256, 121.2, 1.5, 'z', 'locked'), // the fur vault
    D(284, 133.5, 1.8, 'z', 'open'), D(286.2, 135, 1.8, 'x', 'open'), D(288.2, 133.5, 1.8, 'z', 'open'), { ...D(286.1, 132, 4.2, 'x', 'open'), full: true }, // staff: hall, travel, stock, and the stair, open to the crossing
    D(292.6, 123, 2.6, 'x', 'open'), D(298.6, 135, 1.6, 'x'), // stock to the dock and to travel
  ],
  windows: [W(273, 149, 7, 'x'), W(251, 149, 3.4, 'x'), W(259.2, 149, 3.6, 'x'), W(290, 149, 6, 'x'), W(297.4, 149, 5, 'x'), W(248, 142.6, 5, 'z')],
  rooms: [
    room('public', 'grand', 'Grand hall', [262, 125, 284, 149], 'two storeys high; everyone crosses it', 'plain: perfume, gloves, a few tills', [273, 144.6], (on) => [
      { ...box('up: escalators', ESCALATOR, true) }, ...island(266.6, 134), ...island(279.4, 134, -1), ...island(266.6, 143.4), ...island(279.4, 143.4, -1),
      ...[[267.2, 130.4], [278.8, 130.4], [267.2, 147], [278.8, 147]].slice(0, 2).map(([x, z]) => pillar(x, z)), ...row(2, 3.06, (o) => T('display-partition', 271.5 + o, 147.1, 180, o ? '' : 'show window')), ...row(4, 1.5, (o) => T('mannequin', 270.8 + o, 148.2)),
      on('n', 'retail-wall-shelf', 268.6), on('n', 'retail-wall-shelf', 277.4), on('n', 'till-counter', 273, 'till'), on('n', 'potted-plant', 283.2)]),
    room('public', 'food', 'Food hall', [248, 135, 262, 149], 'tea, tins and hampers', 'hampers, tea, wine', [257.6, 143.6], (on) => [
      on('w', 'cafe-counter', 138.8, 'deli'), ...[140.4, 145.4].map((z) => T('supermarket-shelf', 254.2, z, 0, 'shelves')), T('supermarket-shelf', 257.2, 140.4, 0), on('s', 'produce-stand', 251.4, 'hampers'), on('e', 'liquor-shelf', 143.6, 'wine'), on('e', 'till-counter', 146.8, 'till'), on('n', 'liquor-shelf', 255.2, 'tins'), on('n', 'produce-stand', 259.4)]),
    room('public', 'salon', 'Coats and furs', [248, 125, 262, 135], 'fitted sitting down, with a glass of something', 'designer coats, handbags', [255.4, 131.4], (on) => [
      T('round-rack', 252.6, 127.4), T('round-rack', 255.6, 128.6), T('leather-sofa', 257.6, 133.6, 180), T('mirror-stand', 259.4, 130.8, -90), on('n', 'clothes-rail', 250), on('s', 'fitting-rooms', 254.6, 'fitting'), on('w', 'clothes-rail', 133.4)]),
    room('staff', 'workroom', 'Furrier\'s workroom', [256, 117.5, 267, 125], 'mended, tagged and hung in the cold', 'tools, cloth, leather', [261.4, 121.8], (on) => [
      T('cataloging-table', 261, 119.6, 0, 'cutting'), T('cataloging-table', 263.2, 119.6, 0, 'cutting'), on('e', 'packing-bench', 119.4), on('e', 'metal-shelving', 121.6), on('n', 'clothes-rail', 258), T('mannequin', 265.2, 122.8), T('mannequin', 266.2, 122.8)]),
    room('key', 'vault', 'Fur vault', [248, 117.5, 256, 125], 'cold, windowless: where the city\'s furs spent the summer', 'KEY ROOM: furs, jewels', [252.4, 123.4], () => [
      ...[249.2, 251.6].flatMap((x) => [T('fur-rail', x, 119.1, 90, 'furs'), T('fur-rail', x, 122, 90, 'furs')]), T('deposit-boxes', 254, 117.9, 0, 'jewel boxes')]),
    room('public', 'travel', 'Travel and outdoors', [284, 135, 302, 149], 'packs, boots, tents: all of it worth wearing out', 'BUSY ROOM: backpacks, rigs, camp kit', [294.6, 141.2], (on) => [
      ...row(2, 3.1, (o) => T('retail-gondola-tall', 290.8 + o, 139.1, 0, 'packs')), ...row(2, 3, (o) => T('retail-gondola-tall', 287.8 + o, 143.6, 90, 'boots')), T('outdoor-shelf-low', 297.4, 143.6, 0, 'tents'), T('camp-display', 299.4, 138.6, 0, 'camp'), on('n', 'surplus-wall-shelf', 291.6, 'packs'), on('n', 'surplus-wall-shelf', 294.8, 'packs'), on('e', 'surplus-wall-shelf', 141.4), T('till-counter', 297.6, 147.2, 180, 'till'), on('w', 'surplus-wall-shelf', 147)]),
    hall('staff', 'crossing', [284, 132, 288.2, 135]),
    { ...space('', 'stairwell', STAIR, { things: flights(STAIR, 'up') }), zone: 'staff' },
    room('goods', 'stock', 'Stock and dispatch', [288.2, 123, 302, 135], 'shelved by floor; parcels come down the chute', 'boxed goods, parcels', [294.9, 125.3], () => [
      ...[127.6, 131].flatMap((z) => [291.2, 297.4, 299.9].map((x) => T('pick-rack', x, z, 0, 'racks'))), T('parcel-heap', 300.5, 124.7, 0, 'chute foot'), T('roll-cage', 297.2, 123.9), T('roll-cage', 289, 124.2)]),
    room('goods', 'dock', 'Dock', [288.2, 113, 302, 123], 'the truck backs up to the north street', 'crates', [295.2, 118.6], (on) => [
      ...row(2, 1.3, (o) => on('w', 'crate-pallet', 115 + o)), on('w', 'packing-bench', 119.6, 'checking'), on('e', 'crate-pallet', 115.2), on('e', 'locker-bank', 118), on('e', 'locker-bank', 119.9), T('roll-cage', 300.6, 122.2), T('roll-cage', 299.6, 122.2), T('pallet-jack', 291.6, 115.4)]),
    sealed([248, 113, 288.2, 117.5], 'Shut', [262, 115.4]), sealed([267, 117.5, 288.2, 125]),
  ],
};
const UPPER = {
  name: 'Second floor',
  foot: FOOT,
  context: [['', [302.3, 117.2, 306, 140.1]]],
  flows: [
    ['customers', [[273, 133], [273, 129.4], [265, 129.4], [265, 134], [267, 138], [267, 144.2], [271, 144.6]]], ['customers', [[273, 129.4], [281, 129.4], [281, 139], [285, 142.6]]],
    ['staff', [[287.1, 130], [287.1, 134], [290, 133.4], [296, 133.4]]], ['parcels', [[284.4, 138.4], [281.6, 135.2], [285.4, 135], [292, 133.8], [292, 129.6], [298.6, 125.4]]],
    ['takings', [[274, 128], [279.4, 127], [283, 133], [285, 135], [290, 134.4], [296, 134], [298, 136.8]]],
  ],
  doors: [
    D(273, 131, 9.6, 'x', 'open'), D(281, 131, 5.6, 'x', 'open'), // the landing: over the hall, and on round it
    D(265, 131, 3, 'x', 'open'), D(268, 144.4, 2, 'z', 'open'), D(278, 147, 2, 'z', 'open'), D(281, 136, 2.6, 'x', 'open'), // toys, tea, furniture
    D(284, 135, 1.5, 'z'), D(287.1, 132, 1.8, 'x', 'open'), D(292, 132, 1.5, 'x'), // staff only: their hall, the stair's head, packing
    D(294, 133.1, 1.4, 'z'), D(294, 140.6, 1.6, 'z', 'gate'), // the cash room: staff, and customers' accounts
  ],
  windows: [W(273, 142, 5, 'x')],
  rooms: [
    { ...space('Open to the hall below', 'hall', WELL, { key: 'well', label: [273, 140.6], things: [{ ...box('down: escalators', ESCALATOR) }] }) },
    room('public', 'landing', 'Hats and gloves', [262, 125, 284, 131], 'the escalators\' head', 'plain: scarves, gloves', [273, 127.9], (on) => [
      ...row(2, 3.06, (o) => on('n', 'clothes-wall-shelf', 264.4 + o)), ...row(2, 3.06, (o) => on('n', 'clothes-wall-shelf', 277 + o)), T('glass-counter', 268.6, 128.4, 0), T('glass-counter', 277.6, 128.4, 0), on('n', 'till-counter', 272.6, 'till'), T('mannequin', 283, 126.4), T('mannequin', 283, 127.4)]),
    hall('public', 'turn', [278, 131, 284, 136], [T('potted-plant', 278.8, 135.2)]),
    room('public', 'toys', 'Toys', [262, 131, 268, 149], 'the trains still run if you find the switch', 'toys, batteries', [265, 143], (on) => [
      T('train-table', 265, 139.6, 90, 'railway'), on('w', 'toy-wall-shelf', 134.2), on('w', 'toy-wall-shelf', 145), on('s', 'toy-bear', 263.2, 'bear'), on('e', 'toy-wall-shelf', 147.1)]),
    room('public', 'tea', 'Tearoom', [268, 142, 278, 149], 'a window over the grand hall', 'tea, cakes, silver', [272.4, 146.4], (on) => [
      on('s', 'cafe-counter', 272.4, 'counter'), T('fine-dining-table', 270.6, 143.9), T('fine-dining-table', 273.6, 143.9), T('fine-dining-table', 276.3, 143.9)]),
    room('public', 'furniture', 'Furniture', [278, 136, 294, 149], 'whole rooms, set up as if someone lived there', 'household goods, a few good pieces', [287, 142.8], (on) => [
      T('display-partition', 284.4, 140, 0), T('display-partition', 287.46, 140, 0), T('display-partition', 283, 145, 90), T('display-partition', 289, 145, 90),
      T('bed-double', 285.6, 138, 0, 'bedroom'), on('n', 'wardrobe', 288.2), on('n', 'wardrobe', 290.2), T('couch', 280.6, 142.6, 0), T('coffee-table', 280.6, 144), T('armchair', 280.6, 145.4, 180), T('fine-dining-table', 286, 146.6, 0, 'dining'), on('s', 'bookcase-tall', 285.4), T('hotel-bed', 291.4, 146.6, 180, 'bedroom'), T('tv-unit', 291.4, 142.4, 0)]),
    room('staff', 'staff', 'Staff hall', [284, 132, 294, 136], 'coats off, aprons on', 'lockers', [289.2, 134.2], (on) => [on('s', 'locker-bank', 289.4)]),
    { ...space('', 'stairwell', STAIR, { things: flights(STAIR, 'down').reverse() }), zone: 'staff' },
    room('goods', 'packing', 'Packing', [288.2, 123, 302, 132], 'wrapped, labeled, down the chute', 'parcels, paper, string', [295.4, 127.6], (on) => [
      { ...box('down: chute', CHUTE) }, ...row(3, 2.3, (o) => on('n', 'packing-bench', 290.6 + o)), ...row(2, 2.3, (o) => T('packing-bench', 295.4 + o, 131.3, 180)), on('e', 'roll-cage', 128), on('e', 'roll-cage', 129), on('w', 'stock-cartons', 125.4), on('w', 'stock-cartons', 129.4)]),
    room('money', 'cash', 'Cash room', [294, 132, 302, 144], 'every till\'s tube ends here', 'MAIN PRIZE: takings', [298, 140.4], (on) => [
      ...row(2, 3.22, (o) => T('tube-desk', 295.75 + o, 138, 180, 'tubes')), T('cash-counting-table', 297.6, 135.6, 0, 'counting'), ...row(3, 1.24, (o) => on('n', 'cash-shelf', 297.3 + o)), ...row(2, 1.24, (o) => on('s', 'file-shelf', 299.8 + o)), on('s', 'desk', 296.4, 'accounts'), T('office-chair', 296.4, 142.6, 0)]),
    sealed([248, 113, 262, 149], 'Shut', [255, 131]), sealed([262, 113, 288.2, 125]), sealed([288.2, 113, 302, 123]), sealed([294, 144, 302, 149]),
  ],
};
export const STORE = { name: 'Department store', scale: 19, floors: [GROUND, UPPER] };

if (import.meta.filename === process.argv[1]) {
  if (!process.argv.includes('--watch')) await sheet(STORE, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-store-plan.png'));
  else {
    const things = (f, q) => f.rooms.filter((r) => r.kind !== 'stairwell').flatMap((r) => (r.things ?? []).filter(q).map((t) => t.rect));
    const shut = (f) => [...walls(f, FOOT), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect)];
    const near = (v, c) => Math.abs(v - c) < 0.05;
    for (const f of STORE.floors) {
      // upstairs, glass over the hall is seen through
      const e = watcher([...shut({ ...f, doors: [...f.doors, ...(f === UPPER ? f.windows.map((w) => ({ ...w, style: 'open' })) : [])] }), ...things(f, (t) => t.tall)]);
      for (const r of f.rooms.filter((q) => q.key && q.kind === 'room')) {
        const [x0, z0, x1, z1] = r.rect, ways = f.doors.filter((d) => d.style !== 'counter' && (d.axis === 'x' ? (near(d.z, z0) || near(d.z, z1)) && d.x > x0 && d.x < x1 : (near(d.x, x0) || near(d.x, x1)) && d.z > z0 && d.z < z1)).map((d) => (d.axis === 'x' ? [d.x, d.z + (near(d.z, z0) ? 0.5 : -0.5)] : [d.x + (near(d.x, x0) ? 0.5 : -0.5), d.z]));
        console.log(`${r.name}: ${ways.length} ways in, all watched at once from ${e.together(r, ways)}%; best spot sees ${e.best(r, e.spots(r)).share}%`);
      }
    }
    const solid = (f) => [...shut(f), ...things(f, (t) => !/^(up|down)/.test(t.name)), ...(f === UPPER ? [[WELL[0], WELL[1] + 0.35, WELL[2], WELL[3]], CHUTE] : [ESCALATOR])];
    const [gs, us] = [solid(GROUND), solid(UPPER)], far = (s, a, b) => walk(FOOT, s, a, b);
    const e = watcher([...shut(GROUND), ...things(GROUND, (t) => t.tall)]);
    const out = { 'avenue west': [266.6, 149.8], 'avenue east': [279.4, 149.8], food: [255, 149.8], travel: [302.8, 145], furs: [247.2, 130.4], dock: [295.4, 112.2] };
    const names = Object.keys(out), side = (p) => (p[1] > 149 ? 's' : p[1] < 113 ? 'n' : p[0] < 248 ? 'w' : 'e');
    names.forEach((a, i) => names.slice(i + 1).forEach((b) => side(out[a]) !== side(out[b]) && e.sees(out[a], out[b]) && console.log(`STRAIGHT THROUGH: ${a} to ${b}`)));
    const inn = Object.fromEntries(Object.entries(out).map(([k, p]) => [k, { s: [p[0], p[1] - 1.6], n: [p[0], p[1] + 1.6], w: [p[0] + 1.6, p[1]], e: [p[0] - 1.6, p[1]] }[side(p)]]));
    const low = { packs: [292, 138], 'vault door': [256.7, 121.2], hampers: [251.4, 147], parcels: [298.8, 126.4], crates: [290.2, 117.6] }, high = { 'cash room': [299.6, 134.6], toys: [263.4, 137], furniture: [286, 144] };
    const foot = { escalator: [[273, 139.9], [273, 130.6], 9], stair: [[285.1, 132.6], [287.1, 132.6], 9] };
    console.log('meters on foot |', [...Object.keys(low), ...Object.keys(high)].join(' | '));
    for (const [k, p] of Object.entries(inn)) console.log(`  ${k} |`, [...Object.values(low).map((q) => far(gs, p, q)), ...Object.values(high).map((q) => Math.min(...Object.values(foot).map(([a, b, c]) => far(gs, p, a) + c + far(us, b, q))))].map(Math.round).join(' | '));
  }
}
