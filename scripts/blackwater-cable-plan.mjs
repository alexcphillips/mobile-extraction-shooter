// The next port map's cable landing station (HB-2, m2): where the sea cable comes ashore, a small
// place built into the hillside over the gully's cove, as data in map meters (x east, z south, north
// up on the sheet), drawn as a sheet for the user's review before anything is built.
// - The order is the cable's: up out of the cove, through the wall into the vault, up to the racks
//   in the transmission room, watched from the control room, with the power room beside it.
// - Two levels because the hill falls that way: the front is at the top of the bank, the vault
//   opens at the bottom of it, onto the cove. So the way in from the gully is unlike the one from the woods.
// - What it gives the map is a way out in the west: the control room lets go the gate on the jetty,
//   and the way out is past the gate, so nobody can sit in it beforehand.
//
//   node scripts/blackwater-cable-plan.mjs [out.png]   (default node_modules/.cache/blackwater-cable-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen, sight } from './blackwater-depot-plan.mjs';
import PLAN from './blackwater-plans/c.mjs';

const T = (name, x0, z0, x1, z1, tall = false) => ({ name, rect: [x0, z0, x1, z1], tall });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });

/** The upper floor's outline and height; the vault under its west half, and the terrace it opens onto. */
export const HOUSE = [26, 298, 46, 310], VAULT = [26, 298, 36, 310];
export const TOP = 4, LOW = 1;
/** The stair between them, in its own walled bay: head to the control room, foot to the vault. */
export const STAIR = [36, 304, 38.4, 310];

export const FLOORS = {
  upper: {
    name: 'Upper floor, level with the hill at the front',
    doors: [
      D(42.6, 298, 1.6, 'x', 'outside'), D(26, 304.6, 1.4, 'z', 'outside'), D(46, 307.4, 1.4, 'z', 'outside'), // front door, equipment door, power room's own
      D(36, 302.6, 1.6, 'z', 'open'), D(37.2, 304, 2, 'x', 'open'), D(41, 304, 1.2, 'x'), // transmission room, stair head, power room
    ],
    rooms: [
      { name: 'Transmission room', label: [31, 309.2], rect: [26, 298, 36, 310], kind: 'room', things: [
        T('racks', 28, 299.6, 28.9, 303.2, true), T('racks', 28, 305.6, 28.9, 308.4, true), T('racks', 30.6, 299.6, 31.5, 301, true), T('racks', 30.6, 302.4, 31.5, 308.4, true), T('racks', 33.2, 299.6, 34.1, 304.8, true), T('racks', 33.2, 306.3, 34.1, 308.4, true)] },
      { name: 'Control room', label: [41.4, 302.4], rect: [36, 298, 46, 304], kind: 'room', windows: [[36, 298.8, 36, 301.4], [37.4, 298, 40.6, 298]], things: [
        T('console', 37.4, 298.9, 38.3, 301.3), T('chair', 38.6, 299.8, 39.1, 300.3), T('gate release', 38, 301.5, 38.3, 301.8), T('status board', 45.6, 299.6, 45.9, 302.8, true), T('desk', 43.6, 300.9, 44.5, 302.8)] },
      { name: 'Power room', label: [42.2, 305.2], rect: [38.4, 304, 46, 310], kind: 'room', things: [
        T('batteries', 39.4, 308.9, 43.4, 309.8, true), T('batteries', 39.4, 306.4, 43.4, 307.3, true), T('switchgear', 43.3, 304.1, 45.8, 305, true)] },
    ],
  },
  lower: {
    name: `Cable vault, ${TOP - LOW} m below, level with the cove`,
    doors: [D(30, 310, 3, 'x', 'outside'), D(36, 308.9, 1.8, 'z', 'open')],
    rooms: [
      { name: 'Cable vault', label: [34.3, 305.2], rect: VAULT, kind: 'room', things: [
        T('cable frame', 28.4, 299.4, 29.2, 306.4, true), T('cable frame', 31.8, 300.8, 32.6, 307.8, true), T('splicing bench', 34.9, 299.4, 35.8, 303.4), T('cable coil', 26.3, 307.2, 28.1, 309)] },
    ],
  },
};

/** The fenced yard on the hill, the ways through its fence [side, middle, width, what]; the terrace below, open to the gully. */
export const YARD = [20, 284, 53, 310], TERRACE = [22, 310, 44, 318];
export const GAPS = [['e', 289.5, 5, 'gate, the track'], ['n', 27.5, 3, 'fence down, the meadow'], ['w', 307.5, 5, 'steps to the cove']];
export const STEPS = [21, 308, 23.4, 314];
/** The jetty: its gate at the root, meshed down both sides so nobody climbs round it, the way out on its deck. */
export const JETTY = [31, 318, 34, 336], GATE = 321, EXTRACT = [31, 328, 34, 336];
/** The landing shelter over the way out: boarded to the west bank and the sea, and to the east behind the boat, open where
 * you come in and where the boat lies. Without it both banks see whoever waits here, start to finish. */
export const SHELTER = { west: [30.96, 330, 31.12, 336.04], south: [31.12, 335.88, 34.04, 336.04], east: [33.88, 332.4, 34.04, 335.88] };
/** The track from the shelf road, over the gully by a culvert: the west woods' one road. */
export const TRACK = PLAN.trails.find((t) => t.id === 'cable-track').pts;
export const PIECES = [
  // the yard: the engineers' van and a cable trailer on the hard standing, plant by the power room's wall
  T('van', 34.2, 293, 40.8, 295.6, true), T('cable drum trailer', 27, 289.4, 32, 291.8, true),
  T('generator', 47.4, 299.4, 49.4, 303.4, true), T('fuel tank', 47.4, 304.2, 49.4, 307, true),
  // the terrace: spare cable on its drums in one row along the cove side, the chamber the cable comes up through
  ...[25, 27.6, 36.4, 39.2].map((x) => T('cable drum', x, 315, x + 2.2, 316.4, true)), T('beach chamber', 29.2, 312.6, 31.8, 314.4),
  // the winch that hauls the cable in, across half the jetty: it hides whoever waits past it from the terrace; the workboat alongside
  T('cable winch', 31.2, 325.2, 33, 327.2, true),
  T('workboat', 34.7, 328.4, 37.1, 335.7, true),
];
/** The landmark: the board that tells ships not to anchor over the cable. */
export const BEACON = [42.4, 318.4];
/** The fence's runs, [x0, z0, x1, z1], each a whole number of 3 m panels. West of the steps the bank is open. */
export const FENCE = (() => {
  const [x0, z0, x1, z1] = YARD, at = Object.fromEntries(GAPS.map(([s, m, w]) => [s, [m - w / 2, m + w / 2]]));
  return [[x0, z0, at.n[0], z0], [at.n[1], z0, x1, z0], [x1, z0, x1, at.e[0]], [x1, at.e[1], x1, z1], [x1, z1, HOUSE[2] + 1, z1], [x0, z0, x0, at.w[0]]];
})();

const DOOR = { door: '#e8842c', open: '#f4f2ec', outside: '#c0392b' };
function panel(floor, box, ox, oy, k) {
  const { px, py, R, Tx, L } = pen([box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1], k, ox, oy), list = rooms(floor);
  let s = `<text x="${ox}" y="${oy - 6}" font-size="17" font-weight="700">${floor.name}</text>`;
  if (floor === FLOORS.lower) s += R([36, 298, 46, 310], 'fill="#b8a98c"') + Tx(42.2, 304, 'hillside', 12, 'fill="#5a4a30"');
  for (const r of list) s += R(r.rect, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="3"');
  const [a, c, d, e] = STAIR, up = floor === FLOORS.upper;
  s += R(STAIR, 'fill="#fff" stroke="#2b2d31" stroke-width="3"');
  for (let q = c + 0.9; q < e - 1.4; q += 0.3) s += R([a + 0.1, q, d - 0.1, q + 0.03], 'fill="#9db9d6"');
  s += L((a + d) / 2, up ? c + 0.8 : e - 1.5, (a + d) / 2, up ? e - 1.5 : c + 0.8, 'stroke="#1f6fb2" stroke-width="3" marker-end="url(#arrow)"') + Tx((a + d) / 2, up ? e - 0.6 : c + 0.5, up ? 'down' : 'up', 9, 'fill="#1f6fb2"');
  for (const r of list) for (const w of r.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="6"');
  for (const q of floor.doors) s += R(q.axis === 'x' ? [q.x - q.w / 2, q.z - 0.2, q.x + q.w / 2, q.z + 0.2] : [q.x - 0.2, q.z - q.w / 2, q.x + 0.2, q.z + q.w / 2], `fill="${DOOR[q.style]}"`);
  for (const r of list) for (const t of r.things) {
    const [x0, z0, x1, z1] = t.rect, v = z1 - z0 > x1 - x0;
    s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555"`);
    if (Math.max(x1 - x0, z1 - z0) * k > t.name.length * 4.4) s += Tx((x0 + x1) / 2 - (v ? 0.15 : 0), (z0 + z1) / 2 + (v ? 0 : 0.17), t.name, 8, `fill="${t.tall ? '#fff' : '#222'}"`, v);
    else s += Tx((x0 + x1) / 2, z1 + 0.5, t.name, 8, 'fill="#222"');
  }
  for (const r of list) s += Tx(...r.label, r.name, 12.5, 'font-weight="700" stroke="#e3d6b4" stroke-width="3" paint-order="stroke"') + (r.m ? `<text x="${px(r.label[0])}" y="${py(r.label[1]) + 12}" font-size="9" text-anchor="middle" stroke="#e3d6b4" stroke-width="2.5" paint-order="stroke" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%</text>` : '');
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}

/** Ground tints from the map's own heights, every `step` m. */
function ground({ R, L }, [x0, z0, x1, z1], step) {
  let s = '';
  for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
    const h = PLAN.heightAt(x + step / 2, z + step / 2), t = Math.max(0, Math.min(1, h / 9));
    s += R([x, z, x + step + 0.05, z + step + 0.05], `fill="${h < 0 ? '#7ea3b8' : `rgb(${Math.round(196 + 36 * t)},${Math.round(208 + 22 * t)},${Math.round(168 + 40 * t)})`}"`);
    for (const [dx, dz] of [[step, 0], [0, step]]) if (h >= 0 && Math.floor(h) !== Math.floor(PLAN.heightAt(x + step / 2 + dx, z + step / 2 + dz))) s += dx ? L(x + step, z, x + step, z + step, 'stroke="#8f8a66" stroke-width="0.8"') : L(x, z + step, x + step, z + step, 'stroke="#8f8a66" stroke-width="0.8"');
  }
  return s;
}
const line = ({ px, py }, pts, w, color, extra = '') => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linejoin="round" ${extra}/>`;
const halo = 'font-weight="700" stroke="#fff" stroke-width="2.5" paint-order="stroke"';
function site(ox, oy, V, k) {
  const p = pen(V, k, ox, oy), { R, Tx, L, px, py } = p;
  let s = ground(p, V, 1) + line(p, TRACK, 4 * k, '#b9a77f') + R([24, 286, 50, 297.6], 'fill="#b5b1a4"') + R(TERRACE, 'fill="#b5b1a4"');
  for (const f of FENCE) s += L(...f, 'stroke="#55524c" stroke-width="3" stroke-dasharray="7 3"');
  s += R(STEPS, 'fill="#fff" stroke="#3572b0" stroke-width="1.5"') + R(JETTY, 'fill="#a08a66" stroke="#2b2d31"') + R(EXTRACT, 'fill="#3f9d5a" fill-opacity="0.35" stroke="#2f7f48" stroke-width="2" stroke-dasharray="6 4"') + L(JETTY[0] - 0.4, GATE, JETTY[2] + 0.4, GATE, 'stroke="#2f8f5b" stroke-width="7"');
  for (const q of Object.values(SHELTER)) s += R(q, 'fill="#5d4d3a" stroke="#2b2d31"');
  s += L(30.5, 314.4, 30.5, 326, 'stroke="#2b2d31" stroke-width="3" stroke-dasharray="2 3"');
  s += R(HOUSE, 'fill="#c9d0d2" stroke="#2b2d31" stroke-width="3"') + Tx(36, 303.4, 'Cable landing station', 13, 'font-weight="700"') + Tx(36, 305.2, 'one floor at the front, the vault below it', 9.5);
  for (const f of Object.values(FLOORS)) for (const d of f.doors) if (d.style === 'outside') s += R(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.35, d.x + d.w / 2, d.z + 0.35] : [d.x - 0.35, d.z - d.w / 2, d.x + 0.35, d.z + d.w / 2], 'fill="#c0392b"');
  for (const t of PIECES) {
    const [a, c, d, e] = t.rect, v = e - c > d - a;
    s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#2b2d31"`);
    if (Math.max(d - a, e - c) * k > t.name.length * 4.6) s += Tx((a + d) / 2 - (v ? 0.2 : 0), (c + e) / 2 + (v ? 0 : 0.3), t.name, 8, `fill="${t.tall ? '#fff' : '#222'}"`, v);
  }
  for (const [n, m, , what] of GAPS) s += Tx({ e: YARD[2] + 5.4, w: YARD[0] - 5.2, n: m }[n], n === 'n' ? YARD[1] - 0.8 : m - (n === 'e' ? 3.2 : 0), what, 10, `fill="#a4551a" ${halo}`);
  s += `<circle cx="${px(BEACON[0])}" cy="${py(BEACON[1])}" r="7" fill="#e0b52c" stroke="#2b2d31" stroke-width="2"/>`;
  for (const [x, z, w, c] of [[48.4, 318.8, 'cable beacon, the landmark', '#7a5c00'], [32, 317.4, 'terrace', '#3a3f2c'], [24.6, 321.6, 'gate, opened from the control room', '#1f6f3f'], [27.4, 333, 'way out', '#1f6f3f'], [56, 312, 'gully', '#3a3f2c'], [44, 280.5, 'meadow and woods above', '#3a3f2c']]) s += Tx(x, z, w, 10.5, `fill="${c}" ${halo}`);
  return s;
}
/** The west side of the map, for where the track runs. */
function west(ox, oy, V, k) {
  const p = pen(V, k, ox, oy), { R, Tx } = p;
  let s = ground(p, V, 4);
  for (const r of PLAN.roads) s += line(p, r.pts, r.w * k, '#9a9a96');
  s += line(p, TRACK, 4 * k, '#8a6a34') + R(YARD, 'fill="#c9d0d2" stroke="#2b2d31" stroke-width="2"') + R(EXTRACT, 'fill="#3f9d5a"');
  for (const q of PLAN.sites) if (['M1', 'M6', 'M7'].includes(q.n)) s += R(q.rect, 'fill="#e3d6b4" fill-opacity="0.8" stroke="#555"') + Tx((q.rect[0] + q.rect[2]) / 2, (q.rect[1] + q.rect[3]) / 2, q.name, 11, 'font-weight="700"');
  for (const [x, z, w] of [[36, 280, 'cable station'], [112, 290, 'the track'], [150, 285, 'split rock'], [74, 252, 'fallen giant'], [34, 250, 'meadow'], [196, 330, 'shelf road']]) s += Tx(x, z, w, 10.5, `fill="#3a3f2c" ${halo}`);
  return s;
}
/** A cut through the vault, north to south, at x 31. */
function section(ox, oy, k) {
  const X = (z) => ox + (z - 282) * k, Y = (y) => oy + (9 - y) * k;
  const B = (z0, y0, z1, y1, a) => `<rect x="${X(z0)}" y="${Y(y1)}" width="${(z1 - z0) * k}" height="${(y1 - y0) * k}" ${a}/>`, W = (z, y, t, a = '') => `<text x="${X(z)}" y="${Y(y)}" font-size="10.5" text-anchor="middle" ${a}>${t}</text>`;
  const g = Array.from({ length: 59 }, (_, i) => { const z = 282 + i; return [z, z > 286 && z < 310 ? TOP : z >= 310 && z < 318 ? LOW : PLAN.heightAt(31, z)]; });
  const old = Array.from({ length: 59 }, (_, i) => [282 + i, PLAN.natural(31, 282 + i)]);
  let s = `<text x="${ox}" y="${oy - 8}" font-size="17" font-weight="700">Cut through the hill, north to south</text>` + B(318, -2.2, 340, 0, 'fill="#7ea3b8"');
  s += `<path d="M${X(282)} ${Y(-2.2)}${g.map(([z, y]) => `L${X(z)} ${Y(y)}`).join('')}L${X(340)} ${Y(-2.2)}Z" fill="#b8a98c"/>` + B(298, LOW, 310, TOP - 0.2, 'fill="#f4ecd6" stroke="#2b2d31" stroke-width="3"') + B(298, TOP, 310, TOP + 3.2, 'fill="#f4ecd6" stroke="#2b2d31" stroke-width="3"') + B(297.6, TOP + 3.2, 310.4, TOP + 3.6, 'fill="#6b675f"');
  s += `<path d="M${old.map(([z, y]) => `${X(z)} ${Y(y)}`).join('L')}" fill="none" stroke="#5a4a30" stroke-width="1.5" stroke-dasharray="5 4"/>` + B(318, 0.8, 336, 1, 'fill="#a08a66"') + B(320.9, 1, 321.1, 3.2, 'fill="#2f8f5b"');
  return s + W(304, 5.4, 'transmission room') + W(304, 2.2, 'cable vault') + W(291, 4.4, 'yard') + W(314, 1.4, 'terrace') + W(329, 1.5, 'jetty') + W(289, 2.2, 'dashed: the hill before', 'fill="#5a4a30"');
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-cable-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const talls = (f) => FLOORS[f].rooms.flatMap((r) => r.things).filter((t) => t.tall).map((t) => t.rect);
  const shell = [[36, 298, 36.3, 298.8], [36, 301.4, 36.3, 301.8], [36, 303.4, 36.3, 310], [38.4, 304, 40.4, 304.3], [41.6, 304, 46, 304.3], [38.4, 304, 38.7, 310]];
  const up = sight(HOUSE, [...talls('upper'), ...shell]), low = sight(VAULT, talls('lower'));
  const out1 = sight([20, 284, 52, 318], [HOUSE, ...PIECES.filter((t) => t.tall).map((t) => t.rect)]);
  const lines = [say('Upper floor', up), say('Vault', low), say('Yard and terrace', out1)];
  const M = 46, K = 26, KS = 15, VS = [10, 278, 66, 340], top = 122, x2 = M + 22 * K + 44, sw = (VS[2] - VS[0]) * KS, sh = (VS[3] - VS[1]) * KS;
  const p = [panel(FLOORS.upper, HOUSE, M, top, K), panel(FLOORS.lower, HOUSE, M, top + 14 * K + 40, K)];
  const KW = 3.1, VW = [0, 180, 230, 380], wy = top + sh + 44, wx = x2, sy = top + 2 * (14 * K + 40) + 6;
  const width = x2 + sw + M, height = wy + (VW[3] - VW[1]) * KW + 30;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f6fb2"/></marker><clipPath id="site"><rect x="${x2}" y="${top}" width="${sw}" height="${sh}"/></clipPath><clipPath id="west"><rect x="${wx}" y="${wy}" width="${(VW[2] - VW[0]) * KW}" height="${(VW[3] - VW[1]) * KW}"/></clipPath></defs><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="34" font-size="20" font-weight="700">Blackwater cable landing station, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray you see over. Red way in from outside, orange inside door, white open doorway, blue window, green the way out and its gate.</text>
<text x="${M}" y="78" font-size="13" fill="#444">Sightlines on the plan. ${lines.join('. ')}. Red numbers would break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). Loot comes last, for the whole map.</text>
${p.map((q) => q.svg).join('')}${section(M, sy + 20, 9.6)}
<text x="${x2}" y="${top - 6}" font-size="17" font-weight="700">The site, on the bank over the cove (a line every meter of height)</text><g clip-path="url(#site)">${site(x2, top, VS, KS)}</g>
<text x="${wx}" y="${wy - 8}" font-size="17" font-weight="700">The west of the map: a track in from the shelf road</text><g clip-path="url(#west)">${west(wx, wy, VW, KW)}</g></svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-cable-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out + '\n' + lines.join('\n'));
  let steep = 0, len = 0;
  TRACK.slice(1).forEach(([x, z], i) => { const [a, c] = TRACK[i], d = Math.hypot(x - a, z - c); len += d; for (let t = 0; t < d; t += 2) steep = Math.max(steep, Math.abs(PLAN.heightAt(a + ((x - a) * (t + 2)) / d, c + ((z - c) * (t + 2)) / d) - PLAN.heightAt(a + ((x - a) * t) / d, c + ((z - c) * t) / d)) / 2); });
  console.log(`track ${len.toFixed(0)} m, steepest ${(steep * 100).toFixed(0)}% as the ground lies`);
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const check = (name, list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap (${name}): ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const f of Object.values(FLOORS)) for (const r of f.rooms) check(r.name, r.things);
  check('site', [...PIECES, T('house', ...HOUSE), T('steps', ...STEPS), T('jetty', ...JETTY)]);
  const breaks = p.flatMap((q) => q.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
