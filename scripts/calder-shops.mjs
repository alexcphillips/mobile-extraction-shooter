// Calder's minor places (CA-6), built for scripts/gen-calder.mjs: the pharmacy, liquor
// store, gas station, restaurant, laundromat, pawn shop, phone repair and corner grocery
// (docs/features/maps/calder.md → Minor places). Each is the street floor of a tall
// building (scripts/calder-blocks.mjs, the gas station aside): a few small rooms laid out
// here as data, the rest of its footprint sealed. The grocery has a storeroom and a flat upstairs.
//
// Map meters. The floors stand on the block slab.
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';
import { tower } from './calder-blocks.mjs';

const GLASS = '#9fd0d8';
const CEILING = 3.8;
const ROOF = 0.35;
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];

/**
 * Each shop. `rooms` fill one rectangle. `open`: [axis, line, along, width, kind] through a
 * wall (kind: way | wide | roller | door | win | bars). `furn`: [prefab, x, z, yaw?]. `sign`:
 * [text, face side, along, cell]. `walls`, `sign` colors are its own.
 */
const SHOPS = {
  pharmacy: {
    look: {
      goods: ['#8fb8c9', '#6aa58a', '#e6e9e6'],
      wall: '#dfe3dd',
      trim: '#4f7f6a',
      inside: '#e2e5e0',
      floor: '#c9d0cb',
      sign: '#f0f2ea',
    },
    rooms: [
      [56, 98, 70, 121],
      [48, 98, 56, 110],
      [48, 110, 56, 120],
      [48, 120, 56, 130],
      [56, 121, 70, 130],
    ],
    open: [
      ['z', 70, 112, 2.4, 'way'],
      ['x', 98, 62, 1.8, 'way'],
      ['x', 130, 64, 2.4, 'wide'],
      ['z', 56, 105.4, 1.6, 'way'],
      ['z', 56, 115, 1.4, 'door'],
      ['z', 56, 127, 1.6, 'way'],
      ['x', 121, 63, 1.8, 'way'],
      ['x', 110, 53.6, 1.4, 'door'],
      ['x', 120, 52, 1.4, 'door'],
      ['z', 70, 103, 4, 'win'],
      ['z', 70, 117.4, 4, 'win'],
    ],
    sign: ['PHARMACY', 'e', 110.6, 0.3],
    awning: ['e', 100.6, 120],
    furn: [
      ['retail-gondola-tall', 65.4, 102.4, 90],
      ['retail-gondola-tall', 61.6, 104, 90],
      ['retail-gondola-tall', 65.4, 108, 90],
      ['retail-gondola-tall', 62.6, 112.4],
      ['retail-gondola', 66, 115.6, 0],
      ['retail-gondola-tall', 61.2, 117.6, 90],
      ['retail-wall-shelf', 67, 120.6, 180],
      ['till-counter', 58.6, 100.8, 90],
      ['couch', 57, 112, 90],
      ['potted-plant', 69, 99],
      // the dispensary's shelves, floor to ceiling
      ['metal-shelving', 49.4, 101.4],
      ['metal-shelving', 50.6, 101.4],
      ['metal-shelving', 51.8, 101.4],
      ['metal-shelving', 50.2, 104.6],
      ['metal-shelving', 51.4, 104.6],
      ['metal-shelving', 48.5, 107.6, 90],
      ['metal-desk', 54.6, 99, 180],
      // consulting
      ['exam-bed', 49, 113.4, 0],
      ['metal-desk', 51.4, 117.4, 180],
      ['frosted-screen', 52.2, 114, 90],
      // stock, receiving
      ['stock-cartons', 49.2, 129.2],
      ['stock-cartons', 49.2, 127.9],
      ['metal-shelving', 54, 122.4],
      ['metal-shelving', 50, 124.8, 0],
      ['metal-shelving', 51.2, 124.8, 0],
      ['crate-pallet', 67.4, 125.6, 90],
      ['stock-cartons', 60, 124.6, 90],
      ['stock-cartons', 60, 123.4, 90],
      ['steel-sink', 59, 129.55, 180],
    ],
  },
  liquor: {
    look: {
      wall: '#4a3f4d',
      trim: '#2f2933',
      inside: '#b8ab98',
      floor: '#7a6a58',
      sign: '#e05a8a',
    },
    rooms: [
      [206, 50, 220, 66],
      [206, 44, 220, 50],
      [220, 44, 228, 57],
      [220, 57, 228, 66],
    ],
    open: [
      ['z', 206, 58, 2, 'way'],
      ['x', 66, 214, 2, 'way'],
      ['z', 228, 50, 1.8, 'way'],
      ['x', 50, 213, 1.6, 'way'],
      ['z', 220, 47, 1.6, 'way'],
      ['z', 220, 61, 1.4, 'door'],
      ['x', 57, 224, 1.4, 'door'],
      ['z', 206, 53.6, 2.6, 'bars'],
      ['z', 206, 62.6, 2.6, 'bars'],
      ['x', 66, 209.4, 2.6, 'bars'],
      ['x', 66, 218, 2.2, 'bars'],
    ],
    sign: ['LIQUOR', 'w', 55, 0.28],
    furn: [
      ['liquor-shelf', 211.4, 53.8, 90],
      ['liquor-shelf', 211.4, 60.2, 90],
      ['liquor-shelf', 211.4, 62.7, 90],
      ['liquor-shelf', 217.6, 62.4],
      ['bar-counter', 217.7, 57.2, -90],
      ['fridge-v2', 208, 44.8],
      ['fridge-v2', 209, 44.8],
      ['fridge-v2', 210, 44.8],
      ['stock-crate', 217.6, 45.2],
      ['stock-crate', 216.2, 45.2],
      ['crate-pallet', 207, 48.9, 90],
      ['crate-pallet', 226.6, 46.2, 90],
      ['stock-cartons', 222, 53, 90],
      ['stock-cartons', 222, 54.3, 90],
      ['metal-shelving', 227.5, 54.6, 90],
      ['metal-desk', 225.6, 64.6, 180],
      ['couch', 227.2, 60.4, -90],
      ['metal-shelving', 221, 65.5, 180],
      ['back-bar', 219.64, 57.1, -90],
      ['office-chair', 225.4, 63.6],
      ['office-computer', 225.5, 64.6, 180, 0.76],
      // the stock room: kegs and what's still in its crates
      ['liquor-shelf', 224.4, 50.4],
      ['keg-stack', 220.8, 50.6, 90],
      ['keg-stack', 227.3, 52.2, 90],
      ['liquor-crate', 208.8, 49.2, 60],
      ['wine-barrel', 207, 52],
      ['wine-rack', 206.35, 57.6, 90],
      ['wine-barrel', 218.9, 51.4],
      ['wine-rack', 217.4, 50.4, 0],
    ],
  },
  gas: {
    look: {
      goods: ['#c9a227', '#b4443a', '#e6e0d3'],
      wall: '#e4dfd2',
      trim: '#2f6a4a',
      inside: '#d8d8d0',
      floor: '#b9b8b0',
      sign: '#2f6a4a',
    },
    rooms: [
      [300, 50, 315, 66],
      [315, 50, 326, 66],
    ],
    open: [
      ['x', 50, 307, 2.4, 'way'],
      ['z', 300, 56, 1.6, 'way'],
      ['x', 50, 320.5, 4.2, 'roller'],
      ['z', 326, 61, 1.6, 'way'],
      ['z', 315, 61, 1.8, 'way'],
      ['x', 50, 303, 3, 'win'],
      ['x', 50, 311.4, 3.6, 'win'],
    ],
    sign: ['FUEL', 'n', 308, 0.26],
    furn: [
      ['supermarket-shelf', 304.6, 54.6, 90],
      ['retail-gondola', 308, 56.4, 90],
      [],
      ['supermarket-shelf', 307.4, 61.2],
      ['till-counter', 313.2, 53.4, -90],
      ['fridge-v2', 302, 65.2, 180],
      ['fridge-v2', 303, 65.2, 180],
      ['fridge-v2', 304, 65.2, 180],
      ['chest-freezer', 309, 65.4, 180],
      ['vending-machine', 301, 60, 90],
      ['water-cooler', 314.6, 58.6],
      ['car', 320.4, 57.6, 0],
      ['tire-stack', 325, 64.8],
      ['tire-stack', 324.1, 64.9],
      ['workbench', 320, 65.3, 180],
      ['metal-shelving', 315.6, 53.6, 90],
      ['tire-stack', 325.3, 52],
      // the repair bay: an engine on its stand, tires along the wall, drums of oil
      ['engine-stand', 324.6, 56.4, -90],
      ['tire-display-rack', 325.6, 54.2, -90],
      ['steel-barrel', 325.4, 57.8],
      ['steel-barrel', 324.7, 58.1],
      // a pickup left on the forecourt
      ['car-pickup', 332.6, 35.8, 82],
    ],
  },
  restaurant: {
    look: {
      wall: '#7d3f34',
      trim: '#3d2a24',
      inside: '#cdb894',
      floor: '#6b4f3a',
      sign: '#e8c98a',
    },
    rooms: [
      [216, 278, 234, 302],
      [234, 278, 246, 291],
      [234, 291, 246, 302],
    ],
    open: [
      ['z', 216, 294, 2.2, 'way'],
      ['x', 278, 240, 1.8, 'way'],
      ['x', 302, 225, 2, 'way'],
      ['z', 234, 284, 1.8, 'way'],
      ['z', 234, 297, 1.6, 'way'],
      ['x', 291, 242, 1.6, 'way'],
      ['z', 216, 283, 4, 'win'],
      ['z', 216, 289, 4, 'win'],
      ['x', 278, 222, 4, 'win'],
      ['x', 278, 229, 4, 'win'],
    ],
    sign: ['DINER', 'w', 289, 0.34],
    awning: ['w', 280, 300],
    furn: [
      ['booth-seat', 218.2, 283, 90],
      ['booth-seat', 218.2, 289, 90],
      ['booth-seat', 222, 279.8, 90],
      ['booth-seat', 226.4, 279.8, 90],
      ['booth-seat', 219, 299.8, 90],
      ['diner-table', 224.2, 285.4],
      ['diner-table', 224, 296.4, 90],
      ['bar-counter', 230.4, 289, -90],
      ['bar-counter', 230.4, 293.1, -90],
      ['metal-shelving', 233.5, 289.6, 90],
      ['metal-shelving', 233.5, 292, 90],
      ['potted-plant', 217, 279],
      ['kitchen-range', 245.4, 281.4, -90],
      ['kitchen-range', 245.4, 284.1, -90],
      ['kitchen-range', 245.4, 286.8, -90],
      ['prep-table', 240, 283.6, 90],
      ['prep-table', 240, 286.4, 90],
      ['steel-sink', 237, 290.55, 180],
      ['metal-shelving', 236, 278.6],
      ['fridge-v2', 235.4, 301.2, 180],
      ['frozen-pallet', 244.6, 301.2],
      ['frozen-pallet', 244.6, 299.8],
      ['steel-sink', 239.4, 301.55, 180],
      ['metal-shelving', 238, 294],
      ['metal-shelving', 239.2, 294],
      ['crate-pallet', 241, 297, 90],
      // the kitchen's fridges, along the wall from the dining room
      ['fridge-v2', 234.8, 287.2, 90],
      ['fridge-v2', 234.8, 288.2, 90],
      ['fridge-v2', 234.8, 289.2, 90],
    ],
  },
  laundromat: {
    look: {
      wall: '#86a0b0',
      trim: '#4a6070',
      inside: '#d9dedf',
      floor: '#b4bcc0',
      sign: '#f0ece0',
    },
    rooms: [
      [130, 48, 148, 66],
      [130, 34, 140, 48],
      [140, 34, 148, 48],
    ],
    open: [
      ['x', 66, 139, 2.4, 'way'],
      ['x', 34, 144, 1.6, 'way'],
      ['x', 48, 135, 1.8, 'way'],
      ['x', 48, 144, 1.6, 'way'],
      ['z', 140, 42, 1.6, 'way'],
      ['x', 66, 133.6, 4, 'win'],
      ['x', 66, 144.4, 4, 'win'],
    ],
    sign: ['LAUNDRY', 's', 139, 0.28],
    awning: ['s', 131, 147],
    furn: [
      ['washer-row', 130.6, 52, 90],
      ['washer-row', 130.6, 54.3, 90],
      ['washer-row', 130.6, 56.6, 90],
      ['dryer-bank', 136.2, 55, -90],
      ['dryer-bank', 136.2, 57.3, -90],
      ['dryer-bank', 137.1, 56.1, 90],
      ['washer-row', 141.6, 53.4, -90],
      ['washer-row', 142.4, 53.4, 90],
      ['dryer-bank', 147.4, 56, -90],
      ['dryer-bank', 147.4, 58.3, -90],
      ['dryer-bank', 142.2, 59.8],
      ['folding-table', 138.4, 62.4],
      ['folding-table', 132.4, 61.6, 90],
      ['vending-machine', 147.3, 50, -90],
      ['couch', 147.2, 62, -90],
      ['potted-plant', 131, 65],
      ['stock-cartons', 139.2, 47.2, 180],
      ['folding-table', 133.6, 40.6],
      ['oil-tank-horizontal', 134, 36, 0],
      ['metal-shelving', 130.5, 46.6, 90],
      ['metal-shelving', 138.6, 45, 90],
      ['stock-cartons', 147.2, 46.6, 90],
      ['metal-shelving', 147.5, 37.4, 90],
      ['laundry-cart', 135.4, 62.4, 20],
      ['laundry-cart', 131.2, 44, 90],
    ],
  },
  pawn: {
    look: {
      goods: ['#7a5c40', '#5d6166', '#a08a5a'],
      wall: '#6f6040',
      trim: '#3f3828',
      inside: '#b5a88a',
      floor: '#6f604c',
      sign: '#e0b23a',
    },
    rooms: [
      [44, 176, 56, 200],
      [36, 176, 44, 188],
      [36, 188, 44, 200],
    ],
    open: [
      ['z', 56, 188, 2, 'way'],
      ['x', 200, 40, 1.8, 'way'],
      ['z', 44, 182, 1.4, 'way'],
      ['z', 44, 194, 1.4, 'door'],
      ['x', 188, 41.6, 1.4, 'door'],
      ['z', 56, 181.4, 3, 'bars'],
      ['z', 56, 194.6, 3, 'bars'],
    ],
    sign: ['PAWN', 'e', 188, 0.34],
    furn: [
      ['pawn-case', 52.6, 180, 90],
      ['pawn-case', 52.6, 182.5, 90],
      ['pawn-case', 50.4, 185.4],
      ['retail-gondola-tall', 49, 189, 90],
      ['retail-gondola-tall', 52.8, 193.8, 90],
      ['pawn-case', 49.2, 195.8],
      ['metal-shelving', 46, 199.5, 180],
      ['metal-shelving', 47.2, 199.5, 180],
      ['round-rack', 53.4, 198.2],
      [],
      ['couch', 55.2, 177.6, -90],
      ['wardrobe', 45.4, 178.6, 90],
      [],
      ['evidence-shelf', 36.6, 179, 90],
      ['evidence-shelf', 36.6, 180.4, 90],
      ['evidence-shelf', 40, 176.6],
      ['evidence-shelf', 41.2, 176.6],
      ['evidence-shelf', 38.4, 184.4],
      ['evidence-shelf', 39.6, 184.4],
      ['workbench', 36.7, 194, 90],
      ['workbench', 41, 190.4, 0],
      ['metal-shelving', 37, 188.6],
      ['crate', 43, 198.8],
      // the sales counter, and the jewelry behind it
      ['till-counter', 46.3, 188.4, 90],
      ['pawn-case', 44.45, 188.4, 90],
      ['jewelry-case', 44.45, 188.9, 90, 1.05],
    ],
  },
  'phone-repair': {
    look: {
      wall: '#55665a',
      trim: '#33403a',
      inside: '#d3d8d4',
      floor: '#8f9690',
      sign: '#7fd0c0',
    },
    rooms: [
      [282, 174, 292, 194],
      [292, 174, 302, 184],
      [292, 184, 302, 194],
    ],
    open: [
      ['z', 282, 182, 2, 'way'],
      ['x', 194, 297, 1.6, 'way'],
      ['z', 292, 178, 1.6, 'way'],
      ['z', 292, 190, 1.4, 'door'],
      ['x', 184, 297, 1.4, 'door'],
      ['z', 282, 177.4, 3.6, 'win'],
      ['z', 282, 188, 4.4, 'win'],
      ['x', 194, 287, 4, 'win'],
    ],
    sign: ['FIX-IT', 'w', 185, 0.3],
    furn: [
      ['pawn-case', 286.4, 178.6, 90],
      ['hardware-shelf', 286.2, 184.8, 90],
      ['tech-display-table', 287, 189.6, 90],
      ['retail-wall-shelf', 286, 174.4],
      ['till-counter', 290.2, 181.2, -90],
      ['potted-plant', 283, 193],
      ['workbench', 297, 174.7],
      ['workbench', 301.3, 179, -90],
      ['metal-desk', 295.4, 180.4],
      ['office-chair', 295.4, 181.4, 180],
      ['metal-shelving', 293, 183.5, 180],
      ['metal-shelving', 301.5, 187, 90],
      ['metal-shelving', 301.5, 188.3, 90],
      ['metal-shelving', 297.4, 188.4],
      ['metal-shelving', 298.6, 188.4],
      ['stock-cartons', 293.2, 193],
      ['stock-cartons', 293, 186.4, 90],
      // the shop floor: parts on pegboard, a repair bench, spares behind the till
      ['hardware-shelf', 288.8, 185.6, 90],
      ['repair-bench', 289.6, 174.55],
      ['bin-shelving', 291.58, 184.2, -90],
      ['bin-shelving', 291.58, 187.08, -90],
      ['stock-cartons', 301.2, 191.8, 90],
      ['office-computer', 295.3, 180.4, 0, 0.76],
    ],
  },
  grocery: {
    look: {
      goods: ['#a8663a', '#5f7a4a', '#d9c79a'],
      wall: '#8a7a4a',
      trim: '#3f4f3a',
      inside: '#d6cdb8',
      floor: '#a39a86',
      sign: '#f0e8d0',
    },
    rooms: [[170, 40, 188, 62]],
    open: [
      ['z', 188, 56, 2, 'way'],
      ['x', 62, 178, 2, 'way'],
      ['z', 188, 46, 4, 'win'],
      ['z', 188, 51.4, 3, 'win'],
      ['x', 62, 173.4, 3.6, 'win'],
      ['x', 62, 183.4, 4, 'win'],
    ],
    sign: ['GROCERY', 's', 179, 0.28],
    awning: ['s', 171, 187],
    furn: [
      ['supermarket-shelf', 177.4, 47, 90],
      ['supermarket-shelf', 177.4, 51.6, 90],
      ['supermarket-shelf', 181.4, 44.4, 90],
      ['supermarket-shelf', 181.4, 49.4, 90],
      ['supermarket-shelf', 181.4, 53.6, 90],
      ['produce-stand', 173.6, 58.8],
      ['produce-stand', 185.9, 59.6],
      ['fridge-v2', 176, 40.8],
      ['fridge-v2', 177, 40.8],
      ['fridge-v2', 178, 40.8],
      ['chest-freezer', 182, 40.6],
      ['till-counter', 181.2, 58.4, 180],
      ['metal-shelving', 187.5, 42.4, 90],
      ['crate-pallet', 174.6, 53.4, 90],
      ['stock-cartons', 171, 50.2, 90],
      ['metal-shelving', 172.8, 43, 90],
      ['metal-shelving', 172.8, 44.3, 90],
      ['market-bin', 186.4, 48.6],
      ['market-bin', 186.4, 50.2],
    ],
    // Upstairs, off the stair's hall: the shop's storeroom, and the owner's flat over the
    // street (hall, kitchen, living room, then bathroom, bedrooms and office off a corridor)
    flat: {
      rooms: [
        [170, 40, 175, 51],
        [175, 40, 188, 51],
        [170, 51, 174.6, 55.2],
        [174.6, 51, 179, 55.2],
        [170, 55.2, 179, 62],
        [179, 51, 182.6, 55.2],
        [182.6, 51, 188, 55.2],
        [179, 55.2, 188, 57],
        [179, 57, 182, 62],
        [182, 57, 188, 62],
      ],
      tiles: [179, 51, 182.6, 55.2],
      open: [
        ['z', 175, 48.6, 1.8, 'way'],
        ['x', 51, 173, 1.4, 'door'],
        ['x', 55.2, 172.2, 2.2, 'way'],
        ['x', 55.2, 176.8, 1.8, 'way'],
        ['z', 179, 56.1, 1.3, 'way'],
        ['x', 55.2, 180.8, 1.4, 'door'],
        ['x', 55.2, 185.2, 1.4, 'door'],
        ['x', 57, 180.5, 1.4, 'door'],
        ['x', 57, 185, 1.4, 'door'],
        ['z', 188, 43.6, 2, 'win'],
        ['z', 188, 53.2, 1.8, 'win'],
        ['z', 188, 59, 2, 'win'],
        ['x', 62, 174.5, 2.4, 'win'],
        ['x', 62, 180.5, 1.4, 'win'],
        ['x', 62, 184.5, 2, 'win'],
      ],
      furn: [
        // the main bedroom
        ['bed-double', 183.28, 59.6, 90],
        ['wardrobe', 187.52, 60.9, -90],
        ['nightstand', 182.35, 58.3, 90],
        ['nightstand', 182.35, 60.9, 90],
        ['mirror-stand', 186.2, 61.65, 180],
        // the children's
        ['bunk-bed', 183.22, 52.15],
        ['desk', 186.8, 51.52],
        ['wardrobe', 184.9, 51.42],
        ['wooden-chair', 186.7, 52.2, 180],
        // the kitchen
        ['kitchen-run', 176.2, 51.43],
        ['fridge-v2', 178, 51.76],
        // the bathroom
        ['bathtub', 179.55, 52.05],
        ['toilet', 181.1, 51.5],
        ['wash-basin', 182.48, 53.2, -90],
        // the hall and the living room
        ['coat-rack', 170.14, 53.2, 90],
        ['tv-unit', 170.36, 59, 90],
        ['couch', 174.3, 59, -90],
        ['couch', 172.2, 61.4, 180],
        ['coffee-table', 172.2, 59, 90],
        ['floor-lamp', 170.6, 61.5],
        ['table-and-chairs', 176.8, 57.9],
        ['bookcase-tall', 178.65, 59.9, -90],
        ['potted-plant', 176.6, 61.3],
        // the shopkeeper's office
        ['desk', 180.5, 61.45, 180],
        ['office-computer', 180.6, 61.5, 180, 0.76],
        ['office-chair', 180.5, 60.5],
        ['metal-shelving', 179.38, 59, 90],
        // the storeroom: two aisles of shelves, what came in and hasn't been unpacked
        ...[43.4, 44.6, 45.8, 47].flatMap((z) => [
          ['metal-shelving', 178.4, z, 90],
          ['metal-shelving', 181.6, z, 90],
        ]),
        ['metal-shelving', 184.8, 46.6, 90],
        ['metal-shelving', 184.8, 47.8, 90],
        ['crate-pallet', 180.2, 50.2],
        ['sack-pallet', 181.8, 50.2],
        ['crate-pallet', 187.3, 41.2, 90],
        ['stock-cartons', 176, 41, 90],
        ['stock-cartons', 187.3, 49.8, 90],
        ['roll-cage', 178.6, 50.3],
        ['roll-cage', 175.65, 45, 90],
        ['stock-cartons', 170.8, 50.2, 90],
      ],
      rugs: [
        [170.9, 58, 173.4, 60.6, '#7a4038'],
        [171.4, 52, 173.2, 54.4, '#5f6b58'],
        [184.6, 58.4, 186.6, 61, '#5a6a7a'],
        [184, 53, 186.6, 54.6, '#b08a3f'],
      ],
      /** The stair's foot and top (z), climbing north along the grocery's west wall. */
      stair: { x0: 170.1, x1: 172.3, foot: 47.8, top: 42 },
    },
  },
};

const FACE = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

/** A shop's group: `p` its place in the plan, `street` the block slab's top. */
export function shop(p, street) {
  const s = SHOPS[p.id];
  const F = street;
  const id = (t) => `${p.id}-${t}`;
  const look = s.look;
  const nodes = [];
  const U = F + 3.6; // a flat's floor
  const ceil = s.flat ? U - 0.3 : F + CEILING;
  const top = s.flat ? U + 3.2 : ceil;

  const openingAt =
    (y) =>
    ([axis, c, at, w, kind]) => {
      const base = { axis, c, at, w, y };
      if (kind === 'door') return { ...base, h: 2.2, door: { color: look.trim } };
      if (kind === 'win') return { ...base, y: y + 1.05, h: 1.7, glass: GLASS };
      if (kind === 'bars') return { ...base, y: y + 1.05, h: 1.5, glass: GLASS };
      return { ...base, h: kind === 'roller' ? 3.2 : kind === 'wide' ? 2.8 : 2.4 };
    };
  const spaces = [
    ...s.rooms.map((r) => ({ r, yb: F, yt: ceil })),
    ...(s.flat?.rooms ?? []).map((r) => ({ r, yb: U, yt: top })),
  ];
  const walls = roomWalls({
    rooms: spaces,
    openings: [...s.open.map(openingAt(F)), ...(s.flat?.open ?? []).map(openingAt(U))],
    inside: look.inside,
    outside: look.wall,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  nodes.push(...walls);
  // bars over a barred window: they stop a climb, not a shot
  s.open
    .filter((o) => o[4] === 'bars')
    .forEach(([axis, c, at, w], k) => {
      for (let t = at - w / 2 + 0.2, j = 0; t < at + w / 2; t += 0.35, j++)
        nodes.push(
          axis === 'x'
            ? box(t - 0.03, c + 0.02, t + 0.03, c + 0.08, F + 1.05, F + 2.55, '#26292b', {
                id: id(`bar-${k}-${j}`),
              })
            : box(c - 0.08, t - 0.03, c - 0.02, t + 0.03, F + 1.05, F + 2.55, '#26292b', {
                id: id(`bar-${k}-${j}`),
              }),
        );
    });

  // floors, the sealed rest of the footprint, the roof
  const bbox = s.rooms.reduce(
    (b, r) => [
      Math.min(b[0], r[0]),
      Math.min(b[1], r[1]),
      Math.max(b[2], r[2]),
      Math.max(b[3], r[3]),
    ],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
  nodes.push(
    ...union([out(p.r, 0.1)], [out(bbox, 0.1)], F, top, look.wall).map((n, k) => ({
      id: id(`sealed-${k + 1}`),
      ...n,
    })),
    drawn(...out(bbox, 0.1), F, F + 0.04, look.floor, { id: id('floor') }),
    box(...out(p.r, 0.1), top, top + ROOF, look.trim, { id: id('roof') }),
    drawn(...out(bbox, -0.1), top - 0.04, top, '#d5d2c8', { id: id('ceiling') }),
  );
  const onSealed = (n) => n.type === 'wall' || n.collide === false;
  nodes.push(
    ...wallTrims({
      walls: nodes.filter(onSealed),
      spaces,
      ground: F,
      id: id('trim'),
      trim: look.trim,
    })
      // none on a wall the sealed part stands against
      .filter((n) => {
        const [x, , z] = n.pos;
        const [x0, z0, x1, z1] = out(p.r, 0.3);
        const edge = Math.min(x - x0, x1 - x, z - z0, z1 - z) < 0.35;
        return edge || p.id === 'gas';
      }),
  );

  // furniture (no loot: CA-7)
  const furniture = [];
  const put = (list, y, tag) =>
    list.forEach(([name, x, z, yaw, up = 0], k) => {
      if (!name) return; // taken out: its number stays its own, so the loot pass's ids hold
      furniture.push(
        prefab(
          name,
          x,
          z,
          {
            id: id(`${tag}${k + 1}-${name}`),
            ...(yaw ? { yaw } : {}),
            ...(look.goods && /^(retail|supermarket)-/.test(name)
              ? {
                  colors: {
                    'goods-a': look.goods[0],
                    'goods-b': look.goods[1],
                    'goods-c': look.goods[2],
                  },
                }
              : {}),
          },
          y + up,
        ),
      );
    });
  put(s.furn, F, 'f');

  if (s.flat) {
    const { x0, x1, foot, top: head } = s.flat.stair;
    const well = [x0, head, x1, foot];
    nodes.push(
      ...union([out(bbox, 0.1)], [well], ceil, U, look.inside).map((n, k) => ({
        id: id(`slab-${k + 1}`),
        ...n,
      })),
      {
        id: id('stair'),
        type: 'stairs',
        pos: [(x0 + x1) / 2, F, (foot + head) / 2],
        size: [x1 - x0, U - F, foot - head],
        yaw: 180,
        steps: 20,
        color: '#6b5540',
      },
      ...railing(id('rail-e'), [x1 + 0.05, head], [x1 + 0.05, foot], U, look.trim),
      ...railing(id('rail-s'), [x0 + 0.1, foot + 0.05], [x1, foot + 0.05], U, look.trim),
    );
    nodes.push(
      ...union([out(bbox, -0.1)], [out(well, 0.1), s.flat.tiles], U, U + 0.02, '#8a6f52', {
        collide: false,
      }).map((n, k) => ({ id: id(`boards-${k + 1}`), ...n })),
    );
    nodes.push(
      drawn(...s.flat.tiles, U, U + 0.02, '#c3cbcb', { id: id('tiles') }),
      ...s.flat.rugs.map(([a0, b0, a1, b1, color], k) =>
        drawn(a0, b0, a1, b1, U + 0.02, U + 0.04, color, { id: id(`rug-${k + 1}`) }),
      ),
      // the stair boxed in from the shop, and solid behind its top: no pocket under it
      box(x1, bbox[1] + 0.1, x1 + 0.2, foot, F, ceil, look.inside, { id: id('stair-wall') }),
      box(bbox[0] + 0.1, bbox[1] + 0.1, x1, head, F, ceil, look.inside, { id: id('stair-fill') }),
    );
    put(s.flat.furn, U, 'u');
  }

  // the street front: its sign on a fascia, an awning
  const [x0, z0, x1, z1] = out(p.r, 0.1);
  const line = { n: z0, s: z1, w: x0, e: x1 };
  const band = (side, a, b, d0, d1, y0, y1, color, name, solid) => {
    const c = line[side];
    const dir = side === 'n' || side === 'w' ? -1 : 1;
    const [p0, p1] = dir > 0 ? [c + d0, c + d1] : [c - d1, c - d0];
    const make = solid ? box : drawn;
    nodes.push(
      side === 'n' || side === 's'
        ? make(a, p0, b, p1, y0, y1, color, { id: id(name) })
        : make(p0, a, p1, b, y0, y1, color, { id: id(name) }),
    );
  };
  const [text, side, along, cell] = s.sign;
  const y = F + 2.95;
  const half = text.length * cell * 2.4;
  band(
    side,
    along - half,
    along + half,
    0,
    0.12,
    y - 0.12,
    y + cell * 5 + 0.12,
    look.trim,
    'fascia',
  );
  const c = line[side];
  const dir = FACE[side];
  nodes.push(
    ...paint(text, {
      at:
        side === 'n' || side === 's'
          ? [along, y, c + dir[1] * 0.12]
          : [c + dir[0] * 0.12, y, along],
      out: dir,
      cell,
      color: look.sign,
    }).map((n, k) => ({ id: id(`sign-${k + 1}`), ...n })),
  );
  if (s.awning) {
    const [a, from, to] = s.awning;
    band(a, from, to, 0.12, 1.5, F + 2.82, F + 2.9, look.sign, 'awning', true);
  }
  if (p.canopy) nodes.push(...canopy(p, F, id));
  else nodes.push(...(tower(p, top + ROOF) ?? []));

  return group(p.id, [group(`${p.id}-building`, nodes), group(`${p.id}-furniture`, furniture)]);
}

/** The gas station's canopy: posts, a trimmed roof, pumps on two islands, the price sign. */
function canopy(p, F, id) {
  const [x0, z0, x1, z1] = p.canopy;
  const nodes = [];
  for (const [x, z] of [
    [x0 + 2, z0 + 2],
    [x1 - 2, z0 + 2],
    [x0 + 2, z1 - 2],
    [x1 - 2, z1 - 2],
  ])
    nodes.push(
      box(x - 0.25, z - 0.25, x + 0.25, z + 0.25, F, 5.2, '#c8c4bb', {
        id: id(`post-${Math.round(x)}-${Math.round(z)}`),
      }),
    );
  nodes.push(
    box(x0, z0, x1, z1, 5.2, 6.1, '#ece8dc', { id: id('canopy') }),
    drawn(x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04, 5.45, 5.8, '#2f6a4a', {
      id: id('canopy-band'),
    }),
    prefab('price-pylon', x0 - 2, z1 - 2, { id: id('price-sign'), yaw: 90 }, F),
  );
  for (const [i, x] of [x0 + 10, x1 - 10].entries()) {
    nodes.push(
      box(x - 0.8, z0 + 5, x + 0.8, z1 - 5, F, F + 0.15, '#9a968c', { id: id(`island-${i}`) }),
    );
    for (const [tag, dz] of [
      ['a', -3],
      ['b', 3],
    ])
      nodes.push(
        prefab(
          'fuel-pump',
          x,
          (z0 + z1) / 2 + dz,
          { id: id(`pump-${i}-${tag}`), yaw: 90 },
          F + 0.15,
        ),
      );
  }
  // cars left at the pumps
  nodes.push(
    prefab('car', x0 + 13, (z0 + z1) / 2 - 2, { id: id('car-1'), yaw: 6 }, F),
    prefab('box-van', x1 - 13.4, (z0 + z1) / 2 + 1.4, { id: id('car-2'), yaw: 176 }, F),
  );
  return nodes;
}
