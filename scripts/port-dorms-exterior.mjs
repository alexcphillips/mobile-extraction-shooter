// The Dorms' outsides (the user's call, after the interiors), used by gen-port.mjs. The blocks
// are built by port-barracks.mjs; this dresses each from the nodes it built, in the block's
// own frame (x along it, z across, +z to the courtyard), so it follows any change to their
// walls and openings by itself (docs/exteriors.md):
//
// - A pitched roof on each block, its ridge along the block, the gables on the short faces,
//   standing on the flat roof slab (so nothing inside changes). Each block its own roof color
//   and pitch, so the three read apart from the courtyard.
// - Workers' housing, not the facility next door: a sand render (the walls' outside color,
//   DORM_LOOK.wall, set in port-barracks.mjs), a brick plinth, a string course at the floor
//   line and a band under the eaves, broken round the openings; sills and heads on the
//   windows, a teal canopy over each door, downpipes at the corners and along the long walls.
// - Each block's number painted big on both its gables (1 west, 2 north, 3 south): a callout
//   from across the courtyard.
//
// All of it is drawn, except the roofs' slopes (the kit's, solid; out of reach).
import { buildingKit } from './mapkit/building.mjs';
import { drawn } from './mapkit/nodes.mjs';

export const DORM_LOOK = {
  wall: '#c2b69c', // the render
  base: '#7a4c3c', // the brick plinth
  band: '#a3977f', // string course and eave band
  trim: '#4b4741', // sills, heads, downpipes
  accent: '#3f6b6a', // canopies, the numbers' panel
  number: '#e8e2d2',
  roofs: { bw: '#5a4c46', bn: '#8a4b3a', bs: '#4f5a5c' },
  pitch: { bw: 22, bn: 28, bs: 24 },
  numbers: { bw: 1, bn: 2, bs: 3 },
};
const P = 0.03; // how far skins stand off a wall's face
const BASE = 0.9; // the plinth's top
const LIFT = 0.25; // the pitched roof's eave over the flat roof's top

/** The walls in `color`, as lines with their openings' spans along the line. */
function outerWalls(nodes, color) {
  const out = [];
  for (const w of nodes) {
    if (w.type !== 'wall' || w.color !== color) continue;
    const alongZ = w.yaw === 90;
    const [px, yb, pz] = w.pos;
    const [len, h, t] = w.size;
    const mid = alongZ ? pz : px;
    out.push({
      alongZ,
      c: alongZ ? px : pz,
      a: mid - len / 2,
      b: mid + len / 2,
      yb,
      yt: yb + h,
      t,
      ops: (w.openings ?? []).map((o) => {
        const at = alongZ ? mid - o.along : mid + o.along;
        return {
          a: at - o.width / 2,
          b: at + o.width / 2,
          bottom: yb + o.bottom,
          top: yb + o.top,
          glass: !!o.glass,
          at,
          w: o.width,
        };
      }),
    });
  }
  return out;
}

/** [a, b] less the spans, dropping bits under `min` long. */
function less([a, b], spans, min = 0.05) {
  let runs = [[a, b]];
  for (const [s, e] of spans)
    runs = runs.flatMap(([p, q]) =>
      [
        [p, Math.min(q, s)],
        [Math.max(p, e), q],
      ].filter(([x, y]) => y - x > min),
    );
  return runs;
}

/** Seven-segment strokes of a digit, [u0, v0, u1, v1] in a 0.8 × 1.4 box. */
function digitStrokes(d) {
  const [W, H, S] = [0.8, 1.4, 0.18];
  const seg = {
    a: [0, H - S, W, H],
    b: [W - S, H / 2, W, H],
    c: [W - S, 0, W, H / 2],
    d: [0, 0, W, S],
    e: [0, 0, S, H / 2],
    f: [0, H / 2, S, H],
    g: [d === 3 ? 0.25 : 0, H / 2 - S / 2, W, H / 2 + S / 2],
  };
  const on = { 1: 'bc', 2: 'abged', 3: 'abgcd' }[d];
  return [...on].map((k) => seg[k]);
}

/**
 * One block's outside dressing, in its frame: `id` its prefix, `nodes` what barracksBlock
 * built, X and Z its half length and depth, `top` its flat roof's top.
 */
export function dormExterior(id, nodes, { X, Z, top }) {
  const out = [];
  let k = 0;
  const put = (node) => out.push({ id: `${id}-ext-${++k}`, ...node });
  const L = DORM_LOOK;
  const walls = outerWalls(nodes, L.wall);
  const doors = nodes.filter((n) => n.type === 'door');

  // a skin on a wall's outer face (the block's middle is inside) over [a, b] and [y0, y1]
  const skin = (w, a, b, y0, y1, p, col) => {
    const s = Math.sign(w.c) || 1;
    const f = w.c + s * (w.t / 2);
    const [n0, n1] = s > 0 ? [f, f + p] : [f - p, f];
    put(w.alongZ ? drawn(n0, a, n1, b, y0, y1, col) : drawn(a, n0, b, n1, y0, y1, col));
  };
  for (const w of walls) {
    const blocked = (y0, y1) =>
      w.ops.filter((o) => o.bottom < y1 && o.top > y0).map((o) => [o.a - 0.05, o.b + 0.05]);
    const ground = w.yb < 0.1;
    if (ground) {
      for (const [a, b] of less([w.a, w.b], blocked(0, BASE))) skin(w, a, b, 0, BASE, P, L.base);
      // the string course under the floor line
      for (const [a, b] of less([w.a, w.b], blocked(w.yt - 0.25, w.yt)))
        skin(w, a, b, w.yt - 0.25, w.yt, P, L.band);
    } else
      for (const [a, b] of less([w.a, w.b], blocked(w.yt - 0.35, w.yt)))
        skin(w, a, b, w.yt - 0.35, w.yt, P, L.band);
    for (const o of w.ops) {
      if (o.glass) {
        skin(w, o.a - 0.1, o.b + 0.1, o.bottom - 0.08, o.bottom, 0.1, L.trim);
        if (o.top + 0.15 < w.yt - (ground ? 0.25 : 0.35))
          skin(w, o.a - 0.05, o.b + 0.05, o.top, o.top + 0.1, 0.05, L.trim);
      } else if (o.bottom < w.yb + 0.05 && o.w <= 1.6) {
        // a doorway: a canopy over its head, unless the band is in the way
        const door = doors.some(
          (d) =>
            Math.abs((w.alongZ ? d.pos[0] : d.pos[2]) - w.c) < 0.3 &&
            Math.abs((w.alongZ ? d.pos[2] : d.pos[0]) - o.at) < 0.3,
        );
        const outer = Math.abs(w.c) > (w.alongZ ? X : Z) - 0.01;
        if (outer && (door || !ground) && o.top + 0.35 < w.yt)
          skin(w, o.a - 0.35, o.b + 0.35, o.top + 0.2, o.top + 0.3, 0.9, L.accent);
      }
    }
  }

  // downpipes: the corners, and along the long walls about every 15 m, clear of openings
  const ground = walls.filter((w) => w.yb < 0.1);
  const pipe = (x, z) => put(drawn(x - 0.07, z - 0.07, x + 0.07, z + 0.07, 0, top, L.trim));
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    pipe(sx * (X + 0.2), sz * (Z + 0.2));
  for (const sz of [-1, 1]) {
    const line = [...walls].filter((w) => !w.alongZ && Math.sign(w.c) === sz);
    const n = Math.round((2 * X) / 15);
    for (let j = 1; j < n; j++) {
      let at = -X + (2 * X * j) / n;
      // slide along to the nearest spot clear of every opening on either floor
      for (let d = 0; d < 4; d += 0.25) {
        const clear = (t) => line.every((w) => w.ops.every((o) => t < o.a - 0.3 || t > o.b + 0.3));
        if (clear(at + d)) {
          at += d;
          break;
        }
        if (clear(at - d)) {
          at -= d;
          break;
        }
      }
      if (ground.length) pipe(at, sz * (Z + 0.17));
    }
  }

  // the pitched roof on the flat roof (its slab spans ±0.3 past the walls), the strip under
  // the gables filled in the render, a ridge cap
  const { roof } = buildingKit({ C: {} });
  const [rx, rz] = [X + 0.3, Z + 0.3];
  const r = roof(`${id}-roof-pitched`, -rx, rx, -rz, rz, top + LIFT, L.pitch[id], {
    roof: L.roofs[id],
    gable: L.wall,
  });
  out.push(...r.nodes);
  put(drawn(-rx + 0.01, -rz, rx - 0.01, rz, top, top + LIFT - 0.08, L.band));
  put(drawn(-rx - 0.3, -0.12, rx + 0.3, 0.12, r.ridge - 0.02, r.ridge + 0.12, L.trim));

  // the block's number on both gables, on a teal panel, laid out from each viewer's right
  const rise = r.ridge - (top + LIFT);
  const v0 = top + LIFT + rise * 0.12;
  for (const s of [-1, 1]) {
    const f = s * (rx + 0.02); // the gable's face
    // facing the face (−s along x), the viewer's right is (−f_z, 0, f_x) = (0, 0, −s); checked
    // on screen from both ends
    const right = -s;
    const plate = (u0, v0_, u1, v1, col, off) => {
      const [z0, z1] = [right * u0, right * u1].sort((p, q) => p - q);
      const [x0, x1] = s > 0 ? [f + off - 0.02, f + off] : [f - off, f - off + 0.02];
      put(drawn(x0, z0, x1, z1, v0_, v1, col));
    };
    plate(-0.7, v0 - 0.2, 0.7, v0 + 1.6, L.accent, 0.02);
    for (const [u0, a, u1, b] of digitStrokes(L.numbers[id]))
      plate(u0 - 0.4, v0 + a, u1 - 0.4, v0 + b, L.number, 0.05);
  }
  return out;
}
