// The Storage Sheds' perimeter fence (the user's call: a wall you can't see through round the
// sheds and the tower crane, with 3 or 4 ways in; precast concrete, a quality boundary), used
// by gen-port.mjs: map meters.
//
// Precast concrete panels between posts (concrete-panel-fence), too tall to jump, run from the
// Boathouse's corner north to the east road, west along the road's south side past the crane,
// and south down the cross road's side to the vehicle gate, then on to Shed 1's corner. The
// sheds' own walls, the Boathouse's and the water close the rest.
//
// The ways in, each its own kind:
// - The vehicle gate on the west, where the crane lane comes in: the wall's ends on heavy
//   posts, a steel bar gate parked open behind it, the booth and barrier inside
//   (port-sheds-grounds.mjs).
// - A crash on the road side by the sheds' site office: a container truck through the wall,
//   its open container still on the truck's bed across the breach, ramps of wreckage up into
//   it: the way in is through it, the AI's too.
// - A collapsed bay on the east side, facing the Boathouse, by the gantry crane: a stub low
//   enough to vault, so it's a player's way in that the AI doesn't path through.
// - A climb on the west run between the vehicle gate and Shed 1: crates stacked against the
//   wall on both sides, a vault over the top; a player's way.
// - Round the back, not through the wall: the lane between the ferry annex and Shed 1 runs
//   down to the quay behind the sheds.
//
// Panels can't lap, so the bays are all exactly 3 m: they're chained along the line, each
// starting where the last ended, turning toward the next corner as they reach it; each bay's
// post covers the joint. The open ends fall at the vehicle gate.
import { box, drawn, prefab } from './mapkit/nodes.mjs';

/** The east road's points (gen-port.mjs's roads) and width: the fence follows its south side. */
const ROAD = [
  [385, 212.8],
  [399.7, 214.55],
  [427, 217.7],
  [462, 228.9],
  [497, 239.75],
  [532, 250.25],
];
const ROAD_W = 9.5;
const OFF = ROAD_W / 2 + 1.6; // the fence's line, off the road's middle

const PANEL = 3;
const sub = (a, b) => [b[0] - a[0], b[1] - a[1]];
const len = (v) => Math.hypot(v[0], v[1]);
const unit = (v) => [v[0] / len(v), v[1] / len(v)];
/** The road side's line: each road point moved OFF to the south, on the bisector at bends. */
function sideLine() {
  const n = (d) => [-d[1], d[0]]; // the south side of a segment heading d
  return ROAD.map((p, i) => {
    const ds = [
      i > 0 && unit(sub(ROAD[i - 1], p)),
      i < ROAD.length - 1 && unit(sub(p, ROAD[i + 1])),
    ].filter(Boolean);
    const ns = ds.map(n);
    const b = unit([ns.reduce((s, q) => s + q[0], 0), ns.reduce((s, q) => s + q[1], 0)]);
    const k = OFF / (b[0] * ns[0][0] + b[1] * ns[0][1]);
    return [p[0] + b[0] * k, p[1] + b[1] * k];
  });
}
/** The point on a polyline at a given x. */
function atX(line, x) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    if ((x - a[0]) * (x - b[0]) <= 0) {
      const t = (x - a[0]) / (b[0] - a[0]);
      return [x, a[1] + t * (b[1] - a[1])];
    }
  }
  throw new Error(`no fence line at x ${x}`);
}

/** The fence's nodes; its marks on the ground (skid marks) go into `marks` (the map's). */
export function shedsFence({ marks = [] } = {}) {
  const out = [];
  let k = 0;
  const put = (name, node) => out.push({ id: `sheds-fence-${name}-${++k}`, ...node });

  const side = sideLine();
  const E = atX(side, 513.5); // the north-east corner, clear of the gantry crane's legs
  const W = atX(side, 394); // the north-west corner, by the cross road
  const B = [510.3, 278.75]; // the Boathouse's north-west corner
  const GATE = [394, 233.3, 240.3]; // the vehicle gate: the crane lane's width, kept open
  const S1 = [394, 252.6]; // Shed 1's north-west corner
  // the road's bends between the corners (one within a few meters of a corner is dropped)
  const bends = side.filter((p) => p[0] < E[0] - 8 && p[0] > W[0] + 8).reverse();

  /**
   * Bays chained from p toward each target in turn (heading `back` reverses each bay, so its
   * post is at the far end); stops when `stop` says the next bay would go too far.
   */
  const bays = [];
  const chain = (p, targets, { back = false, stop = () => false } = {}) => {
    for (const [ti, t] of targets.entries()) {
      const last = ti === targets.length - 1;
      for (;;) {
        const v = sub(p, t);
        if (len(v) < (last ? PANEL : PANEL / 2)) break;
        const d = unit(v);
        const q = [p[0] + d[0] * PANEL, p[1] + d[1] * PANEL];
        if (stop(q)) return p;
        const h = back ? [-d[0], -d[1]] : d;
        bays.push({
          x: p[0] + d[0] * 1.5,
          z: p[1] + d[1] * 1.5,
          yaw: Math.round((Math.atan2(-h[1], h[0]) * 18000) / Math.PI) / 100,
          id: 'concrete-panel-fence',
        });
        p = q;
      }
    }
    return p;
  };
  // clockwise from the Boathouse, so each bay's +z faces out: north, west, south to the gate
  const north = chain(B, [E, ...bends, W, [GATE[0], GATE[1]]], {
    stop: (q) => q[1] > GATE[1] + 0.05 && q[0] < W[0] + 1,
  });
  // from Shed 1's corner north to the gate, each bay turned to face out as the rest
  const south = chain(S1, [[GATE[0], GATE[2]]], { back: true, stop: (q) => q[1] < GATE[2] - 0.05 });
  // The run's first bay has its post at the gate end, so a post closes the joint against Shed
  // 1's corner (turned 8°, it stands off the line's end).
  put('end-post', box(S1[0] - 0.15, S1[1] - 0.15, S1[0] + 0.15, S1[1] + 0.15, 0, 2.6, '#9d998f'));

  const nearest = ([x, z]) =>
    bays.reduce(
      (m, q, i) =>
        Math.hypot(q.x - x, q.z - z) < Math.hypot(bays[m].x - x, bays[m].z - z) ? i : m,
      0,
    );
  bays[nearest([512, 266])].id = 'concrete-panel-fence-down';

  // The crash on the road side: a container truck came off the road and through the wall,
  // two bays down (the user's call: the container up on its truck's bed). The open container
  // lies across the breach on the bed, ramps of wreckage up into it at both ends: the way in
  // is through it (the AI's too). Broken stubs of the
  // wall close in on its sides, so nothing else gets past; the tractor is jackknifed inside,
  // clear of the container's front end. (The bays run west here, so the one before the
  // nearest is east of it.)
  const ci = nearest([472, 238]);
  const [eastBay, westBay] = [bays[ci - 1], bays[ci]];
  const th = (westBay.yaw * Math.PI) / 180;
  const t = [Math.cos(th), -Math.sin(th)]; // along the wall, west
  const nOut = [Math.sin(th), Math.cos(th)]; // out to the road
  const g0 = [eastBay.x - t[0] * 1.5, eastBay.z - t[1] * 1.5];
  const g1 = [westBay.x + t[0] * 1.5, westBay.z + t[1] * 1.5];
  bays.splice(ci - 1, 2);
  for (const p of bays)
    put(p.id.replace('concrete-panel-', ''), prefab(p.id, p.x, p.z, { yaw: p.yaw }));

  // The climb on the west run, south of the vehicle gate toward Shed 1 (the user's spot):
  // crates stacked against the wall on both sides, mid-bay (clear of the posts). Up a stock crate onto two crates stacked, over
  // the wall (a vault: it stands 0.8 m above the top crate), down two crates stacked inside
  // and the crate before them.
  // Either way over; a player's way, the AI's nav doesn't climb.
  {
    const wb = bays[nearest([393, 249])];
    const wt = (wb.yaw * Math.PI) / 180;
    const out = [Math.sin(wt), Math.cos(wt)]; // outward, the bay's +z
    const along = [Math.cos(wt), -Math.sin(wt)];
    const P = (off, s = 0) => [
      wb.x + out[0] * off + along[0] * s,
      wb.z + out[1] * off + along[1] * s,
    ];
    const y = Math.round(wb.yaw * 100) / 100;
    // outside: a stock crate up to two crates stacked; inside the same, a crate up to two
    const [c0, c1, c2, c3, c4, c5] = [
      P(0.48, 0.2),
      P(1.38, 0.1),
      P(0.48, -1.15),
      P(-0.48, -0.1),
      P(-1.32, -0.05),
      P(-0.55, 1.2),
    ];
    put('climb-crate', prefab('crate', c0[0], c0[1], { yaw: y }));
    put('climb-crate', prefab('crate', c0[0], c0[1], { yaw: y + 4 }, 0.81));
    put('climb-step', prefab('stock-crate', c1[0], c1[1], { yaw: y - 5 }));
    put('climb-crate', prefab('crate', c2[0], c2[1], { yaw: y + 9 }));
    put('climb-landing', prefab('crate', c3[0], c3[1], { yaw: y + 2 }));
    put('climb-landing', prefab('crate', c3[0], c3[1], { yaw: y - 3 }, 0.81));
    put('climb-step-in', prefab('crate', c4[0], c4[1], { yaw: y + 1 }));
    put('climb-stock', prefab('stock-crate', c5[0], c5[1], { yaw: y + 6 }));
  }
  const mid = [(g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2];
  /** A point s along the wall (west +) and v out (road +) from the breach's middle. */
  const at = (sAlong, v) => [
    mid[0] + t[0] * sAlong + nOut[0] * v,
    mid[1] + t[1] * sAlong + nOut[1] * v,
  ];
  const yawOf = (d) => Math.round((Math.atan2(d[0], d[1]) * 18000) / Math.PI) / 100; // +z along d
  const ang = (20 * Math.PI) / 180;
  const a = [
    nOut[0] * Math.cos(ang) + t[0] * Math.sin(ang),
    nOut[1] * Math.cos(ang) + t[1] * Math.sin(ang),
  ];
  const cc = [mid[0] - a[0] * 2.2, mid[1] - a[1] * 2.2]; // crossing the wall line at the middle
  // the wreck: the container still on its collapsed trailer, the tractor jackknifed inside
  put('crash-wreck', prefab('container-truck-wreck', cc[0], cc[1], { yaw: yawOf([-a[0], -a[1]]) }));
  // its skid marks: along the road from the west, swerving in to the wall, the twin tracks
  // of its wheels, ending at the container's torn-off door. Marks on the ground (the map's
  // marks, one continuous strip each), so a bend neither laps nor parts.
  {
    const path = [
      [16, 7.6],
      [11, 7.5],
      [7.5, 7.0],
      [5, 6.0],
      [3.0, 4.9],
      [1.5, 4.05],
    ].map(([sA, v]) => at(sA, v));
    for (const side of [-1.05, 1.05]) {
      const pts = path.map((p, i) => {
        const d = unit(sub(path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]));
        return [
          Math.round((p[0] - d[1] * side) * 100) / 100,
          Math.round((p[1] + d[0] * side) * 100) / 100,
        ];
      });
      marks.push({
        id: `sheds-crash-skid-${side < 0 ? 1 : 2}`,
        points: pts,
        width: 0.32,
        color: '#2b2b2d',
      });
    }
  }
  // the wall's broken ends: a post left standing at the east end, stubs either side of the
  // container (too tall to vault, too thin to stand on)
  put('crash-post', box(g0[0] - 0.12, g0[1] - 0.12, g0[0] + 0.12, g0[1] + 0.12, 0, 2.6, '#9d998f'));
  const wallYaw = westBay.yaw;
  for (const [s0, s1, h] of [
    [-2.86, -1.66, 2.0],
    [1.66, 2.86, 1.8],
  ]) {
    const [x, z] = at((s0 + s1) / 2, 0);
    put('crash-stub', {
      type: 'box',
      pos: [x, 0, z].map((v) => Math.round(v * 100) / 100),
      size: [s1 - s0, h, 0.1],
      yaw: wallYaw,
      color: '#aaa69c',
    });
    for (const [ds, dh] of [
      [-0.3, 0.12],
      [0.25, 0.2],
    ]) {
      const [bx, bz] = at((s0 + s1) / 2 + ds, 0);
      put('crash-stub-edge', {
        type: 'box',
        pos: [bx, h, bz].map((v) => Math.round(v * 100) / 100),
        size: [0.35, dh, 0.09],
        yaw: wallYaw,
        color: '#aaa69c',
        collide: false,
      });
    }
  }
  // the fallen panels and rubble, outside on the verge and inside
  for (const [sA, v, w, d, yawOff] of [
    [-2.6, 1.6, 2.2, 1.0, 14],
    [3.5, 1.6, 1.8, 0.9, -22],
    [-3.8, -1.7, 1.6, 0.8, 35],
  ]) {
    const [x, z] = at(sA, v);
    put('crash-panel', {
      type: 'box',
      pos: [Math.round(x * 100) / 100, 0, Math.round(z * 100) / 100],
      size: [w, 0.12, d],
      yaw: wallYaw + yawOff,
      color: '#aaa69c',
    });
  }
  for (const [sA, v, r] of [
    [-1.9, 0.7, 0.3],
    [1.9, -0.8, 0.25],
    [-3.3, -0.6, 0.2],
    [2.9, 2.0, 0.22],
    [0.0, -7.4, 0.18],
  ]) {
    const [x, z] = at(sA, v);
    put('crash-rubble', drawn(x - r, z - r, x + r, z + r, 0, r * 0.8, '#9d998f', { yaw: 30 }));
  }
  // the trailer's rear axles, sheared off on the verge
  {
    const [x, z] = at(-4.6, 2.4);
    put('crash-axle', {
      type: 'box',
      pos: [Math.round(x * 100) / 100, 0.1, Math.round(z * 100) / 100],
      size: [2.9, 0.5, 0.6],
      yaw: wallYaw + 25,
      color: '#3a3a3e',
    });
    for (const [ds, dv] of [
      [-1.2, 0.5],
      [0.9, -0.6],
    ]) {
      const [tx, tz] = at(-4.6 + ds, 2.4 + dv);
      put('crash-tire', {
        type: 'cylinder',
        pos: [Math.round(tx * 100) / 100, 0, Math.round(tz * 100) / 100],
        radius: 0.55,
        height: 0.42,
        color: '#232323',
        sides: 12,
        collide: false,
      });
    }
  }

  // The vehicle gate: heavy posts at the wall's two open ends, a bar gate parked open behind
  // the north side.
  for (const [x, z] of [north, south])
    put('gate-post', box(x - 0.18, z - 0.18, x + 0.18, z + 0.18, 0, 2.9, '#5d6266'));
  put('bar-gate', prefab('steel-bar-fence', north[0] + 0.6, north[1] - 1.7, { yaw: 90 }));
  return out;
}
