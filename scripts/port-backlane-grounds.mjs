// The Back Lane's service lane (roadmap PT-12d), used by gen-port.mjs, in map meters. The
// 7 m strip between the Maintenance workshop's lean-to (its south wall at z 269) and the
// backs of the welding shop, tire shop and smokehouse (z 276).
//
// Pieces stand against one side and then the other, so no line runs the lane's length and a
// lane is always left past each. What stands there is each building's own overflow: the
// workshop's skip and stock, the welding shop's steel, the smokehouse's wood. The lean-to's
// door (x 152.6), the welding and tire shops' back doors (x 170, 174), the smokehouse yard's
// back gap (x 185–187) and its bins and empties keep their fronts clear.
//
// On the harbor street out front, a van in for tires waits at the kerb by the welding shop,
// the south lane left open: the street's line keeps a lane and gets a counter-position.
//
// No loot: loot is the user's to place.
import { prefab } from './mapkit/nodes.mjs';

const r2 = (v) => Math.round(v * 100) / 100;

/** The Back Lane's service lane, in map meters. */
export function backlaneGrounds() {
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, r2(x), r2(z), { id: `blg-${id}`, ...(yaw ? { yaw: r2(yaw) } : {}) }));

  // the workshop's side, west of its door, clear of its windows: the skip
  put('skip-bin', 148.6, 270.4, 'skip');
  // the welding shop's side: its steel stock and plate against its back wall
  put('steel-stock-rack', 161.5, 274.9, 'steel-rack');
  put('plate-stack', 165.3, 275, 'plates');
  // the workshop's side again: stock waiting to go in
  put('pallet-stack-double', 175.6, 269.8, 'stack-1');
  put('pallet-stack-double', 176.9, 269.8, 'stack-2');
  put('ibc-tote', 178.6, 269.9, 'tote');
  // the smokehouse's side: a delivery of smoking wood, between its back gap and its bins
  put('timber-package-stack', 191.5, 275, 'wood');

  // ---------------------------------------------------------------- the harbor street
  // its middle runs (152, 298) to (172, 296); the van in the north lane, 1.5 m off it,
  // facing west
  const [ax, az, bx, bz] = [152, 298, 172, 296];
  const len = Math.hypot(bx - ax, bz - az);
  const [dx, dz] = [(bx - ax) / len, (bz - az) / len];
  const t = (163 - ax) / (bx - ax);
  // north of an eastward line: (dz, −dx)
  put(
    'box-van',
    163 + dz * 1.5,
    az + (bz - az) * t - dx * 1.5,
    'van',
    (Math.atan2(-dx, -dz) * 180) / Math.PI,
  );

  return out;
}
