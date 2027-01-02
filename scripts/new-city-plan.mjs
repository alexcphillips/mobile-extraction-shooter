// A new downtown map to replace Calder, a proposal for the user's review. Nothing is built from it; if it
// isn't agreed, delete it.
// The idea (the user's calls): a real downtown. A few huge shared buildings, each holding many small places
// side by side with passages through; only the Voltex building stands alone. Plazas, gardens and a street for
// walking lie between, with tiny spots on them. A main street runs straight and curves south at its west end.
// Six parties. This is the bones: no cover and no sightline work yet, and the names are placeholders. It
// prints the walks and the loot near each spawn. Map meters, north up.
//
// Decided with the user, for the build (not drawn):
// - Towers: each shared building is a low base with sealed towers of unlike heights over it; only the low
//   floors open. Voltex and the hotel are the two you can tell from anywhere.
// - The city goes on past the edge: streets run on behind the barriers, with more towers beyond.
// - Buildings stand right at the sidewalk except at the open areas kept on purpose (the parking lot, the
//   forecourt, the front steps, the gardens, the courtyard, the walking street).
// - The west edge is made of buildings: their back walls are the edge of the map, with no way behind them.
// - Street furniture goes where a real street has it. It isn't placed to block sightlines.
// - The bank's basement and the garage are walled apart; only the bank job event may blow a hole between them.
//
//   node scripts/new-city-plan.mjs [out.png]   (default node_modules/.cache/new-city-plan.png)
//   node scripts/new-city-plan.mjs --measure   (the numbers only, no browser)
//   node scripts/new-city-plan.mjs --spawns    (search for the fairest six spawns)
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { heavySlot } from './heavy-slot.mjs';

const W = 380, D = 286, NEAR = 140, N = 2, GW = W / N, GD = D / N, C = GW * GD;
const inR = ([a, b, c, d], x, z) => x >= a && x < c && z >= b && z < d;
const WIDE = 28;
const CURVE = Array.from({ length: 17 }, (_, i) => { const t = Math.PI + (i * Math.PI) / 32; return [110 + 56 * Math.cos(t), 196 + 56 * Math.sin(t)]; });
const MAIN = [[54, 280], ...CURVE, [372, 140]];
const toLine = (pts, x, z) => Math.min(...pts.slice(1).map(([bx, bz], i) => { const [ax, az] = pts[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); }));
/** The street for walking, with trees and cafe seating. */
const WALK = [214, 154, 241, 280];
const SMALL = [[16, 8, 372, 20], [68, 252, 372, 264], [159, 154, 168, 264], [357, 154, 372, 264], [121, 8, 129, 126], [354, 8, 372, 126]];
/** All the ground you can stand on, buildings aside. */
const GROUND = [[16, 8, 372, 127], [16, 126, 110, 172], [16, 172, 50, 196], [16, 196, 41, 270], [66, 153, 372, 264], WALK];
/** What a place pays in, and its color on the sheet. */
const KINDS = { military: '#5d6b3a', police: '#34568b', valuables: '#7a4e9c', electronics: '#1f8a8a', industrial: '#c06a1c', medical: '#c23b4b', food: '#a8782a', clothing: '#b0568c' };
/** The shared buildings: their walls, and the passages cut through them. */
const BLOCKS = [
  { name: 'Garage block', parts: [[16, 26, 64, 122]], cuts: [[16, 62, 64, 66], [40, 66, 44, 122]] },
  { name: 'West block', parts: [[16, 172, 37, 270]], cuts: [[16, 194, 37, 198], [16, 236, 37, 240], [16, 252, 37, 256]] },
  { name: 'Terminal block', parts: [[132, 24, 216, 94]], cuts: [[172, 24, 176, 94], [132, 58, 216, 62]] },
  { name: 'Hotel block', parts: [[74, 186, 102, 246], [102, 222, 138, 246], [138, 158, 158, 246]], cuts: [[74, 218, 102, 222], [138, 214, 158, 218]] },
  { name: 'City block', parts: [[170, 186, 212, 246]], cuts: [[186, 186, 190, 246]] },
  { name: 'The arcade', parts: [[244, 158, 352, 248]], cuts: [[298, 158, 302, 248], [244, 206, 352, 210], [280, 190, 318, 228]] },
];
/** Alleys, open to the sky: docks, bins and fire escapes, and a quiet way round. */
const ALLEYS = [[216, 20, 222, 126], [170, 214, 212, 220], [272, 230, 298, 248], [159, 184, 168, 252]];
/** Storefronts that stay shut: they fill the street without an inside to build. */
const CLOSED = ['Steakhouse', 'Phone store', 'Tailor', 'Laundromat', 'Ticket office', 'Valet', 'Phone repair'];
/** The Voltex building: straight sides, and a front that bows gently toward its gardens. */
const bow = (x) => 56 + 6 * (1 - ((x - 310) / 40) ** 2);
const inVoltex = (x, z) => x >= 270 && x < 350 && z >= 26 && z < bow(x);
const VOLTEX_WAYS = [[268, 44], [352, 36], [310, 24], [310, 64], [288, 63], [332, 63]];
/** Sides kept blank, so no shop door opens onto a start. */
const BLANK = { Lounge: 'south', Clinic: 'east', 'Art gallery': 'east' };
/** [name, walls, kind, target in thousands, main place, a second line for the sheet]. */
const PLACES = [
  ['Mechanic', [30, 26, 64, 62], 'industrial', 90, 1, 'vehicle parts'], ['Courier depot', [44, 66, 64, 92], 'electronics', 35], ['Hardware store', [44, 94, 64, 122], 'industrial', 45], ['Auto parts', [16, 66, 40, 90], 'industrial', 50], ['Laundromat', [16, 92, 40, 106], 'clothing', 15],
  ['Gas station', [16, 142, 34, 160], 'industrial', 40], ['Storage units', [16, 172, 37, 194], 'valuables', 40], ['Radio station', [16, 198, 37, 219], 'electronics', 45], ['Gym', [16, 221, 37, 236], 'clothing', 20], ['Dentist', [16, 240, 37, 252], 'medical', 30], ['Music store', [16, 256, 37, 270], 'electronics', 30],
  ['Evacuation hall', [132, 62, 172, 94], 'military', 100, 1, 'stairs to the garage'], ['Army aid station', [176, 62, 196, 94], 'medical', 45], ['Phone store', [198, 74, 216, 94], 'food', 15], ['Ticket office', [132, 24, 152, 58], 'valuables', 25], ['Luggage room', [154, 24, 172, 58], 'clothing', 40], ['Post office', [176, 24, 200, 58], 'electronics', 35],
  ['Construction site', [226, 30, 256, 76], 'industrial', 90, 1, 'open floors, crane'],
  ['Voltex building', [270, 26, 350, 62], 'electronics', 130, 1, 'ground floor, part of floor 3'],
  ['Hotel lobby', [104, 222, 136, 246], 'valuables', 80, 1, 'suites on floor 2'], ['Lounge', [74, 222, 102, 246], 'food', 25], ['Pharmacy', [74, 186, 102, 200], 'medical', 35], ['Nightclub', [138, 218, 158, 246], 'valuables', 25], ['Steakhouse', [138, 184, 158, 214], 'food', 25], ['Tailor', [74, 202, 102, 216], 'clothing', 25], ['Valet', [152, 158, 158, 182], 'valuables', 10],
  ['Police station', [170, 186, 186, 214], 'police', 70, 1, 'armory'], ['Police garage', [170, 220, 186, 246], 'police', 40], ['Coffee shop', [190, 186, 212, 195], 'food', 15], ['Jewelry store', [190, 196, 212, 204], 'valuables', 40], ['Clothes store', [190, 205, 212, 214], 'clothing', 30], ['Wine bar', [190, 220, 212, 232], 'food', 25], ['Bistro', [190, 234, 212, 246], 'food', 25],
  ['Bank', [244, 158, 266, 186], 'valuables', 80, 1, 'vaults below'], ['Designer store', [280, 158, 298, 190], 'clothing', 40], ['Bags and shoes', [244, 188, 280, 206], 'clothing', 35], ['Cocktail bar', [302, 158, 322, 190], 'food', 25], ['Restaurant', [324, 158, 352, 188], 'food', 30], ['Art gallery', [318, 190, 352, 206], 'valuables', 30],
  ['Food hall', [244, 210, 280, 228], 'food', 40], ['Grocery', [244, 230, 272, 248], 'food', 30], ['Clinic', [318, 210, 352, 228], 'medical', 50], ['Phone repair', [324, 230, 352, 248], 'electronics', 35],
].map(([name, r, kind, k, main, note]) => ({ name, r, parts: [r], kind, k, main, note, shut: CLOSED.includes(name) }));
/** Tiny spots in the open, each worth a stop but never a trip: [name, x, z, kind, target]. */
const SPOTS = [['Crashed armored vehicle', 92, 68, 'military', 40], ['Parking booth', 94, 116, 'valuables', 5], ['Army tents', 154, 110, 'military', 15], ['Bag check', 204, 110, 'clothing', 10], ['Fuel pumps', 46, 142, 'industrial', 10], ['Tool crib', 240, 106, 'industrial', 20], ['Coffee cart', 336, 93, 'food', 5], ['Newsstand', 228, 174, 'valuables', 5], ['Flower stall', 228, 200, 'food', 3], ['Food truck', 228, 236, 'food', 8], ['Garden bar', 119, 212, 'food', 8], ['Courtyard kiosk', 310, 200, 'electronics', 8], ['Taxi stand', 120, 159, 'valuables', 5]];
const LOT = [66, 26, 120, 122];
const GREEN = [[104, 166, 136, 218], [284, 193, 315, 225], [258, 28, 265, 122]];
/** The Voltex gardens: lawns between the paths, and hedges along them. */
const LAWNS = [[271, 69, 301, 88], [319, 69, 349, 88], [271, 100, 291, 122], [319, 100, 349, 122]];
const HEDGES = [[271, 86.5, 296, 88], [324, 86.5, 349, 88], [271, 100, 291, 101.5], [324, 100, 349, 101.5], [299.5, 69, 301, 82], [319, 69, 320.5, 82], [319, 106, 320.5, 122], [289.5, 106, 291, 122]];
const SITE = [222, 26, 257, 122];
const PLAZAS = [['Terminal forecourt', [132, 96, 215, 124]], ['', [268, 66, 352, 125]], ['Front steps', [170, 157, 212, 184]]];
const FOUNTAINS = [[310, 94, 8], [299, 207, 5], [119, 197, 4]];
/** Below ground: the garage under the main street, its arms reaching the hotel, the arcade and the evacuation hall; and the bank's basement, walled off from it. */
const BELOW = [['Parking garage', [130, 120, 300, 154]], ['Parking garage', [136, 154, 158, 206]], ['Parking garage', [268, 154, 290, 206]], ['Parking garage', [148, 90, 160, 120]], ['Bank basement', [220, 162, 262, 206]]];
/** Rooms that divide the garage. */
const ROOMS = [['pump room', [172, 126, 186, 138]], ['storage cages', [204, 134, 224, 146]], ['guard booth', [246, 122, 258, 132]]];
/** The two ways in for cars, straight off the main street: an opening in the front of the hotel building and one in the arcade's. */
const RAMPS = [[139, 158, 151, 182], [267, 158, 279, 182]];
/** Ways down, [name, street, below]. Garage and basement don't meet, unless the bank job blows the wall. */
const DOWN = [['car ramp', [145, 156], [145, 185]], ['hotel stairs', [148, 216], [148, 204]], ['car ramp', [273, 156], [273, 185]], ['evacuation hall stairs', [154, 95], [154, 91]], ['plaza steps', [296, 118], [296, 124]], ['walking street stairs', [228, 160], [228, 152]], ['courtyard stairs', [283, 207], [283, 204]], ['bank stairs', [255, 156], [256, 170]], ['bank service stairs', [260, 208], [260, 204]]];
const EXTRACTS = [['West barrier', 54, 270], ['East barrier', 362, 140], ['South gate', 227, 274], ['Bus bays', 180, 14], ['Garage tunnel', 176, 148, true]];
const SPAWNS = [['1', 22, 14], ['2', 222, 14], ['3', 366, 60], ['4', 364, 214], ['5', 290, 258], ['6', 78, 258]];

// ---------------------------------------------------------------- walks, on the street and below it
const cell = (x, z) => Math.floor(z / N) * GW + Math.floor(x / N);
const built = (x, z) => PLACES.some((p) => (p.name === 'Voltex building' ? inVoltex(x, z) : p.parts.some((r) => inR(r, x, z)))) || BLOCKS.some((b) => b.parts.some((r) => inR(r, x, z)) && ![...b.cuts, ...ALLEYS].some((r) => inR(r, x, z)));
const open = new Uint8Array(2 * C);
for (let i = 0; i < C; i++) { const x = ((i % GW) + 0.5) * N, z = (Math.floor(i / GW) + 0.5) * N; open[i] = (GROUND.some((r) => inR(r, x, z)) || (z < 280 && toLine(MAIN, x, z) < WIDE / 2)) && !built(x, z) && !RAMPS.some((q) => inR(q, x, z)) ? 1 : 0; open[C + i] = BELOW.some(([, r]) => inR(r, x, z)) && ![...RAMPS, ...ROOMS.map((q) => q[1])].some((q) => inR(q, x, z)) ? 1 : 0; }
/** A place's doors: the middle of each side that faces open ground or a passage. */
for (const p of PLACES) { if (p.name === 'Voltex building') { p.ways = VOLTEX_WAYS; continue; } const [a, b, c, d] = p.r, x = (a + c) / 2, z = (b + d) / 2; p.ways = [['west', a - 1, z], ['east', c + 1, z], ['north', x, b - 1], ['south', x, d + 1]].filter(([side, i, j]) => side !== BLANK[p.name] && open[cell(i, j)]).map(([, i, j]) => [i, j]); if (!p.ways.length) console.log('no door', p.name); if (p.ways.length < 2) console.log('one door', p.name); }
const LOOT = [...PLACES.filter((p) => !p.shut), ...SPOTS.map(([name, x, z, kind, k]) => { if (!open[cell(x, z)]) console.log('spot blocked', name); return { name, kind, k, ways: [[x, z]] }; })];
const links = new Map();
const link = (i, j, d) => { for (const [a, b] of [[i, j], [j, i]]) links.set(a, [...(links.get(a) ?? []), [b, d]]); };
for (const [n, a, b] of DOWN) { if (!open[cell(...a)] || !open[C + cell(...b)]) console.log('way down blocked', n); link(cell(...a), C + cell(...b), Math.hypot(a[0] - b[0], a[1] - b[1]) + 8); }
for (const p of PLACES) if (!p.shut) for (const [i, a] of p.ways.entries()) { for (const b of p.ways.slice(i + 1)) link(cell(...a), cell(...b), 1.25 * (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]))); }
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
const HALL = PLACES.find((p) => p.name === 'Evacuation hall');
const big = (p) => p.main;
if (process.argv.includes('--spawns')) {
  const spots = [], NUM = SPAWNS.length;
  for (let z = 14; z < D; z += 20) for (let x = 14; x < W; x += 20) {
    if (!open[cell(x, z)] || toLine(MAIN, x, z) < WIDE / 2 + 12 || EXTRACTS.some(([, a, b, low]) => !low && Math.hypot(x - a, z - b) < 28)) continue;
    const dist = walk(cell(x, z)), to = LOOT.map((p) => toPlace(dist, p));
    if (Math.min(...to) >= 8 && Math.min(...LOOT.map((p, i) => (big(p) ? to[i] : 999))) >= 24) spots.push({ x, z, dist, to });
  }
  const gap = spots.map((a) => spots.map((b) => a.dist[cell(b.x, b.z)])), best = [];
  const pick = (from, set) => {
    if (set.length === NUM) {
      let apart = Infinity, lead = 0;
      for (const i of set) for (const j of set) if (i !== j) apart = Math.min(apart, gap[i][j]);
      const first = new Set(), loot = set.map((i) => spots[i].to.reduce((n, d, k) => n + (d <= NEAR ? LOOT[k].k : 0), 0));
      LOOT.forEach((p, k) => { const o = [...set].sort((a, b) => spots[a].to[k] - spots[b].to[k]), l = spots[o[1]].to[k] - spots[o[0]].to[k]; if (l >= 15 && p.k >= 30) first.add(o[0]); if (big(p)) lead = Math.max(lead, l); });
      best.push({ score: 40 * (NUM - first.size) + Math.max(0, lead - 30) + (Math.max(...loot) - Math.min(...loot)) * 0.3 + Math.max(0, 130 - apart) * 2, apart, lead, first: first.size, loot, at: set.map((i) => [spots[i].x, spots[i].z]) });
      if (best.length > 5000) { best.sort((a, b) => a.score - b.score); best.length = 8; }
      return;
    }
    for (let i = from; i < spots.length; i++) if (set.every((j) => gap[i][j] >= 125)) pick(i + 1, [...set, i]);
  };
  pick(0, []);
  console.log(spots.length, 'spots');
  for (const q of best.sort((a, b) => a.score - b.score).slice(0, 8)) console.log(JSON.stringify(q, (_, v) => (typeof v === 'number' ? Math.round(v) : v)));
  process.exit();
}
const walks = SPAWNS.map(([name, x, z]) => ({ name, dist: walk(cell(x, z)) }));
const claims = LOOT.map((p) => { const order = walks.map((s) => ({ s: s.name, d: toPlace(s.dist, p) })).sort((a, b) => a.d - b.d); return { p, order, lead: Math.round(order[1].d - order[0].d) }; });
const loot = (name) => claims.filter((c) => c.order.find((o) => o.s === name).d <= NEAR).reduce((n, c) => n + c.p.k, 0);
for (const { p, order } of claims) if (big(p)) console.log(`${p.name.padEnd(24)} ${order.map((o) => `${o.s}: ${Math.round(o.d)}`).join(', ')}`);
for (const { name, dist } of walks) console.log(`start ${name}: nearest door ${Math.round(Math.min(...PLACES.filter((p) => !p.shut).map((p) => toPlace(dist, p))))} m; ${loot(name)}k within ${NEAR} m; extracts ${EXTRACTS.map(([e, x, z, low]) => `${e} ${Math.round(dist[(low ? C : 0) + cell(x, z)])}`).join(', ')}; nearest start ${Math.round(Math.min(...SPAWNS.filter(([n]) => n !== name).map(([, x, z]) => dist[cell(x, z)])))}`);
if (process.argv.includes('--measure')) process.exit();

// ---------------------------------------------------------------- the sheet
const out = resolve(process.argv[2] ?? 'node_modules/.cache/new-city-plan.png');
const K = 5, M = 40, TOP = 84, px = (x) => M + x * K, py = (z) => TOP + z * K;
const box = ([a, b, c, d], st) => `<rect x="${px(a)}" y="${py(b)}" width="${(c - a) * K}" height="${(d - b) * K}" ${st}/>`;
const T = (x, z, t, size, st = '', dy = 0) => `<text x="${px(x)}" y="${py(z) + dy}" font-size="${size}" text-anchor="middle" ${st}>${t}</text>`;
const tree = (x, z, r = 2.2) => `<circle cx="${px(x)}" cy="${py(z)}" r="${r * K}" fill="#4f8a4a" stroke="#356233"/>`;
const B = 'font-weight="700" fill="#fff"';
let s = box([0, 0, W, D], 'fill="#8d9298"');
for (const r of GROUND) s += box(r, 'fill="#c4c0b5"');
for (const r of SMALL) s += box(r, 'fill="#737980"');
s += `<clipPath id="end"><rect x="0" y="0" width="${px(372)}" height="${py(280)}"/></clipPath><polyline clip-path="url(#end)" points="${MAIN.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" stroke="#474c52" stroke-width="${WIDE * K}"/>`;
s += box(WALK, 'fill="#d9cfb8"');
for (let z = 166; z < 250; z += 12) s += tree(219, z, 1.8) + tree(237, z + 6, 1.8);
// street furniture, where a real street has it
const across = (x0, x1, z) => { for (let x = x0 + 0.5; x < x1; x += 2) s += box([x, z, x + 1, z + 3.5], 'fill="#e9e9e4"'); };
const along = (x, z0, z1) => { for (let z = z0 + 0.5; z < z1; z += 2) s += box([x, z, x + 3.5, z + 1], 'fill="#e9e9e4"'); };
for (let x = 112; x < 370; x += 8) if (![124, 128, 160, 168, 208, 216, 240].includes(x)) s += box([x, 139.8, x + 4, 140.2], 'fill="#d8b84a"');
for (const x of [116, 169, 209.5, 242, 352]) along(x, 127, 153);
across(121, 129, 121.5); across(159, 168, 155); across(357, 372, 155); across(354, 372, 121.5); across(214, 241, 249);
for (const q of [[114, 125], [131, 125], [114, 155], [174, 155.5], [208, 155.5], [243, 155.5], [351, 155.5], [351, 125.3], [246.5, 125], [207, 125], [174, 125]]) s += box([q[0] - 0.7, q[1] - 0.7, q[0] + 0.7, q[1] + 0.7], 'fill="#d33" stroke="#fff"');
for (let x = 136; x < 350; x += 20) for (const z of [125.3, 155]) s += `<circle cx="${px(x)}" cy="${py(z)}" r="3.5" fill="#ffe08a" stroke="#6b5a1c"/>`;
for (let z = 176; z < 246; z += 20) s += `<circle cx="${px(70)}" cy="${py(z + 20)}" r="3.5" fill="#ffe08a" stroke="#6b5a1c"/>`;
for (const z of [180, 238]) for (let x = 41; x < 67; x += 2) s += box([x, z, x + 1, z + 3.5], 'fill="#e9e9e4"');
for (let z = 200; z < 262; z += 8) if (z !== 232 && z !== 240) s += box([53.8, z, 54.2, z + 4], 'fill="#d8b84a"');
for (let z = 178; z < 270; z += 20) s += `<circle cx="${px(38.7)}" cy="${py(z)}" r="3.5" fill="#ffe08a" stroke="#6b5a1c"/>`;
s += box([37, 132, 55, 147], 'fill="#f4f1ea" fill-opacity="0.55" stroke="#c23b4b" stroke-width="4"');
for (const x of [41, 51]) s += box([x - 0.8, 135, x + 0.8, 138], 'fill="#c23b4b"');
for (const [a, b] of [[184, 125], [326, 156]]) s += box([a, b - 1, a + 10, b + 1], 'fill="#3f7fb5" stroke="#fff"');
for (let z = 172; z < 246; z += 24) s += box([223, z + 8, 224.2, z + 12], 'fill="#8a5a2b"') + box([232, z + 14, 233.2, z + 18], 'fill="#8a5a2b"');
for (let x = 216; x < 241; x += 4) s += `<circle cx="${px(x)}" cy="${py(156)}" r="2.5" fill="#333"/><circle cx="${px(x)}" cy="${py(265)}" r="2.5" fill="#333"/>`;
for (const [n, r] of PLAZAS) s += box(r, 'fill="#e6dcc3" stroke="#b3a888"') + T((r[0] + r[2]) / 2, r[3] - 3, n, 11.5, 'fill="#665c40" font-weight="700"');

for (const r of [...GREEN, ...LAWNS]) s += box(r, 'fill="#8fb37f"');
for (const r of HEDGES) s += box(r, 'fill="#3f7339"');
s += T(334, 113, 'Voltex gardens', 13, 'fill="#24421f" font-weight="700"');
for (const [x, z] of [[108, 171], [132, 171], [108, 188], [132, 188], [108, 206], [132, 206], [261, 34], [261, 48], [261, 74], [261, 88], [261, 102], [261, 116], [276, 74], [285, 80], [294, 74], [326, 74], [335, 80], [344, 74], [276, 106], [285, 110], [277, 117], [325, 105], [344, 106], [325, 118], [344, 118], [174, 162], [204, 162], [174, 178], [204, 178]]) s += tree(x, z);
for (const [x, z, r] of FOUNTAINS) s += `<circle cx="${px(x)}" cy="${py(z)}" r="${r * K}" fill="#7cc4e0" stroke="#fff" stroke-width="3"/>`;
s += box(LOT, 'fill="#5d6369"');
for (let z = 30; z < 104; z += 4) s += box([66, z, 74, z + 0.3], 'fill="#fff"');
for (let z = 34; z < 104; z += 4) s += box([104, z, 118, z + 0.3], 'fill="#fff"');
s += T(92, 98, 'Parking lot', 12.5, B);
s += box(SITE, 'fill="#cdb98a" stroke="#8a6d2a" stroke-width="3" stroke-dasharray="12 6"') + T(240, 119, 'fenced yard', 11, 'fill="#5c4715" font-style="italic"');
for (const b of BLOCKS) { for (const q of b.parts) s += box(q, 'fill="#6b625c" stroke="#2f2a27" stroke-width="7"'); for (const q of b.parts) s += box(q, 'fill="#6b625c"'); for (const q of b.cuts) s += box(q, 'fill="#efe6d2"'); }
const fill = (x0, z0, x1, z1, c, more = '') => (s += box([x0, z0, x1, z1], `fill="${c}" ${more}`));
for (const q of ALLEYS) s += box(q, 'fill="#4e4843"');
const bin = (x, z) => fill(x - 1, z - 0.7, x + 1, z + 0.7, '#2f7a4f', 'stroke="#fff" stroke-width="0.7"'), dock = (x0, z0, x1, z1) => fill(x0, z0, x1, z1, '#c9a227'), escape = (x, z) => (s += box([x - 1, z - 2, x + 1, z + 2], 'fill="none" stroke="#ff9d5c" stroke-width="2"') + box([x - 1, z - 0.3, x + 1, z + 0.3], 'fill="#ff9d5c"'));
for (const q of [[218, 40], [218, 71], [196, 215.2], [178, 218.8], [276, 232], [280, 232], [166, 206], [166, 232]]) bin(...q);
dock(214.5, 30, 216, 40); dock(284, 230, 294, 232); dock(157, 224, 159, 232);
for (const q of [[217, 52], [160, 196], [169, 238], [296.5, 238]]) escape(...q);
s += box(GREEN[1], 'fill="#8fb37f"') + [[288, 197], [311, 221], [288, 221]].map((q) => tree(...q)).join('') + `<circle cx="${px(299)}" cy="${py(209)}" r="${4 * K}" fill="#7cc4e0" stroke="#fff" stroke-width="3"/>`;
for (const p of PLACES) {
  if (p.shut) { s += box(p.r, 'fill="#857b73" stroke="#a89d94" stroke-width="1.5"') + T((p.r[0] + p.r[2]) / 2, (p.r[1] + p.r[3]) / 2, 'shut', 10.5, 'fill="#d8d0c8" font-style="italic"', 4); continue; }
  if (p.name === 'Voltex building') s += `<polygon points="${[[270, 26], [350, 26], ...Array.from({ length: 21 }, (_, i) => [350 - i * 4, bow(350 - i * 4)])].map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="${KINDS[p.kind]}" stroke="#fff" stroke-width="2"/>`;
  else s += box(p.r, `fill="${KINDS[p.kind]}" stroke="#fff" stroke-width="1.5"`);
  const [a, b, c, d] = p.r, wide = (c - a) * K, size = p.main ? 14 : 11.5, words = p.name.split(' '), rows = [];
  for (const t of words) { if (rows.length && (rows.at(-1) + ' ' + t).length * size * 0.58 < wide - 8) rows[rows.length - 1] += ' ' + t; else rows.push(t); }
  const y0 = -((rows.length - 1 + (p.note ? 1 : 0)) * (size + 1)) / 2 + 4;
  const mz = p.name === 'Voltex building' ? 42 : (b + d) / 2;
  const mx = p.name === 'Voltex building' ? 292 : (a + c) / 2;
  rows.forEach((t, i) => (s += T(mx, mz, t, size, B, y0 + i * (size + 1))));
  if (p.note) s += T(mx, mz, p.note, 10, 'fill="#fff"', y0 + rows.length * (size + 1));
  for (const [i, j] of p.ways) s += box([i - 1.1, j - 1.1, i + 1.1, j + 1.1], 'fill="#fff" stroke="#222"');
}
const awning = (q) => (s += box(q, 'fill="#d9485f" stroke="#fff" stroke-width="0.8"'));
for (const q of [[284, 156.6, 294, 158], [306, 156.6, 318, 158], [328, 156.6, 348, 158], [242.6, 192, 244, 202], [242.6, 213, 244, 225], [242.6, 233, 244, 245], [212, 187, 213.4, 194], [212, 197, 213.4, 203], [212, 206, 213.4, 213], [212, 221, 213.4, 231], [212, 235, 213.4, 245], [78, 184.6, 98, 186], [108, 220.6, 132, 222], [37, 201, 38.4, 216], [37, 223, 38.4, 234], [37, 242, 38.4, 251], [37, 257, 38.4, 268]]) awning(q);
for (const z of [188, 193, 223, 229, 237, 243]) s += `<circle cx="${px(216)}" cy="${py(z)}" r="4.5" fill="#fff" stroke="#8a5a2b" stroke-width="2"/>`; // cafe tables
s += box([243, 157, 247, 158.4], 'fill="#35d0ff" stroke="#fff"') + box([243, 157, 244.4, 162], 'fill="#35d0ff" stroke="#fff"');
s += `<rect x="${px(316)}" y="${py(29)}" width="${30 * K}" height="${20 * K}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/>` + T(331, 40, 'floor 3 open here', 11, 'fill="#fff" font-style="italic"');
for (const [n, x, z, kind] of SPOTS) s += n.startsWith('Crashed') ? `<g transform="rotate(-28 ${px(x)} ${py(z)})">${box([x - 5, z - 2.3, x + 5, z + 2.3], 'fill="#4c5a35" stroke="#fff" stroke-width="2"')}</g>` + T(x, z - 7, 'Crashed', 11, B) + T(x, z - 7, 'armored vehicle', 11, B, 13) : box([x - 2, z - 2, x + 2, z + 2], `fill="${KINDS[kind]}" stroke="#fff" stroke-width="2"`) + T(x, z + 5, n, 10.5, `font-weight="700" fill="${n === 'Parking booth' || n === 'x' ? '#222' : '#222'}"`);
const outline = (pts, c) => `<polygon points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="10 7"/>`;
s += outline([[130, 120], [148, 120], [148, 90], [160, 90], [160, 120], [300, 120], [300, 154], [290, 154], [290, 206], [268, 206], [268, 154], [158, 154], [158, 206], [136, 206], [136, 154], [130, 154]], '#111') + outline([[220, 162], [262, 162], [262, 206], [220, 206]], '#5b2f80');
for (const [n, q] of ROOMS) s += box(q, 'fill="#23262a" stroke="#111"') + T((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, n, 10, 'fill="#fff"', 4);
// upstairs: the arcade's balcony round the courtyard
const up = 'fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 4"';
s += `<linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b7178"/><stop offset="1" stop-color="#0c0d0e"/></linearGradient>`;
s += box([267, 154, 279, 158], 'fill="#6b7178"') + box([139, 154, 151, 158], 'fill="#6b7178"');
for (const q of RAMPS) { const x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2; s += box(q, `fill="url(#g1)" stroke="#f0a94a" stroke-width="4"`) + `<text x="${px(x)}" y="${py(z)}" font-size="12" text-anchor="middle" ${B} transform="rotate(90 ${px(x)} ${py(z)})" dy="4">CARS IN \u2192</text>`; }
s += box([276, 186, 322, 232], up) + T(299, 235.5, 'floor 2 balcony', 10.5, 'fill="#fff" font-weight="700"');
s += T(236, 129, 'parking garage below', 12, 'fill="#fff" font-style="italic"') + T(234, 160, 'bank basement', 11, 'fill="#5b2f80" font-weight="700"') + T(330, 142, 'MAIN STREET', 13, 'fill="#c9ccd0" font-weight="700"') + T(228, 252, 'WALKING STREET', 11, 'fill="#665c40" font-weight="700"');
for (const [n, [x, z]] of DOWN) if (n !== 'car ramp') s += box([x - 2, z - 1.6, x + 2, z + 1.6], `fill="${n.startsWith('bank') ? '#b58be0' : '#f0a94a'}" stroke="#4a2c05"`);
for (const [n, x, z] of EXTRACTS) s += box([x - 9, z - 5, x + 9, z + 5], 'fill="#52c27a" stroke="#1d6b3a"') + T(x, z, 'EXTRACT', 9, 'font-weight="700" fill="#0d3b1e"', -2) + T(x, z, n, 9, 'fill="#0d3b1e"', 10);
for (const [n, x, z] of SPAWNS) s += `<circle cx="${px(x)}" cy="${py(z)}" r="13" fill="#2f86d6" stroke="#fff" stroke-width="2"/>` + T(x, z, n, 14, B, 5);
let y = TOP + D * K + 38, X = M;
const line = (t, size = 12.5, st = '', dx = 0) => (s += `<text x="${X + dx}" y="${y}" font-size="${size}" ${st}>${t}</text>`);
const top = y;
line('What each kind of place pays, over the whole map', 12.5, 'font-weight="700"');
for (const [kind, c] of Object.entries(KINDS)) { const all = LOOT.filter((p) => p.kind === kind); y += 21; s += `<rect x="${X}" y="${y - 10}" width="12" height="12" fill="${c}"/>`; line(kind, 12, 'font-weight="700"', 20); line(`${all.reduce((n, p) => n + p.k, 0)}k`, 12, '', 110); line(all.map((p) => p.name.toLowerCase()).join(', '), 11.5, '', 160); }
const end = y;
X = M + 1130; y = top;
['Start', `Loot in ${NEAR} m`, 'To the evacuation hall', 'Nearest start'].forEach((t, i) => line(t, 12.5, 'font-weight="700"', [0, 50, 160, 310][i]));
for (const { name, dist } of walks) { y += 20; [name, `${loot(name)}k`, `${Math.round(toPlace(dist, HALL))} m`, `${Math.round(Math.min(...SPAWNS.filter(([n]) => n !== name).map(([, x, z]) => dist[cell(x, z)])))} m`].forEach((t, i) => line(t, 12, '', [0, 50, 160, 310][i])); }
X = M + 1560; y = top;
line('Key', 12.5, 'font-weight="700"');
for (const [c, t] of [['#6b625c', 'Shared building: shut parts and walls'], ['#857b73', 'Shut storefronts'], ['#efe6d2', 'Passages through a building'], ['#4e4843', 'Alleys'], ['#c9a227', 'Loading docks'], ['#ff9d5c', 'Fire escapes'], ['#d9485f', 'Awnings (white dots: cafe tables)'], ['#3f7fb5', 'Bus stops'], ['#35d0ff', 'Big video screen'], ['#c4c0b5', 'Paved open space, still to fill'], ['#8fb37f', 'Greenery'], ['#737980', 'Small streets'], ['#8d9298', 'Shut city, the edge of the map'], ['#f0a94a', 'Ways down to the garage'], ['#b58be0', 'Ways down to the bank basement'], ['#fff', 'Doors']]) { y += 20; s += `<rect x="${X}" y="${y - 10}" width="12" height="12" fill="${c}" stroke="#333"/>`; line(t, 12, '', 20); }
X = M; y = end + 36;
line('For the build, not drawn', 12.5, 'font-weight="700"');
for (const t of ['Sealed towers of different heights rise over each shared building; only the low floors open. Voltex and the hotel are the two you can tell from anywhere.', 'The city goes on past the edge: streets run on behind the barriers, with more towers beyond.']) { y += 20; line(t, 12); }
const w = M * 2 + W * K, h = Math.max(end + 90, top + 340) + 34;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/><text x="${M}" y="34" font-size="21" font-weight="700">A new downtown: small places inside shared buildings, Voltex on its own, six starts. The bones only</text><text x="${M}" y="57" font-size="13" fill="#555">${W} x ${D} m, north up. No cover placed and sightlines not worked on yet. Target is unlocked loot a raid. A proposal; nothing is built.</text>${s}</svg>`;
await heavySlot('new-city-plan');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: w, height: h } });
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.screenshot({ path: out });
await browser.close();
console.log(out);
