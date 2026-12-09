// The Fuel Depot's boundary (docs/features/maps/port.md → Fuel Depot), used by port-yard.mjs
// in the depot's own frame. A fuel depot is a closed site, and its boundary is built as one:
//
// - The yard wall, between the loading canopy and the container yard's reefers: precast
//   concrete on a footing, posts with caps, panels with their joints, coping and grime, and
//   on top cranked arms with barbed strands and a coil, all leaning out over the yard. One
//   bay is holed (a vault through, player-only), one has lost its panel (fallen into the
//   depot: the AI's way), and a wicket in it is the door between the two.
// - Galvanized palisade on a concrete kerb round the rest (see-through, not crossed): posts,
//   rails behind, pales with pointed tops. One bay's pales are cut and bent open by the
//   center road, a squeeze anyone can take.
// - The gates: the tankers' gate north of the depot between brick pillars, both leaves swung
//   in, the brick gatehouse beside it (two doors, its own look, the depot's name to the road)
//   and the site board; the lane's exit gate south, one leaf shut; wickets in the pedestrian
//   gaps, swung open.
// - CCTV columns at the corners and the gate, hazard signs on the pillars, the yard wall and
//   the bund's face to the road.
//
// The bays are built to fit each run exactly (no gap left at a run's end), post to post.
// Solid: the footings, kerbs, posts, panels, pales and rails, the pillars and the gatehouse;
// the wire, coping, joints and grime are drawn. Nothing on it is in reach: the wall's top is
// over a jump's reach, the pales are pointed.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const r2 = (n) => Math.round(n * 100) / 100;

const BRICK = '#6e4638'; // the pump house's: the depot's own buildings
const CONC = '#b0aca2';
const CONC_DARK = '#8f8b82';
const SEAM = '#8e8a81';
const COPING = '#c2beb4';
const GRIME = '#8a867c';
const WIRE = '#6a7075';
const STEEL = '#5a5e62';
const GALV_DARK = '#7f878a';

/**
 * A straight run along x (z = c) or z (x = c), from u0 to u1 along it, `out` +1 or −1 toward
 * its outside across it. `at(u, v)` is the map point; `rect` a box from along/across extents.
 */
function runFrame(axis, c, out) {
  const at = (u, v) => (axis === 'x' ? [u, c + out * v] : [c + out * v, u]);
  const rect = (u0, u1, v0, v1, y0, y1, color, extra = {}) => {
    const [a, b] = [at(u0, v0), at(u1, v1)];
    return box(
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
      y0,
      y1,
      color,
      extra,
    );
  };
  const line = (u0, y0, v0, u1, y1, v1, w, h, color, extra = {}) => {
    const [a, b] = [at(u0, v0), at(u1, v1)];
    return along([a[0], y0, a[1]], [b[0], y1, b[1]], w, h, color, extra);
  };
  return { at, rect, line };
}

/** Bays spread evenly over [u0, u1] about `len` long: their starts and length. */
function bays(u0, u1, len) {
  const n = Math.max(1, Math.round((u1 - u0) / len));
  const b = (u1 - u0) / n;
  return Array.from({ length: n }, (_, k) => [u0 + k * b, u0 + (k + 1) * b]);
}

/**
 * The precast yard wall along a run, its spans between `openings` ([from, to] along it) bay
 * by bay. `holed` and `down` are positions along it: the bay holding one is built that way.
 * `fall` is the side a fallen panel lies on (+1 out, −1 in).
 */
function wallRun(
  id,
  axis,
  c,
  out,
  u0,
  u1,
  {
    openings = [],
    holed = [],
    down = [],
    fall = -1,
    H = 2.65,
    wire = true,
    piers = [],
    signs = [],
  } = {},
) {
  const { at: pointAt, rect, line } = runFrame(axis, c, out);
  const n = [];
  let k = 0;
  const put = (node) => n.push({ id: `${id}-${++k}`, ...node });
  const postTop = wire ? 3.0 : H + 0.1;
  // a sign's yaw, to face the outside
  const signYaw = axis === 'x' ? (out > 0 ? 0 : 180) : out > 0 ? 90 : -90;
  const post = (u) => {
    if (piers.some((pu) => Math.abs(pu - u) < 0.01)) {
      // a gate pier: a heavier post, its cap and lamp, a sign to the outside
      put(rect(u - 0.3, u + 0.3, -0.3, 0.3, 0, postTop + 0.1, CONC));
      put(
        rect(u - 0.36, u + 0.36, -0.36, 0.36, postTop + 0.1, postTop + 0.22, COPING, {
          collide: false,
        }),
      );
      put(
        rect(u - 0.1, u + 0.1, -0.1, 0.1, postTop + 0.22, postTop + 0.45, '#e8e2c8', {
          collide: false,
        }),
      );
      put(rect(u - 0.3, u + 0.3, -0.31, 0.31, 0.25, 0.6, GRIME, { collide: false }));
      const [sx, sz] = pointAt(u, 0.3);
      n.push(prefab('depot-sign', sx, sz, { id: `${id}-pier-sign-${++k}`, yaw: signYaw }, 1.3));
      return;
    }
    put(rect(u - 0.22, u + 0.22, -0.22, 0.22, 0, 0.25, CONC_DARK));
    put(rect(u - 0.15, u + 0.15, -0.15, 0.15, 0.25, postTop, CONC));
    put(rect(u - 0.18, u + 0.18, -0.18, 0.18, postTop, postTop + 0.06, COPING, { collide: false }));
    if (!wire) return;
    // the cranked arm over the outside, and the rust from its bolts
    put(line(u, 2.95, 0.12, u, 3.5, 0.5, 0.05, 0.05, STEEL));
    put(rect(u - 0.02, u + 0.02, 0.15, 0.16, 2.45, 2.9, '#958a7b', { collide: false }));
  };
  const spans = [];
  let at = u0;
  for (const [o0, o1] of [...openings].sort((p, q) => p[0] - q[0])) {
    spans.push([at, o0]);
    at = o1;
  }
  spans.push([at, u1]);
  for (const [s0, s1] of spans) {
    if (s1 - s0 < 0.5) {
      post(s1);
      continue;
    }
    for (const [a, b] of bays(s0, s1, 3)) {
      const m = (a + b) / 2;
      const isPier = (u) => piers.some((pu) => Math.abs(pu - u) < 0.01);
      const [p, q] = [a + (isPier(a) ? 0.3 : 0.15), b - (isPier(b) ? 0.3 : 0.15)];
      post(a);
      put(rect(isPier(a) ? a + 0.3 : a, isPier(b) ? b - 0.3 : b, -0.2, 0.2, 0, 0.25, CONC_DARK)); // the footing
      if (signs.some((t) => t >= a && t < b)) {
        const [sx, sz] = pointAt(m, 0.08);
        n.push(
          prefab('depot-sign', sx, sz, { id: `${id}-sign-${++k}`, yaw: signYaw }, wire ? 1.4 : 0.9),
        );
      }
      const isDown = down.some((t) => t >= a && t < b);
      const isHoled = holed.some((t) => t >= a && t < b);
      if (isDown) {
        // the panel's gone over: two broken halves on the ground, the coping beside them,
        // the wire hanging from the arms, rubble at the foot
        const f = fall;
        put(
          line(m - 0.05, 0.2, f * 0.4, m + 0.05, 0.08, f * 1.55, q - p - 0.1, 0.14, CONC, {
            collide: true,
          }),
        );
        put(
          line(m + 0.1, 0.09, f * 1.7, m - 0.1, 0.12, f * 2.7, q - p - 0.35, 0.14, CONC, {
            collide: true,
          }),
        );
        put(
          rect(p + 0.3, p + 1.4, f * 2.85 - 0.1, f * 2.85 + 0.1, 0.03, 0.09, COPING, {
            collide: false,
          }),
        );
        for (const [s, y] of [
          [0.14, 3.15],
          [0.28, 3.3],
        ])
          put(line(a + 0.15, y, s, m, 0.6, s + 0.2, 0.012, 0.012, WIRE));
        for (const [j, du, dv, w] of [
          [1, -0.5, 0.25, 0.3],
          [2, 0.4, -0.3, 0.25],
          [3, 0.9, 0.3, 0.2],
        ])
          put({
            ...rect(m + du - w / 2, m + du + w / 2, dv - w / 2, dv + w / 2, 0.03, 0.13, CONC_DARK, {
              collide: false,
            }),
            id: `${id}-rubble-${k}-${j}`,
          });
        continue;
      }
      if (isHoled) {
        // blown through at chest height: the panel round the hole, its broken edges and rebar,
        // rubble both sides. The sill is a vault, the hole wide and tall enough to go through.
        const [h0, h1, hy0, hy1] = [m - 0.48, m + 0.48, 0.8, 1.8];
        put(rect(p, q, -0.07, 0.07, 0.25, hy0, CONC));
        put(rect(p, h0, -0.07, 0.07, hy0, 2.65, CONC));
        put(rect(h1, q, -0.07, 0.07, hy0, 2.65, CONC));
        put(rect(h0, h1, -0.07, 0.07, hy1, 2.65, CONC));
        for (const [du, y, w, h] of [
          [-0.42, 1.55, 0.14, 0.3],
          [0.4, 1.0, 0.12, 0.25],
          [-0.1, 1.72, 0.3, 0.1],
        ])
          put(
            rect(m + du - w / 2, m + du + w / 2, -0.08, 0.08, y, y + h, CONC_DARK, {
              collide: false,
            }),
          );
        for (const [du, y] of [
          [-0.48, 1.2],
          [0.48, 1.45],
          [0.1, 1.8],
        ])
          put(line(m + du, y, 0, m + du * 0.6, y - 0.12, 0, 0.02, 0.02, '#6b4a36'));
        for (const [du, dv] of [
          [-0.3, 0.55],
          [0.5, 0.75],
          [0.1, -0.6],
          [-0.55, -0.8],
        ])
          put(
            rect(m + du - 0.12, m + du + 0.12, dv - 0.1, dv + 0.1, 0.03, 0.12, CONC_DARK, {
              collide: false,
            }),
          );
      } else put(rect(p, q, -0.07, 0.07, 0.25, H, CONC));
      // joints, grime and coping on both faces; the wire on top
      for (const s of [-1, 1]) {
        for (const y of [0.85, 1.45, 2.05].filter((y) => y < H - 0.2)) {
          if (isHoled && y > 0.8 && y < 1.8) {
            put(rect(p, m - 0.48, s * 0.072, s * 0.082, y, y + 0.025, SEAM, { collide: false }));
            put(rect(m + 0.48, q, s * 0.072, s * 0.082, y, y + 0.025, SEAM, { collide: false }));
          } else put(rect(p, q, s * 0.072, s * 0.082, y, y + 0.025, SEAM, { collide: false }));
        }
        put(rect(p, q, s * 0.071, s * 0.081, 0.25, 0.6, GRIME, { collide: false }));
      }
      put(rect(p, q, -0.1, 0.1, H, H + 0.06, COPING, { collide: false }));
      if (!wire) continue;
      for (const [v, y] of [
        [0.16, 3.12],
        [0.3, 3.28],
        [0.44, 3.44],
      ])
        put(line(a, y, v, b, y, v, 0.012, 0.012, WIRE));
      const loops = Math.max(4, Math.round((q - p) / 0.3));
      for (let j = 0; j < loops; j++) {
        const t0 = p + ((q - p) * j) / loops;
        const t1 = p + ((q - p) * (j + 1)) / loops;
        const s = j % 2 ? 1 : -1;
        put(line(t0, 2.73, s * 0.16, t1, 3.02, -s * 0.16, 0.014, 0.014, WIRE));
        put(line(t0, 3.02, -s * 0.12, t1, 2.75, s * 0.12, 0.014, 0.014, WIRE));
      }
    }
    post(s1);
  }
  return n;
}

/**
 * The depot's boundary.
 * @param {{ C: Record<string, any>, F: { N: number, S: number, W: number, E: number },
 *   B: number[] }} o the fence lines (north, south, west faces; the yard wall's line) and the
 *   bund's outer extents
 */
export function depotPerimeter({ C, F, B }) {
  const n = [];
  const { N, S, W, E } = F;
  const GN = [344, 353.35]; // the tankers' gate, pier to pier
  const GS = [353, 362.6]; // the lane's exit gate
  // The boundary: one precast wall all round, the wire leaning out. On the west and south
  // the bund's walls are the boundary, so there's no strip between them.
  n.push(
    ...wallRun('wall-w', 'z', W, -1, N, S, {
      openings: [[120.6, 122.2]],
      signs: [88, 109, 128],
    }),
  );
  n.push(
    ...wallRun('wall-n', 'x', N, -1, W + 0.45, E - 0.45, {
      openings: [[306.4, 308], GN],
      piers: GN,
    }),
  );
  n.push(
    ...wallRun('wall-s', 'x', S, 1, W + 0.45, GS[1], {
      openings: [[323.5, 325.1], GS],
      piers: GS,
    }),
  );
  n.push(
    ...wallRun('yard-wall', 'z', E, 1, N, S, {
      openings: [[107.6, 109.4]],
      holed: [77],
      down: [127],
      fall: -1,
      signs: [66, 92, 117],
    }),
  );
  // The bund's two walls inside the site: the same precast wall, lower, without the wire.
  n.push(
    ...wallRun('bund-n', 'x', B[1] + 0.15, -1, W + 0.45, B[2] - 0.6, {
      openings: [[330, 333.5]],
      H: 1.8,
      wire: false,
    }),
  );
  n.push(
    ...wallRun('bund-e', 'z', B[2] - 0.15, 1, B[1] + 0.6, S - 0.45, {
      openings: [[88, 91.5]],
      H: 1.8,
      wire: false,
    }),
  );

  // the leaves: north both swung in along the drive; south the west leaf shut, the east in
  n.push(prefab('depot-gate-leaf', GN[0] + 0.36, N + 0.15, { id: 'gate-n-leaf-w', yaw: -90 }));
  n.push(prefab('depot-gate-leaf', GN[1] - 0.42, N + 0.15, { id: 'gate-n-leaf-e', yaw: -90 }));
  n.push(prefab('depot-gate-leaf', GS[0] + 0.32, S, { id: 'gate-s-leaf-w' }));
  n.push(prefab('depot-gate-leaf', GS[1] - 0.37, S - 0.15, { id: 'gate-s-leaf-e', yaw: 90 }));
  // the wickets, swung in
  n.push(prefab('depot-gate-wicket', 306.58, N + 0.2, { id: 'wicket-n', yaw: -70 }));
  n.push(prefab('depot-gate-wicket', 323.68, S - 0.2, { id: 'wicket-s', yaw: 70 }));
  n.push(prefab('depot-gate-wicket', W + 0.2, 120.78, { id: 'wicket-w', yaw: -20 }));
  n.push(prefab('depot-gate-wicket', E - 0.27, 107.9, { id: 'wicket-yard', yaw: -160 }));

  // The gatehouse, east of the tankers' gate: brick, two doors (to the gate and into the
  // depot), the window to the road and to the drive; the desk, the screens, the notices.
  {
    const G = [356.1, 59.75, 362.6, 64];
    const top = 3;
    const glass = C['ship-glass'];
    const ops = [
      {
        axis: 'z',
        c: G[0],
        at: 62.3,
        w: 1,
        y: 0,
        h: 2.2,
        door: { color: STEEL, name: 'Gatehouse' },
      },
      {
        axis: 'x',
        c: G[3],
        at: 361,
        w: 1,
        y: 0,
        h: 2.2,
        door: { color: STEEL, name: 'Gatehouse' },
      },
      { axis: 'z', c: G[0], at: 60.75, w: 1.1, y: 1, h: 1.1, glass },
      { axis: 'x', c: G[1], at: 357.6, w: 1.6, y: 1, h: 1.1, glass },
    ];
    n.push(
      ...roomWalls({
        floor: '#9a958a',
        rooms: [{ r: G, yb: 0, yt: top }],
        openings: ops,
        inside: C.offices,
        outside: BRICK,
      }),
    );
    n.push(
      ided(
        'gatehouse-roof',
        box(G[0] - 0.2, G[1] - 0.2, G[2] + 0.2, G[3] + 0.2, top, top + 0.15, '#6d7074'),
      ),
    );
    n.push(
      ided(
        'gatehouse-coping',
        drawn(G[0] - 0.25, G[1] - 0.25, G[2] + 0.25, G[3] + 0.25, top + 0.15, top + 0.22, COPING),
      ),
    );
    // sills and lintels, the door frames, a canopy over the gate-side door
    for (const [oi, o] of ops.entries()) {
      const outside = o.axis === 'z' ? (o.c === G[0] ? -1 : 1) : o.c === G[1] ? -1 : 1;
      const f = o.c + outside * 0.1;
      const skin = (a, b, y0, y1, p, col) =>
        o.axis === 'z'
          ? drawn(Math.min(f, f + outside * p), a, Math.max(f, f + outside * p), b, y0, y1, col)
          : drawn(a, Math.min(f, f + outside * p), b, Math.max(f, f + outside * p), y0, y1, col);
      const [a, b] = [o.at - o.w / 2, o.at + o.w / 2];
      const t = o.y + o.h;
      if (o.glass) {
        n.push(
          ided(`gatehouse-sill-${oi + 1}`, skin(a - 0.1, b + 0.1, o.y - 0.08, o.y, 0.1, COPING)),
        );
        n.push(
          ided(`gatehouse-head-${oi + 1}`, skin(a - 0.12, b + 0.12, t, t + 0.15, 0.03, COPING)),
        );
      } else {
        n.push(
          ided(`gatehouse-frame-${oi + 1}`, skin(a - 0.08, b + 0.08, t, t + 0.1, 0.04, STEEL)),
        );
        n.push(
          ided(
            `gatehouse-canopy-${oi + 1}`,
            skin(a - 0.35, b + 0.35, t + 0.25, t + 0.33, 0.8, STEEL),
          ),
        );
      }
    }
    // FUEL DEPOT to the ring road, over the window
    const cell = 0.06;
    n.push(
      ...paint('FUEL DEPOT', {
        at: [r2((G[0] + G[2]) / 2), 2.38, G[1] - 0.1],
        out: [0, -1],
        cell,
        color: '#e4dfd2',
      }).map((p, j) => ({ ...p, id: `gatehouse-name-${j + 1}` })),
    );
    n.push(
      ided(
        'gatehouse-downpipe',
        drawn(G[2] + 0.1, G[3] + 0.1, G[2] + 0.24, G[3] + 0.24, 0, top + 0.1, STEEL),
      ),
    );
    n.push(prefab('monitor-desk', 357.2, 62.8, { id: 'gatehouse-desk', yaw: 90 }));
    n.push(prefab('office-chair', 358.2, 62.6, { id: 'gatehouse-chair', yaw: -100 }));
    n.push(prefab('notice-board', 360.2, 59.86, { id: 'gatehouse-notices' }));
    n.push(prefab('water-cooler', 362.15, 60.4, { id: 'gatehouse-cooler', yaw: -90 }));
  }

  // the site board on the verge beside the gate, to the road
  {
    const [x0, x1, z] = [342.4, 344.8, 56.2];
    for (const [s, x] of [
      ['w', x0 + 0.2],
      ['e', x1 - 0.2],
    ])
      n.push(
        ided(
          `site-board-post-${s}`,
          box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 2.5, GALV_DARK),
        ),
      );
    n.push(ided('site-board', box(x0, z - 0.12, x1, z - 0.06, 1.3, 2.5, '#ece9e0')));
    n.push(
      ided(
        'site-board-band',
        drawn(x0 + 0.04, z - 0.13, x1 - 0.04, z - 0.12, 2.2, 2.45, '#b33a2e'),
      ),
    );
    const cell = 0.045;
    n.push(
      ...paint('FUEL DEPOT', {
        at: [(x0 + x1) / 2, 2.245, z - 0.13],
        out: [0, -1],
        cell,
        color: '#ece9e0',
      }).map((p, j) => ({ ...p, id: `site-board-name-${j + 1}` })),
    );
    for (const [j, w, y] of [
      [1, 1.6, 1.95],
      [2, 2.0, 1.8],
      [3, 1.4, 1.65],
      [4, 1.8, 1.5],
    ])
      n.push(
        ided(
          `site-board-rule-${j}`,
          drawn(
            (x0 + x1) / 2 - w / 2,
            z - 0.125,
            (x0 + x1) / 2 + w / 2,
            z - 0.12,
            y,
            y + 0.06,
            '#25282b',
          ),
        ),
      );
  }

  // CCTV at the corners and the gate, each watching into the site
  for (const [k, x, z, yaw] of [
    [1, W + 1, N + 1, 45],
    [2, W + 1, S - 1, 135],
    [3, E - 1.1, S - 1, -135],
    [4, 355.5, N + 0.8, -90],
    [5, E - 1.1, 96, -100],
  ])
    n.push(prefab('cctv-column', x, z, { id: `cctv-${k}`, yaw }));
  return n;
}
