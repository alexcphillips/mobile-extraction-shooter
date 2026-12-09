// The Storage Sheds' road side (docs/exteriors.md → Grounds), used by gen-port.mjs: the strip
// between the east road and the sheds' north fronts, in Shed 2's frame (u along the fronts,
// east +; v from Shed 2's middle toward the water, so the fronts are at v −16.7 and Shed 1's
// at −18.3). Dressed as a port's shed frontage, placed on purpose, none at random:
//
// - The sheds' gate where the crane lane leaves the cross road: a guard booth and a boom
//   barrier across the lane (an arm at waist height; the paving round it stays open).
// - The crane lane runs on into Shed 2's north door (gen-port.mjs's roads), so it ends where
//   the trucks load rather than in the open.
// - Along the fronts, eye-height pieces from the lane's side and the walls' in turn, so no line
//   runs the frontage: a skip by Shed 1's door, a container stack end-on at each shed (a way
//   past it on both sides), stock staged at Shed 1's open bay, a skip and the sheds' site
//   office by Shed 2's door. Light masts along the lane.
// - A container set down by Shed 2's door, its apron kept clear; between the lane's end and
//   the east road, a container set down end-on (the crashed rig there is the perimeter's:
//   port-sheds-fence.mjs). The lane's own
//   line is left: it's the road's (exteriors.md → Grounds).
//
// No loot: loot is the user's to place.
import { prefab } from './mapkit/nodes.mjs';

/** A container's paint: its two orange slots, recolored. */
const paint = (main, shade) => ({
  colors: { 'shipping-container-orange-dark': main, 'shipping-container-orange-shade': shade },
});

export function shedsGrounds() {
  const out = [];
  let k = 0;
  const pf = (name, id, u, v, extra = {}, y = 0) =>
    out.push({ id: `sheds-gr-${name}-${++k}`, ...prefab(id, u, v, extra, y) });
  /** Two containers stacked, end-on to the fronts (along v). */
  const stack = (u, v, lower, upper) => {
    pf('stack', 'shipping-container-closed-doors', u, v, lower);
    pf('stack', 'shipping-container-closed-doors', u, v, upper, 2.82);
  };

  // ---------------------------------------------------------------- the gate
  pf('booth', 'guard-booth', -66, -27.6, { yaw: 180 });
  pf('barrier', 'boom-barrier', -63.5, -30.4, { yaw: 90 });

  // ---------------------------------------------------------------- along the fronts
  pf('skip', 'skip-bin', -66.5, -19.35);
  stack(-55, -24.5, {}, paint('#2e5a8a', '#22446a'));
  // Shed 1's open bay: stock staged at its west side, a cable drum; its mouth stays open
  pf('staged', 'pallet-stack-double', -49, -21);
  pf('staged', 'pallet-stack-double', -47.8, -20.9, { yaw: 6 });
  pf('drum', 'cable-drum', -33, -21.5);
  stack(-19, -23, paint('#8a3a2e', '#6a2c22'), {});
  pf('skip', 'skip-bin', 5, -17.9);
  // a container set down at the door's apron (its east side; the apron itself stays clear)
  pf('container', 'shipping-container-closed-doors', 3.5, -26.3, paint('#8d9296', '#6f7478'));
  stack(22, -25, paint('#2f5d55', '#234640'), paint('#8a3a2e', '#6a2c22'));
  for (const [u, v] of [
    [-44, -27.5],
    [9, -29.5],
  ])
    pf('mast', 'flood-light', u, v);

  // ---------------------------------------------------------------- by the road
  pf('container', 'shipping-container-closed-doors', 27, -34, paint('#5a6b7a', '#46535f'));
  return out;
}
