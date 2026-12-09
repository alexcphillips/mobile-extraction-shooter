// The lockup court's outside (docs/exteriors.md), used by gen-port.mjs. port-lockups.mjs builds
// the court in the warehouse's frame; this dresses it from the walls and roofs it built
// (mapkit/faces.mjs finds each wall's outside stretches), so it follows any change to them.
//
// Its own look, the motor trade's, not BAYLINE's navy next door or anyone else's accent:
// black and cream.
// - The motor works: a north-light sawtooth roof over the workshop (three glazed teeth, the
//   one roof of its kind on the map), a black base and a cream band, a black-and-cream
//   chequered frieze under the roofline, its name on a black board over the court door,
//   shutter housings and striped guard posts at its big doors. Its pole sign at the court's
//   mouth is the landmark, seen up and down the cross road.
// - The lockups: a concrete lintel over each door with its number painted on it, the open
//   ones' up-and-over doors tipped up inside, flashing along their roofs' fronts; NO PARKING
//   painted on the alley side.
// - The site cabins: ribbed panels, corner castings; the builder's board
//   on the yard's fence by the road.
//
// The sawtooth's slopes and the guard posts and the sign's pole collide (structural; the
// roof's out of reach). The rest is drawn.
import { along, box, drawn } from './mapkit/nodes.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './mapkit/faces.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { CABIN_COLOR, CABIN_ROOMS, COURT_COLOR, COURT_ROOMS, WORKSHOP } from './port-lockups.mjs';

export const COURT_LOOK = {
  black: '#26282b',
  cream: '#ddd6c4',
  lintel: '#b5b0a6',
  glass: '#6f8a96',
  trim: '#3d4148',
  paint: '#e8e2d2',
  rib: '#9a9a92',
  doors: ['#5e6f78', '#6b5a48', '#7a6a3a', '#4f5f4c', '#6a4e4a'],
};

export function courtExterior({ nodes }) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `court-ext-${name}-${++k}`, ...node });
  const skin = faceSkin(put);
  const L = COURT_LOOK;
  const W = WORKSHOP;
  const isWorks = (f) => (f.alongZ ? f.a >= W.z0 - 0.3 : f.a >= W.x0 - 0.3 && f.c >= W.z0 - 0.1);
  const letters = (text, at, outN, cell, color) =>
    paint(text, { at, out: outN, cell, color, off: 0 }).forEach((b) => put(b, 'letter'));
  const faceAt = (f, u, y, off) => {
    const c = f.c + f.s * (f.t / 2 + off);
    return f.alongZ ? [c, y, u] : [u, y, c];
  };
  const outN = (f) => (f.alongZ ? [f.s, 0] : [0, f.s]);

  // ---------------------------------------------------------------- the lockups and the works
  const faces = outsideFaces(nodes, COURT_ROOMS, [COURT_COLOR]);
  // the lockups' doorways in order along the court, for their numbers
  const doorways = faces
    .filter((f) => f.alongZ && f.s > 0 && f.yb < 0.1 && !isWorks(f))
    .flatMap((f) => f.ops.filter((o) => o.b > f.a && o.a < f.b).map((o) => o.at))
    .sort((p, q) => p - q);
  const frieze = (f) => {
    skin(f, f.a, f.b, 5.85, 6.25, 0.04, L.cream, 'frieze');
    for (let u = f.a; u < f.b - 0.2; u += 0.8) {
      skin(f, u, u + 0.4, 6.05, 6.25, 0.06, L.black, 'check');
      skin(f, u + 0.4, Math.min(f.b, u + 0.8), 5.85, 6.05, 0.06, L.black, 'check');
    }
  };
  for (const f of faces) {
    // the works office's upper walls carry the frieze on round the building
    if (f.yb > 0.1) {
      if (isWorks(f) && f.yt > 6) frieze(f);
      continue;
    }
    if (isWorks(f)) {
      // the works: the black base and cream band round the doors, the frieze under the top
      for (const [p, q] of less(
        [f.a, f.b],
        opsIn(f, 0, 1.12).map((o) => [o.a - 0.05, o.b + 0.05]),
      )) {
        skin(f, p, q, 0, 1.0, 0.03, L.black, 'base');
        skin(f, p, q, 1.0, 1.12, 0.05, L.cream, 'band');
      }
      if (f.yt > 6) frieze(f);
      for (const o of f.ops) {
        if (o.w >= 3.5) {
          // a big door: the shutter's housing, the curtain half up, guard posts either side
          skin(f, o.a - 0.25, o.b + 0.25, o.top + 0.05, o.top + 0.55, 0.4, L.trim, 'shutter-box');
          skin(f, o.a, o.b, o.top - 0.6, o.top, 0.03, L.trim, 'curtain', -0.08);
          for (const u of [o.a - 0.45, o.b + 0.45]) {
            const [x, , z] = faceAt(f, u, 0, 0.35);
            put(box(x - 0.09, z - 0.09, x + 0.09, z + 0.09, 0, 1.0, L.black), 'guard-post');
            for (const yy of [0.25, 0.65])
              put(
                drawn(x - 0.1, z - 0.1, x + 0.1, z + 0.1, yy, yy + 0.15, L.cream),
                'guard-stripe',
              );
          }
        } else if (o.door && o.top < 2.6) {
          skin(f, o.a - 0.3, o.b + 0.3, o.top + 0.25, o.top + 0.35, 0.8, L.trim, 'canopy');
        }
      }
    } else if (f.alongZ && f.s > 0) {
      // a lockup's front: the lintel and its number; an open door tipped up inside
      for (const o of f.ops.filter((q) => q.b > f.a && q.a < f.b)) {
        const unit = doorways.indexOf(o.at) + 1;
        skin(f, o.a - 0.2, o.b + 0.2, o.top, o.top + 0.3, 0.05, L.lintel, 'lintel');
        letters(String(unit), faceAt(f, o.at, o.top + 0.06, 0.05), outN(f), 0.04, L.black);
        if (!o.door || o.w > 2) {
          const x1 = f.c - f.t / 2;
          put(
            drawn(
              x1 - 2.4,
              o.a + 0.05,
              x1 - 0.05,
              o.b - 0.05,
              o.top - 0.12,
              o.top - 0.08,
              L.doors[(unit - 1) % 5],
            ),
            'updoor',
          );
        }
      }
    } else if (f.alongZ && f.s < 0 && f.a > 8.6 && f.b < 12.9) {
      // the alley side of lockup 2
      letters('NO PARKING', faceAt(f, (f.a + f.b) / 2, 1.3, 0.02), outN(f), 0.07, L.paint);
    }
  }
  // the lockups' roofs: flashing along their fronts
  for (const r of nodes.filter((q) => /^court-lockup-\d-roof$/.test(q.id ?? ''))) {
    const [px, py, pz] = r.pos;
    const [sx, sy, sz] = r.size;
    put(
      drawn(
        px + sx / 2,
        pz - sz / 2,
        px + sx / 2 + 0.05,
        pz + sz / 2,
        py - 0.05,
        py + sy + 0.05,
        L.trim,
      ),
      'flashing',
    );
  }

  // ---------------------------------------------------------------- the sawtooth
  const R = W.roof;
  const RISE = 1.4;
  const xm = (W.x0 + W.x1) / 2;
  const len = W.x1 - W.x0 + 0.2;
  for (let z = W.z0; z < W.z1 - 0.5; z += 3) {
    // the slope, high at the glazed north face, down to the next tooth
    put(
      along([xm, R + RISE + 0.06, z + 0.05], [xm, R + 0.06, z + 2.95], len, 0.12, '#4f5356', {
        collide: true,
      }),
      'tooth',
    );
    // the glazed face north, its mullions
    put(drawn(W.x0 - 0.1, z - 0.03, W.x1 + 0.1, z + 0.03, R, R + RISE, L.glass), 'tooth-glass');
    for (let x = W.x0 + 1.2; x < W.x1; x += 1.6)
      put(drawn(x - 0.04, z - 0.05, x + 0.04, z + 0.05, R, R + RISE, L.trim), 'mullion');
    // the teeth's ends, triangles over the side walls
    for (const x of [W.x0 - 0.08, W.x1 + 0.02])
      put(
        drawn(x, z, x + 0.06, z + 3, R, R + RISE, COURT_COLOR, {
          top: [0.06, 0.02],
          lean: [0, -1.49],
        }),
        'tooth-end',
      );
  }

  // ---------------------------------------------------------------- the works' name
  const north = faces.find((f) => !f.alongZ && f.s < 0 && isWorks(f) && f.yt > 6);
  if (north) {
    const cell = 0.08;
    const text = 'EASTSIDE MOTORS';
    const lenT = textLength(text, cell);
    const mid = 67.6;
    skin(north, mid - lenT / 2 - 0.3, mid + lenT / 2 + 0.3, 5.25, 5.8, 0.05, L.black, 'name-board');
    letters(text, faceAt(north, mid, 5.33, 0.05), outN(north), cell, L.cream);
  }
  // the pole sign at the court's mouth by the road
  const [px, pz] = [70.8, 4.2];
  put(box(px - 0.12, pz - 0.12, px + 0.12, pz + 0.12, 0, 6.6, L.black), 'pole');
  put(drawn(px - 0.15, pz - 1.2, px + 0.15, pz + 1.2, 4.5, 6.4, L.black), 'pole-sign');
  put(drawn(px - 0.17, pz - 1.1, px + 0.17, pz + 1.1, 5.0, 5.04, L.cream), 'pole-sign-rule');
  for (const side of [-1, 1]) {
    letters('MOTORS', [px + side * 0.15, 5.3, pz], [side, 0], 0.085, L.cream);
    letters('TYRES', [px + side * 0.15, 4.62, pz], [side, 0], 0.06, L.cream);
  }

  // ---------------------------------------------------------------- the site cabins
  const cab = outsideFaces(nodes, CABIN_ROOMS, [CABIN_COLOR]);
  for (const f of cab) {
    for (let u = f.a + 0.3; u < f.b - 0.2; u += 0.8) {
      if (f.ops.some((o) => u > o.a - 0.1 && u < o.b + 0.1)) continue;
      skin(f, u - 0.03, u + 0.03, f.yb + 0.1, f.yt - 0.1, 0.04, L.rib, 'rib');
    }
    for (const u of [f.a + 0.06, f.b - 0.06])
      for (const y of [f.yb, f.yt - 0.2])
        skin(f, u - 0.1, u + 0.1, y, y + 0.2, 0.06, L.trim, 'casting');
  }
  // the builder's board on the yard's fence by the road
  const [bx, bz] = [66.78, -15.0];
  put(drawn(bx, bz - 1.6, bx + 0.04, bz + 1.6, 0.9, 2.1, L.paint), 'builder-board');
  put(drawn(bx + 0.04, bz - 1.6, bx + 0.06, bz + 1.6, 1.85, 2.1, '#3e5e3a'), 'builder-board-band');
  letters('HOLT BUILDERS', [bx + 0.04, 1.2, bz], [1, 0], 0.06, L.black);
  return out;
}
