// A new city map, a proposal for the user's review: Calder's evacuated city, on a layout of its own.
// Nothing is built from it; if it isn't agreed, delete it.
// The idea: a sunken expressway curves through the middle and splits the city in two. The old town
// (crooked, low, courtyards) is west, downtown (towers, big blocks) east. There are four ways across, and
// the biggest is the evacuation terminal, built over the road. Three levels: the road below, the
// street, and the skywalks. Map meters, north up.
//
//   node scripts/new-city-plan.mjs [out.png]   (default node_modules/.cache/new-city-plan.png)
//
// Also prints each spawn's walk to every place and extract, counting the road below and its ramps.
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { heavySlot } from './heavy-slot.mjs';

const W = 360, D = 320;
/** A building: middle, size, turn in degrees (clockwise on the sheet). */
const at = (x, z, w, d, turn = 0) => ({ x, z, w, d, turn });
const CUT = { line: [[236, 0], [228, 45], [206, 90], [188, 122], [180, 155], [177, 192], [160, 226], [134, 262], [122, 320]], width: 20 };
const PLACES = [
  { name: 'Evacuation terminal', major: true, key: true, ...at(180, 155, 80, 56), k: 170, loot: 'military', play: 'hall on the street, bus bays below, offices above' },
  { name: 'TV station', major: true, key: true, ...at(284, 66, 54, 42), k: 150, loot: 'electronics, intel', play: 'two big studios, control rooms over them' },
  { name: 'Courthouse', major: true, key: true, ...at(84, 158, 50, 42, -10), k: 130, loot: 'police gear, evidence', play: 'courtrooms round a stair hall, cells beneath the back' },
  { name: 'Bank', key: true, ...at(284, 150, 30, 48), k: 85, loot: 'cash', play: 'as built on Calder, vaults and all' },
  { name: 'Department store', ...at(248, 226, 54, 42), k: 100, loot: 'clothing, bags, rigs', play: 'three floors round an open well' },
  { name: 'Market hall', ...at(122, 62, 62, 34, 14), k: 80, loot: 'food, household', play: 'iron and glass, stalls, doors on every side' },
  { name: 'Theater', ...at(62, 242, 42, 38, -10), k: 90, loot: "evacuees' valuables", play: 'hall, balcony, backstage' },
  { name: 'Courtyard flats', ...at(44, 88, 44, 44, 12), k: 80, loot: 'homes: a bit of all', play: 'three stairs round one yard, two archways in' },
  { name: 'Mechanic depot', key: true, ...at(322, 238, 32, 74), k: 85, loot: 'industrial', play: 'as built on Calder' },
];
const SHUT = [at(178, 40, 40, 30, 14), at(66, 34, 40, 26, 12), at(24, 140, 20, 44), at(104, 108, 40, 22, 8), at(30, 194, 30, 28, -10), at(116, 206, 34, 26, -22), at(92, 292, 40, 24, -8), at(286, 24, 36, 22), at(332, 96, 34, 30), at(328, 138, 26, 30), at(236, 106, 26, 26), at(196, 262, 40, 24), at(262, 280, 44, 26), at(164, 288, 26, 20), at(38, 282, 24, 20, -10), at(332, 52, 28, 24)];
const SQUARES = [{ name: 'Terminal Square', r: at(244, 158, 42, 48) }, { name: 'Court Square', r: at(125, 158, 24, 46) }];
/** Street-level ways over the road (the terminal is one too), as [x, z, length across, width]. */
const BRIDGES = [['North bridge', 219, 66, 30, 12], ['Footbridge', 168, 212, 28, 4], ['South bridge', 129, 282, 30, 12]];
/** Ways down to the road: ramps for cars, and the terminal's own stairs: [name, street end, road end]. */
const DOWN = [['ramp', [254, 34], [231, 34]], ['ramp', [104, 262], [131, 268]], ['stairs', [206, 160], [180, 160]], ['stairs', [150, 160], [180, 164]], ['stairs', [186, 238], [152, 238]]];
const SKYWALKS = [[[216, 183], [232, 205]], [[214, 127], [252, 96], [262, 87]]];
// four, one a corner: a fifth on the south edge reached the terminal well before the rest
const SPAWNS = [['northwest', 14, 18], ['northeast', 346, 18], ['southeast', 346, 306], ['southwest', 12, 296]];
const EXTRACTS = [['North tunnel', 236, 8, true], ['South tunnel', 122, 312, true], ['Old town gate', 12, 112], ['Freight yard', 346, 172]];

// ---------------------------------------------------------------- walks, on two layers
const N = 2, GW = W / N, GD = D / N, C = GW * GD;
const inside = (b, x, z) => { const a = (b.turn * Math.PI) / 180, dx = x - b.x, dz = z - b.z; return Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) <= b.w / 2 && Math.abs(-dx * Math.sin(a) + dz * Math.cos(a)) <= b.d / 2; };
const toLine = (x, z) => Math.min(...CUT.line.slice(1).map(([bx, bz], i) => { const [ax, az] = CUT.line[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); }));
const open = new Uint8Array(2 * C);
for (let i = 0; i < C; i++) {
  const [x, z] = [((i % GW) + 0.5) * N, (Math.floor(i / GW) + 0.5) * N];
  const road = toLine(x, z) < CUT.width / 2;
  const over = BRIDGES.some(([, bx, bz, w, d]) => Math.abs(x - bx) <= w / 2 && Math.abs(z - bz) <= d / 2) || inside(PLACES[0], x, z);
  open[i] = (!road || over) && !SHUT.some((b) => inside(b, x, z)) && !PLACES.slice(1).some((b) => inside(b, x, z)) ? 1 : 0;
  open[C + i] = road ? 1 : 0;
}
const cell = (x, z) => Math.min(GD - 1, Math.floor(z / N)) * GW + Math.min(GW - 1, Math.floor(x / N));
const links = new Map();
for (const [, a, b] of DOWN) { const [i, j] = [cell(...a), C + cell(...b)], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!open[i] || !open[j]) console.log('ramp end blocked', a, b, open[i], open[j]); links.set(i, [...(links.get(i) ?? []), [j, d]]); links.set(j, [...(links.get(j) ?? []), [i, d]]); }
function walk(start) {
  const dist = new Float64Array(2 * C).fill(Infinity), buckets = [[start]];
  dist[start] = 0;
  const reach = (j, d) => { if (d < dist[j] - 1e-9) { dist[j] = d; (buckets[Math.floor(d)] ??= []).push(j); } };
  for (let b = 0; b < buckets.length; b++) for (const i of buckets[b] ?? []) {
    if (Math.floor(dist[i]) !== b) continue;
    const L = i >= C ? C : 0, x = (i - L) % GW, z = Math.floor((i - L) / GW);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const nx = x + dx, nz = z + dz;
      if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= GW || nz >= GD || !open[L + nz * GW + nx] || !open[L + z * GW + nx] || !open[L + nz * GW + x]) continue;
      reach(L + nz * GW + nx, dist[i] + N * Math.hypot(dx, dz));
    }
    for (const [j, d] of links.get(i) ?? []) reach(j, dist[i] + d);
  }
  return dist;
}
const walks = SPAWNS.map(([name, x, z]) => ({ name, dist: walk(cell(x, z)) }));
/** The walk to a building's walls: the nearest street cell round it. */
const toPlace = (dist, b) => { let m = Infinity; const big = { ...b, w: b.w + 5, d: b.d + 5 }; for (let i = 0; i < C; i++) if (dist[i] < m && inside(big, ((i % GW) + 0.5) * N, (Math.floor(i / GW) + 0.5) * N)) m = dist[i]; return m; };
const claims = PLACES.map((p) => { const order = walks.map((s) => ({ s: s.name, d: toPlace(s.dist, p) })).sort((a, b) => a.d - b.d); return { p, order, lead: Math.round(order[1].d - order[0].d) }; });
for (const { p, order } of claims) console.log(`${p.name.padEnd(20)} ${order.map((o) => `${o.s} ${Math.round(o.d)}`).join(', ')}`);
for (const { name, dist } of walks) console.log(`${name}: ${claims.filter((c) => c.order.find((o) => o.s === name).d <= 190).reduce((n, c) => n + c.p.k, 0)}k within 190 m; first to ${claims.filter((c) => c.order[0].s === name).map((c) => `${c.p.name} +${c.lead}`).join(', ') || 'none'}; extracts ${EXTRACTS.map(([e, x, z, low]) => `${e} ${Math.round(dist[(low ? C : 0) + cell(x, z)])}`).join(', ')}`);
for (const [i, a] of walks.entries()) console.log(`${a.name} to the other spawns: ${SPAWNS.filter((_, j) => j !== i).map(([n, x, z]) => `${n} ${Math.round(a.dist[cell(x, z)])}`).join(', ')}`);

// ---------------------------------------------------------------- the sheet
const out = resolve(process.argv[2] ?? 'node_modules/.cache/new-city-plan.png');
const K = 3, M = 40, TOP = 84, px = (x) => M + x * K, py = (z) => TOP + z * K;
const box = (b, st) => `<rect x="${px(b.x - b.w / 2)}" y="${py(b.z - b.d / 2)}" width="${b.w * K}" height="${b.d * K}" transform="rotate(${b.turn} ${px(b.x)} ${py(b.z)})" ${st}/>`;
const T = (x, z, t, size, st = '', dy = 0) => `<text x="${px(x)}" y="${py(z) + dy}" font-size="${size}" text-anchor="middle" ${st}>${t}</text>`;
const path = (pts, st) => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" ${st}/>`;
const B = 'font-weight="700" fill="#fff"';
let s = `<clipPath id="map"><rect x="${px(0)}" y="${py(0)}" width="${W * K}" height="${D * K}"/></clipPath><g clip-path="url(#map)">` + box(at(W / 2, D / 2, W, D), 'fill="#5a5f65"');
s += `<polygon points="${[[0, 0], ...CUT.line, [0, D]].map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="#7a7064"/>`;
for (const q of SQUARES) s += box(q.r, 'fill="#d9cfb8"') + T(q.r.x, q.r.z - q.r.d / 2 + 6, q.name, 10, 'fill="#555" font-weight="700"');
s += path(CUT.line, `stroke="#17191c" stroke-width="${(CUT.width + 3) * K}"`) + path(CUT.line, `stroke="#33373c" stroke-width="${CUT.width * K}"`) + path(CUT.line, 'stroke="#d8b84a" stroke-width="2" stroke-dasharray="12 10"');
for (const b of SHUT) s += box(b, 'fill="#8d9298" stroke="#3a3d41"');
for (const [n, x, z, w, d] of BRIDGES) s += box(at(x, z, w, d), 'fill="#c9c4b8" stroke="#222"') + T(x, z + d / 2 + 5, n, 10, B);
for (const [n, a, b] of DOWN) if (n === 'ramp' || a[1] > 200) s += path([a, b], `stroke="#f0a94a" stroke-width="${n === 'ramp' ? 14 : 8}" opacity=".9"`);
for (const p of PLACES) s += box(p, `fill="${p.major ? '#b8392c' : '#d9822b'}" stroke="#fff" stroke-width="2"`);
for (const k of SKYWALKS) s += path(k, 'stroke="#fff" stroke-width="11"') + path(k, 'stroke="#57b6d9" stroke-width="7"');
for (const p of PLACES) { const words = p.name.length > 12 && p.w < 60 ? p.name.split(' ') : [p.name]; words.forEach((t, i) => (s += T(p.x, p.z, t, p.major ? 14 : 12.5, B, (i - words.length / 2) * 14 + 8))); s += T(p.x, p.z, p.loot, 9.5, 'fill="#fff"', words.length * 7 + 14); }
s += '</g>';
for (const [n, x, z] of EXTRACTS) s += box(at(x, z, 22, 14), 'fill="#52c27a" stroke="#1d6b3a"') + T(x, z, 'EXTRACT', 8.5, 'font-weight="700" fill="#0d3b1e"', 3) + T(x, z + (z < 200 ? 12 : -9), n, 10, B);
for (const [n, x, z] of SPAWNS) s += `<circle cx="${px(x)}" cy="${py(z)}" r="10" fill="#2f86d6" stroke="#fff" stroke-width="2"/>` + `<text x="${px(x)}" y="${py(z) + 25}" font-size="11" text-anchor="${x < 30 ? 'start' : x > 330 ? 'end' : 'middle'}" dx="${x < 30 ? -12 : x > 330 ? 12 : 0}" ${B}>${n}</text>`;
s += T(20, 164, 'OLD TOWN', 15, `fill="#fff" opacity=".6" font-weight="700" transform="rotate(-90 ${px(6)} ${py(164)})"`) ;
const X = px(W) + 36;
let y = TOP + 8;
const line = (t, size = 12.5, st = '', dx = 0) => (s += `<text x="${X + dx}" y="${y}" font-size="${size}" ${st}>${t}</text>`);
const cols = [0, 155, 310, 365, 405];
['Place', 'Its loot', 'Target', 'Key', 'First there (lead)'].forEach((t, i) => line(t, 12.5, 'font-weight="700"', cols[i]));
for (const { p, order, lead } of claims) { y += 28; s += `<rect x="${X - 14}" y="${y - 10}" width="9" height="11" fill="${p.major ? '#b8392c' : '#d9822b'}"/>`; [p.name, p.loot, `${p.k}k`, p.key ? 'yes' : '', `${order[0].s} +${lead} m`].forEach((t, i) => line(t, 12.5, i ? '' : 'font-weight="700"', cols[i])); y += 14; line(p.play, 11, 'fill="#666"'); }
y += 40;
line('Three levels', 14, 'font-weight="700"');
for (const [c, t] of [['#33373c', 'Below: the sunken expressway, jammed with cars. Fast, but watched from above'], ['#d9cfb8', 'Street: two halves, four ways across, the terminal the biggest'], ['#57b6d9', 'Above: glass skywalks from the terminal to the store and the TV station'], ['#f0a94a', 'Ramps and stairs down to the expressway'], ['#8d9298', 'Shut buildings: they shape the streets']]) { y += 21; s += `<rect x="${X}" y="${y - 10}" width="12" height="12" fill="${c}" stroke="#333"/>`; line(t, 12, '', 20); }
const w = X + 560, h = TOP + D * K + 30;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/><text x="${M}" y="34" font-size="21" font-weight="700">A new city map: one sunken road, two halves, three levels, four parties. A proposal; nothing is built.</text><text x="${M}" y="57" font-size="13" fill="#555">${W} x ${D} m, north up. Red major places, orange minor. Old town west of the road, downtown east. Target is unlocked loot a raid.</text>${s}</svg>`;
await heavySlot('new-city-plan');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) } });
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.screenshot({ path: out });
await browser.close();
console.log(out);
