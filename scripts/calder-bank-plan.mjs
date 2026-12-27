// Calder's bank re-planned inside its shell (docs/features/maps/calder.md → Bank), in the
// shop plans' shape and drawn by their sheet for the user's review before anything is
// rebuilt. The outline, the portico, the banking hall, both stairs, the vault level's holes
// and all four ways in stay where scripts/calder-bank.mjs built them. Map meters, north up.
// - Ground: the staff side's three lengths of corridor are folded into the rooms they served
//   (truck bay, counting room, staff room), so the back of house is three rooms in a row, each
//   also open to the hall behind the teller line. The loans office is closed off; its
//   paperwork is the manager's.
// - Vault level: the viewing booths stand in the lobby at the stair's foot, and the room they
//   had is closed off. The deposit room keeps its one locked door, the cash vault its two ways.
//
//   node scripts/calder-bank-plan.mjs [out.png]   (default node_modules/.cache/calder-bank-plan.png)
import { resolve } from 'node:path';
import { D, P, placer, row, space, W } from './calder-office-plan.mjs';
import { sheet } from './calder-shop-plans.mjs';

export const FOOT = [102, 142, 130, 174];
export const PUBLIC = [112, 142.1, 118.4, 144.7]; // the public stair: its head at the east end
export const STAFF = [127.3, 154.5, 129.9, 160.9]; // the staff stair: its head at the south end

const T = placer({
  'teller-counter': [3, 0.8, true], 'writing-island': [2.4, 0.84], 'velvet-rope': [2.36, 0.36], couch: [1.5, 0.81], 'potted-plant': [0.95, 0.97], 'mall-bench': [2.3, 0.57],
  'reception-desk': [4.1, 1.1], 'metal-desk': [1.5, 0.75], 'office-chair': [0.61, 0.65], 'wooden-chair': [0.42, 0.42], 'executive-desk': [3.2, 1.31], 'metal-shelving': [1.2, 0.5, true],
  'coffee-table': [1.1, 0.59], armchair: [0.86, 0.76], 'cash-bag-cage': [0.9, 0.75, true], 'armored-van': [2.4, 8.36, true], 'cash-pallet': [1.2, 1], 'cash-counting-table': [1.93, 0.9],
  'cash-shelf': [1.2, 0.5], 'folding-table-set': [1.83, 2.14], 'vending-machine': [1, 0.8, true], 'fridge-v2': [0.86, 0.83, true], 'kitchen-run': [2.44, 0.64, true], 'water-cooler': [0.42, 0.41],
  'deposit-boxes': [3.04, 0.54, true], desk: [1.6, 0.75], 'vault-drill': [2.17, 1.41, true], 'cable-drum-small': [0.76, 1], 'crate-pallet': [1.2, 1, true], 'wood-pallet-boxes': [1.21, 1.01],
});
const pillar = (x, z) => P('', x - 0.4, z - 0.4, 0.8, 0.8, true);
const SOLID = { things: [] };

export const BANK = {
  name: 'Bank',
  foot: FOOT,
  was: 1256,
  scale: 22,
  floors: [
    {
      name: 'Street floor',
      doors: [
        D(106, 158, 2.6, 'z', 'outside'), // the portico's doors
        D(102, 158, 11.6, 'z', 'open'), // the portico, open between its columns
        D(127, 142, 4.2, 'x', 'outside'), // the truck bay's shutter, up
        D(130, 170, 1.6, 'z', 'outside'), // the staff door toward the plaza
        D(102, 145, 2.2, 'z', 'outside'), // the accounts office's low window: a way in
        D(108, 148, 1.4, 'x'), // accounts
        D(114.8, 148, 5, 'x', 'open'), // the hall to the vault stair
        D(116, 168, 1.4, 'x'), // the manager, from the hall
        D(120, 171, 1.4, 'z'), // the manager, from the staff room
        D(120, 150, 1.6, 'z', 'open'), // behind the tellers to the truck bay
        D(120, 166, 1.6, 'z', 'open'), // behind the tellers to the staff room
        D(122, 154, 1.6, 'x', 'open'), // truck bay to the counting room
        D(125.8, 164, 1.6, 'x', 'open'), // counting room to the staff room, off the bay's opening's line
      ],
      windows: [W(106, 142, 2.2, 'x'), W(116, 174, 2.2, 'x')],
      rooms: [
        space('Portico', 'hall', [102, 152, 106, 164], { key: 'portico', things: [] }),
        space('', 'sealed', [102, 148, 106, 152], SOLID),
        space('', 'sealed', [102, 164, 106, 168], SOLID),
        space('Banking hall', 'room', [106, 148, 120, 168], {
          key: 'hall',
          why: 'the teller line across it, the public on the west, the tellers on the east with two ways to the back',
          loot: 'the tellers\' drawers',
          label: [111.5, 160.2],
          things: [
            ...[152.6, 155.6, 158.6, 161.6].map((z) => T('teller-counter', 116, z, -90, 'tellers')),
            T('writing-island', 110.2, 153, 90),
            T('writing-island', 110.2, 163.4, 90),
            T('velvet-rope', 113.2, 156.4, 90),
            T('velvet-rope', 113.2, 159.4, 90),
            // seats at the south end and either side of the doors
            T('mall-bench', 113, 166.9, 180, 'seats'),
            T('mall-bench', 106.5, 151.4, 90),
            T('couch', 106.7, 165.6, 90),
            T('coffee-table', 107.9, 165.6, 90),
            T('potted-plant', 106.6, 149),
            T('potted-plant', 119.4, 148.7),
            T('potted-plant', 119.3, 167.4),
            pillar(109, 151), pillar(109, 165.6), pillar(118.4, 154.2), pillar(118.4, 162.2),
          ],
        }),
        space('Vault stair', 'stairwell', [110, 142, 120, 148], {
          key: 'stair',
          label: [115, 146.6],
          things: [P('down', PUBLIC[0], PUBLIC[1], PUBLIC[2] - PUBLIC[0], PUBLIC[3] - PUBLIC[1])],
        }),
        space('Accounts', 'room', [102, 142, 110, 148], {
          key: 'accounts',
          why: 'the ledgers; its low window on the avenue is a way in',
          loot: 'bank records',
          things: [
            T('metal-desk', 104.4, 144.4, 90),
            T('office-chair', 103.4, 144.4, 90),
            // (the loot pass stands its two record cabinets on the north wall)
            T('metal-shelving', 109.55, 146, 90),
          ],
        }),
        space('Manager', 'room', [112, 168, 120, 174], {
          key: 'manager',
          why: 'the manager\'s desk, with the loans paperwork; doors to the hall and the staff room',
          loot: 'bank records, the desk',
          things: [
            // the desk is the loot pass's own piece, drawn here; its record cabinets stand on the south wall
            P('desk', 114.4, 170.95, 3.2, 1.31),
            T('office-chair', 116, 172.8, 180),
            T('wooden-chair', 115.2, 170.3),
            T('wooden-chair', 116.8, 170.3),
            T('metal-shelving', 112.45, 172.6, 90),
            T('couch', 118.6, 169.2, 0),
            T('potted-plant', 119.3, 173.3),
          ],
        }),
        space('Truck bay', 'room', [120, 142, 130, 154], {
          key: 'bay',
          why: 'the armored van under the shutter, the day\'s bags caged for the counting room',
          loot: 'the van; a cash pallet',
          label: [123.3, 149.6],
          things: [
            T('armored-van', 127.2, 148.6, 0, 'van'),
            T('cash-bag-cage', 121.6, 143.6, 0),
            T('cash-bag-cage', 122.7, 143.6, 0),
            T('metal-shelving', 120.45, 146, 90),
            T('metal-shelving', 120.45, 147.3, 90),
            T('cash-pallet', 124.6, 153.2, 90),
          ],
        }),
        space('Counting room', 'room', [120, 154, 130, 164], {
          key: 'counting',
          why: 'cash counted and shelved by the staff stair down to the vault',
          loot: 'cash on the table and shelves',
          hot: true,
          label: [123.6, 160.6],
          things: [
            P('down', STAFF[0], STAFF[1], STAFF[2] - STAFF[0], STAFF[3] - STAFF[1]),
            T('cash-counting-table', 124, 157.6, 90, 'count'),
            T('cash-shelf', 120.45, 157, 90),
            T('cash-shelf', 120.45, 158.3, 90),
            T('cash-shelf', 120.45, 159.6, 90),
            T('cash-bag-cage', 121, 163.3, 0),
            T('cash-pallet', 122.8, 163.2, 0),
          ],
        }),
        space('Staff room', 'room', [120, 164, 130, 174], {
          key: 'staff',
          why: 'the staff\'s way in from the plaza, and where they ate',
          loot: 'food, a pack',
          label: [125, 170.2],
          things: [
            T('folding-table-set', 126, 168, 0),
            T('vending-machine', 129.5, 165.4, -90),
            T('water-cooler', 129.6, 166.6),
            T('kitchen-run', 127.2, 173.58, 180),
            T('fridge-v2', 125.2, 173.2, 180),
            T('couch', 122.6, 173.4, 180),
            T('coffee-table', 122.6, 172.2),
            T('metal-shelving', 120.45, 168.6, 90),
          ],
        }),
        space('Closed off', 'sealed', [102, 168, 112, 174], { label: [107, 171.2], things: [] }),
      ],
    },
    {
      name: 'Vault level',
      doors: [
        D(117, 152, 1.4, 'x', 'locked'), // the safe deposit room: the key
        D(120, 150, 2, 'z', 'open'), // the vault door, standing open
      ],
      windows: [],
      rooms: [
        space('Vault lobby', 'room', [106, 142, 120, 152], {
          key: 'lobby',
          why: 'the public stair\'s foot: the desk, two viewing booths, and a drill left at the deposit room\'s wall',
          loot: 'the booths\' desks; the desk\'s key chance',
          label: [112.6, 147.2],
          things: [
            P('stair', PUBLIC[0], PUBLIC[1], 7.9, PUBLIC[3] - PUBLIC[1], true),
            T('reception-desk', 106.75, 146.6, 90, 'desk'),
            // two viewing booths on the south wall, a screen each side
            P('', 109.2, 149.5, 0.12, 2.4, true),
            T('desk', 107.6, 151.4, 0),
            T('office-chair', 107.6, 150.5, 180),
            T('desk', 110.8, 151.4, 0),
            T('office-chair', 110.8, 150.5, 180),
            P('', 112.4, 149.5, 0.12, 2.4, true),
            T('vault-drill', 114.7, 150.55, 0, 'drill'),
            T('cable-drum-small', 113.4, 148.6, 0),
            T('wood-pallet-boxes', 118.9, 146),
            T('velvet-rope', 116.4, 147.4, 0),
          ],
        }),
        space('Safe deposit', 'room', [114, 152, 120, 162], {
          key: 'deposit',
          why: 'the key room: boxes on three walls and the safe',
          loot: 'the draw: deposit boxes and the safe, behind the key',
          hot: true,
          label: [117, 157.4],
          things: [
            T('deposit-boxes', 119.6, 155.2, -90),
            T('deposit-boxes', 119.6, 158.3, -90),
            T('deposit-boxes', 114.4, 156.4, 90),
            T('deposit-boxes', 114.4, 159.5, 90),
            T('deposit-boxes', 117, 161.6, 180),
          ],
        }),
        space('Cash vault', 'room', [120, 148, 130, 164], {
          key: 'cash',
          why: 'the bank\'s cash on pallets and shelves; the staff stair comes down into it',
          loot: 'cash on the pallets and shelves, the bag',
          label: [125, 153.2],
          things: [
            P('stair', STAFF[0], STAFF[1], STAFF[2] - STAFF[0], 9.4, true),
            // a row of crated coin inside the vault door: from the lobby it hides the staff
            // stair's foot, so one player there can't hold both ways down (cash shelving is an
            // open frame: it doesn't block a line)
            ...row(4, 1.25, (o) => T('crate-pallet', 123.4, 149.65 + o, 90, o ? '' : 'crates')),
            T('cash-pallet', 125.2, 150.2, 0),
            T('cash-pallet', 125.2, 151.8, 0),
            T('cash-pallet', 122.6, 156.4, 90),
            T('cash-pallet', 122.6, 157.8, 90),
            T('cash-pallet', 124.2, 161.6, 0),
            T('cash-shelf', 120.5, 157, 90),
            T('cash-shelf', 120.5, 158.4, 90),
            T('cash-shelf', 128, 148.4, 0),
            T('cash-shelf', 129.25, 148.4, 0),
            T('cash-bag-cage', 125.4, 157.4, 0),
            T('cash-counting-table', 126, 162.6, 0),
          ],
        }),
        space('Closed off', 'sealed', [106, 152, 114, 162], { label: [110, 157], things: [] }),
        // never dug: solid ground round the vault level
        space('', 'sealed', [102, 142, 106, 174], SOLID),
        space('', 'sealed', [106, 162, 120, 174], SOLID),
        space('', 'sealed', [120, 164, 130, 174], SOLID),
        space('', 'sealed', [120, 142, 130, 148], SOLID),
      ],
    },
  ],
};

if (import.meta.filename === process.argv[1])
  await sheet(BANK, resolve(process.argv[2] ?? 'node_modules/.cache/calder-bank-plan.png'));
