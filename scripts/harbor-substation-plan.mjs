// The next port map's substation (HB-2, M2): the control house and the high-voltage yard before it, in
// map meters (x east, z south, north up on the sheet), drawn as a sheet for
// the user's review before anything is built. Rooms are held to the room rule as Customs' are
// (harbor-customs-plan.mjs); the sightlines in the house and the yard are measured here.
// - The house inside is the user's own build (port-substation.json), read from that file and only
//   turned and placed: its walls, openings, stair and furniture. Change it there or in the editor,
//   never here. Left out (the user's call): the switch room's trapdoor, with its ladder and rail, so
//   its floor is whole; the basement and tunnel it led to go with it.
// - It fronts the yard, so the desk floor's window looks out over the transformers.
// - The order in the yard is the current's: the line comes in over the road from the pylon, and each
//   of three circuits runs west to east, isolators, breaker, busbar, transformer.
//
//   node scripts/harbor-substation-plan.mjs [out.png]   (default node_modules/.cache/harbor-substation-plan.png)
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen, sight } from './harbor-depot-plan.mjs';
import { lib, loadPrefabs } from './mapkit/sim.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });

/** Where the user's house stands: its own frame turned a quarter, so its front (+x there) faces south. */
export const PLACE = { x: 350.5, z: 83.25, yaw: -90 };
const at = (x, z) => [PLACE.x - z, PLACE.z + x];
const rect = (x0, z0, x1, z1) => [...at(x0, z1), ...at(x1, z0)];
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
    const axis = Math.abs(ux) > 0.5 ? 'z' : 'x'; // the quarter turn swaps them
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
for (const d of GROUND.doors) if ((d.z > 54 && d.x > 354) || (d.z > 55.5 && d.axis === 'z')) d.style = 'outside';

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

/** The yard: three circuits, one spacing, each piece at the same x on every one. */
export const YARD = [336, 67, 371, 91];
export const CIRCUITS = [71, 79, 87];
const COLUMNS = [ // [piece, x, long, deep, height, tall]
  ['line gantry', 339, 0.8, 5, 9, false], ['isolators', 343, 1.2, 4.4, 2.8, false], ['breaker', 347.6, 2, 4.2, 2.6, true], ['busbar gantry', 352.4, 0.8, 5, 7, false], ['transformer', 361, 6.6, 3.6, 4.7, true],
];
export const PLANT = CIRCUITS.flatMap((z) => COLUMNS.map(([name, x, w, d, high, tall]) => ({ ...T(name, x - w / 2, z - d / 2, x + w / 2, z + d / 2, tall), high })));
/** Blast walls between the transformers, the outer two standing in the fence's own line. */
export const BLAST = [CIRCUITS[0] - 4, ...CIRCUITS.map((z) => z + 4)].map((z) => ({ ...T('blast wall', 356.4, z - 0.2, 366, z + 0.2, true), high: 5 }));
/** A control kiosk for each circuit, at the head of its breaker's lane, in one line. */
export const KIOSKS = CIRCUITS.slice(0, 2).map((z) => ({ ...T('kiosk', 344.4, z + 2.9, 346.8, z + 5.1, true), high: 2.6 }));
/** Ways through the fence: [side, middle, width, what]. The west and south sides are concrete, the rest palisade. */
export const GAPS = [['w', 71, 5, 'gate'], ['s', 346.5, 3, 'a fallen panel'], ['e', 83, 3, 'a cut fence'], ['n', 351.5, 5, 'gate onto the court']];
/** The line's pylon over the road, the landmark. */
export const PYLON = [296, 79];
export const FLOORS = [
  {
    name: 'Ground floor', ...GROUND,
    rooms: [
      room('Desks room', rect(-44.15, -17.4, -37.11, -2.42), low, { label: [363.6, 44.2] }),
      room('Lobby', rect(-37.11, -17.4, -28.35, -2.42), low, { label: [363.6, 49.4], stair: STAIR }),
      room('Server hall', rect(-44.15, -2.42, -28.35, 12.4), low, { label: [344.6, 51.6] }),
      room('Switch room', rect(-28.35, 4.4, -20.37, 12.4), low, { label: [342.6, 57.6] }),
    ],
  },
  {
    name: `Upper floor (+${FLOOR} m)`, ...UPPER,
    rooms: [
      room('Desk floor', rect(-44.15, -17.4, -28.35, -2.8), high, { label: [357.8, 48.4], stair: WELL }),
      room('Key room', rect(-44.15, -2.8, -34.07, 2.4), high, { label: [350.9, 41.6] }),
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
  if (ground) s += R(CANOPY, 'fill="#f1efe8" stroke="#999" stroke-dasharray="7 5"') + Tx(359, 57, 'canopy', 10, 'fill="#777"');
  if (up) s += R(WING, 'fill="#d6d3cb" stroke="#999"') + R([HOUSE[0], HOUSE[1], 348, HOUSE[3]], 'fill="#d6d3cb" stroke="#999"') + Tx(343, 47.4, 'low roof', 10, 'fill="#777"') + R(VOID, 'fill="#8d939a"') + Tx(350.8, 52.3, 'closed off', 11, 'fill="#fff"');
  for (const r of list) s += R(r.rect, `fill="${{ 'Key room': '#d9b1a6', Lobby: '#eceae2', 'Server hall': '#eceae2' }[r.name] ?? '#e3d6b4'}"`);
  for (const r of list) for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555"`);
  const [x0, z0, x1, z1] = up ? WELL : STAIR; // it climbs east, 4 m wide
  s += R([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
  for (let q = STAIR[0]; q < STAIR[2]; q += 0.3) s += R([q, z0, q + 0.03, z1], 'fill="#9db9d6"');
  const m = (z0 + z1) / 2, [from, to] = up ? [STAIR[2] - 0.4, STAIR[0] + 0.4] : [STAIR[0] + 0.4, STAIR[2] - 0.4];
  s += L(from, m, to, m, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx((STAIR[0] + STAIR[2]) / 2, m - 0.5, up ? 'down' : 'up', 10, 'fill="#1f6fb2"');
  for (const r of floor.solid) s += R(r, 'fill="#2b2d31"');
  for (const r of floor.windows) s += R(r, 'fill="#3d8fd1"');
  for (const d of floor.doors) if (d.style !== 'open') s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.2, d.x + d.w / 2, d.z + 0.2] : [d.x - 0.2, d.z - d.w / 2, d.x + 0.2, d.z + d.w / 2], `fill="${DOOR[d.style]}"`);
  for (const r of list) for (const t of r.things) {
    const [a, c, d, e] = t.rect, tallways = e - c > d - a;
    if (Math.max(d - a, e - c) < 1.1 || t.name === 'crate row') continue; // the crates stand under the stair
    s += Tx((a + d) / 2 - (tallways ? 0.15 : 0), (c + e) / 2 + (tallways ? 0 : 0.17), t.name, 7.5, `fill="${t.tall ? '#fff' : '#222'}"`, tallways);
  }
  if (ground) s += Tx(348.6, 60.4, 'outside door', 9, 'fill="#c0392b"') + Tx(365.1, 56, 'breached wall', 9, 'fill="#c0392b"');
  for (const r of list) {
    s += Tx(...r.label, r.name, 13, 'font-weight="700"');
    s += `<text x="${px(r.label[0])}" y="${py(r.label[1]) + 13}" font-size="9.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%</text>`;
  }
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}

function site(ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">The site: level ground beside the harbor road</text>` + R(V, 'fill="#cdd6b4"');
  const line = (pts, w, color, extra = '') => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="${color}" stroke-width="${w}" fill="none" ${extra}/>`;
  s += line([V[1], 58, 112].map((z) => [roadX(z), z]), 9 * k, '#9a9a96') + line([[310, 58], [V[0], 63]], 8 * k, '#9a9a96');
  s += R([322, 44, 337.9, 66.9], 'fill="#dedcd2"') + R([337.9, 55, 371, 66.9], 'fill="#dedcd2"') + line([[309, 54], [324, 54]], 5 * k, '#9a9a96') + Tx(330, 61.6, 'forecourt', 10, 'fill="#555"') + Tx(357, 62.6, 'court', 10, 'fill="#555"');
  s += R(YARD, 'fill="#d9d4c6"');
  const [x0, z0, x1, z1] = YARD;
  const side = { w: [x0, z0, x0, z1], e: [x1, z0, x1, z1], n: [x0, z0, x1, z0], s: [x0, z1, x1, z1] };
  for (const [n, r] of Object.entries(side)) s += L(...r, `stroke="${n === 'w' || n === 's' ? '#55524c' : '#7d8a90'}" stroke-width="${n === 'w' || n === 's' ? 5 : 2.5}" ${n === 'w' || n === 's' ? '' : 'stroke-dasharray="6 3"'}`);
  for (const [n, m, w, what] of GAPS) {
    const v = n === 'w' || n === 'e', c = { w: x0, e: x1, n: z0, s: z1 }[n];
    s += (v ? L(c, m - w / 2, c, m + w / 2, 'stroke="#e8842c" stroke-width="7"') : L(m - w / 2, c, m + w / 2, c, 'stroke="#e8842c" stroke-width="7"')) + Tx(v ? c + (n === 'w' ? -4 : 5) : m, v ? m + 0.4 : c + (n === 's' ? 2.4 : -0.9), what, 9.5, 'fill="#a4551a"');
  }
  // the wires, pylon to gantry to transformer
  for (const z of CIRCUITS) for (const o of [-1.4, 0, 1.4]) s += line([[PYLON[0], PYLON[1] + o * 2], [339, z + o], [358, z + o]], 1, '#5d6b78', 'stroke-opacity="0.7"');
  s += R(HOUSE, 'fill="#c9d0d2" stroke="#2b2d31" stroke-width="3"') + R(CANOPY, 'fill="#e9e6dc" stroke="#777"') + Tx(353, 46.6, 'control house', 14, 'font-weight="700"') + Tx(353, 49, 'your build, turned to face the yard', 10.5) + R(WING, 'fill="#c9d0d2" stroke="#2b2d31" stroke-width="3"') + Tx(342.1, 59.4, 'switch room', 10);
  for (const d of GROUND.doors.filter((q) => q.style === 'outside')) s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.4, d.x + d.w / 2, d.z + 0.4] : [d.x - 0.4, d.z - d.w / 2, d.x + 0.4, d.z + d.w / 2], 'fill="#c0392b"');
  for (const t of [...PLANT, ...BLAST, ...KIOSKS]) {
    s += R(t.rect, `fill="${t.name === 'blast wall' ? '#55524c' : t.tall ? '#7f858c' : '#c3c8cd'}" ${t.tall ? '' : 'fill-opacity="0.8"'} stroke="#2b2d31"`);
    if (t.name !== 'blast wall') s += Tx((t.rect[0] + t.rect[2]) / 2, (t.rect[1] + t.rect[3]) / 2 + 0.4, t.name, 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, t.rect[3] - t.rect[1] > t.rect[2] - t.rect[0]);
  }
  s += R([PYLON[0] - 3, PYLON[1] - 3, PYLON[0] + 3, PYLON[1] + 3], 'fill="#a8483d" fill-opacity="0.35" stroke="#a8483d" stroke-width="2"') + Tx(PYLON[0], PYLON[1] + 6, 'pylon, 26 m: the landmark', 10.5, 'fill="#8a342b" font-weight="700"');
  s += Tx(roadX(98) - 9, 99, 'harbor road', 10.5, 'font-weight="700" fill="#1f6fb2"') + Tx(297, 58, 'shelf road', 10.5, 'font-weight="700" fill="#1f6fb2"') + Tx(350, 38, 'spruce wood', 11, 'fill="#4c5a35"') + Tx(377, 62, 'burned stand', 11, 'fill="#4c5a35"', true) + Tx(338, 106, 'pine shelf', 11, 'fill="#4c5a35"');
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/harbor-substation-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const blocks = (k, stair) => [...FLOORS[k].solid, ...FLOORS[k].windows, ...stair, ...FLOORS[k].rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
  const halls = sight(HOUSE, blocks(0, [STAIR])), desks = sight(HOUSE, blocks(1, [VOID]));
  const yard = sight(YARD, [...PLANT, ...BLAST, ...KIOSKS].filter((t) => t.tall).map((t) => t.rect));
  const M = 50, K = 17, KS = 8.4, VF = [337, 38, 370, 64], VS = [288, 34, 380, 108], top = 128;
  const [wF, hF, wS, hS] = [(VF[2] - VF[0]) * K, (VF[3] - VF[1]) * K, (VS[2] - VS[0]) * KS, (VS[3] - VS[1]) * KS];
  const g = panel(FLOORS[0], M, top, VF, K), u = panel(FLOORS[1], M, top + hF + 50, VF, K);
  const width = 2 * M + wF + 50 + wS , height = top + Math.max(2 * hF + 50, hS) + 40;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Harbor substation, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray you see through or over. Red way in from outside, orange inside door, blue window. Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). No loot shown: that's set for the whole map at the end.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Sightlines on the plan. ${say('Ground floor', halls)}. ${say('Upper floor', desks)}. ${say('Yard', yard)}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f6fb2"/></marker></defs><rect width="100%" height="100%" fill="#fff"/>${legend}${g.svg}${u.svg}${site(M + wF + 50, top, VS, KS)}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('harbor-substation-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(say('ground', halls), halls.long.slice(1), say('upper', desks), desks.long.slice(1), '\n' + say('yard', yard), yard.long.slice(1));
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const f of FLOORS) for (const r of f.rooms) check(r.name || r.kind, r.things);
  check('yard', [...PLANT, ...BLAST, ...KIOSKS]);
  const breaks = [g, u].flatMap((p) => p.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
