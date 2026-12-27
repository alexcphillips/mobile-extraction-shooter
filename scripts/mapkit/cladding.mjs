// Dressing a building's outside (docs/exteriors.md): the pieces every exterior script needs,
// read from the walls the builder made, so they follow any change to them. A `dresser` holds
// one building's faces and collects its nodes; everything it makes is drawn, except what's
// passed to `put` as a solid.
import { drawn } from './nodes.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './faces.mjs';
import { paint, textLength } from './lettering.mjs';

/**
 * @param {object} o
 * @param {string} o.id the new nodes' id prefix
 * @param {any[]} o.nodes the building's nodes
 * @param {{ r: number[], yb: number, yt: number }[]} o.rooms the rooms its walls were made from
 * @param {string[]} o.colors its outer walls' colors
 */
export function dresser({ id, nodes, rooms, colors }) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `${id}-ext-${name}-${++k}`, ...node });
  const skin = faceSkin(put);
  const faces = outsideFaces(nodes, rooms, colors).map((f) => ({
    ...f,
    ops: f.ops.filter((o) => o.b > f.a && o.a < f.b),
  }));

  /** The face looking out along x or z (`dir` '+x', '-z'…) nearest `c`, at height y. */
  const face = (dir, y = 1, c) =>
    faces
      .filter((f) => f.alongZ === (dir[1] === 'x') && f.s === (dir[0] === '+' ? 1 : -1))
      .filter((f) => y >= f.yb && y <= f.yt)
      .sort((p, q) =>
        c === undefined ? p.s * (q.c - p.c) : Math.abs(p.c - c) - Math.abs(q.c - c),
      )[0];

  /** A skin over a face from y0 to y1, cut round every opening. */
  const cover = (f, y0, y1, p, color, name) => {
    const cuts = [...new Set([y0, y1, ...f.ops.flatMap((o) => [o.bottom, o.top])])]
      .filter((y) => y >= y0 && y <= y1)
      .sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const holes = opsIn(f, cuts[i] + 0.01, cuts[i + 1] - 0.01).map((o) => [o.a, o.b]);
      for (const [a, b] of less([f.a, f.b], holes))
        skin(f, a, b, cuts[i], cuts[i + 1], p, color, name);
    }
  };
  /**
   * Upright ribs or battens every `step` along a face, stopping at its openings. With `grid`
   * they stand at the map's own multiples of `step`, so faces over one another line up.
   */
  const ribs = (f, y0, y1, { step, w = 0.06, p = 0.04, color, clear = 0.1, grid = false }) => {
    const n = Math.max(1, Math.round((f.b - f.a) / step));
    const spread = Array.from({ length: n }, (_, i) => f.a + ((i + 0.5) * (f.b - f.a)) / n);
    const lined = [];
    for (let k = Math.ceil((f.a + 0.25) / step); k * step <= f.b - 0.25; k++) lined.push(k * step);
    for (const u of grid ? lined : spread) {
      const over = f.ops.filter((o) => u > o.a - clear - w / 2 && u < o.b + clear + w / 2);
      for (const [a, b] of less(
        [y0, y1],
        over.map((o) => [o.bottom - clear, o.top + clear]),
      ))
        skin(f, u - w / 2, u + w / 2, a, b, p, color, 'rib');
    }
  };
  /** Level laps (weatherboards) every `step` up a face, stopping at its openings. */
  const laps = (f, y0, y1, { step, p = 0.04, color, clear = 0.1 }) => {
    for (let y = y0 + step; y < y1 - 0.1; y += step) {
      const holes = opsIn(f, y - 0.04, y + 0.01).map((o) => [o.a - clear, o.b + clear]);
      for (const [a, b] of less([f.a, f.b], holes)) skin(f, a, b, y - 0.03, y, p, color, 'lap');
    }
  };
  /** Frames round a face's openings, and a sill under each window. */
  // a hair into the opening: flush with its reveal, the trim's edge and the skin's under it tear
  const LAP = 0.012;
  const trims = (f, { color, w = 0.1, p = 0.05, sill = color }) => {
    for (const o of f.ops) {
      const foot = o.bottom > f.yb + 0.3 ? o.bottom + LAP : o.bottom;
      skin(f, o.a - w, o.a + LAP, foot, o.top - LAP, p, color, 'trim');
      skin(f, o.b - LAP, o.b + w, foot, o.top - LAP, p, color, 'trim');
      skin(f, o.a - w, o.b + w, o.top - LAP, o.top + w, p, color, 'trim');
      if (o.bottom > f.yb + 0.3)
        skin(f, o.a - w, o.b + w, o.bottom - 0.1, o.bottom + LAP, p + 0.04, sill, 'sill');
    }
  };
  /** Glazing bars over a face's windows, a pane at most `pane` wide. */
  const bars = (f, { color, pane = 0.8, w = 0.05, cross = true }) => {
    for (const o of f.ops.filter((q) => !q.door)) {
      const n = Math.max(1, Math.ceil(o.w / pane));
      for (let i = 1; i < n; i++) {
        const u = o.a + (i * o.w) / n;
        skin(f, u - w / 2, u + w / 2, o.bottom, o.top, 0.03, color, 'bar');
      }
      const y = (o.bottom + o.top) / 2;
      if (cross) skin(f, o.a, o.b, y - w / 2, y + w / 2, 0.02, color, 'bar');
    }
  };
  /**
   * Corner boards at [x, z] corners, out to `out` from the walls' middles: an L of two boards round
   * the outside, over the ends of both faces' skins (which stop level with the walls' inside faces:
   * a board short of that left a slit) and never through to the inside.
   */
  const corners = (list, y0, y1, color, name = 'corner', out = 0.13) => {
    for (const [x, z, sx, sz] of list) {
      const span = (c, s, a, b) => [c + s * a, c + s * b].sort((p, q) => p - q);
      const [xa, xb] = span(x, sx, -0.12, out), [za, zb] = span(z, sz, 0.06, out);
      put(drawn(xa, za, xb, zb, y0, y1, color), name);
      const [xc, xd] = span(x, sx, 0.06, out), [zc, zd] = span(z, sz, -0.12, 0.06);
      put(drawn(xc, zc, xd, zd, y0, y1, color), name);
    }
  };
  /** A point on a face, standing off it. */
  const at = (f, u, y, off = 0) => {
    const c = f.c + f.s * (f.t / 2 + off);
    return f.alongZ ? [c, y, u] : [u, y, c];
  };
  const letters = (f, text, u, y, cell, color, off = 0) =>
    paint(text, {
      at: at(f, u, y, off),
      out: f.alongZ ? [f.s, 0] : [0, f.s],
      cell,
      color,
      off: 0,
    }).forEach((b) => put(b, 'letter'));
  /** A sign board with its lettering, its middle at u, its bottom at y. */
  const sign = (f, text, u, y, cell, { board, color, pad = 0.2, p = 0.06, w }) => {
    const half = (w ?? textLength(text, cell) + 2 * pad) / 2;
    skin(f, u - half, u + half, y, y + 5 * cell + pad, p, board, 'board');
    letters(f, text, u, y + pad / 2, cell, color, p);
  };
  /** A roller shutter's housing over an opening, its curtain down `drop`, and its guides. */
  const shutter = (f, o, { box, curtain, drop = 0.5, h = 0.4 }) => {
    skin(f, o.a - 0.15, o.b + 0.15, o.top, o.top + h, 0.32, box, 'shutter-box');
    skin(f, o.a, o.b, o.top - drop, o.top, -0.02, curtain, 'curtain', -0.08);
    for (const [a, b] of [
      [o.a - 0.15, o.a],
      [o.b, o.b + 0.15],
    ])
      skin(f, a, b, o.bottom, o.top, 0.08, box, 'guide');
  };
  return {
    out,
    put,
    skin,
    faces,
    face,
    cover,
    ribs,
    laps,
    trims,
    bars,
    corners,
    letters,
    sign,
    shutter,
  };
}

/** The four corners of a rect for `corners`: [x, z, outward x, outward z]. */
export const cornersOf = ([x0, z0, x1, z1]) => [
  [x0, z0, -1, -1],
  [x1, z0, 1, -1],
  [x0, z1, -1, 1],
  [x1, z1, 1, 1],
];
