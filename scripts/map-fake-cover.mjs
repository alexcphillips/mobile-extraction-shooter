#!/usr/bin/env node
// Fake-cover scan (2026-11-17, the user's rule: level-design.md 6a). Lists the map's
// drawn-only shapes (`collide: false`, not hidden) that could be taken for cover: a player
// sees something solid there, and shots and bodies pass through it.
//
//   node scripts/map-fake-cover.mjs <map>… | --all   [--strict] [--kept]
//
// What counts, by the shape's own size (a placed prefab's parts are left out: props.md's
// collision rules decide those, in the prefab):
//   block  a box or upright cylinder at least 0.3 m thick both ways across and 0.8 m tall,
//          starting under 2.5 m over the ground under it
//   beam   a tilted box at least 0.25 m thick both ways and 1.5 m long whose low end comes
//          within 2.5 m of the ground
//   log    a tilted cylinder of radius 0.2 m or more, 1.5 m or longer, lying within 1 m of
//          the ground (or the water)
//   heap   a faceted hull (always drawn only) at least 1.2 m across both ways and 0.9 m tall that
//          starts within 0.6 m of the ground: a coal heap, a rock, a wreck's nose. Someone crouches
//          inside it and sees out. Placed prefabs' hulls count too; foliage hides on purpose
//   sheet  a level drawn slab at least 1 m across both ways and under 0.3 m thick, with a stretch
//          of it over nothing, in reach of someone standing under it: a floor they'd walk through
//          (the user's notes, 2027-01-02: a slab's joint drawn across the stair's opening)
// A shape with a solid already through its middle (a hidden collider built for it, or the
// thing it's drawn on) is skipped. Shapes kept drawn on purpose are listed, with the reason,
// in scripts/mapkit/fake-cover-keep.json ({ map: { id: reason } }), and reported apart.
// Groups that tilt (pitch or roll) aren't walked; the count of them is printed.
// It's a report, not a gate: exits 0 unless --strict and something unlisted is found.
// Detail: docs/tech/editors.md → Fake-cover scan.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const KEEP_FILE = resolve(ROOT, 'scripts/mapkit/fake-cover-keep.json');
export const FAKE = {
  /** A block: thick across, tall, low enough to stand behind. */
  thick: 0.3,
  tall: 0.8,
  under: 2.5,
  /** A beam: thick, long, its low end near the ground. */
  beamThick: 0.25,
  long: 1.5,
  /** A log: radius, lying this close to the ground. */
  logRadius: 0.2,
  logLow: 1.0,
  /** A sheet: this wide, this thin, a body's height or less over what's under it. */
  sheetWide: 1,
  sheetThin: 0.3,
  sheetReach: 2.2,
  /** A heap: a hull big enough to hide inside, standing on the ground. */
  heapWide: 1.2,
  heapTall: 0.9,
  heapLow: 0.6,
};
const DEG = Math.PI / 180;

const lib = await importTs([SHARED]);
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

/** The kept-on-purpose list for a map: { id: reason }. */
export function keptFor(id) {
  if (!existsSync(KEEP_FILE)) return {};
  return JSON.parse(readFileSync(KEEP_FILE, 'utf8'))[id] ?? {};
}

/**
 * The drawn-only shapes in a map file's JSON (as on disk) that could read as cover.
 * @param {object} raw the map file
 * @param {string} id the map's id
 * @param {Record<string, string>} keep ids kept drawn on purpose, with the reason
 * @returns {{ rows: object[], kept: object[], tiltedGroups: number }}
 */
export function scanMap(raw, id, keep = keptFor(id)) {
  const map = lib.loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: raw }).get(id);
  const world = new lib.CollisionWorld(lib.compileMap(map, loadPrefabs()).world);
  const bt = new Float64Array(512);
  const tp = new Float64Array(512);
  const solidThrough = (x, z, y) => {
    const n = world.solidsAt(x, z, bt, tp);
    for (let i = 0; i < n; i++) if (bt[i] <= y && tp[i] >= y) return true;
    return false;
  };
  /** A stretch of a level sheet (two points 0.5 m apart, both ways) with no solid at it and a floor in reach below. */
  const loose = (x, z, y0, y1, w, d, yaw) => {
    const [c, s] = [Math.cos(yaw * DEG), Math.sin(yaw * DEG)];
    const open = (a, b) => {
      const [px, pz] = [x + a * c + b * s, z - a * s + b * c];
      let under = world.terrain.heightAt(px, pz);
      const k = world.solidsAt(px, pz, bt, tp);
      for (let i = 0; i < k; i++) {
        if (bt[i] <= y1 + 0.25 && tp[i] >= y0 - 0.25) return null;
        if (tp[i] < y0) under = Math.max(under, tp[i]);
      }
      return under < y0 - 0.25 && y0 - under < FAKE.sheetReach ? [px, pz] : null;
    };
    for (let a = -w / 2 + 0.25; a <= w / 2 - 0.7; a += 0.5)
      for (let b = -d / 2 + 0.25; b <= d / 2 - 0.7; b += 0.5) {
        const p = open(a, b);
        if (p && open(a + 0.5, b) && open(a, b + 0.5) && open(a + 0.5, b + 0.5)) return p;
      }
    return null;
  };
  /** The ground (or water's surface) under a point. */
  const floorAt = (x, z) => {
    const g = world.terrain.heightAt(x, z);
    const d = world.waterDepth ? world.waterDepth(x, z) : 0;
    return d > 0 ? g + d : g;
  };
  const rows = [];
  const kept = [];
  let tiltedGroups = 0;
  /** A hull someone could hide inside: its middle, a third of the way up, isn't solid. */
  const heap = (n, x, y, z, yaw, k = 1) => {
    const span = (i) => [
      Math.min(...n.points.map((q) => q[i])) * k,
      Math.max(...n.points.map((q) => q[i])) * k,
    ];
    const [[x0, x1], [y0, y1], [z0, z1]] = [span(0), span(1), span(2)];
    if (Math.min(x1 - x0, z1 - z0) < FAKE.heapWide || y1 - y0 < FAKE.heapTall) return null;
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const [c, s] = [Math.cos(yaw * DEG), Math.sin(yaw * DEG)];
    const [wx, wz] = [x + mx * c + mz * s, z - mx * s + mz * c];
    if (y + y0 - floorAt(wx, wz) > FAKE.heapLow || solidThrough(wx, wz, y + y0 + (y1 - y0) * 0.35))
      return null;
    return {
      kind: 'heap',
      x: wx,
      z: wz,
      y: y + y0,
      size: [x1 - x0, y1 - y0, z1 - z0].map((v) => v.toFixed(1)).join(' × '),
    };
  };
  const walk = (nodes, f, path) => {
    for (const n of nodes) {
      const p = n.pos ?? [0, 0, 0];
      const c = Math.cos(f.yaw * DEG);
      const s = Math.sin(f.yaw * DEG);
      const x = f.x + p[0] * c + p[2] * s;
      const z = f.z - p[0] * s + p[2] * c;
      const y = f.y + p[1];
      if (n.type === 'group') {
        if (n.pitch || n.roll) {
          tiltedGroups++;
          continue;
        }
        walk(n.nodes ?? [], { x, y, z, yaw: f.yaw + (n.yaw ?? 0) }, [...path, n.name ?? '']);
        continue;
      }
      const hulls =
        n.type === 'hull'
          ? [heap(n, x, y, z, f.yaw + (n.yaw ?? 0))]
          : n.type === 'prefab'
            ? (loadPrefabs().get(n.prefab)?.nodes ?? [])
                .filter((q) => q.type === 'hull' && !q.foliage)
                .map((q) => {
                  const k = n.scale ?? 1;
                  const yaw = f.yaw + (n.yaw ?? 0);
                  const [cy, sy] = [Math.cos(yaw * DEG), Math.sin(yaw * DEG)];
                  const [qx, qy, qz] = q.pos.map((v) => v * k);
                  return heap(
                    q,
                    x + qx * cy + qz * sy,
                    y + qy,
                    z - qx * sy + qz * cy,
                    yaw + (q.yaw ?? 0),
                    k,
                  );
                })
            : [];
      const found = hulls.find(Boolean);
      if (found) {
        const row = { ...found, id: n.id ?? '', path: path.filter(Boolean) };
        if (n.id && keep[n.id] !== undefined) kept.push({ ...row, reason: keep[n.id] });
        else rows.push(row);
      }
      if (n.collide !== false || n.invisible) continue;
      if (n.type !== 'box' && n.type !== 'cylinder') continue;
      const tilted = Boolean(n.pitch || n.roll);
      let kind = null;
      let mid;
      let size;
      if (n.type === 'box' && tilted) {
        const [w, h, l] = n.size;
        mid = y + h / 2;
        const t = (n.pitch || n.roll) * DEG;
        const low = mid - (Math.abs(Math.sin(t)) * l) / 2;
        if (Math.min(w, h) >= FAKE.beamThick && l >= FAKE.long && low - floorAt(x, z) < FAKE.under)
          kind = 'beam';
        size = `${w} × ${h} × ${l}`;
      } else if (n.type === 'cylinder' && tilted) {
        mid = y + n.height / 2;
        if (
          n.radius >= FAKE.logRadius &&
          n.height >= FAKE.long &&
          mid - n.radius - floorAt(x, z) < FAKE.logLow
        )
          kind = 'log';
        size = `r ${n.radius} × ${n.height}`;
      } else {
        const [w, h, d] = n.type === 'box' ? n.size : [n.radius * 2, n.height, n.radius * 2];
        mid = y + h / 2;
        if (
          Math.min(w, d) >= FAKE.thick &&
          h >= FAKE.tall &&
          y - world.terrain.heightAt(x, z) < FAKE.under
        )
          kind = 'block';
        else if (
          n.type === 'box' &&
          Math.min(w, d) >= FAKE.sheetWide &&
          h <= FAKE.sheetThin &&
          loose(x, z, y, y + h, w, d, f.yaw + (n.yaw ?? 0))
        ) {
          const at = loose(x, z, y, y + h, w, d, f.yaw + (n.yaw ?? 0));
          const row = {
            kind: 'sheet',
            id: n.id ?? '',
            path: path.filter(Boolean),
            x: at[0],
            z: at[1],
            y,
            size: `${w} × ${h} × ${d}`,
          };
          if (n.id && keep[n.id] !== undefined) kept.push({ ...row, reason: keep[n.id] });
          else rows.push(row);
          continue;
        }
        size = `${w} × ${h} × ${d}`;
      }
      if (!kind || solidThrough(x, z, mid)) continue;
      const row = { kind, id: n.id ?? '', path: path.filter(Boolean), x, z, y, size };
      if (n.id && keep[n.id] !== undefined) kept.push({ ...row, reason: keep[n.id] });
      else rows.push(row);
    }
  };
  walk(map.nodes, { x: 0, y: 0, z: 0, yaw: 0 }, []);
  return { rows, kept, tiltedGroups };
}

const r1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
/** One line per shape: kind, where, the group it's in, its id and size. */
export function formatScan({ rows, kept, tiltedGroups }, { showKept = false } = {}) {
  const line = (r) =>
    `  ${r.kind.padEnd(5)}  (${r1(r.x)}, ${r1(r.y)}, ${r1(r.z)})  ${[...r.path.slice(-2), r.id || '(no id)'].join(' › ')}  ${r.size}${r.reason ? `  kept: ${r.reason}` : ''}`;
  const head = rows.length ? `${rows.length} to look at` : 'no fake cover';
  const out = [
    `${head}${kept.length ? `, ${kept.length} kept drawn on purpose` : ''}${tiltedGroups ? `, ${tiltedGroups} tilted groups not walked` : ''}`,
    ...rows.map(line),
  ];
  if (showKept) out.push(...kept.map(line));
  return out.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const argv = process.argv.slice(2);
  let ids = argv.filter((a) => !a.startsWith('--'));
  if (argv.includes('--all'))
    ids = readdirSync(resolve(ROOT, 'content/maps'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -5));
  if (!ids.length) {
    console.error('usage: node scripts/map-fake-cover.mjs <map>… | --all  [--strict] [--kept]');
    process.exit(2);
  }
  let found = false;
  for (const id of ids) {
    const raw = readContent(`maps/${id}.json`);
    if (!raw) throw new Error(`no map content/maps/${id}.json`);
    const scan = scanMap(raw, id);
    if (scan.rows.length) found = true;
    console.log(`${id}: ${formatScan(scan, { showKept: argv.includes('--kept') })}`);
  }
  process.exit(argv.includes('--strict') && found ? 1 : 0);
}
