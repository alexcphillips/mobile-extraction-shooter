// The next port map's lock (HB-2, m3): the dock's entrance, the third crossing of the basin, as data
// in map meters (x east, z south, north up on the sheet), drawn as a sheet for the user's review
// before anything is built.
// - The entrance is split by an island pier, as a real dock's is: no gate spans 60 m. The keeper's
//   house stands on the island, so it is in the middle of the crossing, not beside it.
// - Two pairs of gates, so two walks: the inner one short and open, the outer one longer round, with
//   a solid side toward the dock. Which to take, and where to change over, is the crossing's choice.
// - Something stands on each walk's line on the island, so nobody shoots from bank to bank along it.
//
//   node scripts/blackwater-lock-plan.mjs [out.png]   (default node_modules/.cache/blackwater-lock-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen, sight } from './blackwater-depot-plan.mjs';

/** A thing and how high it stands over the quay. */
const T = (name, x0, z0, x1, z1, h = 1) => ({ name, rect: [x0, z0, x1, z1], h, tall: h > 1.6 });
const D = (x, z, w, axis, style = 'door') => ({ x, z, w, axis, style });

/** The dock's two banks at the entrance, and the sea. */
export const BANKS = { west: 360, east: 420, sea: 446 };
export const ISLAND = [384, 414, 398, 444];
/** The walks over the gates: [middle z, width, height of a solid side toward the dock]. */
export const WALKS = { inner: { z: 420, w: 2.4, side: 0 }, outer: { z: 438, w: 2.4, side: 1.3 } };
export const HOUSE = [387, 423.5, 395, 433.5];
export const FLOOR = {
  name: "The keeper's house, one floor",
  doors: [D(387, 426.9, 1.4, 'z', 'outside'), D(395, 431.6, 1.4, 'z', 'outside'), D(393.4, 428.5, 1.6, 'x', 'open')],
  rooms: [
    { name: 'Watch room', label: [391.4, 426.6], rect: [387, 423.5, 395, 428.5], kind: 'room', windows: [[395, 424.4, 395, 427.4], [387, 424, 387, 425.6]], things: [
      T('gate desk', 388.4, 423.7, 391.2, 424.6), T('chair', 389.5, 424.8, 390.1, 425.4), T('chart table', 388.6, 427.4, 391.2, 428.3), T('key board', 392.2, 423.6, 392.9, 423.75, 1.8)] },
    { name: 'Pump room', label: [391.2, 430.6], rect: [387, 428.5, 395, 433.5], kind: 'room', things: [
      T('pump', 388.1, 431.7, 390.5, 432.6, 1.9), T('pump', 391.2, 431.7, 393.6, 432.6, 1.9), T('valve rack', 387.2, 429, 387.8, 431.2, 2)] },
  ],
};
export const PIECES = [
  // on the island, one on each walk's line: the inner gates' gear house, and the accumulator tower, the landmark
  T('gear house', 389, 418.5, 393, 421.5, 3), T('accumulator tower', 389, 436, 393, 440, 14),
  T('low timber balks', 386.6, 414.6, 392.6, 416, 1.2),
  // on each bank, what belongs at a lock: the balks that dam it for repairs, a spare gate laid on trestles
  T('timber balks', 350.5, 426.4, 357, 428.8, 2), T('spare gate leaf', 423.4, 429, 431.4, 431.4, 1.9),
  // the gates' jacks at the head of each walk, beside it, never on it
  T('gate jack', 356.6, 416.4, 358.8, 418, 1.4), T('gate jack', 356.6, 440, 358.8, 441.6, 1.4), T('gate jack', 421.2, 422, 423.4, 423.6, 1.4), T('gate jack', 421.2, 434.4, 423.4, 436, 1.4),
];

// ---- how it plays: who sees whom, heights counted ----
const walkRects = (k) => { const { z, w } = WALKS[k]; return [[BANKS.west, z - w / 2, ISLAND[0], z + w / 2], [ISLAND[2], z - w / 2, BANKS.east, z + w / 2]]; };
const parapets = Object.values(WALKS).filter((q) => q.side).flatMap(({ z, w, side }) => [[BANKS.west, ISLAND[0]], [ISLAND[2], BANKS.east]].map(([a, b]) => [a, z - w / 2 - 0.2, b, z - w / 2, side]));
const solids = [[...HOUSE, 3.8], ...PIECES.map((t) => [...t.rect, t.h]), ...parapets];
/** The share of `to` a standing eye in `from` sees, at chest height `at`. */
export function sees(from, to, blocks, at = 1.2) {
  const spots = (rects, s) => rects.flatMap(([a, c, d, e]) => { const o = []; for (let x = a + 0.5; x < d; x += s) for (let z = c + 0.5; z < e; z += s) if (!blocks.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3])) o.push([x, z]); return o; });
  const A = spots(from, 2.5), B = spots(to, 1.5); let n = 0;
  for (const [x, z] of A) for (const [p, q] of B) {
    const d = Math.hypot(p - x, q - z); let open = true;
    for (let t = 0.3; t < d - 0.3 && open; t += 0.2) { const u = t / d, X = x + (p - x) * u, Z = z + (q - z) * u, y = 1.6 + (at - 1.6) * u; open = !blocks.some((b) => X > b[0] && X < b[2] && Z > b[1] && Z < b[3] && y < b[4]); }
    n += open;
  }
  return Math.round((100 * n) / (A.length * B.length || 1));
}

const DOOR = { open: '#f4f2ec', outside: '#c0392b', door: '#e8842c' };
const halo = 'font-weight="700" stroke="#fff" stroke-width="2.5" paint-order="stroke"';
const thing = ({ R, Tx }, t, k) => {
  const [a, c, d, e] = t.rect, v = e - c > d - a, fits = Math.max(d - a, e - c) * k > t.name.length * 4.7 && Math.min(d - a, e - c) * k > 9;
  return R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#2b2d31"`) + (fits ? Tx((a + d) / 2 - (v ? 3 / k : 0), (c + e) / 2 + (v ? 0 : 3 / k), t.name, 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, v) : Tx((a + d) / 2, e + 10 / k, t.name, 8.5, `fill="#222" ${halo}`));
};
function house(ox, oy, k) {
  const V = [HOUSE[0] - 1, HOUSE[1] - 1, HOUSE[2] + 1, HOUSE[3] + 1], p = pen(V, k, ox, oy), { R, Tx, L, px, py } = p, list = rooms(FLOOR);
  let s = `<text x="${ox}" y="${oy - 8}" font-size="17" font-weight="700">${FLOOR.name}</text>`;
  for (const r of list) s += R(r.rect, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="3"');
  for (const r of list) for (const w of r.windows ?? []) s += L(...w, 'stroke="#3d8fd1" stroke-width="7"');
  for (const q of FLOOR.doors) s += R(q.axis === 'x' ? [q.x - q.w / 2, q.z - 0.14, q.x + q.w / 2, q.z + 0.14] : [q.x - 0.14, q.z - q.w / 2, q.x + 0.14, q.z + q.w / 2], `fill="${DOOR[q.style]}"`);
  for (const r of list) for (const t of r.things) s += thing(p, t, k);
  for (const r of list) s += Tx(...r.label, r.name, 14, 'font-weight="700"') + `<text x="${px(r.label[0])}" y="${py(r.label[1]) + 14}" font-size="10" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#444"'}>${r.m.narrowest} m, ${r.m.area} m², ${r.m.walkable}% walkable</text>`;
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`) };
}
function site(ox, oy, V, k) {
  const p = pen(V, k, ox, oy), { R, Tx, L, px, py } = p, land = 'fill="#cfcabd" stroke="#6d6a60" stroke-width="2"';
  let s = R(V, 'fill="#7ea3b8"') + R([V[0], V[1], BANKS.west, BANKS.sea], land) + R([BANKS.east, V[1], V[2], BANKS.sea], land) + R(ISLAND, land);
  for (const [k2, { z, w, side }] of Object.entries(WALKS)) for (const [a, , b] of walkRects(k2)) {
    s += R([a, z - w / 2, b, z + w / 2], 'fill="#8b8f8c" stroke="#2b2d31"') + (side ? R([a, z - w / 2 - 0.2, b, z - w / 2 + 0.15], 'fill="#2b2d31"') : L(a, z - w / 2, b, z - w / 2, 'stroke="#fff" stroke-width="2" stroke-dasharray="4 3"')) + L(a, z + w / 2, b, z + w / 2, 'stroke="#fff" stroke-width="2" stroke-dasharray="4 3"');
    s += Tx((a + b) / 2, z + 2.6, k2 === 'inner' ? 'inner walk, open rails' : 'outer walk, solid side to the dock', 9.5, halo);
  }
  s += R(HOUSE, 'fill="#e3d6b4" stroke="#2b2d31" stroke-width="3"') + Tx(391, 428.2, "Keeper's", 12, 'font-weight="700"') + Tx(391, 430, 'house', 12, 'font-weight="700"');
  for (const d of FLOOR.doors) if (d.style === 'outside') s += R([d.x - 0.3, d.z - d.w / 2, d.x + 0.3, d.z + d.w / 2], 'fill="#c0392b"');
  for (const t of PIECES) s += thing(p, t, k);
  // the bends: each walk's way round what stands on its line
  for (const pts of [[[384, 420], [387, 420], [388, 417.3], [394, 417.3], [395, 420], [398, 420]], [[384, 438], [387, 438], [388, 441.6], [394, 441.6], [395, 438], [398, 438]], [[385.5, 421], [385.5, 437]], [[396.5, 421], [396.5, 437]]]) s += `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" stroke="#1f6fb2" stroke-width="2.5" stroke-dasharray="6 4"/>`;
  for (const [x, z, w] of [[351, 412, 'west quay, to Customs'], [431, 412, 'east quay, to the ship'], [372, 412, 'dock basin'], [372, 429.6, 'lock chamber'], [409, 429.6, 'lock chamber'], [372, 445, 'the sea'], [391, 446.4, 'island pier']]) s += Tx(x, z, w, 11.5, `fill="#22313a" ${halo}`);
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-lock-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const west = [[346, 404, 359, 444]], east = [[421, 404, 434, 444]], bridge = [[366, 379, 414, 389]], now = [[360, 428.5, 420, 431.5]], inner = walkRects('inner'), outer = walkRects('outer');
  const rows = [['west quay', west], ['east quay', east], ['jammed bridge', bridge]].map(([n, z]) => [n, sees(z, now, []), sees(z, inner, solids), sees(z, outer, solids), sees(z, outer, solids, 0.7)]);
  const lane = (walk) => sees([walkRects(walk)[0]], [walkRects(walk)[1]], solids);
  const talls = FLOOR.rooms.flatMap((r) => r.things).filter((t) => t.tall).map((t) => t.rect);
  const { long } = sight(HOUSE, [...talls, [387, 428.4, 392.6, 428.6], [394.2, 428.4, 395, 428.6]]);
  const V = [342, 408, 438, 449], KS = 12, KH = 40, M = 40, top = 104, sh = (V[3] - V[1]) * KS, y2 = top + sh + 46, p = house(M, y2, KH), tx = M + 10 * KH + 60;
  const width = M * 2 + (V[2] - V[0]) * KS, height = y2 + 12 * KH + 20;
  const cell = (x, i, t, a = '') => `<text x="${x}" y="${y2 + 26 + i * 26}" font-size="14" ${a}>${t}</text>`;
  const table = [['Standing on', 'the walk now', 'inner walk', 'outer walk', 'outer, crouched'], ...rows.map(([n, ...v]) => [n, ...v.map((q) => `${q}%`)])].map((r, i) => r.map((t, j) => cell(tx + (j ? 130 + (j - 1) * 118 : 0), i, t, i ? '' : 'font-weight="700"')).join('')).join('');
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><clipPath id="site"><rect x="${M}" y="${top}" width="${(V[2] - V[0]) * KS}" height="${sh}"/></clipPath></defs><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="34" font-size="20" font-weight="700">Blackwater lock, plan for review. North up, true to scale.</text>
<text x="${M}" y="58" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray you see over. Red outside door, white open doorway, blue window. Dashed blue: the ways round and between the walks.</text>
<text x="${M}" y="78" font-size="13" fill="#444">No room may be under ${RULE.narrowest} m or ${RULE.area} m², or less than ${RULE.walkable}% walkable. Loot comes last, for the whole map.</text>
<g clip-path="url(#site)">${site(M, top, V, KS)}</g>${p.svg}
<text x="${tx}" y="${y2 - 8}" font-size="17" font-weight="700">How much of each walk a standing player sees</text>${table}
${cell(tx, 5.2, `From one half of a walk along it to the other: inner ${lane('inner')}%, outer ${lane('outer')}%, now 100%.`)}${cell(tx, 6.2, `Longest view inside the house: ${long[0].toFixed(0)} m. It has no window north, toward the bridge.`)}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-lock-plan');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out); console.table(rows); console.log('bank to bank along the walk: inner', lane('inner'), 'outer', lane('outer'), 'house longest', long[0]);
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  for (const list of [...FLOOR.rooms.map((r) => r.things), [...PIECES, T('house', ...HOUSE)]]) list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap: ${a.name} / ${b.name}`)));
  console.log(p.breaks.length ? `rule breaks:\n  ${p.breaks.join('\n  ')}` : 'no rule breaks');
}
