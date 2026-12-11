// A paved apron square to a building (the user's call, after the map's paving, square to the
// map, left grass wedges round turned buildings): strips across the building's frame from one
// of its faces out until they're under a road, where the road hides their ends. In map
// meters, turned with the building, for the map's Paving group. They lie a centimeter under
// the map's paving (`top`), in its color, so where the two overlap they read as one.

/**
 * @param {object} o
 * @param {string} o.id the strips' id prefix
 * @param {[number, number]} o.pos the building group's position (map x, z)
 * @param {number} o.yaw the building group's yaw, in degrees
 * @param {[number, number]} o.span the apron's extent along the face, in the building's x
 * @param {number} o.from the face's line, in the building's z
 * @param {1 | -1} o.dir which way the apron runs from it, along the building's z
 * @param {{ width: number, points: [number, number][] }[]} o.roads the roads it runs out to
 * @param {string} o.color
 * @param {number} o.top the map's paving's top
 * @param {number} [o.step] the strips' width (4 m)
 */
export function pavedApron({ id, pos, yaw, span, from, dir, roads, color, top, step = 4 }) {
  const a = (yaw * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const W = (x, z) => [pos[0] + x * c + z * s, pos[1] - x * s + z * c];
  const under = ([x, z]) =>
    roads.some(({ width, points }) =>
      points.slice(1).some(([bx, bz], i) => {
        const [ax, az] = points[i];
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - ax - t * dx, z - az - t * dz) < width / 2 - 0.5;
      }),
    );
  const r2 = (v) => Math.round(v * 100) / 100;
  // Placed to the millimeter and lapped over the next one: a centimeter's rounding left
  // cracks of grass between turned strips (the user's note, 2026-12-10).
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const LAP = 0.02;
  const out = [];
  const [X0, X1] = span;
  for (let xa = X0, k = 0; xa < X1 - 0.01; xa += step, k++) {
    const xb = Math.min(X1, xa + step);
    let d = 0;
    while (d < 40 && !(under(W(xa, from + dir * d)) && under(W(xb, from + dir * d)))) d += 0.5;
    const [mx, mz] = W((xa + xb + (xb < X1 ? LAP : 0)) / 2, from + (dir * d) / 2);
    out.push({
      id: `${id}-${k + 1}`,
      type: 'box',
      pos: [r3(mx), 0, r3(mz)],
      size: [r2(xb - xa + (xb < X1 ? LAP : 0)), r2(top - 0.01), r2(d)],
      yaw: r2(yaw),
      color,
      collide: false,
    });
  }
  return out;
}
