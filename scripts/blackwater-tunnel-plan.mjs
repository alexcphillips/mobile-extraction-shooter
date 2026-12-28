// The next port map's rail tunnel (HB-2, m5): the covered way under the shelf between the rail depot
// and the dock, as data in map meters (x east, z south, north up on the sheet), drawn as a sheet for
// the user's review before anything is built.
// - It is a route, not a prize: the run from the signal box's lever to the portal goes through it.
// - A third way in: the service room becomes the tunnel's pump and relay room, and a stair climbs
//   from it to a ventilation house on the shelf.
// - Each half has a stack against either wall and a trolley on the rails between them, so the way
//   through weaves and no mouth sees down its whole half.
//
//   node scripts/blackwater-tunnel-plan.mjs [out.png]   (default node_modules/.cache/blackwater-tunnel-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen } from './blackwater-depot-plan.mjs';
import { sees } from './blackwater-lock-plan.mjs';

const T = (name, x0, z0, x1, z1, h = 1) => ({ name, rect: [x0, z0, x1, z1], h, tall: h > 1.6 });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });

/** The bore between its portals, half its width, its walls; the floor's height and the shelf's. */
export const BORE = [392, 146, 456, 154], WALL = 1.2, LOW = 3, SHELF = 8;
/** The pump and relay room's inside, its way in from the bore, and the stair up out of its far end. */
export const ROOM = [432, 155.2, 440, 160], WAY_IN = [432.8, 435.8];
export const STAIR = { rect: [441.2, 156.9, 449.4, 159.3], foot: LOW, head: SHELF };
/** The ventilation house over the stair's head, and the well in its floor. */
export const HOUSE = [444.4, 156.6, 453.6, 162.8], WELL = [445, 156.9, 449.4, 159.3];
/** Recesses in the bore's walls to step into: [side, middle]. */
export const REFUGE = { w: 1.8, deep: 0.8, at: [['n', 396], ['s', 405], ['n', 411.5], ['s', 418], ['n', 429], ['n', 444.4], ['s', 445]] };
export const PIECES = [
  T('wagon, as now', 417, 148.3, 431, 151.7, 3.9),
  T('crossing timbers', 398.4, 146.15, 402.8, 148.2, 2.05), T('loaded trolley', 404.6, 148.8, 407.6, 151.2, 1.9), T('crossing timbers', 409.4, 151.8, 413.8, 153.85, 2.05),
  T('crossing timbers', 436.6, 146.15, 441, 148.2, 2.05), T('loaded trolley', 442.8, 148.8, 445.8, 151.2, 1.9), T('crossing timbers', 447.6, 151.8, 452, 153.85, 2.05),
];
export const FLOORS = {
  low: { name: 'Pump and relay room, level with the tunnel', doors: [D((WAY_IN[0] + WAY_IN[1]) / 2, ROOM[1], WAY_IN[1] - WAY_IN[0], 'x', 'open'), D(ROOM[2], 158.1, 2.4, 'z', 'open')], rooms: [
    { name: 'Pump and relay room', label: [435.4, 157.5], rect: ROOM, kind: 'room', things: [T('relay racks', 436.6, 155.4, 439.6, 156.1, 2), T('pump', 432.4, 158.9, 434.8, 159.8, 1.9), T('desk', 436, 159, 437.9, 159.9)] }] },
  up: { name: `Ventilation house, ${SHELF - LOW} m up on the shelf`, doors: [D(HOUSE[0], 161.2, 1.4, 'z', 'outside'), D(452.4, HOUSE[3], 1.4, 'x', 'outside')], rooms: [
    { name: 'Fan room', label: [451.6, 160.6], rect: HOUSE, kind: 'room', stair: WELL, things: [T('fan', 446.8, 161.5, 450.4, 162.6, 2.2)] }] },
};

const halo = 'font-weight="700" stroke="#fff" stroke-width="2.5" paint-order="stroke"', DOOR = { open: '#f4f2ec', outside: '#c0392b' };
const ROCK = 'fill="#b8a98c"', CON = 'fill="#8f8c83" stroke="#2b2d31"';
const thing = ({ R, Tx }, t, k) => { const [a, c, d, e] = t.rect, fits = (d - a) * k > t.name.length * 4.9; return R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#2b2d31"`) + Tx((a + d) / 2, fits ? (c + e) / 2 + 3 / k : e + 11 / k, t.name, 9, fits ? `fill="${t.tall ? '#fff' : '#222'}"` : halo); };
/** A stair from above: its treads, and an arrow up it. */
const flight = ({ R, L, Tx }, [a, c, d, e], from = a) => { let s = R([from, c, d, e], 'fill="#fff" stroke="#2b2d31" stroke-width="2"'); for (let x = from + 0.3; x < d; x += 0.35) s += L(x, c, x, e, 'stroke="#9db9d6"'); return s + L(from + 0.5, (c + e) / 2, d - 0.4, (c + e) / 2, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx((from + d) / 2, c + 0.8, 'up to the shelf', 9.5, `fill="#1f6fb2" ${halo}`); };

function bore(ox, oy, V, k) {
  const p = pen(V, k, ox, oy), { R, Tx, L, px, py } = p, [x0, z0, x1, z1] = BORE;
  let s = R(V, ROCK) + R([V[0], z0, x0, z1], 'fill="#dcd6c6"') + R([x1, z0, V[2], z1], 'fill="#dcd6c6"') + R([x0, z0 - WALL, x1, z1 + WALL], CON) + R(BORE, 'fill="#efece3"');
  for (const [side, x] of REFUGE.at) s += R(side === 'n' ? [x - REFUGE.w / 2, z0 - REFUGE.deep, x + REFUGE.w / 2, z0] : [x - REFUGE.w / 2, z1, x + REFUGE.w / 2, z1 + REFUGE.deep], 'fill="#efece3"');
  s += R([ROOM[0] - WALL, ROOM[1], ROOM[2] + WALL, ROOM[3] + WALL], CON) + R(ROOM, 'fill="#e3d6b4"') + R([WAY_IN[0], z1, WAY_IN[1], ROOM[1]], 'fill="#e3d6b4"') + R([STAIR.rect[0] - 1.2, STAIR.rect[1] - 0.4, STAIR.rect[2] + 0.3, STAIR.rect[3] + 0.4], CON) + R([ROOM[2], STAIR.rect[1], STAIR.rect[0], STAIR.rect[3]], 'fill="#e3d6b4"') + flight(p, STAIR.rect);
  s += R(HOUSE, 'fill="none" stroke="#c0392b" stroke-width="2.5" stroke-dasharray="7 4"') + Tx(451.6, 164.2, 'ventilation house, above', 10.5, `fill="#c0392b" ${halo}`);
  for (const q of [149.28, 150.72]) s += L(V[0], q, V[2], q, 'stroke="#5a5552" stroke-width="2.5"');
  for (const t of [...PIECES, ...FLOORS.low.rooms[0].things]) s += thing(p, t, k);
  const go = [[380, 152.6], [403.5, 152.6], [405, 147.4], [408.6, 147.4], [415, 152.8], [431.8, 152.8], [434.6, 152.6], [441.8, 152.4], [446.7, 152.4], [447, 147.4], [453, 147.4], [470, 149]];
  s += `<polyline points="${go.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" stroke="#1f6fb2" stroke-width="2.5" stroke-dasharray="6 4"/>`;
  for (const [x, z, w] of [[383, 144.4, 'to the dock and the portal'], [465, 144.4, 'to the rail depot'], [412, 157.6, 'the shelf over it, 5 m up'], [436, 162.8, 'pump and relay room']]) s += Tx(x, z, w, 11.5, `fill="#3a3f2c" ${halo}`);
  return s;
}
function floorPanel(f, ox, oy, k) {
  const r = rooms(f)[0], V = [r.rect[0] - 1, r.rect[1] - 1, r.rect[2] + 1, r.rect[3] + 1], p = pen(V, k, ox, oy), { R, Tx, px, py } = p;
  let s = `<text x="${ox}" y="${oy - 4}" font-size="16" font-weight="700">${f.name}</text>` + R(r.rect, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="4"');
  if (f === FLOORS.up) s += flight(p, WELL);
  for (const q of f.doors) s += R(q.axis === 'x' ? [q.x - q.w / 2, q.z - 0.15, q.x + q.w / 2, q.z + 0.15] : [q.x - 0.15, q.z - q.w / 2, q.x + 0.15, q.z + q.w / 2], `fill="${DOOR[q.style]}"`);
  for (const t of r.things) s += thing(p, t, k);
  return { svg: s + Tx(...r.label, r.name, 13, 'font-weight="700"') + `<text x="${px(r.label[0])}" y="${py(r.label[1]) + 13}" font-size="10" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#444"'}>${r.m.narrowest} m, ${r.m.area} m², ${r.m.walkable}% walkable</text>`, breaks: r.breaks.map((b) => `${r.name}: ${b}`) };
}
/** A cut along the stair, west to east. */
function section(ox, oy, k) {
  const X = (x) => ox + (x - 429) * k, Y = (y) => oy + (12.6 - y) * k, B = (x0, y0, x1, y1, a) => `<rect x="${X(x0)}" y="${Y(y1)}" width="${(x1 - x0) * k}" height="${(y1 - y0) * k}" ${a}/>`, W = (x, y, t, a = '') => `<text x="${X(x)}" y="${Y(y)}" font-size="11" text-anchor="middle" ${a}>${t}</text>`;
  const [a, , d] = STAIR.rect, hole = 'fill="#f4ecd6"';
  return `<text x="${ox}" y="${oy - 4}" font-size="16" font-weight="700">Cut along the stair, west to east</text>` + B(429, 2, 458, SHELF, ROCK) + B(ROOM[0] - WALL, LOW - 0.2, ROOM[2], 8.08, CON) + B(ROOM[0], LOW, ROOM[2], 7.48, hole)
    + `<path d="M${X(ROOM[2])} ${Y(LOW)}L${X(a)} ${Y(LOW)}L${X(d)} ${Y(SHELF)}L${X(WELL[0])} ${Y(SHELF)}L${X(WELL[0])} ${Y(7.48)}L${X(ROOM[2])} ${Y(7.48)}Z" ${hole} stroke="#2b2d31" stroke-width="2"/>`
    + B(HOUSE[0], SHELF, HOUSE[2], 11.2, `${hole} stroke="#2b2d31" stroke-width="3"`) + B(HOUSE[0] - 0.3, 11.2, HOUSE[2] + 0.3, 11.5, 'fill="#5f686d"') + W(436, 5, 'pump and relay room') + W(451.8, 9.8, 'fan room') + W(434.5, 8.6, 'the shelf') + W(446.6, 5, 'stair', 'fill="#1f6fb2" font-weight="700"');
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-tunnel-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const [x0, z0, x1, z1] = BORE, H = 9;
  const shell = [[x0, 138, x1, z0, H], [x0, z1, WAY_IN[0], 162, H], [WAY_IN[1], z1, x1, ROOM[1], H], [ROOM[2], ROOM[1], x1, 162, H], [ROOM[0], ROOM[3], ROOM[2], 162, H]];
  const was = [[x0, 138, x1, z0, H], [x0, z1, 432, 162, H], [440, z1, x1, 162, H], [...PIECES[0].rect, 3.9]], now = [...shell, ...PIECES.map((t) => [...t.rect, t.h]), ...FLOORS.low.rooms[0].things.map((t) => [...t.rect, t.h])];
  const west = [[394, 146.4, 416, 153.6]], east = [[432, 146.4, 454, 153.6]], wm = [[378, 147, 391, 153]], em = [[457, 147, 470, 153]];
  const rows = [['West mouth into the west half', wm, west], ['East mouth into the east half', em, east], ['The wagon into the west half', [[414, 146.4, 416.5, 148], [414, 152, 416.5, 153.6]], west], ['The wagon into the east half', [[431.5, 146.4, 434, 148], [431.5, 152, 434, 153.6]], east], ['Mouth to mouth', wm, em], ['Relay room into the bore', [ROOM], [...west, ...east]]].map(([n, a, b]) => [n, sees(a, b, was), sees(a, b, now)]);
  const V = [376, 142, 472, 165.5], KT = 13.5, M = 40, top = 112, y2 = top + (V[3] - V[1]) * KT + 46, KP = 34;
  const p = [floorPanel(FLOORS.low, M, y2, KP), floorPanel(FLOORS.up, M + 10 * KP + 30, y2, KP)], sx = M + 10 * KP + 30 + 11.6 * KP + 30, y3 = y2 + 8.2 * KP + 50;
  const width = M * 2 + (V[2] - V[0]) * KT, height = y3 + 11 * 17 + 20;
  const table = [['A standing player sees', 'now', 'planned'], ...rows.map(([n, a, b]) => [n, `${a}%`, `${b}%`])].map((r, i) => r.map((t, j) => `<text x="${sx + [0, 230, 300][j]}" y="${y2 + 22 + i * 26}" font-size="14" ${i ? '' : 'font-weight="700"'}>${t}</text>`).join('')).join('');
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f6fb2"/></marker><clipPath id="bore"><rect x="${M}" y="${top}" width="${(V[2] - V[0]) * KT}" height="${(V[3] - V[1]) * KT}"/></clipPath></defs><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="34" font-size="20" font-weight="700">Blackwater rail tunnel, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray you see over. Dashed blue: one way through. Notches in the walls are refuges, ${REFUGE.deep} m deep, to step into. Red is a door outside, or what stands on the shelf above.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Along the walls, over head height: a cable run, lamps that are out, distance markers. No room may be under ${RULE.narrowest} m or ${RULE.area} m², or less than ${RULE.walkable}% walkable. Loot comes last, for the whole map.</text>
<g clip-path="url(#bore)">${bore(M, top, V, KT)}</g>${p.map((q) => q.svg).join('')}${table}${section(M, y3, 17)}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-tunnel-plan');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out); console.table(rows);
  const [a, , d] = STAIR.rect; console.log(`stair ${(d - a).toFixed(1)} m long, ${(100 * (SHELF - LOW) / (d - a)).toFixed(0)}% steep`);
  const hit = (q, r) => q[0] < r[2] - 0.01 && r[0] < q[2] - 0.01 && q[1] < r[3] - 0.01 && r[1] < q[3] - 0.01;
  for (const list of [PIECES, ...Object.values(FLOORS).map((f) => f.rooms[0].things)]) list.forEach((q, i) => list.slice(i + 1).forEach((r) => hit(q.rect, r.rect) && console.log(`overlap: ${q.name} / ${r.name}`)));
  const breaks = p.flatMap((q) => q.breaks); console.log(breaks.length ? `rule breaks: ${breaks.join('; ')}` : 'no rule breaks');
}
