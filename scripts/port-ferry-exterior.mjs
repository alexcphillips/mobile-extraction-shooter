// The Ferry Terminal's outside (roadmap PT-14; docs/exteriors.md), used by gen-port.mjs. The
// builder (port-ferry.mjs) builds the rooms, floors and flat ceilings; this dresses the outside
// in the terminal's own frame, from the walls it built, so it follows any change to them.
//
// Its own look (the user's rule: each building its own): pale stone cladding, a stone band
// with the ferry line's teal stripe at the floor line, dark sills and heads, stone fins down
// the avenue front, teal coping on the parapets; the annex is gray metal sheds.
// - Silhouette: the departures hall's glazed gable (the image's glass roof, given a ridge) over
//   the flat-roofed blocks behind their parapets, and the port's vessel-traffic tower over port
//   control as the landmark: a stone shaft, a glazed cab, the radar on top. The annex is two
//   shed gables, their ends over its big doors.
// - The avenue front: the landside entrance under a deep canopy on columns, the terminal's sign
//   on the parapet over it; the arrivals exit's canopy and sign on the wing.
// - The quay front: the gate canopy in the line's dark with a teal fascia, the gate signs under
//   it, the frosted band outside as in (it sees nothing: the South extraction's rule).
// Everything is out of reach: the roofs, the tower and the signs stand over every jump and
// vault, the canopies over the door heads. What looks structural collides (parapets, the
// canopy's columns, the gable's glazing and ring beam, the tower); the rest is drawn.
import { along, box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { G, U, UT } from './port-barracks.mjs';
import { ANNEX_WALL, ATRIUM, EAST, GZ, PLAN } from './port-ferry.mjs';

export const LOOK = {
  base: '#55595d', // the base course
  band: '#d9d4c8', // stone: the floor-line band, fins
  teal: '#1f6f78', // the ferry line's stripe and coping
  trim: '#3d4148', // sills, heads, canopies, ribs
  glass: '#8fb3bf', // the gable's glazing
  cab: '#9fd0d8',
  sign: '#2b2d33',
  letter: '#f2f2ee',
  annexRoof: '#6c7378',
  // the annex's own look (a depot, not the terminal): block dado, sheet joints, safety yellow
  dado: '#9a978f',
  rib: '#6f7672',
  depot: '#e0b23a',
  rooflight: '#b9d3d6',
};
const P = 0.03; // a skin's stand-off from a wall's face
const ROOF = UT + 0.3; // the flat roofs' top
// The annex (the builder's numbers): its outline, the garage's east wall, its ceiling's top.
const ANNEX = [80.55, 12.6, 141.3, 68.85];
const BAYX = 108.4;
const NH = 5.8;

/** Whether a point is inside one of the building's rooms at height y. */
function insider() {
  const rooms = [];
  PLAN.floors.forEach((fl, f) => {
    for (const r of Object.values(fl.rooms)) {
      const o = r[5] ?? {};
      if (o.virtual) continue;
      rooms.push([r[0], r[1], r[2], r[3], f ? U : 0, o.tall ? UT : f ? UT : G]);
    }
  });
  rooms.push([...ANNEX, 0, 5.5]);
  return (x, z, y) =>
    rooms.some(
      ([x0, z0, x1, z1, yb, yt]) => x > x0 && x < x1 && z > z0 && z < z1 && y > yb && y < yt,
    );
}

/** A 5-row block font: each glyph's rows, left to right. */
const FONT = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  H: ['101', '101', '111', '101', '101'],
  K: ['101', '101', '110', '101', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['110', '101', '110', '100', '100'],
  W: ['10001', '10001', '10101', '11011', '10001'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  I: ['111', '010', '010', '010', '111'],
  L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001'],
  R: ['110', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  V: ['101', '101', '101', '101', '010'],
  Y: ['101', '101', '010', '010', '010'],
};
/** A word's rectangles, in cells: [u0, u1, v0, v1] (u to the right, v up), and its width. */
function word(text) {
  const rects = [];
  let u = 0;
  for (const ch of text) {
    if (ch === ' ') {
      u += 2;
      continue;
    }
    const g = FONT[ch];
    g.forEach((row, i) => {
      const v = 4 - i;
      for (let j = 0; j < row.length;) {
        if (row[j] !== '1') {
          j++;
          continue;
        }
        let k = j;
        while (row[k + 1] === '1') k++;
        const prev = rects.find((q) => q[0] === u + j && q[1] === u + k + 1 && q[2] === v + 1);
        if (prev) prev[2] = v;
        else rects.push([u + j, u + k + 1, v, v + 1]);
        j = k + 1;
      }
    });
    u += g[0].length + 1;
  }
  return { rects, width: u - 1 };
}

/** @param {{ C: Record<string, any>, nodes: any[] }} o the builder's nodes, its frame */
export function ferryExterior({ C, nodes }) {
  const out = [];
  let k = 0;
  const put = (node, name = 'part') => out.push({ id: `ferry-ext-${name}-${++k}`, ...node });
  const inside = insider();

  // ---------------------------------------------------------------- the facade
  const walls = nodes
    .filter((w) => w.type === 'wall' && (w.color === C.offices || w.color === ANNEX_WALL))
    .map((w) => {
      const alongZ = w.yaw === 90;
      const [px, yb, pz] = w.pos;
      const [len, h, t] = w.size;
      const mid = alongZ ? pz : px;
      return {
        annex: w.color === ANNEX_WALL,
        alongZ,
        c: alongZ ? px : pz,
        a: mid - len / 2,
        b: mid + len / 2,
        yb,
        yt: yb + h,
        t,
        ops: (w.openings ?? []).map((o) => {
          const at = alongZ ? mid - o.along : mid + o.along;
          return {
            a: at - o.width / 2,
            b: at + o.width / 2,
            bottom: yb + o.bottom,
            top: yb + o.top,
            glass: !!o.glass,
            at,
            w: o.width,
          };
        }),
      };
    });
  const pt = (w, at, off) => (w.alongZ ? [w.c + off, at] : [at, w.c + off]);
  /** The side (+1/−1) of a wall that's open air at height y, 0 if neither or both. */
  const outSide = (w, at, y) => {
    const d = w.t / 2 + 0.3;
    const p = !inside(...pt(w, at, d), y);
    const m = !inside(...pt(w, at, -d), y);
    return p === m ? 0 : p ? 1 : -1;
  };
  // the quay canopy: walls behind it count as outside, but no door canopies go there
  const [ax0, , ax1, az1] = ATRIUM;
  const underGate = (x, z) => x > ax0 && x < EAST[2] + 0.3 && z > az1 && z < 70.2;
  /** A skin on side s of a wall over [a, b] along it, [y0, y1] up, standing off p. */
  const skin = (w, s, a, b, y0, y1, p, col, name, extra = {}) => {
    const f = w.c + (s * w.t) / 2;
    const [n0, n1] = s > 0 ? [f, f + p] : [f - p, f];
    put(
      w.alongZ ? drawn(n0, a, n1, b, y0, y1, col, extra) : drawn(a, n0, b, n1, y0, y1, col, extra),
      name,
    );
  };
  /** [a, b] split into runs by the side that's outside at height y (0.5 m steps). */
  const runs = (w, a, b, y, test = () => true) => {
    const res = [];
    let cur = null;
    for (let t = a + 0.25; t < b; t += 0.5) {
      const s = test(t) ? outSide(w, t, y) : 0;
      if (cur && cur.s === s) cur.b = Math.min(b, t + 0.25);
      else {
        if (cur && cur.s) res.push(cur);
        cur = { s, a: Math.max(a, t - 0.25), b: Math.min(b, t + 0.25) };
      }
    }
    if (cur && cur.s) res.push(cur);
    return res;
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
  const blocked = (w, y0, y1) =>
    w.ops.filter((o) => o.bottom < y1 && o.top > y0).map((o) => [o.a - 0.05, o.b + 0.05]);

  for (const w of walls) {
    if (w.yb < 0.1) {
      // the base course
      for (const r of runs(w, w.a, w.b, 0.5))
        for (const [a, b] of less([r.a, r.b], blocked(w, 0, 0.9)))
          skin(w, r.s, a, b, 0, 0.9, P, LOOK.base, 'base');
      // the floor-line band and its stripe, where there's a floor above on the inside
      if (!w.annex && w.yt >= G - 0.01)
        for (const r of runs(w, w.a, w.b, 2, (t) =>
          inside(...pt(w, t, -(outSide(w, t, 2) || 1) * (w.t / 2 + 0.3)), 3.5),
        ))
          for (const [a, b] of less([r.a, r.b], blocked(w, 3.15, 3.85))) {
            skin(w, r.s, a, b, 3.15, 3.85, 0.04, LOOK.band, 'band');
            skin(w, r.s, a, b, 3.45, 3.55, 0.05, LOOK.teal, 'stripe');
          }
    }
    for (const o of w.ops) {
      const s = outSide(w, o.at, (o.bottom + o.top) / 2);
      if (!s) continue;
      const [ox, oz] = pt(w, o.at, s * 0.6);
      if (o.glass) {
        // a sill and a head (none where the head would run into the band)
        skin(w, s, o.a - 0.1, o.b + 0.1, o.bottom - 0.08, o.bottom, 0.1, LOOK.trim, 'sill');
        const inBand = o.top + 0.1 > 3.15 && o.top < 3.85;
        if (!inBand && o.top + 0.1 < w.yt)
          skin(w, s, o.a - 0.05, o.b + 0.05, o.top, o.top + 0.1, 0.05, LOOK.trim, 'head');
      } else if (w.annex && o.w >= 4) {
        // the annex's vehicle openings: a roller shutter's housing, rails, the curtain half up
        skin(w, s, o.a - 0.3, o.b + 0.3, o.top + 0.05, o.top + 0.55, 0.35, LOOK.trim, 'shutter');
        skin(w, s, o.a - 0.18, o.a - 0.02, 0, o.top + 0.05, 0.1, LOOK.depot, 'rail');
        skin(w, s, o.b + 0.02, o.b + 0.18, 0, o.top + 0.05, 0.1, LOOK.depot, 'rail');
        // a floodlight over it
        skin(
          w,
          s,
          o.at - 0.25,
          o.at + 0.25,
          o.top + 0.75,
          o.top + 0.95,
          0.35,
          LOOK.trim,
          'floodlight',
        );
        skin(
          w,
          s,
          o.at - 0.2,
          o.at + 0.2,
          o.top + 0.73,
          o.top + 0.75,
          0.32,
          '#f2ecd0',
          'floodlight-lens',
        );
        put(
          w.alongZ
            ? drawn(w.c - 0.04, o.a, w.c + 0.04, o.b, o.top - 0.9, o.top, LOOK.trim)
            : drawn(o.a, w.c - 0.04, o.b, w.c + 0.04, o.top - 0.9, o.top, LOOK.trim),
          'curtain',
        );
      } else if (
        o.bottom < w.yb + 0.1 &&
        o.top < 3 &&
        !underGate(ox, oz) &&
        !(w.c === 9 && o.at > 30 && o.at < 46) &&
        !(w.c === 0 && !w.alongZ && o.at > 6 && o.at < 12)
      ) {
        // a canopy over the door
        skin(w, s, o.a - 0.35, o.b + 0.35, o.top + 0.25, o.top + 0.35, 0.9, LOOK.trim, 'canopy');
      }
    }
  }
  // Stone fins down the avenue front (z 9), between its windows, round the entrance canopy.
  const front = walls.filter((w) => !w.alongZ && Math.abs(w.c - 9) < 1e-6);
  for (let x = 19.5; x < 78; x += 3) {
    if (x > 31.5 && x < 44.5) continue;
    if (
      front.some((w) => x > w.a && x < w.b && w.ops.some((o) => x > o.a - 0.35 && x < o.b + 0.35))
    )
      continue;
    for (const [y0, y1] of [
      [0.9, 3.1],
      [3.9, UT - 0.05],
    ])
      put(drawn(x - 0.06, 8.6, x + 0.06, 8.89, y0, y1, LOOK.band), 'fin');
  }

  // ---------------------------------------------------------------- roofs and parapets
  // Parapets on the flat roofs' outer edges, teal coping on them: [along, line, from, to,
  // the way in]. Lines along z stop short of the lines along x they meet.
  const parapet = (runsList, y0, h, name) => {
    for (const [ax, c, a0, b0, s] of runsList) {
      const [a, b] = ax === 'x' ? [a0, b0] : [a0 + 0.42, b0 - 0.42];
      const [p0, p1] = s > 0 ? [c, c + 0.3] : [c - 0.3, c];
      const [q0, q1] = s > 0 ? [c - 0.05, c + 0.35] : [c - 0.35, c + 0.05];
      if (ax === 'x') {
        put(box(a, p0, b, p1, y0, y0 + h, C.offices), name);
        put(drawn(a - 0.05, q0, b + 0.05, q1, y0 + h, y0 + h + 0.06, LOOK.teal), `${name}-coping`);
      } else {
        put(box(p0, a, p1, b, y0, y0 + h, C.offices), name);
        put(drawn(q0, a, q1, b, y0 + h, y0 + h + 0.06, LOOK.teal), `${name}-coping`);
      }
    }
  };
  parapet(
    [
      ['x', 9, 18, 78.3, 1],
      ['z', 78.3, 9, 64.35, -1],
      ['x', 64.35, 63.4, 78.3, -1],
      ['z', 63.4, GZ, 64.35, 1],
      ['z', 18, 9, 30, 1],
      ['x', 30, 0, 18, 1],
      ['z', 0, 30, 62, 1],
      ['x', 62, 0, 18, -1],
      ['z', 18, GZ, 62, -1],
    ],
    ROOF,
    0.7,
    'parapet',
  );
  parapet(
    [
      ['x', 0, 0, 18, 1],
      ['z', 0, 0, 30, 1],
      ['z', 18, 0, 9, -1],
      ['z', 0, 62, 70.2, 1],
      ['x', 70.2, 0, 18, -1],
      ['z', 18, 64.35, 70.2, -1],
    ],
    U,
    0.5,
    'low-parapet',
  );

  // The departures hall's glazed gable, ridge along x, on a ring beam over its walls.
  {
    const [x0, z0, x1, z1] = [ax0, GZ, ax1, az1];
    const t = Math.tan((20 * Math.PI) / 180);
    const zc = (z0 + z1) / 2;
    const ridge = ROOF + ((z1 - z0) / 2) * t;
    const th = 0.12;
    const lift = th / 2 / Math.cos(Math.atan(t));
    const low = ROOF - 0.4 * t;
    put(
      along(
        [(x0 + x1) / 2, ROOF + lift, z0],
        [(x0 + x1) / 2, ridge + lift, zc],
        r2(x1 - x0),
        th,
        LOOK.glass,
        { collide: true },
      ),
      'glazing',
    );
    put(
      along(
        [(x0 + x1) / 2, ridge + lift, zc],
        [(x0 + x1) / 2, low + lift, z1 + 0.4],
        r2(x1 - x0),
        th,
        LOOK.glass,
        { collide: true },
      ),
      'glazing',
    );
    for (const x of [x0 + 0.06, x1 - 0.06])
      put(
        drawn(x - 0.05, z0, x + 0.05, z1, ROOF, ridge, LOOK.glass, { top: [0.1, 0] }),
        'gable-end',
      );
    const n = Math.round((x1 - x0) / 3.8);
    for (let i = 0; i <= n; i++) {
      const x = x0 + 0.15 + ((x1 - x0 - 0.3) * i) / n;
      put(
        along(
          [x, ROOF + 2 * lift + 0.08, z0],
          [x, ridge + 2 * lift + 0.08, zc],
          0.1,
          0.16,
          LOOK.trim,
        ),
        'rib',
      );
      put(
        along(
          [x, ridge + 2 * lift + 0.08, zc],
          [x, low + 2 * lift + 0.08, z1 + 0.4],
          0.1,
          0.16,
          LOOK.trim,
        ),
        'rib',
      );
    }
    put(
      drawn(x0, zc - 0.12, x1, zc + 0.12, ridge + 2 * lift, ridge + 2 * lift + 0.2, LOOK.trim),
      'ridge',
    );
    // the ring beam under its eaves, over the hall's walls
    put(box(x0, z1 - 0.1, x1, z1 + 0.1, UT, ROOF, C.offices), 'ring');
    put(box(x0, z0, x0 + 0.12, z1 - 0.1, UT, ROOF, C.offices), 'ring');
    put(box(x1 - 0.12, z0, x1, z1 - 0.1, UT, ROOF, C.offices), 'ring');
  }

  // The vessel-traffic tower over port control: the landmark, out of reach.
  {
    const [cx, cz] = [73, 56.5];
    put(box(cx - 1.5, cz - 1.5, cx + 1.5, cz + 1.5, ROOF, 13.5, LOOK.band), 'tower');
    put(drawn(cx - 1.54, cz - 1.54, cx + 1.54, cz + 1.54, 13.1, 13.4, LOOK.teal), 'tower-band');
    put(box(cx - 2.7, cz - 2.7, cx + 2.7, cz + 2.7, 13.5, 13.75, LOOK.trim), 'tower-deck');
    for (const [x0, z0, x1, z1] of [
      [cx - 2.55, cz - 2.6, cx + 2.55, cz - 2.55],
      [cx - 2.55, cz + 2.55, cx + 2.55, cz + 2.6],
      [cx - 2.6, cz - 2.55, cx - 2.55, cz + 2.55],
      [cx + 2.55, cz - 2.55, cx + 2.6, cz + 2.55],
    ])
      put(drawn(x0, z0, x1, z1, 13.75, 15.75, LOOK.cab), 'cab-glass');
    put(box(cx - 2.4, cz - 2.4, cx + 2.4, cz + 2.4, 13.75, 14.6, LOOK.band), 'cab-sill');
    for (const [x, z] of [
      [cx - 2.55, cz - 2.55],
      [cx + 2.55, cz - 2.55],
      [cx - 2.55, cz + 2.55],
      [cx + 2.55, cz + 2.55],
    ])
      put(drawn(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 13.75, 15.75, LOOK.trim), 'cab-post');
    put(box(cx - 3, cz - 3, cx + 3, cz + 3, 15.75, 16.05, LOOK.trim), 'cab-roof');
    put(drawn(cx - 0.08, cz - 0.08, cx + 0.08, cz + 0.08, 16.05, 17.3, LOOK.trim), 'mast');
    put(
      drawn(cx - 1.3, cz - 0.08, cx + 1.3, cz + 0.08, 17.3, 17.55, LOOK.letter, { yaw: 30 }),
      'radar',
    );
    put(drawn(cx - 0.06, cz - 0.06, cx + 0.06, cz + 0.06, 17.55, 18.3, LOOK.trim), 'mast');
    put(drawn(cx - 0.1, cz - 0.1, cx + 0.1, cz + 0.1, 18.3, 18.45, '#c0392b'), 'beacon');
  }
  // Roof plant on the north block.
  for (const [x, z] of [
    [52, 14.5],
    [55, 14.5],
    [24, 15],
  ])
    put(prefab('ac-condenser', x, z, {}, ROOF), 'plant');

  // ---------------------------------------------------------------- the fronts
  // The landside entrance's canopy on two columns, over the avenue door (x 38).
  put(drawn(32.5, 5.6, 43.5, 8.85, G, G + 0.3, LOOK.trim), 'entrance-canopy');
  put(drawn(32.5, 5.6, 43.5, 5.68, G + 0.05, G + 0.25, LOOK.teal), 'entrance-fascia');
  for (const x of [33.2, 42.8])
    put(box(x - 0.13, 5.85, x + 0.13, 6.11, 0, G, LOOK.trim), 'entrance-column');
  // The arrivals exit's canopy on the wing's north front (its door at x 9).
  put(drawn(6.5, -2.1, 12.5, -0.12, 2.85, 3.05, LOOK.trim), 'arrivals-canopy');
  put(drawn(6.5, -2.1, 12.5, -2.04, 2.88, 3.02, LOOK.teal), 'arrivals-fascia');

  // Signs: a board on the roof behind the parapet, the lettering on its avenue face (the
  // viewer north of it looks south, so their right is −x).
  const board = (name, text, xc, zFace, y0, cell) => {
    const { rects, width } = word(text);
    const logo = 1.6 * cell * 5;
    const wTot = width * cell + logo + 2 * cell;
    const [bx0, bx1] = [xc - wTot / 2 - cell, xc + wTot / 2 + cell];
    put(
      drawn(bx0, zFace, bx1, zFace + 0.15, y0, y0 + 5 * cell + 2 * cell, LOOK.sign),
      `${name}-board`,
    );
    const uStart = xc + wTot / 2; // the viewer's left edge (largest x)
    // the line's mark: a teal square with a white wave
    put(
      drawn(
        uStart - logo,
        zFace - 0.02,
        uStart - logo + 5 * cell * 1.2,
        zFace,
        y0 + cell,
        y0 + 6 * cell,
        LOOK.teal,
      ),
      `${name}-mark`,
    );
    put(
      drawn(
        uStart - logo + cell,
        zFace - 0.03,
        uStart - logo + 5 * cell * 1.2 - cell,
        zFace - 0.02,
        y0 + 3 * cell,
        y0 + 3.6 * cell,
        LOOK.letter,
      ),
      `${name}-mark`,
    );
    const u0 = uStart - logo - 2 * cell; // letters start right of the mark, going −x
    for (const [a, b, v0, v1] of rects)
      put(
        drawn(
          u0 - b * cell,
          zFace - 0.02,
          u0 - a * cell,
          zFace,
          y0 + cell + v0 * cell,
          y0 + cell + v1 * cell,
          LOOK.letter,
        ),
        `${name}-letter`,
      );
  };
  board('terminal-sign', 'FERRY TERMINAL', 38, 9.38, ROOF + 0.7, 0.22);
  board('arrivals-sign', 'ARRIVALS', 9, 0.38, U + 0.5, 0.13);

  // The quay front: the gate canopy's teal fascia, the gate signs under it, and the frosted
  // band outside the hall (drawn on its solid wall, as inside).
  put(drawn(ax0 + 0.1, 70.2, EAST[2] + 0.3, 70.24, 3.05, 3.2, LOOK.teal), 'gate-fascia');
  for (const x of [30, 52])
    put(prefab('wayfinding-sign', x, 67, { colors: { accent: '#d9a441' } }, 2.95), 'gate-sign');
  let band = 0;
  for (const [x0, x1] of [
    [18.3, 28.5],
    [31.5, 50.5],
    [53.5, 63.1],
  ]) {
    put(drawn(x0, az1 + 0.115, x1, az1 + 0.13, 0.9, 2.7, '#d7e1e2'), `frost-${++band}`);
    const n = Math.round((x1 - x0) / 2.5);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      put(
        drawn(x - 0.04, az1 + 0.11, x + 0.04, az1 + 0.15, 0.85, 2.75, LOOK.trim),
        'frost-mullion',
      );
    }
  }

  // ---------------------------------------------------------------- the annex
  // Two shed gables, ridges along z (their ends over the big doors north and south).
  for (const [x0, x1] of [
    [ANNEX[0], BAYX],
    [BAYX, ANNEX[2]],
  ]) {
    const [z0, z1] = [ANNEX[1], ANNEX[3]];
    const t = Math.tan((12 * Math.PI) / 180);
    const xc = (x0 + x1) / 2;
    const ridge = NH + ((x1 - x0) / 2) * t;
    const lift = 0.06;
    const low = NH + 0.02;
    put(
      along(
        [x0 - 0.4, low + lift, (z0 + z1) / 2],
        [xc, ridge + lift, (z0 + z1) / 2],
        r2(z1 - z0 + 0.6),
        0.12,
        LOOK.annexRoof,
        { collide: true },
      ),
      'shed-roof',
    );
    put(
      along(
        [xc, ridge + lift, (z0 + z1) / 2],
        [x1 + 0.4, low + lift, (z0 + z1) / 2],
        r2(z1 - z0 + 0.6),
        0.12,
        LOOK.annexRoof,
        { collide: true },
      ),
      'shed-roof',
    );
    for (const z of [z0 + 0.06, z1 - 0.06])
      put(drawn(x0, z - 0.05, x1, z + 0.05, NH, ridge, ANNEX_WALL, { top: [0, 0.1] }), 'shed-end');
    put(
      drawn(xc - 0.12, z0 - 0.3, xc + 0.12, z1 + 0.3, ridge + 0.1, ridge + 0.3, LOOK.trim),
      'shed-ridge',
    );
    // verges along the gable ends' sloped edges (stopped short of the valley between the sheds)
    const xa = x0 === BAYX ? BAYX + 0.02 : x0 - 0.4;
    const xb = x1 === BAYX ? BAYX - 0.02 : x1 + 0.4;
    const ya = (x) =>
      low +
      lift +
      0.1 +
      (Math.min(x - x0 + 0.4, x1 + 0.4 - x) / ((x1 - x0) / 2 + 0.4)) * (ridge - low);
    for (const zv of [z0 - 0.38, z1 + 0.38]) {
      put(along([xa, ya(xa), zv], [xc - 0.13, ya(xc - 0.13), zv], 0.14, 0.25, LOOK.trim), 'verge');
      put(along([xc + 0.13, ya(xc + 0.13), zv], [xb, ya(xb), zv], 0.14, 0.25, LOOK.trim), 'verge');
    }
    // rooflights in both slopes, ridge vents
    // (along() centers a box on its line, and the sheets are 0.12 thick: these sit on their top)
    const slope = (xe, t) => [xe + (xc - xe) * t, low + lift + 0.075 + (ridge - low) * t];
    for (const xe of [x0 - 0.4, x1 + 0.4])
      for (let z = z0 + 6.5; z < z1 - 4; z += 9) {
        const [p0, y0] = slope(xe, 0.3);
        const [p1, y1] = slope(xe, 0.75);
        put(along([p0, y0, z], [p1, y1, z], 1.3, 0.015, LOOK.rooflight), 'rooflight');
      }
    for (const z of [z0 + 12, (z0 + z1) / 2, z1 - 12]) {
      put(
        drawn(xc - 0.22, z - 0.7, xc + 0.22, z + 0.7, ridge + 0.2, ridge + 0.55, LOOK.trim),
        'ridge-vent',
      );
      put(
        drawn(xc - 0.4, z - 0.8, xc + 0.4, z + 0.8, ridge + 0.55, ridge + 0.62, LOOK.rib),
        'ridge-vent-cap',
      );
    }
  }

  // Sheeting on the sheds' outer walls: a block dado to the flashing, sheet joints above it,
  // all stopped round the openings and the trims at them.
  for (const w of walls.filter((q) => q.annex && q.yb < 0.1)) {
    const clear = w.ops.map((o) => [o.a - (o.glass ? 0.15 : 0.4), o.b + (o.glass ? 0.15 : 0.4)]);
    for (const r of runs(w, w.a, w.b, 3)) {
      for (const [a, b] of less([r.a, r.b], clear)) {
        skin(w, r.s, a, b, 0.9, 2.4, P, LOOK.dado, 'dado');
        skin(w, r.s, a, b, 2.4, 2.5, 0.06, LOOK.trim, 'flashing');
      }
      for (let t = Math.ceil((r.a + 0.4) / 1.5) * 1.5; t < r.b - 0.4; t += 1.5)
        if (!clear.some(([p, q]) => t > p - 0.05 && t < q + 0.05))
          skin(w, r.s, t - 0.03, t + 0.03, 2.5, w.yt - 0.05, 0.05, LOOK.rib, 'rib');
    }
  }
  // Gutters along the outer eaves, their downpipes clear of the doors, kiosks and the lane's stock.
  for (const [g0, g1, p0, p1, zs] of [
    [ANNEX[0] - 0.65, ANNEX[0] - 0.45, ANNEX[0] - 0.55, ANNEX[0] - 0.43, [15.5, 41, 67.5]],
    [ANNEX[2] + 0.45, ANNEX[2] + 0.65, ANNEX[2] + 0.43, ANNEX[2] + 0.55, [15.5, 45.5]],
  ]) {
    put(drawn(g0, ANNEX[1] - 0.3, g1, ANNEX[3] + 0.3, NH - 0.28, NH - 0.08, LOOK.trim), 'gutter');
    for (const z of zs)
      put(drawn(p0, z - 0.06, p1, z + 0.06, 0.05, NH - 0.2, LOOK.trim), 'downpipe');
  }
  // Their names on the north gables, a depot's yellow boards (the viewer looks south: their
  // right is −x, so the letters run from +x).
  const depotSign = (name, text, xc, zFace, y0, cell) => {
    const { rects, width } = word(text);
    const [bx0, bx1] = [xc - (width / 2 + 1) * cell, xc + (width / 2 + 1) * cell];
    put(drawn(bx0, zFace, bx1, zFace + 0.12, y0, y0 + 7 * cell, LOOK.depot), `${name}-board`);
    const u0 = xc + (width / 2) * cell;
    for (const [a, b, v0, v1] of rects)
      put(
        drawn(
          u0 - b * cell,
          zFace - 0.02,
          u0 - a * cell,
          zFace,
          y0 + cell + v0 * cell,
          y0 + cell + v1 * cell,
          LOOK.sign,
        ),
        `${name}-letter`,
      );
  };
  // Inside: lost property's name over its window and door, in the baggage office.
  {
    const { rects, width } = word('LOST PROPERTY');
    const cell = 0.065;
    const [xc, zFace, y0] = [14.6, 20.86, 2.4];
    const half = (width / 2 + 1) * cell;
    put(
      drawn(xc - half, zFace, xc + half, zFace + 0.04, y0, y0 + 7 * cell, LOOK.teal),
      'lost-property-board',
    );
    const u0 = xc + (width / 2) * cell;
    for (const [a, b, v0, v1] of rects)
      put(
        drawn(
          u0 - b * cell,
          zFace - 0.02,
          u0 - a * cell,
          zFace,
          y0 + (1 + v0) * cell,
          y0 + (1 + v1) * cell,
          LOOK.letter,
        ),
        'lost-property-letter',
      );
  }
  depotSign('workshop-sign', 'WORKSHOP', (ANNEX[0] + BAYX) / 2, ANNEX[1] - 0.2, NH + 0.3, 0.2);
  depotSign('stores-sign', 'HARBOR STORES', (BAYX + ANNEX[2]) / 2, ANNEX[1] - 0.2, NH + 0.3, 0.18);
  return out;
}
