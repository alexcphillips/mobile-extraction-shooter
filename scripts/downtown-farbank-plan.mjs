// Downtown's small places on the river's far bank, their plan: nine tenants in eight buildings, with rooms,
// ways through and every piece of furniture, as a sheet for review (docs/features/maps/downtown.md). The
// builder reads it, so change the plan, not the builder.
// The wall below them is already full of bars, so few of these are: each does a job no other place has.
// - jazz club, over its own cellar on the river: a stair joins the two;
// - tattoo parlor, radio station, chili parlor, along the promenade;
// - the bank's security company, next to the bank; the gallery;
// - diner and garage, back to back; a tailor with a bar hidden behind its workroom.
//
//   node scripts/downtown-farbank-plan.mjs [out.png]   (default node_modules/.cache/downtown-farbank-plan.png)
//   node scripts/downtown-farbank-plan.mjs --watch     who can watch what in each place instead
import { resolve } from 'node:path';
import { D, P, row, W } from './calder-office-plan.mjs';
import { CELLAR_STAIR } from './downtown-river-plan.mjs';
import { placeKit, shellIn, watchPlaces } from './mapkit/places.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';

/** Footprints at yaw 0, as scripts/prefabs.mjs measures them; true for what blocks a standing eye. */
const SIZE = {
  'band-stage': [4, 2.6], 'drum-kit': [1.8, 1.5], 'broadcast-desk': [2.6, 1.3], 'sewing-table': [1.3, 0.7],
  'grand-piano': [1.5, 2.74], 'speaker-stack': [1.14, 1.3, true], 'bar-counter': [4.1, 1.4], 'back-bar': [4.04, 0.5, true], 'coffee-table': [1.1, 0.6], 'pub-table': [0.86, 0.86], 'fine-dining-table': [2.1, 1.1], 'booth-seat': [1.62, 2.2], 'diner-table': [1.14, 2.1], 'leather-sofa': [2.34, 1.02], armchair: [0.9, 0.8], 'keg-stack': [1.2, 1], 'instrument-cases': [1.7, 0.6, true], 'wine-rack': [1.94, 0.44, true], 'liquor-shelf': [2.46, 0.66, true], 'drinks-cabinet': [1.88, 0.55],
  'salon-station': [1.1, 0.96, true], 'exam-bed': [0.8, 1.9], 'medical-cart': [0.74, 0.54], 'waiting-seats': [2.7, 1.06], 'light-table': [2, 0.8], 'display-partition': [3.04, 0.3, true], 'locker-bank': [1.8, 0.55, true], 'locker-bench': [1.9, 0.42], 'folding-table': [1.8, 0.8],
  desk: [1.6, 0.76], 'metal-desk': [1.5, 0.76], 'office-chair': [0.62, 0.65], 'file-shelf': [1.2, 0.5, true], 'metal-cabinet': [1.32, 0.65], 'metal-shelving': [1.2, 0.5, true], 'stock-cartons': [1.2, 1], 'mall-bench': [2.3, 0.57], 'potted-plant': [1, 1], 'steel-sink': [1.9, 0.62], 'clothes-wall-shelf': [3.04, 0.52, true],
  'radio-rack': [0.95, 0.54, true], 'relay-rack': [2.98, 0.64, true], 'console-bank': [3.64, 0.9], 'monitor-desk': [2.4, 0.8], 'repair-bench': [2.3, 0.8, true], 'record-bin': [2.4, 0.9],
  'cafe-counter': [3.76, 0.9], 'kitchen-range': [2.5, 0.9, true], 'kitchen-run': [2.44, 0.64, true], 'prep-table': [2.2, 0.8], 'fridge-v2': [0.86, 0.83, true], 'steel-sink': [1.9, 0.62], 'chest-freezer': [1.5, 0.8], 'smoke-hearth': [2.6, 0.72, true], 'gas-cylinder-cage': [2.5, 1, true], 
  'reception-desk': [4.1, 1.1], 'armored-van': [3, 8.36, true], 'lock-key-board': [0.94, 0.1, true], 'rifle-rack': [1.8, 0.62, true], 'vest-stand': [0.8, 0.6, true], 'ammo-can-stack': [1.2, 1], 'cash-counting-table': [1.93, 0.9], 'vending-machine': [1, 0.81, true],
  'museum-vitrine': [1.64, 1.64, true], 'museum-bust': [0.52, 0.52, true], 'sculpture-abstract': [0.68, 0.68, true], 'conservation-easel': [1.18, 0.5, true], 'conservation-table': [2.4, 1.2], 'painting-rack': [2.46, 0.6, true], 'painting-crate': [1.64, 0.35], 'packing-bench': [2, 0.9, true], 'plan-chest': [1.3, 1.34],
  'car-lift': [3.6, 4.2, true], 'car-on-stands': [1.75, 4.1], 'tire-stack': [0.68, 0.68], workbench: [2.4, 0.9, true], 'tool-chest': [0.8, 0.5], 'bin-shelving': [2.9, 0.6, true], 'engine-stand': [1.1, 0.84],
  'fitting-rooms': [3.64, 1.6, true], 'mirror-stand': [0.8, 0.34, true], mannequin: [0.52, 0.4, true], 'clothes-rail': [2.4, 0.5, true], 'till-counter': [3.1, 0.85], 'retail-wall-shelf': [3, 0.5, true], 'false-shelf-wall': [3.36, 0.45, true], 'coat-rack': [1.46, 0.54, true], 'stock-crate': [1.2, 1.01], 
};
const { T, room } = placeKit(SIZE);
const box = (name, [a, b, c, d], tall) => P(name, a, b, c - a, d - b, tall);

const JAZZ = {
  id: 'jazz', name: 'Jazz club',
  foot: [28.1, 295.6, 50.9, 305.9],
  context: [['Promenade', [28.1, 292, 50.9, 295.4]], ['Side alley', [51.1, 295.6, 54.6, 305.9]], ['South street', [28.1, 306.1, 50.9, 309]]],
  flows: [['customers', [[38, 293.4], [38, 299]]], ['staff', [[40.8, 302.4], [45.3, 302.4], [45.3, 304.4], [36, 304.4]]], ['staff', [[53, 303], [48.6, 303], [48.6, 296.8], [45, 296.8]]]],
  doors: [D(38, 295.6, 2, 'x', 'outside'), D(50.9, 303, 1.6, 'z', 'outside'), D(46.3, 296.8, 1.5, 'z'), D(32.7, 297, 1.5, 'z')],
  windows: [W(35, 295.6, 2.6, 'x'), W(41.6, 295.6, 3, 'x')],
  rooms: [
    room('money', 'band', 'Band room', [28.1, 295.6, 32.7, 305.9], 'cases stacked where the band left them', 'ONE GUN IN AN INSTRUMENT CASE', [30.4, 301.6], (on) => [on('s', 'instrument-cases', 29.4, 'cases'), on('s', 'instrument-cases', 31.3, 'cases'), on('w', 'locker-bank', 302), on('w', 'leather-sofa', 298.6), on('e', 'metal-cabinet', 301)]),
    // the stair runs in a slot behind the cellar's back wall, so the cellar keeps its floor
    { ...room('public', 'jazz', 'Jazz club', [32.7, 295.6, 46.3, 305.9], 'the band at one end, and a stair down to its cellar', 'bottles, the till', [39.4, 302], (on) => [
      T('band-stage', 34.2, 300.6, 90, 'stage'), T('pub-table', 38, 300.6), T('pub-table', 40.4, 300.6), T('pub-table', 40.4, 298), on('e', 'back-bar', 299.8), T('bar-counter', 43.5, 299.6, -90, 'bar'), box('stair down to jazz cellar', CELLAR_STAIR)]), wells: [CELLAR_STAIR] },
    room('goods', 'jstore', 'Store', [46.3, 295.6, 50.9, 305.9], 'kegs and ice from the alley', 'drink', [48.2, 299.6], (on) => [on('n', 'keg-stack', 48.6), on('n', 'keg-stack', 50), on('e', 'metal-shelving', 299), on('e', 'chest-freezer', 300.8), on('w', 'metal-shelving', 300), on('w', 'metal-shelving', 301.3), on('s', 'stock-cartons', 47.3), on('s', 'stock-cartons', 48.7)]),
  ],
};

const TATTOO = {
  id: 'tattoo', name: 'Tattoo parlor',
  foot: [57.1, 295.6, 68.9, 305.9],
  context: [['Promenade', [57.1, 292, 68.9, 295.4]], ['South street', [57.1, 306.1, 68.9, 309]]],
  flows: [['customers', [[63, 293.4], [63, 299]]], ['staff', [[66.6, 307.6], [66.6, 303.8], [67.6, 300.2], [59, 300.2], [59, 303]]]],
  doors: [D(63, 295.6, 1.8, 'x', 'outside'), D(66.6, 305.9, 1.5, 'x', 'outside'), D(59, 301.4, 1.5, 'x'), D(67.6, 301.4, 1.4, 'x')],
  windows: [W(59.6, 295.6, 2.8, 'x'), W(66.6, 295.6, 2.6, 'x')],
  rooms: [
    room('public', 'ink', 'Tattoo parlor', [57.1, 295.6, 68.9, 301.4], 'two couches, drawings all over the wall', 'ink, gloves, a jacket', [63.2, 300.4], (on) => [T('exam-bed', 58.8, 298.4, 0, 'couch'), T('medical-cart', 60, 298), T('exam-bed', 67.4, 298.4, 0, 'couch'), T('medical-cart', 66.2, 298), on('s', 'light-table', 63.4, 'drawings')]),
    room('money', 'crew', 'Back room', [57.1, 301.4, 63.6, 305.9], 'the bikers who own the place keep things here', 'GRENADES, in a gym bag', [60.4, 303.6], (on) => [on('s', 'leather-sofa', 59.2), on('s', 'metal-cabinet', 62.4), T('coffee-table', 59.2, 303.9)]),
    room('staff', 'inkstore', 'Wash room', [63.6, 301.4, 68.9, 305.9], 'needles cleaned, rubbish out', 'cleaner, cloth', [66.2, 304], (on) => [on('e', 'steel-sink', 303.9), on('n', 'metal-shelving', 65)]),
  ],
};

const RADIO = {
  id: 'comedy', name: 'Radio station',
  foot: [94.1, 295.6, 115.9, 305.9],
  context: [['Promenade', [94.1, 292, 115.9, 295.4]], ['South street', [94.1, 306.1, 115.9, 309]], ['Pavement', [116.1, 295.6, 119.6, 305.9]]],
  flows: [['visitors', [[97.6, 293.4], [97.6, 299], [103, 298.4], [107, 298.4]]], ['staff', [[96.4, 307.6], [96.4, 303.6], [106, 303.6], [112.6, 303.6]]]],
  doors: [D(97.6, 295.6, 2, 'x', 'outside'), D(96.4, 305.9, 1.6, 'x', 'outside'), D(101.6, 301.2, 1.5, 'x'), D(104, 297.4, 1.5, 'z'), D(104, 303.6, 1.5, 'z'), D(109.6, 300.9, 1.4, 'x'), D(111, 303.8, 1.4, 'z'), D(111, 298.4, 1.4, 'z'), D(113.4, 300.6, 1.4, 'x')],
  windows: [W(101.4, 295.6, 3, 'x'), W(106.4, 300.9, 3, 'x')],
  rooms: [
    room('public', 'lobby', 'Reception', [94.1, 295.6, 104, 301.2], 'guests wait to go on', 'bags, a phone', [99.2, 300.2], (on) => [T('reception-desk', 100.6, 298.4, 180, 'desk'), T('office-chair', 100.6, 299.5, 180), on('w', 'leather-sofa', 298.4), on('s', 'potted-plant', 94.9)]),
    room('staff', 'news', 'Newsroom', [94.1, 301.2, 104, 305.9], 'the last bulletin is still on the desks', 'notes, a laptop', [99.6, 302.8], (on) => [on('s', 'metal-desk', 99, 'desks'), on('s', 'metal-desk', 100.6), on('s', 'metal-desk', 102.2), ...[99, 100.6, 102.2].map((x) => T('office-chair', x, 304.45, 0)), on('n', 'file-shelf', 97), on('n', 'file-shelf', 98.3)]),
    room('public', 'air', 'Studio', [104, 295.6, 111, 300.9], 'on the air: a table, microphones, a window to the desk', 'headphones', [107.4, 299.9], (on) => [T('broadcast-desk', 105.8, 300.1, 180, 'on air'), ...[104.95, 105.8, 106.65].map((x) => T('office-chair', x, 298.95, 0)), on('n', 'record-bin', 107.6)]),
    room('back', 'mix', 'Control room', [104, 300.9, 111, 305.9], 'faders under the studio\'s window', 'electronics', [107.2, 303.6], (on) => [T('console-bank', 106.6, 301.6, 0, 'faders'), T('office-chair', 105.8, 302.6, 180), T('office-chair', 107.4, 302.6, 180), on('s', 'metal-cabinet', 106), on('s', 'metal-shelving', 108), on('s', 'metal-shelving', 109.3)]),
    room('back', 'rig', 'Workshop', [111, 295.6, 115.9, 300.6], 'kit for going out with a microphone', 'tools, batteries', [113.2, 298.6], (on) => [on('n', 'repair-bench', 113.4, 'repairs'), on('e', 'metal-shelving', 298.6)]),
    room('money', 'mast', 'Transmitter', [111, 300.6, 115.9, 305.9], 'the only thing in the city still sending', 'RADIOS: military sets, a satellite phone', [113.4, 304.2], (on) => [on('e', 'relay-rack', 303.4, 'transmitter'), on('s', 'radio-rack', 112), on('s', 'radio-rack', 113)]),
  ],
};

const CHILI = {
  id: 'chili', name: 'Chili parlor',
  foot: [150.1, 294.1, 165.9, 304.9],
  context: [['Pocket park', [166.1, 294.1, 169.6, 304.9]], ['West path', [146.4, 294.1, 149.9, 304.9]], ['South street', [150.1, 305.1, 165.9, 308]]],
  flows: [['customers', [[168, 299], [160.6, 299]]], ['staff', [[148, 297], [157.4, 296.6], [157.4, 303], [153.6, 302.2]]]],
  doors: [D(165.9, 299, 2, 'z', 'outside'), D(150.1, 297, 1.6, 'z', 'outside'), D(161.4, 304.9, 1.8, 'x', 'outside'), D(156.4, 296.4, 1.5, 'z', 'open'), D(156.4, 303, 1.5, 'z')],
  windows: [W(165.9, 296, 2.6, 'z'), W(165.9, 302.4, 2.8, 'z')],
  rooms: [
    room('public', 'bowls', 'Chili parlor', [156.4, 294.1, 165.9, 304.9], 'bowls at the counter, benches by the glass', 'the till, hot sauce', [161.6, 300.6], (on) => [T('cafe-counter', 159.9, 297.2, 90, 'counter'), T('diner-table', 164.6, 295.6, 0), T('diner-table', 164.6, 302.6, 0), T('diner-table', 158.6, 302.2, 0), on('n', 'vending-machine', 162)]),
    room('staff', 'pots', 'Kitchen', [150.1, 294.1, 156.4, 299.8], 'three pots that never went out', 'food, knives', [153.4, 298.2], (on) => [on('n', 'kitchen-range', 152.4, 'pots'), on('n', 'fridge-v2', 154.6), T('prep-table', 153.4, 296.7)]),
    room('goods', 'gas', 'Gas store', [150.1, 299.8, 156.4, 304.9], 'bottles for the night market\'s grills', 'FUEL AND GAS', [153, 302.4], (on) => [on('s', 'gas-cylinder-cage', 151.6, 'gas'), on('s', 'gas-cylinder-cage', 154.2, 'gas'), on('w', 'metal-shelving', 301.4), on('n', 'metal-shelving', 152.4), on('n', 'metal-shelving', 153.7)]),
  ],
};

const GUARDS = {
  id: 'ballroom', name: 'The bank\'s security company',
  foot: [203.1, 281.1, 220.9, 305.4],
  context: [['Promenade', [203.1, 277.5, 220.9, 280.9]], ['Gap before the bank', [221.1, 281.1, 225.6, 305.4]], ['South street', [203.1, 305.6, 220.9, 308.6]], ['West pavement', [199.4, 281.1, 202.9, 305.4]]],
  flows: [['visitors', [[207.6, 279], [207.6, 284.4], [214, 285.6]]], ['money', [[207, 307.4], [207, 303]]], ['staff', [[223.4, 292.6], [216, 292.6], [210.6, 290]]]],
  doors: [
    D(207.6, 281.1, 2, 'x', 'outside'), D(207, 305.4, 3.8, 'x', 'outside'), D(220.9, 292.6, 1.6, 'z', 'outside'),
    D(212, 285.4, 1.6, 'z'), D(219.5, 288.6, 1.5, 'x'), D(212, 290, 1.5, 'z'), D(210.6, 294.6, 1.5, 'x'), D(215, 296.8, 1.5, 'x', 'locked'), D(212, 303, 1.6, 'z', 'locked'),
  ],
  windows: [W(204.8, 281.1, 2, 'x'), W(210.4, 281.1, 2, 'x')],
  rooms: [
    room('public', 'front', 'Reception', [203.1, 281.1, 212, 288], 'you sign in and go no further', 'a jacket', [207.2, 287], (on) => [T('reception-desk', 207.6, 285.2, 180, 'desk'), T('office-chair', 207.6, 286.3, 180), on('w', 'waiting-seats', 284.4)]),
    room('board', 'watch', 'Camera room', [212, 281.1, 220.9, 288.6], 'every screen shows the bank', 'electronics, radios', [216, 287.2], (on) => [on('n', 'monitor-desk', 214.6, 'screens'), on('n', 'monitor-desk', 217.1, 'screens'), on('e', 'radio-rack', 283.4), on('e', 'metal-cabinet', 285), T('desk', 215.8, 285, 0, 'supervisor'), T('office-chair', 215.8, 285.9, 180), T('office-chair', 214.6, 282.55, 180), T('office-chair', 217.1, 282.55, 180)]),
    room('money', 'keys', 'Key room', [203.1, 288, 212, 294.6], 'every key the company holds, signed in and out', 'KEYS: the arms store\'s, some raids the private vault\'s', [207, 291.8], (on) => [on('n', 'lock-key-board', 205, 'keys'), on('n', 'lock-key-board', 206.1), on('n', 'lock-key-board', 207.2), T('metal-desk', 206.2, 290.4, 180), T('office-chair', 206.2, 289.5, 0), on('w', 'metal-cabinet', 291), T('cash-counting-table', 207.6, 292.6, 0, 'bags counted')]),
    room('staff', 'shift', 'Guards\' room', [212, 288.6, 220.9, 296.8], 'the shift changes here', 'LOCKERS, jackets', [216.6, 294.4], (on) => [on('n', 'locker-bank', 214.9, 'lockers'), on('n', 'locker-bank', 216.8), T('locker-bench', 215.8, 291), on('s', 'vending-machine', 219.6), on('s', 'mall-bench', 217.4)]),
    room('goods', 'van', 'Van bay', [203.1, 294.6, 212, 305.4], 'loaded, and never left', 'THE VAN: cash bags', [209.4, 297.6], (on) => [T('armored-van', 206, 299.9, 0, 'armored van'), on('e', 'metal-shelving', 299.4), on('e', 'tool-chest', 300.6)]),
    room('custody', 'arms', 'Arms store', [212, 296.8, 220.9, 305.4], 'handed out at the start of a shift', 'GUARDS\' GUNS AND VESTS', [216.4, 301.8], (on) => [on('e', 'rifle-rack', 299, 'guns'), on('e', 'rifle-rack', 301, 'guns'), on('s', 'vest-stand', 213.8, 'vests'), on('s', 'vest-stand', 214.9), on('s', 'vest-stand', 216), on('s', 'metal-cabinet', 217.6), on('s', 'ammo-can-stack', 219.6), T('folding-table', 216.4, 301, 90, 'cleaning'), on('n', 'locker-bank', 218.4)]),
  ],
};

const GALLERY = {
  id: 'gallery', name: 'Gallery',
  foot: [288.1, 279.1, 307.9, 303.9],
  context: [['Promenade', [288.1, 275.6, 307.9, 278.9]], ['Bridge street', [308.1, 279.1, 311.6, 303.9]], ['South street', [288.1, 304.1, 307.9, 307]]],
  flows: [['visitors', [[298, 277], [298, 281.6], [294.6, 284], [291.6, 286], [290.8, 290], [291.4, 297]]], ['goods', [[310, 291.6], [303, 291.6], [303.4, 299]]]],
  doors: [D(298, 279.1, 2.4, 'x', 'outside'), D(307.9, 291.6, 2.2, 'z', 'outside'), D(291, 303.9, 1.8, 'x', 'outside'), D(290.8, 289.5, 3, 'x', 'open'), D(293.8, 284, 3.2, 'z', 'open'), D(302.2, 284, 3.2, 'z', 'open'), D(305.6, 289.5, 1.5, 'x'), D(299, 292.4, 1.5, 'z'), D(301.4, 296.6, 1.8, 'x'), D(299, 301.4, 1.5, 'z')],
  windows: [W(291.1, 279.1, 4, 'x'), W(304.9, 279.1, 4, 'x')],
  rooms: [
    room('public', 'west', 'West room', [288.1, 279.1, 293.8, 289.5], 'the big canvases', 'pictures on the walls', [291, 287.6], (on) => [T('mall-bench', 290.8, 284, 90), on('s', 'plan-chest', 293)]),
    room('public', 'hall', 'Entrance', [293.8, 279.1, 302.2, 289.5], 'one piece in the middle, tickets at the back', 'catalogs, the till', [298, 286.4], (on) => [T('sculpture-abstract', 298, 283.6, 0), T('till-counter', 298, 287.4, 180, 'tickets'), on('n', 'potted-plant', 295), on('n', 'potted-plant', 301)]),
    room('public', 'east', 'East room', [302.2, 279.1, 307.9, 289.5], 'small things under glass', 'small bronzes', [305, 286.6], (on) => [T('museum-vitrine', 305.6, 284.2, 0, 'case'), on('n', 'mall-bench', 305)]),
    room('public', 'busts', 'South hall', [288.1, 289.5, 299, 303.9], 'sculpture in two rows down to the back door', 'small bronzes', [293.6, 300], (on) => [
      ...[292.8, 295.4, 298].flatMap((z) => [T('museum-bust', 289.8, z, 90), T('museum-bust', 296.8, z, -90)]), T('museum-vitrine', 293.4, 295.4, 0, 'case'), on('w', 'mall-bench', 301)]),
    room('staff', 'easels', 'Restoration', [299, 289.5, 307.9, 296.6], 'cleaned and mended by the loading door', 'fine tools, solvent', [303.4, 294.6], (on) => [T('conservation-table', 303, 293.6, 0, 'table'), on('n', 'conservation-easel', 301, 'easel'), on('n', 'conservation-easel', 302.8, 'easel'), on('e', 'metal-cabinet', 295.4), on('s', 'metal-shelving', 304), on('s', 'metal-shelving', 305.3), T('office-chair', 303, 294.6, 180)]),
    room('money', 'racks', 'Picture store', [299, 296.6, 307.9, 303.9], 'what isn\'t hung: racks, and crates for the next show', 'PAINTINGS', [303.6, 299.6], (on) => [on('s', 'painting-rack', 302.4, 'racks'), on('s', 'painting-rack', 305, 'racks'), on('e', 'painting-rack', 299.4), T('painting-rack', 303.4, 299.6, 0), T('painting-crate', 304.6, 301.4, 0, 'crates'), on('n', 'packing-bench', 304.6, 'packing')]),
  ],
};

const DINER = {
  id: 'diner', name: 'Diner and garage',
  foot: [330.1, 281.1, 351.9, 299.9],
  context: [['Promenade', [330.1, 277.6, 351.9, 280.9]], ['Bridge street', [326.4, 281.1, 329.9, 299.9]], ['Alley', [352.1, 281.1, 355.6, 299.9]], ['South street', [330.1, 300.1, 351.9, 303]]],
  flows: [['customers', [[337, 279], [337, 285.6]]], ['staff', [[354, 288], [348.6, 288], [346, 285.4]]], ['goods', [[328, 295.4], [335, 295.4]]], ['customers', [[341.6, 301.6], [341.6, 298], [343.8, 293]]]],
  doors: [
    D(337, 281.1, 2, 'x', 'outside'), D(351.9, 288, 1.6, 'z', 'outside'), D(345, 285.4, 1.5, 'z', 'open'), D(330.1, 288, 1.6, 'z', 'outside'),
    D(330.1, 295.4, 3.6, 'z', 'outside'), D(341.6, 299.9, 1.6, 'x', 'outside'), D(345, 292.6, 1.6, 'z'), D(350, 295.2, 1.4, 'x'),
  ],
  windows: [W(333, 281.1, 3.6, 'x'), W(341.6, 281.1, 4, 'x'), W(330.1, 284.6, 3, 'z')],
  rooms: [
    room('public', 'booths', 'Diner', [330.1, 281.1, 345, 290.4], 'booths on the glass, stools at the counter', 'food, the till', [336, 287.4], (on) => [T('cafe-counter', 342.2, 287.4, -90, 'counter'), ...[332, 340].map((x) => T('booth-seat', x + 0.2, 282.7, 0)), T('booth-seat', 342.4, 282.7, 0), on('s', 'booth-seat', 333.4), on('s', 'booth-seat', 335.9), on('s', 'booth-seat', 338.4)]),
    room('staff', 'fry', 'Kitchen', [345, 281.1, 351.9, 290.4], 'eggs all night', 'food', [348.4, 286], (on) => [on('n', 'kitchen-range', 347.6, 'range'), on('n', 'fridge-v2', 350), T('prep-table', 348.4, 284), on('s', 'steel-sink', 347), on('e', 'chest-freezer', 285)]),
    room('back', 'lift', 'Garage', [330.1, 290.4, 345, 299.9], 'one car up, one in pieces', 'tools, oil', [339.4, 294], (on) => [T('car-lift', 334.4, 295.4, 90, 'lift'), T('car-on-stands', 339.2, 296.6, 0, 'stripped'), on('n', 'workbench', 334), on('n', 'workbench', 336.5), on('n', 'tool-chest', 339), on('n', 'tire-stack', 342), on('n', 'tire-stack', 342.8)]),
    room('goods', 'spares', 'Spares', [345, 290.4, 351.9, 295.2], 'shelved by make', 'VEHICLE PARTS, batteries', [348.2, 293], (on) => [on('n', 'bin-shelving', 348.4, 'parts'), on('e', 'metal-shelving', 292.6)]),
    room('money', 'garoffice', 'Office', [345, 295.2, 351.9, 299.9], 'car keys on a board', 'small cash', [348.2, 298], (on) => [on('s', 'desk', 349.2), T('office-chair', 349.2, 298.45, 0), on('n', 'file-shelf', 347), on('w', 'metal-cabinet', 297.6)]),
  ],
};

const TAILOR = {
  id: 'speakeasy', name: 'Tailor and hidden bar',
  foot: [359.1, 281.1, 378.9, 302.9],
  context: [['Promenade', [359.1, 277.6, 378.9, 280.9]], ['Alley', [355.6, 281.1, 358.9, 302.9]], ['South street', [359.1, 303.1, 378.9, 306]]],
  flows: [['customers', [[364.6, 279], [364.6, 285], [371, 286.8], [376.6, 288.4], [376.6, 292], [371, 292.4], [367, 295]]], ['goods', [[357.4, 300.6], [366, 300.6], [370.4, 297.4], [374, 298]]]],
  doors: [D(364.6, 281.1, 2, 'x', 'outside'), D(359.1, 300.6, 1.8, 'z', 'outside'), D(371, 286.8, 1.5, 'z'), D(376.6, 289.5, 1.6, 'x', 'open'), D(371.6, 292.4, 1.8, 'z', 'open'), D(374.4, 295.4, 1.5, 'x'), D(371.6, 297.4, 1.5, 'z')],
  windows: [W(361.4, 281.1, 2.8, 'x'), W(368.4, 281.1, 3, 'x')],
  rooms: [
    room('public', 'suits', 'Tailor', [359.1, 281.1, 371, 289.5], 'nobody ever seems to buy a suit', 'cloth, a wallet', [365, 287.4], (on) => [T('till-counter', 364.6, 285.6, 180, 'counter'), on('w', 'clothes-wall-shelf', 285, 'cloth'), on('s', 'fitting-rooms', 362.6, 'fitting'), ...[360.6, 361.8, 367.6, 368.8].map((x) => T('mannequin', x, 282.4)), on('s', 'clothes-rail', 368.4)]),
    room('staff', 'cloth', 'Workroom', [371, 281.1, 378.9, 289.5], 'sewing tables, and a bookcase that swings', 'cloth, tools', [374.4, 286], (on) => [...row(3, 2, (o) => on('n', 'sewing-table', 373.2 + o, 'sewing')), ...row(3, 2, (o) => T('office-chair', 373.2 + o, 282.35, 180)), T('folding-table', 375, 284.2, 0, 'cutting'), on('s', 'false-shelf-wall', 373.8, 'the bookcase')]),
    room('public', 'hidden', 'Hidden bar', [359.1, 289.5, 371.6, 302.9], 'no sign, no windows, good company', 'bottles, coats', [366.4, 298], (on) => [on('n', 'back-bar', 364.4), T('bar-counter', 364.4, 292.2, 0, 'bar'), on('w', 'leather-sofa', 295.4), T('coffee-table', 360.95, 295.4, 90), ...row(3, 2.6, (o) => T('pub-table', 364 + o, 295.8)), on('s', 'leather-sofa', 364.4), on('s', 'leather-sofa', 367.4), T('coffee-table', 365.9, 300.6), T('armchair', 364.9, 299.2, 0), T('armchair', 366.9, 299.2, 0), T('booth-seat', 362.6, 299.2, 90), on('s', 'drinks-cabinet', 370)]),
    room('public', 'knock', 'Coat check', [371.6, 289.5, 378.9, 295.4], 'someone looks you over', 'coats', [375, 293.4], (on) => [on('n', 'coat-rack', 373.2), on('e', 'armchair', 293)]),
    room('goods', 'smug', 'Smugglers\' store', [371.6, 295.4, 378.9, 302.9], 'what the bar is really for', 'LUXURIES: caviar, truffles, cigars, old bourbon', [375, 299.6], (on) => [on('e', 'wine-rack', 297.2), on('e', 'wine-rack', 299.3), on('s', 'liquor-shelf', 373.4), on('s', 'stock-crate', 376), on('s', 'stock-crate', 377.6)]),
  ],
};

export const FARBANK = { name: 'Downtown\'s small places on the far bank', scale: 17, rows: 112, floors: [JAZZ, TATTOO, RADIO, CHILI, GUARDS, GALLERY, DINER, TAILOR] };

/** A building's shell for downtown-plan.mjs: [x0, z0, x1, z1] and its ways in. */
export const shellOf = (id) => shellIn(FARBANK, id);

if (import.meta.filename === process.argv[1]) {
  if (process.argv.includes('--watch')) watchPlaces(FARBANK);
  else await sheet(FARBANK, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-farbank-plan.png'));
}
