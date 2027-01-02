// Downtown's riverwalk, built from scripts/downtown-river-plan.mjs for scripts/gen-downtown.mjs:
// the cut (bed, walks, walls), the rooms in its walls, the ways down and across, and what
// stands along the water. Each reach is built square in its own frame. Everything a body or a
// shot can meet is solid; the ground over the cut is open (`holes`), so nothing here may gape.
import { frame } from './mapkit/frame.mjs';
import { less } from './mapkit/faces.mjs';
import { along, box, drawn, group, label, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { hung, onFace, opening, PAINT } from './downtown-exteriors.mjs';
import { bankBelow } from './downtown-bank.mjs';
import * as R from './downtown-river-plan.mjs';
import { DUG } from './downtown-riverrooms-plan.mjs';

const { WALK, WATER, BED, STREET, HALF, HALF_RIVER, REACHES, at } = R;
const C = {
  flag: '#a3957c', joint: '#857862', flags: ['#b0a288', '#968870', '#a98f74'], edge: '#c4b89e', stone: '#b5a78c', stoneDark: '#988b73',
  cap: '#cfc4ac', bed: '#33493f', water: '#3f6b57', iron: '#2b2e31', asphalt: '#33363a', walk: '#8f8b84', room: '#8a7d6a', ceiling: '#5f5445', dark: '#15181a',
};
const RAD = 180 / Math.PI;
const yaw = (r) => r2(-Math.atan2(REACHES[r].dir[1], REACHES[r].dir[0]) * RAD);
const frames = Object.fromEntries(Object.keys(REACHES).map((r) => [r, frame({ x: REACHES[r].at[0], z: REACHES[r].at[1], yaw: yaw(r) })]));
/** Across the cut toward a bank. */
const sign = (bank) => (bank === 'n' ? -1 : 1);
/** The wall of a bank as a face to dress, looking at the water. */
const face = (bank, a, b) => ({ side: bank === 'n' ? 's' : 'n', along: 'x', c: sign(bank) * HALF, a, b, s: -sign(bank) });
/** A box by its distances from the middle toward a bank. */
const banked = (bank, u0, u1, o0, o1, y0, y1, color, extra = {}, make = box) => {
  const s = sign(bank);
  return make(u0, Math.min(s * o0, s * o1), u1, Math.max(s * o0, s * o1), y0, y1, color, extra);
};
const SIDE = 0.3; // a room's side and back walls
const FRONT = 0.5; // the cut's own walls
const THIN = 0.4; // the fronts of rooms with a wall of their own behind (downtown-riverrooms-plan.mjs)
const ROOF = -0.9; // a room's ceiling

// ---------------------------------------------------------------- what is below the street

/** A room's stair up into the building over it, along its bank: the landing's start, the flight's foot and head, its far side. */
const wellOf = ({ r, bank, well: [x0, , x1, z1] }) => { const u = (x) => r3(x - REACHES[r].at[0]); return [u(x0 - R.CELLAR_LANDING), u(x0), u(x1), r3(sign(bank) * (z1 - REACHES[r].at[1]))]; };
const spans = [];
for (const [r, x0, z0, x1, z1] of DUG) {
  const at = r ?? (x0 > REACHES.C.at[0] ? 'C' : 'A'), [ox, oz] = r ? [0, 0] : REACHES[at].at, [o0, o1] = [z0 - oz, z1 - oz], s = Math.sign(o0);
  spans.push([at, s < 0 ? 'n' : 's', x0 - ox - 0.1, x1 - ox + 0.1, HALF, Math.max(Math.abs(o0), Math.abs(o1)) + 0.1]);
}
for (const m of R.ROOMS) {
  if (m.front || m.stage) spans.push([m.r, m.bank, m.u[0] - SIDE, m.u[1] + SIDE, HALF, HALF + m.deep + SIDE]);
  if (m.well) spans.push([m.r, m.bank, ...wellOf(m).slice(0, 1).map((u) => u - SIDE), wellOf(m)[2] + SIDE, HALF + m.deep, wellOf(m)[3] + SIDE]);
  if (m.tail) spans.push([m.r, m.bank, m.tail[0] - SIDE, m.tail[1] + SIDE, HALF + m.deep, HALF + m.deep + m.tail[2]]);
}
spans.push([R.THEATER.r, 'n', R.THEATER.u[0] - 0.5, R.THEATER.u[1] + 0.5, HALF, HALF + R.THEATER.deep + SIDE]);
const inside = (pts, x, z) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [[a, b], [d, e]] = [pts[i], pts[j]]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; }
  return c;
};
const CUT = (o) => [...R.line(-o), ...R.line(o).reverse()];
const cutWide = CUT(HALF + FRONT);
const cut = CUT(HALF);
/** Whether a map point is over the open cut (its water and walks). */
export const overCut = (x, z) => inside(cut, x, z);
/** Whether a map point has the riverwalk or one of its rooms under it. */
export const below = (x, z) => inside(cutWide, x, z) || bankBelow.some(([a, b, c, d]) => x > a && x < c && z > b && z < d) || (x > 4.4 && x < 5.1 && Math.abs(z - 281) < HALF + FRONT) || (x > 382.9 && x < 383.6 && Math.abs(z - 260) < HALF + FRONT)
  || spans.some(([r, bank, u0, u1, o0, o1]) => { const [u, o] = frames[r].toLocal(x, z); const q = o * sign(bank); return u >= u0 && u <= u1 && q >= o0 && q <= o1; });
/** The street-level slots over the back stairs, as map rects. */
export const SLOTS = R.ROOMS.filter((m) => m.tail).map((m) => {
  const [a, b] = [HALF + m.deep, HALF + m.deep + m.tail[2]];
  const [p, q] = [at(m.r, m.tail[0], sign(m.bank) * a), at(m.r, m.tail[1], sign(m.bank) * b)];
  return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
});
/** Openings in the parapets, kept clear by whatever is spaced along the edge. */
export const GAPS = [
  ...R.STAIRS.map((s) => at(s.r, s.u + 1.1, sign(s.bank) * (HALF + 0.8))),
  ...['n', 's'].map((b) => at(R.IRON_BRIDGE.r, R.IRON_BRIDGE.u, sign(b) * (HALF + 0.8))),
  ...SLOTS.flatMap(([x0, z0, x1, z1]) => [[(x0 + x1) / 2, z0 - 1], [(x0 + x1) / 2, z1 + 1]]),
];
/** The ground's cells to open: every one the riverwalk is under any part of. */
export function holes([ox, oz], cell, cols, rows) {
  const out = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      let hit = false;
      for (let a = 0; a <= 8 && !hit; a++) for (let b = 0; b <= 8 && !hit; b++) hit = below(ox + (i + a / 8) * cell, oz + (j + b / 8) * cell);
      if (hit) out.push([i, j]);
    }
  return out;
}

// ---------------------------------------------------------------- the cut

const parts = { A: [], B: [], C: [] };
const whole = [];
/** A floor over a stretch of the cut as its true outline, drawn; its solid is laid by reach. */
function floor(id, o0, o1, y0, y1, color) {
  const [p, q] = [R.line(o0), R.line(o1)];
  for (let i = 0; i < 3; i++) {
    const c = [p[i], p[i + 1], q[i + 1], q[i]];
    whole.push({ type: 'hull', id: `${id}-${i + 1}`, pos: [r2(c[0][0]), y0, r2(c[0][1])], color, points: c.flatMap(([x, z]) => [0, r2(y1 - y0)].map((y) => [r2(x - c[0][0]), y, r2(z - c[0][1])])) });
  }
}
floor('bed', -HALF_RIVER, HALF_RIVER, BED - 0.3, BED, C.bed);
floor('walk-n', -HALF, -HALF_RIVER, WALK - 0.3, WALK, C.flag);
floor('walk-s', HALF_RIVER, HALF, WALK - 0.3, WALK, C.flag);
for (const r of Object.keys(REACHES)) {
  const L = REACHES[r].len;
  const out = parts[r];
  const lift = r === 'B' ? 0.03 : 0; // so what meets at a bend isn't drawn twice at one height
  const [e0, e1] = [r === 'A' ? 0 : 1.6, r === 'C' ? 0 : 1.6]; // past the bends, so nothing gapes at them
  const solid = { invisible: true, stopsShots: true };
  out.push(box(-e0, -HALF_RIVER, L + e1, HALF_RIVER, BED - 0.3, BED, C.bed, solid));
  for (const bank of ['n', 's']) {
    const s = sign(bank);
    const f = face(bank, 0, L);
    // where this bank's own line starts and ends, short or long of the reach by the bend
    const ends = [r === 'A' ? 0 : frames[r].toLocal(...R.miter(r === 'B' ? 1 : 2, s * HALF))[0], r === 'C' ? L : frames[r].toLocal(...R.miter(r === 'A' ? 1 : 2, s * HALF))[0]];
    const past = [r === 'A' ? 0 : 0.85, r === 'C' ? 0 : 0.85]; // over the wedge a bend leaves
    out.push(banked(bank, ends[0] - past[0], ends[1] + past[1], HALF_RIVER, HALF, WALK - 0.3, WALK, C.flag, solid));
    // the water's edge: a pale curb, and a course of stone under it
    const lip = (e, o) => (Math.abs(e) < 0.01 || Math.abs(e - L) < 0.01 ? e : frames[r].toLocal(...R.miter((r === 'B' && e < L / 2) || r === 'A' ? 1 : 2, s * o))[0]);
    out.push(banked(bank, lip(ends[0], 5) - (e0 && 0.04), lip(ends[1], 5) + (e1 && 0.04), HALF_RIVER, HALF_RIVER + 0.3, BED - 0.3, WALK - 0.3, C.stoneDark));
    out.push(banked(bank, lip(ends[0], 5), lip(ends[1], 5), HALF_RIVER - 0.08, HALF_RIVER + 0.42, WALK - 0.25, WALK + 0.03 + lift, C.edge, {}, drawn));
    // flagstones: joints across and along, and every few stones another shade
    for (let u = Math.ceil(ends[0] / 1.6) * 1.6 + 0.8, k = 0; u < ends[1] - 0.6; u += 1.6, k++) {
      out.push(banked(bank, u - 0.025, u + 0.025, HALF_RIVER + 0.42, HALF, WALK, WALK + 0.012, C.joint, {}, drawn));
      const row = (k * 5 + (s > 0 ? 2 : 0)) % 4;
      if (u + 1.6 < ends[1]) out.push(banked(bank, u + 0.05, u + 1.55, HALF_RIVER + 0.5 + row * 1.37, HALF_RIVER + 1.75 + row * 1.37, WALK, WALK + 0.008, C.flags[k % 3], {}, drawn));
    }
    for (const o of [6.8, 8.17, 9.54]) out.push(banked(bank, lip(ends[0], o) + 0.05, lip(ends[1], o) - 0.05, o, o + 0.05, WALK, WALK + 0.016, C.joint, {}, drawn));
    // the wall between the rooms: stone, in courses, on buttresses
    const rooms = R.ROOMS.filter((m) => m.r === r && m.bank === bank);
    const theater = R.THEATER.r === r && bank === 'n' ? [R.THEATER.u[0] - 0.5, R.THEATER.u[1] + 0.5] : null;
    const cuts = [...rooms.map((m) => [m.u[0] - SIDE, m.u[1] + SIDE]), ...(theater ? [theater] : [])].sort((p, q) => p[0] - q[0]);
    const flights = R.STAIRS.filter((q) => q.r === r && q.bank === bank).map((q) => (q.way > 0 ? [q.u, q.u + 9.8] : [q.u - 7.6, q.u + 2.2]));
    const decks = R.ROAD_BRIDGES.filter((q) => q.r === r).map((q) => q.x.map((x) => x - REACHES[r].at[0]));
    // where the bank turns in, the walls' backs would meet: the last of B's is thinner
    const thin = r !== 'B' ? [] : bank === 'n' ? [[ends[0], ends[0] + 0.4]] : [[ends[1] - 0.4, ends[1]]];
    for (const [a, b] of thin) out.push(banked(bank, a, b, HALF, HALF + 0.2, WALK - 0.3, -0.05, C.stone));
    // under a road's vault the wall is left plain
    const plain = decks;
    const kept = (t, w) => plain.some(([a, b]) => t > a - w && t < b + w);
    for (const [a, b] of less(ends, [...cuts, ...thin])) {
      // thinner where a place is dug out behind it
      const dug = spans.filter((q) => q[0] === r && q[1] === bank && q[2] < b && q[3] > a).map((q) => [q[2], q[3]]);
      for (const [thick, runs] of [[FRONT, less([a, b], dug)], [THIN, less([a, b], less([a, b], dug))]]) for (const [p, q] of runs) {
        out.push(banked(bank, p, q, HALF, HALF + thick, WALK - 0.3, ROOF, C.stone));
        for (const [t, u] of less([p, q], decks)) out.push(banked(bank, t, u, HALF, HALF + thick, ROOF, -0.05, C.stone));
      }
      for (const [p, q] of less([a, b], flights)) {
        [[0, 0.55, 0.12], [1.6, 1.72, 0.05], [2.7, 2.82, 0.05], [3.8, 3.92, 0.05]].forEach(([y0, y1, d]) => out.push(onFace(f, p, q, 0, d, WALK + y0, WALK + y1, C.stoneDark)));
        const n = Math.floor((q - p) / 6.5);
        for (let i = 1; i <= n; i++) {
          const t = p + ((q - p) * i) / (n + 1);
          if (kept(t, 0.5)) continue;
          out.push(onFace(f, t - 0.4, t + 0.4, 0, 0.45, WALK, -0.65, C.stone, box), onFace(f, t - 0.48, t + 0.48, 0, 0.53, WALK, WALK + 0.5, C.stoneDark), onFace(f, t - 0.48, t + 0.48, 0, 0.53, -0.95, -0.75, C.cap));
        }
        const spots = n > 0 ? Array.from({ length: n + 1 }, (_, i) => p + ((q - p) * (i + 0.5)) / (n + 1)) : q - p > 3.6 ? [(p + q) / 2] : [];
        spots.forEach((t, i) => {
          if (t < ends[0] + 2.2 || t > ends[1] - 2.2) return; // the corner of a bend
          if (kept(t, 1.6)) return;
          out.push(hung(f, 'ivy-drape', t, -0.4, 0.02));
          out.push(i % 2 || (q - p) / (n + 1) < 4.6 ? hung(f, 'park-bench', t, WALK, 0.75) : hung(f, 'stone-planter', t, WALK, 0.62));
        });
      }
    }
    // along the street's edge: a string course under it, and a parapet with its openings
    const open = [
      ...R.STAIRS.filter((q) => q.r === r && q.bank === bank).map((q) => [q.u, q.u + 2.2]),
      ...(theater ? [theater] : []),
      ...(R.IRON_BRIDGE.r === r ? [[R.IRON_BRIDGE.u - R.IRON_BRIDGE.w / 2, R.IRON_BRIDGE.u + R.IRON_BRIDGE.w / 2]] : []),
      ...R.ROAD_BRIDGES.filter((q) => q.r === r).map((q) => q.x.map((x) => x - REACHES[r].at[0])),
    ];
    for (const [a, b] of less(ends, theater ? [theater] : [])) out.push(onFace(f, a, b, 0, 0.18, -0.5, STREET, C.cap));
    for (const [a, b] of less(ends, open)) {
      out.push(banked(bank, a, b, HALF - 0.06, HALF + 0.4, STREET + 0.85, STREET + 0.97 + lift, C.cap, {}, drawn));
      const n = Math.max(1, Math.round((b - a) / 5));
      const piers = Array.from({ length: n + 1 }, (_, i) => Math.min(b - 0.25, Math.max(a + 0.25, a + ((b - a) * i) / n)));
      for (const [p, q] of less([a, b], piers.map((t) => [t - 0.25, t + 0.25]))) out.push(banked(bank, p, q, HALF + 0.02, HALF + 0.32, STREET, STREET + 0.85, C.stone));
      for (const t of piers) {
        out.push(banked(bank, t - 0.25, t + 0.25, HALF, HALF + 0.42, STREET, STREET + 1.12, C.stoneDark), banked(bank, t - 0.3, t + 0.3, HALF - 0.08, HALF + 0.48, STREET + 1.12, STREET + 1.22 + lift, C.cap, {}, drawn));
      }
    }
  }
}

// ---------------------------------------------------------------- the rooms in the walls

/** Turns an opening's square head into an arch: its corners filled, stones round it, drawn. */
function arch(f, o, y, color, out) {
  const [w, top] = [o.width / 2, y + o.top];
  const rise = Math.min(0.75, w * 0.6);
  const curve = (t) => rise * Math.sqrt(Math.max(0, 1 - t * t)); // t: -1..1 across it
  const z = (d) => f.c + f.s * d;
  for (const s of [-1, 1]) {
    const pts = [[1, 0], [0.92, curve(0.92)], [0.75, curve(0.75)], [0.5, curve(0.5)], [0.2, curve(0.2)], [1, rise + 0.01]];
    out.push({ type: 'hull', pos: [r2(o.at), r2(top - rise), r2(z(-0.12))], color, points: pts.slice(0, 1).concat([[1, rise + 0.01], [0.15, rise + 0.01], [0.55, curve(0.55)]]).flatMap(([t, v]) => [-0.06, 0.14].map((d) => [r2(s * t * w), r2(v), r2(f.s * d)])) });
  }
  const n = w > 2 ? 15 : 9;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    const [p, q] = [Math.cos(a) * (w + 0.18), Math.sin(a) * (rise + 0.22)];
    const turn = Math.atan2(Math.cos(a) * -rise, Math.sin(a) * w); // along the curve, not a full circle's
    const big = i === (n - 1) / 2;
    out.push({ type: 'box', pos: [r2(o.at + p), r2(top - rise + q - 0.16), r2(z(0.08))], size: [big ? 0.36 : w > 2 ? 0.5 : 0.44, big ? 0.52 : 0.3, 0.16], roll: r2(turn * RAD), color: big ? C.cap : C.stoneDark, collide: false });
  }
}
const labels = [];
for (const m of R.ROOMS) {
  const [a, b] = m.u;
  const out = [];
  const f = face(m.bank, a, b);
  const back = HALF + m.deep;
  const mid = (a + b) / 2;
  const put = (...q) => out.push(banked(m.bank, ...q));
  const deep = m.front || m.stage ? FRONT : THIN;
  if (m.front) put(a - SIDE, b + SIDE, HALF, HALF + FRONT, WALK - 0.3, WALK, C.room);
  else if (m.stage) {
  put(a - SIDE, b + SIDE, HALF, back + SIDE, WALK - 0.3, WALK, m.stage ? C.flag : C.room);
  put(a - SIDE, b + SIDE, HALF + FRONT, back + SIDE, ROOF, -0.05, C.ceiling);
  // its sides, each with the door to what is behind them (STAGE_DOOR), and a step up to the boards
  for (const [p, q, e] of [[a - SIDE, a, a], [b, b + SIDE, b - 0.6]]) {
    const [d0, d1] = R.STAGE_DOOR;
    put(p, q, HALF + FRONT, d0, WALK, ROOF, m.wall); put(p, q, d1, back + SIDE, WALK, ROOF, m.wall); put(p, q, d0, d1, WALK + 2.5, ROOF, m.wall);
    put(e, e + 0.6, d0 - 0.1, d1 + 0.1, WALK, WALK + 0.21, '#6b4d33');
  }
  // beams across the ceiling
  for (let u = a + 1.5; u < b - 0.5; u += 2.4) put(u - 0.12, u + 0.12, HALF + FRONT, back, ROOF - 0.22, ROOF, '#4a3a2c', {}, drawn);
  put(a, b, back, back + SIDE, WALK, ROOF, m.wall);
  } else {
  put(a - SIDE, b + SIDE, HALF, HALF + THIN, WALK - 0.3, WALK, C.room);
  if (m.tail) {
    const [t0, t1, run] = m.tail, from = back + 0.1;
    const end = back + run;
    // the stairwell: walls up to the street, the flight, and a rail round its slot above
    for (const [p, q] of [[t0 - SIDE, t0], [t1, t1 + SIDE]]) put(p, q, from, end, WALK - 0.3, -0.05, C.stone);
    put(t0, t1, from, end, WALK - 0.3, WALK, C.stoneDark);
    const s = sign(m.bank);
    const [z0, z1] = [back + SIDE + 0.3, end];
    out.push({ type: 'stairs', pos: [r3((t0 + t1) / 2), WALK, r3((s * (z0 + z1)) / 2)], size: [r3(t1 - t0), r2(STREET - WALK), r3(z1 - z0)], ...(s < 0 ? { yaw: 180 } : {}), steps: 24, color: C.stone });
    // the ceiling ends at the well, so its edge is the slab over it
    for (const u of [t0 - 0.02, t1 + 0.02]) out.push(...railing('slot', [u, s * (back + SIDE)], [u, s * end], STREET, C.iron));
    out.push(...railing('slot', [t0, s * (back + 0.02)], [t1, s * (back + 0.02)], STREET, C.iron));
  } else if (m.well) {
    // the slot behind the back wall: a way through at the foot, the flight, walls up to the floor over it
    const [l, foot, head, end] = wellOf(m), from = back + SIDE, wall = back + 0.1;
    put(l - SIDE, l, wall, from, WALK, -0.05, m.wall);
    put(foot, head + SIDE, wall, from, WALK, -0.05, m.wall);
    put(l, foot, wall, from, WALK + 2.5, -0.05, m.wall);
    put(l - SIDE, head + SIDE, wall, end + SIDE, WALK - 0.3, WALK, C.room);
    for (const [p, q] of [[l - SIDE, l], [head, head + SIDE]]) put(p, q, from, end, WALK, -0.05, m.wall);
    put(l - SIDE, head + SIDE, end, end + SIDE, WALK, -0.05, m.wall);
    put(l, foot, from, end, ROOF, -0.05, C.ceiling);
    out.push({ type: 'stairs', pos: [r3((foot + head) / 2), WALK, r3((sign(m.bank) * (from + end)) / 2)], size: [r3(end - from), r2(STREET - WALK), r3(head - foot)], yaw: 90, steps: 24, color: C.stone });
  }
  }
  // its front: a wall of its own color with arched openings, an entrance in the middle or two
  const ops = [];
  if (m.stage) for (const i of [-1, 0, 1]) ops.push({ at: mid + i * 7, width: 6, bottom: 0, top: 3.6 });
  else for (const { door, blind, ...o } of R.bays(m)) {
    if (!blind) { ops.push(door ? o : { ...o, glass: '#a8c8d8' }); continue; }
    // a shutter, down for good
    out.push(onFace(f, o.at - 1.25, o.at + 1.25, 0, 0.08, WALK + 0.6, WALK + 3, '#5d666b'), onFace(f, o.at - 1.35, o.at + 1.35, 0, 0.2, WALK + 3, WALK + 3.25, '#4a5257'));
    for (let y = 0.8; y < 3; y += 0.3) out.push(onFace(f, o.at - 1.25, o.at + 1.25, 0.08, 0.11, WALK + y, WALK + y + 0.06, '#4a5257'));
  }
  const s = sign(m.bank);
  out.push({
    type: 'wall', pos: [r3(mid), WALK, r3(s * (HALF + deep / 2))], size: [r3(b - a + SIDE * 2), r2(-0.05 - WALK), deep], color: m.wall,
    openings: ops.map(({ at: u, ...o }) => ({ ...o, along: r3(u - mid) })),
  });
  for (const o of ops) {
    if (o.glass) {
      opening(f, o, WALK, true, 'brick', { trim: C.cap, accent: m.accent }, out);
      if (m.canvas) out.push(hung(f, 'shop-awning', o.at, WALK + 2.75, 0.03, { colors: { canvas: m.canvas, stripe: '#eadfc8' } }));
      else arch(f, o, WALK, m.wall, out);
    } else {
      arch(f, o, WALK, m.wall, out);
      if (m.stage) continue;
      for (const d of [-1.35, 1.35]) out.push(hung(f, 'wall-lantern', o.at + d, WALK + 2.1, 0.02));
      out.push(onFace(f, o.at - 1.3, o.at + 1.3, 0, 0.6, WALK, WALK + 0.03, C.cap));
    }
  }
  for (const u of [a, b]) out.push(onFace(f, u - 0.28, u + 0.28, 0, 0.22, WALK, -0.5, C.stoneDark));
  if (!m.canvas && !m.stage) out.push(onFace(f, a + 0.3, b - 0.3, 0, 0.1, WALK + 3.62, WALK + 3.86, m.accent));
  if (m.sign) out.push(hung(f, `blade-sign-${m.sign}`, ops.find((o) => !o.glass).at + 1.75, WALK + 2.75, 0.02, { colors: { board: m.accent } }));
  if (m.stage) {
    // a raised stage behind the arches, a step up at each end, under a row of lamps
    put(a + 0.6, b - 0.6, HALF + 1.6, back - 0.01, WALK, WALK + 0.42, '#7a5a3c');
    put(a + 0.6, b - 0.6, HALF + 1.55, HALF + 1.6, WALK + 0.3, WALK + 0.42, m.accent, {}, drawn);
    for (const u of [a + 2.6, b - 2.6]) out.push(prefab('speaker-stack', u, s * (HALF + 4), { yaw: s > 0 ? 180 : 0 }, WALK + 0.42));
    for (let u = a + 1.5; u < b - 1; u += 1.3) put(u - 0.09, u + 0.09, HALF + 1.7, HALF + 1.88, ROOF - 0.45, ROOF - 0.22, PAINT.lit, {}, drawn);
  }
  if (m.plants) out.push(hung(f, 'flower-planter', a + 1.2, WALK, 1.3)); // by the window: one at the door was in the way
  parts[m.r].push(group(`${m.name} room`, out.map((n, i) => ({ ...n, id: `${m.name.toLowerCase().replace(/\W+/g, '-')}-room-${i + 1}` }))));
  labels.push(label(m.name, ...at(m.r, mid, s * (HALF + m.deep / 2)), undefined, WALK));
}

// ---------------------------------------------------------------- ways down

for (const q of R.STAIRS) {
  const out = parts[q.r];
  const s = sign(q.bank);
  const [o0, o1] = [HALF - 2.2, HALF];
  out.push(banked(q.bank, q.u, q.u + 2.2, o0, o1 + 0.03, WALK, STREET, C.stone));
  const [a, b] = q.way > 0 ? [q.u + 2.2, q.u + 9.8] : [q.u - 7.6, q.u];
  out.push({ type: 'stairs', pos: [r3((a + b) / 2), WALK, r3((s * (o0 + o1)) / 2)], size: [2.2, r2(STREET - WALK), r3(b - a)], yaw: q.way > 0 ? -90 : 90, steps: 24, sides: 0.9, color: C.stone });
  // the landing's own parapet, on the water's side and at its closed end
  out.push(banked(q.bank, q.u, q.u + 2.2, o0, o0 + 0.2, STREET, STREET + 1, C.stone));
  // its stone in courses
  const f = { ...face(q.bank, 0, 0), c: s * o0 };
  for (const [y0, y1, d] of [[0, 0.5, 0.08], [1.6, 1.72, 0.05], [2.7, 2.82, 0.05], [3.8, 3.92, 0.05]]) {
    const out0 = y0 < 0.1 ? 0 : ((STREET - WALK - y1) / (STREET - WALK)) * 7.6 - 0.35; // as far as the flight stands that high
    const [p, r] = y0 < 0.1 ? [q.u, q.u + 2.2] : q.way > 0 ? [q.u, q.u + 2.2 + out0] : [q.u - out0, q.u + 2.2];
    out.push(onFace(f, p, r, 0, d, WALK + y0, WALK + y1, C.stoneDark));
  }
  out.push(onFace(f, q.u, q.u + 2.2, 0, 0.1, -0.25, STREET, C.cap));
  const e = q.way > 0 ? q.u : q.u + 2;
  out.push(banked(q.bank, e, e + 0.2, o0 + 0.2, o1, STREET, STREET + 1, C.stone));
  out.push(banked(q.bank, q.u - 0.05, q.u + 2.25, o0 - 0.06, o0 + 0.26, STREET + 1, STREET + 1.1, C.cap, {}, drawn));
}
{
  const { r, u: [a, b], deep, tiers, flights } = R.THEATER;
  const out = parts[r];
  const rise = (STREET - WALK) / tiers;
  const tread = deep / tiers;
  for (const [p, q] of less([a, b], flights))
    for (let i = 0; i < tiers; i++) {
      const y = WALK + rise * (i + 1);
      const [o0, o1] = [HALF + tread * i, HALF + tread * (i + 1)];
      out.push(banked('n', p, q, o0, o1, WALK - 0.3, y, C.stone), banked('n', p, q, o0 - 0.05, o0 + 0.5, y - 0.12, y + 0.015, C.cap, {}, drawn));
      if (i < tiers - 1) out.push(banked('n', p + 0.1, q - 0.1, o0 + 0.75, o1 - 0.08, y, y + 0.03, '#5f8a45', {}, drawn)); // grass between the seats
    }
  for (const [p, q] of flights) {
    out.push(banked('n', p, q, HALF, HALF + deep, WALK - 0.3, WALK, C.stoneDark));
    out.push({ type: 'stairs', pos: [r3((p + q) / 2), WALK, r3(-(HALF + deep / 2))], size: [r3(q - p), r2(STREET - WALK), deep], yaw: 180, steps: 24, color: C.cap });
  }
  out.push(banked('n', a - 0.5, b + 0.5, HALF + deep, HALF + deep + SIDE, WALK - 0.3, -0.05, C.stone));
  for (const [p, q] of [[a - 0.5, a], [b, b + 0.5]]) out.push(banked('n', p, q, HALF, HALF + deep, WALK - 0.3, STREET + 0.85, C.stone), banked('n', p - 0.06, q + 0.06, HALF - 0.06, HALF + deep, STREET + 0.85, STREET + 0.97, C.cap, {}, drawn));
}

// ---------------------------------------------------------------- ways across

for (const [k, q] of R.ROAD_BRIDGES.entries()) {
  const out = [];
  const [x0, x1] = q.x.map((x) => x - REACHES[q.r].at[0]);
  const edge = q.r === 'A' ? 13 : 12; // onto solid ground past the cut's walls
  out.push(box(x0, -edge, x1, edge, ROOF, 0, C.asphalt));
  const [w0, w1] = [x0, x1];
  for (const [p, r] of [[w0, w0 + 2], [w1 - 2, w1]]) out.push(box(p, -edge, r, edge, 0, STREET, C.walk));
  for (const [p, r, s] of [[w0, w0 + 0.35, -1], [w1 - 0.35, w1, 1]]) {
    const piers = [0, 1, 2, 3, 4].map((i) => -HALF + (i * HALF) / 2);
    for (const [a, b] of less([-HALF - 0.4, HALF + 0.4], piers.map((z) => [z - 0.3, z + 0.3]))) out.push(box(p, a, r, b, STREET, STREET + 0.85, C.stone));
    out.push(drawn(p - 0.08, -HALF - 0.4, r + 0.08, HALF + 0.4, STREET + 0.85, STREET + 0.97, C.cap));
    for (const z of piers) out.push(box(p - 0.05, z - 0.3, r + 0.05, z + 0.3, STREET, STREET + 1.15, C.stoneDark), drawn(p - 0.12, z - 0.36, r + 0.12, z + 0.36, STREET + 1.15, STREET + 1.26, C.cap));
    const f = { along: 'z', c: s > 0 ? w1 : w0, a: -HALF, b: HALF, s };
    out.push(onFace(f, -HALF, HALF, 0, 0.14, -0.2, STREET, C.cap));
  }
  // the vault under it: stone, springing from the walls, over head height everywhere
  const y = (z) => ROOF - 0.25 - 1.45 * (z / HALF) ** 2;
  for (let i = 0; i < 10; i++) {
    const [a, b] = [-HALF + 2.2 * i, -HALF + 2.2 * (i + 1)];
    out.push(box(w0, a, w1, b, (y(a) + y(b)) / 2, ROOF, C.stone, { invisible: true, stopsShots: true }));
    out.push({ type: 'hull', pos: [r2((w0 + w1) / 2), 0, 0], color: i % 2 ? C.stone : C.stoneDark, points: [w0 - 0.04, w1 + 0.04].flatMap((x) => [[a, -0.2], [b, -0.2], [a, y(a)], [b, y(b)]].map(([z, h]) => [r2(x - (w0 + w1) / 2), r2(h), r2(z)])) });
  }
  parts[q.r].push(group(`Road bridge ${k + 1}`, out.map((n, i) => ({ ...n, id: `road-bridge-${k + 1}-${i + 1}` }))));
}
{
  // the iron footbridge, from the promenade to the bank's forecourt
  const { r, u, w } = R.IRON_BRIDGE;
  const out = [box(u - w / 2, -HALF - 0.02, u + w / 2, HALF + 0.02, -0.12, STREET, '#6b5a48')];
  for (const s of [-1, 1]) {
    const x = u + s * (w / 2 - 0.03);
    out.push(...railing(`iron-${s}`, [x, -HALF], [x, HALF], STREET, C.iron));
    out.push(box(x - 0.08, -HALF, x + 0.08, HALF, -0.42, -0.12, C.iron));
    for (let i = 0; i < 10; i++) {
      const [a, b] = [-HALF + i * 2.2, -HALF + (i + 1) * 2.2];
      const h = (z) => -0.5 - 1.5 * (z / HALF) ** 2;
      out.push(along([x, h(a), a], [x, h(b), b], 0.12, 0.14, C.iron), drawn(x - 0.04, b - 0.04, x + 0.04, b + 0.04, h(b), -0.4, C.iron));
    }
  }
  parts[r].push(group('Iron footbridge', out.map((n, i) => ({ ...n, id: `iron-bridge-${i + 1}` }))));
}
{
  // the stone footbridge, humped over the boats
  const { r, u, w } = R.STONE_BRIDGE;
  const top = WALK + 1.5;
  const [a, b] = [u - w / 2, u + w / 2];
  const out = [box(a, -4.7, b, 4.7, top - 0.4, top, C.stone)];
  for (const s of [-1, 1]) {
    out.push({ type: 'stairs', pos: [u, WALK, s * 6.2], size: [w, 1.5, 3], ...(s > 0 ? { yaw: 180 } : {}), steps: 8, sides: 0.9, color: C.stone });
    const x = s > 0 ? b - 0.15 : a;
    out.push(box(x, -4.7, x + 0.15, 4.7, top, top + 0.9, C.stone), drawn(x - 0.06, -4.75, x + 0.21, 4.75, top + 0.9, top + 1, C.cap));
    out.push(onFace({ along: 'x', c: s * 4.7, s: -s }, a, b, 0, 0.5, BED, top - 0.4, C.stoneDark, box));
  }
  const y = (z) => top - 0.42 - 1.35 * (z / 4.3) ** 2;
  for (let i = 0; i < 8; i++) {
    const [p, q] = [-4.3 + 1.075 * i, -4.3 + 1.075 * (i + 1)];
    out.push({ type: 'hull', pos: [u, 0, 0], color: i % 2 ? C.stone : C.stoneDark, points: [-w / 2 - 0.05, w / 2 + 0.05].flatMap((x) => [[p, top - 0.1], [q, top - 0.1], [p, y(p)], [q, y(q)]].map(([z, h]) => [r2(x), r2(h), r2(z)])) });
  }
  parts[r].push(group('Stone footbridge', out.map((n, i) => ({ ...n, id: `stone-bridge-${i + 1}` }))));
}
{
  // the floodgate under the west road bridge: a catwalk along its two lifted gates
  const { r, u } = R.FLOODGATE;
  const out = [box(u - 0.9, -HALF_RIVER, u + 0.9, HALF_RIVER, WALK - 0.2, WALK, '#565c60')];
  out.push(...railing('gate-rail', [u + 0.87, -HALF_RIVER], [u + 0.87, HALF_RIVER], WALK, '#c9a43a'));
  for (const [a, b] of [[-4.4, -0.7], [0.7, 4.4]]) {
    out.push(box(u - 1.25, a, u - 1, b, BED + 0.2, WALK + 1.35, '#5f6f66'));
    for (let i = 0; i < 4; i++) out.push(drawn(u - 1.31, a, u - 0.94, b, BED + 0.5 + i * 0.7, BED + 0.6 + i * 0.7, '#4a5850'));
  }
  for (const z of [-4.7, 0, 4.7]) out.push(box(u - 1.35, z - 0.28, u - 0.9, z + 0.28, BED, ROOF - 1, C.iron));
  parts[r].push(group('Floodgate', out.map((n, i) => ({ ...n, id: `floodgate-${i + 1}` }))));
}
R.BOATS.forEach(([name, r, u, o, colors], k) => parts[r].push(prefab(name, u, o, { id: `boat-${k + 1}`, ...(colors ? { colors } : {}) }, WALK - 0.08)));
// Gangplanks onto the three boats tied across.
for (const s of [-1, 1]) parts.A.push(box(57.9, Math.min(s * 4.42, s * 5.5), 59.1, Math.max(s * 4.42, s * 5.5), WALK + 0.22, WALK + 0.28, '#8a6f52'));
// Steps out of the water, a flight in each bank by turns.
[['A', 'n', 84], ['A', 's', 40], ['B', 'n', 30], ['B', 's', 54], ['C', 'n', 40], ['C', 's', 72], ['C', 'n', 104], ['C', 's', 128]].forEach(([r, bank, u]) => {
  const s = sign(bank);
  parts[r].push({ type: 'stairs', pos: [u, BED, s * (HALF_RIVER - 0.95)], size: [2.4, r2(WALK - BED), 1.9], ...(s < 0 ? { yaw: 180 } : {}), steps: 5, color: C.edge });
});

// ---------------------------------------------------------------- the tunnels at its ends

for (const [r, u, s] of [['A', -0.6, 1], ['C', REACHES.C.len, -1]]) {
  const out = [box(u, -HALF - FRONT, u + 0.6, HALF + FRONT, BED - 0.3, -0.05, C.stone)];
  const f = { side: s > 0 ? 'e' : 'w', along: 'z', c: s > 0 ? u + 0.6 : u, a: -HALF, b: HALF, s };
  const z = f.c + s * 0.03;
  const ring = f.c + s * 0.16;
  const curve = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 4.6, WALK + 0.3 + Math.sin((i / 8) * Math.PI) * 2.7]);
  out.push({ type: 'hull', pos: [r2(z), 0, 0], color: C.dark, points: [[-4.6, BED], [4.6, BED], ...curve].flatMap(([q, y]) => [[-0.03, r2(y), r2(q)], [0.03, r2(y), r2(q)]]) });
  for (let i = 0; i < 8; i++) out.push(along([ring, curve[i][1] + 0.2, curve[i][0] * 1.05], [ring, curve[i + 1][1] + 0.2, curve[i + 1][0] * 1.05], 0.3, 0.42, i % 2 ? C.cap : C.stoneDark, { collide: true }));
  for (let i = -5; i <= 5; i++) out.push(onFace(f, i * 0.8 - 0.05, i * 0.8 + 0.05, 0.06, 0.16, BED, WALK + 0.3 + Math.sqrt(Math.max(0, 1 - (i * 0.8 / 4.6) ** 2)) * 2.6, C.iron));
  parts[r].push(...out);
}

// ---------------------------------------------------------------- what stands along the water

/** Stretches of a bank's water side that something already crosses or lands on. */
const busy = (r, bank) => [
  ...R.STAIRS.filter((q) => q.r === r && q.bank === bank).map((q) => (q.way > 0 ? [q.u, q.u + 12] : [q.u - 10, q.u + 2.2])),
  ...(R.STONE_BRIDGE.r === r ? [[R.STONE_BRIDGE.u - 3.6, R.STONE_BRIDGE.u + 3.6]] : []),
  ...(R.IRON_BRIDGE.r === r ? [[R.IRON_BRIDGE.u - 4.6, R.IRON_BRIDGE.u + 4.6]] : []),
  ...R.ROAD_BRIDGES.filter((q) => q.r === r).map((q) => [q.x[0] - REACHES[r].at[0] - 3.6, q.x[1] - REACHES[r].at[0] + 3.6]),
  ...R.BOATS.filter((q) => q[1] === r && (Math.abs(q[3]) < 1 || q[3] * sign(bank) > 0)).map((q) => [q[2] - 3, q[2] + 3]),
  ...(R.THEATER.r === r ? [[34, 46]] : []),
];
for (const r of Object.keys(REACHES))
  for (const bank of ['n', 's']) {
    const s = sign(bank);
    const L = REACHES[r].len;
    const free = (u, by = 0) => u > 3 && u < L - 3 && busy(r, bank).every(([a, b]) => u < a - by || u > b + by);
    const trees = [];
    for (let u = s > 0 ? 7 : 14; u < L; u += 14) if (free(u)) trees.push(u);
    trees.forEach((u, k) => {
      parts[r].push(prefab('bald-cypress', u, s * 6.35, { id: `cypress-${r.toLowerCase()}-${bank}-${k + 1}`, yaw: (k * 73 + (s > 0 ? 40 : 0)) % 360 }, WALK));
      parts[r].push({ type: 'cylinder', id: `pit-${r.toLowerCase()}-${bank}-${k + 1}`, pos: [u, WALK, s * 6.35], radius: 1.25, height: 0.024, sides: 10, color: '#5a4a38', collide: false });
    });
    const tables = R.ROOMS.filter((m) => m.r === r && m.bank === bank && m.tables).flatMap((m) => {
      const n = Math.floor((m.u[1] - m.u[0]) / 3.7);
      return Array.from({ length: n }, (_, i) => [m.u[0] + ((m.u[1] - m.u[0]) * (i + 0.5)) / n, m.tables]).filter(([u]) => trees.every((t) => Math.abs(t - u) > 3.1) && free(u, 1.4));
    });
    tables.forEach(([u, color], k) => parts[r].push(prefab('umbrella-table', u, s * 7, { id: `table-${r.toLowerCase()}-${bank}-${k + 1}`, colors: { canopy: color } }, WALK)));
    for (let u = s > 0 ? 14 : 7, k = 0; u < L; u += 14) if (free(u, 0.6) && tables.every(([t]) => Math.abs(t - u) > 1.9)) parts[r].push(prefab('walk-lamp', u, s * 5.75, { id: `walk-lamp-${r.toLowerCase()}-${bank}-${++k}` }, WALK));
  }
R.LAMPS.forEach(([r, u], k) => parts[r].push(prefab('string-lights', u, 0, { id: `string-${k + 1}` }, STREET + 1.05)));
/** A group of nodes drawn square to a reach, placed on the map. */
export const onReach = (r, name, nodes) => frames[r].group(name, nodes);
/** The riverwalk's nodes, for the map. */
export function riverwalk() {
  const water = Object.keys(REACHES).map((r) => {
    const L = REACHES[r].len;
    const [e0, e1] = [r === 'B' ? 0.6 : 0, r === 'B' ? 0.6 : 0];
    const [x, z] = at(r, (L + e1 - e0) / 2, 0);
    return { type: 'water', id: `river-${r.toLowerCase()}`, pos: [r3(x), r === 'B' ? WATER - 0.01 : WATER, r3(z)], ...(yaw(r) ? { yaw: yaw(r) } : {}), size: [r3(L + e0 + e1), HALF_RIVER * 2], color: C.water, opacity: 0.8 };
  });
  return [
    group('River', [...whole, ...water]),
    ...Object.keys(REACHES).map((r) => frames[r].group(`Riverwalk ${r}`, parts[r].map((n, i) => (n.id || n.type === 'group' ? n : { ...n, id: `river-${r.toLowerCase()}-${i + 1}` })))),
  ];
}
export const riverLabels = [...labels, label('Riverwalk', ...at('B', 40, 0), 'area', WALK)];
export const taxi = {
  id: 'water-taxi', name: 'Water taxi',
  points: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => at(R.TAXI.r, R.TAXI.u[i], R.TAXI.o[j]).map(r2)),
  extraction: { y: r2(WALK - 0.1), height: 3 },
};
