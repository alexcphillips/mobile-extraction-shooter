// The storage sheds' yard (the user's call: the huts there were a poor row and went; the
// ground south of the sheds, down to the quay the moored ship lies at, is the sheds' working
// yard instead), used by gen-port.mjs. Everything is placed on purpose, none at random.
//
// Laid out in Shed 2's frame (u along the sheds' fronts, east +; v from Shed 2's middle
// toward the water), so the yard's rows share the sheds' grid:
// - Shed 2's two goods doors keep a clear lane out to the yard; Shed 1's open bay has its
//   pallets being worked by a forklift.
// - The long line down the sheds' fronts is broken every 15-20 m by something standing in
//   the front band (a forklift, a cable drum, a life-raft rack, a container end-on), each
//   leaving a lane along the fronts.
// - The middle of the yard holds the ship's spares: a propeller in its cradle, an open
//   container to walk through, a stacked one along the quay's line, life-raft racks.
// - The quay's edge: bollards, the anchor and its chain, mooring buoys brought ashore. It
//   stays open, no railings: a quay's edge is kept clear for the mooring lines (the user's
//   call).
// - The checkers' platform on Shed 2's back, between its goods doors (the user's call): a
//   steel deck at the galleries' 3.2 m on posts, a glazed checkers' booth at its west end, a
//   loft door into the hall (a drop in: a player's way) under a hoist beam, and an open
//   stair down into the yard at its east end that the AI follows. Railed but for a drop gap
//   on its front, so getting down is quick; it looks over the yard and the quay, and both
//   see it.
// - The user's container stack is a climb: wrapped stock against the lower container's west
//   end, more on its roof up to the askew one on top (5.6 m), a player-only perch over
//   the yard and the quay. Down by its roofs, 2.8 m at a time.
// - Eye-height pieces stand across the yard's length, alternating from the sheds' side and
//   the quay's, so no line runs it: a parked container truck (its box on: the bare trailer
//   is a deck a line passes over), a cable-drum trailer, a two-high container block end-on
//   to the quay, a tall lumber stack, a gas cylinder cage, a compressor, stock staged at
//   Shed 1's bay, the quay's shore power against Shed 2. The truck's cab is a way up onto
//   its box (4.1 m, player-only, on purpose): down by the cab, or a short fall off it.
import { box, prefab } from './mapkit/nodes.mjs';
import { railing as rail } from './mapkit/railing.mjs';

const railing = (id, a, b, y, y1 = y) => rail(id, a, b, y, RAIL, y1);

const STEEL = '#5d6266';
const RAIL = '#3d4148';
/** The checkers' platform's deck (a drop under 3.3 m, the sheds' galleries' height). */
const MZ = 3.2;

/** A container's paint: its two orange slots, recolored. */
const paint = (main, shade) => ({
  colors: { 'shipping-container-orange-dark': main, 'shipping-container-orange-shade': shade },
});

/** Shed 2's front (its south wall's outer face) in its frame. */
const FRONT = 16.9;

/**
 * The yard's nodes in Shed 2's frame. `quay` is the quay's edge as [u, v] points, west to
 * east; `color` the bollards' color.
 */
/** The quay's edge v at u, by its points (Shed 2's frame). */
function quayEdge(quay, u) {
  for (let k = 1; k < quay.length; k++) {
    const [u0, v0] = quay[k - 1];
    const [u1, v1] = quay[k];
    if (u <= u1 || k === quay.length - 1) return v0 + ((u - u0) / (u1 - u0)) * (v1 - v0);
  }
  return quay[0][1];
}

/** The quay's bollards, [u, v] in Shed 2's frame: uneven, on the last whole land cell. */
export const quayBollards = (quay) =>
  [-47, -37.5, -25, -12, 0.5, 14, 27.5, 37].map((u) => [u, quayEdge(quay, u) - 2.4]);

export function storageYard({ quay, color }) {
  const n = [];
  const at = (name, u, v, yaw, id, y = 0) =>
    n.push(prefab(name, u, v, { id: `yard-${id}`, yaw }, y));
  const edge = (u) => quayEdge(quay, u);

  // Shed 1's bay: pallets being worked, the forklift backing out with a load.
  at('forklift', -40, FRONT + 7.5, 160, 'forklift-1');
  at('pallet-variation-1', -44.5, FRONT + 10.5, 4, 'pallet-1');
  at('pallet-variation-2', -42, FRONT + 11.2, -10, 'pallet-2');
  at('wood-pallet-boxes', -35.5, FRONT + 9.5, 12, 'crates-1');
  at('tool-chest', -46.8, FRONT + 8.4, 90, 'tools');
  // stock staged at the bay's east end, eye height across the line along the fronts
  at('pallet-stack-double', -33.6, FRONT + 7.3, 3, 'staged-1');
  at('pallet-stack-double', -32.3, FRONT + 7.1, -2, 'staged-2');

  // The front band, west to east: something every 15-20 m, a lane left along the fronts.
  at('wood-pallet-boxes', -24.5, FRONT + 4.6, 0, 'crates-2');
  // the drums west of the platform's stair, a lane between
  at('cable-drum', -8.2, FRONT + 5.7, 90, 'drum-1');
  at('cable-drum-small', -10.4, FRONT + 7.1, 0, 'drum-2');
  at('liferaft-rack', 13.5, FRONT + 4.2, 0, 'rafts-1');
  // the quay's shore power, against Shed 2's back east of its east door
  at('switchgear-cabinet', 10.2, FRONT + 0.55, 180, 'shore-power');
  // a container end-on to the fronts, a lane past its north end
  at('shipping-container-closed-doors', 30, FRONT + 8.2, 0, 'container-1');

  // The middle: the ship's spares, staggered so no line runs the yard's length.
  at('ship-propeller', -29, FRONT + 16, 20, 'propeller');
  // an open container along the yard, to walk through
  at('shipping-container-open-no-doors', -15.5, FRONT + 14.5, 90, 'container-2');
  at('liferaft-rack', -6.5, FRONT + 17.5, 0, 'rafts-2');
  at('liferaft-rack', -4.2, FRONT + 19.4, 6, 'rafts-3');
  // the user's arrangement: a stacked pair with one turned askew on top, an open container
  // toward the quay, forklifts working them
  at('forklift', 13.5, 37.5, -55, 'forklift-2');
  at('shipping-container-stacked', 5.5, 37.9, 90, 'container-3');
  at('shipping-container-stacked', 4, 32, 90, 'container-4');
  at('shipping-container-closed-doors', 4.5, 35, -165, 'container-5', 2.8);
  at('shipping-container-open-no-doors', 8.5, 40.92, 90, 'container-6');
  at('forklift', -14.5, 34, 90, 'forklift-3');
  // the climb: wrapped stock at the lower container's west end, more on its roof by the
  // askew one (1.3 m loads: each step up is 1.5 m, a jump and vault that works in the sim;
  // 1.6 m didn't)
  at('stock-wrapped', -0.65, 31.1, 0, 'climb-step');
  at('stock-wrapped', 1.35, 32.1, 0, 'climb-roof-step', 2.8);

  // Across the yard's length, from either side in turn.
  at('container-truck', 23.5, 32.6, 90, 'truck');
  // its box on the trailer's bed: the truck alone is a 1.3 m deck a line passes over
  n.push(
    prefab(
      'shipping-container-closed-doors',
      23.45,
      32.6,
      { id: 'yard-truck-box', yaw: 90, ...paint('#2e5a8a', '#22446a') },
      1.3,
    ),
  );
  at('cable-drum-trailer', -23, 27.5, 0, 'drum-trailer');
  at('gas-cylinder-cage', 12, 27.5, 90, 'gas-cage');
  at('lumber-stack-tall', 31, 41.3, 0, 'lumber');
  // two high, end-on to the quay: a lane past both ends
  at('shipping-container-stacked', -37, 38.5, 2, 'block-low');
  at('shipping-container-stacked', -37, 38.5, -1, 'block-high', 2.8);
  // the yard's compressor, between the drums and the gas cage's row
  at('bunker-generator', -7, 27, 0, 'generator');

  for (const [k, du, dv] of [
    [1, 38.5, 19],
    [2, 39.3, 19.7],
    [3, 38.1, 20.4],
  ])
    at('steel-barrel', du, FRONT + dv, 0, `barrel-${k}`);

  n.push(...checkersPlatform());

  // The quay's edge: bollards, uneven; the anchor and its chain; buoys brought ashore.
  quayBollards(quay).forEach(([u, v], i) => {
    n.push({
      id: `yard-bollard-${i + 1}`,
      ...box(u - 0.2, v - 0.2, u + 0.2, v + 0.2, 0, 0.5, color),
    });
  });
  at('ship-anchor', -42, edge(-42) - 4.5, 72, 'anchor');
  // clear of the supply ship's first gangway (port-supply-ship.mjs)
  at('mooring-buoy', -29.5, edge(-29.5) - 4.7, 0, 'buoy-1');
  at('mooring-buoy', -9.5, edge(-9.5) - 3.4, 0, 'buoy-2');
  at('mooring-buoy', 21, edge(21) - 3.6, 0, 'buoy-3');
  return n;
}

/**
 * The checkers' platform on Shed 2's back (its face at v FRONT), between its goods doors:
 * deck u PX..PE, out to v DV; the booth at the west end, the loft door (port-sheds.mjs, at u
 * -5, 2 m wide) mid-deck, the stair at the east end down to the yard.
 */
function checkersPlatform() {
  const n = [];
  const put = (id, node) => n.push({ id: `yard-deck-${id}`, ...node });
  const [PX, PE] = [-10, -2];
  const V0 = FRONT + 0.05;
  const DV = FRONT + 3;
  const ST = [-3.5, -2.1]; // the stair's width, at the east end
  put('floor', box(PX, V0, PE, DV, MZ - 0.2, MZ, STEEL));
  // posts along its front (the back rests on the wall)
  for (const u of [PX + 0.15, -6, PE - 0.15])
    put(
      `post-${Math.round(-u * 10)}`,
      box(u - 0.125, DV - 0.3, u + 0.125, DV - 0.05, 0, MZ - 0.2, RAIL),
    );
  // the booth, its door east onto the deck, glazed to the yard
  n.push(prefab('guard-booth', PX + 1.25, (V0 + DV) / 2, { id: 'yard-deck-booth', yaw: 0 }, MZ));
  // railed: the front from the drop gap (in front of the booth's door) to the stair, and the
  // east end
  n.push(...railing('yard-deck-rail-front', [-6.2, DV - 0.05], [ST[0] - 0.1, DV - 0.05], MZ));
  n.push(...railing('yard-deck-rail-east', [PE - 0.05, V0 + 0.1], [PE - 0.05, DV - 0.05], MZ));
  // the stair, open under, down into the yard
  const run = 5.2;
  n.push({
    type: 'stairs',
    id: 'yard-deck-stairs',
    color: STEEL,
    pos: [(ST[0] + ST[1]) / 2, 0, DV + run / 2],
    yaw: 180,
    size: [ST[1] - ST[0], MZ, run],
    thickness: 0.22,
  });
  for (const [k, u] of [ST[0] - 0.08, ST[1] + 0.08].entries())
    n.push(...railing(`yard-deck-stairs-rail-${k + 1}`, [u, DV + run - 0.1], [u, DV + 0.1], 0, MZ));
  // the loft door's hoist beam, out over the deck (drawn: out of reach)
  put('hoist', {
    ...box(-5.1, FRONT + 0.02, -4.9, FRONT + 1.4, MZ + 2.5, MZ + 2.7, RAIL),
    collide: false,
  });
  return n;
}
