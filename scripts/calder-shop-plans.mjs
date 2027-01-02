// Calder's small shops re-planned one at a time inside their shells (roadmap CA-13;
// docs/features/maps/calder.md → Minor places): each shop's street floor as data in map
// meters (x east, z south, north up on the sheet), every piece by its prefab, middle and yaw,
// drawn as a sheet for the user's review before anything is rebuilt. A shop's floor that its
// job can't fill is closed off, not padded. Rooms are held to the room rule as Blackwater's are
// (blackwater-customs-plan.mjs), and each plan is judged by level-design/reviewing-a-poi.md →
// Judging the play before it is shown.
//
//   node scripts/calder-shop-plans.mjs <shop> [out.png]   (default node_modules/.cache/calder-<shop>-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen, sight } from './blackwater-depot-plan.mjs';
import { D, placer, row, space, W, walls } from './calder-office-plan.mjs';

const T = placer({
  'back-bar': [4.04, 0.47, true], 'bar-counter': [4.08, 1.44], 'liquor-shelf': [2.46, 0.66, true], 'wine-rack': [1.94, 0.45, true], 'wine-barrel': [0.8, 0.8], 'fridge-v2': [0.86, 0.83, true],
  'liquor-crate': [1.4, 0.45], 'keg-stack': [1.2, 1], 'stock-crate': [1.2, 1], 'crate-pallet': [1.2, 1, true], 'stock-cartons': [1.2, 1], 'metal-shelving': [1.2, 0.5, true],
  'metal-desk': [1.5, 0.76], 'office-chair': [0.62, 0.65],
  'supermarket-shelf': [3, 0.89, true], 'produce-stand': [2.4, 1.22], 'chest-freezer': [1.52, 0.77], 'till-counter': [3.09, 0.85], 'market-bin': [1.2, 1.21], 'sack-pallet': [1.22, 1.04], 'roll-cage': [0.86, 0.76, true],
  'bed-double': [1.76, 2.16], wardrobe: [1.9, 0.66, true], nightstand: [0.5, 0.42], 'kitchen-run': [2.44, 0.64, true], bathtub: [0.8, 1.71], toilet: [0.44, 0.61], 'wash-basin': [0.55, 0.42],
  'tv-unit': [1.9, 0.47], couch: [1.5, 0.81], 'coffee-table': [1.1, 0.59], 'table-and-chairs': [1.4, 1.85], 'bookcase-tall': [3.08, 0.46, true], desk: [1.6, 0.75], 'coat-rack': [1.46, 0.52, true],
  'pharmacy-gondola': [3, 0.79, true], 'retail-gondola': [3, 0.91], 'grocery-wall-shelf': [3, 0.5, true], 'camera-wall-shelf': [3, 0.5, true], 'exam-bed': [0.8, 1.9], 'frosted-screen': [2.4, 0.3, true], 'steel-sink': [1.9, 0.62], 'waiting-seats': [2.7, 1.06],
  'pawn-case': [2.44, 0.64], 'pawn-gondola': [3, 0.71, true], 'round-rack': [1.25, 1.26, true], 'evidence-shelf': [1.2, 0.5, true], workbench: [2.44, 0.87], crate: [0.85, 0.85],
  'hardware-shelf': [2.44, 0.8, true], 'tech-display-table': [2.8, 1.1], 'repair-bench': [2.3, 0.8], 'bin-shelving': [2.86, 0.58, true],
  'booth-seat': [1.62, 2.19], 'diner-table': [1.13, 2.1], 'kitchen-range': [2.5, 0.87, true], 'prep-table': [2.2, 0.8], 'frozen-pallet': [1.2, 1, true],
  'vending-machine': [1, 0.8, true], 'water-cooler': [0.42, 0.41], 'car-lift': [3.6, 4.2, true], 'engine-stand': [1.09, 0.85], 'tire-display-rack': [2.4, 0.64, true], 'tire-stack': [0.67, 0.63], 'steel-barrel': [0.59, 0.59], 'lube-tank-bank': [2.7, 0.94, true],
  'fuel-truck': [7.48, 2.36, true], 'hedge-run': [2.34, 0.96, true], 'concrete-panel-fence': [3.05, 0.3, true], car: [1.96, 4.3], 'car-wagon': [1.96, 4.3], 'car-pickup': [1.96, 4.3], 'car-on-stands': [1.75, 4.1], 'van-stripped': [1.98, 5.5, true], 'box-van': [2.14, 7.14, true], dumpster: [2.1, 1.52, true], 'ice-machine': [1.33, 1.03, true], 'fuel-pump': [1.13, 0.6, true], 'price-pylon': [2.2, 0.34, true],
  'floor-lamp': [0.48, 0.48], 'potted-plant': [0.95, 0.97], 'mirror-stand': [0.76, 0.34, true], armchair: [0.86, 0.76],
});

export const SHOPS = {
  liquor: {
    name: 'Liquor store',
    foot: [206, 44, 228, 66],
    was: 484,
    doors: [
      D(206, 58, 2, 'z', 'outside'), // the front, on the avenue
      D(214, 66, 2, 'x', 'outside'), // the side door
      D(228, 55, 1.8, 'z', 'outside'), // the stockroom's back door
      D(220, 61, 1.4, 'z'), // sales floor to the stockroom
    ],
    // barred: you see and shoot through them, you don't climb through. None beside the counter:
    // the old one let someone on the sidewalk watch the top shelf from behind bars
    barred: true,
    windows: [W(206, 62.6, 2.6, 'z'), W(209.4, 66, 2.6, 'x'), W(218, 66, 2.2, 'x')],
    rooms: [
      space('Sales floor', 'room', [206, 52, 220, 66], {
        key: 'sales',
        why: 'the counter by the front door with the dear bottles on the wall behind it; two rows of shelves down the floor, the coolers and the wine along the walls',
        loot: 'the draw: the top shelf behind the counter; bottles on the shelves',
        hot: true,
        label: [210.4, 63.4],
        things: [
          T('back-bar', 211, 52.35, 0, 'top shelf'),
          T('bar-counter', 211, 54.3, 0, 'counter'),
          ...row(3, 0.9, (o) => T('fridge-v2', 215.2 + o, 52.8)),
          ...row(2, 2.46, (o) => T('liquor-shelf', 211.5, 58.63 + o, 90, 'shelf')),
          ...row(2, 2.46, (o) => T('liquor-shelf', 216.5, 58.63 + o, 90, 'shelf')),
          ...row(2, 2, (o) => T('wine-rack', 219.67, 54 + o, -90, 'wine')),
          T('wine-barrel', 207, 55.6),
          T('wine-barrel', 207, 60.6),
          T('liquor-crate', 214.2, 54.6, 90),
        ],
      }),
      space('Stockroom', 'room', [220, 52, 228, 66], {
        key: 'stock',
        why: 'kegs and crates off the truck by the back door, the manager\'s desk in the far corner',
        loot: 'crates of stock; the desk and its computer',
        label: [224, 62.4],
        things: [
          ...row(2, 1.4, (o) => T('keg-stack', 221 + o, 52.7, 0, 'kegs')),
          T('liquor-shelf', 225.6, 52.5, 0, 'shelf'),
          ...row(2, 1.4, (o) => T('stock-crate', 220.7, 56.2 + o, 90)),
          T('crate-pallet', 226.9, 58.5, 0, 'pallet'),
          ...row(2, 1.2, (o) => T('stock-cartons', 227.3, 60.4 + o)),
          T('metal-shelving', 221, 65.5, 180),
          T('metal-desk', 225.6, 64.6, 180, 'desk'),
          T('office-chair', 225.5, 63.7),
        ],
      }),
      space('Closed off', 'sealed', [206, 44, 228, 52], { label: [217, 48] }),
    ],
  },
  // The corner grocery: the south-east corner of a block whose other shops are shut, so its
  // two street doors are its only ways in. The stair climbs north along the west wall. A piece
  // hung on a wall (the basin, the coat rack) is placed by its back, so its `at` is the wall's face.
  grocery: {
    name: 'Corner grocery',
    foot: [170, 40, 188, 62],
    was: 792,
    stair: { x0: 170.1, x1: 172.3, foot: 47.8, top: 42 },
    floors: [
      {
        name: 'Street floor',
        doors: [
          D(188, 56, 2, 'z', 'outside'), // the front, on Mill Street
          D(178, 62, 2, 'x', 'outside'), // the side door
          D(171.2, 48, 2, 'x', 'open'), // the stair's foot, open to the shop
          D(176, 48, 1.4, 'x'), // the stockroom's door
          D(186.6, 48, 1.6, 'x', 'open'), // the staff's way round behind the coolers
        ],
        windows: [W(188, 51.4, 3, 'z'), W(173.4, 62, 3.6, 'x'), W(183.4, 62, 4, 'x')],
        rooms: [
          space('Sales floor', 'room', [170, 48, 188, 62], {
            key: 'sales',
            why: 'three rows of shelves across both doors\' views, the till by the side door, coolers on the back wall, produce under the windows',
            loot: 'food on the shelves and in the coolers; the till',
            label: [176.6, 57.4],
            things: [
              ...[175, 179, 183].flatMap((x) => row(2, 3, (o) => T('supermarket-shelf', x, 51.5 + o, 90, 'shelf'))),
              ...row(3, 0.9, (o) => T('fridge-v2', 180 + o, 48.62)),
              T('chest-freezer', 184.5, 48.6, 0, 'freezer'),
              T('till-counter', 181.6, 59.6, 180, 'till'),
              T('produce-stand', 173.4, 60.9, 0, 'produce'),
              T('produce-stand', 185.6, 60.9, 0, 'produce'),
              ...row(2, 1.6, (o) => T('market-bin', 187.2, 50.4 + o, 0, 'bin')),
              T('crate-pallet', 170.8, 55.2, 90, 'pallet'),
              T('stock-cartons', 170.8, 57, 90),
            ],
          }),
          space('Stockroom', 'room', [172.4, 40, 188, 48], {
            key: 'stock',
            why: 'two aisles of shelving, what came in and hasn\'t been unpacked; two ways through, so it loops with the shop',
            loot: 'food by the crate and the sack',
            label: [180, 46.6],
            things: [
              ...row(4, 1.2, (o) => T('metal-shelving', 177.4 + o, 42.4)),
              ...row(4, 1.2, (o) => T('metal-shelving', 177.4 + o, 44.6)),
              T('crate-pallet', 187.2, 41.2, 90, 'pallet'),
              T('sack-pallet', 185.6, 41.2, 0, 'sacks'),
              ...row(2, 1.3, (o) => T('stock-cartons', 173.4 + o, 40.8)),
              ...row(2, 1, (o) => T('roll-cage', 173, 43.6 + o, 90)),
              ...row(2, 1.2, (o) => T('metal-shelving', 187.55, 44 + o, -90)),
            ],
          }),
          space('Stair', 'stairwell', [170, 40, 172.4, 48], { label: [171.2, 44] }),
        ],
      },
      {
        name: 'The flat upstairs',
        doors: [
          D(174.2, 52, 1.4, 'x'), // the flat's front door, at the far end of the hall from the stair's head
          D(176, 49.8, 1.4, 'z'), // the bathroom
          D(182, 57.5, 1.4, 'z'), // the bedroom
        ],
        windows: [W(188, 53.6, 1.8, 'z'), W(188, 59, 2, 'z'), W(174.5, 62, 2.4, 'x'), W(180.5, 62, 1.4, 'x'), W(184.5, 62, 2, 'x')],
        rooms: [
          space('Stair hall', 'hall', [170, 40, 176, 52], {
            key: 'hall',
            label: [174.2, 45],
            things: [{ ...T('floor-lamp', 0, 0), prefab: null, name: 'stair down', rect: [170.1, 42, 172.3, 47.8], tall: false }, { ...T('coat-rack', 174.6, 40.4, 0), at: [174.6, 40.12] }],
          }),
          space('Living room, kitchen', 'room', [170, 52, 182, 62], {
            key: 'living',
            why: 'the owner\'s home over the street: kitchen along the back wall, the table, couches round the television',
            loot: 'the kitchen and its fridge',
            label: [176, 59.2],
            things: [
              T('kitchen-run', 178.4, 52.44, 0, 'kitchen'),
              T('fridge-v2', 180.6, 52.8),
              T('table-and-chairs', 178.8, 56.2, 0, 'table'),
              T('tv-unit', 170.36, 58, 90, 'tv'),
              T('couch', 173.6, 58, -90, 'couch'),
              T('couch', 171.9, 60.9, 180, 'couch'),
              T('coffee-table', 171.9, 58, 90),
              T('bookcase-tall', 170.35, 54, 90, 'books'),
              T('armchair', 176.4, 60.9, 180),
              T('floor-lamp', 170.5, 61.5),
              T('potted-plant', 181.3, 61.3),
            ],
          }),
          space('Bedroom', 'room', [182, 52, 188, 62], {
            key: 'bedroom',
            why: 'the bed, and the desk where the owner kept the shop\'s books',
            loot: 'the draw: suitcase, records, computer',
            hot: true,
            label: [185, 56],
            things: [
              T('bed-double', 186.8, 59.6, -90, 'bed'),
              T('nightstand', 187.67, 58.3, -90),
              T('nightstand', 187.67, 60.9, -90),
              T('wardrobe', 183.3, 52.45, 0, 'wardrobe'),
              T('wardrobe', 182.45, 54.7, 90, 'wardrobe'),
              T('desk', 186.4, 52.5, 0, 'desk'),
              T('office-chair', 186.4, 53.4, 180),
              T('mirror-stand', 183.2, 61.7, 180),
            ],
          }),
          space('Bathroom', 'restroom', [176, 47.5, 180.5, 52], {
            key: 'bath',
            loot: 'the medicine cabinet',
            label: [178.3, 49.8],
            things: [T('bathtub', 180, 48.5, 0, 'bath'), T('toilet', 178.4, 47.9), { ...T('wash-basin', 177, 47.82), at: [177, 47.62] }],
          }),
          space('Closed off', 'sealed', [176, 40, 188, 47.5], { label: [182, 43.6] }),
          space('', 'sealed', [180.5, 47.5, 188, 52], {}),
        ],
      },
    ],
  },
  // The pharmacy, the map's one medical place: the east end of a block whose west is shut.
  // The dispensary is the deep room, behind doors, with no hatch through its wall to see in by.
  pharmacy: {
    name: 'Pharmacy',
    foot: [48, 98, 70, 130],
    was: 704,
    doors: [
      D(70, 112, 2.4, 'z', 'outside'), // the front, on the avenue
      D(62, 98, 1.8, 'x', 'outside'), // the side door
      D(64, 130, 3, 'x', 'outside'), // receiving's roller door
      D(56, 108.6, 1.4, 'z'), // sales floor to the dispensary
      D(52, 112, 1.4, 'x'), // dispensary to the consulting room
      D(56, 115, 1.4, 'z'), // sales floor to the consulting room
      D(60, 118, 1.8, 'x', 'open'), // the staff's way to receiving
    ],
    windows: [W(70, 103, 4, 'z'), W(70, 116, 3, 'z')],
    rooms: [
      space('Sales floor', 'room', [56, 98, 70, 118], {
        key: 'sales',
        why: 'two rows of shelves down the floor and one across the front door\'s view; the till and the seats for the wait along the dispensary\'s wall',
        loot: 'over-the-counter medicine on the shelves; the till',
        label: [63, 110],
        things: [
          ...row(3, 3, (o) => T('pharmacy-gondola', 60.5, 101.6 + o, 90, 'shelf')),
          ...row(3, 3, (o) => T('pharmacy-gondola', 64.5, 101.6 + o, 90, 'shelf')),
          T('pharmacy-gondola', 65.5, 112, 90, 'shelf'),
          T('retail-gondola', 62, 114.2, 0, 'low shelf'),
          T('grocery-wall-shelf', 66, 117.65, 180, 'wall shelf'),
          T('grocery-wall-shelf', 67, 98.35, 0, 'wall shelf'),
          T('till-counter', 58.2, 100.6, 90, 'till'),
          T('waiting-seats', 56.65, 104.6, 90, 'seats'),
          T('waiting-seats', 56.65, 111.9, 90, 'seats'),
          T('potted-plant', 69.3, 108.6),
        ],
      }),
      space('Dispensary', 'room', [48, 98, 56, 112], {
        key: 'dispensary',
        why: 'prescription stock floor to ceiling in three rows, the pharmacist\'s desk; a door from the shop and one from the consulting room',
        loot: 'the draw: prescription medicine on the shelves',
        hot: true,
        label: [52, 107.6],
        things: [
          ...[100.4, 102.9, 105.4].flatMap((z) => row(4, 1.2, (o) => T('metal-shelving', 50 + o, z))),
          T('metal-desk', 48.6, 109.6, 90, 'desk'),
          T('office-chair', 49.5, 109.6, -90),
        ],
      }),
      space('Consulting room', 'room', [48, 112, 56, 120], {
        key: 'consulting',
        why: 'the couch behind its screen, the desk; patients come in from the shop, the pharmacist from the dispensary',
        loot: 'the crash cart, the wall cabinets',
        label: [53, 116.6],
        things: [
          T('exam-bed', 49, 115.6, 0, 'couch'),
          T('frosted-screen', 50.4, 115.6, 90),
          T('metal-desk', 54, 119.5, 180, 'desk'),
          T('office-chair', 54, 118.6),
        ],
      }),
      space('Receiving', 'room', [56, 118, 70, 130], {
        key: 'receiving',
        why: 'what came off the truck through the roller door: two rows of stock shelving, pallets, the sink',
        loot: 'the medical crates; stock on the shelves',
        label: [63.5, 126.4],
        things: [
          ...row(4, 1.2, (o) => T('metal-shelving', 57.6 + o, 121.4)),
          ...row(4, 1.2, (o) => T('metal-shelving', 57.6 + o, 123.8)),
          ...row(2, 2, (o) => T('crate-pallet', 67.6, 120.6 + o, 90, 'pallet')),
          ...row(3, 1.3, (o) => T('stock-cartons', 69.3, 125.4 + o, 90)),
          T('steel-sink', 58.4, 129.55, 180, 'sink'),
          T('roll-cage', 67, 129.4),
          T('roll-cage', 68, 129.4),
        ],
      }),
      space('Closed off', 'sealed', [48, 120, 56, 130], { label: [52, 125] }),
    ],
  },
  // The pawn shop: the east end of a block whose west is shut. A line of tall shelves stands
  // between the barred windows and the counter's side, so the cases can't be watched from the
  // sidewalk through the bars; the counter's side is reached through the gap at the door or
  // round through the back rooms.
  pawn: {
    name: 'Pawn shop',
    foot: [36, 176, 56, 200],
    was: 480,
    barred: true,
    doors: [
      D(56, 188, 2, 'z', 'outside'), // the front
      D(40, 200, 1.8, 'x', 'outside'), // the workshop's back door
      D(44, 184, 1.4, 'z'), // counter's side to the pledge store
      D(44, 192, 1.4, 'z'), // counter's side to the workshop
      D(41.6, 188, 1.4, 'x'), // pledge store to the workshop
    ],
    windows: [W(56, 183, 3, 'z'), W(56, 193, 3, 'z')],
    rooms: [
      space('Sales floor', 'room', [44, 180, 56, 196], {
        key: 'sales',
        why: 'the counter faces the door through a gap in a line of tall shelves; the glass cases stand behind the shelf line, the front strip is the customers\'',
        loot: 'the draw: jewelry, the cases',
        hot: true,
        label: [47.7, 184.6],
        things: [
          T('till-counter', 46.3, 188, 90, 'counter'),
          T('pawn-case', 44.45, 188, 90, 'jewelry'),
          // in the shelf line's shadow: the gap at the door shows the far windows only the back wall
          T('pawn-case', 49.2, 180.45, 0, 'case'),
          T('pawn-case', 49.2, 195.55, 180, 'case'),
          ...row(2, 3, (o) => T('pawn-gondola', 51, 182.3 + o, 90, 'shelf')),
          ...row(2, 3, (o) => T('pawn-gondola', 51, 190.7 + o, 90, 'shelf')),
          T('wardrobe', 44.43, 181.7, 90, 'wardrobe'),
          ...row(2, 1.2, (o) => T('metal-shelving', 44.35, 193.9 + o, 90)),
          T('couch', 55.3, 185.6, -90, 'couch'),
          T('round-rack', 53.6, 181.2),
          T('round-rack', 53.6, 194.8),
          T('crate', 55.4, 190.4),
        ],
      }),
      space('Pledge store', 'room', [36, 176, 44, 188], {
        key: 'pledge',
        why: 'what was pawned and never redeemed, tagged on two rows of shelves',
        loot: 'the shelves; the cabinet',
        label: [40, 185.4],
        things: [
          ...row(4, 1.2, (o) => T('evidence-shelf', 37.8 + o, 178.4)),
          ...row(4, 1.2, (o) => T('evidence-shelf', 37.8 + o, 181)),
        ],
      }),
      space('Workshop', 'room', [36, 188, 44, 200], {
        key: 'workshop',
        why: 'what was being mended to sell: two benches, parts shelving; the back door',
        loot: 'the benches, the tool chest',
        label: [40.6, 195.4],
        things: [
          T('workbench', 38.2, 188.55, 0, 'bench'),
          T('workbench', 36.56, 193.6, 90, 'bench'),
          ...row(2, 1.2, (o) => T('metal-shelving', 36.4, 196.8 + o, 90)),
          T('crate', 43.3, 199.3),
        ],
      }),
      space('Closed off', 'sealed', [44, 176, 56, 180], { label: [50, 178] }),
      space('Closed off', 'sealed', [44, 196, 56, 200], { label: [50, 198] }),
    ],
  },
  // The phone repair shop: a small trade in the west end of its block, so a small shop: the
  // front room and the workshop behind it, the rest of the old floor closed off.
  'phone-repair': {
    name: 'Phone repair',
    foot: [282, 174, 302, 194],
    was: 400,
    doors: [
      D(282, 182, 2, 'z', 'outside'), // the front
      D(297, 194, 1.6, 'x', 'outside'), // the workshop's back door
      D(292, 184.6, 1.6, 'z', 'open'), // the staff's way behind the counter
      D(292, 191, 1.4, 'z'), // shop to the workshop
    ],
    windows: [W(282, 188, 4.4, 'z'), W(287, 194, 4, 'x')],
    rooms: [
      space('Shop', 'room', [282, 178, 292, 194], {
        key: 'shop',
        why: 'the counter across from the door with the way to the benches behind it; phones under glass, parts on the wall, a table of display sets',
        loot: 'phones in the case; the display table',
        label: [286.4, 181.6],
        things: [
          T('till-counter', 290.3, 184.6, -90, 'counter'),
          T('pawn-case', 287, 178.45, 0, 'phones'),
          T('camera-wall-shelf', 290.3, 178.35, 0, 'parts'),
          T('hardware-shelf', 286.4, 187, 90, 'shelf'),
          T('bin-shelving', 291.6, 187.9, -90, 'bins'),
          T('tech-display-table', 285.6, 191.6, 0, 'display'),
          T('repair-bench', 290.4, 193.5, 180, 'bench'),
          T('waiting-seats', 282.65, 184.5, 90, 'seats'),
          T('potted-plant', 283, 179.2),
        ],
      }),
      space('Workshop', 'room', [292, 182, 302, 194], {
        key: 'workshop',
        why: 'two benches of open sets, the desk with the job sheets, spares on shelving, cartons by the back door',
        loot: 'the draw: the benches, toolboxes, computer',
        hot: true,
        label: [297, 191],
        things: [
          T('workbench', 296, 182.55, 0, 'bench'),
          T('workbench', 301.45, 186, -90, 'bench'),
          T('metal-desk', 299.6, 182.5, 0, 'desk'),
          T('office-chair', 299.6, 183.4, 180),
          ...row(3, 1.2, (o) => T('metal-shelving', 296 + o, 188)),
          ...row(2, 1.2, (o) => T('metal-shelving', 301.65, 189 + o, 90)),
          ...row(2, 1.2, (o) => T('metal-shelving', 292.35, 187.2 + o, -90)),
          ...row(2, 1.3, (o) => T('stock-cartons', 293 + o, 193.2)),
          T('stock-cartons', 301.2, 192.6, 90),
        ],
      }),
      space('Closed off', 'sealed', [282, 174, 292, 178], { label: [287, 176] }),
      space('Closed off', 'sealed', [292, 174, 302, 182], { label: [297, 178] }),
    ],
  },
  // The diner: the west end of its block. Doors on three sides (the front, the side, the
  // kitchen's), so it is a way through the block as much as a place to search.
  restaurant: {
    name: 'Restaurant',
    foot: [216, 278, 246, 302],
    was: 720,
    doors: [
      D(216, 294, 2.2, 'z', 'outside'), // the front
      D(225, 302, 2, 'x', 'outside'), // the side door
      D(240, 278, 1.8, 'x', 'outside'), // the kitchen door
      D(234, 290, 1.4, 'z'), // the kitchen's swing door (a door, not an open pass: open, it gave a 33 m line corner to corner)
      D(234, 297, 1.4, 'z'), // dining room to the cold store
      D(238, 292, 1.4, 'x'), // kitchen to the cold store
    ],
    windows: [W(216, 290.2, 3, 'z'), W(216, 298.5, 3.4, 'z'), W(219.5, 302, 3.4, 'x')],
    rooms: [
      space('Dining room', 'room', [216, 288, 234, 302], {
        key: 'dining',
        why: 'booths under the windows and along the back wall, tables down the middle, the counter along the kitchen\'s side with the staff\'s aisle behind it',
        loot: 'the till; what was left on the tables and behind the counter',
        label: [225.5, 292],
        things: [
          ...[290.2, 291.9, 296.2, 297.9, 299.6].map((z) => T('booth-seat', 217.3, z, 90, 'booth')),
          ...row(4, 1.9, (o) => T('booth-seat', 221 + o, 289.3, 0, 'booth')),
          ...row(2, 4.1, (o) => T('bar-counter', 231.2, 292.6 + o, -90, 'counter')),
          ...row(2, 1.2, (o) => T('metal-shelving', 233.65, 292.6 + o, -90)),
          ...[223.5, 227.5].flatMap((x) => row(2, 3.6, (o) => T('diner-table', x, 295 + o, 0, 'table'))),
          T('potted-plant', 217, 301.2),
        ],
      }),
      space('Kitchen', 'room', [234, 278, 243, 292], {
        key: 'kitchen',
        why: 'the range line on the outside wall, prep tables down the middle, fridges by the pass; its own door to the street',
        loot: 'the draw: the fridges, the prep tables',
        hot: true,
        label: [238.6, 288.8],
        things: [
          ...row(3, 2.6, (o) => T('kitchen-range', 242.45, 281.4 + o, -90, 'range')),
          ...row(2, 2.6, (o) => T('prep-table', 238.8, 283.2 + o, 90, 'prep')),
          ...row(3, 1, (o) => T('fridge-v2', 234.8, 281 + o, 90)),
          T('steel-sink', 240.9, 291.55, 180, 'sink'),
          T('metal-shelving', 236, 278.5),
          T('metal-shelving', 242, 278.5),
        ],
      }),
      space('Cold store', 'room', [234, 292, 242, 302], {
        key: 'cold',
        why: 'frozen stock on pallets, dry goods on shelving; a door to the kitchen and one to the dining room',
        loot: 'the freezer, the fridge',
        label: [238, 296.6],
        things: [
          T('frozen-pallet', 241.2, 301.2, 0, 'frozen'),
          T('frozen-pallet', 241.2, 299.9, 0, 'frozen'),
          T('fridge-v2', 235.4, 301.1, 180),
          T('metal-shelving', 235.2, 292.4),
          ...row(2, 1.2, (o) => T('metal-shelving', 239.9 + o, 292.4)),
          T('crate-pallet', 238.6, 301.2, 90, 'pallet'),
        ],
      }),
      space('Closed off', 'sealed', [216, 278, 234, 288], { label: [225, 283] }),
      space('', 'sealed', [242, 292, 246, 302], {}),
      space('', 'sealed', [243, 278, 246, 292], {}),
    ],
  },
  // The gas station, one of the map's four extracts: the shop and its repair bay, and the lot
  // they stand on (`lot`, the whole north-east block), with the canopy and the extract zone
  // beside it. `grounds` is every piece on the lot, each with what a player gets from it:
  // the zone can be held behind the fuel truck, the hedges and the yard's wall keep the two
  // band streets, the shop's windows and the bay's doors from watching it, and three ways
  // lead to it (under the canopy, the north drive, the lane from the east drive).
  gas: {
    name: 'Gas station',
    foot: [300, 50, 326, 66],
    was: 416,
    scale: 15,
    shutter: [320.5, 50, 4.2], // the roller door, down: drawn on the bay's north wall
    lot: [278, 19, 341, 70],
    canopy: [290, 24, 326, 44],
    extract: [326, 24, 337, 44],
    doors: [
      D(307, 50, 2.4, 'x', 'outside'), // the store's front, facing the pumps
      D(300, 56, 1.6, 'z', 'outside'), // the store's side door
      // (the bay's roller door is down: open, it looked from inside the bay over most of the extract)
      D(326, 61, 1.6, 'z', 'outside'), // the bay's door to the yard
      D(315, 58, 1.6, 'z', 'open'), // store to the bay
    ],
    // one window, with a shelf behind it: the second looked from behind glass at the extract
    windows: [W(303, 50, 3, 'x')],
    rooms: [
      space('Store', 'room', [300, 50, 315, 62], {
        key: 'store',
        why: 'the till by the front door, shelves across both doors\' views, coolers along the back wall',
        loot: 'food and drink; the till',
        label: [307.5, 58.6],
        things: [
          T('till-counter', 313.2, 53.4, -90, 'till'),
          T('supermarket-shelf', 303.5, 53, 90, 'shelf'),
          T('supermarket-shelf', 307, 55.5, 0, 'shelf'),
          T('supermarket-shelf', 307, 58.6, 0, 'shelf'),
          T('retail-gondola', 311, 57.4, 90),
          ...row(3, 1, (o) => T('fridge-v2', 302 + o, 61.2, 180)),
          T('chest-freezer', 308, 61.4, 180),
          T('vending-machine', 300.6, 60, 90),
          T('water-cooler', 314.5, 61.4),
        ],
      }),
      space('Repair bay', 'room', [315, 50, 326, 66], {
        key: 'bay',
        why: 'a lift behind the shut roller door, the bench and the oil along the walls, tires and an engine out on its stand',
        loot: 'the draw: fuel and parts on the bench and shelving, the tool chest',
        hot: true,
        label: [320.5, 61.6],
        things: [
          T('car-lift', 320.5, 55.4, 0, 'lift'),
          T('workbench', 319.4, 65.45, 180, 'bench'),
          T('metal-shelving', 315.45, 53.6, 90),
          T('lube-tank-bank', 315.57, 62.6, 90, 'oil'),
          T('engine-stand', 324.6, 53.2, -90),
          T('tire-display-rack', 325.58, 56.6, -90, 'tires'),
          T('tire-stack', 325.3, 51),
          T('tire-stack', 325.3, 64.9),
          T('tire-stack', 324.5, 65.1),
          T('steel-barrel', 316.6, 65.3),
          T('steel-barrel', 317.3, 65.4),
        ],
      }),
      space('Closed off', 'sealed', [300, 62, 315, 66], { label: [307.5, 64.2] }),
    ],
    grounds: [
      // under the canopy: the pumps on their islands, and what was filling up
      ...[300, 316].flatMap((x) => [31, 37].map((z) => T('fuel-pump', x, z, 90))),
      T('car', 303, 32, 0, 'car'),
      T('box-van', 324.3, 31.6, 0, 'van'),
      T('price-pylon', 288, 42, 90),
      // the extract: the tanker across its south-west corner is its cover from the shop's doors,
      // the van at the canopy's end from the pumps; the pickup inside it
      T('fuel-truck', 330.5, 43, 0, 'tanker'),
      T('car-pickup', 332.6, 35.8, 90, 'pickup'),
      // the lot's boundary fence round the zone's corner, where the two streets would watch it
      // (a hedge is concealment only: shots and the measured lines pass through); the gap is the
      // zone's way in from the avenue
      ...row(5, 3.05, (o) => T('concrete-panel-fence', 325.9 + o, 20.6, 0)),
      ...row(3, 3.05, (o) => T('concrete-panel-fence', 339.6, 24.1 + o, 90)),
      ...row(4, 3.05, (o) => T('concrete-panel-fence', 339.6, 36.3 + o, 90)),
      // a hedge on the west edge: concealment for the walk in past the store
      ...row(9, 2.34, (o) => T('hedge-run', 279.6, 47.6 + o, 90)),
      // the repair yard behind its wall: what was waiting for the bay
      ...row(4, 3.05, (o) => T('concrete-panel-fence', 328.6 + o, 48.2, 0)),
      T('car-on-stands', 330, 53.4, 0, 'on stands'),
      T('van-stripped', 334.6, 55.6, 0, 'stripped'),
      T('dumpster', 327.9, 64.4, 90),
      T('tire-stack', 331.8, 50),
      T('tire-stack', 332.5, 50.1),
      T('tire-stack', 337.4, 64.6),
      // the store's side: two cars at the wall, the ice
      T('car', 296.8, 53.6, 0, 'car'),
      T('car-wagon', 296.8, 59.6, 0, 'car'),
      T('ice-machine', 299.3, 52, -90),
    ],
  },
};

const FILL = { room: '#e3d6b4', hall: '#f4f2ec', sealed: '#8d939a', hot: '#eec9a0' };
const DOOR = { door: '#e8842c', outside: '#c0392b', locked: '#8e44ad' };

if (import.meta.filename === process.argv[1]) {
  const shop = SHOPS[process.argv[2]];
  if (!shop) throw new Error(`calder-shop-plans: which shop? ${Object.keys(SHOPS).join(', ')}`);
  await sheet(shop, resolve(process.argv[3] ?? `node_modules/.cache/calder-${process.argv[2]}-plan.png`));
}

/** Draws a plan in this file's shape (a shop's, or another building's: calder-bank-plan.mjs) as its review sheet. */
export async function sheet(shop, out) {
  mkdirSync(dirname(out), { recursive: true });
  const { foot } = shop;
  const floors = shop.floors ?? [shop];
  const view = shop.lot ?? foot;
  const M = 50, K = shop.scale ?? 30, head = floors.length > 1 ? 130 : 100, V = [view[0] - 2, view[1] - 2, view[2] + 2, view[3] + 2];
  const gap = (V[2] - V[0]) * K + 40;
  const area = Math.round(floors.flatMap((f) => f.rooms).filter((r) => r.kind !== 'sealed').reduce((n, { rect: [a, c, d, e] }) => n + (d - a) * (e - c), 0));
  const ground = (shop.grounds ?? []).filter((t) => t.tall).map((t) => t.rect);
  const sights = floors.map((f) => sight(view, [...ground, ...walls(f, foot), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))]));
  const lines = sights.reduce((a, b) => (b.long[0] > a.long[0] ? b : a));
  let s = '';
  floors.forEach((shopFloor, fi) => {
    const { px, py, R, Tx } = pen(V, K, M + fi * gap, head);
    const list = rooms(shopFloor);
    if (floors.length > 1) s += `<text x="${M + fi * gap}" y="${head - 12}" font-size="17" font-weight="700">${shopFloor.name}</text>`;
    if (shop.lot) {
      s += R(shop.lot, 'fill="#ecebe6" stroke="#999" stroke-width="1"');
      if (shop.extract) s += R(shop.extract, 'fill="#cfe9d2" stroke="#3a8f4c" stroke-width="2"') + Tx((shop.extract[0] + shop.extract[2]) / 2, shop.extract[1] + 1.6, 'Extract', 13, 'font-weight="700" fill="#2c6e3a"');
      if (shop.canopy) s += R(shop.canopy, 'fill="none" stroke="#2f6a4a" stroke-width="2" stroke-dasharray="6 4"') + Tx((shop.canopy[0] + shop.canopy[2]) / 2, shop.canopy[1] + 1.6, 'Canopy', 13, 'font-weight="700" fill="#2f6a4a"');
      for (const t of shop.grounds) {
        s += R(t.rect, `fill="${t.prefab === 'hedge-run' ? '#5f8a55' : t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555" stroke-width="1"`);
        const [a, c, d, e] = t.rect;
        if (t.name) s += Tx((a + d) / 2, c - 0.5, t.name, 9, 'fill="#222"');
      }
    }
    for (const r of list) s += R(r.rect, `fill="${r.hot ? FILL.hot : (FILL[r.kind] ?? FILL.hall)}"`);
    for (const r of list) for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555" stroke-width="1"`);
    for (const r of walls(shopFloor, foot)) s += R(r, 'fill="#2b2d31"');
    const bar = (d, t) => (d.axis === 'x' ? [d.x - d.w / 2, d.z - t, d.x + d.w / 2, d.z + t] : [d.x - t, d.z - d.w / 2, d.x + t, d.z + d.w / 2]);
    for (const w of shopFloor.windows) s += R(bar(w, 0.12), 'fill="#3d8fd1"');
    for (const d of shopFloor.doors) if (d.style !== 'open') s += R(bar(d, 0.2), `fill="${DOOR[d.style]}"`);
    for (const r of list)
      for (const t of r.things) {
        const [a, c, d, e] = t.rect;
        const turned = e - c > d - a;
        if (!t.name || Math.max(d - a, e - c) < 1.15) continue;
        s += Tx((a + d) / 2 - (turned ? 0.1 : 0), (c + e) / 2 + (turned ? 0 : 0.12), t.name, 9, `fill="${t.tall ? '#fff' : '#222'}"`, turned);
      }
    for (const r of list) {
      if (!r.name) continue;
      const [x, z] = r.label ?? [(r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2];
      s += Tx(x, z, r.name, 14, `font-weight="700" ${r.kind === 'sealed' ? 'fill="#fff"' : ''}`);
      if (r.m && r.kind !== 'stairwell') s += `<text x="${px(x)}" y="${py(z) + 14}" font-size="10.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%, ${r.things.length} pieces</text>`;
      if (r.loot) s += `<text x="${px(x)}" y="${py(z) + 27}" font-size="10" text-anchor="middle" fill="#8a5a2b">${r.loot}</text>`;
    }
  });
  const [w, h] = [(V[2] - V[0]) * K, (V[3] - V[1]) * K];
  const width = Math.max(2 * M + w + (floors.length - 1) * gap, 1300), height = head + h + 30;
  const inside = floors.flatMap((f) => f.doors).filter((d) => d.style === 'door' || d.style === 'locked').length;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">${shop.title ?? `Calder ${shop.name.toLowerCase()}, re-planned inside its shell`}: ${area} m² to walk, from ${shop.was} today. For review: nothing is rebuilt yet.</text>
<text x="${M}" y="56" font-size="13" fill="#444">North up, true to scale. Dark gray blocks a standing eye, light gray is waist high or lower. Red way in from outside, orange inside door (${inside}), blue window. Gray floor is closed off.</text>
<text x="${M}" y="74" font-size="13" fill="#444">Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). Sightlines on the plan: median ${lines.median.toFixed(0)} m, ${lines.over}% over 25 m, longest ${lines.long[0].toFixed(0)} m.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${s}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('calder-shop-plans');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(`${area} m² to walk; lines median ${lines.median.toFixed(0)} m, ${lines.over}% over 25 m, longest ${lines.long[0].toFixed(0)} m`, lines.long.slice(1));
  const hit = (p, q) => p[0] < q[2] - 0.01 && q[0] < p[2] - 0.01 && p[1] < q[3] - 0.01 && q[1] < p[3] - 0.01;
  for (const shopFloor of floors) {
  const list = rooms(shopFloor);
  shopFloor.rooms.forEach((r, i) => shopFloor.rooms.slice(i + 1).forEach((q) => !(r.kind === 'sealed' && q.kind === 'sealed') && hit(r.rect, q.rect) && console.log(`rooms overlap (${shopFloor.name ?? shop.name}): ${r.name || r.kind} ${r.rect} / ${q.name || q.kind} ${q.rect}`)));
  for (const r of shopFloor.rooms) {
    r.things.forEach((p, i) => r.things.slice(i + 1).forEach((q) => hit(p.rect, q.rect) && console.log(`overlap (${r.name}): ${p.prefab} ${p.rect} / ${q.prefab} ${q.rect}`)));
    for (const t of r.things) {
      if (t.rect[0] < r.rect[0] + 0.1 || t.rect[1] < r.rect[1] + 0.1 || t.rect[2] > r.rect[2] - 0.1 || t.rect[3] > r.rect[3] - 0.1) console.log(`in a wall (${r.name}): ${t.prefab} ${t.rect}`);
      for (const d of shopFloor.doors) {
        const gap = d.axis === 'x' ? [d.x - d.w / 2, d.z - 1, d.x + d.w / 2, d.z + 1] : [d.x - 1, d.z - d.w / 2, d.x + 1, d.z + d.w / 2];
        if (hit(t.rect, gap)) console.log(`in a doorway (${r.name}): ${t.prefab} ${t.rect}`);
      }
    }
  }
  for (const r of list) if (r.m) console.log(`${r.name}: ${Math.round(r.m.area)} m², narrowest ${r.m.narrowest}, walk ${r.m.walkable}%, ${r.doors.length} ways in, ${r.things.length} pieces`);
  const breaks = list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`);
  console.log(`${shopFloor.name ?? shop.name}: ` + (breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks'));
  }
}
