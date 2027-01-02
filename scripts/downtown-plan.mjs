// Downtown's plan as data, traced from the picture the user shared (docs/features/maps/downtown.md):
// blocks, streets, buildings, trees, starts and extracts, in the picture's own pixels, so any
// piece can be checked against it. `m` turns them into map meters. Read by scripts/gen-downtown.mjs.

import { bankWells } from './downtown-bank.mjs';
import { PARTS, partDoors } from './downtown-hotel.mjs';
import { STORE_PARTS, storeDoors } from './downtown-store.mjs';
import { PLACES, shellOf as plazaShell } from './downtown-places-plan.mjs';
import { STREETS, shellOf as streetShell } from './downtown-streets-plan.mjs';
import { WINGS, wingDoors } from './downtown-police.mjs';
import { less } from './mapkit/faces.mjs';
import { FARBANK, shellOf as farShell } from './downtown-farbank-plan.mjs';
import { at, CELLAR_STAIR, HALF, miter, THEATER } from './downtown-river-plan.mjs';

/** Meters a pixel, across and down: the picture is seen from a tilt, so down counts for more. */
export const SX = 0.28;
export const SZ = 0.31;
const OX = 130;
const OZ = 30;
const cm = (n) => Math.round(n * 100) / 100;
/** A picture point in map meters. */
export const m = ([x, y]) => [cm((x - OX) * SX), cm((y - OZ) * SZ)];
/** A picture rect in map meters. */
export const mr = ([x0, y0, x1, y1]) => [...m([x0, y0]), ...m([x1, y1])];
export const W = 385;
export const D = 322;
/** Map meters back in the picture's pixels, for what stands past its bottom edge. */
const px = ([x, z]) => [x / SX + OX, z / SZ + OZ];
const M = (x0, z0, x1, z1) => [...px([x0, z0]), ...px([x1, z1])];
const poly = (...pts) => pts.map(px);
/** A building of small places: its outline and ways in come from their plan (downtown-places-plan.mjs, downtown-streets-plan.mjs, downtown-farbank-plan.mjs). */
const shellOf = (id) => [[PLACES, plazaShell], [FARBANK, farShell], [STREETS, streetShell]].find(([plan]) => plan.floors.some((f) => f.id === id))[1](id);
const shell = (id) => { const { r, doors } = shellOf(id); return { r: M(...r), doors }; };
const rect = (x0, z0, x1, z1) => poly([x0, z0], [x1, z0], [x1, z1], [x0, z1]);

/** Curbed blocks, each convex, clockwise from the top left. Those that touch make one pavement. */
export const BLOCKS = {
  northwest: [[285, 82], [784, 82], [784, 215], [700, 232], [560, 250], [252, 235]],
  construction: [[856, 56], [1292, 56], [1420, 165], [1435, 350], [1000, 268], [862, 235]],
  hq: [[560, 305], [625, 285], [740, 268], [880, 275], [920, 305], [920, 505], [880, 548], [610, 548], [560, 505]],
  bank: [[966, 300], [1000, 303], [1380, 378], [1392, 430], [1255, 525], [1100, 538], [966, 520]],
  west: [[300, 277], [496, 286], [508, 310], [508, 582], [195, 582], [202, 330]],
  police: [[222, 582], [540, 582], [540, 765], [300, 765], [222, 715]],
  plaza: [[540, 582], [940, 582], [940, 765], [540, 765]],
  hotel: [[940, 582], [1130, 572], [1238, 565], [1250, 585], [1250, 765], [940, 765]],
  east: [[1345, 522], [1405, 512], [1425, 540], [1440, 700], [1410, 740], [1290, 740], [1290, 565]],
  // the island where the three east streets meet, with the founders' statue
  memorial: poly([357.5, 136], [365.5, 126.5], [366, 145.5], [361, 146]),
  ...riverBlocks(),
};
/**
 * The pavements round the river's cut, up to its walls: the street that ran along the plaza's
 * foot is paved over, so the plaza steps down to the water. Those named `r-` lie over rooms.
 */
function riverBlocks() {
  const [n1, n2, s1, s2] = [miter(1, -HALF), miter(2, -HALF), miter(1, HALF), miter(2, HALF)];
  const t = THEATER;
  const [a, b] = [t.u[0] - 0.5, t.u[1] + 0.5];
  const top = HALF + t.deep;
  const on = (x) => { const [p, q] = [at('B', a, -top), at('B', b, -top)]; return [x, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])]; };
  const z0 = 227.85;
  // the two back stairs' slots, cut out of the pavements they come up through
  const slot = ([x0, y0, x1, y1], [a0, b0, a1, b1]) => ({ w: rect(x0, y0, a0, y1), e: rect(a1, y0, x1, y1), n: rect(a0, y0, a1, b0), s: rect(a0, b1, a1, y1) });
  const named = (id, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`r-${id}-${k}`, v]));
  return {
    ...named('nw', slot([23, 244, 115, 270], [77, 250.5, 80, 259.5])),
    'r-plaza-n': poly([115, z0], [226.8, z0], on(226.8), on(115)),
    'r-plaza-w': poly(on(115), at('B', a, -top), at('B', a, -HALF), n1, [115, 270]),
    'r-plaza-e': poly(at('B', b, -top), on(n2[0]), n2, at('B', b, -HALF)),
    'r-plaza-c': poly(on(n2[0]), on(226.8), [226.8, 249], n2),
    'r-ne': rect(226.8, 239.5, 312, 249),
    'r-ee': rect(326, 239.5, 383.55, 249),
    ...named('sw', slot([23, 292, s1[0], 309], CELLAR_STAIR)), // over the jazz club's stair to its cellar
    'r-sm': poly(s1, s2, [s2[0], 309], [s1[0], 309]),
    ...named('se', { ...slot([264, 271, 312, 309], [282, 281.5, 285, 290.5]), far: rect(s2[0], 271, 226, 309), fore: rect(226, 271, 264, 281), back: rect(226, 305.5, 264, 309) }),
    // under the bank, open over its two stairs and its lift
    ...named('bank', Object.fromEntries(punched([226, 281, 264, 305.5], bankWells).map((q, k) => [k + 1, rect(...q)]))),
    'r-far': rect(326, 271, 383.55, 309),
  };
}

/** A rect less some others, as rects: bands from north to south. */
function punched([x0, z0, x1, z1], holes) {
  const zs = [...new Set([z0, z1, ...holes.flatMap((h) => [h[1], h[3]])])].sort((a, b) => a - b);
  return zs.slice(1).flatMap((b, k) => less([x0, x1], holes.filter((h) => h[1] < b && h[3] > zs[k]).map((h) => [h[0], h[2]])).map(([p, q]) => [p, zs[k], q, b]));
}

/** The map's edge, clockwise: city buildings stand along it, `open` where a street runs out. */
export const EDGE = [
  [283, 82], [784, 82], [784, 36], [856, 36], [856, 56], [1292, 56], [1455, 150], [1478, 380],
  [1484, 560], [1500, 700], [1500, 1067.1], [150, 1067.1], [142, 600], [150, 320], [240, 235],
];
/** Where streets leave the map, each an extract: its middle on the edge, and its name. */
export const EXTRACTS = [
  { id: 'north-street', name: 'North street', at: [820, 36] },
  { id: 'east-street', name: 'East street', at: [1474.6, 346] },
  { id: 'south-street', name: 'South street', at: [880, 1067.1] },
  { id: 'west-street', name: 'West street', at: [144, 545] },
];

/** Street center lines, for the lane marks: broken where they meet. */
export const LANES = [
  [[262, 256], [520, 268], [560, 275]],
  [[620, 262], [745, 246], [800, 244]],
  [[905, 262], [1000, 286], [1385, 360]],
  [[820, 45], [822, 215]],
  [[532, 315], [532, 535]],
  [[943, 320], [943, 535]],
  [[625, 565], [920, 565]],
  [[985, 553], [1110, 555], [1235, 545]],
  [[1290, 528], [1384, 460]],
  [[1440, 165], [1455, 345]],
  [[1455, 430], [1454, 540], [1470, 700], [1462, 765]],
  [[1270, 580], [1270, 750]],
  [[200, 788], [532, 788]],
  [[950, 783], [1440, 783]],
  ...[[[30, 315.5], [372, 315.5]], [[14.5, 246], [14.5, 304]], [[319, 242], [319, 304]]].map((q) => q.map(px)),
  [[175, 360], [168, 520]],
  [[182, 575], [186, 745]],
];
/** Crosswalks: from curb to curb. */
export const CROSSINGS = [
  [[784, 200], [860, 200]], [[508, 480], [560, 480]], [[508, 325], [560, 325]], [[650, 548], [650, 582]],
  [[850, 548], [850, 582]], [[920, 485], [966, 485]], [[920, 325], [966, 325]], [[1392, 400], [1477, 400]],
  [[1235, 526], [1235, 565]], [[640, 238], [640, 283]], [[148, 500], [198, 500]], [[143, 600], [222, 600]],
  [[1250, 720], [1290, 720]], [[1000, 765], [1000, 705.8]].map(([x], i) => [x, i ? 802.6 : 765]),
  ...[[[100, 227.85], [100, 244]], [[6, 246], [23, 246]], [[6, 305], [23, 305]], [[312, 244], [326, 244]], [[312, 300], [326, 300]], [[140, 309], [140, 321.5]], [[244, 309], [244, 321.5]]].map((q) => q.map(px)), [[1100, 287], [1100, 323]],
];

/**
 * Buildings. A part is a rect `r` with its height `h`; `open` has an empty ground floor to
 * walk into, the rest are closed. `front` lists the sides that are shopfront (n, e, s, w),
 * `doors` the ways in: [side, share along it]. `links` join two open parts: [x or y, line,
 * middle], in pixels. `yaw` turns a lone closed part about its middle. `style` is the facade
 * (downtown-exteriors.mjs), and the rest is its own dressing, sides and shares as for doors:
 * `core` [in from its west side, up to y] keeps a closed part's mass clear of a planned neighbor's wall.
 * `awnings` sides, `sign` its picture, `signs` a second tenant's [side, meters along, picture, board color], `escapes` fire escapes [side, share, storeys, part],
 * `units` wall units, `plant` on the roof [prefab, across, down, yaw].
 */
export const BUILDINGS = [
  { id: 'coffee', name: 'Coffee shop', style: 'brick', wall: '#8a5f4a', trim: '#c4b496', accent: '#4a3527', signs: [['s', 71.6, 'coffee', '#4a3527'], ['e', 32, 'camera', '#3a4a5a']], awnings: 'w', canvas: '#5b3a28', escapes: [['e', 0.25, 1, 0]], parts: [
    { ...shell('coffee'), h: 9, open: true, front: 'we', plant: [['roof-hut', 0.15, 0.3], ['roof-duct', 0.55, 0.35], ['roof-dish', 0.85, 0.7]] }] },
  { id: 'clothing', name: 'Army surplus', style: 'modern', wall: '#b3aa9b', trim: '#6f675c', accent: '#4f5a3c', sign: 'helmet', parts: [
    { ...shell('clothing'), h: 7.8, open: true, front: 's', plant: [['roof-skylight', 0.3, 0.5], ['roof-skylight', 0.62, 0.5], ['rooftop-condenser', 0.88, 0.25]] }] },
  { id: 'corner-low', style: 'plain', wall: '#85807a', trim: '#625e58', parts: [{ r: [300, 88, 358, 160], h: 5.6, plant: [['rooftop-condenser', 0.3, 0.3], ['roof-hut', 0.65, 0.65]] }] },
  { id: 'bar', name: 'Bar', style: 'brick', wall: '#6b4438', trim: '#a48f74', accent: '#2f3b33', sign: 'martini', signs: [['e', 23.2, 'glove', '#8a2f2a']], awnings: 'w', canvas: '#2f4a3b', escapes: [['w', 0.22, 1, 0]], parts: [
    { ...shell('bar'), h: 9.6, open: true, front: 'w', plant: [['water-tank-tower', 0.2, 0.4], ['roof-duct', 0.55, 0.3], ['roof-hut', 0.85, 0.55]] },
    { r: [682, 116, 762, 182], h: 5.8, glow: '#4d4160', plant: [['roof-skylight', 0.5, 0.35], ['rooftop-condenser', 0.7, 0.75]] }] },
  { id: 'convenience', name: 'Convenience store', style: 'modern', wall: '#a39d92', trim: '#5f5b54', accent: '#2f7a4e', sign: 'basket', signs: [['s', 147, 'paper', '#39506b']], awnings: 's', canvas: '#2f7a4e', units: [['e', 0.7]], parts: [
    { ...shell('convenience'), h: 8, open: true, front: 's', plant: [['roof-chiller', 0.25, 0.5], ['rooftop-condenser', 0.6, 0.4], ['rooftop-condenser', 0.7, 0.4]] }] },
  { id: 'wedge', style: 'brick', wall: '#7c5c4e', trim: '#b3a284', accent: '#4c3a30', parts: [{ r: [243, 306, 307, 364], h: 12.5, yaw: 31, plant: [['water-tank-tower', 0.35, 0.4], ['roof-hut', 0.75, 0.6]] }] },
  { id: 'nightclub', name: 'Nightclub', style: 'club', wall: '#3b3046', trim: '#2a2233', accent: '#c23adf', sign: 'note', parts: [
    { ...shell('nightclub'), h: 9.5, open: true, front: '', glow: '#5c3d66', plant: [['roof-chiller', 0.25, 0.3], ['roof-duct', 0.65, 0.3], ['roof-hut', 0.8, 0.7]] },
    { r: [474, 330, 497, 386], h: 5.4, glow: '#434a6b' }] },
  { id: 'pawn', name: 'Pawn shop', style: 'brick', wall: '#6f5a4c', trim: '#c2b08c', accent: '#b8953a', sign: 'guitar', awnings: 'w', canvas: '#7a5a2a', parts: [
    { ...shell('pawn'), h: 6.6, open: true, front: 'w', plant: [['roof-skylight', 0.5, 0.5, 90]] }] },
  { id: 'barber', name: 'Barbershop', style: 'modern', wall: '#8d989c', trim: '#dfe3e0', accent: '#a8382c', sign: 'candy', awnings: 'w', canvas: '#a8382c', parts: [
    { ...shell('barber'), h: 5.4, open: true, front: 'w', plant: [['rooftop-condenser', 0.5, 0.6]] }] },
  { id: 'west-row', style: 'plain', wall: '#7c7f83', trim: '#565a5e', parts: [
    { r: [236, 414, 286, 492], h: 10.2, plant: [['roof-hut', 0.5, 0.3], ['roof-dish', 0.6, 0.75]] }] },
  { id: 'restaurant', signs: [['n', 50.6, 'shirt', '#2f6b7a']], name: 'Restaurant', style: 'brick', wall: '#a06a48', trim: '#d0bd98', accent: '#6d2f22', sign: 'fork', awnings: 'e', canvas: '#9c3a2a', units: [['w', 0.3]], parts: [
    { ...shell('restaurant'), h: 7.6, open: true, front: 'e', plant: [['roof-duct', 0.3, 0.35], ['roof-duct', 0.6, 0.35], ['rooftop-condenser', 0.88, 0.3]] }] },
  { id: 'hardware', signs: [['s', 52, 'key', '#4f6b5a']], name: 'Hardware store', style: 'modern', wall: '#918d84', trim: '#58554e', accent: '#c4661f', sign: 'hammer', awnings: '', units: [['w', 0.5]], parts: [
    { ...shell('hardware'), h: 7.6, open: true, front: 'e', plant: [['roof-skylight', 0.25, 0.5], ['roof-skylight', 0.45, 0.5], ['roof-skylight', 0.65, 0.5], ['roof-chiller', 0.88, 0.5, 90]] }] },
  { id: 'police', name: 'Police station', style: 'civic', wall: '#a3a6a6', trim: '#7c8285', accent: '#2f5fa8', sign: 'star', parts: [
    // an L round its walled yard, the street wing and the lower one of the stores (downtown-police.mjs)
    { r: M(...WINGS[0]), h: 9.8, open: true, front: '', doors: wingDoors(0), plant: [['roof-hut', 0.15, 0.3], ['roof-chiller', 0.5, 0.35], ['roof-dish', 0.75, 0.25], ['roof-dish', 0.85, 0.25], ['roof-skylight', 0.5, 0.7]] },
    { r: M(...WINGS[1]), h: 6.4, open: true, front: '', doors: wingDoors(1), sign: false, plant: [['rooftop-condenser', 0.3, 0.4], ['rooftop-condenser', 0.45, 0.4], ['roof-skylight', 0.75, 0.5]] }] },
  { id: 'kiosk', signs: [['e', 207.4, 'coin', '#5a4a2a']], name: 'Kiosk', style: 'modern', wall: '#7a3a32', trim: '#c9bda8', accent: '#b8382b', sign: 'paper', awnings: 'e', canvas: '#b8382b', parts: [
    { ...shell('kiosk'), h: 4.9, open: true, front: 'e', plant: [['rooftop-condenser', 0.4, 0.3]] }] },
  { id: 'hq', name: 'Voltex HQ', style: 'glass', wall: '#6a7680', trim: '#333c44', accent: '#1f9fa8', parts: [
    // its three open wings stand half a wall outside the plan's lines (downtown-voltex-plan.mjs)
    { r: M(134.9, 87.3, 156.7, 148.3), h: 17, open: true, front: 'ws', doors: [['w', 31.3 / 61], ['n', 11.9 / 21.8]], plant: [['roof-chiller', 0.5, 0.15], ['roof-chiller', 0.5, 0.27], ['roof-hut', 0.4, 0.5], ['roof-skylight', 0.5, 0.75, 90]] },
    { r: M(156.7, 82.46, 179.2, 114.6), h: 14, core: [0.2, 3.75], plant: [['roof-chiller', 0.3, 0.3], ['roof-duct', 0.6, 0.6]] },
    { r: M(179.2, 82.46, 216.72, 114.6), h: 24, helipad: true, plant: [['roof-hut', 0.08, 0.5], ['roof-dish', 0.9, 0.15]] },
    { r: M(156.7, 114.6, 186.3, 154.5), h: 20.5, open: true, front: 's', doors: [['s', 8.9 / 29.6], ['s', 20.7 / 29.6]], plant: [['roof-chiller', 0.25, 0.25], ['roof-chiller', 0.45, 0.25], ['roof-hut', 0.8, 0.3], ['roof-skylight', 0.35, 0.7], ['roof-skylight', 0.65, 0.7]] },
    { r: M(186.3, 114.6, 216.8, 149.5), h: 17, open: true, front: 's', doors: [['s', 11.3 / 30.5], ['e', 7.4 / 34.9], ['e', 28.4 / 34.9]], plant: [['roof-skylight', 0.3, 0.6], ['roof-skylight', 0.6, 0.6], ['roof-dish', 0.85, 0.3], ['roof-duct', 0.4, 0.25]] }] },
  { id: 'department', name: 'Department store', style: 'grand', wall: '#b7ab98', trim: '#e2d8c2', accent: '#39506b', sign: 'bag', awnings: 's', canvas: '#39506b', escapes: [['w', 0.35, 2, 0]], parts: [
    // the west wing, the avenue front, the block behind it and the lower dock, cut back for a loading apron (downtown-store.mjs)
    { r: M(...STORE_PARTS[0]), h: 14.5, open: true, front: 's', doors: storeDoors(0), sign: false, plant: [['roof-hut', 0.5, 0.2], ['roof-skylight', 0.5, 0.5, 90], ['water-tank-tower', 0.5, 0.8]] },
    { r: M(...STORE_PARTS[1]), h: 12, open: true, front: 's', doors: storeDoors(1), plant: [['roof-skylight', 0.18, 0.42], ['roof-skylight', 0.3, 0.42], ['roof-skylight', 0.42, 0.42], ['roof-duct', 0.8, 0.4]] },
    { r: M(...STORE_PARTS[2]), h: 10.6, open: true, front: '', sign: false, plant: [['roof-chiller', 0.35, 0.35], ['roof-hut', 0.75, 0.55]] },
    { r: M(...STORE_PARTS[3]), h: 9.2, open: true, front: '', doors: storeDoors(3), sign: false, plant: [['rooftop-condenser', 0.3, 0.5], ['rooftop-condenser', 0.5, 0.5]] },
    { r: M(302.1, 117.18, 325.36, 140.12), h: 7.4, plant: [['roof-hut', 0.3, 0.4], ['rooftop-condenser', 0.7, 0.3], ['rooftop-condenser', 0.7, 0.6]] }] },
  { id: 'bank-row', style: 'plain', wall: '#8b867b', trim: '#6d695f', accent: '#4d5a4f', parts: [{ r: [1226, 376, 1340, 392], h: 4.6, yaw: -14 }] },
  { id: 'bookstore', signs: [['s', 194, 'letter', '#39506b']], name: 'Bookstore', style: 'brick', wall: '#7a5140', trim: '#c9b792', accent: '#2f5443', sign: 'book', awnings: 'ws', canvas: '#2f5443', escapes: [['e', 0.72, 1, 0]], parts: [
    { ...shell('bookstore'), h: 8.6, open: true, front: 'ws', plant: [['roof-skylight', 0.5, 0.35], ['roof-skylight', 0.5, 0.55], ['roof-hut', 0.25, 0.8]] }] },
  { id: 'hotel', name: 'Hotel', style: 'grand', wall: '#b39d80', trim: '#e0d3b8', accent: '#6f2424', sign: 'bed', escapes: [['e', 0.78, 2, 1]], parts: [
    // four parts round its garden court (downtown-hotel.mjs): the front, the wedding's, the staff's and the suites', which stay low for the court's light
    { r: M(...PARTS[0]), h: 16.5, open: true, front: 's', doors: partDoors(0), plant: [['water-tank-tower', 0.2, 0.3], ['roof-hut', 0.7, 0.35], ['roof-chiller', 0.42, 0.65]] },
    { r: M(...PARTS[1]), h: 13, open: true, front: 's', doors: partDoors(1), sign: false, terrace: true },
    { r: M(...PARTS[2]), h: 10, open: true, front: '', doors: partDoors(2), sign: false, plant: [['roof-chiller', 0.4, 0.3], ['roof-skylight', 0.6, 0.7]] },
    { r: M(...PARTS[3]), h: 7.4, open: true, front: '', doors: partDoors(3), sign: false, plant: [['roof-skylight', 0.3, 0.5], ['roof-skylight', 0.7, 0.5]] },
    { r: M(229.6, 176.1, 239.9, 195.3), h: 6.8, plant: [['roof-duct', 0.55, 0.3]] }] },
  { id: 'jewelry', name: 'Jewelry store', style: 'stone', wall: '#a79c8a', trim: '#7d7361', accent: '#43305c', sign: 'gem', awnings: 'w', canvas: '#43305c', parts: [
    { ...shell('jewelry'), h: 7.8, open: true, front: 'w', plant: [['roof-hut', 0.75, 0.4], ['roof-skylight', 0.35, 0.5]] }] },
  { id: 'cafe', name: 'Cafe', style: 'brick', wall: '#9c6a4c', trim: '#dccdaa', accent: '#2f6b69', sign: 'coffee', signs: [['w', 188, 'target', '#3a3f36']], awnings: 'w', canvas: '#2f6b69', units: [['e', 0.3]], parts: [
    { ...shell('cafe'), h: 7.8, open: true, front: 'ws', plant: [['roof-duct', 0.5, 0.25], ['roof-skylight', 0.35, 0.65], ['rooftop-condenser', 0.8, 0.6]] }] },
  // ---- the river's north bank, west of the plaza: a street behind, the promenade in front
  { id: 'brewery', name: 'Brewery', style: 'brick', wall: '#7d4f3c', trim: '#c2b08c', accent: '#2f4a3b', sign: 'mug', awnings: 's', canvas: '#2f4a3b', escapes: [['e', 0.5, 1, 0]], parts: [
    { ...shell('brewery'), h: 10, open: true, front: 's', plant: [['water-tank-tower', 0.2, 0.4], ['roof-duct', 0.55, 0.3], ['roof-hut', 0.8, 0.6]] }] },
  { id: 'records', name: 'Record store', style: 'modern', wall: '#8a8f94', trim: '#4a4f54', accent: '#a8583a', sign: 'note', parts: [
    { ...shell('records'), h: 7.8, open: true, front: 'n', plant: [['roof-skylight', 0.5, 0.4], ['rooftop-condenser', 0.7, 0.75]] }] },
  { id: 'arcade', name: 'Arcade', style: 'club', wall: '#38405c', trim: '#262c42', accent: '#3fb6c9', sign: 'star', parts: [
    { ...shell('arcade'), h: 8.6, open: true, front: '', glow: '#3f6068', plant: [['roof-chiller', 0.3, 0.4], ['roof-hut', 0.75, 0.5]] }] },
  // ---- the far bank
  { id: 'jazz', name: 'Jazz club', style: 'brick', wall: '#5f4048', trim: '#b39c7a', accent: '#4a2c5c', sign: 'sax', awnings: 'n', canvas: '#4a2c5c', parts: [
    { ...shell('jazz'), h: 9.2, open: true, front: 'n', plant: [['roof-hut', 0.25, 0.5], ['roof-duct', 0.65, 0.5]] }] },
  { id: 'tattoo', name: 'Tattoo parlor', style: 'modern', wall: '#6c6a70', trim: '#3c3a40', accent: '#a8382c', sign: 'star', parts: [
    { ...shell('tattoo'), h: 6.6, open: true, front: 'n', plant: [['rooftop-condenser', 0.4, 0.5]] }] },
  { id: 'riverside', style: 'grand', wall: '#a88f74', trim: '#ddcfb2', accent: '#4c5a4a', parts: [
    { r: M(74, 295.5, 90, 306), h: 16.5, plant: [['water-tank-tower', 0.3, 0.5], ['roof-hut', 0.72, 0.5]] }] },
  { id: 'comedy', name: 'Radio station', style: 'brick', wall: '#96603f', trim: '#d6c49c', accent: '#a8382c', sign: 'mic', awnings: 'n', canvas: '#a8382c', parts: [
    { ...shell('comedy'), h: 9, open: true, front: 'n', plant: [['roof-hut', 0.25, 0.5], ['radio-mast', 0.55, 0.5], ['roof-dish', 0.75, 0.3], ['roof-dish', 0.88, 0.65]] }] },
  { id: 'chili', name: 'Chili parlor', style: 'modern', wall: '#b0573a', trim: '#e0cfa8', accent: '#2f6b69', sign: 'taco', awnings: 'e', canvas: '#2f6b69', parts: [
    { ...shell('chili'), h: 5.2, open: true, front: 'e', plant: [['roof-duct', 0.5, 0.4]] }] },
  { id: 'ballroom', name: 'Security company', style: 'modern', wall: '#7f868c', trim: '#4a5056', accent: '#2f3f55', sign: 'shield', parts: [
    { ...shell('ballroom'), h: 8.2, open: true, front: '', plant: [['roof-chiller', 0.5, 0.3], ['roof-hut', 0.3, 0.7], ['roof-dish', 0.75, 0.65]] }] },
  { id: 'bank', name: 'Central bank', style: 'stone', wall: '#c2baa6', trim: '#a0977f', accent: '#b8953a', parts: [
    { r: M(225.9, 280.9, 264.1, 305.6), h: 12.4, open: true, front: '', doors: [['n', 15.1 / 38.2], ['n', 23.1 / 38.2], ['s', 6.1 / 38.2], ['s', 32.4 / 38.2], ['w', 2.5 / 24.7]], columns: 'n', plant: [['roof-skylight', 0.35, 0.5], ['roof-skylight', 0.5, 0.5], ['roof-skylight', 0.65, 0.5], ['roof-chiller', 0.2, 0.25], ['roof-hut', 0.82, 0.3]] },
    { r: M(264.1, 285, 277, 305.5), h: 7.6, plant: [['roof-chiller', 0.5, 0.35], ['rooftop-condenser', 0.5, 0.75]] }] },
  { id: 'gallery', name: 'Gallery', style: 'stone', wall: '#d2ccbe', trim: '#aaa28f', accent: '#2f3b4a', sign: 'frame', parts: [
    { ...shell('gallery'), h: 9, open: true, front: 'n', plant: [['roof-skylight', 0.5, 0.25], ['roof-skylight', 0.5, 0.5], ['roof-skylight', 0.5, 0.75]] }] },
  { id: 'diner', name: 'Diner and garage', style: 'modern', wall: '#8fa9ad', trim: '#dfe3e0', accent: '#b5402f', signs: [['n', 337, 'coffee', '#b5402f'], ['w', 295.4, 'wrench', '#39506b']], awnings: 'n', canvas: '#b5402f', parts: [
    { ...shell('diner'), h: 7.6, open: true, front: 'n', plant: [['roof-duct', 0.4, 0.35], ['roof-skylight', 0.7, 0.6]] }] },
  { id: 'speakeasy', name: 'Tailor', style: 'brick', wall: '#5a463c', trim: '#a8977a', accent: '#22403a', sign: 'hanger', awnings: 'n', canvas: '#22403a', escapes: [['w', 0.6, 1, 0]], parts: [
    { ...shell('speakeasy'), h: 9.4, open: true, front: 'n', plant: [['roof-hut', 0.3, 0.4], ['roof-dish', 0.75, 0.6]] }] },
  { id: 'site-west', style: 'plain', wall: '#8d8a84', trim: '#6c6963', accent: '#5a5f55', parts: [
    { r: [896, 64, 958, 212], h: 13, plant: [['roof-hut', 0.5, 0.25], ['roof-chiller', 0.5, 0.5, 90], ['water-tank-tower', 0.5, 0.8]] },
    { r: [958, 186, 1062, 244], h: 8.4, plant: [['roof-chiller', 0.3, 0.4], ['roof-skylight', 0.7, 0.5]] }] },
];

/** The construction site's ground and crane; the rest is scripts/downtown-site-plan.mjs. */
export const SITE = {
  /** The yard's bare earth, inside the hoarding. */
  earth: [[[964, 66], [1296, 66], [1296, 180], [964, 180]], [[1068, 180], [1410, 180], [1421, 330], [1068, 262]], [[1296, 68], [1404, 157], [1410, 180], [1296, 180]]],
  crane: { base: [1045, 135], tip: [1240, 118] },
};

export const FOUNTAIN = [696, 662];
/** Raised beds with trees, on the plaza and along the pavements: rects. */
export const BEDS = [
  [552, 592, 614, 622], [700, 590, 752, 614], [552, 644, 600, 684], [552, 706, 612, 738],
  [722, 706, 768, 738], [774, 632, 806, 684], [782, 728, 846, 750], [310, 734, 402, 756],
  [570, 330, 596, 480], [976, 330, 1002, 490], [476, 500, 498, 566], [446, 598, 496, 632],
  [1000, 716, 1210, 734], [1296, 640, 1308, 720],
  // round the river: the pocket park, the bank's forecourt and the promenades
  M(170, 291, 180, 298), M(184, 286, 194, 296), M(184, 299, 196, 305), M(128, 298, 142, 305), M(229, 273.6, 239, 277.6), M(251, 273.6, 261, 277.6),
  // the plaza's garden, four beds round a crossing
  M(120, 226, 132, 232), M(138, 226, 150, 232), M(120, 238, 132, 244), M(138, 238, 149, 244),
  M(284, 241.5, 304, 246.5), M(334, 241.5, 356, 246.5), M(203, 231.5, 217, 238),
];
/** Lone trees standing in the pavement. */
export const TREES = [[296, 200], [328, 186], [352, 210], [744, 200], [222, 350], [262, 388], [250, 520], [586, 512], [490, 310], [1330, 420], [1240, 505]];
/** Players start here, looking at the middle: behind a corner each, none in another's sight. */
export const STARTS = [
  ['north', px([240, 40])], ['northeast', [1398, 190]], ['southeast', px([352, 232])],
  ['far-east', px([381, 299])], ['far-west', px([25.5, 307])], ['west', [268, 222]],
];

/**
 * Street life, each where the place it belongs to would put it: [prefab, first, count, step
 * in meters, yaw, colors].
 */
export const STREET = [
  // tables outside those that serve
  ['umbrella-table', [350, 188], 2, [5.5, 0], 0, { canvas: '#5b3a28' }],
  ['umbrella-table', [474, 420], 3, [0, 5.2], 0],
  ['umbrella-table', px([335, 217]), 1, [0, 0], 0], ['umbrella-table', px([346.6, 217]), 2, [7, 0], 0],
  ['umbrella-table', px([109.4, 29]), 1, [0, 0], 0, { canvas: '#2f4a3b' }], ['umbrella-table', px([109.4, 37.6]), 1, [0, 0], 0, { canvas: '#2f4a3b' }],
  // the plaza: benches round the fountain, looking at it, and bollards along its curb
  ['park-bench', [696, 634], 1, [0, 0], 0], ['park-bench', [696, 690], 1, [0, 0], 180],
  ['park-bench', [664, 662], 1, [0, 0], 90], ['park-bench', [728, 662], 1, [0, 0], -90],
  ['street-bollard', [636, 586], 10, [1.7, 0], 0], ['street-bollard', [544, 770], 7, [0, 2], 0], ['street-bollard', [937, 770], 5, [0, 2.1], 0],
  // the bookstore, police, bank and headquarters
  ['bike-rack', [796, 612], 1, [0, 0], 90], ['bike-rack', [604, 536], 1, [0, 0], 0],
  ['flagpole', [310, 727], 1, [0, 0], 0], ['flagpole', [382, 727], 1, [0, 0], 0],
  ['flagpole', [1058, 526], 1, [0, 0], 0], ['flagpole', [1218, 518], 1, [0, 0], 0],
  ['flagpole', [666, 536], 1, [0, 0], 0], ['flagpole', [818, 536], 1, [0, 0], 0],
  ['flower-planter', [700, 540], 1, [0, 0], 0], ['flower-planter', [742, 540], 1, [0, 0], 0], ['flower-planter', [784, 540], 1, [0, 0], 0],
  // service ways: bins by back doors
  ['dumpster', px([149, 17.2]), 1, [0, 0], 0], ['dumpster', [330, 487], 1, [0, 0], 180], ['dumpster', [1250, 398], 1, [0, 0], 0],
  ['wheelie-bin', [350, 487], 3, [1, 0], 0], ['wheelie-bin', [1360, 616], 3, [1, 0], 180],
  // the bus stops of the south street, where the picture has its tram
  ['bus-stop', [470, 758], 1, [0, 0], 0, { accent: '#2f6f9a' }], ['bus-stop', [1130, 757], 1, [0, 0], 0],
  ['fire-hydrant', [552, 246], 1, [0, 0], 180], ['fire-hydrant', [916, 440], 1, [0, 0], 90], ['fire-hydrant', [420, 762], 1, [0, 0], 0], ['fire-hydrant', [1246, 640], 1, [0, 0], 90],
  // the garden's clipped hedges, along its beds' outer sides, and its benches
  ['hedge-run', px([121.3, 225.4]), 5, [2.34, 0], 0], ['hedge-run', px([139.3, 225.4]), 5, [2.34, 0], 0], ['hedge-run', px([121.3, 244.6]), 5, [2.34, 0], 0],
  ['park-bench', px([135, 239]), 1, [0, 0], 180], ['park-bench', px([135, 231]), 1, [0, 0], 0],
  // the night market: two rows of stalls facing over an aisle, tables at its end
  ['market-stall-grill-shut', px([178, 231]), 1, [0, 0], 0], ['market-stall-drinks', px([183, 231]), 1, [0, 0], 0], ['market-stall-noodles-left', px([188, 231]), 1, [0, 0], 0], ['market-stall-popcorn', px([193, 231]), 1, [0, 0], 0],
  ['market-stall-noodles', px([178, 240]), 1, [0, 0], 180, { canvas: '#39506b' }], ['market-stall-popcorn', px([183, 240]), 1, [0, 0], 180, { canvas: '#a8382c' }], ['market-stall-grill', px([188, 240]), 1, [0, 0], 180, { canvas: '#4f7a4a' }], ['market-stall-drinks-down', px([193, 240]), 1, [0, 0], 180, { canvas: '#c8708a' }],
  ['picnic-bench', px([199.5, 230]), 1, [0, 0], 90], ['picnic-bench-tipped', px([199.5, 234.6]), 1, [0, 0], 74], ['picnic-bench', px([199.5, 239.2]), 1, [0, 0], 90],
  ['founders-statue', px([362.8, 137.5]), 1, [0, 0], -90],
  // the river's streets
  ['umbrella-table', px([33, 268]), 1, [0, 0], 0, { canvas: '#2f4a3b' }], ['umbrella-table', px([49, 268]), 1, [0, 0], 0, { canvas: '#2f4a3b' }],
  ['umbrella-table', px([169, 295]), 1, [0, 0], 0, { canvas: '#2f6b69' }], ['umbrella-table', px([334, 278]), 1, [0, 0], 0, { canvas: '#b5402f' }], ['umbrella-table', px([347, 278]), 1, [0, 0], 0, { canvas: '#b5402f' }],
  ['park-bench', px([126, 266.8]), 1, [0, 0], 180], ['park-bench', px([220, 246.5]), 1, [0, 0], 180], ['park-bench', px([234, 246.5]), 1, [0, 0], 180], ['park-bench', px([262, 246.5]), 1, [0, 0], 180],
  ['park-bench', px([182, 302]), 1, [0, 0], 90], ['park-bench', px([144.5, 301]), 1, [0, 0], 90],
  ['flagpole', px([227, 278.8]), 1, [0, 0], 0], ['flagpole', px([263, 278.8]), 1, [0, 0], 0],
  ['bus-stop', px([128, 307.4]), 1, [0, 0], 0], ['bus-stop', px([298, 307.4]), 1, [0, 0], 0],
  ['dumpster', px([72, 293.6]), 1, [0, 0], 0], ['dumpster', px([355.4, 295]), 1, [0, 0], 90], ['wheelie-bin', px([110.5, 256]), 3, [0, 1], 90],
  ['fire-hydrant', px([60, 245]), 1, [0, 0], 180], ['fire-hydrant', px([200, 308]), 1, [0, 0], 0], ['fire-hydrant', px([340, 308]), 1, [0, 0], 0],
  ['street-mailbox', [774, 226], 1, [0, 0], 180], ['street-mailbox', [930, 730], 1, [0, 0], 0],
];
/** Signals at the big crossings, each on a corner with its arm over the road. */
export const SIGNALS = [[[566, 300], 180], [[502, 480], 0], [[914, 490], 0], [[972, 318], 180], [[868, 240], 180], [[1384, 385], 0], [px([24.2, 245.2]), 0], [px([310.8, 240.7]), 180], [px([24.2, 307.8]), 0], [px([310.8, 307.8]), 180]];

/** Street wear: iron covers in the lanes, and the parking bays marked along two streets. */
export const COVERS = [[590, 262], [812, 150], [545, 420], [955, 420], [730, 572], [1190, 334], [1040, 562], [1446, 600], [360, 795], [1210, 796], [190, 680], [1280, 660]];
/** Bays: from, to along the curb, and which way they open ([x, z] in meters). */
export const BAYS = [[[1010, 766], [1090, 766], [0, 2.4]], [[1170, 766], [1240, 766], [0, 2.4]], [[784, 90], [784, 185], [2.4, 0]], [[508, 345], [508, 460], [2.4, 0]], [[222, 625], [222, 705], [-2.4, 0]]];
