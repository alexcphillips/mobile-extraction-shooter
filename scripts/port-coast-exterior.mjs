// The Coast Guard station's outside (docs/exteriors.md), used by port-coast.mjs, in the
// station's frame. Its own look, so it says what it is from the road and the water (the
// user's call: military, and clear): white walls on a navy plinth, the service's slanted
// orange and navy stripe, COAST GUARD across the front, and a glazed lookout on the roof as
// its landmark. The boat shed carries the stripe and RESCUE.
//
// The parapet and the lookout collide (they look structural; the roof's out of reach). The
// rest is drawn, read from the walls it's built from, so it follows any change to them.
import { box, drawn } from './mapkit/nodes.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './mapkit/faces.mjs';
import { paint } from './mapkit/lettering.mjs';

const LOOK = {
  navy: '#24324a',
  orange: '#d9582b',
  white: '#f2f2ee',
  trim: '#8d9296',
  glass: '#2c3e50',
};

/**
 * @param {object} o
 * @param {any[]} o.nodes the station's nodes
 * @param {{ r: number[], yb: number, yt: number }[]} o.rooms its rooms, the shed's too
 * @param {string} o.wall its outer walls' color
 * @param {number[]} o.half the station's half size [x, z]
 * @param {number} o.top its roof slab's top
 * @param {number[]} o.shed the shed [x0, z0, x1, z1]
 */
export function coastExterior({ nodes, rooms, wall, half: [hx, hz], top, shed }) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `cg-ext-${name}-${++k}`, ...node });
  const skin = faceSkin(put);
  for (const f of outsideFaces(nodes, rooms, [wall])) {
    if (f.yb < 0.1)
      for (const [p, q] of less(
        [f.a, f.b],
        opsIn(f, 0, 0.7).map((v) => [v.a, v.b]),
      ))
        skin(f, p, q, 0, 0.7, 0.03, LOOK.navy, 'plinth');
    for (const q of f.ops) {
      if (q.b <= f.a || q.a >= f.b) continue;
      if (q.door) {
        if (q.bottom < 0.1 && q.w < 2)
          skin(f, q.a - 0.3, q.b + 0.3, q.top + 0.15, q.top + 0.27, 0.9, LOOK.navy, 'canopy');
        continue;
      }
      skin(f, q.a - 0.1, q.b + 0.1, q.bottom - 0.12, q.bottom - 0.02, 0.1, LOOK.trim, 'sill');
      skin(f, q.a - 0.1, q.b + 0.1, q.top + 0.02, q.top + 0.16, 0.05, LOOK.trim, 'head');
    }
  }

  // The stripe: an orange bar and a thin navy one, both leaning.
  const stripe = (along, face, s, u, y0, y1, lean) => {
    for (const [du, w, color] of [
      [0, 1.5, LOOK.orange],
      [1.2, 0.4, LOOK.navy],
    ]) {
      const [n0, n1] = s > 0 ? [face, face + 0.04] : [face - 0.04, face];
      const a = u + du - w / 2;
      put(
        along === 'x'
          ? drawn(a, n0, a + w, n1, y0, y1, color, { lean: [lean, 0] })
          : drawn(n0, a, n1, a + w, y0, y1, color, { lean: [0, lean] }),
        'stripe',
      );
    }
  };
  stripe('x', -hz - 0.1, -1, 0.6, 0.72, 7, 1.6);
  stripe('z', hx + 0.1, 1, 1.4, 0.72, 4.3, -0.9);
  stripe('z', -hx - 0.1, -1, -3.6, 0.72, 7, 1.6);
  stripe('x', hz + 0.1, 1, 6.6, 0.72, 7, -1.6);
  paint('COAST GUARD', {
    at: [6.6, 4.5, -hz - 0.1],
    out: [0, -1],
    cell: 0.16,
    color: LOOK.navy,
  }).forEach((b) => put(b, 'name'));
  paint('COAST GUARD', {
    at: [hx + 0.1, 2.75, -2.4],
    out: [1, 0],
    cell: 0.11,
    color: LOOK.navy,
  }).forEach((b) => put(b, 'name'));
  // the shed's name over its landward side, on the wall clear of the station
  paint('RESCUE', {
    at: [shed[2] + 0.1, 3.0, (shed[1] + shed[3]) / 2 - 1.4],
    out: [1, 0],
    cell: 0.16,
    color: LOOK.orange,
  }).forEach((b) => put(b, 'name'));
  paint('RESCUE', {
    at: [(shed[0] + shed[2]) / 2, 3.0, shed[3] + 0.1],
    out: [0, 1],
    cell: 0.16,
    color: LOOK.orange,
  }).forEach((b) => put(b, 'name'));

  // The parapet round the roof, capped in navy.
  const [px, pz] = [hx + 0.3, hz + 0.3];
  for (const [x0, z0, x1, z1] of [
    [-px, -pz, px, -pz + 0.2],
    [-px, pz - 0.2, px, pz],
    [-px, -pz + 0.2, -px + 0.2, pz - 0.2],
    [px - 0.2, -pz + 0.2, px, pz - 0.2],
  ]) {
    put(box(x0, z0, x1, z1, top, top + 0.7, LOOK.white), 'parapet');
    put(drawn(x0, z0, x1, z1, top + 0.7, top + 0.78, LOOK.navy), 'coping');
  }
  // The lookout: a cabin glazed all round under a wide roof, over the watch room's sea side.
  const [lx0, lz0, lx1, lz1] = [-8, -2.6, -2.4, 2.6];
  put(box(lx0, lz0, lx1, lz1, top, top + 1, LOOK.white), 'lookout');
  put(
    box(lx0 + 0.06, lz0 + 0.06, lx1 - 0.06, lz1 - 0.06, top + 1, top + 2.1, LOOK.glass),
    'lookout-glass',
  );
  for (const x of [lx0 + 0.08, (lx0 + lx1) / 2, lx1 - 0.08])
    for (const z of [lz0 + 0.08, lz1 - 0.08])
      put(drawn(x - 0.08, z - 0.08, x + 0.08, z + 0.08, top + 1, top + 2.1, LOOK.white), 'mullion');
  put(
    box(lx0 - 0.5, lz0 - 0.5, lx1 + 0.5, lz1 + 0.5, top + 2.1, top + 2.35, LOOK.orange),
    'lookout-roof',
  );
  put(drawn(-5.25, -0.05, -5.15, 0.05, top + 2.35, top + 5, LOOK.trim), 'lookout-whip');
  put(drawn(-4.05, 0.95, -3.95, 1.05, top + 2.35, top + 4, LOOK.trim), 'lookout-whip');
  return out;
}
