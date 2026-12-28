// Blackwater's stone wharf and the ground either side of the ship (HB-2), built from the middle's plan
// (blackwater-middle-plan.mjs, STONE_BAYS, and the sea blocks and waiting trailers among PIECES), used by
// gen-blackwater.mjs in map meters, heights too. Stone for the breakwater waits in bays of stacked
// concrete blocks at the basin's head; the blocks cast from it stand in courses along the basin's east
// quay and over the south-east quay; trailers wait in numbered lanes north of the berth. Its loot is blackwater-loot.mjs.
import { PIECES, STONE_BAYS, TRAILER_LANES } from './blackwater-middle-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';

const GROUND = 2;
const C = { block: '#989488', other: '#918d82', stud: '#87837a', line: '#cfcab8', word: '#4c5254' };
/** A wall block: its length, its thickness, its height; how many courses. */
const L = 1.6, W = 0.8, COURSES = 4;
/** A bay across and deep, over its walls; the heap's depth from the back wall's face, its crest and height. */
const ACROSS = 9.6, DEEP = 8.8, HEAP = { d: 4, crest: 3.2, h: 2.8 };
const STONE = [['#77787a', '#86878a'], ['#a08a6c', '#b19b7b'], ['#77787a', '#86878a'], ['#8f8b80', '#a09c90'], ['#a08a6c', '#b19b7b']];

/** One course's blocks along a wall `n` blocks long: every other course starts on a half, so the joints break. */
const course = (n, k) => {
  const cuts = k % 2 ? [0, L / 2, ...Array.from({ length: n - 1 }, (_, i) => L / 2 + (i + 1) * L), n * L] : Array.from({ length: n + 1 }, (_, i) => i * L);
  return cuts.slice(1).map((c, i) => [cuts[i], c]);
};

function bay({ rect: [x0, z0, x1, z1], open }, n) {
  // u across the bay, v from its back wall to its mouth
  const at = (u, v) => (open === 's' ? [x0 + u, z0 + v] : open === 'n' ? [x0 + u, z1 - v] : [x1 - v, z0 + u]);
  const rect = (u0, v0, u1, v1) => { const [a, b] = at(u0, v0), [c, d] = at(u1, v1); return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]; };
  const out = [], walls = [];
  for (let k = 0; k < COURSES; k++) {
    // a hair of batter between courses, so each one's edge shows
    const s = k % 2 ? 0.02 : 0, y = GROUND + k * W;
    for (const [a, b] of course(6, k)) walls.push([rect(a, s, b, W - s), y, k]);
    for (const u of [0, ACROSS - W]) for (const [a, b] of course(5, k)) walls.push([rect(u + s, W + a, u + W - s, W + b), y, k]);
  }
  walls.forEach(([r, y, k], i) => {
    out.push(box(...r, r2(y), r2(y + W), i % 3 === 1 ? C.other : C.block));
    if (k === COURSES - 1) { const x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2; out.push(drawn(x - 0.17, z - 0.17, x + 0.17, z + 0.17, r2(y + W), r2(y + W + 0.13), C.stud)); }
  });
  // the heap, wall to wall against the back, too steep to walk up, and three low stones rolled off its foot
  const [low, high] = STONE[n], w0 = W + 0.02, w1 = ACROSS - W - 0.02, um = (w0 + w1) / 2;
  const P = (list) => list.map(([u, v, y]) => { const [x, z] = at(u, v); return [r3(x), r3(y), r3(z)]; });
  const hull = (pts, color) => { const q = P(pts), [ox, oz] = [r2(q.reduce((a, p) => a + p[0], 0) / q.length), r2(q.reduce((a, p) => a + p[2], 0) / q.length)]; return { type: 'hull', pos: [ox, GROUND, oz], color, points: q.map(([x, y, z]) => [r3(x - ox), y, r3(z - oz)]) }; };
  const f = W + 0.02, h = HEAP.h;
  out.push(hull([[w0, f, 0], [w1, f, 0], [w0, W + HEAP.d - 0.4, 0], [um - 1.4, W + HEAP.d, 0], [um + 1.6, W + HEAP.d, 0], [w1, W + HEAP.d - 0.6, 0], [w0, f, h - 0.5], [w1, f, h - 0.6], [w0, W + 2.5, h - 0.6], [w1, W + 2.3, h - 0.7], [um - 1.6, f, h - 0.05], [um + 1.3, f, h], [um - 1.2, W + HEAP.crest - 0.5, h - 0.05], [um + 1, W + HEAP.crest - 0.6, h]], low));
  // what stops you and a shot: hulls are drawn only
  out.push(box(...rect(w0, f, w1, W + 3.1), GROUND, r2(GROUND + h - 0.1), low, { invisible: true, stopsShots: true }));
  for (const [u, v, r] of [[w0 + 1.1, W + HEAP.d + 0.2, 0.32], [w1 - 1.5, W + HEAP.d + 0.1, 0.36], [w1 - 3.1, W + HEAP.d + 0.6, 0.24]])
    out.push(hull([[-1, -0.6, 0], [0.7, -0.9, 0], [1, 0.5, 0], [-0.5, 0.95, 0], [-0.75, -0.4, 1], [0.45, -0.6, 1.25], [0.6, 0.35, 1.05], [-0.35, 0.55, 0.9]].map(([a, b, y]) => [u + a * r, v + b * r, y * r]), high));
  // its number, on the end of each wing
  for (const u of [W / 2, ACROSS - W / 2]) { const [x, z] = at(u, DEEP); out.push(...paint(String(n + 1), { at: [x, GROUND + 1.72, z], out: open === 's' ? [0, 1] : open === 'n' ? [0, -1] : [-1, 0], cell: 0.09, color: C.word })); }
  return out.map((q, i) => ({ id: `stone-bay-${n + 1}-${i + 1}`, ...q }));
}
export const stoneBays = () => STONE_BAYS.flatMap(bay);

const mid = ([a, b, c, d]) => [r2((a + c) / 2), r2((b + d) / 2)];
/** The blocks: set down by crane, so none stands quite square, by a fixed turn along the course. */
export const seaBlocks = () => PIECES.filter((t) => t.name === 'sea block').map(({ rect }, k) => prefab('sea-block', ...mid(rect), { id: `sea-block-${k + 1}`, yaw: (k % 2) * 90 + [0, 1.5, -1, 2, -2][k % 5] }, GROUND));

/** The trailers and their lanes: a line either side of each and its number at the mouth. */
export function trailerLanes() {
  const { x0, pitch, count, z0, z1 } = TRAILER_LANES;
  const lines = Array.from({ length: count + 1 }, (_, i) => x0 + i * pitch).map((x) => drawn(x - 0.08, z0, x + 0.08, z1, GROUND, GROUND + 0.02, C.line));
  const parts = PIECES.filter((t) => t.trailer).map(({ rect, trailer }, k) => prefab(trailer, ...mid(rect), { id: `wait-trailer-${k + 1}` }, GROUND));
  return [...lines.map((q, i) => ({ id: `wait-lane-${i + 1}`, ...q })), ...parts];
}
