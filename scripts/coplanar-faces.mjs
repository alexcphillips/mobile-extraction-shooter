#!/usr/bin/env node
// Coplanar face check (the user's report, 2026-12-03: the old quay's fallen jib tore at its
// end, a beam and its lattice strip both 14 m long, their end faces in one plane). Two faces
// that lie in the same plane, face the same way and overlap are drawn over each other in turn
// as the camera moves (z-fighting). prefab-flicker.mjs only meets tops, bottoms and square-on
// sides of prefabs; this meets every flat face at any rotation, in maps, prefabs and item
// models:
//   box       all six faces (a box with a top of another size, a lean or a bulge is left out:
//             its faces aren't the plain box's)
//   wedge     bottom, back, slope and the two side triangles
//   cylinder  both caps and every side facet (three's layout: x = r sin θ, z = r cos θ)
//   slab      top and bottom, as the plain rectangle
//   panel     its face (item models)
//   hull      every triangle of its hull (facing out from the hull's own middle)
// Lofts aren't met.
//
//   node scripts/coplanar-faces.mjs [--map <id>]… [--prefab <id>]… [--item <id>]…
//                                   [--maps] [--prefabs] [--items] [--all-colors] [--small]
//                                   [--limit <n>] [--fix] [--lifted]
// With no target, everything live is checked (content/maps, prefabs, items).
//
// Faces of the same color are skipped unless --all-colors: they fight without showing. Faces
// facing each other are inside the solid and never compared. Bottoms on the ground (a map's
// terrain under them, or y 0 for a prefab; within 0.5 m of it for maps and prefabs, as no eye
// gets under a bus floor) are never seen and are skipped. An overlap
// smaller than 0.005 m² in a map or prefab (about 7 × 7 cm), or 2 mm² on an item, is left out
// unless --small (0.0004 m² and 0.2 mm²); in a map or prefab a thin strip 20 cm long or more
// counts too (the user's report, 2026-12-09: a cabinet's side panels level with its drawer
// fronts, a strip 1 × 31 cm, flashed). Planes count as one when closer than 0.5 mm (maps,
// prefabs) or 0.05 mm (items, whose detail layers are 0.2 mm apart).
//
// Where a face lies against a box (a point just out from it inside the box) it's hidden, as
// the renderer culls it: only what's left of the overlap in sight counts, sampled all over it
// (its middle alone isn't enough: a stripe over the middle of a wheel's cap hid the rest). A map is checked node by node, so each row names both
// nodes (group names and ids down the path); a pair inside one placed prefab is listed once
// under the prefab's id, to check with --prefab.
// --fix: on an item, the smaller face is pulled 0.5 mm back (at most a fifth of the part), and
// a panel lying on a face is lifted 0.3 mm off it. On a prefab: of each pair, the smaller face is pulled 2 mm back into its own part
// (a box or cylinder of the prefab's own, made 2 mm shorter on that side, its pos moved to
// keep the other side still), too little to change a look or collision, so the larger face is
// the one drawn. Only the pos and size (or height) it changes are rewritten in the file. Pairs
// it can't pull (inside a nested prefab, a cylinder's side facet, a wedge, a box with a top,
// lean or bulge) are left and counted. Check the prefab again after.
// --lifted (prefabs): bottoms count too, as for a prefab that's placed off the ground (a
// container hung from a crane, a stack on a stack); a map shows these under the outer prefab.
// Exits 1 if anything is found.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const lib = await importTs([SHARED]);

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const many = (f) => args.flatMap((a, i) => (a === f && args[i + 1] ? [args[i + 1]] : []));
const allColors = flag('--all-colors');
const fix = flag('--fix');
const lifted = flag('--lifted');
const DEG = Math.PI / 180;
const small = flag('--small');
const limitAt = args.indexOf('--limit');
const LIMIT = limitAt >= 0 ? Number(args[limitAt + 1]) : 30;
// Bottoms lower than this over the ground aren't seen from a standing or crouching eye.
const LOW = 0.5;
// A strip of overlap this long shows however thin, down to STRIP_AREA (maps and prefabs).
const STRIP = 0.2;
const STRIP_AREA = 0.0008;

const ids = (dir) =>
  readdirSync(resolve(ROOT, 'content', dir))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5));
let maps = many('--map'),
  prefabIds = many('--prefab'),
  items = many('--item');
const named = maps.length + prefabIds.length + items.length > 0;
const any = flag('--maps') || flag('--prefabs') || flag('--items');
if (flag('--maps') || (!named && !any)) maps = ids('maps');
if (flag('--prefabs') || (!named && !any)) prefabIds = ids('prefabs');
if (flag('--items') || (!named && !any)) items = ids('items');

const files = {};
for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
  if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);

// a node's shapes compiled on its own; a node that won't compile alone (a loot container
// wants a solid beside it) draws nothing of its own
const shapesOf = (tree, colors) => {
  try {
    return lib.compileNodes(tree, prefabs, colors).shapes;
  } catch {
    return [];
  }
};

// ---- geometry ----
const rot = (s) => {
  const [cy, sy, cx, sx, cz, sz] = [
    Math.cos(s.yaw),
    Math.sin(s.yaw),
    Math.cos(s.pitch),
    Math.sin(s.pitch),
    Math.cos(s.roll),
    Math.sin(s.roll),
  ];
  // R = Ry · Rx · Rz (three's 'YXZ')
  return [
    [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx],
    [cx * sz, cx * cz, -sx],
    [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx],
  ];
};
const apply = (m, s, [x, y, z]) => [
  s.x + m[0][0] * x + m[0][1] * y + m[0][2] * z,
  s.y + m[1][0] * x + m[1][1] * y + m[1][2] * z,
  s.z + m[2][0] * x + m[2][1] * y + m[2][2] * z,
];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(...a);
  return l ? [a[0] / l, a[1] / l, a[2] / l] : null;
};

/** Local faces of a shape: lists of corners, counter-clockwise seen from outside. */
function localFaces(s) {
  const F = [];
  if (s.kind === 'box') {
    if (s.bulge) return F;
    const { hx, hy, hz } = s;
    F.push([
      [-hx, -hy, -hz],
      [hx, -hy, -hz],
      [hx, -hy, hz],
      [-hx, -hy, hz],
    ]); // bottom
    if (s.top || s.lean) return F;
    F.push([
      [-hx, hy, -hz],
      [-hx, hy, hz],
      [hx, hy, hz],
      [hx, hy, -hz],
    ]);
    F.push([
      [hx, -hy, -hz],
      [hx, hy, -hz],
      [hx, hy, hz],
      [hx, -hy, hz],
    ]);
    F.push([
      [-hx, -hy, -hz],
      [-hx, -hy, hz],
      [-hx, hy, hz],
      [-hx, hy, -hz],
    ]);
    F.push([
      [-hx, -hy, hz],
      [hx, -hy, hz],
      [hx, hy, hz],
      [-hx, hy, hz],
    ]);
    F.push([
      [-hx, -hy, -hz],
      [-hx, hy, -hz],
      [hx, hy, -hz],
      [hx, -hy, -hz],
    ]);
  } else if (s.kind === 'wedge') {
    const { hx, hy, hz } = s;
    F.push([
      [-hx, -hy, -hz],
      [hx, -hy, -hz],
      [hx, -hy, hz],
      [-hx, -hy, hz],
    ]);
    F.push([
      [-hx, -hy, hz],
      [hx, -hy, hz],
      [hx, hy, hz],
      [-hx, hy, hz],
    ]);
    F.push([
      [-hx, -hy, -hz],
      [-hx, hy, hz],
      [hx, hy, hz],
      [hx, -hy, -hz],
    ]);
    F.push([
      [hx, -hy, -hz],
      [hx, hy, hz],
      [hx, -hy, hz],
    ]);
    F.push([
      [-hx, -hy, -hz],
      [-hx, -hy, hz],
      [-hx, hy, hz],
    ]);
  } else if (s.kind === 'cylinder') {
    const n = s.sides,
      at = (r, y, i) => {
        const t = (i / n) * 2 * Math.PI;
        return [r * Math.sin(t), y, r * Math.cos(t)];
      };
    if (s.radius > 0) F.push(Array.from({ length: n }, (_, i) => at(s.radius, -s.hy, i)));
    if (s.radiusTop > 0) F.push(Array.from({ length: n }, (_, i) => at(s.radiusTop, s.hy, n - i)));
    for (let i = 0; i < n; i++) {
      const q = [
        at(s.radius, -s.hy, i),
        at(s.radius, -s.hy, i + 1),
        at(s.radiusTop, s.hy, i + 1),
        at(s.radiusTop, s.hy, i),
      ];
      F.push(s.radiusTop > 0 ? q : [q[0], q[1], q[2]]);
    }
  } else if (s.kind === 'slab') {
    const { hx, hy, hz } = s;
    F.push([
      [-hx, -hy, -hz],
      [hx, -hy, -hz],
      [hx, -hy, hz],
      [-hx, -hy, hz],
    ]);
    F.push([
      [-hx, hy, -hz],
      [-hx, hy, hz],
      [hx, hy, hz],
      [hx, hy, -hz],
    ]);
  } else if (s.kind === 'panel') {
    F.push(s.points.map(([x, z]) => [x, 0, z]));
  } else if (s.kind === 'hull') {
    for (const [a, b, c] of lib.convexHull(s.points) ?? []) F.push([s.points[a], s.points[b], s.points[c]]);
  }
  return F;
}

/** World faces with plane and bounds; `ground(x, z)` skips bottoms resting on it. */
function worldFaces(shapes, owner, ground, lowBottom = 0.02) {
  const out = [];
  shapes.forEach((s, k) => {
    const m = rot(s);
    // a hull's points are about pos, which may sit outside it: face out from its own middle
    const middle =
      s.kind === 'hull'
        ? apply(m, s, [0, 1, 2].map((i) => s.points.reduce((a, p) => a + p[i], 0) / s.points.length))
        : [s.x, s.y, s.z];
    for (const local of localFaces(s)) {
      const pts = local.map((p) => apply(m, s, p));
      // the face's own axis, for --fix: a box face, or a cylinder's cap
      const lmid = [0, 1, 2].map((i) => local.reduce((a, p) => a + p[i], 0) / local.length);
      const ax = lmid.map(Math.abs);
      const big = ax.indexOf(Math.max(...ax));
      const axis =
        (s.kind === 'box' || ((s.kind === 'cylinder' || s.kind === 'slab') && big === 1)) &&
        ax[big] > 1e-9 &&
        ax.filter((v, i) => i !== big).every((v) => v < 1e-9)
          ? big
          : null;
      const sign = axis === null ? 0 : Math.sign(lmid[axis]);
      let n = null;
      for (let i = 2; i < pts.length && !n; i++)
        n = norm(cross(sub(pts[1], pts[0]), sub(pts[i], pts[0])));
      if (!n) continue;
      // facing out of the shape (all are convex, their center inside); a panel faces its own +y
      const mid = pts.reduce(
        (a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length, a[2] + p[2] / pts.length],
        [0, 0, 0],
      );
      const outward = s.kind === 'panel' ? [m[0][1], m[1][1], m[2][1]] : sub(mid, middle);
      if (dot(n, outward) < 0) n = n.map((v) => -v);
      const d = dot(n, pts[0]);
      if (n[1] < -0.999 && -d <= ground(mid[0], mid[2]) + lowBottom) continue;
      const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])));
      const hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
      out.push({
        n,
        d,
        pts,
        lo,
        hi,
        color: s.color,
        shape: k,
        owner: owner(k),
        kind: s.kind,
        axis,
        sign,
      });
    }
  });
  return out;
}

/** The overlap of two convex polygons in one plane (normal n): its area, and it cut into small triangles. */
function overlapOf(a, b, n) {
  const u = norm(Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0]));
  const v = cross(n, u);
  const to2 = (pts) => pts.map((p) => [dot(p, u), dot(p, v)]);
  const ccw = (p) => {
    let s = 0;
    for (let i = 0; i < p.length; i++)
      s += p[i][0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * p[i][1];
    return s < 0 ? [...p].reverse() : p;
  };
  let poly = ccw(to2(a));
  const clip = ccw(to2(b));
  for (let i = 0; i < clip.length && poly.length; i++) {
    const [p, q] = [clip[i], clip[(i + 1) % clip.length]];
    const side = (r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const next = [];
    poly.forEach((cur, j) => {
      const prev = poly[(j + poly.length - 1) % poly.length];
      const sc = side(cur),
        sp = side(prev);
      if (sc >= 0) {
        if (sp < 0) next.push(cut(prev, cur, sp, sc));
        next.push(cur);
      } else if (sp >= 0) next.push(cut(prev, cur, sp, sc));
    });
    poly = next;
  }
  // Fans of triangles from the first corner, each cut into SPLIT² equal ones.
  const d = dot(n, a[0]);
  const to3 = ([x, y]) => [0, 1, 2].map((i) => u[i] * x + v[i] * y + n[i] * d);
  const bits = [];
  let area = 0;
  for (let i = 1; i + 1 < poly.length; i++) {
    const [o, p, q] = [poly[0], poly[i], poly[i + 1]];
    const e = [p[0] - o[0], p[1] - o[1]],
      f = [q[0] - o[0], q[1] - o[1]];
    const whole = Math.abs(e[0] * f[1] - e[1] * f[0]) / 2;
    if (whole < 1e-12) continue;
    area += whole;
    const at = (j, k) => [
      o[0] + (e[0] * j + f[0] * k) / SPLIT,
      o[1] + (e[1] * j + f[1] * k) / SPLIT,
    ];
    for (let j = 0; j < SPLIT; j++)
      for (let k = 0; j + k < SPLIT; k++) {
        const tris = [[at(j, k), at(j + 1, k), at(j, k + 1)]];
        if (j + k + 1 < SPLIT) tris.push([at(j + 1, k), at(j + 1, k + 1), at(j, k + 1)]);
        for (const t of tris) bits.push({ area: whole / SPLIT ** 2, pts: t.map(to3) });
      }
  }
  return { area, bits };
}
const SPLIT = 6;

/** What's in sight of an overlap (`covered` hides the rest): its area, its longest reach, and a spot in it. */
function inSight(bits, covered) {
  const seen = bits.filter(
    (b) => !covered([0, 1, 2].map((i) => (b.pts[0][i] + b.pts[1][i] + b.pts[2][i]) / 3)),
  );
  const area = seen.reduce((t, b) => t + b.area, 0);
  const pts = seen.flatMap((b) => b.pts);
  // the longest reach, near enough: to the point furthest from the first, and on from that
  const far = (from) =>
    pts.reduce((m, p) => (Math.hypot(...sub(p, from)) > Math.hypot(...sub(m, from)) ? p : m), from);
  const end = pts.length ? far(pts[0]) : null;
  return {
    area,
    long: end ? Math.hypot(...sub(far(end), end)) : 0,
    at: seen.length ? seen[seen.length >> 1].pts[0] : null,
  };
}

/**
 * Boxes that hide a face lying against them (as the renderer's face cull): a point just out
 * from the face inside one means that part of the face is never seen.
 */
function coverer(shapes) {
  const boxes = [],
    grid = new Map(),
    CELL = 4;
  shapes.forEach((s, k) => {
    if (s.kind !== 'box' || s.bulge || s.top || s.lean) return;
    const m = rot(s),
      r = Math.hypot(s.hx, s.hy, s.hz);
    boxes.push({ k, s, m });
    for (let i = Math.floor((s.x - r) / CELL); i <= Math.floor((s.x + r) / CELL); i++)
      for (let j = Math.floor((s.z - r) / CELL); j <= Math.floor((s.z + r) / CELL); j++) {
        const key = `${i},${j}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(boxes.length - 1);
      }
  });
  return (p, skip) => {
    for (const bi of grid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[2] / CELL)}`) ?? []) {
      const { k, s, m } = boxes[bi];
      if (skip.includes(k)) continue;
      const d = [p[0] - s.x, p[1] - s.y, p[2] - s.z];
      const l = [0, 1, 2].map((c) => m[0][c] * d[0] + m[1][c] * d[1] + m[2][c] * d[2]);
      if (
        Math.abs(l[0]) <= s.hx + 0.002 &&
        Math.abs(l[1]) <= s.hy + 0.002 &&
        Math.abs(l[2]) <= s.hz + 0.002
      )
        return true;
    }
    return false;
  };
}
const cut = (a, b, sa, sb) => {
  const t = sa / (sa - sb);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
};

/** Pairs of faces from different shapes in one plane, facing one way, overlapping. */
function findPairs(faces, eps, minArea, covered = () => false, nudge = 0.01, strips = true) {
  const buckets = new Map();
  const key = (n, d) =>
    `${n.map((v) => Math.round(v * 500)).join(',')}|${Math.round(d / (eps * 4))}`;
  for (const f of faces) {
    const k = key(f.n, f.d);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(f);
  }
  const seen = new Set(),
    pairs = [];
  for (const f of faces) {
    const base = f.n.map((v) => Math.round(v * 500)).join(',');
    const di = Math.round(f.d / (eps * 4));
    for (const dd of [-1, 0, 1]) {
      for (const g of buckets.get(`${base}|${di + dd}`) ?? []) {
        if (g === f || g.shape === f.shape) continue;
        if (dot(f.n, g.n) < 0.99995 || Math.abs(f.d - g.d) > eps) continue;
        if (!allColors && f.color === g.color) continue;
        if (f.lo.some((v, i) => v > g.hi[i] + eps) || g.lo.some((v, i) => v > f.hi[i] + eps))
          continue;
        const id =
          f.shape < g.shape
            ? `${f.shape}:${g.shape}:${f.pts[0]}`
            : `${g.shape}:${f.shape}:${g.pts[0]}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const whole = overlapOf(f.pts, g.pts, f.n);
        const floor = strips ? Math.min(minArea, STRIP_AREA) : minArea;
        if (whole.area < floor) continue;
        const { area, long, at } = inSight(whole.bits, (p) =>
          covered(
            [p[0] + f.n[0] * nudge, p[1] + f.n[1] * nudge, p[2] + f.n[2] * nudge],
            [f.shape, g.shape],
          ),
        );
        if (area < floor || (area < minArea && long < STRIP)) continue;
        pairs.push({ a: f, b: g, area, at });
      }
    }
  }
  return pairs;
}

const facing = (n) => {
  const names = [
    ['+x', [1, 0, 0]],
    ['-x', [-1, 0, 0]],
    ['up', [0, 1, 0]],
    ['down', [0, -1, 0]],
    ['+z', [0, 0, 1]],
    ['-z', [0, 0, -1]],
  ];
  const [name, v] = names.reduce((b, c) => (dot(n, c[1]) > dot(n, b[1]) ? c : b));
  return dot(n, v) > 0.999 ? name : `~${name}`;
};
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const fmt = (p) => p.map((v) => v.toFixed(2)).join(', ');
let total = 0;
const report = (label, pairs, area) => {
  if (!pairs.length) return;
  total += pairs.length;
  console.log(`\n${label}: ${pairs.length} coplanar pair${pairs.length > 1 ? 's' : ''}`);
  for (const { a, b, area: ar, at: c } of pairs.sort((x, y) => y.area - x.area).slice(0, LIMIT)) {
    const where = a.owner === b.owner ? a.owner : `${a.owner}  ×  ${b.owner}`;
    console.log(
      `  ${area(ar)}  ${facing(a.n).padEnd(6)} at ${fmt(c)}  ${a.kind} ${hex(a.color)} / ${b.kind} ${hex(b.color)}  ${where}`,
    );
  }
  if (pairs.length > LIMIT) console.log(`  … ${pairs.length - LIMIT} more (--limit)`);
};
const m2 = (a) => `${a.toFixed(3)} m²`.padStart(10);
const mm2 = (a) => `${(a * 1e6).toFixed(1)} mm²`.padStart(10);

// ---- shared by the map, prefab and generator fixes ----
/** Each node's shapes, compiled one node at a time, with its owner label and node. */
function collect(nodes, colors, skip = () => false) {
  const shapes = [],
    owners = [],
    nodesOf = [];
  const walk = (list, chain, label) =>
    list.forEach((n) => {
      const name = n.name ?? n.id ?? n.prefab ?? n.type;
      const here = label ? `${label} › ${name}` : name;
      if (n.type === 'group') return walk(n.nodes, [...chain, n], here);
      if (skip(n)) return;
      // the chain of groups down to this node alone, compiled as the editor does
      let tree = [n];
      for (let i = chain.length - 1; i >= 0; i--) tree = [{ ...chain[i], nodes: tree }];
      for (const s of shapesOf(tree, colors)) {
        shapes.push(s);
        owners.push(n.type === 'prefab' ? `${here} [prefab ${n.prefab}]` : here);
        nodesOf.push(n);
      }
    });
  walk(nodes, [], '');
  return { shapes, owners, nodesOf };
}
const faceArea = (f) => {
  let a = [0, 0, 0];
  for (let i = 1; i + 1 < f.pts.length; i++)
    a = a.map((v, j) => v + cross(sub(f.pts[i], f.pts[0]), sub(f.pts[i + 1], f.pts[0]))[j] / 2);
  return Math.hypot(...a);
};
/** Per node, the faces to pull back: the smaller face of each pair that's a plain box or cylinder. */
function pickEdits(pairs, nodesOf) {
  const edits = new Map();
  let left = 0;
  for (const q of pairs) {
    const ok = (f) => {
      const n = nodesOf[f.shape];
      return (
        f.axis !== null && ['box', 'cylinder'].includes(n.type) && !n.bulge && !n.top && !n.lean
      );
    };
    const pick = [q.a, q.b].filter(ok).sort((x, y) => faceArea(x) - faceArea(y))[0];
    if (!pick) {
      left++;
      continue;
    }
    const n = nodesOf[pick.shape];
    if (!edits.has(n)) edits.set(n, new Set());
    edits.get(n).add(`${pick.axis}${pick.sign}`);
  }
  return { edits, left };
}
/**
 * A map or prefab box or cylinder with the faces in `keys` pulled `pull` back: shorter on that
 * side, pos moved to keep the other side still (pos is the base's middle before tilting).
 */
function pulled(n, keys, pull) {
  const pos = [...n.pos];
  const size = n.type === 'box' ? [...n.size] : null;
  let height = n.height;
  const R = rot({
    yaw: (n.yaw ?? 0) * DEG,
    pitch: (n.pitch ?? 0) * DEG,
    roll: (n.roll ?? 0) * DEG,
  });
  let thin = false;
  for (const key of keys) {
    const axis = Number(key[0]),
      sign = key.endsWith('-1') ? -1 : 1;
    if ((size ? size[axis] : height) <= pull * 3) {
      thin = true;
      continue;
    }
    if (size) size[axis] -= pull;
    else height -= pull;
    const local = [0, 0, 0];
    local[axis] = (-sign * pull) / 2;
    const dc = [0, 1, 2].map((r) => R[r][0] * local[0] + R[r][1] * local[1] + R[r][2] * local[2]);
    pos[0] += dc[0];
    pos[1] += dc[1] + (axis === 1 ? pull / 2 : 0);
    pos[2] += dc[2];
  }
  const r5 = (v) => Math.round(v * 100000) / 100000;
  return {
    pos: pos.map(r5),
    size: size?.map(r5),
    height: height === undefined ? undefined : r5(height),
    thin,
  };
}
/** A map's coplanar pairs, node by node; pairs inside one placed prefab are split off. */
function mapFaces(map, skip) {
  const compiled = lib.compileMap(map, prefabs);
  const terrain = new lib.HeightGrid(compiled.world.terrain);
  const ground = (x, z) => (terrain.holeAt(x, z) ? -Infinity : terrain.heightAt(x, z));
  const { shapes, owners, nodesOf } = collect(map.nodes, map.colors ?? {}, skip);
  const faces = worldFaces(shapes, (k) => owners[k], ground, LOW);
  return { shapes, owners, nodesOf, faces };
}
function mapPairs(map, skip) {
  const { shapes, nodesOf, faces } = mapFaces(map, skip);
  const all = findPairs(faces, 0.0005, small ? 0.0004 : 0.005, coverer(shapes));
  const inPrefab = new Map();
  const pairs = all.filter((q) => {
    const m = q.a.owner === q.b.owner && /\[prefab ([^\]]+)\]$/.exec(q.a.owner);
    if (m) inPrefab.set(m[1], (inPrefab.get(m[1]) ?? new Set()).add(q.a.owner));
    return !m;
  });
  return { pairs, inPrefab, nodesOf, faces };
}
/** A solid floor slab, not a trim: trims pulled together meet each other again. */
const isFloor = (n) =>
  n.type === 'box' &&
  n.collide !== false &&
  !(n.bulge || n.top || n.lean || n.pitch || n.roll) &&
  n.size[1] <= 0.6 &&
  Math.min(n.size[0], n.size[2]) >= 1;
/**
 * Adds to a fix's edits the faces that run on level from each in the same color (a floor laid
 * in several pieces): one piece pulled back alone left a 2 mm step at its neighbor, which
 * drew as a crack (the user's notes, 2026-12-10).
 */
function runOn(edits, faces, nodesOf) {
  const key = (f) => `${f.n.map((v) => Math.round(v * 500)).join(',')}|${f.color}`;
  const plane = (f, dd = 0) => Math.round(f.d / 0.002) + dd;
  const buckets = new Map();
  for (const f of faces) {
    const n = nodesOf[f.shape];
    if (!isFloor(n)) continue;
    const k = `${key(f)}|${plane(f)}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(f);
  }
  const todo = faces.filter(
    (f) => isFloor(nodesOf[f.shape]) && edits.get(nodesOf[f.shape])?.has(`${f.axis}${f.sign}`),
  );
  while (todo.length) {
    const f = todo.pop();
    if (f.n[1] < 0.999) continue; // tops only
    for (const dd of [-1, 0, 1])
      for (const g of buckets.get(`${key(f)}|${plane(f, dd)}`) ?? []) {
        if (g.shape === f.shape || Math.abs(f.d - g.d) > 0.0005) continue;
        if (f.lo.some((v, i) => v > g.hi[i] + 0.002) || g.lo.some((v, i) => v > f.hi[i] + 0.002))
          continue;
        const n = nodesOf[g.shape];
        const k = `${g.axis}${g.sign}`;
        if (edits.get(n)?.has(k)) continue;
        if (!edits.has(n)) edits.set(n, new Set());
        edits.get(n).add(k);
        todo.push(g);
      }
  }
  return edits;
}
/** A prefab's coplanar pairs (its file's JSON), node by node. */
export function prefabPairs(data) {
  const { shapes, owners, nodesOf } = collect(data.nodes, data.colors ?? {});
  const pairs = findPairs(
    worldFaces(
      shapes,
      (k) => owners[k],
      () => (lifted ? -Infinity : 0),
      LOW,
    ),
    0.0005,
    small ? 0.0004 : 0.005,
    coverer(shapes),
  );
  return { pairs, nodesOf };
}
const MAP_PULL = 0.002;
/**
 * A wood's plants, laid by rule at any turn: no part of theirs can be pulled back, and thousands
 * of them ran a generator out of memory. The command line still checks them.
 */
const isPlant = (n) => n.type === 'prefab' && /^(tree|clutter|fern|bush|shrub)-/.test(n.prefab);
/**
 * For map generators (mapkit/generated.mjs): pulls the coplanar faces of a freshly built map
 * back 2 mm, in place, a few passes over. Returns what's left.
 */
export function fixMapFaces(map, passes = 5) {
  let fixed = 0;
  for (let i = 0; i < passes; i++) {
    const { pairs, nodesOf, faces } = mapPairs(map, isPlant);
    const e = pickEdits(pairs, nodesOf);
    if (!e.edits.size) break;
    runOn(e.edits, faces, nodesOf);
    for (const [n, keys] of e.edits) {
      const r = pulled(n, keys, MAP_PULL);
      n.pos = r.pos;
      if (r.size) n.size = r.size;
      else if (r.height !== undefined) n.height = r.height;
    }
    fixed += e.edits.size;
  }
  return { fixed, left: mapPairs(map, isPlant).pairs.length };
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;

if (isMain) {
  // ---- maps: node by node, so each face knows its node; --fix rewrites only what it changes ----
  for (const id of maps) {
    const file = resolve(ROOT, 'content/maps', `${id}.json`);
    const text = readFileSync(file, 'utf8');
    const { data: map, spans } = parseWithSpans(text);
    const { pairs, inPrefab, nodesOf } = mapPairs(map);
    report(`map ${id}`, pairs, m2);
    if (inPrefab.size) {
      console.log(
        `\nmap ${id}: prefabs with coplanar faces inside them (check each with --prefab, --lifted if raised):`,
      );
      for (const [pf, at] of [...inPrefab].sort()) console.log(`  ${pf}  (${at.size} placed)`);
    }
    if (!fix || !pairs.length) continue;
    const { edits, left } = pickEdits(pairs, nodesOf);
    const changes = [];
    for (const [n, keys] of edits) {
      const r = pulled(n, keys, MAP_PULL);
      const sp = spans.get(n);
      changes.push([sp.pos, `[${r.pos.join(', ')}]`]);
      if (r.size) changes.push([sp.size, `[${r.size.join(', ')}]`]);
      else if (r.height !== undefined) changes.push([sp.height, `${r.height}`]);
    }
    let out = text;
    for (const [[x, y], t] of changes.sort((u, v) => v[0][0] - u[0][0]))
      out = out.slice(0, x) + t + out.slice(y);
    writeFileSync(file, out);
    console.log(
      `  fixed: ${edits.size} part${edits.size === 1 ? '' : 's'} pulled back ${MAP_PULL * 1000} mm${left ? `; ${left} pair${left > 1 ? 's' : ''} left (wall, wedge, side facet, shaped box or prefab: by hand)` : ''}`,
    );
  }

  // ---- prefabs: node by node, so --fix knows each face's node ----
  // A JSON reader that remembers where each value sits, so --fix rewrites only the numbers it
  // changes and leaves the file's own layout ("0.0", one node a line) alone.
  function parseWithSpans(text) {
    const spans = new WeakMap();
    let i = 0;
    const ws = () => {
      while (/\s/.test(text[i])) i++;
    };
    const value = () => {
      ws();
      const start = i,
        c = text[i];
      let v;
      if (c === '{') {
        v = {};
        const at = {};
        i++;
        ws();
        if (text[i] === '}') i++;
        else
          for (;;) {
            ws();
            const k = value();
            ws();
            i++;
            ws();
            const vs = i;
            v[k] = value();
            at[k] = [vs, i];
            ws();
            if (text[i++] === '}') break;
          }
        spans.set(v, at);
      } else if (c === '[') {
        v = [];
        i++;
        ws();
        if (text[i] === ']') i++;
        else
          for (;;) {
            v.push(value());
            ws();
            if (text[i++] === ']') break;
          }
      } else if (c === '"') {
        i++;
        while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
        i++;
        v = JSON.parse(text.slice(start, i));
      } else {
        while (i < text.length && /[-+0-9.eEtruefalsn]/.test(text[i])) i++;
        v = JSON.parse(text.slice(start, i));
      }
      return v;
    };
    return { data: value(), spans };
  }
  const r5 = (v) => Math.round(v * 100000) / 100000;
  const PULL = 0.002;
  for (const id of prefabIds) {
    const p = prefabs.get(id);
    if (!p) {
      console.log(`no prefab ${id}`);
      continue;
    }
    const file = resolve(ROOT, 'content/prefabs', `${id}.json`);
    const text = readFileSync(file, 'utf8');
    const { data, spans } = parseWithSpans(text);
    const { pairs, nodesOf } = prefabPairs(data);
    report(`prefab ${id}`, pairs, m2);
    if (!fix || !pairs.length) continue;
    // pull the smaller of each pair's faces 2 mm back into its own part
    const edits = new Map(),
      left = [];
    const area = (f) => {
      let a = [0, 0, 0];
      for (let i = 1; i + 1 < f.pts.length; i++)
        a = a.map((v, j) => v + cross(sub(f.pts[i], f.pts[0]), sub(f.pts[i + 1], f.pts[0]))[j] / 2);
      return Math.hypot(...a);
    };
    for (const q of pairs) {
      const ok = (f) =>
        f.axis !== null &&
        ['box', 'cylinder'].includes(nodesOf[f.shape].type) &&
        !nodesOf[f.shape].bulge &&
        !nodesOf[f.shape].top &&
        !nodesOf[f.shape].lean;
      const pick = [q.a, q.b].filter(ok).sort((x, y) => area(x) - area(y))[0];
      if (!pick) {
        left.push(q);
        continue;
      }
      const n = nodesOf[pick.shape];
      const key = `${pick.axis}${pick.sign}`;
      if (!edits.has(n)) edits.set(n, new Set());
      edits.get(n).add(key);
    }
    let out = text;
    const changes = [];
    for (const [n, keys] of edits) {
      const pos = [...n.pos];
      const size = n.type === 'box' ? [...n.size] : null;
      let height = n.height;
      const R = rot({
        yaw: (n.yaw ?? 0) * DEG,
        pitch: (n.pitch ?? 0) * DEG,
        roll: (n.roll ?? 0) * DEG,
      });
      let bad = false;
      for (const key of keys) {
        const axis = Number(key[0]),
          sign = key.endsWith('-1') ? -1 : 1;
        const len = size ? size[axis] : height;
        if (len <= PULL * 3) {
          bad = true;
          continue;
        }
        if (size) size[axis] -= PULL;
        else height -= PULL;
        const local = [0, 0, 0];
        local[axis] = (-sign * PULL) / 2;
        const dc = [0, 1, 2].map(
          (r) => R[r][0] * local[0] + R[r][1] * local[1] + R[r][2] * local[2],
        );
        // pos is the base's middle before tilting: the center less half the height, straight up
        const dhy = axis === 1 ? -PULL / 2 : 0;
        pos[0] += dc[0];
        pos[1] += dc[1] - dhy;
        pos[2] += dc[2];
      }
      if (bad)
        console.log(
          `  too thin to pull: ${n.id ?? n.name ?? n.type} ${JSON.stringify(n.size ?? n.height)}`,
        );
      const sp = spans.get(n);
      changes.push([sp.pos, `[${pos.map(r5).join(', ')}]`]);
      if (size) changes.push([sp.size, `[${size.map(r5).join(', ')}]`]);
      else if (height !== n.height) changes.push([sp.height, `${r5(height)}`]);
    }
    for (const [[a, b], t] of changes.sort((x, y) => y[0][0] - x[0][0]))
      out = out.slice(0, a) + t + out.slice(b);
    writeFileSync(file, out);
    console.log(
      `  fixed: ${edits.size} part${edits.size === 1 ? '' : 's'} pulled back ${PULL * 1000} mm${left.length ? `; ${left.length} pair${left.length > 1 ? 's' : ''} left (nested prefab, side facet, wedge or shaped box: fix by hand)` : ''}`,
    );
  }

  // ---- item models: each part named; --fix pulls the smaller face 0.5 mm back ----
  const ITEM_PULL = 0.0005;
  const PANEL_LIFT = 0.0003;
  for (const id of items) {
    const file = resolve(ROOT, 'content/items', `${id}.json`);
    const text = readFileSync(file, 'utf8');
    const { data: item, spans } = parseWithSpans(text);
    if (!item.model?.parts?.length) continue;
    const shapes = lib.modelShapes(item.model);
    const parts = item.model.parts;
    const low = Math.min(...shapes.map((s) => s.y - (lib.shapeExtent(s)[1] ?? 0)));
    const label = (k) =>
      `${parts[k]?.group ? `${parts[k].group} › ` : ''}${parts[k]?.name ?? `part ${k}`}`;
    const pairs = findPairs(
      worldFaces(shapes, label, () => low),
      0.00005,
      small ? 2e-7 : 2e-6,
      coverer(shapes),
      0.0003,
      false,
    );
    report(`item ${id}`, pairs, mm2);
    if (!fix || !pairs.length) continue;
    const area = (f) => {
      let a = [0, 0, 0];
      for (let i = 1; i + 1 < f.pts.length; i++)
        a = a.map((v, j) => v + cross(sub(f.pts[i], f.pts[0]), sub(f.pts[i + 1], f.pts[0]))[j] / 2);
      return Math.hypot(...a);
    };
    const edits = new Map(),
      lifts = new Map();
    let left = 0;
    for (const q of pairs) {
      // a panel lies on a face: lift it off along its normal
      const panelFace = [q.a, q.b].find((f) => parts[f.shape].type === 'panel');
      if (panelFace) {
        lifts.set(parts[panelFace.shape], panelFace.n);
        continue;
      }
      const ok = (f) =>
        f.axis !== null && ['box', 'cylinder', 'slab'].includes(parts[f.shape].type);
      const pick = [q.a, q.b].filter(ok).sort((x, y) => area(x) - area(y))[0];
      if (!pick) {
        left++;
        continue;
      }
      const part = parts[pick.shape];
      if (!edits.has(part)) edits.set(part, new Set());
      edits.get(part).add(`${pick.axis}${pick.sign}`);
    }
    const changes = [];
    let thin = 0;
    for (const [part, keys] of edits) {
      const pos = [...part.pos];
      const size = part.size ? [...part.size] : null;
      let height = part.height;
      const R = rot({
        yaw: (part.yaw ?? 0) * DEG,
        pitch: (part.pitch ?? 0) * DEG,
        roll: (part.roll ?? 0) * DEG,
      });
      for (const key of keys) {
        const axis = Number(key[0]),
          sign = key.endsWith('-1') ? -1 : 1;
        const len = size ? size[axis] : height;
        const pull = Math.min(ITEM_PULL, len / 5);
        if (pull < 0.0001) {
          thin++;
          continue;
        }
        if (size) size[axis] -= pull;
        else height -= pull;
        const local = [0, 0, 0];
        local[axis] = (-sign * pull) / 2;
        for (let r = 0; r < 3; r++)
          pos[r] += R[r][0] * local[0] + R[r][1] * local[1] + R[r][2] * local[2];
      }
      const sp = spans.get(part);
      changes.push([sp.pos, `[${pos.map((v) => Math.round(v * 1e6) / 1e6).join(', ')}]`]);
      if (size)
        changes.push([sp.size, `[${size.map((v) => Math.round(v * 1e6) / 1e6).join(', ')}]`]);
      else if (height !== part.height)
        changes.push([sp.height, `${Math.round(height * 1e6) / 1e6}`]);
    }
    for (const [part, n] of lifts) {
      if (edits.has(part)) continue;
      const pos = part.pos.map((v, i) => Math.round((v + n[i] * PANEL_LIFT) * 1e6) / 1e6);
      changes.push([spans.get(part).pos, `[${pos.join(', ')}]`]);
    }
    let out = text;
    for (const [[a, b], t] of changes.sort((x, y) => y[0][0] - x[0][0]))
      out = out.slice(0, a) + t + out.slice(b);
    writeFileSync(file, out);
    console.log(
      `  fixed: ${edits.size} part${edits.size === 1 ? '' : 's'} pulled back, ${lifts.size} panel${lifts.size === 1 ? '' : 's'} lifted${left ? `; ${left} left (side facet or wedge: by hand)` : ''}${thin ? `; ${thin} too thin` : ''}`,
    );
  }

  console.log(
    total ? `\n${total} coplanar pair${total > 1 ? 's' : ''} found` : 'no coplanar faces',
  );
  process.exit(total ? 1 : 0);
}
