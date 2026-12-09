// A building's outside faces, for dressing it (docs/exteriors.md): each wall's stretches that
// have open air on one side and a room on the other, found from the rooms it was built from,
// so a wall that's outside along part of it only is dressed there only. Used by the Dockers'
// Club's and the lockup court's outsides.
import { drawn } from './nodes.mjs';

/**
 * @param {any[]} nodes the building's nodes
 * @param {{ r: number[], yb: number, yt: number }[]} rooms the rooms it was built from
 * @param {string[]} colors the outer walls' colors
 * @returns {{ alongZ: boolean, c: number, s: number, t: number, yb: number, yt: number,
 *   a: number, b: number, color: string, ops: { a: number, b: number, bottom: number,
 *   top: number, at: number, w: number, door: boolean }[] }[]}
 */
export function outsideFaces(nodes, rooms, colors) {
  const inRoom = (x, z, y) =>
    rooms.some(
      ({ r: [x0, z0, x1, z1], yb, yt }) => x > x0 && x < x1 && z > z0 && z < z1 && y > yb && y < yt,
    );
  const faces = [];
  for (const w of nodes.filter((q) => q.type === 'wall' && colors.includes(q.color))) {
    const alongZ = w.yaw === 90;
    const [px, yb, pz] = w.pos;
    const [len, h, t] = w.size;
    const mid = alongZ ? pz : px;
    const c = alongZ ? px : pz;
    const ops = (w.openings ?? []).map((q) => {
      const at = alongZ ? mid - q.along : mid + q.along;
      return {
        a: at - q.width / 2,
        b: at + q.width / 2,
        bottom: yb + q.bottom,
        top: yb + q.top,
        at,
        w: q.width,
        door: !!q.door || q.bottom < 0.1,
      };
    });
    const ym = yb + Math.min(1.7, h / 2);
    for (const s of [-1, 1]) {
      let run = null;
      const push = () =>
        faces.push({ alongZ, c, s, t, yb, yt: yb + h, color: w.color, ops, ...run });
      for (let u = mid - len / 2 + 0.25; u < mid + len / 2; u += 0.5) {
        const [x, z] = alongZ ? [c + s * 0.4, u] : [u, c + s * 0.4];
        const [xi, zi] = alongZ ? [c - s * 0.4, u] : [u, c - s * 0.4];
        const outside = !inRoom(x, z, ym) && inRoom(xi, zi, ym);
        if (outside && run) run.b = u + 0.25;
        else if (outside) run = { a: u - 0.25, b: u + 0.25 };
        else if (run) {
          push();
          run = null;
        }
      }
      if (run) push();
    }
  }
  return faces;
}

/** A skin on a face over [a, b] along it, [y0, y1] up, standing off p (from p0): drawn. */
export const faceSkin =
  (put) =>
  (f, a, b, y0, y1, p, col, name, p0 = 0) => {
    if (b - a < 0.05 || y1 - y0 < 0.01) return;
    const face = f.c + (f.s * f.t) / 2;
    const [n0, n1] = f.s > 0 ? [face + p0, face + p] : [face - p, face - p0];
    put(f.alongZ ? drawn(n0, a, n1, b, y0, y1, col) : drawn(a, n0, b, n1, y0, y1, col), name);
  };

/** [a, b] less the spans, the pieces left over 0.1 m. */
export function less([a, b], spans) {
  let r = [[a, b]];
  for (const [s, e] of spans)
    r = r.flatMap(([p, q]) =>
      [
        [p, Math.min(q, s)],
        [Math.max(p, e), q],
      ].filter(([x, y]) => y - x > 0.1),
    );
  return r;
}

/** A face's openings that reach into [y0, y1]. */
export const opsIn = (f, y0, y1) =>
  f.ops.filter((q) => q.b > f.a && q.a < f.b && q.bottom < y1 && q.top > y0);
