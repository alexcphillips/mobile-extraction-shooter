// Downtown's police station, its plan: rooms, ways through and every piece of furniture, as a sheet for
// review (docs/features/maps/downtown.md). The builder reads it, so change the plan, not the builder.
// One floor, run as a city station is, each group with its own way in:
// - the public, from the garden (south): front hall, the desk sergeant's counter, the interview room;
// - prisoners, from the yard: booking, the cells' hall, three cells, the interview room from behind;
// - evidence, also from the yard: signed in at the property office, kept in the evidence store;
// - officers, from the plaza side (east): the squad room, lockers, briefing. The armory opens off the lockers.
// The parts meet at the front desk, at booking's gate and at the interview room. The station was too big for
// one floor of rooms with reasons, so its northwest corner is a walled yard, open to the sky.
// A truck pulled one cell's wall out onto the west street: a way in that ends in the cells, short of both prizes.
//
//   node scripts/downtown-police-plan.mjs [out.png]   (default node_modules/.cache/downtown-police-plan.png)
//   node scripts/downtown-police-plan.mjs --watch     who can watch what, and how far each way in is, instead
import { resolve } from 'node:path';
import { D, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';
import { walk, watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [37, 178, 79, 213.8];
/** The walled yard, open to the sky: the building's mass leaves it out. */
export const YARD = [37, 178, 53, 192];

const SIZE = {
  'evidence-shelf': [1.2, 0.5, true], 'bonded-locker': [2.2, 0.8, true], 'interview-table': [2.7, 0.8], 'folding-chair': [0.4, 0.5], lectern: [0.7, 0.5], 'cell-bench': [2, 0.8], 'cell-toilet': [0.5, 0.7], 'intake-desk': [3, 0.8], 'issue-counter': [3.1, 0.8],
  'monitor-desk': [2.4, 0.8], 'console-bank': [3.64, 0.9], 'rifle-rack': [1.8, 0.6, true], 'vest-stand': [0.8, 0.6, true], 'gun-wall-rack': [3, 0.5, true], 'weapon-crate': [0.9, 2.6], 'locker-bank': [1.8, 0.5, true], 'locker-bench': [1.9, 0.42],
  'car-trunk-open': [2, 4.3, true], 'police-van': [2.56, 6.58, true], dumpster: [2.1, 1.5, true], 'belongings-shelf': [1.6, 0.5, true], 'waiting-seats': [2.7, 1.1], 'mall-bench': [2.3, 0.57], 'potted-plant': [1, 1], 'vending-machine': [1, 0.81, true], 'water-cooler': [0.42, 0.41],
  desk: [1.6, 0.76], 'metal-desk': [1.5, 0.76], 'office-chair': [0.62, 0.65], 'file-shelf': [1.2, 0.5, true], 'metal-cabinet': [1.32, 0.65], photocopier: [1.22, 0.73], 'radio-rack': [1, 0.5, true], 'ops-table': [3.1, 1.7], 'packing-bench': [2, 0.9, true], 'bike-rack': [3.2, 0.7], 'changing-bench': [1.9, 0.8, true], 'metal-detector-arch': [1.2, 0.66, true],
};
const T = placer(SIZE);
const back = (side, [x0, z0, x1, z1], prefab, at, name = '') => {
  const d = SIZE[prefab][1] / 2 + 0.14;
  return { n: () => T(prefab, at, z0 + d, 0, name), s: () => T(prefab, at, z1 - d, 180, name), w: () => T(prefab, x0 + d, at, 90, name), e: () => T(prefab, x1 - d, at, -90, name) }[side]();
};
const room = (zone, key, name, rect, why, loot, label, make, more = {}) => ({ ...space(name, 'room', rect, { key, why, loot, label, things: make((side, prefab, at, note) => back(side, rect, prefab, at, note)), ...more }), zone });
const cell = (n, x, loot) => room('custody', `cell-${n}`, `Cell ${n}`, [x, 207.6, x + 13 / 3, 213.8], 'a bench and a toilet', loot, [x + 2.2, 211.2], (on) => [on('s', 'cell-bench', x + 1.4), on('s', 'cell-toilet', x + 3.6)]);

const STATION = {
  name: 'Ground floor',
  foot: FOOT,
  context: [['Garden and flags', [37, 214, 79, 217.4]], ['West street', [33.4, 178, 36.8, 213.8]], ['Kiosk, plaza', [79.2, 178, 83, 213.8]], ['Square, across from the locksmith', [37, 174.4, 79, 177.8]]],
  flows: [
    ['customers', [[60, 216.4], [60, 210], [57, 205]]], ['customers', [[57, 208], [52, 204.4], [49, 204.4]]],
    ['prisoners', [[34.4, 183.4], [46, 183.4], [46, 196], [43.4, 199], [43.4, 205], [39.4, 209.6]]],
    ['evidence', [[46, 183.4], [51, 181.6], [55, 181.6]]], ['evidence', [[52, 193.5], [57, 193.5], [57, 190], [64.4, 189.6], [64.4, 185]]],
    ['staff', [[81.6, 201], [77, 201.4], [77, 196.4], [73, 196.4], [73, 191], [72, 188.4]]],
    ['escapers', [[34.4, 210], [39, 210], [39.4, 205]]],
  ],
  doors: [
    D(60, 213.8, 2.2, 'x', 'outside'), D(79, 201, 1.8, 'z', 'outside'), // the front; the officers' door
    D(37, 183.4, 5, 'z', 'outside'), // the yard's gate, its only way in from the street: one from the square put the evidence store a few steps from outdoors
    D(37, 210.2, 2.2, 'z', 'breach'), // the cell wall, pulled out
    D(46, 192, 2.2, 'x', 'open'), D(53, 181.6, 2.2, 'z', 'open'), // the yard to booking and to the evidence store
    D(43.4, 201, 1.8, 'x', 'gate'), D(50, 193.5, 1.8, 'z', 'gate'), // booking to the cells, booking to the offices
    ...[39.2, 43.5, 47.8].map((x) => D(x, 207.6, 1.5, 'x', 'gate')), // the cells, unlocked
    D(45, 203.4, 1.4, 'z', 'gate'), D(50, 204.4, 1.4, 'z'), D(45, 206.5, 2.2, 'z', 'open'), // the interview room, from the cells and from the front hall; the cell hall's arm to the third cell
    D(57.4, 192, 1.6, 'x', 'open'), D(64.4, 187, 1.8, 'x', 'gate'), D(58.4, 187, 6.2, 'x', 'counter'), D(66, 189.6, 1.5, 'z'), // property office, the store's gate and its counter, and through to the lockers
    D(56, 203, 6.2, 'x', 'counter'), D(63, 197.2, 1.5, 'z'), D(64.5, 203, 2, 'x', 'open'), // front desk, its office, the passage to the front hall
    D(66, 200.4, 1.8, 'z', 'open'), D(73, 195, 1.6, 'x', 'open'), D(76, 203, 1.6, 'x'), D(66, 211, 1.8, 'z'), // squad room, lockers, briefing twice
    D(72, 187, 1.5, 'x', 'locked'), // the armory
  ],
  windows: [W(54, 213.8, 3, 'x'), W(70, 213.8, 2.4, 'x'), W(75, 213.8, 2.4, 'x'), W(79, 197.4, 2.4, 'z'), W(79, 208, 3, 'z')],
  rooms: [
    room('yard', 'yard', 'Station yard', YARD, 'vans back in; open to the sky behind a high wall', 'the seized car\'s trunk', [43.4, 180.2], () => [T('police-van', 41.2, 189.6, 90, 'police van'), T('car-trunk-open', 51.4, 188.4, 0, 'seized car'), T('dumpster', 38.5, 179.2, 90)]),
    room('custody', 'booking', 'Booking', [37, 192, 50, 201], 'searched, photographed, belongings taken', 'phones, wallets, keys', [42.6, 197.6], (on) => [
      T('intake-desk', 40.4, 195.4, 90, 'booking desk'), on('w', 'belongings-shelf', 194.4, 'belongings'), on('w', 'belongings-shelf', 196.1), on('w', 'belongings-shelf', 197.8), T('office-chair', 39.4, 195.4, 90), on('e', 'mall-bench', 197.4), on('e', 'photocopier', 199.6), T('issue-counter', 40.4, 198.5, 90, 'belongings out'), on('s', 'metal-cabinet', 40.05)]),
    room('custody', 'cells', 'Cell hall', [37, 201, 45, 207.6], 'the jailer\'s desk, in sight of all three', 'the jailer\'s drawer', [41, 203.6], (on) => [on('w', 'metal-desk', 203, 'jailer'), T('office-chair', 38.6, 203, -90)]),
    room('custody', 'interview', 'Interview', [45, 201, 50, 205.4], 'suspects from one side, lawyers from the other', 'case papers', [47.5, 204.7], () => [T('interview-table', 47.7, 202, 0)]),
    { ...space('', 'hall', [45, 205.4, 50, 207.6], { key: 'cells2' }), zone: 'custody' },
    cell(1, 37, ''), cell(2, 37 + 13 / 3, ''), cell(3, 37 + 26 / 3, 'a hidden stash'),
    room('visitors', 'front', 'Front hall', [50, 203, 66, 213.8], 'wait your turn for the desk', 'little: dropped bags', [57.6, 207.8], (on) => [
      ...row(2, 2.5, (o) => T('waiting-seats', 53.6, 208.1 + o, o ? 0 : 180)), T('metal-detector-arch', 60, 211.4), on('e', 'waiting-seats', 207.2), on('w', 'vending-machine', 208.6), on('w', 'vending-machine', 209.7), on('s', 'potted-plant', 51), on('s', 'potted-plant', 65)]),
    room('staff', 'desk', 'Front desk and dispatch', [50, 195, 63, 203], 'the sergeant at the counter, radios behind', 'radios; sometimes the ARMORY KEY', [56.4, 199.6], (on) => [
      T('issue-counter', 54.45, 202.5, 0, 'counter'), T('issue-counter', 57.56, 202.5, 0), T('console-bank', 54.4, 197.4, 0, 'dispatch'), T('console-bank', 58.1, 197.4, 0, 'dispatch'), ...row(2, 3.7, (o) => T('office-chair', 54.4 + o, 198.3, 180)), on('w', 'radio-rack', 195.8), on('w', 'radio-rack', 196.9), on('w', 'file-shelf', 199), on('w', 'file-shelf', 200.24)]),
    { ...space('', 'hall', [50, 192, 66, 195], { key: 'pass' }) }, { ...space('', 'hall', [63, 195, 66, 203], { key: 'pass2' }) },
    room('evidence', 'property', 'Property office', [53, 187, 66, 192], 'every item signed in and out', 'paperwork', [60, 190.4], (on) => [on('w', 'metal-desk', 189.4, 'sign in'), T('office-chair', 54.9, 189.4, -90), on('s', 'file-shelf', 60.4), on('s', 'file-shelf', 61.64), on('s', 'metal-cabinet', 63.4)]),
    room('evidence', 'evidence', 'Evidence store', [53, 178, 69, 187], 'rows of shelves, one aisle each; big things come in by the yard', 'BUSY ROOM: seized cash, guns, goods', [63, 184.9], (on) => [
      T('issue-counter', 56.9, 186.4, 180), T('issue-counter', 60.02, 186.4, 180), ...[57.2, 59.8, 62.4, 65].flatMap((x, i) => row(3, 1.22, (o) => [T('evidence-shelf', x, 179.4 + o + (i % 2) * 0.5, 90), T('evidence-shelf', x + 0.5, 179.4 + o + (i % 2) * 0.5, -90)])).flat(), on('e', 'bonded-locker', 180), on('e', 'bonded-locker', 182.3), on('e', 'bonded-locker', 184.6, 'guns'), on('w', 'bike-rack', 184.9)]),
    room('staff', 'lockers', 'Lockers', [66, 187, 79, 195], 'officers change here and draw their guns next door', 'jackets, personal things', [75.4, 192.6], (on) => [
      ...row(2, 1.84, (o) => on('s', 'locker-bank', 67.4 + o, 'lockers')), ...row(2, 1.84, (o) => on('s', 'locker-bank', 75.7 + o, 'lockers')), ...row(2, 1.84, (o) => on('n', 'locker-bank', 75.2 + o)), on('n', 'locker-bank', 67.6), T('locker-bench', 68.8, 193), T('locker-bench', 76.4, 190.2)]),
    room('key', 'armory', 'Armory', [69, 178, 79, 187], 'one door, no window, off the officers\' own room', 'KEY ROOM: rifles, armor, ammo', [74, 183.8], (on) => [
      on('n', 'gun-wall-rack', 71, 'rifles'), on('n', 'gun-wall-rack', 74.1, 'rifles'), on('n', 'gun-wall-rack', 77.2), ...row(3, 1.1, (o) => on('e', 'vest-stand', 180.6 + o)), on('w', 'rifle-rack', 180.6), on('w', 'rifle-rack', 182.4), T('packing-bench', 74, 181.4, 0, 'bench'), T('weapon-crate', 75.2, 185.2, 90), on('s', 'metal-cabinet', 77.6)], { hot: true }),
    room('staff', 'squad', 'Squad room', [66, 195, 79, 203], 'detectives\' desks in pairs, the case board on the wall', 'case files, intel', [72, 196.6], (on) => [
      ...row(2, 3, (o) => T('desk', 69.4 + o, 198.8, 180, 'desks')), ...row(2, 3, (o) => T('desk', 69.4 + o, 199.6, 0)), ...row(2, 3, (o) => T('office-chair', 69.4 + o, 197.9, 0)), ...row(2, 3, (o) => T('office-chair', 69.4 + o, 200.5, 180)), on('s', 'file-shelf', 68), on('s', 'file-shelf', 69.24), on('s', 'file-shelf', 70.48), on('n', 'water-cooler', 78.4)]),
    room('staff', 'brief', 'Briefing', [66, 203, 79, 213.8], 'the shift sits down here; the last one was for the evacuation', 'plans, a soldier\'s kit', [72.6, 211.6], (on) => [
      T('lectern', 67.6, 207.2, 90), ...[204.9, 206.3, 207.7, 209.1].flatMap((z) => row(5, 1.2, (o) => T('folding-chair', 70.4 + o, z, -90))), T('ops-table', 77.4, 209.4, 90, 'map')]),
  ],
};
export const POLICE = { name: 'Police station', scale: 24, floors: [STATION] };

if (import.meta.filename === process.argv[1]) {
  if (!process.argv.includes('--watch')) await sheet(POLICE, resolve(process.argv[2] ?? 'node_modules/.cache/downtown-police-plan.png'));
  else {
    const f = STATION, at = (k) => f.rooms.find((r) => r.key === k), things = (q) => f.rooms.flatMap((r) => r.things.filter(q).map((t) => t.rect));
    const e = watcher([...walls(f, FOOT), ...things((t) => t.tall)]), solid = [...walls(f, FOOT), ...things(() => true)];
    for (const r of f.rooms.filter((q) => q.key)) {
      const [x0, z0, x1, z1] = r.rect, near = (v, c) => Math.abs(v - c) < 0.05;
      const ways = f.doors.filter((d) => d.style !== 'counter' && (d.axis === 'x' ? (near(d.z, z0) || near(d.z, z1)) && d.x > x0 && d.x < x1 : (near(d.x, x0) || near(d.x, x1)) && d.z > z0 && d.z < z1))
        .map((d) => (d.axis === 'x' ? [d.x, d.z + (near(d.z, z0) ? 0.5 : -0.5)] : [d.x + (near(d.x, x0) ? 0.5 : -0.5), d.z]));
      const b = e.best(r, e.spots(r));
      console.log(`${r.name || r.key}: ${ways.length} ways in, all watched at once from ${e.together(r, ways)}%; best spot sees ${b.share}%`);
    }
    const inn = { front: [60, 213], officers: [78.2, 201], 'yard gate': [37.8, 183.4], 'broken cell': [38.2, 210.2] };
    const out = { front: [60, 214.6], officers: [79.8, 201], 'yard gate': [36.2, 183.4], 'broken cell': [36.2, 210.2] };
    const names = Object.keys(out);
    names.forEach((a, i) => names.slice(i + 1).forEach((b) => !(out[a][0] === out[b][0]) && e.sees(out[a], out[b]) && console.log(`STRAIGHT THROUGH: ${a} to ${b}`)));
    const prizes = { evidence: [61.2, 183.4], 'armory door': [72, 188], squad: [72.4, 201.6], 'front desk': [60.6, 200.6], 'cell 3': [47.4, 209.6] };
    console.log('meters on foot |', Object.keys(prizes).join(' | '));
    for (const [k, p] of Object.entries(inn)) console.log(`  ${k} |`, Object.values(prizes).map((q) => Math.round(walk(FOOT, solid, p, q))).join(' | '));
  }
}
