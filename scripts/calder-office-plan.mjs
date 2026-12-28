// Calder's office building re-planned inside its shell (docs/features/maps/calder.md → Office
// building): both enterable floors as data in map meters (x east, z south, north up on the
// sheet), every piece of furniture at its prefab's size, drawn as a sheet for the user's review
// before anything is rebuilt. The tower, the elevator core, both stairwells, the garage bridge
// and the five ways in stay where scripts/calder-office.mjs built them; the rooms change.
// - Ground: one lobby hall from the plaza doors to the rear doors, round the core, with no wall
//   or door across it; a screening line of partitions, x-ray belts and arches stands between
//   the public lobby and the lifts, its open gates facing the lifts and off the passages'
//   lines. Off the hall: the cafe, the print shop (its north half; the user's call), the mail
//   and parcels room (the floor's hook, fed from the dock) and the security room.
// - Floor 3: a passage each side of the core, joined only through Voltex's sales floor (the
//   hall behind the lifts is closed off, the user's call: one player there watched both stair
//   heads). Voltex north and east (sales floor, boardroom, the locked server room with no
//   window in its outside walls), the law firm down the west, no safe of its own.
// - Floor with no reason is closed off: the link south of the core on both floors, the print
//   shop's south half, the south suite on floor 3.
// Every piece names its prefab, middle and yaw: scripts/calder-office.mjs builds from this.
// Rooms are held to the room rule as Blackwater's are (blackwater-customs-plan.mjs).
//
//   node scripts/calder-office-plan.mjs [out.png]   (default node_modules/.cache/calder-office-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen, sight } from './blackwater-depot-plan.mjs';

export const FOOT = [140, 196, 180, 228];
export const CORE = [155, 208, 167, 218];
/** The stairwells, as built: landings at the north end, two flights side by side. */
export const WEST_STAIR = [145, 214, 151, 222];
export const EAST_STAIR = [171, 220, 177, 228];
const LANDING = 2.5;

// a piece: its name, west and north edges, then its size along x and z; tall blocks a standing eye
export const P = (name, x, z, w, d, tall = false) => ({ name, rect: [x, z, x + w, z + d].map((v) => Math.round(v * 100) / 100), tall });
export const row = (n, step, at) => Array.from({ length: n }, (_, i) => at(i * step));
// a way through a wall: its middle, width, the axis its wall runs along, and its style
// (open: no door; door; locked; outside)
export const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
export const W = (x, z, w, axis) => ({ x, z, w, axis });
export const space = (name, kind, rect, extra = {}) => ({ name, why: '', loot: '', rect, kind, things: [], ...extra });
export const chair = (x, z) => P('', x, z, 0.6, 0.65);

/**
 * A maker of pieces from a table of prefab footprints at yaw 0 ([x, z, blocks a standing eye]):
 * a piece by its prefab, its middle and its yaw (its front faces south at 0, east at 90), which
 * the building's script places as it stands here.
 */
export const placer = (SIZE) => (prefab, x, z, yaw = 0, name = '') => {
  const [w, d, tall = false] = SIZE[prefab];
  const [sx, sz] = Math.abs(yaw) === 90 ? [d, w] : [w, d];
  return { ...P(name, x - sx / 2, z - sz / 2, sx, sz, tall), prefab, at: [x, z], yaw };
};
const T = placer({
  'reception-desk': [4.1, 1.1], 'leather-sofa': [2.34, 1.02], 'lounge-table': [1, 0.95], couch: [1.5, 0.82], 'potted-plant': [0.95, 0.97], 'display-partition': [3.04, 0.3, true],
  'metal-detector-arch': [1.2, 0.66, true], 'baggage-xray': [2, 1.25, true], 'mall-bench': [2.3, 0.57], 'vending-machine': [1, 0.81, true], 'water-cooler': [0.42, 0.41], 'roll-cage': [0.86, 0.76, true],
  'cafe-table': [0.9, 1.86], 'cafe-counter': [3.76, 0.88], 'cafe-back-counter': [3.1, 0.55], 'fridge-v2': [0.86, 0.83, true], photocopier: [1.22, 0.73], 'till-counter': [3.09, 0.85],
  plotter: [1.7, 0.66], 'metal-shelving': [1.2, 0.5, true], 'stock-cartons': [1.2, 1], 'mail-pigeonholes': [1.66, 0.34, true], 'packing-bench': [2, 0.9, true], 'metal-desk': [1.5, 0.76],
  'office-chair': [0.62, 0.65], 'bond-shelf': [3.02, 0.9, true], 'crate-pallet': [1.2, 1, true], 'pallet-jack': [0.56, 1.63], 'console-bank': [3.64, 0.9], 'metal-cabinet': [1.32, 0.64],
  'tech-display-table': [2.8, 1.1], 'ops-table': [3.1, 1.7], 'server-row': [4, 0.86, true], 'ups-cabinet': [1.2, 0.86, true], 'conference-table-long': [5.6, 1.2], 'drinks-cabinet': [1.88, 0.55],
  desk: [1.6, 0.76], 'bookcase-tall': [3.08, 0.46, true], 'conference-table': [3.2, 1.25], 'coffee-table': [1.1, 0.6], 'compact-shelving': [2.8, 2.04, true], 'plan-chest': [1.3, 1.34], 'executive-desk': [3.2, 1.31],
});

/** The screening line across the lobby, west to east: partitions, an arch and a belt each side of the directory. */
const LINE = 205.25;
const SCREENING = [
  T('display-partition', 152.67, LINE, 0, 'partition'),
  T('metal-detector-arch', 154.79, LINE, 0, 'arch'),
  T('baggage-xray', 156.7, LINE, 0, 'x-ray belt'),
  T('display-partition', 161, LINE, 0, 'directory'),
  T('baggage-xray', 165.3, LINE, 0, 'x-ray belt'),
  T('metal-detector-arch', 167.1, LINE, 0, 'arch'),
  T('display-partition', 169.22, LINE, 0, 'partition'),
];
/** A seating group on the plaza side, centered on a window: a sofa, a table, two couches. */
const seating = (x) => [T('leather-sofa', x, 197.71, 0, 'sofa'), T('lounge-table', x, 199.18), T('couch', x - 0.95, 200.61, 180, 'couch'), T('couch', x + 0.95, 200.61, 180, 'couch')];
const plant = (x, z) => T('potted-plant', x, z);
const seat = (x, z, yaw = 0) => T('office-chair', x, z, yaw);

export const FLOORS = [
  {
    name: 'Ground floor',
    doors: [
      { ...D(161, 196, 4, 'x', 'outside'), h: 2.8 }, // the plaza doors
      { ...D(161, 228, 3, 'x', 'outside'), h: 2.6 }, // the rear doors, onto the motor pool's court
      { ...D(144, 228, 4, 'x', 'outside'), h: 2.9 }, // the dock's shutter
      D(180, 221.5, 1.6, 'z', 'outside'), // the fire exit, at the east stair's foot
      D(151, 199.5, 4, 'z', 'open'), // the cafe, open to the lobby
      D(171, 202.6, 2.2, 'z', 'open'), // the print shop, its opening off the cafe's line
      D(151, 211, 1.4, 'z'), // mail room, from the west passage
      D(142.5, 222, 3, 'x', 'open'), // mail room, from the dock: the cages roll through
      D(151, 225, 2.4, 'z', 'open'), // the dock, onto the rear lobby
      D(151, 215.4, 1.6, 'z', 'open'), // west stair's foot
      D(171, 215.2, 1.4, 'z'), // security room
      D(171, 221.2, 1.4, 'z', 'open'), // east stair's foot
      D(177, 221.6, 2.8, 'z', 'open'), // the stair's foot runs on to the fire exit: no vestibule
    ],
    windows: [W(143, 196, 3, 'x'), W(148, 196, 3, 'x'), W(155, 196, 4, 'x'), W(167, 196, 4, 'x'), W(175.5, 196, 4, 'x'), W(156, 228, 2.4, 'x'), W(166, 228, 2.4, 'x'), W(180, 200, 3, 'z'), W(140, 202, 3, 'z')],
    rooms: [
      space('Lobby', 'hall', [151, 196, 171, 208], {
        key: 'lobby',
        label: [161, 203.3],
        things: [T('reception-desk', 161, 201.15, 180, 'reception'), ...seating(155), ...seating(167), plant(157.88, 197.59), plant(164.13, 197.59), ...SCREENING],
      }),
      space('', 'hall', [151, 208, 155, 222]),
      space('', 'hall', [167, 208, 171, 222]),
      space('Rear lobby', 'hall', [151, 222, 171, 228], {
        key: 'rear',
        label: [161, 225.6],
        things: [T('mall-bench', 157.15, 222.49, 0, 'bench'), T('mall-bench', 164.85, 222.49, 0, 'bench'), T('vending-machine', 170.4, 223.5, -90, 'vending'), T('vending-machine', 170.4, 224.7, -90, 'vending'), T('water-cooler', 170.61, 225.7), T('roll-cage', 151.83, 227.28, 0, 'cage')],
      }),
      space('Lifts (out of order)', 'sealed', [155, 208, 167, 222], { label: [161, 215] }),
      space('Cafe', 'room', [140, 196, 151, 208], {
        key: 'cafe',
        why: 'the lobby cafe, open to it',
        loot: 'plain: the counter, the fridges',
        label: [145.5, 203.6],
        things: [
          ...row(4, 2.5, (o) => T('cafe-table', 141.75 + o, 198.13, 0, 'table')),
          ...row(3, 2.5, (o) => T('cafe-table', 141.75 + o, 201.53, 0, 'table')),
          T('cafe-counter', 144.88, 205.44, 180, 'counter'),
          T('cafe-back-counter', 144.85, 207.53, 180, 'back counter'),
          T('fridge-v2', 147.43, 207.22, 180),
          T('fridge-v2', 148.43, 207.22, 180),
          plant(150.28, 204.69),
        ],
      }),
      space('Print shop', 'room', [171, 196, 180, 204], {
        key: 'print',
        why: 'the tower\'s copy and print shop: customers west of the counter, production east of it',
        loot: 'office supplies; plain',
        label: [173.3, 200.4],
        things: [
          T('till-counter', 175.6, 200.05, -90, 'counter'),
          T('couch', 172.95, 196.91, 0, 'couch'),
          T('photocopier', 171.56, 198.4, 90),
          T('plotter', 178, 196.63, 0, 'plotter'),
          T('photocopier', 179.44, 201.9, -90, 'copier'),
          T('photocopier', 179.44, 203.2, -90, 'copier'),
          T('metal-shelving', 177, 203.6, 180, 'paper'),
          T('metal-shelving', 178.3, 203.6, 180),
          T('stock-cartons', 179.2, 197.9),
        ],
      }),
      space('Closed off', 'sealed', [171, 204, 180, 212], { label: [175.5, 208] }),
      space('Mail and parcels', 'room', [140, 208, 151, 222], {
        key: 'mail',
        why: 'what the dock brings in is shelved here and sorted to the tenants\' pigeonholes',
        loot: 'the hook: parcels (shelves, benches)',
        hot: true,
        label: [148, 212.6],
        minus: [WEST_STAIR],
        parts: [[140, 208, 151, 214], [140, 214, 145, 222]],
        things: [
          ...row(4, 1.8, (o) => T('mail-pigeonholes', 141.83 + o, 208.37, 0, 'slots')),
          T('packing-bench', 143, 211.05, 0, 'sorting'),
          T('packing-bench', 145.4, 211.05, 0, 'sorting'),
          T('metal-desk', 149.25, 208.68, 0, 'desk'),
          seat(149.3, 209.63, 180),
          T('bond-shelf', 140.65, 215.91, 90, 'parcel shelf'),
          T('bond-shelf', 140.65, 219.11, 90, 'parcel shelf'),
          T('bond-shelf', 144.4, 215.91, -90, 'parcel shelf'),
          ...row(3, 1, (o) => T('roll-cage', 144.48, 218.43 + o, 90, 'cage')),
        ],
      }),
      space('Dock', 'room', [140, 222, 151, 228], {
        key: 'dock',
        why: 'deliveries come in by the shutter and go north to the mail room or east to the lifts',
        loot: 'plain: a pallet or two',
        label: [144.6, 223.6],
        things: [T('crate-pallet', 148.1, 222.8, 0, 'pallet'), T('crate-pallet', 149.6, 222.8, 0, 'pallet'), T('pallet-jack', 146.88, 226.42), T('stock-cartons', 140.9, 227.1, 0, 'cartons'), T('roll-cage', 140.73, 224.98, 0, 'cage'), T('metal-shelving', 149.9, 227.55, 180, 'shelving')],
      }),
      space('Security', 'room', [171, 212, 180, 220], {
        key: 'security',
        why: 'the guards\' room: the cameras, their cabinet and kit',
        loot: 'plain: the cabinet, the desk',
        label: [175.5, 216.9],
        things: [T('console-bank', 175.32, 213.75, 0, 'camera desk'), seat(174.7, 214.72, 180), seat(176.5, 214.72, 180), T('metal-shelving', 172.9, 219.6, 180, 'kit'), T('metal-shelving', 174.3, 219.6, 180, 'kit'), T('metal-cabinet', 179.53, 217.16, -90, 'cabinet'), T('metal-desk', 178.55, 219.28, 180, 'desk'), T('water-cooler', 179.61, 212.5)],
      }),
      space('West stair', 'stairwell', WEST_STAIR),
      space('East stair', 'stairwell', EAST_STAIR),
      space('', 'stairwell', [177, 220, 180, 223.2]),
      space('', 'sealed', [177, 223.2, 180, 228]),
    ],
  },
  {
    name: 'Floor 3 (floor 2 is sealed)',
    doors: [
      D(153, 208, 2, 'x', 'open'), // the sales floor, from the west passage
      D(169, 208, 2, 'x', 'open'), // and from the east one: the only way between the two stairs
      D(173, 202, 1.4, 'z', 'locked'), // Voltex server room
      D(172, 208, 1.2, 'x'), // Voltex's own door to its boardroom
      D(171, 212, 1.6, 'z', 'open'), // the boardroom, from the east passage
      D(151, 210.6, 4.8, 'z', 'open'), // the law firm's reception, a bay off the west passage
      D(148, 207, 3, 'x', 'open'), // reception to the associates' floor
      D(142.5, 214, 1.4, 'x'), // records room
      D(151, 225, 1.4, 'z'), // the partner's office, at the west passage's end
      D(151, 215.4, 1.6, 'z', 'open'), // west stair's head
      D(171, 221.2, 1.4, 'z', 'open'), // east stair's head
    ],
    // slots too narrow to climb through (the user's call); none in the server room's walls
    windows: [...[141.6, 143.9, 147.4, 149.6, 153.5, 157, 160.5, 164, 167.5, 171].map((x) => W(x, 196, 0.6, 'x')), ...[143, 148].map((x) => W(x, 228, 0.6, 'x')), ...[199, 204, 209, 218, 225].map((z) => W(140, z, 0.6, 'z')), ...[211, 215].map((z) => W(180, z, 0.6, 'z'))],
    rooms: [
      space('', 'hall', [151, 208, 155, 222]),
      space('', 'hall', [151, 222, 155, 228]),
      space('', 'hall', [167, 208, 171, 222]),
      space('Lifts (out of order)', 'sealed', [155, 208, 167, 222], { label: [161, 215] }),
      space('Shut suite', 'sealed', [155, 222, 171, 228], { label: [163, 225.2] }),
      space('', 'sealed', [177, 220, 180, 228]),
      space('Voltex sales floor', 'room', [151, 196, 173, 208], {
        key: 'sales',
        why: 'Voltex\'s front of house: a showroom, the sales desks, a demo table, reception facing the lifts; the only way between the two stairs',
        loot: 'desk electronics; a laptop by the demo table',
        label: [167, 203.6],
        things: [
          T('tech-display-table', 153.9, 198.55, 0, 'display table'),
          T('tech-display-table', 153.9, 201.55, 0, 'display table'),
          T('display-partition', 156.55, 199.12, 90, 'screen'),
          T('display-partition', 156.55, 202.42, 90, 'screen'),
          ...row(3, 2.1, (o) => T('metal-desk', 159.25 + o, 198.37, 180, 'desk')),
          ...row(3, 2.1, (o) => T('metal-desk', 159.25 + o, 199.13, 0, 'desk')),
          ...row(3, 2.1, (o) => seat(159.25 + o, 197.52)),
          ...row(3, 2.1, (o) => seat(159.25 + o, 199.98, 180)),
          T('ops-table', 169.05, 198.85, 0, 'demo table'),
          // the wall Voltex's name is on, behind its reception: built as a wall, not a prefab
          { ...P('sign wall', 158, 202.5, 6, 0.2, true), sign: true },
          T('reception-desk', 161, 204.2, 0, 'reception'),
          T('leather-sofa', 155.5, 207.2, 180, 'sofa'),
          // a showroom wall facing those who come in from the west passage: it ends the passage's line
          T('display-partition', 152.87, 204.4, 0, 'screen'),
          plant(172.28, 196.79),
        ],
      }),
      space('Server room', 'room', [173, 196, 180, 208], {
        key: 'servers',
        why: 'Voltex\'s servers: the key room, one locked door behind the sales floor',
        loot: 'the key room: the racks, the safe',
        hot: true,
        label: [176.5, 202.4],
        // the three racks to search, the safe and the toolbox are the loot pass's (calder-loot)
        things: [T('server-row', 175.63, 198.6, 90, 'rack row'), T('server-row', 177.8, 198.6, 90, 'rack row'), ...row(3, 1, (o) => P('server', 174 + o, 207.2, 0.62, 0.65, true)), T('ups-cabinet', 179, 207.38, 180, 'UPS'), P('safe', 179.1, 203.6, 0.8, 0.9)],
      }),
      space('Boardroom', 'room', [171, 208, 180, 220], {
        key: 'board',
        why: 'Voltex\'s boardroom, reached from its own floor and from the east passage',
        loot: 'plain: a laptop, a drinks cabinet',
        label: [175.5, 218.6],
        things: [T('conference-table-long', 175.5, 214, 90, 'board table'), ...row(5, 1.1, (o) => seat(174.4, 211.83 + o, 90)), ...row(5, 1.1, (o) => seat(176.6, 211.83 + o, -90)), T('drinks-cabinet', 179.6, 209.9, -90, 'drinks'), plant(171.78, 219.29), plant(179.28, 219.29)],
      }),
      space('Law firm reception', 'room', [140, 207, 151, 214], {
        key: 'law',
        why: 'the law firm\'s front desk, a bay open to the west passage',
        loot: 'plain',
        label: [148.2, 209.4],
        things: [T('reception-desk', 145.05, 210.45, 90, 'reception'), T('bookcase-tall', 140.43, 210.14, 90, 'bookcase'), T('leather-sofa', 147.67, 213.31, 180, 'sofa'), T('coffee-table', 147.65, 212.1), plant(150.38, 207.79)],
      }),
      space('Associates', 'room', [140, 196, 151, 207], {
        key: 'associates',
        why: 'the firm\'s working floor: two rows of desks and a meeting table',
        loot: 'desk electronics; two records drawers',
        label: [146, 200.6],
        things: [
          ...row(3, 2.2, (o) => T('desk', 141.8 + o, 198.88, 0, 'desk')),
          ...row(3, 2.2, (o) => T('desk', 141.8 + o, 202.38, 0, 'desk')),
          ...row(3, 2.2, (o) => seat(141.8 + o, 199.78, 180)),
          ...row(3, 2.2, (o) => seat(141.8 + o, 203.28, 180)),
          T('bookcase-tall', 150.63, 198.54, -90, 'bookcase'),
          T('bookcase-tall', 150.63, 201.94, -90, 'bookcase'),
          T('conference-table', 142.6, 205.23, 0, 'meeting table'),
          // the two records drawers are the loot pass's
          P('', 140.2, 196.3, 0.64, 0.47),
          P('', 140.2, 197, 0.64, 0.47),
        ],
      }),
      space('Records', 'room', [140, 214, 145, 222], {
        key: 'records',
        why: 'the firm\'s files',
        loot: 'records',
        label: [143.4, 219],
        things: [T('compact-shelving', 141.7, 216.22, 0, 'shelving'), T('plan-chest', 140.95, 221.07, 180, 'plan chest'), T('roll-cage', 144.3, 221.3), P('', 144.36, 216.77, 0.47, 0.64), P('', 144.36, 217.47, 0.47, 0.64)],
      }),
      space('Partner', 'room', [140, 222, 151, 228], {
        key: 'partner',
        why: 'the senior partner\'s office',
        loot: 'the desk; a painting on the wall',
        label: [148, 226],
        things: [T('executive-desk', 144.6, 225.26, 180, 'desk'), seat(144.6, 226.52, 180), T('bookcase-tall', 142.54, 222.43, 0, 'bookcase'), T('leather-sofa', 148.17, 222.81, 0, 'sofa'), T('coffee-table', 148.15, 224), plant(150.38, 227.29)],
      }),
      space('West stair', 'stairwell', WEST_STAIR),
      space('East stair', 'stairwell', EAST_STAIR),
    ],
  },
];

/** A floor's walls as rectangles: every room's edges and the outline (`foot`), less the ways through. */
export function walls(floor, foot = FOOT) {
  const lines = new Map(); // 'x|c' → spans along it
  const add = (axis, c, a, b) => {
    const k = `${axis}|${c}`;
    lines.set(k, [...(lines.get(k) ?? []), [a, b]]);
  };
  for (const { rect: [x0, z0, x1, z1] } of [...floor.rooms.filter((r) => r.kind !== 'hall'), { rect: foot }]) {
    add('x', z0, x0, x1);
    add('x', z1, x0, x1);
    add('z', x0, z0, z1);
    add('z', x1, z0, z1);
  }
  const out = [];
  for (const [k, spans] of lines) {
    const [axis, c] = [k[0], Number(k.slice(2))];
    let merged = [];
    for (const s of spans.sort((p, q) => p[0] - q[0]))
      if (merged.length && s[0] <= merged.at(-1)[1]) merged.at(-1)[1] = Math.max(merged.at(-1)[1], s[1]);
      else merged.push([...s]);
    for (const d of floor.doors)
      if (d.axis === axis && Math.abs((axis === 'x' ? d.z : d.x) - c) < 1e-6) {
        const [a, b] = axis === 'x' ? [d.x - d.w / 2, d.x + d.w / 2] : [d.z - d.w / 2, d.z + d.w / 2];
        merged = merged.flatMap(([s, e]) => [[s, Math.min(e, a)], [Math.max(s, b), e]].filter(([p, q]) => q - p > 0.01));
      }
    for (const [a, b] of merged) out.push(axis === 'x' ? [a, c - 0.1, b, c + 0.1] : [c - 0.1, a, c + 0.1, b]);
  }
  return out;
}

// ---- the sheet ----
const FILL = { room: '#e3d6b4', hall: '#f4f2ec', stairwell: '#ffffff', sealed: '#8d939a', hot: '#eec9a0' };
const DOOR = { door: '#e8842c', locked: '#8e44ad', outside: '#c0392b' };

function panel(floor, ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  const list = rooms(floor);
  const upper = floor === FLOORS[1];
  let s = `<text x="${ox}" y="${oy - 30}" font-size="19" font-weight="700">${floor.name}</text>`;
  for (const r of list) s += R(r.rect, `fill="${r.hot ? FILL.hot : FILL[r.kind]}"`);
  for (const r of list) for (const m of r.minus ?? []) s += R(m, `fill="${FILL.stairwell}"`);
  for (const r of list) for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555" stroke-width="1"`);
  // the stairs: a landing at the north end, two flights below it
  for (const [x0, z0, x1, z1] of [WEST_STAIR, EAST_STAIR]) {
    const mid = (x0 + x1) / 2;
    for (let q = z0 + LANDING + 0.3; q < z1; q += 0.3) s += L(x0 + 0.2, q, x1 - 0.2, q, 'stroke="#9db9d6" stroke-width="1"');
    s += L(mid, z0 + LANDING, mid, z1, 'stroke="#3572b0" stroke-width="3"');
    s += Tx(mid, z0 + 1.5, upper ? 'down (up is barricaded)' : 'up to 3', 9.5, 'fill="#1f6fb2" font-weight="700"');
  }
  if (!upper) s += Tx(148, 220.4, 'the garage bridge', 8.5, 'fill="#1f6fb2"') + Tx(148, 221.2, 'lands on floor 2', 8.5, 'fill="#1f6fb2"');
  // the lifts' doors, on the lobby's side of the core
  for (const x of [156.6, 159.6, 162.6, 165.6]) s += R([x - 1, CORE[1] - 0.12, x + 1, CORE[1] + 0.12], 'fill="#d9b43a"');
  for (const r of walls(floor)) s += R(r, 'fill="#2b2d31"');
  const bar = (d, t) => (d.axis === 'x' ? [d.x - d.w / 2, d.z - t, d.x + d.w / 2, d.z + t] : [d.x - t, d.z - d.w / 2, d.x + t, d.z + d.w / 2]);
  for (const w of floor.windows) s += R(bar(w, 0.12), 'fill="#3d8fd1"');
  for (const d of floor.doors) if (d.style !== 'open') s += R(bar(d, 0.2), `fill="${DOOR[d.style]}"`);
  for (const r of list)
    for (const t of r.things) {
      const [a, c, d, e] = t.rect;
      const turned = e - c > d - a;
      if (!t.name || Math.max(d - a, e - c) < 1.15) continue;
      s += Tx((a + d) / 2 - (turned ? 0.14 : 0), (c + e) / 2 + (turned ? 0 : 0.16), t.name, 7.5, `fill="${t.tall ? '#fff' : '#222'}"`, turned);
    }
  for (const r of list) {
    if (!r.name) continue;
    const [x, z] = r.label ?? [(r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2];
    const quiet = r.kind === 'sealed';
    s += Tx(x, z, r.name, r.kind === 'stairwell' ? 0 : 13, `font-weight="700" ${quiet ? 'fill="#fff"' : ''}`);
    if (r.m) s += `<text x="${px(x)}" y="${py(z) + 13}" font-size="9.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%, ${r.things.length} pieces</text>`;
    if (r.loot) s += `<text x="${px(x)}" y="${py(z) + 25}" font-size="9" text-anchor="middle" fill="#8a5a2b">${r.loot}</text>`;
  }
  const say = (x, z, t, turned = false) => Tx(x, z, t, 11, 'fill="#c0392b" font-weight="700"', turned);
  if (!upper) s += say(161, 195.2, 'plaza doors') + say(161, 229.2, 'rear doors') + say(144, 229.2, 'dock shutter') + say(181, 221.5, 'fire exit', true);
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`), list };
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/calder-office-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const blocks = (f) => [...walls(f), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
  const lines = FLOORS.map((f) => sight(FOOT, blocks(f)));
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const M = 50, K = 21, V = [138, 194, 182, 230], top = 130;
  const [w, h] = [(V[2] - V[0]) * K, (V[3] - V[1]) * K];
  const [g, u] = [panel(FLOORS[0], M, top, V, K), panel(FLOORS[1], M + w + 40, top, V, K)];
  const width = 2 * M + 2 * w + 40, height = top + h + 30;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Calder office building, re-planned inside its shell. For review: nothing is rebuilt yet. North up, true to scale.</text>
<text x="${M}" y="56" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray is waist high or lower. Red way in from outside, orange inside door, purple locked, blue window, yellow lift doors. Gray floor is closed off. Brown text is the loot's intent.</text>
<text x="${M}" y="74" font-size="13" fill="#444">Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). Sightlines on the plan. ${say('Ground', lines[0])}. ${say('Floor 3', lines[1])}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${g.svg}${u.svg}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('calder-office-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  FLOORS.forEach((f, i) => console.log(say(f.name, lines[i]), lines[i].long.slice(1)));
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  for (const f of FLOORS)
    for (const r of f.rooms) {
      r.things.forEach((a, i) => r.things.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${r.name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
      for (const t of r.things) if (t.rect[0] < r.rect[0] + 0.1 || t.rect[1] < r.rect[1] + 0.1 || t.rect[2] > r.rect[2] - 0.1 || t.rect[3] > r.rect[3] - 0.1) console.log(`in a wall (${r.name}): ${t.name} ${t.rect}`);
      for (const m of r.minus ?? []) for (const t of r.things) if (hit(t.rect, m)) console.log(`in the stair (${r.name}): ${t.name} ${t.rect}`);
    }
  for (const p of [g, u]) for (const r of p.list) if (r.m) console.log(`${r.name}: ${Math.round(r.m.area)} m², narrowest ${r.m.narrowest}, walk ${r.m.walkable}%, ${r.doors.length} ways in, ${r.things.length} pieces`);
  const breaks = [g, u].flatMap((p) => p.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
