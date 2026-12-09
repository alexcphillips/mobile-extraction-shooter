// The North Checkpoint's field (roadmap PT-12c), used by gen-port.mjs, in map meters. The
// grass wedge east of the gate, between the checkpoint road, the north-east branch to the
// shut gate and the ring road: the North extraction's east approach.
//
// - The gate queue (the user's pick): outbound trucks stuck waiting for the gate when the
//   port emptied. Two rigs nose to tail in the ring road's north lane, noses to the gate, the
//   south lane left clear; a third pulled off onto the grass to wait, short of the branch's
//   junction; a car that tried to get round the queue on the verge, nosed toward the gate.
// - The queue's snack van, set back by the palisade, its hatch to the queue, with picnic
//   benches and its board in front: it breaks the strip along the fence and gives the gate a
//   counter-position on the field.
//
// No loot: loot is the user's to place.
import { prefab } from './mapkit/nodes.mjs';

/** The ring road's middle from the gate's junction east (gen-port.mjs ROADS, in meters). */
const RING = [
  [221.2, 23.8],
  [234.5, 23.8],
  [252, 24.5],
  [269.5, 25.9],
  [289.45, 27.65],
];
/** The north lane's middle, off the road's middle (it's 9.5 m wide). */
const LANE = 2.4;

/** The road's middle at x, and its heading east there (degrees, as a yaw). */
function ringAt(x) {
  for (let k = 0; k < RING.length - 1; k++) {
    const [[ax, az], [bx, bz]] = [RING[k], RING[k + 1]];
    if (x <= bx || k === RING.length - 2) {
      const t = (x - ax) / (bx - ax);
      return { z: az + (bz - az) * t, yaw: (Math.atan2(bx - ax, bz - az) * 180) / Math.PI };
    }
  }
  throw new Error('unreachable');
}
const r2 = (v) => Math.round(v * 100) / 100;

/** The Checkpoint's field, in map meters. */
export function checkpointGrounds() {
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, r2(x), r2(z), { id: `cq-${id}`, ...(yaw ? { yaw: r2(yaw) } : {}) }));
  /**
   * A rig heading west, its tractor's front at x `front`, `off` m north of the road's middle,
   * both along the road there. The tractor's origin is its fifth wheel, 4.41 m behind its
   * front, its chassis ending 1.2 m behind it. The trailers' chassis rails run to 6.6 m
   * ahead of their origin and sit lower than the tractor's chassis top, so the trailer
   * stands with its rails just clear of the tractor's tail, its body over it.
   */
  const rig = (id, trailer, front, off) => {
    const tx = front + 4.41;
    const lx = tx + 1.25 + 6.6;
    for (const [name, x, part] of [
      ['semi-tractor', tx, 'tractor'],
      [trailer, lx, 'trailer'],
    ]) {
      const r = ringAt(x);
      // facing west: the road's heading turned round (it runs within 5° of east here, so
      // north of its middle is −z)
      put(name, x, r.z - off, `${id}-${part}`, r.yaw + 180);
    }
  };

  // ---------------------------------------------------------------- the queue
  rig('rig-1', 'box-trailer', 227.5, LANE); // at the junction, next through the gate
  rig('rig-2', 'reefer-trailer', 250.5, LANE);
  // pulled off onto the grass to wait, short of the branch's junction
  rig('rig-3', 'box-trailer', 266.5, 10.2);
  // tried to get round the queue on the verge, nosed toward the gate
  put('car', 241, 15.6, 'car', -112);

  // ---------------------------------------------------------------- the snack van
  // by the palisade, hatch (+x) south to the queue, front west
  put('food-truck', 255, 6.2, 'food-truck', -90);
  put('a-board', 251.4, 10.6, 'board', 160);
  put('picnic-bench', 254.2, 11.4, 'bench-1', 90);
  put('picnic-bench', 258.4, 12.2, 'bench-2', 80);
  put('wheelie-bin', 259.6, 6.6, 'bin', -90);
  return out;
}
