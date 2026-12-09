// Calder's inner checkpoint (CA-5), built for scripts/gen-calder.mjs: the army's line
// across Corwin Way at the plaza's mouth (docs/features/maps/calder.md → Inner checkpoint).
// Three ways through: the guarded lane, and a gap torn in each wing. The wings run from the
// line to the bank and to the shut building, so nobody just walks round it.
//
// Placed along Corwin Way: `a` along it toward the plaza, `b` across it toward the bank.
import { prefab, yawAlongX } from './mapkit/nodes.mjs';
import { DIAGONAL } from './calder-plan.mjs';

const N = Math.hypot(1, DIAGONAL.slope);
const U = [1 / N, DIAGONAL.slope / N];
const V = [-DIAGONAL.slope / N, 1 / N];
/** Its middle: on the way's line, in the plaza's mouth. */
const MID = [130, 115];
const at = (a, b) => [MID[0] + U[0] * a + V[0] * b, MID[1] + U[1] * a + V[1] * b];
/** Yaws: a prefab long along x laid across the way, or along it. */
const ACROSS = yawAlongX([0, 0], V);
const ALONG = yawAlongX([0, 0], U);
const BLOCK = 1.4;
const ARMY = { paint: '#4f5a42', box: '#59654a', stripe: '#59654a', trim: '#3b4433' };

/** `street`: the block slab's top. */
export function checkpoint(street) {
  const nodes = [];
  let n = 0;
  const y = street + 0.02; // on the way's paving
  const put = (name, a, b, yaw, extra = {}) => {
    const [x, z] = at(a, b);
    nodes.push(prefab(name, x, z, { id: `checkpoint-${++n}-${name}`, yaw, ...extra }, y));
  };
  /** Barrier blocks butted across the way at `a`, from b0 to b1. */
  const row = (a, b0, b1) => {
    for (let b = b0 + BLOCK / 2; b <= b1 - BLOCK / 2 + 0.01; b += BLOCK)
      put('barrier-block', a, b, ACROSS);
  };
  // the line: the lane between its halves; a second, set so the lane has no line through
  row(0, -12, -5);
  row(0, 1, 9.4);
  row(9, -4.2, 2.8);
  row(9, -11, -8.2);
  // before it: staggered barriers; behind the line, the guards' sandbags
  for (const b of [-8.4, -5.3]) put('jersey-barrier', -9, b, ACROSS);
  for (const b of [1.4, 4.5]) put('jersey-barrier', -7, b, ACROSS);
  put('sandbag-wall', 3, -5.8, ACROSS);
  put('sandbag-wall', 3.4, 2.8, ACROSS);
  put('sandbag-wall', 12.6, -6, ACROSS);
  // the search lane: tables under the tents, the booth, the truck
  put('tent-shelter', 5.4, 6.4, ACROSS);
  put('tent-shelter', 5.4, 9.4, ACROSS);
  put('registration-screen', 3, 7.4, ACROSS);
  put('folding-table', 5.6, -9.4, ALONG);
  put('guard-booth', 4.4, -7.6 + 1.2, ALONG);
  put('box-van', -5, -7.6, ACROSS + 14, { colors: ARMY });
  put('crate-pallet', -3, 7, ALONG);
  put('crate-pallet', 1.6, 8.4, ALONG);
  put('flood-light', 2, -11, ACROSS);
  put('traffic-cone', -11, 0.4, 0);
  put('traffic-cone', -10.4, -2.4, 30);

  // the wings, a gap in each
  const wing = (tag, [x0, z0], [x1, z1]) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const k = Math.max(1, Math.floor(len / BLOCK));
    const yaw = yawAlongX([x0, z0], [x1, z1]);
    for (let i = 0; i < k; i++) {
      const t = ((i + 0.5) * BLOCK) / len;
      nodes.push(
        prefab(
          'barrier-block',
          x0 + (x1 - x0) * t,
          z0 + (z1 - z0) * t,
          { id: `checkpoint-wing-${tag}-${i + 1}`, yaw },
          street,
        ),
      );
    }
  };
  wing('n', [139.9, 105.6], [143.2, 100.4]);
  wing('s1', [122.7, 122.8], [123.4, 128.6]);
  wing('s2', [124.2, 132.4], [128.4, 141.4]);
  return nodes;
}
