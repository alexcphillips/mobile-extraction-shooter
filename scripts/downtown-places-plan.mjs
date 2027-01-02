// Downtown's small places round the plaza, their plan: eleven tenants in seven buildings, with rooms, ways
// through and every piece of furniture, as a sheet for review (docs/features/maps/downtown.md). The
// builder reads it, so change the plan, not the builder.
// The shells were far too big for one shop each, so the larger ones are split between tenants, each with its
// own front and back door and no door between them: a place is cleared in a minute, and the next is outside.
// - restaurant and laundromat; hardware store and locksmith: back to back over one service alley;
// - news kiosk and money exchange, on the plaza's west side; bookstore and post office, on its east;
// - brewery, record store and arcade, on the river's north bank.
// Each is run as the real one is: customers at the front, goods in at the back, a till or counter between.
//
//   node scripts/downtown-places-plan.mjs [out.png]   (default node_modules/.cache/downtown-places-plan.png)
//   node scripts/downtown-places-plan.mjs --watch     who can watch what in each place instead
import { resolve } from 'node:path';
import { D, row, W } from './calder-office-plan.mjs';
import { placeKit, shellIn, watchPlaces } from './mapkit/places.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';

/** Footprints at yaw 0, as scripts/prefabs.mjs measures them; true for what blocks a standing eye. */
const SIZE = {
  'fine-dining-table': [2.1, 1.1], 'banquet-sideboard': [3.3, 0.7], 'bar-counter': [4.1, 1.4], 'back-bar': [4, 0.5, true], 'pub-table': [0.8, 0.8], 'grand-piano': [1.5, 2.7], 'booth-seat': [1.6, 2.2],
  'kitchen-range': [2.5, 0.9, true], 'kitchen-run': [2.44, 0.64, true], 'prep-table': [2.2, 0.8], 'cold-shelf': [1.9, 0.5, true], 'chest-freezer': [1.5, 0.8], 'fridge-v2': [0.86, 0.83, true], 'steel-sink': [1.9, 0.6],
  'metal-desk': [1.5, 0.76], desk: [1.6, 0.76], 'office-chair': [0.62, 0.65], 'file-shelf': [1.2, 0.5, true], 'metal-cabinet': [1.32, 0.65], 'metal-shelving': [1.2, 0.5, true], 'potted-plant': [1, 1],
  'washer-row': [2.2, 0.8], 'dryer-bank': [2.2, 0.9, true], 'folding-table': [1.8, 0.8], 'laundry-cart': [1, 0.7], 'changing-bench': [1.9, 0.8, true], 'clothes-rail': [2.4, 0.5, true], 'hot-water-boiler': [1.1, 1.1, true], 'mall-bench': [2.3, 0.57],
  'coin-changer': [0.5, 0.3, true], 'vending-machine': [1, 0.81, true], 'issue-counter': [3.1, 0.8], 'till-counter': [3.1, 0.85],
  'hardware-shelf': [2.4, 0.8, true], 'paint-mixing-bench': [2.4, 0.8], 'fab-table': [2.4, 1.2], 'timber-package-stack': [4.9, 1.3, true], 'timber-package': [4.8, 1.2], 'tool-chest': [0.8, 0.5], 'repair-bench': [2.3, 0.8, true], workbench: [2.4, 0.9, true], 'bin-shelving': [2.9, 0.6, true], 'concrete-bag-pallet-1': [2, 2], 'pallet-jack': [0.6, 1.6], 'stock-wrapped': [1.2, 1], 'flat-pack-stack': [1.2, 0.8],
  'tally-counter': [3, 0.8], 'lock-key-board': [0.9, 0.1, true], 'postcard-spinner': [0.5, 0.5, true], 'retail-wall-shelf': [3, 0.5, true], 'retail-gondola': [3, 0.9], 'stock-cartons': [1.2, 1], 'gift-shop-shelf': [3, 0.9], 'gift-shop-wall-shelf': [3, 0.5, true], 'grocery-wall-shelf': [3.04, 0.52, true],
  'writing-island': [2.4, 0.84], 'teller-counter': [3, 0.8, true], 'teller-counter-smashed': [3, 0.8], 'velvet-rope': [2.36, 0.36], 'bookcase-tall': [3.08, 0.46, true], 'archive-reading-table': [1.8, 0.9], armchair: [0.9, 0.8], 'coffee-table': [1.1, 0.6], 'promo-table': [1.66, 0.96], 'packing-bench': [2, 0.9, true], 'pallet-variation-1': [2, 2],
  'mail-pigeonholes': [1.66, 0.34, true], 'belongings-shelf': [1.6, 0.5, true], 'roll-cage': [0.86, 0.76, true], 'photo-booth': [2.2, 1.2, true],
  'wine-barrel': [0.8, 0.8], 'keg-stack': [1.2, 1], 'ibc-tote': [1.2, 1], 'sack-pallet': [1.2, 1], 'brew-tank': [2, 2, true], 'mash-tun': [2.6, 2.6, true], 'speaker-stack': [1.1, 1, true], 'record-bin': [2.4, 0.9], 'leather-sofa': [2.3, 1], 'dj-booth': [3, 1.1],
  'arcade-cabinet': [0.8, 0.8, true], 'foosball-table': [1.2, 1.4], 'pool-table': [2.7, 1.5], 'cash-counting-table': [1.93, 0.9], 'key-cutter': [1.6, 0.7],
};
const { T, room } = placeKit(SIZE);

/** Stands between the kitchen's door and the bar's, so few spots in the dining room watch every way in. */
const PRIVATE = [77, 125.5, 86, 130.5];

const RESTAURANT = {
  id: 'restaurant', name: 'Restaurant and laundromat',
  foot: [48.8, 117.3, 91.7, 138.8],
  context: [['Street', [91.9, 117.3, 95.5, 138.8]], ['Service alley', [48.8, 138.9, 91.7, 141.6]], ['Lane behind the nightclub', [48.8, 114.4, 91.7, 117.2]]],
  flows: [
    ['customers', [[94, 124.4], [88, 124.4], [76, 124.4]]], ['customers', [[89.4, 124.4], [89.4, 134.2], [85, 134.2]]],
    ['goods', [[63.8, 141], [63.8, 134], [66.4, 131], [66.4, 127.4], [72, 127.4]]],
    ['customers', [[50.6, 115.4], [50.6, 126.4], [55, 126.4]]], ['goods', [[52, 141], [52, 134.6], [58.6, 134], [58.6, 128]]],
  ],
  doors: [
    D(91.7, 124.4, 2, 'z', 'outside'), D(64, 117.3, 1.6, 'x', 'outside'), D(63.8, 138.8, 2, 'x', 'outside'), // front, kitchen yard door, deliveries
    D(89, 130.5, 4, 'x', 'open'), D(74, 127.8, 1.6, 'z', 'open'), { ...D(74, 121.4, 3.2, 'z', 'counter'), sill: 1.05 }, // bar, kitchen, its pass
    D(79.4, 125.5, 1.5, 'x'), D(84, 130.5, 1.5, 'x'), // private dining, from the tables and from the bar
    D(66.4, 129, 1.5, 'x'), D(71.6, 129, 1.4, 'x'), D(74, 136.4, 1.4, 'z'), // pantry, office from the kitchen, office from the bar
    D(50.6, 117.3, 2, 'x', 'outside'), D(48.8, 127.6, 1.8, 'z', 'outside'), D(52, 138.8, 1.6, 'x', 'outside'), D(58.6, 130.5, 1.6, 'x', 'open'), // the laundromat's
  ],
  windows: [W(91.7, 120, 3, 'z'), W(91.7, 128.4, 2.4, 'z'), W(91.7, 134.6, 4, 'z'), W(56.4, 117.3, 4, 'x')],
  rooms: [
    { ...room('public', 'dining', 'Dining room', [74, 117.3, 91.7, 130.5], 'two rows of tables along the windows, food through the pass', 'food on the pass', [84, 123.6], () => [
      ...[119.4, 121.8].flatMap((z) => row(4, 3.2, (o) => T('fine-dining-table', 77.8 + o, z)))]), minus: [PRIVATE] },
    room('public', 'private', 'Private dining', PRIVATE, 'booked parties, served from the bar; it hides the kitchen from the bar', 'what the last party left', [81.5, 127.2], (on) => [
      T('fine-dining-table', 80.6, 128.4), T('fine-dining-table', 82.7, 128.4), on('e', 'banquet-sideboard', 128.2, 'sideboard')]),
    room('public', 'bar', 'Bar', [74, 130.5, 91.7, 138.8], 'where you wait for a table', 'bottles, the till', [80, 132.6], (on) => [
      on('s', 'back-bar', 81), on('s', 'back-bar', 85.1), T('bar-counter', 81, 136, 180, 'bar'), T('bar-counter', 85.1, 136, 180), T('grand-piano', 76.4, 132.4, 0, 'piano'), T('pub-table', 90.4, 136.6), T('pub-table', 90.4, 134), T('armchair', 79.2, 131.2), T('armchair', 81.4, 131.2), T('coffee-table', 80.3, 132.3)]),
    room('staff', 'kitchen', 'Kitchen', [62, 117.3, 74, 129], 'ranges on the lane wall, prep in the middle', 'food, knives', [68.4, 120.4], (on) => [
      on('n', 'kitchen-range', 67.4, 'range'), on('n', 'kitchen-range', 70, 'range'), ...[122.8, 125.4].flatMap((z) => [T('prep-table', 67.2, z, 0, 'prep'), T('prep-table', 69.5, z)]), on('w', 'steel-sink', 121.6), on('w', 'kitchen-run', 124.2), T('fridge-v2', 62.68, 126.2, 90), T('fridge-v2', 72.7, 118)]),
    room('goods', 'pantry', 'Pantry', [62, 129, 68, 138.8], 'deliveries come in from the alley', 'tins, drink', [65.2, 134.7], (on) => [on('w', 'chest-freezer', 131), on('w', 'cold-shelf', 133.2), ...row(3, 1.24, (o) => on('e', 'metal-shelving', 133 + o)), T('roll-cage', 67.1, 137.6, -90)]),
    room('money', 'office', 'Owner\'s office', [68, 129, 74, 138.8], 'between the kitchen and the bar, so the owner sees both', 'small cash, papers', [71, 133], (on) => [
      T('desk', 70.2, 135.4, 0, 'desk'), T('office-chair', 70.2, 136.3, 180), on('s', 'file-shelf', 69), on('w', 'metal-cabinet', 131.6)]),
    room('public', 'wash', 'Laundromat', [48.8, 117.3, 62, 130.5], 'open all night: machines down the middle, dryers on the wall', 'clothes, bags left in dryers', [55.2, 127.6], (on) => [
      ...row(3, 2.24, (o) => T('washer-row', 54 + o, 122, 180, 'washers')), ...row(3, 2.24, (o) => T('washer-row', 54 + o, 122.84, 0)), ...row(4, 2.24, (o) => on('e', 'dryer-bank', 119.6 + o, 'dryers')), T('folding-table', 55, 125.4, 0, 'fold'), T('folding-table', 57.6, 125.4), on('w', 'mall-bench', 123), on('w', 'vending-machine', 119.4), on('s', 'coin-changer', 50.4)]),
    room('staff', 'press', 'Service wash', [48.8, 130.5, 62, 138.8], 'washed, pressed and hung for collection', 'uniforms, coats', [55.4, 134], (on) => [
      ...row(2, 2.5, (o) => T('clothes-rail', 55.8 + o, 136, 0, 'finished')), ...row(2, 2.5, (o) => T('clothes-rail', 55.8 + o, 137.7)), on('n', 'folding-table', 53.6, 'press'), on('n', 'folding-table', 55.7), on('e', 'hot-water-boiler', 132, 'boiler'), T('laundry-cart', 50, 132), T('laundry-cart', 50, 133.2)]),
  ],
};

const HARDWARE = {
  id: 'hardware', name: 'Hardware store and locksmith',
  foot: [46.6, 144.6, 91.7, 164.8],
  context: [['Street', [91.9, 144.6, 95.5, 164.8]], ['Service alley', [46.6, 141.8, 91.7, 144.5]], ['Square before the police station', [46.6, 164.9, 91.7, 168]]],
  flows: [
    ['customers', [[94, 150.6], [89.4, 150.6], [89.4, 156.4], [80, 156.4], [80, 160.6]]],
    ['goods', [[84, 167], [84, 160.4], [72, 160.4]]], ['goods', [[61, 142.4], [61, 151], [66.4, 153.8], [70, 153.8]]],
    ['customers', [[52, 167], [52, 160.6]]], ['staff', [[49.4, 142.4], [49.4, 150], [55.6, 152], [55.6, 158]]],
  ],
  doors: [
    D(91.7, 150.6, 2, 'z', 'outside'), D(84, 164.8, 3.4, 'x', 'outside'), D(61, 144.6, 2, 'x', 'outside'), // front, the timber shutter, stock
    D(78, 157.6, 5, 'x', 'open'), D(68, 153.8, 1.6, 'z'), D(65.4, 157.6, 1.5, 'x'), D(68, 162.6, 1.6, 'z'), // timber, stock, tool hire twice
    D(52, 164.8, 1.8, 'x', 'outside'), D(49.4, 144.6, 1.5, 'x', 'outside'), D(55.6, 155.4, 1.5, 'x'), // the locksmith's
  ],
  windows: [W(91.7, 147, 3, 'z'), W(91.7, 154.6, 3, 'z'), W(55.6, 164.8, 2.6, 'x')],
  rooms: [
    room('public', 'shop', 'Hardware store', [68, 144.6, 91.7, 157.6], 'four aisles off one main walk, the till by the door', 'BUSY ROOM: tools, parts, tape, fuel', [77.8, 155.6], (on) => [
      ...[71.6, 75.6, 79.6, 83.6].flatMap((x, i) => row(3, 2.44, (o) => T('hardware-shelf', x, 146.9 + o + (i % 2 ? 0.7 : 0), i % 2 ? 90 : -90, o ? '' : ['fixings', 'plumbing', 'electrical', 'hand tools'][i]))), T('till-counter', 87.6, 147, 0, 'till')]),
    room('goods', 'timber', 'Timber and paint', [68, 157.6, 91.7, 164.8], 'the shutter lets a truck load at the door', 'paint, glue, gas', [80, 159.6], (on) => [
      T('timber-package-stack', 88.8, 159, 0, 'timber'), T('timber-package', 88.8, 160.6), on('s', 'paint-mixing-bench', 79.2, 'paint'), on('s', 'hardware-shelf', 76.4), on('n', 'concrete-bag-pallet-1', 73.8, 'cement'), on('n', 'concrete-bag-pallet-1', 71.4)]),
    room('goods', 'hstock', 'Stock', [58, 144.6, 68, 157.6], 'unloaded from the alley', 'parts in boxes', [63.2, 155], (on) => [
      on('w', 'bin-shelving', 147.4), on('w', 'bin-shelving', 150.4), on('w', 'bin-shelving', 153.4), on('n', 'stock-wrapped', 64.4), on('n', 'stock-wrapped', 66), T('flat-pack-stack', 63, 152.8, 0), T('stock-wrapped', 67.1, 149.2, 90), T('pallet-jack', 65, 147.6)]),
    room('staff', 'hire', 'Tool hire', [58, 157.6, 68, 164.8], 'hired tools are fixed and handed out here', 'TOOL CHESTS', [63.2, 161.4], (on) => [
      on('w', 'repair-bench', 160, 'repairs'), on('w', 'tool-chest', 162.2), on('w', 'tool-chest', 163.2), on('s', 'workbench', 61.4), on('s', 'hardware-shelf', 64)]),
    room('public', 'lock', 'Locksmith', [46.6, 155.4, 58, 164.8], 'keys cut while you wait, across from the police', 'KEYS: one on the board, some raids', [52.2, 160.6], (on) => [
      T('tally-counter', 52.8, 158.4, 0, 'counter'), T('key-cutter', 50.2, 156, 0, 'key cutter'), on('n', 'lock-key-board', 52.4), on('n', 'lock-key-board', 53.5), on('w', 'hardware-shelf', 161.4, 'locks'), on('e', 'hardware-shelf', 161.4, 'hinges'), on('s', 'mall-bench', 48.8), T('hardware-shelf', 55, 161.2, -90, 'padlocks')]),
    room('staff', 'lockwork', 'Workshop', [46.6, 144.6, 58, 155.4], 'locks taken apart to see how they fail', 'TOOLS: lock parts, some raids a key', [53, 150], (on) => [
      ...row(3, 1.24, (o) => on('e', 'metal-shelving', 146.4 + o, o ? '' : 'locks')), on('w', 'workbench', 148.6, 'bench'), on('w', 'repair-bench', 151.4), on('s', 'metal-shelving', 48), on('s', 'metal-shelving', 49.3), T('desk', 53.6, 146.6, 0), T('office-chair', 53.6, 147.5, 180), T('fab-table', 52.2, 150.6, 0, 'work table'), T('fab-table', 52.2, 151.8), on('e', 'metal-cabinet', 153.2)]),
  ],
};

const KIOSK = {
  id: 'kiosk', name: 'News kiosk and money exchange',
  foot: [86.9, 192.9, 100.7, 209.5],
  context: [['Plaza', [100.9, 192.9, 104.4, 209.5]], ['Police', [83.2, 192.9, 86.8, 209.5]]],
  flows: [['customers', [[103.4, 199.6], [97, 199.6]]], ['goods', [[84, 195.8], [89, 195.8], [90.2, 198.4], [94, 198.4]]], ['money', [[89, 201], [89, 206.6], [92.4, 206.6]]], ['customers', [[103.4, 207.4], [96.4, 207.4]]]],
  doors: [
    D(100.7, 199.6, 1.8, 'z', 'outside'), D(100.7, 207.4, 1.6, 'z', 'outside'), D(86.9, 195.8, 1.6, 'z', 'outside'),
    D(91.2, 198.6, 1.5, 'z'), D(89, 203.2, 1.4, 'x'), D(94.4, 206.35, 6.1, 'z', 'counter'),
  ],
  windows: [W(100.7, 196, 3.4, 'z')],
  rooms: [
    room('public', 'news', 'News kiosk', [91.2, 192.9, 100.7, 203.2], 'papers, snacks and tobacco on the way across', 'snacks, batteries, lighters', [96, 201.4], (on) => [
      T('till-counter', 97.6, 195.4, 180, 'till'), on('n', 'grocery-wall-shelf', 94), on('n', 'grocery-wall-shelf', 97.1), T('retail-gondola', 95.6, 198, 90, 'papers'), on('s', 'grocery-wall-shelf', 93.6), on('s', 'vending-machine', 99.6), T('postcard-spinner', 99.8, 201.6)]),
    room('goods', 'nstock', 'Stock', [86.9, 192.9, 91.2, 203.2], 'the morning papers are dropped at the back', 'cartons', [89, 199.4], (on) => [on('w', 'metal-shelving', 198), on('w', 'metal-shelving', 199.24), on('w', 'stock-cartons', 201.4), T('stock-cartons', 90.4, 194, 90)]),
    room('public', 'exchange', 'Money exchange', [94.4, 203.2, 100.7, 209.5], 'for tourists: glass between you and the till', 'nothing: look, don\'t touch', [97.6, 205.2], (on) => [on('n', 'velvet-rope', 98.4), on('s', 'mall-bench', 97.6)]),
    room('money', 'cashier', 'Cashier', [86.9, 203.2, 94.4, 209.5], 'the only way in is through the kiosk\'s stock, or over the smashed counter', 'TILLS: small cash', [90.8, 208], (on) => [
      T('teller-counter', 93.8, 204.85, 90, 'teller'), T('teller-counter-smashed', 93.8, 207.88, 90, 'smashed'), on('w', 'metal-cabinet', 206.4), T('office-chair', 92.6, 205.1, 90)]),
  ],
};

const BOOKS = {
  id: 'bookstore', name: 'Bookstore and post office',
  foot: [192.7, 177.4, 216.6, 209.5],
  context: [['Plaza', [189, 177.4, 192.5, 209.5]], ['Hotel lane', [216.8, 177.4, 220.4, 209.5]], ['The plaza\'s south walk', [192.7, 209.7, 216.6, 212.6]]],
  flows: [
    ['customers', [[190, 188.4], [195, 188.4], [205, 188.4]]], ['goods', [[219.4, 192.8], [212, 192.8], [208.4, 194.6], [205, 194.6]]],
    ['customers', [[197, 211.6], [197, 205], [201, 202.4]]], ['goods', [[219.4, 206.4], [213.4, 206.4], [207, 202]]],
  ],
  doors: [
    D(192.7, 188.4, 2, 'z', 'outside'), D(216.6, 192.8, 1.8, 'z', 'outside'), D(207, 194.6, 1.6, 'z', 'open'), D(207, 180.4, 1.5, 'z'), D(214.4, 186.4, 1.5, 'x'),
    D(197, 209.5, 2, 'x', 'outside'), D(192.7, 199.6, 1.8, 'z', 'outside'), D(216.6, 206.4, 3, 'z', 'outside'), D(204.6, 201.6, 9.4, 'z', 'counter'), D(204.6, 208, 1.5, 'z'),
  ],
  windows: [W(192.7, 182.6, 4, 'z'), W(192.7, 193.4, 3, 'z'), W(192.7, 205, 4, 'z')],
  rooms: [
    room('public', 'books', 'Bookstore', [192.7, 177.4, 207, 196.4], 'tall shelves in rows either side of the main walk', 'maps, manuals, a rare find', [199.6, 188.6], (on) => [
      ...[179.9, 182.6, 185.3].flatMap((z, i) => [T('bookcase-tall', 197.6 + (i % 2) * 1.2, z, 180), T('bookcase-tall', 201.4 + (i % 2) * 1.2, z, 180)]).flatMap((t) => [t, T('bookcase-tall', t.at[0], t.at[1] + 0.48)]),
      ...[191.6, 194].flatMap((z, i) => [T('bookcase-tall', 200.4 + i * 1.2, z, 180), T('bookcase-tall', 200.4 + i * 1.2, z + 0.48)]), T('till-counter', 195.6, 191.6, 0, 'till'), T('armchair', 194, 180, 90), T('armchair', 194, 182.6, 90), T('coffee-table', 195.2, 181.3, 90)]),
    room('money', 'rare', 'Rare books', [207, 177.4, 216.6, 186.4], 'by appointment: the owner\'s desk and the good shelves', 'COLLECTORS\' FINDS', [212.4, 183.4], (on) => [
      ...row(2, 3.1, (o) => on('n', 'bookcase-tall', 210.4 + o)), T('archive-reading-table', 211.6, 180.6, 0, 'reading table'), on('e', 'bookcase-tall', 181.4), T('desk', 209.6, 184.6, 180), T('office-chair', 209.6, 183.7, 0), on('w', 'metal-cabinet', 182.6)]),
    room('goods', 'receive', 'Receiving', [207, 186.4, 216.6, 196.4], 'boxes in from the lane', 'cartons', [211.4, 190], (on) => [on('w', 'metal-shelving', 188), on('w', 'metal-shelving', 189.24), on('w', 'metal-shelving', 190.48), on('s', 'packing-bench', 211.4, 'packing'), on('s', 'stock-cartons', 214), on('n', 'stock-cartons', 210), on('n', 'stock-cartons', 211.5)]),
    room('public', 'post', 'Post office', [192.7, 196.4, 204.6, 209.5], 'queue, counter, letter boxes', 'the till', [198.4, 206.2], (on) => [
      ...row(2, 2.6, (o) => T('velvet-rope', 200.8, 199.6 + o, 90)), on('n', 'mail-pigeonholes', 196.4, 'letter boxes'), on('n', 'mail-pigeonholes', 198.2), on('n', 'mail-pigeonholes', 200), T('writing-island', 195.6, 202.6, 90, 'forms'), on('s', 'photo-booth', 202.4, 'photos'), on('w', 'mall-bench', 205)]),
    room('goods', 'sort', 'Sorting room', [204.6, 196.4, 216.6, 209.5], 'mail comes off the truck, is sorted, and waits for its owner', 'PARCELS: anything, unopened', [213, 203.6], (on) => [
      ...row(3, 3.12, (o) => T('issue-counter', 205.3, 198.4 + o, -90, o ? '' : 'counter')), ...row(3, 2.4, (o) => T('packing-bench', 208.8 + o, 200.6, 0, 'sort')), ...row(2, 1.7, (o) => T('belongings-shelf', 210.4, 203.6 + o, 90, 'parcels')), ...row(2, 1.7, (o) => T('belongings-shelf', 209.88, 203.6 + o, -90)), ...row(3, 1.7, (o) => on('n', 'belongings-shelf', 208 + o, 'parcels')), ...row(3, 1, (o) => on('s', 'roll-cage', 207.4 + o)), T('pallet-variation-1', 213.4, 208.1, 0, 'sacks'), on('e', 'mail-pigeonholes', 202), T('pallet-variation-1', 213.6, 203.2, 0, 'parcels')]),
  ],
};

const BREWERY = {
  id: 'brewery', name: 'Brewery',
  foot: [29.1, 247.6, 56.9, 265.4],
  context: [['Street behind', [29.1, 244.4, 56.9, 247.4]], ['Promenade', [29.1, 265.6, 56.9, 268.8]]],
  flows: [['customers', [[47, 268], [47, 262]]], ['goods', [[53.6, 245.4], [53.6, 251.6], [44, 251.4], [38, 251.4], [35.4, 255]]], ['staff', [[35.4, 257.4], [39, 260.6], [43, 258]]]],
  doors: [
    D(47, 265.4, 2, 'x', 'outside'), D(53.6, 247.6, 2.4, 'x', 'outside'), D(29.1, 254.6, 1.8, 'z', 'outside'),
    D(40, 260.6, 1.8, 'z', 'open'), D(40, 251.4, 1.8, 'z', 'open'), D(48, 251.6, 1.8, 'z', 'open'), D(50, 255, 1.5, 'x'),
  ],
  windows: [W(42.6, 265.4, 3.6, 'x'), W(52, 265.4, 4, 'x'), W(34.6, 265.4, 4, 'x')],
  rooms: [
    room('public', 'tap', 'Taproom', [40, 255, 56.9, 265.4], 'long tables over the river', 'the till, snacks', [51.6, 261], (on) => [
      T('bar-counter', 44.8, 257.6, 0, 'bar'), on('n', 'back-bar', 44.8), ...row(3, 2.5, (o) => T('booth-seat', 50.6 + o, 263.6)), T('pub-table', 42, 263.4), T('pub-table', 44, 263.4), on('e', 'wine-barrel', 256.6), on('e', 'wine-barrel', 257.6)]),
    room('back', 'brew', 'Brewhouse', [29.1, 247.6, 40, 265.4], 'mash, boil and ferment, in that order, toward the taproom', 'copper, chemicals, fuel', [34.4, 254], (on) => [
      T('mash-tun', 32, 249.9, 0, 'mash'), T('mash-tun', 35.8, 249.9, 0, 'boil'), ...row(2, 2.6, (o) => T('brew-tank', 32.2, 259.2 + o, 0, 'ferment')), ...row(2, 2.6, (o) => T('brew-tank', 35.6, 259.2 + o, 0, 'ferment')), on('e', 'metal-cabinet', 256), on('e', 'ibc-tote', 263.8)]),
    room('goods', 'cold', 'Keg store', [40, 247.6, 48, 255], 'full kegs wait here, cold', 'drink', [44, 253.4], (on) => [...row(4, 1.4, (o) => on('n', 'keg-stack', 42 + o)), on('s', 'keg-stack', 45.6), on('s', 'keg-stack', 41.4)]),
    room('goods', 'grain', 'Grain', [48, 247.6, 56.9, 255], 'malt in, empties out', 'sacks, a tool chest', [52.6, 253], (on) => [on('e', 'sack-pallet', 249.4), on('e', 'sack-pallet', 250.9), on('e', 'sack-pallet', 252.4), on('n', 'sack-pallet', 49.4), on('s', 'metal-shelving', 53.4), on('s', 'metal-shelving', 54.64), on('s', 'tool-chest', 56)]),
  ],
};

const RECORDS = {
  id: 'records', name: 'Record store',
  foot: [61.1, 248.1, 74.9, 265.4],
  context: [['Street behind', [61.1, 244.4, 74.9, 247.9]], ['Promenade', [61.1, 265.6, 74.9, 268.8]]],
  flows: [['customers', [[68, 245.4], [68, 250.4], [63, 256.6], [63, 261], [66.6, 263]]]],
  doors: [D(68, 248.1, 1.8, 'x', 'outside'), D(66.8, 265.4, 1.8, 'x', 'outside'), D(63, 258.4, 2, 'x', 'open'), D(72.8, 258.4, 1.4, 'x'), D(69.2, 260.6, 1.4, 'z')],
  windows: [W(64.2, 248.1, 3.4, 'x'), W(71.9, 248.1, 3.4, 'x')],
  rooms: [
    room('public', 'vinyl', 'Record store', [61.1, 248.1, 74.9, 258.4], 'bins in rows, the owner by the door', 'music players, headphones', [68, 257], (on) => [
      ...[251.6, 253.6, 255.4].flatMap((z) => row(3, 2.7, (o) => T('record-bin', 65 + o, z, 0, o || z > 252 ? '' : 'records'))), T('till-counter', 73.4, 252, -90, 'till'), on('w', 'gift-shop-wall-shelf', 252)]),
    room('public', 'listen', 'Listening room', [61.1, 258.4, 69.2, 265.4], 'chairs, big speakers, a door to the river', 'what someone left on the sofa', [65, 261.6], (on) => [on('w', 'speaker-stack', 261), on('w', 'speaker-stack', 264.4), T('leather-sofa', 64.4, 262.8, -90), on('e', 'armchair', 263.6)]),
    room('money', 'rstock', 'Back room', [69.2, 258.4, 74.9, 265.4], 'repairs and the takings', 'electronics', [72, 261.4], (on) => [on('e', 'repair-bench', 262, 'repairs'), on('s', 'metal-shelving', 70), on('s', 'metal-shelving', 71.3)]),
  ],
};

const ARCADE = {
  id: 'arcade', name: 'Arcade',
  foot: [84.1, 247.6, 107.9, 265.4],
  context: [['Street behind', [84.1, 244.4, 107.9, 247.4]], ['Promenade', [84.1, 265.6, 107.9, 268.8]], ['Plaza', [108.1, 247.6, 111.6, 265.4]]],
  flows: [['customers', [[110.6, 255.4], [105.6, 255.4], [98, 256.6], [94, 261.8], [90, 261.8]]], ['money', [[95, 250.4], [90.6, 250.4], [88, 252.6]]]],
  doors: [D(107.9, 255.4, 2, 'z', 'outside'), D(87, 247.6, 1.5, 'x', 'outside'), D(87.4, 265.4, 1.8, 'x', 'outside'), D(93, 261.8, 3, 'z', 'open'), D(93, 250.4, 1.4, 'z'), D(91, 256, 1.4, 'x')],
  windows: [W(107.9, 251, 3, 'z'), W(107.9, 261, 3, 'z')],
  rooms: [
    room('public', 'games', 'Game floor', [93, 247.6, 107.9, 265.4], 'cabinets back to back, prizes by the door', 'coins, prizes', [101, 257], (on) => [
      ...[251.2, 260.4].flatMap((z) => row(6, 0.86, (o) => T('arcade-cabinet', 97.4 + o, z, 180, o === 1.72 ? 'games' : ''))), ...[252.04, 261.24].flatMap((z) => row(6, 0.86, (o) => T('arcade-cabinet', 97.4 + o, z))), ...row(5, 0.9, (o) => on('n', 'arcade-cabinet', 97.6 + o)), ...row(6, 0.9, (o) => on('s', 'arcade-cabinet', 97 + o)), T('till-counter', 105.8, 261.2, -90, 'prizes'), on('n', 'photo-booth', 104.6, 'photos')]),
    room('public', 'pool', 'Pool room', [84.1, 256, 93, 265.4], 'the quiet end, with its own door to the river', 'a jacket on a hook', [88.6, 258], (on) => [T('pool-table', 87.4, 260.4, 0, 'pool'), on('w', 'mall-bench', 258), on('s', 'foosball-table', 91.4), on('s', 'vending-machine', 84.9)]),
    room('money', 'coins', 'Coin room', [84.1, 247.6, 93, 256], 'machines are emptied and counted here', 'BAGS OF COIN', [89.4, 254], (on) => [T('cash-counting-table', 89.4, 251.6, 0, 'count'), T('office-chair', 89.4, 252.5, 180), on('w', 'metal-shelving', 252), on('w', 'metal-shelving', 253.24), on('s', 'repair-bench', 86.2, 'repairs')]),
  ],
};

export const PLACES = { name: 'Downtown\'s small places round the plaza', scale: 17, rows: 112, floors: [RESTAURANT, HARDWARE, BREWERY, RECORDS, ARCADE, BOOKS, KIOSK] };

/** A building's shell for downtown-plan.mjs: [x0, z0, x1, z1] and its ways in. */
export const shellOf = (id) => shellIn(PLACES, id);

if (import.meta.filename === process.argv[1]) {
  if (process.argv.includes('--watch')) watchPlaces(PLACES);
  else await sheet(PLACES, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-places-plan.png'));
}
