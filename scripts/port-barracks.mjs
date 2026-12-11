// The Port's Dorms (roadmap PT-9; the image's Worker Barracks), used by gen-port.mjs: the
// image's three long blocks round a courtyard. Each block is built in its own frame (x along
// its length, z across it with +z to the courtyard, origin at its middle on the ground) and
// turned to the image's angle.
//
// Workers' housing laid out for tactical play (the user's call: no two rooms alike, no
// corridor of identical cells, no military bunks). Every floor is hand-laid rooms of
// different sizes and the links between them, so each block plays its own way:
// - North block, the common block: kitchen and dining split by a serving hatch you vault,
//   a central hall split by a stair core standing in its middle, the warden's office as a pass-through to the infirmary, which a vault port from
//   the rec room also reaches. Three stairs and a collapsed floor at the east end.
// - South block, the flats block: ground flats each with their own courtyard door, knocked
//   through to one another, against the corridor; upstairs, rooms knocked through into each
//   other, a slow covered route against the corridor. An outside stair up the west end to a
//   doorway is its back way up. A collapsed floor drops from the upstairs games room into a
//   wrecked common room; a locker-room maze below the card room.
// - West block, the mess block: the mess hall is the big open fight (columns, tables, the
//   serving line), and a collapse comes down into it from the squat upstairs. Upstairs
//   bookcases split the lounge; the north end flat is a dead end on purpose.
//
// Link types (TYPES): doors and gaps the AI walks; breaches (holes knocked through, the AI
// walks them; `big` ones dressed with the wall-breach prefab); ports and hatches are
// waist-high holes you vault, so the AI can't follow (level-design.md 7) and they also make
// peeks. Collapses are a slab fallen onto the floor below as a ramp the AI walks; the hole
// over it is only its upper part, so every edge drops onto the ramp (under 2.7 m).
//
// Loot: scripts/port-loot.mjs.
import { box, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { DORM_LOOK } from './port-dorms-exterior.mjs';

const ided = (id, node) => ({ id, ...node });
export const G = 3.4; // the ground floor's ceiling
export const U = 3.6; // the upper floor
export const UT = 7; // its ceiling, the roof
const RAIL = 1.1;
// The stair core prefab (content/prefabs/dorm-stair-core.json): origin on the floor at the
// middle of the flight's foot, climbing +z; walls 1.05 out either side, its head 0.15 behind
// the foot and the panel under the top step to 6.12. A floor to floor of U and a ceiling at
// UT are built into it.
export const CORE = 'dorm-stair-core';
const CORE_HALF = 1.05;
const CORE_BACK = -0.15;
const CORE_TOP = 6.12;
// The stairwell prefab (content/prefabs/dorm-stair-u.json): a U of two flights walled in on
// three sides, its origin at the middle of its front, going in +z. You enter and leave by the
// front on both floors, so it backs into a room's corner with no floor left round it.
export const STAIR_U = 'dorm-stair-u';
const U_HALF = 1.525;
const U_DEPTH = 4.22;
// The floors' finish (the user's call: not the green deck).
export const FLOOR = '#8a8478';
// The south block's outside stair: its landing's z span (against the west end wall, the
// doorway in its middle) and the flight's run, which climbs −z onto it.
const STAIR = { landing: [-1, 1.5], run: 6 };
const DORM_STEEL = '#3d4148'; // rails
// A collapse's hole starts this far up its ramp: the surface there is 0.9 m, so a head going
// up the slope clears the slab's edge (at 0.4 the capsule caught on it), and every edge of
// the hole drops under 2.7 m onto the ramp.
export const COLLAPSE_HOLE = 0.25;

/** Openings by type, sizes relative to the floor: w wide, from y up h. */
export const TYPES = {
  door: { w: 1, h: 2.1, leaf: true },
  odoor: { w: 1.4, h: 2.3, leaf: true }, // outside doors
  doorway: { w: 1.2, h: 2.2 }, // an open doorway (no door) in an outside wall
  gap: { w: 1.2, h: 2.1 }, // a doorway without its door
  arch: { w: 2.4, h: 2.4 },
  breach: { w: 1.3, h: 2 }, // knocked through: the AI walks it
  big: { w: 3.4, h: 2.9, dress: 'wall-breach' },
  port: { w: 1, y: 0.85, h: 1 }, // vault through: player only
  hatch: { w: 2, y: 0.95, h: 1 }, // a serving hatch: vault through, player only
};

/**
 * Each block's plan. Rooms: id → [x0, z0, x1, z1, kind, { noWin }] (kind 'stairs' gets no
 * windows). out: [room, side, at, type] (side n −z, s +z, w −x, e +x). links: [a, b, type,
 * at, w?] through their shared wall. furn: [prefab, x, z, yaw]. Stairs: a stair core with its
 * foot [x, z] (the middle of the flight's foot) and dir the way it climbs. Collapses: r
 * [x0, z0, x1, z1] the ramp's footprint and dir the way it climbs.
 */
export function plans(X, Z) {
  return {
    bn: {
      stairs: [
        { k: 'w', foot: [-25.155, 6.25], dir: '-x', u: true },
        { k: 'hall', foot: [-9.5, 0], dir: '+x' },
        { k: 'e', foot: [18.68, -6.25], dir: '+x', u: true },
      ],
      collapses: [{ k: 'e', r: [24.2, -4.5, 26.6, 1.5], dir: '+z' }],
      floors: [
        {
          rooms: {
            sw: [-X, -Z, -23.5, Z, 'stairs'],
            kit: [-23.5, -Z, -14, -1.5, 'kitchen', { noWin: ['n'] }],
            din: [-23.5, -1.5, -14, Z, 'dining'],
            hall: [-14, -Z, 2, Z, 'hall'],
            off: [2, -Z, 8, -1, 'office'],
            rec: [2, -1, 12, Z, 'rec'],
            inf: [8, -Z, 17, -1, 'infirmary'],
            lau: [12, -1, 17, Z, 'laundry'],
            se: [17, -Z, 23, Z, 'stairs'],
            gar: [23, -Z, X, Z, 'store'],
          },
          out: [
            ['sw', 'w', -5, 'odoor'],
            ['hall', 's', -2, 'odoor'],
            ['se', 's', 19, 'odoor'],
            ['gar', 'e', -1, 'odoor'],
          ],
          links: [
            ['sw', 'kit', 'door', -5],
            ['sw', 'din', 'gap', 3.5],
            ['kit', 'din', 'hatch', -19],
            ['kit', 'din', 'door', -15.3],
            ['kit', 'hall', 'door', -5],
            ['din', 'hall', 'big', 4.5],
            ['hall', 'off', 'door', -4.5],
            ['hall', 'rec', 'arch', 4],
            ['off', 'inf', 'door', -4],
            ['rec', 'inf', 'port', 10],
            ['inf', 'lau', 'door', 15],
            ['rec', 'lau', 'door', 5],
            ['inf', 'se', 'door', -3],
            ['lau', 'se', 'gap', 4],
            ['se', 'gar', 'door', -4],
          ],
          furn: [
            ['mall-bench', -25.3, -7.3, 0],
            ['kitchen-run', -21.6, -7.455, 0],
            ['kitchen-run', -19.1, -7.455, 0],
            ['fridge-v2', -16.6, -7.075, 0],
            ['prep-table', -20.4, -4.4, 0],
            ['table-and-chairs', -20.5, 4.3, 0],
            ['table-and-chairs', -17, 1.4, 90],
            ['vending-machine', -22.95, 0, 90],
            ['couch', -17.5, 7.325, 180],
            ['vending-machine', -12.2, -7.325, 0],
            ['vending-machine', -11.1, -7.325, 0],
            [],
            ['vending-machine', 1.45, 6.9, -90],
            ['mall-bench', -6, -7.3, 0],
            ['table-and-chairs', -1, -4.5, 0],
            ['desk', 5, -7.375, 0],
            ['office-chair', 5, -6.4, 180],
            ['filing-cabinet', 3, -1.56, 180],
            [],
            ['metal-cabinet', 7.47, -1.8, -90],
            ['pool-table', 7.5, 3.6, 0],
            ['foosball-table', 4.2, 6.6, 0],
            ['arcade-cabinet', 11.45, 0.6, -90],
            ['arcade-cabinet', 11.45, 1.5, -90],
            ['couch', 3.2, 1.3, 90],
            ['exam-bed', 10, -6.78, 0],
            ['exam-bed', 12.3, -6.78, 0],
            ['exam-bed', 14.6, -6.78, 0],
            ['medicine-cabinet', 16.75, -5.5, -90],
            ['medical-crate', 12.5, -3.2, 0],
            ['crash-cart', 13.4, -1.45, 180],
            [],
            ['metal-shelving', 12.38, 1, 90],
            ['janitor-cart', 13.2, 7.4, 180],
            ['locker-bank', 22.525, 2.2, -90],
            ['metal-shelving', 27, 7.495, 180],
            ['metal-shelving', 29.095, 4.5, -90],
            ['ceiling-debris', 25.4, 4.3, 0],
            ['prep-table', -18.1, -4.4, 0],
          ],
        },
        {
          rooms: {
            sw: [-X, -Z, -23.5, Z, 'stairs'],
            n1: [-23.5, -Z, -18, 0, 'bedroom'],
            n2: [-18, -Z, -14, 0, 'bath'],
            ca: [-23.5, 0, -14, 2.5, 'corridor'],
            s1: [-23.5, 2.5, -17.5, Z, 'twin'],
            s2: [-17.5, 2.5, -14, Z, 'box room'],
            land: [-14, -3, 2, 3, 'landing'],
            tv: [-14, -Z, -5, -3, 'tv'],
            study: [-5, -Z, 2, -3, 'study'],
            s3: [-14, 3, -6, Z, 'family'],
            s4: [-6, 3, 2, Z, 'squat'],
            cb: [2, -3, 12, -0.5, 'corridor'],
            e1: [2, -Z, 6, -3, 'bedroom'],
            e2: [6, -Z, 12, -3, 'bedroom'],
            e3: [2, -0.5, 7, Z, 'bedroom'],
            e4: [7, -0.5, 12, Z, 'cards'],
            gym: [12, -Z, 17, Z, 'gym'],
            se: [17, -Z, 23, Z, 'stairs'],
            end: [23, -Z, X, Z, 'squat'],
          },
          out: [],
          links: [
            ['sw', 'ca', 'gap', 1.8],
            ['sw', 'n1', 'door', -5],
            ['n1', 'ca', 'door', -21],
            ['n1', 'n2', 'door', -6.5],
            ['tv', 'study', 'breach', -5.6],
            ['ca', 's1', 'door', -19],
            ['ca', 's2', 'door', -15.2],
            ['ca', 'land', 'gap', 0.75],
            ['s1', 's2', 'breach', 5],
            ['s2', 's3', 'breach', 5.5],
            ['land', 'tv', 'arch', -9, 3],
            ['land', 'study', 'door', -1],
            ['land', 's3', 'door', -11],
            ['land', 's4', 'gap', -2.5],
            ['land', 'cb', 'gap', -2.2],
            ['cb', 'e1', 'door', 3],
            ['cb', 'e2', 'door', 9],
            ['cb', 'e3', 'door', 5.5],
            ['cb', 'e4', 'door', 11],
            ['e1', 'e2', 'port', -4.2],
            ['e3', 'e4', 'breach', 4],
            ['cb', 'gym', 'gap', -1.2],
            ['e4', 'gym', 'door', 5],
            ['gym', 'se', 'door', -3.2],
            ['gym', 'se', 'port', 3],
            ['se', 'end', 'door', -4],
          ],
          furn: [
            ['bed-double', -20.5, -6.655, 0],
            ['nightstand', -22, -7.425, 0],
            ['wardrobe', -18.45, -3.5, -90],
            ['floor-rug', -21, -2.6, 0],
            ['bathtub', -14.53, -6.885, 0],
            ['toilet', -16.5, -7.42, 0],
            ['bathroom-sink-counter', -14.42, -1.8, -90],
            ['mattress-bed', -22.75, 6.725, 180],
            ['mattress-bed', -20.5, 6.725, 180],
            ['footlocker', -20.5, 5.3, 0],
            ['duffle-bag', -22.7, 3.5, 0],
            ['metal-shelving', -16.5, 7.495, 180],
            ['suitcase', -16.6, 3.2, 0],
            ['tv-unit', -9.5, -7.415, 0],
            ['couch', -9.5, -5, 180],
            ['couch', -12.6, -5.8, 90],
            ['coffee-table', -11, -6.6, 0],
            ['bookcase-tall', -1.5, -7.515, 0],
            ['desk', 1.5, -5.5, -90],
            ['office-chair', 0.6, -5.5, 90],
            ['floor-lamp', -4.4, -7.3, 0],
            ['potted-plant', -4.44, -4, 0],
            ['bed-double', -9.5, 6.655, 180],
            ['mattress-bed', -7, 6.725, 180],
            ['wardrobe', -7.8, 3.45, 0],
            ['nightstand', -10.9, 7.525, 180],
            ['mattress-bed', -4.5, 6.725, 180],
            ['mattress-bed', -2.8, 6.725, 180],
            ['couch-fallen', 0.6, 5, 30],
            ['duffle-bag-open', -0.5, 7.3, 0],
            ['bed-double', 4.6, -6.655, 0],
            ['nightstand', 2.6, -7.45, 0],
            ['desk', 9, -7.375, 0],
            ['office-chair', 9, -6.5, 180],
            ['mattress-bed', 11.25, -5.5, 0],
            ['wardrobe', 6.45, -6.6, 90],
            ['bed-double', 3.22, 5.5, 90],
            ['wardrobe', 3.2, -0.05, 0],
            ['tv-unit', 6.54, 1.8, -90],
            ['poker-table', 9.5, 3.5, 0],
            ['metal-cabinet', 7.8, 7.415, 180],
            ['weight-bench', 14.5, -5.5, 0],
            ['dumbbell-rack', 16.58, -1, -90],
            ['treadmill', 13, 3.5, 0],
            ['treadmill', 14.4, 3.5, 0],
            ['weight-bench', 14.5, 6.6, 180],
            ['mattress-bed', 28.3, 6.725, 180],
            ['mattress-bed', 25, 6.725, 180],
            ['couch-fallen', 27.5, -6, 0],
            ['duffle-bag', 28.6, 3.5, 0],
          ],
        },
      ],
    },
    bs: {
      stairs: [
        { k: 'e', foot: [25.155, -6.25], dir: '+x', u: true },
        { k: 'hub', foot: [-9.68, 6.25], dir: '-x', u: true },
      ],
      collapses: [{ k: 'c', r: [6, -5, 12, -2.6], dir: '+x' }],
      // the outside stair up the west end (the user's call: on a short face, to a doorway)
      outsideStair: true,
      floors: [
        {
          rooms: {
            lw: [-X, -Z, -21, Z, 'laundromat'],
            bo: [-21, -Z, -14, 0.5, 'boiler'],
            fa: [-21, 0.5, -14, Z, 'flat'],
            lob: [-14, -Z, -4, Z, 'lobby', { noWin: ['s'] }],
            // the washrooms: the men's off the lobby, the women's off the corridor
            wm: [-4, -Z, 0, -1.5, 'washroom', { noWin: ['n'] }],
            ww: [0, -Z, 4, -1.5, 'washroom', { noWin: ['n'] }],
            cor: [-4, -1.5, 4, 1, 'corridor'],
            fb: [-4, 1, 3, Z, 'flat'],
            gr: [4, -Z, 14, 1, 'wrecked'],
            fc: [3, 1, 9, Z, 'flat'],
            fd: [9, 1, 16, Z, 'flat'],
            fe: [16, 1, 23.475, Z, 'flat'],
            lk: [14, -Z, 23.475, 1, 'lockers'],
            east: [23.475, -Z, X, Z, 'stairs'],
          },
          out: [
            ['lw', 'w', -1.4, 'odoor'],
            ['lw', 's', -27, 'odoor'],
            ['fa', 's', -17, 'odoor'],
            ['lob', 's', -6, 'odoor'],
            ['lob', 'n', -5.2, 'odoor'],
            ['fc', 's', 6, 'odoor'],
            ['fe', 's', 20, 'odoor'],
            ['east', 'e', 5, 'odoor'],
          ],
          links: [
            ['lw', 'fa', 'door', 4],
            ['lw', 'bo', 'big', -4],
            ['lob', 'bo', 'door', -4],
            ['bo', 'fa', 'door', -15.5],
            ['lob', 'cor', 'gap', 0.3],
            ['lob', 'wm', 'door', -3],
            ['ww', 'cor', 'door', 2],
            ['cor', 'fb', 'door', -1],
            ['cor', 'gr', 'gap', -0.8],
            ['fb', 'fc', 'breach', 4.5],
            ['fc', 'gr', 'door', 5],
            ['fd', 'gr', 'door', 11.5],
            ['gr', 'lk', 'door', -3],
            ['fd', 'fe', 'port', 4],
            ['fe', 'lk', 'door', 21],
            ['fe', 'east', 'gap', 4],
            ['lk', 'east', 'door', -4],
          ],
          furn: [
            ['metal-shelving', -27.5, -7.495, 0],
            ['metal-shelving', -26.2, -7.495, 0],
            ['metal-shelving', -23.5, -7.495, 0],
            ['folding-table', -25.5, -3, 0],
            [],
            [],
            ['janitor-cart', -28.6, 5.5, 90],
            ['electrical-cabinet', -19.5, -7.56, 0],
            ['ibc-tote', -16.5, -7.2, 0],
            ['steel-barrel', -15, -7.3, 0],
            ['wood-pallet-boxes', -17, -2, 15],
            ['bed-double', -15.22, 3, -90],
            ['tv-unit', -20.54, 2.8, 90],
            ['table-and-chairs', -18.5, 5.5, 0],
            ['vending-machine', -13.45, -6.5, 90],
            ['mall-bench', -8, -7.3, 0],
            ['vending-machine', -4.55, 3, -90],
            ['mailbox', -13.6, -1.5, 90],
            // the men's: two walled stalls and two urinals on the back wall, the basins
            ['toilet-stall', -3.35, -6.97, 0],
            ['toilet', -3.35, -7.42, 0],
            ['toilet-stall', -2.35, -6.97, 0],
            ['toilet', -2.35, -7.42, 0],
            ['urinal', -1.35, -7.55, 0],
            ['urinal', -0.75, -7.55, 0],
            ['bathroom-sink-counter', -0.42, -4.4, -90],
            ['wet-floor-sign', -2.2, -3.2, 30],
            // the women's: three walled stalls, the basins
            ['toilet-stall', 0.7, -6.97, 0],
            ['toilet', 0.7, -7.42, 0],
            ['toilet-stall', 1.7, -6.97, 0],
            ['toilet', 1.7, -7.42, 0],
            ['toilet-stall', 2.7, -6.97, 0],
            ['toilet', 2.7, -7.42, 0],
            ['bathroom-sink-counter', 3.58, -4.4, -90],
            ['bed-double', -2, 6.655, 180],
            ['wardrobe', -3.55, 3.2, 90],
            ['table-and-chairs', 1, 2.6, 0],
            ['ceiling-debris', 8.5, -0.6, 0],
            ['couch-fallen', 12.5, -6.5, 0],
            ['table-and-chairs', 5.2, -7, 90],
            ['mattress-bed', 7.85, 3, -90],
            ['mattress-bed', 7.85, 5.2, -90],
            ['duffle-bag-open', 4, 7.3, 0],
            ['table-and-chairs', 12.5, 4.5, 0],
            ['couch', 9.65, 4.5, 90],
            ['kitchen-run', 14.5, 1.42, 0],
            ['bed-double', 18.2, 6.655, 180],
            ['wardrobe', 17, 1.45, 0],
            ['footlocker', 18.2, 4.8, 0],
            ['locker-bank', 17, -5, 180],
            ['locker-bank', 17, -5.53, 0],
            ['locker-bank', 20, -2, 90],
            ['locker-bank', 15.5, -7.475, 0],
            ['locker-bank', 21.7, -7.475, 0],
            ['locker-bench', 17, -2.5, 0],
            ['vending-machine', 24.1, 7.3, 180],
          ],
        },
        {
          rooms: {
            m1: [-X, 1, -22, Z, 'motel'],
            m2: [-22, 1, -14, Z, 'motel'],
            r1: [-X, -Z, -19, 1, 'squat'],
            r2: [-19, -Z, -14, 1, 'bath'],
            land: [-14, -Z, -8, Z, 'stairs'],
            cr: [-8, -3, 2, -0.5, 'corridor'],
            n3: [-8, -Z, -2, -3, 'office'],
            n4: [-2, -Z, 2, -3, 'store'],
            m3: [-8, -0.5, -1, Z, 'motel'],
            m4: [-1, -0.5, 6, Z, 'motel'],
            up: [2, -Z, 14, -0.5, 'games'],
            m5: [6, -0.5, 13, Z, 'motel'],
            m6: [13, -0.5, 18, Z, 'motel'],
            m7: [18, -0.5, 23.475, Z, 'motel'],
            lk2: [14, -Z, 23.475, -0.5, 'cards'],
            east: [23.475, -Z, X, Z, 'stairs'],
          },
          out: [['r1', 'w', 0, 'doorway']],
          links: [
            ['m1', 'r1', 'door', -26],
            ['m1', 'm2', 'breach', 4.5],
            ['m2', 'r1', 'door', -20.5],
            ['r1', 'r2', 'door', -4],
            ['land', 'm2', 'door', 4],
            ['land', 'r2', 'door', -4],
            ['land', 'cr', 'gap', -1.75],
            ['cr', 'n3', 'door', -6.5],
            ['cr', 'n4', 'door', -1],
            ['cr', 'm3', 'door', -4],
            ['n3', 'n4', 'breach', -5.5],
            ['cr', 'up', 'arch', -1.75, 2],
            ['n4', 'up', 'port', -5],
            ['m3', 'm4', 'breach', 5.5],
            ['m4', 'up', 'door', 4],
            ['m4', 'm5', 'port', 3],
            ['m5', 'up', 'door', 9],
            ['m5', 'm6', 'breach', 2],
            ['m6', 'm7', 'door', 2],
            ['up', 'lk2', 'door', -1.5],
            ['lk2', 'm6', 'door', 15.5],
            ['lk2', 'east', 'door', -4],
            ['m7', 'east', 'gap', 4],
          ],
          furn: [
            ['bed-double', -28.255, 4.5, 90],
            ['nightstand', -29.1, 6.3, 90],
            ['tv-unit', -22.43, 2.5, -90],
            ['wardrobe', -23.8, 1.55, 0],
            ['mattress-bed', -19.9, 6.725, 180],
            ['mattress-bed', -17.9, 6.725, 180],
            ['couch', -14.55, 2.2, -90],
            ['coffee-table', -16, 2.2, 90],
            ['mattress-bed', -28.4, -6.725, 0],
            ['mattress-bed', -26.6, -6.725, 0],
            ['mattress-bed', -22.5, -6.725, 0],
            [],
            ['couch-fallen', -22, -1.5, 20],
            ['wardrobe', -19.55, -6.9, -90],
            // a single bathroom, shared by the floor: one toilet, the bath, the basin
            ['toilet', -18, -7.42, 0],
            ['bathroom-sink-counter', -14.42, -6, -90],
            ['bathtub', -18.47, -1, 0],
            ['vending-machine', -13.45, -7, 90],
            ['metal-desk', -5, -7.375, 0],
            ['office-chair', -5, -6.4, 180],
            ['potted-plant', -7.54, -5, 0],
            ['metal-shelving', 0, -7.495, 0],
            ['bed-double', -6.78, 4.5, 90],
            ['nightstand', -7.6, 6.3, 90],
            ['desk', -6.3, 0, 0],
            ['tv-unit', -1.36, 1.5, -90],
            ['table-and-chairs', 2, 3.8, 0],
            ['kitchen-run', -0.58, 1.5, 90],
            ['fridge-v2', 5.2, 0.4, -90],
            ['couch-fallen', 12.8, -6.6, 90],
            ['foosball-table', 6, -3, 0],
            ['pool-table', 6.5, -6.6, 0],
            ['bed-double', 8.5, 6.655, 180],
            ['wardrobe', 12.55, 5.6, -90],
            ['nightstand', 6.6, 7.45, 0],
            ['mattress-bed', 14, 6.725, 180],
            ['mattress-bed', 16.8, 6.725, 180],
            ['suitcase-open', 17, 0.5, 0],
            ['bed-double', 21, 0.72, 0],
            ['couch', 18.65, 5, 90],
            ['poker-table', 17.5, -4.5, 0],
            ['bar-counter', 21, -6.6, 0],
            ['bar-stool', 20, -5.4, 0],
            ['bar-stool', 21.6, -5.4, 0],
          ],
        },
      ],
    },
    bw: {
      stairs: [
        { k: 's', foot: [-26.505, -7.15], dir: '-x', u: true },
        { k: 'hub', foot: [9.68, 7.15], dir: '+x', u: true },
      ],
      collapses: [{ k: 'mess', r: [-20, -6.5, -14, -4.1], dir: '-x' }],
      columns: [
        [-19.5, 2.5],
        [-13, 2.5],
        [-7, -3.5],
      ],
      floors: [
        {
          rooms: {
            ss: [-X, -Z, -24.825, Z, 'stairs'],
            mess: [-24.825, -Z, -2, Z, 'mess'],
            kit: [-2, -Z, 8, -0.5, 'kitchen', { noWin: ['n'] }],
            ent: [-2, -0.5, 8, Z, 'entry'],
            hub: [8, -Z, 14, Z, 'stairs'],
            cs: [14, -Z, 22, -1, 'cold store'],
            lk: [14, -1, 22, Z, 'lockers'],
            ns: [22, -Z, X, Z, 'store'],
          },
          out: [
            ['ss', 'w', 5, 'odoor'],
            ['mess', 's', -10, 'odoor'],
            ['ent', 's', 5.5, 'odoor'],
            ['ns', 'e', -1, 'odoor'],
          ],
          links: [
            ['ss', 'mess', 'door', -3],
            ['ss', 'mess', 'gap', 4.5],
            ['mess', 'kit', 'hatch', -5],
            ['mess', 'kit', 'door', -2],
            ['mess', 'ent', 'arch', 4, 3],
            ['kit', 'ent', 'door', 3],
            ['kit', 'hub', 'door', -4],
            ['ent', 'hub', 'gap', 3],
            ['hub', 'cs', 'door', -4],
            ['hub', 'lk', 'door', -0.3],
            ['cs', 'lk', 'port', 19],
            ['cs', 'ns', 'door', -4],
            ['lk', 'ns', 'big', 4],
          ],
          furn: [
            ['food-court-table', -21.5, 5.5, 0],
            ['food-court-table', -16.5, 5.5, 0],
            ['food-court-table', -10.5, 4.2, 0],
            ['food-court-table', -6.5, 7, 0],
            ['service-hutch', -4.5, 4, 90],
            ['food-court-table', -21.5, -0.5, 0],
            ['food-court-table', -10, -0.5, 0],
            ['food-court-table', -6, 1.5, 0],
            ['prep-table', -7.5, -8.2, 0],
            ['vending-machine', -24.275, 0.5, 90],
            ['ceiling-debris', -17, -2.2, 0],
            ['kitchen-run', 0, -8.355, 0],
            ['kitchen-run', 2.5, -8.355, 0],
            ['kitchen-run', 5, -8.355, 0],
            ['fridge-v2', 7.2, -7.4, -90],
            ['prep-table', 1.2, -4.8, 0],
            ['vending-machine', 7.45, 6.5, -90],
            ['water-cooler', -1.5, 0, 0],
            ['table-and-chairs', 2.5, 3.5, 0],
            ['mall-bench', 1, 8.2, 180],
            ['locker-bank', 9.5, -8.375, 0],
            ['refrigerator', 15.5, -7.975, 0],
            ['refrigerator', 16.4, -7.975, 0],
            ['metal-shelving', 17.5, -5, 90],
            ['metal-shelving', 17.5, -3.8, 90],
            ['metal-shelving', 19.8, -7.1, 90],
            ['metal-shelving', 21.62, -6.5, -90],
            ['locker-bank', 17, 2, 90],
            ['locker-bank', 17, 6.4, 90],
            ['locker-bank', 19.3, 4.2, 90],
            [],
            ['workbench', 24.2, -8.275, 0],
            ['tool-chest', 28.3, -8.4, 0],
            ['metal-shelving', 30.445, 1.8, -90],
            ['metal-shelving', 30.445, 6.5, -90],
            ['wood-pallet-boxes', 26.5, 2, 10],
            ['stock-crate', 27, -4.5, 0],
            ['prep-table', 3.6, -4.8, 0],
            ['prep-table', -5.2, -8.2, 0],
          ],
        },
        {
          rooms: {
            ss: [-X, -Z, -24.825, Z, 'stairs'],
            sq: [-24.825, -Z, -12, -1, 'squat'],
            c1: [-24.825, -1, -12, 1.5, 'corridor'],
            r1: [-24.825, 1.5, -19, Z, 'bedroom'],
            r2: [-19, 1.5, -12, Z, 'twin'],
            lounge: [-12, -Z, -2, Z, 'lounge'],
            c2: [-2, -1, 8, 1.5, 'corridor'],
            b1: [-2, -Z, 3, -1, 'bath'],
            b3: [3, -Z, 8, -1, 'bedroom'],
            b2: [-2, 1.5, 4, Z, 'study'],
            b4: [4, 1.5, 8, Z, 'bedroom'],
            hub: [8, -Z, 14, Z, 'stairs'],
            lobby: [14, 1.5, 21, Z, 'lobby'],
            c3: [14, -1, 24, 1.5, 'corridor'],
            n1: [14, -Z, 19, -1, 'bedroom'],
            n2: [19, -Z, 24, -1, 'bedroom'],
            s5: [21, 1.5, 24, Z, 'bath'],
            endA: [24, -Z, X, -1, 'flat'],
            endB: [24, -1, X, Z, 'flat'],
          },
          out: [],
          links: [
            ['ss', 'c1', 'gap', 0.25],
            ['ss', 'r1', 'door', 5],
            ['ss', 'sq', 'door', -5],
            ['c1', 'sq', 'door', -22.5],
            ['c1', 'sq', 'breach', -13.5],
            ['c1', 'r1', 'door', -20],
            ['c1', 'r2', 'door', -15],
            ['c1', 'lounge', 'arch', 0.25, 2],
            ['sq', 'lounge', 'door', -5],
            ['r1', 'r2', 'port', 5],
            ['r2', 'lounge', 'breach', 5],
            ['lounge', 'c2', 'gap', 0.25],
            ['lounge', 'b2', 'door', 5],
            ['c2', 'b1', 'door', 1],
            ['c2', 'b3', 'door', 6.5],
            ['c2', 'b2', 'door', 3],
            ['b3', 'hub', 'door', -2.6],
            ['b2', 'b4', 'breach', 5],
            ['b4', 'hub', 'door', 5],
            ['c2', 'hub', 'gap', 0.25],
            ['hub', 'n1', 'door', -5],
            ['hub', 'c3', 'gap', 0.25],
            ['c3', 'lobby', 'arch', 18, 2],
            ['c3', 'n1', 'door', 16.5],
            ['c3', 'n2', 'door', 20],
            ['c3', 's5', 'door', 22.5],
            ['c3', 'endB', 'door', 0.25],
            ['n1', 'n2', 'breach', -5],
            ['endA', 'endB', 'door', 28],
          ],
          furn: [
            ['mattress-bed', -23.5, -7.625, 0],
            ['mattress-bed', -14, -7.625, 0],
            ['couch-fallen', -18, -2.4, 0],
            ['duffle-bag', -21.5, -2.2, 0],
            ['burn-barrel', -22.5, -4.5, 0],
            ['bed-double', -22, 7.555, 180],
            ['wardrobe', -24.375, 2.55, 90],
            ['mattress-bed', -17.5, 7.625, 180],
            ['mattress-bed', -15, 7.625, 180],
            ['wooden-table', -16, 3.5, 0],
            // the lounge: bookcases back to back across its middle (off the corridors' line),
            // the television and its couches north of them, the games south
            ['bookcase-tall', -7.24, 0.3, -90],
            ['bookcase-tall', -6.76, 0.3, 90],
            ['tv-unit', -11.64, -7.2, 90],
            ['couch', -8, -7.2, -90],
            ['pool-table', -7, 5, 90],
            ['toilet', -1, -8.32, 0],
            ['bathtub', 2.47, -7.785, 0],
            ['bathroom-sink-counter', -1.58, -4.5, 90],
            ['bed-double', 5, -7.555, 0],
            ['wardrobe', 7.55, -6.2, -90],
            ['desk', 1, 8.275, 180],
            ['office-chair', 1, 7.5, 0],
            ['mattress-bed', -0.85, 2.6, 90],
            ['wardrobe', 6, 1.95, 0],
            ['mattress-bed', 6, 7.625, 180],
            ['vending-machine', 20.45, 5, -90],
            ['mall-bench', 19, 8.2, 180],
            ['mattress-bed', 16.5, -7.625, 0],
            ['footlocker', 16.5, -6.2, 0],
            ['wardrobe', 18.55, -2, -90],
            ['bed-double', 21.5, -7.555, 0],
            ['desk', 23.5, -4.5, -90],
            ['toilet', 22.5, 8.315, 180],
            ['bathroom-sink-counter', 21.42, 4.5, 90],
            ['bed-double', 27.5, -7.555, 0],
            ['wardrobe', 24.55, -5, 90],
            null, // the safe, taken out (the user: one safe a place)
            ['tv-unit', 27.5, 8.415, 180],
            ['couch', 27.5, 6, 0],
            ['table-and-chairs', 29.2, 1.5, 0],
            ['couch', -9.8, -8.2, 0],
            ['coffee-table', -9.8, -7, 0],
            ['table-and-chairs', -4.4, -5.6, 90],
            ['floor-lamp', -2.5, -8.2, 0],
            ['water-cooler', -2.5, -2.6, -90],
            ['foosball-table', -10.6, 7.4, 0],
            ['couch', -11.45, 2.5, 90],
            ['arcade-cabinet', -2.55, 7.5, -90],
            ['arcade-cabinet', -2.55, 6.6, -90],
            ['potted-plant', -2.5, 2.2, 0],
          ],
        },
      ],
    },
  };
}

export const YAW = { '+z': 0, '-z': 180, '+x': 90, '-x': -90 };

/**
 * Furniture retinted for workers' housing: worn wood and dull paint, as the stair cores.
 */
const DORM_TINTS = {
  'locker-bench': { slat: '#6e5038', steel: '#4e4a44' },
};

/**
 * The stair halls: the rooms the walled cores stand in, dressed as the block's entrance hall
 * (ground) or a lived-in landing (upper), never an empty room round a stair (the user's rule).
 * By block, then floor: [prefab, x, z, yaw] in the block's frame, clear of every door's swing
 * and of the core's way in and out.
 */
const STAIR_HALLS = {
  bn: [
    [
      // the west entrance hall
      ['mail-pigeonholes', -27.6, -7.595, 0],
      ['coat-rack', -29.37, -2.9, 90],
      ['locker-bench', -23.93, -1.6, -90],
      ['notice-board', -23.63, 1.2, -90],
      ['wooden-chair', -28.7, -6.9, 135],
      [],
      // the south-east entrance hall
      ['mail-pigeonholes', 17.27, -1.35, 90],
      ['coat-rack', 17.1, 6.4, 90],
      ['locker-bench', 17.43, 0.5, 90],
      ['notice-board', 20.6, -4.655, 0],
      ['wheelie-bin', 22.3, 7, 0],
    ],
    [
      // the landings: washing drying, things dumped
      [],
      ['couch-fallen', -25.6, -6.6, 20],
      ['stock-cartons', -28.4, -6.9, 10],
      ['mattress-bed', -28.25, 3.6, 90],
      [],
      ['mattress-bed', 22.3, 6.6, 180],
      ['wooden-chair', 22.3, 3.4, -90],
      ['cardboard-bale', 18, 7.2, 0],
    ],
  ],
  bs: [
    [
      // the east entrance hall
      ['mail-pigeonholes', 26.5, 7.595, 180],
      ['coat-rack', 29.37, 7, -90],
      ['locker-bench', 23.905, 0, 90],
      ['notice-board', 23.605, 6, 90],
      ['wooden-chair', 28.9, 1, -90],
    ],
    [
      [],
      ['couch-fallen', -9.5, -6.2, -20],
      ['cardboard-bale', -13.3, 1, 90],
      [],
      ['mattress-bed', 28.3, 1.4, 180],
      ['couch-fallen', 25.3, -2.5, 80],
    ],
  ],
  bw: [
    [
      // the south entrance hall
      ['mail-pigeonholes', -28, 8.495, 180],
      ['coat-rack', -30.72, 7.3, 90],
      ['locker-bench', -25.255, 1, -90],
      ['notice-board', -24.955, 7, -90],
      ['wheelie-bin', -30.1, -5.1, 90],
      // the hub
      ['mail-pigeonholes', 12, -8.495, 0],
      ['notice-board', 8.13, 0.5, 90],
      ['locker-bench', 12, 5.38, 180],
      ['coat-rack', 13.82, 3.6, -90],
    ],
    [
      [],
      ['couch-fallen', -28.4, 6.6, 160],
      ['stock-cartons', -25.7, 7.9, 0],
      ['wooden-table', -30.3, 1.6, 90],
      ['wooden-chair', -29.5, 1.6, -90],
      [],
      ['mattress-bed', 10.5, -6.9, 90],
      ['wooden-chair', 12.5, -7.8, 200],
      ['couch', 12.2, 5.15, 180],
      ['stock-cartons', 13.3, 3.2, 0],
    ],
  ],
};
export const alongX = (dir) => dir === '+x' || dir === '-x';

/** A run's footprint split along its climb: the part from fraction f to its top. */
export function topPart([x0, z0, x1, z1], dir, f) {
  if (dir === '+z') return [x0, z0 + f * (z1 - z0), x1, z1];
  if (dir === '-z') return [x0, z0, x1, z1 - f * (z1 - z0)];
  if (dir === '+x') return [x0 + f * (x1 - x0), z0, x1, z1];
  return [x0, z0, x1 - f * (x1 - x0), z1];
}

/** A stair's footprint ([x0, z0, x1, z1]) from its foot and the way it climbs. */
export function coreRect({ foot: [fx, fz], dir, u }) {
  const t = (YAW[dir] * Math.PI) / 180;
  const [half, back, top] = u ? [U_HALF, 0, U_DEPTH] : [CORE_HALF, CORE_BACK, CORE_TOP];
  const pts = [
    [-half, back],
    [half, back],
    [-half, top],
    [half, top],
  ].map(([x, z]) => [
    fx + x * Math.cos(t) + z * Math.sin(t),
    fz - x * Math.sin(t) + z * Math.cos(t),
  ]);
  const xs = pts.map((q) => q[0]);
  const zs = pts.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

/** The part below fraction f. */
export function bottomPart([x0, z0, x1, z1], dir, f) {
  if (dir === '+z') return [x0, z0, x1, z0 + f * (z1 - z0)];
  if (dir === '-z') return [x0, z1 - f * (z1 - z0), x1, z1];
  if (dir === '+x') return [x0, z0, x0 + f * (x1 - x0), z1];
  return [x1 - f * (x1 - x0), z0, x1, z1];
}

/** The shared wall of two rooms: { axis, c, a, b } (a..b its span along the wall). */
export function shared(p, q) {
  const [px0, pz0, px1, pz1] = p;
  const [qx0, qz0, qx1, qz1] = q;
  const ov = (a0, a1, b0, b1) => [Math.max(a0, b0), Math.min(a1, b1)];
  for (const [c, o] of [
    [px1, qx0],
    [px0, qx1],
  ])
    if (Math.abs(c - o) < 1e-6) {
      const [a, b] = ov(pz0, pz1, qz0, qz1);
      if (b - a > 0.5) return { axis: 'z', c, a, b };
    }
  for (const [c, o] of [
    [pz1, qz0],
    [pz0, qz1],
  ])
    if (Math.abs(c - o) < 1e-6) {
      const [a, b] = ov(px0, px1, qx0, qx1);
      if (b - a > 0.5) return { axis: 'x', c, a, b };
    }
  return null;
}

/**
 * One dorm block, L × D, its plan by id ('bn', 'bs', 'bw'); `extra` openings (the
 * skybridge's) go in with the rest.
 * @param {{ C: Record<string, any>, id: string, L: number, D: number,
 *   extra?: Record<string, any>[] }} o
 */
export function barracksBlock({ C, id, L, D, extra = [] }) {
  const n = [];
  const steel = C.fence;
  const wood = '#7a6048';
  const glass = C['ship-glass'];
  const [X, Z] = [L / 2, D / 2];
  const plan = plans(X, Z)[id];
  const rooms = [];
  const openings = [...extra];
  let breaches = 0;

  plan.floors.forEach((fl, f) => {
    const [yb, yt] = f ? [U, UT] : [0, G];
    const tag = f ? 'upper' : 'ground';
    const R = fl.rooms;
    for (const [k, r] of Object.entries(R)) {
      if (r[0] >= r[2] || r[1] >= r[3]) throw new Error(`${id} ${tag} ${k}: bad rect`);
      rooms.push({ r: r.slice(0, 4), yb, yt });
    }
    const open = (axis, c, at, type, w, name) => {
      const t = TYPES[type];
      if (!t) throw new Error(`${id}: no opening type ${type}`);
      const o = { axis, c, at, w: w ?? t.w, y: yb + (t.y ?? 0), h: t.h };
      if (t.leaf) o.door = { color: type === 'door' ? wood : steel, name };
      openings.push(o);
      if (t.dress) {
        const [x, z] = axis === 'x' ? [at, c] : [c, at];
        n.push(
          prefab(
            t.dress,
            x,
            z,
            { id: `${id}-${f ? 'u' : 'g'}-breach-${++breaches}`, yaw: axis === 'x' ? 0 : 90 },
            yb,
          ),
        );
      }
    };
    for (const [a, b, type, at, w] of fl.links) {
      if (!R[a] || !R[b]) throw new Error(`${id} ${tag}: no room ${R[a] ? b : a}`);
      const s = shared(R[a], R[b]);
      if (!s) throw new Error(`${id} ${tag}: ${a} and ${b} share no wall`);
      const half = (w ?? TYPES[type].w) / 2;
      if (at - half < s.a + 0.1 || at + half > s.b - 0.1)
        throw new Error(
          `${id} ${tag}: ${a}–${b} ${type} at ${at} is off their wall ${s.a}..${s.b}`,
        );
      open(s.axis, s.c, at, type, w, `Dorms ${id} ${tag} ${a}-${b}`);
    }
    for (const [k, side, at, type] of fl.out) {
      const [x0, z0, x1, z1] = R[k];
      const [axis, c] = { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
      open(axis, c, at, type, undefined, `Dorms ${id} ${tag} ${k} outside`);
    }
    // Windows: each room's outside walls, in the widest stretches its openings leave
    for (const [x0, z0, x1, z1, kind, o = {}] of Object.values(R)) {
      if (kind === 'stairs') continue;
      const sides = [
        ['n', 'x', z0, x0, x1, z0 === -Z],
        ['s', 'x', z1, x0, x1, z1 === Z],
        ['w', 'z', x0, z0, z1, x0 === -X],
        ['e', 'z', x1, z0, z1, x1 === X],
      ];
      for (const [side, axis, c, a, b, outside] of sides) {
        if (!outside || o.noWin?.includes(side)) continue;
        let free = [[a + 0.5, b - 0.5]];
        for (const p of openings)
          if (p.axis === axis && Math.abs(p.c - c) < 1e-6 && p.y >= yb && p.y < yt) {
            const [s0, s1] = [p.at - p.w / 2 - 0.4, p.at + p.w / 2 + 0.4];
            free = free.flatMap(([u, v]) =>
              [
                [u, Math.min(v, s0)],
                [Math.max(u, s1), v],
              ].filter(([p0, p1]) => p1 - p0 > 0),
            );
          }
        if (plan.outsideStair && axis === 'z' && c === -X) {
          // the outside stair and its landing stand against the west end wall
          const [s0, s1] = [STAIR.landing[0] - 0.4, Z];
          free = free.flatMap(([u, v]) =>
            [
              [u, Math.min(v, s0)],
              [Math.max(u, s1), v],
            ].filter(([p0, p1]) => p1 - p0 > 0),
          );
        }
        free.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
        const bath = kind === 'bath' || kind === 'washroom';
        const count = b - a > 9 && !bath ? 2 : 1;
        const spots = [];
        for (const [u, v] of free.slice(0, count)) {
          if (v - u < 1.2) continue;
          if (count === 2 && free.length === 1)
            // one long stretch: two windows a third and two thirds along it
            for (const t of [1 / 3, 2 / 3])
              spots.push([u + t * (v - u), Math.min(2, (v - u) / 3 - 0.3)]);
          else spots.push([(u + v) / 2, Math.min(2, v - u - 0.2)]);
        }
        // a bathroom's is one small high light, over anyone's head
        for (const [at, w] of spots)
          openings.push(
            bath
              ? { axis, c, at, w: Math.min(w, 0.8), y: yb + 1.8, h: 0.5, glass }
              : { axis, c, at, w, y: yb + 0.9, h: 1.3, glass },
          );
      }
    }
    // Furnishings (no loot), then the stair halls' dressing
    // An empty entry is a piece taken out: the ids count places, and the loot pass names them.
    [...fl.furn, ...(STAIR_HALLS[id]?.[f] ?? [])].forEach((piece, k) => {
      if (!piece) return; // a piece taken out, its place kept so the ids after it don't move
      const [pf, x, z, yaw] = piece;
      if (!pf) return;
      n.push(
        prefab(
          pf,
          x,
          z,
          {
            id: `${id}-${f ? 'u' : 'g'}-${k + 1}-${pf}`,
            ...(yaw ? { yaw } : {}),
            ...(DORM_TINTS[pf] ? { colors: DORM_TINTS[pf] } : {}),
          },
          yb,
        ),
      );
    });
  });
  n.push(
    ...roomWalls({
      rooms,
      openings,
      inside: C['ship-inside'],
      outside: DORM_LOOK.wall,
      floor: FLOOR,
    }),
  );

  // The upper floor, holed over the stairs and over the collapses' upper part; the roof.
  const holes = [
    ...plan.stairs.map(coreRect),
    ...(plan.collapses ?? []).map((c) => topPart(c.r, c.dir, COLLAPSE_HOLE)),
  ];
  n.push(
    ...union([[-X, -Z, X, Z]], holes, G, U, FLOOR).map((b, k) => ided(`${id}-floor-${k + 1}`, b)),
  );
  n.push(
    ided(`${id}-roof`, box(-X - 0.3, -Z - 0.3, X + 0.3, Z + 0.3, UT, UT + 0.3, DORM_LOOK.band)),
  );

  // The stairs: each walled (a U in a room's corner, dorm-stair-u; the north hall's straight
  // core, dorm-stair-core), its well cut to fit, so no floor or rail stands round a hole
  // upstairs (the user's call: they read as natural stairwells).
  for (const st of plan.stairs)
    n.push(
      prefab(st.u ? STAIR_U : CORE, st.foot[0], st.foot[1], {
        id: `${id}-stairs-${st.k}`,
        ...(YAW[st.dir] ? { yaw: YAW[st.dir] } : {}),
      }),
    );

  // The collapses: a slab of the upper floor fallen in, from the floor up to the hole's far
  // edge (floor-collapse-narrow carries its own walking, a slab open underneath; the user's
  // call: never a smooth wedge, which reads as a ramp).
  for (const c of plan.collapses ?? []) {
    const [x0, z0, x1, z1] = c.r;
    const [along, across] = alongX(c.dir) ? [x1 - x0, z1 - z0] : [z1 - z0, x1 - x0];
    if (Math.abs(along - 6) > 1e-6 || Math.abs(across - 2.4) > 1e-6)
      throw new Error(`${id}: collapse ${c.k} must be 2.4 × 6 m for floor-collapse-narrow`);
    const [fx, fz] = {
      '+z': [(x0 + x1) / 2, z0],
      '-z': [(x0 + x1) / 2, z1],
      '+x': [x0, (z0 + z1) / 2],
      '-x': [x1, (z0 + z1) / 2],
    }[c.dir];
    n.push(
      prefab('floor-collapse-narrow', fx, fz, {
        id: `${id}-collapse-${c.k}`,
        ...(YAW[c.dir] ? { yaw: YAW[c.dir] } : {}),
      }),
    );
  }

  // The mess hall's columns (eye-height cover in the big room).
  (plan.columns ?? []).forEach(([x, z], k) =>
    n.push(
      ided(`${id}-column-${k + 1}`, box(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, G, C.barracks)),
    ),
  );

  // The south block's outside stair (the user's call: on its west end, a short face, up to
  // an open doorway upstairs; no gallery along the long face). A steel stair, open under,
  // rising toward the building's middle along the end wall onto a landing at the doorway;
  // a railing on its open side, the landing railed, on two posts.
  if (plan.outsideStair) {
    const [l0, l1] = [-X - 2.4, -X - 0.1]; // the lane, off the end wall's face
    const [la, lb] = STAIR.landing; // the landing along z
    const [f0, f1] = [lb, lb + STAIR.run]; // the flight, its top at the landing
    const steel = C.fence;
    n.push({
      type: 'stairs',
      id: `${id}-outside-stairs`,
      color: steel,
      pos: [(l0 + 0.1 + l1) / 2, 0, (f0 + f1) / 2],
      yaw: 180,
      size: [l1 - l0 - 0.1, U, STAIR.run],
      thickness: 0.25,
    });
    n.push(
      ...railing(`${id}-outside-stairs-rail`, [l0 + 0.05, f1], [l0 + 0.05, f0], 0, DORM_STEEL, U),
    );
    n.push(ided(`${id}-landing`, box(l0, la, l1, lb, U - 0.2, U, steel)));
    n.push(ided(`${id}-landing-rail-o`, box(l0, la, l0 + 0.1, lb, U, U + RAIL, DORM_STEEL)));
    n.push(ided(`${id}-landing-rail-n`, box(l0 + 0.1, la, l1, la + 0.1, U, U + RAIL, DORM_STEEL)));
    for (const [k, z] of [
      [1, la + 0.1],
      [2, lb - 0.1],
    ])
      n.push(
        ided(`${id}-landing-post-${k}`, box(l0, z - 0.1, l0 + 0.2, z + 0.1, 0, U - 0.2, steel)),
      );
  }
  return n;
}

/**
 * The skybridge between the west block's upstairs lobby and the north block's stairwell, in
 * the map, enclosed and glazed, on columns (the courtyard is scripts/port-dorms-grounds.mjs).
 * @param {{ C: Record<string, any>, x0: number, x1: number, z: number }} o the bridge's
 *   ends (x) and middle (z)
 */
export function dormsYard({ C, x0, x1, z }) {
  const n = [];
  const glass = C['ship-glass'];
  const [z0, z1] = [z - 1.5, z + 1.5];
  const [b0, b1] = [x0 + 0.1, x1 - 0.1];
  n.push(ided('sky-floor', box(b0, z0, b1, z1, U - 0.2, U, FLOOR)));
  n.push(
    ...roomWalls({
      rooms: [{ r: [b0, z0, b1, z1], yb: U, yt: U + 2.6 }],
      openings: [
        { axis: 'z', c: b0, at: z, w: 2.6, y: U, h: 2.4 },
        { axis: 'z', c: b1, at: z, w: 2.6, y: U, h: 2.4 },
        { axis: 'x', c: z0, at: (b0 + b1) / 2, w: b1 - b0 - 3, y: U + 0.9, h: 1.3, glass },
        { axis: 'x', c: z1, at: (b0 + b1) / 2, w: b1 - b0 - 3, y: U + 0.9, h: 1.3, glass },
      ],
      inside: C['ship-inside'],
      outside: DORM_LOOK.wall,
    }).map((w, k) => ({ ...w, id: `sky-wall-${k + 1}` })),
  );
  n.push(ided('sky-roof', box(b0, z0 - 0.2, b1, z1 + 0.2, U + 2.6, U + 2.85, DORM_LOOK.trim)));
  const mid = (b0 + b1) / 2;
  for (const [k, zz] of [
    ['n', z0 + 0.35],
    ['s', z1 - 0.35],
  ])
    n.push(
      ided(
        `sky-column-${k}`,
        box(mid - 0.25, zz - 0.25, mid + 0.25, zz + 0.25, 0, U - 0.2, C.fence),
      ),
    );

  return n;
}
