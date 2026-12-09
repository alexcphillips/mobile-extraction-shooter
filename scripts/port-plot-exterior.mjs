// The harbor plot's outside (docs/exteriors.md), used by gen-port.mjs. port-plot.mjs builds the
// plot in its frame; this dresses it from the walls it built (mapkit/faces.mjs), so it follows
// any change to them. Each piece has its own look, not its neighbors' across the street (the
// smokehouse's tar and green, the tire shop's blue):
//
// - The café: a gabled terracotta roof with its chimney, its gables to the south road and the
//   garden; a red-brown dado, cream trims; a red-and-cream striped awning over its big window
//   to the garden; HARBOR CAFE on a board over its door to the road; warm render; flagstones
//   under the terrace's tables.
// - Lock-up A: a weathered timber shed, boarded with battens, under a gabled steel roof whose
//   gable stands over the open garage door to the ring road; the shutter half down in it.
// - Lock-up B: the low block store, flat-roofed: a dark plinth, a felt edge round its roof, a
//   downpipe.
// - The garden walls: coping along their tops, piers at the gate and the gap.
//
// The roofs collide and are out of reach (their eaves stay where the flat roofs were); the
// rest is drawn.
import { along, box, drawn, group } from './mapkit/nodes.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './mapkit/faces.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { PLOT_LOCKUP_COLOR, PLOT_ROOMS } from './port-plot.mjs';

export const PLOT_LOOK = {
  render: '#dccdab',
  terracotta: '#a5553a',
  dado: '#7a3b2e',
  cream: '#ecdfc4',
  awning: '#b8473a',
  timber: '#7a6a55',
  batten: '#5f5242',
  steel: '#6d7378',
  dark: '#3f4245',
  coping: '#b3ada2',
  pier: '#8f897d',
};

export function plotExterior({ C, nodes }) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `plot-ext-${name}-${++k}`, ...node });
  const skin = faceSkin(put);
  const L = PLOT_LOOK;
  const kit = buildingKit({ C: {} });
  const faceAt = (f, u, y, off) => {
    const c = f.c + f.s * (f.t / 2 + off);
    return f.alongZ ? [c, y, u] : [u, y, c];
  };
  const outN = (f) => (f.alongZ ? [f.s, 0] : [0, f.s]);
  // a face's skin cut round every opening, band by band between their sills and heads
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
  const stretches = (rooms, color) =>
    outsideFaces(nodes, rooms, [color]).map((f) => ({
      ...f,
      ops: f.ops.filter((o) => o.b > f.a && o.a < f.b),
    }));

  // ---------------------------------------------------------------- the café
  const cafe = PLOT_ROOMS.cafe;
  for (const f of stretches([cafe], C.offices)) {
    // its warm render over the wall, above the dado, under the trims
    cover(f, 0.7, f.yt, 0.02, L.render, 'render');
    for (const [a, b] of less(
      [f.a, f.b],
      opsIn(f, 0, 0.7).map((o) => [o.a, o.b]),
    ))
      skin(f, a, b, 0, 0.7, 0.03, L.dado, 'dado');
    for (const o of f.ops) {
      skin(f, o.a - 0.1, o.a, Math.max(o.bottom, 0.7), o.top, 0.04, L.cream, 'trim');
      skin(f, o.b, o.b + 0.1, Math.max(o.bottom, 0.7), o.top, 0.04, L.cream, 'trim');
      skin(f, o.a - 0.1, o.b + 0.1, o.top, o.top + 0.12, 0.04, L.cream, 'trim');
      if (o.bottom > 0.5)
        skin(f, o.a - 0.15, o.b + 0.15, o.bottom - 0.1, o.bottom, 0.08, L.cream, 'sill');
    }
    // the name over the door to the south road
    if (f.alongZ && f.s > 0) {
      const door = f.ops.find((o) => o.bottom < 0.1);
      if (door) {
        const cell = 0.06;
        const text = 'HARBOR CAFE';
        const len = textLength(text, cell);
        const u = Math.min(f.b - len / 2 - 0.35, Math.max(f.a + len / 2 + 0.35, door.at));
        skin(
          f,
          u - len / 2 - 0.25,
          u + len / 2 + 0.25,
          2.5,
          2.5 + 5 * cell + 0.24,
          0.05,
          L.cream,
          'board',
        );
        paint(text, {
          at: faceAt(f, u, 2.62, 0.05),
          out: outN(f),
          cell,
          color: L.dado,
          off: 0,
        }).forEach((b) => put(b, 'letter'));
      }
    }
  }
  const [cx0, cz0, cx1, cz1] = cafe.r;
  const cafeRoof = kit.roof(
    'plot-ext-cafe-roof',
    cx0 - 0.1,
    cx1 + 0.1,
    cz0 - 0.1,
    cz1 + 0.1,
    cafe.yt,
    30,
    {
      roof: L.terracotta,
      gable: L.render,
    },
  );
  out.push(...cafeRoof.nodes);
  // its corners: cream quoins over the walls' ends, the dado's red below
  for (const x of [cx0, cx1])
    for (const z of [cz0, cz1]) {
      put(drawn(x - 0.13, z - 0.13, x + 0.13, z + 0.13, 0.7, cafe.yt, L.cream), 'quoin');
      put(drawn(x - 0.13, z - 0.13, x + 0.13, z + 0.13, 0, 0.7, L.dado), 'quoin');
    }
  // the chimney on the north slope, drawn (out of reach)
  put(drawn(8.0, -0.3, 8.6, 0.3, 4.2, cafeRoof.ridge + 0.9, L.dado), 'chimney');
  put(
    drawn(7.95, -0.35, 8.65, 0.35, cafeRoof.ridge + 0.9, cafeRoof.ridge + 1.0, L.coping),
    'chimney-cap',
  );
  // the striped awning over the big window to the garden (south), sloping out from the wall
  const win = outsideFaces(nodes, [cafe], [C.offices])
    .find((f) => !f.alongZ && f.s > 0)
    ?.ops.find((o) => o.w >= 3);
  if (win) {
    const z0 = cz1 + 0.12;
    const [y0, y1, reach] = [win.top + 0.45, win.top - 0.05, 1.3];
    let i = 0;
    for (let x = win.a - 0.3; x < win.b + 0.3 - 0.01; x += 0.3, i++) {
      const color = i % 2 ? L.cream : L.awning;
      put(along([x + 0.15, y0, z0], [x + 0.15, y1, z0 + reach], 0.3, 0.04, color), 'awning');
      put(
        drawn(x, z0 + reach - 0.01, x + 0.3, z0 + reach + 0.02, y1 - 0.22, y1 - 0.02, color),
        'valance',
      );
    }
  }

  // ---------------------------------------------------------------- lock-up A: the timber shed
  const A = PLOT_ROOMS.lockupA;
  const B = PLOT_ROOMS.lockupB;
  const isA = (f) =>
    f.alongZ ? f.c <= A.r[2] + 0.05 && f.b <= A.r[3] + 0.05 : f.b <= A.r[2] + 0.05;
  for (const f of stretches([A, B], PLOT_LOCKUP_COLOR)) {
    if (isA(f)) {
      cover(f, 0, f.yt, 0.03, L.timber, 'boards');
      for (let u = f.a + 0.3; u < f.b - 0.1; u += 0.6) {
        const over = f.ops.filter((o) => u > o.a - 0.06 && u < o.b + 0.06);
        const from = over.length ? Math.max(...over.map((o) => o.top)) : 0;
        skin(f, u - 0.03, u + 0.03, from, f.yt, 0.05, L.batten, 'batten');
      }
      for (const o of f.ops.filter((q) => q.w >= 3)) {
        // the shutter's housing and its curtain half down
        skin(f, o.a - 0.15, o.b + 0.15, o.top, o.top + 0.35, 0.3, L.dark, 'shutter-box');
        skin(f, o.a, o.b, o.top - 0.5, o.top, 0.02, L.steel, 'curtain', -0.06);
      }
      for (const o of f.ops.filter((q) => q.w < 3)) {
        skin(f, o.a - 0.08, o.b + 0.08, o.top, o.top + 0.08, 0.06, L.batten, 'head');
        if (o.bottom > 0.5)
          skin(f, o.a - 0.1, o.b + 0.1, o.bottom - 0.08, o.bottom, 0.08, L.batten, 'sill');
      }
    } else {
      // lock-up B: the block store's dark plinth, its door's head
      for (const [a, b] of less(
        [f.a, f.b],
        opsIn(f, 0, 0.4).map((o) => [o.a, o.b]),
      ))
        skin(f, a, b, 0, 0.4, 0.03, L.dark, 'plinth');
      for (const o of f.ops)
        skin(f, o.a - 0.1, o.b + 0.1, o.top, o.top + 0.15, 0.05, L.coping, 'lintel');
    }
  }
  // A's gabled roof, its ridge north–south so its gable stands over the garage door: built
  // with the kit's roof (ridge along x) in a frame turned a quarter
  const [ax0, az0, ax1, az1] = A.r;
  const [acx, acz] = [(ax0 + ax1) / 2, (az0 + az1) / 2];
  const hz = (az1 - az0) / 2 + 0.1;
  const hx = (ax1 - ax0) / 2 + 0.1;
  const aRoof = kit.roof('plot-ext-lockup-a-roof', -hz, hz, -hx, hx, A.yt, 25, {
    roof: L.steel,
    gable: L.timber,
  });
  out.push(group('Lock-up A roof', aRoof.nodes, { pos: [acx, 0, acz], yaw: 90 }));
  // B's felt edge round its flat roof, a downpipe at its back corner
  const [bx0, bz0, bx1, bz1] = [-9.5, -3.5, -2.7, 1.8];
  for (const [x0, z0, x1, z1] of [
    [bx0, bz0 - 0.04, bx1 + 0.04, bz0 + 0.04],
    [bx0, bz1 - 0.04, bx1 + 0.04, bz1 + 0.04],
    [bx1 - 0.04, bz0, bx1 + 0.04, bz1],
  ])
    put(drawn(x0, z0, x1, z1, B.yt + 0.16, B.yt + 0.32, L.dark), 'felt');
  put(drawn(-3.02, -3.32, -2.92, -3.22, 0, B.yt + 0.2, L.dark), 'downpipe');

  // ---------------------------------------------------------------- the garden walls
  // the café's terrace: flagstones under its tables, from the café's back door into the garden
  put(drawn(1.6, -3.9, 6.35, 4.6, 0, 0.02, L.coping), 'terrace');
  for (const w of nodes.filter((q) => /^plot-wall-/.test(q.id ?? ''))) {
    const [px, py, pz] = w.pos;
    const [sx, sy, sz] = w.size;
    put(
      drawn(
        px - sx / 2 - 0.04,
        pz - sz / 2 - 0.04,
        px + sx / 2 + 0.04,
        pz + sz / 2 + 0.04,
        py + sy,
        py + sy + 0.07,
        L.coping,
      ),
      'coping',
    );
  }
  // piers either side of the gate to the harbor street and the gap to the ring road
  for (const [x0, x1, z0, z1, h] of [
    [0.5, 0.8, -4.35, -4.0, 1.25],
    [2.2, 2.5, -4.35, -4.0, 1.25],
    [0.5, 0.8, 9.35, 9.7, 2.15],
    [2.2, 2.5, 9.35, 9.7, 2.15],
  ])
    put(box(x0, z0, x1, z1, 0, h, L.pier), 'pier');
  return out;
}
