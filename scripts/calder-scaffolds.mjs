// Calder's scaffolding (the user asked for more, 2026-12-09), used by gen-calder.mjs: buildings
// that were under repair when the city emptied. Each job is a run along one front, standing
// off it, so there's a way behind as well as past it: stacked bays (eye cover), open ones
// walked under, and lifts above them out of reach. Placed by hand, never scattered.
import { group, prefab } from './mapkit/nodes.mjs';

const BAY = 3.02;
const LIFT = 4.58;
/** From a front to the middle of its scaffold. */
const OFF = 2;

/**
 * Jobs: [front's side, its line, where the run starts along it, bays, lifts above each].
 * Bays: b stacked with brick, o open, - left out.
 */
const JOBS = {
  // North Street: the hotel's neighbor, and the block west of Mill Street
  wedge: ['n', 84, 138.2, 'bo', [2, 2]],
  'north-st': ['s', 66, 106, 'bob', [1, 2, 2]],
  // the blank back of the grocery, across from the north spawn
  grocery: ['n', 23, 163.5, 'obo', [1, 2, 1]],
  // East Avenue, both sides
  'east-ave-e': ['w', 286, 138, 'obo', [2, 3, 3]],
  'east-ave-w': ['e', 258, 136.6, 'bob', [2, 2, 1]],
  // the museum's south front, below its roofline
  'east-ave-s': ['w', 282, 244, 'bo', [2, 1]],
  // Delmar Street, and the lane behind the offices
  'delmar-w': ['s', 258, 44, 'obo', [1, 2, 1]],
  'delmar-s': ['n', 276, 121, 'bob', [2, 3, 2]],
  annex: ['n', 238, 160, 'ob', [2, 2]],
};

/** `street`: the block slabs' top. */
export function scaffolding(street) {
  const nodes = [];
  for (const [job, [side, line, from, bays, lifts]] of Object.entries(JOBS)) {
    const out = side === 's' || side === 'e' ? 1 : -1;
    const across = line + out * OFF;
    // the net hangs on the street side: a bay's own -z
    const yaw = { n: 0, s: 180, w: 90, e: -90 }[side];
    [...bays].forEach((kind, k) => {
      if (kind === '-') return;
      const along = from + BAY * (k + 0.5);
      const [x, z] = side === 'n' || side === 's' ? [along, across] : [across, along];
      const put = (name, y, id) =>
        nodes.push(prefab(name, x, z, { id, ...(yaw ? { yaw } : {}) }, y));
      put(kind === 'b' ? 'scaffold-bay' : 'scaffold-open', street, `scaffold-${job}-${k + 1}`);
      for (let l = 0; l < (lifts[k] ?? 0); l++)
        put('scaffold-upper', street + LIFT + l * 4.08, `scaffold-${job}-${k + 1}-lift-${l + 1}`);
    });
  }
  return group('Scaffolding', nodes);
}
