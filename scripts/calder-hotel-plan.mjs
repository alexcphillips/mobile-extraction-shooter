// Calder's hotel re-planned inside its shell (docs/features/maps/calder.md → Hotel), in the
// shop plans' shape and drawn by their sheet for the user's review before anything is
// rebuilt. The tower bar, both wings, the court, the lobby's open stair, the dock's fallen
// floor and all six ways in stay where scripts/calder-hotel.mjs built them. Map meters.
// - Ground: the ballroom is laid out as the registration hall it is (queue, a line of desks,
//   files behind, the aid at the stage end); the kitchen loses its west third; the bag room
//   runs the east wall's depth, so the alley door comes in through it.
// - Upstairs: the command room has no windows; the signals room is radios and bunks, without
//   the server rack that matched the locked room's.
//
//   node scripts/calder-hotel-plan.mjs [out.png]   (default node_modules/.cache/calder-hotel-plan.png)
import { resolve } from 'node:path';
import { D, P, placer, row, space, W } from './calder-office-plan.mjs';
import { sheet } from './calder-shop-plans.mjs';

export const FOOT = [160, 84, 212, 122];
export const COURT = [176, 100, 196, 122];
/** The lobby's open stair (its foot at the south end) and the hole the dock's floor fell through. */
export const WELL = [184.7, 89.3, 187.3, 97];
export const FALLEN = [208.45, 84.1, 211.9, 91.56];

const T = placer({
  'reception-desk': [4.1, 1.1], 'luggage-cart': [1.25, 0.65], couch: [1.5, 0.81], 'lounge-table': [1, 0.95], 'potted-plant': [0.95, 0.97], 'folding-table-set': [1.83, 2.14],
  'velvet-rope': [2.36, 0.36], 'registration-screen': [2.52, 0.7, true], 'metal-shelving': [1.2, 0.5, true], 'crate-pallet': [1.2, 1, true], 'wood-pallet-boxes': [1.21, 1.01],
  'grand-piano': [1.5, 2.73], 'mall-bench': [2.3, 0.57], 'kitchen-range': [2.5, 0.87, true], 'steel-sink': [1.9, 0.62], 'prep-table': [2.2, 0.8], 'fridge-v2': [0.86, 0.83, true],
  'coffee-table': [1.1, 0.59], 'bar-counter': [4.08, 1.44], 'cafe-table': [0.9, 1.85], 'pool-table': [2.7, 1.5], 'banquet-sideboard': [3.34, 0.71], 'ops-table': [3.1, 1.7],
  'server-rack': [0.67, 0.79, true], 'metal-desk': [1.5, 0.75], 'back-bar': [4.04, 0.47, true], 'bar-stool': [0.42, 0.4], 'fine-dining-table': [2.13, 1.06], 'sandbag-wall': [3.08, 0.6],
  'ammo-can-stack': [1.2, 1], 'floor-lamp': [0.48, 0.48], 'bunk-bed': [0.99, 2, true], 'field-radio-desk': [1.8, 0.96], 'radio-rack': [0.95, 0.53, true],
});
const column = (x, z, half = 0.35) => P('', x - half, z - half, 2 * half, 2 * half, true);
const SOLID = { things: [] };
const table = (x, z, yaw = 0) => T('folding-table-set', x, z, yaw, 'desk');

export const HOTEL = {
  name: 'Hotel',
  foot: FOOT,
  was: 2869, // with the entry court, which the sheet counts as floor to walk
  scale: 17,
  floors: [
    {
      name: 'Ground',
      doors: [
        D(186, 100, 4, 'x', 'outside'), // the lobby, under the marquee
        D(176, 112, 2.2, 'z', 'outside'), // the ballroom's court door
        D(168, 122, 2.4, 'x', 'outside'), // the ballroom's plaza door
        D(196, 118, 2.2, 'z', 'outside'), // the bar
        D(212, 110.6, 2.2, 'z', 'outside'), // the alley door, into the bag room
        D(201, 84, 4.2, 'x', 'outside'), // the service dock
        D(186, 122, 19.6, 'x', 'open'), // the court, open to the plaza
        D(176, 97.1, 1.8, 'z', 'open'), // the gallery's two ends, off one line
        D(196, 98.9, 1.8, 'z', 'open'),
        D(170, 96, 1.4, 'x'), // kitchen to the gallery
        D(176, 88.5, 1.4, 'z'), // kitchen to the lobby
        D(163.5, 100, 2, 'x', 'open'), // gallery to the ballroom
        D(172.5, 100, 2, 'x', 'open'),
        D(204, 96, 1.4, 'x'), // dock to the gallery
        D(200, 100, 3.4, 'x', 'open'), // gallery to the waiting hall
        D(206, 106, 1.4, 'z'), // the bag room
        D(202.6, 113, 2.2, 'x', 'open'), // waiting hall to the bar
      ],
      windows: [
        W(172, 84, 1.8, 'x'), W(179.5, 100, 3, 'x'), W(192.5, 100, 3, 'x'), W(181, 84, 2.4, 'x'), W(191, 84, 2.4, 'x'), W(200.5, 122, 2.6, 'x'), W(207.5, 122, 2.6, 'x'),
        W(212, 118, 1.8, 'z'), W(160, 98, 1.8, 'z'), W(160, 106.2, 2.2, 'z'), W(160, 111.2, 2.2, 'z'), W(160, 116.2, 2.2, 'z'), W(164, 122, 2, 'x'), W(172, 122, 2, 'x'),
        W(176, 105.5, 2, 'z'), W(176, 118, 2, 'z'),
      ],
      rooms: [
        space('Entry court', 'hall', COURT, { key: 'court', things: [] }),
        space('Lobby', 'room', [176, 84, 196, 100], {
          key: 'lobby',
          why: 'reception on the west, the open stair in the middle, seats and the army\'s check-in table east',
          loot: 'a case, the carts; the desk\'s key chance',
          label: [181, 98],
          things: [
            P('stair up', WELL[0], WELL[1], WELL[2] - WELL[0], WELL[3] - WELL[1], true),
            column(181.4, 91.6), column(190.6, 91.6), column(181.4, 95.4), column(190.6, 95.4),
            T('reception-desk', 178.4, 92.6, 90, 'reception'),
            T('velvet-rope', 180.2, 93.6, 90),
            T('velvet-rope', 180.2, 91, 90),
            T('luggage-cart', 182.2, 86.2, 0),
            T('luggage-cart', 194.6, 95.2, 90),
            T('couch', 195.3, 88, -90),
            T('couch', 192, 85, 0),
            T('lounge-table', 192.4, 88),
            T('potted-plant', 195, 85),
            T('potted-plant', 177.2, 85.2),
            table(193, 91.4, 180),
            T('couch', 189, 85, 0),
          ],
        }),
        space('Kitchen', 'room', [166, 84, 176, 96], {
          key: 'kitchen',
          why: 'the banquet kitchen: ranges on the street wall, prep tables down the middle, dry goods by the gallery door',
          loot: 'food: the fridge, the shelves',
          things: [
            T('kitchen-range', 167.6, 84.6, 0, 'range'),
            T('kitchen-range', 170.2, 84.6, 0, 'range'),
            T('fridge-v2', 175.35, 85.6, -90),
            T('steel-sink', 166.45, 90, 90),
            T('prep-table', 169.6, 88.4, 0),
            T('prep-table', 172.6, 88.4, 0),
            T('prep-table', 169.6, 91.2, 0),
            T('metal-shelving', 172.4, 91.4, 0),
            T('metal-shelving', 173.6, 91.4, 0),
            T('metal-shelving', 175.55, 93.4, 90),
            T('metal-shelving', 166.45, 94, 90),
          ],
        }),
        space('Closed off', 'sealed', [160, 84, 166, 96], { label: [163, 90], things: [] }),
        space('Service dock', 'room', [196, 84, 212, 96], {
          key: 'dock',
          why: 'freight in off North Street; the floor above fell in and is the second way up',
          loot: 'freight on the pallets',
          label: [202.6, 94],
          things: [
            P('fallen floor: up', FALLEN[0], FALLEN[1], FALLEN[2] - FALLEN[0], FALLEN[3] - FALLEN[1]),
            T('crate-pallet', 198, 90.2, 90),
            T('crate-pallet', 198, 91.8, 90),
            T('wood-pallet-boxes', 203.6, 91),
            T('metal-shelving', 196.45, 87, 90),
            T('luggage-cart', 206.8, 88, 90),
            T('crate-pallet', 206.6, 92.2, 0),
            T('wood-pallet-boxes', 200.2, 94.6),
          ],
        }),
        space('Gallery', 'hall', [160, 96, 176, 100], { key: 'gallery-w', things: [T('banquet-sideboard', 160.65, 98, 90)] }),
        space('Gallery', 'hall', [196, 96, 212, 100], { key: 'gallery-e', things: [] }),
        space('Ballroom: registration', 'room', [160, 100, 176, 122], {
          key: 'ballroom',
          why: 'two storeys under the balcony: the queue from the gallery, a line of desks, files behind, aid stacked at the stage end',
          loot: 'evacuees\' bags and papers on the desks and shelves',
          label: [168, 112.6],
          things: [
            column(164, 103.4, 0.2), column(172, 103.4, 0.2),
            column(162.6, 110.4), column(173.4, 112.6), column(168.6, 117.6),
            // the queue: roped lanes from the gallery to the desks
            T('velvet-rope', 165.8, 105.2, 90),
            T('velvet-rope', 170.2, 105.2, 90),
            T('velvet-rope', 168, 103, 0),
            // the line of desks across the hall, a screen behind each end
            table(163.4, 108.2, 180), table(167.6, 108.2, 180), table(171.6, 108.2, 180),
            T('registration-screen', 165.6, 110.6, 0, 'screen'),
            T('registration-screen', 170.4, 110.6, 0, 'screen'),
            // files behind the desks, on the west wall and in a row
            ...row(4, 1.3, (o) => T('metal-shelving', 160.45, 112.4 + o, 90)),
            T('metal-shelving', 165.2, 113.4, 0), T('metal-shelving', 166.4, 113.4, 0),
            table(170.6, 115.4, 0),
            // the stage end: aid on pallets, the piano pushed into the corner
            T('crate-pallet', 162, 119, 0), T('crate-pallet', 163.4, 119, 0), T('crate-pallet', 162, 120.6, 0),
            T('wood-pallet-boxes', 165.2, 120.4), T('wood-pallet-boxes', 171.6, 119.4),
            T('grand-piano', 174.4, 119.8, 0, 'piano'),
            T('mall-bench', 175.5, 115, 90),
          ],
        }),
        space('Waiting hall', 'room', [196, 100, 206, 113], {
          key: 'waiting',
          why: 'where guests sat for the buses: two rings of seats',
          loot: 'cases left by the seats',
          things: [
            ...[105, 109.8].flatMap((z) => [T('couch', 198, z, 90), T('couch', 201.4, z, -90), T('coffee-table', 199.7, z, 90)]),
            T('potted-plant', 197, 112.2),
            T('luggage-cart', 204.2, 102.6, 0),
            T('velvet-rope', 204.6, 109.4, 90),
          ],
        }),
        space('Bag room', 'room', [206, 100, 212, 113], {
          key: 'bags',
          why: 'left luggage on shelves and carts; the alley door comes in through it',
          loot: 'cases, the shelves',
          things: [
            T('metal-shelving', 208, 100.55, 0), T('metal-shelving', 209.4, 100.55, 0),
            T('metal-shelving', 211.45, 103.4, 90), T('metal-shelving', 211.45, 104.7, 90),
            T('luggage-cart', 208.4, 104.4, 0),
            T('luggage-cart', 207, 109.6, 90),
            T('metal-shelving', 208.6, 112.45, 180), T('metal-shelving', 209.8, 112.45, 180),
          ],
        }),
        space('Bar', 'room', [196, 113, 212, 122], {
          key: 'bar',
          why: 'the hotel bar on the court: the counter and bottles east, tables and the pool table west',
          loot: 'bottles',
          things: [
            T('bar-counter', 209.6, 119.79, -90, 'bar'),
            ...[114.4, 116, 119.9, 121.2].map((z) => T('metal-shelving', 211.55, z, 90)),
            T('cafe-table', 200, 115.4), T('cafe-table', 199.2, 120), T('cafe-table', 203.6, 120.4, 90),
            T('pool-table', 205.4, 116.6, 90, 'pool'),
            T('couch', 207.6, 113.9, 0),
            T('potted-plant', 197, 121.2),
          ],
        }),
      ],
    },
    {
      name: 'Upstairs',
      doors: [
        D(173, 93.5, 1.4, 'z', 'locked'), // the command room: the key
        D(168, 100, 4, 'x', 'open'), // the gallery onto the balcony
        D(176, 98, 1.8, 'z', 'open'), // the gallery's ends, centered (the user's call)
        D(196, 98, 1.8, 'z', 'open'),
        D(182, 96, 9, 'x', 'open'), // the stair hall, open to the gallery
        D(194.2, 96, 2, 'x', 'open'), // signals
        D(207.5, 96, 1.6, 'x', 'open'), // the landing
        D(205, 93.5, 1.4, 'z', 'open'), // signals to the landing
      ],
      windows: [
        W(179, 100, 2, 'x'), W(183, 100, 2, 'x'), W(189, 100, 2, 'x'), W(193, 100, 2, 'x'),
        W(177, 84, 1.8, 'x'), W(186, 84, 1.8, 'x'), W(195, 84, 1.8, 'x'), W(201, 84, 1.8, 'x'), W(160, 98, 1.8, 'z'), W(212, 98, 1.8, 'z'),
      ],
      rooms: [
        space('Command room', 'room', [160, 84, 173, 96], {
          key: 'command',
          why: 'the key room, with no window: the ops table, the servers, the safe and the files',
          loot: 'the draw: the safe, a server, intel, arms, behind the key',
          hot: true,
          things: [
            T('ops-table', 167.5, 92.5, 90, 'ops'),
            T('server-rack', 165, 84.6, 0), T('server-rack', 167, 84.6, 0),
            table(163, 93.6, 0),
            T('metal-desk', 172, 86, -90),
            P('table', 160.2, 88.8, 0.76, 1.8), P('screen', 163.8, 88, 0.3, 2, true),
          ],
        }),
        space('Stair hall: the bar', 'room', [173, 84, 192, 96], {
          key: 'hall',
          why: 'the hotel\'s upstairs bar, turned army post: sandbags over the stair\'s head',
          loot: 'bottles, a bag, the post\'s arms crate',
          label: [178, 94.6],
          things: [
            P('stair down', WELL[0] - 0.2, WELL[1], WELL[2] - WELL[0] + 0.4, 5.6),
            T('back-bar', 181, 84.45, 0), T('bar-counter', 181, 86.9, 0, 'bar'),
            ...[179.6, 180.9, 182.3].map((x) => T('bar-stool', x, 88, 0)),
            T('fine-dining-table', 175.2, 86.2, 90), T('fine-dining-table', 179.4, 91.2, 0),
            T('sandbag-wall', 186, 86.4, 0), T('sandbag-wall', 183.4, 92.4, 90),
            T('ammo-can-stack', 189.2, 85, 0), T('wood-pallet-boxes', 190.6, 87.6, 0),
            T('floor-lamp', 174, 84.8, 0),
            table(176.2, 91.4, 90), table(190.4, 91.2, 90),
            T('potted-plant', 191.2, 84.8, 0),
          ],
        }),
        space('Signals', 'room', [192, 84, 205, 96], {
          key: 'signals',
          why: 'the post\'s radios on the street wall, the duty bunks down the east side',
          loot: 'soldiers\' footlockers, the table',
          things: [
            T('field-radio-desk', 194, 84.7, 0, 'radio'), T('field-radio-desk', 197.6, 84.7, 0, 'radio'),
            T('radio-rack', 192.4, 87.4, 90), T('radio-rack', 192.4, 88.5, 90),
            T('registration-screen', 196.6, 91.6, 90, 'board'),
            table(199.6, 91, 180),
            ...row(3, 2.6, (o) => T('bunk-bed', 204.3, 86.4 + o, 0, o ? '' : 'bunks')),
          ],
        }),
        space('Landing', 'hall', [205, 84, 212, 96], {
          key: 'landing',
          label: [208.5, 94],
          things: [P('fallen floor: down', FALLEN[0], FALLEN[1], FALLEN[2] - FALLEN[0], FALLEN[3] - FALLEN[1]), T('metal-shelving', 205.55, 88, 90), T('metal-shelving', 205.55, 89.4, 90)],
        }),
        space('Gallery', 'room', [160, 96, 176, 100], { key: 'up-gallery-w', things: [T('wood-pallet-boxes', 162.2, 98.2)] }),
        space('Balcony', 'hall', [160, 100, 176, 103.8], { key: 'balcony', things: [163.2, 168, 172.8].map((x) => T('fine-dining-table', x, 102.2, 0)) }),
        space('Gallery', 'room', [176, 96, 196, 100], { key: 'up-gallery-m', things: [T('couch', 186, 99.3, 180), T('potted-plant', 181, 99.1)] }),
        space('Gallery', 'room', [196, 96, 212, 100], { key: 'up-gallery-e', things: [T('luggage-cart', 208, 99.2, 0)] }),
        // (the galleries are rooms here so the sheet draws the walls between them)
        // the ballroom's upper half, the court, and the east wing's roof
        space('', 'sealed', [160, 103.8, 176, 122], SOLID),
        space('', 'sealed', [176, 100, 212, 122], SOLID),
      ],
    },
  ],
};

if (import.meta.filename === process.argv[1])
  await sheet(HOTEL, resolve(process.argv[2] ?? 'node_modules/.cache/calder-hotel-plan.png'));
