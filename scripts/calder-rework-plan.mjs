// The proposed site plan for Calder's rework (roadmap CA-15), for the user's review: today's
// streets and buildings from scripts/calder-plan.mjs, each marked keep, rework, new or closed.
// Nothing is built from it: once agreed, the changes go into calder-plan.mjs and this goes.
//
//   node scripts/calder-rework-plan.mjs [out.png]   (default node_modules/.cache/calder-rework-plan.png)
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import * as P from './calder-plan.mjs';
import { heavySlot } from './heavy-slot.mjs';

const out = resolve(process.argv[2] ?? 'node_modules/.cache/calder-rework-plan.png');
const COLOR = { new: '#c0392b', rework: '#e08a2c', keep: '#3f8f5a', closed: '#59606a', shut: '#6b6f76' };
/** Each open place's verdict, and what the sheet says under its name. */
const VERDICT = {
  hotel: ['rework', 'inside only'], office: ['keep', ''], supermarket: ['rework', 'replan as aid depot'], museum: ['rework', 'fewer, fuller rooms'],
  pharmacy: ['rework', 'shop template'], liquor: ['rework', 'shop template'], pawn: ['rework', 'gains guns, scopes'], restaurant: ['rework', 'shop template'],
  grocery: ['keep', ''], laundromat: ['keep', ''], gas: ['rework', 'repair bay closes'], 'phone-repair': ['closed', 'was phone repair'], bank: ['closed', 'was the bank'],
};
const GONE = new Set(['garage', 'garage-shops', 'hunting', 'sw-b', 'ce-a', 'market-annex', 'bus-lot']);
/** What's built new: its parts, and its main ways in. */
const NEW = [
  { name: 'Mechanic depot', note: 'service hall, body shop, parts store, deck', parts: [[102, 184, 134, 258]], ways: [[100, 240], [136, 211], [126, 260], [136, 244]] },
  { name: 'New bank', note: 'secure wing (north), old hall (south), truck court between', parts: [[228, 134, 258, 156], [228, 164, 258, 196]], ways: [[260, 190], [226, 190], [243, 198], [226, 160], [260, 160]] },
  { name: 'Southwest place', note: 'fire station (proposed)', parts: [[26, 279, 58, 306]], ways: [[42, 277], [60, 292], [34, 308]] },
];

const K = 3, M = 40, px = (x) => M + x * K, py = (z) => M + 40 + z * K;
const R = ([a, b, c, d], s) => `<rect x="${px(a)}" y="${py(b)}" width="${(c - a) * K}" height="${(d - b) * K}" ${s}/>`;
const Tx = (x, z, t, size, s = '', dy = 0) => `<text x="${px(x)}" y="${py(z) + dy}" font-size="${size}" text-anchor="middle" ${s}>${t}</text>`;
const mid = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const LABEL = 'font-weight="700" fill="#fff"';
let s = R([0, 0, P.W, P.D], 'fill="#44484d"');
for (const b of P.BLOCKS) s += R(b.r, 'fill="#aeaa9f"');
s += R(P.PLAZA.r, 'fill="#ddd4bd"') + Tx(176, 160, 'PLAZA', 15, 'font-weight="700" fill="#555"');
s += R([119.9, 100.7, 145.7, 127.4], 'fill="#7f8a55" opacity=".8"') + Tx(133, 116, 'Checkpoint', 11, LABEL);
for (const p of P.PLACES) {
  if (GONE.has(p.id)) continue;
  const [v, note] = VERDICT[p.id] ?? ['shut', ''];
  const [x, z] = mid(p.r);
  s += R(p.r, `fill="${COLOR[v]}" stroke="#222" stroke-width="1.5" ${v === 'shut' ? 'opacity=".75"' : ''}`);
  if (v === 'shut') continue;
  if (v !== 'closed') s += Tx(x, z, p.name.replace(/ \(.*/, ''), 12, LABEL);
  if (note) s += Tx(x, z, note, 9.5, 'fill="#fff"', v === 'closed' ? 3 : 14);
}
for (const n of NEW) {
  for (const r of n.parts) s += R(r, `fill="${COLOR.new}" stroke="#fff" stroke-width="2.5"`);
  for (const [x, z] of n.ways) s += R([x - 2, z - 2, x + 2, z + 2], 'fill="#fff" stroke="#222"');
}
const wrap = (x, z, lines) => lines.map((t, i) => Tx(x, z, t, i ? 10 : 13, i ? 'fill="#fff"' : LABEL, i * 14)).join('');
s += wrap(118, 214, ['Mechanic depot', 'service hall, lifts', 'body and paint shop', 'locked parts store', 'one deck over the hall']);
s += wrap(243, 143, ['New bank: secure wing', 'the drill vault']) + wrap(243, 178, ['New bank: old hall', 'the key vault']) + Tx(243, 161.5, 'truck court', 10, 'font-weight="700" fill="#333"');
s += wrap(42, 290, ['Southwest place', 'fire station', '(proposed)']);
for (const e of P.EXTRACTS) s += R(e.r, 'fill="#52c27a" opacity=".65" stroke="#1d6b3a"') + Tx(...mid(e.r), 'EXTRACT', 9.5, 'font-weight="700" fill="#0d3b1e"', 3);
[[150, 11, 'North'], [11, 148, 'West'], [349, 94, 'East'], [62, 329, 'Southwest'], [296, 329, 'Southeast']].forEach(([x, z, t]) => {
  s += `<circle cx="${px(x)}" cy="${py(z)}" r="9" fill="#2f86d6" stroke="#fff" stroke-width="2"/>` + Tx(x, z, t, 11, LABEL, x < 20 || x > 340 ? 24 : 4).replace('text-anchor="middle"', x < 20 || x > 340 ? 'text-anchor="middle"' : `text-anchor="start" dx="14"`);
});
s += Tx(90, 100, 'WEST AVENUE', 10, `fill="#ddd" transform="rotate(-90 ${px(90)} ${py(100)})"`) + Tx(270, 226, 'EAST AVENUE', 10, `fill="#ddd" transform="rotate(-90 ${px(270)} ${py(226)})"`) + Tx(220, 226, 'SERVICE ALLEY', 9, `fill="#ddd" transform="rotate(-90 ${px(220)} ${py(226)})"`);
const w = 2 * M + P.W * K, h = 2 * M + 60 + P.D * K;
const legend = [['new', 'Built new'], ['rework', 'Rework'], ['keep', 'Keep'], ['closed', 'Closes'], ['shut', 'Shut today, stays shut']]
  .map(([k, t], i) => `<rect x="${M + i * 170}" y="${h - 32}" width="16" height="16" fill="${COLOR[k]}"/><text x="${M + 23 + i * 170}" y="${h - 19}" font-size="13">${t}</text>`).join('') +
  `<rect x="${M + 880}" y="${h - 32}" width="14" height="14" fill="#fff" stroke="#222"/><text x="${M + 900}" y="${h - 19}" font-size="13">Way in, new places</text>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/><text x="${M}" y="34" font-size="20" font-weight="700">Calder rework: proposed site plan. For review: nothing is built.</text><text x="${M}" y="56" font-size="13" fill="#555">North up. Streets, spawns, extracts, plaza and checkpoint as they are.</text>${s}${legend}</svg>`;
await heavySlot('calder-rework-plan');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: w, height: h } });
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.screenshot({ path: out });
await browser.close();
console.log(out);
