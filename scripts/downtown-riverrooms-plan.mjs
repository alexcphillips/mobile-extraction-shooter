// Downtown's rooms in the riverwalk's walls, their plan: twenty-two fronts made into sixteen places, with rooms,
// ways through and every piece of furniture, as a sheet for review (docs/features/maps/downtown.md). The
// builder reads it, so change the plan, not the builder. The fronts stay where scripts/downtown-river-plan.mjs
// has them (`fronts` reads their doors and windows from there); behind them, neighbors share a back room, so
// most have a second way out. The others have one front, and holding them is a gamble. On the bend (reach B)
// a floor is drawn square, in meters along the reach and across it. The luggage shop is the bank's.
//
//   node scripts/downtown-riverrooms-plan.mjs [out.png]   (default node_modules/.cache/downtown-riverrooms-plan.png)
//   node scripts/downtown-riverrooms-plan.mjs --watch     who can watch what in each place instead
import { resolve } from 'node:path';
import { D, row, W } from './calder-office-plan.mjs';
import { bays, CELLAR_LANDING, REACHES, ROOMS } from './downtown-river-plan.mjs';
import { placeKit, watchPlaces } from './mapkit/places.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';

/** Footprints at yaw 0, as scripts/prefabs.mjs measures them; true for what blocks a standing eye. */
const SIZE = {
  'hat-wall': [2.4, 0.5, true], 'dressing-table': [1.1, 0.92, true], 'flower-stand': [2.44, 1.04], 'guitar-wall': [3, 0.5, true], 'ice-cream-case': [3, 0.76], 'candy-wall': [3, 0.5, true], 'candy-barrels': [1.4, 0.8], 'meat-rail': [2.2, 0.7, true], 'drying-rack': [2, 0.7], 'helmet-wall': [2.4, 0.5, true], 'sugar-pan': [1.4, 1.1], 'costume-rail': [2.4, 0.6, true], 'dive-suit-rail': [2.4, 0.6, true],
  'fine-dining-table': [2.13, 1.06], 'booth-seat': [1.62, 2.19], 'diner-table': [1.13, 2.1], 'pub-table': [0.85, 0.85], 'bar-counter': [4.08, 1.44], 'back-bar': [4.04, 0.5, true], 'drinks-cabinet': [1.88, 0.55], 'cafe-counter': [3.76, 0.88], 'cafe-back-counter': [3.1, 0.55], 'leather-sofa': [2.34, 1.02], armchair: [0.86, 0.76], 'coffee-table': [1.1, 0.6], 'banquet-sideboard': [3.34, 0.71],
  'kitchen-range': [2.5, 0.88, true], 'kitchen-run': [2.44, 0.64, true], 'pizza-oven': [2.2, 1.42, true], 'prep-table': [2.2, 0.8], 'steel-sink': [1.9, 0.62], 'fridge-v2': [0.86, 0.83, true], 'chest-freezer': [1.52, 0.77], 'smoke-hearth': [2.6, 0.71, true], 'cold-shelf': [1.94, 0.52, true], 'ice-machine': [1.33, 1.03, true], 'fish-counter': [3.03, 0.76], 'fish-box-stack': [1.2, 1, true], 'filleting-table': [2, 0.8],
  'wine-rack': [1.94, 0.44, true], 'wine-barrel': [0.8, 0.8], 'liquor-shelf': [2.46, 0.66, true], 'keg-stack': [1.2, 1], 'stock-cartons': [1.2, 1], 'stock-crate': [1.2, 1.01], 'metal-shelving': [1.2, 0.5, true], 'metal-cabinet': [1.33, 0.65], 'bin-shelving': [2.86, 0.58, true], 'packing-bench': [2, 0.9, true],
  'till-counter': [3.09, 0.85], 'gift-shop-wall-shelf': [3, 0.47, true], 'display-partition': [3.04, 0.76, true], 'postcard-spinner': [0.5, 0.5, true], 'retail-wall-shelf': [3, 0.51, true], 'promo-table': [1.66, 0.96], 'museum-vitrine': [1.64, 1.64, true], 'glass-counter': [2.4, 0.68], 'grandfather-clock': [0.54, 0.53, true], 'globe-stand': [0.66, 0.66], 'potted-plant': [1, 1],
  'band-stage': [4.04, 2.62], 'speaker-stack': [1.14, 1.3, true], 'instrument-cases': [1.4, 0.5, true], 'tv-unit': [2.34, 0.52], 'pool-table': [2.7, 1.5], 'jacket-rail': [1.78, 0.5, true], 'coat-rack': [1.46, 0.54, true], 'mirror-stand': [0.76, 0.34, true], 'belongings-shelf': [1.64, 0.54, true], 'mall-bench': [2.3, 0.57], 'locker-bank': [1.8, 0.55, true], 'locker-bench': [1.9, 0.42],
  desk: [1.6, 0.76], 'office-chair': [0.65, 0.65], 'file-shelf': [1.2, 0.5, true], 'radio-rack': [0.95, 0.54, true], 'monitor-desk': [2.4, 0.8], 'plan-chest': [1.3, 1.34], 'printing-press': [1.4, 0.9, true], 'light-table': [2, 0.8], workbench: [2.45, 0.95, true], 'tool-chest': [0.8, 0.48], 'repair-bench': [2.3, 0.8, true],
  'inshore-boat': [2.24, 7.1, true], 'engine-stand': [1.1, 0.84], 'fishing-rod-rack': [1.4, 0.44, true], 'dive-bottle-rack': [2.6, 0.56, true], 'dive-compressor': [1.4, 0.64], 'ticket-machine': [0.84, 0.58, true], 'info-panel': [1.28, 0.5, true], 'chart-table': [2.4, 1.2],
};
const { T, room } = placeKit(SIZE);
const desk = (x, z, name = '') => [T('desk', x, z, 0, name), T('office-chair', x, z + 0.9, 180)];

const r2 = (n) => Math.round(n * 100) / 100;
/** How far the plan's river wall line stands from the river's middle: behind the front the river's builder makes. */
const LINE = 11.5;
/** The doors and windows of rooms in the walls, where the river's builder puts them; they match its front's openings, and the glass is its own. */
function fronts(...list) {
  const doors = [], windows = [];
  for (const name of list) {
    const m = ROOMS.find((q) => q.name === name);
    const [x0, z0] = m.r === 'B' ? [0, 0] : REACHES[m.r].at, z = r2(z0 + (m.bank === 'n' ? -LINE : LINE));
    for (const q of bays(m)) { const x = r2(x0 + q.at); if (q.door) doors.push({ ...D(x, z, q.width, 'x', 'outside'), h: q.top }); else if (!q.blind) windows.push({ ...W(x, z, q.width, 'x'), y: [q.bottom, q.top] }); }
  }
  return { doors, windows };
}
const place = ({ front, doors = [], ...f }) => { const o = fronts(...front); return { ...f, doors: [...o.doors, ...doors], windows: o.windows }; };

// ---------------------------------------------------------------- the west reach

const EATS = place({
  id: 'eats', name: 'River restaurant and taqueria', foot: [37, 257, 66, 269.5], front: ['River restaurant', 'Taqueria'],
  context: [['Riverwalk', [37, 270, 66, 273]]],
  flows: [['customers', [[42.9, 272], [42.9, 267]]], ['customers', [[61, 272], [61, 266.6]]], ['staff', [[48, 265], [48, 261.4], [57.4, 261.4], [57.4, 265]]]],
  doors: [D(48, 263.6, 1.6, 'x'), D(57.4, 263.6, 1.6, 'x'), D(44, 262.2, 1.5, 'z'), D(59.4, 260, 1.5, 'z'), D(64, 263.6, 1.5, 'x')],
  rooms: [
    room('public', 'dine', 'River restaurant', [37, 263.6, 54.4, 269.5], 'white cloths along the glass', 'the till, a jacket', [43.6, 266], (on) => [...[39, 46.9, 51].map((x) => T('fine-dining-table', x, 267.9, 0)), on('w', 'banquet-sideboard', 265.8), T('fine-dining-table', 43, 265.2, 0), T('fine-dining-table', 51.4, 265.2, 0)]),
    room('public', 'taco', 'Taqueria', [54.4, 263.6, 66, 269.5], 'order at the counter, eat on your feet', 'food', [61.4, 265.2], (on) => [T('cafe-counter', 59, 266.5, 90, 'counter'), T('pub-table', 63, 268.4), T('pub-table', 64.6, 266.4), on('w', 'cold-shelf', 266.6)]),
    room('staff', 'cook', 'Kitchen', [44, 257, 59.4, 263.6], 'one kitchen cooks for both', 'BUSY ROOM: food, knives', [51.4, 262.2], (on) => [on('n', 'kitchen-range', 47, 'range'), on('n', 'kitchen-range', 50, 'range'), on('n', 'pizza-oven', 53.2, 'oven'), on('n', 'steel-sink', 56.4), T('prep-table', 49, 259.9), T('prep-table', 52.6, 260.1), on('e', 'fridge-v2', 258)]),
    room('goods', 'cold', 'Cold room', [37, 257, 44, 263.6], 'the morning\'s catch', 'fish', [40.4, 260.8], (on) => [on('w', 'fish-box-stack', 258.4), on('w', 'fish-box-stack', 259.8), on('n', 'ice-machine', 41.2), on('s', 'chest-freezer', 39), on('s', 'chest-freezer', 41)]),
    room('goods', 'dry', 'Dry store', [59.4, 257, 66, 263.6], 'sacks and tins, and the way round', 'tins, rice, oil', [62.8, 260.6], (on) => [on('n', 'metal-shelving', 61), on('n', 'metal-shelving', 62.4), on('n', 'metal-shelving', 63.8), on('e', 'stock-cartons', 259.4), on('e', 'stock-cartons', 260.8)]),
  ],
});

const CELLAR = place({
  id: 'cellar', name: 'Wine cellar and souvenir shop', foot: [71, 259.5, 98, 269.5], front: ['Wine cellar', 'Souvenir shop'],
  context: [['Riverwalk', [71, 270, 98, 273]], ['Stair to the street', [77, 250.5, 80, 259.3]]],
  flows: [['customers', [[95.75, 272], [95.75, 266.2], [87.4, 265.4], [87.4, 262], [92, 263]]], ['staff', [[78.5, 256], [78.5, 261.4], [87, 262]]]],
  doors: [D(78.5, 259.5, 2.8, 'x', 'outside'), D(86, 262, 1.6, 'z'), D(87.4, 264.4, 1.5, 'x')],
  rooms: [
    room('public', 'wine', 'Wine cellar', [71, 259.5, 86, 269.5], 'barrels down the middle, racks round the walls', 'wine', [78.6, 266.6], (on) => [on('w', 'wine-rack', 261.4), on('w', 'wine-rack', 263.6), on('w', 'wine-rack', 265.8), on('e', 'wine-rack', 265), on('e', 'wine-rack', 267.2), ...[73.4, 74.4, 82.8, 83.8].map((x) => T('wine-barrel', x, 263.4)), ...[73.4, 74.4, 82.8, 83.8].map((x) => T('wine-barrel', x, 264.4)), T('wine-rack', 77.5, 263.4, 0, 'racks'), T('wine-rack', 79.5, 263.4, 0, 'racks'), T('pub-table', 78.5, 266.6), on('n', 'liquor-shelf', 73.6)]),
    room('public', 'gifts', 'Souvenir shop', [86, 264.4, 98, 269.5], 'postcards and ship models nobody needs', 'trinkets', [90.4, 268.6], (on) => [on('w', 'gift-shop-wall-shelf', 267.4), on('n', 'gift-shop-wall-shelf', 95), T('till-counter', 92, 267, 90, 'till'), T('promo-table', 89.4, 268.2, 0), T('postcard-spinner', 93.6, 268.4), T('postcard-spinner', 97.2, 265.4)]),
    room('money', 'curios', 'The dealer\'s store', [86, 259.5, 98, 264.4], 'what the postcards pay no rent for: old things with no papers', 'ANTIQUES: clocks, coins, carvings', [92.4, 263.6], (on) => [on('n', 'grandfather-clock', 89.6), on('n', 'grandfather-clock', 90.6), T('museum-vitrine', 92.4, 261.4, 0, 'case'), on('n', 'retail-wall-shelf', 95.4, 'shelves'), on('e', 'globe-stand', 263.2), on('e', 'glass-counter', 261.2)]),
  ],
});

const GUITARS = place({
  id: 'guitars', name: 'Guitar shop', foot: [102, 259, 112, 269.5], front: ['Guitar shop'],
  context: [['Riverwalk', [102, 270, 112, 273]]], flows: [['customers', [[107, 272], [107, 266], [104.4, 264.4], [104.4, 261.6]]]],
  doors: [D(104.4, 263.4, 1.5, 'x')],
  rooms: [
    room('public', 'strum', 'Guitar shop', [102, 263.4, 112, 269.5], 'try one, by the window', 'strings, a phone', [107.6, 265.2], (on) => [on('w', 'guitar-wall', 267.6, 'guitars'), on('e', 'guitar-wall', 266.4, 'guitars'), T('till-counter', 109, 264.9, 0, 'till'), T('speaker-stack', 103, 264.4, 90)]),
    room('staff', 'luthier', 'Workshop', [102, 259, 112, 263.4], 'necks in clamps, amps with their backs off', 'tools, small electronics', [107, 262.4], (on) => [on('n', 'workbench', 106), on('n', 'repair-bench', 109, 'amps'), on('e', 'instrument-cases', 261.9), on('w', 'metal-shelving', 260.4)]),
  ],
});

const TAPS = place({
  id: 'taps', name: 'Jazz cellar and taproom', foot: [27, 292.5, 63, 303], front: ['Jazz cellar', 'Taproom'],
  context: [['Riverwalk', [27, 289, 63, 292]], ['Stair to the jazz club', [33, 303.2, 44.2, 305.8]]],
  flows: [['customers', [[32.4, 290], [32.4, 296], [32, 300.6], [34.2, 302], [34.2, 304.4], [42, 304.4]]], ['staff', [[43, 300.6], [50.2, 300.6], [50.2, 296]]], ['customers', [[57.8, 290], [57.8, 296]]]],
  doors: [D(34.2, 303, CELLAR_LANDING, 'x', 'outside'), D(45, 300.6, 1.5, 'z'), D(50.2, 297.9, 1.5, 'x', 'open'), D(51.4, 298.9, 1.5, 'z'), D(60.6, 297.9, 1.5, 'x')],
  rooms: [
    room('public', 'blue', 'Jazz cellar', [27, 292.5, 45, 303], 'a piano under the low beams; the club\'s stair comes down behind the tables', 'bottles', [36.2, 297.6], (on) => [T('band-stage', 29.4, 298.4, 90, 'stage'), T('speaker-stack', 28, 302, 90), T('bar-counter', 42.6, 296.4, -90, 'bar'), on('e', 'back-bar', 296.4), T('pub-table', 34, 296.6), T('pub-table', 36.4, 298), T('pub-table', 36.4, 294.6), T('booth-seat', 39.6, 301.6, 180)]),
    room('public', 'taps', 'Taproom', [45, 292.5, 63, 297.9], 'six taps, a pool table', 'the till, a jacket', [56, 296.9], (on) => [T('bar-counter', 48.4, 294.7, 90, 'bar'), on('w', 'back-bar', 294.72), T('pool-table', 55.6, 295.4, 0, 'pool'), T('pub-table', 61.4, 294), T('pub-table', 52, 296.6), on('e', 'mall-bench', 296)]),
    room('staff', 'glasses', 'Glass wash', [45, 297.9, 51.4, 303], 'one sink between two bars, so one door each way', 'cloth, cleaner', [48.2, 301.6], (on) => [on('s', 'steel-sink', 47), on('s', 'kitchen-run', 49.6), on('n', 'metal-shelving', 46.4)]),
    room('goods', 'casks', 'Cask store', [51.4, 297.9, 63, 303], 'kegs rolled in off the boats', 'drink, mooring line', [57, 300.4], (on) => [...row(4, 1.4, (o) => on('s', 'keg-stack', 54 + o)), on('n', 'keg-stack', 54), on('n', 'keg-stack', 55.4), on('e', 'metal-shelving', 300.2), on('e', 'metal-shelving', 301.5)]),
  ],
});

const SWEETS = place({
  id: 'sweets', name: 'Ice cream parlor and candy shop', foot: [81, 292.5, 102, 303], front: ['Ice cream parlor', 'Candy shop'],
  context: [['Riverwalk', [81, 289, 102, 292]]],
  flows: [['customers', [[87, 290], [87, 295.4], [83.6, 297], [83.6, 300]]], ['staff', [[99.75, 290], [99.75, 295], [92.8, 297], [92.8, 300.6], [97, 300.6]]]],
  doors: [D(83.6, 297.7, 1.5, 'x'), D(92.8, 297.7, 1.5, 'x'), D(94.6, 300.6, 1.5, 'z')],
  rooms: [
    room('public', 'scoops', 'Ice cream parlor', [81, 292.5, 91, 297.7], 'twelve flavors, all melted', 'the till', [87.4, 296.8], (on) => [T('ice-cream-case', 85, 295.6, 180, 'flavors'), T('pub-table', 89.6, 294), T('pub-table', 83, 293.6), on('e', 'mall-bench', 295.9)]),
    room('public', 'candy', 'Candy shop', [91, 292.5, 102, 297.7], 'bins by the scoop', 'honey, sweets', [97.4, 296.8], (on) => [T('candy-barrels', 94.6, 294.8), T('candy-barrels', 96.9, 294.8), on('w', 'candy-wall', 294.6), on('s', 'till-counter', 97.6, 'till'), on('e', 'candy-wall', 295.6)]),
    room('staff', 'boil', 'Sugar kitchen', [81, 297.7, 94.6, 303], 'copper pans for both shops', 'sugar, foil, matches', [88, 301], (on) => [on('s', 'kitchen-range', 84), on('s', 'sugar-pan', 86.8, 'pans'), on('s', 'sugar-pan', 88.5, 'pans'), on('s', 'steel-sink', 91), T('prep-table', 87.6, 299.9), on('w', 'metal-shelving', 300.4), on('n', 'chest-freezer', 86.6)]),
    room('money', 'fumes', 'The night shift\'s store', [94.6, 297.7, 102, 303], 'after hours the same pans cooked something else', 'SMOKE GRENADES, flares', [98.4, 299.4], (on) => [on('s', 'packing-bench', 97, 'packing'), on('s', 'stock-crate', 99.4, 'crates'), on('s', 'stock-crate', 100.8), on('e', 'metal-shelving', 299.4), on('n', 'metal-cabinet', 97)]),
  ],
});

// ---------------------------------------------------------------- the bend, drawn square

const FLOWERS = place({
  id: 'flowers', name: 'Flower shop', foot: [6, -20, 15, -11.5], front: ['Flower shop'],
  context: [['Riverwalk', [6, -11, 15, -8]]], flows: [['customers', [[12.75, -9], [12.75, -14], [8, -15.4], [8, -18]]]], doors: [D(8, -15.6, 1.5, 'x')],
  rooms: [
    room('public', 'bloom', 'Flower shop', [6, -15.6, 15, -11.5], 'buckets to the door', 'honey, a wallet', [10.6, -12.2], (on) => [T('till-counter', 11.4, -14.6, 0, 'till'), on('w', 'flower-stand', -13.4, 'flowers'), on('e', 'potted-plant', -14.6), on('e', 'potted-plant', -13.4)]),
    room('staff', 'stems', 'Cutting room', [6, -20, 15, -15.6], 'ribbon, knives, cold water', 'scissors, cloth', [11, -17.4], (on) => [on('n', 'packing-bench', 9.4), on('n', 'cold-shelf', 12), on('e', 'steel-sink', -17.6)]),
  ],
});

const KARAOKE = place({
  id: 'karaoke', name: 'Karaoke den and backstage', foot: [5, 11.5, 28.6, 22], front: ['Karaoke den'],
  context: [['Riverwalk', [5, 8, 29, 11]], ['Stage', [29.3, 11.5, 32.5, 20]]],
  flows: [['customers', [[9.9, 9], [9.9, 14], [7.5, 18.6]]], ['staff', [[31, 14.4], [20, 14.4], [20, 18.6]]]],
  doors: [D(18.6, 14.2, 1.5, 'z'), D(7.4, 16.8, 1.4, 'x'), D(12.4, 16.8, 1.4, 'x'), D(20, 16.8, 1.5, 'x'), D(21.4, 19.6, 1.5, 'z'), D(26.4, 16.8, 1.5, 'x'), D(28.6, 14.4, 1.6, 'z', 'outside')],
  rooms: [
    room('public', 'songs', 'Karaoke den', [5, 11.5, 18.6, 16.8], 'pick a song, wait for a room', 'the till, drinks', [12.6, 14.4], (on) => [T('cafe-back-counter', 15.6, 15.6, 180, 'songs'), on('w', 'leather-sofa', 14.4), T('pub-table', 7.4, 13), T('pub-table', 16.6, 12.6)]),
    room('guests', 'duet', 'Room one', [5, 16.8, 10, 22], 'a sofa and a screen', 'a phone', [7.5, 19.4], (on) => [on('s', 'leather-sofa', 7.5), on('w', 'tv-unit', 18.6), T('coffee-table', 7.5, 20)]),
    room('guests', 'solo', 'Room two', [10, 16.8, 15, 22], 'a mirror that is a window from behind', 'a jacket', [12.5, 19.4], (on) => [on('s', 'leather-sofa', 12.5), on('w', 'tv-unit', 19.6), T('coffee-table', 12.5, 20)]),
    room('money', 'tapes', 'The recordist\'s room', [15, 16.8, 21.4, 22], 'every booth was filmed, and the guests were not nobodies', 'BLACKMAIL FILES, drives', [18.2, 19.4], (on) => [on('s', 'monitor-desk', 17.2, 'recorders'), T('office-chair', 17.2, 20.6, 0), on('w', 'file-shelf', 18.2), on('w', 'radio-rack', 19.6), on('s', 'metal-cabinet', 20)]),
    room('staff', 'dress', 'Dressing room', [18.6, 11.5, 28.6, 16.8], 'mirrors and nerves, a door from the stage', 'bags, make-up', [24, 14.2], (on) => [on('n', 'dressing-table', 21), on('n', 'dressing-table', 22.3), on('n', 'dressing-table', 23.6), on('s', 'locker-bank', 23.4), on('n', 'mall-bench', 26.4)]),
    room('goods', 'robes', 'Costume store', [21.4, 16.8, 28.6, 22], 'rails for forty shows', 'clothes', [25.4, 18.6], (on) => [T('costume-rail', 24.6, 19.9, 0, 'costumes'), on('s', 'costume-rail', 23.8, 'costumes'), on('s', 'costume-rail', 26.4), on('e', 'stock-crate', 18.4)]),
  ],
});

const STEAK = place({
  id: 'steak', name: 'Steakhouse and prop store', foot: [51.4, 11.5, 72, 22], front: ['Steakhouse'],
  context: [['Riverwalk', [51, 8, 72, 11]], ['Stage', [47.5, 11.5, 50.7, 20]]],
  flows: [['customers', [[62.6, 9], [62.6, 14]]], ['staff', [[49, 14.4], [55, 14.4], [55, 19.4], [66, 19.4], [69, 19.4]]]],
  doors: [D(51.4, 14.4, 1.6, 'z', 'outside'), D(56.6, 19.4, 1.5, 'z'), D(60, 16.8, 1.6, 'x'), D(66.4, 19.4, 1.5, 'z')],
  rooms: [
    room('goods', 'props', 'Prop store', [51.4, 11.5, 56.6, 22], 'painted trees and a tin moon; it gives the cooks a back way', 'rope, paint', [53.6, 17.4], (on) => [on('n', 'stock-crate', 52.3), on('n', 'stock-crate', 53.6), on('w', 'bin-shelving', 18), on('s', 'speaker-stack', 52.4), on('s', 'speaker-stack', 53.8), on('e', 'metal-shelving', 13), on('e', 'metal-shelving', 16.4)]),
    room('public', 'steaks', 'Steakhouse', [56.6, 11.5, 72, 16.8], 'booths against the kitchen wall', 'the till, a jacket', [65.4, 14], (on) => [T('booth-seat', 63.6, 15.5, 180), T('booth-seat', 66, 15.5, 180), T('booth-seat', 68.4, 15.5, 180), T('fine-dining-table', 58.6, 13.2, 90), on('e', 'drinks-cabinet', 15.4)]),
    room('staff', 'grillk', 'Kitchen', [56.6, 16.8, 66.4, 22], 'an open fire, cut off from the room', 'food, knives', [61.4, 20], (on) => [on('s', 'smoke-hearth', 59.4, 'fire'), on('s', 'kitchen-run', 62.2), on('s', 'steel-sink', 64.8), T('prep-table', 62.6, 18.9)]),
    room('money', 'hang', 'Meat locker', [66.4, 16.8, 72, 22], 'aged sixty days, and worth the walk', 'PRIME BEEF: one or two cuts', [69.2, 20], (on) => [on('e', 'meat-rail', 18.1, 'beef'), on('n', 'meat-rail', 69.1, 'beef'), on('s', 'chest-freezer', 69.2), on('e', 'steel-sink', 20.5)]),
  ],
});

const TICKETS = place({
  id: 'tickets', name: 'Boat tickets', foot: [66, -20, 75, -11.5], front: ['Boat tickets'],
  context: [['Riverwalk', [66, -11, 75, -8]]], flows: [['visitors', [[72.75, -9], [72.75, -14], [73.4, -17]]]], doors: [D(73.4, -15.6, 1.5, 'x')],
  rooms: [
    room('public', 'quay', 'Boat tickets', [66, -15.6, 75, -11.5], 'timetables for boats that left', 'coin, a bag', [69.4, -12.4], (on) => [T('till-counter', 69.4, -14.6, 0, 'tickets'), on('w', 'info-panel', -12.6), on('e', 'ticket-machine', -14.4)]),
    room('staff', 'skippers', 'Skippers\' room', [66, -20, 75, -15.6], 'charts, and lockers for the crews', 'river maps, jackets', [70, -17.2], (on) => [on('n', 'locker-bank', 68), on('n', 'locker-bank', 70), T('chart-table', 68.6, -17.3, 0, 'charts'), on('e', 'coat-rack', -18.6)]),
  ],
});

// ---------------------------------------------------------------- the east reach

const HATS = place({
  id: 'hats', name: 'Oyster bar and hat shop', foot: [208, 240.5, 236, 248.5], front: ['Oyster bar', 'Hat shop'],
  context: [['Riverwalk', [208, 249, 236, 252]]],
  flows: [['customers', [[214, 251], [214, 246]]], ['customers', [[233.75, 251], [233.75, 246.6], [228.6, 245.8], [228.2, 243]]], ['staff', [[217.4, 246.6], [222, 246.4], [225.6, 242.6], [230, 242.6]]]],
  doors: [D(220, 246.6, 1.5, 'z'), D(227, 242.6, 1.5, 'z'), D(228.2, 244.5, 1.5, 'x')],
  rooms: [
    room('public', 'shells', 'Oyster bar', [208, 240.5, 220, 248.5], 'shucked while you stand', 'food, a bottle', [212.4, 245.4], (on) => [T('fish-counter', 212, 243.2, 0, 'oysters'), T('fish-counter', 215.2, 243.2, 0, 'oysters'), on('n', 'kitchen-run', 211), on('n', 'steel-sink', 214.4), T('pub-table', 210, 246.6), T('pub-table', 216.8, 246.2), on('w', 'leather-sofa', 245), T('pub-table', 218, 244.4)]),
    room('goods', 'ice', 'Ice store', [220, 240.5, 227, 248.5], 'sawdust, ice and a damp wall that has come down', 'fish', [223.6, 245.6], (on) => [on('n', 'ice-machine', 222), on('n', 'fish-box-stack', 223.6), on('n', 'fish-box-stack', 225), on('w', 'chest-freezer', 243.6), on('s', 'chest-freezer', 224.2), T('filleting-table', 223.6, 244)]),
    room('public', 'brims', 'Hat shop', [227, 244.5, 236, 248.5], 'felt and straw on every wall', 'hats, a wallet', [231.4, 247.6], (on) => [on('w', 'hat-wall', 246.9, 'hats'), on('n', 'hat-wall', 231.4, 'hats'), on('e', 'hat-wall', 246.4)]),
    room('money', 'domes', 'The hatter\'s back room', [227, 240.5, 236, 244.5], 'a hatter knows heads: the steel ones are kept in here', 'HELMETS, a headset some raids', [231.4, 243.8], (on) => [on('n', 'workbench', 230.4, 'blocks'), on('n', 'helmet-wall', 233.2, 'helmets'), on('e', 'metal-cabinet', 242.8)]),
  ],
});

const ESPRESSO = place({
  id: 'espresso', name: 'Espresso bar', foot: [251, 243, 261, 248.5], front: ['Espresso bar'],
  context: [['Riverwalk', [251, 249, 261, 252]]], flows: [['customers', [[256, 251], [256, 246.6]]]],
  rooms: [room('public', 'shots', 'Espresso bar', [251, 243, 261, 248.5], 'one counter, one door, under the stair from the street', 'coffee, a laptop bag', [256, 247.4], (on) => [T('cafe-counter', 255, 245.3, 0, 'counter'), on('n', 'cafe-back-counter', 255), T('pub-table', 252.2, 247.6), T('pub-table', 259.6, 247.6), on('e', 'mall-bench', 245)])],
});

const BOATS = place({
  id: 'boats', name: 'Boathouse', foot: [284, 240.5, 300, 248.5], front: ['Boathouse'],
  context: [['Riverwalk', [284, 249, 300, 252]]], flows: [['customers', [[290, 251], [290, 246], [294, 242.6], [298, 243]]]], doors: [D(295.8, 242.4, 1.5, 'z')],
  rooms: [
    room('public', 'slip', 'Boat shop', [284, 240.5, 295.8, 248.5], 'one boat in from the water, its engine out', 'pumps, mooring line, fuel', [291.6, 247.4], (on) => [T('inshore-boat', 286.2, 244.6, 0, 'boat'), on('n', 'workbench', 289.6), on('n', 'tool-chest', 291.6), T('engine-stand', 290.4, 244.2), on('e', 'bin-shelving', 246.4), on('n', 'fishing-rod-rack', 293.2)]),
    room('money', 'nightcrew', 'The night crew\'s room', [295.8, 240.5, 300, 248.5], 'they ran the river without lamps', 'NIGHT VISION: one, some raids', [298, 245.4], (on) => [on('e', 'locker-bank', 242.4, 'lockers'), on('e', 'locker-bank', 244.4, 'lockers'), on('e', 'locker-bench', 247), on('s', 'metal-cabinet', 297.4)]),
  ],
});

const DIVERS = place({
  id: 'divers', name: 'Dive shop', foot: [330, 240.5, 344, 248.5], front: ['Dive shop'],
  context: [['Riverwalk', [330, 249, 344, 252]]], flows: [['customers', [[338.75, 251], [338.75, 247.4], [342, 245.6], [342, 242.6], [334, 242.6]]]], doors: [D(342, 244.5, 1.5, 'x'), D(337.6, 242.6, 1.5, 'z')],
  rooms: [
    room('public', 'fins', 'Dive shop', [330, 244.5, 344, 248.5], 'masks and fins for tourists', 'a dry bag, torches', [336.6, 247.8], (on) => [on('n', 'dive-suit-rail', 332.4, 'suits'), on('n', 'till-counter', 336, 'till'), on('w', 'glass-counter', 247), on('e', 'retail-wall-shelf', 246.9)]),
    room('back', 'air', 'Air room', [337.6, 240.5, 344, 244.5], 'bottles filled for the day\'s dives', 'air tanks', [340.6, 243.8], (on) => [on('n', 'dive-bottle-rack', 340, 'bottles'), on('n', 'dive-compressor', 342.6), on('e', 'locker-bench', 242.9)]),
    room('money', 'finds', 'The finds', [330, 240.5, 337.6, 244.5], 'three hundred years of things dropped off bridges, drying', 'RIVER FINDS: gold coin, compasses, rings', [334.4, 243.8], (on) => [on('n', 'drying-rack', 334.6, 'drying'), on('n', 'drying-rack', 332.2, 'drying'), on('w', 'metal-shelving', 243), on('s', 'metal-cabinet', 332.4)]),
  ],
});

const DANCE = place({
  id: 'dance', name: 'Dance hall', foot: [206, 271.5, 221, 282], front: ['Dance hall'],
  context: [['Riverwalk', [206, 268, 221, 271]]], flows: [['customers', [[211.6, 269], [211.6, 275]]], ['staff', [[217.4, 276], [217.4, 280]]]], doors: [D(209, 277.8, 2, 'x', 'open'), D(217.4, 277.8, 1.5, 'x'), D(213.6, 280, 1.5, 'z')],
  rooms: [
    room('public', 'tango', 'Dance hall', [206, 271.5, 221, 277.8], 'chairs round the walls, the floor left clear to dance', 'bags under the chairs', [213.4, 274.4], (on) => [on('e', 'band-stage', 274.6, 'band'), on('w', 'mall-bench', 274.4), on('s', 'mall-bench', 212), on('s', 'speaker-stack', 214.6), T('pub-table', 207.6, 272.6), T('pub-table', 208, 276)]),
    room('staff', 'wraps', 'Coats', [206, 277.8, 213.6, 282], 'everyone who ran left theirs', 'JACKETS to search', [209.6, 280.6], (on) => [on('s', 'coat-rack', 207.4, 'coats'), on('s', 'coat-rack', 209.1, 'coats'), on('s', 'coat-rack', 210.8, 'coats'), on('w', 'belongings-shelf', 279.8)]),
    room('back', 'tune', 'Band room', [213.6, 277.8, 221, 282], 'and the way round to the coats', 'a bag', [217.6, 279.8], (on) => [on('s', 'instrument-cases', 216), on('s', 'leather-sofa', 218.6), on('e', 'mirror-stand', 279.4)]),
  ],
});

const PRESS = place({
  id: 'press', name: 'Cantina and engraver', foot: [276, 271.5, 307, 281.5], front: ['Cantina', 'Engraver'],
  context: [['Riverwalk', [276, 268, 307, 271]], ['Stair to the street', [282, 281.7, 285, 290.5]]],
  flows: [['customers', [[282, 269], [281.4, 276], [280.6, 279.6], [283.5, 280.4], [283.5, 286]]], ['staff', [[290, 279], [296, 279]]], ['visitors', [[302, 269], [302, 275], [305.4, 276.6], [304.4, 279]]]],
  doors: [D(283.5, 281.5, 2.8, 'x', 'outside'), D(292, 279, 1.5, 'z'), D(305.4, 276.6, 1.5, 'x')],
  rooms: [
    room('public', 'agave', 'Cantina', [276, 271.5, 292, 281.5], 'long tables, a wall of bottles, a back stair everyone knows', 'food, bottles', [284, 277.4], (on) => [on('w', 'back-bar', 276.6), T('bar-counter', 278.6, 276.6, 90, 'bar'), T('diner-table', 286.4, 274.4, 0), T('diner-table', 289.6, 274.4, 0), T('diner-table', 283, 275, 0), T('liquor-shelf', 282.3, 278.4, 0, 'bottles'), T('liquor-shelf', 284.8, 278.4, 0, 'bottles'), on('s', 'booth-seat', 288.4), on('s', 'keg-stack', 279.6), T('pub-table', 289.6, 277.4)]),
    room('public', 'prints', 'Engraver', [292, 271.5, 307, 276.6], 'maps and views of the river, framed while you wait', 'maps', [298, 275.4], (on) => [on('w', 'plan-chest', 274), on('s', 'till-counter', 300.6, 'till'), T('display-partition', 297.2, 273.6, 90, 'prints'), on('s', 'gift-shop-wall-shelf', 295), on('e', 'plan-chest', 273.6)]),
    room('money', 'plates', 'Press room', [292, 276.6, 307, 281.5], 'copper plates of papers worth more than maps', 'BEARER BONDS: a sheet or two', [299.4, 280], (on) => [on('s', 'printing-press', 300.6, 'press'), on('s', 'printing-press', 303.4, 'press'), on('n', 'light-table', 297.4, 'plates'), on('s', 'light-table', 296.6, 'drying'), on('e', 'file-shelf', 280), on('n', 'metal-cabinet', 300.4)]),
  ],
});

const MIXERS = place({
  id: 'mixers', name: 'Cocktail cellar', foot: [331, 271.5, 347, 282], front: ['Cocktail cellar'],
  context: [['Riverwalk', [331, 268, 347, 271]]], flows: [['customers', [[337, 269], [337, 275], [334, 277.4], [334, 279.6], [341, 280]]]], doors: [D(334, 277.3, 3, 'x', 'open'), D(341.4, 279.8, 1.5, 'z'), D(344.4, 277.3, 1.5, 'x')],
  rooms: [
    room('public', 'mix', 'Cocktail cellar', [331, 271.5, 347, 277.3], 'gold and green, one long bar', 'bottles, the till', [337, 275.2], (on) => [on('e', 'back-bar', 274.2), T('bar-counter', 344.2, 274.1, -90, 'bar'), T('pub-table', 332.6, 274), T('pub-table', 339.6, 275.8), T('pub-table', 335.4, 274.2)]),
    room('public', 'velvet', 'Lounge', [331, 277.3, 341.4, 282], 'low seats out of the river\'s sight', 'phones, a purse', [337.6, 279.4], (on) => [on('s', 'leather-sofa', 334), on('s', 'leather-sofa', 338), T('coffee-table', 334, 280), T('coffee-table', 338, 280), on('e', 'armchair', 281.2), on('w', 'armchair', 279.6)]),
    room('goods', 'bitters', 'Bottle store', [341.4, 277.3, 347, 282], 'the other way round the bar', 'drink', [344.2, 280], (on) => [on('s', 'liquor-shelf', 343.4), on('e', 'liquor-shelf', 280.2), on('n', 'stock-cartons', 342.4)]),
  ],
});

export const RIVERROOMS = { name: 'Downtown\'s rooms along the riverwalk', scale: 17, rows: 112, floors: [EATS, CELLAR, GUITARS, TAPS, SWEETS, FLOWERS, KARAOKE, STEAK, TICKETS, HATS, ESPRESSO, BOATS, DIVERS, DANCE, PRESS, MIXERS] };

/** The reach a floor is drawn square to, where it isn't in map meters. */
export const reachOf = (id) => (['flowers', 'karaoke', 'steak', 'tickets'].includes(id) ? 'B' : null);
/** Every place's outline as [reach or null, x0, z0, x1, z1], for what the ground and the cliff must leave open. */
export const DUG = RIVERROOMS.floors.map((f) => [reachOf(f.id), ...f.foot]);

if (import.meta.filename === process.argv[1]) {
  if (process.argv.includes('--watch')) watchPlaces(RIVERROOMS);
  else await sheet(RIVERROOMS, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-riverrooms-plan.png'));
}
