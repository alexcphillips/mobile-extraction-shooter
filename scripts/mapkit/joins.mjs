// Small joinery faults the overlap check's solids can't see (roadmap PN-16, the user's
// notes, 2026-12-10), for scripts/map-overlaps.mjs. Three kinds of row:
//   crack   two of the map's own solid walls or slabs that nearly meet: a gap under GAP
//           between their ends, with nothing in it, or two pieces of one floor a few
//           millimeters off level
//   decor   a drawn-only prefab (wall decor) cut by a floor or ceiling slab
//   inwall  a placed prefab (not rubble or a thing built in) reaching into a wall past its face
// They look at what's drawn, so each node is compiled for its shapes.

/** Gaps between these (m) are cracks: less is hidden (the flush-face fix pulls 2 mm a pass), more is a gap on purpose. */
const GAP = [0.003, 0.03];
/** Pieces of a floor off level by this much show an edge. */
const LEVEL = [0.001, 0.012];
/** How much of the faces must face each other (m): along, and the thin way. */
const FACING = [0.4, 0.04];
/** How far into a slab or a wall something drawn may go. */
const INTO = 0.04;
/** A part no wider than this both ways is a rod, hung through a ceiling on purpose. */
const ROD = 0.08;
const SLAB = 0.6;
/** A drawn floor is no thicker. */
const THIN = 0.06;
/** A skin on a wall is no thicker than this. */
const SKIN = 0.02;
/** The widest slit the flush-face fix opens between two skins: 2 mm off each. */
const PULLS = 0.0045;
const WALL = 0.5;
/** Prefabs built into walls and floors by what they are. */
const BUILT_IN = ['nature', 'rail', 'structure', 'stairs', 'fence', 'vehicle', 'debris'];

/** An upright box's frame: center, unit axes u (its x) and w (its z), half sizes. */
export const frameOf = (s) => {
  const [c, n] = [Math.cos(s.yaw), Math.sin(s.yaw)];
  return {
    x: s.x,
    z: s.z,
    ux: c,
    uz: -n,
    wx: n,
    wz: c,
    hx: s.hx,
    hz: s.hz,
    y0: s.y - s.hy,
    y1: s.y + s.hy,
  };
};

/** A shape's eight corners (a cylinder's bounding box). */
export function corners(s) {
  const r = s.kind === 'cylinder' ? Math.max(s.radius, s.radiusTop) : 0;
  const [hx, hy, hz] = s.kind === 'cylinder' ? [r, s.hy, r] : [s.hx, s.hy, s.hz];
  const [cy, sy, cx, sx, cz, sz] = [s.yaw, s.pitch ?? 0, s.roll ?? 0].flatMap((a) => [
    Math.cos(a),
    Math.sin(a),
  ]);
  const m = [
    [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx],
    [cx * sz, cx * cz, -sx],
    [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx],
  ];
  const out = [];
  for (const a of [-hx, hx])
    for (const b of [-hy, hy])
      for (const d of [-hz, hz])
        out.push(
          [0, 1, 2].map((k) => [s.x, s.y, s.z][k] + m[k][0] * a + m[k][1] * b + m[k][2] * d),
        );
  return out;
}

/** A shape's bounds in a box's frame: [x0, x1], [z0, z1] from its middle, [y0, y1]. */
export function boundsIn(pts, f) {
  const xs = pts.map(([x, , z]) => (x - f.x) * f.ux + (z - f.z) * f.uz);
  const zs = pts.map(([x, , z]) => (x - f.x) * f.wx + (z - f.z) * f.wz);
  const ys = pts.map((p) => p[1]);
  return [xs, zs, ys].map((v) => [Math.min(...v), Math.max(...v)]);
}

/** Items in a grid of 8 m cells by their bounds. */
export function index(items) {
  const cells = new Map();
  const each = (b, fn) => {
    for (let i = Math.floor(b[0] / 8); i <= Math.floor(b[2] / 8); i++)
      for (let j = Math.floor(b[1] / 8); j <= Math.floor(b[3] / 8); j++) fn(`${i},${j}`);
  };
  for (const it of items) each(it.b, (k) => (cells.get(k) ?? cells.set(k, []).get(k)).push(it));
  return (b) => {
    const out = new Set();
    each(b, (k) => {
      for (const it of cells.get(k) ?? [])
        if (it.b[0] <= b[2] && it.b[2] >= b[0] && it.b[1] <= b[3] && it.b[3] >= b[1]) out.add(it);
    });
    return out;
  };
}
const flat = (pts, pad = 0) => [
  Math.min(...pts.map((p) => p[0])) - pad,
  Math.min(...pts.map((p) => p[2])) - pad,
  Math.max(...pts.map((p) => p[0])) + pad,
  Math.max(...pts.map((p) => p[2])) + pad,
];

/** Every drawn upright-or-tilted box and cylinder of a map, with its node. */
export function partsOf(lib, map, prefabs) {
  const parts = [];
  const walk = (nodes, chain, path) =>
    nodes.forEach((n, i) => {
      const p = [...path, i];
      if (n.type === 'group') return walk(n.nodes, [...chain, n], p);
      let tree = [n];
      for (let k = chain.length - 1; k >= 0; k--) tree = [{ ...chain[k], nodes: tree }];
      let made;
      try {
        made = lib.compileNodes(tree, prefabs, map.colors ?? {});
      } catch {
        return;
      }
      const isPrefab = n.type === 'prefab';
      n = { ...n, node: n };
      const solid = isPrefab ? made.boxes.length + made.ramps.length > 0 : n.collide !== false;
      for (const s of made.shapes) {
        if (s.kind !== 'box' && s.kind !== 'cylinder') continue;
        const pts = corners(s);
        parts.push({ n, path: p, chain, s, pts, solid, isPrefab, b: flat(pts), f: frameOf(s) });
      }
    });
  walk(map.nodes, [], []);
  return parts;
}

/**
 * @param {any} lib the shared package
 * @param {any} map the loaded map
 * @param {Map<string, any>} prefabs
 */
export function joinRows(lib, map, prefabs, parts = partsOf(lib, map, prefabs)) {
  const near = index(parts);
  const upright = (q) =>
    q.s.kind === 'box' && Math.abs(q.s.pitch ?? 0) < 1e-6 && Math.abs(q.s.roll ?? 0) < 1e-6;
  const own = parts.filter((q) => !q.isPrefab && q.solid && upright(q) && !q.n.invisible);
  for (const q of own) {
    const h = q.f.y1 - q.f.y0;
    q.slab = h <= SLAB && Math.min(q.f.hx, q.f.hz) * 2 >= 1;
    q.wall =
      h >= 0.8 && Math.min(q.f.hx, q.f.hz) * 2 <= WALL && Math.max(q.f.hx, q.f.hz) * 2 >= 0.6;
  }
  const built = new Set(own.filter((q) => q.slab || q.wall));
  // Floors drawn and not solid (paving): laid beside each other, they crack the same way.
  const drawn = new Set(
    parts.filter(
      (q) =>
        !q.isPrefab &&
        !q.solid &&
        upright(q) &&
        !q.n.invisible &&
        q.f.y1 - q.f.y0 <= THIN &&
        Math.min(q.f.hx, q.f.hz) * 2 >= 1,
    ),
  );
  const r2 = (v) => Math.round(v * 100) / 100;
  const at = (x, y, z) => `${r2(x)}, ${r2(y)}, ${r2(z)}`;
  const rows = [];
  const seen = new Map();
  const push = (kind, a, b, where, depth, push) => {
    const key = `${kind}|${[a.path.join('.'), b.path.join('.')].sort().join('|')}`;
    const old = seen.get(key);
    if (old && old.depth >= depth) return;
    const row = { kind, a: a.path, b: b.path, at: where, depth, ...(push && { push }) };
    if (old) return void Object.assign(old, row);
    seen.set(key, row);
    rows.push(row);
  };
  const inside = ([x, y, z]) => {
    for (const q of near([x, z, x, z])) {
      if (!upright(q)) continue;
      const [dx, dz] = [x - q.f.x, z - q.f.z];
      if (
        Math.abs(dx * q.f.ux + dz * q.f.uz) < q.f.hx &&
        Math.abs(dx * q.f.wx + dz * q.f.wz) < q.f.hz &&
        y > q.f.y0 &&
        y < q.f.y1
      )
        return true;
    }
    return false;
  };

  /** Whether a floor's crack here is hidden: in something, or under a layer over it. */
  const roads = (map.roads ?? []).map((r) => [r.width / 2, r.points]);
  const covered = (x, y, z) =>
    [0, 0.012, 0.03].some((d) => inside([x, y + d, z])) ||
    roads.some(([half, pts]) =>
      pts.slice(1).some(([bx, bz], i) => {
        const [ax, az] = pts[i];
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - ax - t * dx, z - az - t * dz) < half;
      }),
    );

  for (const a of built) {
    for (const b of near([a.b[0] - 0.05, a.b[1] - 0.05, a.b[2] + 0.05, a.b[3] + 0.05])) {
      if (a === b || !built.has(b) || a.slab !== b.slab) continue;
      const turn = Math.abs(Math.sin(2 * (a.s.yaw - b.s.yaw)));
      if (turn > 0.002) continue;
      const [bx, bz, by] = boundsIn(b.pts, a.f);
      const lapY = Math.min(a.f.y1, by[1]) - Math.max(a.f.y0, by[0]);
      for (const [end, side, he, hs] of [
        [bx, bz, a.f.hx, a.f.hz],
        [bz, bx, a.f.hz, a.f.hx],
      ]) {
        const gap = end[0] - he; // b beyond a's + end (the other end is b's turn at a)
        const lap = Math.min(hs, side[1]) - Math.max(-hs, side[0]);
        const mid = (Math.min(hs, side[1]) + Math.max(-hs, side[0])) / 2;
        const spot = (e, y) => {
          const [lx, lz] = end === bx ? [e, mid] : [mid, e];
          return [a.f.x + lx * a.f.ux + lz * a.f.wx, y, a.f.z + lx * a.f.uz + lz * a.f.wz];
        };
        const wide = a.slab
          ? lap >= FACING[0] && lapY >= FACING[1]
          : lap >= FACING[1] && lapY >= FACING[0];
        if (!wide) continue;
        if (gap > GAP[0] && gap < GAP[1]) {
          const ys = Math.max(a.f.y0, by[0]);
          const p = [0.15, 0.5, 0.85].map((t) => spot(he + gap / 2, ys + lapY * t));
          const open = p.find((q) => !inside(q));
          if (open) push('crack', a, b, at(...open), gap);
        } else if (a.slab && Math.abs(gap) <= GAP[0] && a.s.color === b.s.color) {
          const step = Math.abs(a.f.y1 - by[1]);
          const top = spot(he, Math.max(a.f.y1, by[1]) + 0.005);
          if (step > LEVEL[0] && step < LEVEL[1] && !inside(top))
            push('crack', a, b, at(...top), step);
        }
      }
    }
  }

  // Drawn floors: a hairline between two with nothing drawn over it. Looked for along the
  // whole edge, as another layer (or a road, which isn't a shape) may hide part of it.
  for (const a of drawn) {
    for (const b of near([a.b[0] - 0.05, a.b[1] - 0.05, a.b[2] + 0.05, a.b[3] + 0.05])) {
      if (a === b || !drawn.has(b) || Math.abs(a.f.y1 - b.f.y1) > LEVEL[1]) continue;
      if (Math.abs(Math.sin(2 * (a.s.yaw - b.s.yaw))) > 0.002) continue;
      const [bx, bz] = boundsIn(b.pts, a.f);
      for (const [end, side, he, hs] of [
        [bx, bz, a.f.hx, a.f.hz],
        [bz, bx, a.f.hz, a.f.hx],
      ]) {
        const gap = end[0] - he;
        const [from, to] = [Math.max(-hs, side[0]), Math.min(hs, side[1])];
        if (to - from < FACING[0] || gap <= GAP[0] || gap >= GAP[1]) continue;
        const y = Math.min(a.f.y1, b.f.y1) - 0.001;
        for (let k = 0; k < 16; k++) {
          const t = from + ((k + 0.5) / 16) * (to - from);
          const [lx, lz] = end === bx ? [he + gap / 2, t] : [t, he + gap / 2];
          const [x, z] = [a.f.x + lx * a.f.ux + lz * a.f.wx, a.f.z + lx * a.f.uz + lz * a.f.wz];
          if (covered(x, y, z)) continue;
          push('crack', a, b, at(x, y, z), gap);
          break;
        }
      }
    }
  }

  // Wall skins (linings.mjs): two of one color side by side on a wall with a hairline up between them.
  // Even 2 mm shows here, as the wall behind is another color (the user's notes, 2027-01-02).
  const skins = parts.filter(
    (q) =>
      !q.isPrefab &&
      !q.solid &&
      upright(q) &&
      !q.n.invisible &&
      Math.min(q.f.hx, q.f.hz) * 2 <= SKIN &&
      q.f.y1 - q.f.y0 >= 0.5 &&
      Math.max(q.f.hx, q.f.hz) * 2 >= 0.3,
  );
  const nearSkin = index(skins);
  for (const a of skins) {
    const long = a.f.hx > a.f.hz;
    for (const b of nearSkin([a.b[0] - 0.05, a.b[1] - 0.05, a.b[2] + 0.05, a.b[3] + 0.05])) {
      if (a === b || a.s.color !== b.s.color) continue;
      if (Math.abs(Math.sin(a.s.yaw - b.s.yaw)) > 0.002 && Math.abs(Math.cos(a.s.yaw - b.s.yaw)) > 0.002) continue;
      const [bx, bz, by] = boundsIn(b.pts, a.f);
      const [along, across, he, ht] = long ? [bx, bz, a.f.hx, a.f.hz] : [bz, bx, a.f.hz, a.f.hx];
      if (Math.abs(across[0] + ht) > 0.002 || Math.abs(across[1] - ht) > 0.002) continue;
      const gap = along[0] - he;
      const lap = Math.min(a.f.y1, by[1]) - Math.max(a.f.y0, by[0]);
      if (gap <= 0.0005 || gap > PULLS || lap < 0.3) continue;
      const e = he + gap / 2;
      const [lx, lz] = long ? [e, 0] : [0, e];
      const y = Math.max(a.f.y0, by[0]) + lap / 2;
      const p = [a.f.x + lx * a.f.ux + lz * a.f.wx, y, a.f.z + lx * a.f.uz + lz * a.f.wz];
      if (!inside(p)) push('crack', a, b, at(...p), gap);
    }
  }

  // Each placed prefab's middle.
  const middles = new Map();
  const bounds = new Map();
  for (const q of parts) {
    if (!q.isPrefab) continue;
    const b = bounds.get(q.n) ?? bounds.set(q.n, [...q.b]).get(q.n);
    for (const k of [0, 1]) b[k] = Math.min(b[k], q.b[k]);
    for (const k of [2, 3]) b[k] = Math.max(b[k], q.b[k]);
  }
  for (const [n, b] of bounds) middles.set(n, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]);

  for (const q of parts) {
    if (!q.isPrefab) continue;
    const tags = prefabs.get(q.n.prefab)?.tags ?? [];
    if (tags.some((t) => BUILT_IN.includes(t))) continue;
    for (const t of near(q.b)) {
      if (!built.has(t)) continue;
      const [bx, bz, by] = boundsIn(q.pts, t.f);
      const lx = Math.min(t.f.hx, bx[1]) - Math.max(-t.f.hx, bx[0]);
      const lz = Math.min(t.f.hz, bz[1]) - Math.max(-t.f.hz, bz[0]);
      const ly = Math.min(t.f.y1, by[1]) - Math.max(t.f.y0, by[0]);
      if (lx < 0.02 || lz < 0.02 || ly < 0.02) continue;
      const rod = bx[1] - bx[0] <= ROD && bz[1] - bz[0] <= ROD;
      const c = at((q.b[0] + q.b[2]) / 2, (by[0] + by[1]) / 2, (q.b[1] + q.b[3]) / 2);
      if (t.slab && !q.solid && !rod && ly > INTO) push('decor', q, t, c, ly);
      if (t.wall) {
        // Out on the side its middle is on.
        const thinX = t.f.hx < t.f.hz;
        const [span, h] = thinX ? [bx, t.f.hx] : [bz, t.f.hz];
        const [mx, mz] = middles.get(q.n);
        const [dx, dz] = [mx - t.f.x, mz - t.f.z];
        const [ax, az] = thinX ? [t.f.ux, t.f.uz] : [t.f.wx, t.f.wz];
        const side = dx * ax + dz * az < 0 ? -1 : 1;
        const into = side > 0 ? h - span[0] : span[1] + h;
        if (into > INTO && Math.max(ly, thinX ? lz : lx) > 0.1)
          push('inwall', q, t, c, into, { q, dir: [side * ax, side * az] });
      }
    }
  }
  return rows;
}

/** Furniture no further than this into a wall is stood out from it; more wants a look. */
const STAND_OUT = 0.16;
/**
 * For map generators (mapkit/generated.mjs): stands each placed prefab that reaches into a
 * wall out of it, to its face, in place. Returns how many it moved; what's left (between two
 * walls, or too deep) the overlap check lists.
 */
export function standOut(lib, map, prefabs) {
  const moved = new Map();
  const rows = joinRows(lib, map, prefabs).filter((r) => r.kind === 'inwall');
  for (const { depth, push } of rows) {
    if (depth > STAND_OUT) continue;
    const { node } = push.q.n;
    if (push.q.chain.some((g) => g.pitch || g.roll)) continue;
    const yaw = push.q.chain.reduce((a, g) => a + (g.yaw ?? 0), 0) * (Math.PI / 180);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const by = depth + 0.005;
    const [dx, dz] = [push.dir[0] * by, push.dir[1] * by];
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const key = `${[dx, dz].map((v) => Math.sign(r3(v)))}`;
    if (moved.get(node)?.has(key)) continue; // a wall in two pieces: out of it once
    moved.set(node, (moved.get(node) ?? new Set()).add(key));
    node.pos = [r3(node.pos[0] + dx * c - dz * s), node.pos[1], r3(node.pos[2] + dx * s + dz * c)];
  }
  return moved.size;
}
