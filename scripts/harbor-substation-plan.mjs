// The next port map's substation (HB-2, M2): the control house and its walled compound, in map meters
// (x east, z south, north up on the sheet), drawn as a sheet for the user's review before anything is
// built. Rooms are held to the room rule as Customs' are (harbor-customs-plan.mjs); the sightlines in
// the house and the compound are measured here.
// - Both are the user's own build (port-substation.json), turned half round so the main gate meets the
//   road already there and the transformers lie on the pylon's side. The house is read from that file
//   and only placed: change its walls, stair and furniture there or in the editor, never here.
// - Left out (the user's call): the switch room's trapdoor, with its ladder and rail, so its floor is
//   whole; the basement and tunnel it led to; and the arm with the dig and the roller gate, for room.
// - The compound: a front yard along the south behind the main gate, then side by side the house, the
//   hub with its platform and the transformer yard, concrete between them. Each opens onto the next,
//   and each has its own way in from outside. One solid piece stands before each way into the hub.
//   The court before the house's two doors opens onto the hub too, and a container across its south
//   end keeps both doors out of sight of the main gate.
//
//   node scripts/harbor-substation-plan.mjs [out.png]   (default node_modules/.cache/harbor-substation-plan.png)
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen, sight } from './harbor-depot-plan.mjs';
import { lib, loadPrefabs } from './mapkit/sim.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });

/** Where the user's house stands: its own frame turned half round, so its front (+x there) faces west. */
export const PLACE = { x: 345, z: 47, yaw: 180 };
const at = (x, z) => [PLACE.x - x, PLACE.z - z];
const rect = (x0, z0, x1, z1) => [...at(x1, z1), ...at(x0, z0)];
const BUILD = JSON.parse(readFileSync(new URL('./port-substation.json', import.meta.url)));
const part = (name) => (BUILD.nodes ?? BUILD).find((n) => n.name === name);
const nodes = part('control house').nodes.flatMap((g) => g.nodes);

/** Upstairs begins here. */
export const FLOOR = 3.4;
/** Footprints: the two-story block, the switch room's wing, the canopy, the stair and its opening upstairs. */
export const HOUSE = rect(-44.25, -17.5, -28.25, 12.5);
export const WING = rect(-28.25, 4.3, -20.27, 12.5);
const CANOPY = rect(-28.25, -17.6, -24.95, -3.5);
const STAIR = rect(-32.45, -10.5, -28.45, -5.5);
const WELL = rect(-32.45, -10.5, -28.45, -2.96);

/** The walls of a story as pieces between their openings, and the openings as doors and windows. */
function walls(up) {
  const solid = [], doors = [], windows = [];
  for (const w of nodes.filter((n) => n.type === 'wall' && n.pos[1] > 3 === up)) {
    const turn = ((w.yaw ?? 0) * Math.PI) / 180, [ux, uz] = [Math.cos(turn), -Math.sin(turn)];
    const spot = (t) => at(w.pos[0] + ux * t, w.pos[2] + uz * t);
    const axis = Math.abs(ux) > 0.5 ? 'x' : 'z';
    const piece = (t0, t1) => { const [a, b] = [spot(t0), spot(t1)], h = w.size[2] / 2, gx = axis === 'z' ? h : 0, gz = axis === 'x' ? h : 0; return [Math.min(a[0], b[0]) - gx, Math.min(a[1], b[1]) - gz, Math.max(a[0], b[0]) + gx, Math.max(a[1], b[1]) + gz]; };
    let from = -w.size[0] / 2;
    for (const o of [...(w.openings ?? [])].sort((p, q) => p.along - q.along)) {
      const [lo, hi] = [Math.max(-w.size[0] / 2, o.along - o.width / 2), Math.min(w.size[0] / 2, o.along + o.width / 2)];
      if (lo > from) solid.push(piece(from, lo));
      from = hi;
      const [x, z] = spot((lo + hi) / 2);
      if (o.bottom > 0) windows.push(piece(lo, hi));
      else doors.push({ x, z, w: hi - lo, axis, style: hi - lo < 1.5 ? 'door' : 'open' });
    }
    if (from < w.size[0] / 2) solid.push(piece(from, w.size[0] / 2));
  }
  return { solid, doors, windows };
}
const [GROUND, UPPER] = [walls(false), walls(true)];
// the two ways in from outside: the breach by the lobby and the switch room's own door
for (const d of GROUND.doors) if ((d.axis === 'z' && d.x < 374 && d.z > 55) || (d.axis === 'x' && d.x < 373)) d.style = 'outside';

/** Furniture as it stands, from the prefabs' own boxes: what hangs on a wall is left off. */
const PREFABS = loadPrefabs();
const HUNG = /wall-|lab-coat|notice-board|sign|electrical-panel|office-screen/;
const furniture = (list, floor) => list.filter((n) => n.type === 'prefab' && !HUNG.test(n.prefab) && Math.abs(n.pos[1] - floor) < 0.5).map((n) => {
  const { boxes } = lib.compileNodes([{ type: 'prefab', prefab: n.prefab, pos: [0, 0, 0], yaw: n.yaw ?? 0 }], PREFABS);
  const r = [1e9, 1e9, -1e9, -1e9];
  let top = 0;
  for (const b of boxes) {
    const c = Math.abs(Math.cos(b.yaw)), q = Math.abs(Math.sin(b.yaw)), w = b.hx * c + b.hz * q, d = b.hx * q + b.hz * c;
    r[0] = Math.min(r[0], b.x - w); r[1] = Math.min(r[1], b.z - d); r[2] = Math.max(r[2], b.x + w); r[3] = Math.max(r[3], b.z + d);
    top = Math.max(top, b.y + b.hy);
  }
  return { name: n.prefab.replace(/^(loot|metal|substation|folding|stock)-|-(short|enclosure|with-lamp|cabinet)$/g, '').replaceAll('-', ' '), rect: rect(n.pos[0] + r[0], n.pos[2] + r[1], n.pos[0] + r[2], n.pos[2] + r[3]), tall: top > 1.5 };
});
const within = ([a, c, d, e], list) => list.filter(({ rect: r }) => { const [x, z] = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; return x > a && x < d && z > c && z < e; });
const room = (name, r, list, extra = {}) => ({ name, rect: r, kind: 'room', things: within(r, list), ...extra });
const [low, high] = [furniture(nodes, 0.2), furniture(nodes, 3.6)];
const VOID = rect(-34.07, -2.8, -28.35, 2.4);

/** The compound's wall on its panels' 3 m, and the lines of concrete inside it: the hub's side of the
    house, the front yard's north side, and between the hub and the transformer yard. */
export const YARD = [330, 31, 393.5, 88];
export const HUB_E = 365, HUB_W = 347, FRONT_N = 65.5;
/** The panel left out between the hub and the court before the house: the middle of it. */
export const HUB_GAP = 52;
export const WALLS = [
  [HUB_E, 41.5, HUB_E, HUB_GAP - 1.5], [HUB_E, HUB_GAP + 1.5, HUB_E, FRONT_N], [353, FRONT_N, HUB_E, FRONT_N], [HUB_W, 41.5, HUB_W, FRONT_N], [338, FRONT_N, HUB_W, FRONT_N],
].map(([a, c, d, e]) => T('concrete wall', a - 0.1, c - 0.1, d + 0.1, e + 0.1, true));
/** Ways through the outer wall: [side, middle, width, what]. The main gate is the build's own: a booth between two booms. */
export const GAPS = [['s', 364.5, 15, 'main gate: booth and booms'], ['w', 58, 6, 'breach, a crashed car in it'], ['e', 38.5, 3, 'pedestrian gate'], ['n', 355.5, 1.4, 'holed panel']];
/** What stands in each part, at the build's own sizes; `from` is the piece in it (its group, and its place there), or a prefab's id for what the build hasn't got. */
const S = (from, ...t) => ({ ...T(...t), from });
export const PLANT = [
  // the front yard: deliveries, and spares for the transformers. Storage, never a shop
  S(['yard spares store'], 'parts shed', 375, 69.4, 384, 77.4, true), S(['yard works', 13], 'truck', 377.6, 80.3, 392.8, 83.8, true), S(['yard works', 0], 'skip', 386.4, 85, 390, 86.8),
  S(['low-loader'], 'low-loader, a transformer on it', 343, 77.2, 352, 80.8, true), S(['yard oil store'], 'oil shelter', 330.4, 78.7, 339.5, 87.5, true),
  S(['yard works', 2], 'container', 354.5, 66.7, 362.5, 69.7, true), S(['yard works', 5], 'crane mats', 349.5, 84.8, 354.5, 87.4, true), S(['yard works', 6], 'steel rack', 340.6, 66.1, 343.4, 67.4, true),
  S(['yard works', 1], 'barrier', 367.5, 76.3, 370.5, 76.9),
  // the court before the house: its south end screened from the main gate, the house's own transformer between its two doors, so no one spot holds both
  S('shipping-container-sealed', 'sealed container', 365.3, 67.8, 373.3, 70.8, true), S('transformer-enclosure', 'house transformer', 366.75, 46.95, 369.75, 49.95, true),
  // the strip behind the house, from the pedestrian gate to the front yard: one piece each side
  S(['yard works', 5], 'crane mats', 389.55, 45.2, 392.15, 50.3, true), S('container-genset', 'standby genset', 390.7, 66, 393.2, 72.2, true),
  // the hub: the platform, and one solid piece before each way in
  S(['yard hub', 0], 'van', 349.4, 57, 351.6, 64.1, true), S(['yard hub', 3], 'crane mats', 350.2, 33, 352.8, 38, true), S(['yard hub', 1], 'oil tank', 359.6, 31.6, 361.2, 36.4, true), S(['yard hub', 4], 'cable drum', 362.6, 60, 363.7, 61.8, true), S(['yard hub', 5], 'cable drum', 362.4, 62.4, 364, 64.4, true),
  // the transformer yard: line gantry, breaker, transformer, each in its bund, and the relay building
  ...[49.4, 58.4].flatMap((z, k) => [S(['yard relay yard', 6 + k], 'breaker', 336.2, z - 1.4, 336.7, z + 1.4, true), S(['yard relay yard', k ? 10 : 0], 'transformer', 339.5, z - 1.8, 344.5, z + 1.8, true)]),
  S(['yard relay yard', 9], 'genset', 340.2, 62.5, 346.4, 65.1, true), S(['yard relay building'], 'relay building', 330.3, 31.3, 341.2, 41.9, true),
];
/** The transformers' bunds: 8.2 × 5.4 m, their kerbs taken from the build with them. */
export const BUNDS = [49.4, 58.4].map((z) => [337.8, z - 2.7, 346.2, z + 2.7]);
/** The raised platform in the hub: 1.1 m up, its shelter's walls on the south and east. */
export const PLATFORM = [354.6, 43.5, 360.6, 53.5];
const SHELTER = [[354.6, 43.5, 360.6, 43.7], [360.4, 43.5, 360.6, 50.1]];
/** The line gantry over the truck lane's edge, and the pylon it hangs from, the landmark. */
export const GANTRY = [334.9, 47.55, 335.6, 60.25];
export const PYLON = [296, 46];
/** The truck's way: off the road, through the main gate, west across the front yard and up to the transformers. */
const LANE = [[367.2, 101], [367.2, 73.4], [332.8, 73.4], [332.8, 45]];

export const FLOORS = [
  {
    name: 'Ground floor', ...GROUND,
    rooms: [
      room('Desks room', rect(-44.15, -17.4, -37.11, -2.42), low, { label: at(-39.7, -7.9) }),
      room('Lobby', rect(-37.11, -17.4, -28.35, -2.42), low, { label: at(-33.4, -13.4), stair: STAIR }),
      room('Server hall', rect(-44.15, -2.42, -28.35, 12.4), low, { label: at(-32.4, 2.2) }),
      room('Switch room', rect(-28.35, 4.4, -20.37, 12.4), low, { label: at(-24.4, 9.9) }),
    ],
  },
  {
    name: `Upper floor (+${FLOOR} m)`, ...UPPER,
    rooms: [
      room('Desk floor', rect(-44.15, -17.4, -28.35, -2.8), high, { label: at(-34.6, -11), stair: WELL }),
      room('Key room', rect(-44.15, -2.8, -34.07, 2.4), high, { label: at(-40.6, -0.4) }),
    ],
  },
];

// ---- the sheet ----
const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b' };
const roadX = (z) => (z < 58 ? 306 + (z * 4) / 58 : 310 + ((z - 58) * 22) / 54); // the harbor road

function panel(floor, ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  const list = rooms(floor);
  const [ground, up] = FLOORS.map((f) => f === floor);
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">${floor.name}</text>`;
  if (ground) s += R(CANOPY, 'fill="#f1efe8" stroke="#999" stroke-dasharray="7 5"') + Tx((CANOPY[0] + CANOPY[2]) / 2, 57, 'canopy', 10, 'fill="#777"');
  if (up) s += R(WING, 'fill="#d6d3cb" stroke="#999"') + R(rect(-44.25, 2.5, -28.25, 12.5), 'fill="#d6d3cb" stroke="#999"') + Tx(381, 39.6, 'low roof', 10, 'fill="#777"') + R(VOID, 'fill="#8d939a"') + Tx((VOID[0] + VOID[2]) / 2, (VOID[1] + VOID[3]) / 2, 'closed off', 11, 'fill="#fff"');
  for (const r of list) s += R(r.rect, `fill="${{ 'Key room': '#d9b1a6', Lobby: '#eceae2', 'Server hall': '#eceae2' }[r.name] ?? '#e3d6b4'}"`);
  for (const r of list) for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555"`);
  const [x0, z0, x1, z1] = up ? WELL : STAIR; // it climbs south, 4 m wide
  s += R([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
  for (let q = STAIR[1]; q < STAIR[3]; q += 0.3) s += R([x0, q, x1, q + 0.03], 'fill="#9db9d6"');
  const m = (x0 + x1) / 2, [from, to] = up ? [STAIR[3] - 0.4, STAIR[1] + 0.4] : [STAIR[1] + 0.4, STAIR[3] - 0.4];
  s += L(m, from, m, to, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx(m + 0.9, (STAIR[1] + STAIR[3]) / 2, up ? 'down' : 'up', 10, 'fill="#1f6fb2"');
  for (const r of floor.solid) s += R(r, 'fill="#2b2d31"');
  for (const r of floor.windows) s += R(r, 'fill="#3d8fd1"');
  for (const d of floor.doors) if (d.style !== 'open') s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.2, d.x + d.w / 2, d.z + 0.2] : [d.x - 0.2, d.z - d.w / 2, d.x + 0.2, d.z + d.w / 2], `fill="${DOOR[d.style]}"`);
  for (const r of list) for (const t of r.things) {
    const [a, c, d, e] = t.rect, tallways = e - c > d - a;
    if (Math.max(d - a, e - c) < 1.1 || t.name === 'crate row') continue; // the crates stand under the stair
    s += Tx((a + d) / 2 - (tallways ? 0.15 : 0), (c + e) / 2 + (tallways ? 0 : 0.17), t.name, 7.5, `fill="${t.tall ? '#fff' : '#222'}"`, tallways);
  }
  if (ground) s += Tx(370, 44, 'outside door', 9, 'fill="#c0392b"') + Tx(371.6, 62, 'breach', 9, 'fill="#c0392b"');
  for (const r of list) {
    s += Tx(...r.label, r.name, 13, 'font-weight="700"');
    s += `<text x="${px(r.label[0])}" y="${py(r.label[1]) + 13}" font-size="9.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%</text>`;
  }
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}

function site(ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">The compound: 63 × 57 m, your Port one trimmed to fit</text>` + R(V, 'fill="#cdd6b4"');
  const line = (pts, w, color, extra = '') => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="${color}" stroke-width="${w}" fill="none" ${extra}/>`;
  s += line([V[1], 58, V[3]].map((z) => [roadX(z), z]), 9 * k, '#9a9a96') + line([[310, 58], [V[0], 60.8]], 8 * k, '#9a9a96') + line([[347, 107], [380, 96], [V[2], 104.8]], 7 * k, '#9a9a96');
  const [x0, z0, x1, z1] = YARD;
  s += R([357, z1, 372, 98], 'fill="#9a9a96"') + R(YARD, 'fill="#d9d4c6"');
  for (const [r, c] of [[[x0, FRONT_N, x1, z1], '#e0dccf'], [[HUB_W, z0, HUB_E, FRONT_N], '#e6d3c0'], [[x0, z0, HUB_W, FRONT_N], '#d3d8da']]) s += R(r, `fill="${c}"`);
  s += line(LANE, 3.4 * k, '#8b8a84', 'stroke-opacity="0.35" stroke-linejoin="round"') + line(LANE, 2, '#5a5953', 'stroke-dasharray="9 6" marker-end="url(#arrow)"');
  for (const r of [[x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z0, x1, z0], [x0, z1, x1, z1]]) s += L(...r, 'stroke="#55524c" stroke-width="5"');
  for (const [n, m, w, what] of GAPS) {
    const v = n === 'w' || n === 'e', c = { w: x0, e: x1, n: z0, s: z1 }[n];
    s += v ? L(c, m - w / 2, c, m + w / 2, 'stroke="#e8842c" stroke-width="8"') : L(m - w / 2, c, m + w / 2, c, 'stroke="#e8842c" stroke-width="8"');
    s += Tx(v ? c + (n === 'w' ? -7 : 5) : m + (n === 's' ? 15.5 : 0), v ? m + 0.4 : c + (n === 's' ? 1.6 : -0.9), what, 11, 'fill="#a4551a" font-weight="700"');
  }
  for (const b of BUNDS) s += R(b, 'fill="#c9c4b4" stroke="#777"');
  s += R(PLATFORM, 'fill="#e8a765" stroke="#7a4a1a" stroke-width="1.5"') + SHELTER.map((r) => R(r, 'fill="#2b2d31"')).join('') + Tx(357.5, 48.4, 'platform', 11, 'font-weight="700"') + Tx(357.5, 49.6, '1.1 m up', 9.5);
  s += R(HOUSE, 'fill="#c9d0d2" stroke="#2b2d31" stroke-width="3"') + R(WING, 'fill="#c9d0d2" stroke="#2b2d31" stroke-width="3"') + R(CANOPY, 'fill="#e9e6dc" stroke="#777"') + Tx(381.3, 48.6, 'control house', 14, 'font-weight="700"') + Tx(381.3, 50.4, 'your build, two floors', 10.5) + Tx(369.3, 39, 'switch room', 10);
  for (const d of GROUND.doors.filter((q) => q.style === 'outside')) s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.3, d.x + d.w / 2, d.z + 0.3] : [d.x - 0.3, d.z - d.w / 2, d.x + 0.3, d.z + d.w / 2], 'fill="#c0392b"');
  for (const t of PLANT) {
    const [a, c, d, e] = t.rect, tallways = e - c > d - a;
    s += R(t.rect, `fill="${/shed|shelter|building/.test(t.name) ? '#c9d0d2' : t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#2b2d31"`);
    if (Math.max(d - a, e - c) > 2.7) s += Tx((a + d) / 2 - (tallways ? 0.25 : 0), (c + e) / 2 + (tallways ? 0 : 0.3), t.name, t.rect[2] - t.rect[0] > 8.5 && t.name.length > 20 ? 7.5 : 9, `fill="${t.tall && !/shed|shelter|building/.test(t.name) ? '#fff' : '#222'}"`, tallways);
  }
  for (const w of WALLS) s += R(w.rect, 'fill="#55524c" stroke="#55524c" stroke-width="3"');
  // the wires, pylon to gantry to transformers
  s += R(GANTRY, 'fill="none" stroke="#5d6b78" stroke-width="1.5"');
  for (const z of [49.4, 58.4]) for (const o of [-1.4, 0, 1.4]) s += line([[PYLON[0], PYLON[1] + o * 1.5], [335.2, z + o], [342, z + o]], 1, '#5d6b78', 'stroke-opacity="0.7"');
  s += R([PYLON[0] - 3, PYLON[1] - 3, PYLON[0] + 3, PYLON[1] + 3], 'fill="#a8483d" fill-opacity="0.35" stroke="#a8483d" stroke-width="2"') + Tx(PYLON[0], PYLON[1] - 4, 'pylon, 26 m: the landmark', 10.5, 'fill="#8a342b" font-weight="700"');
  for (const [x, z, t] of [[356, 71.9, 'FRONT YARD'], [357, 56.4, 'HUB'], [341.4, 45.4, 'TRANSFORMER YARD']]) s += Tx(x, z, t, t.length > 12 ? 10 : 14, 'font-weight="700" fill="#4a3a20"');
  s += Tx(319.6, 82, 'harbor road', 11, 'font-weight="700" fill="#fff"') + Tx(299, 60.6, 'shelf road', 11, 'font-weight="700" fill="#fff"') + Tx(380, 96.6, 'road to the rail depot', 11, 'font-weight="700" fill="#fff"') + Tx(340, 27, 'spruce wood', 12, 'fill="#4c5a35"') + Tx(399, 62, 'burned stand', 12, 'fill="#4c5a35"', true) + Tx(338, 95, 'pines', 12, 'fill="#4c5a35"');
  return `<clipPath id="site"><rect x="${ox}" y="${oy - 40}" width="${(V[2] - V[0]) * k}" height="${(V[3] - V[1]) * k + 40}"/></clipPath><g clip-path="url(#site)">${s}</g>`;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/harbor-substation-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const blocks = (k, stair) => [...FLOORS[k].solid, ...FLOORS[k].windows, ...stair, ...FLOORS[k].rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
  const halls = sight(HOUSE, blocks(0, [STAIR])), desks = sight(HOUSE, blocks(1, [VOID]));
  const yard = sight(YARD, [HOUSE, [WING[0], WING[1], HOUSE[0] + 0.1, WING[3]], ...SHELTER, ...[...PLANT, ...WALLS].filter((t) => t.tall).map((t) => t.rect)]);
  const M = 50, K = 17, KS = 13.5, VF = [364, 33, 390.5, 66], VS = [288, 23, 403, 104], top = 128;
  const [wF, hF, wS, hS] = [(VF[2] - VF[0]) * K, (VF[3] - VF[1]) * K, (VS[2] - VS[0]) * KS, (VS[3] - VS[1]) * KS];
  const g = panel(FLOORS[0], M, top, VF, K), u = panel(FLOORS[1], M, top + hF + 50, VF, K);
  const width = 2 * M + wF + 50 + wS , height = top + Math.max(2 * hF + 50, hS) + 40;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Harbor substation, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray you see through or over. Red way in from outside, orange inside door, blue window. Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). No loot shown: that's set for the whole map at the end.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Sightlines on the plan. ${say('Ground floor', halls)}. ${say('Upper floor', desks)}. ${say('Compound', yard)}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f6fb2"/></marker></defs><rect width="100%" height="100%" fill="#fff"/>${legend}${g.svg}${u.svg}${site(M + wF + 50, top, VS, KS)}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('harbor-substation-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(say('ground', halls), halls.long.slice(1), say('upper', desks), desks.long.slice(1), '\n' + say('compound', yard), yard.long.slice(1));
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const f of FLOORS) for (const r of f.rooms) check(r.name || r.kind, r.things);
  check('compound', [...PLANT, ...WALLS, T('platform', ...PLATFORM), T('house', ...HOUSE), T('switch room', ...WING)]);
  const breaks = [g, u].flatMap((p) => p.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
