// A terrain plan's ground: a map's outline, water, levels, banks, ramps and roads as data in,
// heightAt() and the rest out, so a plan sheet and a generator build the same ground. Used by
// the next port map's drafts (scripts/blackwater-plans/), one data file each.
//
// Map meters: x east, z south (north is z = 0). Water lies at y = 0.
//
// A spec holds:
// - size {w, d}; levels {sea, quay, ...}: the ground is `quay` wherever nothing else is.
// - land: the outline, clockwise; sea: [from, to] index ranges of land points facing the sea
//   (inclusive); the rest of the outline is the woods edge, out of bounds, rising past it.
// - basins: polygons of water cut into the land (docks, a canal).
// - plateaus: [{ name, poly, level, bank }]: raised ground, its banks falling at `bank` (rise
//   over run): gentle is walkable grass, over 1 is a cliff no one can climb.
// - slopes: [{ from, area, reach, hTop, hBottom, roll }]: rolling ground falling from plateau
//   `from` over `reach` m, inside `area` (faded over its last 30 m).
// - hills: [{ x, z, r, h }]: grass knolls over the quay level.
// - quays: polylines along which a shore drops sheer (concrete); every other shore is natural.
// - ramps: [{ id, a, b, w }]: cut and filled from a's ground height to b's, walkable sides.
// - grades: [{ id, pts: [[x, z, h], ...], w, mode, bank }]: ground cut down ('cut'), built up
//   ('fill') or both to a line falling from point to point (a rail cutting, an embankment, a
//   gully), w wide at its floor or crest, its sides at `bank` (default 0.3). `square`: it stops
//   dead at its ends (a tunnel's portal) instead of rounding off.
// - tunnels: [{ id, x0, x1, z, floor, room, wagon }]: built by the generator, running along x
//   on the terrain's cells between square-ended grades; sheet and generator only.
// - sites: [{ n, name, kind: 'major' | 'minor', rect: [x0, z0, x1, z1], level, ground, landmark }]:
//   the ground a place will stand on, before the place is picked. A level flattens the rect to
//   it, its edges blending into the ground round it at about 1 in 4. See siteSpacing() and
//   siteFit(): a pad sits on the ground that's there; `earthworks` names a deliberate cut or
//   fill (a yard sunk into a shelf) and why.
// - pads: [{ rect, level, bank }]: level ground that isn't a place of its own (a terrace below a
//   building), laid after the sites, its edges falling to the ground round it at `bank` (default 0.25).
// - rolls: [{ x, z, r, h }]: gentle rises (h > 0) and dips (h < 0) added to whatever ground is
//   there, so a plateau's top isn't a table; a site's pad still flattens its own rect.
// - spacing: { major, minor }: the site rules siteSpacing() checks (default 120 and 40).
// - rails: [{ id, pts }]: a ballast bed in the generator, a track on the sheet.
// - tracks: [{ id, at, heading, y, run, buffers }]: laid track, a buffer stop at each end (or 'start' only) (generator only), see gen-blackwater.
// - roads [{ id, w, pts }], bridges [{ id, a, b, w, jam }], locks [{ id, a, b, w }], boxes,
//   spawn, extract, labels, paveArea, and the sheet's tags and notes: used by the generator and
//   the sheet, not here.

const inPoly = (poly, x, z) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};
const segDist = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
export const lineDist = (pts, x, z, closed = false) => {
  let d = Infinity;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) d = Math.min(d, segDist(x, z, pts[i], pts[(i + 1) % pts.length]));
  return d;
};
/** Distance outside a polygon (0 inside). */
const outside = (poly, x, z) => (inPoly(poly, x, z) ? 0 : lineDist(poly, x, z, true));
/** Distance inside a polygon (0 outside). */
const insideBy = (poly, x, z) => (inPoly(poly, x, z) ? lineDist(poly, x, z, true) : 0);

/**
 * A strip of water (a canal) along a center line, w wide: its polygon, and its two banks as
 * polylines (left of the direction of travel, then right).
 */
export function ribbon(pts, w) {
  const left = [];
  const right = [];
  for (let k = 0; k < pts.length; k++) {
    const p = pts[Math.max(0, k - 1)];
    const q = pts[Math.min(pts.length - 1, k + 1)];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [nx, nz] = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L];
    const r = (v) => Math.round(v * 100) / 100;
    left.push([r(pts[k][0] + (nx * w) / 2), r(pts[k][1] + (nz * w) / 2)]);
    right.push([r(pts[k][0] - (nx * w) / 2), r(pts[k][1] - (nz * w) / 2)]);
  }
  return { poly: [...left, ...right.slice().reverse()], left, right };
}

/** A ramp's climb: even in the middle, eased in at both ends so no sharp sag pokes ground through the road. */
const EASE = 0.15;
function ease(t) {
  const k = 1 / (1 - EASE);
  if (t < EASE) return (k * t * t) / (2 * EASE);
  if (t > 1 - EASE) return 1 - (k * (1 - t) * (1 - t)) / (2 * EASE);
  return k * (t - EASE / 2);
}

export function terrainPlan(spec) {
  const { size, levels, land, basins, plateaus, quays } = spec;
  const slopes = spec.slopes ?? [];
  const hills = spec.hills ?? [];
  const ramps = spec.ramps ?? [];
  const grades = spec.grades ?? [];
  const sites = spec.sites ?? [];
  const rolls = spec.rolls ?? [];
  const pads = spec.pads ?? [];
  const seaEdges = spec.sea.map(([a, b]) => land.slice(a, b + 1));
  // the woods edge: every outline segment not facing the sea
  const woodsEdges = [];
  let run = [];
  for (let k = 0; k <= land.length; k++) {
    const i = k % land.length;
    const j = (k + 1) % land.length;
    const sea = spec.sea.some(([a, b]) => i >= a && j <= b && j > i);
    if (!sea && k < land.length) {
      if (run.length === 0) run.push(land[i]);
      run.push(land[j]);
    } else if (run.length) {
      woodsEdges.push(run);
      run = [];
    }
  }
  if (run.length) woodsEdges.push(run);
  const toLines = (lines, x, z) => Math.min(...lines.map((l) => lineDist(l, x, z)));

  const inBasin = (x, z) => basins.some((b) => inPoly(b, x, z));
  const inLand = (x, z) => inPoly(land, x, z);
  /** Outside the land: 'sea' or 'woods' (out of bounds), by the nearer kind of edge. */
  const outsideKind = (x, z) =>
    woodsEdges.length === 0 || toLines(seaEdges, x, z) <= toLines(woodsEdges, x, z) ? 'sea' : 'woods';
  /** The sea and the basins (beyond the woods edge the land carries on, out of bounds). */
  const isWater = (x, z) => inBasin(x, z) || (!inLand(x, z) && outsideKind(x, z) === 'sea');
  const byName = Object.fromEntries(plateaus.map((p) => [p.name, p]));

  /** Ground height before ramps. */
  function ground(x, z) {
    if (isWater(x, z)) return levels.sea;
    const past = inLand(x, z) ? 0 : lineDist(land, x, z, true);
    let h = levels.quay;
    for (const p of plateaus) h = Math.max(h, p.level - outside(p.poly, x, z) * p.bank);
    for (const s of slopes) {
      const fade = Math.min(1, insideBy(s.area, x, z) / 30);
      if (fade <= 0) continue;
      const d = outside(byName[s.from].poly, x, z);
      if (d >= s.reach) continue;
      const t = (d / s.reach) ** 0.8;
      const roll = (s.roll ?? 1.4) * Math.sin(x / 19 + z / 41) * Math.sin(z / 27 - x / 53) * Math.sin(Math.PI * t);
      const hh = s.hTop + (s.hBottom - s.hTop) * t + roll;
      h = Math.max(h, levels.quay + (hh - levels.quay) * fade);
    }
    for (const k of hills) {
      const u = Math.hypot(x - k.x, z - k.z) / k.r;
      if (u < 1) h = Math.max(h, levels.quay + k.h * Math.cos((u * Math.PI) / 2) ** 2);
    }
    // a natural shore runs down to the sea bed; a quay wall drops sheer
    const toSea = Math.min(toLines(seaEdges, x, z), ...basins.map((b) => lineDist(b, x, z, true)));
    const quay = quays.some((q) => lineDist(q, x, z) < toSea + 4);
    if (!quay && toSea < 16) h = Math.min(h, levels.sea + (toSea / 16) * (levels.quay - levels.sea) * 1.2);
    return h + Math.min(10, past * 0.25);
  }

  /** A grade's height and distance off its line at (x, z). */
  function alongGrade(g, x, z) {
    let best = { d: Infinity, h: 0, past: false };
    const last = g.pts.length - 2;
    for (let k = 0; k <= last; k++) {
      const [ax, az, ah] = g.pts[k];
      const [bx, bz, bh] = g.pts[k + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const raw = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
      const t = Math.max(0, Math.min(1, raw));
      const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
      if (d < best.d) best = { d, h: ah + (bh - ah) * t, past: (k === 0 && raw < 0) || (k === last && raw > 1) };
    }
    // a square end: nothing beyond the line's ends
    if (g.square && best.past) best.d = Infinity;
    return best;
  }

  /** Ground height before ramps, with the grades and (unless `bare`) the site pads worked in. */
  function shaped(x, z, bare = false) {
    let h = ground(x, z);
    if (h <= levels.sea) return h;
    for (const r of rolls) {
      const u = Math.hypot(x - r.x, z - r.z) / r.r;
      if (u < 1) h += r.h * Math.cos((u * Math.PI) / 2) ** 2;
    }
    for (const g of grades) {
      const { d, h: hr } = alongGrade(g, x, z);
      const mode = g.mode ?? 'both';
      if ((mode === 'cut' && h <= hr) || (mode === 'fill' && h >= hr)) continue;
      const half = g.w / 2;
      const side = Math.min(40, Math.abs(hr - h) / (g.bank ?? 0.3));
      if (d > half + side) continue;
      h += (hr - h) * (d <= half ? 1 : 1 - (d - half) / side);
    }
    for (const s of bare ? [] : [...sites, ...pads]) {
      if (s.level == null) continue;
      const [x0, z0, x1, z1] = s.rect;
      const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
      const side = Math.min(30, Math.max(2, Math.abs(s.level - h) / (s.bank ?? 0.25)));
      if (d > side) continue;
      h += (s.level - h) * (d === 0 ? 1 : 1 - d / side);
    }
    return h;
  }

  /** Ground height at (x, z), with the ramps cut and filled into it. */
  function heightAt(x, z) {
    let h = shaped(x, z);
    if (h <= levels.sea) return h;
    for (const r of ramps) {
      const [ax, az] = r.a;
      const [bx, bz] = r.b;
      const dx = bx - ax;
      const dz = bz - az;
      const len2 = dx * dx + dz * dz;
      const t = ((x - ax) * dx + (z - az) * dz) / len2;
      if (t < 0 || t > 1) continue;
      const off = Math.abs((x - ax) * dz - (z - az) * dx) / Math.sqrt(len2);
      const half = r.w / 2;
      r.h0 ??= shaped(ax, az);
      r.h1 ??= shaped(bx, bz);
      const hr = r.h0 + (r.h1 - r.h0) * ease(t);
      // the sides fall away as walkable grass banks (about 1 in 3), however deep the cut or fill
      const side = Math.min(14, Math.max(3, Math.abs(hr - h) * 3));
      if (off > half + side) continue;
      const blend = off <= half ? 1 : 1 - (off - half) / side;
      h = h + (hr - h) * blend;
    }
    return h;
  }

  /** The ground sampled every `cell` m: heights[j][i] at (i · cell, j · cell). */
  function heightGrid(cell = 2) {
    const cols = Math.round(size.w / cell);
    const rows = Math.round(size.d / cell);
    const heights = [];
    for (let j = 0; j <= rows; j++) {
      const row = new Array(cols + 1);
      for (let i = 0; i <= cols; i++) row[i] = Math.round(heightAt(i * cell, j * cell) * 100) / 100;
      heights.push(row);
    }
    return { cell, cols, rows, heights };
  }

  const paveArea = spec.paveArea;
  /** The site whose pad holds (x, z), if any. */
  const siteAt = (x, z) =>
    sites.find(({ rect: [x0, z0, x1, z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  return {
    ...spec,
    slopes,
    hills,
    ramps,
    grades,
    sites,
    rails: spec.rails ?? [],
    dorms: spec.dorms ?? [],
    tunnels: spec.tunnels ?? [],
    tracks: spec.tracks ?? [],
    boxes: spec.boxes ?? [],
    tags: spec.tags ?? [],
    labels: spec.labels ?? [],
    rolls,
    crossings: spec.crossings ?? [],
    bridges: spec.bridges ?? [],
    locks: spec.locks ?? [],
    seaEdges,
    woodsEdges,
    top: Math.max(levels.quay, ...plateaus.map((p) => p.level)),
    inBasin,
    inLand,
    outsideKind,
    isWater,
    /** Paved ground: a site's pad where the plan has sites, else the quays inside paveArea. */
    paved: (x, z) => (sites.length ? !!siteAt(x, z) : !paveArea || inPoly(paveArea, x, z)),
    siteAt,
    heightAt,
    heightGrid,
    /** The ground before any site's pad: what a site should be fitted to, not the reverse. */
    natural: (x, z) => shaped(x, z, true),
  };
}

/** Edge-to-edge distance between two rects [x0, z0, x1, z1]. */
export const rectGap = (a, b) =>
  Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));

/**
 * How a plan's sites sit: every pair closer than its rule (majors `major` m apart edge to edge,
 * a minor `minor` m from any major), and how far the nearest major is from the land's middle.
 */
export function siteSpacing(plan, { major = 120, minor = 40 } = plan.spacing ?? {}) {
  const sites = plan.sites ?? [];
  const fails = [];
  const nearest = {};
  for (let i = 0; i < sites.length; i++)
    for (let j = i + 1; j < sites.length; j++) {
      const a = sites[i];
      const b = sites[j];
      const gap = rectGap(a.rect, b.rect);
      for (const [p, q] of [[a, b], [b, a]])
        if (q.kind === 'major' && gap < (nearest[p.n]?.gap ?? Infinity)) nearest[p.n] = { gap, to: q.n };
      const rule = a.kind === 'major' && b.kind === 'major' ? major : a.kind === 'major' || b.kind === 'major' ? minor : 0;
      if (gap < rule) fails.push({ a: a.n, b: b.n, gap: Math.round(gap), rule });
    }
  // the land's middle: the mean of its dry cells
  let sx = 0, sz = 0, n = 0;
  for (let z = 1; z < plan.size.d; z += 4)
    for (let x = 1; x < plan.size.w; x += 4)
      if (plan.inLand(x, z) && !plan.isWater(x, z)) { sx += x; sz += z; n++; }
  const middle = [Math.round(sx / n), Math.round(sz / n)];
  const m = [middle[0], middle[1], middle[0], middle[1]];
  const fromMiddle = Math.round(Math.min(...sites.filter((s) => s.kind === 'major').map((s) => rectGap(s.rect, m))));
  return { fails, nearest, middle, fromMiddle, rules: { major, minor } };
}

/**
 * How far each site's pad moves the ground under it: the most it cuts into the natural ground
 * and the most it builds up, in meters. Terrain comes first and places follow it (the user's
 * call), so a pad that moves the ground more than `limit` is listed, unless the site names its
 * `earthworks` (a deliberate cut or fill, and why).
 */
export function siteFit(plan, limit = 1.5) {
  const out = [];
  for (const s of plan.sites ?? []) {
    if (s.level == null) continue;
    const [x0, z0, x1, z1] = s.rect;
    let cut = 0, fill = 0;
    for (let x = x0; x <= x1; x += 2)
      for (let z = z0; z <= z1; z += 2) {
        const d = plan.natural(x, z) - s.level;
        cut = Math.max(cut, d);
        fill = Math.max(fill, -d);
      }
    out.push({ n: s.n, cut: Math.round(cut * 10) / 10, fill: Math.round(fill * 10) / 10, earthworks: s.earthworks, over: Math.max(cut, fill) > limit && !s.earthworks });
  }
  return out;
}
