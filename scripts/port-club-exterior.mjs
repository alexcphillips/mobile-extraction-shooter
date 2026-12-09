// The Dockers' Club's outside (docs/exteriors.md), used by gen-port.mjs. port-club.mjs builds
// the club (its walls in CLUB_LOOK.brick outside, its rooms, the flat roof); this dresses it in
// the club's frame from the walls it built, finding each wall's outside stretches itself (a
// wall can be outside along part of it only), so it follows any change to them.
//
// Its own look, a working men's club, not the Dorms' sand render and teal next door:
// - Silhouette: a steep slate roof over the main block, its gables at the ends, two brick
//   chimney stacks on the ridge as the landmark; the games wing's flat roof is the terrace.
// - Walls: red brick (the walls' own color), a darker brick plinth, a cream stone band at the
//   floor line and stone sills and heads on the windows, downpipes.
// - The front: a maroon fascia board over the ground floor with DOCKERS CLUB in gold, a
//   canopy and two lamps at the members' door, a projecting sign on a bracket at the corner.
//   Canopies over the other doors. The name signwritten on the north gable, the year on the
//   south one.
//
// The roof's slopes collide (they look structural; they're out of reach). The rest is drawn,
// the chimneys too: they stand through the slopes, out of reach.
import { drawn } from './mapkit/nodes.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './mapkit/faces.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { paint } from './mapkit/lettering.mjs';

export const CLUB_LOOK = {
  brick: '#8a4a3a',
  plinth: '#5e3328',
  stone: '#d8cdb4',
  maroon: '#5a1f26',
  gold: '#c9a54a',
  roof: '#3f4447',
  trim: '#2f3337',
  lamp: '#f2ecd0',
};
const P = 0.03; // a skin's stand-off

/**
 * @param {object} o
 * @param {any[]} o.nodes the club's nodes
 * @param {{ r: number[], yb: number, yt: number }[]} o.rooms the rooms it was built from
 * @param {{ block: number[], G: number, U: number }} o.frame the main block [x0, z0, x1, z1],
 *   the upper floor and the block's roof slab's bottom
 */
export function clubExterior(o) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `club-ext-${name}-${++k}`, ...node });
  const { G, U } = o.frame;
  const [bx0, bz0, bx1, bz1] = o.frame.block;
  // Each wall's outside stretches: along it, on which side, at which storey.
  const faces = outsideFaces(o.nodes, o.rooms, [CLUB_LOOK.brick]);
  const skin = faceSkin(put);
  for (const f of faces) {
    const ground = f.yb < 0.1;
    if (ground) {
      // the plinth, round the doors
      for (const [p, q] of less(
        [f.a, f.b],
        opsIn(f, 0, 0.6).map((q) => [q.a, q.b]),
      ))
        skin(f, p, q, 0, 0.6, P, CLUB_LOOK.plinth, 'plinth');
      // the stone band at the floor line, round anything it would cross
      if (f.yt > G - 0.2)
        for (const [p, q] of less(
          [f.a, f.b],
          opsIn(f, G - 0.3, G - 0.1).map((q) => [q.a, q.b]),
        ))
          skin(f, p, q, G - 0.3, G - 0.1, 0.06, CLUB_LOOK.stone, 'band');
      else skin(f, f.a, f.b, f.yt - 0.25, f.yt, 0.06, CLUB_LOOK.stone, 'coping');
    }
    for (const q of f.ops) {
      if (q.b <= f.a || q.a >= f.b) continue;
      if (!q.door) {
        skin(
          f,
          q.a - 0.1,
          q.b + 0.1,
          q.bottom - 0.12,
          q.bottom - 0.02,
          0.1,
          CLUB_LOOK.stone,
          'sill',
        );
        skin(f, q.a - 0.1, q.b + 0.1, q.top + 0.02, q.top + 0.22, 0.05, CLUB_LOOK.stone, 'head');
      } else if (
        q.bottom < 0.1 &&
        q.top < 2.6 &&
        !(f.s > 0 && !f.alongZ && Math.abs(f.c - bz1) < 0.01)
      ) {
        // (the front's door is under the fascia board)
        skin(f, q.a - 0.3, q.b + 0.3, q.top + 0.3, q.top + 0.42, 0.9, CLUB_LOOK.trim, 'canopy');
      }
    }
  }

  // ---------------------------------------------------------------- the front
  const front = faces.find((f) => !f.alongZ && f.s > 0 && f.yb < 0.1 && Math.abs(f.c - bz1) < 0.01);
  if (front) {
    // the fascia board over the ground floor, the name on it in gold
    skin(front, bx0 + 0.2, bx1 - 0.2, 2.45, 3.0, 0.08, CLUB_LOOK.maroon, 'fascia');
    const cell = 0.09;
    const mid = (bx0 + bx1) / 2 + 1;
    const fz = front.c + front.t / 2 + 0.08;
    paint('DOCKERS CLUB', {
      at: [mid, 2.5, fz],
      out: [0, 1],
      cell,
      color: CLUB_LOOK.gold,
      off: 0.005,
    }).forEach((b) => put(b, 'letter'));
    // the members' door: lamps either side
    const door = front.ops.find((q) => q.door && q.w > 1.4);
    if (door)
      for (const x of [door.a - 0.45, door.b + 0.45]) {
        skin(front, x - 0.12, x + 0.12, 1.95, 2.3, 0.18, CLUB_LOOK.trim, 'lamp');
        skin(front, x - 0.09, x + 0.09, 2.0, 2.2, 0.2, CLUB_LOOK.lamp, 'lamp-glass', 0.18);
      }
    // the projecting sign at the north corner: a bracket and a board, the name on both faces
    const sx = bx0 + 0.9;
    const sz0 = front.c + front.t / 2;
    put(drawn(sx - 0.05, sz0, sx + 0.05, sz0 + 1.3, 4.6, 4.7, CLUB_LOOK.trim), 'sign-bracket');
    put(
      drawn(sx - 0.04, sz0 + 0.3, sx + 0.04, sz0 + 1.25, 3.4, 4.55, CLUB_LOOK.maroon),
      'sign-board',
    );
    for (const side of [-1, 1])
      paint('CLUB', {
        at: [sx + side * 0.04, 3.75, sz0 + 0.775],
        out: [side, 0],
        cell: 0.09,
        color: CLUB_LOOK.gold,
        off: 0.005,
      }).forEach((b) => put(b, 'sign-letter'));
  }

  // ---------------------------------------------------------------- downpipes
  for (const f of faces.filter((q) => q.yb < 0.1 && !q.alongZ))
    for (const u of [f.a + 0.35, f.b - 0.35]) {
      if (f.ops.some((q) => u > q.a - 0.5 && u < q.b + 0.5)) continue;
      const top = f.yt > G ? U + 0.3 : f.yt;
      skin(f, u - 0.06, u + 0.06, 0.05, top, 0.18, CLUB_LOOK.trim, 'downpipe', 0.06);
    }

  // ---------------------------------------------------------------- the roof and chimneys
  const kit = buildingKit({ C: {} });
  const PITCH = 32;
  const eave = U + 0.3 + 0.15;
  const r = kit.roof('club-ext-roof', bx0, bx1, bz0, bz1, eave, PITCH, {
    roof: CLUB_LOOK.roof,
    gable: CLUB_LOOK.brick,
  });
  out.push(...r.nodes);
  const zc = (bz0 + bz1) / 2;
  // a ridge tile along the top, the fascia under the eaves
  put(
    drawn(bx0 - 0.3, zc - 0.12, bx1 + 0.3, zc + 0.12, r.ridge, r.ridge + 0.12, CLUB_LOOK.trim),
    'ridge',
  );
  for (const z of [bz0 - 0.42, bz1 + 0.22])
    put(drawn(bx0 - 0.3, z, bx1 + 0.3, z + 0.2, U + 0.05, eave - 0.05, CLUB_LOOK.trim), 'gutter');
  // the name painted on the north gable, seen from the road round it; the year on the south
  // gable over the terrace (signwriting on the brick, as old clubs have it)
  paint('DOCKERS CLUB', {
    at: [bx0 - 0.12, eave + 0.35, zc],
    out: [-1, 0],
    cell: 0.14,
    color: CLUB_LOOK.stone,
    off: 0,
  }).forEach((b) => put(b, 'gable-letter'));
  paint('EST 1951', {
    at: [bx1 + 0.12, eave + 0.6, zc],
    out: [1, 0],
    cell: 0.12,
    color: CLUB_LOOK.stone,
    off: 0,
  }).forEach((b) => put(b, 'gable-letter'));
  for (const [i, x] of [bx0 + 4, bx1 - 6].entries()) {
    // drawn: it stands through the roof's solid slopes, and it's out of reach
    put(
      drawn(x - 0.45, zc - 0.7, x + 0.45, zc + 0.7, eave, r.ridge + 1.3, CLUB_LOOK.brick),
      `chimney-${i + 1}`,
    );
    put(
      drawn(x - 0.5, zc - 0.75, x + 0.5, zc + 0.75, r.ridge + 1.3, r.ridge + 1.42, CLUB_LOOK.stone),
      `chimney-cap-${i + 1}`,
    );
    for (const dz of [-0.3, 0.3])
      put(
        drawn(
          x - 0.12,
          zc + dz - 0.12,
          x + 0.12,
          zc + dz + 0.12,
          r.ridge + 1.42,
          r.ridge + 1.75,
          '#9a5a3a',
        ),
        `chimney-pot-${i + 1}`,
      );
  }
  return out;
}
