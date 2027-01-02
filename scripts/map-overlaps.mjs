#!/usr/bin/env node
// Overlap check (2026-11-14): what the map editor outlines in red, from the command
// line, so a generated or hand-built map can be checked without opening the editor. Run it
// after making or changing any map; the generators run it themselves (mapkit/generated.mjs).
//
//   node scripts/map-overlaps.mjs <map>… | --all   [--limit <n>]
//
// Kinds (one row per problem, up to --limit per kind, default 20):
//   overlap   two placed things whose solids cut into each other: the editor's findOverlaps
//             (packages/client/src/editor/overlap.ts), the same rules, joints and tolerances.
//             A slim part wholly inside something thick both ways is a post through it, not
//             a joint; trees and rocks get no joint pass at all (the user's report,
//             2026-12-03: pine trunks, 0.4 m, stood through a truck and a barrier unflagged)
//   canopy    a tree's drawn crown cutting into something solid, which no solid test sees
//   building  two buildings' footprints overlap (the editor refuses these)
//   buried    the ground comes up through a building's floor
//   floor     something's bottom sits inside a floor slab (no thicker than 0.6 m, and wider
//             than it's thick both ways, so a wall's strip over a window isn't one) that it
//             stands over: a prop or wall sunk into the floor. The editor's joint rule lets
//             small ones pass as overlaps, so it's checked here on its own. A placed prefab
//             counts with its bottom level with the slab's too, or under it, as furniture
//             set at the ground in a raised floor is (walls, posts and steps go down through
//             a floor, so they don't); and so does one standing in a floor that's drawn and
//             doesn't collide (the user's report, 2026-12-09: a guardhouse's drawn floor
//             stood 0.3 m over the ground everything in it, players too, stood on)
//   ground    the ground up through a floor slab, where nothing stands at its height and no
//             roof is over it (an underground room); or a placed prefab sunk below the lowest
//             ground under it (nature and rail prefabs left out). Holes in the terrain don't
//             count, nor slabs buried deeper than 1.5 m.
//   inside    a building's wall or solid standing inside another building: each building (the
//             innermost group holding 3+ walls) gets a footprint from its walls, filled from
//             outside on a 0.5 m grid (openings closed, so doorways don't leak), less a cell
//             all round, and with all it roofs over (slabs from 2 m up), so an open bay on
//             columns counts (the user's report, 2026-12-02: a shed set into another's open
//             bay passed). Another building's wall that crosses its outline (part inside, part
//             wholly outside it) at heights its walls also stand at is flagged. A room or
//             loft built whole inside a shell, or a floor over another, isn't.
//             The pairwise test above lets thin parts cut each other as joints (a wall is
//             thinner than JOINT), so a building set into its neighbor slipped by (the user's
//             report, 2026-12-02).
//   clash     two buildings' solids cutting into each other: through a thin part (a wall or a
//             slab: out of both its faces) or more than SINK into a thick one. A part that
//             ends inside another's wall is a butt joint (a skybridge, a mezzanine's edge)
//             and passes. The overlap row above lets thin parts cut each other as joints (a
//             wall, 0.2 m, is under JOINT), which is right for the corners inside one
//             building and never between two, nor a fence panel through a building's wall
//             (the user's report: a fence in the Radio Hut; huts and sheds
//             set a meter into each other passed both that and `inside`).
//   bare      a building with no floor under part of it: footprint cells (as `inside` finds
//             them) with no flat surface (a floor slab, deck, paving, a raised base; drawn or
//             solid) at the height its walls stand on. A flight of stairs coming up to that
//             height covers its own footprint: a stairwell down through the floor isn't bare, nor a pit with
//             its own floor where the terrain is cut away. Over a square meter is flagged: the
//             grass showing through (the user's report, 2026-12-02).
//   flicker   surfaces drawn level, which flicker through each other on screen: overlapping
//             roads at the same height, flat drawn-only boxes (paving, painted lines) level
//             with each other, with a road, or with the ground under them; and any other
//             box (solid or not) whose top is level with the ground inside it, where the
//             terrain's triangles lie in its face (the user's report, 2026-12-04: the
//             shore's faces against the flat triangle of each land-corner cell)
//   crack, decor, inwall   walls or floor pieces that nearly meet, wall decor cut by a floor
//             or ceiling, and furniture reaching into a wall (mapkit/joins.mjs; the user's
//             notes, 2026-12-10); a crack counts between drawn floors (paving) too
//   stair, window, facing, float, column, doorway   things put where they don't work: a stair
//             with no room at its end or a slit or pocket beside it, wall decor over a window or
//             a doorway, a wall that ends on a window, a tall piece turned to the wall, a
//             prefab's part joined to nothing, a post beside the deck it should hold up,
//             furniture in a doorway (mapkit/placement.mjs; the user's notes, 2026-12-10)
// Exits 1 if any map has a problem. Detail: docs/tech/editors.md → Overlap check.
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';
import { joinRows, partsOf } from './mapkit/joins.mjs';
import { placementRows } from './mapkit/placement.mjs';

const ROOT = resolve(import.meta.dirname, '..');
/** Deeper than this into a floor or the ground counts (as the editor's 5 cm). */
const SINK = 0.05;
/** A solid no thicker than this is a floor slab (overlap.ts's SLAB). */
const SLAB = 0.6;
/** A slab this far under the ground is buried on purpose (a tunnel's roof), not shown through. */
const BURIED = 1.5;

const lib = await importTs([SHARED, 'packages/client/src/editor/overlap.ts']);

let prefabs;
function loadPrefabs() {
  if (!prefabs) {
    const files = {};
    for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
      if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
    prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
  }
  return prefabs;
}

/** A node's name for messages, as the editor gives it, with the groups it's in. */
function labelOf(map, path) {
  const names = [];
  let nodes = map.nodes;
  let n;
  for (const i of path) {
    n = nodes[i];
    if (!n) break;
    if (n.type === 'group') {
      if (n.name) names.push(n.name);
      nodes = n.nodes;
    }
  }
  let own = '';
  if (n?.type === 'prefab') own = n.id ? `${n.id} (${n.prefab})` : n.prefab;
  else if (n && n.type !== 'group') own = n.id ?? '';
  if (!own) own = `${n?.type ?? 'node'} #${path.join('.')}`;
  return [...names.slice(-2), own].join(' › ');
}

const r1 = (v) => Math.round(v * 10) / 10;
const at = (s) => `${r1(s.x)}, ${r1(s.y0)}, ${r1(s.z)}`;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y0: Math.max(a.y0, b.y0) });

/**
 * Whether `s` has its bottom inside the floor slab `f`, standing up out of it. A slab is no
 * taller than SLAB and wider than it is tall both ways: a wall's strip over a window or door
 * (a lintel) can be as short, but it's thinner than it's tall, and a roof bearing on it isn't
 * sunk into a floor (the user's report, 2026-12-04).
 */
function sunkInFloor(s, f) {
  const h = f.y1 - f.y0;
  if (h > SLAB || s === f || 2 * Math.min(f.hx, f.hz) <= h) return false;
  if (s.y0 <= f.y0 + 0.01 || s.y0 >= f.y1 - SINK || s.y1 <= f.y1 + 0.01) return false;
  return lib.solidsOverlap(s, f, SINK, 0);
}

/** Prefabs that go down through a floor, or lie in one, by what they are. */
const THROUGH = ['nature', 'rail', 'structure', 'stairs', 'fence'];

/** A placed prefab's lowest solid, if `f` (a floor: x, z, yaw, hx, hz, y0, y1) is round its foot and it stands up out of it. */
function footIn(solids, f) {
  const h = f.y1 - f.y0;
  if (h > SLAB || 2 * Math.min(f.hx, f.hz) <= h) return null;
  const low = Math.min(...solids.map((s) => s.y0));
  if (low < f.y0 - SLAB || low >= f.y1 - SINK) return null;
  return (
    solids.find(
      (s) => s.y0 < low + 0.01 && s.y1 > f.y1 + 0.01 && lib.solidsOverlap(s, f, SINK, 0),
    ) ?? null
  );
}

/** The map's own boxes drawn as floors that don't collide (a meter or more both ways, upright). */
function drawnFloors(map) {
  const out = [];
  const walk = (nodes, o, path) =>
    nodes.forEach((n, i) => {
      if (n.pitch || n.roll) return;
      const c = Math.cos(o.yaw);
      const s = Math.sin(o.yaw);
      const [px, py, pz] = n.pos ?? [0, 0, 0];
      const g = {
        x: o.x + px * c + pz * s,
        y: o.y + py,
        z: o.z - px * s + pz * c,
        yaw: o.yaw + ((n.yaw ?? 0) * Math.PI) / 180,
      };
      if (n.type === 'group') return walk(n.nodes, g, [...path, i]);
      if (n.type !== 'box' || n.collide !== false || n.invisible) return;
      const [w, h, d] = n.size;
      if (Math.min(w, d) < 1) return;
      out.push({ ...g, hx: w / 2, hz: d / 2, y0: g.y, y1: g.y + h, path: [...path, i] });
    });
  walk(map.nodes, { x: 0, y: 0, z: 0, yaw: 0 }, []);
  return out;
}

/**
 * Every problem in a map file's JSON (as on disk), as rows { kind, a, b?, at }.
 * @param {object} raw
 * @param {string} id
 */
export function checkMap(raw, id) {
  const prefabs = loadPrefabs();
  const map = lib.loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: raw }).get(id);
  const rows = [];
  const placed = lib.placedNodes(map, prefabs);
  const byPath = new Map(placed.map((p) => [p.path.join('.'), p]));
  const o = lib.findOverlaps(map, prefabs);
  const where = (pa, pb, test) => {
    const a = byPath.get(pa.join('.'));
    const b = byPath.get(pb.join('.'));
    for (const s of a?.solids ?? [])
      for (const t of b?.solids ?? []) if (test(s, t)) return at(mid(s, t));
    return a
      ? at({ x: (a.minX + a.maxX) / 2, z: (a.minZ + a.maxZ) / 2, y0: a.solids[0]?.y0 ?? 0 })
      : '';
  };
  const overlap = (s, t) =>
    !lib.sameSlab(s, t) && !lib.sameRun(s, t) && lib.solidsOverlap(s, t, SINK, 0.45);
  for (const [a, b] of o.buildings)
    rows.push({ kind: 'building', a, b, at: where(a, b, () => true) });
  // a rock face is laid into its bank, over the shore's own faces and the next rock along: its solid
  // is there to keep people out of the rock, and what it's sunk in is rock too
  const nodeOf = (path) => path.reduce((n, k) => (Array.isArray(n) ? n[k] : n.nodes[k]), raw.nodes);
  const bank = (path) => {
    const n = nodeOf(path);
    return n?.prefab?.startsWith('rock-face-') ? 'rock' : /^shore-\d+$/.test(n?.id ?? '') ? 'shore' : null;
  };
  const laidIn = (a, b) => [bank(a), bank(b)].includes('rock') && bank(a) && bank(b);
  for (const [a, b] of o.props)
    if (!laidIn(a, b)) rows.push({ kind: 'overlap', a, b, at: where(a, b, overlap) });
  for (const p of o.buried) rows.push({ kind: 'buried', a: p, at: where(p, p, () => true) });

  // Sunk into a floor: pairs the editor didn't already flag.
  const flagged = new Set(o.props.map(([a, b]) => `${a.join('.')}|${b.join('.')}`));
  for (let i = 0; i < placed.length; i++) {
    for (let j = 0; j < placed.length; j++) {
      if (i === j) continue;
      const a = placed[i];
      const b = placed[j];
      if (a.maxX < b.minX || b.maxX < a.minX || a.maxZ < b.minZ || b.maxZ < a.minZ) continue;
      const key =
        i < j
          ? `${a.path.join('.')}|${b.path.join('.')}`
          : `${b.path.join('.')}|${a.path.join('.')}`;
      if (flagged.has(key)) continue;
      for (const s of a.solids) {
        const f = b.solids.find((t) => sunkInFloor(s, t));
        if (!f) continue;
        rows.push({ kind: 'floor', a: a.path, b: b.path, at: at(mid(s, f)), depth: f.y1 - s.y0 });
        flagged.add(key);
        break;
      }
    }
  }

  // A placed prefab with its foot in a floor, level with it or under it: the map's solid
  // slabs (not the parts of another prefab), and its drawn ones.
  const floors = drawnFloors(map);
  for (const p of placed) {
    if (nodeAt(map, p.path)?.type !== 'box') continue;
    for (const s of p.solids) floors.push({ ...s, path: p.path });
  }
  for (const p of placed) {
    const n = nodeAt(map, p.path);
    if (n?.type !== 'prefab' || !p.solids.length) continue;
    const pf = prefabs.get(n.prefab);
    if (pf?.tags?.some((t) => THROUGH.includes(t))) continue;
    for (const f of floors) {
      const r = Math.hypot(f.hx, f.hz);
      if (p.maxX < f.x - r || p.minX > f.x + r || p.maxZ < f.z - r || p.minZ > f.z + r) continue;
      const key = [p.path.join('.'), f.path.join('.')];
      if (flagged.has(key.join('|')) || flagged.has(key.reverse().join('|'))) continue;
      const s = footIn(p.solids, f);
      if (!s) continue;
      rows.push({ kind: 'floor', a: p.path, b: f.path, at: at(mid(s, f)), depth: f.y1 - s.y0 });
      flagged.add(key.join('|'));
    }
  }

  // The ground, as the game grades it. Up through a floor: over a floor slab's top where no
  // solid stands at the ground's height (the editor's 'buried' covers only building nodes;
  // a foundation under a floor slab is covered by the slab). Sunk in the ground: a placed
  // prefab's bottom under the lowest ground below it, nature and rail left out (trees, rocks
  // and track are set in on purpose). Posts, walls and foundations set into a slope pass.
  const terrain = new lib.HeightGrid(lib.compileMap(map, prefabs).world.terrain);
  const ground = (x, z) => (terrain.holeAt(x, z) ? -Infinity : terrain.heightAt(x, z));
  const all = placed.flatMap((p) => p.solids);
  const covered = (x, z, h) =>
    all.some((s) => s.y0 <= h + SINK && s.y1 >= h - SINK && inside(s, x, z));
  // Something over (x, z) between `from` and the ground: a roof underground, a tunnel's.
  const roofed = (x, z, from, h) =>
    all.some((s) => s.y0 > from + SINK && s.y0 < h && inside(s, x, z));
  for (const p of placed) {
    if (p.buildings.length) continue;
    let worst = null;
    for (const s of p.solids) {
      if (s.y1 - s.y0 > SLAB) continue;
      for (const [x, z] of samples(s)) {
        const h = ground(x, z);
        const depth = h - s.y1;
        if (depth <= SINK || depth > BURIED || (worst && depth <= worst.depth)) continue;
        if (!covered(x, z, h) && !roofed(x, z, s.y1, h))
          worst = { depth, at: at({ x, z, y0: s.y1 }) };
      }
    }
    if (worst) {
      rows.push({ kind: 'ground', a: p.path, ...worst, note: 'up through the floor' });
      continue;
    }
    const n = nodeAt(map, p.path);
    if (n?.type !== 'prefab') continue;
    const tags = prefabs.get(n.prefab)?.tags ?? [];
    if (tags.includes('nature') || tags.includes('rail')) continue;
    const bottom = Math.min(...p.solids.map((s) => s.y0));
    const base = p.solids.filter((s) => s.y0 < bottom + 0.01);
    const points = base.flatMap(samples).filter(([x, z]) => !terrain.holeAt(x, z));
    if (!points.length) continue;
    const low = Math.min(...points.map(([x, z]) => terrain.heightAt(x, z)));
    if (bottom < low - SINK && !points.some(([x, z]) => roofed(x, z, bottom, low)))
      rows.push({
        kind: 'ground',
        a: p.path,
        at: at(base[0]),
        depth: low - bottom,
        note: 'sunk in the ground',
      });
  }
  rows.push(...flicker(map, prefabs, ground));
  rows.push(...insideBuildings(map, placed));
  rows.push(...canopies(map, prefabs, placed));
  const parts = partsOf(lib, map, prefabs);
  rows.push(...joinRows(lib, map, prefabs, parts));
  rows.push(...placementRows(lib, map, prefabs, parts));
  return { map, rows };
}

/**
 * Trees' drawn crowns cutting into something solid (the user's report, 2026-12-03: trees left
 * standing in a yard dressed round them). Crowns don't collide, so the overlap rows can't see
 * them. Each drawn cylinder of a `nature` prefab, from 0.5 m up, against every other thing's
 * solids, as a circle against a rectangle, more than 10 cm in, over 5 cm of height.
 * Rows { kind: 'canopy', a, b, at, depth }.
 */
function canopies(map, prefabs, placed) {
  const crowns = [];
  const walk = (nodes, f, path) =>
    nodes.forEach((n, i) => {
      const p = [...path, i];
      if (n.pitch || n.roll) return;
      const [px, py, pz] = n.pos ?? [0, 0, 0];
      const c = Math.cos(f.yaw);
      const s = Math.sin(f.yaw);
      const g = {
        x: f.x + px * c + pz * s,
        y: f.y + py,
        z: f.z - px * s + pz * c,
        yaw: f.yaw + ((n.yaw ?? 0) * Math.PI) / 180,
      };
      if (n.type === 'group') return walk(n.nodes, g, p);
      if (n.type !== 'prefab') return;
      const pf = prefabs.get(n.prefab);
      if (!pf?.tags?.includes('nature')) return;
      const gc = Math.cos(g.yaw);
      const gs = Math.sin(g.yaw);
      for (const part of pf.nodes) {
        if (part.type !== 'cylinder' || part.collide !== false || part.pitch || part.roll) continue;
        const [lx, ly, lz] = part.pos;
        if (ly < 0.5) continue;
        crowns.push({
          path: p,
          x: g.x + lx * gc + lz * gs,
          z: g.z - lx * gs + lz * gc,
          r: part.radius,
          y0: g.y + ly,
          y1: g.y + ly + part.height,
        });
      }
    });
  walk(map.nodes, { x: 0, y: 0, z: 0, yaw: 0 }, []);
  const rows = [];
  const seen = new Set();
  for (const p of placed) {
    const n = nodeAt(map, p.path);
    if (n?.type === 'prefab' && prefabs.get(n.prefab)?.tags?.includes('nature')) continue;
    for (const k of crowns) {
      if (p.maxX < k.x - k.r || p.minX > k.x + k.r || p.maxZ < k.z - k.r || p.minZ > k.z + k.r)
        continue;
      const key = `${k.path.join('.')}|${p.path.join('.')}`;
      if (seen.has(key)) continue;
      for (const s of p.solids) {
        if (Math.min(s.y1, k.y1) - Math.max(s.y0, k.y0) <= SINK) continue;
        // the circle's reach into the rectangle, in the rectangle's own axes
        const dx = k.x - s.x;
        const dz = k.z - s.z;
        const c = Math.cos(s.yaw);
        const n2 = Math.sin(s.yaw);
        const lx = dx * c - dz * n2;
        const lz = dx * n2 + dz * c;
        const depth =
          k.r - Math.hypot(Math.max(Math.abs(lx) - s.hx, 0), Math.max(Math.abs(lz) - s.hz, 0));
        if (depth <= 0.1) continue;
        seen.add(key);
        rows.push({
          kind: 'canopy',
          a: k.path,
          b: p.path,
          at: at({ x: k.x, y0: Math.max(s.y0, k.y0), z: k.z }),
          depth,
        });
        break;
      }
    }
  }
  return rows;
}

/**
 * Surfaces drawn level with each other, which flicker through one another on screen (the
 * user's report, 2026-11-29): overlapping roads drawn at the same height, flat drawn-only
 * boxes (paving, painted lines) level with each other, with a road, or under the ground.
 * Rows { kind: 'flicker', label, at }.
 */
function flicker(map, prefabs, ground) {
  const out = [];
  const LEVEL = 0.006;
  // Roads: any two that overlap, compared where they do.
  const roads = lib.compileMap(map, prefabs).roads ?? [];
  const mids = roads.map((r) => {
    const pts = [];
    for (let k = 0; k + 5 < r.strip.length; k += 6)
      pts.push([
        (r.strip[k] + r.strip[k + 3]) / 2,
        (r.strip[k + 1] + r.strip[k + 4]) / 2,
        (r.strip[k + 2] + r.strip[k + 5]) / 2,
      ]);
    return pts;
  });
  // A road's drawn height at (x, z), from the strip's quads, or null off the road.
  const surface = (r, x, z) => {
    const st = r.strip;
    const pt = (k) => [st[k], st[k + 1], st[k + 2]];
    const tri = (a, b, c) => {
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-9) return null;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
      const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) return null;
      return u * a[1] + v * b[1] + (1 - u - v) * c[1];
    };
    for (let k = 0; k + 11 < st.length; k += 6) {
      const [l0, r0, l1, r1] = [pt(k), pt(k + 3), pt(k + 6), pt(k + 9)];
      const y = tri(l0, r0, l1) ?? tri(r0, r1, l1);
      if (y !== null) return y;
    }
    return null;
  };
  for (let i = 0; i < roads.length; i++)
    for (let j = i + 1; j < roads.length; j++) {
      let hit = null;
      // two ends cut to one seam meet level along it on purpose: they touch there, never overlap
      const ends = (r) => [mids[r][0], mids[r].at(-1)];
      const seam = ([x, , z]) => ends(i).some((e) => Math.hypot(e[0] - x, e[2] - z) < 0.05);
      for (const m of mids[j]) {
        const [x, , z] = m;
        if (ends(j).includes(m) && seam(m)) continue;
        const a = surface(roads[i], x, z);
        if (a === null) continue;
        const b = surface(roads[j], x, z);
        if (b !== null && Math.abs(a - b) < LEVEL) {
          hit = [x, a, z];
          break;
        }
      }
      if (hit)
        out.push({
          kind: 'flicker',
          label: `road ${roads[i].id}  ×  road ${roads[j].id}  drawn level`,
          at: at({ x: hit[0], z: hit[2], y0: hit[1] }),
        });
    }
  // Flat drawn-only boxes in the map's own nodes (groups turned by their yaw), and every
  // drawn box that isn't tilted, solid or not, for its top against the ground.
  const flats = [];
  const tops = [];
  const walk = (nodes, ox, oz, oy, yaw, names) => {
    for (const n of nodes) {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const [px, py, pz] = n.pos ?? [0, 0, 0];
      const x = ox + px * c + pz * s;
      const z = oz - px * s + pz * c;
      const turn = yaw + ((n.yaw ?? 0) * Math.PI) / 180;
      if (n.type === 'group') {
        if (n.pitch || n.roll) continue;
        walk(n.nodes, x, z, oy + py, turn, [...names, n.name ?? 'group']);
      } else if (n.type === 'box' && !n.pitch && !n.roll && !n.invisible) {
        const b = {
          x,
          z,
          yaw: turn,
          hx: n.size[0] / 2,
          hz: n.size[2] / 2,
          bottom: oy + py,
          top: oy + py + n.size[1],
          name: [...names.slice(-1), n.id ?? 'box'].join(' › '),
        };
        if (n.collide === false && n.size[1] <= 0.1) flats.push(b);
        else tops.push(b);
      }
    }
  };
  walk(map.nodes, 0, 0, 0, 0, []);
  // Any other box's top level with the ground inside it: the terrain's triangles lie in its
  // face and tear through it (the user's report, 2026-12-04: the shore's faces, tops at the
  // land's height, against the flat triangle of every cell with three corners on land).
  // Checked on a half-meter grid, as one flat triangle of a 2 m cell is small.
  // A point of the top with another box on it (its bottom at or under the top, its own top
  // over it) is hidden, as a deck over its piles: not counted.
  const boxes = [...tops, ...flats];
  const covered = (t, x, z) =>
    boxes.some(
      (b) => b !== t && b.bottom <= t.top + 0.01 && b.top > t.top + 0.01 && inside(b, x, z),
    );
  for (const t of tops) {
    const hit = fineSamples(t).find(
      ([x, z]) => Math.abs(t.top - ground(x, z)) < 0.01 && !covered(t, x, z),
    );
    if (hit)
      out.push({
        kind: 'flicker',
        label: `${t.name}  top level with the ground`,
        at: at({ x: hit[0], z: hit[1], y0: t.top }),
      });
  }
  for (let i = 0; i < flats.length; i++) {
    const f = flats[i];
    const pts = samples(f);
    const under = pts.find(([x, z]) => f.top - ground(x, z) < 0.01);
    if (under)
      out.push({
        kind: 'flicker',
        label: `${f.name}  level with the ground`,
        at: at({ x: under[0], z: under[1], y0: f.top }),
      });
    for (let j = i + 1; j < flats.length; j++) {
      const g = flats[j];
      if (Math.abs(f.top - g.top) >= LEVEL) continue;
      const p = pts.find(([x, z]) => inside(g, x, z));
      if (p)
        out.push({
          kind: 'flicker',
          label: `${f.name}  ×  ${g.name}  drawn level`,
          at: at({ x: p[0], z: p[1], y0: f.top }),
        });
    }
    const road = mids.findIndex((m) =>
      m.some(([x, y, z]) => inside(f, x, z) && Math.abs(y - f.top) < 0.01),
    );
    if (road >= 0)
      out.push({
        kind: 'flicker',
        label: `${f.name}  ×  road ${roads[road].id}  drawn level`,
        at: at({ x: f.x, z: f.z, y0: f.top }),
      });
  }
  return out;
}

const nodeAt = (map, path) =>
  path.reduce((n, i) => (n?.type === 'group' ? n.nodes[i] : undefined), {
    type: 'group',
    nodes: map.nodes,
  });

/** Whether (x, z) is inside a solid's rectangle (yaw 0 faces −z, as in overlap.ts). */
function inside(s, x, z) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  const dx = x - s.x;
  const dz = z - s.z;
  return Math.abs(dx * c - dz * n) <= s.hx + 1e-6 && Math.abs(dx * n + dz * c) <= s.hz + 1e-6;
}

/** Thinner than this, a solid is a wall or slab, which another may butt into but not cross. */
const THIN = 0.35;

/**
 * Whether `s` and `t` clash: each through the other (walls crossing in an X, a wall up through
 * a roof), where a thick part counts as passed through once cut more than SINK. A T, where one
 * ends inside the other (a skybridge's wall at a block, a mezzanine's edge in a hall's wall),
 * passes.
 */
function clashes(s, t) {
  return lib.solidsOverlap(s, t, SINK, 0) && through(s, t) && through(t, s);
}

/** Whether `s` goes through `t`: out of both faces of its thin side, or into it if it's thick. */
function through(s, t) {
  const thinY = t.y1 - t.y0 <= THIN && !t.slope;
  const thinX = 2 * t.hx <= THIN;
  const thinZ = 2 * t.hz <= THIN;
  if (!thinX && !thinZ && !thinY) return true;
  // s's corners in t's frame, and its height
  const c = Math.cos(t.yaw);
  const n = Math.sin(t.yaw);
  const cs = Math.cos(s.yaw);
  const ns = Math.sin(s.yaw);
  const local = [];
  for (const [u, v] of [
    [-s.hx, -s.hz],
    [s.hx, -s.hz],
    [s.hx, s.hz],
    [-s.hx, s.hz],
  ]) {
    const [x, z] = [s.x + u * cs + v * ns - t.x, s.z - u * ns + v * cs - t.z];
    local.push([x * c - z * n, x * n + z * c]);
  }
  const out = (lo, hi, h) => lo < -h - SINK && hi > h + SINK;
  if (thinX && out(Math.min(...local.map((p) => p[0])), Math.max(...local.map((p) => p[0])), t.hx))
    return true;
  if (thinZ && out(Math.min(...local.map((p) => p[1])), Math.max(...local.map((p) => p[1])), t.hz))
    return true;
  if (thinY && s.y0 < t.y0 - SINK && s.y1 > t.y1 + SINK) return true;
  return false;
}

/** Several slim solids that stand in one thin upright run (a fence panel), as one solid. */
function panelOf(solids) {
  if (solids.length < 4) return null;
  const { x: ox, z: oz, yaw } = solids[0];
  const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
  let [x0, x1, z0, z1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const s of solids) {
    if (Math.abs(Math.sin(s.yaw - yaw)) > 0.01) return null;
    const [x, z] = [(s.x - ox) * c - (s.z - oz) * n, (s.x - ox) * n + (s.z - oz) * c];
    const flip = Math.abs(Math.cos(s.yaw - yaw)) < 0.5;
    const [hx, hz] = flip ? [s.hz, s.hx] : [s.hx, s.hz];
    [x0, x1] = [Math.min(x0, x - hx), Math.max(x1, x + hx)];
    [z0, z1] = [Math.min(z0, z - hz), Math.max(z1, z + hz)];
    [y0, y1] = [Math.min(y0, s.y0), Math.max(y1, s.y1)];
  }
  if (Math.min(x1 - x0, z1 - z0) > THIN || y1 - y0 < 1) return null;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  return {
    ...solids[0],
    x: ox + mx * c + mz * n,
    z: oz - mx * n + mz * c,
    hx: (x1 - x0) / 2,
    hz: (z1 - z0) / 2,
    y0,
    y1,
  };
}

/** The grid the building footprints are drawn on, in meters. */
const CELL = 0.5;

/**
 * Buildings set into each other (see the header's `inside`). Rows { kind: 'inside', a, b, at }:
 * a is the intruding node, b the building it stands in.
 */
function insideBuildings(map, placed) {
  // each placed node's building: the innermost group on its path that holds 3+ walls
  const nodeAt = (path) => {
    let nodes = map.nodes;
    let n;
    for (const i of path) {
      n = nodes?.[i];
      nodes = n?.nodes;
    }
    return n;
  };
  const buildingOf = (path) => {
    for (let d = path.length - 1; d > 0; d--) {
      const g = nodeAt(path.slice(0, d));
      if (g?.type === 'group' && g.nodes.filter((k) => k.type === 'wall').length >= 3)
        return path.slice(0, d).join('.');
    }
    return null;
  };
  const byBuilding = new Map();
  for (const p of placed) {
    const b = buildingOf(p.path);
    if (b === null) continue;
    if (!byBuilding.has(b)) byBuilding.set(b, []);
    byBuilding.get(b).push(p);
  }
  // footprints: walls drawn whole on the grid, filled from outside; what's left, less a cell
  const owner = new Map(); // cell → building, its inside less a cell all round
  const covers = new Map(); // cell → buildings whose whole footprint (walls too) covers it
  const heights = new Map(); // building → [lowest, highest] its walls stand
  const cellsOf = new Map(); // building → its inside cells [i, k] (not wall cells)
  const key = (i, k) => `${i},${k}`;
  for (const [b, parts] of byBuilding) {
    const walls = parts
      .filter((p) => nodeAt(p.path)?.type === 'wall')
      .flatMap((p) =>
        p.solids.map((s2) => ({ ...s2, hx: s2.hx + CELL / 2, hz: s2.hz + CELL / 2 })),
      );
    if (walls.length < 3) continue;
    // what it roofs over: slabs from 2 m up, 4 m² or more (an open bay's roof on its columns)
    const roofs = parts
      .filter((p) => nodeAt(p.path)?.type === 'box')
      .flatMap((p) => p.solids)
      .filter((r) => !r.slope && r.y0 >= 2 && r.hx * r.hz * 4 >= 4);
    const all = [...walls, ...roofs];
    heights.set(b, [Math.min(...walls.map((w) => w.y0)), Math.max(...all.map((w) => w.y1))]);
    const xs = all.flatMap((w) => [w.x - w.hx - w.hz, w.x + w.hx + w.hz]);
    const zs = all.flatMap((w) => [w.z - w.hx - w.hz, w.z + w.hx + w.hz]);
    const i0 = Math.floor(Math.min(...xs) / CELL) - 2;
    const i1 = Math.ceil(Math.max(...xs) / CELL) + 2;
    const k0 = Math.floor(Math.min(...zs) / CELL) - 2;
    const k1 = Math.ceil(Math.max(...zs) / CELL) + 2;
    const nx = i1 - i0 + 1;
    const nz = k1 - k0 + 1;
    const wall = new Uint8Array(nx * nz);
    const roofed = new Uint8Array(nx * nz);
    const out = new Uint8Array(nx * nz);
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const [x, z] = [(i0 + i + 0.5) * CELL, (k0 + k + 0.5) * CELL];
        if (walls.some((w) => inside(w, x, z))) wall[i * nz + k] = 1;
        if (roofs.some((r) => inside(r, x, z))) roofed[i * nz + k] = 1;
      }
    const stack = [0];
    out[0] = 1;
    while (stack.length) {
      const c = stack.pop();
      const [i, k] = [Math.floor(c / nz), c % nz];
      for (const [di, dk] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [a, b2] = [i + di, k + dk];
        if (a < 0 || b2 < 0 || a >= nx || b2 >= nz) continue;
        const d = a * nz + b2;
        if (out[d] || wall[d]) continue;
        out[d] = 1;
        stack.push(d);
      }
    }
    // its area: enclosed by its walls (not reached from outside) or roofed over
    const mine = (c) => !out[c] || roofed[c];
    for (let i = 1; i < nx - 1; i++)
      for (let k = 1; k < nz - 1; k++) {
        const c = i * nz + k;
        if (mine(c)) {
          const kk = key(i0 + i, k0 + k);
          if (!covers.has(kk)) covers.set(kk, new Set());
          covers.get(kk).add(b);
        }
        // the floor check's cells: inside its walls only (an awning needs no floor)
        if (!out[c] && !wall[c]) {
          if (!cellsOf.has(b)) cellsOf.set(b, []);
          cellsOf.get(b).push([i0 + i, k0 + k]);
        }
        // its inside: its area less its walls and a cell all round
        if (!mine(c) || wall[c]) continue;
        if (!mine(c - nz) || !mine(c + nz) || !mine(c - 1) || !mine(c + 1)) continue;
        owner.set(key(i0 + i, k0 + k), b);
      }
  }
  const rows = [];
  const seen = new Set();
  for (const [b, parts] of byBuilding)
    for (const p of parts) {
      if (nodeAt(p.path)?.type !== 'wall') continue;
      for (const s2 of p.solids) {
        const pts = samples(s2);
        const cells = pts.map(([x, z]) => key(Math.floor(x / CELL), Math.floor(z / CELL)));
        for (const [n, other] of cells.map((c) => owner.get(c)).entries()) {
          if (!other || other === b || seen.has(`${b}|${other}`)) continue;
          const [lo, hi] = heights.get(other);
          if (Math.min(hi, s2.y1) - Math.max(lo, s2.y0) < 0.3) continue;
          // crossing its outline: another point of the wall wholly outside it
          if (!cells.some((c) => !covers.get(c)?.has(other))) continue;
          seen.add(`${b}|${other}`);
          const [x, z] = pts[n];
          rows.push({
            kind: 'inside',
            a: p.path,
            b: other.split('.').map(Number),
            at: at({ x, z, y0: s2.y0 }),
          });
        }
      }
    }
  // clashes: two buildings' solids cutting each other, no joint allowance between them
  const bounds = new Map(
    [...byBuilding].map(([b, ps]) => [
      b,
      [
        Math.min(...ps.map((q) => q.minX)),
        Math.max(...ps.map((q) => q.maxX)),
        Math.min(...ps.map((q) => q.minZ)),
        Math.max(...ps.map((q) => q.maxZ)),
      ],
    ]),
  );
  const keys = [...byBuilding.keys()];
  const apart = (a, b) => a[1] < b[0] || b[1] < a[0] || a[3] < b[2] || b[3] < a[2];
  for (let i = 0; i < keys.length; i++)
    for (let j = i + 1; j < keys.length; j++) {
      const [ka, kb] = [keys[i], keys[j]];
      // one inside the other's group (a room built into its shell) is one building's joints
      if (ka.startsWith(`${kb}.`) || kb.startsWith(`${ka}.`)) continue;
      if (apart(bounds.get(ka), bounds.get(kb))) continue;
      let hit = null;
      for (const p of byBuilding.get(ka)) {
        for (const q of byBuilding.get(kb)) {
          if (p.maxX < q.minX || q.maxX < p.minX || p.maxZ < q.minZ || q.maxZ < p.minZ) continue;
          for (const s1 of p.solids) {
            const t = q.solids.find((s2) => clashes(s1, s2));
            if (t) {
              hit = { a: p.path, b: q.path, at: at(mid(s1, t)) };
              break;
            }
          }
          if (hit) break;
        }
        if (hit) break;
      }
      if (hit) rows.push({ kind: 'clash', ...hit });
    }
  // a fence (a prefab of many slim parts in one thin run) through another building's wall: no
  // one of its pales goes through, so it's tested as the one panel it is
  const walls = placed.filter((p) => nodeAt(p.path)?.type === 'wall');
  for (const p of placed) {
    if (nodeAt(p.path)?.type !== 'prefab') continue;
    const panel = panelOf(p.solids);
    if (!panel) continue;
    const own = buildingOf(p.path);
    for (const w of walls) {
      if (p.maxX < w.minX || w.maxX < p.minX || p.maxZ < w.minZ || w.maxZ < p.minZ) continue;
      if (buildingOf(w.path) === own) continue;
      const hit = w.solids.find((t) => clashes(panel, t));
      if (hit) rows.push({ kind: 'clash', a: p.path, b: w.path, at: at(mid(panel, hit)) });
    }
  }
  // bare floors: every flat box near the ground (drawn or solid, not tilted), in the world
  const flats = [];
  const walk = (nodes, ox, oz, oy, yaw) => {
    for (const n of nodes) {
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const [px, py, pz] = n.pos ?? [0, 0, 0];
      const x = ox + px * c + pz * sn;
      const z = oz - px * sn + pz * c;
      const turn = yaw + ((n.yaw ?? 0) * Math.PI) / 180;
      if (n.type === 'group') {
        if (!n.pitch && !n.roll) walk(n.nodes, x, z, oy + py, turn);
      } else if ((n.type === 'box' || n.type === 'stairs') && !n.pitch && !n.roll)
        // a flight's top is the floor it comes up to, over its whole footprint
        flats.push({
          x,
          z,
          yaw: turn,
          hx: n.size[0] / 2,
          hz: n.size[2] / 2,
          top: oy + py + n.size[1],
        });
    }
  };
  walk(map.nodes, 0, 0, 0, 0);
  // a pit's own floor counts only where the terrain is cut away over it: there's no grass to show
  // (as deep as a full storey down: Downtown's bank stands over a vault level)
  const PIT = 6;
  const { origin: [tx, tz] = [0, 0], cellSize = 1, holes = [] } = map.terrain ?? {};
  const cut = new Set(holes.map(([i, j]) => `${i},${j}`));
  const isHole = (x, z) => cut.has(`${Math.floor((x - tx) / cellSize)},${Math.floor((z - tz) / cellSize)}`);
  for (const [b, cells] of cellsOf) {
    const [base] = heights.get(b) ?? [0];
    // a floor at the walls' foot, or raised on a plinth up to half a meter
    const under = flats.filter((f) => f.top > base - 0.1 && f.top < base + 0.5);
    const bare = cells.filter(([i, k]) => {
      const [x, z] = [(i + 0.5) * CELL, (k + 0.5) * CELL];
      return !under.some((f) => inside(f, x, z)) && !(isHole(x, z) && flats.some((f) => f.top > base - PIT && f.top < base && inside(f, x, z)));
    });
    if (bare.length * CELL * CELL <= 1) continue;
    const [i, k] = bare[Math.floor(bare.length / 2)];
    rows.push({
      kind: 'bare',
      a: b.split('.').map(Number),
      at: at({ x: (i + 0.5) * CELL, z: (k + 0.5) * CELL, y0: base }),
      note: `${Math.round(bare.length * CELL * CELL)} m² of it with no floor`,
    });
  }
  return rows;
}

/** Points half a meter apart over a box's top, its edges pulled in 10 cm. */
function fineSamples(s) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  const hx = Math.max(0, s.hx - 0.1);
  const hz = Math.max(0, s.hz - 0.1);
  const nx = Math.max(1, Math.ceil(4 * hx));
  const nz = Math.max(1, Math.ceil(4 * hz));
  const out = [];
  for (let i = 0; i <= nx; i++)
    for (let k = 0; k <= nz; k++) {
      const lx = -hx + (2 * hx * i) / nx;
      const lz = -hz + (2 * hz * k) / nz;
      out.push([s.x + lx * c + lz * n, s.z - lx * n + lz * c]);
    }
  return out;
}

/** Points about a meter apart over a solid's rectangle, its edges pulled in 10 cm. */
function samples(s) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  const hx = Math.max(0, s.hx - 0.1);
  const hz = Math.max(0, s.hz - 0.1);
  const nx = Math.max(1, Math.ceil(2 * hx));
  const nz = Math.max(1, Math.ceil(2 * hz));
  const out = [];
  for (let i = 0; i <= nx; i++)
    for (let k = 0; k <= nz; k++) {
      const lx = -hx + (2 * hx * i) / nx;
      const lz = -hz + (2 * hz * k) / nz;
      out.push([s.x + lx * c + lz * n, s.z - lx * n + lz * c]);
    }
  return out;
}

const ORDER = [
  'building',
  'clash',
  'inside',
  'bare',
  'buried',
  'overlap',
  'floor',
  'ground',
  'flicker',
  'canopy',
  'crack',
  'decor',
  'inwall',
  'stair',
  'window',
  'facing',
  'float',
  'column',
  'doorway',
];

/** One short table: counts by kind, then up to `limit` rows of each. */
export function formatRows(map, rows, limit = 20) {
  if (!rows.length) return 'no overlaps';
  const counts = ORDER.filter((k) => rows.some((r) => r.kind === k)).map(
    (k) => `${rows.filter((r) => r.kind === k).length} ${k}`,
  );
  const lines = [counts.join(', ')];
  for (const k of ORDER) {
    const of = rows.filter((r) => r.kind === k);
    for (const r of of.slice(0, limit)) {
      const what =
        r.label ?? (r.b ? `${labelOf(map, r.a)}  ×  ${labelOf(map, r.b)}` : labelOf(map, r.a));
      const depth = r.depth
        ? `  ${Math.round(r.depth * 100)} cm${r.note ? ` ${r.note}` : ''}`
        : r.note
          ? `  ${r.note}`
          : '';
      lines.push(`  ${k.padEnd(8)}  (${r.at})  ${what}${depth}`);
    }
    if (of.length > limit) lines.push(`  ${k.padEnd(8)}  … ${of.length - limit} more`);
  }
  return lines.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const argv = process.argv.slice(2);
  const l = argv.indexOf('--limit');
  const limit = l >= 0 ? Number(argv[l + 1]) : 20;
  let ids = argv.filter((a, i) => !a.startsWith('--') && !(l >= 0 && i === l + 1));
  if (argv.includes('--all'))
    ids = readdirSync(resolve(ROOT, 'content/maps'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -5));
  if (!ids.length) {
    console.error('usage: node scripts/map-overlaps.mjs <map>… | --all  [--limit <n>]');
    process.exit(2);
  }
  let bad = false;
  for (const id of ids) {
    const raw = readContent(`maps/${id}.json`);
    if (!raw) throw new Error(`no map content/maps/${id}.json`);
    const { map, rows } = checkMap(raw, id);
    if (rows.length) bad = true;
    console.log(`${id}: ${formatRows(map, rows, limit)}`);
  }
  process.exit(bad ? 1 : 0);
}
