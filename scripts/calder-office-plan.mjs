// Calder's office building re-planned inside its shell (docs/features/maps/calder.md → Office
// building): both enterable floors as data in map meters (x east, z south, north up on the
// sheet), every piece of furniture at its prefab's size, drawn as a sheet for the user's review
// before anything is rebuilt. The tower, the elevator core, both stairwells, the garage bridge
// and the five ways in stay where scripts/calder-office.mjs built them; the rooms change.
// - Ground: one lobby hall from the plaza doors to the rear doors, round the core, with no wall
//   or door across it; a screening line of partitions, x-ray belts and arches stands between
//   the public lobby and the lifts, its two open gates facing the lifts and off the passages'
//   lines. Off the hall: the cafe, the print shop, the mail and parcels room (the floor's
//   hook, fed from the dock) and the security room.
// - Floor 3: a hall round the core, Voltex north and east of it (sales floor, boardroom, the
//   locked server room with no window left in its outside walls), the law firm down the west.
// - Floor with no reason is closed off: the link south of the core on the ground, the south
//   suite on floor 3.
// Rooms are held to the room rule as Harbor's are (harbor-customs-plan.mjs).
//
//   node scripts/calder-office-plan.mjs [out.png]   (default node_modules/.cache/calder-office-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen, sight } from './harbor-depot-plan.mjs';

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

/** The screening line across the lobby, west to east. */
const LINE = 205.1;
const SCREENING = [
  P('partition', 151.15, LINE, 3.04, 0.3, true),
  P('arch', 154.19, LINE - 0.18, 1.2, 0.66, true),
  P('x-ray belt', 155.7, LINE - 0.48, 2, 1.25, true),
  P('directory', 159.48, LINE, 3.04, 0.3, true),
  P('x-ray belt', 164.3, LINE - 0.48, 2, 1.25, true),
  P('arch', 166.5, LINE - 0.18, 1.2, 0.66, true),
  P('partition', 167.7, LINE, 3.04, 0.3, true),
];
/** A seating group on the plaza side, centered on a window: a sofa, a table, two couches. */
const seating = (x) => [
  P('sofa', x - 1.17, 197.2, 2.34, 1.02),
  P('', x - 0.5, 198.7, 1, 0.95),
  P('couch', x - 1.7, 200.2, 1.5, 0.82),
  P('couch', x + 0.2, 200.2, 1.5, 0.82),
];

export const FLOORS = [
  {
    name: 'Ground floor',
    doors: [
      D(161, 196, 4, 'x', 'outside'), // the plaza doors
      D(161, 228, 3, 'x', 'outside'), // the rear doors, onto the motor pool's court
      D(144, 228, 4, 'x', 'outside'), // the dock's shutter
      D(180, 221.5, 1.6, 'z', 'outside'), // the fire exit, at the east stair's foot
      D(151, 199.5, 4, 'z', 'open'), // the cafe, open to the lobby
      D(171, 203.1, 2.6, 'z', 'open'), // the print shop, its opening off the cafe's line
      D(151, 211, 1.4, 'z'), // mail room, from the west passage
      D(142.5, 222, 3, 'x', 'open'), // mail room, from the dock: the cages roll through
      D(151, 225, 2.4, 'z', 'open'), // the dock, onto the rear lobby
      D(151, 215.4, 1.6, 'z', 'open'), // west stair's foot
      D(171, 215.2, 1.4, 'z'), // security room
      D(171, 221.2, 1.4, 'z', 'open'), // east stair's foot
      D(177, 221.6, 3.2, 'z', 'open'), // the stair's foot runs on to the fire exit: no vestibule
    ],
    windows: [W(143, 196, 3, 'x'), W(148, 196, 3, 'x'), W(155, 196, 4, 'x'), W(167, 196, 4, 'x'), W(175.5, 196, 4, 'x'), W(156, 228, 2.4, 'x'), W(166, 228, 2.4, 'x'), W(180, 200, 3, 'z'), W(180, 207, 3, 'z'), W(140, 202, 3, 'z')],
    rooms: [
      space('Lobby', 'hall', [151, 196, 171, 208], {
        label: [161, 203.3],
        things: [P('reception', 158.95, 200.6, 4.1, 1.1), ...seating(155), ...seating(167), P('', 157.4, 197.1, 0.95, 0.97), P('', 163.65, 197.1, 0.95, 0.97), ...SCREENING],
      }),
      space('', 'hall', [151, 208, 155, 222]),
      space('', 'hall', [167, 208, 171, 222]),
      space('Rear lobby', 'hall', [151, 222, 171, 228], {
        label: [161, 225.6],
        things: [P('bench', 156, 222.2, 2.3, 0.57), P('bench', 163.7, 222.2, 2.3, 0.57), P('vending', 169.95, 223, 0.81, 1, true), P('vending', 169.95, 224.2, 0.81, 1, true), P('', 170.4, 225.5, 0.42, 0.41), P('cage', 151.4, 226.9, 0.86, 0.76, true)],
      }),
      space('Lifts (out of order)', 'sealed', [155, 208, 167, 222], { label: [161, 215] }),
      space('Cafe', 'room', [140, 196, 151, 208], {
        why: 'the lobby cafe, open to it',
        loot: 'plain: the counter, the fridges',
        label: [145.5, 203.6],
        things: [
          ...row(4, 2.5, (o) => P('table', 141.3 + o, 197.2, 0.9, 1.86)),
          ...row(3, 2.5, (o) => P('table', 141.3 + o, 200.6, 0.9, 1.86)),
          P('counter', 143, 205, 3.76, 0.88),
          P('back counter', 143.3, 207.25, 3.1, 0.55),
          P('fridge', 147, 207, 0.86, 0.83, true),
          P('fridge', 148, 207, 0.86, 0.83, true),
          P('', 149.8, 204.2, 0.95, 0.97),
        ],
      }),
      space('Print shop', 'room', [171, 196, 180, 212], {
        why: 'the tower\'s copy and print shop: customers in front of the counter, production behind',
        loot: 'office supplies, toner; plain',
        label: [175.5, 200.3],
        things: [
          P('copier', 172, 196.4, 1.22, 0.73),
          P('copier', 179.1, 202, 0.73, 1.22),
          P('couch', 178.1, 196.5, 1.5, 0.82),
          P('counter', 174.5, 204.2, 3.09, 0.85),
          P('finishing', 174.5, 207.5, 2, 0.9, true),
          ...row(3, 1.4, (o) => P('paper', 171.2, 206 + o, 0.5, 1.2, true)),
          P('plotter', 172, 211.1, 1.7, 0.66),
          P('copier', 174.2, 211.07, 1.22, 0.73),
          P('copier', 175.8, 211.07, 1.22, 0.73),
          P('cartons', 178.6, 209.5, 1.2, 1),
          P('cartons', 178.6, 210.7, 1.2, 1),
        ],
      }),
      space('Mail and parcels', 'room', [140, 208, 151, 222], {
        why: 'what the dock brings in is shelved here and sorted to the tenants\' pigeonholes',
        loot: 'the hook: parcels (shelves, cages)',
        hot: true,
        label: [148, 212.4],
        minus: [WEST_STAIR],
        things: [
          ...row(4, 1.8, (o) => P('slots', 141 + o, 208.2, 1.66, 0.34, true)),
          P('sorting', 142, 210.6, 2, 0.9, true),
          P('sorting', 144.4, 210.6, 2, 0.9, true),
          P('desk', 148.5, 208.3, 1.5, 0.76),
          chair(149, 209.3),
          P('parcel shelf', 140.2, 214.4, 0.9, 3.02, true),
          P('parcel shelf', 140.2, 217.6, 0.9, 3.02, true),
          P('parcel shelf', 143.9, 214.4, 0.92, 3.03, true),
          ...row(3, 1, (o) => P('cage', 144.1, 218 + o, 0.76, 0.86, true)),
        ],
      }),
      space('Dock', 'room', [140, 222, 151, 228], {
        why: 'deliveries come in by the shutter and go north to the mail room or east to the lifts',
        loot: 'plain: a pallet or two',
        label: [144.6, 223.6],
        things: [P('pallet', 147.5, 222.3, 1.2, 1, true), P('pallet', 149, 222.3, 1.2, 1, true), P('jack', 146.6, 225.6, 0.56, 1.63), P('cartons', 140.3, 226.6, 1.2, 1), P('cage', 140.3, 224.6, 0.86, 0.76, true), P('shelving', 149.3, 227.3, 1.2, 0.5, true)],
      }),
      space('Security', 'room', [171, 212, 180, 220], {
        why: 'the guards\' room: the cameras, the key cabinet, their lockers',
        loot: 'a kept keys spot; plain',
        label: [175.5, 216.9],
        things: [P('camera desk', 173.5, 213.3, 3.64, 0.9), chair(174.4, 214.4), chair(176.2, 214.4), P('lockers', 172, 219.3, 1.8, 0.53, true), P('lockers', 174, 219.3, 1.8, 0.53, true), P('keys', 179.2, 216.5, 0.65, 1.33), P('desk', 177.8, 218.9, 1.5, 0.76), P('', 179.4, 212.3, 0.42, 0.41)],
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
      D(169, 208, 2, 'x', 'open'), // and from the east one: it is the loop's north side
      D(173, 202, 1.4, 'z', 'locked'), // Voltex server room
      D(172, 208, 1.2, 'x'), // Voltex's own door to its boardroom
      D(171, 212, 1.6, 'z', 'open'), // the boardroom, from the east passage
      D(151, 210.6, 4.8, 'z', 'open'), // the law firm's reception, a bay off the west passage
      D(148, 207, 3, 'x', 'open'), // reception to the associates' floor
      D(142.5, 214, 1.4, 'x'), // records room
      D(151, 225, 1.4, 'z'), // the partner's office
      D(151, 215.4, 1.6, 'z', 'open'), // west stair's head
      D(171, 221.2, 1.4, 'z', 'open'), // east stair's head
    ],
    // slots too narrow to climb through (the user's call); none left in the server room's walls
    windows: [...[141.6, 143.9, 147.4, 149.6, 153.5, 157, 160.5, 164, 167.5, 171].map((x) => W(x, 196, 0.6, 'x')), ...[143, 148].map((x) => W(x, 228, 0.6, 'x')), ...[199, 204, 209, 218, 225].map((z) => W(140, z, 0.6, 'z')), ...[211, 215].map((z) => W(180, z, 0.6, 'z'))],
    rooms: [
      space('', 'hall', [151, 208, 155, 222]),
      space('', 'hall', [155, 218, 167, 222], { name: 'Hall', label: [161, 220.3] }),
      space('', 'hall', [167, 208, 171, 222]),
      space('Lifts (out of order)', 'sealed', CORE, { label: [161, 213.2] }),
      space('Shut suite', 'sealed', [151, 222, 171, 228], { label: [161, 225.2] }),
      space('', 'sealed', [177, 220, 180, 228]),
      space('Voltex sales floor', 'room', [151, 196, 173, 208], {
        why: 'Voltex\'s front of house: a showroom, the sales desks, a demo table; the loop\'s north side',
        loot: 'desk electronics; a laptop on the demo table',
        label: [162, 203.2],
        things: [
          P('display table', 152.5, 198, 2.8, 1.1),
          P('display table', 152.5, 201, 2.8, 1.1),
          P('screen', 156.4, 197.6, 0.3, 3.04, true),
          P('screen', 156.4, 200.9, 0.3, 3.04, true),
          ...row(3, 2.1, (o) => P('desk', 158.5 + o, 198, 1.5, 0.75)),
          ...row(3, 2.1, (o) => P('desk', 158.5 + o, 198.75, 1.5, 0.75)),
          ...row(3, 2.1, (o) => chair(158.95 + o, 197.2)),
          ...row(3, 2.1, (o) => chair(158.95 + o, 199.65)),
          P('demo table', 167.5, 198, 3.1, 1.7),
          P('reception', 158.95, 206.6, 4.1, 1.1),
          P('sofa', 163.6, 206.7, 2.34, 1.02),
          P('', 151.3, 205, 0.95, 0.97),
          P('', 171.8, 196.3, 0.95, 0.97),
        ],
      }),
      space('Server room', 'room', [173, 196, 180, 208], {
        why: 'Voltex\'s servers: the key room, one locked door behind the sales floor',
        loot: 'the key room: the racks, the safe',
        hot: true,
        label: [176.5, 202.4],
        things: [P('rack row', 175.2, 196.6, 0.86, 4, true), P('rack row', 177.8, 196.6, 0.86, 4, true), ...row(3, 1, (o) => P('server', 174 + o, 207.2, 0.62, 0.65, true)), P('UPS', 178.4, 206.95, 1.2, 0.86, true), P('safe', 179.1, 203.6, 0.8, 0.9)],
      }),
      space('Boardroom', 'room', [171, 208, 180, 220], {
        why: 'Voltex\'s boardroom, reached from its own floor and from the hall',
        loot: 'plain: a laptop, a drinks cabinet',
        label: [175.5, 218.6],
        things: [P('board table', 174.9, 211.2, 1.2, 5.6), ...row(5, 1.1, (o) => chair(174.1, 211.5 + o)), ...row(5, 1.1, (o) => chair(176.3, 211.5 + o)), P('cabinet', 179.2, 209, 0.65, 1.33), P('', 171.3, 218.8, 0.95, 0.97), P('', 178.8, 218.8, 0.95, 0.97)],
      }),
      space('Law firm reception', 'room', [140, 207, 151, 214], {
        why: 'the law firm\'s front desk, a bay open to the hall',
        loot: 'plain',
        label: [148.2, 209.4],
        things: [P('reception', 144.5, 208.4, 1.1, 4.1), P('bookcase', 140.2, 208.6, 0.46, 3.08, true), P('sofa', 146.5, 212.8, 2.34, 1.02), P('', 147.1, 211.8, 1.1, 0.6), P('', 149.9, 207.3, 0.95, 0.97)],
      }),
      space('Associates', 'room', [140, 196, 151, 207], {
        why: 'the firm\'s working floor: two rows of desks and a meeting table',
        loot: 'desk electronics; two records drawers',
        label: [146, 200.3],
        things: [
          ...row(3, 2.2, (o) => P('desk', 141 + o, 198.5, 1.6, 0.76)),
          ...row(3, 2.2, (o) => P('desk', 141 + o, 202, 1.6, 0.76)),
          ...row(3, 2.2, (o) => chair(141.5 + o, 199.45)),
          ...row(3, 2.2, (o) => chair(141.5 + o, 202.95)),
          P('bookcase', 150.4, 197, 0.46, 3.08, true),
          P('bookcase', 150.4, 200.4, 0.46, 3.08, true),
          P('meeting table', 141, 204.6, 3.2, 1.25),
          P('', 140.2, 196.3, 0.64, 0.47),
          P('', 140.2, 197, 0.64, 0.47),
        ],
      }),
      space('Records', 'room', [140, 214, 145, 222], {
        why: 'the firm\'s files',
        loot: 'records',
        label: [143.4, 218.6],
        things: [P('shelving', 140.3, 215.2, 2.8, 2.04, true), P('plan chest', 140.3, 220.4, 1.3, 1.34), P('', 143.8, 221, 0.94, 0.84)],
      }),
      space('Partner', 'room', [140, 222, 151, 228], {
        why: 'the senior partner\'s office',
        loot: 'the desk; the firm\'s safe',
        label: [148, 225.6],
        things: [P('desk', 143, 224.6, 3.2, 1.31), chair(144.3, 226.2), P('bookcase', 141, 222.2, 3.08, 0.46, true), P('sofa', 147, 222.3, 2.34, 1.02), P('', 147.6, 223.7, 1.1, 0.6), P('safe', 140.2, 226.9, 0.9, 0.8), P('', 149.9, 226.8, 0.95, 0.97)],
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
