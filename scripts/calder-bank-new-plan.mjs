// Calder's new bank (roadmap EV-0), on East Avenue between the supermarket and Haldane Street, planned
// from nothing for the user's review: nothing is built from it yet. It replaces the bank by the plaza
// (scripts/calder-bank-plan.mjs is that one, as built).
// Two buildings with the truck court between them, joined only underground:
// - the old banking hall in the south: the public's side. A double-height hall with the tellers across
//   it and a marble stair down to the vaults; offices on a gallery over the tellers' backs;
// - the secure wing in the north: the money's side. Cash comes off the trucks, is counted, and goes
//   down its own stair;
// - the vault level under both: the safe deposit room (the key) by the hall's stair, the drill vault
//   (the bank job) by the wing's, and the ledger store between them, where the staff stair comes down.
// Map meters, north up.
//
//   node scripts/calder-bank-new-plan.mjs [out.png]   (default node_modules/.cache/calder-bank-new-plan.png)
//   node scripts/calder-bank-new-plan.mjs --watch     who can watch what, instead
import { resolve } from 'node:path';
import { D, P, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './calder-shop-plans.mjs';
import { watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [228, 148, 258, 196];
export const FEATURE = [238, 185, 241, 192.4]; // the marble stair, down: its head at the south
export const STAFF = [248.1, 171, 250.9, 177.8]; // two flights over each other: up from the north end, down from the south
export const WEST = [230.1, 178.1, 235.9, 180.9]; // up to the gallery, climbing east
export const SECURE = [229.9, 148.1, 235.9, 150.9]; // down to the drill lobby, its head at the west

// `atm`, `note-sorter`, `deposit-box-row`, `coin-pallet` and `vault-door-round` are to be made
const T = placer({
  'teller-counter': [3, 0.8, true], 'writing-island': [2.4, 0.84], 'velvet-rope': [2.36, 0.36], 'mall-bench': [2.3, 0.57], 'reception-desk': [4.1, 1.1], 'metal-desk': [1.5, 0.75],
  'office-chair': [0.61, 0.65], 'executive-desk': [3.2, 1.31], 'metal-shelving': [1.2, 0.5, true], 'potted-plant': [0.95, 0.97], 'leather-sofa': [2.24, 0.96], 'coffee-table': [1.1, 0.59],
  'cash-bag-cage': [0.9, 0.76, true], 'armored-van': [2.4, 8.36, true], 'armored-van-closed': [2.4, 7.72, true], 'cash-pallet': [1.2, 1], 'cash-counting-table': [1.93, 0.9], 'cash-shelf': [1.2, 0.5, true],
  'folding-table-set': [1.84, 2.03], 'vending-machine': [1, 0.8, true], 'fridge-v2': [0.86, 0.83, true], 'kitchen-run': [2.44, 0.64, true], 'roll-cage': [0.86, 0.76, true], 'locker-bench': [1.9, 0.42],
  'console-bank': [3.64, 0.9], 'compact-shelving': [2.8, 2.04, true], 'bookcase-tall': [3.08, 0.46, true], 'conference-table-long': [5.6, 1.2], 'plan-chest': [1.3, 1.34], desk: [1.6, 0.76],
  workbench: [2.4, 0.8, true], 'repair-bench': [2.3, 0.8, true], 'deposit-boxes': [3.04, 0.54, true], 'vault-drill': [2.17, 1.41, true], 'file-shelf': [1.2, 0.46, true], 'display-partition': [3.04, 0.3, true],
  'toilet-stall': [0.98, 1.55, true], 'restroom-basin': [1.35, 0.45],
  atm: [0.9, 0.9, true], 'note-sorter': [2.6, 1, true], 'deposit-box-row': [3, 1.1, true], 'coin-pallet': [1.2, 1, true],
});
const pillar = (x, z) => P('', x - 0.45, z - 0.45, 0.9, 0.9, true);
const stair = (name, r) => P(name, r[0], r[1], r[2] - r[0], r[3] - r[1]);
const solid = (rect, name = '') => space(name, 'sealed', rect, { label: [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2] });

export const BANK = {
  name: 'Bank',
  title: 'Calder bank, new: East Avenue, two buildings joined underground',
  foot: FOOT,
  was: 1256,
  scale: 19,
  floors: [
    {
      name: 'Street floor',
      doors: [
        D(258, 190.5, 2.8, 'z', 'outside'), // the front, under the portico on East Avenue
        D(248, 196, 2.2, 'x', 'outside'), // the side doors on Haldane Street
        D(228, 193.6, 1.8, 'z', 'outside'), // the cash machines' own door on the alley
        D(228, 174.8, 1.6, 'z', 'outside'), // the staff's door on the alley
        D(228, 164, 5, 'z', 'outside'), // the truck court's gate on the alley
        D(258, 164, 5, 'z', 'outside'), // and on East Avenue
        D(258, 152, 1.6, 'z', 'outside'), // the guards' and truck crews' door on East Avenue
        // the old hall
        D(236, 190, 3, 'z', 'open'), // cash machines to the hall
        D(236, 184, 2.2, 'z', 'open'), // new accounts to the hall
        D(229.4, 181, 2, 'x', 'open'), // the west stair's foot
        D(249.5, 178, 2.4, 'x', 'open'), // behind the tellers: the staff stair down
        D(241, 178, 1.6, 'x'), // behind the tellers to the counting room
        D(255.4, 178, 1.6, 'x'), // to the loans office
        D(238, 175.4, 1.6, 'z'), // the staff room to the counting room
        D(230.5, 172, 1.2, 'x'), D(235.5, 172, 1.2, 'x'), // the restrooms
        D(248, 169.5, 2.2, 'z', 'open'), // the counting room to the staff stair up
        D(244.6, 168, 2.4, 'x', 'outside'), // the counting room's hatch on the court
        // the secure wing
        D(240, 160, 4, 'x', 'outside'), // the dock
        D(236, 156.6, 2.4, 'z', 'open'), // the screening room to the cash hall
        D(229.2, 151, 1.8, 'x', 'open'), // the wing's stair: its head
        D(232.4, 160, 1.6, 'x', 'outside'), // the screening room's door on the court
        D(250, 152.4, 1.6, 'z'), // the cash hall to the guards
      ],
      windows: [W(254, 160, 3.6, 'x'), W(258, 173, 3.4, 'z'), W(258, 185, 3, 'z'), W(241, 196, 3, 'x'), W(253.6, 196, 3, 'x'), W(228, 184.5, 3, 'z')],
      rooms: [
        space('Wing stair', 'stairwell', [228, 148, 236, 151], { key: 'secure', label: [233, 149.7], things: [stair('down', SECURE)] }),
        space('Screening', 'room', [228, 151, 236, 160], {
          key: 'screening', why: 'whoever goes down to the vaults is checked here', loot: 'little: it is a way through', label: [232, 155.8],
          things: [T('metal-desk', 234.6, 153.2, -90), T('office-chair', 235.3, 153.2, 90), T('cash-bag-cage', 228.7, 158.9, 90), T('cash-bag-cage', 228.7, 157.9, 90)],
        }),
        space('Cash hall', 'room', [236, 148, 250, 160], {
          key: 'cash', why: 'money off the trucks is sorted, counted and caged: the busy unlocked room', loot: 'cash on every table', hot: true, label: [240.6, 153.4],
          things: [
            ...row(3, 3, (o) => T('note-sorter', 238.6 + o, 149, 0, 'sorter')).slice(0, 2),
            ...row(3, 2.6, (o) => T('cash-counting-table', 239.4 + o, 155.2, 0, 'count')),
            ...row(3, 1, (o) => T('cash-bag-cage', 249.4, 155.4 + o, -90)),
            ...row(2, 1.3, (o) => T('coin-pallet', 244 + o, 158.8, 0, 'coin')),
            T('cash-pallet', 247.2, 152, 0), T('roll-cage', 236.7, 159, 90), T('cash-shelf', 249.6, 149.4, -90),
          ],
        }),
        space('Guards', 'room', [250, 148, 258, 160], {
          key: 'guards', why: 'the cameras, and armored glass onto the truck court; the truck crews wait here', loot: 'guards\' kit, jackets', label: [254.2, 155.6],
          things: [T('console-bank', 254, 158.6, 184, 'cameras'), T('office-chair', 253, 157.5, 0), T('office-chair', 255, 157.5, 0), T('metal-shelving', 257.6, 155.2, -90), T('metal-shelving', 257.6, 153.95, -90), T('locker-bench', 252.4, 148.5, 0), T('folding-table-set', 253.6, 152, 0)],
        }),
        space('Truck court', 'hall', [228, 160, 258, 168], {
          key: 'court', label: [243.6, 161.9],
          things: [T('armored-van', 235.4, 163, 90, 'truck at the dock'), T('armored-van-closed', 249.6, 165.2, 90, 'truck, pulling out'), ...row(3, 1, (o) => T('roll-cage', 238 + o, 167.3, 184))],
        }),
        space('Restroom', 'restroom', [228, 168, 233, 172], { key: 'wc-m', label: [230.5, 170.6], things: [...row(2, 1.3, (o) => T('toilet-stall', 228.95 + o, 168.95, 0)), T('restroom-basin', 232.67, 169.6, -90)] }),
        space('Restroom', 'restroom', [233, 168, 238, 172], { key: 'wc-w', label: [235.5, 170.6], things: [...row(2, 1.3, (o) => T('toilet-stall', 233.95 + o, 168.95, 0)), T('restroom-basin', 237.67, 169.6, -90)] }),
        space('Staff room', 'room', [228, 172, 238, 178], {
          key: 'staff', why: 'where the tellers came in and ate', loot: 'food, a pack', label: [235, 176],
          things: [T('folding-table-set', 233, 175.6, 0), T('kitchen-run', 230, 177.5, 184), T('fridge-v2', 231.8, 177.4, 184), T('locker-bench', 237.5, 173.5, -90)],
        }),
        space('Counting room', 'room', [238, 168, 248, 178], {
          key: 'counting', why: 'the tills are made up here, between the tellers and the court', loot: 'cash on the tables', label: [242.6, 172.9],
          things: [T('cash-counting-table', 243.4, 174.6, 0, 'count'), T('cash-counting-table', 243.4, 171.4, 0, 'count'), T('cash-shelf', 238.4, 170, 90), T('cash-shelf', 238.4, 171.3, 90), T('cash-shelf', 247.6, 173.4, -90), T('cash-shelf', 247.6, 174.7, -90), T('cash-bag-cage', 247.3, 177.2, 184)],
        }),
        space('Staff stair', 'stairwell', [248, 168, 251, 178], { key: 'staffstair', label: [249.5, 170.2], things: [stair('up / down', STAFF)] }),
        space('Loans', 'room', [251, 168, 258, 178], {
          key: 'loans', why: 'the loans desk, a window on the avenue', loot: 'bank records', label: [254.4, 173.8],
          things: [T('metal-desk', 254.4, 171, 0), T('office-chair', 254.4, 170.2, 184), T('office-chair', 254, 172.1, 0), T('file-shelf', 251.4, 171, 90), T('file-shelf', 251.4, 172.3, 90), T('bookcase-tall', 254.6, 168.4, 0), T('potted-plant', 257.2, 176.8)],
        }),
        space('West stair', 'stairwell', [228, 178, 236, 181], { key: 'west', label: [233, 179.7], things: [stair('up', WEST)] }),
        space('New accounts', 'room', [228, 181, 236, 188], {
          key: 'accounts', why: 'desks for opening an account; the way up to the gallery', loot: 'bank records', label: [232.8, 186.2],
          things: [T('desk', 231.4, 183.4, 90), T('desk', 231.4, 186, 90), T('office-chair', 230.4, 183.4, 90), T('office-chair', 230.4, 186, 90), T('file-shelf', 228.4, 187.1, 90), T('potted-plant', 235.2, 187.2)],
        }),
        space('Cash machines', 'room', [228, 188, 236, 196], {
          key: 'atms', why: 'the machines, open to the alley when the hall was shut', loot: 'a machine or two left open', label: [231.6, 192],
          things: [...row(5, 1, (o) => T('atm', 230.4 + o, 188.7, 0, o ? '' : 'ATMs')).slice(0, 4), T('atm', 235.4, 193.6, -90), T('atm', 235.4, 194.6, -90), T('mall-bench', 232, 195.5, 184)],
        }),
        space('Banking hall', 'room', [236, 178, 258, 196], {
          key: 'hall', why: 'two storeys high: the tellers across it, the marble stair down on its west side', loot: 'the tellers\' drawers', label: [248, 191.6],
          things: [
            stair('down', FEATURE),
            ...row(4, 3, (o) => T('teller-counter', 244.6 + o, 183.4, 0, 'tellers')),
            T('metal-desk', 245.6, 180.6, 184), T('metal-desk', 252.4, 180.6, 184),
            T('writing-island', 246.4, 189, 0), T('writing-island', 252.4, 189, 0),
            T('velvet-rope', 247.6, 185.8, 0), T('velvet-rope', 251.6, 185.8, 0),
            T('mall-bench', 244.4, 195.5, 184), T('leather-sofa', 253.6, 195.3, 184), T('potted-plant', 257.2, 187.6), T('potted-plant', 257.2, 193.6), T('potted-plant', 236.8, 195.2),
            ...[[243.4, 187], [250, 187], [243.4, 193], [252.4, 193]].map(([x, z]) => pillar(x, z)),
          ],
        }),
      ],
    },
    {
      name: 'Gallery',
      doors: [
        D(236, 179.5, 2.4, 'z', 'open'), // the west stair's head
        D(249.5, 178, 2.4, 'x', 'open'), // the staff stair's head
        D(255.4, 178, 1.6, 'x'), // the manager
        D(247, 182.6, 21.6, 'x', 'open'), // over the hall: a stone parapet, waist high
      ],
      windows: [W(258, 173, 3.4, 'z')],
      rooms: [
        solid([228, 148, 258, 160], 'Roof'), space('Truck court below', 'sealed', [228, 160, 258, 168], { label: [243, 164.2] }), solid([228, 168, 248, 178], 'Roof'), solid([228, 181, 236, 196], 'Roof'),
        space('Hall below', 'sealed', [236, 182.6, 258, 196], { label: [247, 190] }),
        space('', 'stairwell', [228, 178, 236, 181], { things: [stair('down', WEST)] }),
        space('', 'stairwell', [248, 168, 251, 178], { things: [stair('down', STAFF)] }),
        space('Manager', 'room', [251, 168, 258, 178], { key: 'manager', why: 'the manager\'s desk, and a view of the avenue', loot: 'the desk, the computer', label: [254.6, 174.4], things: [T('executive-desk', 254.6, 171, 0), T('office-chair', 254.6, 169.7, 184), T('bookcase-tall', 254.6, 168.4, 0), T('leather-sofa', 251.7, 175.6, 90)] }),
        space('Gallery', 'room', [236, 178, 258, 182.6], { key: 'gallery', why: 'over the tellers\' backs, looking down the hall', loot: '', label: [240.4, 180.9], things: [T('mall-bench', 246.4, 178.5, 0), T('potted-plant', 257.3, 178.8), T('potted-plant', 252, 178.8)] }),
      ],
    },
    {
      name: 'Vault level',
      doors: [
        D(236, 149.5, 2.4, 'z', 'open'), // the wing stair's foot
        D(248, 153, 1.8, 'z', 'locked'), // the drill vault: only the drill opens it
        D(239.5, 160, 2.6, 'x', 'open'), // the drill lobby to the ledger store
        D(248, 169.5, 2.4, 'z', 'open'), // the staff stair's foot
        D(245.6, 176, 2.6, 'x', 'open'), // the ledger store to the vault lobby
        D(239.5, 184.9, 2.8, 'x', 'open'), // the marble stair's foot
        D(248, 181.4, 1.6, 'z', 'locked'), // the safe deposit room: the key
      ],
      windows: [],
      rooms: [
        space('', 'stairwell', [228, 148, 236, 151], { things: [stair('up', SECURE)] }),
        space('Drill lobby', 'room', [236, 148, 248, 160], {
          key: 'drill', why: 'the bank\'s bulk cash, worth the trip in any raid; the drill stands here in a bank job raid', loot: 'cash, every raid; the looters\' kit (event)', label: [240, 150.9],
          things: [
            T('vault-drill', 247, 155.1, 90, 'drill (event)'),
            // stacked coin in an L: from the drill you watch the wing's stair or the ledger store's way,
            // never both. Keep it tall and unbroken
            ...row(4, 1.24, (o) => T('coin-pallet', 236.75 + o, 153.8, 0, 'coin')),
            ...row(7, 1.22, (o) => T('coin-pallet', 243.05, 151.93 + o, 90, 'coin')),
            T('cash-pallet', 247.2, 148.9, 90), T('cash-pallet', 245.8, 148.9, 90), T('cash-pallet', 241.6, 148.7, 0), T('cash-pallet', 240.2, 148.7, 0), T('cash-shelf', 245.4, 159.6, 184), T('cash-shelf', 247.6, 158.4, -90), T('cash-shelf', 247.6, 157.1, -90),
          ],
        }),
        space('Drill vault', 'room', [248, 149, 256, 156.5], {
          key: 'second', why: 'the bank\'s own reserve: opened only by the drill, only in a bank job raid', loot: 'one or two top finds (event)', hot: true, label: [252, 152.4],
          things: [...row(2, 3.04, (o) => T('deposit-boxes', 250.4 + o, 149.4, 0)), T('cash-shelf', 255.6, 152.2, -90), T('cash-shelf', 255.6, 153.5, -90), T('coin-pallet', 254.9, 155.8, 0), T('cash-pallet', 251.6, 155.8, 0)],
        }),
        space('Ledger store', 'room', [238, 160, 248, 176], {
          key: 'ledgers', why: 'a century of ledgers on rolling shelves; the staff stair comes down into it, and the two vaults meet through it', loot: 'bank records', label: [242.4, 173],
          things: [
            ...row(2, 2.8, (o) => T('compact-shelving', 242.8 + o, 162.6, 0, 'ledgers')),
            ...row(2, 2.8, (o) => T('compact-shelving', 239.9 + o, 166.4, 0, 'ledgers')),
            ...row(2, 2.8, (o) => T('compact-shelving', 242.5 + o, 170.2, 0, 'ledgers')),
            T('plan-chest', 238.9, 175.1), T('metal-desk', 242, 175.4, 184), T('file-shelf', 247.6, 173.4, -90),
          ],
        }),
        space('', 'stairwell', [248, 168, 251, 178], { things: [stair('up', STAFF)] }),
        space('Vault lobby', 'room', [236, 176, 248, 184.9], {
          key: 'lobby', why: 'the attendant\'s desk and two viewing booths, at the foot of the marble stair', loot: 'the desk and its key spot, the booths', label: [240.4, 182.6],
          things: [
            T('reception-desk', 237, 180.6, 90, 'desk'),
            // the booths' screens run down the room: whoever watches the marble stair can't see the key
            // room's door, and the other way about
            ...row(2, 3.04, (o) => T('display-partition', 243.4, 180.2 + o, 90, 'screen')),
            T('desk', 247.4, 183.8, -90, 'booth'), T('office-chair', 246.4, 183.8, 90), T('desk', 244.1, 181.6, 90, 'booth'), T('office-chair', 245.1, 181.6, -90),
            T('mall-bench', 238.6, 176.6, 0),
          ],
        }),
        space('', 'stairwell', [237.9, 184.9, 241.1, 192.5], { things: [stair('up', FEATURE)] }),
        space('Safe deposit', 'room', [248, 178, 258, 188], {
          key: 'deposit', why: 'the key room: walls and two rows of boxes, the safe at the far end', loot: 'the draw: boxes and the safe, behind the key', hot: true, label: [253, 183.2],
          things: [
            ...row(3, 3.04, (o) => T('deposit-boxes', 249.9 + o, 187.6, 184)),
            T('deposit-box-row', 253.4, 181, 0, 'boxes'), T('deposit-box-row', 253.4, 185, 0, 'boxes'),
            T('deposit-boxes', 257.6, 180.6, -90), T('deposit-boxes', 257.6, 184.4, -90),
          ],
        }),
        // solid ground
        solid([248, 148, 258, 149]), solid([256, 149, 258, 156.5]), solid([228, 151, 236, 184.9]), solid([236, 160, 238, 176]), solid([248, 156.5, 258, 168]), solid([251, 168, 258, 178]), solid([228, 184.9, 237.9, 196]), solid([241.1, 184.9, 248, 196]), solid([248, 188, 258, 196]), solid([237.9, 192.5, 241.1, 196]),
      ],
    },
  ],
};

const noDrill = (f) => ({ ...f, name: `${f.name}, no drill`, rooms: f.rooms.map((r) => ({ ...r, things: r.things.filter((t) => t.prefab !== 'vault-drill') })) });

if (import.meta.filename === process.argv[1] && process.argv[2] !== '--watch')
  await sheet(BANK, resolve(process.argv[2] ?? 'node_modules/.cache/calder-bank-new-plan.png'));
else if (import.meta.filename === process.argv[1])
  // the drill is there only in a bank job raid, so the vault level is measured with it and without
  for (const f of [...BANK.floors, noDrill(BANK.floors[2])]) {
    const w = watcher([...walls(f, FOOT), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))]);
    const on = (d, [a, b, c, e]) => d.x > a - 0.2 && d.x < c + 0.2 && d.z > b - 0.2 && d.z < e + 0.2;
    for (const r of f.rooms.filter((q) => q.kind === 'room' || q.key === 'court')) {
      const ways = f.doors.filter((d) => on(d, r.rect)).map((d) => [d.x, d.z]);
      const b = w.best(r, ways);
      console.log(`${f.name} / ${r.name}: ${ways.length} ways; best spot sees ${b.sees} and ${b.share}% of it, at ${b.at}; ${w.together(r, ways)}% of spots see every way`);
    }
    if (f.name === 'Street floor')
      for (const [name, a, b] of [['court gate to gate', [228.4, 164], [257.6, 164]], ['court, north side', [228.4, 162.4], [257.6, 162.4]], ['court, south side', [228.4, 166.2], [257.6, 166.2]], ['front door to the alley door', [257.6, 190.5], [228.4, 193.6]]]) console.log(`  ${name}: ${w.sees(a, b) ? 'open' : 'blocked'}`);
    if (f.name.startsWith('Vault level')) {
      const room = (k) => f.rooms.find((r) => r.key === k);
      const [wing, ledgers, drill] = [[236.3, 149.5], [239.5, 159.6], [245.6, 153]];
      console.log(`drill lobby: ${w.together(room('drill'), [wing, ledgers, drill])}% of spots see the stair's foot, the ledger store's way and the drill together; both ways: ${w.together(room('drill'), [wing, ledgers])}%`);
      console.log(`vault lobby: ${w.together(room('lobby'), [[239.5, 184.5], [245.6, 176.4], [247.6, 181.4]])}% see the marble stair, the ledger store's way and the key door together`);
      const at = (k, t) => w.spots(room(k)).filter((s) => t.every((q) => w.sees(s, q))).map((s) => s.join()).join(' ');
      console.log('  drill lobby, all three from:', at('drill', [wing, ledgers, drill]), '| vault lobby:', at('lobby', [[239.5, 184.5], [245.6, 176.4], [247.6, 181.4]]));
      console.log(`ledger store: ${w.together(room('ledgers'), [[239.5, 160.4], [245.6, 175.6]])}% see both vault lobbies' ways; the drill lobby's way to the vault lobby's: ${w.sees([239.5, 159.6], [245.6, 176.4])}`);
    }
  }
