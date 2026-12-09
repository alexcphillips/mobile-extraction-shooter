// The Maintenance Facility's outside (the user's call: "should look like a building"), used by
// gen-port.mjs. port-works.mjs builds the buildings (rooms, doors, floors, the flat ceilings);
// this dresses their outsides, in each building's own frame, from the nodes it built, so it
// follows any change to their walls and openings by itself:
//
// - `facade(nodes)`: on every outer wall (the walls in the outside color), a dark base course
//   and an orange band under the eaves, broken round the openings; sills and heads on the
//   windows, a canopy over each door, and a roller shutter's housing, guide rails and half-
//   raised curtain on each vehicle opening; steel pilasters up the long walls; downpipes at
//   the corners.
// - `shopRoofs(...)`: the workshop's three bays each under its own gable, the ridges running
//   north–south so the avenue sees three gable ends over the three big doors. The heavy bay
//   is the steepest and tallest. Each sits on the bays' flat ceiling, so nothing inside
//   changes; the valleys between them are left flat as gutters. Ridge vents on each, a sign
//   board on the heavy bay's gable, and the fabrication bay's extraction stack, up from the
//   lean-to's roof (a solid thing on that perch).
// - `garageRoof(...)`: the garage stays flat, against the workshop's gables, behind a
//   parapet with orange coping, with roof plant, rooflights and a water tank on legs.
//
// Everything here is drawn only, except the pilasters (they look structural), the parapet,
// the roofs' slabs and the stack (solid on the lean-to's roof, where it's cover).
import { buildingKit } from './mapkit/building.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';

export const FACADE = {
  base: '#4d5256', // the base course
  band: '#d9782b', // the orange band and trims
  trim: '#3f4448', // sills, heads, housings, downpipes
  roof: '#4a4f54', // the gables' sheeting
  glass: '#5d7b8c',
};
const P = 0.03; // how far the facade's skins stand off a wall's face
const BASE = 1.1; // the base course's top
const BAND = 0.4; // the eave band's depth

/** The walls in `color` (a building's outside), as lines with their openings in that line. */
export function outerWalls(nodes, color) {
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
      // openings as spans along the line (z for a yaw-90 wall: along is measured on −z)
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

/** [a, b] less the spans, merged, dropping bits under `min` long. */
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

/**
 * The facade dressing for one building's nodes (its own frame), outside walls in `color`.
 * `mid` is a point inside the building, to tell a wall's outside from its inside. `palette`
 * (FACADE's keys) gives another building its own look.
 */
export function facade(id, nodes, { color, mid = [0, 0], palette = FACADE }) {
  const out = [];
  const walls = outerWalls(nodes, color);
  const doors = nodes.filter((n) => n.type === 'door');
  // Roof and floor slabs (thin boxes up off the ground): a wall's outside under one lower than
  // the wall's top is indoors (the bays' south wall below the lean-to's roof), so the ground
  // dressing (base course, pilasters, canopies) stays off it.
  const slabs = nodes
    .filter((n) => n.type === 'box' && n.size[1] <= 0.5 && n.pos[1] > 1.5 && !n.yaw)
    .map((n) => [
      n.pos[0] - n.size[0] / 2,
      n.pos[2] - n.size[2] / 2,
      n.pos[0] + n.size[0] / 2,
      n.pos[2] + n.size[2] / 2,
      n.pos[1],
    ]);
  const indoors = (w, at) => {
    const s = Math.sign((w.alongZ ? w.c - mid[0] : w.c - mid[1]) || 1);
    const o = w.c + s * (w.t / 2 + 0.5);
    const [x, z] = w.alongZ ? [o, at] : [at, o];
    return slabs.some(
      ([x0, z0, x1, z1, y]) => x > x0 && x < x1 && z > z0 && z < z1 && y < w.yt - 0.5,
    );
  };
  // [a, b] split where its outside is indoors, in 1 m steps
  const outdoors = (w, [a, b]) => {
    const runs = [];
    let start = null;
    for (let t = a; t <= b + 1e-6; t += Math.min(1, b - a) || 1) {
      const out = !indoors(w, Math.min(t, b));
      if (out && start === null) start = t;
      if (!out && start !== null) {
        runs.push([start, t - 0.5]);
        start = null;
      }
    }
    if (start !== null) runs.push([start, b]);
    return runs.filter(([p, q]) => q - p > 0.1);
  };
  let k = 0;
  const put = (node) => out.push({ id: `${id}-${++k}`, ...node });
  // A skin on a wall's outer face over [a, b] along it and [y0, y1] up, standing off by p.
  const skin = (w, a, b, y0, y1, p, col, extra = {}) => {
    const s = Math.sign((w.alongZ ? w.c - mid[0] : w.c - mid[1]) || 1);
    const f = w.c + s * (w.t / 2); // the outer face
    const [n0, n1] = s > 0 ? [f, f + p] : [f - p, f];
    put(
      w.alongZ ? drawn(n0, a, n1, b, y0, y1, col, extra) : drawn(a, n0, b, n1, y0, y1, col, extra),
    );
  };
  for (const w of walls) {
    const blocked = (y0, y1) =>
      w.ops.filter((o) => o.bottom < y1 && o.top > y0).map((o) => [o.a - 0.05, o.b + 0.05]);
    // base course on walls that stand on the ground; the band under the wall's top
    if (w.yb < 0.1)
      for (const run of less([w.a, w.b], blocked(0, BASE)))
        for (const [a, b] of outdoors(w, run)) skin(w, a, b, 0, BASE, P, palette.base);
    for (const [a, b] of less([w.a, w.b], blocked(w.yt - BAND, w.yt)))
      skin(w, a, b, w.yt - BAND, w.yt, P, palette.band);
    for (const o of w.ops) {
      const big = o.w >= 4 && o.bottom < w.yb + 0.1;
      const door = doors.some((d) => {
        const [dx, , dz] = d.pos;
        return (
          Math.abs((w.alongZ ? dx : dz) - w.c) < 0.3 && Math.abs((w.alongZ ? dz : dx) - o.at) < 0.3
        );
      });
      if (o.glass) {
        // a sill and a head
        skin(w, o.a - 0.1, o.b + 0.1, o.bottom - 0.08, o.bottom, 0.1, palette.trim);
        if (o.top + 0.12 < w.yt - BAND)
          skin(w, o.a - 0.05, o.b + 0.05, o.top, o.top + 0.1, 0.05, palette.trim);
      } else if (big) {
        // the roller shutter: housing over the opening, guide rails each side, the curtain
        // half raised (drawn in the opening, well over head height)
        if (o.top + 0.7 <= w.yt - BAND)
          skin(w, o.a - 0.35, o.b + 0.35, o.top + 0.05, o.top + 0.7, 0.4, palette.trim);
        skin(w, o.a - 0.2, o.a - 0.02, 0, o.top + 0.05, 0.12, palette.band);
        skin(w, o.b + 0.02, o.b + 0.2, 0, o.top + 0.05, 0.12, palette.band);
        const y0 = Math.max(o.top - 1.1, 4);
        if (y0 < o.top - 0.2)
          put(
            w.alongZ
              ? drawn(w.c - 0.04, o.a, w.c + 0.04, o.b, y0, o.top, palette.trim)
              : drawn(o.a, w.c - 0.04, o.b, w.c + 0.04, y0, o.top, palette.trim),
          );
      } else if (door && o.top + 0.35 < w.yt - BAND && !indoors(w, o.at)) {
        // a canopy over the door
        skin(w, o.a - 0.3, o.b + 0.3, o.top + 0.25, o.top + 0.35, 0.9, palette.trim);
      }
    }
  }
  // the steel frame showing through: pilasters up each ground wall at most PIL apart, kept
  // clear of the openings, up to the band (solid: they look structural, so they are)
  const PIL = 8;
  for (const w of walls) {
    if (w.yb > 0.1 || w.b - w.a < 6) continue;
    const n = Math.ceil((w.b - w.a) / PIL);
    for (let j = 1; j < n; j++) {
      const at = w.a + ((w.b - w.a) * j) / n;
      if (w.ops.some((o) => at > o.a - 0.9 && at < o.b + 0.9) || indoors(w, at)) continue;
      skin(w, at - 0.18, at + 0.18, 0, w.yt - BAND, 0.15, palette.trim, { collide: true });
    }
  }
  // downpipes at the outer corners of the ground walls' bounding box
  const ground = walls.filter((w) => w.yb < 0.1);
  if (ground.length) {
    const xs = ground.flatMap((w) => (w.alongZ ? [w.c] : [w.a, w.b]));
    const zs = ground.flatMap((w) => (w.alongZ ? [w.a, w.b] : [w.c]));
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const top = Math.max(...ground.map((w) => w.yt));
    for (const [x, z, sx, sz] of [
      [x0, z0, -1, -1],
      [x1, z0, 1, -1],
      [x0, z1, -1, 1],
      [x1, z1, 1, 1],
    ]) {
      const cx = x + sx * 0.2;
      const cz = z + sz * 0.2;
      const hasWall = ground.some((w) =>
        w.alongZ
          ? Math.abs(w.c - x) < 0.01 && w.a <= z + 0.01 && w.b >= z - 0.01
          : Math.abs(w.c - z) < 0.01 && w.a <= x + 0.01 && w.b >= x - 0.01,
      );
      const h =
        ground
          .filter((w) => (w.alongZ ? Math.abs(w.c - x) < 0.01 : Math.abs(w.c - z) < 0.01))
          .reduce((m, w) => Math.max(m, w.yt), 0) || top;
      if (hasWall)
        put(drawn(cx - 0.07, cz - 0.07, cx + 0.07, cz + 0.07, 0, h - 0.05, palette.trim));
    }
  }
  return out;
}

/**
 * The workshop's roofs: a gable over each bay (`bays`: their x lines, west to east), from the
 * north wall (z −hz) to the lean-to's wall (z sz), on the ceiling slab's top `top`. `pitches`
 * per bay. Plus ridge vents, the sign on the middle gable, and the stack at `stack` ([x, z,
 * the lean-to roof's top]).
 */
export function shopRoofs({ id, bays, hz, sz, top, pitches, stack, wall }) {
  const { roof } = buildingKit({ C: {} });
  const out = [];
  const OVER = 0.4; // the kit's eave overhang
  for (let k = 0; k < bays.length - 1; k++) {
    // inset at an inner bay line, so the two eaves meet over it rather than cross
    const a = bays[k] + (k > 0 ? OVER : 0);
    const b = bays[k + 1] - (k < bays.length - 2 ? OVER : 0);
    // the kit's ridge runs along its x; turned 90° (local +x is the map's −z, local +z its +x)
    // the gable ends in the workshop's cladding
    // lifted LIFT off the ceiling slab so the sheets' eaves clear it, the strip under the
    // gable filled in the cladding
    const LIFT = 0.25;
    const r = roof(`${id}-${k + 1}`, -sz, hz, a, b, top + LIFT, pitches[k], {
      roof: FACADE.roof,
      gable: wall,
    });
    out.push({ type: 'group', pos: [0, 0, 0], yaw: 90, nodes: r.nodes });
    out.push({
      id: `${id}-${k + 1}-fill`,
      ...drawn(a + 0.01, -hz, b - 0.01, sz, top, top + LIFT - 0.08, wall),
    });
    // ridge vent along the ridge, in two lengths with a gap
    const rx = (a + b) / 2;
    for (const [j, [z0, z1]] of [
      [-hz + 2, (-hz + sz) / 2 - 1],
      [(-hz + sz) / 2 + 1, sz - 2],
    ].entries())
      out.push({
        id: `${id}-${k + 1}-vent-${j + 1}`,
        ...drawn(rx - 0.5, z0, rx + 0.5, z1, r.ridge - 0.05, r.ridge + 0.35, FACADE.trim),
      });
    if (k === 1) {
      // the sign board on the middle gable's north face, its orange mark and lettering bars
      const sy = top + 0.6;
      const f = -hz - 0.12;
      out.push({
        id: `${id}-sign`,
        ...drawn(rx - 4.5, f - 0.08, rx + 4.5, f, sy, sy + 1.5, FACADE.trim),
      });
      out.push({
        id: `${id}-sign-mark`,
        ...drawn(rx - 4.1, f - 0.1, rx - 2.9, f - 0.08, sy + 0.15, sy + 1.35, FACADE.band),
      });
      for (const [y, w] of [
        [sy + 0.85, 6],
        [sy + 0.35, 4.2],
      ])
        out.push({
          id: `${id}-sign-text-${y > sy + 0.5 ? 1 : 2}`,
          ...drawn(rx - 2.5, f - 0.1, rx - 2.5 + w, f - 0.08, y, y + 0.3, '#e4e1d8'),
        });
    }
  }
  // the extraction stack: solid where it stands on the lean-to's roof, with a drawn cap
  const [sx, szz, sy] = stack;
  out.push({
    type: 'cylinder',
    id: `${id}-stack`,
    pos: [sx, sy, szz],
    radius: 0.45,
    height: 15 - sy,
    color: FACADE.trim,
    sides: 10,
  });
  out.push({
    type: 'cylinder',
    id: `${id}-stack-cap`,
    pos: [sx, 15, szz],
    radius: 0.55,
    height: 0.25,
    color: FACADE.band,
    sides: 10,
    collide: false,
  });
  for (const y of [9, 12])
    out.push({
      id: `${id}-stack-tie-${y}`,
      ...drawn(sx - 0.05, sz + 0.1, sx + 0.05, szz - 0.4, y, y + 0.1, FACADE.trim),
    });
  return out;
}
/** The garage's flat roof: a parapet with orange coping, plant and rooflights. */
export function garageRoof({ id, hx, hz, top, wall }) {
  const out = [];
  const [x0, x1, z0, z1] = [-hx - 0.3, hx + 0.3, -hz - 0.3, hz + 0.3];
  const T = 0.25;
  const H = 0.9;
  const sides = [
    [x0, z0, x1, z0 + T],
    [x0, z1 - T, x1, z1],
    [x0, z0 + T, x0 + T, z1 - T],
    [x1 - T, z0 + T, x1, z1 - T],
  ];
  sides.forEach(([a, b, c, d], k) => {
    out.push({ id: `${id}-parapet-${k + 1}`, ...box(a, b, c, d, top, top + H, wall) });
    out.push({
      id: `${id}-coping-${k + 1}`,
      ...drawn(a - 0.03, b - 0.03, c + 0.03, d + 0.03, top + H, top + H + 0.08, FACADE.band),
    });
  });
  // rooflights over the hall, in a row
  for (let k = 0; k < 4; k++) {
    const x = -hx + 12 + k * 6;
    out.push({
      id: `${id}-rooflight-${k + 1}`,
      ...drawn(x - 1, -6, x + 1, 6, top, top + 0.35, FACADE.glass),
    });
  }
  // rooftop units (the wall AC's pipes would stand free on a roof)
  out.push(prefab('rooftop-condenser', hx - 3, -hz + 3.8, { id: `${id}-plant-1`, yaw: 90 }, top));
  out.push(prefab('rooftop-condenser', hx - 3, -hz + 6.2, { id: `${id}-plant-2`, yaw: 90 }, top));
  out.push({
    id: `${id}-vent`,
    ...drawn(-hx + 4, hz - 6, -hx + 6, hz - 4, top, top + 1.2, FACADE.trim),
  });
  // the water tank on its legs in the north-west corner, seen from the avenue and the west
  // (the user's call), its ladder to the roof's middle
  out.push(prefab('water-tank-tower', -hx + 5, -hz + 5, { id: `${id}-water-tank`, yaw: 90 }, top));
  return out.map((n) => ({ ...n, pos: n.pos.map(r2) }));
}
