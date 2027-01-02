// Gaps a map shouldn't have (the user's notes, 2026-12-09: slits in Calder's subway floor
// that showed the void under it).
//
//   node scripts/map-voids.mjs <map> [--limit <n, 20>] [--kept]
//
// Kinds:
//   void   a slit at a floor's edge with floor again past it, and nothing at all under it
//   crack  the same, with something a step or more down: two slabs that should meet
//   leak   from where someone can stand below ground, a line of sight that leaves the map
//          without meeting anything (a gap in a wall, floor or ceiling): not one up a stairwell
//   seen   looking down past the edge of where someone can walk, nothing is drawn: the floor
//          stops short of the wall or the building behind it. This one goes by what's drawn,
//          not by solids: an invisible barrier over the gap hides nothing (the user's note,
//          2027-01-02: Downtown's far walk ended 30 cm short of the city round the map)
// It knows solids only, so a drawn floor laid over a crack doesn't clear it. Floor past a slit
// has to go on (a handrail's bar at the floor's height isn't one), and a drop has to hold a
// millimeter on and to the side (a ray exactly on the line where two solids meet slips
// between them).
//
// One that's there on purpose goes in scripts/mapkit/voids-keep.json: its kind, the area it's
// in ([x0, z0, x1, z1] in map meters, and `y: [y0, y1]` if it needs one) and why. Kept ones
// are counted, not listed (--kept lists them); an entry that keeps nothing is named, to be
// taken out. Exits 1 if any aren't kept. Map generators run it as a gate (mapkit/generated.mjs).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { readContent } from './mapkit/import-ts.mjs';
import { lib, loadPrefabs } from './mapkit/sim.mjs';

/** How far out from an edge a slit is looked for, and how far over one can be. */
const IN = [0.002, 0.01, 0.03, 0.06, 0.1];
const OVER = [0.03, 0.08, 0.15, 0.25, 0.35];
/** A gap wider than this with something under it is a gap between two things, not a crack. */
const CRACK = 0.15;
/** A drop smaller than this is a step; a floor within LEVEL of the edge's is the same floor. */
const DROP = 0.5;
const LEVEL = 0.1;
const DEEP = 60;
const EYE = 1.5;
/** How far a line of sight is followed: past any map's far side, so a long view isn't a way out. */
const SIGHT = 600;
const FOOT = 0.1;

/** The map without its rock faces: a rock's solid is laid into its bank with ground behind it, never a floor. */
const standing = (map) => {
  const keep = (nodes) =>
    nodes
      .filter((n) => !n.prefab?.startsWith('rock-face-'))
      .map((n) => (n.nodes ? { ...n, nodes: keep(n.nodes) } : n));
  return { ...map, nodes: keep(map.nodes) };
};

/**
 * The map as it's drawn: every part solid, water a thin sheet, and no invisible walls. An
 * invisible slab stays: it's the floor under a hull, which is drawn to its true outline and
 * collides with nothing.
 */
const asDrawn = (list) =>
  list
    .filter((n) => !n.invisible || (n.size && n.size[1] <= 0.6))
    .map(({ collide, ...n }) => {
      if (n.type === 'water')
        return {
          type: 'box',
          pos: n.pos,
          size: [n.size[0], 0.02, n.size[1]],
          yaw: n.yaw ?? 0,
          color: '#000000',
        };
      return n.nodes ? { ...n, nodes: asDrawn(n.nodes) } : n;
    });
let drawnPrefabs;
const prefabsAsDrawn = () =>
  (drawnPrefabs ??= new Map(
    [...loadPrefabs()].map(([id, p]) => [id, { ...p, nodes: asDrawn(p.nodes) }]),
  ));

/** How far past the edge of the walkable floor it looks, in steps, and from how high. */
const LOOK = { out: 0.8, step: 0.1, eye: 1.6 };

/** Places where a player looking down past a floor's edge sees nothing at all. */
export function findSeen(map) {
  const walked = new lib.NavGrid(new lib.CollisionWorld(lib.compileMap(map, loadPrefabs()).world));
  const main = walked.componentSizes.indexOf(Math.max(...walked.componentSizes));
  const world = new lib.CollisionWorld(
    lib.compileMap({ ...map, nodes: asDrawn(map.nodes) }, prefabsAsDrawn()).world,
  );
  const key = (x, z) => `${Math.round(x * 4)},${Math.round(z * 4)}`;
  const on = new Map();
  const nodes = [];
  for (let n = 0; n < walked.component.length; n++) {
    if (walked.component[n] !== main) continue;
    const at = [walked.nodeX(n), walked.nodeY(n), walked.nodeZ(n)];
    nodes.push(at);
    const k = key(at[0], at[2]);
    on.set(k, [...(on.get(k) ?? []), at[1]]);
  }
  const ground = new lib.CollisionWorld(lib.compileMap({ ...map, nodes: [] }, loadPrefabs()).world);
  const cell = lib.NAV.cellSize;
  const floorAt = (x, y, z) => on.get(key(x, z))?.some((v) => Math.abs(v - y) < 0.6);
  // past the ground's own outer edge is the end of the map, not a gap in it
  const t = world.def?.terrain ?? lib.compileMap(map, loadPrefabs()).world.terrain;
  const inMap = (x, z) =>
    x > t.minX &&
    z > t.minZ &&
    x < t.minX + t.cols * t.cellSize &&
    z < t.minZ + t.rows * t.cellSize;
  const out = [];
  for (const [x, y, z] of nodes) {
    if (
      floorAt(x + cell, y, z) &&
      floorAt(x - cell, y, z) &&
      floorAt(x, y, z + cell) &&
      floorAt(x, y, z - cell)
    )
      continue;
    for (let k = 0; k < 8; k++) {
      const [dx, dz] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)];
      const far = Math.min(LOOK.out, world.raycast(x, y + 0.3, z, dx, 0, dz, LOOK.out));
      for (let d = LOOK.step; d < far; d += LOOK.step) {
        const [px, pz] = [x + dx * d, z + dz * d];
        if (!inMap(px, pz)) break;
        if (world.raycast(px, y + 0.3, pz, 0, -1, 0, DEEP) !== Infinity) continue;
        const l = Math.hypot(d, LOOK.eye);
        const [ux, uy, uz] = [(dx * d) / l, -LOOK.eye / l, (dz * d) / l];
        const hit = world.raycast(x, y + LOOK.eye, z, ux, uy, uz, SIGHT);
        // the ground isn't drawn from below: one that meets its underside saw through the gap
        const under =
          hit !== Infinity &&
          y + LOOK.eye + uy * hit <
            100 - ground.raycast(x + ux * hit, 100, z + uz * hit, 0, -1, 0, 200) - 0.1;
        if (hit !== Infinity && !under) continue;
        out.push([px, y, pz]);
        break;
      }
    }
  }
  // one row for a run of them
  const runs = [];
  for (const p of out) {
    const near = runs.filter((r) =>
      r.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.2),
    );
    const joined = [p, ...near.flat()];
    for (const r of near) runs.splice(runs.indexOf(r), 1);
    runs.push(joined);
  }
  // (a lone spot is the step between the strips under a floor cut on the slant, which is drawn straight)
  return runs
    .filter((r) => r.length > 1)
    .map((r) => {
      const span = [0, 2].map(
        (i) => Math.max(...r.map((p) => p[i])) - Math.min(...r.map((p) => p[i])),
      );
      return {
        kind: 'seen',
        pos: r[0],
        text: `nothing drawn past the floor's edge, about ${Math.max(0.1, ...span).toFixed(1)} m long`,
      };
    });
}

/** @returns {{ kind: string, pos: number[], text: string }[]} */
export function findVoids(compiled) {
  const def = compiled.world;
  const world = new lib.CollisionWorld(def);
  const nav = new lib.NavGrid(world);
  const main = nav.componentSizes.indexOf(Math.max(...nav.componentSizes));
  const rows = [];

  /** How far down from (x, z) at `top` the next thing is; 0 for the same floor or a wall. */
  const below = (x, top, z) => {
    if (Array.isArray(x)) [x, z] = x;
    const d = world.raycast(x, top + LEVEL, z, 0, -1, 0, DEEP) - LEVEL;
    return d < LEVEL ? 0 : d;
  };
  for (const b of def.boxes) {
    if (b.slope || b.hx < 0.8 || b.hz < 0.8) continue;
    const top = b.y + b.hy;
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    const at = (lx, lz) => [b.x + lx * c + lz * s, b.z - lx * s + lz * c];
    for (const [ax, az, half, out] of [
      [1, 0, b.hz, b.hx],
      [-1, 0, b.hz, b.hx],
      [0, 1, b.hx, b.hz],
      [0, -1, b.hx, b.hz],
    ]) {
      const point = (t, d) => at(ax * (out + d) + az * t, az * (out + d) + ax * t);
      let worst = null;
      let hits = 0;
      const n = Math.max(2, Math.ceil((half * 2) / 0.25));
      for (let k = 0; k < n; k++) {
        const t = -half + ((k + 0.5) * half * 2) / n;
        // on the edge itself: not a slab with something standing on it
        const [ex, ez] = point(t, -0.02);
        if (world.raycast(ex, top + 0.05, ez, 0, 1, 0, 0.5) !== Infinity) continue;
        for (const d of IN) {
          const [x, z] = point(t, d);
          // and a millimeter on and to the side: a ray down exactly on the line where two
          // solids meet slips between them
          const drop = Math.min(
            below(x, top, z),
            below(point(t, d + 0.001), top),
            below(point(t + 0.001, d), top),
          );
          if (drop < DROP) continue;
          // floor again, with room to stand on it, and no drop 10 cm on (a handrail's sloping
          // bar passing the floor's height, with the stair a meter under it, isn't a floor)
          const floorAt = (o) => {
            const [x2, z2] = point(t, o);
            return Math.abs(world.raycast(x2, top + 0.3, z2, 0, -1, 0, 1) - 0.3) <= LEVEL;
          };
          const noDrop = (o) => {
            const [x2, z2] = point(t, o);
            return world.raycast(x2, top + 0.3, z2, 0, -1, 0, 1) <= 0.3 + DROP;
          };
          const roomAt = (o) => {
            const [x2, z2] = point(t, o);
            return world.raycast(x2, top + 0.3, z2, 0, 1, 0, 0.8) === Infinity;
          };
          const over = OVER.find(
            (o) =>
              o > d &&
              (drop === Infinity || o <= CRACK) &&
              floorAt(o) &&
              roomAt(o) &&
              noDrop(o + FOOT),
          );
          if (over === undefined) continue;
          hits++;
          // how wide it is, to the next 2 mm
          let w = d;
          for (
            let [x3, z3] = point(t, w);
            w < over && below(x3, top, z3) >= DROP;
            [x3, z3] = point(t, w)
          )
            w += 0.002;
          if (!worst || drop > worst.drop) worst = { drop, x, z, wide: w };
          break;
        }
      }
      if (!worst) continue;
      // where nobody gets to (a roof, a cupboard's top) it doesn't show
      const n2 = nav.nearest(worst.x, top, worst.z);
      if (
        n2 >= 0 &&
        (top < -1.5 || nav.component[n2] === main) &&
        Math.abs(nav.nodeY(n2) - top) < 0.4 &&
        Math.hypot(nav.nodeX(n2) - worst.x, nav.nodeZ(n2) - worst.z) < 1
      )
        rows.push({
          kind: worst.drop === Infinity ? 'void' : 'crack',
          pos: [worst.x, top, worst.z],
          text: `${Math.round(worst.wide * 1000)} mm wide, ${hits > 1 ? `about ${(hits * 0.25).toFixed(1)} m long` : 'one spot'}${worst.drop === Infinity ? '' : `, ${worst.drop.toFixed(1)} m down`}`,
        });
    }
  }
  // Two slabs' edges along one slit are one problem.
  const seen = [];
  const out = rows.filter((r) => {
    if (
      seen.some(
        (o) =>
          Math.abs(o.pos[1] - r.pos[1]) < 0.2 &&
          Math.hypot(o.pos[0] - r.pos[0], o.pos[2] - r.pos[2]) < 0.6,
      )
    )
      return false;
    seen.push(r);
    return true;
  });

  // Lines of sight out of the spaces below ground.
  const t = def.terrain;
  const isHole = (x, z) => {
    const i = Math.floor((x - t.minX) / t.cellSize);
    const j = Math.floor((z - t.minZ) / t.cellSize);
    return i >= 0 && j >= 0 && i < t.cols && j < t.rows && !!t.holes?.[j * t.cols + i];
  };
  // A stairwell, wide open to the sky: a slit in a ceiling isn't.
  // From just over the street too: a second flight may climb over the one down.
  const sky = (x, z) =>
    [2, 0.6, 0.32].some((y) => world.raycast(x, y, z, 0, -1, 0, DEEP) > y + 0.02);
  const open = (x, z) =>
    [
      [0.5, 0.5],
      [0.5, -0.5],
      [-0.5, 0.5],
      [-0.5, -0.5],
    ].some(([a, b]) => sky(x + a, z + b));
  const dirs = [];
  for (let k = 0; k < 240; k++) {
    const y = 1 - (2 * (k + 0.5)) / 240;
    const r = Math.sqrt(1 - y * y);
    dirs.push([r * Math.cos(k * 2.399963), y, r * Math.sin(k * 2.399963)]);
  }
  const leaks = [];
  const hit = lib.createRayHit();
  for (let j = 0; j < t.rows; j++)
    for (let i = 0; i < t.cols; i++) {
      const x = t.minX + (i + 0.5) * t.cellSize;
      const z = t.minZ + (j + 0.5) * t.cellSize;
      if (!isHole(x, z)) continue;
      const floors = new Set();
      for (const y of [-14, -11, -9.7, -7, -5, -4, -2]) {
        const n = nav.nearest(x, y, z);
        if (n >= 0 && nav.nodeY(n) < -1.5 && Math.hypot(nav.nodeX(n) - x, nav.nodeZ(n) - z) < 1)
          floors.add(n);
      }
      for (const n of floors) {
        const [ox, oy, oz] = [nav.nodeX(n), nav.nodeY(n) + EYE, nav.nodeZ(n)];
        if (leaks.some((l) => Math.hypot(l[0] - ox, l[1] - oy, l[2] - oz) < 4)) continue;
        for (const [dx, dy, dz] of dirs) {
          const d = world.raycast(ox, oy, oz, dx, dy, dz, SIGHT, hit);
          const up = dy > 0 ? -oy / dy : Infinity; // where it reaches the street
          if (d < up + 1 && hit.kind === 'solid') continue; // the street's own slab or curb
          const [sx, sz] = [ox + dx * up, oz + dz * up];
          if (up < 120 && isHole(sx, sz) && open(sx, sz)) continue; // up a stairwell
          if (d < up && hit.kind !== 'solid' && d === Infinity && up >= 120 && dy > 0) continue;
          leaks.push([ox, oy, oz]);
          out.push({
            kind: 'leak',
            pos: [ox, oy, oz],
            text: `looking (${[dx, dy, dz].map((v) => v.toFixed(2)).join(', ')})`,
          });
          break;
        }
      }
    }
  return out;
}

const allVoids = (map) => [...findVoids(lib.compileMap(map, loadPrefabs())), ...findSeen(map)];

export function checkVoids(id) {
  const file = lib
    .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) })
    .get(id);
  return allVoids(standing(file));
}

const KEEP_FILE = new URL('./mapkit/voids-keep.json', import.meta.url);

/**
 * Splits a map's rows into those kept on purpose (voids-keep.json) and the rest; `stale` are
 * the entries that kept nothing.
 * @param {{ kind: string, pos: number[] }[]} rows
 * @param {{ kind: string, area: number[], y?: number[], why: string }[]} keep
 */
export function applyKeep(rows, keep) {
  const hits = keep.map(() => 0);
  const shown = [];
  let kept = 0;
  for (const r of rows) {
    const [x, y, z] = r.pos;
    const k = keep.findIndex(
      (e) =>
        e.kind === r.kind &&
        x >= e.area[0] &&
        z >= e.area[1] &&
        x <= e.area[2] &&
        z <= e.area[3] &&
        (!e.y || (y >= e.y[0] && y <= e.y[1])),
    );
    if (k < 0) shown.push(r);
    else {
      hits[k]++;
      kept++;
    }
  }
  return { rows: shown, kept, stale: keep.filter((_, k) => !hits[k]) };
}

/** The map's entries in voids-keep.json. */
export function keepOf(id) {
  return JSON.parse(readFileSync(KEEP_FILE, 'utf8'))[id] ?? [];
}

/**
 * The gate, for map generators: the voids in a map as written (raw JSON, migrated here), less
 * those kept on purpose.
 */
export function voidsGate(raw, id) {
  const map = lib
    .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: structuredClone(raw) })
    .get(id);
  return applyKeep(allVoids(standing(map)), keepOf(id));
}

const line = (r) => `${r.kind.padEnd(6)} (${r.pos.map((v) => v.toFixed(2)).join(', ')}) ${r.text}`;

/** One line for a gate's result: counts by kind, kept and stale entries. */
export function formatVoids(id, { rows, kept, stale }) {
  const n = (k) => rows.filter((r) => r.kind === k).length;
  const out = [
    `${id}: ${n('void')} voids, ${n('crack')} cracks, ${n('leak')} leaks, ${n('seen')} seen past an edge${kept ? `, ${kept} kept on purpose` : ''}`,
  ];
  for (const e of stale)
    out.push(`  keeps nothing (take it out of voids-keep.json): ${e.kind} [${e.area.join(', ')}]`);
  return out.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const li = args.indexOf('--limit');
  const limit = li >= 0 ? Number(args.splice(li, 2)[1]) : 20;
  const showKept = args.includes('--kept');
  const [id] = args.filter((a) => !a.startsWith('--'));
  if (!id) {
    console.error('usage: node scripts/map-voids.mjs <map> [--limit <n>] [--kept]');
    process.exit(2);
  }
  const all = checkVoids(id);
  const result = applyKeep(all, keepOf(id));
  const list = showKept ? all.filter((r) => !result.rows.includes(r)) : result.rows;
  for (const r of list.slice(0, limit)) console.log(line(r));
  console.log(formatVoids(id, result));
  process.exit(result.rows.length ? 1 : 0);
}
