// The east's last in-between (roadmap PT-12e), used by gen-port.mjs, in map meters: the
// Trawler's cove and the field north of the rail yard (the West extraction's approach), and
// the Boat Jetty's landing on the east headland. Each piece set down on purpose (no random
// scatter), standing on the graded ground (`groundAt`).
//
// The field north of the rail yard, the West extraction's approach from the cove (grass:
// trees and rocks):
// - The knoll: the rocky spine's north tip, a rise in gen-port.mjs (RISES), rocks and trees
//   on its crest. A counter-position on the extraction, seen from it: high ground you choose.
// - The copse by the ring road's bend, and a rock between it and the knoll, so the field is
//   crossed tree to rock rather than in one run.
// - The verge in front of the extraction: a tree and a rock, so its approach from the south
//   has a last stop short of the gate.
//
// The cove, between the rail yard, the coast road's end and the beached trawler:
// - The rail yard's south side: the platelayers' stock. A stack of sleepers, a ballast heap
//   and their hut (closed, cover only), along the track with a lane to it.
// - The coast road's end runs down to the cove's hard: a car and a boat on its trailer
//   stopped in the south lane, backing down to launch, the north lane left open.
// - The trawler's shore gear: the winch that hauled her up, off her bow, crab pots stacked at
//   the hard and fish boxes by her stern. The gangplank's foot stays clear.
//
// The Boat Jetty's landing (the headland is grass and the boatman's cabin):
// - Along the waterline, so no line runs the shore to the jetty: a rock, the crab pots at
//   the jetty's root (its landing kept clear), the dinghy rack south of it, a rock last.
// - The boatman's woodpile along his cabin's east wall, off its doors.
//
// No loot: loot is the user's to place.
import { prefab, r2 } from './mapkit/nodes.mjs';

/** Rocks sink a little into the ground; everything else stands on it. */
const SINK = { rock: 0.3, 'rock-large': 0.3 };

function placer(out, groundAt, prefix) {
  return (name, x, z, id, yaw = 0) =>
    out.push(
      prefab(
        name,
        x,
        z,
        { id: `${prefix}-${id}`, ...(yaw ? { yaw } : {}) },
        r2(groundAt(x, z) - (SINK[name] ?? 0)),
      ),
    );
}

/** The point `s` m along a→b and `off` m to its right (looking from a to b). */
function along([ax, az], [bx, bz], s, off) {
  const len = Math.hypot(bx - ax, bz - az);
  const [dx, dz] = [(bx - ax) / len, (bz - az) / len];
  // right of the direction (x east, z south): (−dz, dx)
  return [r2(ax + dx * s - dz * off), r2(az + dz * s + dx * off)];
}

/** The Trawler's cove and the field north of the rail yard. */
export function coveGrounds({ groundAt }) {
  const out = [];
  const put = placer(out, groundAt, 'cove');

  // ---------------------------------------------------------------- the West approach
  // the knoll's crest (the rise in gen-port.mjs runs (22, 237) to (25, 245))
  put('rock-large', 23, 239, 'knoll-rock-1', 70);
  put('rock', 25.5, 244.5, 'knoll-rock-2', 20);
  put('pine-tree', 20.5, 243, 'knoll-pine', 40);
  put('broadleaf-tree', 27.5, 237.5, 'knoll-tree', 160);
  // the copse in the ring road's bend, south of the road, north of the rail yard
  put('broadleaf-tree', 44, 266, 'copse-tree-1', 30);
  put('pine-tree', 49.5, 271, 'copse-pine-1', 200);
  put('pine-tree', 40.5, 272.5, 'copse-pine-2', 110);
  put('rock-large', 53, 275, 'copse-rock', 30);
  // the knoll's east foot, short of the road
  put('rock-large', 34, 248, 'knoll-foot', 105);
  // between the copse and the knoll, and against the palisade on the same line
  put('rock-large', 30, 256, 'field-rock', 135);
  put('rock-large', 4.5, 257, 'fence-rock', 85);
  // the verge in front of the extraction
  put('broadleaf-tree', 31, 221, 'verge-tree', 75);
  put('rock-large', 16, 226, 'verge-rock', 40);
  // the rail yard's north side: sleepers stacked for the next relay
  put('lumber-stack-tall', 44, 280, 'sleepers-n');

  // ---------------------------------------------------------------- the rail yard's south side
  // the platelayers' stock between the track and the coast road
  put('lumber-stack-tall', 50, 299.5, 'sleepers-s');
  put('spoil-heap', 63, 300.5, 'ballast', 90);
  // their hut, its door to the track
  put('shed-small', 74, 299.5, 'platelayers-hut', 180);

  // ---------------------------------------------------------------- the coast road's end
  // a car with a boat on its trailer in the south lane, backing down to the hard
  const [a, b] = [
    [74, 307],
    [56, 310],
  ];
  const east = r2((Math.atan2(a[0] - b[0], a[1] - b[1]) * 180) / Math.PI); // facing up the road
  const [tx, tz] = along(a, b, 11, -1.4); // −: the south side, right of westward is north
  const [cx, cz] = along(a, b, 4.4, -1.4);
  put('boat-on-trailer', tx, tz, 'boat-trailer', east);
  put('car', cx, cz, 'tow-car', east);

  // ---------------------------------------------------------------- the trawler's shore gear
  // the winch that hauled her up, off her bow, its cable down to her
  put('towing-winch', 58.5, 328, 'winch');
  // crab pots stacked at the hard, a gap between the stacks
  put('crab-pot-stack', 61.5, 320.5, 'pots-1', 60);
  put('crab-pot-stack', 63.5, 324, 'pots-2', 85);
  // fish boxes by her stern, clear of the gangplank's foot
  put('fish-box-stack', 69, 335, 'fish-boxes', 10);

  return out;
}

/** The Boat Jetty's landing and the boatman's cabin. */
export function jettyGrounds({ groundAt }) {
  const out = [];
  const put = placer(out, groundAt, 'jetty-gr');
  // along the waterline, north to south
  put('rock-large', 592.5, 348, 'rock-n', 20);
  put('crab-pot-stack', 591.5, 369.3, 'pots', 90);
  put('dinghy-rack', 592.5, 379.5, 'dinghies');
  put('rock', 593, 388.5, 'rock-s', 110);
  // the woodpile along the cabin's east wall
  put('log-pile', 603.5, 360.5, 'woodpile', 90);
  return out;
}
