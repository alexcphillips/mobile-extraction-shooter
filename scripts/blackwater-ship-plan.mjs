// The next port map's ship and berth (HB-2, M4): a small vehicle and container ship on the east
// quay, as data in map meters (x east, z south, north up on the sheet), drawn as a sheet for the
// user's review before anything is built. Rooms are held to the room rule as Customs' are
// (blackwater-customs-plan.mjs); sightlines are measured here for each open deck and the berth.
// - Three levels and no pit: the vehicle deck level with the quay, the top deck and crew floor over
//   it, the command floor. The engine room is at the vehicle deck's level, behind it.
// - Everything stands where loading puts it (the user's rule: no random scatter): vehicles in lanes,
//   containers in bays of four slots, the gaps being what the crane has already taken off.
// - It goes in by depth: the ramp at the bow end, the house at the stern, the strongroom last.
// - The side door is no short cut: the lobby's door to the engine room opens from the engine room
//   only (RELEASE), so the strongroom is reached through the car deck and left the quick way.
// - It's the Captain's ground: every floor of the house loops, so his crew can come round you while
//   he holds a corner. The bridge looks forward and out to sea, never down on the quay.
//
//   node scripts/blackwater-ship-plan.mjs [out.png]   (default node_modules/.cache/blackwater-ship-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen, sight } from './blackwater-depot-plan.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1].map((v) => Math.round(v * 100) / 100), tall });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
/** One piece `w` × `d`, its middle at (x, z). */
const M = (name, x, z, w, d, tall = false) => T(name, x - w / 2, z - d / 2, x + w / 2, z + d / 2, tall);

/** The hull: its outline [west, stem, east, stern], and where the bow stops narrowing. */
export const SHIP = [578, 308, 596, 396];
export const BOW = 318;
const [W, , E, STERN] = SHIP;
/** The levels over the quay: the vehicle deck, the top deck and crew floor, the command floor, its roof. */
export const LEVELS = [0.5, 5.3, 8.5, 11.6];
/** The house at the stern; behind it the mooring deck. */
export const HOUSE = [W, 370, E, 391];
/** The U stair's well through all three levels, its foot and head to the south. */
export const WELL = [W, 370, 583, 378];
/** The forward companion: up from the vehicle deck to the bow, rising east. */
export const COMPANION = [584.5, 318.2, 593, 319.8];
export const RAMP = [569.5, 322, W, 330];

// ---- the vehicle deck: four lanes the length of it, one width and one gap ----
const LANES = [580.6, 584.9, 589.1, 593.4];
const HALL_Z = 345; // the bulkhead between the trucks and the cars
const TRUCK = [3, 12.3], TRAILER = [2.5, 13], VAN = [2.1, 7.1], CAR = [1.8, 4.2];
const truck = (name, [w, d], lane, z) => M(name, LANES[lane], z, w, d, true);
/** The cars: two pairs of columns, five deep; the drive lane down the east side. */
const CARS = [579.6, 582.2, 585.6, 588.2].flatMap((x, c) => [0, 1, 2, 3].filter((k) => !(c === 1 && k === 3) && !(c === 2 && k === 0) && !(c === 3 && k === 2)).map((k) => M('car', x, 349.6 + k * 5.4, ...CAR, true)));

// ---- the top deck: bays of four slots, two pairs with a lane between; how high each stands ----
const SLOTS = [581.5, 584.5, 589.5, 592.5], BAY = 8, PITCH = 11;
export const STACKS = [[1, 0, 2, 1], [2, 0, 1, 2], [2, 1, 0, 2], [1, 2, 2, 1]];
const bayZ = (k) => 320.5 + k * PITCH;
const BOXES = STACKS.flatMap((bay, k) => bay.flatMap((h, s) => (h ? [T(h > 1 ? '2 high' : 'container', SLOTS[s] - 1.5, bayZ(k), SLOTS[s] + 1.5, bayZ(k) + BAY, true)] : [])));
/** The vehicle deck's ventilator houses, one row in each cross lane: on the center line and against one side in turn. */
const VENTS = [0, 1, 2].flatMap((k) => { const z = bayZ(k) + BAY + 1.5; return [M('vent', 587, z, 2.4, 1.2, true), k % 2 ? M('vent', 594.9, z, 1.5, 1.2, true) : M('vent', 579.1, z, 1.5, 1.2, true)]; });

export const FLOORS = {
  vehicle: {
    name: `1. Vehicle deck (+${LEVELS[0]} m)`,
    doors: [
      D(W, 326, 8, 'z', 'open'), D(592.2, HALL_Z, 4, 'x', 'open'), D(582.9, HALL_Z, 1.4, 'x', 'open'), // the ramp; the bulkhead's vehicle door, its door for people
      D(584, 370, 1.6, 'x'), D(593, 370, 1.6, 'x'), D(W, 383, 1.6, 'z', 'outside'), // into the crew's lobby and the engine room; the side door to the quay
      D(585, 382, 1.6, 'z', 'release'), D(587.4, 387.5, 1.4, 'x'), D(594.2, 387.5, 1.4, 'x'), D(585, 392.5, 1.2, 'z', 'locked'),
    ],
    rooms: [
      { name: 'Truck deck', label: [583.4, 328.4], rect: [W, BOW, E, HALL_Z], kind: 'room', stairs: [COMPANION], things: [
        truck('trailer', TRAILER, 3, 327), // the ramp lands beside it
        truck('truck', TRUCK, 0, 338.2), truck('trailer', TRAILER, 1, 338.2), truck('truck', TRUCK, 2, 338.2), T('lashing gear', 578.2, 318.2, 583.4, 318.9, true),
      ] },
      { name: 'Car deck', label: [591.4, 367.6], rect: [W, HALL_Z, E, 370], kind: 'room', things: [...CARS, truck('van', VAN, 3, 355.5)] },
      { name: 'Crew lobby', label: [581.4, 381.2], rect: [W, 370, 585, 387.5], kind: 'room', minus: [WELL], stairs: [WELL], things: [T('immersion suits', 579.6, 386.8, 584, 387.4, true), T('bench', 580.4, 385.1, 583.2, 385.6)] },
      { name: 'Engine room', label: [588, 371.9], rect: [585, 370, E, 387.5], kind: 'room', things: [T('main engine', 588.6, 374, 591.8, 383, true), M('generator', 594.7, 375.6, 1.7, 3.7, true), M('generator', 594.7, 380.8, 1.7, 3.7, true), T('workbench', 585.1, 376, 585.9, 379.2), T('release', 588.3, 382.08, 588.54, 382.32)] },
      { name: 'Control room', label: [590.6, 392.4], rect: [585, 387.5, E, STERN], kind: 'room', windows: [[588.6, 387.5, 592.8, 387.5]], things: [T('control desk', 588.4, 389, 593, 390), T('switchboards', 587, 395.2, 594, 395.9, true), T('spares', 595.3, 388.6, 595.9, 393.4, true)] },
      { name: 'Strongroom', label: [581.4, 394.7], rect: [W, 387.5, 585, STERN], kind: 'room', key: true, things: [T('safe', 578.1, 391.2, 579.1, 392.4, true), T('bonded shelves', 579.4, 387.6, 583.6, 388.3, true), T('bonded shelves', 579.4, 395.2, 583.6, 395.9, true), T('table', 581, 391, 582.8, 392.2)] },
    ],
  },
  top: {
    name: `2. Top deck, crew floor (+${LEVELS[1]} m)`,
    doors: [
      D(584.3, 370, 1.8, 'x', 'outside'), D(592.5, 370, 1.6, 'x', 'outside'), D(584.3, 391, 1.8, 'x', 'outside'), D(592.5, 391, 1.6, 'x', 'outside'),
      D(585.6, 378.6, 1.8, 'z', 'open'), D(585.6, 387, 1.4, 'z'), D(583, 384.2, 1.2, 'z'), D(583, 388.8, 1.2, 'z'),
    ],
    rooms: [
      { name: 'Hall', label: [581.3, 380.4], rect: [W, 370, 585.6, 391], kind: 'hall', minus: [WELL, [W, 382, 583, 391]], stairs: [WELL], things: [] },
      { name: 'Mess and galley', label: [590.4, 379.1], rect: [585.6, 370, E, 381], kind: 'room', windows: [[586.4, 370, 590.4, 370]], things: [T('galley range', 595.2, 371, 595.9, 379.6), T('serving counter', 592.6, 372.2, 593.3, 378.8), ...[371.2, 373.9, 376.6].map((z) => T('table', 587.2, z, 590, z + 1.6)), T('settee', 587.6, 380, 591.4, 380.9)] },
      { name: 'Bunk room', label: [589.4, 384.6], rect: [585.6, 381, E, 391], kind: 'room', windows: [[E, 384.6, E, 385.4]], things: [...[587.7, 589.9].map((x) => T('bunk', x, 388.9, x + 1, 390.9, true)), ...[383.4, 385.6, 387.8].map((z) => T('bunk', 593.9, z, 595.9, z + 1, true)), T('lockers', 588, 381.1, 592, 381.6, true)] },
      { name: 'Ship office', label: [580.8, 384.6], rect: [W, 382, 583, 386.5], kind: 'room', things: [T('desk', 578.2, 383, 579, 384.8), T('plan chest', 580, 382.1, 581.4, 382.9)] },
      { name: 'Washroom', label: [581.2, 388.4], rect: [W, 386.5, 583, 391], kind: 'restroom', things: [...[578.1, 579.1].map((x) => T('stall', x, 389.4, x + 1, 390.9, true)), T('shower', 578.1, 386.6, 579.1, 387.5, true), T('basins', 580.2, 386.6, 581.8, 387.1)] },
    ],
  },
  command: {
    name: `3. Command floor (+${LEVELS[2]} m)`,
    doors: [D(584.3, 380, 1.8, 'x', 'open'), D(593, 380, 1.4, 'x'), D(585.6, 387.6, 1.4, 'z'), D(583, 387.6, 1.2, 'z'), D(584.3, 391, 1.4, 'x', 'outside')],
    rooms: [
      { name: 'Bridge', label: [589.4, 378.9], rect: [583, 370, E, 380], kind: 'room', windows: [[584.2, 370, 594.8, 370], [E, 371.4, E, 377]], things: [T('helm and consoles', 586, 371.4, 593.4, 372.4), T('chart table', 588, 375.2, 590.6, 376.6), T('pilot chairs', 587.4, 372.9, 592, 373.6)] },
      { name: 'Hall', label: [580.6, 381.4], rect: [W, 378, 585.6, 391], kind: 'hall', minus: [[583, 378, 585.6, 380], [W, 384, 583, 391]], things: [] },
      { name: "Captain's cabin", label: [589.6, 388], rect: [585.6, 380, E, 391], kind: 'room', windows: [[E, 383, E, 387]], things: [T('desk', 592.6, 383.4, 593.5, 385.6), T('bed', 594, 388.4, 595.9, 390.4), T('settee', 587, 380.1, 590.4, 381), T('low table', 587.8, 382, 589.6, 382.8), T('wardrobe', 590.6, 390.2, 592.8, 390.9, true), T('dining table', 587.6, 384.6, 590.4, 386)] },
      { name: 'Radio room', label: [580.8, 384.9], rect: [W, 384, 583, 391], kind: 'room', things: [T('radio desks', 578.1, 386, 578.9, 389.6), T('radio racks', 579.4, 390.2, 582.4, 390.9, true)] },
    ],
  },
};
/** What stands on the open top deck, and at its ends. */
export const DECK = [...BOXES, ...VENTS, T('companion', 584.3, 318, 593.2, 320, true), M('winch', 583.6, 314.6, 3.4, 1.8), M('winch', 590.4, 314.6, 3.4, 1.8), M('winch', 580.6, 394, 3.4, 1.8), T('funnel', 592.4, 392.6, 595.4, 395.4, true), T('life rafts', 578.9, 391.15, 580.9, 392.05, true), T('life rafts', 593.8, 368.95, 595.8, 369.85, true)];
/** The steel stair behind the house: up from the mooring deck, rising west, clear of the doors under it. */
export const AFT_STAIR = [586, 392.7, 591.2, 394];
/** Its landing, outside the command floor's back door. */
export const AFT_LANDING = [583.2, 391, 586, 394];

// ---- the berth ----
export const BERTH = [508, 296, 575, 398];
export const OFFICE = [538, 380, 554, 392];
/** The gangway: up along the ship, then across to the top deck in front of the house. */
export const GANGWAY = [[572.4, 366, 574.2, 377], [572.4, 364, W, 366]];
export const CRANE = [[555, 338, 571, 350], 344]; // its legs' square, and the line its boom runs out on
/** The waiting lanes: five, noses to the ramp, two vehicles long; what waits in each. */
const WAIT = [['truck', null], ['trailer', 'truck'], [null, 'truck'], ['truck', 'trailer'], ['trailer', null]];
const LANE_Z = (k) => 305 + k * 5;
const WAITING = WAIT.flatMap((l, k) => l.flatMap((n, i) => (n ? [M(n, 516.6 + i * 16, LANE_Z(k), n === 'truck' ? 12.3 : 13, n === 'truck' ? 3 : 2.5, true)] : [])));
/** The crane's own stacks: four double rows across the quay, a slot out of each in turn. */
const ROWS = [339, 349, 359, 369].flatMap((z, r) => [0, 1, 2].flatMap((c) => (c === [2, 0, 1, 2][r] ? [] : [0, 3].map((o) => T('container', 514 + c * 9.5, z + o, 522 + c * 9.5, z + o + 3, true)))));
export const YARD = [
  ...WAITING, ...ROWS,
  ...[[555, 338], [570, 338], [555, 349], [570, 349]].map(([x, z]) => T('crane leg', x, z, x + 1, z + 1, true)), T('truck, loading', 561.5, 337.8, 564.5, 350.1, true),
  T('reach stacker', 546.4, 359, 549.8, 366.4, true), T('lashing store', 557.5, 386, 569, 392, true), T('truck, boarding', 550.5, 324.5, 562.8, 327.5, true),
  // what breaks up the quay's edge where people board, clear of the crane's rails and her lines: two boxes
  // just landed and her hatch covers under the crane's track, a tank and a box waiting to go aboard
  T('container', 557.5, 353.5, 565.5, 356.5, true), T('container', 557.5, 356.5, 565.5, 359.5, true), T('hatch covers', 557.6, 366, 568.2, 369.9, true),
  T('water tank', 571.3, 339, 574.2, 345.1, true), T('box, going aboard', 571.3, 354.4, 574.3, 362.4, true),
];
export const OFFICE_PLAN = {
  name: 'Berth office, one floor',
  doors: [D(554, 386, 1.8, 'z', 'outside'), D(541, 380, 1.4, 'x', 'outside'), D(546, 388, 1.4, 'z')],
  rooms: [
    { name: "Drivers' check-in", label: [550.2, 389.4], rect: [546, 380, 554, 392], kind: 'room', windows: [[548, 380, 552, 380]], things: [T('counter', 546.9, 382.4, 547.8, 386.4), T('seats', 552.9, 388, 553.6, 391.4), T('vending', 549, 391.1, 551, 391.9, true), T('seats, facing the counter', 550.6, 382.7, 551.3, 386.1), T('water cooler', 548.2, 391.4, 548.6, 391.8), T('notice board', 553.8, 382, 553.9, 384, true)] },
    { name: 'Berth office', label: [542, 390.2], rect: [538, 380, 546, 392], kind: 'room', windows: [[538, 383, 538, 388]], things: [T('desk', 539.6, 383, 540.4, 385), T('desk', 539.6, 386.4, 540.4, 388.4), T('berth board', 541, 391.7, 544, 391.9, true), T('plan chest', 543.4, 380.1, 545, 380.9), T('stowage table', 542.9, 383.6, 544.3, 386.2), T('copier', 538.4, 391.1, 539.4, 391.8)] },
  ],
};
/** The Captain's round, level by level. */
export const PATROL = {
  vehicle: [[581, 380.5], [584, 368.2], [593, 368.2], [593.6, 385.6], [587.2, 385.5], [593, 371.8], [591.4, 347]],
  top: [[580.6, 380], [584.3, 380], [587, 379.4], [591.3, 379.8], [592.5, 368], [584.3, 367.4], [584.3, 389]],
  command: [[580.6, 380.4], [584.3, 381], [584.3, 378], [593, 377.6], [593, 381.8], [591.6, 383], [591.6, 387.6], [584.3, 387.6]],
};

// ---- the sheet ----
const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b', locked: '#7a2e2e', release: '#2f8f5b' };
const hullPath = ({ px, py }, inset = 0) => { const [a, b, c, d] = SHIP, m = (a + c) / 2; return `M${px(a + inset)} ${py(d - inset)}L${px(a + inset)} ${py(BOW)}Q${px(a + 1)} ${py(b + 3)} ${px(m)} ${py(b + inset)}Q${px(c - 1)} ${py(b + 3)} ${px(c - inset)} ${py(BOW)}L${px(c - inset)} ${py(d - inset)}Z`; };
function panel(key, floor, box, ox, oy, k, { deck = [], back = '', route } = {}) {
  const V = [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1], P = pen(V, k, ox, oy), { px, py, R, Tx, L } = P;
  const list = rooms(floor);
  let s = `<text x="${ox}" y="${oy - 6}" font-size="16" font-weight="700">${floor.name}</text>${typeof back === 'function' ? back(P) : back}`;
  const piece = (t) => R(t.rect, `fill="${t.name === '2 high' ? '#5d646b' : t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555"`);
  for (const r of list) if (r.kind !== 'hall') s += R(r.rect, `fill="${r.key ? '#d9b1a6' : r.kind === 'restroom' ? '#c9d3b2' : /deck/.test(r.name) ? '#e4e2da' : '#e3d6b4'}" stroke="#2b2d31" stroke-width="3"`);
  for (const r of list) if (r.kind === 'hall') { for (const q of holes(r)) s += R(q, 'fill="#eceae2"'); }
  for (const t of deck) s += piece(t);
  for (const r of list) {
    for (const t of r.things) s += piece(t);
    for (const st of r.stairs ?? []) s += st === WELL ? uStair(P, key) : straight(P, st);
    for (const w of r.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="6"');
  }
  if (key === 'command') s += uStair(P, key);
  for (const d of floor.doors) s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.2, d.x + d.w / 2, d.z + 0.2] : [d.x - 0.2, d.z - d.w / 2, d.x + 0.2, d.z + d.w / 2], `fill="${DOOR[d.style]}" ${d.style === 'open' ? 'stroke="#999" stroke-width="0.7"' : ''}`);
  for (const t of [...deck, ...list.flatMap((r) => r.things)]) {
    const [a, c, d, e] = t.rect, up = e - c > d - a;
    if (Math.max(d - a, e - c) * k > t.name.length * 4.3) s += Tx((a + d) / 2 - (up ? 0.18 : 0), (c + e) / 2 + (up ? 0 : 0.2), t.name, 8, `fill="${t.tall ? '#fff' : '#222'}"`, up);
  }
  if (route) s += `<polyline points="${route.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" stroke="#7b3fa0" stroke-width="2.5" stroke-dasharray="7 5" stroke-linejoin="round"/>`;
  for (const r of list) s += Tx(...r.label, r.name, 11.5, 'font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke"') + (r.m ? `<text x="${px(r.label[0])}" y="${py(r.label[1]) + 11}" font-size="9" text-anchor="middle" stroke="#fff" stroke-width="2.5" paint-order="stroke" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%</text>` : '');
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}
const less = ([x0, z0, x1, z1], [a, b, c, d]) => { if (a >= x1 || c <= x0 || b >= z1 || d <= z0) return [[x0, z0, x1, z1]]; const [m0, m1] = [Math.max(z0, b), Math.min(z1, d)]; return [[x0, z0, x1, b], [x0, d, x1, z1], [x0, m0, a, m1], [c, m0, x1, m1]].filter(([p, q, r, s]) => r - p > 0.01 && s - q > 0.01); };
const holes = (r) => (r.minus ?? []).reduce((left, c) => left.flatMap((q) => less(q, c)), [r.rect]);
/** The U stair: up its east lane from the south, a landing at the north wall, back down the west lane. */
function uStair({ px, py, R, Tx, L }, key) {
  const [a, b, c, d] = WELL, m = (a + c) / 2, land = b + 1.6;
  let s = R(WELL, 'fill="#fff" stroke="#2b2d31" stroke-width="2"') + R([a, b, c, land], 'fill="#dbe8f5" stroke="#3572b0"');
  for (let q = land + 0.3; q < d; q += 0.3) s += R([a + 0.1, q, c - 0.1, q + 0.03], 'fill="#9db9d6"');
  s += R([m - 0.06, land, m + 0.06, d], 'fill="#3572b0"') + R([a + 0.1, d - 0.15, c - 0.1, d + 0.2], 'fill="#fff"');
  if (key !== 'command') s += L((m + c) / 2, d - 0.3, (m + c) / 2, land + 0.6, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx((m + c) / 2, d - 0.5, 'up', 9, 'fill="#1f6fb2"');
  if (key !== 'vehicle') s += L((a + m) / 2, land + 0.6, (a + m) / 2, d - 0.3, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx((a + m) / 2, b + 1, 'down', 9, 'fill="#1f6fb2"');
  return s;
}
function straight({ R, L }, [x0, z0, x1, z1], west = false) {
  let s = R([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
  for (let q = x0 + 0.3; q < x1; q += 0.3) s += R([q, z0, q + 0.03, z1], 'fill="#9db9d6"');
  return s + L(west ? x1 - 0.4 : x0 + 0.4, (z0 + z1) / 2, west ? x0 + 0.5 : x1 - 0.5, (z0 + z1) / 2, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"');
}

/** The berth and the ship on it, from above. */
function site(V, k, ox, oy) {
  const P = pen(V, k, ox, oy), { px, py, R, Tx, L } = P;
  let s = R(V, 'fill="#a9bfcc"') + R([V[0], V[1], 575, V[3]], 'fill="#d6d2c4"');
  s += `<polyline points="${[[496, 279], [510, 291], [535, 294.5], [546, 300], [546, 326], [569, 326]].map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="#9a9a96" stroke-width="${8 * k}" fill="none" stroke-linejoin="round"/>` + R([553, 330, 573, 376], 'fill="#b9b6ab"') + L(575, V[1], 575, V[3], 'stroke="#55524c" stroke-width="5"');
  for (const x of [555.5, 570.5]) s += L(x, 326, x, 376, 'stroke="#6d6a62" stroke-width="2"');
  for (let q = 0; q <= 5; q++) s += L(509, 302.5 + q * 5, 540.5, 302.5 + q * 5, 'stroke="#fff" stroke-width="1.5"');
  s += `<path d="${hullPath(P)}" fill="#c9d0d2" stroke="#2b2d31" stroke-width="3"/>`;
  s += R(RAMP, 'fill="#fff" stroke="#c0392b" stroke-width="2.5"') + Tx(573.8, 326.4, 'ramp', 10, 'fill="#c0392b" font-weight="700"') + GANGWAY.map((g) => R(g, 'fill="#fff" stroke="#c0392b" stroke-width="2.5"')).join('') + Tx(568.4, 372, 'gangway', 10, 'fill="#c0392b" font-weight="700"') + R([574, 382.2, W, 383.8], 'fill="#fff" stroke="#c0392b" stroke-width="2.5"') + Tx(569.6, 383.6, 'side door', 10, 'fill="#c0392b" font-weight="700"');
  s += R(HOUSE, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="2.5"') + Tx(587, 380, 'house', 12, 'font-weight="700"') + Tx(587, 382.6, 'engine room under', 9) + R([W, HOUSE[1], 583, 378], 'fill="#fff" stroke="#3572b0"');
  for (const t of [...DECK.filter((q) => q.name !== 'companion'), ...YARD]) { const [a, c, d, e] = t.rect, up = e - c > d - a; s += R(t.rect, `fill="${t.name === '2 high' ? '#5d646b' : t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#2b2d31"`); if (Math.max(d - a, e - c) * k > t.name.length * 4.9 && !DECK.includes(t)) s += Tx((a + d) / 2 - (up ? 0.3 : 0), (c + e) / 2 + (up ? 0 : 0.4), t.name, 8.5, 'fill="#fff"', up); }
  s += R([555, CRANE[1] - 1, 594, CRANE[1] + 1], 'fill="#c79a2b" fill-opacity="0.45" stroke="#8d6a14"') + R(CRANE[0], 'fill="none" stroke="#8d6a14" stroke-width="2" stroke-dasharray="6 4"') + Tx(563, 335.6, 'berth crane, the landmark', 10, 'font-weight="700" fill="#6b4f0d"');
  s += R(OFFICE, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="3"') + Tx(546, 386.6, 'berth office', 11, 'font-weight="700"');
  s += Tx(528, 299.4, 'waiting lanes for the ramp', 11, 'font-weight="700" fill="#4a4a46"') + Tx(527, 337.4, 'containers off the ship', 11, 'font-weight="700" fill="#4a4a46"') + Tx(587, 304.6, 'bow', 11, 'fill="#2b4250"') + Tx(587, 400, 'stern', 11, 'fill="#2b4250"') + Tx(513, 285, 'road', 10, 'fill="#fff" font-weight="700"');
  return s;
}

/** The ship from the quay, bow to the left: what stands over what. */
function side(ox, oy, k) {
  const X = (z) => ox + (z - 304) * k, Y = (y) => oy + (15 - y) * k, B = (z0, z1, y0, y1, a) => `<rect x="${X(z0)}" y="${Y(y1)}" width="${(z1 - z0) * k}" height="${(y1 - y0) * k}" ${a}/>`, t = (z, y, w, z2 = 11, a = '') => `<text x="${X(z)}" y="${Y(y)}" font-size="${z2}" text-anchor="middle" ${a}>${w}</text>`;
  const [l0, l1, l2, l3] = LEVELS;
  let s = `<text x="${ox}" y="${oy - 6}" font-size="16" font-weight="700">From the quay: three levels, no pit</text>` + B(304, 402, -5, -2, 'fill="#a9bfcc"') + `<path d="M${X(308)} ${Y(l1 + 1)}L${X(312)} ${Y(-3.6)}L${X(396)} ${Y(-3.6)}L${X(396)} ${Y(l1 + 1)}Z" fill="#c9d0d2" stroke="#2b2d31" stroke-width="2.5"/>`;
  s += B(318, 370, l0, l1 - 0.3, 'fill="#e4e2da" stroke="#2b2d31"') + B(370, 396, l0, l1 - 0.3, 'fill="#e3d6b4" stroke="#2b2d31"') + B(322, 330, l0, l1 - 0.6, 'fill="#fff" stroke="#c0392b" stroke-width="2.5"') + B(382.2, 383.8, l0, l0 + 2.1, 'fill="#fff" stroke="#c0392b" stroke-width="2.5"') + `<line x1="${X(HALL_Z)}" x2="${X(HALL_Z)}" y1="${Y(l0)}" y2="${Y(l1 - 0.3)}" stroke="#2b2d31" stroke-width="2.5"/>`;
  s += B(370, 391, l1, l2, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="2"') + B(370, 391, l2, l3, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="2"') + B(392.2, 395.2, l1, 13.4, 'fill="#d9582b" stroke="#2b2d31"');
  STACKS.forEach((bay, b) => { for (let h = 0; h < bay[0]; h++) s += B(bayZ(b), bayZ(b) + BAY, l1 + h * 2.8, l1 + (h + 1) * 2.8, 'fill="#7f858c" stroke="#2b2d31"'); });
  s += t(326, 2.6, 'ramp', 10, 'fill="#c0392b" font-weight="700"') + t(338, 2.6, 'trucks') + t(357, 2.6, 'cars') + t(376, 2.6, 'engine room') + t(390, 2.6, 'strongroom', 10) + t(380.5, 6.6, 'crew floor') + t(380.5, 9.8, 'command') + t(383, -0.6, 'side door', 9, 'fill="#c0392b"');
  s += `<line x1="${X(304)}" x2="${X(402)}" y1="${Y(0)}" y2="${Y(0)}" stroke="#8d6a14" stroke-width="1.5" stroke-dasharray="6 4"/>` + t(401, 0.4, 'quay', 10, 'fill="#8d6a14"');
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-ship-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const tall = (list) => list.filter((t) => t.tall).map((t) => t.rect);
  const wall = (x0, x1) => [x0, HALL_Z - 0.2, x1, HALL_Z + 0.2];
  const vehicle = sight([W, BOW, E, 370], [...FLOORS.vehicle.rooms.slice(0, 2).flatMap((r) => tall(r.things)), COMPANION, wall(W, 582.2), wall(583.6, 590.2), wall(594.2, E)]);
  const top = sight([W, BOW, E, 370], tall(DECK));
  const berth = sight(BERTH, [...tall(YARD), OFFICE]);
  const lines = [say('Vehicle deck', vehicle), say('Top deck', top), say('Berth', berth)];
  const M0 = 40, K = 14, KB = 19, KS = 9, y0 = 128, V = [500, 284, 600, 406];
  const wide = (b, k) => (b[2] - b[0] + 2) * k, whole = [W, 308, E, STERN], houseBox = [W, 370, E, STERN];
  const hull = (P) => `<path d="${hullPath(P)}" fill="#dfe3e2" stroke="#2b2d31" stroke-width="3"/>`;
  const p = [], add = (...a) => { const q = panel(...a); p.push(q); return q; };
  const c1 = M0, c2 = c1 + wide(whole, K) + 34, c3 = c2 + wide(whole, K) + 34, c4 = c3 + wide(houseBox, KB) + 40;
  add('vehicle', FLOORS.vehicle, whole, c1, y0, K, { back: hull, route: PATROL.vehicle });
  const steel = (P) => straight(P, AFT_STAIR, true), landing = (P) => P.R(AFT_LANDING, 'fill="#dbe8f5" stroke="#3572b0" stroke-dasharray="4 3"');
  add('top', FLOORS.top, whole, c2, y0, K, { back: (P) => hull(P) + landing(P) + steel(P), deck: DECK, route: PATROL.top });
  add('command', FLOORS.command, houseBox, c3, y0, KB, { route: PATROL.command, back: (P) => landing(P) + steel(P) });
  const oy = y0 + (STERN - HOUSE[1] + 2) * KB + 30;
  add('office', OFFICE_PLAN, OFFICE, c3, oy, KB);
  const sy = y0 + (V[3] - V[1]) * KS + 40;
  const width = c4 + (V[2] - V[0]) * KS + M0, height = Math.max(sy + 20 * 9.2, y0 + 90 * K) + 30;
  const legend = `<text x="${M0}" y="34" font-size="20" font-weight="700">Blackwater ship and berth, plan for review. North up, true to scale.</text>
<text x="${M0}" y="57" font-size="13" fill="#444">Dark gray blocks a standing eye (darkest: containers two high), light gray you see over. Red way in from outside, orange inside door, dark red locked door, green opened from inside, blue window, white wide opening. Purple dashes: the Captain's round.</text>
<text x="${M0}" y="76" font-size="13" fill="#444">Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). No loot shown: that's set for the whole map at the end. Sightlines on the plan. ${lines.join('. ')}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f6fb2"/></marker><clipPath id="site"><rect x="${c4}" y="${y0}" width="${(V[2] - V[0]) * KS}" height="${(V[3] - V[1]) * KS}"/></clipPath></defs><rect width="100%" height="100%" fill="#fff"/>${legend}${p.map((q) => q.svg).join('')}<text x="${c4}" y="${y0 - 6}" font-size="16" font-weight="700">The berth: ship ${E - W} × ${STERN - SHIP[1]} m on the east quay</text><g clip-path="url(#site)">${site(V, KS, c4, y0)}</g>${side(c4, sy, 9.2)}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-ship-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out + '\n' + lines.join('\n'), vehicle.long.slice(1), top.long.slice(1), berth.long.slice(1));
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const f of [...Object.values(FLOORS), OFFICE_PLAN]) for (const r of f.rooms) check(r.name, [...r.things, ...(r.stairs ?? []).map((q) => T('stair', ...q))]);
  check('top deck', [...DECK, T('house', ...HOUSE)]); check('berth', [...YARD, T('office', ...OFFICE), ...GANGWAY.map((g) => T('gangway', ...g)), T('ramp', ...RAMP)]);
  const breaks = p.flatMap((q) => q.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
