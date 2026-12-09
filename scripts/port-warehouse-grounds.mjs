// The Main Warehouse's grounds (docs/exteriors.md → Grounds round a building), used by
// gen-port.mjs. In the warehouse's own frame (x west to east, z north to south, origin at its
// middle; its walls at x ±55.9 and z ±29.6), placed with it. Dressed as a distribution
// center's yard, laid out to break the long lanes round it:
//
// - The bays' yard (south, between the wall and the long avenue): a trailer docked at the
//   shut bay 01, a reefer parked on its legs between bays 04 and 05, the cold store's standby
//   generator and a second reefer parked along the yard at the east end with its tractor; empty pallets, skips and
//   bins against the wall between the bays; the drivers' smoking shelter and stacks out in
//   the yard, set from the wall and from the road in turn, so no line runs the yard's length.
//   Every open bay keeps a truck's lane clear from the wall to the road.
// - The north apron (a narrow strip along the upper avenue): the forklifts' gas cage, the
//   waste skip and bales by the reserve's fire door, bins. Its line along the avenue is the
//   road's own and stays.
// - The west verge: the drivers' way in, with bollards at the road's edge, a bench
//   and a bin by their door; the van door's apron clear.
// - The yard's sign on the verge at its east end, by the avenue.
// - The east strip: the cold store's door kept clear; a floodlight at the yard's corner (the
//   lockup court, port-lockups.mjs, dresses the rest).
import { box, prefab } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { WH_LOOK } from './port-warehouse-exterior.mjs';

const BAYS = [-14, -2, 10, 22, 34]; // the bays' middles (port-warehouse.mjs); 01 is shut
const WALL_S = 29.6; // the south wall's face
const WALL_N = -29.6;
const WALL_W = -55.9;

export function warehouseGrounds() {
  const n = [];
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id: `wh-gr-${id}`, ...(yaw ? { yaw } : {}) }, y));
  const bollard = (id, x, z) =>
    n.push({
      id: `wh-gr-bollard-${id}`,
      ...box(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0, 0.9, '#c9a227'),
    });

  // ---------------------------------------------------------------- the bays' yard
  // Bay 01 is shut: a dry-van trailer left docked at it, its rear to the shutter.
  put('box-trailer', BAYS[0], WALL_S + 0.15 + 6.8, 'trailer-docked');
  // Between bays 04 and 05, a reefer waiting on its legs, its unit to the road.
  put('reefer-trailer', 28, WALL_S + 0.75 + 6.8, 'reefer-1');
  // The east end: the cold store's standby generator against its wall, a reefer parked along
  // the yard, a floodlight mast. The yard is paved square to the building out to the roads
  // (warehouseYardPaving, below).
  put('container-genset', 47.5, WALL_S + 1.5, 'genset');
  put('reefer-trailer', 46.5, 36.9, 'reefer-2', 90);
  // its tractor, uncoupled, in the paved corner by the avenue
  put('semi-tractor', 52.8, 42.0, 'tractor', 90);
  put('flood-light', 54.6, 36.0, 'flood-1', -90);
  // Against the wall between the bays: empty pallets, a skip, bins, cages.
  put('pallet-stack-empty', -9.0, WALL_S + 0.6, 'pallets-1');
  put('pallet-stack-empty', -7.7, WALL_S + 0.6, 'pallets-2');
  put('pallet-stack-empty', 3.2, WALL_S + 0.6, 'pallets-3');
  put('wood-pallet', 4.5, WALL_S + 0.6, 'pallet-loose');
  put('skip-bin', 16.0, WALL_S + 1.05, 'skip-1');
  put('wheelie-bin', 18.6, WALL_S + 0.55, 'bin-1');
  put('roll-cage', 30.6, WALL_S + 0.5, 'cage-1');
  // Out in the yard, from the road's side: the drivers' smoking shelter, stacks waiting to
  // go back (clear of the parked truck at the road's edge, so they're never a step up
  // onto its container), a skip.
  put('smoking-shelter', 4.2, 44.6, 'shelter', 180);
  put('pallet-stack-empty', -29.6, 46.6, 'pallets-4');
  put('pallet-stack-empty', -28.3, 46.6, 'pallets-5');
  put('skip-bin', 17.0, 43.4, 'skip-2');
  put('pallet-stack-empty', 38.3, 40.0, 'pallets-12');
  put('pallet-stack-empty', 39.6, 40.0, 'pallets-13');
  put('pallet-stack-empty', 38.95, 41.1, 'pallets-14', 90);
  // The west end: stacks by the corner.
  put('pallet-stack-empty', -28.0, WALL_S + 0.6, 'pallets-7');
  put('pallet-stack-empty', -26.7, WALL_S + 0.6, 'pallets-8');
  put('pallet-variation-1', -52.5, 32.2, 'pallets-9');
  // pallets coming back, and the truckers' smoking shelter outside their canteen
  put('pallet-stack-empty', -31.0, 32.9, 'pallets-10', 90);
  put('pallet-stack-empty', -31.0, 34.2, 'pallets-11', 90);
  put('smoking-shelter', -44.5, 32.4, 'shelter-2');
  put('wheelie-bin', -55.0, 31.0, 'bin-2');

  // The yard's sign on the verge by the avenue at the east end: BAYLINE's name on a navy
  // board on two posts, lettered on both faces (it collides: a solid board).
  const [sx0, sx1, sz0, sz1] = [45.4, 50.6, 44.8, 45.2];
  n.push({ id: 'wh-gr-sign-board', ...box(sx0, sz0, sx1, sz1, 1.0, 3.2, WH_LOOK.navy) });
  for (const [k, x] of [sx0 + 0.3, sx1 - 0.3].entries())
    n.push({
      id: `wh-gr-sign-post-${k + 1}`,
      ...box(x - 0.12, sz0 + 0.08, x + 0.12, sz1 - 0.08, 0, 1.0, WH_LOOK.trim),
    });
  for (const [side, z] of [
    [1, sz1],
    [-1, sz0],
  ])
    paint('BAYLINE', {
      at: [(sx0 + sx1) / 2, 1.55, z],
      out: [0, side],
      cell: 0.18,
      color: WH_LOOK.white,
    }).forEach((b, k) =>
      n.push({ id: `wh-gr-sign-letter-${side > 0 ? 's' : 'n'}-${k + 1}`, ...b }),
    );

  // ---------------------------------------------------------------- the north apron
  put('gas-cylinder-cage', -38.0, WALL_N - 0.6, 'gas-cage', 180);
  put('skip-bin', -14.0, WALL_N - 1.05, 'skip-north', 180);
  put('cardboard-bale', -10.9, WALL_N - 0.55, 'bale-1');
  put('cardboard-bale', -10.9, WALL_N - 0.55, 'bale-2', 0, 0.9);
  put('wheelie-bin', 9.0, WALL_N - 0.55, 'bin-north-1', 180);
  put('wheelie-bin', 10.0, WALL_N - 0.55, 'bin-north-2', 180);

  // ---------------------------------------------------------------- the west verge
  // The drivers' door (z 2): bollards on the verge north of it (south of it the road runs
  // in to the wall; the door's own sign is on the wall)
  // over it, a bench and a bin by the door.
  for (const [k, z] of [-5.0, -3.0].entries()) bollard(`w-${k + 1}`, WALL_W - 1.0, z);
  put('mall-bench', WALL_W - 0.45, -1.4, 'drivers-bench', -90);
  put('wheelie-bin', WALL_W - 0.5, 4.2, 'drivers-bin', -90);

  // ---------------------------------------------------------------- the east strip
  put('flood-light', 57.2, -9.0, 'flood-2', 90);
  return n;
}
