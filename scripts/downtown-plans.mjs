// Three layouts for the new downtown map, drawn from a picture the user liked: a headquarters in the middle,
// a fountain plaza below it, angled streets and small places packed round them. Proposals for the user's
// review; nothing is built from them, so delete the ones that aren't picked. Bones only: no cover, no doors.
// It checks that no building stands on a street or another building, and prints the walks and the loot near
// each start. Map meters, north up.
//
//   node scripts/downtown-plans.mjs [out-folder]   (default node_modules/.cache; writes downtown-a, -b and -c.png)
//   node scripts/downtown-plans.mjs --measure      (the numbers only, no browser)
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { heavySlot } from './heavy-slot.mjs';

const KINDS = { nightlife: '#c2389a', military: '#66753f', police: '#3b62a8', valuables: '#8453b0', electronics: '#1f8f8f', industrial: '#c46f1f', food: '#a87c2c', clothing: '#b85f7c', mixed: '#5f7f9c' };
const R = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
/** A place: name, corners, what it pays in, target in thousands, main place. */
const P = (name, pts, kind, k, main) => ({ name, pts, kind, k, main });
const shut = (pts) => ({ pts, shut: true });
const near = 140;

const PLANS = [
  {
    id: 'a', title: 'A. Close to the picture', note: 'Headquarters in the middle, plaza below it, small places on every side.', W: 384, D: 258,
    edge: [[28, 8], [324, 8], [374, 40], [378, 112], [374, 250], [14, 250], [10, 180], [12, 82], [22, 66]],
    streets: [[[[10, 76], [110, 76], [200, 78], [250, 88], [330, 100], [378, 106]], 14], [[[198, 8], [198, 80]], 20], [[[106, 76], [106, 250]], 14], [[[232, 84], [232, 178]], 16], [[[106, 178], [232, 178], [318, 174], [352, 142], [354, 103]], 14], [[[322, 172], [322, 250]], 10], [[[10, 178], [106, 178]], 8]],
    plazas: [R(114, 186, 182, 248), R(90, 12, 110, 66)], greens: [R(116, 188, 140, 206), R(158, 188, 181, 206), R(116, 228, 140, 247), R(158, 228, 181, 247), R(94, 16, 106, 36)], fountains: [[149, 217, 8]],
    yard: [[212, 12], [320, 12], [364, 42], [366, 90], [330, 88], [250, 76], [212, 68]],
    places: [
      P('Coffee shop', R(60, 12, 88, 38), 'food', 20), P('Clothing store', R(60, 41, 88, 66), 'clothing', 35), P('Bar', R(112, 12, 150, 42), 'nightlife', 35), P('Convenience store', R(112, 45, 150, 66), 'food', 30), P('Arcade hall', R(153, 12, 184, 40), 'electronics', 30), shut(R(153, 43, 184, 66)), shut([[30, 12], [57, 12], [57, 66], [27, 66]]),
      P('Construction site', R(222, 18, 296, 58), 'industrial', 110, 1), P('Nightclub', R(54, 88, 96, 126), 'nightlife', 60, 1), shut([[16, 92], [51, 88], [51, 112], [32, 126], [16, 126]]),
      P('Restaurant', R(42, 130, 96, 150), 'food', 30), P('Hardware store', R(42, 153, 96, 172), 'industrial', 50), P('Pawn shop', R(14, 130, 39, 172), 'valuables', 35), P('Police station', R(16, 184, 66, 246), 'police', 90, 1), P('Gym', R(69, 184, 97, 212), 'clothing', 20), P('Radio station', R(69, 215, 97, 246), 'electronics', 40),
      P('Voltex headquarters', [[122, 94], [146, 90], [216, 94], [216, 150], [200, 150], [200, 162], [138, 162], [138, 150], [122, 150]], 'electronics', 140, 1), P('Bookstore', R(186, 192, 208, 226), 'mixed', 25),
      P('Central bank', [[246, 102], [296, 112], [296, 160], [246, 160]], 'valuables', 100, 1), P('Courier depot', [[299, 112], [330, 117], [338, 125], [338, 137], [316, 160], [299, 160]], 'electronics', 40), P('Hotel', R(214, 190, 278, 246), 'valuables', 90, 1), P('Hotel lounge', R(281, 190, 314, 246), 'nightlife', 35), P('Jewelry store', R(332, 186, 368, 210), 'valuables', 45), P('Cafe', R(332, 213, 368, 246), 'food', 20),
    ],
    basement: R(238, 98, 300, 172), exits: [['North', 198, 14], ['East', 368, 105], ['West', 18, 178], ['South', 322, 243]], starts: [[24, 76], [198, 34], [352, 64], [362, 172], [198, 240], [104, 240]],
  },
  {
    id: 'b', title: 'B. The diagonal', note: 'One avenue cuts across the city on an angle, making wedge-shaped buildings and a triangular garden.', W: 384, D: 258,
    edge: [[14, 8], [340, 8], [374, 32], [374, 250], [30, 250], [10, 230], [10, 14]],
    streets: [[[[10, 66], [374, 66]], 14], [[[20, 66], [374, 232.4]], 18], [[[190, 8], [190, 250]], 16], [[[322, 66], [322, 208]], 14], [[[10, 172], [190, 172]], 12]],
    plazas: [[[204, 141], [312, 141], [312, 190]], [[140, 146], [180, 163], [140, 163]]], greens: [[[212, 143], [250, 143], [250, 156]], [[288, 143], [310, 143], [310, 183], [288, 172]]], fountains: [[270, 154, 7]],
    yard: [[202, 12], [338, 12], [370, 34], [370, 56], [202, 56]],
    places: [
      P('Coffee shop', R(18, 12, 46, 33), 'food', 20), P('Clothing store', R(18, 36, 46, 57), 'clothing', 35), P('Bar', R(49, 12, 84, 57), 'nightlife', 40), P('Arcade hall', R(87, 12, 116, 57), 'electronics', 30), shut(R(119, 12, 144, 57)), P('Convenience store', R(147, 12, 180, 57), 'food', 30),
      P('Construction site', R(212, 16, 292, 50), 'industrial', 110, 1), P('Jewelry store', [[80, 76], [117, 76], [117, 96], [80, 79]], 'valuables', 45), P('Central bank', [[120, 76], [179, 76], [179, 126], [120, 98]], 'valuables', 100, 1),
      P('Voltex headquarters', R(204, 78, 310, 136), 'electronics', 140, 1), P('Cafe', R(332, 78, 370, 102), 'food', 20), P('Radio station', R(332, 105, 370, 140), 'electronics', 40), P('Restaurant', [[332, 143], [370, 143], [370, 208], [332, 192]], 'food', 35),
      P('Nightclub', [[14, 82], [52, 100], [52, 130], [14, 130]], 'nightlife', 60, 1), P('Gym', R(14, 133, 52, 163), 'clothing', 20), P('Hardware store', [[55, 102], [95, 121], [95, 163], [55, 163]], 'industrial', 50), P('Pawn shop', [[98, 122], [136, 140], [136, 163], [98, 163]], 'valuables', 35),
      P('Police station', R(32, 181, 80, 246), 'police', 90, 1), shut(R(14, 181, 29, 228)), P('Courier depot', R(83, 181, 128, 246), 'electronics', 40), P('Bookstore', R(131, 181, 179, 210), 'mixed', 25), P('Record store', R(131, 213, 179, 246), 'electronics', 25),
      P('Hotel', [[201, 170], [262, 199], [262, 246], [201, 246]], 'valuables', 90, 1), P('Hotel lounge', [[265, 200], [312, 222], [312, 246], [265, 246]], 'nightlife', 35), shut([[315, 224], [358, 244], [356, 246], [315, 246]]),
    ],
    basement: R(112, 72, 184, 112), exits: [['North', 190, 14], ['East', 364, 66], ['Southeast', 362, 226], ['West', 18, 172]], starts: [[14, 64], [190, 40], [350, 62], [326, 194], [190, 240], [60, 172]],
  },
  {
    id: 'c', title: 'C. The riverwalk', note: 'A river splits the map. Both banks are for walking, lined with nightlife, and three bridges cross it.', W: 384, D: 312,
    edge: [[28, 8], [334, 8], [374, 34], [374, 304], [10, 304], [10, 80], [22, 60]],
    river: { line: [[0, 194], [80, 190], [150, 206], [230, 214], [300, 200], [384, 190]], water: 26, walk: 52 },
    bridges: [['Road bridge', 103, 14], ['Footbridge', 219, 8], ['East bridge', 292, 10]],
    streets: [[[[10, 70], [200, 70], [374, 84]], 14], [[[196, 8], [196, 72]], 18], [[[103, 70], [103, 296]], 14], [[[219, 72], [219, 296]], 12], [[[292, 78], [292, 296]], 10], [[[10, 295], [374, 295]], 14]],
    plazas: [[[116, 145], [208, 145], [208, 184], [150, 179], [116, 171]], R(60, 226, 93, 284), R(90, 12, 108, 60)], greens: [[[118, 147], [146, 147], [146, 174], [118, 168]], [[180, 147], [207, 147], [207, 181], [180, 178]]], fountains: [[163, 160, 7]],
    yard: [[210, 12], [332, 12], [370, 36], [370, 72], [210, 58]],
    places: [
      P('Coffee shop', R(60, 12, 87, 35), 'food', 20), P('Clothing store', R(60, 38, 87, 60), 'clothing', 35), P('Convenience store', R(111, 12, 146, 60), 'food', 35), P('Pawn shop', R(149, 12, 184, 60), 'valuables', 35), shut([[30, 12], [57, 12], [57, 60], [26, 60]]),
      P('Construction site', R(220, 16, 292, 52), 'industrial', 110, 1), P('Karaoke bar', R(14, 80, 41, 118), 'nightlife', 25), P('Arcade hall', R(14, 121, 41, 162), 'electronics', 35), P('Nightclub', R(44, 80, 93, 122), 'nightlife', 60, 1), P('River restaurant', R(44, 125, 93, 160), 'food', 40),
      P('Voltex headquarters', R(118, 82, 206, 141), 'electronics', 140, 1), P('Central bank', R(230, 90, 284, 134), 'valuables', 100, 1), P('Jazz club', R(230, 137, 284, 174), 'nightlife', 40), P('Jewelry store', R(300, 94, 332, 126), 'valuables', 45), P('Cafe', R(300, 129, 332, 166), 'food', 20), P('Boat repair yard', R(335, 96, 370, 160), 'industrial', 60),
      P('Brewery', R(14, 226, 57, 284), 'nightlife', 45), P('Comedy club', R(113, 236, 148, 284), 'nightlife', 35), P('Bookstore', R(151, 240, 178, 284), 'mixed', 25), P('Bowling alley', R(181, 246, 210, 284), 'electronics', 35), P('Hotel', R(228, 246, 284, 284), 'valuables', 90, 1), P('Cocktail bar', R(300, 232, 326, 284), 'nightlife', 35), P('Police station', R(329, 226, 370, 284), 'police', 90, 1),
    ],
    basement: R(224, 86, 290, 142), exits: [['North', 196, 14], ['East', 364, 83], ['West', 18, 293], ['Southeast', 364, 295]], starts: [[18, 72], [196, 40], [354, 78], [350, 293], [162, 293], [24, 288]],
    spots: [['Night market', 76, 252, 'food', 25], ['Party boat', 255, 210, 'nightlife', 20], ['Live music stage', 172, 232, 'electronics', 10]],
  },
];

// ---------------------------------------------------------------- the checks and the walks
const inside = (pts, x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };
const toLine = (pts, x, z) => Math.min(...pts.slice(1).map(([bx, bz], i) => { const [ax, az] = pts[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); }));
const riverAt = (m, x) => { const L = m.river.line, i = Math.max(1, L.findIndex(([a]) => a >= x)); const [a, b] = L[i - 1], [c, d] = L[i]; return b + ((d - b) * (x - a)) / (c - a); };
function measure(m) {
  const N = 2, GW = m.W / N, GD = m.D / N, C = GW * GD, open = new Uint8Array(C), owner = new Int16Array(C).fill(-1), bad = {};
  const mid = (i) => [((i % GW) + 0.5) * N, (Math.floor(i / GW) + 0.5) * N], cell = (x, z) => Math.floor(z / N) * GW + Math.floor(x / N);
  for (let i = 0; i < C; i++) {
    const [x, z] = mid(i), wet = m.river && toLine(m.river.line, x, z) < m.river.water / 2 && !m.bridges.some(([, bx, w]) => Math.abs(x - bx) < w / 2);
    const on = m.places.map((p, k) => (inside(p.pts, x, z) ? k : -1)).filter((k) => k >= 0);
    if (on.length) { const n = m.places[on[0]].name ?? 'shut'; if (on.length > 1) bad[`${n} overlaps ${m.places[on[1]].name ?? 'shut'}`] = 1 + (bad[`${n} overlaps ${m.places[on[1]].name ?? 'shut'}`] ?? 0); if (m.streets.some(([l, w]) => toLine(l, x, z) < w / 2) || (m.river && toLine(m.river.line, x, z) < m.river.walk / 2)) bad[`${n} stands on a street`] = 1 + (bad[`${n} stands on a street`] ?? 0); if (!inside(m.edge, x, z)) bad[`${n} is past the edge`] = 1 + (bad[`${n} is past the edge`] ?? 0); owner[i] = on[0]; }
    open[i] = inside(m.edge, x, z) && !on.length && !wet ? 1 : 0;
  }
  const doors = m.places.map(() => []);
  for (let i = 0; i < C; i++) if (open[i]) for (const j of [i - 1, i + 1, i - GW, i + GW]) if (owner[j] >= 0) doors[owner[j]].push(i);
  const walk = (x, z) => {
    const dist = new Float64Array(C).fill(Infinity), buckets = [[cell(x, z)]];
    if (!open[cell(x, z)]) console.log(m.id, 'start blocked', x, z);
    dist[cell(x, z)] = 0;
    for (let b = 0; b < buckets.length; b++) for (const i of buckets[b] ?? []) if (Math.floor(dist[i]) === b) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const j = i + dz * GW + dx;
      if (!open[j] || !open[i + dx] || !open[i + dz * GW]) continue;
      const d = dist[i] + N * Math.hypot(dx, dz);
      if (d < dist[j] - 1e-9) { dist[j] = d; (buckets[Math.floor(d)] ??= []).push(j); }
    }
    return dist;
  };
  const starts = m.starts.map(([x, z]) => walk(x, z)), hq = m.places.findIndex((p) => p.name?.startsWith('Voltex'));
  const to = (dist, k) => doors[k].reduce((n, i) => Math.min(n, dist[i]), Infinity);
  for (const [n, x, z] of [...m.exits, ...(m.spots ?? [])]) if (!open[cell(x, z)] && n !== 'Party boat') console.log(m.id, 'blocked', n);
  for (const [k, v] of Object.entries(bad)) if (v > 1) console.log(m.id, k, `${v * 4} m2`);
  m.places.forEach((p, k) => { if (!p.shut && to(starts[0], k) === Infinity) console.log(m.id, 'no way to', p.name); });
  return starts.map((dist, i) => ({ loot: m.places.reduce((n, p, k) => n + (!p.shut && to(dist, k) <= near ? p.k : 0), 0), hq: Math.round(to(dist, hq)), door: Math.round(Math.min(...m.places.map((p, k) => (p.shut ? Infinity : to(dist, k))))), next: Math.round(Math.min(...m.starts.filter((_, j) => j !== i).map(([x, z]) => dist[cell(x, z)]))) }));
}
for (const m of PLANS) { m.stats = measure(m); console.log(m.id, `${m.places.filter((p) => !p.shut).length} places;`, m.stats.map((q, i) => `${i + 1}: ${q.loot}k, hq ${q.hq}, place ${q.door}, start ${q.next}`).join(' | ')); }
if (process.argv.includes('--measure')) process.exit();

// ---------------------------------------------------------------- the sheets, in the picture's night colors
const K = 4, M = 40, TOP = 84, px = (x) => M + x * K, py = (z) => TOP + z * K, pt = (pts) => pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ');
const T = (x, z, t, size, st = '', dy = 0) => `<text x="${px(x)}" y="${py(z) + dy}" font-size="${size}" text-anchor="middle" ${st}>${t}</text>`;
const B = 'font-weight="700" fill="#fff"';
function sheet(m) {
  const poly = (pts, st) => `<polygon points="${pt(pts)}" ${st}/>`, line = (pts, w, c, more = '') => `<polyline points="${pt(pts)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${more}/>`;
  const tree = (x, z, r = 2) => `<circle cx="${px(x)}" cy="${py(z)}" r="${r * K}" fill="#4d8a4b" stroke="#2c5530"/>`;
  let s = `<rect width="100%" height="100%" fill="#121417"/><clipPath id="e">${poly(m.edge, '')}</clipPath>` + poly(m.edge, 'fill="#5a5c60" stroke="#e8e8e8" stroke-width="5"') + '<g clip-path="url(#e)">';
  for (const [l, w] of m.streets) s += line(l, w * K, '#26292e');
  for (const [l, w] of m.streets) if (w >= 12) s += line(l, 1.5, '#c9a93f', 'stroke-dasharray="12 12"');
  for (const q of m.plazas) s += poly(q, 'fill="#a79b83"');
  s += poly(m.yard, 'fill="#8b7546" stroke="#e0b040" stroke-width="3" stroke-dasharray="12 7"');
  if (m.river) {
    const { line: l, water, walk } = m.river;
    s += line(l, walk * K, '#8d6b4a') + line(l, (water + 2) * K, '#e9d9b0') + line(l, water * K, '#1f5f86') + line(l, 2, '#5fa3c7', 'stroke-dasharray="30 26"');
    for (const [n, x, w] of m.bridges) { const z = riverAt(m, x); s += poly(R(x - w / 2, z - 17, x + w / 2, z + 17), `fill="${n === 'Footbridge' ? '#c8b48c' : '#3a3e45'}" stroke="#eee" stroke-width="2"`) + `<text x="${px(x)}" y="${py(z)}" font-size="10.5" text-anchor="middle" ${B} transform="rotate(-90 ${px(x)} ${py(z)})" dy="4">${n}</text>`; }
    for (let x = 16; x < 372; x += 14) if (!m.bridges.some(([, bx, w]) => Math.abs(bx - x) < w / 2 + 4)) { const z = riverAt(m, x); s += `<circle cx="${px(x)}" cy="${py(z - 15)}" r="4" fill="#ffd97a"/><circle cx="${px(x)}" cy="${py(z + 15)}" r="4" fill="#ffd97a"/>` + tree(x + 6, z - 23, 1.3) + tree(x + 6, z + 23, 1.3); }
    s += T(50, riverAt(m, 50) - 19, 'NORTH RIVERWALK', 11, 'fill="#ffe9bd" font-weight="700"', 4) + T(50, riverAt(m, 50) + 20, 'SOUTH RIVERWALK', 11, 'fill="#ffe9bd" font-weight="700"', 4);
    s += `<rect x="${px(240)}" y="${py(206)}" width="${30 * K}" height="${7 * K}" rx="14" fill="#f3efe6" stroke="${KINDS.nightlife}" stroke-width="4"/>` + T(255, 209.5, 'Party boat', 11, 'font-weight="700" fill="#222"', 4);
  }
  for (const q of m.greens) { s += poly(q, 'fill="#5f8f55"'); const xs = q.map((a) => a[0]), zs = q.map((a) => a[1]); for (let x = Math.min(...xs) + 5; x < Math.max(...xs); x += 9) for (let z = Math.min(...zs) + 4; z < Math.max(...zs); z += 9) if (inside(q, x, z)) s += tree(x, z); }
  for (const [x, z, r] of m.fountains) s += `<circle cx="${px(x)}" cy="${py(z)}" r="${r * K}" fill="#5fb4d6" stroke="#fff" stroke-width="3"/>`;
  for (const p of m.places) {
    s += poly(p.pts, p.shut ? 'fill="#3b3836" stroke="#6b6560" stroke-width="2"' : `fill="${KINDS[p.kind]}" stroke="#f4e3bd" stroke-width="2"`);
    const xs = p.pts.map((a) => a[0]), zs = p.pts.map((a) => a[1]), cx = p.pts.length === 4 ? xs.reduce((a, b) => a + b) / 4 : (Math.min(...xs) + Math.max(...xs)) / 2, cz = p.pts.length === 4 ? zs.reduce((a, b) => a + b) / 4 : (Math.min(...zs) + Math.max(...zs)) / 2;
    if (p.shut) { s += T(cx, cz, 'shut', 11, 'fill="#9a938c" font-style="italic"', 4); continue; }
    const size = p.main ? 15 : 12, rows = [], wide = (Math.max(...xs) - Math.min(...xs)) * K;
    for (const t of p.name.split(' ')) { if (rows.length && (rows.at(-1) + ' ' + t).length * size * 0.58 < wide - 10) rows[rows.length - 1] += ' ' + t; else rows.push(t); }
    rows.forEach((t, i) => (s += T(cx, cz, t, size, B, (i - (rows.length - 1) / 2) * (size + 2) + 5)));
  }
  s += `<polygon points="${pt(m.basement)}" fill="none" stroke="#d9b8ff" stroke-width="3" stroke-dasharray="9 7"/>` + T((m.basement[0][0] + m.basement[1][0]) / 2, m.basement[2][1], 'bank basement', 11, 'fill="#d9b8ff" font-weight="700"', -5);
  for (const [n, x, z, kind] of m.spots ?? []) if (n !== 'Party boat') s += poly(R(x - 2.5, z - 2.5, x + 2.5, z + 2.5), `fill="${KINDS[kind]}" stroke="#fff" stroke-width="2"`) + T(x, z + 6.5, n, 11.5, B);
  s += '</g>';
  for (const [n, x, z] of m.exits) s += poly(R(x - 9, z - 4.5, x + 9, z + 4.5), 'fill="#3fc46c" stroke="#0f4022" stroke-width="2"') + T(x, z, 'EXTRACT', 9, 'font-weight="700" fill="#06210f"', -2) + T(x, z, n, 9.5, 'fill="#06210f"', 10);
  m.starts.forEach(([x, z], i) => (s += `<circle cx="${px(x)}" cy="${py(z)}" r="13" fill="#2f86d6" stroke="#fff" stroke-width="2"/>` + T(x, z, i + 1, 14, B, 5)));
  const y0 = TOP + m.D * K + 34;
  let y = y0;
  const say = (x, t, st = 'fill="#ddd"', size = 12.5) => (s += `<text x="${x}" y="${y}" font-size="${size}" ${st}>${t}</text>`);
  say(M, 'What each kind of place pays', B);
  for (const [kind, c] of Object.entries(KINDS)) { const all = [...m.places.filter((p) => p.kind === kind), ...(m.spots ?? []).filter((q) => q[3] === kind).map((q) => ({ name: q[0], k: q[4] }))]; if (!all.length) continue; y += 20; s += `<rect x="${M}" y="${y - 10}" width="12" height="12" fill="${c}"/>`; say(M + 20, kind, B); say(M + 110, `${all.reduce((n, p) => n + p.k, 0)}k`); say(M + 160, all.map((p) => p.name.toLowerCase()).join(', ')); }
  const end = y;
  y = y0; const X = M + 1050;
  ['Start', `Loot in ${near} m`, 'To Voltex', 'Next start'].forEach((t, i) => say(X + [0, 60, 180, 280][i], t, B));
  m.stats.forEach((q, i) => { y += 20; [i + 1, `${q.loot}k`, `${q.hq} m`, `${q.next} m`].forEach((t, j) => say(X + [0, 60, 180, 280][j], t)); });
  const w = M * 2 + m.W * K, h = Math.max(end, y) + 30;
  return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Helvetica">${s}<text x="${M}" y="36" font-size="23" ${B}>${m.title}</text><text x="${M}" y="60" font-size="14" fill="#bbb">${m.note} ${m.W - 20} x ${m.D - 8} m, north up. Bones only; nothing is built.</text></svg>` };
}
const folder = resolve(process.argv[2] ?? 'node_modules/.cache');
await heavySlot('downtown-plans');
const browser = await chromium.launch();
await Promise.all(PLANS.map(async (m) => {
  const { w, h, svg } = sheet(m), page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  await page.screenshot({ path: `${folder}/downtown-${m.id}.png` });
  console.log(`${folder}/downtown-${m.id}.png`);
}));
await browser.close();
