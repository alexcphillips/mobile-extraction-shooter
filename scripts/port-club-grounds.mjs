// The Dockers' Club's grounds (docs/exteriors.md → Grounds round a building), used by
// gen-port.mjs. In the club's frame (x north to south, z east to west, its front on +z),
// placed with it:
//
// - The beer garden in the L between the main block and the games wing: a brick wall round
//   it to 1.8 m (above the eye, out of a vault), with three gates (from the forecourt, the
//   road and the south), besides the lounge's and games room's doors and the fire escape
//   from the terrace. Picnic benches, a parasol, planters and the smokers' shelter in the
//   club's maroon. The terrace overlooks it.
// - The forecourt between the front and the ring road: members' cars and the steward's van
//   parked nose-in (clear of the windows), a bench, a lamp by the door, the club's sign on
//   posts by the road. The way from the members' door to the road is kept clear.
// - The back strip: the bins behind the restrooms, the empties by the cellar's drop door;
//   both back doors keep their swing clear.
// - The old quay behind, the shore path to the water: the covered way by the water, its cover
//   staggered, the quay's toppled crane kept.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { CLUB_LOOK } from './port-club-exterior.mjs';

const WALL_H = 1.8;
const T = 0.25; // the garden wall's thickness

export function clubGrounds() {
  const n = [];
  let k = 0;
  const add = (node, name) => n.push({ id: `club-gr-${name}-${++k}`, ...node });
  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(name, x, z, { id: `club-gr-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));
  // A garden wall from a to b (square to x or z), with gaps [from, to] along it; brick, a
  // stone coping on top.
  const wall = ([x0, z0], [x1, z1], gaps = []) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const [a, b] = alongX ? [x0, x1] : [z0, z1];
    let s = a;
    const runs = [];
    for (const [g0, g1] of gaps) {
      runs.push([s, g0]);
      s = g1;
    }
    runs.push([s, b]);
    for (const [p, q] of runs.filter(([p, q]) => q - p > 0.1)) {
      const r = alongX ? [p, z0 - T / 2, q, z0 + T / 2] : [x0 - T / 2, p, x0 + T / 2, q];
      add(box(r[0], r[1], r[2], r[3], 0, WALL_H, CLUB_LOOK.brick), 'garden-wall');
      add(
        drawn(
          r[0] - 0.04,
          r[1] - 0.04,
          r[2] + 0.04,
          r[3] + 0.04,
          WALL_H,
          WALL_H + 0.08,
          CLUB_LOOK.stone,
        ),
        'garden-coping',
      );
    }
  };

  // ---------------------------------------------------------------- the beer garden
  wall([10.02, 5.75], [10.02, 12.1], [[8.3, 9.7]]); // off the front corner, the forecourt gate
  wall([10.15, 11.98], [24.1, 11.98], [[16.2, 17.8]]); // the road side, its gate
  wall([23.98, -2.1], [23.98, 11.85], [[4.2, 5.8]]); // the south side, its gate
  wall([20.12, -1.98], [23.85, -1.98]); // closing it to the games wing past the fire escape
  put('picnic-bench', 13.0, 4.6, 'bench-1');
  put('picnic-bench', 13.0, 8.6, 'bench-2');
  put('picnic-bench', 17.0, 6.6, 'bench-3', 90);
  put('picnic-bench', 17.5, 3.2, 'bench-4'); // clear of the shelter, so it's no step onto its roof
  put('parasol', 17.0, 9.9, 'parasol', 0, 0, { colors: { canopy: CLUB_LOOK.maroon } });
  put('dead-planter', 12.2, 11.2, 'planter-1');
  put('dead-planter', 21.0, 11.2, 'planter-2');
  put('smoking-shelter', 23.0, 7.5, 'shelter', -90, 0, { colors: { roof: CLUB_LOOK.maroon } });

  // ---------------------------------------------------------------- the forecourt
  put('car', -4.8, 9.2, 'car-1', 180);
  put('car', -2.3, 9.4, 'car-2', 180);
  put('box-van', 5.0, 10.5, 'van', 180);
  put('mall-bench', -7.8, 6.15, 'bench-front', 180);
  put('street-lamp', -13.2, 7.0, 'lamp');
  // the club's sign by the road: a maroon board on two posts, its name on both faces
  const [sx0, sx1, sz0, sz1] = [-10.5, -7.3, 13.4, 13.7];
  add(box(sx0, sz0, sx1, sz1, 1.0, 2.1, CLUB_LOOK.maroon), 'sign-board');
  for (const x of [sx0 + 0.2, sx1 - 0.2])
    add(box(x - 0.08, sz0 + 0.05, x + 0.08, sz1 - 0.05, 0, 1.0, CLUB_LOOK.trim), 'sign-post');
  add(drawn(sx0 - 0.05, sz0 - 0.03, sx1 + 0.05, sz1 + 0.03, 2.1, 2.16, CLUB_LOOK.gold), 'sign-cap');
  for (const [side, z] of [
    [1, sz1],
    [-1, sz0],
  ])
    paint('DOCKERS CLUB', {
      at: [(sx0 + sx1) / 2, 1.35, z],
      out: [0, side],
      cell: 0.065,
      color: CLUB_LOOK.gold,
    }).forEach((b) => add(b, 'sign-letter'));

  // ---------------------------------------------------------------- the old quay behind
  // The shore path between the club's back and the water keeps the old quay's job, a covered
  // way by the water (the user's call): cover every 8 m or so, from the club's side and the
  // water's in turn, so no line runs its length. The quay's toppled crane is kept, its
  // pedestal and its jib lying across the way; fallen wall slabs, liferaft racks, pallets.
  put('concrete-wall-panel', -30, -12, 'quay-slab-1', 75);
  add(
    { type: 'cylinder', pos: [-22, 0, -19], radius: 1.4, height: 2.4, sides: 10, color: '#8c8a84' },
    'quay-crane-pedestal',
  );
  // the jib, a box girder lying where it fell, clear of the pedestal
  put('crane-jib-fallen', -15.3, -16.45, 'quay-crane-jib', -20.6);
  put('liferaft-rack', 4.5, -19.5, 'quay-liferafts-1');
  put('liferaft-rack', 6.6, -19.5, 'quay-liferafts-2');
  put('pallet-stack-double', 17.0, -10.5, 'quay-pallets');
  put('rope-coil-pallet', 18.4, -10.6, 'quay-rope');
  put('concrete-wall-panel-holed', 24.0, -18.0, 'quay-slab-2', 20);
  put('cable-drum', 31.0, -12.0, 'quay-drum', 90);
  // through the middle of the path and along the water's edge
  put('liferaft-rack', -8.0, -14.5, 'quay-liferafts-3', 30);
  put('pallet-stack-double', 0.5, -15.5, 'quay-pallets-2');
  put('concrete-wall-panel', 11.0, -22.0, 'quay-slab-3', 100);
  put('rock-large', 21.0, -24.0, 'quay-rock-2', 70);
  put('pallet-stack-double', 35.0, -19.0, 'quay-pallets-3');

  // ---------------------------------------------------------------- the back strip
  for (const [i, x] of [-12.5, -11.6, -10.7].entries())
    put('wheelie-bin', x, -7.1, `bin-${i + 1}`, 180);
  put('keg-stack', 7.6, -7.2, 'empties-kegs');
  put('crate-pallet', 9.0, -7.2, 'empties-crates', 0, 0, {
    colors: { crate: '#7a3b2e', rim: '#5e2d23', produce: '#3d5a3a', 'produce-2': '#c9a227' },
  });
  return n;
}
