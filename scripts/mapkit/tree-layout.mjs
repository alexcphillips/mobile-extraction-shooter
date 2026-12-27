// Lays a plan's trees by a fixed rule inside the forest it draws (docs/features/environment.md):
// the plan draws the forest's outline, zones inside it (each with a density and a mix of kinds)
// and clearings cut out of it; roads, ramps, trails, rails, places, the spawn, water and ground
// too steep to walk are cleared by rule. Trees fall in groups with gaps between them (a slow
// noise thins and thickens each zone), never on a grid. The same plan gives the same trees on
// every build: everything comes from hashes of position and the forest's own seed, so nothing
// else in the map reshuffles it. Landmarks, edges and anything that matters as cover are placed
// by hand on top, not here.

/**
 * Each density's grid step (m) and the share of its points kept before the noise thins them
 * into groups; on average a dense zone has a tree per ~10 m² of open ground, medium ~20, sparse ~75.
 */
export const SPACING = { dense: 2.8, medium: 3.8, sparse: 6 };
const KEEP = { dense: 1, medium: 0.9, sparse: 0.6 };

/** The kinds in each mix, as [kind, weight]; a kind is a prefab id without its variant number. */
export const MIXES = {
  spruce: [['tree-spruce', 78], ['tree-pine', 8], ['tree-dead', 4], ['tree-seedling-pine', 10]],
  pine: [['tree-pine', 70], ['tree-spruce', 10], ['tree-birch', 6], ['tree-seedling-pine', 14]],
  birch: [['tree-birch', 72], ['tree-pine', 8], ['tree-seedling-broadleaf', 20]],
  mixed: [['tree-pine', 34], ['tree-spruce', 24], ['tree-birch', 18], ['tree-oak', 6], ['tree-dead', 4], ['tree-seedling-pine', 7], ['tree-seedling-broadleaf', 7]],
  oak: [['tree-oak', 45], ['tree-birch', 30], ['tree-seedling-broadleaf', 25]],
  burned: [['tree-dead', 82], ['tree-seedling-pine', 18]],
};
/** How many variants each kind has (tree-pine-1 .. tree-pine-3); seedlings have none. */
export const VARIANTS = { 'tree-pine': 3, 'tree-spruce': 2, 'tree-birch': 2, 'tree-oak': 1, 'tree-dead': 2 };

/**
 * Low growth laid by rule stays under LOW_MAX m at any scale it's given: it doesn't collide, so
 * anything taller would hide a crouched body where nobody can see or shoot. Each piece's height at
 * scale 1 (the test checks these against the prefabs); taller pieces are for hand placing only.
 */
export const LOW_MAX = 1;
export const LOW_H = {
  'tree-seedling-pine': 0.8, 'tree-seedling-broadleaf': 0.7, 'fern-clump-1': 0.61,
  'bush-juniper-1': 0.89, 'shrub-low-1': 1.02,
};
const capScale = (prefab, s) => (LOW_H[prefab] ? Math.min(s, Math.floor((LOW_MAX / LOW_H[prefab]) * 100) / 100) : s);

/** No two trunks closer than this, m. */
const MIN_GAP = 1.6;

/** How far each thing is kept clear of trees, past its own edge, m. */
export const CLEAR = { road: 5, ramp: 3, trail: 1.5, rail: 5, site: 10, building: 4, spawn: 14, steep: 0 };

// murmur3's finalizer over the cell and the seed, so nearby cells and seeds don't correlate
const hash = (x, y, s) => {
  let h = Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca77) ^ Math.imul((s | 0) + 0x632be5ab, 0xc2b2ae3d);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** Smooth value noise, 0..1, over cells of `size` m. */
function noise(x, z, size, seed) {
  const gx = x / size, gz = z / size, i = Math.floor(gx), j = Math.floor(gz);
  const fx = gx - i, fz = gz - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const v = (a, b) => hash(i + a, j + b, seed);
  return (v(0, 0) * (1 - sx) + v(1, 0) * sx) * (1 - sz) + (v(0, 1) * (1 - sx) + v(1, 1) * sx) * sz;
}
export function inPoly(pts, x, z) {
  let inside = false;
  for (let k = 0, m = pts.length - 1; k < pts.length; m = k++) {
    const [xi, zi] = pts[k], [xj, zj] = pts[m];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}
const nearLine = (pts, x, z, d) => pts.some((p, k) => k > 0 && segDist(x, z, pts[k - 1], p) < d);
const inRect = ([x0, z0, x1, z1], x, z, m) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;

/** A plan's spawns: a pool (`spawns`), or the one (`spawn`). */
const spawnsOf = (P) => P.spawns ?? (P.spawn ? [P.spawn] : []);

/**
 * Why a point can't hold a tree, or null if it can. Used by the layout and by the check that
 * hand-placed trees keep to the same rules. A site under the ground names what it keeps clear on
 * top (`treesClear`, rects, their margins included) in place of its whole rect.
 */
export function blocked(P, x, z) {
  if (!P.inLand(x, z) || P.isWater(x, z)) return 'water';
  for (const r of P.roads) if (nearLine(r.pts, x, z, r.w / 2 + CLEAR.road)) return 'road';
  for (const r of P.ramps) if (nearLine([r.a, r.b], x, z, r.w / 2 + CLEAR.ramp)) return 'ramp';
  for (const t of P.trails ?? []) if (nearLine(t.pts, x, z, t.w / 2 + CLEAR.trail)) return 'trail';
  for (const r of P.rails) if (nearLine(r.pts, x, z, CLEAR.rail)) return 'rail';
  for (const s of P.sites) if (s.treesClear ? s.treesClear.some((r) => inRect(r, x, z, 0)) : inRect(s.rect, x, z, CLEAR.site)) return 'place';
  for (const b of P.buildings ?? []) if (inRect(b.rect, x, z, CLEAR.building)) return 'building';
  if (spawnsOf(P).some((s) => Math.hypot(x - s.x, z - s.z) < (s.clear ?? CLEAR.spawn))) return 'spawn';
  for (const c of P.clearings ?? []) if (inPoly(c.poly, x, z)) return 'clearing';
  // the landmarks placed by hand, and the walls the plan draws, stand in their own space
  for (const m of P.woodMarks ?? []) {
    if (m.x != null && Math.hypot(x - m.x, z - m.z) < (m.clear ?? 7)) return 'landmark';
    if ([m.line, m.line2].some((ln) => ln && nearLine(ln, x, z, 2.5))) return 'landmark';
  }
  // ground too steep to walk: the trunk would stand on a cliff
  const d = 1.2, gx = (P.heightAt(x + d, z) - P.heightAt(x - d, z)) / (2 * d), gz = (P.heightAt(x, z + d) - P.heightAt(x, z - d)) / (2 * d);
  if (Math.hypot(gx, gz) > 0.75) return 'steep';
  return null;
}

/** The zone a point falls in: the last drawn zone containing it, else the forest's default. */
const zoneAt = (F, x, z) => [...(F.zones ?? [])].reverse().find((zn) => inPoly(zn.poly, x, z)) ?? F;

/**
 * The trees: [{ prefab, x, z, yaw, scale, zone }]. `F` is the plan's forest:
 * { seed, poly, density, mix, zones: [{ id, poly, density, mix }] }.
 */
export function layTrees(P) {
  const F = P.forest;
  if (!F) return [];
  // no two trunks closer than MIN_GAP, across every density's grid: a spatial hash of 2 m cells
  const taken = new Map();
  const key = (i, j) => i * 100003 + j;
  const crowded = (x, z) => {
    const [ci, cj] = [Math.floor(x / 2), Math.floor(z / 2)];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
      for (const [tx, tz] of taken.get(key(ci + a, cj + b)) ?? []) if (Math.hypot(tx - x, tz - z) < MIN_GAP) return true;
    return false;
  };
  const take = (x, z) => {
    const k = key(Math.floor(x / 2), Math.floor(z / 2));
    if (!taken.has(k)) taken.set(k, []);
    taken.get(k).push([x, z]);
  };
  const xs = F.poly.map((p) => p[0]), zs = F.poly.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const trees = [];
  // each density lays its own grid, so a zone's spacing is its own; a point is kept only where
  // the zone it falls in has that density
  for (const density of Object.keys(SPACING)) {
    const step = SPACING[density];
    for (let j = 0; z0 + j * step <= z1; j++)
      for (let i = 0; x0 + i * step <= x1; i++) {
        const sd = F.seed + density.length * 7919;
        const x = x0 + (i + 0.15 + hash(i, j, sd) * 0.7) * step;
        const z = z0 + (j + 0.15 + hash(i, j, sd + 1) * 0.7) * step;
        if (!inPoly(F.poly, x, z)) continue;
        const zn = zoneAt(F, x, z);
        if ((zn.density ?? F.density) !== density) continue;
        // groups and gaps: a slow noise over ~30 m thins the zone in places and fills it in others
        const n = noise(x, z, 30, F.seed) * 0.75 + noise(x, z, 9, F.seed + 3) * 0.25;
        const keep = Math.min(1, KEEP[density] * Math.max(0, Math.min(1.6, (n - 0.12) * 2.1)));
        if (hash(i, j, sd + 2) >= keep) continue;
        if (blocked(P, x, z) || crowded(x, z)) continue;
        take(x, z);
        const mix = MIXES[zn.mix ?? F.mix];
        let r = hash(i, j, sd + 3) * mix.reduce((a, [, w]) => a + w, 0), kind = mix[0][0];
        for (const [k, w] of mix) if ((r -= w) < 0) { kind = k; break; }
        const v = VARIANTS[kind];
        const prefab = v ? `${kind}-${1 + Math.floor(hash(i, j, sd + 4) * v)}` : kind;
        const scale = capScale(prefab, Math.round((0.8 + hash(i, j, sd + 5) * 0.45) * 100) / 100);
        const yaw = Math.round(hash(i, j, sd + 6) * 360);
        trees.push({ prefab, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, yaw, scale, zone: zn.id ?? 'forest' });
      }
  }
  return trees;
}

/**
 * What each mix grows under its trees, as [prefab, weight], and the ground area per piece
 * (m²) on average: low foliage only, ferns, junipers and shrubs. Logs, rocks and thickets that
 * matter as cover are placed by hand, never here.
 */
export const UNDER = {
  spruce: { per: 35, kinds: [['fern-clump-1', 3], ['bush-juniper-1', 1]] }, // a dark floor: little grows
  pine: { per: 13, kinds: [['bush-juniper-1', 5], ['fern-clump-1', 3], ['shrub-low-1', 1]] },
  birch: { per: 11, kinds: [['fern-clump-1', 5], ['shrub-low-1', 2]] },
  mixed: { per: 14, kinds: [['fern-clump-1', 4], ['bush-juniper-1', 3], ['shrub-low-1', 2]] },
  oak: { per: 20, kinds: [['shrub-low-1', 3], ['fern-clump-1', 2]] },
  burned: { per: 30, kinds: [['fern-clump-1', 3], ['shrub-low-1', 1]] }, // regrowth among the snags
};
/** Ground clutter in every forest zone and its clearings: m² per piece, and the pieces. */
export const CLUTTER = { per: 5, kinds: [['clutter-grass-1', 3], ['clutter-grass-2', 3], ['clutter-twigs-1', 2]] };
/** The forest floor's paint under each mix: needles under conifers, leaf litter under broadleaves. */
/** (A burned stand's floor is ash all through, its sparse gaps included.) */
export const FLOOR = { spruce: 'needles', pine: 'needles', birch: 'litter', oak: 'litter', burned: 'ash' };

const pick = (kinds, r) => {
  let left = r * kinds.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of kinds) if ((left -= w) < 0) return k;
  return kinds[0][0];
};

/**
 * Low pieces laid by rule on a jittered grid inside the forest, kept off the trees' trunks:
 * `kindsAt(x, z)` gives { per, kinds } for a point (or null to leave it bare), `clear` lets a
 * point through a clearing (clutter grows there, bushes don't).
 */
function layLow(P, trees, seed, step, kindsAt, { clear = false, trunk = 1.2 } = {}) {
  const F = P.forest;
  const xs = F.poly.map((p) => p[0]), zs = F.poly.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const near = new Map();
  for (const t of trees) {
    const k = Math.floor(t.x / 4) * 100003 + Math.floor(t.z / 4);
    if (!near.has(k)) near.set(k, []);
    near.get(k).push(t);
  }
  const onTrunk = (x, z) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
      for (const t of near.get((Math.floor(x / 4) + a) * 100003 + Math.floor(z / 4) + b) ?? []) if (Math.hypot(t.x - x, t.z - z) < trunk) return true;
    return false;
  };
  const out = [];
  for (let j = 0; z0 + j * step <= z1; j++)
    for (let i = 0; x0 + i * step <= x1; i++) {
      const x = x0 + (i + 0.1 + hash(i, j, seed) * 0.8) * step;
      const z = z0 + (j + 0.1 + hash(i, j, seed + 1) * 0.8) * step;
      if (!inPoly(F.poly, x, z)) continue;
      const set = kindsAt(x, z);
      if (!set) continue;
      // groups and gaps, on their own noise, so the undergrowth doesn't follow the trees'
      const n = noise(x, z, 18, seed) * 0.7 + noise(x, z, 6, seed + 5) * 0.3;
      const keep = Math.min(1, ((step * step) / set.per) * Math.max(0, (n - 0.2) * 2));
      if (hash(i, j, seed + 2) >= keep) continue;
      const why = blocked(P, x, z);
      if ((why && !(clear && why === 'clearing')) || onTrunk(x, z)) continue;
      const prefab = pick(set.kinds, hash(i, j, seed + 3));
      out.push({
        prefab,
        x: Math.round(x * 100) / 100,
        z: Math.round(z * 100) / 100,
        yaw: Math.round(hash(i, j, seed + 4) * 360),
        scale: capScale(prefab, Math.round((0.75 + hash(i, j, seed + 6) * 0.5) * 100) / 100),
      });
    }
  return out;
}

/** The forest's undergrowth: low foliage by each zone's mix (UNDER), never in a clearing. */
export function layUnder(P, trees) {
  const F = P.forest;
  if (!F) return [];
  return layLow(P, trees, F.seed + 101, 2.2, (x, z) => UNDER[zoneAt(F, x, z).mix ?? F.mix]);
}

/** Ground clutter across the forest and its clearings (CLUTTER): drawn only, no effect on play. */
export function layClutter(P, trees) {
  const F = P.forest;
  if (!F) return [];
  return layLow(P, trees, F.seed + 202, 1.6, () => CLUTTER, { clear: true, trunk: 0.6 });
}

/**
 * The forest floor's paint at a point: needles, leaf litter or forest earth by its zone's mix
 * (a mixed zone patches needles and litter by a slow noise; a sparse zone leaves grass between
 * its patches), or null where the forest doesn't reach or the ground is cleared.
 */
export function floorAt(P, x, z) {
  const F = P.forest;
  if (!F || !inPoly(F.poly, x, z) || blocked(P, x, z)) return null;
  const zn = zoneAt(F, x, z);
  const n = noise(x, z, 22, F.seed + 303);
  const mix = zn.mix ?? F.mix;
  if ((zn.density ?? F.density) === 'sparse' && mix !== 'burned' && n < 0.45) return null;
  return FLOOR[mix] ?? (n < 0.5 ? 'needles' : 'litter');
}

/**
 * Where an edge piece may stand: closer in than the trees are let (blocked), but still off the
 * road, the ramp, the rail, the place, the spawn and the water themselves.
 */
function tight(P, x, z) {
  if (!P.inLand(x, z) || P.isWater(x, z)) return true;
  if (P.roads.some((r) => nearLine(r.pts, x, z, r.w / 2 + 1.5))) return true;
  if (P.ramps.some((r) => nearLine([r.a, r.b], x, z, r.w / 2 + 1))) return true;
  if ((P.trails ?? []).some((t) => nearLine(t.pts, x, z, t.w / 2 + 0.5))) return true;
  if (P.rails.some((r) => nearLine(r.pts, x, z, 3))) return true;
  if (P.sites.some((st) => st.treesClear ? st.treesClear.some((r) => inRect(r, x, z, 0)) : inRect(st.rect, x, z, 2)) || (P.buildings ?? []).some((b) => inRect(b.rect, x, z, 2))) return true;
  if (spawnsOf(P).some((s) => Math.hypot(x - s.x, z - s.z) < Math.min(s.clear ?? 8, 8))) return true;
  if ((P.clearings ?? []).some((c) => inPoly(c.poly, x, z))) return true;
  return blocked(P, x, z) === 'landmark' || blocked(P, x, z) === 'steep';
}

/** What feathers a forest's edge out into the open: seedlings, shrubs, junipers, ferns. */
export const EDGE = { per: 9, kinds: [['tree-seedling-pine', 2], ['tree-seedling-broadleaf', 2], ['shrub-low-1', 2], ['bush-juniper-1', 2], ['fern-clump-1', 2]] };
const EDGE_BAND = 4; // m out from where the trees stop

/**
 * The forest's edges: low growth laid by rule in a band where the trees stop, along every
 * road verge, round every place and along the forest's own outline, so the woods thin out into
 * the open instead of stopping at a line.
 */
export function layEdge(P) {
  const F = P.forest;
  if (!F) return [];
  const xs = F.poly.map((p) => p[0]), zs = F.poly.map((p) => p[1]);
  const pad = EDGE_BAND + 2;
  const [x0, x1, z0, z1] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad];
  const wooded = (x, z) => inPoly(F.poly, x, z) && !blocked(P, x, z);
  const seed = F.seed + 404, step = 2;
  const out = [];
  for (let j = 0; z0 + j * step <= z1; j++)
    for (let i = 0; x0 + i * step <= x1; i++) {
      const x = x0 + (i + 0.1 + hash(i, j, seed) * 0.8) * step;
      const z = z0 + (j + 0.1 + hash(i, j, seed + 1) * 0.8) * step;
      if (wooded(x, z) || tight(P, x, z)) continue;
      // within the band: the forest is that close in one of eight directions
      let d = Infinity;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        for (const r of [1.5, 3, EDGE_BAND]) if (r < d && wooded(x + Math.cos(a) * r, z + Math.sin(a) * r)) d = r;
      }
      if (d === Infinity) continue;
      // thicker against the trees, thinning out into the open
      const keep = Math.min(1, ((step * step) / EDGE.per) * (1.4 - d / EDGE_BAND) * (0.6 + noise(x, z, 12, seed) * 0.8));
      if (hash(i, j, seed + 2) >= keep) continue;
      const prefab = pick(EDGE.kinds, hash(i, j, seed + 3));
      out.push({
        prefab,
        x: Math.round(x * 100) / 100,
        z: Math.round(z * 100) / 100,
        yaw: Math.round(hash(i, j, seed + 4) * 360),
        scale: capScale(prefab, Math.round((0.7 + hash(i, j, seed + 6) * 0.5) * 100) / 100),
      });
    }
  return out;
}
