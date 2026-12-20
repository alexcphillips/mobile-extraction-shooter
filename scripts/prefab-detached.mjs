// Detached parts in prefabs (the user's notes on Calder's box trailer, 2026-12-16: a bumper
// bar and fender slabs hung in the air, joined to nothing). map-floating checks that each
// placed prefab stands on something; this checks that a prefab's own parts hold together.
//
//   node scripts/prefab-detached.mjs [prefab ids…] [--all]
//
// Each part of a prefab (a shape, or a nested prefab as one piece; groups are opened) is
// compiled as the game draws it and taken as a turned box (a cylinder as its square box, a
// hull as the box round its points).
// Parts within TOUCH of each other are joined. A cluster of joined parts is held if it
// reaches the ground (its bottom within GROUND of y 0) or is the prefab's biggest cluster
// (a wall-mounted or hung prefab stands on nothing by design). Any other cluster is
// detached: something drawn hanging in the air. Lenient on purpose (a cylinder's corners
// count as touching), so a hit is a real gap. Prefabs kept on purpose, with the reason, go
// in mapkit/detached-keep.json. Exits 1 on a prefab not kept, unless --all lists every hit.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lib, loadPrefabs } from './mapkit/sim.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const TOUCH = 0.05;
const GROUND = 0.02;

/** A compiled shape as a turned box: center, three unit axes, half sizes. */
function obb(shape) {
  const s = lib.boundsShape(shape);
  const [cy, sy] = [Math.cos(s.yaw), Math.sin(s.yaw)];
  const [cp, sp] = [Math.cos(s.pitch), Math.sin(s.pitch)];
  const [cr, sr] = [Math.cos(s.roll), Math.sin(s.roll)];
  // Rotation 'YXZ' = Ry · Rx · Rz, columns are the local axes in world space.
  const m = [
    [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp],
    [cp * sr, cp * cr, -sp],
    [-sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp],
  ];
  const axes = [0, 1, 2].map((c) => [m[0][c], m[1][c], m[2][c]]);
  let h;
  if (s.kind === 'cylinder') {
    const r = Math.max(s.radius, s.radiusTop);
    h = [r, s.hy, r];
  } else {
    const b = s.bulge ? Math.max(0, ...s.bulge) : 0;
    const lean = s.lean ? Math.max(Math.abs(s.lean[0]), Math.abs(s.lean[1])) : 0;
    const top = s.top ? Math.max(0, s.top[0] - s.hx, s.top[1] - s.hz) : 0;
    h = [s.hx + b + lean + top, s.hy + b, s.hz + b + lean + top];
  }
  const low = s.y - axes.reduce((a, ax, i) => a + Math.abs(ax[1]) * h[i], 0);
  return { c: [s.x, s.y, s.z], axes, h, low };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** The widest gap between two turned boxes along a separating axis (≤ 0 when they meet). */
function gap(a, b) {
  const d = [b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]];
  const tests = [...a.axes, ...b.axes];
  for (const u of a.axes)
    for (const v of b.axes) {
      const w = cross(u, v);
      const n = Math.hypot(...w);
      if (n > 1e-6) tests.push(w.map((x) => x / n));
    }
  let most = -Infinity;
  for (const t of tests) {
    const ra = a.axes.reduce((s, ax, i) => s + Math.abs(dot(ax, t)) * a.h[i], 0);
    const rb = b.axes.reduce((s, ax, i) => s + Math.abs(dot(ax, t)) * b.h[i], 0);
    most = Math.max(most, Math.abs(dot(d, t)) - ra - rb);
  }
  return most;
}
const touches = (a, b) => gap(a, b) <= TOUCH;

const DRAWN = new Set(['box', 'cylinder', 'wedge', 'slab', 'hull']);

/** A group's frame and color slots only, not what it does (loot, a switch). */
const frameOf = (n) =>
  Object.fromEntries(
    Object.entries(n).filter(([k]) =>
      ['type', 'pos', 'yaw', 'pitch', 'roll', 'colors'].includes(k),
    ),
  );

/** Each part of a prefab, wrapped in the groups it sits in so it compiles in place. */
function parts(nodes, wrap = (n) => n, trail = []) {
  const out = [];
  nodes.forEach((n, i) => {
    const name = [...trail, n.id ?? n.name ?? (n.type === 'prefab' ? n.prefab : `${n.type} ${i}`)];
    if (n.type === 'group')
      out.push(...parts(n.nodes ?? [], (k) => wrap({ ...frameOf(n), nodes: [k] }), name));
    else if (DRAWN.has(n.type) || n.type === 'prefab')
      out.push({ node: wrap(n), name: name.join(' › ') });
  });
  return out;
}

/**
 * The prefab's detached clusters: [{ parts: [names], low, gap }], low the cluster's bottom
 * and gap how far it is from a held part; a part that won't compile on its own comes back
 * as { parts: [name], error }.
 */
export function detached(prefab, prefabs) {
  const units = [];
  const failed = [];
  for (const p of parts(prefab.nodes)) {
    let shapes;
    try {
      shapes = lib.compileNodes([p.node], prefabs, prefab.colors ?? {}).shapes;
    } catch (e) {
      failed.push({ parts: [p.name], error: String(e.message ?? e), low: NaN, gap: NaN });
      continue;
    }
    if (!shapes.length) continue;
    const boxes = shapes.map(obb);
    units.push({
      name: p.name,
      boxes,
      low: Math.min(...boxes.map((b) => b.low)),
      vol: boxes.reduce((s, b) => s + b.h[0] * b.h[1] * b.h[2], 0),
    });
  }
  const up = units.map((_, i) => i);
  const find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++) {
      if (find(i) === find(j)) continue;
      if (units[i].boxes.some((a) => units[j].boxes.some((b) => touches(a, b))))
        up[find(i)] = find(j);
    }
  const clusters = new Map();
  units.forEach((u, i) => {
    const k = find(i);
    const c = clusters.get(k) ?? { parts: [], low: Infinity, vol: 0 };
    c.parts.push(u.name);
    c.low = Math.min(c.low, u.low);
    c.vol += u.vol;
    clusters.set(k, c);
  });
  const all = [...clusters.values()];
  if (all.length < 2) return failed;
  const biggest = all.reduce((a, b) => (b.vol > a.vol ? b : a));
  const held = units.filter((_, i) => {
    const c = clusters.get(find(i));
    return c === biggest || c.low <= GROUND;
  });
  return all
    .filter((c) => c !== biggest && c.low > GROUND)
    .map((c) => {
      const mine = units.filter((u) => c.parts.includes(u.name));
      let near = Infinity;
      for (const u of mine)
        for (const h of held)
          for (const a of u.boxes) for (const b of h.boxes) near = Math.min(near, gap(a, b));
      return { ...c, gap: near };
    })
    .concat(failed);
}

if (import.meta.main ?? process.argv[1]?.endsWith('prefab-detached.mjs')) {
  const args = process.argv.slice(2);
  const prefabs = loadPrefabs();
  const keep = JSON.parse(readFileSync(resolve(ROOT, 'scripts/mapkit/detached-keep.json'), 'utf8'));
  const only = args.filter((a) => !a.startsWith('--'));
  const ids = only.length ? only : [...prefabs.keys()].sort();
  let bad = 0;
  let kept = 0;
  for (const id of ids) {
    const p = prefabs.get(id);
    if (!p) continue; // deleted
    const hits = detached(p, prefabs);
    if (!hits.length) continue;
    if (keep[id] && !args.includes('--all')) {
      kept++;
      continue;
    }
    bad++;
    console.log(`${id}: ${hits.length} detached`);
    for (const h of hits.slice(0, 4))
      if (h.error) console.log(`  can't compile ${h.parts[0]}: ${h.error}`);
      else
        console.log(
          `  ${h.low.toFixed(2)} m up, ${(h.gap * 100).toFixed(0)} cm off: ${h.parts.slice(0, 4).join(', ')}${h.parts.length > 4 ? ` +${h.parts.length - 4}` : ''}`,
        );
  }
  console.log(
    `prefab detached: ${bad} of ${ids.length} prefabs with detached parts${kept ? ` (${kept} kept)` : ''}`,
  );
  process.exitCode = bad ? 1 : 0;
}
