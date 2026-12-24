// The Port's Ferry Terminal (the image's Harbor Offices; roadmap PT-6), used by gen-port.mjs:
// the passenger terminal under the image's glass roof, the port's management over it, and
// the annex behind. Built in meters in its own frame (x east, z south, origin at the wing's
// north-west corner), at the Dorms' storey heights (scripts/port-barracks.mjs), and moved
// whole onto the map.
//
// Laid out as a terminal works (the user's call: rooms that make sense, with hallways, and
// no filler; passengers and operations, the Customs Office keeps enforcement):
// - Departures: from the avenue into the landside hall (the ticket office's windows,
//   check-in), down the gate passage past the first-class lounge and duty-free, into the
//   departures hall under the glass roof, and out its boarding doors onto the quay.
// - Arrivals (the wing, one storey): off the quay into baggage handling, through the belt
//   hatch or the door into baggage reclaim (a tall hall of carousels), up the arrivals
//   corridor past the baggage office, lost property and the first-aid room, and out of the
//   arrivals hall to the avenue and the car park.
// - Back of house: the staff corridor joins the ferry line office, crew dispatch, the staff
//   lockers, the kitchen (its hatch serves the departures hall), the plant room (a breach out
//   to the annex alley), and ends in the staff door out to the alley.
// - Management upstairs: a corridor glazed over the landside hall, broken by a barricade,
//   cave-ins and parked kit from alternate sides, with the radio room, the harbor master (glazed onto the gallery, through his
//   secretary), the booking servers (a key room), the pilots' quarters, the board room and
//   the radar room through to port control, which looks down into the departures hall.
//   The gallery runs along the hall's north side; the squat is round a collapse from the
//   first-class lounge.
// - Three ways between floors: the landside hall's feature stair (an open L up to a balcony
//   onto the management corridor; never a room round a stair, the user's rule), the
//   departures hall's feature stair up to the gallery and the collapse.
// - The South extraction lies across the water south of the wing. Nothing behind glass
//   sees it: the south faces have no windows at eye height, and the tall halls' are
//   clerestories above every eye, so it's watched only from doorways and the quay (the
//   harbor dock is its contested overwatch, the user's call).
// - The annex, one storey: a garage open at both ends, the harbor stores' rack rows, an
//   office, a mess, the lamp shop and the divers' two rooms, each with a second way out.
//
// Loot: scripts/port-loot.mjs.
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import {
  COLLAPSE_HOLE,
  FLOOR,
  G,
  TYPES as DORM_TYPES,
  U,
  UT,
  YAW,
  alongX,
  shared,
  topPart,
} from './port-barracks.mjs';

const ided = (id, node) => ({ id, ...node });

/**
 * Where the building goes: its frame's origin in the layout laid out at 0.45, and its middle
 * there. It keeps its size as the map scales, so it's moved whole to where its middle falls.
 */
const ORIGIN_045 = [336.6, 311.4];
const MID_045 = [407.25, 346.5];
/** The annex's metal cladding (its own look, apart from the terminal's). */
export const ANNEX_WALL = '#8e9590';
/** The building group's position at the map's scale factor K. */
export const ferryPos = (K) => [
  r2(MID_045[0] * K - MID_045[0] + ORIGIN_045[0]),
  0,
  r2(MID_045[1] * K - MID_045[1] + ORIGIN_045[1]),
];

// The outline: the wing, the north block, the atrium (its glass roof south of GZ) and the
// east strip (the café, port control over it).
export const WING = [0, 0, 18, 70.2];
export const NORTH = [18, 9, 78.3, 38.6];
export const ATRIUM = [18, 38.6, 63.4, 64.35];
export const EAST = [63.4, 38.6, 78.3, 64.35];
export const GZ = 45.45; // the gallery's edge, the glass roof's north edge
const STAIR_X = [33, 35.4]; // the atrium's stair, climbing north onto the gallery

/** Opening types: the Dorms' and the offices' own. */
const TYPES = {
  ...DORM_TYPES,
  entrance: { w: 2.4, h: 2.6, leaf: true }, // the main doors
  glass: { w: 4, y: 0.9, h: 1.4, glass: true }, // inside glazing
  entryway: { w: 2.4, h: 2.6 }, // the main doors' width, left open
  frame: { ...DORM_TYPES.door, leaf: false }, // a doorway with no door in it
  beltway: { w: 1.6, h: 2.2 }, // the baggage belt's way through (over the belt: player only)
};

// Prefab footprints (w along x, d along z at yaw 0), for placing against walls.
const DIMS = {
  'bed-double': [1.8, 2.2],
  'ceiling-cave-in': [3, 1.9],
  'corridor-barricade': [2.8, 1.7],
  'retail-wall-shelf': [3, 0.5],
  'bookcase-tall': [3.1, 0.5],
  'cctv-wall': [2.9, 0.1],
  couch: [1.5, 0.8],
  'deposit-boxes': [3, 0.7],
  'digital-billboard': [2.5, 0.5],
  'electrical-cabinet': [1, 0.5],
  'espresso-bar': [3.5, 0.9],
  'filing-cabinet': [0.5, 0.6],
  'fridge-v2': [0.8, 1.3],
  'kitchen-run': [2.4, 0.6],
  'locker-bank': [1.8, 0.5],
  'mall-bench': [2.3, 0.6],
  'notice-board': [1.5, 0.1],
  'ticket-machine': [0.8, 0.6],
  'metal-cabinet': [1.3, 0.6],
  'metal-shelving': [1.2, 0.5],
  'monitor-desk': [2.4, 1.3],
  'office-safe': [0.9, 0.8],
  'office-screen': [2.4, 0.1],
  'server-rack': [0.7, 0.8],
  'bathroom-sink-counter': [2.5, 0.6],
  'switchgear-cabinet': [2.5, 0.9],
  toilet: [0.4, 0.6],
  'tv-unit': [1.9, 0.5],
  'ups-cabinet': [1.2, 0.9],
  'vending-machine': [1, 0.8],
  'water-cooler': [0.3, 0.3],
  wardrobe: [1.8, 0.6],
  'kitchen-range': [2.5, 0.9],
  'prep-table': [2.2, 0.8],
  'steel-sink': [1.9, 0.6],
  'chest-freezer': [1.5, 0.9],
  'washer-row': [2.2, 0.74],
  'pump-set': [2.4, 0.9],
  'lube-tank-bank': [2.7, 0.9],
  'tool-chest': [0.8, 0.5],
  'coat-rack': [1.5, 0.5],
  'waiting-seats': [2.7, 1.06],
};
const WALL_GAP = 0.13; // a wall's half thickness and a little air

// The key rooms (one way in each, through a locked door) and their keys. Each key lies loose
// at one of three spots in the building, now and then, as the customs director's does.
export const LOST_PROPERTY_KEY = 'ferry-lost-property-key';
export const SERVERS_KEY = 'ferry-server-room-key';
export const SPARES_KEY = 'harbor-spares-key';
/** Links (`a-b` as in a floor's links) whose door is locked, and the key that opens it. */
const LOCKED = { 'bo-lp': LOST_PROPERTY_KEY, 'sv-uc': SERVERS_KEY };
/** Where each key may lie: [key, spot, x, y above the ground floor, z] in the building's frame. */
const KEY_SPOTS = (U, MZ) => [
  // lost property's: the staff who'd hold it (baggage office, ticket office, cash room desks)
  [LOST_PROPERTY_KEY, 'baggage-office', 16, 0.77, 13.4],
  [LOST_PROPERTY_KEY, 'ticket-office', 24.5, 0.77, 12],
  [LOST_PROPERTY_KEY, 'cash-room', 24.5, 0.77, 22],
  // the servers': management upstairs (harbor master, secretary, radar room)
  [SERVERS_KEY, 'harbor-master', 42.6, U + 0.84, 33.2],
  [SERVERS_KEY, 'secretary', 31.7, U + 0.77, 32.9],
  [SERVERS_KEY, 'radar-room', 70, U + 0.99, 34],
  // the annex's spares store's: the annex office, the stores office, the garage bench
  [SPARES_KEY, 'annex-office', 113, 0.77, 65.1],
  [SPARES_KEY, 'stores-office', 135.5, MZ + 0.77, 20.9],
  [SPARES_KEY, 'garage-bench', 107.87, 0.93, 36],
];

/** The pilots' bunks: a ship's cabin, not a barracks. */
const PILOT_BUNK = {
  colors: { frame: '#6b4f38', mattress: '#d8d3c6', blanket: '#2e3a52', pillow: '#e9e5da' },
};

/**
 * The plan, floor by floor. Rooms: id → [x0, z0, x1, z1, kind, { noWin, tall, virtual }]
 * (kind 'stairs' gets no windows; tall rooms run both storeys; a virtual room has no walls
 * of its own, as the gallery stands inside the atrium). out: [room, side, at, type] (side n
 * −z, s +z, w −x, e +x). links: [a, b, type, at, w?] through their shared wall. furn:
 * [prefab, x, z, yaw] or [prefab, '@side', room, at] against that wall of that room.
 */
export const PLAN = {
  // The feature stair: an open L in the landside hall's south-east corner (feature-stair-l),
  // up along the east wall, round the corner landing and along the south wall to its balcony,
  // which opens through the wall onto the management corridor.
  stair: { at: [47.15, 21.3], door: 42.25 },
  collapses: [{ k: 'lounge', r: [19.5, 30, 23.5, 37], dir: '+z' }],
  floors: [
    {
      rooms: {
        // arrivals (the wing): off the ferry, through reclaim, out to the avenue and car park
        arr: [0, 0, 18, 12, 'arrivals hall'],
        wm: [0, 12, 6, 16, "men's toilets", { noWin: ['w'] }],
        ww: [0, 16, 6, 20, "women's toilets", { noWin: ['w'] }],
        fa: [0, 20, 6, 30, 'first-aid room'],
        ac: [6, 12, 12, 30, 'arrivals corridor'],
        bo: [12, 12, 18, 21, 'baggage office'],
        lp: [12, 21, 18, 30, 'lost property'],
        rc: [0, 30, 18, 62, 'baggage reclaim', { tall: true }],
        bh: [0, 62, 18, 70.2, 'baggage handling', { noWin: ['s', 'w'] }],
        // landside (the north block's west half): tickets, check-in, the way through to the gate
        tk: [18, 9, 28, 18, 'ticket office'],
        ca: [18, 18, 28, 28, 'cash room'],
        lo: [18, 28, 28, 38.6, 'first-class lounge'],
        ls: [28, 9, 48, 26, 'landside hall', { tall: true }],
        gp: [28, 26, 34, 38.6, 'gate passage'],
        df: [34, 26, 48, 38.6, 'duty-free'],
        // back of house (the east half), round the staff corridor
        fo: [48, 9, 66, 26, 'ferry line office'],
        dp: [66, 9, 78.3, 17.2, 'crew dispatch'],
        dr: [66, 17.2, 78.3, 26, 'safety drill room'],
        sc: [48, 26, 78.3, 29, 'staff corridor'],
        lk: [48, 29, 56, 38.6, 'staff lockers'],
        kt: [56, 29, 66, 38.6, 'kitchen'],
        pl: [66, 29, 78.3, 38.6, 'plant room'],
        // airside: the departures hall and the café
        at: [...ATRIUM, 'departures hall', { tall: true }],
        cafe: [...EAST, 'café', { noWin: ['s'] }],
      },
      out: [
        ['arr', 'n', 9, 'entryway'],
        ['arr', 'w', 6, 'odoor'],
        ['rc', 'w', 46, 'odoor'],
        ['bh', 'e', 67, 'odoor'],
        ['ls', 'n', 38, 'entrance'],
        ['dp', 'n', 75, 'odoor'],
        ['sc', 'e', 27.5, 'odoor'],
        ['pl', 'e', 34.5, 'big'],
        ['cafe', 'e', 55, 'odoor'],
        ['cafe', 's', 71, 'odoor'],
        ['at', 's', 30, 'entrance'],
        ['at', 's', 52, 'entrance'],
      ],
      links: [
        // arrivals
        ['arr', 'ac', 'arch', 10.5],
        ['arr', 'tk', 'door', 10.5],
        ['ac', 'wm', 'door', 14],
        ['ac', 'ww', 'door', 18],
        ['ac', 'fa', 'arch', 25],
        ['ac', 'bo', 'hatch', 14.5],
        ['ac', 'bo', 'door', 19],
        ['bo', 'lp', 'door', 16],
        ['lp', 'bo', 'hatch', 13.6], // lost property's claims window (barred, below)
        ['ac', 'rc', 'arch', 7.5],
        ['fa', 'rc', 'gap', 3],
        ['rc', 'bh', 'door', 4],
        ['rc', 'bh', 'beltway', 13],
        ['rc', 'at', 'door', 56],
        // landside
        ['tk', 'ls', 'hatch', 12],
        ['tk', 'ls', 'hatch', 15.5],
        ['tk', 'ca', 'door', 26],
        ['ca', 'lo', 'door', 25],
        ['ls', 'gp', 'arch', 32.5],
        ['ls', 'df', 'door', 44],
        ['ls', 'fo', 'door', 15],
        ['gp', 'lo', 'door', 33],
        ['gp', 'df', 'door', 30],
        ['gp', 'at', 'arch', 29.8],
        ['lo', 'at', 'door', 26.5],
        ['lo', 'at', 'glass', 21.75, 3.5],
        ['df', 'at', 'door', 45],
        // back of house
        ['fo', 'sc', 'frame', 52],
        ['fo', 'dp', 'door', 15],
        ['dp', 'dr', 'door', 70],
        ['dr', 'sc', 'frame', 69],
        ['df', 'sc', 'door', 27.5], // or the corridor's west end goes nowhere
        ['sc', 'lk', 'frame', 54.5],
        ['sc', 'kt', 'frame', 64.5],
        ['sc', 'pl', 'frame', 71],
        ['lk', 'at', 'door', 50],
        ['kt', 'at', 'hatch', 59],
        ['kt', 'cafe', 'door', 65],
        ['pl', 'cafe', 'door', 74],
        // airside
        ['at', 'cafe', 'arch', 50],
        ['at', 'cafe', 'gap', 60],
      ],
      furn: [
        // the arrivals hall: a screen across the entrance, car hire, seats
        ['display-partition', 9, 4.5, 0],
        ['reception-desk', 14.5, 7.5, 0],
        ['mall-bench', '@n', 'arr', 3],
        ['mall-bench', '@n', 'arr', 15],
        ['vending-machine', '@e', 'arr', 3],
        ['vending-machine', '@e', 'arr', 1.9], // clear of the window
        ['ad-column', 4, 8.5, 0],
        // toilets, the corridor
        // the toilets: men's (two walled stalls, two urinals) and women's (three stalls)
        ['toilet-stall', 0.8, 12.95, 0],
        ['toilet', 0.8, 12.5, 0],
        ['toilet-stall', 1.8, 12.95, 0],
        ['toilet', 1.8, 12.5, 0],
        ['urinal', 3.0, 12.35, 0],
        ['urinal', 3.6, 12.35, 0],
        ['bathroom-sink-counter', '@s', 'wm', 2.6],
        ['toilet-stall', 0.8, 19.05, 180],
        ['toilet', 0.8, 19.5, 180],
        ['toilet-stall', 1.8, 19.05, 180],
        ['toilet', 1.8, 19.5, 180],
        ['toilet-stall', 2.8, 19.05, 180],
        ['toilet', 2.8, 19.5, 180],
        ['bathroom-sink-counter', '@n', 'ww', 3.2],
        // the first-aid room (the user's note: it needed a purpose): two beds with a screen
        // between, the drugs trolley, the medicine cabinet, a basin, seats to wait on
        ['exam-bed', 1.1, 21.15, 0],
        ['exam-bed', 3.5, 21.15, 0],
        ['frosted-screen', 2.3, 21.4, 90],
        ['medical-cart', 4.6, 20.45, 0],
        ['metal-cabinet', '@w', 'fa', 28.4],
        ['waiting-seats', '@w', 'fa', 25],
        ['bathroom-sink-counter', '@e', 'fa', 28],
        ['water-cooler', '@w', 'ac', 20],
        ['vending-machine', '@e', 'ac', 23],
        ['vending-machine', '@e', 'ac', 24.1],
        ['mall-bench', '@w', 'ac', 28.5],
        // the baggage office behind its claims hatch; lost property behind it
        ['metal-desk', 16, 13.5, 0],
        ['metal-shelving', '@e', 'bo', 17],
        ['metal-shelving', '@e', 'bo', 18.2],
        ['luggage-cart', 13.2, 16.6, 0],
        ['metal-shelving', '@e', 'lp', 23],
        ['metal-shelving', '@e', 'lp', 24.2],
        ['metal-shelving', '@e', 'lp', 25.4],
        ['metal-shelving', '@e', 'lp', 26.6],
        ['deposit-boxes', '@w', 'lp', 26],
        ['cardboard-bale', 15, 28.8, 0],
        ['luggage-cart', 15, 25.4, 90], // out of reach through the claims window
        // baggage reclaim: two carousels (below), columns, trolleys,
        // vending and the lockers along the aisles
        null, // three billboards, taken out (the user's notes)
        null,
        ['waiting-seats', 9.5, 45, 90],
        ['display-partition', 1.7, 52, 0],
        null,
        ['vending-machine', 7, 56, 0],
        ['locker-bank', 16, 50.5, 90],
        ['luggage-cart', 2.5, 58.5, 0],
        ['luggage-cart', 2.5, 59.5, 0],
        ['luggage-cart', 8, 54, 30],
        ['luggage-cart', 15.5, 60, 0],
        // baggage handling: the belt (a box, below), carts off the ferry
        ['luggage-cart', 3, 66, 0],
        ['luggage-cart', 5, 66, 0],
        ['luggage-cart', 4, 68.8, 0],
        ['luggage-cart', 5.5, 68.8, 0],
        ['cardboard-bale', 15, 64.5, 0],
        ['wood-pallet-boxes', 7.5, 68.3, 10],
        // the ticket office behind its windows, the cash room
        ['metal-desk', 24.5, 12, 90],
        ['metal-desk', 24.5, 15.5, 90],
        ['filing-cabinet', '@w', 'tk', 13],
        null, // two safes, taken out (the user: one a place, the harbor master's)
        null,
        ['deposit-boxes', '@e', 'ca', 24],
        ['metal-desk', 24.5, 22, 0],
        ['metal-cabinet', '@s', 'ca', 22.9],
        ['ops-table', 20.5, 23, 90],
        ['metal-shelving', '@w', 'ca', 26.5],
        // the first-class lounge round its fallen ceiling
        ['couch', 25.5, 31, 90],
        ['lounge-table', 26.8, 31, 0],
        ['booth-seat', 25.5, 35.5, 0],
        // the landside hall: ticket queue, check-in, a screen across the entrance
        ['velvet-rope', 30.2, 13.75, 90],
        ['display-partition', 38, 12.5, 0],
        ['check-in-counter', 39.5, 19.8, 180],
        ['ad-column', 33, 20.5, 0],
        ['digital-billboard', 45.5, 17, 90],
        ['ticket-machine', '@n', 'ls', 34.8],
        ['ticket-machine', '@n', 'ls', 41],
        ['mall-bench', '@n', 'ls', 31.5],
        // the gate passage: the boarding pass check
        ['gate-desk', 33.2, 34.6, -90],
        // duty-free: wall shelves, tall gondolas, the till
        [
          'retail-wall-shelf',
          '@n',
          'df',
          37.5,
          { colors: { 'goods-a': '#6b3a2e', 'goods-b': '#2f5a3a', 'goods-c': '#c8a24b' } },
        ],
        [
          'retail-wall-shelf',
          '@n',
          'df',
          40.5,
          { colors: { 'goods-a': '#6b3a2e', 'goods-b': '#2f5a3a', 'goods-c': '#c8a24b' } },
        ],
        [
          'retail-wall-shelf',
          '@e',
          'df',
          33,
          { colors: { 'goods-a': '#6b3a2e', 'goods-b': '#2f5a3a', 'goods-c': '#c8a24b' } },
        ],
        [
          'retail-gondola-tall',
          38,
          31.5,
          90,
          { colors: { 'goods-a': '#6b3a2e', 'goods-b': '#2f5a3a', 'goods-c': '#c8a24b' } },
        ],
        [
          'retail-gondola-tall',
          41,
          34.5,
          90,
          { colors: { 'goods-a': '#6b3a2e', 'goods-b': '#2f5a3a', 'goods-c': '#c8a24b' } },
        ],
        [
          'retail-gondola-tall',
          44,
          31.5,
          90,
          { colors: { 'goods-a': '#6b3a2e', 'goods-b': '#2f5a3a', 'goods-c': '#c8a24b' } },
        ],
        ['carton-display', 45.4, 28.5, 0],
        ['till-counter', 36, 36.5, 90],
        ['promo-tower', 46.8, 30.4, 0],
        // the staff corridor: a ceiling come down, the canteen's old machines moved out
        ['ceiling-cave-in', '@s', 'sc', 57.5],
        ['vending-machine', 63.9, 26.53, 0],
        ['vending-machine', 64.95, 27.05, 0],
        // crew dispatch: the counter between the street door and the desks (more at the end)
        null,
        null,
        ['metal-cabinet', '@w', 'dp', 12.6],
        null, // a billboard for a roster, taken out (the user's note)
        ['issue-counter', 72.2, 11.2, 90],
        null,
        // the ferry line office: cubicles (below), shelving
        ['metal-shelving', '@s', 'fo', 60],
        ['metal-shelving', '@s', 'fo', 61.2],
        // the staff lockers' maze
        ['locker-bank', '@w', 'lk', 31],
        ['locker-bank', '@w', 'lk', 32.8],
        ['locker-bank', '@w', 'lk', 34.6],
        ['locker-bank', 52.24, 31.5, 90],
        ['locker-bank', 52.76, 31.5, -90],
        ['locker-bank', 52.24, 33.3, 90],
        ['locker-bank', 52.76, 33.3, -90],
        ['mall-bench', 54.8, 36, 90],
        // the galley kitchen, its hatch onto the departures hall: the range and cold store along the
        // back, two prep tables down the middle (more at the end of the list)
        ['kitchen-range', '@n', 'kt', 58.4],
        ['prep-table', '@n', 'kt', 61],
        ['fridge-v2', '@n', 'kt', 62.95],
        ['steel-sink', '@w', 'kt', 31.5],
        ['prep-table', 60.6, 33.6, 0],
        // the plant room: the standby generator mid-floor, switchgear behind it, the pumps and
        // their tanks along the south wall
        ['switchgear-cabinet', '@n', 'pl', 68.1],
        ['switchgear-cabinet', '@n', 'pl', 74.2],
        ['pump-set', '@s', 'pl', 67.8],
        ['pump-set', '@s', 'pl', 71],
        ['ups-cabinet', '@e', 'pl', 30.5],
        ['electrical-cabinet', '@n', 'pl', 77],
        // the café
        ['espresso-bar', '@n', 'cafe', 69],
        ['bar-counter', 70, 41.5, 0],
        ['service-hutch', 72.5, 53.5, 90],
        ['food-court-table', 67, 47.5, 0],
        ['food-court-table', 75.5, 47, 0],
        ['food-court-table', 67.5, 57, 0],
        ['food-court-table', 75, 60.5, 0],
        ['vending-machine', '@e', 'cafe', 42],
        ['vending-machine', '@e', 'cafe', 43.1],
        // the departures hall: two boarding gates by the doors to the quay (frosted screens,
        // queue lanes), rows of seats, the ticket machines, the ferry model, the coffee
        // kiosk, departure screens, lockers and vending along the gallery's edge
        ['gate-desk', 26.3, 60.6, 90],
        ['velvet-rope', 28.4, 59.8, 90],
        ['velvet-rope', 31.6, 59.8, 90],
        ['gate-desk', 55.7, 60.6, -90],
        ['velvet-rope', 50.4, 59.8, 90],
        ['velvet-rope', 53.6, 59.8, 90],
        // the two gate lounges, divided by frosted screens
        ['frosted-screen', 42, 57.4, 90],
        ['frosted-screen', 42, 59.9, 90],
        ['frosted-screen', 33.5, 56.3, 90],
        ['waiting-seats', 38.5, 59.3, 0],
        ['waiting-seats', 38.5, 61.6, 0],
        ['waiting-seats', 47.5, 59.3, 0],
        ['waiting-seats', 47.5, 61.6, 0],
        ['ticket-machine', 25, 50.6, 90],
        ['ticket-machine', 25, 51.45, 90],
        ['ticket-machine', 25, 52.3, 90],
        ['ferry-model', 44, 55.5, 0],
        ['kiosk-booth', 56.5, 49.5, 0],
        ['digital-billboard', 21, 48.5, 90],
        ['digital-billboard', 30.5, 54, 90],
        ['digital-billboard', 47.5, 52.6, 90],
        ['digital-billboard', 41, 48.6, 90],
        ['digital-billboard', 50, 55.2, 90],
        ['digital-billboard', 61, 54.5, 90],
        ['digital-billboard', 24.5, 62.7, 90],
        ['digital-billboard', 42, 62.7, 90],
        ['digital-billboard', 58.5, 62.7, 90],
        ['locker-bank', 30.74, 46.7, 90],
        ['locker-bank', 31.26, 46.7, -90],
        ['vending-machine', 50, 46.2, 90],
        ['vending-machine', 50, 47.25, 90],
        ['luggage-cart', 26.5, 57.8, 30],
        ['luggage-cart', 52, 53.5, -20],
        ['potted-plant', 19.5, 62.5, 0],
        ['potted-plant', 62, 62.5, 0],
        // info screens across the arcade under the gallery, staggered
        ['display-partition', 24, 43, 90],
        ['display-partition', 33.5, 40.4, 90],
        ['display-partition', 38, 43, 90],
        ['display-partition', 47.5, 40.4, 90],
        ['display-partition', 55, 43, 90],
        ['display-partition', 61, 40.4, 90],
        // (ids go by a piece's place in this list, and the loot pass names some: add at the end)
        // the gate passage: the queue to the boarding pass check, seats across from it
        ['velvet-rope', 31.5, 34.6, 90],
        ['waiting-seats', '@w', 'gp', 36.4],
        // the kitchen
        ['prep-table', 62.8, 33.6, 0],
        ['chest-freezer', '@e', 'kt', 34.2],
        ['metal-shelving', '@w', 'kt', 34.4],
        ['metal-shelving', '@w', 'kt', 35.6],
        ['roll-cage', 63, 37.9, 0],
        // the plant room
        ['bunker-generator', 71.4, 33.6, 0],
        ['lube-tank-bank', '@s', 'pl', 76.8],
        ['substation-control-panel', 66.45, 31, 90],
        ['tool-chest', '@e', 'pl', 32.1],
        // the first-aid room's grab bag; the baggage office's claim forms and its queue
        ['ems-bag', 4.5, 22.9, 20, { id: 'ferry-first-aid-bag' }],
        ['filing-cabinet', 13.5, 12.45, 0, { id: 'ferry-baggage-files' }],
        ['velvet-rope', 15, 18.6, 90, { id: 'ferry-claims-queue' }],
        // crew dispatch: the dispatchers' desks, the supervisor's by the drill room, the
        // crew's side of the counter
        ['monitor-desk', '@n', 'dp', 67.7, { id: 'ferry-dispatch-radio' }],
        ['monitor-desk', '@n', 'dp', 70.3, { id: 'ferry-dispatch-radio-2' }],
        ['desk-with-lamp', 67.6, 16.4, 180, { id: 'ferry-dispatch-desk' }],
        ['filing-cabinet', '@w', 'dp', 11.2, { id: 'ferry-dispatch-files' }],
        ['mall-bench', '@e', 'dp', 13.4, { id: 'ferry-dispatch-bench' }],
        ['water-cooler', '@e', 'dp', 15.6, { id: 'ferry-dispatch-water' }],
        // the safety drill room: an inflated raft mid-floor, rows of seats to it with the way
        // through between them, the survival suits, the spare rafts
        ['drill-raft', 74.4, 21.5, -90, { id: 'ferry-drill-raft' }],
        ['waiting-seats', 67.4, 21.8, 90, { id: 'ferry-drill-seats' }],
        ['waiting-seats', 70.6, 21.8, 90, { id: 'ferry-drill-seats-2' }],
        ['liferaft-rack', 77.65, 18.8, -90, { id: 'ferry-drill-rafts' }],
        ['freezer-suit-rail', 75.6, 25.62, 180, { id: 'ferry-drill-suits' }],
        ['ems-bag', 72.6, 25.3, 10, { id: 'ferry-drill-bag' }],
        ['footlocker', 77.5, 24.7, -90, { id: 'ferry-drill-locker' }],
      ],
    },
    {
      rooms: {
        // the west column: the radio room, the staff stair's landing, the squat
        radio: [18, 9, 28, 18, 'radio room', { noWin: ['w'] }],
        ul: [18, 18, 28, 26, 'staff room', { noWin: ['w'] }],
        sq: [18, 29, 28, 38.6, 'squat'],
        // the management corridor, glazed over the landside hall
        uc: [18, 26, 78.3, 29, 'corridor', { noWin: ['w'] }],
        // off it
        sec: [28, 29, 36, 38.6, 'secretary'],
        hm: [36, 29, 48, 38.6, 'harbor master'],
        sv: [48, 9, 56, 26, 'booking servers', { noWin: ['n'] }],
        // the pilots on call: their ready room on the corridor, three cabins and a washroom off it
        pq: [56, 16, 78.3, 26, "pilots' ready room"],
        c1: [56, 9, 61.5, 16, "pilot's cabin"],
        c2: [61.5, 9, 67, 16, "pilot's cabin"],
        c3: [67, 9, 72.5, 16, "pilot's cabin"],
        pw: [72.5, 9, 78.3, 16, "pilots' washroom", { noWin: ['n', 'e'] }],
        bd: [48, 29, 62, 38.6, 'board room'],
        rd: [62, 29, 78.3, 38.6, 'radar room'],
        // the gallery, inside the departures hall; port control over the café
        gal: [18, 38.6, 63.4, GZ, 'gallery', { virtual: true }],
        pc: [...EAST, 'port control', { noWin: ['s'] }],
      },
      out: [],
      links: [
        ['radio', 'ul', 'door', 24.3],
        ['ul', 'uc', 'gap', 25],
        ['uc', 'sq', 'door', 25],
        ['uc', 'sec', 'door', 31.5],
        ['uc', 'hm', 'door', 46],
        ['sec', 'hm', 'door', 33],
        ['sq', 'sec', 'door', 35],
        ['sv', 'uc', 'door', 52],
        ['pq', 'uc', 'door', 63],
        ['c1', 'pq', 'door', 60],
        ['c2', 'pq', 'door', 65.5],
        ['c3', 'pq', 'door', 71],
        ['pw', 'pq', 'door', 74.2],
        ['c2', 'c3', 'breach', 13.5],
        ['uc', 'bd', 'door', 55.5],
        ['uc', 'rd', 'door', 66],
        ['rd', 'pc', 'door', 70],
        ['sq', 'gal', 'door', 24.7],
        ['sec', 'gal', 'door', 34],
        ['hm', 'gal', 'glass', 40, 6],
        ['bd', 'gal', 'glass', 54.5, 6],
        ['bd', 'gal', 'door', 61],
        ['pc', 'gal', 'door', 42],
      ],
      furn: [
        // the corridor, broken from alternate sides: the staff's barricades, the ceiling come
        // down in two places, the server room's new kit parked outside it
        ['corridor-barricade', '@n', 'uc', 29],
        ['ceiling-cave-in', '@s', 'uc', 38.5],
        ['ups-cabinet', 48, 26.58, 0],
        ['ups-cabinet', 49.25, 27.05, 0],
        ['ceiling-cave-in', '@s', 'uc', 60.5],
        ['corridor-barricade', '@n', 'uc', 67.6],
        // the radio room
        ['monitor-desk', '@n', 'radio', 21],
        ['monitor-desk', '@n', 'radio', 24.5],
        ['server-rack', '@w', 'radio', 13],
        ['server-rack', '@w', 'radio', 13.8],
        ['ops-table', 23, 14.5, 0],
        ['electrical-cabinet', '@e', 'radio', 16],
        // the landing
        ['vending-machine', '@e', 'ul', 20],
        ['water-cooler', '@e', 'ul', 22],
        ['couch', '@s', 'ul', 21],
        ['kitchen-run', '@w', 'ul', 21.5],
        ['table-and-chairs', 23.5, 21.5, 0],
        // the squat round the hole
        ['mattress-bed', 26.5, 31, 0],
        ['couch', 25.5, 34, 90],
        // the secretary, the harbor master
        ['desk', 32, 33, 0],
        ['filing-cabinet', '@w', 'sec', 31],
        ['couch', '@s', 'sec', 30.5],
        ['executive-desk', 42, 33, 180],
        null, // the harbor master's safe, taken out (the user: no safes on Port)
        ['bookcase-tall', '@e', 'hm', 35],
        ['bookcase-tall', '@n', 'hm', 40],
        ['metal-cabinet', '@w', 'hm', 30.5],
        ['couch', 38, 36.5, 90],
        ['coffee-table', 39.5, 36.5, 90],
        ['floor-rug', 42, 35.5, 0],
        ['wooden-table', 46, 36.5, 0],
        ['wooden-chair', 45.3, 36.5, 90],
        ['wooden-chair', 46.7, 36.5, -90],
        ['bookcase-tall', '@w', 'hm', 35.3],
        ['floor-lamp', 36.7, 29.7, 0],
        ['potted-plant', 47.3, 29.8, 0],
        ['notice-board', '@e', 'hm', 37.4],
        // the booking servers
        ['server-row', 50.5, 14, 90],
        ['server-row', 50.5, 20, 90],
        ['server-row', 53.5, 14, 90],
        ['server-row', 53.5, 20, 90],
        // the pilots on call between ships: a bunk and wardrobe a cabin; the ready room's lounge
        // round the television, the chart table, the mess table (more at the end of the list)
        ['bunk-bed', 56.75, 10.3, 0, PILOT_BUNK],
        ['bunk-bed', 62.25, 10.3, 0, PILOT_BUNK],
        ['wardrobe', '@w', 'c1', 13.2],
        ['couch', 60.4, 21, -90],
        ['tv-unit', '@w', 'pq', 21],
        ['table-and-chairs', 70, 20.5, 0],
        ['ops-table', 65, 21.5, 0],
        ['display-partition', 73, 21.5, 90],
        ['bunk-bed', 67.75, 10.3, 0, PILOT_BUNK],
        ['wardrobe', '@e', 'c3', 13.2],
        ['wardrobe', '@w', 'c2', 13.2],
        // the board room (its table is a box, below)
        ['bookcase-tall', '@w', 'bd', 33],
        ['tv-unit', '@n', 'bd', 50],
        // the radar room: consoles at the east windows
        ['monitor-desk', 77.5, 32, -90],
        ['monitor-desk', 77.5, 35, -90],
        ['ops-table', 70, 34, 90],
        ['server-rack', '@w', 'rd', 32],
        ['server-rack', '@w', 'rd', 32.8],
        // port control: consoles facing the east windows, glass down into the hall
        ['console-bank', 74, 46.5, 90],
        ['console-bank', 74, 52.5, 90],
        ['console-bank', 69.8, 49.5, 90],
        ['cctv-wall', '@w', 'pc', 45.5],
        ['cctv-wall', '@w', 'pc', 48.5],
        ['ops-table', 68.5, 57.5, 0],
        ['office-screen', 72, 59.5, 0],
        ['server-rack', '@s', 'pc', 65.8],
        ['server-rack', '@s', 'pc', 66.6],
        ['metal-cabinet', '@s', 'pc', 74],
        ['electrical-cabinet', '@s', 'pc', 70],
        ['notice-board', '@n', 'pc', 75],
        ['water-cooler', '@n', 'pc', 65],
        // the gallery: waist-high seating only (an exposed perch)
        ['couch', '@n', 'gal', 29.5],
        ['coffee-table', 29.5, 40.6, 0],
        ['couch', '@n', 'gal', 47],
        ['coffee-table', 47, 40.6, 0],
        ['potted-plant', 21, 39.6, 0],
        ['potted-plant', 61.8, 44.4, 0],
        ['potted-plant', 36.5, 39.4, 0],
        ['food-court-table', 22.5, 43.2, 0],
        ['food-court-table', 39.5, 43.3, 0],
        ['food-court-table', 55.5, 43.2, 0],
        // the pilots' cabins and washroom, and their ready room's kit
        ['desk-with-lamp', 60, 9.6, 0],
        ['nightstand', 57.7, 9.45, 0],
        ['duffle-bag', 60.9, 13.4, 80],
        ['desk-with-lamp', 65.4, 9.6, 0],
        ['nightstand', 63.2, 9.45, 0],
        ['suitcase', 62.2, 15.2, 90],
        ['desk-with-lamp', 70.7, 9.6, 0],
        ['nightstand', 68.7, 9.45, 0],
        ['footlocker', 67.6, 15.4, 0],
        ['toilet-stall', 77.7, 9.95, 0],
        ['toilet', 77.7, 9.5, 0],
        ['toilet-stall', 76.7, 9.95, 0],
        ['toilet', 76.7, 9.5, 0],
        ['bathroom-sink-counter', '@w', 'pw', 11.5],
        ['washer-row', '@e', 'pw', 14],
        ['locker-bench', 75.4, 13.4, 90],
        ['couch', 58.2, 18.2, 0],
        ['floor-rug', 58.6, 21, 90, { colors: { rug: '#4a5a60', border: '#b7b0a2' } }],
        ['coffee-table', 58.8, 21, 90],
        ['bookcase-tall', '@s', 'pq', 58.6],
        ['notice-board', '@n', 'pq', 63],
        ['kitchen-run', '@s', 'pq', 69.4],
        ['fridge-v2', '@s', 'pq', 71.5],
        ['locker-bank', '@e', 'pq', 20.5, { id: 'ferry-pilots-lockers' }],
        ['locker-bench', 76.4, 20.5, 90],
        null, // a clothes rail
        ['potted-plant', 77.7, 16.7, 0],
        // the secretary's: files down the wall, the visitors' corner, the appointments
        ['floor-rug', 32, 33.4, 0, { colors: { rug: '#4a5a60', border: '#b7b0a2' } }],
        ['filing-cabinet', '@w', 'sec', 31.6],
        ['bookcase-tall', '@n', 'sec', 34.2],
        ['coffee-table', 30.5, 36.6, 0],
        ['potted-plant', 28.6, 38, 0],
        ['wooden-chair', 35.4, 35.6, -90],
        ['wooden-chair', 35.4, 36.4, -90],
        ['coat-rack', '@w', 'sec', 36.8],
        ['water-cooler', '@n', 'sec', 29],
      ],
    },
  ],
};

/** A prefab against a room's wall: its position and yaw. */
function againstWall(pf, [x0, z0, x1, z1], side, at) {
  const d = DIMS[pf]?.[1];
  if (d === undefined) throw new Error(`ferry: no footprint for ${pf}`);
  const off = WALL_GAP + d / 2;
  if (side === 'n') return [at, z0 + off, 0];
  if (side === 's') return [at, z1 - off, 180];
  if (side === 'w') return [x0 + off, at, 90];
  return [x1 - off, at, -90];
}

/** Spans [a, b] less [s0, s1]. */
const cut = (spans, s0, s1) =>
  spans.flatMap(([u, v]) =>
    [
      [u, Math.min(v, s0)],
      [Math.max(u, s1), v],
    ].filter(([p, q]) => q - p > 1e-6),
  );

/** @param {{ C: Record<string, any> }} h */
export function ferryTerminal({ C }) {
  const n = [];
  const steel = C.fence;
  const wood = '#7a6048';
  const glass = C['ship-glass'];
  const wallRooms = [];
  const openings = [];
  let breaches = 0;
  const floorY = (f) => (f ? [U, UT] : [0, G]);

  // Every room with walls, both floors, to tell an outside wall from an inside one.
  PLAN.floors.forEach((fl, f) => {
    const [yb, yt] = floorY(f);
    for (const [k, r] of Object.entries(fl.rooms)) {
      if (r[0] >= r[2] || r[1] >= r[3]) throw new Error(`ferry floor ${f} ${k}: bad rect`);
      const o = r[5] ?? {};
      if (!o.virtual) wallRooms.push({ r: r.slice(0, 4), yb, yt: o.tall ? UT : yt });
    }
  });
  const inside = (x, z, y) =>
    wallRooms.some(
      ({ r: [x0, z0, x1, z1], yb, yt }) => x > x0 && x < x1 && z > z0 && z < z1 && y > yb && y < yt,
    );

  PLAN.floors.forEach((fl, f) => {
    const [yb] = floorY(f);
    const tag = f ? 'upper' : 'ground';
    const R = fl.rooms;
    const open = (axis, c, at, type, w, name, key) => {
      const t = TYPES[type];
      if (!t) throw new Error(`ferry: no opening type ${type}`);
      const o = { axis, c, at, w: w ?? t.w, y: yb + (t.y ?? 0), h: t.h };
      if (t.glass) o.glass = glass;
      if (t.leaf)
        o.door = { color: type === 'door' && !key ? wood : steel, name, ...(key && { key }) };
      if (key && !t.leaf) throw new Error(`ferry: ${name} is locked but has no door`);
      openings.push(o);
      if (t.dress) {
        const [x, z] = axis === 'x' ? [at, c] : [c, at];
        n.push(
          prefab(
            t.dress,
            x,
            z,
            { id: `ferry-${f ? 'u' : 'g'}-breach-${++breaches}`, yaw: axis === 'x' ? 0 : 90 },
            yb,
          ),
        );
      }
    };
    for (const [a, b, type, at, w] of fl.links) {
      if (!R[a] || !R[b]) throw new Error(`ferry ${tag}: no room ${R[a] ? b : a}`);
      const s = shared(R[a], R[b]);
      if (!s) throw new Error(`ferry ${tag}: ${a} and ${b} share no wall`);
      const half = (w ?? TYPES[type].w) / 2;
      if (at - half < s.a + 0.1 || at + half > s.b - 0.1)
        throw new Error(
          `ferry ${tag}: ${a}–${b} ${type} at ${at} is off their wall ${s.a}..${s.b}`,
        );
      open(s.axis, s.c, at, type, w, `Ferry Terminal ${tag} ${a}-${b}`, LOCKED[`${a}-${b}`]);
    }
    for (const [k, side, at, type] of fl.out) {
      const [x0, z0, x1, z1] = R[k];
      const [axis, c] = { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
      open(axis, c, at, type, undefined, `Ferry Terminal ${k} outside`);
    }
  });

  // Windows: each room's outside walls (open air beyond them at its height), in the
  // stretches its openings leave, about one every 5 m.
  PLAN.floors.forEach((fl, f) => {
    const [yb, yt] = floorY(f);
    const ym = (yb + yt) / 2;
    for (const [x0, z0, x1, z1, kind, o = {}] of Object.values(fl.rooms)) {
      if (kind === 'stairs' || o.virtual || o.tall) continue;
      for (const [side, axis, c, a, b, out] of [
        ['n', 'x', z0, x0, x1, -0.3],
        ['s', 'x', z1, x0, x1, 0.3],
        ['w', 'z', x0, z0, z1, -0.3],
        ['e', 'z', x1, z0, z1, 0.3],
      ]) {
        if (o.noWin?.includes(side)) continue;
        // the outside stretches of this wall, sampled every 0.25 m
        let free = [];
        for (let t = a + 0.5; t <= b - 0.5 + 1e-6; t += 0.25) {
          const [x, z] = axis === 'x' ? [t, c + out] : [c + out, t];
          if (inside(x, z, ym)) continue;
          if (free.length && t - free.at(-1)[1] < 0.3) free.at(-1)[1] = t;
          else free.push([t, t]);
        }
        for (const p of openings)
          if (p.axis === axis && Math.abs(p.c - c) < 1e-6 && p.y < yt && p.y + p.h > yb)
            free = cut(free, p.at - p.w / 2 - 0.4, p.at + p.w / 2 + 0.4);
        for (const [u, v] of free) {
          const len = v - u;
          if (len < 1.4) continue;
          const k = Math.max(1, Math.floor(len / 5));
          const w = r2(Math.min(2, len / k - 0.6));
          for (let i = 0; i < k; i++)
            openings.push({
              axis,
              c,
              at: r2(u + ((i + 0.5) * len) / k),
              w,
              y: yb + 0.9,
              h: 1.3,
              glass,
            });
        }
      }
    }
  });

  // The atrium's south wall: a clerestory above every eye (the gallery's is at 5.2 m), so
  // nothing inside sees the South extraction through it; glass down from port control.
  for (const [at, w] of [
    [23.7, 9.4],
    [41, 18.8],
    [58.3, 9.4],
  ])
    openings.push({ axis: 'x', c: ATRIUM[3], at, w, y: 5.8, h: 0.9, glass });
  openings.push({ axis: 'z', c: ATRIUM[2], at: 55.5, w: 6, y: U + 0.9, h: 1.3, glass });
  // The tall halls' own windows: reclaim's west clerestory (above every eye, as it faces the
  // way to the South extraction), the landside hall's front, low and high, and the
  // management corridor's glass over it.
  for (const at of [38, 54]) openings.push({ axis: 'z', c: 0, at, w: 13, y: 4.5, h: 1.6, glass });
  for (const at of [31.5, 44]) openings.push({ axis: 'x', c: 9, at, w: 4, y: 0.9, h: 1.3, glass });
  for (const at of [35.1, 40.8])
    openings.push({ axis: 'x', c: 9, at, w: 2, y: 4.5, h: 1.6, glass });
  openings.push({ axis: 'x', c: 26, at: 37.9, w: 5.8, y: U + 0.9, h: 1.3, glass });
  // the feature stair's balcony onto the management corridor
  openings.push({ axis: 'x', c: 26, at: PLAN.stair.door, w: 1.2, y: U, h: 2.2 });

  // The kit colors a whole run of wall as outside if any of it is, so a run that starts
  // outside and carries on between rooms is split where it goes in. The tall halls' walls
  // run both storeys and the kit sees open air beside them at the slab between the floors,
  // so they're judged at each storey's eye instead.
  const edges = { x: new Set(), z: new Set() };
  for (const { r } of wallRooms) {
    edges.x.add(r[0]).add(r[2]);
    edges.z.add(r[1]).add(r[3]);
  }
  const recolor = (w) => {
    if (w.type !== 'wall') return [w];
    const [cx, y0, cz] = w.pos;
    const L = w.size[0];
    const ys = w.size[1] === UT ? [1.7, U + 1.7] : [y0 + w.size[1] / 2];
    const zAxis = w.yaw === 90; // a yaw-90 wall measures along −z
    const at = (t, s) => (zAxis ? [cx + s * 0.3, cz - t] : [cx + t, cz + s * 0.3]);
    const runs = [];
    for (let t = -L / 2 + 0.25; t < L / 2; t += 0.5) {
      const o = ys.some((ym) => [-1, 1].some((s) => !inside(...at(t, s), ym)));
      if (runs.length && runs.at(-1).o === o) runs.at(-1).b = t;
      else runs.push({ o, a: t, b: t });
    }
    const color = (o) => (o ? C.offices : C['ship-inside']);
    if (runs.length === 1) return [{ ...w, color: color(runs[0].o) }];
    // split at the room corner nearest each change
    const corners = [...(zAxis ? edges.z : edges.x)].map((v) => (zAxis ? cz - v : v - cx));
    const cuts = runs.slice(1).map((r, i) => {
      const mid = (runs[i].b + r.a) / 2;
      return corners.reduce((p, q) => (Math.abs(q - mid) < Math.abs(p - mid) ? q : p));
    });
    const ends = [-L / 2, ...cuts, L / 2];
    return runs.map((r, i) => {
      const [a, b] = [ends[i], ends[i + 1]];
      const c = (a + b) / 2;
      const ops = (w.openings ?? []).filter((o) => o.along > a && o.along < b);
      for (const o of ops)
        if (o.along - o.width / 2 < a || o.along + o.width / 2 > b)
          throw new Error(`ferry: an opening straddles a wall's color change at ${cx}, ${cz}`);
      return {
        ...w,
        pos: zAxis ? [cx, y0, r3(cz - c)] : [r3(cx + c), y0, cz],
        size: [r3(b - a), ...w.size.slice(1)],
        color: color(r.o),
        openings: ops.map((o) => ({ ...o, along: r3(o.along - c) })),
      };
    });
  };
  n.push(
    ...roomWalls({
      rooms: wallRooms,
      openings,
      inside: C['ship-inside'],
      outside: C.offices,
      floor: FLOOR,
    }).flatMap(recolor),
  );

  // ---------------------------------------------------------------- slabs and roofs
  const holes = [...PLAN.collapses.map((c) => topPart(c.r, c.dir, COLLAPSE_HOLE))];
  // The upper floor: over the north block but the landside hall, the gallery and port
  // control. The wing is one storey but reclaim, which runs two.
  const gallery = [ATRIUM[0], ATRIUM[1], ATRIUM[2], GZ];
  const upperRects = [[18, 9, 28, 38.6], [28, 26, 48, 38.6], [48, 9, 78.3, 38.6], gallery, EAST];
  n.push(...union(upperRects, holes, G, U, FLOOR).map((b, k) => ided(`ferry-floor-${k + 1}`, b)));
  n.push(
    ...union([[0, 30, 18, 62], NORTH, gallery, EAST], [], UT, UT + 0.3, C.offices).map((b, k) =>
      ided(`ferry-roof-${k + 1}`, b),
    ),
  );
  n.push(
    ...union(
      [
        [0, 0, 18, 30],
        [0, 62, 18, 70.2],
      ],
      [],
      G,
      U,
      C.offices,
    ).map((b, k) => ided(`ferry-low-roof-${k + 1}`, b)),
  );
  // The departures hall's glazed gable (the image's glass roof) is the outside's
  // (port-ferry-exterior.mjs). The gate canopy along the south side, on columns; out of reach.
  const [ax0, , ax1, az1] = ATRIUM;
  n.push(
    ided('ferry-canopy', box(ax0 + 0.1, az1 + 0.1, EAST[2] + 0.3, WING[3], 3, 3.3, '#3d4148')),
  );
  for (let k = 0; k <= 6; k++) {
    const x = ax0 + 1.5 + (k * (EAST[2] - ax0 - 2)) / 6;
    n.push(ided(`ferry-canopy-column-${k + 1}`, box(x - 0.2, 69.5, x + 0.2, 69.9, 0, 3, steel)));
  }

  // ---------------------------------------------------------------- stairs and the collapse
  n.push(prefab('feature-stair-l', ...PLAN.stair.at, { id: 'ferry-stairs-landside' }));
  // The collapse: a slab of the upper floor fallen into the first-class lounge, walked up
  // into the squat (floor-collapse carries its own walking, a slab open underneath).
  for (const c of PLAN.collapses) {
    const [x0, z0, x1, z1] = c.r;
    const [along, across] = alongX(c.dir) ? [x1 - x0, z1 - z0] : [z1 - z0, x1 - x0];
    if (Math.abs(along - 7) > 1e-6 || Math.abs(across - 4) > 1e-6)
      throw new Error(`ferry: collapse ${c.k} must be 4 × 7 m for floor-collapse`);
    const [fx, fz] = {
      '+z': [(x0 + x1) / 2, z0],
      '-z': [(x0 + x1) / 2, z1],
      '+x': [x0, (z0 + z1) / 2],
      '-x': [x1, (z0 + z1) / 2],
    }[c.dir];
    n.push(
      prefab('floor-collapse', fx, fz, {
        id: `ferry-collapse-${c.k}`,
        ...(YAW[c.dir] ? { yaw: YAW[c.dir] } : {}),
      }),
    );
  }
  // The departures hall's stair onto the gallery: a free-standing feature stair (two flights
  // and a mid landing, both sides railed) climbing north to the gallery's edge; the gallery's
  // rail either side of its head.
  const [s0, s1] = STAIR_X;
  n.push(
    prefab('feature-stair-straight', (s0 + s1) / 2, GZ + 7.5, {
      id: 'ferry-stairs-hall',
      yaw: 180,
    }),
  );
  // The gallery's edge in the stairs' finish: glass between dark posts, a brass cap on each
  // run (it can be shot out: then it's a drop into the hall).
  const DARK = '#3d4148';
  const BRASS = '#c8a24b';
  let posts = 0;
  for (const [x0, x1] of [
    [ax0 + 0.15, s0 - 0.16],
    [s1 + 0.16, ax1 - 0.15],
  ]) {
    const k = Math.max(1, Math.round((x1 - x0) / 3.75));
    const xs = Array.from({ length: k + 1 }, (_, i) => x0 + ((x1 - x0) * i) / k);
    xs.forEach((x) =>
      n.push(
        ided(
          `ferry-gallery-post-${++posts}`,
          box(x - 0.125, GZ - 0.3, x + 0.125, GZ - 0.05, U, U + 1.06, DARK),
        ),
      ),
    );
    for (let i = 0; i < k; i++) {
      const [a, b] = [xs[i] + 0.125, xs[i + 1] - 0.125];
      n.push({
        type: 'glass',
        id: `ferry-gallery-glass-${posts}-${i + 1}`,
        pos: [r2((a + b) / 2), U, GZ - 0.175],
        size: [r2(b - a), 1],
        color: '#9fd0d8',
      });
    }
    n.push(
      ided(
        `ferry-gallery-cap-${posts}`,
        box(x0 - 0.16, GZ - 0.335, x1 + 0.16, GZ - 0.015, U + 1.06, U + 1.12, BRASS, {
          collide: false,
        }),
      ),
    );
  }
  // The arcade's columns under the gallery's edge.
  [21, 27, 39, 45, 51, 57].forEach((x, k) =>
    n.push(
      ided(
        `ferry-arcade-column-${k + 1}`,
        box(x - 0.25, GZ - 0.7, x + 0.25, GZ - 0.2, 0, G, C.offices),
      ),
    ),
  );

  // ---------------------------------------------------------------- furnishings (no loot)
  PLAN.floors.forEach((fl, f) => {
    const [yb] = floorY(f);
    fl.furn.forEach((piece, k) => {
      if (!piece) return; // a piece taken out: it keeps the ids after it, which loot goes by
      const [pf, x, z, yaw, extra = {}] = piece;
      let [px, pz, py] = [x, z, yaw];
      if (typeof x === 'string') [px, pz, py] = againstWall(pf, fl.rooms[z], x.slice(1), yaw);
      n.push(
        prefab(
          pf,
          r2(px),
          r2(pz),
          { id: `ferry-${f ? 'u' : 'g'}-${k + 1}-${pf}`, ...(py ? { yaw: py } : {}), ...extra },
          yb,
        ),
      );
    });
  });
  // On the walls: the crews' roster in dispatch, the muster notices in the drill room.
  n.push(prefab('crew-roster-board', 75.4, 17.09, { id: 'ferry-roster', yaw: 180 }));
  n.push(prefab('notice-board', 66.12, 24.4, { id: 'ferry-drill-notices', yaw: 90 }, 0.3));
  // the raft's mat
  n.push(ided('ferry-drill-mat', drawn(72.3, 19.4, 76.5, 23.6, 0.04, 0.05, '#3f5f6a')));
  // The ferry line office's cubicles: pinwheels of screens, a desk in each quarter.
  [
    [52.5, 14],
    [60.5, 13],
    [56.5, 21],
  ].forEach(([cx, cz], c) => {
    const id = (s) => `ferry-cubicle-${c + 1}-${s}`;
    n.push(prefab('office-screen', cx - 1.3, cz, { id: id('w') }));
    n.push(prefab('office-screen', cx + 1.3, cz, { id: id('e') }));
    n.push(prefab('office-screen', cx, cz - 1.3, { id: id('n'), yaw: 90 }));
    n.push(prefab('office-screen', cx, cz + 1.3, { id: id('s'), yaw: 90 }));
    for (const [k, sx, sz] of [
      ['ne', 1, -1],
      ['nw', -1, -1],
      ['se', 1, 1],
      ['sw', -1, 1],
    ])
      // the sitter's side away from the screen
      n.push(
        prefab('desk', cx + sx * 1.3, cz + sz * 0.6, {
          id: id(`desk-${k}`),
          yaw: sz < 0 ? 180 : 0,
        }),
      );
  });
  // The board room's table, the ferry model.
  n.push(ided('ferry-board-table', box(51, 32, 59, 35, U, U + 0.75, C.offices)));
  // Reclaim's carousels: a belt you jump onto round a fin at eye height, staggered down the
  // hall; the feed belt from baggage handling comes through the wall you vault over it through.
  n.push(prefab('baggage-carousel', 5, 40, { id: 'ferry-carousel-a' }));
  n.push(prefab('baggage-carousel', 13, 51.5, { id: 'ferry-carousel-b', yaw: 180 }));
  [57.92, 60.92, 63.92].forEach((z, k) =>
    n.push(prefab('conveyor-belt', 13, z, { id: `ferry-feed-belt-${k + 1}`, yaw: 90 })),
  );
  // the rubber curtain over the belt's way through, and a case that never reached it
  for (let k = 0; k < 6; k++)
    n.push(
      ided(
        `ferry-belt-curtain-${k + 1}`,
        drawn(12.22 + k * 0.265, 61.98, 12.45 + k * 0.265, 62.02, 1.55, 2.2, '#26282b'),
      ),
    );
  n.push(prefab('suitcase', 13, 58.6, { id: 'ferry-belt-suitcase', yaw: 80 }, 0.95));
  // the bags still going round (the user's notes: real ones to search, and few of them)
  const RED_CASE = { shell: '#6e3434', 'shell-dark': '#572929' };
  n.push(prefab('suitcase', 3.78, 41.9, { id: 'ferry-carousel-bag-1', yaw: 78 }, 0.46));
  n.push(prefab('duffle-bag', 6.22, 38.9, { id: 'ferry-carousel-bag-2', yaw: 70 }, 0.46));
  n.push(
    prefab(
      'suitcase',
      11.78,
      50.1,
      { id: 'ferry-carousel-bag-3', yaw: 105, colors: RED_CASE },
      0.46,
    ),
  );
  // Lost property's claims window: barred (a key room: in by its door only), a ledge under it.
  for (let k = 0; k < 13; k++) {
    const x = 12.675 + k * 0.154;
    n.push(
      ided(`ferry-claims-bar-${k + 1}`, box(x - 0.02, 20.98, x + 0.02, 21.02, 0.95, 1.95, DARK)),
    );
  }
  n.push(ided('ferry-claims-crossbar', box(12.6, 20.965, 14.6, 21.035, 1.45, 1.5, DARK)));
  n.push(ided('ferry-claims-ledge', box(12.6, 20.62, 14.6, 20.9, 0.88, 0.94, wood)));
  // The first-aid room's signs, over its ways in: a white cross on green.
  for (const [k, axis, c, at] of [
    ['corridor', 'z', 6.1, 25],
    ['reclaim', 'x', 30.1, 3],
  ]) {
    const plate = (id, u, v, d0, d1, color) =>
      n.push(
        ided(
          `ferry-first-aid-${k}-${id}`,
          axis === 'z'
            ? drawn(c + d0, at - u, c + d1, at + u, 2.8 - v, 2.8 + v, color)
            : drawn(at - u, c + d0, at + u, c + d1, 2.8 - v, 2.8 + v, color),
        ),
      );
    plate('board', 0.3, 0.3, 0, 0.04, '#2f7a4f');
    plate('cross-v', 0.07, 0.21, 0.04, 0.05, '#f2f2ee');
    plate('cross-h', 0.21, 0.07, 0.04, 0.052, '#f2f2ee');
  }
  [
    [9, 41],
    [9, 52],
  ].forEach(([x, z], k) =>
    n.push(
      ided(
        `ferry-reclaim-column-${k + 1}`,
        box(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, UT, C.offices),
      ),
    ),
  );

  // ---------------------------------------------------------------- finishes and signs
  // The public halls' floors: the approved stone field with tile lines every 3 m (each layer
  // 0.01 m over the one below, drawn); reclaim in a darker rubber.
  const STONE = '#cfc8b9';
  const TILE = '#b7b0a2';
  const finish = (k, [x0, z0, x1, z1], color, lines) => {
    n.push(ided(`ferry-finish-${k}`, drawn(x0, z0, x1, z1, 0.04, 0.05, color)));
    if (!lines) return;
    let i = 0;
    for (let x = Math.ceil((x0 + 0.5) / 3) * 3; x < x1 - 0.5; x += 3)
      n.push(
        ided(`ferry-finish-${k}-x${++i}`, drawn(x - 0.03, z0, x + 0.03, z1, 0.05, 0.06, TILE)),
      );
    for (let z = Math.ceil((z0 + 0.5) / 3) * 3; z < z1 - 0.5; z += 3)
      n.push(
        ided(`ferry-finish-${k}-z${++i}`, drawn(x0, z - 0.03, x1, z + 0.03, 0.06, 0.07, TILE)),
      );
  };
  finish(
    'departures',
    [ATRIUM[0] + 0.1, ATRIUM[1] + 0.1, ATRIUM[2] - 0.1, ATRIUM[3] - 0.1],
    STONE,
    true,
  );
  finish('landside', [28.1, 9.1, 47.9, 25.9], STONE, true);
  finish('reclaim', [0.1, 30.1, 17.9, 61.9], '#8f8a80', false);
  finish('first-aid', [0.1, 20.1, 5.9, 29.9], '#b9c4bf', false);
  // The upper corridor's carpet runner.
  n.push(ided('ferry-runner', drawn(18.3, 26.95, 78, 28.05, U, U + 0.01, '#5a3a40')));
  // The departures hall's south wall: a frosted band at eye height inside (drawn; the wall
  // is solid, as frosted glass would be), so it reads as harbor glazing but sees nothing.
  let mull = 0;
  let band = 0;
  for (const [x0, x1] of [
    [18.3, 28.5],
    [31.5, 50.5],
    [53.5, 63.1],
  ]) {
    n.push(
      ided(
        `ferry-frost-${++band}`,
        drawn(x0, ATRIUM[3] - 0.13, x1, ATRIUM[3] - 0.115, 0.9, 2.7, '#d7e1e2'),
      ),
    );
    for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / Math.round((x1 - x0) / 2.5))
      n.push(
        ided(
          `ferry-frost-mullion-${++mull}`,
          drawn(x - 0.04, ATRIUM[3] - 0.15, x + 0.04, ATRIUM[3] - 0.11, 0.85, 2.75, DARK),
        ),
      );
  }
  // Wayfinding: hanging signs keyed by color (gates amber, arrivals teal, tickets and
  // departures the line's teal, the café brown).
  const sign = (k, x, y, z, yaw, accent) =>
    n.push(
      prefab(
        'wayfinding-sign',
        x,
        z,
        { id: `ferry-sign-${k}`, ...(yaw ? { yaw } : {}), colors: { accent } },
        y,
      ),
    );
  sign('gate-1', 30, 3.3, 63.3, 0, '#d9a441');
  sign('gate-2', 52, 3.3, 63.3, 0, '#d9a441');
  sign('arrivals', 19.8, 3.2, 56, 90, '#3f8a7a');
  sign('cafe', 61.6, 3.2, 50, 90, '#8a5a3a');
  sign('departures', 31, 3.3, 27, 0, '#1f6f78');
  sign('tickets', 28.6, 3.0, 13.75, 90, '#1f6f78');
  sign('way-out', 10.5, 3.3, 11.4, 0, '#3f8a7a');
  sign('landside', 38, 3.6, 10.2, 0, '#1f6f78');

  // ---------------------------------------------------------------- the annex
  // The harbor depot (the user's call: tactically meaningful, verticality, loot and quest
  // spots): the garage, where the harbor's workboat is up on a cradle for repair under a
  // steel mezzanine with the parts cage on it, and the harbor stores, where a raised stores
  // office overlooks the rack aisles and the spares store is locked behind its counter. The
  // two halls loop (the old opening and a breach), the stores have a loading door to the yard.
  const NX0 = 80.55;
  const NX1 = 141.3;
  const NZ0 = 12.6;
  const NZ1 = 68.85;
  const BAYX = 108.4; // the garage's east wall
  const NZS = 54.6; // the stores' south wall
  const NH = 5.5;
  const MESSX = 117.4; // between the depot office and its mess
  const LAMPZ = 61.2; // the lamp shop's south wall
  const DIVEX = 135.4; // between the dive store and the wet room
  const MZ = 3.2; // the mezzanines' floors
  const door = (name) => ({ color: steel, name });
  const win = (axis, c, at, w, y = 1, h = 1.4) => ({ axis, c, at, w, y, h, glass });
  const annex = [
    { r: [NX0, NZ0, BAYX, NZ1], yb: 0, yt: NH }, // the garage
    { r: [BAYX, NZ0, NX1, NZS], yb: 0, yt: NH }, // the stores
    { r: [BAYX, NZS, MESSX, NZ1], yb: 0, yt: NH }, // the depot office
    { r: [MESSX, NZS, 126.4, NZ1], yb: 0, yt: NH }, // the depot's mess
    { r: [126.4, NZS, NX1, LAMPZ], yb: 0, yt: NH }, // the lamp shop
    { r: [126.4, LAMPZ, DIVEX, NZ1], yb: 0, yt: NH }, // the dive store
    { r: [DIVEX, LAMPZ, NX1, NZ1], yb: 0, yt: NH }, // the wet room
    { r: [133, 44, NX1, NZS], yb: 0, yt: 3 }, // the spares store, inside the stores
    { r: [129, NZ0, NX1, 22], yb: MZ, yt: NH }, // the stores office, on its mezzanine
  ];
  const annexOpenings = [
    // the garage: open north and south, a door west to the alley
    { axis: 'x', c: NZ0, at: 94.4, w: 5, y: 0, h: 4.4 },
    { axis: 'x', c: NZ1, at: 94.4, w: 5, y: 0, h: 4.4 },
    { axis: 'z', c: NX0, at: 22.6, w: 1.2, y: 0, h: 2.2, door: door('Annex west') },
    // the stores: from the garage twice (the opening and a breach), out east, the loading door
    { axis: 'z', c: BAYX, at: 28.6, w: 3, y: 0, h: 3 },
    { axis: 'z', c: BAYX, at: 45, w: 3.4, y: 0, h: 2.9 },
    { axis: 'z', c: NX1, at: 28.6, w: 1.4, y: 0, h: 2.2, door: door('Harbor stores east') },
    { axis: 'x', c: NZ0, at: 118, w: 4, y: 0, h: 4 },
    // the depot office: off the stores and the garage; the mess: off the stores and the office;
    { axis: 'x', c: NZS, at: 122, w: 1, y: 0, h: 2.1, door: door('Depot mess') },
    { axis: 'z', c: MESSX, at: 62, w: 1, y: 0, h: 2.1, door: door('Depot office mess') },
    { axis: 'x', c: NZS, at: 113.4, w: 1, y: 0, h: 2.1, door: door('Annex office') },
    { axis: 'z', c: BAYX, at: 62, w: 1, y: 0, h: 2.1, door: door('Annex office garage') },
    // over every eye, as they face the South extraction
    win('x', NZ1, 113, 3, 3.4, 1),
    win('x', NZ1, 122, 3, 3.4, 1),
    { axis: 'x', c: NZS, at: 130.5, w: 1, y: 0, h: 2.1, door: door('Lamp shop') },
    // the lamp shop out east to the lane, and through the divers' rooms round to the mess
    { axis: 'z', c: NX1, at: 58.7, w: 1.2, y: 0, h: 2.2, door: door('Lamp shop east') },
    { axis: 'x', c: LAMPZ, at: 130, w: 1, y: 0, h: 2.1, door: door('Dive store') },
    { axis: 'x', c: LAMPZ, at: 139.4, w: 1, y: 0, h: 2.1, door: door('Wet room') },
    { axis: 'z', c: DIVEX, at: 66.9, w: 1, y: 0, h: 2.1, door: door('Dive store wet room') },
    { axis: 'z', c: 126.4, at: 64.2, w: 1, y: 0, h: 2.1, door: door('Dive store mess') },
    win('z', NX1, 56, 1.6),
    win('z', NX1, 63.6, 1.6),
    // the spares store: one door (a key room) and its issue window onto the aisles, barred (below)
    {
      axis: 'z',
      c: 133,
      at: 50,
      w: 1,
      y: 0,
      h: 2.1,
      door: { ...door('Spares store'), key: SPARES_KEY },
    },
    { axis: 'x', c: 44, at: 137, w: 3, y: 1, h: 1.2 },
    // the stores office: its door off the landing, glass over the aisles
    { axis: 'z', c: 129, at: 19.5, w: 1, y: MZ, h: 2.1, door: door('Stores office') },
    win('z', 129, 15, 3, MZ + 0.9, 1.3),
    win('x', 22, 135.5, 9, MZ + 0.9, 1.3),
  ];
  n.push(
    ...roomWalls({
      rooms: annex,
      openings: annexOpenings,
      inside: C['ship-inside'],
      outside: ANNEX_WALL,
      floor: '#85827b',
    }),
  );
  // its ceiling; the outside puts two shed gables on it (port-ferry-exterior.mjs)
  n.push(
    ided('annex-roof', box(NX0 - 0.3, NZ0 - 0.3, NX1 + 0.3, NZ1 + 0.3, NH, NH + 0.3, ANNEX_WALL)),
  );
  // broken block, the walls' own color rather than the prefab's brick
  n.push(
    prefab('wall-breach', BAYX, 45, {
      id: 'annex-breach',
      yaw: 90,
      colors: { brick: '#aaa598', 'brick-dark': '#8c877c' },
    }),
  );
  // the spares store's ceiling (its top is out of reach)
  n.push(
    ided('annex-spares-ceiling', box(133.1, 44.1, NX1 - 0.1, NZS - 0.1, 3, 3.15, C['ship-inside'])),
  );
  const RAIL_C = '#3d4148';
  // The bars in its issue window (the user's call: nobody gets in without the key).
  for (let k = 0; k < 20; k++) {
    const x = 135.575 + k * 0.15;
    n.push(
      ided(`annex-spares-bar-${k + 1}`, box(x - 0.02, 43.98, x + 0.02, 44.02, 1, 2.2, RAIL_C)),
    );
  }
  for (const [k, y] of [
    [1, 1.35],
    [2, 1.8],
  ])
    n.push(
      ided(`annex-spares-crossbar-${k}`, box(135.5, 43.965, 138.5, 44.035, y, y + 0.05, RAIL_C)),
    );
  // The garage's mezzanine along its west wall, on columns, up a stair at its south end,
  // railed but for a gap over the floor (the quick way down: a 3.2 m drop).
  n.push(ided('annex-mezz', box(NX0 + 0.1, 18, 86.4, 50, MZ - 0.2, MZ, steel)));
  [20, 26, 32, 38, 44, 49.6].forEach((z, i) =>
    n.push(
      ided(`annex-mezz-col-${i + 1}`, box(86.1, z - 0.125, 86.35, z + 0.125, 0, MZ - 0.2, RAIL_C)),
    ),
  );
  n.push(ided('annex-mezz-rail-n', box(NX0 + 0.1, 18, 86.4, 18.1, MZ, MZ + 1.05, RAIL_C)));
  n.push(ided('annex-mezz-rail-e1', box(86.3, 18.1, 86.4, 29.5, MZ, MZ + 1.05, RAIL_C)));
  n.push(ided('annex-mezz-rail-e2', box(86.3, 31.5, 86.4, 50, MZ, MZ + 1.05, RAIL_C)));
  n.push(ided('annex-mezz-rail-s', box(82.6, 49.9, 86.3, 50, MZ, MZ + 1.05, RAIL_C)));
  n.push({
    type: 'stairs',
    id: 'annex-mezz-stairs',
    color: steel,
    pos: [81.5, 0, 52.6],
    yaw: 180,
    size: [1.5, MZ, 5.2],
  });
  // A stair's open side: the kit's railing, meeting the mezzanine's rail at its top.
  const stairRail = (id, x, zFoot, zTop) =>
    n.push(...railing(id, [x, zFoot], [x, zTop], 0, RAIL_C, MZ));
  stairRail('annex-mezz-stairs-rail', 82.42, 55.2, 50.05);
  // The stores office's mezzanine in the north-east corner, its landing and stair west of it.
  n.push(ided('annex-office-deck', box(126.5, NZ0 + 0.1, NX1 - 0.1, 22, MZ - 0.2, MZ, steel)));
  for (const [x, z] of [
    [126.7, 21.8],
    [133.5, 21.8],
    [140.2, 21.8],
  ])
    n.push(
      ided(
        `annex-office-col-${x}`.replace('.', '-'),
        box(x - 0.125, z - 0.125, x + 0.125, z + 0.125, 0, MZ - 0.2, RAIL_C),
      ),
    );
  n.push(ided('annex-office-rail-w1', box(126.5, NZ0 + 0.1, 126.6, 15, MZ, MZ + 1.05, RAIL_C)));
  n.push(ided('annex-office-rail-w2', box(126.5, 16.5, 126.6, 22, MZ, MZ + 1.05, RAIL_C)));
  n.push(ided('annex-office-rail-s', box(128.3, 21.9, 129, 22, MZ, MZ + 1.05, RAIL_C)));
  n.push({
    type: 'stairs',
    id: 'annex-office-stairs',
    color: steel,
    pos: [127.3, 0, 24.6],
    yaw: 180,
    size: [1.4, MZ, 5.2],
  });
  stairRail('annex-office-stairs-rail-w', 126.43, 27.2, 22.05);
  stairRail('annex-office-stairs-rail-e', 128.17, 27.2, 22.05);

  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(name, x, z, { id, yaw, ...extra }, y));
  // The garage: the workboat on its cradle (its scaffold on the mezzanine's side), the truck in
  // at the north door, the benches and machines along the east wall.
  put('workboat-cradle', 90, 44, 'annex-workboat', 180);
  put('openable-truck', 94.4, 22, 'annex-truck', 0, 0.45);
  put('workbench', 107.87, 36, 'annex-bench-1', -90);
  put('workbench', 107.87, 40, 'annex-bench-2', -90);
  put('engine-stand', 104, 38, 'annex-engine', 20);
  put('hydraulic-press', 107.9, 20, 'annex-press', -90);
  put('tool-chest', 107.9, 23.2, 'annex-tool-chest-1', -90);
  put('lathe', 107.8, 52, 'annex-lathe', -90);
  put('milling-machine', 107.55, 56.5, 'annex-mill', -90);
  put('wood-pallet-large', 84.4, 58.6, 'annex-pallet-1');
  put('wood-pallet-boxes', 87.4, 62.6, 'annex-pallet-2', 10);
  // the south end, east of the lane to the big door: the navigation buoys in for paint, an
  // anchor, and the survey boat on her trailer; west of it, the inflatables and the pots
  put('boat-on-trailer', 102, 52.6, 'annex-survey-boat', 90);
  put('mooring-buoy', 99.6, 66, 'annex-buoy-1', 20);
  put('mooring-buoy', 102.2, 66.6, 'annex-buoy-2', 65);
  put('mooring-buoy', 100.6, 63, 'annex-buoy-3', 110);
  put('ship-anchor', 105.6, 66.2, 'annex-anchor', 35);
  put('spill-pallet-drums', 98.8, 59.6, 'annex-paint-drums', 8);
  put('toolbox', 102.6, 62.6, 'annex-paint-toolbox', 25);
  put('ship-propeller', 106.9, 48.4, 'annex-propeller', -80);
  put('rope-coil-pallet', 103.6, 58.2, 'annex-rope', -6);
  put('dinghy-rack', 81.6, 65.4, 'annex-dinghies', 90);
  put('crab-pot-stack', 85.2, 67.6, 'annex-pots');
  put('cable-drum', 102.4, 32.6, 'annex-drum-2');
  // under the mezzanine: shelving, tires, cable drums
  for (const [i, z] of [
    [1, 30],
    [2, 31.2],
    [3, 38],
    [4, 39.2],
  ])
    put('metal-shelving', NX0 + 0.43, z, `annex-under-shelf-${i}`, 90);
  put('truck-tire-1', 84.2, 34.5, 'annex-tire-1', 0, 0.4);
  put('truck-tire-1', 84.2, 36.6, 'annex-tire-2', 0, 0.4);
  put('cable-drum-small', 84, 42.5, 'annex-drum-1');
  // the parts cage on the mezzanine: bars on its open sides, the gap at its south-east corner
  put('steel-bar-fence', 82.6, 26.5, 'annex-cage-s', 0, MZ);
  put('steel-bar-fence', 84.75, 19.75, 'annex-cage-e1', 90, MZ);
  put('steel-bar-fence', 84.75, 23.0, 'annex-cage-e2', 90, MZ);
  put('metal-shelving', NX0 + 0.43, 20, 'annex-cage-shelf-1', 90, MZ);
  put('metal-shelving', NX0 + 0.43, 21.2, 'annex-cage-shelf-2', 90, MZ);
  put('metal-cabinet', 82.6, 18.53, 'annex-cage-cabinet', 0, MZ);
  // along the mezzanine: shelving on the wall, spares
  put('metal-shelving', NX0 + 0.43, 34, 'annex-mezz-shelf-1', 90, MZ);
  put('metal-shelving', NX0 + 0.43, 35.2, 'annex-mezz-shelf-2', 90, MZ);
  put('stock-cartons', 83.5, 44, 'annex-mezz-cartons', 10, MZ);
  // The stores: the loading bay inside the yard door, rack rows with their gaps staggered,
  // cable drums standing in the aisles, pallets under the office's deck.
  put('forklift', 116, 18, 'annex-forklift', 0);
  put('pallet-stack-double', 117.7, 20, 'annex-bay-stack', 4);
  put('wood-pallet-boxes', 122.5, 15, 'annex-bay-1', 5);
  put('stock-wrapped', 111, 15, 'annex-bay-2');
  put('stock-wrapped', 111, 16.3, 'annex-bay-3', 8);
  for (const [i, x, z] of [
    [1, 131, 14.5],
    [2, 139.2, 14.8],
    [3, 139.5, 19.5],
  ])
    put('wood-pallet-boxes', x, z, `annex-under-office-${i}`, i * 11);
  // Each row its own stock (the user's call: they mustn't repeat): safety gear and cartons,
  // steel and engine parts, deck gear, drums.
  const S = (k) => `warehouse-rack-stocked-${k}`;
  const RACKS = [
    [S(1), 'liferaft-rack', S(4), 'carton-flow-rack', S(5), 'liferaft-rack', S(2), S(6)],
    [
      'steel-stock-rack',
      S(7),
      'steel-stock-rack',
      S(3),
      S(6),
      'drum-rack',
      S(1),
      S(5),
      'battery-rack',
    ],
    [S(2), 'drum-rack', S(7), 'warehouse-rack-low-beam', S(4), 'steel-stock-rack'],
    [S(5), 'carton-flow-rack', S(3), 'liferaft-rack', S(1)],
  ];
  [
    [31, [111.5, 114.4, 117.3, 123.1, 126.0, 128.9, 134.7, 137.6]],
    [37, [110.0, 112.9, 118.7, 121.6, 124.5, 130.3, 133.2, 136.1, 139.0]],
    [43, [113.5, 116.4, 119.3, 122.2, 128.0, 130.9]],
    [49, [111.5, 114.4, 120.2, 123.1, 126.0]],
  ].forEach(([z, xs], r) =>
    xs.forEach((x, k) => put(RACKS[r][k], x, z, `annex-rack-${r + 1}-${k + 1}`)),
  );
  // pallets stacked two high inside the breach, so no line runs from the garage's far corner
  // across the aisles (the racks' stock is under eye height: cover crouched, a view standing)
  put('pallet-stack-double', 110.9, 42.2, 'annex-breach-stack-1');
  put('pallet-stack-double', 110.9, 47.6, 'annex-breach-stack-2', 8);
  put('pallet-stack-double', 115.2, 44.15, 'annex-aisle-stack', -4);
  // and one dropped on the line between the stores' east door and the garage, so the doors
  // don't face each other down an open aisle
  put('pallet-stack-double', 122, 27.6, 'annex-door-stack-1', 3);
  put('pallet-stack-double', 123.3, 28.55, 'annex-door-stack-2', -5);
  put('pallet-stack-double', 122.2, 29.55, 'annex-door-stack-3', 2);
  put('cable-drum', 128.2, 34, 'annex-aisle-drum-1');
  put('cable-drum', 116, 40, 'annex-aisle-drum-2');
  put('cable-drum', 125.5, 46, 'annex-aisle-drum-3');
  // the spares store: shelving round its walls, the issue counter inside its window
  put('metal-shelving', 140.8, 46.5, 'annex-spares-shelf-1', -90);
  put('metal-shelving', 140.8, 47.7, 'annex-spares-shelf-2', -90);
  put('metal-shelving', 140.8, 51.5, 'annex-spares-shelf-3', -90);
  put('metal-cabinet', 137, 54.07, 'annex-spares-cabinet', 180);
  // duty-free's register on its counter, facing the clerk
  put('cash-register', 36, 37.4, 'ferry-df-till', -90, 1.02);
  // out of reach of the window
  put('issue-counter', 136, 47.6, 'annex-spares-counter', 180);
  // goods in, under the office: what's landed is weighed, checked off and put on the racks
  put('packing-bench', 134.6, 13.3, 'annex-goods-bench');
  put('platform-scale', 131.2, 18.3, 'annex-goods-scale', 90);
  put('drum-rack', 134.2, 17, 'annex-goods-drums', 90);
  put('rope-coil-pallet', 136.4, 17.6, 'annex-goods-rope', 12);
  put('pallet-jack', 131, 16.2, 'annex-goods-jack', 35);
  for (const [k, x, yaw] of [
    [1, 135.2, 0],
    [2, 136.3, 6],
    [3, 137.4, -3],
  ])
    put('roll-cage', x, 20.9, `annex-goods-cage-${k}`, yaw);
  // the stores office: the clerk's desk at the glass, files
  put('metal-desk', 135.5, 20.9, 'annex-office-desk-2', 180, MZ);
  put('metal-cabinet', 133, 13.03, 'annex-office-cabinet', 0, MZ);
  // the buyer's desk across from the clerk's, the stock plans, a sitting corner
  put('desk-with-lamp', 138.9, 20.9, 'annex-office-desk-3', 180, MZ);
  put('floor-rug', 134.8, 17, 'annex-office-rug', 0, MZ, {
    colors: { rug: '#5a5348', border: '#8f8a80' },
  });
  put('ops-table', 134.82, 17, 'annex-office-plans', 0, MZ);
  put('monitor-desk', 136.2, 13.5, 'annex-office-radio', 0, MZ);
  for (const [k, z] of [
    [1, 14.4],
    [2, 15],
  ])
    put('filing-cabinet', 140.85, z, `annex-office-files-${k + 1}`, -90, MZ);
  put('couch', 140.7, 17.6, 'annex-office-couch', -90, MZ);
  put('metal-shelving', 130.4, 12.98, 'annex-office-shelf', 0, MZ);
  put('water-cooler', 129.4, 17.6, 'annex-office-water', 90, MZ);
  put('open-laptop', 135.2, 20.85, 'annex-office-laptop', 180, MZ + 0.78);
  put('paper-stacks', 136.1, 20.9, 'annex-office-papers', 10, MZ + 0.78);
  // the depot office: two desks, the job board, the drawings laid out
  put('metal-desk', 113, 65.1, 'annex-office-desk', 180);
  put('desk-with-lamp', 116.5, 57.4, 'annex-office-desk-4', -90);
  put('ops-table', 112.6, 60.6, 'annex-office-drawings', 90);
  put('notice-board', 117.25, 65.5, 'annex-office-jobs', -90);
  put('metal-shelving', 116.99, 67.4, 'annex-office-shelf-2', -90);
  put('filing-cabinet', 109, 58.2, 'annex-office-files-5', 90);
  put('metal-cabinet', 108.95, 66.4, 'annex-office-cabinet-2', 90);
  put('couch', 110.6, 55.3, 'annex-office-couch-2');
  put('potted-plant', 108.95, 55.2, 'annex-office-plant');
  // the mess: the crew's lockers by the door, the kitchen, two tables
  put('locker-bank', 117.8, 56.2, 'annex-mess-lockers', 90);
  put('locker-bench', 119, 56.2, 'annex-mess-bench', 90);
  put('kitchen-run', 125.95, 60, 'annex-mess-kitchen', -90);
  put('fridge-v2', 125.6, 62.2, 'annex-mess-fridge', -90);
  put('vending-machine', 125.85, 57.6, 'annex-mess-vending', -90);
  put('table-and-chairs', 120.4, 60, 'annex-mess-table-1', 4);
  put('table-and-chairs', 122.6, 64.4, 'annex-mess-table-2', -8);
  put('couch', 119.6, 68.2, 'annex-mess-couch', 180);
  put('tv-unit', 117.8, 65.4, 'annex-mess-tv', 90);
  put('filing-cabinet', 109, 57.6, 'annex-office-files', 90);
  // the lamp shop: the harbor's lights in for repair, a lighthouse's lens on its stand mid-floor
  put('harbor-lens', 134, 57.6, 'annex-lens');
  put('workbench', 127.02, 57.6, 'annex-lamp-bench', 90);
  put('tool-chest', 128.4, 55, 'annex-tool-chest');
  put('metal-desk', 136, 60.68, 'annex-workbench', 180);
  put('battery-rack', 133, 60.66, 'annex-lamp-batteries', 180);
  put('metal-shelving', 138.5, 54.99, 'annex-lamp-shelf-1');
  put('metal-shelving', 139.7, 54.99, 'annex-lamp-shelf-2');
  put('mooring-buoy', 137.9, 57.3, 'annex-lamp-buoy', 40);
  // the dive store: the decompression chamber across the view from the mess to the wet room
  put('dive-chamber', 131.1, 65.2, 'annex-chamber', 180);
  put('dive-bottle-rack', 129, 68.4, 'annex-dive-bottles', 180);
  put('metal-desk', 133.6, 68.34, 'annex-dive-desk', 180);
  put('metal-cabinet', 133.4, 61.63, 'annex-dive-cabinet');
  put('footlocker', 126.9, 62.1, 'annex-dive-locker', 90);
  // the wet room: the suits, where divers change, the compressor, a sink
  put('freezer-suit-rail', 138, 68.46, 'annex-dive-suits', 180);
  put('changing-bench', 138.3, 65.2, 'annex-dive-changing', 90);
  put('dive-compressor', 136.5, 61.72, 'annex-dive-compressor');
  put('steel-sink', 140.87, 66, 'annex-dive-sink', -90);
  // the key rooms' keys
  for (const [key, spot, x, y, z] of KEY_SPOTS(U, MZ))
    n.push({
      type: 'lootSpawn',
      id: `${key}-${spot}`,
      pos: [x, y, z],
      lootTable: key,
      oneOf: key,
      chance: 0.5,
    });
  return n;
}
