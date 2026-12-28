// The ground round Blackwater's harbor row (HB-2), used by gen-blackwater.mjs in map meters: poured concrete
// along the four fronts, in the two bays between them and down the alleys, in bays with open joints,
// cut round the houses and their steps. The yards behind are gravel and the back lane worn earth,
// both painted on the ground in the site plan (blackwater-plans/c.mjs, groundPatches and trails).
// Surface only: nothing here is cover.
import { CANTEEN_RECTS, dockersCanteen } from './blackwater-canteen.mjs';
import { CHANDLER_RECTS, shipChandler } from './blackwater-chandler.mjs';
import { DIVERS_RECTS, diversWorkshop } from './blackwater-divers.mjs';
import { PILOTS_RECTS, pilotsOffice } from './blackwater-pilots.mjs';
import { ROW_PAVING } from './blackwater-plan-house.mjs';
import { union } from './mapkit/rooms.mjs';

/** The road's edge, less the width of its gutter; the fronts' paving runs from the houses out to it. */
const ROAD = 341.8, GROUND = 2, CONCRETE = '#928f86';
/** What is paved, before the houses are cut out: past the canteen's kitchen wing, then the chandler's end of the row. */
const PAVED = [[331.6, 279.9, ROAD, 331.1], [320.9, 331.1, ROAD, 354.1]];
/** One pour's size and the open joint round it, m. */
const POUR = 4.2, JOINT = 0.04;

export function rowGrounds() {
  const houses = [...CANTEEN_RECTS, ...PILOTS_RECTS, ...DIVERS_RECTS, ...CHANDLER_RECTS];
  const steps = [dockersCanteen, pilotsOffice, diversWorkshop, shipChandler].flatMap((f) => f()).filter((n) => /-step-\d+$/.test(n.id ?? ''))
    .map(({ pos: [x, , z], size: [w, , d] }) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const out = [];
  // one grid for the whole row, from the road's edge, so the joints line up from front to front
  for (let x = ROAD; x > 320; x -= POUR) for (let z = 279.9; z < 354.1; z += POUR) for (const [a, b, c, d] of PAVED) {
    const t = [Math.max(a, x - POUR + JOINT), Math.max(b, z + (z > 280 ? JOINT : 0)), Math.min(c, x), Math.min(d, z + POUR)];
    if (t[2] - t[0] > 0.1 && t[3] - t[1] > 0.1) out.push(...union([t], [...houses, ...steps], GROUND, ROW_PAVING, CONCRETE));
  }
  return out.filter((n) => Math.min(n.size[0], n.size[2]) > 0.05).map((n, k) => ({ ...n, id: `row-paving-${k + 1}` }));
}
