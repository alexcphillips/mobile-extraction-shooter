// The Maintenance Facility's forecourt (roadmap PT-12d), used by gen-port.mjs, in map meters.
// The apron between the long avenue and the workshop's front (z 230), and the avenue's
// south lane in front of it: the facility's face to the Dorms.
//
// - Each of the workshop's three bay doors (x 127–132, 153–158, 178–183) keeps a truck's lane
//   clear from the door to the road, and the dispatch annex keeps its door and outside
//   stair clear. Everything stands between those lanes.
// - A flatbed of plate for the fabrication bay is dropped at the kerb in the avenue's south
//   lane, between the first two lanes: eye-height cover off the apron, the north lane left
//   open, so the avenue keeps its line and the apron gets a counter-position on it.
// - Between the heavy bay and fabrication, the workshop's scrap skip against the wall and two
//   cable drums out on the apron; past fabrication, a car up on stands with its engine out.
// - A fitter's car parked by the annex, nosed to the road, clear of its door and stair.
//
// No loot: loot is the user's to place.
import { prefab } from './mapkit/nodes.mjs';

/** The long avenue's middle past the facility (gen-port.mjs ROADS, in meters); 9.5 m wide. */
const AVENUE = [
  [112, 208],
  [147, 214],
  [182, 216],
];
const r2 = (v) => Math.round(v * 100) / 100;

/** The point at x on the avenue, `off` m south of its middle, and the yaw facing east along it. */
function avenueAt(x, off) {
  for (let k = 0; k < AVENUE.length - 1; k++) {
    const [[ax, az], [bx, bz]] = [AVENUE[k], AVENUE[k + 1]];
    if (x <= bx || k === AVENUE.length - 2) {
      const len = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / len, (bz - az) / len];
      const t = (x - ax) / (bx - ax);
      // south of an eastward line: (−dz, dx)
      return {
        x: x - dz * off,
        z: az + (bz - az) * t + dx * off,
        yaw: (Math.atan2(dx, dz) * 180) / Math.PI,
      };
    }
  }
  throw new Error('unreachable');
}

/** The Maintenance Facility's forecourt, in map meters. */
export function worksGrounds() {
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, r2(x), r2(z), { id: `mfg-${id}`, ...(yaw ? { yaw: r2(yaw) } : {}) }));

  // ---------------------------------------------------------------- the kerb
  // the plate flatbed, dropped in the south lane between bay 1's and bay 2's lanes
  const k = avenueAt(140.6, 2.4);
  put('plate-trailer', k.x, k.z, 'plate-trailer', k.yaw);

  // ---------------------------------------------------------------- heavy bay to fabrication
  put('skip-bin', 163.5, 227.9, 'skip');
  put('cable-drum', 170.3, 223, 'drum-1');
  put('cable-drum', 171.8, 223.6, 'drum-2');

  // ---------------------------------------------------------------- past fabrication
  put('car-on-stands', 188.6, 225.4, 'car-on-stands');
  put('engine-stand', 191.6, 224.2, 'engine', 90);
  put('tire-stack', 192.2, 227.8, 'tires');

  // ---------------------------------------------------------------- by the annex
  // nosed to the road (facing north), west of the annex's door
  put('car', 120.4, 216.6, 'fitter-car', 180);

  return out;
}
