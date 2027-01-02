// Who can watch what on a plan sheet, before anything is built: each room's best watching spot, and what
// one named spot sees. A plan is flat: it counts what blocks a standing eye, not heights. Used by the
// bank plans (scripts/calder-bank-plan.mjs and scripts/downtown-bank-plan.mjs, --watch).
//
//   watcher(tall)   `tall` the rects [x0, z0, x1, z1] that block a standing eye
//     .sees(a, b)               whether nothing stands between two spots [x, z]
//     .spots(room)              the open floor of a plan room, on a 1 m grid, less what is cut out of it (`minus`)
//     .best(room, targets)      its spot that sees the most targets: { sees, share, at }
//     .together(room, targets)  the share of its spots that see every target at once
//   walk(foot, block, a, b)   how far it is on foot from a to b

const within = ([x, z], [a, b, c, d]) => x > a && x < c && z > b && z < d;

export function watcher(tall) {
  const sees = ([x0, z0], [x1, z1]) => {
    const [dx, dz] = [x1 - x0, z1 - z0];
    return !tall.some(([a, b, c, d]) => {
      let [lo, hi] = [0, 1];
      for (const [p, v, m, n] of [[x0, dx, a, c], [z0, dz, b, d]]) {
        if (Math.abs(v) < 1e-9) {
          if (p <= m || p >= n) return false;
          continue;
        }
        const [t0, t1] = v > 0 ? [(m - p) / v, (n - p) / v] : [(n - p) / v, (m - p) / v];
        [lo, hi] = [Math.max(lo, t0), Math.min(hi, t1)];
      }
      return hi - lo > 1e-6;
    });
  };
  const spots = (r) => {
    const out = [];
    for (let x = r.rect[0] + 0.5; x < r.rect[2]; x += 1)
      for (let z = r.rect[1] + 0.5; z < r.rect[3]; z += 1) if (!r.things.some((t) => within([x, z], t.rect)) && !(r.minus ?? []).some((m) => within([x, z], m))) out.push([x, z]);
    return out;
  };
  const best = (r, targets) => {
    const all = spots(r);
    return all
      .map((at) => ({ at, sees: targets.filter((t) => sees(at, t)).length }))
      .sort((p, q) => q.sees - p.sees)
      .slice(0, 12)
      .map((p) => ({ ...p, share: Math.round((100 * all.filter((s) => sees(p.at, s)).length) / all.length) }))
      .sort((p, q) => q.sees - p.sees || q.share - p.share)[0];
  };
  const together = (r, targets) => {
    const all = spots(r);
    return Math.round((100 * all.filter((s) => targets.every((t) => sees(s, t))).length) / all.length);
  };
  return { sees, spots, best, together };
}

/** How far it is on foot between two spots inside `foot`, round `block` (walls and furniture); NaN if there is no way. */
export function walk(foot, block, a, b, step = 0.25, wide = 0.3) {
  const [x0, z0, x1, z1] = foot, nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
  const shut = new Uint8Array(nx * nz), far = new Float64Array(nx * nz).fill(Infinity);
  for (let i = 0; i < nx * nz; i++) { const x = x0 + ((i % nx) + 0.5) * step, z = z0 + (Math.floor(i / nx) + 0.5) * step; if (block.some(([p, q, u, v]) => x > p - wide && x < u + wide && z > q - wide && z < v + wide)) shut[i] = 1; }
  const cell = ([x, z]) => Math.floor((z - z0) / step) * nx + Math.floor((x - x0) / step);
  const [from, to] = [cell(a), cell(b)];
  const bins = [[from]]; far[from] = 0; // Dial's buckets, a tenth of a meter each
  for (let k = 0; k < bins.length; k++) for (const i of bins[k] ?? []) {
    if (Math.round(far[i] * 10) !== k) continue;
    if (i === to) return far[i];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = (i % nx) + dx, z = Math.floor(i / nx) + dz, j = z * nx + x;
      if (x < 0 || z < 0 || x >= nx || z >= nz || shut[j]) continue;
      const n = far[i] + Math.hypot(dx, dz) * step;
      if (n < far[j] - 1e-9) { far[j] = n; (bins[Math.round(n * 10)] ??= []).push(j); }
    }
  }
  return NaN;
}
