// Things put where they don't work (roadmap PN-24, the user's notes, 2026-12-10), for
// scripts/map-overlaps.mjs. Nothing here cuts into anything, so the other rows can't see it.
// Six kinds of row:
//   stair    a stair with no room to stand at its foot or its head, a slit between it and
//            the wall beside it, or a dead pocket behind a solid one's head
//   window   a thin panel of a prefab (a notice board, a mirror) hung over an opening, glazed or
//            not (a board half across a doorway), or a wall inside that ends on a window's glass
//   facing   a tall piece that says which way it faces (`front`) turned to a wall, its back to
//            the room (scripts/map-facings.mjs lists the doubtful ones too)
//   float    a part of a prefab that touches none of the rest of it
//   column   a post whose top holds nothing up, right beside the slab it should
//   doorway  a placed prefab standing in the way just inside or outside a door
import { readFileSync } from 'node:fs';
import { boundsIn, corners, index } from './joins.mjs';

const RAD = Math.PI / 180;
/** The body stood at a stair's ends: its radius, and how far out of the flight it stands. */
const BODY = 0.3;
const STAND = 0.15;
/** A slit beside a stair (m): less is hidden, more is a gap a body could be meant to fit. */
const SLIT = [0.03, 0.15];
/** How close a pocket's walls are behind a stair's head (m). */
const POCKET = 2.2;
/** A hung panel is no thicker than this, hangs no further off its wall, and no lower on it. */
const PANEL = 0.12;
const OFF = 0.3;
/** A wall lamp stands out on its bracket, and hangs in the air just the same over an opening. */
const LAMP = /lantern|sconce|wall-lamp/;
const BRACKET = 0.5;
const HUNG = 0.9;
/** How much of a window a panel may cover, each way (m). */
const LAP = 0.12;
/** A prefab's parts nearer than this are joined (m); only ones this big both ways count. */
const TOUCH = 0.1;
const BIG = 0.3;
/** The clear floor wanted in front of a doorway (m): from the wall's face, and how wide. */
const CLEAR = [0.75, 0.6];
const KEEP = JSON.parse(readFileSync(new URL('./placement-keep.json', import.meta.url), 'utf8'));
const KEEP_WINDOW = /blind|curtain|shutter|window|glass|van|truck/;
/** Pieces used from any side, or pushed to a wall nose first. */
const NO_BACK = /plant|tree|roll-cage|pallet|bunk|crane/;
/** A tall piece with its front nearer a wall than this can't be stood at. */
const STAND_AT = 0.65;

/**
 * @param {any} lib the shared package
 * @param {any} map the loaded map
 * @param {Map<string, any>} prefabs
 * @param {any[]} parts joins.mjs's partsOf
 */
export function placementRows(lib, map, prefabs, parts) {
  const world = new lib.CollisionWorld(lib.compileMap(map, prefabs).world);
  const near = index(parts);
  const rows = [];
  const r2 = (v) => Math.round(v * 100) / 100;
  const at = (x, y, z) => `${r2(x)}, ${r2(y)}, ${r2(z)}`;
  const stairs = [];
  const doors = [];
  const windows = [];
  const walls = [];
  const pieces = [];
  const walk = (nodes, o, path) =>
    nodes.forEach((n, i) => {
      const [c, s] = [Math.cos(o.yaw), Math.sin(o.yaw)];
      const [px, py, pz] = n.pos ?? [0, 0, 0];
      const g = {
        x: o.x + px * c + pz * s,
        y: o.y + py,
        z: o.z - px * s + pz * c,
        yaw: o.yaw + (n.yaw ?? 0) * RAD,
        path: [...path, i],
        n,
      };
      if (n.type === 'group') {
        if (!n.pitch && !n.roll) walk(n.nodes, g, g.path);
      } else if (n.type === 'stairs') stairs.push(g);
      else if (n.type === 'door') doors.push({ ...g, w: n.size[0] });
      else if (n.type === 'wall')
{
        walls.push(g);
        for (const q of n.openings ?? []) windows.push({ ...g, q });
      } else if (n.type === 'prefab' && !n.pitch && !n.roll) pieces.push(g);
    });
  walk(map.nodes, { x: 0, y: 0, z: 0, yaw: 0 }, []);

  const free = (x, y, z) => !world.overlaps(x, z, BODY, y + 0.45, y + 1.7);
  for (const g of stairs) {
    const [w, h, l] = g.n.size;
    // along the flight (rising +) and across it
    const pt = (along, across) => [
      g.x + Math.sin(g.yaw) * along + Math.cos(g.yaw) * across,
      g.z + Math.cos(g.yaw) * along - Math.sin(g.yaw) * across,
    ];
    const bad = (note, [x, z], y) => rows.push({ kind: 'stair', a: g.path, at: at(x, y, z), note });
    for (const [end, y, what] of [
      [-1, g.y, 'foot'],
      [1, g.y + h, 'head'],
    ]) {
      const spots = [-0.25, 0, 0.25].map((t) => pt(end * (l / 2 + STAND), t * w));
      // a door shut across it is a way on
      const doored = doors.some(
        (d) => Math.abs(d.y - y) < 0.5 && Math.hypot(d.x - spots[1][0], d.z - spots[1][1]) < 1.1,
      );
      if (!doored && !spots.some(([x, z]) => free(x, y, z)))
        bad(`no room at its ${what}`, spots[1], y);
    }
    if (g.n.thickness !== undefined) continue; // open under: you see through, no slit or pocket
    for (const side of [-1, 1]) {
      if (slitBeside(world, g, side))
        bad('a slit between it and the wall beside it', pt(0, side * (w / 2)), g.y);
    }
    // behind its head, at its foot's level: under a landing, shut in on all sides but one (walled off all round, it isn't seen)
    const [bx, bz] = pt(l / 2 + 0.5, 0);
    const [hx, hz] = pt(l / 2 + 0.02, 0);
    // (not the room past a wall right at its head)
    if (world.raycast(hx, eyeOf(g), hz, Math.sin(g.yaw), 0, Math.cos(g.yaw), 0.48) !== Infinity)
      continue;
    const eye = eyeOf(g);
    const roof = world.raycast(bx, eye, bz, 0, 1, 0, h + 0.5);
    if (roof === Infinity || !free(bx, g.y, bz)) continue;
    const ray = (a, c) =>
      world.raycast(
        bx,
        eye,
        bz,
        Math.sin(g.yaw) * a + Math.cos(g.yaw) * c,
        0,
        Math.cos(g.yaw) * a - Math.sin(g.yaw) * c,
        POCKET,
      ) !== Infinity;
    const shut = [ray(1, 0), ray(0, 1), ray(0, -1)].filter(Boolean).length;
    if (shut === 2 && ray(1, 0) && ray(-1, 0)) bad('a dead pocket behind its head', [bx, bz], g.y);
  }

  // Panels over glass.
  for (const { x, y, z, yaw, n, q, path } of windows) {
    const f = { ux: Math.cos(yaw), uz: -Math.sin(yaw), wx: Math.sin(yaw), wz: Math.cos(yaw) };
    Object.assign(f, { x: x + f.ux * q.along, z: z + f.uz * q.along });
    const half = n.size[2] / 2;
    const seen = new Set();
    for (const p of near([f.x - 2, f.z - 2, f.x + 2, f.z + 2])) {
      if (!p.isPrefab || p.s.kind !== 'box' || seen.has(p.n)) continue;
      if (KEEP_WINDOW.test(p.n.prefab)) continue;
      const [bx, bz, by] = boundsIn(p.pts, f);
      const [deep, least] = LAMP.test(p.n.prefab) ? [BRACKET, 0.15] : [PANEL, 0.25];
      if (bz[1] - bz[0] > deep || bx[1] - bx[0] < least || by[1] - by[0] < least) continue;
      const off = Math.max(bz[0], -bz[1]) - half;
      if (off < -0.05 || off > OFF || by[0] < y + (q.glass ? HUNG : 0.3)) continue;
      const lx = Math.min(q.width / 2, bx[1]) - Math.max(-q.width / 2, bx[0]);
      const ly = Math.min(y + q.top, by[1]) - Math.max(y + q.bottom, by[0]);
      if (lx < LAP || ly < LAP) continue;
      seen.add(p.n);
      rows.push({ kind: 'window', a: p.path, b: path, at: at(p.s.x, p.s.y, p.s.z) });
    }
  }

  // Walls that end on a window: the room behind is split by what should be one pane.
  for (const { x, y, z, yaw, q, path, n } of windows) {
    if (!q.glass) continue;
    const [ux, uz] = [Math.cos(yaw), -Math.sin(yaw)];
    const [cx, cz] = [x + ux * q.along, z + uz * q.along];
    for (const w of walls) {
      if (w.n === n || Math.abs(Math.cos(w.yaw - yaw)) > 0.05) continue;
      if (Math.min(y + q.top, w.y + w.n.size[1]) - Math.max(y + q.bottom, w.y) < 0.3) continue;
      const [vx, vz] = [Math.cos(w.yaw), -Math.sin(w.yaw)];
      for (const s of [-1, 1]) {
        const [ex, ez] = [w.x + (vx * s * w.n.size[0]) / 2 - cx, w.z + (vz * s * w.n.size[0]) / 2 - cz];
        const t = ex * ux + ez * uz;
        if (Math.abs(ex * uz - ez * ux) > 0.35 || Math.abs(t) > q.width / 2 - LAP) continue;
        rows.push({ kind: 'window', a: path, b: w.path, at: at(cx + ux * t, y + q.bottom, cz + uz * t), note: 'a wall ends on its glass' });
      }
    }
  }

  // Tall pieces turned to the wall.
  const shape = new Map();
  for (const g of pieces) {
    const def = prefabs.get(g.n.prefab);
    if (def?.front === undefined || NO_BACK.test(g.n.prefab)) continue;
    if (!shape.has(g.n.prefab)) shape.set(g.n.prefab, reach(lib, g.n.prefab, prefabs));
    const r = shape.get(g.n.prefab);
    if (!r) continue;
    const a = g.yaw + def.front * RAD;
    const clear = (s, d) => world.raycast(g.x + Math.sin(a) * s * d, g.y + 1.2, g.z + Math.cos(a) * s * d, Math.sin(a) * s, 0, Math.cos(a) * s, 1);
    if (clear(1, r.front + 0.02) < STAND_AT && clear(-1, r.back + 0.02) > 0.9)
      rows.push({ kind: 'facing', a: g.path, at: at(g.x, g.y, g.z), note: 'faces the wall' });
  }

  // Posts under nothing.
  for (const p of parts) {
    if (p.isPrefab || !p.solid || p.s.kind !== 'box' || p.s.pitch || p.s.roll) continue;
    const { hx, hz, y0, y1 } = p.f;
    if (Math.max(hx, hz) > 0.3 || y1 - y0 < 1.8) continue;
    let held = false;
    let beside = false;
    for (const t of near([p.b[0] - 0.8, p.b[1] - 0.8, p.b[2] + 0.8, p.b[3] + 0.8])) {
      if (t === p || t.isPrefab) continue;
      const [bx, bz, by] = boundsIn(t.pts, p.f);
      if (by[0] > y1 + 0.06 || by[1] < y1 + 0.01) continue; // not at its top
      if (bx[0] < hx && bx[1] > -hx && bz[0] < hz && bz[1] > -hz) held = true;
      else if (Math.abs(by[0] - y1) < 0.06 && by[1] - by[0] <= 0.6 && t.s.hx > 0.5 && t.s.hz > 0.5)
        beside = true;
    }
    if (beside && !held)
      rows.push({ kind: 'column', a: p.path, at: at(p.s.x, y1, p.s.z), note: 'holds nothing up' });
  }

  // Furniture in a doorway: solid over a step high, on the floor in front of a door.
  const solids = parts.filter((p) => p.isPrefab && p.solid);
  const nearSolid = index(solids);
  for (const g of doors) {
    const f = {
      x: g.x,
      z: g.z,
      ux: Math.cos(g.yaw),
      uz: -Math.sin(g.yaw),
      wx: Math.sin(g.yaw),
      wz: Math.cos(g.yaw),
    };
    for (const side of [-1, 1]) {
      const hit = new Map(); // node → [x0, x1] across the doorway
      for (const p of nearSolid([g.x - 1.5, g.z - 1.5, g.x + 1.5, g.z + 1.5])) {
        const [bx, bz, by] = boundsIn(p.pts, f);
        if (by[1] < g.y + 0.35 || by[0] > g.y + 1.6) continue;
        const [z0, z1] = side > 0 ? bz : [-bz[1], -bz[0]];
        if (z1 < 0.1 || z0 > 0.1 + CLEAR[0]) continue;
        const old = hit.get(p.n.node);
        hit.set(p.n.node, {
          p,
          x0: Math.min(bx[0], old?.x0 ?? Infinity),
          x1: Math.max(bx[1], old?.x1 ?? -Infinity),
        });
      }
      for (const { p, x0, x1 } of hit.values()) {
        // what's left of the doorway to either side of it
        const left = Math.max(0, x0 + g.w / 2);
        const right = Math.max(0, g.w / 2 - x1);
        if (Math.max(left, right) >= CLEAR[1]) continue;
        rows.push({ kind: 'doorway', a: p.path, b: g.path, at: at(p.s.x, g.y, p.s.z) });
      }
    }
  }

  // Parts of prefabs joined to nothing, once a prefab.
  const first = new Map();
  for (const p of parts) if (p.isPrefab && !first.has(p.n.prefab)) first.set(p.n.prefab, p);
  for (const [id, p] of first) {
    for (const { pos, size } of loose(lib, id, prefabs)) {
      rows.push({
        kind: 'float',
        a: p.path,
        at: at(p.s.x, p.s.y, p.s.z),
        prefab: id,
        label: `prefab ${id}`,
        note: `a part at (${pos.map(r2).join(', ')}), ${size.map(r2).join(' × ')}, joined to nothing`,
      });
    }
  }
  // Kept as they are, with the reason (placement-keep.json: { map: { "kind id": reason } }).
  const keep = KEEP[map.id] ?? {};
  const idAt = (path) => path.reduce((o, i) => (o.nodes ?? o)[i], map.nodes)?.id;
  return rows.filter(
    (r) => !(r.kind === 'float' ? KEEP.prefabs?.[r.prefab] : keep[`${r.kind} ${idAt(r.a)}`]),
  );
}

const eyeOf = (g) => g.y + 1;

/** How far a prefab's solids reach out in front of its origin and behind, at 1.2 m up; null for a low one. */
function reach(lib, id, prefabs) {
  const { front } = prefabs.get(id);
  const { boxes } = lib.compileNodes([{ type: 'prefab', prefab: id, pos: [0, 0, 0] }], prefabs, {});
  const [dx, dz] = [Math.sin(front * RAD), Math.cos(front * RAD)];
  const ends = boxes
    .filter((b) => Math.abs(1.2 - b.y) < b.hy)
    .flatMap((b) => {
      const mid = b.x * dx + b.z * dz;
      const [c, s] = [Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)];
      const half = Math.abs(c * dx - s * dz) * b.hx + Math.abs(s * dx + c * dz) * b.hz;
      return [mid - half, mid + half];
    });
  return ends.length ? { front: Math.max(...ends), back: -Math.min(...ends) } : null;
}

/** How far off a wall is all along one side of a stair (m), if that's a slit; else 0. */
function slitBeside(world, g, side) {
  const [w, h, l] = g.n.size;
  const [s, c] = [Math.sin(g.yaw), Math.cos(g.yaw)];
  const across = side * (w / 2 + 0.005);
  const hits = [];
  for (let k = 0; k < 8; k++) {
    const along = -l / 2 + ((k + 0.5) / 8) * l;
    const [x, z] = [g.x + s * along + c * across, g.z + c * along - s * across];
    const d = world.raycast(x, g.y + h * 0.95, z, side * c, 0, -side * s, 1);
    if (d > SLIT[0] && d < SLIT[1]) hits.push(d);
  }
  return hits.length >= 5 ? Math.min(...hits) + 0.005 : 0;
}

/**
 * For map generators (mapkit/generated.mjs): widens each solid stair to the wall it stands
 * a slit off, in place. Returns how many slits it closed.
 */
export function closeSlits(lib, raw, prefabs) {
  const map = lib
    .loadById(lib.MAP_FORMAT, { [`content/maps/${raw.id}.json`]: structuredClone(raw) })
    .get(raw.id);
  const world = new lib.CollisionWorld(lib.compileMap(map, prefabs).world);
  let closed = 0;
  const walk = (nodes, o) => {
    for (const n of nodes) {
      const [c, s] = [Math.cos(o.yaw), Math.sin(o.yaw)];
      const [px, py, pz] = n.pos ?? [0, 0, 0];
      const yaw = o.yaw + (n.yaw ?? 0) * RAD;
      const g = { x: o.x + px * c + pz * s, y: o.y + py, z: o.z - px * s + pz * c, yaw, n };
      if (n.type === 'group' && !n.pitch && !n.roll) walk(n.nodes, g);
      if (n.type !== 'stairs' || n.thickness !== undefined) continue;
      const gaps = [-1, 1].map((side) => slitBeside(world, g, side));
      const r3 = (v) => Math.round(v * 1000) / 1000;
      for (const [k, gap] of gaps.entries()) {
        if (!gap || KEEP[raw.id]?.[`stair ${n.id}`]) continue;
        closed++;
        const off = ((k ? 1 : -1) * gap) / 2;
        const a = (n.yaw ?? 0) * RAD;
        n.size = [r3(n.size[0] + gap), n.size[1], n.size[2]];
        n.pos = [r3(n.pos[0] + Math.cos(a) * off), n.pos[1], r3(n.pos[2] - Math.sin(a) * off)];
      }
    }
  };
  walk(raw.nodes, { x: 0, y: 0, z: 0, yaw: 0 });
  return closed;
}

/** A prefab's drawn parts touching none of the rest, off its floor. */
export function loose(lib, id, prefabs) {
  let made;
  try {
    made = lib.compileNodes([{ type: 'prefab', prefab: id, pos: [0, 0, 0] }], prefabs, {});
  } catch {
    return [];
  }
  // Anything but plain boxes and cylinders (domes, wedges) could be what a part hangs on.
  const all = made.shapes.filter((s) => s.kind === 'box' || s.kind === 'cylinder');
  if (all.length !== made.shapes.length || all.length < 3) return [];
  const obb = all.map((s) => ({ s, pts: corners(s) }));
  const root = all.map((_, i) => i);
  const find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let i = 0; i < obb.length; i++)
    for (let j = i + 1; j < obb.length; j++) if (meet(obb[i], obb[j])) root[find(i)] = find(j);
  const sets = new Map();
  all.forEach((_, i) => sets.set(find(i), [...(sets.get(find(i)) ?? []), i]));
  if (sets.size < 2) return [];
  const rear = Math.min(...obb.flatMap((o) => o.pts.map((q) => q[2])));
  const main = Math.max(...[...sets.values()].map((v) => v.length));
  const out = [];
  for (const set of sets.values()) {
    // hung on the wall the prefab stands at (a mirror over a basin)
    const back = Math.min(...set.flatMap((i) => obb[i].pts.map((q) => q[2])));
    if (back < rear + 0.05) continue;
    const low = Math.min(...set.flatMap((i) => obb[i].pts.map((q) => q[1])));
    if (set.length === main || low < 0.06) continue;
    const sizeOf = (s) =>
      s.kind === 'box' ? [s.hx * 2, s.hy * 2, s.hz * 2] : [s.radius * 2, s.hy * 2, s.radius * 2];
    const s = all[set.find((i) => sizeOf(all[i]).sort((a, b) => b - a)[1] >= BIG) ?? -1];
    if (!s) continue;
    const size = sizeOf(s);
    out.push({ pos: [s.x, s.y, s.z], size });
  }
  return out;
}

/** Whether two shapes touch, as boxes turned any way (separating axes, faces' only). */
function meet(a, b) {
  for (const { pts } of [a, b]) {
    // corners() order: x, then y, then z, each low then high
    for (const k of [4, 2, 1]) {
      const e = [0, 1, 2].map((i) => pts[k][i] - pts[0][i]);
      const len = Math.hypot(...e);
      if (len < 1e-6) continue;
      const on = (q) => (q[0] * e[0] + q[1] * e[1] + q[2] * e[2]) / len;
      const [pa, pb] = [a.pts.map(on), b.pts.map(on)];
      if (Math.min(...pa) > Math.max(...pb) + TOUCH || Math.min(...pb) > Math.max(...pa) + TOUCH)
        return false;
    }
  }
  return true;
}
