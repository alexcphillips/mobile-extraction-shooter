// The Port's outer perimeter (docs/features/maps/port.md → Outskirts), used by gen-port.mjs, in
// map meters. Where land meets the play area's edge (north, west, east and the south-east
// corner) the port is closed the way a real one is, not by an invisible wall on open grass:
//
// - A galvanized palisade just inside the edge, pales out and rails in, bays fitted post to
//   post between fixed ends (the shore, the rail tunnel's portal, the gates), so no gap is
//   left that a player could take. See-through, not crossed: the pales are past a jump's reach
//   and pointed.
// - A gate where each road leaves: heavy posts either side, and palisade leaves. At an
//   extraction's road the leaves stand open, folded back against the fence inside (the way
//   out is the road on through them); elsewhere they're shut across the road. A CCTV column
//   watches each gate.
// - Outside, out of reach, a treeline on the bank the ground rises into, so the edge reads as
//   woods beyond a fence rather than grass ending. Random on its own seed, as woods are.
//
// The invisible edge walls stay behind it all: the fence is what you see and walk into.
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';

const BAY = 3.12; // a palisade-fence bay, post to post
const LEAF = 4.17; // a depot-gate-leaf, hinge to tip
const IN = 0.5; // the fence line, this far inside the edge
const STEEL = '#7f878a';

/**
 * The fence lines: `along` x or z at `at`, from `a` to `b` along it, `out` its outward side
 * (±1 across it). Ends: the NW corner, the shore, the rail tunnel portal's north pier, the SE corner.
 */
function lines(W, D) {
  return [
    { id: 'n', alongX: true, at: IN, a: IN, b: 331.8, out: -1 },
    { id: 'w', alongX: false, at: IN, a: IN + 0.12, b: 280.8, out: -1 },
    { id: 'e', alongX: false, at: W - IN, a: 238.4, b: D - IN, out: 1 },
    { id: 's', alongX: true, at: D - IN, a: 586.4, b: W - IN - 0.12, out: 1 },
  ];
}

/** Where a road's center line crosses a fence line: [t along the line, half the opening]. */
function crossing(road, l) {
  const pts = road.points;
  for (let i = 1; i < pts.length; i++) {
    const [p, q] = [pts[i - 1], pts[i]];
    const [pc, qc] = l.alongX ? [p[1], q[1]] : [p[0], q[0]];
    if ((pc - l.at) * (qc - l.at) > 0 || pc === qc) continue;
    const f = (l.at - pc) / (qc - pc);
    const t = l.alongX ? p[0] + f * (q[0] - p[0]) : p[1] + f * (q[1] - p[1]);
    if (t < l.a || t > l.b) continue;
    // the road's width measured along the fence, for a road crossing at a slant
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const cos = Math.abs(l.alongX ? dz : dx) / Math.hypot(dx, dz);
    return [t, road.width / 2 / cos];
  }
  return null;
}

/**
 * The outer fence, its gates and the treeline outside. `roads` the map's roads (meters),
 * `extracts` the extraction zones' rectangles [x0, z0, x1, z1], `groundAt` the terrain.
 */
export function perimeter({ W, D, roads, extracts, groundAt }) {
  const fence = [];
  const gates = [];
  const at = (l, t, off = 0) => (l.alongX ? [t, l.at - l.out * off] : [l.at - l.out * off, t]);
  // the palisade faces out: its pales on +z, its rails behind
  const yawOut = (l) => (l.alongX ? (l.out > 0 ? 0 : 180) : l.out > 0 ? 90 : -90);
  for (const l of lines(W, D)) {
    // the gates on this line, in order along it
    const cuts = [];
    for (const road of roads) {
      const c = crossing(road, l);
      if (!c) continue;
      const [t, half] = c;
      const [x, z] = at(l, t);
      const open = extracts.some(
        ([x0, z0, x1, z1]) => x > x0 - 15 && x < x1 + 15 && z > z0 - 15 && z < z1 + 15,
      );
      // a shut gate is its two leaves wide; an open one the road and a margin
      const h = open ? half + 0.9 : LEAF + 0.37;
      if (!open && half + 0.3 > h)
        throw new Error(`perimeter: ${road.id} is too wide for a shut gate`);
      cuts.push({ road: road.id, t, h, open });
    }
    cuts.sort((p, q) => p.t - q.t);
    // the runs between the line's ends and the gates, bays fitted to each
    const ends = [l.a, ...cuts.flatMap((c) => [c.t - c.h, c.t + c.h]), l.b];
    for (let r = 0; r < ends.length; r += 2) {
      const [a, b] = [ends[r], ends[r + 1]];
      const n = Math.floor((b - a) / (BAY + 0.02));
      if (n < 1) continue;
      const s = (b - a) / n;
      for (let k = 0; k < n; k++) {
        const [x, z] = at(l, a + s * (k + 0.5));
        fence.push(
          prefab('palisade-fence', r2(x), r2(z), {
            id: `pf-${l.id}-${r / 2 + 1}-${k + 1}`,
            yaw: yawOut(l),
          }),
        );
      }
    }
    for (const c of cuts) {
      const g = `pg-${c.road}`;
      for (const [side, t] of [
        [-1, c.t - c.h],
        [1, c.t + c.h],
      ]) {
        // the post, on the fence line at the opening's edge, and its cap
        const [x, z] = at(l, t - side * 0.15);
        gates.push({
          id: `${g}-post-${side < 0 ? 'a' : 'b'}`,
          ...box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0, 2.9, STEEL),
        });
        gates.push({
          id: `${g}-cap-${side < 0 ? 'a' : 'b'}`,
          ...drawn(x - 0.19, z - 0.19, x + 0.19, z + 0.19, 2.9, 2.96, STEEL),
        });
        // the leaf: shut, from this post into the opening; open, folded back against the fence
        // inside, from this post away from it
        const dir = c.open ? side : -side; // which way along the line the leaf runs
        const [hx, hz] = at(l, t - side * 0.32, c.open ? 0.45 : 0);
        const yaw = l.alongX ? (dir > 0 ? 0 : 180) : dir > 0 ? -90 : 90;
        gates.push(
          prefab('depot-gate-leaf', r2(hx), r2(hz), {
            id: `${g}-leaf-${side < 0 ? 'a' : 'b'}`,
            yaw,
          }),
        );
      }
      // a CCTV column inside, beside the gate's first post, watching the road
      const [cx, cz] = at(l, c.t - c.h - 2.2, 1.2);
      gates.push(prefab('cctv-column', r2(cx), r2(cz), { id: `${g}-cctv`, yaw: yawOut(l) + 180 }));
    }
  }
  return { fence, gates, trees: treeline({ W, D, roads, groundAt }) };
}

/** The treeline on the ground outside the fence, on its own seed. */
function treeline({ W, D, roads, groundAt }) {
  let s = 29;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const segDist = (x, z, [ax, az], [bx, bz]) => {
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  };
  const onRoad = (x, z) =>
    roads.some((r) =>
      r.points.some((p, i) => i > 0 && segDist(x, z, r.points[i - 1], p) < r.width / 2 + 3),
    );
  // bands outside the edges where there's land: [x0, z0, x1, z1]
  const bands = [
    [-20, -20, 330, -3],
    [-20, -3, -3, 277],
    [W + 3, 236, W + 28, D + 28],
    [586, D + 3, W + 3, D + 28],
  ];
  const out = [];
  for (const [x0, z0, x1, z1] of bands) {
    const count = Math.round(((x1 - x0) * (z1 - z0)) / 12);
    for (let k = 0; k < count; k++) {
      const x = x0 + rand() * (x1 - x0);
      const z = z0 + rand() * (z1 - z0);
      const broad = rand() < 0.08;
      const yaw = Math.round(rand() * 360);
      if ([0, 2, -2].some((d) => groundAt(x + d, z) < -0.05 || groundAt(x, z + d) < -0.05))
        continue;
      if (onRoad(x, z)) continue;
      if (out.some((t) => Math.hypot(t.pos[0] - x, t.pos[2] - z) < 3)) continue;
      out.push(
        prefab(
          broad ? 'broadleaf-tree' : 'pine-tree',
          r2(x),
          r2(z),
          { id: `outer-tree-${out.length + 1}`, yaw },
          // sunk unlike amounts: crowns at one height tear where they meet
          r2(groundAt(x, z) - 0.15 - (broad ? 0.02 * (out.length % 7) : 0)),
        ),
      );
    }
  }
  return out;
}
