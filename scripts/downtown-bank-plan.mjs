// Downtown's central bank, its plan: rooms, ways through and every piece of furniture, as a sheet
// for review (docs/features/maps/downtown.md). scripts/downtown-bank.mjs builds from it, so change
// the plan, not the builder.
// Laid out as a bank works: customers in the west, money in the east, each with its own stair, and
// the two halves meet only at the teller line above and before the vault below.
// - customers: vestibule, banking hall, safe deposit desk, their stair, deposit boxes, private vault;
// - staff: street door, staff room, behind the tellers, a folded stair, cash handling;
// - money: truck bay, cash lift (jammed halfway: a way down and never up), cash handling, vault.
// The vault has one door and earth or thick concrete on every side; only the break-in event opens it
// *(the user's call)*. The private vault is the key room *(the user's call)*. A luggage shop on the
// riverwalk was rented as a front: its back wall is broken through into the records *(the user's idea)*.
// Map meters, north up; the river is north.
//
//   node scripts/downtown-bank-plan.mjs [out.png]   (default node_modules/.cache/downtown-bank-plan.png)
//   node scripts/downtown-bank-plan.mjs --watch     who can watch what, and how far each way in is, instead
import { resolve } from 'node:path';
import { D, P, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';
import { walk, watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [226, 281, 264, 305.5];
export const BELOW = [222, 271.5, 275, 305.5];
/** The customers' stair, down: its head at the north. */
export const PUBLIC = [226.1, 289.4, 229.1, 297];
/** The staff's, folded: down by the west flight, a landing at the south, on by the east one. */
export const STAFF = [[250.6, 299.6, 252.6, 303.4], [252.9, 299.6, 254.9, 303.4]];
/** The cash lift's shaft, and its platform jammed halfway down. */
export const SHAFT = [260.4, 295, 264, 299.6];
export const PLATFORM = [260.5, 295.1, 263.9, 297.3];

const T = placer({
  'office-safe': [0.9, 0.84],
  'teller-counter': [3, 0.8], 'reception-desk': [4.1, 1.1], 'teller-counter-smashed': [3, 0.8], 'dug-earth': [3, 1.6], 'dorm-boiler': [1.14, 1, true], 'writing-island': [2.4, 0.84], 'velvet-rope': [2.36, 0.36], 'mall-bench': [2.3, 0.57], 'metal-desk': [1.5, 0.75], 'office-chair': [0.61, 0.65],
  'executive-desk': [3.2, 1.31], 'metal-shelving': [1.2, 0.5, true], 'potted-plant': [0.95, 0.97], 'leather-sofa': [2.24, 0.96], 'coffee-table': [1.1, 0.59], 'cash-bag-cage': [0.9, 0.76, true],
  'cash-pallet': [1.2, 1], 'cash-counting-table': [1.93, 0.9], 'cash-shelf': [1.2, 0.5, true], 'folding-table-set': [1.84, 2.03], 'fridge-v2': [0.86, 0.83, true], 'vending-machine': [1, 0.8, true],
  'kitchen-run': [2.44, 0.64, true], 'roll-cage': [0.86, 0.76, true], 'locker-bench': [1.9, 0.42], 'console-bank': [3.64, 0.9], 'compact-shelving': [2.8, 2.04, true],
  desk: [1.6, 0.76], 'deposit-boxes': [3.04, 0.54, true], 'file-shelf': [1.2, 0.46, true], 'display-partition': [3.04, 0.3, true], atm: [0.9, 0.9, true], 'note-sorter': [2.6, 1, true],
  'pump-set': [2.4, 0.9], 'ups-cabinet': [1.2, 0.86, true], 'packing-bench': [2, 0.9, true], 'metal-cabinet': [1.32, 0.64], 'luggage-stand': [3, 0.9],
  'till-counter': [3.1, 0.85], 'luggage-cart': [1.26, 0.66, true], 'armored-van-closed': [3, 7.72, true], 'bunker-generator': [3.7, 1.7, true], 'vault-drill': [2.17, 1.41, true], 'coin-pallet': [1.2, 1, true], 'water-cooler': [0.42, 0.41],
});
const pillar = (x, z) => P('', x - 0.45, z - 0.45, 0.9, 0.9, true);
const box = (name, [a, b, c, d], tall) => P(name, a, b, c - a, d - b, tall);
const solid = (rect) => space('', 'sealed', rect);
const zone = (z, s) => ({ ...s, zone: z });
const VESTIBULE = [239.6, 281, 250.4, 285.4];
/** Takes a corner out of the vault lobby, so nobody in it watches every way in at once. */
const COIN = [246, 288, 255, 292];
/** The vault's blast wall, run on into the lobby: from the lobby's wide end it hides the drill. */
const PIER = [243.6, 293.4, 245, 295.5];

export const BANK = {
  name: 'Central bank',
  scale: 21,
  floors: [
    {
      name: 'Street floor',
      foot: FOOT,
      context: [['Forecourt, over the river wall', [226, 271.5, 264, 277.8]], ['Portico', [233.8, 277.8, 256.2, 281]], ['South street', [226, 305.5, 264, 308.5]]],
      flows: [
        ['customers', [[241, 279], [241, 283.2], [238, 283.2], [238, 291.2], [232, 291.2], [230.4, 288.6], [227.6, 288.6], [227.6, 290.6]]],
        ['staff', [[232, 307], [232, 301.4], [236.6, 300], [236.6, 297.2], [251.6, 297.2], [251.6, 300.6]]],
        ['money', [[259.6, 307], [259.6, 296.2], [262.2, 296.2]]],
      ],
      doors: [
        D(241, 281, 1.8, 'x', 'outside'), D(249, 281, 1.8, 'x', 'outside'), // the front, between the columns
        D(239.6, 283.2, 2, 'z', 'open'), D(250.4, 283.2, 2, 'z', 'open'), // the vestibule turns you left or right
        D(226, 283.4, 1.6, 'z', 'outside'), // the cash machines' own door
        D(235, 286.4, 1.6, 'z', 'open'), // and into the hall
        D(235, 291.2, 3, 'z', 'open'), // the safe deposit desk
        D(229.2, 288.5, 1.7, 'z', 'open'), // the customers' stair, its head
        D(235, 297.5, 1.4, 'z'), // the clerk's way behind the tellers
        D(245, 294.3, 19.8, 'x', 'counter'), // the teller line
        D(255, 284.2, 1.4, 'z'), D(255, 289.6, 1.4, 'z'), // manager, loans
        D(255, 296.3, 1.4, 'z'), // behind the tellers to the truck bay
        D(236.6, 298.5, 1.5, 'x'), D(247.4, 298.5, 1.5, 'x'), // to the staff room and the counting room
        D(251.65, 298.5, 1.9, 'x', 'open'), // the staff stair's head
        D(232, 305.5, 1.6, 'x', 'outside'), // the staff's door
        D(258.3, 305.5, 5, 'x', 'outside'), // the truck bay's shutter, up
        D(260.4, 296.2, 2, 'z', 'open'), // the lift's gate, open on the shaft
      ],
      windows: [W(237, 281, 2.6, 'x'), W(245, 281, 2.6, 'x'), W(253, 281, 2.6, 'x'), W(230.5, 281, 3.4, 'x'), W(264, 283, 2.4, 'z'), W(259.5, 281, 3.4, 'x')],
      rooms: [
        zone('public', space('Banking hall', 'room', [235, 281, 255, 294.3], {
          key: 'hall', why: 'two storeys high: writing desks in the middle, tellers across the back', loot: 'dropped bags, small cash', label: [245.2, 287.3], minus: [VESTIBULE],
          things: [
            ...[239.4, 251].map((x) => pillar(x, 291)), T('writing-island', 243, 289.4, 0, 'slips'), T('writing-island', 247.4, 289.4, 0, 'slips'),
            ...row(3, 2.6, (o) => T('velvet-rope', 242.6 + o, 291.7, 0)), T('leather-sofa', 236.4, 281.8, 0), T('potted-plant', 238.1, 281.65), T('potted-plant', 251.9, 281.65), T('leather-sofa', 253.6, 281.8, 0), T('mall-bench', 254.5, 292.3, -90),
          ],
        })),
        zone('public', space('Vestibule', 'room', VESTIBULE, { key: 'vestibule', why: 'two doors in, then left or right', loot: '', label: [245.2, 283.4], things: [] })),
        zone('public', space('Cash machines', 'room', [226, 281, 235, 287.5], {
          key: 'atms', why: 'open all night by its own door', loot: 'small cash', label: [230.6, 283.4],
          things: [...row(5, 1, (o) => T('atm', 227.4 + o, 286.9, 180)), T('potted-plant', 234.2, 282)],
        })),
        zone('public', space('Safe deposit desk', 'room', [229.2, 287.5, 235, 298.5], {
          key: 'desk', why: 'customers sign in here, then take their stair down', loot: 'keys to boxes', label: [232.1, 295.8],
          things: [T('reception-desk', 232.8, 289.5, 0, 'sign in'), T('office-chair', 232.8, 288.4, 0), T('leather-sofa', 229.85, 292.6, 90), T('coffee-table', 231.4, 292.6, 90), ...row(2, 1.24, (o) => T('file-shelf', 230.1 + o, 298.1, 180))],
        })),
        zone('public', space('', 'stairwell', [226, 287.5, 229.2, 298.5], { things: [box('down', PUBLIC)] })),
        zone('public', space('Manager', 'room', [255, 281, 264, 288], {
          key: 'manager', why: 'the corner office', loot: 'desk; sometimes the key', label: [258.2, 286.5],
          things: [T('executive-desk', 260.2, 284.2, -90, 'desk'), T('office-chair', 261.6, 284.2, -90), T('leather-sofa', 257.4, 281.7, 0), T('file-shelf', 263.6, 286.9, -90)],
        })),
        zone('public', space('Loans', 'room', [255, 288, 264, 295], {
          key: 'loans', why: 'three desks in a row, files behind', loot: 'bank papers', label: [259.4, 290.1],
          things: [...row(3, 2.4, (o) => T('desk', 257.8 + o, 292.4, 0)), ...row(3, 2.4, (o) => T('office-chair', 257.8 + o, 293.2, 180)), ...row(4, 1.24, (o) => T('file-shelf', 258.2 + o, 294.6, 180))],
        })),
        zone('staff', space('Behind the tellers', 'room', [235, 294.3, 255, 298.5], {
          key: 'tellers', why: 'the staff\'s way across: every back room opens off it', loot: 'tills', label: [243.4, 296.8],
          things: [...[0, 1, 3, 4, 5].map((i) => T('teller-counter', 236.8 + i * 3.04, 294.85, 180, i ? '' : 'tellers')), T('teller-counter-smashed', 242.88, 294.85, 180, 'glass smashed'), ...row(3, 1.24, (o) => T('file-shelf', 239.6 + o, 298.1, 180))],
        })),
        zone('staff', space('Staff room', 'room', [226, 298.5, 238, 305.5], {
          key: 'staff', why: 'the street door, coats and lunch', loot: 'food, lockers', label: [232, 301.6],
          things: [T('kitchen-run', 227.4, 299, 0), T('fridge-v2', 229.15, 299.3, 0), T('folding-table-set', 228.4, 302.6, 0), ...row(2, 1.4, (o) => T('metal-cabinet', 235 + o, 305.05, 180)), T('locker-bench', 235.6, 303.4, 0)],
        })),
        zone('money', space('Counting room', 'room', [238, 298.5, 250.5, 305.5], {
          key: 'count', why: 'the tills are counted here at closing', loot: 'small cash', label: [244.2, 301.2],
          things: [...row(3, 2.7, (o) => T('cash-counting-table', 241.2 + o, 302.8, 0, 'count')), ...row(3, 2.7, (o) => T('office-chair', 241.2 + o, 303.7, 180)), T('note-sorter', 239.9, 299.1, 0, 'sorter'), ...row(4, 1.22, (o) => T('cash-shelf', 243 + o, 305.1, 180))],
        })),
        zone('staff', space('', 'stairwell', [250.5, 298.5, 255, 305.5], { things: [box('down', STAFF[0]), box('', STAFF[1])] })),
        zone('money', space('Truck bay', 'room', [255, 295, 264, 305.5], {
          key: 'bay', why: 'the van backs in; the cash goes down by the lift', loot: 'the van', label: [261.5, 301.2], minus: [SHAFT],
          things: [T('armored-van-closed', 257, 301.2, 0, 'van')],
        })),
        zone('money', space('', 'stairwell', SHAFT, { things: [box('lift, jammed', PLATFORM)] })),
      ],
    },
    {
      name: 'Vault level, at the riverwalk\'s height',
      foot: BELOW,
      context: [['The riverwalk', [222, 267.5, 275, 271.5]]],
      flows: [
        ['customers', [[227.6, 296], [227.6, 297.8], [233.4, 297.8], [233.4, 288.4], [231.6, 283.6], [225.8, 283.6]]],
        ['staff', [[253.9, 301], [253.9, 297.2], [257, 297.2], [257, 293.6], [248.6, 293.6], [248.6, 296.4]]],
        ['money', [[262.2, 298.4], [262.2, 301], [257.8, 301], [257.8, 294.2], [248, 294.2], [248, 299.4]]],
        ['diggers', [[250.4, 270], [250.4, 278.6], [245, 280.4], [245, 283.6]]],
      ],
      doors: [
        D(250.33, 271.5, 2.1, 'x', 'outside'), D(250.4, 277.6, 1.4, 'x'), // the luggage shop
        D(245, 282, 1.8, 'x', 'breach'), // the broken wall
        D(229.2, 297.7, 1.6, 'z', 'open'), // the customers' stair, its foot
        D(233.4, 290.5, 2.4, 'x', 'open'), // to the boxes
        D(229.2, 283.6, 1.4, 'z', 'locked'), // the private vault
        D(231.4, 299.5, 1.6, 'x', 'open'), // the booths
        D(238, 286.6, 1.4, 'z'), // boxes to records
        D(238, 291.7, 1.8, 'z', 'gate'), // the grille between the two halves
        D(240, 288, 1.6, 'x'), // records to the vault lobby
        D(255, 284.2, 1.4, 'z'), // records to the plant
        { ...D(247, 295.5, 4, 'x', 'open'), full: true }, D(247, 298.5, 2.6, 'x', 'vault'), // the recess round the corner, and the vault at its end
        D(246, 290.2, 1.6, 'z', 'open'), // the coin store
        D(255, 293.8, 1.8, 'z', 'gate'), // the lobby's other grille, to cash handling
        { ...D(252.75, 298.5, 4.5, 'x', 'open'), full: true }, D(255, 297.1, 2, 'z', 'open'), // the staff stair's foot
        { ...D(262.2, 299.6, 3.6, 'x', 'open'), full: true }, // the lift, below: the shaft's whole side
        D(264.6, 290, 1.4, 'x'), // plant to cash handling
        D(267, 287.6, 1.4, 'z'), D(267, 291.4, 1.4, 'z'), // the guards: to both
      ],
      windows: [W(243.67, 271.5, 2.5, 'x'), W(247, 271.5, 2.5, 'x')],
      rooms: [
        zone('shop', space('Luggage shop', 'room', [242, 271.5, 252, 277.6], {
          key: 'shop', why: 'rented as a front; bags still in the window', loot: 'backpacks', label: [247, 274.6],
          things: [T('luggage-stand', 242.65, 274.6, 90, 'cases'), T('luggage-stand', 246.2, 272.4, 180, 'cases'), T('till-counter', 246.4, 276.9, 180, 'till')],
        })),
        zone('shop', space('Stockroom', 'room', [242, 277.6, 252, 282], {
          key: 'stock', why: 'the dug earth, the tools, the hole', loot: 'digging tools', label: [248.3, 279.5],
          things: [T('dug-earth', 243.7, 278.6, 0, 'dug earth'), T('luggage-cart', 251.4, 280.6, 90), ...row(2, 1.24, (o) => T('metal-shelving', 247.6 + o, 281.6, 180))],
        })),
        solid([222, 271.5, 242, 281]), solid([238, 281, 242, 282]), solid([252, 271.5, 275, 279]), solid([252, 279, 255, 282]), solid([267, 279, 275, 285]),
        solid([222, 287.5, 226, 305.5]), solid([226, 298.5, 229.2, 299.5]), solid([238, 295.5, 240, 305.5]), solid([249, 295.5, 250.5, 305.5]), solid([240, 304.5, 249, 305.5]),
        solid([240, 295.5, 245, 298.5]), solid(PIER), solid([267, 296, 275, 305.5]),
        zone('public', space('', 'stairwell', [226, 287.5, 229.2, 298.5], { things: [box('up', PUBLIC)] })),
        zone('public', space('Safe deposit lobby', 'room', [229.2, 290.5, 238, 299.5], {
          key: 'lobby', why: 'the attendant checks you in; the grille beyond is staff only', loot: 'the attendant\'s desk', label: [233.8, 293.2],
          things: [T('metal-desk', 236, 297.6, 90, 'attendant'), T('office-chair', 236.9, 297.6, -90), T('leather-sofa', 229.85, 293.2, 90), pillar(233.6, 295.2)],
        })),
        zone('public', space('Viewing booths', 'room', [226, 299.5, 238, 305.5], {
          key: 'booths', why: 'where you open your box in private', loot: 'things left behind', label: [234.4, 301.3],
          things: [...row(4, 2.4, (o) => T('display-partition', 228.6 + o, 303.88, 90)), ...row(5, 2.38, (o) => T('desk', 227.36 + o, 305, 180))],
        })),
        zone('public', space('Deposit boxes', 'room', [229.2, 281, 238, 290.5], {
          key: 'boxes', why: 'the ordinary customers\' boxes, floor to ceiling', loot: 'a few boxes forced open', label: [233.4, 282.9],
          things: [T('deposit-boxes', 231.6, 281.4, 0), T('deposit-boxes', 234.7, 281.4, 0), T('deposit-boxes', 229.6, 286.8, 90), T('deposit-boxes', 233.7, 286.1, 180), T('deposit-boxes', 233.7, 286.66, 0, 'boxes'), T('deposit-boxes', 236.5, 290.1, 180)].slice(0, 5),
        })),
        zone('key', space('Private vault', 'room', [222, 281, 229.2, 287.5], {
          key: 'private', hot: true, why: 'the best clients\' boxes, and a seat to open them in', loot: 'KEY ROOM: jewelry', label: [226, 284.4],
          things: [...row(2, 3.06, (o) => T('deposit-boxes', 224 + o, 281.4, 0)), T('leather-sofa', 225.6, 286.86, 180), T('office-safe', 223.3, 286.98, 180, 'safe'), T('potted-plant', 227.8, 286.8), T('writing-island', 222.7, 284.2, 90)],
        })),
        zone('back', space('Records', 'room', [238, 282, 255, 288], {
          key: 'records', why: 'the ledgers; the diggers came out here, short of the vault', loot: 'bank papers', label: [245.1, 285.2],
          things: [T('compact-shelving', 241.2, 284.6, 90, 'ledgers'), T('compact-shelving', 248.6, 284.6, 90, 'ledgers'), T('compact-shelving', 252, 284.6, 90, 'ledgers')],
        })),
        zone('back', space('Plant', 'room', [255, 279, 267, 290], {
          key: 'plant', why: 'boiler, generator, and the pumps that keep the river out', loot: 'tools, fuel, parts', label: [261, 286.9],
          things: [...row(3, 3, (o) => T('pump-set', 257.6 + o, 280.2, 0, 'pump')), T('bunker-generator', 259.8, 283.6, 0, 'generator'), T('dorm-boiler', 263.4, 283.6, 0, 'boiler'), T('dorm-boiler', 265, 283.6, 0, 'boiler'), ...row(4, 1.25, (o) => T('ups-cabinet', 257 + o, 289.4, 180))],
        })),
        zone('money', space('Vault lobby', 'room', [238, 288, 255, 295.5], {
          key: 'vlobby', why: 'both halves meet here, before the one door', loot: 'cash waiting to go in', label: [242.4, 291.4], minus: [COIN, PIER],
          things: [...row(3, 0.95, (o) => T('cash-bag-cage', 250.4 + o, 295, 180)), ...row(3, 0.95, (o) => T('cash-bag-cage', 240.8 + o, 295, 180)), T('metal-desk', 243.8, 288.6, 0, 'guard')],
        })),
        zone('money', space('Coin store', 'room', COIN, {
          key: 'coin', why: 'too heavy to carry far: kept outside the vault, on pallets', loot: 'rolled coin', label: [250.6, 290.4],
          things: [...row(4, 1.4, (o) => T('coin-pallet', 249.8 + o, 288.7, 0)), T('cash-shelf', 254.6, 290.8, -90)],
        })),
        zone('event', space('The vault', 'room', [240, 298.5, 249, 304.5], {
          key: 'vault', hot: true, why: 'one door, opened only by the break-in event', loot: 'EVENT: one or two top finds', label: [244.5, 300],
          things: [...row(4, 1.22, (o) => T('cash-shelf', 240.4, 299.8 + o, 90)), ...row(4, 1.22, (o) => T('cash-shelf', 248.6, 299.8 + o, -90)), ...row(3, 1.6, (o) => T('cash-pallet', 242.9 + o, 303.7, 0, o === 1.6 ? 'bullion' : ''))],
        })),
        zone('money', space('', 'hall', [245, 295.5, 249, 298.5], { key: 'recess', things: [T('vault-drill', 246.2, 297.6, 0, 'drill')] })),
        zone('staff', space('', 'hall', [250.5, 295.5, 255, 298.5], { key: 'foot', things: [T('water-cooler', 250.9, 295.95, 0)] })),
        zone('staff', space('', 'stairwell', [250.5, 298.5, 255, 305.5], { things: [box('', STAFF[0]), box('up', STAFF[1])] })),
        zone('money', space('Cash handling', 'room', [255, 290, 267, 305.5], {
          key: 'cash', hot: true, why: 'off the lift, sorted, bagged and caged for the vault', loot: 'BUSY ROOM, every raid: cash', label: [261, 293], minus: [SHAFT],
          things: [
            ...row(4, 1, (o) => T('cash-bag-cage', 259.8, 296 + o, 90)), ...row(3, 2.8, (o) => T('cash-counting-table', 258.4 + o, 303, 0, 'sort')), ...row(5, 1.22, (o) => T('cash-shelf', 257.6 + o, 305.1, 180)),
            T('note-sorter', 266.4, 297.4, -90, 'sorter'), T('note-sorter', 266.4, 300.6, -90, 'sorter'), ...row(2, 1.4, (o) => T('cash-pallet', 258.6 + o, 290.7, 0)),
          ],
        })),
        zone('money', space('', 'stairwell', SHAFT, { things: [box('lift, jammed', PLATFORM)] })),
        zone('staff', space('Guards', 'room', [267, 285, 275, 296], {
          key: 'guards', why: 'cameras, lockers, the night shift\'s table', loot: 'guns and armor', label: [271.6, 291.6],
          things: [T('console-bank', 271.4, 285.6, 0, 'cameras'), T('office-chair', 271.4, 286.7, 180), T('folding-table-set', 272.6, 289, 0), ...row(3, 1.4, (o) => T('metal-cabinet', 270.4 + o, 295.55, 180)), T('locker-bench', 271.6, 294, 0)],
        })),
      ],
    },
  ],
};

if (import.meta.filename === process.argv[1]) {
  if (!process.argv.includes('--watch')) await sheet(BANK, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-bank-plan.png'));
  else {
    const [up, base] = BANK.floors;
    const bare = { ...base, rooms: base.rooms.map((r) => ({ ...r, things: r.things.filter((t) => t.prefab !== 'vault-drill') })) };
    const eye = (f) => watcher([...walls(f, f.foot), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))]);
    const at = (f, k) => f.rooms.find((r) => r.key === k);
    for (const [label, down] of [['event raid', base], ['any raid', bare]]) {
      const d = eye(down), L = at(down, 'vlobby');
      const ways = { 'customers\' grille': [238.6, 291.7], 'records door': [240, 288.6], 'cash grille': [254.4, 293.8] }, door = [248.1, 297.4];
      const n = Object.values(ways);
      console.log(`${label}: vault lobby spots that see the vault door and all three ways ${d.together(L, [door, ...n])}%, all three ways ${d.together(L, n)}%;`, Object.keys(ways).map((k, i) => `${k} hidden: ${d.together(L, n.filter((_, j) => j !== i))}%`).join(', '));
      const deep = at(down, 'recess'), q = d.spots(deep);
      console.log(`  from the recess: ${Object.entries(ways).map(([k, w]) => `${k} ${q.filter((p) => d.sees(p, w)).length}`).join(', ')} of ${q.length} spots`);
      const all = down.rooms.filter((r) => r.kind !== 'sealed' && r.kind !== 'stairwell');
      if (label === 'any raid') {
        for (const [name, s] of Object.entries({ 'the drill': door, 'customers\' foot': [230, 297.7], 'staff foot': [254, 297.6], 'broken wall': [245, 282.7], 'private vault door': [229.9, 283.6] }))
          console.log(`  ${name}: seen from`, all.map((r) => [r.name || 'landing', d.spots(r).filter((q) => d.sees(q, s)).length]).filter(([, c]) => c).map((p) => p.join(' ')).join(', '), 'm²');
        for (const r of down.rooms.filter((x) => x.key)) { const b = d.best(r, d.spots(r)); console.log(`  ${r.name}: best spot sees ${b.share}%`, b.at); }
      }
    }
    const u = eye(up), H = at(up, 'hall');
    console.log(`hall: both vestibule doors at once from ${u.together(H, [[240, 283.2], [250.4, 283.2]])}%, best spot ${u.best(H, u.spots(H)).share}%`);
    const V = [248.1, 297.4], C = [257, 292.6], K = [230, 283.6], solids = new Map([up, bare, base].map((f) => [f, [...walls(f, f.foot), ...f.rooms.filter((q) => q.kind === 'sealed').map((q) => q.rect), ...f.rooms.flatMap((q) => q.things.map((t) => t.rect))]])), far = (f, a, b) => walk(f.foot, solids.get(f), a, b);
    const pub = far(up, [243.2, 281.6], [228, 288.6]) + 9, staff = far(up, [232, 304.9], [251.65, 299]) + 11, lift = far(up, [259.4, 304.9], [259.9, 296.2]) + 4;
    const n = (v) => Math.round(v);
    for (const [name, start, lead] of [['front', [228, 297.7], pub], ['staff door', [253.85, 298.9], staff], ['truck bay and lift', [262.2, 300.2], lift], ['luggage shop', [250.4, 272.1], 0]])
      console.log(`from the ${name}: vault door ${n(lead + far(base, start, V))} m, cash handling ${n(lead + far(bare, start, C))} m, private vault ${n(lead + far(bare, start, K))} m`);
  }
}
