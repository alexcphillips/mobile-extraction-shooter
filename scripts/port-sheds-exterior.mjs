// The Storage Sheds' outside (docs/exteriors.md), used by gen-port.mjs. port-works.mjs builds
// the sheds (walls, doors, the flat ceilings); this dresses them in each shed's own frame, from
// the walls it built, so it follows any change to their walls and openings by itself.
//
// Their own look: the port's old transit sheds, not the facility's orange or the ferry depot's
// yellow sheds next door:
// - Silhouette: shallow barrel roofs on the flat ceilings, Shed 2's along its length, Shed 1's
//   store across it, so the pair don't read as one box; their arched ends over the walls.
//   Shed 1's open bay keeps its light flat roof, with a fascia and knee braces on its posts.
// - Walls: a concrete plinth, the sheeting's laps as two dark lines, oxide red on the eave
//   gutters, the bay's fascia and the shutters' rails; the shed's number ("01", "02") painted
//   large in white, as a port numbers its sheds.
//   Over it, ribbed sheet and a ribbon of steel sash under the eaves.
// - Openings: a pair of braced timber doors on a track, slid open, and a floodlight on each
//   vehicle door; a canopy over each personnel door.
// - Roofs: a fan of glass in each arched end, rooflights, ventilator cowls on the crown.
// - The offices inside have fronts of their own: port-sheds-offices.mjs.
//
// The roofs' sheets collide (they look structural; they're out of reach). Everything else is
// drawn: skins on the walls, the arched ends, gutters, downpipes, the bay's fascia and braces.
import { along, drawn } from './mapkit/nodes.mjs';
import { dresser } from './mapkit/cladding.mjs';
import { word } from './mapkit/lettering.mjs';

export const SHED_LOOK = {
  plinth: '#8d8a82',
  lap: '#454a4e',
  oxide: '#8a3b2a',
  paint: '#eeeae0',
  roof: '#555a5e',
  trim: '#3d4148',
  rib: '#565b60',
  door: '#6d4a3c',
  brace: '#533629',
  glass: '#6f8a92',
};
const P = 0.03; // a skin's stand-off from a wall's face

// the painted names' font and layout: scripts/mapkit/lettering.mjs

/**
 * A shed's outside, in its frame.
 * @param {string} id the ids' prefix
 * @param {any[]} nodes the shed's nodes (its walls in `color` are its outer walls)
 * @param {object} o
 * @param {string} o.color the outer walls' color (they bound the enclosed shed; a wall's
 *   outside faces away from its middle)
 * @param {string} o.slab the id of the ceiling slab the barrel stands on
 * @param {{ roof: string, posts: string }} [o.bay] an open bay: its roof slab's id, its posts' id prefix
 * @param {'x' | 'z'} o.axis the barrel's axis
 * @param {number} o.rise the barrel's rise
 * @param {boolean[]} [o.gutters] gutters on the barrel's two eaves (low side, high side)
 * @param {{ face: string, text: string, at: number, y: number, cell: number }[]} o.names
 *   painted names: face is the wall ('x-' the north wall, 'x+' the south, 'z-' west, 'z+' east),
 *   at their middle along it
 */
export function shedExterior(id, nodes, o) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `${id}-ext-${name}-${++k}`, ...node });
  const byId = (i) => nodes.find((q) => q.id === i);
  /** A box node's [x0, z0, x1, z1, bottom, top]. */
  const extent = (q) => [
    q.pos[0] - q.size[0] / 2,
    q.pos[2] - q.size[2] / 2,
    q.pos[0] + q.size[0] / 2,
    q.pos[2] + q.size[2] / 2,
    q.pos[1],
    q.pos[1] + q.size[1],
  ];
  const outer = nodes.filter((w) => w.type === 'wall' && w.color === o.color);
  const cs = (z) => outer.filter((w) => (w.yaw === 90) === z).map((w) => (z ? w.pos[0] : w.pos[2]));
  const [rx0, rz0, rx1, rz1] = [
    Math.min(...cs(true)),
    Math.min(...cs(false)),
    Math.max(...cs(true)),
    Math.max(...cs(false)),
  ];

  const walls = outer.map((w) => {
    const alongZ = w.yaw === 90;
    const [px, yb, pz] = w.pos;
    const [len, h, t] = w.size;
    const mid = alongZ ? pz : px;
    const c = alongZ ? px : pz;
    return {
      alongZ,
      c,
      s: Math.sign(c - (alongZ ? (rx0 + rx1) / 2 : (rz0 + rz1) / 2)),
      a: mid - len / 2,
      b: mid + len / 2,
      yb,
      yt: yb + h,
      t,
      ops: (w.openings ?? []).map((q) => {
        const at = alongZ ? mid - q.along : mid + q.along;
        return {
          a: at - q.width / 2,
          b: at + q.width / 2,
          bottom: yb + q.bottom,
          top: yb + q.top,
          at,
          w: q.width,
        };
      }),
    };
  });
  /** A skin on a wall's outside over [a, b] along it, [y0, y1] up, standing off p. */
  const skin = (w, a, b, y0, y1, p, col, name) => {
    const f = w.c + (w.s * w.t) / 2;
    const [n0, n1] = w.s > 0 ? [f, f + p] : [f - p, f];
    put(w.alongZ ? drawn(n0, a, n1, b, y0, y1, col) : drawn(a, n0, b, n1, y0, y1, col), name);
  };
  const less = ([a, b], spans) => {
    let r = [[a, b]];
    for (const [s, e] of spans)
      r = r.flatMap(([p, q]) =>
        [
          [p, Math.min(q, s)],
          [Math.max(p, e), q],
        ].filter(([x, y]) => y - x > 0.1),
      );
    return r;
  };
  // Where a vehicle door's two sliding leaves park, beside its opening (o.parked keeps one
  // side clear: the checkers' platform stands there).
  const LEAF = 2.2;
  const leaves = (w, q) =>
    [
      [q.a - 0.1 - LEAF, q.a - 0.1, -1],
      [q.b + 0.1, q.b + 0.1 + LEAF, 1],
    ].filter(
      ([a, b, side]) =>
        a > w.a + 0.2 &&
        b < w.b - 0.2 &&
        !(o.clear ?? []).some((c) => c.face === faceOf(w) && c.at === q.at && c.side === side),
    );
  /** Timber leaves on a track over the opening, braced: a transit shed's doors. */
  const slidingDoors = (w, q) => {
    const list = leaves(w, q);
    const [ta, tb] = [
      Math.min(q.a, ...list.map((l) => l[0])) - 0.1,
      Math.max(q.b, ...list.map((l) => l[1])) + 0.1,
    ];
    skin(w, ta, tb, q.top + 0.12, q.top + 0.34, 0.26, SHED_LOOK.trim, 'track');
    const out = (off) => w.c + w.s * (w.t / 2 + off);
    for (const [a, b] of list) {
      const [y0, y1] = [0.12, q.top + 0.12];
      skin(w, a, b, y0, y1, 0.12, SHED_LOOK.door, 'leaf');
      for (const [p0, p1] of [
        [a, a + 0.16],
        [b - 0.16, b],
      ])
        skin(w, p0, p1, y0, y1, 0.17, SHED_LOOK.brace, 'leaf-stile');
      const mid = (y0 + y1) / 2;
      for (const y of [y0, mid - 0.08, y1 - 0.16])
        skin(w, a + 0.16, b - 0.16, y, y + 0.16, 0.165, SHED_LOOK.brace, 'leaf-rail');
      for (const [ya, yb] of [
        [y0 + 0.2, mid - 0.12],
        [y1 - 0.2, mid + 0.12],
      ]) {
        const at = (u, y) => (w.alongZ ? [out(0.135), y, u] : [u, y, out(0.135)]);
        put(along(at(a + 0.2, ya), at(b - 0.2, yb), 0.04, 0.14, SHED_LOOK.brace), 'leaf-brace');
      }
    }
  };
  const faceOf = (w) => `${w.alongZ ? 'z' : 'x'}${w.s > 0 ? '+' : '-'}`;
  /** u (the viewer's right) along a wall's line, seen from outside. */
  const rightSign = (w) => (w.alongZ ? -w.s : w.s);

  // ---------------------------------------------------------------- the walls
  for (const w of walls) {
    if (w.yb > 0.1) continue;
    const big = (q) => q.w >= 4;
    // a skin stops at a door's whole span, and at a raised opening only where it crosses it
    // (a loft door up the wall leaves the plinth under it whole)
    const clear = (y0, y1) =>
      w.ops
        .filter((q) => q.bottom < 1.2 || (q.bottom < y1 && q.top > y0))
        .map((q) => [q.a - (big(q) ? 0.4 : 0.45), q.b + (big(q) ? 0.4 : 0.45)]);
    const names = o.names
      .filter((n) => n.face === faceOf(w))
      .map((n) => {
        const { width } = word(n.text);
        return [n.at - (width / 2 + 0.6) * n.cell, n.at + (width / 2 + 0.6) * n.cell];
      });
    for (const [a, b] of less([w.a, w.b], clear(0, 1.2)))
      skin(w, a, b, 0, 1.2, P, SHED_LOOK.plinth, 'plinth');
    for (const y of [2.7, w.yt - 1.7])
      for (const [p, q] of less([w.a, w.b], clear(y, y + 0.08)).flatMap((r) => less(r, names)))
        skin(w, p, q, y, y + 0.08, 0.05, SHED_LOOK.lap, 'lap');
    for (const q of w.ops) {
      if (big(q)) {
        slidingDoors(w, q);
        if (q.top + 1 < w.yt) {
          skin(
            w,
            q.at - 0.25,
            q.at + 0.25,
            q.top + 0.75,
            q.top + 0.95,
            0.35,
            SHED_LOOK.trim,
            'floodlight',
          );
          skin(
            w,
            q.at - 0.2,
            q.at + 0.2,
            q.top + 0.73,
            q.top + 0.75,
            0.32,
            '#f2ecd0',
            'floodlight-lens',
          );
        }
      } else if (q.top < 2.6) {
        skin(w, q.a - 0.35, q.b + 0.35, q.top + 0.25, q.top + 0.35, 0.8, SHED_LOOK.trim, 'canopy');
      }
    }
    // the painted names, read from outside
    for (const n of o.names.filter((m) => m.face === faceOf(w))) {
      const { rects, width } = word(n.text);
      const r = rightSign(w);
      const u0 = n.at - r * (width / 2) * n.cell; // the viewer's left edge
      for (const [a, b, v0, v1] of rects) {
        const [p, q] = [u0 + r * a * n.cell, u0 + r * b * n.cell].sort((x, y) => x - y);
        skin(w, p, q, n.y + v0 * n.cell, n.y + v1 * n.cell, 0.02, SHED_LOOK.paint, 'name');
      }
    }
  }

  // ---------------------------------------------------------------- the sheeting and glass
  // ribbed sheet over the plinth, a ribbon of steel sash under the eaves, concrete piers
  const d = dresser({ id: `${id}-sheet`, nodes: [], rooms: [], colors: [] });
  for (const w of walls) {
    if (w.yb > 0.1) continue;
    const [g0, g1] = [w.yt - 1.35, w.yt - 0.55];
    // what the dressing keeps off: the numbers, the doors' parked leaves and their tracks
    const taken = o.names
      .filter((n) => n.face === faceOf(w))
      .map((n) => {
        const half = (word(n.text).width / 2 + 0.5) * n.cell;
        return { a: n.at - half, b: n.at + half, bottom: n.y - 0.3, top: n.y + 5.3 * n.cell };
      });
    for (const q of w.ops.filter((x) => x.w >= 4)) {
      taken.push({ a: q.a, b: q.b, bottom: 0, top: q.top + 1.05 });
      for (const [a, b] of leaves(w, q)) taken.push({ a, b, bottom: 0, top: q.top + 0.4 });
    }
    const f = { ...w, ops: [...w.ops, ...taken] };
    d.ribs(f, 1.25, g0 - 0.2, { step: 0.9, w: 0.07, color: SHED_LOOK.rib, clear: 0.12 });
    const gaps = f.ops.filter((q) => q.top > g0 - 0.2).map((q) => [q.a - 0.5, q.b + 0.5]);
    for (const [a, b] of less([w.a + 1.9, w.b - 1.9], gaps)) {
      if (b - a < 2) continue;
      d.skin(w, a, b, g0, g1, 0.05, SHED_LOOK.glass, 'sash');
      for (const y of [g0 - 0.1, g1])
        d.skin(w, a, b, y, y + 0.1, 0.13, SHED_LOOK.trim, 'sash-rail');
      const n = Math.max(2, Math.round((b - a) / 1.1));
      for (let i = 0; i <= n; i++) {
        const u = a + 0.04 + ((b - a - 0.08) * i) / n;
        d.skin(w, u - 0.04, u + 0.04, g0, g1, 0.1, SHED_LOOK.trim, 'sash-bar');
      }
    }
  }
  // a shop's or a store's name on a board, read from outside
  for (const g of o.signs ?? []) {
    const w = walls.find((q) => faceOf(q) === g.face && q.yb < 0.1);
    d.sign(w, g.text, g.at, g.y, g.cell, {
      board: SHED_LOOK.trim,
      color: SHED_LOOK.paint,
      p: 0.16,
    });
  }

  // ---------------------------------------------------------------- the barrel roof
  const [sx0, sz0, sx1, sz1, , top] = extent(byId(o.slab));
  const ax = o.axis === 'x';
  const [a0, a1, b0, b1] = ax ? [sx0, sx1, sz0, sz1] : [sz0, sz1, sx0, sx1];
  const am = (a0 + a1) / 2;
  const half = (b1 - b0) / 2;
  const bm = (b0 + b1) / 2;
  const R = (half * half + o.rise * o.rise) / (2 * o.rise);
  const phi = Math.asin(half / R);
  const N = 8;
  // the arch's points across the span; its sheets' line sits their half-thickness above it
  const arch = [...Array(N + 1)].map((_, i) => {
    const f = -phi + (2 * phi * i) / N;
    return [bm + R * Math.sin(f), top + o.rise - R + R * Math.cos(f)];
  });
  const P3 = (a, [b, y]) => (ax ? [a, y, b] : [b, y, a]);
  for (let i = 0; i < N; i++)
    put(
      along(
        P3(am, [arch[i][0], arch[i][1] + 0.07]),
        P3(am, [arch[i + 1][0], arch[i + 1][1] + 0.07]),
        a1 - a0,
        0.12,
        SHED_LOOK.roof,
        { collide: true },
      ),
      'roof',
    );
  // the arched ends, layer by layer up to the crown, over the end walls
  const ends = walls.filter(
    (w) =>
      (ax ? w.alongZ : !w.alongZ) &&
      Math.abs(w.c - (w.s > 0 ? (ax ? rx1 : rz1) : ax ? rx0 : rz0)) < 0.01,
  );
  for (const w of ends)
    for (let i = 0; i < N / 2; i++) {
      const [hw0, hw1] = [bm - arch[i][0], bm - arch[i + 1][0]];
      const [y0, y1] = [arch[i][1], arch[i + 1][1]];
      const t = 0.12;
      put(
        ax
          ? drawn(w.c - t / 2, bm - hw0, w.c + t / 2, bm + hw0, y0, y1, o.color, {
              top: [t, 2 * hw1],
            })
          : drawn(bm - hw0, w.c - t / 2, bm + hw0, w.c + t / 2, y0, y1, o.color, {
              top: [2 * hw1, t],
            }),
        'arch-end',
      );
    }
  // a fan of glass in each arched end
  for (const w of ends) {
    const end = { alongZ: w.alongZ, c: w.c, s: w.s, t: 0.12 };
    const halfAt = (y) => Math.sqrt(Math.max(0, R * R - (y - (top + o.rise - R)) ** 2));
    const [y0, y1] = [top + 0.3, top + o.rise - 0.45];
    const rows = 3;
    for (let i = 0; i < rows; i++) {
      const [ya, yb] = [y0 + ((y1 - y0) * i) / rows, y0 + ((y1 - y0) * (i + 1)) / rows];
      // every row a whole number of panes out from the middle, so the bars line up
      const pane = 1.2;
      const most = Math.min(half * 0.42, halfAt(yb) - 0.6) * [1, 0.85, 0.65][i];
      const hw = pane * Math.floor(most / pane);
      d.skin(end, bm - hw, bm + hw, ya + 0.05, yb - 0.04, 0.08, SHED_LOOK.glass, 'fan');
      d.skin(
        end,
        bm - hw - 0.08,
        bm + hw + 0.08,
        ya - 0.05,
        ya + 0.05,
        0.14,
        SHED_LOOK.trim,
        'fan-rail',
      );
      const n = Math.round((2 * hw) / pane);
      for (let k = 0; k <= n; k++) {
        const u = bm - hw + (2 * hw * k) / n;
        d.skin(end, u - 0.05, u + 0.05, ya + 0.05, yb - 0.04, 0.12, SHED_LOOK.trim, 'fan-bar');
      }
      if (i === rows - 1)
        d.skin(
          end,
          bm - hw - 0.08,
          bm + hw + 0.08,
          yb - 0.04,
          yb + 0.06,
          0.14,
          SHED_LOOK.trim,
          'fan-rail',
        );
    }
  }
  // rooflights down both sides of the barrel, and ventilator cowls along its crown
  const lights = Math.max(3, Math.round((a1 - a0) / 8));
  for (let j = 0; j < lights; j++) {
    const a = a0 + ((j + 0.5) * (a1 - a0)) / lights;
    for (const i of [2, N - 3]) {
      const on = (t) => [
        arch[i][0] + (arch[i + 1][0] - arch[i][0]) * t,
        arch[i][1] + (arch[i + 1][1] - arch[i][1]) * t + 0.15,
      ];
      put(along(P3(a, on(0.12)), P3(a, on(0.88)), 1.6, 0.06, SHED_LOOK.glass), 'rooflight');
    }
    if (j % 2) continue;
    const foot = arch[N / 2][1] + 0.12;
    for (const [radius, y, height, color] of [
      [0.3, foot, 0.55, SHED_LOOK.trim],
      [0.5, foot + 0.55, 0.5, '#7c8285'],
      [0.3, foot + 1.05, 0.14, SHED_LOOK.trim],
    ])
      put(
        { type: 'cylinder', pos: P3(a, [bm, y]), radius, height, color, sides: 8, collide: false },
        'cowl',
      );
  }
  // a rib along the crown, gutters under the eaves, downpipes from them near the ends
  const crown = arch[N / 2][1] + 0.13;
  put(
    ax
      ? drawn(a0, bm - 0.12, a1, bm + 0.12, crown, crown + 0.15, SHED_LOOK.trim)
      : drawn(bm - 0.12, a0, bm + 0.12, a1, crown, crown + 0.15, SHED_LOOK.trim),
    'crown',
  );
  (o.gutters ?? [true, true]).forEach((on, side) => {
    if (!on) return;
    const [g0, g1] = side ? [b1 + 0.02, b1 + 0.22] : [b0 - 0.22, b0 - 0.02];
    put(
      ax
        ? drawn(a0, g0, a1, g1, top - 0.28, top - 0.03, SHED_LOOK.oxide)
        : drawn(g0, a0, g1, a1, top - 0.28, top - 0.03, SHED_LOOK.oxide),
      'gutter',
    );
    // the eave's wall: its face, and the pipes clear of its openings
    const w = walls.find((q) => (ax ? !q.alongZ : q.alongZ) && q.s === (side ? 1 : -1));
    if (!w) return;
    const f = w.c + w.s * (w.t / 2 + 0.07);
    for (const at of [a0 + 1.3, a1 - 1.3]) {
      if (w.ops.some((q) => at > q.a - 0.8 && at < q.b + 0.8)) continue;
      const [p0, p1] = [Math.min(f, f + w.s * 0.12), Math.max(f, f + w.s * 0.12)];
      put(
        ax
          ? drawn(at - 0.06, p0, at + 0.06, p1, 0.05, top - 0.32, SHED_LOOK.trim)
          : drawn(p0, at - 0.06, p1, at + 0.06, 0.05, top - 0.32, SHED_LOOK.trim),
        'downpipe',
      );
    }
  });

  // ---------------------------------------------------------------- an open bay's roof
  if (o.bay) {
    const [x0, z0, x1, z1, y] = extent(byId(o.bay.roof));
    const postNodes = nodes.filter((q) => q.id?.startsWith(o.bay.posts));
    const posts = postNodes.map((q) => q.pos[2]);
    const postX = postNodes[0].pos[0];
    const postC = postNodes[0].color;
    put(
      drawn(x1 + 0.02, z0 - 0.08, x1 + 0.1, z1 + 0.08, y - 0.15, y + 0.4, SHED_LOOK.oxide),
      'bay-fascia',
    );
    for (const [p, q] of [
      [z0 - 0.1, z0 - 0.02],
      [z1 + 0.02, z1 + 0.1],
    ])
      put(drawn(x0 + 0.02, p, x1 + 0.02, q, y - 0.15, y + 0.4, SHED_LOOK.oxide), 'bay-fascia');
    // the roof's steel, a beam from the store's wall to each post
    for (const z of posts)
      put(drawn(x0 + 0.12, z - 0.12, postX - 0.2, z + 0.12, y - 0.42, y - 0.02, postC), 'bay-beam');
    for (const t of [0.25, 0.5, 0.75]) {
      const x = x0 + (x1 - x0) * t;
      put(
        drawn(x - 0.08, z0 + 0.4, x + 0.08, z1 - 0.4, y - 0.2, y - 0.03, SHED_LOOK.trim),
        'purlin',
      );
    }
    // knee braces from each post to the roof, both ways along the open side
    for (const z of posts)
      for (const dz of [-1, 1]) {
        const zb = z + dz * 1.3;
        if (zb < z0 + 0.4 || zb > z1 - 0.4) continue;
        put(
          along([postX, y - 1.6, z + dz * 0.22], [postX, y - 0.08, zb], 0.12, 0.12, postC),
          'bay-brace',
        );
      }
  }
  out.push(...d.out);
  return out;
}
