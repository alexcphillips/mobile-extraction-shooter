// The Blackwater Dorms' outsides (HB-2, after the bones): dresses each block from the nodes
// blackwater-dorms.mjs built, in the block's plan frame, so it follows any change to their walls
// and openings by itself (docs/exteriors.md). The look is Port's dorms carried over (the
// user's call: the exteriors were the part of Port's Dorms worth keeping), fitted to an L:
//
// - A pitched roof on each wing, standing on the flat roof slab (nothing inside changes):
//   block 1 one gable roof along the bar, block 2 a cross gable (the west wing's roof along
//   x, the south wing's along z, meeting at its ridge). Each block its own roof color and pitch.
// - Workers' housing: the sand render (the walls' outside color), a brick plinth, a string
//   course at each floor line and a band under the eaves, broken round the openings; sills
//   and heads on the windows, a canopy over each ground door that has no outside stair over it,
//   downpipes at the outline's corners.
// - Each block's number painted big on its gables: a callout from the yard and the road.
//
// All of it is drawn, except the main roofs' slopes (the kit's, solid; out of reach). The L's second
// roof is drawn too: its slopes run into the first's at the valley.
import { buildingKit } from './mapkit/building.mjs';
import { paint } from './mapkit/lettering.mjs';
import { drawn, r2 } from './mapkit/nodes.mjs';

export const DORMS_LOOK = {
  wall: '#c2b69c', // the render (blackwater-dorms.mjs LOOK.outside)
  base: '#7a4c3c', // the brick plinth
  band: '#a3977f', // string course and eave band
  trim: '#4b4741', // sills, heads, downpipes
  accent: '#3f6b6a', // canopies, the numbers' panel
  number: '#e8e2d2',
  roofs: { 1: '#8a4b3a', 2: '#4f5a5c' },
  pitch: { 1: 28, 2: 24 },
};
const P = 0.03; // how far skins stand off a wall's face
const BASE = 0.9; // the plinth's top
const LIFT = 0.25; // the pitched roof's eave over the flat roof's top

/** The walls in `color`, as lines with their openings' spans along the line. */
function outerWalls(nodes, color) {
  const out = [];
  for (const w of nodes) {
    if (w.type !== 'wall' || w.color !== color) continue;
    const alongZ = Math.abs(Math.abs(w.yaw ?? 0) - 90) < 1;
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
        return { a: at - o.width / 2, b: at + o.width / 2, bottom: yb + o.bottom, top: yb + o.top, glass: !!o.glass, at, w: o.width };
      }),
    });
  }
  return out;
}

/** [a, b] less the spans, dropping bits under `min` long. */
function less([a, b], spans, min = 0.05) {
  let runs = [[a, b]];
  for (const [s, e] of spans)
    runs = runs.flatMap(([p, q]) => [[p, Math.min(q, s)], [Math.max(p, e), q]].filter(([x, y]) => y - x > min));
  return runs;
}

const inRects = (rects, x, z) => rects.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

/**
 * One block's outside, in its plan frame: `b` the plan block, `nodes` its bones (dormBlock),
 * `rects` its outline as rects (dormFootprints), `top` its flat roof's top, `pave` the
 * paving's height at its foot.
 */
export function dormsExterior(b, nodes, { rects, top, pave = 0 }) {
  const id = `dorms-${b.id}`;
  const L = DORMS_LOOK;
  const out = [];
  let k = 0;
  const put = (node) => out.push({ id: `${id}-ext-${++k}`, ...node });
  const walls = outerWalls(nodes, L.wall);
  const doors = nodes.filter((n) => n.type === 'door');
  const steel = nodes.filter((n) => /-outstair-/.test(n.id ?? ''));

  // which side of a wall is outside, at a point along it: +1 or −1 across the line, or 0
  const side = (w, at) => {
    const p = (s) => (w.alongZ ? [w.c + s * 0.4, at] : [at, w.c + s * 0.4]);
    const [i0, i1] = [inRects(rects, ...p(-1)), inRects(rects, ...p(1))];
    return i0 && !i1 ? 1 : i1 && !i0 ? -1 : 0;
  };
  // a skin on a wall's outer face over [a, b] and [y0, y1], `p` deep
  // split where the outside changes along the wall: a wall line can run on past the outline's corner
  // as an inside wall (the L's inner corner), and only its outer stretch gets a skin
  const skin = (w, a, b, y0, y1, p, col) => {
    const STEP = 0.05;
    const runs = [];
    for (let x = a; x < b - 1e-6; x += STEP) {
      const e = Math.min(b, x + STEP);
      const s = side(w, (x + e) / 2);
      const last = runs[runs.length - 1];
      if (last && last.s === s) last.b = e;
      else runs.push({ a: x, b: e, s });
    }
    // a short blank run (the probe lands past the outline right at a corner) joins its neighbor
    runs.forEach((r, i) => {
      if (r.s || r.b - r.a > 0.3) return;
      r.s = (runs[i - 1] ?? runs[i + 1])?.s ?? 0;
    });
    for (const r of runs) {
      if (!r.s || r.b - r.a < 0.05) continue;
      const f = w.c + r.s * (w.t / 2);
      const [n0, n1] = r.s > 0 ? [f, f + p] : [f - p, f];
      put(w.alongZ ? drawn(n0, r.a, n1, r.b, y0, y1, col) : drawn(r.a, n0, r.b, n1, y0, y1, col));
    }
  };

  for (const w of walls) {
    const blocked = (y0, y1) => w.ops.filter((o) => o.bottom < y1 && o.top > y0).map((o) => [o.a - 0.05, o.b + 0.05]);
    const ground = w.yb < 0.1;
    if (ground) {
      for (const [a, c] of less([w.a, w.b], blocked(pave, BASE))) skin(w, a, c, pave, BASE, P, L.base);
      for (const [a, c] of less([w.a, w.b], blocked(w.yt - 0.25, w.yt))) skin(w, a, c, w.yt - 0.25, w.yt, P, L.band);
    } else for (const [a, c] of less([w.a, w.b], blocked(w.yt - 0.35, w.yt))) skin(w, a, c, w.yt - 0.35, w.yt, P, L.band);
    for (const o of w.ops) {
      if (o.glass) {
        skin(w, o.a - 0.1, o.b + 0.1, o.bottom - 0.08, o.bottom, 0.1, L.trim);
        if (o.top + 0.15 < w.yt - (ground ? 0.25 : 0.35)) skin(w, o.a - 0.05, o.b + 0.05, o.top, o.top + 0.1, 0.05, L.trim);
        continue;
      }
      // a ground door with no outside stair over it: a canopy over its head
      if (!ground || o.bottom > w.yb + 0.05 || o.w > 1.6) continue;
      const [ox, oz] = w.alongZ ? [w.c, o.at] : [o.at, w.c];
      const isDoor = doors.some((d) => Math.hypot(d.pos[0] - ox, d.pos[2] - oz) < 0.4);
      const underStair = steel.some((n) => Math.hypot(n.pos[0] - ox, n.pos[2] - oz) < 3);
      if (isDoor && !underStair && o.top + 0.35 < w.yt) skin(w, o.a - 0.35, o.b + 0.35, o.top + 0.2, o.top + 0.3, 0.9, L.accent);
    }
  }

  // downpipes at the outline's corners: each corner's one outside diagonal (three for an inner corner)
  const corners = [...new Set(rects.flatMap(([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map((p) => p.join())))].map((s) => s.split(',').map(Number));
  for (const [cx, cz] of corners) {
    const diag = [[-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([sx, sz]) => !inRects(rects, cx + sx * 0.3, cz + sz * 0.3));
    const pick = diag.length === 3 ? diag.find(([sx, sz]) => !diag.some(([tx, tz]) => tx === -sx && tz === -sz)) : diag.length === 1 ? diag[0] : null;
    if (!pick) continue; // a corner inside the outline (where the L's rects meet)
    const [x, z] = [cx + pick[0] * 0.2, cz + pick[1] * 0.2];
    if (steel.some((n) => Math.hypot(n.pos[0] - x, n.pos[2] - z) < 1.6)) continue;
    put(drawn(x - 0.07, z - 0.07, x + 0.07, z + 0.07, pave, top, L.trim));
  }

  // the pitched roofs on the flat roof (its slab spans ±0.3 past the walls): one per wing,
  // the L's second wing turned to run its ridge along z, butting into the first at its ridge
  const { roof } = buildingKit({ C: {} });
  const colors = { roof: L.roofs[b.id], gable: L.wall };
  const pitch = L.pitch[b.id];
  const eave = top + LIFT;
  const [w0, ...rest] = rects;
  const [ax0, az0, ax1, az1] = w0;
  const main = roof(`${id}-roof-1`, ax0 - 0.3, ax1 + 0.3, az0 - 0.3, az1 + 0.3, eave, pitch, colors);
  out.push(...main.nodes);
  put(drawn(ax0 - 0.29, az0 - 0.3, ax1 + 0.29, az1 + 0.3, top, eave - 0.08, L.band));
  put(drawn(ax0 - 0.6, (az0 + az1) / 2 - 0.12, ax1 + 0.6, (az0 + az1) / 2 + 0.12, main.ridge - 0.02, main.ridge + 0.12, L.trim));
  const gables = [
    { x: ax0 - 0.3, out: [-1, 0], z: (az0 + az1) / 2, ridge: main.ridge },
    { x: ax1 + 0.3, out: [1, 0], z: (az0 + az1) / 2, ridge: main.ridge },
  ];
  for (const [bx0, bz0, bx1, bz1] of rest) {
    // its frame (u, v) maps to the plan as (x, z) = (v, −u): turned 90°, so its ridge runs along z
    const zr = (az0 + az1) / 2;
    const r = roof(`${id}-roof-2`, -(bz1 + 0.3), -zr, bx0 - 0.3, bx1 + 0.3, eave, pitch, colors);
    // its slopes run into the first roof's at the valley: drawn (the solid flat roof is under both, out of reach)
    out.push({ type: 'group', pos: [0, 0, 0], yaw: 90, nodes: r.nodes.map((n) => ({ ...n, collide: false })) });
    put(drawn(bx0 - 0.3, az1 + 0.3, bx1 + 0.3, bz1 + 0.29, top, eave - 0.08, L.band));
    put(drawn((bx0 + bx1) / 2 - 0.12, zr, (bx0 + bx1) / 2 + 0.12, bz1 + 0.6, r.ridge - 0.02, r.ridge + 0.12, L.trim));
    gables.push({ x: (bx0 + bx1) / 2, out: [0, 1], z: bz1 + 0.3, ridge: r.ridge });
  }

  // the block's number on each gable, on a panel, read from outside
  const v0 = eave + (main.ridge - eave) * 0.14;
  const cell = 0.3;
  for (const g of gables) {
    const off = 0.02;
    const [nx, nz] = g.out;
    const [px, pz] = nx ? [g.x, g.z] : [g.x, g.z];
    // the panel: thin, on the gable's face
    if (nx) put(drawn(nx > 0 ? px : px - off, pz - 0.75, nx > 0 ? px + off : px, pz + 0.75, v0 - 0.2, v0 + 5 * cell + 0.25, L.accent));
    else put(drawn(px - 0.75, nz > 0 ? pz : pz - off, px + 0.75, nz > 0 ? pz + off : pz, v0 - 0.2, v0 + 5 * cell + 0.25, L.accent));
    for (const n of paint(String(b.id), { at: [px, v0, pz], out: g.out, cell, color: L.number, off: off + 0.02 })) put(n);
  }
  return out.map((n) => (n.pos ? { ...n, pos: n.pos.map(r2) } : n));
}
