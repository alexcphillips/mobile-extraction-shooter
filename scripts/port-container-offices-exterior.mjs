// The Container Yard's offices' outside (docs/exteriors.md), used by port-container-yard.mjs,
// in the offices' frame (walkway on +z). Four site containers, two on two, and it shows:
// ribbed steel sides, corner posts and castings on every unit, the lower pair painted slate
// and the upper pair left pale; YARD OFFICE on both long sides; plant on the roof.
//
// The roof's plant collides and is out of reach; the rest is drawn, read from its walls.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { dresser } from './mapkit/cladding.mjs';

export const OFFICES_LOOK = {
  wall: '#c9c1a3',
  wallRib: '#b5ad90',
  lower: '#4c6272',
  lowerRib: '#425665',
  frame: '#35434e',
  upperFrame: '#9a9379',
  steel: '#5a5d60',
  white: '#e6e3d9',
};

/** @param {{ nodes: any[], rooms: any[], P: number[], tier: number }} o */
export function officesOutside({ nodes, rooms, P: [x0, z0, x1, z1], tier }) {
  const L = OFFICES_LOOK;
  const d = dresser({ id: 'yc-offices', nodes, rooms, colors: [L.wall] });
  for (const f of d.faces) {
    const low = f.yb < 1;
    const [rib, frame] = low ? [L.lowerRib, L.frame] : [L.wallRib, L.upperFrame];
    if (low) d.cover(f, f.yb, f.yt, 0.02, L.lower, 'side');
    d.ribs(f, f.yb + 0.15, f.yt - 0.15, { step: 0.4, w: 0.16, p: 0.05, color: rib });
    d.cover(f, f.yb, f.yb + 0.15, 0.07, frame, 'rail');
    d.cover(f, f.yt - 0.15, f.yt, 0.07, frame, 'rail');
    d.trims(f, { color: frame, w: 0.08, p: 0.07 });
    d.bars(f, { color: frame, pane: 0.7, cross: false });
    for (const o of f.ops.filter((q) => q.door))
      d.skin(f, o.a - 0.25, o.b + 0.25, o.top + 0.1, o.top + 0.18, 0.6, L.steel, 'hood');
  }
  // each unit's corner posts, and the castings at their ends
  for (const [t, frame] of [
    [0, L.frame],
    [1, L.upperFrame],
  ]) {
    const [y0, y1] = [t * tier, t * tier + tier - 0.2];
    for (const [x, s] of [
      [x0, -1],
      [x1, 1],
    ]) {
      const [a, b] = [x + s * 0.02, x + s * 0.19].sort((p, q) => p - q);
      for (const [za, zb] of [
        [z0 - 0.17, z0 + 0.09],
        [-0.22, -0.02],
        [0.02, 0.22],
        [z1 - 0.09, z1 + 0.17],
      ]) {
        const mid = Math.abs(za) < 1;
        const [pa, pb] = mid ? [x + s * 0.1, x + s * 0.19].sort((p, q) => p - q) : [a, b];
        d.put(drawn(pa, za, pb, zb, y0, y1, frame), 'post');
        for (const [c0, c1] of [
          [y0, y0 + 0.14],
          [y1 - 0.14, y1],
        ])
          d.put(drawn(pa - 0.02, za - 0.02, pb + 0.02, zb + 0.02, c0, c1, L.steel), 'casting');
      }
    }
  }
  const up = tier + 1;
  d.sign(d.face('+z', up), 'YARD OFFICE', -2.05, tier + 1.78, 0.085, {
    board: L.frame,
    color: L.white,
    p: 0.09,
  });
  d.sign(d.face('-z', up), 'YARD OFFICE', 2, tier + 1.2, 0.075, {
    board: L.frame,
    color: L.white,
    p: 0.09,
  });
  // the walkway's posts
  for (const x of [x0 + 0.1, -0.4, x1 - 0.1])
    d.put(box(x - 0.07, z1 + 1.38, x + 0.07, z1 + 1.52, 0, tier - 0.2, L.steel), 'walkway-post');
  // the roof: condensers, the radio whips, a floodlight over the yard
  const top = 2 * tier;
  d.put(prefab('ac-condenser', -2.4, -1.6, {}, top), 'condenser');
  d.put(prefab('ac-condenser', -0.6, -1.6, {}, top), 'condenser');
  d.put(drawn(3.4, -2.6, 3.46, -2.54, top, top + 3, L.white), 'whip');
  d.put(drawn(2.8, -2.6, 2.86, -2.54, top, top + 2.1, L.white), 'whip');
  d.put(box(-3.6, 2.5, -3.45, 2.65, top, top + 1.5, L.steel), 'light-post');
  d.put(drawn(-3.95, 2.55, -3.1, 2.75, top + 1.3, top + 1.75, L.white), 'light');
  return d.out;
}
