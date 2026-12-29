// Calder's Service Alley (CA-6), built for scripts/gen-calder.mjs: the back yards between
// the hotel and the supermarket, then along the plaza's east edge (docs/features/maps/
// calder.md → Minor places). Its draw is the route: plant, dumpsters and dead vehicles reach
// out from alternate sides so nothing sees down its length, and a brick yard wall keeps it an
// alley where the plaza would otherwise open it up. Nothing electrical stands in the roadway
// (the user's call): it's plant, and belongs against a wall. Map meters.
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';

const BRICK = '#7d5646';
const CAP = '#a89a86';

/** `street`: the block slabs' top; the alley's roadway is at 0, curbs at x 216 and 224. */
export function alley(street) {
  const nodes = [];
  let n = 0;
  const put = (name, x, z, yaw = 0, extra = {}) => {
    const y = x > 216 && x < 224 ? 0 : street;
    nodes.push(
      prefab(name, x, z, { id: `alley-${++n}-${name}`, ...(yaw ? { yaw } : {}), ...extra }, y),
    );
  };
  // between the hotel and the market, north to south: west, east, west, east
  put('transformer-enclosure', 214.2, 90.4);
  put('scaffold-bay', 217.75, 90.4);
  put('switchgear-cabinet', 214, 95, 90);
  put('dumpster', 226.6, 100.4);
  put('dumpster', 222.4, 100.6, 4);
  put('crate-pallet', 225, 100.2);
  put('tire-stack', 227.2, 102);
  put('box-van', 220, 117.4, 78, { colors: { paint: '#b7b2a6', box: '#a9a59a' } });
  put('crate-pallet', 213.6, 116.4, 90);
  put('dumpster', 226.6, 124.6);
  put('dumpster', 222.4, 124.4, -5);
  put('steel-stock-rack', 226.6, 119.4, 90);

  // the yard wall along the plaza, with three gaps
  for (const [k, [z0, z1]] of [
    [125, 131],
    [136, 151],
    [157, 171],
    [176, 188],
  ].entries()) {
    nodes.push(
      box(214.5, z0, 214.85, z1, street, 2.9, BRICK, { id: `alley-wall-${k + 1}` }),
      box(214.4, z0, 214.95, z1, 2.9, 3.05, CAP, { id: `alley-wall-${k + 1}-cap` }),
    );
    for (let z = z0 + 0.3, j = 0; z <= z1; z += (z1 - z0 - 0.6) / Math.round((z1 - z0) / 4), j++)
      nodes.push(
        drawn(214.4, z - 0.25, 214.95, z + 0.25, street, 2.9, BRICK, {
          id: `alley-wall-${k + 1}-pier-${j}`,
        }),
      );
  }
  // along it, alternating again
  put('crate-pallet', 224.6, 124.6, 90);
  put('crate-pallet', 224.5, 163.4, 90);
  put('crate-pallet', 215.45, 140.4, 90);
  put('dumpster', 217.4, 140.4);
  put('dumpster', 220.6, 140.6, 4);
  put('scaffold-bay', 222.2, 148);
  put('scaffold-bay', 225.4, 148);
  put('crate-pallet', 215.45, 165.4, 90);
  put('oil-tank-horizontal', 218.4, 163.6, 0);
  put('dumpster', 222.4, 163.8, 0);
  put('dumpster', 226.8, 171.6);
  put('dumpster', 222.6, 171.4, 3);
  put('crate-pallet', 225, 171.8, 90);
  put('steel-stock-rack', 226.8, 179.6, 90);
  put('crate-pallet', 215.45, 184.4, 90);
  put('scaffold-bay', 217.75, 184.4);
  put('scaffold-bay', 220.8, 184.4);
  return group('Service Alley', nodes);
}
