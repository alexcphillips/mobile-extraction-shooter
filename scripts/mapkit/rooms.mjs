// Rooms to walls and slabs (MK, 2026-11-15, for d2's nightclub): a building as a list of
// rectangular rooms, each with the height its walls run (bottom to top), and its doorways;
// out come wall nodes, one per straight run of edge, fitted so no two cut into each other.
//
//   roomWalls({ rooms, openings, inside, outside })  → wall, door and extra nodes
//   planSegments({ xs, zs, spaceAt, yb, yt })       → walls worked out from a plan's spaces, for roomWalls' `segs`
//   union(rects, holes, bottom, top, color)          → boxes covering rects less holes
//
// Rooms: { r: [x0, z0, x1, z1], yb, yt } (yb the floor its walls stand on, yt the ceiling
// they reach). Two rooms sharing an edge share one wall. Where a taller room's wall covers
// a shorter one's on the same line (a two-storey hall beside a wing), the taller one stands
// and the shorter is left out. A wall along x runs on over a corner (covering it) and stops
// at the face of a wall it meets side-on or crosses; a wall along z stops short of a wall
// along x passing its end, unless it carries on past it. Walls with a room on only one side
// (or open air) take the outside color.
//
// Openings: { axis: 'x' | 'z', c, at, w, y, h, glass?, door?, extra? }: a doorway w wide
// centered `at` along the wall on line c (axis 'x': a wall along x at z = c; 'z': along z
// at x = c), from the floor at y (absolute) up h. It goes in whichever wall on that line
// spans y. `door` adds a door node ({ key?, color?, name?, vacancy?, hinge? }). Openings may not overlap along one
// wall even at different heights (the compiler refuses them), so stagger a storey's.
// docs/tech/editors.md → Map kit.

import { box, r2, r3 } from './nodes.mjs';

const EPS = 1e-6;
const T = 0.1;

/** Intervals [a, b] merged where they touch or overlap. */
function merge(spans) {
  const out = [];
  for (const s of [...spans].sort((p, q) => p[0] - q[0]))
    if (out.length && s[0] <= out.at(-1)[1] + EPS) out.at(-1)[1] = Math.max(out.at(-1)[1], s[1]);
    else out.push([...s]);
  return out;
}

/** Intervals less [a, b]. */
const minus = (spans, [a, b]) =>
  spans.flatMap(([s, e]) =>
    [
      [s, Math.min(e, a)],
      [Math.max(s, b), e],
    ].filter(([p, q]) => q - p > EPS),
  );

const overlapsY = (p, q) => Math.min(p.yt, q.yt) - Math.max(p.yb, q.yb) > EPS;

/**
 * Wall segments for one floor of a plan whose halls are open floor (Blackwater's Customs): every
 * edge where `spaceAt(x, z)` changes, so halls sharing a space have no wall between them. `xs`
 * and `zs` are the plan's grid lines. Pass the result to `roomWalls` as `segs`. A wall along x
 * is split where one along z crosses it, so the two never cut into each other.
 */
export function planSegments({ xs, zs, spaceAt, yb, yt }) {
  const sort = (v) => [...new Set(v.map(r3))].sort((a, b) => a - b);
  const [gx, gz] = [sort(xs), sort(zs)];
  const mid = (g, k) => (k < 0 ? g[0] - 1 : k >= g.length - 1 ? g.at(-1) + 1 : (g[k] + g[k + 1]) / 2);
  const run = (axis, lines, along, at) =>
    lines.flatMap((c, k) => {
      const spans = [];
      for (let i = 0; i < along.length - 1; i++) {
        const t = mid(along, i);
        if (at(mid(lines, k - 1), t) !== at(mid(lines, k), t)) spans.push([along[i], along[i + 1]]);
      }
      return merge(spans).map(([a, b]) => ({ axis, c, a, b, yb, yt }));
    });
  const alongZ = run('z', gx, gz, (x, z) => spaceAt(x, z));
  const alongX = run('x', gz, gx, (z, x) => spaceAt(x, z)).flatMap((s) => {
    const cuts = alongZ.filter((w) => w.c > s.a + EPS && w.c < s.b - EPS && w.a < s.c - EPS && w.b > s.c + EPS).map((w) => w.c);
    const ends = [s.a, ...cuts, s.b];
    return ends.slice(1).map((b, i) => ({ ...s, a: ends[i], b }));
  });
  return [...alongX, ...alongZ];
}

/**
 * Wall segments {axis, c, a, b, yb, yt}: room edges merged per line and height. `gaps`
 * ({axis, c, a, b}) are edges with no wall at all, where a stair's landing or a recess is part
 * of the space it opens onto; a doorway there would leave stubs either side and a lintel.
 */
export function segments(rooms, gaps = []) {
  const lines = new Map();
  const put = (axis, c, a, b, yb, yt) => {
    const k = `${axis}|${c}|${yb}|${yt}`;
    const v = lines.get(k) ?? { axis, c, yb, yt, spans: [] };
    v.spans.push([a, b]);
    lines.set(k, v);
  };
  for (const {
    r: [x0, z0, x1, z1],
    yb,
    yt,
  } of rooms) {
    put('x', z0, x0, x1, yb, yt);
    put('x', z1, x0, x1, yb, yt);
    put('z', x0, z0, z1, yb, yt);
    put('z', x1, z0, z1, yb, yt);
  }
  const all = [...lines.values()].map((l) => ({ ...l, spans: merge(l.spans) }));
  const segs = [];
  for (const l of all) {
    let spans = l.spans;
    // A taller wall on the same line covering this one's height wins.
    for (const o of all)
      if (
        o !== l &&
        o.axis === l.axis &&
        Math.abs(o.c - l.c) < EPS &&
        o.yb <= l.yb + EPS &&
        o.yt >= l.yt - EPS
      )
        for (const s of o.spans) spans = minus(spans, s);
    for (const g of gaps) if (g.axis === l.axis && Math.abs(g.c - l.c) < EPS) spans = minus(spans, [g.a, g.b]);
    for (const [a, b] of spans) segs.push({ axis: l.axis, c: l.c, a, b, yb: l.yb, yt: l.yt });
  }
  return segs;
}

/** A plan's ways marked `full` (the whole edge open, no wall) as `segments`' gaps. */
export const fullGaps = (doors) =>
  doors.filter((d) => d.full).map((d) => {
    const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
    return { axis: d.axis, c, a: at - d.w / 2, b: at + d.w / 2 };
  });

/** Whether a point at height y is inside a room whose walls span y. */
const inRoom = (rooms, x, z, y) =>
  rooms.some(
    ({ r: [x0, z0, x1, z1], yb, yt }) =>
      x > x0 + EPS && x < x1 - EPS && z > z0 + EPS && z < z1 - EPS && y > yb && y < yt,
  );

/** Whether a segment has open air (no room) on either side anywhere along it. */
function outer(rooms, s) {
  const y = (s.yb + s.yt) / 2;
  const n = Math.max(2, Math.ceil((s.b - s.a) / 1.5));
  for (let k = 0; k <= n; k++) {
    const t = s.a + 0.25 + ((s.b - s.a - 0.5) * k) / n;
    const sides =
      s.axis === 'x'
        ? [
            [t, s.c - 0.3],
            [t, s.c + 0.3],
          ]
        : [
            [s.c - 0.3, t],
            [s.c + 0.3, t],
          ];
    if (sides.some(([x, z]) => !inRoom(rooms, x, z, y))) return true;
  }
  return false;
}

/**
 * `floor` (a color) also lays a drawn floor over the lowest rooms (those standing at the least
 * yb), out under their walls, `floorTop` (FLOOR_TOP) above that, higher for a plinth: a building on bare ground otherwise shows
 * grass inside (the user's report, 2026-12-02; the overlap check's `bare`). Upper storeys
 * keep their builders' own slabs.
 */
export const FLOOR_TOP = 0.04;
export function roomWalls({
  rooms,
  openings = [],
  inside,
  outside,
  thick = 0.2,
  floor,
  floorTop = FLOOR_TOP,
  segs = segments(rooms),
}) {
  const xs = segs.filter((s) => s.axis === 'x');
  const zs = segs.filter((s) => s.axis === 'z');
  const nodes = [];
  const used = new Set();

  for (const s of xs) {
    const end = (x, out) => {
      const at = zs.filter(
        (w) => Math.abs(w.c - x) < EPS && overlapsY(w, s) && s.c >= w.a - EPS && s.c <= w.b + EPS,
      );
      if (!at.length) return x;
      // Through the middle of one, or where two meet end to end: stop at its face.
      const through =
        at.some((w) => s.c > w.a + EPS && s.c < w.b - EPS) ||
        (at.some((w) => Math.abs(w.b - s.c) < EPS) && at.some((w) => Math.abs(w.a - s.c) < EPS));
      return through ? x - out * T : x + out * T;
    };
    nodes.push(wall(s, end(s.a, -1), end(s.b, 1)));
  }
  for (const s of zs) {
    const end = (z, out) => {
      const goesOn = zs.some(
        (w) =>
          w !== s &&
          Math.abs(w.c - s.c) < EPS &&
          overlapsY(w, s) &&
          (out < 0 ? Math.abs(w.b - z) < EPS : Math.abs(w.a - z) < EPS),
      );
      if (goesOn) return z;
      const passes = xs.some(
        (w) => Math.abs(w.c - z) < EPS && overlapsY(w, s) && s.c >= w.a - EPS && s.c <= w.b + EPS,
      );
      return passes ? z - out * T : z;
    };
    nodes.push(wall(s, end(s.a, -1), end(s.b, 1)));
  }

  function wall(s, a, b) {
    const mid = (a + b) / 2;
    const ops = openings.filter(
      (o) =>
        o.axis === s.axis &&
        Math.abs(o.c - s.c) < EPS &&
        o.y >= s.yb - EPS &&
        o.y < s.yt - EPS &&
        o.at > s.a &&
        o.at < s.b,
    );
    for (const o of ops) used.add(o);
    return {
      type: 'wall',
      pos: s.axis === 'x' ? [r3(mid), r2(s.yb), r3(s.c)] : [r3(s.c), r2(s.yb), r3(mid)],
      ...(s.axis === 'z' ? { yaw: 90 } : {}),
      size: [r3(b - a), r2(s.yt - s.yb), thick],
      color: outer(rooms, s) ? outside : inside,
      openings: ops.map((o) => ({
        along: r3(s.axis === 'x' ? o.at - mid : mid - o.at),
        width: o.w,
        bottom: r2(o.y - s.yb),
        top: r2(o.y - s.yb + o.h),
        ...(o.glass ? { glass: o.glass } : {}),
        ...(o.bulletproof ? { bulletproof: true } : {}),
      })),
    };
  }

  const missed = openings.filter((o) => !used.has(o));
  if (missed.length)
    throw new Error(
      `openings on no wall: ${missed.map((o) => `${o.axis} ${o.c} @${o.at} y${o.y}`).join(', ')}`,
    );

  for (const o of openings)
    if (o.door) {
      const [x, z] = o.axis === 'x' ? [o.at, o.c] : [o.c, o.at];
      nodes.push({
        type: 'door',
        pos: [r2(x), r2(o.y), r2(z)],
        ...(o.axis === 'z' ? { yaw: 90 } : {}),
        size: [r2(o.w - 0.04), r2(o.h - 0.02)],
        ...(o.door.key ? { key: o.door.key, thickness: 0.12 } : {}),
        ...(o.door.name ? { name: o.door.name } : {}),
        ...(o.door.hinge ? { hinge: o.door.hinge } : {}),
        ...(o.door.vacancy ? { vacancy: true } : {}),
        color: o.door.color ?? '#6a6e72',
      });
    }
  if (floor) {
    const low = Math.min(...rooms.map((r) => r.yb));
    // Out under the walls, 4 mm short of their far faces: level with one, the flush-face fix
    // (coplanar-faces.mjs) pulls the floor back on that side and opens a crack at its neighbor.
    const under = thick / 2 - 0.004;
    const rects = rooms
      .filter((r) => r.yb === low)
      .map(({ r: [x0, z0, x1, z1] }) => [x0 - under, z0 - under, x1 + under, z1 + under]);
    nodes.push(...union(rects, [], low, low + floorTop, floor, { collide: false }));
  }
  return nodes;
}

const r4 = (n) => Math.round(n * 10000) / 10000;

/** Boxes covering a union of rects [x0, z0, x1, z1] less holes, merged band by band. */
export function union(rects, holes, bottom, top, color, extra = {}) {
  const all = [...rects, ...holes];
  const xs = [...new Set(all.flatMap((r) => [r[0], r[2]]))].sort((a, b) => a - b);
  const zs = [...new Set(all.flatMap((r) => [r[1], r[3]]))].sort((a, b) => a - b);
  const inside = (rs, x, z) => rs.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  const bands = [];
  for (let j = 0; j < zs.length - 1; j++) {
    const z = (zs[j] + zs[j + 1]) / 2;
    const runs = [];
    for (let i = 0; i < xs.length - 1; i++) {
      const x = (xs[i] + xs[i + 1]) / 2;
      if (!inside(rects, x, z) || inside(holes, x, z)) continue;
      if (runs.length && runs.at(-1)[1] === xs[i]) runs.at(-1)[1] = xs[i + 1];
      else runs.push([xs[i], xs[i + 1]]);
    }
    const prev = bands.at(-1);
    if (prev && prev.z1 === zs[j] && JSON.stringify(prev.runs) === JSON.stringify(runs))
      prev.z1 = zs[j + 1];
    else bands.push({ z0: zs[j], z1: zs[j + 1], runs });
  }
  return bands.flatMap(({ z0, z1, runs }) =>
    runs.map(([x0, x1]) => {
      // Finer than a millimeter: rounded to the centimeter it opens a crack between
      // neighbors (the user's notes, 2026-12-09).
      const b = box(x0, z0, x1, z1, bottom, top, color, extra);
      return {
        ...b,
        pos: [r4((x0 + x1) / 2), b.pos[1], r4((z0 + z1) / 2)],
        size: [r4(x1 - x0), b.size[1], r4(z1 - z0)],
      };
    }),
  );
}
