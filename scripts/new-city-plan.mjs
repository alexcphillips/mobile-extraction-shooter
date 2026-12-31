// Calder's replacement, a proposal for the user's review: the same evacuated district, on new streets.
// Nothing is built from it; if it isn't agreed, delete it.
// The idea (the user's call: a city hotspot, not a grid and not one road): a main street that curves away at
// its west end, a shorter second street as wide running south from it, and small streets that loop between
// the two. A garage lies under the plaza, and shut city closes the edge. It prints the walks, the loot near
// each spawn and the long lines at eye height. Map meters, north up.
//
//   node scripts/new-city-plan.mjs [out.png]   (default node_modules/.cache/new-city-plan.png)
//   node scripts/new-city-plan.mjs --measure   (the numbers only, no browser)
//   node scripts/new-city-plan.mjs --spawns    (search the lanes for the fairest five spawns)
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { heavySlot } from './heavy-slot.mjs';

const W = 320, D = 262, NEAR = 130, FAR = 70, N = 2, GW = W / N, GD = D / N, C = GW * GD;
const inR = ([a, b, c, d, turn = 0], x, z) => {
  if (!turn) return x >= a && x < c && z >= b && z < d;
  const t = (turn * Math.PI) / 180, dx = x - (a + c) / 2, dz = z - (b + d) / 2;
  return Math.abs(dx * Math.cos(t) + dz * Math.sin(t)) < (c - a) / 2 && Math.abs(-dx * Math.sin(t) + dz * Math.cos(t)) < (d - b) / 2;
};
/** The wide streets' middle lines: the main street, curving at its west end, and the second street. */
const WIDE = 28;
const CURVE = Array.from({ length: 13 }, (_, i) => { const t = Math.PI + (i * Math.PI) / 24; return [96 + 50 * Math.cos(t), 130 + 50 * Math.sin(t)]; });
/** A smooth sweep from one line to another. */
const sweep = (x0, z0, x1, z1) => Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t * t * (3 - 2 * t)]; });
const STREETS = [[[46, 256], ...CURVE, ...sweep(104, 80, 172, 130), ...sweep(222, 130, 312, 152)], [[186, 131], [186, 256]]];
const toLine = (pts, x, z) => Math.min(...pts.slice(1).map(([bx, bz], i) => { const [ax, az] = pts[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); }));
const onStreet = (x, z) => z < 256 && STREETS.some((pts) => toLine(pts, x, z) < WIDE / 2);
/** Small streets, 8 to 12 m wide, that loop between the wide ones. */
const SMALL = [[36, 6, 166, 20], [62, 6, 72, 68], [112, 20, 122, 68], [156, 6, 166, 48], [156, 34, 222, 48], [212, 34, 222, 60], [58, 154, 121, 165], [108, 144, 121, 252], [120, 187, 174, 197], [44, 241, 256, 252], [198, 188, 256, 198], [246, 140, 256, 252]];
/** Yards and sidewalks. */
const LANES = [[4, 6, 72, 104], [62, 94, 121, 154], [116, 66, 172, 152], [160, 100, 240, 120], [214, 50, 312, 145], [120, 144, 172, 252], [60, 144, 108, 252], [200, 144, 246, 252]];
const PLACES = [
  { name: 'Evacuation terminal', major: true, key: true, r: [160, 48, 214, 110], k: 160, loot: 'military', play: 'between the square and the second street; hall, bus bays at the back, offices above', ways: [[158, 78], [186, 113], [216, 90], [180, 46]] },
  { name: 'Hotel', major: true, key: true, r: [70, 108, 116, 146], k: 140, loot: 'valuables, intel, keys', play: 'inside the curve; lobby, ballroom, suites above', ways: [[94, 106], [118, 128], [92, 149], [67, 132]] },
  { name: 'Police precinct', major: true, key: true, r: [124, 152, 168, 186], k: 120, loot: 'police gear, evidence', play: 'corner of main and second street; cells at the back', ways: [[140, 150], [122, 168], [150, 188], [170, 166]] },
  { name: 'Department store', r: [124, 198, 168, 240], k: 95, loot: 'clothing, bags, rigs', play: 'two floors round an open well', ways: [[170, 220], [122, 224], [140, 196], [150, 242]] },
  { name: 'Offices', r: [122, 22, 154, 64], k: 90, loot: 'electronics, documents', play: 'lobby on the square, two floors over it', ways: [[138, 66], [156, 40], [136, 19]] },
  { name: 'Market hall', r: [72, 20, 112, 62], k: 85, loot: 'food, household', play: 'stalls under a gallery, a door on every street', ways: [[92, 66], [70, 36], [114, 44], [92, 18]] },
  { name: 'Apartments', r: [11, 51, 59, 87, -45], k: 85, loot: 'homes: a bit of all', play: 'follows the curve; shops below, a yard, three stairs', ways: [[51, 85], [55, 49], [21, 55]] },
  { name: 'Clinic', r: [204, 148, 242, 186], k: 85, loot: 'medical', play: 'waiting room, treatment rooms in a loop, pharmacy', ways: [[202, 170], [224, 146], [222, 189]] },
  { name: 'Bank', key: true, r: [236, 82, 298, 112], k: 85, loot: 'cash', play: "Calder's bank, turned a quarter", ways: [[262, 115], [234, 98], [300, 92], [250, 80]] },
  { name: 'Mechanic depot', key: true, r: [64, 166, 96, 240], k: 85, loot: 'industrial', play: "Calder's depot, between two streets", ways: [[59, 190], [59, 226], [80, 164], [80, 242]] },
];
/** Shut buildings standing inside the map. */
const SHUT = [[4, 6, 22, 30], [286, 50, 312, 70], [97, 166, 108, 240], [204, 200, 244, 240], [120, 132, 137, 146], [218, 98, 231, 113], [303, 84, 312, 130]];
const OPEN_YARDS = [{ name: 'Bus lot', r: [224, 52, 284, 74] }, { name: 'Terminal Square', r: [126, 68, 158, 88] }];
const GARAGE = [98, 62, 172, 134];
/** Down to the garage, [name, street end, garage end]. The first is a car ramp; the rest are stairs in the buildings. */
const DOWN = [['ramp', [150, 74], [150, 92]], ['Offices', [138, 66], [138, 66]], ['Hotel', [118, 128], [112, 128]], ['Terminal', [158, 78], [166, 78]], ['Precinct', [140, 150], [150, 132]]];
/** Ways straight from one building to the next, over or through the alley between. */
const JOINS = [[[112, 30], [122, 30]], [[168, 176], [204, 176]]];
/** Cover on the boulevard: few and big. A stalled bus, the army's tents, the ramp's walls, a sidewalk shed. */
const COVER = [
  [84, 66, 87, 81], [97, 79, 100, 94], [40, 118, 52, 121], [48, 104, 60, 107], [32, 146, 47, 149], [45, 156, 60, 159], [32, 184, 47, 187], [45, 194, 60, 197], // main street, west
  [131, 86, 134, 101, 45], [138, 105, 141, 120, 45], [206, 116, 209, 131], [216, 129, 219, 144], [262, 122, 265, 137], [274, 137, 277, 152], // main street, the sweep and east
  [172, 160, 187, 163], [185, 170, 200, 173], [172, 206, 187, 209], [185, 216, 200, 219], // second street
  [62, 34, 68, 37], [66, 46, 72, 49], [100, 6, 103, 14], [148, 246, 151, 252], [140, 241, 143, 247], [206, 241, 209, 247], [212, 246, 215, 252], [108, 200, 115, 203], [114, 212, 121, 215], [246, 202, 252, 205], [250, 214, 256, 217], [84, 154, 87, 161], // small streets
  [58, 148, 70, 151], [100, 146, 103, 154], [66, 94, 69, 106], [130, 72, 138, 78], [236, 54, 239, 66], [252, 58, 255, 70], [102, 92, 105, 108], // yards and the square
];
const SPAWNS = [['northwest', 25, 12], ['north', 155, 12], ['east', 272, 64], ['southeast', 246, 220], ['southwest', 103, 246]];
const EXTRACTS = [['West barrier', 46, 232], ['South barrier', 186, 236], ['East barrier', 303, 150], ['Garage tunnel', 107, 126, true]];

// ---------------------------------------------------------------- walks, on the street and in the garage
const cell = (x, z) => Math.floor(z / N) * GW + Math.floor(x / N);
const solid = (x, z) => !(onStreet(x, z) || [...SMALL, ...LANES].some((r) => inR(r, x, z))) || PLACES.some((p) => inR(p.r, x, z)) || SHUT.some((r) => inR(r, x, z));
const open = new Uint8Array(2 * C);
for (let i = 0; i < C; i++) { const x = ((i % GW) + 0.5) * N, z = (Math.floor(i / GW) + 0.5) * N; open[i] = solid(x, z) ? 0 : 1; open[C + i] = inR(GARAGE, x, z) ? 1 : 0; }
const links = new Map();
const link = (i, j, d) => { for (const [a, b] of [[i, j], [j, i]]) links.set(a, [...(links.get(a) ?? []), [b, d]]); };
for (const [n, a, b] of DOWN) { if (!open[cell(...a)] || !open[C + cell(...b)]) console.log('way down blocked', n); link(cell(...a), C + cell(...b), Math.hypot(a[0] - b[0], a[1] - b[1]) + 8); }
// a building is walked through between any two of its doors
for (const p of PLACES) for (const [i, a] of p.ways.entries()) { if (!open[cell(...a)]) console.log('door blocked', p.name, a); for (const b of p.ways.slice(i + 1)) link(cell(...a), cell(...b), 1.25 * (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]))); }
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
const toPlace = (dist, p) => Math.min(...p.ways.map((w) => dist[cell(...w)]));
if (process.argv.includes('--spawns')) {
  const spots = [];
  for (let z = 12; z < D; z += 13) for (let x = 12; x < W; x += 13) if (open[cell(x, z)] && !onStreet(x, z)) { const dist = walk(cell(x, z)), to = PLACES.map((p) => toPlace(dist, p)); if (Math.min(...to) >= 18) spots.push({ x, z, dist, to }); }
  const gap = spots.map((a) => spots.map((b) => a.dist[cell(b.x, b.z)])), best = [];
  const pick = (from, set) => {
    if (set.length === 5) {
      let apart = Infinity, lead = 0;
      for (const i of set) for (const j of set) if (i !== j) apart = Math.min(apart, gap[i][j]);
      const first = new Set(), loot = set.map((i) => spots[i].to.reduce((n, d, k) => n + (d <= NEAR ? PLACES[k].k : 0), 0));
      PLACES.forEach((p, k) => { const o = [...set].sort((a, b) => spots[a].to[k] - spots[b].to[k]), l = spots[o[1]].to[k] - spots[o[0]].to[k]; if (l >= 10) first.add(o[0]); if (p.major) lead = Math.max(lead, l); });
      best.push({ score: 40 * (5 - first.size) + Math.max(0, lead - 25) * 2 + (Math.max(...loot) - Math.min(...loot)) * 0.3 + Math.max(0, 130 - apart) * 2, apart, lead, first: first.size, loot, at: set.map((i) => [spots[i].x, spots[i].z]) });
      if (best.length > 5000) { best.sort((a, b) => a.score - b.score); best.length = 8; }
      return;
    }
    for (let i = from; i < spots.length; i++) if (set.every((j) => gap[i][j] >= 115)) pick(i + 1, [...set, i]);
  };
  pick(0, []);
  console.log(spots.length, 'spots');
  for (const q of best.sort((a, b) => a.score - b.score).slice(0, 8)) console.log(JSON.stringify(q, (_, v) => (typeof v === 'number' ? Math.round(v) : v)));
  process.exit();
}
const walks = SPAWNS.map(([name, x, z]) => ({ name, dist: walk(cell(x, z)) }));
const claims = PLACES.map((p) => { const order = walks.map((s) => ({ s: s.name, d: toPlace(s.dist, p) })).sort((a, b) => a.d - b.d); return { p, order, lead: Math.round(order[1].d - order[0].d) }; });
const loot = (name) => claims.filter((c) => c.order.find((o) => o.s === name).d <= NEAR).reduce((n, c) => n + c.p.k, 0);
for (const { p, order } of claims) console.log(`${p.name.padEnd(20)} ${order.map((o) => `${o.s} ${Math.round(o.d)}`).join(', ')}`);
for (const { name, dist } of walks) console.log(`${name}: ${loot(name)}k within ${NEAR} m; extracts ${EXTRACTS.map(([e, x, z, low]) => `${e} ${Math.round(dist[(low ? C : 0) + cell(x, z)])}`).join(', ')}; spawns ${SPAWNS.filter(([n]) => n !== name).map(([n, x, z]) => `${n} ${Math.round(dist[cell(x, z)])}`).join(', ')}`);

// ---------------------------------------------------------------- long lines, at eye height
function lines(cover) {
  const grid = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) grid[z * W + x] = solid(x + 0.5, z + 0.5) || (cover && COVER.some((r) => inR(r, x + 0.5, z + 0.5))) ? 1 : 0;
  const wall = (x, z) => x < 0 || z < 0 || x >= W || z >= D || grid[Math.floor(z) * W + Math.floor(x)];
  const all = [];
  for (let z = 1.5; z < D; z += 3) for (let x = 1.5; x < W; x += 3) {
    if (wall(x, z)) continue;
    let top = [0];
    for (let a = 0; a < 48; a++) { const dx = Math.cos((a * Math.PI) / 24), dz = Math.sin((a * Math.PI) / 24); let d = 0; while (!wall(x + dx * d, z + dz * d)) d++; if (d > top[0]) top = [d, Math.round(x), Math.round(z), a * 7.5]; }
    all.push(top);
  }
  all.sort((a, b) => b[0] - a[0]);
  return { share: Math.round((100 * all.filter((q) => q[0] >= FAR).length) / all.length), top: all[0][0], worst: all.filter((q, i) => !all.slice(0, i).some((o) => Math.hypot(o[1] - q[1], o[2] - q[2]) < 20)).slice(0, 8) };
}
const SEEN = lines(true), BARE = lines(false);
console.log('lines', SEEN.share, '%; without cover', BARE.share, '%;', JSON.stringify(SEEN.worst));

// ---------------------------------------------------------------- the sheet
const out = resolve(process.argv[2] ?? 'node_modules/.cache/new-city-plan.png');
const K = 4, M = 40, TOP = 84, px = (x) => M + x * K, py = (z) => TOP + z * K;
const box = ([a, b, c, d, turn = 0], st) => `<rect transform="rotate(${turn} ${px((a + c) / 2)} ${py((b + d) / 2)})" x="${px(a)}" y="${py(b)}" width="${(c - a) * K}" height="${(d - b) * K}" ${st}/>`;
const T = (x, z, t, size, st = '', dy = 0) => `<text x="${px(x)}" y="${py(z) + dy}" font-size="${size}" text-anchor="middle" ${st}>${t}</text>`;
const B = 'font-weight="700" fill="#fff"';
let s = box([0, 0, W, D], 'fill="#8d9298"');
for (const r of LANES) s += box(r, 'fill="#b9b5aa"');
for (const r of SMALL) s += box(r, 'fill="#737980"');
s += `<clipPath id="end"><rect x="0" y="0" width="9999" height="${py(256)}"/></clipPath>`;
for (const pts of STREETS) s += `<polyline clip-path="url(#end)" points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" stroke="#474c52" stroke-width="${WIDE * K}"/>`;
s += T(46, 214, 'MAIN STREET', 12, `fill="#c9ccd0" font-weight="700" transform="rotate(-90 ${px(46)} ${py(214)})"`) + T(186, 200, 'SECOND STREET', 12, `fill="#c9ccd0" font-weight="700" transform="rotate(-90 ${px(186)} ${py(200)})"`);
for (const q of OPEN_YARDS) s += box(q.r, 'fill="#d9cfb8"') + T((q.r[0] + q.r[2]) / 2, q.r[1] + 5, q.name, 11, 'fill="#555" font-weight="700"');
for (const r of SHUT) s += box(r, 'fill="#8d9298" stroke="#3a3d41"');
for (const r of COVER) s += box(r, 'fill="#e0c23c"');
s += `<polygon points="${px(147)},${py(75)} ${px(153)},${py(75)} ${px(153)},${py(93)} ${px(147)},${py(93)}" fill="#f0a94a"/>` + T(150, 85, 'ramp', 11, 'font-weight="700" fill="#4a2c05"');
for (const p of PLACES) {
  const [a, b, c, d] = p.r, x = (a + c) / 2, z = (b + d) / 2, words = p.name.length > 12 && c - a < 60 ? p.name.split(' ') : [p.name];
  s += box(p.r, `fill="${p.major ? '#b8392c' : '#d9822b'}" stroke="#fff" stroke-width="2"`);
  words.forEach((t, i) => (s += T(x, z, t, p.major ? 15 : 13, B, (i - words.length / 2) * 15 + 8)));
  s += T(x, z, p.loot, 10.5, 'fill="#fff"', words.length * 7 + 15);
  for (const [i, j] of p.ways) s += box([i - 1.5, j - 1.5, i + 1.5, j + 1.5], 'fill="#fff" stroke="#222"');
}
for (const [[a, b], [c]] of JOINS) s += box([a - 1, b - 2, c + 1, b + 2], 'fill="#57b6d9" stroke="#fff"');
s += box(GARAGE, 'fill="none" stroke="#111" stroke-width="3" stroke-dasharray="10 7"') + T(112, 84, 'garage below', 11, 'fill="#fff" font-style="italic"');
for (const [n, x, z] of EXTRACTS) s += box([x - 8, z - 5, x + 8, z + 5], 'fill="#52c27a" stroke="#1d6b3a"') + T(x, z, 'EXTRACT', 9, 'font-weight="700" fill="#0d3b1e"', -2) + T(x, z, n, 8.5, 'fill="#0d3b1e"', 10);
for (const [n, x, z] of SPAWNS) s += `<circle cx="${px(x)}" cy="${py(z)}" r="11" fill="#2f86d6" stroke="#fff" stroke-width="2"/>` + `<text x="${px(x) + 16}" y="${py(z) + 5}" font-size="12.5" font-weight="700" fill="#123">${n}</text>`;
let y = TOP + D * K + 40, X = M;
const line = (t, size = 12.5, st = '', dx = 0) => (s += `<text x="${X + dx}" y="${y}" font-size="${size}" ${st}>${t}</text>`);
const cols = [0, 150, 300, 350, 390, 530], top = y;
['Place', 'Its loot', 'Target', 'Key', 'First there (lead)', 'Play'].forEach((t, i) => line(t, 12.5, 'font-weight="700"', cols[i]));
for (const { p, order, lead } of claims) { y += 21; [p.name, p.loot, `${p.k}k`, p.key ? 'yes' : '', `${order[0].s} +${lead} m`, p.play].forEach((t, i) => line(t, 12, i ? '' : 'font-weight="700"', cols[i])); }
y += 32;
line(`Long lines: ${SEEN.share}% of outdoor spots see ${FAR} m or more (${BARE.share}% with no cover at all). Longest ${SEEN.top} m.`, 12.5, 'font-weight="700"');
X = M + 1000; y = top;
const cols2 = [0, 90, 190];
['Spawn', `Loot in ${NEAR} m`, 'Terminal'].forEach((t, i) => line(t, 12.5, 'font-weight="700"', cols2[i]));
for (const { name, dist } of walks) { y += 19; [name, `${loot(name)}k`, `${Math.round(toPlace(dist, PLACES[0]))} m`].forEach((t, i) => line(t, 12, '', cols2[i])); }
y += 12;
for (const [c, t] of [['#8d9298', 'Shut city, the edge of the map'], ['#737980', 'Small streets'], ['#b9b5aa', 'Yards and sidewalks'], ['#57b6d9', 'Building to building'], ['#e0c23c', 'Cover on the street'], ['#fff', 'Doors']]) { y += 19; s += `<rect x="${X}" y="${y - 10}" width="12" height="12" fill="${c}" stroke="#333"/>`; line(t, 12, '', 20); }
const w = M * 2 + W * K, h = top + 290;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/><text x="${M}" y="34" font-size="21" font-weight="700">Calder's replacement: a curved main street, a second wide street, small streets between</text><text x="${M}" y="57" font-size="13" fill="#555">${W} x ${D} m, north up. Five parties. Red major places, orange minor. Target is unlocked loot a raid. A proposal; nothing is built.</text>${s}</svg>`;
if (process.argv.includes('--measure')) process.exit();
await heavySlot('new-city-plan');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: w, height: h } });
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.screenshot({ path: out });
await browser.close();
console.log(out);
