// The Port's Dorms (roadmap PT-9; the image's Worker Barracks), used by gen-port.mjs: the
// image's three long blocks round a courtyard. Each block is built in its own frame (x along
// its length, z across it with +z to the courtyard, origin at its middle on the ground) and
// turned to the image's angle.
//
// Workers' housing laid out for tactical play (the user's call: no two rooms alike, no
// corridor of identical cells, no military bunks). Every floor is hand-laid rooms of
// different sizes and the links between them, so each block plays its own way:
// - North block, the common block: kitchen and dining split by a serving hatch you vault,
//   a central hall with an open stair in its middle (seen and shot down from the landing
//   above), the warden's office as a pass-through to the infirmary, which a vault port from
//   the rec room also reaches. Three stairs and a collapsed floor at the east end.
// - South block, the motel block: ground flats each with their own courtyard door, knocked
//   through to one another, against the corridor; upstairs, motel rooms open onto the
//   outside gallery (its stair up the west end) and through breaches into each other: an exposed fast route outside, a
//   slow covered one inside. A collapsed floor drops from the upstairs games room into a
//   wrecked common room; a locker-room maze below the card room.
// - West block, the mess block: the mess hall is the big open fight (columns, tables, the
//   serving line), and a collapse comes down into it from the squat upstairs. Upstairs a
//   furniture barricade splits the lounge; the north end flat is a dead end on purpose.
//
// Link types (TYPES): doors and gaps the AI walks; breaches (holes knocked through, the AI
// walks them; `big` ones dressed with the wall-breach prefab); ports and hatches are
// waist-high holes you vault, so the AI can't follow (level-design.md 7) and they also make
// peeks. Collapses are a slab fallen onto the floor below as a ramp the AI walks; the hole
// over it is only its upper part, so every edge drops onto the ramp (under 2.7 m).
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.4; // the ground floor's ceiling
const U = 3.6; // the upper floor
const UT = 7; // its ceiling, the roof
const RAIL = 1.1;
const GALLERY_RUN = 6; // the south block's outside stair
// A collapse's hole starts this far up its ramp: the surface there is 0.9 m, so a head going
// up the slope clears the slab's edge (at 0.4 the capsule caught on it), and every edge of
// the hole drops under 2.7 m onto the ramp.
const COLLAPSE_HOLE = 0.25;

/** Openings by type, sizes relative to the floor: w wide, from y up h. */
const TYPES = {
  door: { w: 1, h: 2.1, leaf: true },
  odoor: { w: 1.4, h: 2.3, leaf: true }, // outside doors
  gallery: { w: 1, h: 2.1, leaf: true }, // upstairs onto the south block's gallery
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
 * at, w?] through their shared wall. furn: [prefab, x, z, yaw]. Stairs and collapses:
 * r [x0, z0, x1, z1] their footprint, dir the way they climb; stairs guard the listed sides
 * (a wall below, all of it or with `half` its upper half, a rail round the hole above).
 */
export function plans(X, Z) {
  return {
    bn: {
      stairs: [
        { k: 'w', r: [-29.275, -1, -27.075, 5], dir: '-z', guard: ['e'] },
        { k: 'hall', r: [-9.5, -1.1, -3.5, 1.1], dir: '+x', guard: ['n', 's'], half: true },
        { k: 'e', r: [20.6, -0.5, 22.8, 5.5], dir: '-z', guard: ['w'] },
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
            ['bar-counter', -19.5, -4.3, 0],
            ['dining-set', -20.5, 4.3, 0],
            ['dining-set', -17, 1.4, 90],
            ['vending-machine', -22.95, 0, 90],
            ['couch', -17.5, 7.325, 180],
            ['vending-machine', -12.2, -7.325, 0],
            ['vending-machine', -11.1, -7.325, 0],
            ['service-hutch', -11, 4.2, 90],
            ['vending-machine', 1.45, 6.9, -90],
            ['mall-bench', -6, -7.3, 0],
            ['table-and-chairs', -1, -4.5, 0],
            ['desk', 5, -7.375, 0],
            ['office-chair', 5, -6.4, 180],
            ['filing-cabinet', 3, -1.56, 180],
            ['filing-cabinet', 3.55, -1.56, 180],
            ['office-safe', 7.47, -7.3, -90],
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
            ['clothes-line', 14.8, 3.3, 90],
            ['metal-shelving', 12.38, 1, 90],
            ['janitor-cart', 13.2, 7.4, 180],
            ['locker-bank', 19.5, -7.475, 0],
            ['metal-shelving', 27, 7.495, 180],
            ['metal-shelving', 29.095, 4.5, -90],
            ['ceiling-debris', 25.4, 4.3, 0],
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
            ['n2', 'tv', 'port', -4.5],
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
            ['gym', 'se', 'door', -5],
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
            ['sink-counter', -14.42, -1.8, -90],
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
            ['filing-cabinet', -4.44, -4, 90],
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
            ['metal-cabinet', 9.5, 7.415, 180],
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
        { k: 'e', r: [27.075, -5, 29.275, 1], dir: '+z', guard: ['w'] },
        { k: 'hub', r: [-11.8, 0.5, -9.6, 6.5], dir: '-z', guard: ['w', 'e'], half: true },
      ],
      collapses: [{ k: 'c', r: [6, -5, 12, -2.6], dir: '+x' }],
      gallery: { x0: -27.5, x1: X - 6 }, // x0: where its columns start (it runs on round the corner)
      floors: [
        {
          rooms: {
            lw: [-X, -Z, -21, Z, 'laundromat'],
            bo: [-21, -Z, -14, 0.5, 'boiler'],
            fa: [-21, 0.5, -14, Z, 'flat'],
            lob: [-14, -Z, -4, Z, 'lobby'],
            wr: [-4, -Z, 4, -1.5, 'washroom'],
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
            ['lob', 'wr', 'door', -3],
            ['wr', 'cor', 'door', 2],
            ['cor', 'fb', 'door', -1],
            ['cor', 'gr', 'gap', -0.8],
            ['fb', 'fc', 'breach', 4.5],
            ['fc', 'gr', 'door', 5],
            ['fd', 'gr', 'door', 11.5],
            ['gr', 'lk', 'door', -3],
            ['fd', 'fe', 'port', 4],
            ['fe', 'lk', 'door', 21],
            ['fe', 'east', 'gap', 4],
            ['lk', 'east', 'door', -5],
          ],
          furn: [
            ['metal-shelving', -27.5, -7.495, 0],
            ['metal-shelving', -26.2, -7.495, 0],
            ['metal-shelving', -23.5, -7.495, 0],
            ['folding-table', -25.5, -3, 0],
            ['clothes-line', -25.8, 3, 0],
            ['clothes-rail', -23, 0.3, 90],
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
            ['toilet', -1.5, -7.42, 0],
            ['toilet', -0.3, -7.42, 0],
            ['toilet', 0.9, -7.42, 0],
            ['toilet', 2.1, -7.42, 0],
            ['sink-counter', 3.58, -4.2, -90],
            ['wet-floor-sign', -1, -3.5, 30],
            ['bed-double', -2, 6.655, 180],
            ['wardrobe', -3.55, 3.2, 90],
            ['table-and-chairs', 1, 2.6, 0],
            ['ceiling-debris', 8.5, -0.6, 0],
            ['couch-fallen', 12.5, -6.5, 0],
            ['table-and-chairs', 5.2, -7, 90],
            ['mattress-bed', 7.85, 3, -90],
            ['mattress-bed', 7.85, 5.2, -90],
            ['duffle-bag-open', 4, 7.3, 0],
            ['dining-set', 12.5, 4.5, 0],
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
            ['shoe-bench', 17, -2.5, 0],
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
          out: [
            ['m1', 's', -24, 'gallery'],
            ['m2', 's', -16, 'gallery'],
            ['land', 's', -9, 'gallery'],
            ['m3', 's', -3, 'gallery'],
            ['m4', 's', 4.5, 'gallery'],
            ['m5', 's', 11, 'gallery'],
            ['m6', 's', 15.5, 'gallery'],
            ['m7', 's', 22, 'gallery'],
          ],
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
            ['lk2', 'east', 'door', -5],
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
            ['clothes-line', -24.5, -4, 90],
            ['couch-fallen', -22, -1.5, 20],
            ['wardrobe', -19.55, -6.9, -90],
            ['toilet', -18.5, -7.42, 0],
            ['toilet', -17.5, -7.42, 0],
            ['sink-counter', -14.42, -6, -90],
            ['bathtub', -18.47, -1, 0],
            ['vending-machine', -13.45, -7, 90],
            ['metal-desk', -5, -7.375, 0],
            ['office-chair', -5, -6.4, 180],
            ['filing-cabinet', -7.54, -5, 90],
            ['metal-shelving', 0, -7.495, 0],
            ['bed-double', -6.78, 4.5, 90],
            ['nightstand', -7.6, 6.3, 90],
            ['desk', -6.3, 0, 0],
            ['tv-unit', -1.36, 1.5, -90],
            ['dining-set', 2, 3.8, 0],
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
        { k: 's', r: [-30.625, -5, -28.425, 1], dir: '+z', guard: ['e'] },
        { k: 'hub', r: [11.6, 1, 13.8, 7], dir: '-z', guard: ['w'] },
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
            ['bar-counter', -7.5, -7.2, 0],
            ['vending-machine', -24.275, 0.5, 90],
            ['ceiling-debris', -17, -2.2, 0],
            ['kitchen-run', 0, -8.355, 0],
            ['kitchen-run', 2.5, -8.355, 0],
            ['kitchen-run', 5, -8.355, 0],
            ['fridge-v2', 7.2, -7.4, -90],
            ['bar-counter', 2.5, -4.2, 0],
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
            ['shoe-bench', 15.5, 7.9, 180],
            ['workbench', 26, -8.275, 0],
            ['tool-chest', 28.3, -8.4, 0],
            ['metal-shelving', 30.445, 4, -90],
            ['metal-shelving', 30.445, 6.5, -90],
            ['wood-pallet-boxes', 26.5, 2, 10],
            ['stock-crate', 27, -4.5, 0],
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
            ['b1', 'b3', 'port', -5],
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
            ['s5', 'endB', 'port', 5],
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
            ['furniture-barricade', -7, 1, 0],
            ['tv-unit', -7, -8.415, 0],
            ['couch', -7, -5.5, 180],
            ['couch', -10.9, -6.5, 90],
            ['pool-table', -7, 5, 90],
            ['toilet', -1, -8.32, 0],
            ['bathtub', 2.47, -7.785, 0],
            ['sink-counter', -1.58, -4.5, 90],
            ['bed-double', 5, -7.555, 0],
            ['wardrobe', 7.55, -4, -90],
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
            ['sink-counter', 21.42, 4.5, 90],
            ['bed-double', 27.5, -7.555, 0],
            ['wardrobe', 24.55, -5, 90],
            ['office-safe', 30.295, -2, -90],
            ['tv-unit', 27.5, 8.415, 180],
            ['couch', 27.5, 6, 0],
            ['dining-set', 29.2, 1.5, 0],
          ],
        },
      ],
    },
  };
}

const YAW = { '+z': 0, '-z': 180, '+x': 90, '-x': -90 };
const alongX = (dir) => dir === '+x' || dir === '-x';

/** A run's footprint split along its climb: the part from fraction f to its top. */
function topPart([x0, z0, x1, z1], dir, f) {
  if (dir === '+z') return [x0, z0 + f * (z1 - z0), x1, z1];
  if (dir === '-z') return [x0, z0, x1, z1 - f * (z1 - z0)];
  if (dir === '+x') return [x0 + f * (x1 - x0), z0, x1, z1];
  return [x0, z0, x1 - f * (x1 - x0), z1];
}

/** The part below fraction f. */
function bottomPart([x0, z0, x1, z1], dir, f) {
  if (dir === '+z') return [x0, z0, x1, z0 + f * (z1 - z0)];
  if (dir === '-z') return [x0, z1 - f * (z1 - z0), x1, z1];
  if (dir === '+x') return [x0, z0, x0 + f * (x1 - x0), z1];
  return [x1 - f * (x1 - x0), z0, x1, z1];
}

/** The shared wall of two rooms: { axis, c, a, b } (a..b its span along the wall). */
function shared(p, q) {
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
      open(
        axis,
        c,
        at,
        type,
        undefined,
        `Dorms ${id} ${tag} ${k} ${type === 'gallery' ? 'gallery' : 'outside'}`,
      );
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
        if (plan.gallery && axis === 'z' && c === -X) {
          // the outside stair stands against the west end wall
          const [s0, s1] = [Z + 0.1 - GALLERY_RUN - 0.4, Z];
          free = free.flatMap(([u, v]) =>
            [
              [u, Math.min(v, s0)],
              [Math.max(u, s1), v],
            ].filter(([p0, p1]) => p1 - p0 > 0),
          );
        }
        free.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
        const count = b - a > 9 ? 2 : 1;
        const spots = [];
        for (const [u, v] of free.slice(0, count)) {
          if (v - u < 1.2) continue;
          if (count === 2 && free.length === 1)
            // one long stretch: two windows a third and two thirds along it
            for (const t of [1 / 3, 2 / 3]) spots.push([u + t * (v - u), Math.min(2, (v - u) / 3)]);
          else spots.push([(u + v) / 2, Math.min(2, v - u - 0.2)]);
        }
        for (const [at, w] of spots) openings.push({ axis, c, at, w, y: yb + 0.9, h: 1.3, glass });
      }
    }
    // Furnishings (no loot)
    fl.furn.forEach(([pf, x, z, yaw], k) =>
      n.push(
        prefab(
          pf,
          x,
          z,
          { id: `${id}-${f ? 'u' : 'g'}-${k + 1}-${pf}`, ...(yaw ? { yaw } : {}) },
          yb,
        ),
      ),
    );
  });
  n.push(...roomWalls({ rooms, openings, inside: C['ship-inside'], outside: C.barracks }));

  // The upper floor, holed over the stairs and over the collapses' upper part; the roof.
  const holes = [
    ...plan.stairs.map((s) => s.r),
    ...(plan.collapses ?? []).map((c) => topPart(c.r, c.dir, COLLAPSE_HOLE)),
  ];
  n.push(
    ...union([[-X, -Z, X, Z]], holes, G, U, C.deck).map((b, k) => ided(`${id}-floor-${k + 1}`, b)),
  );
  n.push(ided(`${id}-roof`, box(-X - 0.3, -Z - 0.3, X + 0.3, Z + 0.3, UT, UT + 0.3, C.barracks)));

  // The stairs: each guarded side walled below (all of it, or its upper half when the stair
  // stands open in a room), railed round the hole above, and a rail across the foot.
  for (const s of plan.stairs) {
    const [x0, z0, x1, z1] = s.r;
    const ax = alongX(s.dir);
    n.push({
      type: 'stairs',
      id: `${id}-stairs-${s.k}`,
      color: steel,
      pos: [(x0 + x1) / 2, 0, (z0 + z1) / 2],
      ...(YAW[s.dir] ? { yaw: YAW[s.dir] } : {}),
      size: ax ? [z1 - z0, U, x1 - x0] : [x1 - x0, U, z1 - z0],
    });
    const [lx0, lz0, lx1, lz1] = s.half ? topPart(s.r, s.dir, 0.5) : s.r;
    for (const side of s.guard) {
      const at = (bx0, bz0, bx1, bz1) =>
        ({
          w: [x0 - 0.1, bz0, x0, bz1],
          e: [x1, bz0, x1 + 0.1, bz1],
          n: [bx0, z0 - 0.1, bx1, z0],
          s: [bx0, z1, bx1, z1 + 0.1],
        })[side];
      n.push(ided(`${id}-stairs-${s.k}-wall-${side}`, box(...at(lx0, lz0, lx1, lz1), 0, G, steel)));
      n.push(
        ided(`${id}-stairs-${s.k}-rail-${side}`, box(...at(x0, z0, x1, z1), U, U + RAIL, C.crane)),
      );
    }
    const foot = {
      '+z': [x0, z0 - 0.05, x1, z0 + 0.05],
      '-z': [x0, z1 - 0.05, x1, z1 + 0.05],
      '+x': [x0 - 0.05, z0, x0 + 0.05, z1],
      '-x': [x1 - 0.05, z0, x1 + 0.05, z1],
    }[s.dir];
    n.push(ided(`${id}-stairs-${s.k}-rail-foot`, box(...foot, U, U + RAIL, C.crane)));
  }

  // The collapses: a fallen slab from the ground up to the hole's top edge, walked by the AI.
  // Two ramps at one slope: the low part under the slab, the high part in the hole on a
  // plinth (one ramp's bounds would cut into the slab over its low end).
  for (const c of plan.collapses ?? []) {
    const low = bottomPart(c.r, c.dir, COLLAPSE_HOLE);
    const high = topPart(c.r, c.dir, COLLAPSE_HOLE);
    const y = COLLAPSE_HOLE * U;
    const ramp = ([x0, z0, x1, z1], k, y0, rise) => ({
      type: 'ramp',
      id: `${id}-collapse-${c.k}-${k}`,
      color: C.deck,
      pos: [(x0 + x1) / 2, y0, (z0 + z1) / 2],
      ...(YAW[c.dir] ? { yaw: YAW[c.dir] } : {}),
      size: alongX(c.dir) ? [z1 - z0, rise, x1 - x0] : [x1 - x0, rise, z1 - z0],
    });
    n.push(ramp(low, 'low', 0, y));
    n.push(ramp(high, 'high', y, U - y));
    n.push(ided(`${id}-collapse-${c.k}-plinth`, box(...high, 0, y, C.deck)));
  }

  // The mess hall's columns (eye-height cover in the big room).
  (plan.columns ?? []).forEach(([x, z], k) =>
    n.push(
      ided(`${id}-column-${k + 1}`, box(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, G, C.barracks)),
    ),
  );

  // The south block's gallery: a walkway along the courtyard side upstairs, its outside stair
  // up the block's west end (the user's rule: a dorm block's stairs go on a short face, never
  // along a long one), rising toward the courtyard onto a corner landing; columns under it,
  // railed.
  if (plan.gallery) {
    const { x0: c0, x1: g1 } = plan.gallery;
    const [ga, gb] = [Z + 0.1, Z + 2.2];
    const [s0, s1] = [-X - 2.4, -X - 0.1]; // the stair's lane, off the end wall
    const g0 = s0; // the gallery runs on round the corner as the stair's landing
    n.push(ided(`${id}-gallery`, box(g0, ga, g1, gb, U - 0.2, U, C.deck)));
    n.push({
      type: 'stairs',
      id: `${id}-gallery-stairs`,
      color: steel,
      pos: [(s0 + s1) / 2, 0, ga - GALLERY_RUN / 2],
      size: [s1 - s0, U, GALLERY_RUN],
    });
    // walled on its open side (the end wall is the other)
    n.push(
      ided(
        `${id}-gallery-stairs-side`,
        box(s0 - 0.1, ga - GALLERY_RUN, s0, ga, 0, U + RAIL, steel),
      ),
    );
    n.push(ided(`${id}-gallery-rail`, box(g0, gb - 0.1, g1, gb, U, U + RAIL, C.crane)));
    n.push(ided(`${id}-gallery-rail-e`, box(g1 - 0.1, ga, g1, gb - 0.1, U, U + RAIL, C.crane)));
    n.push(ided(`${id}-landing-rail-w`, box(g0, ga, g0 + 0.1, gb - 0.1, U, U + RAIL, C.crane)));
    n.push(
      ided(`${id}-landing-column`, box(g0 + 0.1, gb - 0.4, g0 + 0.4, gb - 0.1, 0, U - 0.2, steel)),
    );
    for (let k = 0; k < 7; k++) {
      const x = c0 + 9 + (k * (g1 - c0 - 10)) / 6;
      n.push(
        ided(
          `${id}-gallery-column-${k + 1}`,
          box(x - 0.15, gb - 0.4, x + 0.15, gb - 0.1, 0, U - 0.2, steel),
        ),
      );
    }
  }
  return n;
}

/**
 * The skybridge between the west block's upstairs lobby and the north block's stairwell, in
 * the map, enclosed and glazed, on columns; and the courtyard's cover.
 * @param {{ C: Record<string, any>, x0: number, x1: number, z: number,
 *   yard: [number, number, number, number] }} o the bridge's ends (x) and middle (z); the
 *   courtyard's rectangle in the map
 */
export function dormsYard({ C, x0, x1, z, yard }) {
  const n = [];
  const glass = C['ship-glass'];
  const [z0, z1] = [z - 1.5, z + 1.5];
  const [b0, b1] = [x0 + 0.1, x1 - 0.1];
  n.push(ided('sky-floor', box(b0, z0, b1, z1, U - 0.2, U, C.deck)));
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
      outside: C.barracks,
    }).map((w, k) => ({ ...w, id: `sky-wall-${k + 1}` })),
  );
  n.push(ided('sky-roof', box(b0, z0 - 0.2, b1, z1 + 0.2, U + 2.6, U + 2.85, C.barracks)));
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

  // The courtyard: drying sheds (roofs on posts), the smoking shelter, planter walls, a minibus.
  const [yx0, yz0, yx1, yz1] = yard;
  const at = (fx, fz) => [yx0 + fx * (yx1 - yx0), yz0 + fz * (yz1 - yz0)];
  const shed = (k, [cx, cz]) => {
    for (const [p, dx, dz] of [
      [1, -2.8, -1.3],
      [2, 2.8, -1.3],
      [3, -2.8, 1.3],
      [4, 2.8, 1.3],
    ])
      n.push(
        ided(
          `yard-shed-${k}-post-${p}`,
          box(cx + dx - 0.1, cz + dz - 0.1, cx + dx + 0.1, cz + dz + 0.1, 0, 2.6, C.fence),
        ),
      );
    n.push(
      ided(`yard-shed-${k}-roof`, box(cx - 3.1, cz - 1.6, cx + 3.1, cz + 1.6, 2.6, 2.75, C.shed)),
    );
    n.push(
      ided(`yard-shed-${k}-back`, box(cx - 2.7, cz - 1.5, cx + 2.7, cz - 1.3, 0, 2.2, C.shed)),
    );
    n.push(
      ided(
        `yard-shed-${k}-lines`,
        drawn(cx - 2.7, cz - 0.6, cx + 2.7, cz + 0.6, 1.7, 1.72, '#d9d4c7'),
      ),
    );
  };
  shed(1, at(0.25, 0.3));
  shed(2, at(0.62, 0.7));
  n.push(prefab('ad-shelter', ...at(0.08, 0.72), { id: 'yard-smoking-shelter', yaw: 90 }));
  for (const [k, fx, fz, w, d] of [
    [1, 0.42, 0.6, 6, 1.2],
    [2, 0.8, 0.3, 1.2, 6],
    [3, 0.47, 0.22, 1.2, 4],
  ]) {
    const [cx, cz] = at(fx, fz);
    n.push(
      ided(
        `yard-planter-${k}`,
        box(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, 0, 1, C.concrete),
      ),
    );
  }
  n.push(
    prefab('city-bus', ...at(0.9, 0.62), {
      id: 'yard-minibus',
      colors: { paint: '#d8d4c8', 'paint-dark': '#a9a59b' },
    }),
  );
  return n;
}
