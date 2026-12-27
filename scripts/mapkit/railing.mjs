// Open steel railings outdoors (the sheds' yard platform, the supply ship): posts and a top
// rail that collide, so bodies don't pass between the posts, and a drawn mid rail (detail).
// The halls' solid rails are for indoors (props.md).
import { along, box } from './nodes.mjs';

/**
 * How far a rail's line stands back from the edge of the stairwell it guards: less than half a post,
 * so its face reaches the edge. Any lip of floor left in front of it carries whoever hugs the rail on
 * the way down, and they walk on air (scripts/stair-walk.mjs finds it).
 */
export const WELL_LIP = 0.02;
/**
 * A railing from a to b ([x, z]) on a floor at y (y1 at b, for a stair's side), 1 m high,
 * posts at most 1.25 m apart.
 */
export function railing(id, [x0, z0], [x1, z1], y, color, y1 = y) {
  const out = [];
  const len = Math.hypot(x1 - x0, z1 - z0);
  const k = Math.max(1, Math.ceil(len / 1.25));
  for (let i = 0; i <= k; i++) {
    const t = i / k;
    const [x, z, f] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, y + (y1 - y) * t];
    out.push({
      id: `${id}-post-${i + 1}`,
      ...box(x - 0.03, z - 0.03, x + 0.03, z + 0.03, f, f + 1, color),
    });
  }
  out.push({
    id: `${id}-top`,
    ...along([x0, y + 1.025, z0], [x1, y1 + 1.025, z1], 0.06, 0.05, color, { collide: true }),
  });
  out.push({
    id: `${id}-mid`,
    ...along([x0, y + 0.5, z0], [x1, y1 + 0.5, z1], 0.04, 0.04, color, { collide: false }),
  });
  return out;
}
