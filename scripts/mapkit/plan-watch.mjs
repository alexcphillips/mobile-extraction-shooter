// Who can watch what on a plan sheet, before anything is built: each room's best watching spot, and what
// one named spot sees. A plan is flat: it counts what blocks a standing eye, not heights. Used by the
// Calder bank's plan (scripts/calder-bank-new-plan.mjs --watch).
//
//   watcher(tall)   `tall` the rects [x0, z0, x1, z1] that block a standing eye
//     .sees(a, b)               whether nothing stands between two spots [x, z]
//     .spots(room)              the open floor of a plan room, on a 1 m grid
//     .best(room, targets)      its spot that sees the most targets: { sees, share, at }
//     .together(room, targets)  the share of its spots that see every target at once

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
      for (let z = r.rect[1] + 0.5; z < r.rect[3]; z += 1) if (!r.things.some((t) => within([x, z], t.rect))) out.push([x, z]);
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
