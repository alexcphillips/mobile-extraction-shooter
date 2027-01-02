// Trims read off a building's own walls (docs/exteriors.md → Rules): a dado on the faces
// indoors, a base course on the faces outdoors, and sills and heads on windows seen from
// outside. All drawn. Moving a door or window moves its trims on the next run.
import { drawn } from './nodes.mjs';

/**
 * @param {object} o
 * @param {object[]} o.walls `roomWalls` nodes (0.2 m thick)
 * @param {{ r: number[], yb: number, yt: number }[]} o.spaces the rooms they were made from
 * @param {number} o.ground the lowest floor: base courses stand on walls from there only
 * @param {string} o.id ids' prefix
 * @param {string} [o.dado] its color; none without
 * @param {string} o.trim the base's, sills' and heads' color
 */
export function wallTrims({ walls, spaces, ground, id, dado, trim }) {
  const out = [];
  const edges = (i) => [...new Set(spaces.flatMap(({ r }) => [r[i], r[i + 2]]))];
  for (const w of walls.filter((n) => n.type === 'wall')) {
    const alongX = !w.yaw;
    const [cx, y, cz] = w.pos;
    const [len] = w.size;
    const m = alongX ? cx : cz;
    const c = alongX ? cz : cx;
    const strip = (a, b, lo, hi, y0, y1, color) => {
      const extra = { id: `${id}-${out.length + 1}` };
      out.push(
        alongX
          ? drawn(a, lo, b, hi, y0, y1, color, extra)
          : drawn(lo, a, hi, b, y0, y1, color, extra),
      );
    };
    const ops = w.openings.map((o) => {
      const at = alongX ? m + o.along : m - o.along;
      return { ...o, a: at - o.width / 2, b: at + o.width / 2 };
    });
    for (const side of [-1, 1]) {
      const indoors = (t, h) =>
        spaces.some(({ r, yb, yt }) => {
          const [x, z] = alongX ? [t, c + side * 0.3] : [c + side * 0.3, t];
          return x > r[0] && x < r[2] && z > r[1] && z < r[3] && h >= yb - 0.01 && h < yt;
        });
      // cut at every room edge, so a wall half indoors gets both
      const low = ops.filter((o) => o.bottom < 0.85);
      const cuts = [m - len / 2, m + len / 2, ...edges(alongX ? 0 : 1)]
        .filter((t) => t >= m - len / 2 && t <= m + len / 2)
        .concat(low.flatMap((o) => [o.a, o.b]))
        .sort((p, q) => p - q);
      const face = (d) => (side > 0 ? [c + 0.1, c + 0.1 + d] : [c - 0.1 - d, c - 0.1]);
      for (let i = 0; i + 1 < cuts.length; i++) {
        // a hair short of an opening: flush with its reveal, the two tear
        const [a, b] = [cuts[i] + (low.some((o) => o.b === cuts[i]) ? 0.006 : 0), cuts[i + 1] - (low.some((o) => o.a === cuts[i + 1]) ? 0.006 : 0)];
        const t = (a + b) / 2;
        if (b - a < 0.25 || low.some((o) => t > o.a && t < o.b)) continue;
        if (indoors(t, y)) {
          if (dado) strip(a, b, ...face(0.03), y + 0.03, y + 0.85, dado);
        } else if (y <= ground + 1) strip(a, b, ...face(0.08), y, y + 0.7, trim);
      }
      for (const o of ops.filter((v) => v.glass)) {
        if (indoors((o.a + o.b) / 2, y + o.bottom)) continue;
        strip(o.a - 0.2, o.b + 0.2, ...face(0.1), y + o.bottom - 0.18, y + o.bottom, trim);
        strip(o.a - 0.2, o.b + 0.2, ...face(0.1), y + o.top, y + o.top + 0.22, trim);
      }
    }
  }
  return out;
}
