// The parked cars, mixed: the map scripts place every one as `car`, and this turns them, in
// turn, into the other bodies, so a street isn't one sedan over and over. Every body keeps
// the sedan's footprint and height, so a swap never moves cover or makes an overlap.

/** The bodies in turn: 7 long, so it doesn't fall in step with the maps' 8 paints. */
const BODIES = ['car', 'car-hatchback', 'car-wagon', 'car', 'car-pickup', 'car-hatchback', 'car'];
/** Muted paints for the cars that have none of their own. */
const PAINTS = [
  '#7f8c8d',
  '#4f5b66',
  '#8b3f3a',
  '#b9b2a2',
  '#3f5a4a',
  '#5a4b3c',
  '#2f3c50',
  '#8a8f84',
];

/**
 * Mixes the cars in these nodes, in place. `keep` (tested on a car's id) leaves one as it
 * is; `as` gives a car its body by id.
 */
export function mixCars(nodes, { keep, as = {} } = {}) {
  let k = 0;
  const walk = (list) => {
    for (const n of list) {
      if (n.nodes) walk(n.nodes);
      if (n.prefab !== 'car' || keep?.test(n.id ?? '')) continue;
      n.prefab = as[n.id] ?? BODIES[k % BODIES.length];
      if (!n.colors) n.colors = { paint: PAINTS[k % PAINTS.length] };
      k++;
    }
  };
  walk(nodes);
}
