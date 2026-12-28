// The next port map's rail end (HB-2, m1) and the railway's way in from inland, as data in map
// meters (x east, z south, north up on the sheet), drawn as a sheet for the user's review before
// anything is built. Heights and sightlines are measured, on the map's own ground.
// - The railway's reason: trains come in from inland by the west portal, engines go straight on
//   through the tunnel to the rail depot, wagons are shunted down the branch to the dock.
// - The portal is closed by a steel gate, opened from the rail depot's signal box for a short
//   while. The way out is behind it, in a room off the bore: nobody can wait inside, and nobody
//   leaving can be watched from the tunnel. A wagon stands on the main line between the two mouths.
// - The bend has a row of rail stock beside the track, cover from the shelf on one side of it and
//   from the road on the other.
// - The rail end is a loading platform, no building: wagons on one side, trucks on the other,
//   goods against the truck edge at the north end and the wagon edge at the south, so the way
//   along it bends in the middle.
//
//   node scripts/blackwater-railend-plan.mjs [out.png]   (default node_modules/.cache/blackwater-railend-plan.png)
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pen } from './blackwater-depot-plan.mjs';

const T = (name, x0, z0, x1, z1, tall = false, kind = '') => ({ name, rect: [x0, z0, x1, z1], tall, kind });
/** The main line's center, the rails' height, and the branch down to the buffer stop. */
export const LINE = 150, RAIL = 3, BRANCH = 362, BUFFER = 234.6;
/** The portal: its mouth (facing east), the gate, and how far the bore runs behind it; half its width inside. */
export const PORTAL = { mouth: 356, gate: 353.6, back: 344, half: 4, lid: 8.1 };
/** The gate's door, opened by the lever in the rail depot's signal box: for how long, seconds. A walk there
 * takes most of it and a sprint about half, so a squad that stops to fight on the way has to run the rest. */
export const GATE_ID = 'portal-gate', OPEN_FOR = 90;
/** The room off the bore's north side, behind the gate, and the ground the way out covers. */
export const ROOM = [346.5, 140.5, 352, 146], EXTRACT = [346.5, 140.5, 352, 153.5];
/** The straight cut through the bank from the bend to the portal, at the rails' height. */
export const CUT = [[392, LINE], [PORTAL.mouth, LINE]];
/** The existing tunnel's west mouth. */
export const TUNNEL = 392;
/** The bed beside the bend, cut level for the rail stock. */
export const BED = [364, 169.5, 370, 190];
/** The loading platform, level with a wagon's floor; its ramp and steps; the roof over its middle. */
export const PLATFORM = [364, 204, 369, 234], TOP = 1.3, RAMP = [364.5, 198.5, 368.5, 204], STEPS = [364.5, 234, 368.5, 236.2], ROOF = [363.9, 205.4, 369.6, 221.6];
/** Where a truck backs up to the platform. */
export const BAYS = [212.8, 226];
/** The trucks' yard and its lane down to the basin road. */
export const YARD = [[369, 205, 384, 236], [374, 236, 381, 254.6]];
const goods = (x0, x1) => (z) => T('goods', x0, z, x1, z + 1.7, true, 'goods');
const stock = (name, z0, z1) => T(name, 366, z0, 368.4, z1, true, 'stock');
export const PIECES = [
  T('standing wagon', 361.4, LINE - 1.7, 374.6, LINE + 1.7, true, 'rail'),
  T('log wagon', BRANCH - 1.4, 184.8, BRANCH + 1.4, 197.8, true, 'rail'), T('open wagon', BRANCH - 1.7, 206.2, BRANCH + 1.7, 219.4, true, 'open'), T('wagon', BRANCH - 1.7, 219.8, BRANCH + 1.7, 233, true, 'rail'),
  // north: goods on the truck side, with a gap at the open wagon's doors. South: goods on the wagon side, by the shut wagon
  ...[205.6, 207.6, 209.6, 214.9, 216.9, 218.9].map(goods(366.9, 368.5)), ...[222.8, 224.8, 226.8, 228.8].map(goods(364.2, 367.1)),
  stock('sleepers', 171, 175.2), stock('track panels', 177, 182.8), stock('sleepers', 184.6, 188.8),
  T('truck, open', 369.6, 211.75, 376.7, 213.85, true, 'open'),
];
/** Where there is something to search: [x, z, what]. Containers go in with the map's loot pass. */
export const SEARCH = [[BRANCH, 218.2, 'Open wagon: 2 freight crates'], [365.65, 229.65, 'Platform: 1 freight crate at the end of the south row'], [373.9, 212.8, 'Truck: 1 toolbox or crate']];
const DOORS = [[BRANCH - 1.7, 212.8], [BRANCH + 1.7, 212.8]];

/** The map's ground as built, meters. */
const terrain = JSON.parse(readFileSync(resolve(import.meta.dirname, '../content/maps/blackwater.json'))).terrain;
const ground = (x, z) => { const [i, j] = [Math.floor(x / 2), Math.floor(z / 2)], u = x / 2 - i, v = z / 2 - j, H = terrain.heights; return H[j][i] * (1 - u) * (1 - v) + H[j][i + 1] * u * (1 - v) + H[j + 1][i] * (1 - u) * v + H[j + 1][i + 1] * u * v; };
/** The branch: the bend the map has today, then straight to the buffer. */
const BEND = [[392, 150], [384.24, 151.02], [377, 154.02], [370.79, 158.79], [366.02, 165], [363.02, 172.24], [362, 180], [BRANCH, BUFFER]];
const ROAD = [[310, 58], [332, 112], [340, 172], [344, 226], [352, 252], [370, 258]], BASIN_ROAD = [[346, 258], [434, 258]];

/** The share of eye lines from one area to another that nothing tall stands across. */
export function open(from, to, blocks, step = 1) {
  const pts = ([a, b, c, d]) => { const o = []; for (let x = a + step / 2; x < c; x += step) for (let z = b + step / 2; z < d; z += step) o.push([x, z]); return o; };
  let n = 0, clear = 0;
  for (const p of pts(from)) for (const q of pts(to)) {
    const k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2); let hit = false;
    for (let i = 1; i < k && !hit; i++) { const x = p[0] + ((q[0] - p[0]) * i) / k, z = p[1] + ((q[1] - p[1]) * i) / k; hit = blocks.some(([a, b, c, d]) => x > a && x < c && z > b && z < d); }
    n++; if (!hit) clear++;
  }
  return Math.round((clear / n) * 100);
}

/** The bend's ground with the bed cut level. */
const bedded = (x, z) => (x > BED[0] && x < BED[2] && z > BED[1] && z < BED[3] ? Math.min(RAIL, ground(x, z)) : ground(x, z));
/** The share of eye lines, heights counted, from standing ground to chests along the line x = at beside the rail stock. */
function openOver(from, at, blocks) {
  let n = 0, clear = 0;
  for (let x = from[0] + 1; x < from[2]; x += 2) for (let z = from[1] + 1; z < from[3]; z += 2) for (let q = 171; q <= 188; q++) {
    const eye = bedded(x, z) + 1.6, chest = bedded(at, q) + 1.2, k = Math.ceil(Math.hypot(at - x, q - z) / 0.2); let hit = false;
    for (let i = 1; i < k && !hit; i++) { const f = i / k, X = x + (at - x) * f, Z = z + (q - z) * f, y = eye + (chest - eye) * f; hit = bedded(X, Z) > y || blocks.some(([a, b, c, d]) => X > a && X < c && Z > b && Z < d && y < RAIL + 1.8); }
    n++; if (!hit) clear++;
  }
  return Math.round((clear / n) * 100);
}

function site(ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy), line = (pts, w, color, extra = '') => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linejoin="round" ${extra}/>`;
  const shade = (h) => { const t = Math.max(0, Math.min(1, (h - 2) / 6)); return `rgb(${[214, 210, 190].map((v, i) => Math.round(v + ([158, 180, 126][i] - v) * t)).join()})`; };
  let s = '';
  for (let x = V[0]; x < V[2]; x += 1) for (let z = V[1]; z < V[3]; z += 1) s += `<rect x="${px(x)}" y="${py(z)}" width="${k + 0.6}" height="${k + 0.6}" fill="${shade(ground(x + 0.5, z + 0.5))}"/>`;
  s += line(ROAD, 9 * k, '#8f908d') + line(BASIN_ROAD, 8 * k, '#8f908d') + Tx(337.5, 166, 'harbor road', 12, 'fill="#fff" font-weight="700"', true) + Tx(395, 258.6, 'basin road', 12, 'fill="#fff" font-weight="700"');
  s += R([PORTAL.mouth, LINE - 4, TUNNEL, LINE + 4], 'fill="#d9d2c2" stroke="#a58b5a" stroke-width="2" stroke-dasharray="6 4"') + R(BED, 'fill="#d9d2c2" stroke="#a58b5a" stroke-width="2" stroke-dasharray="6 4"') + YARD.map((r) => R(r, 'fill="#a9a8a3"')).join('');
  // tracks: today's in dark, the new straight in blue
  const track = (pts, c) => line(pts, 3.2 * k, '#6a6560', 'opacity=".55"') + line(pts, 2.4 * k, '#4f4033', 'stroke-dasharray="2.5 5"') + [-0.72, 0.72].map((o) => line(pts.map(([x, z], i) => { const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - ((b[1] - a[1]) / d) * o, z + ((b[0] - a[0]) / d) * o]; }), 2.2, c)).join('');
  s += track(BEND, '#2b2d31') + track([[TUNNEL, LINE], [PORTAL.back, LINE]], '#1f6fd6');
  // the portal and the tunnel's mouth
  s += R([PORTAL.back, LINE - 5.2, PORTAL.mouth, LINE + 5.2], 'fill="#5d646a" fill-opacity=".72" stroke="#2b2d31" stroke-width="2"') + R([PORTAL.mouth - 2, LINE - 14, PORTAL.mouth, LINE - 4], 'fill="#5d646a"') + R([PORTAL.mouth - 2, LINE + 4, PORTAL.mouth, LINE + 11], 'fill="#5d646a"') + R([PORTAL.gate - 0.25, LINE - 4, PORTAL.gate + 0.25, LINE + 4], 'fill="#e08a1e"');
  s += R([ROOM[0] - 0.8, ROOM[1] - 0.8, ROOM[2] + 0.8, ROOM[3]], 'fill="#5d646a" fill-opacity=".72" stroke="#2b2d31" stroke-width="2"') + R(EXTRACT, 'fill="#3f9d5a" fill-opacity=".75"') + Tx(349.3, 144, 'way out', 11.5, 'fill="#fff" font-weight="700"');
  s += R([TUNNEL, LINE - 5.2, V[2], LINE + 5.2], 'fill="#5d646a" fill-opacity=".72" stroke="#2b2d31" stroke-width="2"') + R([TUNNEL, LINE - 14, TUNNEL + 2, LINE - 4], 'fill="#5d646a"') + R([TUNNEL, LINE + 4, TUNNEL + 2, LINE + 14], 'fill="#5d646a"');
  s += R(PLATFORM, 'fill="#d8cdb4" stroke="#2b2d31" stroke-width="2"') + R(RAMP, 'fill="#e6dfcf" stroke="#2b2d31"') + R(STEPS, 'fill="#e6dfcf" stroke="#2b2d31"') + [0.55, 1.1, 1.65].map((d) => L(STEPS[0], STEPS[1] + d, STEPS[2], STEPS[1] + d, 'stroke="#2b2d31"')).join('') + R([BRANCH - 1.35, BUFFER - 0.45, BRANCH + 1.35, BUFFER + 0.45], 'fill="#a8483d" stroke="#2b2d31"');
  for (const t of PIECES) { const [a, b, c, d] = t.rect, up = d - b > c - a; s += R(t.rect, `fill="${{ rail: '#7a4a3c', open: '#fff', goods: '#a5814f', stock: '#6b5138' }[t.kind] ?? '#c3c8cd'}" stroke="${t.kind === 'open' ? '#7a4a3c' : '#2b2d31'}" stroke-width="${t.kind === 'open' ? 3 : 1.3}"`); if (t.kind !== 'goods' && t.kind !== 'stock' && Math.max(d - b, c - a) > 3) s += Tx((a + c) / 2 - (up ? 0.4 : 0), (b + d) / 2 + (up ? 0 : 0.45), t.name, 10.5, `fill="${t.kind === 'open' ? '#222' : '#fff'}" font-weight="700"`, up); }
  s += R(ROOF, 'fill="none" stroke="#3572b0" stroke-width="2.5" stroke-dasharray="9 5"') + DOORS.map(([x, z]) => R([x - 0.25, z - 1.3, x + 0.25, z + 1.3], 'fill="#c0392b"')).join('');
  const tag = (x, z, w, size = 11.5) => Tx(x, z, w, size, 'font-weight="700" fill="#2f3326" stroke="#fff" stroke-width="3" paint-order="stroke"');
  s += tag(350.5, 138.2, 'west portal, gated') + tag(401, 142.4, 'tunnel, as built') + tag(378, 145.2, 'new main line, cut into the bank') + tag(377.5, 164.5, 'the bend, as built') + tag(380.5, 180.2, 'sleepers and track panels, on a widened bed') + tag(376.4, 220.6, 'truck yard') + tag(377.6, 246, 'lane') + tag(356.4, 236.6, 'buffer, as built', 10.5) + tag(376.6, 203.4, 'platform, open roof dashed') + tag(392, 190, 'shelf rises to +8') + tag(389.6, 226, 'grass bank');
  return s + SEARCH.map(([x, z], i) => `<circle cx="${px(x)}" cy="${py(z)}" r="9" fill="#f5c518" stroke="#2b2d31" stroke-width="1.5"/><text x="${px(x)}" y="${py(z) + 4.5}" font-size="12.5" font-weight="700" text-anchor="middle">${i + 1}</text>`).join('');
}

/** A cut through the ground, looking north (x across) at one z. */
function section(ox, oy, k, [x0, x1], z, title, draw) {
  const X = (x) => ox + (x - x0) * k, Y = (y) => oy + (11 - y) * k, pts = [];
  for (let x = x0; x <= x1; x += 0.5) pts.push(`${X(x)},${Y(ground(x, z))}`);
  const r = (a, y0, b, y1, attrs) => `<rect x="${X(a)}" y="${Y(y1)}" width="${(b - a) * k}" height="${(y1 - y0) * k}" ${attrs}/>`, w = (x, y, t, size = 11) => `<text x="${X(x)}" y="${Y(y)}" font-size="${size}" text-anchor="middle" font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke">${t}</text>`;
  return `<text x="${ox}" y="${oy - 12}" font-size="15" font-weight="700">${title}</text>` + `<polygon points="${X(x0)},${Y(0)} ${pts.join(' ')} ${X(x1)},${Y(0)}" fill="#b9b58c" stroke="#6d6a48" stroke-width="1.5"/>` + draw(r, w);
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-railend-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const tall = PIECES.filter((t) => t.tall).map((t) => t.rect);
  const mouths = [[TUNNEL, LINE - 4, TUNNEL + 6, LINE + 4], EXTRACT], walk = [[364, 204, 369, 207], [364, 231, 369, 234]], shelf = [374, 165, 392, 195], road = [342, 165, 350, 195], cross = [[343, 188, 349, 236], [370, 188, 384, 236]];
  const m = [open(...cross, [], 2), open(...cross, tall, 2), open(...walk, tall, 0.5)];
  // the bore's own walls: what the way out hides behind
  const bore = [[PORTAL.back, 139, PORTAL.mouth, ROOM[1]], [PORTAL.back, ROOM[1], ROOM[0], LINE - 4], [ROOM[2], ROOM[1], PORTAL.mouth, LINE - 4], [PORTAL.back, LINE + 4, PORTAL.mouth, LINE + 6]], room = open(mouths[0], ROOM, [...tall, ...bore]), wait = open(...mouths, [...tall, ...bore]);
  const rails = PIECES.filter((t) => t.kind === 'stock').map((t) => t.rect), b = [openOver(shelf, 365.3, []), openOver(shelf, 365.3, rails), openOver(road, 369.1, []), openOver(road, 369.1, rails)];
  const M = 40, K = 8.4, V = [324, 134, 410, 262], top = 100, w = (V[2] - V[0]) * K, h = (V[3] - V[1]) * K, hx = M + w + 40, width = hx + 720, height = top + h + 60;
  const cuts = section(hx, top + 20, 9, [326, 404], LINE, 'Cut along the main line, looking north', (r, t) => r(TUNNEL, 3, 404, 7.48, 'fill="#3a3f43"') + r(TUNNEL, 7.48, 404, 8.1, 'fill="#8d9296"') + r(PORTAL.mouth, 3, TUNNEL, 8.1, 'fill="#eef3f8" fill-opacity=".88" stroke="#1f6fd6" stroke-dasharray="6 4"') + r(PORTAL.back, 3, PORTAL.mouth, 7.48, 'fill="#3a3f43"') + r(PORTAL.back, 7.48, PORTAL.mouth, 8.1, 'fill="#8d9296"') + r(PORTAL.gate - 0.2, 3, PORTAL.gate + 0.2, 7.4, 'fill="#e08a1e"') + r(332.6, 7.9, 342.6, 8.1, 'fill="#55585c"') + r(361.4, 4.05, 374.6, 7.2, 'fill="#7a4a3c"') + r(PORTAL.back, 2.8, 404, 3, 'fill="#4f4033"') + t(337.6, 8.7, 'harbor road') + t(349.5, 8.7, 'way out') + t(356, 9.6, 'gate') + t(368, 5.3, 'wagon') + t(398, 8.7, 'tunnel'))
    + section(hx, top + 180, 9, [334, 412], 212.8, 'Cut across the platform, looking north', (r, t) => r(339, 2, 348, 2.12, 'fill="#55585c"') + r(360.3, 4.05, 363.7, 7.2, 'fill="#fff" stroke="#7a4a3c" stroke-width="3"') + r(364, 3, 369, 4.3, 'fill="#d8cdb4" stroke="#2b2d31"') + r(369.6, 3.9, 376.7, 6, 'fill="#fff" stroke="#7a4a3c" stroke-width="2"') + r(363.9, 7.5, 369.6, 7.7, 'fill="#3572b0"') + r(368.9, 4.3, 369, 7.5, 'fill="#3572b0"') + t(343.5, 3, 'road') + t(362, 8.2, 'wagon') + t(373, 6.6, 'truck') + t(394, 7.6, 'shelf'));
  const notes = [
    ['Why the railway is here', 'Trains come in from inland by the west portal. Engines carry straight on through the tunnel to the depot; wagons are shunted back down the branch to the dock and unloaded.'],
    ['The gate and the way out', `A lever in the rail depot's signal box opens the gate for a short while. The way out (green) is behind the gate, so it stays shut to everyone until then. From the tunnel ${wait}% of it can be seen, and ${room}% of the room at its side. Until the lever is built the gate stays shut.`],
    ['The two tunnel mouths', `They face each other over ${TUNNEL - PORTAL.mouth} m. The standing wagon stands across the line, with a way past on both sides.`],
    ['The bend', `Sleepers and track panels in a row. Walk their west side and the shelf sees ${b[1]}% of you, not ${b[0]}%; walk their east side and the road sees ${b[3]}%, not ${b[2]}%. Neither side hides you from both.`],
    ['The crossing', `Eye lines from the harbor road to the bank: ${m[0]}% open today, ${m[1]}% with the wagons. Ways through: the open wagon, the gap at the platform's ramp, round the buffer.`],
    ['The platform', `Level with the wagon floors. Goods stand on the truck side at the north end and the wagon side at the south, so the way along it bends: ${m[2]}% of the eye lines from end to end are open.`],
    ['To search (yellow)', SEARCH.map(([, , t], i) => `${i + 1}. ${t}`)],
    ['Ground work', 'A cut through the bank for the new line, a level bed beside the bend, a little earth over the south side of the portal, and the empty concrete pad comes out.'],
  ];
  const wrap = (t, n) => t.split(' ').reduce((a, q) => ((a.at(-1) + ' ' + q).length > n ? a.push(q) : (a[a.length - 1] += (a.at(-1) ? ' ' : '') + q), a), ['']);
  let ny = top + 345;
  const text = notes.map(([a, b]) => { const rows = Array.isArray(b) ? b : wrap(b, 98), s = `<text x="${hx}" y="${ny}" font-size="14" font-weight="700">${a}</text>` + rows.map((r, i) => `<text x="${hx}" y="${ny + 18 * (i + 1)}" font-size="13.5" fill="#444">${r}</text>`).join(''); ny += 18 * rows.length + 30; return s; }).join('');
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><clipPath id="site"><rect x="${M}" y="${top}" width="${w}" height="${h}"/></clipPath></defs><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="34" font-size="20" font-weight="700">Blackwater rail end and the line in from inland, plan for review. North up, true to scale.</text><text x="${M}" y="57" font-size="13" fill="#444">Blue rails are new, dark rails are built. Brown blocks a standing eye, white with a brown edge is open to walk into. Orange is the gate, red the wagon's doors, yellow something to search. Greener ground is higher.</text>
<g clip-path="url(#site)">${site(M, top, V, K)}</g>${cuts}${text}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-railend-plan');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(`${out}\ncrossing ${m[0]}% open, ${m[1]}% with the wagons; way out seen ${wait}%, its room ${room}%; platform end to end ${m[2]}%; bend ${b}`);
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  PIECES.forEach((a, i) => PIECES.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap: ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const t of PIECES) if (t.kind === 'rail' || t.kind === 'open') if (hit(t.rect, PLATFORM)) console.log(`in the platform: ${t.name}`);
}
