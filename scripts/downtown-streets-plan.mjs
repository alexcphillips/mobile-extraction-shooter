// Downtown's small places on its north, west and east streets, their plan: thirteen tenants in nine buildings,
// with rooms, ways through and every piece of furniture, as a sheet for review (docs/features/maps/downtown.md).
// The builder reads it, so change the plan, not the builder.
// The larger shells are split between tenants with no door between them, as round the plaza, each tenant with
// two ways in and one thing worth going in for that no other place has:
// - coffee roaster and camera shop; army surplus; bar and boxing gym; convenience store and print shop, all
//   round one alley on the north street, with a service alley cut behind the bar;
// - nightclub, pawn shop and barbershop on the west; jeweler, gunsmith and cafe on the east.
//
//   node scripts/downtown-streets-plan.mjs [out.png]   (default node_modules/.cache/downtown-streets-plan.png)
//   node scripts/downtown-streets-plan.mjs --watch     who can watch what in each place instead
import { resolve } from 'node:path';
import { D, row, W } from './calder-office-plan.mjs';
import { placeKit, shellIn, watchPlaces } from './mapkit/places.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';

/** Footprints at yaw 0, as scripts/prefabs.mjs measures them; true for what blocks a standing eye. */
const SIZE = {
  // still to be made: the roaster, the ring and the bag
  'coffee-roaster': [2.2, 1.6, true], 'boxing-ring': [5.6, 5.6], 'punch-bag': [0.5, 0.5, true],
  'espresso-bar': [3.5, 0.9], 'cafe-counter': [3.76, 0.9], 'cafe-back-counter': [3.1, 0.6], 'table-and-chairs': [1.4, 1.6], 'fine-dining-table': [2.1, 1.1], 'pub-table': [0.86, 0.86], 'booth-seat': [1.62, 2.2], 'diner-table': [1.14, 2.1],
  'sack-pallet': [1.2, 1], 'metal-shelving': [1.2, 0.5, true], 'stock-cartons': [1.2, 1], 'packing-bench': [2, 0.9, true], 'pallet-jack': [0.6, 1.6], 'roll-cage': [0.86, 0.76, true],
  desk: [1.6, 0.76], 'metal-desk': [1.5, 0.76], 'office-chair': [0.62, 0.65], 'file-shelf': [1.2, 0.5, true], 'metal-cabinet': [1.32, 0.65], 'cataloging-table': [1.8, 0.8], armchair: [0.9, 0.8], 'coffee-table': [1.1, 0.6], 'leather-sofa': [2.34, 1.02], 'lounge-table': [1, 1],
  'glass-counter': [2.4, 0.7], 'retail-wall-shelf': [3, 0.5, true], 'retail-gondola': [3, 0.9], 'display-partition': [3.04, 0.76, true], 'repair-bench': [2.3, 0.8, true], 'light-table': [2, 0.8], 'photo-booth': [2.2, 1.2, true], 'till-counter': [3.1, 0.85],
  'jacket-rail-army': [1.8, 0.5, true], 'round-rack': [1.3, 1.3, true], 'outdoor-shelf-low': [2.4, 0.8], 'fitting-rooms': [3.64, 1.6, true], 'vest-stand': [0.76, 0.56, true], 'armor-stand': [0.78, 0.6, true], footlocker: [0.96, 0.58], 'issue-counter': [3.1, 0.8], 'folding-table': [1.8, 0.8], 'clothes-rail': [2.4, 0.5, true], 'mirror-stand': [0.8, 0.34, true], 'belongings-shelf': [1.64, 0.54, true],
  'bar-counter': [4.1, 1.4], 'back-bar': [4, 0.5, true], 'pool-table': [2.7, 1.5], dartboard: [0.8, 0.46], 'keg-stack': [1.2, 1], 'liquor-shelf': [2.46, 0.66, true], 'kitchen-range': [2.5, 0.9, true], 'kitchen-run': [2.44, 0.64, true], 'prep-table': [2.2, 0.8], 'fridge-v2': [0.86, 0.83, true], 'wine-rack': [2, 0.5, true],
  'dumbbell-rack': [2.4, 0.56], 'weight-bench': [2.16, 1.5], treadmill: [0.8, 1.8], 'locker-bank': [1.8, 0.55, true], 'locker-bench': [1.9, 0.42], 'double-vanity': [2.46, 0.56], 'steel-sink': [1.9, 0.62], 'restroom-basin': [0.9, 0.5], 'jewel-showcase': [3.04, 0.47, true], 'hunting-wall-shelf': [3.04, 0.52, true], 'surplus-wall-shelf': [3.04, 0.52, true], 'grocery-wall-shelf': [3.04, 0.52, true], 'camera-wall-shelf': [3.04, 0.52, true], 'exam-bed': [0.8, 1.9], 'medical-cart': [0.74, 0.54], 'medicine-cabinet': [0.62, 0.24, true], 'mall-bench': [2.3, 0.57],
  'supermarket-shelf': [3, 0.9, true], 'checkout-lane': [1.2, 3.02], 'cold-shelf': [1.94, 0.52, true], 'chest-freezer': [1.5, 0.8], 'ice-machine': [1.33, 1.03, true], 'vending-machine': [1, 0.81, true],
  'printing-press': [1.4, 0.9, true], 'paper-reel': [1.26, 1.27], photocopier: [1.22, 0.74], plotter: [1.7, 0.66], 'plan-chest': [1.3, 1.34],
  'dj-booth': [3, 1.11], 'speaker-stack': [1.14, 1.3, true], 'toilet-stall': [1, 1.87, true], 'coat-rack': [1.46, 0.54, true], 'velvet-rope': [2.36, 0.36], 'floor-lamp': [0.5, 0.5],
  'pawn-case': [2.44, 1], 'pawn-gondola': [3, 0.83, true], 'teller-counter': [3, 0.8, true], 'salon-station': [1.1, 0.96, true], 'waiting-seats': [2.7, 1.06],
  lathe: [2.9, 0.88, true], 'milling-machine': [1.64, 1.31, true], workbench: [2.4, 0.9, true], 'gun-wall-rack': [3.04, 0.5, true], 'rifle-rack': [1.8, 0.62, true], 'rifle-case-stack': [1.3, 0.5], 'ammo-can-stack': [1.2, 1], 'deposit-boxes': [3.04, 0.54, true],
  'pizza-oven': [2.2, 1.42, true],
};
const { T, room } = placeKit(SIZE);

const COFFEE = {
  id: 'coffee', name: 'Coffee roaster and camera shop',
  foot: [67.9, 18.1, 103.5, 36.5],
  context: [['Lane', [63.8, 18.1, 67.7, 36.5]], ['The alley', [103.7, 18.1, 107.4, 36.5]], ['West pavement', [67.9, 36.7, 75.5, 39.6]]],
  flows: [['customers', [[71.6, 38.8], [71.6, 33], [75, 31.4]]], ['goods', [[65.4, 21.4], [72, 21.4], [84, 23]]], ['customers', [[105.6, 32], [100, 32], [95, 32]]], ['staff', [[105.6, 21.4], [99, 21.4], [93, 21.8]]]],
  doors: [
    D(71.6, 36.5, 2, 'x', 'outside'), D(67.9, 21.4, 2.2, 'z', 'outside'), // the pavement, and sacks in from the lane
    D(78.4, 27, 1.8, 'x', 'open'), D(80, 24.6, 2, 'z', 'open'), D(86.4, 27, 1.5, 'x'), D(80, 34.6, 1.5, 'z'), // roastery, sacks, cupping room twice
    D(103.5, 32, 2, 'z', 'outside'), D(103.5, 21.4, 1.6, 'z', 'outside'), D(98.4, 26, 1.8, 'x', 'open'), D(95.6, 20.6, 1.5, 'z'), D(90, 26, 1.5, 'x'), // the camera shop's
  ],
  windows: [W(67.9, 31.6, 5, 'z'), W(103.5, 28.6, 3, 'z'), W(103.5, 35, 2, 'z')],
  rooms: [
    room('public', 'brew', 'Coffee bar', [67.9, 27, 80, 36.5], 'you drink beside the roaster', 'the till', [73.4, 34.6], (on) => [
      on('n', 'espresso-bar', 74.2, 'bar'), T('pub-table', 69.2, 29.2), T('pub-table', 69.2, 31.6), T('pub-table', 69.2, 34), T('leather-sofa', 76.6, 35.7, 180), on('e', 'grocery-wall-shelf', 31.6, 'beans')]),
    room('back', 'roast', 'Roastery', [67.9, 18.1, 80, 27], 'green beans in, roasted, bagged', 'tools, fuel', [71.6, 25], (on) => [
      T('coffee-roaster', 73.6, 19.2, 0, 'roaster'), T('coffee-roaster', 77, 19.2, 0, 'roaster'), on('w', 'metal-shelving', 24.6), T('packing-bench', 75, 24, 0, 'bagging')]),
    room('goods', 'green', 'Sack store', [80, 18.1, 88, 27], 'pallets off the boat, unopened', 'CONTRABAND in one sack', [84, 24.8], (on) => [
      ...row(4, 1.7, (o) => on('n', 'sack-pallet', 81.4 + o)), ...row(3, 1.7, (o) => T('sack-pallet', 82.2 + o, 21.4)), T('pallet-jack', 87, 24.6)]),
    room('money', 'cup', 'Tasting room', [80, 27, 88, 36.5], 'buyers taste and sign here', 'papers, a phone', [84, 34.4], (on) => [
      T('cataloging-table', 83.4, 31, 0, 'tasting'), T('cataloging-table', 85.3, 31), on('e', 'file-shelf', 29.4), on('e', 'metal-cabinet', 33.4), T('desk', 82.4, 28.2, 0), on('s', 'armchair', 86.6)]),
    room('public', 'camera', 'Camera shop', [88, 26, 103.5, 36.5], 'glass counters, used lenses at the back', 'cameras, batteries', [95.6, 34.8], (on) => [
      ...row(3, 2.44, (o) => T('glass-counter', 92 + o, 29.2, 0, o ? '' : 'lenses')), on('w', 'camera-wall-shelf', 31), on('w', 'camera-wall-shelf', 34.2), T('glass-counter', 97.6, 32.8, 90, 'used'), on('n', 'camera-wall-shelf', 93.6), T('glass-counter', 94, 32.8, 90, 'film'), on('s', 'photo-booth', 101.2, 'photos')]),
    room('public', 'studio', 'Studio', [95.6, 18.1, 103.5, 26], 'portraits and passport pictures', 'bags, a laptop', [99.4, 24.6], (on) => [
      on('n', 'display-partition', 98.6, 'backdrop'), T('armchair', 98.6, 19.6), T('floor-lamp', 97.2, 21.4, 180), T('floor-lamp', 100, 21.4, 180), on('w', 'clothes-rail', 23.8, 'costumes'), on('e', 'mirror-stand', 23.6), on('e', 'metal-cabinet', 25)]),
    room('money', 'optic', 'Optics bench', [88, 18.1, 95.6, 26], 'lenses are ground and sights are set', 'SCOPES', [91.8, 23.6], (on) => [
      on('n', 'repair-bench', 90, 'optics'), on('n', 'repair-bench', 92.4), on('w', 'metal-cabinet', 21), on('w', 'metal-shelving', 23.6), T('light-table', 91.8, 21.6, 0)]),
  ],
};

const SURPLUS = {
  id: 'clothing', name: 'Army surplus',
  foot: [75.7, 36.7, 103.5, 56.3],
  context: [['North street', [75.7, 56.5, 103.5, 59.4]], ['West pavement', [71.8, 39.8, 75.5, 56.3]], ['The alley', [103.7, 36.7, 107.4, 56.3]]],
  flows: [['customers', [[84, 58.6], [84, 53], [88.4, 53]]], ['goods', [[106, 40.6], [99, 40.6], [91, 43.6]]], ['staff', [[73.4, 42], [79, 43]]]],
  doors: [
    D(84, 56.3, 2, 'x', 'outside'), D(103.5, 40.6, 2.4, 'z', 'outside'), D(75.7, 42.8, 1.5, 'z', 'outside'),
    D(81, 46.5, 1.8, 'x', 'open'), D(86, 44.4, 1.5, 'z'), D(100.6, 46.5, 1.6, 'x'), D(94.5, 54.4, 1.6, 'z'), D(91, 46.5, 1.6, 'x'),
  ],
  windows: [W(79.2, 56.3, 4, 'x'), W(89.6, 56.3, 4, 'x')],
  rooms: [
    room('public', 'surplus', 'Surplus store', [75.7, 46.5, 94.5, 56.3], 'rails of old uniforms, packs on the shelves', 'packs, boots, canteens', [85, 51.6], (on) => [
      T('jacket-rail-army', 77.8, 48.9, 0, 'uniforms'), ...[[80, 48.9], [77.6, 51.4], [80, 51.4]].map(([x, z]) => ({ ...T('clothes-rail', x, z), colors: { 'cloth-a': '#4f5a3c', 'cloth-b': '#8a8462', 'cloth-c': '#5c6149' } })), ...row(2, 2.6, (o) => T('outdoor-shelf-low', 86.8 + o, 49, 0, 'packs')), T('round-rack', 82.4, 49), T('round-rack', 82.4, 51.6), ...row(2, 2.6, (o) => T('outdoor-shelf-low', 86.8 + o, 51.6, 0, 'boots')), T('till-counter', 90.4, 54.4, 180, 'till'), on('w', 'surplus-wall-shelf', 54.2), on('e', 'surplus-wall-shelf', 50)]),
    room('staff', 'mend', 'Mending room', [75.7, 36.7, 86, 46.5], 'bought by the bale, washed, mended, priced', 'cloth, sewing kit', [80.8, 42.2], (on) => [
      ...[78, 80.6].map((x) => ({ ...on('n', 'clothes-rail', x), colors: { 'cloth-a': '#4f5a3c', 'cloth-b': '#8a8462', 'cloth-c': '#5c6149' } })), on('n', 'fitting-rooms', 84, 'fitting'), T('folding-table', 79, 40, 0, 'mending'), T('folding-table', 80.9, 40), on('s', 'stock-cartons', 77.4)]),
    room('goods', 'bales', 'Stock', [86, 36.7, 103.5, 46.5], 'crates off the truck from the alley', 'FOOTLOCKERS, unopened', [96, 43.6], (on) => [
      ...row(4, 1.24, (o) => on('n', 'metal-shelving', 88 + o)), ...row(4, 1.24, (o) => on('n', 'metal-shelving', 94.4 + o)), ...row(2, 1.1, (o) => T('footlocker', 89.4 + o, 41.4, 0, o ? '' : 'lockers')), T('folding-table', 89.9, 42.6, 0, 'sorting'), { ...on('w', 'clothes-rail', 40), colors: { 'cloth-a': '#4f5a3c', 'cloth-b': '#8a8462', 'cloth-c': '#5c6149' } }, on('s', 'stock-cartons', 95), on('s', 'stock-cartons', 96.4), ...[41.9, 42.44].flatMap((z, i) => row(4, 1.24, (o) => T('metal-shelving', 94.6 + o, z, i ? 0 : 180)))]),
    room('money', 'kit', 'Collector\'s corner', [94.5, 46.5, 103.5, 56.3], 'the good kit, kept by the owner\'s desk', 'VESTS AND PLATES', [99, 53], (on) => [
      ...row(4, 1.5, (o) => T('vest-stand', 97.4 + o, 49.6, 0, o ? '' : 'vests')), on('e', 'armor-stand', 52), on('e', 'armor-stand', 53.4), T('desk', 97.6, 51.6, 0), on('s', 'metal-cabinet', 98.6)]),
  ],
};

const BAR = {
  id: 'bar', name: 'Bar and boxing gym',
  foot: [112.1, 19.8, 154.5, 39.6],
  context: [['The alley', [108.4, 19.8, 111.9, 39.6]], ['Service alley', [112.1, 16.2, 154.5, 19.6]], ['Yard', [154.7, 19.8, 158.4, 26.6]]],
  flows: [['customers', [[110, 33.4], [116, 33.4], [121, 32.6]]], ['goods', [[123.4, 18], [123.4, 23.6]]], ['customers', [[157, 23.2], [151, 23.2], [145, 28]]], ['staff', [[137.6, 18], [137.6, 26], [137.6, 32]]]],
  doors: [
    D(112.1, 33.4, 2, 'z', 'outside'), D(112.1, 22.2, 1.6, 'z', 'outside'), D(123.4, 19.8, 2, 'x', 'outside'), // front, kitchen, drink in
    D(115, 27.6, 1.5, 'x'), D(120, 24.6, 1.5, 'z'), D(125.6, 27.6, 1.5, 'x'), D(127.4, 22.4, 1.5, 'z'), D(130.6, 27.6, 1.5, 'x'), D(126.6, 36.6, 3, 'z', 'open'),
    D(154.5, 23.2, 2, 'z', 'outside'), D(137.6, 19.8, 1.6, 'x', 'outside'), D(141, 25.6, 1.6, 'z'), D(136.2, 29.6, 1.5, 'x'), D(141, 37.6, 1.6, 'z'), // the gym's
  ],
  windows: [W(112.1, 30, 3, 'z'), W(112.1, 37, 3, 'z')],
  rooms: [
    room('public', 'taps', 'Bar', [112.1, 27.6, 126.6, 39.6], 'one long bar, booths by the windows', 'the till, snacks', [119.4, 34.6], (on) => [
      on('n', 'back-bar', 119.4), T('bar-counter', 119.4, 30.4, 0, 'bar'), ...row(4, 2.4, (o) => T('booth-seat', 114.6 + o, 38.3, 0)), T('pub-table', 114, 30.4), T('pub-table', 125, 32.4)]),
    room('public', 'darts', 'Darts and pool', [126.6, 27.6, 134, 39.6], 'the back room, where regulars sit', 'jackets, coins', [130.2, 30.8], (on) => [
      T('pool-table', 130.4, 34, 0, 'pool'), on('s', 'dartboard', 130.4, 'darts'), on('e', 'mall-bench', 30.6), on('e', 'pub-table', 37.6)]),
    room('staff', 'grill', 'Kitchen', [112.1, 19.8, 120, 27.6], 'burgers and fries', 'food', [116.2, 23.6], (on) => [on('n', 'kitchen-range', 116.6, 'range'), on('n', 'fridge-v2', 119), on('w', 'kitchen-run', 25.2), T('prep-table', 116.8, 25.2)]),
    room('goods', 'cellar', 'Keg store', [120, 19.8, 127.4, 27.6], 'drink comes in from the service alley', 'beer, mixers', [123.6, 24.6], (on) => [on('w', 'keg-stack', 21), on('w', 'keg-stack', 22.4), on('s', 'metal-shelving', 122.4), on('n', 'stock-cartons', 126.2)]),
    room('money', 'landlord', 'Landlord\'s office', [127.4, 19.8, 134, 27.6], 'the good bottles are kept under his eye', 'TOP SHELF BOTTLES', [130.8, 24.6], (on) => [T('desk', 131.2, 22.4, 180, 'desk'), T('office-chair', 131.2, 21.5, 0), on('n', 'liquor-shelf', 129), on('e', 'liquor-shelf', 22.6, 'bottles')]),
    room('public', 'ring', 'Ring hall', [141, 19.8, 154.5, 39.6], 'the ring in the middle, bags down one wall', 'BUSY ROOM: gym bags', [149.6, 27.4], (on) => [
      T('boxing-ring', 147.6, 32.4, 0, 'ring'), ...row(5, 1.7, (o) => T('punch-bag', 153.2, 28.6 + o, 0)), on('n', 'dumbbell-rack', 145), on('n', 'dumbbell-rack', 147.6), T('weight-bench', 145.6, 22.9), ...row(3, 1.2, (o) => T('treadmill', 145.4 + o, 38.4, 180)), on('w', 'mall-bench', 29.6), on('w', 'mall-bench', 33)]),
    room('staff', 'change', 'Changing room', [134, 19.8, 141, 29.6], 'lockers, straight out to the alley', 'LOCKERS', [137.6, 27.6], (on) => [...row(3, 1.9, (o) => on('w', 'locker-bank', 22 + o, 'lockers')), T('locker-bench', 136.2, 23.9, 90), on('e', 'restroom-basin', 21.9), on('e', 'restroom-basin', 23.3)]),
    room('money', 'cut', 'Cutman\'s room', [134, 29.6, 141, 39.6], 'fighters are patched up between rounds', 'MEDICAL: the only store of it here', [137.8, 36.6], (on) => [T('exam-bed', 137, 33, 90, 'couch'), T('exam-bed', 137, 35.4, 90, 'couch'), on('w', 'medicine-cabinet', 32), on('w', 'medicine-cabinet', 33), T('medical-cart', 139, 33.2), on('s', 'metal-cabinet', 136), on('s', 'metal-cabinet', 137.6), on('e', 'belongings-shelf', 31.4)]),
  ],
};

const STORE = {
  id: 'convenience', name: 'Convenience store and print shop',
  foot: [112.1, 39.8, 154.5, 56.9],
  context: [['The alley', [108.4, 39.8, 111.9, 56.9]], ['North street', [112.1, 57.1, 154.5, 60]], ['Side pavement', [154.7, 47.2, 158.4, 56.9]]],
  flows: [['customers', [[122, 59.2], [122, 54], [117, 51.4]]], ['goods', [[110, 43], [117, 43], [125, 43.4]]], ['customers', [[147, 59.2], [147, 53]]], ['goods', [[157.4, 48.8], [151, 47], [141, 46.6]]], ['money', [[139.4, 47], [139.4, 53]]]],
  doors: [
    D(122, 56.9, 2, 'x', 'outside'), D(112.1, 43, 2, 'z', 'outside'), D(116, 46.4, 1.8, 'x', 'open'), D(124.4, 42.4, 1.6, 'z'), D(129.6, 44.6, 1.4, 'z'), D(132, 46.4, 1.5, 'x'),
    D(147, 56.9, 2, 'x', 'outside'), D(154.5, 48.8, 2, 'z', 'outside'), D(150.6, 50.4, 1.8, 'x', 'open'), D(136.4, 50.4, 1.5, 'x'), D(144, 55.6, 1.5, 'z'),
  ],
  windows: [W(116.6, 56.9, 5, 'x'), W(128.6, 56.9, 5, 'x'), W(151.4, 56.9, 3.4, 'x')],
  rooms: [
    room('public', 'aisles', 'Convenience store', [112.1, 46.4, 134, 56.9], 'three short aisles, tills by the door', 'BUSY ROOM: food, water, batteries', [122.6, 51.9], (on) => [
      ...[49, 53.6].flatMap((z, i) => [T('supermarket-shelf', 116.4 + i, z), T('supermarket-shelf', 129 - i, z)]), T('checkout-lane', 124.6, 54.9, 0, 'till'), ...row(3, 2, (o) => on('n', 'cold-shelf', 119.6 + o, o ? '' : 'drinks')), on('e', 'grocery-wall-shelf', 51.4), on('w', 'vending-machine', 48.4)]),
    room('goods', 'back', 'Stock', [112.1, 39.8, 124.4, 46.4], 'crates in from the alley', 'cases of food', [119, 44.6], (on) => [...row(5, 1.24, (o) => on('n', 'metal-shelving', 116 + o)), on('s', 'stock-cartons', 119), on('s', 'stock-cartons', 120.4), on('s', 'roll-cage', 122.2)]),
    room('goods', 'chill', 'Cold store', [124.4, 39.8, 129.6, 46.4], 'behind the drinks wall', 'ice, drinks', [127, 44.8], (on) => [on('n', 'chest-freezer', 126), on('n', 'chest-freezer', 127.8), on('s', 'ice-machine', 126)]),
    room('money', 'till', 'Manager', [129.6, 39.8, 134, 46.4], 'the camera screens', 'small cash', [131.8, 43.8], (on) => [T('desk', 132, 41, 0, 'screens'), T('office-chair', 132, 41.9, 180), on('e', 'file-shelf', 44)]),
    room('back', 'press', 'Press room', [134, 39.8, 154.5, 50.4], 'paper in, print out, in a line', 'ink, solvent, tools', [146.4, 46], (on) => [
      ...row(3, 3.4, (o) => T('printing-press', 139 + o, 43.4, 0, 'press')), ...row(4, 1.5, (o) => on('n', 'paper-reel', 148.6 + o)), on('w', 'metal-shelving', 42), on('w', 'metal-shelving', 43.3), T('packing-bench', 142.6, 47.6, 0, 'trimming'), T('packing-bench', 144.7, 47.6)]),
    room('public', 'copy', 'Copy shop', [144, 50.4, 154.5, 56.9], 'copies, cards, posters', 'paper, a phone', [149.8, 54.4], (on) => [T('issue-counter', 147.6, 52.4, 0, 'counter'), on('e', 'photocopier', 52.2), on('e', 'photocopier', 53.7), on('s', 'mall-bench', 151.6)]),
    room('money', 'forge', 'The back desk', [134, 50.4, 144, 56.9], 'passes and passports, for those who ask', 'FORGED PAPERS: passes, intel', [139.6, 55], (on) => [T('light-table', 139.6, 53.2, 0, 'forger'), on('s', 'plotter', 136.6), on('w', 'file-shelf', 52.4), on('w', 'file-shelf', 53.7), on('n', 'metal-cabinet', 140.6), T('plan-chest', 142.8, 51.4)]),
  ],
};

const CLUB = {
  id: 'nightclub', name: 'Nightclub',
  foot: [61.7, 82.6, 96.2, 110.3],
  context: [['Street side', [61.7, 79, 96.2, 82.4]], ['Lane behind the restaurant', [61.7, 110.5, 96.2, 114]], ['West side', [58, 82.6, 61.5, 110.3]]],
  flows: [['customers', [[68, 80.4], [68, 86.6], [73, 89], [77, 94]]], ['goods', [[80, 112.6], [80, 107], [72, 106]]], ['staff', [[59, 107], [64.6, 106], [64.6, 102], [67.4, 99.6], [67.4, 96.6]]]],
  doors: [
    D(68, 82.6, 2.4, 'x', 'outside'), D(80, 110.3, 2.2, 'x', 'outside'), D(61.7, 107, 1.8, 'z', 'outside'),
    D(75.4, 88.6, 2.4, 'z', 'open'), D(86, 91, 9, 'x', 'open'), D(70.6, 94.6, 1.5, 'z'), D(67.4, 99, 1.5, 'x'), D(70.6, 101.8, 1.5, 'z'), D(64.6, 104, 1.5, 'x'), D(73.4, 104, 1.8, 'x', 'open'), D(76, 107.4, 1.6, 'z'), D(82, 104, 1.8, 'x', 'open'), D(87.2, 104, 1.4, 'x'), D(93.2, 104, 1.4, 'x'),
  ],
  windows: [],
  rooms: [
    room('public', 'foyer', 'Foyer and coats', [61.7, 82.6, 75.4, 91], 'pay, leave your coat, go round the corner', 'COATS', [68, 88.8], (on) => [T('issue-counter', 63.9, 88.2, 90, 'cloakroom'), on('w', 'coat-rack', 86), on('w', 'coat-rack', 87.6), on('w', 'coat-rack', 89.2), on('n', 'velvet-rope', 71.6), on('s', 'mall-bench', 70)]),
    room('public', 'lounge', 'Lounge bar', [75.4, 82.6, 96.2, 91], 'raised booths along the wall, over the floor', 'bottles, the till', [85, 87.4], (on) => [on('n', 'back-bar', 82), on('n', 'back-bar', 86.1), T('bar-counter', 82, 85.2, 0, 'bar'), T('bar-counter', 86.1, 85.2), on('e', 'leather-sofa', 85), on('e', 'leather-sofa', 88.6), T('lounge-table', 93.6, 86.8)]),
    room('public', 'floor', 'Dance floor', [70.6, 91, 96.2, 104], 'dark, loud, one booth over it', 'BUSY ROOM: bags, phones', [83, 98.8], (on) => [on('e', 'dj-booth', 97.6, 'decks'), on('e', 'speaker-stack', 94.6), on('e', 'speaker-stack', 100.6), on('w', 'speaker-stack', 98.4), on('s', 'leather-sofa', 78.4), T('pub-table', 76, 93), T('pub-table', 79, 94.4), T('pub-table', 76.4, 99.6), T('pub-table', 89, 102.4)]),
    room('money', 'promoter', 'Promoter\'s office', [61.7, 91, 70.6, 99], 'what he sold on the floor is kept here', 'STIMS', [67, 97], (on) => [T('desk', 65.6, 94.4, -90, 'desk'), T('office-chair', 64.7, 94.4, 90), on('n', 'leather-sofa', 67.4), on('w', 'metal-cabinet', 92.6), on('s', 'file-shelf', 65)]),
    room('staff', 'door', 'Doormen', [61.7, 99, 70.6, 104], 'what they took off people on the way in', 'KNIVES, a pistol some raids', [66.6, 102], (on) => [on('w', 'belongings-shelf', 100.6, 'taken'), on('w', 'metal-cabinet', 102.6), on('n', 'folding-table', 64.4)]),
    room('back', 'stage', 'Backstage', [61.7, 104, 76, 110.3], 'acts change here, cases by the door', 'instruments, electronics', [69.4, 107], (on) => [on('s', 'locker-bank', 64), on('s', 'mirror-stand', 69.4), on('s', 'clothes-rail', 72), on('n', 'leather-sofa', 69.4)]),
    room('goods', 'kegs', 'Delivery', [76, 104, 84, 110.3], 'drink comes in, bottles go out', 'drink', [80.4, 106.2], (on) => [on('e', 'keg-stack', 106), on('e', 'keg-stack', 107.4), on('s', 'stock-cartons', 77), on('e', 'roll-cage', 109.2)]),
    room('public', 'mens', 'Men', [84, 104, 90, 110.3], '', '', [87, 107], (on) => [...row(3, 1.02, (o) => T('toilet-stall', 85.9 + o, 109.1, 180)), on('w', 'double-vanity', 105.8)]),
    room('public', 'womens', 'Women', [90, 104, 96.2, 110.3], '', '', [93.4, 107], (on) => [...row(3, 1.02, (o) => T('toilet-stall', 92 + o, 109.1, 180)), on('e', 'double-vanity', 105.8)]),
  ],
};

const PAWN = {
  id: 'pawn', name: 'Pawn shop',
  foot: [21.9, 115.4, 29.6, 138.8],
  context: [['West street', [18, 115.4, 21.7, 138.8]], ['Corner', [21.9, 112, 29.6, 115.2]]],
  flows: [['customers', [[19, 133.4], [24, 133.4], [24, 129]]], ['staff', [[25.6, 113], [25.6, 118.6], [28.2, 120], [28.2, 123], [24, 125.4]]]],
  doors: [D(21.9, 133.4, 1.8, 'z', 'outside'), D(25.6, 115.4, 1.5, 'x', 'outside'), D(28.4, 120.6, 1.4, 'x'), D(23.4, 126.2, 1.4, 'x')],
  windows: [W(21.9, 129, 4, 'z'), W(21.9, 137, 2, 'z')],
  rooms: [
    room('public', 'pawn', 'Pawn shop', [21.9, 126.2, 29.6, 138.8], 'the counter across the room, hocked guitars on the wall', 'watches, guitars, tools', [25, 135.8], (on) => [T('pawn-case', 25.9, 129.4, 0, 'watches'), T('pawn-case', 23.5, 131.8, 90), on('e', 'pawn-gondola', 133.4), on('s', 'retail-wall-shelf', 25.6), T('office-chair', 27, 128.2, 180)]),
    room('money', 'pledge', 'Pledge store', [21.9, 120.6, 29.6, 126.2], 'everything still waiting for its owner', 'ONE HOCKED GUN', [25.6, 122.6], (on) => [on('w', 'belongings-shelf', 122), on('w', 'belongings-shelf', 123.7), on('s', 'belongings-shelf', 26), on('s', 'belongings-shelf', 27.7)]),
    room('staff', 'pback', 'Back room', [21.9, 115.4, 29.6, 120.6], 'tagged, tested, wrapped', 'tools', [25.6, 118.6], (on) => [on('w', 'repair-bench', 117.4, 'testing'), on('e', 'metal-cabinet', 118)]),
  ],
};

const BARBER = {
  id: 'barber', name: 'Barbershop',
  foot: [21.9, 139, 29.6, 164.2],
  context: [['West street', [18, 139, 21.7, 164.2]], ['Yard behind', [29.8, 143.4, 33.4, 164.2]], ['Square', [21.9, 164.4, 29.6, 167.4]]],
  flows: [['customers', [[19, 148.6], [24, 148.6], [25.6, 145]]], ['staff', [[32, 161.6], [26, 161.6], [24, 159], [24, 156.6]]]],
  doors: [D(21.9, 148.6, 1.8, 'z', 'outside'), D(29.6, 161.6, 1.6, 'z', 'outside'), D(28, 151, 1.5, 'x'), D(24, 158, 1.5, 'x')],
  windows: [W(21.9, 144, 5, 'z')],
  rooms: [
    room('public', 'chairs', 'Barbershop', [21.9, 139, 29.6, 151], 'four chairs, mirrors, a bench to wait on', 'the till, a jacket', [25, 149.6], (on) => [...row(4, 2, (o) => on('e', 'salon-station', 141 + o, o ? '' : 'chairs')), on('w', 'waiting-seats', 144), on('n', 'retail-wall-shelf', 24.4)]),
    room('money', 'stolen', 'Bag room', [21.9, 151, 29.6, 158], 'phones and bags bought with no questions', 'STOLEN BAGS', [26.4, 156.6], (on) => [T('folding-table', 25.4, 154.2, 0, 'sorting'), on('w', 'belongings-shelf', 153), on('w', 'belongings-shelf', 154.7), on('n', 'belongings-shelf', 24), on('e', 'metal-cabinet', 156)]),
    room('staff', 'towels', 'Wash room', [21.9, 158, 29.6, 164.2], 'towels and a sink, out to the yard', 'cloth', [26, 160], (on) => [on('s', 'steel-sink', 24), on('s', 'metal-shelving', 26.6), on('s', 'metal-shelving', 27.84), on('e', 'stock-cartons', 159.3)]),
  ],
};

const JEWELER = {
  id: 'jewelry', name: 'Jeweler',
  foot: [335, 161.9, 358.9, 178.5],
  context: [['Side street', [331.4, 161.9, 334.8, 178.5]], ['East street', [359.1, 161.9, 362.6, 178.5]], ['Lane', [335, 178.7, 358.9, 181.8]]],
  flows: [['customers', [[332.6, 167.6], [338, 167.6], [342, 170]]], ['staff', [[361.4, 167.4], [356.6, 167.4], [356.6, 173], [352, 176.4]]]],
  doors: [D(335, 167.6, 2, 'z', 'outside'), D(358.9, 167.4, 1.6, 'z', 'outside'), D(347, 168.6, 1.5, 'z'), D(356.6, 170.4, 1.5, 'x'), D(353.4, 176.6, 1.5, 'z'), D(347, 173.4, 1.8, 'z', 'gate')],
  windows: [W(335, 164, 2.6, 'z'), W(335, 173.4, 4, 'z')],
  rooms: [
    room('public', 'gems', 'Showroom', [335, 161.9, 347, 178.5], 'cases in a ring, a grille before the strongroom', 'smashed cases, a few rings', [341, 176], (on) => [T('glass-counter', 339.6, 171, 0, 'rings'), T('glass-counter', 342.6, 171), T('glass-counter', 341, 165, 0, 'watches'), T('glass-counter', 344, 165), on('s', 'jewel-showcase', 338.6, 'necklaces'), on('n', 'jewel-showcase', 339), on('s', 'armchair', 336.1)]),
    room('staff', 'setting', 'Workshop', [347, 161.9, 358.9, 170.4], 'stones are cut and set', 'fine tools, chemicals', [353, 166.4], (on) => [...row(3, 2.34, (o) => on('n', 'repair-bench', 349.6 + o, 'bench')), on('e', 'metal-cabinet', 164.4), on('s', 'light-table', 350.6)]),
    room('money', 'strong', 'Strongroom', [347, 170.4, 353.4, 178.5], 'trays go in every night', 'GEMS AND GOLD', [350.4, 174.4], (on) => [on('s', 'deposit-boxes', 349.6, 'trays'), on('n', 'cataloging-table', 350.2, 'sorting')]),
    room('staff', 'buyer', 'Buyer\'s office', [353.4, 170.4, 358.9, 178.5], 'the books, between the benches and the trays', 'papers', [356, 173], (on) => [on('s', 'file-shelf', 358), T('desk', 356.4, 176, 0), T('office-chair', 356.4, 176.9, 180)]),
  ],
};

const CAFE = {
  id: 'cafe', name: 'Gunsmith and cafe',
  foot: [332.2, 184.2, 360.5, 213.2],
  context: [['Lane', [332.2, 181.4, 360.5, 184]], ['Side street', [328.8, 184.2, 332, 213.2]], ['East street', [360.7, 184.2, 364.2, 213.2]], ['South pavement', [332.2, 213.4, 360.5, 216.6]]],
  flows: [['customers', [[330, 188], [336, 188], [338, 192]]], ['staff', [[363, 187.6], [355, 187.6]]], ['customers', [[341, 215.6], [341, 208], [346, 203.6]]], ['goods', [[363, 203], [357, 203], [353, 201.4]]]],
  doors: [
    D(341, 213.2, 2, 'x', 'outside'), D(332.2, 201, 1.8, 'z', 'outside'), D(360.5, 203, 1.8, 'z', 'outside'), D(350.4, 200.4, 1.8, 'z', 'open'), D(357, 206.8, 1.5, 'x'), D(350.4, 211.4, 1.5, 'z'), // the cafe's, first, so the building's own sign hangs at its doors
    D(332.2, 188, 2, 'z', 'outside'), D(360.5, 187.6, 1.8, 'z', 'outside'), D(345, 186.4, 1.5, 'z'), D(345, 195.6, 1.9, 'z', 'gate'), D(351.4, 191.6, 1.5, 'x'), D(353, 196.4, 1.4, 'z'), D(358.6, 191.6, 1.5, 'x'), // the gunsmith's
  ],
  windows: [W(332.2, 194, 3, 'z'), W(332.2, 207.4, 5, 'z'), W(336, 213.2, 4, 'x'), W(346, 213.2, 4, 'x')],
  rooms: [
    room('public', 'guns', 'Gun shop', [332.2, 184.2, 345, 198], 'counter between you and the racks, both picked over', 'GUN PARTS, a few rounds', [338.6, 192.2], (on) => [T('retail-gondola', 337.2, 190.6, 0, 'cleaning'), T('retail-gondola', 340.4, 190.6, 0, 'holsters'), T('glass-counter', 336.4, 194, 0, 'parts'), T('glass-counter', 338.9, 194), T('glass-counter', 341.4, 194), on('s', 'gun-wall-rack', 336, 'racks'), on('s', 'gun-wall-rack', 339.2), on('n', 'hunting-wall-shelf', 337), on('n', 'hunting-wall-shelf', 340.2)]),
    room('staff', 'smith', 'Workshop', [345, 184.2, 360.5, 191.6], 'barrels are turned and actions fitted', 'tools, springs, oil', [352.6, 188.8], (on) => [on('n', 'lathe', 349, 'lathe'), on('n', 'milling-machine', 352, 'mill'), on('n', 'workbench', 355, 'bench'), on('s', 'repair-bench', 348)]),
    room('money', 'armsroom', 'Gun room', [345, 191.6, 353, 198], 'finished orders behind a grille', 'ONE FITTED GUN', [349, 194.6], (on) => [on('s', 'rifle-rack', 347.4, 'orders'), on('s', 'rifle-rack', 349.4), on('n', 'rifle-case-stack', 348.4), on('n', 'metal-cabinet', 346.4)]),
    room('goods', 'loads', 'Reloading', [353, 191.6, 360.5, 198], 'powder, brass and presses', 'AMMO', [356.8, 194.8], (on) => [on('s', 'repair-bench', 355.4, 'presses'), on('e', 'ammo-can-stack', 194.6), on('s', 'metal-shelving', 358.6), on('n', 'metal-shelving', 355)]),
    room('public', 'tables', 'Cafe', [332.2, 198, 350.4, 213.2], 'people worked here all day, and left in a hurry', 'LAPTOPS left on tables', [341, 205.6], (on) => [
      T('cafe-counter', 345.2, 201.2, 0, 'counter'), on('n', 'cafe-back-counter', 345.2), ...row(2, 3.4, (o) => T('fine-dining-table', 335 + o, 203.6)), ...row(2, 3.4, (o) => T('fine-dining-table', 344.6 + o, 207.4)), ...row(2, 3.4, (o) => T('fine-dining-table', 335 + o, 210.4)), on('n', 'grocery-wall-shelf', 337.4)]),
    room('staff', 'bake', 'Bakehouse', [350.4, 198, 360.5, 206.8], 'bread for half the city\'s tables', 'food', [355.6, 204.4], (on) => [on('n', 'pizza-oven', 353.4, 'oven'), on('n', 'pizza-oven', 356, 'oven'), T('prep-table', 354, 202.4, 0, 'dough'), on('e', 'fridge-v2', 199.4)]),
    room('goods', 'flour', 'Flour and stock', [350.4, 206.8, 360.5, 213.2], 'sacks for the week', 'food, sacks', [355, 210.6], (on) => [...row(3, 1.3, (o) => on('s', 'sack-pallet', 354.6 + o)), on('n', 'metal-shelving', 353), on('n', 'metal-shelving', 354.3), on('e', 'roll-cage', 208)]),
  ],
};

export const STREETS = { name: 'Downtown\'s small places on the north, west and east streets', scale: 17, rows: 112, floors: [COFFEE, SURPLUS, BAR, STORE, CLUB, CAFE, JEWELER, PAWN, BARBER] };

/** A building's shell for downtown-plan.mjs: [x0, z0, x1, z1] and its ways in. */
export const shellOf = (id) => shellIn(STREETS, id);

if (import.meta.filename === process.argv[1]) {
  if (process.argv.includes('--watch')) watchPlaces(STREETS);
  else await sheet(STREETS, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-streets-plan.png'));
}
