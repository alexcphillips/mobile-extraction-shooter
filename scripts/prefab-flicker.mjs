// Prefab flicker check (the user's call, 2026-12-02: a freight crate's top tore through on
// screen, two layers of it at the same height). Two faces of a prefab that lie in the same
// plane, face the same way and overlap draw over each other in turn as the camera moves
// (z-fighting). This finds them in every prefab, nested prefabs and turned groups included.
//
//   node scripts/prefab-flicker.mjs [prefab ids…] [--all-colors] [--small] [--fix]
//
// Faces met: the tops and bottoms of upright boxes and cylinders (at any yaw), and the
// sides of boxes turned by a multiple of 90° (sides at other turns, and anything pitched or
// rolled, aren't compared). Two faces of the same color are skipped unless --all-colors:
// they flicker without showing. Faces facing each other (a top on a bottom) are hidden
// inside the solid and aren't a problem, and nor are bottoms on the ground (never seen).
// Overlaps under 0.005 m² (about 7 × 7 cm: a post's end on a shelf) are left out unless
// --small: they shimmer at most. Exits 1 if any prefab has a flicker.
//
// Glass panes count as thin boxes for their sides only, and a face against a pane's face
// flickers whichever way the two face: the one behind shows through the glass (a pawn case's
// felt meeting its front pane, the user's note 2026-12-18). PREFAB_DIR reads another folder
// (the test's).
//
// --fix (only with prefab ids named): of each pair, the face with the smaller area is pulled
// back 2 mm from the shared plane (its box made 2 mm shorter on that side), too little to
// change a look or collision, so the larger face is the one drawn. Only the named prefabs'
// own parts are changed; a pair inside a nested prefab is reported to fix in that prefab.
// Run prettier on the files after, then the check again.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.PREFAB_DIR ?? resolve(ROOT, 'content/prefabs');
const EPS = 0.0005; // planes closer than this are one plane
const MIN_AREA = process.argv.includes('--small') ? 0.0004 : 0.005;

const args = process.argv.slice(2);
const allColors = args.includes('--all-colors');
const fix = args.includes('--fix');
const PULL = 0.002;
const only = args.filter((a) => !a.startsWith('--'));
const GROUND = 0.01; // bottoms this low stand on the ground

const prefabs = new Map();
for (const f of readdirSync(DIR))
  if (f.endsWith('.json')) {
    const p = JSON.parse(readFileSync(resolve(DIR, f), 'utf8'));
    prefabs.set(p.id, p);
  }

/** A shape's resolved color: a slot name looked up through the prefabs it sits in. */
const colorOf = (c, slots) => (c && slots[c]) || c || '?';

/**
 * Every box and cylinder in a prefab, in its frame: [{ kind, x, y, z, yaw, sx, sy, sz, r,
 * color, path }], skipping anything pitched or rolled (its faces aren't level or upright) and
 * invisible boxes (never drawn).
 */
function shapes(id, frame = { x: 0, y: 0, z: 0, yaw: 0 }, slots = {}, path = [], seen = []) {
  const own = seen.length === 0;
  const p = prefabs.get(id);
  if (!p || seen.includes(id)) return [];
  const colors = { ...(p.colors ?? {}), ...slots };
  const out = [];
  const walk = (n, f, trail) => {
    const parentYaw = f.yaw;
    if (n.pitch || n.roll) return;
    const a = (f.yaw * Math.PI) / 180;
    const [px, py, pz] = n.pos ?? [0, 0, 0];
    const at = {
      x: f.x + px * Math.cos(a) + pz * Math.sin(a),
      y: f.y + py,
      z: f.z - px * Math.sin(a) + pz * Math.cos(a),
      yaw: f.yaw + (n.yaw ?? 0),
    };
    const here = trail.concat(n.id ?? n.name ?? n.type);
    if (n.type === 'group') for (const k of n.nodes ?? []) walk(k, at, here);
    else if (n.type === 'prefab') {
      const passed = Object.fromEntries(
        Object.entries(n.colors ?? {}).map(([k, v]) => [k, colorOf(v, colors)]),
      );
      out.push(...shapes(n.prefab, at, passed, here, seen.concat(id)));
    } else if (n.type === 'box' && n.size && !n.invisible) {
      const [sx, sy, sz] = n.size;
      out.push({
        kind: 'box',
        ...at,
        sx,
        sy,
        sz,
        color: colorOf(n.color, colors),
        path: here,
        node: n,
        own,
        parentYaw,
      });
    } else if (n.type === 'glass' && n.size) {
      // a pane: width along x, height up from its foot, thickness along z
      out.push({
        kind: 'glass',
        ...at,
        sx: n.size[0],
        sy: n.size[1],
        sz: n.thickness ?? 0.02,
        color: colorOf(n.color, colors),
        path: here,
        node: n,
        own,
        parentYaw,
      });
    } else if (n.type === 'cylinder') {
      const r = n.radius;
      const rt = n.radiusTop ?? r;
      out.push({
        kind: 'cyl',
        ...at,
        r,
        rt,
        sy: n.height,
        color: colorOf(n.color, colors),
        path: here,
        node: n,
        own,
        parentYaw,
      });
    }
  };
  for (const n of p.nodes) walk(n, frame, path);
  return out;
}

// --- 2D overlap of footprints (convex polygons), for level faces
const rectPoly = (s) => {
  const a = (s.yaw * Math.PI) / 180;
  const [c, sn] = [Math.cos(a), Math.sin(a)];
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => {
    const lx = (u * s.sx) / 2;
    const lz = (v * s.sz) / 2;
    return [s.x + lx * c + lz * sn, s.z - lx * sn + lz * c];
  });
};
const discPoly = (x, z, r) =>
  Array.from({ length: 16 }, (_, k) => [
    x + r * Math.cos((k * Math.PI) / 8),
    z + r * Math.sin((k * Math.PI) / 8),
  ]);
/** The overlap of two convex polygons, as a polygon (Sutherland–Hodgman). */
function clip(p, q) {
  let out = p;
  for (let i = 0; i < q.length && out.length; i++) {
    const [ax, az] = q[i];
    const [bx, bz] = q[(i + 1) % q.length];
    const inside = ([x, z]) => (bx - ax) * (z - az) - (bz - az) * (x - ax) >= -1e-9;
    const cut = ([x1, z1], [x2, z2]) => {
      const d1 = (bx - ax) * (z1 - az) - (bz - az) * (x1 - ax);
      const d2 = (bx - ax) * (z2 - az) - (bz - az) * (x2 - ax);
      const t = d1 / (d1 - d2);
      return [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
    };
    const prev = out;
    out = [];
    for (let k = 0; k < prev.length; k++) {
      const cur = prev[k];
      const last = prev[(k + prev.length - 1) % prev.length];
      if (inside(cur)) {
        if (!inside(last)) out.push(cut(last, cur));
        out.push(cur);
      } else if (inside(last)) out.push(cut(last, cur));
    }
  }
  return out;
}
const areaOf = (poly) => {
  let area = 0;
  for (let k = 0; k < poly.length; k++) {
    const [x1, z1] = poly[k];
    const [x2, z2] = poly[(k + 1) % poly.length];
    area += x1 * z2 - x2 * z1;
  }
  return Math.abs(area) / 2;
};
const overlapArea = (p, q) => areaOf(clip(p, q));
const ccw = (poly) => {
  let a = 0;
  for (let k = 0; k < poly.length; k++) {
    const [x1, z1] = poly[k];
    const [x2, z2] = poly[(k + 1) % poly.length];
    a += x1 * z2 - x2 * z1;
  }
  return a >= 0 ? poly : poly.slice().reverse();
};

/** Level faces: tops (up) and bottoms (down), each a footprint at a height. */
function levelFaces(s) {
  if (s.kind === 'glass') return []; // a pane's top and bottom are its edges
  if (s.kind === 'box') {
    const poly = ccw(rectPoly(s));
    return [
      { dir: 'up', y: s.y + s.sy, poly, s },
      { dir: 'down', y: s.y, poly, s },
    ];
  }
  const faces = [];
  if (s.rt > 0) faces.push({ dir: 'up', y: s.y + s.sy, poly: ccw(discPoly(s.x, s.z, s.rt)), s });
  faces.push({ dir: 'down', y: s.y, poly: ccw(discPoly(s.x, s.z, s.r)), s });
  return faces;
}

/** Upright faces of boxes turned by a multiple of 90°: a plane x or z = c, facing + or −. */
function sideFaces(s) {
  if (s.kind === 'cyl') return [];
  const turn = (((Math.round(s.yaw) % 360) + 360) % 360) / 90;
  if (!Number.isInteger(turn) || Math.abs(s.yaw - Math.round(s.yaw)) > 1e-6) return [];
  const [hx, hz] = turn % 2 === 0 ? [s.sx / 2, s.sz / 2] : [s.sz / 2, s.sx / 2];
  const span = { y0: s.y, y1: s.y + s.sy };
  // a pane's edges butt into its frame: only its two broad faces (local ±z) count
  const broad = s.kind !== 'glass' ? null : turn % 2 === 0 ? 'z' : 'x';
  return [
    { axis: 'x', dir: '+', c: s.x + hx, lo: s.z - hz, hi: s.z + hz, ...span, s },
    { axis: 'x', dir: '-', c: s.x - hx, lo: s.z - hz, hi: s.z + hz, ...span, s },
    { axis: 'z', dir: '+', c: s.z + hz, lo: s.x - hx, hi: s.x + hx, ...span, s },
    { axis: 'z', dir: '-', c: s.z - hz, lo: s.x - hx, hi: s.x + hx, ...span, s },
  ].filter((f) => !broad || f.axis === broad);
}

const name = (s) => s.path.join(' › ');
const problems = new Map();
/** Faces to pull back, by prefab: { s, kind: 'level' | 'side', dir, axis }. */
const pulls = new Map();
const pull = (id, face) => {
  const list = pulls.get(id) ?? [];
  const same = (f) =>
    f.s === face.s && f.kind === face.kind && f.dir === face.dir && f.axis === face.axis;
  if (!list.some(same)) list.push(face);
  pulls.set(id, list);
};
for (const id of only.length ? only : [...prefabs.keys()].sort()) {
  if (!prefabs.has(id)) {
    console.log(`${id}: no such prefab`);
    process.exitCode = 1;
    continue;
  }
  const all = shapes(id);
  const found = [];
  const level = all.flatMap(levelFaces);
  for (let i = 0; i < level.length; i++)
    for (let j = i + 1; j < level.length; j++) {
      const [a, b] = [level[i], level[j]];
      if (a.s === b.s || a.dir !== b.dir || Math.abs(a.y - b.y) > EPS) continue;
      if (a.dir === 'down' && a.y < GROUND) continue;
      if (!allColors && a.s.color === b.s.color) continue;
      const both = clip(a.poly, b.poly);
      let area = areaOf(both);
      // what's covered by a face meeting them from the other side (a part resting on another,
      // or set on a top) is inside the solid, never seen
      for (const c of level)
        if (area > MIN_AREA && c.dir !== a.dir && Math.abs(c.y - a.y) <= EPS)
          area -= areaOf(clip(both, c.poly));
      if (area > MIN_AREA) {
        const small = overlapArea(a.poly, a.poly) <= overlapArea(b.poly, b.poly) ? a : b;
        pull(id, { s: small.s, kind: 'level', dir: small.dir });
        found.push(
          `${a.dir === 'up' ? 'tops' : 'bottoms'} at y ${a.y.toFixed(3)}: ${name(a.s)} × ${name(b.s)} (${area.toFixed(3)} m²)`,
        );
      }
    }
  const side = all.flatMap(sideFaces);
  for (let i = 0; i < side.length; i++)
    for (let j = i + 1; j < side.length; j++) {
      const [a, b] = [side[i], side[j]];
      const glass = a.s.kind === 'glass' || b.s.kind === 'glass';
      if (a.s === b.s || a.axis !== b.axis || Math.abs(a.c - b.c) > EPS) continue;
      // facing each other is a contact, hidden in the solid, but not through glass
      if (a.dir !== b.dir && !glass) continue;
      if (a.s.kind === 'glass' && b.s.kind === 'glass') continue;
      if (!allColors && a.s.color === b.s.color && !glass) continue;
      const w = Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo);
      const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (w > 0 && h > 0 && w * h > MIN_AREA) {
        const sideArea = (f) => (f.hi - f.lo) * (f.y1 - f.y0);
        // against glass, the opaque face is the one pulled back
        const small = glass
          ? a.s.kind === 'glass'
            ? b
            : a
          : sideArea(a) <= sideArea(b)
            ? a
            : b;
        pull(id, { s: small.s, kind: 'side', dir: small.dir, axis: small.axis });
        found.push(
          `sides at ${a.axis} ${a.c.toFixed(3)} (${a.dir}): ${name(a.s)} × ${name(b.s)} (${(w * h).toFixed(3)} m²)`,
        );
      }
    }
  if (found.length) problems.set(id, found);
}

if (!problems.size) console.log(`prefab flicker: none in ${only.length || prefabs.size} prefabs`);
else {
  let n = 0;
  for (const [id, found] of problems) {
    n += found.length;
    console.log(`${id}: ${found.length}`);
    for (const f of found.slice(0, 6)) console.log(`  ${f}`);
    if (found.length > 6) console.log(`  … and ${found.length - 6} more`);
  }
  console.log(`prefab flicker: ${n} in ${problems.size} of ${only.length || prefabs.size} prefabs`);
  process.exitCode = 1;
}

/** Pulls each listed face back PULL from its plane, in the named prefabs' own parts. */
function applyFixes() {
  if (!only.length) {
    console.log('--fix needs prefab ids: it never changes every prefab at once');
    process.exitCode = 1;
    return;
  }
  const r = (v) => Math.round(v * 10000) / 10000;
  for (const [id, faces] of pulls) {
    let changed = 0;
    for (const f of faces) {
      const { s: shape } = f;
      const n = shape.node;
      if (!shape.own) {
        console.log(`  ${id}: ${name(shape)} is in a nested prefab: fix it there`);
        continue;
      }
      if (f.kind === 'level') {
        const h = n.type === 'box' ? n.size[1] : n.height;
        if (h <= PULL * 2) continue;
        if (n.type === 'box') n.size[1] = r(h - PULL);
        else n.height = r(h - PULL);
        if (f.dir === 'down') n.pos = [n.pos[0], r(n.pos[1] + PULL), n.pos[2]];
      } else {
        // the side's world axis, in the box's own frame (it's turned by a multiple of 90°)
        const turn = (((Math.round(shape.yaw) % 360) + 360) % 360) / 90;
        const k = (f.axis === 'x') === (turn % 2 === 0) ? 0 : 2;
        if (n.size[k] <= PULL * 2) continue;
        n.size[k] = r(n.size[k] - PULL);
        // the middle moves PULL / 2 back from that side: in world terms, then the parent's
        const step = (f.dir === '+' ? -1 : 1) * (PULL / 2);
        const [wx, wz] = f.axis === 'x' ? [step, 0] : [0, step];
        const a = (shape.parentYaw * Math.PI) / 180;
        const [x, y, z] = n.pos ?? [0, 0, 0];
        n.pos = [
          r(x + wx * Math.cos(a) - wz * Math.sin(a)),
          y,
          r(z + wx * Math.sin(a) + wz * Math.cos(a)),
        ];
      }
      changed++;
    }
    if (changed) {
      writeFileSync(resolve(DIR, `${id}.json`), `${JSON.stringify(prefabs.get(id), null, 2)}\n`);
      console.log(
        `  ${id}: ${changed} face${changed === 1 ? '' : 's'} pulled back ${PULL * 1000} mm`,
      );
    }
  }
}
if (fix) applyFixes();
