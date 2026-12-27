// The next port map's coast guard station (HB-2, M1): an air and radar station on the bluff top, as
// data in map meters (x east, z south, north up on the sheet), drawn as a sheet for the user's review
// before anything is built. Rooms are held to the room rule as Customs' are (harbor-customs-plan.mjs);
// the sightlines in the compound are measured here, the hangar's open hall with it.
// - Why it's up here: radar and helicopters want height, boats don't, so it has a hangar and a pad
//   and no boat store.
// - The order is a call-out's: the watch room sees it, the crew comes from the crew block, dresses in
//   the ready room beside the armory, and walks out to the helicopter. The three buildings stand
//   round the pad, and every one opens onto it.
// - The buildings are part of the wall, so nothing but the court lies inside it and no alley runs
//   behind them. The wall stands back from the bluff's edge, with a way in for each ramp, so the
//   height is no perch over the map. No gate lines up with the hangar's mouth.
//
//   node scripts/harbor-coastguard-plan.mjs [out.png]   (default node_modules/.cache/harbor-coastguard-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen, sight } from './harbor-depot-plan.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });
/** `n` pieces `w` × `d` in a row from (x, z), one every `step` along x or z. */
const row = (name, n, x, z, w, d, step, axis = 'x', tall = false) => Array.from({ length: n }, (_, i) => (axis === 'x' ? T(name, x + i * step, z, x + i * step + w, z + d, tall) : T(name, x, z + i * step, x + w, z + i * step + d, tall)));

/** Operations: two floors. Its upper floor above the ground one. */
export const OPS = [68, 48, 98, 62];
export const FLOOR = 3.8;
const STAIR = [80.2, 48.2, 84.8, 55.4, 'U'];
/** The crew block, one floor; the hangar, one tall hall with its shops down the west side. */
export const CREW = [133, 48, 146, 76];
export const HANGAR = [64, 76, 92, 96];
const SHOPS = 70;
/** The hangar's mouth: two sliding doors, the south one shut. */
export const MOUTH = [77, 84, 91]; // open from, open to, shut to

export const FLOORS = {
  ops: {
    name: 'Operations, ground floor',
    doors: [
      D(86.4, 62, 2, 'x', 'outside'), // the front doors. None through the outer wall: the armory is reached from inside the compound only
      D(80, 58.5, 1.4, 'z'), D(88, 58.5, 1.4, 'z'), D(74, 55, 1.4, 'x'), D(68, 51.5, 1.2, 'z', 'outside'), // briefing, ready room, plant, its own way out
      D(98, 58.5, 1.6, 'z', 'outside'), D(94.4, 55, 1.2, 'x', 'locked'), // the ready room's way to the pad; the armory
    ],
    rooms: [
      { name: 'Lobby', label: [84.6, 57.2], rect: [80, 48, 88, 62], kind: 'room', stair: STAIR, stairs: [STAIR], minus: [[80, 48, 85, 55.5]], things: [T('front desk', 82.2, 59.5, 82.8, 61.8)] },
      { name: 'Briefing room', label: [74, 61.1], rect: [68, 55, 80, 62], kind: 'room', windows: [[71, 62, 77, 62]], things: [T('map board', 68.1, 57, 68.4, 60, true), T('lectern', 69.6, 58.1, 70.2, 58.9), ...[72.2, 74, 75.8].flatMap((x) => row('chairs', 2, x, 56, 0.6, 1.7, 2.5, 'z'))] },
      { name: 'Radar plant', label: [74, 53.9], rect: [68, 48, 80, 55], kind: 'room', things: [...row('racks', 3, 70.4, 49.6, 2.2, 0.9, 2.2, 'x', true), ...row('racks', 3, 70.4, 52, 2.2, 0.9, 2.2, 'x', true), T('ups', 78.9, 49.6, 79.8, 52.2, true)] },
      { name: 'Ready room', label: [93, 60.6], rect: [88, 55, 98, 62], kind: 'room', windows: [[90, 62, 96, 62]], things: [T('lockers', 88.6, 55.1, 93.4, 55.6, true), ...row('bench', 2, 90, 57.3, 2.2, 0.5, 3), ...row('bench', 2, 90, 58.8, 2.2, 0.5, 3), T('flight suits', 95.4, 55.1, 97.6, 55.6, true)] },
      { name: 'Armory', label: [93, 53.6], rect: [88, 48, 98, 55], kind: 'room', key: true, things: [...row('rifle rack', 3, 89, 48.1, 2.4, 0.5, 2.8, 'x', true), T('gun bench', 91.8, 50.7, 94.2, 51.9), T('ammo', 88.1, 50.2, 88.8, 53.2, true), T('weapon crates', 96.9, 50.4, 97.9, 53)] },
    ],
  },
  upper: {
    name: `Operations, upper floor (+${FLOOR} m)`,
    doors: [D(80, 58.5, 2, 'z', 'open'), D(88, 58.5, 1.4, 'z'), D(88, 52, 1.4, 'z'), D(68, 50, 1.2, 'z', 'outside')],
    rooms: [
      { name: 'Landing', label: [84.4, 59.2], rect: [80, 48, 88, 62], kind: 'room', stair: STAIR, stairs: [STAIR], minus: [[80, 48, 85, 55.5]], windows: [[82, 62, 86, 62]], things: [T('bench', 87.4, 60, 87.9, 61.8)] },
      { name: 'Watch room', label: [77.2, 60.4], rect: [68, 48, 80, 62], kind: 'room', windows: [[68, 53, 68, 61]], things: [...row('watch desk', 3, 69.4, 52.4, 0.9, 2.4, 3, 'z'), ...row('watch desk', 3, 72.4, 52.4, 0.9, 2.4, 3, 'z'), T('plot table', 75.4, 53.6, 77.2, 57.2), T('status board', 74.6, 48.1, 78.6, 48.4, true)] },
      { name: 'Radio room', label: [93, 60.8], rect: [88, 55, 98, 62], kind: 'room', things: [...row('radio desk', 3, 89.4, 55.2, 2.2, 0.9, 2.7), T('radio racks', 90.6, 58.4, 95.4, 59.3, true)] },
      { name: 'Commander', label: [93.6, 54], rect: [88, 48, 98, 55], kind: 'room', windows: [[91, 48, 96, 48]], things: [T('desk', 94.4, 50, 95.3, 52), T('table', 90.2, 50.2, 91.4, 52.6), T('cabinets', 97.3, 49.4, 97.9, 52.6, true)] },
    ],
  },
  crew: {
    name: 'Crew block, one floor',
    doors: [
      D(133, 61.5, 1.6, 'z', 'outside'), D(146, 61.5, 1.6, 'z', 'outside'), D(139.5, 63, 2.4, 'x', 'open'), D(133, 73, 1.8, 'z', 'outside'), // the hall's ends; the mess
      D(142.5, 60, 1.4, 'x'), D(139, 51, 1.2, 'z'), D(136, 60, 1.2, 'x'), D(133, 57, 1.4, 'z', 'outside'), // bunks, washroom, sick bay and its own door
    ],
    rooms: [
      { name: 'Mess', label: [135, 64.4], rect: [133, 63, 146, 76], kind: 'room', windows: [[133, 66, 133, 70.5]], things: [T('kitchen range', 137, 75.2, 144.6, 75.9), T('serving counter', 138, 72.3, 144, 72.9), ...[65.4, 68.6].flatMap((z) => row('table', 3, 136.2, z, 2.6, 1.6, 3.2)), T('vending', 133.1, 74.6, 135.6, 75.5, true)] },
      { name: 'Hall', label: [139.5, 61.8], rect: [133, 60, 146, 63], kind: 'hall', things: [] },
      { name: 'Bunk room', label: [142.5, 58.4], rect: [139, 48, 146, 60], kind: 'room', things: [...row('bunk', 4, 143.9, 48.3, 2, 1, 2.3, 'z', true), ...row('bunk', 2, 139.1, 52.9, 2, 1, 2.3, 'z', true), T('lockers', 140.4, 48.1, 143, 48.6, true)] },
      { name: 'Washroom', label: [136, 51.4], rect: [133, 48, 139, 54], kind: 'restroom', things: [...row('shower', 3, 133.1, 48.1, 1, 0.9, 1, 'x', true), ...row('stall', 3, 133.1, 52.4, 1, 1.5, 1, 'x', true), T('basins', 137, 53.4, 138.6, 53.9)] },
      { name: 'Sick bay', label: [135.1, 57.6], rect: [133, 54, 139, 60], kind: 'room', things: [...row('bed', 2, 136.9, 54.9, 2, 0.9, 2.2, 'z'), T('medical shelf', 133.4, 54.1, 135.8, 54.6, true)] },
    ],
  },
  hangar: {
    name: 'Hangar, one floor, 8 m tall',
    doors: [D(92, 80.5, 7, 'z', 'open'), D(SHOPS, 81, 2.4, 'z', 'open'), D(SHOPS, 91, 1.4, 'z'), D(67, 76, 1.4, 'x', 'outside'), D(67, 86, 1.2, 'x')],
    rooms: [
      {
        name: 'Hangar hall', label: [76.4, 94.4], rect: [SHOPS, 76, 92, 96], kind: 'room', windows: [[73, 76, 79, 76]],
        things: [
          T('helicopter, blades off', 73, 84.9, 87.3, 87.3, true), ...[83.4, 88.1].map((z) => T('work stand', 76.6, z, 80, z + 0.7)), T('engine on its stand', 83.2, 79.8, 84.1, 80.5),
          T('rotor blades', 74, 92.4, 82, 93.1), T('parts racks', 81.4, 76.15, 89.4, 76.95, true), T('forklift', 86.8, 92.4, 90.5, 93.9),
        ],
      },
      { name: 'Workshop', label: [67.3, 81], rect: [64, 76, SHOPS, 86], kind: 'room', things: [T('workbench', 64.1, 78, 64.9, 80.6), T('workbench', 64.1, 81.2, 64.9, 83.8), T('lathe', 69, 76.4, 69.9, 79.3), T('tool chests', 68.2, 85.1, 69.8, 85.8)] },
      { name: 'Rescue gear', label: [67.2, 90.4], rect: [64, 86, SHOPS, 96], kind: 'room', things: [...row('rescue shelves', 2, 64.1, 87.6, 0.6, 3.4, 4, 'z', true), T('winch bench', 67, 95, 69.6, 95.8), T('litters', 68.4, 92.4, 69.8, 94.4)] },
    ],
  },
};

/** The compound's wall, its buildings part of it, and the ways in: [side, middle, width, what]. */
export const YARD = [64, 48, 146, 96];
export const GAPS = [['e', 90, 7, 'main gate, the bluff road'], ['s', 106, 2, 'foot gate, south path'], ['w', 69, 2, 'foot gate, west path']];
/** The pad, and the helicopter standing on it. */
export const PAD = [112, 76, 10];
/** The radar mast beside Operations: the landmark. */
export const MAST = [101.4, 50.4, 106.6, 55.6];
export const PLANT = [
  T('helicopter', 110.8, 68.8, 113.2, 83.1, true), // nose north, tail to the gate's side
  // the fuel yard between Operations and the hangar: two tanks side by side, a firewall between them and the pad
  T('firewall', 84, 62, 84.4, 71.4, true), T('fuel tank', 77, 63.6, 79.6, 69, true), T('fuel tank', 80.8, 63.6, 83.4, 69, true), T('pump', 81, 70, 83.4, 70.9),
  T('fuel truck', 118.4, 82.4, 125.8, 85, true),
  // the vehicle line under the north wall: one bay every 4.5 m, noses to the pad
  ...[[111, 'rescue truck', 7.4], [115.5, 'pickup', 4.2], [120, 'rescue truck', 7.4], [124.5, 'boat on its trailer', 8]].map(([x, name, long]) => T(name, x, 49.4, x + 2.4, 49.4 + long, true)),
  T('generator', 97, 93.7, 100.7, 95.4, true), T('stores container', 120, 92.7, 128, 95.7, true), T('rescue truck, leaving', 107, 88.4, 114.4, 90.8, true),
  // what breaks up the pad, all clear of its circle: blast walls before the vehicles and the crew block, the crash tender by the hangar's side
  T('blast wall', 101.5, 62.2, 112, 62.6, true), T('blast wall', 128.8, 64, 129.2, 75, true), T('fire tender', 96.6, 64.4, 99.1, 71.9, true),
  T('gate wall', 137.2, 85.6, 137.6, 89.8, true), // what a truck weaves round, so the road doesn't see in
  T('guard booth', 143.2, 83.4, 145.2, 85.8, true), T('sandbags', 67.6, 67.4, 68.4, 70.6), T('sandbags', 104.4, 93.2, 107.6, 94),
];
/** Where the bluff road comes in, for its last points on the map's plan. */
export const ROAD = [[172, 112], [158, 93], [146, 90], [138, 90]];

// ---- the sheet ----
const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b', locked: '#7a2e2e' };
function panel(floor, box, ox, oy, k) {
  const V = [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1], { px, py, R, Tx, L } = pen(V, k, ox, oy);
  const list = rooms(floor);
  let s = `<text x="${ox}" y="${oy - 6}" font-size="17" font-weight="700">${floor.name}</text>`;
  for (const r of list) s += R(r.rect, `fill="${r.key ? '#d9b1a6' : r.kind === 'restroom' ? '#c9d3b2' : ['Lobby', 'Landing', 'Hall', 'Hangar hall'].includes(r.name) ? '#eceae2' : '#e3d6b4'}" stroke="#2b2d31" stroke-width="3"`);
  for (const r of list) {
    for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555"`);
    for (const [x0, z0, x1, z1] of r.stairs ?? []) {
      const m = (x0 + x1) / 2, up = floor === FLOORS.upper;
      s += R([80, 48, 85, 55.5], 'fill="#fff" stroke="#2b2d31" stroke-width="2"') + R([x0, z0 + 1.6, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="1.5"') + R([x0, z0, x1, z0 + 1.6], 'fill="#dbe8f5" stroke="#3572b0"');
      for (let q = z0 + 1.9; q < z1; q += 0.3) s += R([x0, q, x1, q + 0.03], 'fill="#9db9d6"');
      s += R([m - 0.06, z0 + 1.6, m + 0.06, z1], 'fill="#3572b0"') + R([80.1, 55.3, 84.9, 55.7], 'fill="#fff"');
      const q = up ? (x0 + m) / 2 : (x1 + m) / 2;
      s += L(q, up ? z0 + 2.2 : z1 - 0.3, q, up ? z1 - 0.3 : z0 + 2.2, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx(m, z0 + 1, up ? 'down' : 'up', 9, 'fill="#1f6fb2"');
    }
    for (const w of r.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="6"');
  }
  if (floor === FLOORS.hangar) s += L(92, MOUTH[1], 92, MOUTH[2], 'stroke="#7d8a90" stroke-width="8"') + Tx(90.9, 87.5, 'door shut', 8.5, '', true);
  for (const d of floor.doors) s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.2, d.x + d.w / 2, d.z + 0.2] : [d.x - 0.2, d.z - d.w / 2, d.x + 0.2, d.z + d.w / 2], `fill="${DOOR[d.style]}" ${d.style === 'open' ? 'stroke="#999" stroke-width="0.7"' : ''}`);
  for (const r of list) for (const t of r.things) {
    const [a, c, d, e] = t.rect, up = e - c > d - a;
    if (Math.max(d - a, e - c) * k > t.name.length * 4.2) s += Tx((a + d) / 2 - (up ? 0.15 : 0), (c + e) / 2 + (up ? 0 : 0.17), t.name, 7.5, `fill="${t.tall ? '#fff' : '#222'}"`, up);
  }
  for (const r of list) s += Tx(...r.label, r.name, 12, 'font-weight="700"') + (r.m ? `<text x="${px(r.label[0])}" y="${py(r.label[1]) + 11}" font-size="9" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%</text>` : '');
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}

function site(ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  let s = R(V, 'fill="#cdd6b4"');
  const line = (pts, w, color, extra = '') => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="${color}" stroke-width="${w}" fill="none" ${extra}/>`;
  s += line(ROAD, 7 * k, '#9a9a96');
  for (const p of [[[66, 122], [58, 100], [58, 69], [64, 69]], [[124, 122], [106, 106], [106, 96]], [[172, 68], [158, 61.5], [146, 61.5]]]) s += line(p, 3 * k, '#b9a77f');
  const [x0, z0, x1, z1] = YARD;
  s += R(YARD, 'fill="#dedacd"') + R([109, 48, 129, 60], 'fill="#c9c7c0"') + line([[146, 90], [125.5, 90], [125.5, 62]], 6 * k, '#a9a8a3', 'stroke-linejoin="round"');
  s += R([92, 65, 123, 87], 'fill="#c9c7c0"') + `<circle cx="${px(PAD[0])}" cy="${py(PAD[1])}" r="${PAD[2] * k}" fill="#b4b3ad" stroke="#fff" stroke-width="3"/>`;
  for (const r of [[x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z0, x1, z0], [x0, z1, x1, z1]]) s += L(...r, 'stroke="#55524c" stroke-width="5"');
  for (const [n, m, w, what] of GAPS) {
    const v = n === 'w' || n === 'e', c = { w: x0, e: x1, n: z0, s: z1 }[n];
    s += v ? L(c, m - w / 2, c, m + w / 2, 'stroke="#e8842c" stroke-width="8"') : L(m - w / 2, c, m + w / 2, c, 'stroke="#e8842c" stroke-width="8"');
    s += Tx(v ? c + (n === 'w' ? -6.4 : 8.6) : m + 10, v ? m - (w > 4 ? 4.6 : 1.9) : c + 2, what, 10.5, 'fill="#a4551a" font-weight="700"');
  }
  for (const [r, name, sub] of [[OPS, 'Operations', 'two floors, armory inside'], [CREW, 'Crew block', 'one floor'], [HANGAR, 'Hangar', 'one tall hall']]) s += R(r, 'fill="#c9d0d2" stroke="#2b2d31" stroke-width="3"') + Tx((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, name, 14, 'font-weight="700"') + Tx((r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 2, sub, 10);
  s += L(92, MOUTH[0], 92, MOUTH[1], 'stroke="#f4f2ec" stroke-width="7"') + R([65.4, 50, 67.9, 58], 'fill="#fff" stroke="#3572b0"') + Tx(66.8, 54, 'steel stair', 8, 'fill="#1f6fb2"', true);
  for (const f of ['ops', 'crew', 'hangar']) for (const d of FLOORS[f].doors) if (d.style === 'outside') s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.35, d.x + d.w / 2, d.z + 0.35] : [d.x - 0.35, d.z - d.w / 2, d.x + 0.35, d.z + d.w / 2], 'fill="#c0392b"');
  for (const t of PLANT) {
    const [a, c, d, e] = t.rect, up = e - c > d - a;
    s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#2b2d31"`);
    if (Math.max(d - a, e - c) * k > t.name.length * 4.6) s += Tx((a + d) / 2 - (up ? 0.2 : 0), (c + e) / 2 + (up ? 0 : 0.3), t.name, 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, up);
  }
  s += R(MAST, 'fill="#a8483d" fill-opacity="0.4" stroke="#a8483d" stroke-width="2"') + Tx(104, 52.8, 'radar', 9.5, 'fill="#8a342b" font-weight="700"') + Tx(104, 54.2, 'mast', 9.5, 'fill="#8a342b" font-weight="700"') + Tx(116.6, 71.4, 'helipad', 12, 'font-weight="700" fill="#4a4a46"');
  s += Tx(160, 102, 'bluff road', 11, 'font-weight="700" fill="#4a4a46"') + Tx(54, 48, 'pines', 11, 'fill="#4c5a35"') + Tx(116, 43, 'bluff top, level at +16', 11, 'fill="#4c5a35"');
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/harbor-coastguard-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const [hx0, hz0, hx1, hz1] = HANGAR;
  // walls 0.4 m thick here: the measure steps 0.25 m and would pass through a thinner one
  const solid = [OPS, CREW, [hx0, hz0, SHOPS + 0.1, hz1], [hx0, hz0, hx1, hz0 + 0.4], [hx0, hz1 - 0.4, hx1, hz1], [hx1 - 0.4, hz0, hx1, MOUTH[0]], [hx1 - 0.4, MOUTH[1], hx1, hz1]];
  const yard = sight(YARD, [...solid, MAST, ...[...PLANT, ...FLOORS.hangar.rooms[0].things].filter((t) => t.tall).map((t) => t.rect)]);
  const M = 46, K = 15, KS = 11, VS = [44, 38, 170, 114], top = 118;
  const wide = (b) => (b[2] - b[0] + 2) * K, high = (b) => (b[3] - b[1] + 2) * K;
  const siteW = (VS[2] - VS[0]) * KS, col = M + wide(OPS) + 40;
  const p = [], put = (f, b, x, y) => { p.push(panel(f, b, x, y, K)); return y + high(b) + 34; };
  let y = put(FLOORS.ops, OPS, M, top); y = put(FLOORS.upper, OPS, M, y); 
  const hy = top + (VS[3] - VS[1]) * KS + 40; const end = Math.max(put(FLOORS.hangar, HANGAR, M, y), put(FLOORS.crew, CREW, col, hy));
  const width = col + siteW + M, height = Math.max(y, end) + 10;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Harbor coast guard station, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray you see over. Red way in from outside, orange inside door, dark red locked door, blue window. Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). No loot shown: that's set for the whole map at the end.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Sightlines on the plan. ${say('Compound with the hangar hall', yard)}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f6fb2"/></marker><clipPath id="site"><rect x="${col}" y="${top}" width="${siteW}" height="${(VS[3] - VS[1]) * KS}"/></clipPath></defs><rect width="100%" height="100%" fill="#fff"/>${legend}${p.map((q) => q.svg).join('')}<text x="${col}" y="${top - 6}" font-size="17" font-weight="700">The compound: ${YARD[2] - YARD[0]} × ${YARD[3] - YARD[1]} m on the bluff top</text><g clip-path="url(#site)">${site(col, top, VS, KS)}</g></svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('harbor-coastguard-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out + '\n' + say('compound', yard), yard.long.slice(1));
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const f of Object.values(FLOORS)) for (const r of f.rooms) check(r.name, r.things);
  check('compound', [...PLANT, T('ops', ...OPS), T('crew', ...CREW), T('hangar', ...HANGAR), T('mast', ...MAST)]);
  const breaks = p.flatMap((q) => q.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
