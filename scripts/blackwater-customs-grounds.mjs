// Blackwater Customs' grounds (HB-2; docs/exteriors.md → Grounds): the forecourt, the yard between
// the buildings, and the impound lot down to the quay. Map coordinates, y 0 the ground. Used by
// gen-blackwater.mjs. Everything here is what a customs post would have standing about, each piece
// placed for a line it breaks or a way in it covers:
//
// - The impound fence and its gate (blackwater-customs-plan.mjs draws them) shut the yard's north end
//   off from the road, solid and above eye height, with a van's width open.
// - In the yard the eye-height pieces alternate from side to side, so nothing looks down its
//   length, and the way from the gate to the roller door stays open.
// - South, seized boats, vehicles and containers under inspection stand in broken rows between the
//   buildings' south doors and the quay.
import { FLOORS } from './blackwater-customs-plan.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';

const PAVE = 0.12;
const C = { sheet: '#56655f', post: '#3b4442', rib: '#4b5a54', yellow: '#b08f3a', pole: '#c0c2bd', flag: '#3f5a78', flagMark: '#d9d6c9' };
const FENCE = 2.7;

/** The yard's fence and gate, from the plan's own rectangles. */
function fence() {
  const n = [];
  const put = (node) => n.push({ id: `customs-fence-${n.length + 1}`, ...node });
  const things = FLOORS[0].rooms.find((r) => r.kind === 'yard').things;
  for (const { name, rect: [x0, z0, x1, z1] } of things) {
    const alongX = x1 - x0 > z1 - z0;
    const gate = name.includes('gate');
    // clear of the buildings' walls and skins at either end
    const [a, b] = alongX ? [Math.max(x0, 298.16), x1 === 312 ? 312.1 : x1] : [z0 + 0.1, z1 - 0.2];
    const c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    const at = (u0, u1, d, y0, y1, color, make = drawn) => put(alongX ? make(u0, c - d, u1, c + d, y0, y1, color) : make(c - d, u0, c + d, u1, y0, y1, color));
    at(a, b, 0.05, gate ? 0.2 : PAVE, FENCE, gate ? C.rib : C.sheet, box);
    const k = Math.max(1, Math.round((b - a) / 0.45));
    for (let i = 0; i < k; i++) {
      const u = a + ((i + 0.5) * (b - a)) / k;
      at(u - 0.05, u + 0.05, 0.075, 0.3, FENCE - 0.12, gate ? C.post : C.rib);
    }
    at(a, b, 0.09, FENCE - 0.1, FENCE + 0.02, gate ? C.yellow : C.post);
    if (gate) at(a, b, 0.09, 0.18, 0.32, C.yellow);
    else for (const u of [a + 0.08, b - 0.08]) at(u - 0.08, u + 0.08, 0.1, PAVE, FENCE + 0.1, C.post);
  }
  // the gate's track across the gap
  put(drawn(301.6, 387.62, 305, 387.7, PAVE, PAVE + 0.02, C.post));
  return n;
}

/** [prefab, x, z, yaw]: placed by hand; the reason is on its line. */
const PLACED = [
  // the forecourt: waist-high planters either side of the front doors, vehicles parked along the road
  ['hedge-planter', 268.9, 386.9, 0], ['hedge-planter', 279.0, 386.6, 0],
  ['car-wagon', 264.4, 382.4, 90], ['car', 285.6, 382.6, 90],
  ['box-van-closed', 294.8, 383.6, 90], // seized: hides the staff door from the road's east
  // the yard, side to side from the gate: a pickup by the house, goods by the bonded store, stacks under the bridge
  ['car-pickup', 299.8, 394.2, 0],
  ['pallet-stack-double', 310.9, 393.6, 90], ['crate-pallet', 310.9, 395.0, 90],
  ['pallet-stack-empty', 299.0, 403.2, 90], ['crate-pallet', 299.0, 404.6, 90],
  ['pallet-stack-double', 310.8, 411.4, 90],
  // the generator's fuel tank on the plant block's blank south wall
  ['oil-tank-horizontal', 276, 413.7, 0],
  // the impound lot
  ['shipping-container-sealed', 292.6, 420.6, 90], // across the south door's view of the quay
  ['shipping-container-open-no-doors', 300.4, 431.2, 0], // being searched
  ['contraband-pallet', 303.2, 428.6, 0], ['pallet-stack-double', 303.4, 431.2, 90],
  ['car-hatchback', 305.2, 420.4, 0], ['car', 312.6, 422.4, 90], // the yard's south mouth; before the lobby's west windows
  ['boat-on-trailer', 272.6, 424.4, 90], ['motor-cruiser-on-stands', 284.2, 430.6, 0], ['yacht-on-stands', 265.4, 433.6, 0],
  ['box-van', 322.6, 427.6, 90], ['car-wagon', 330.8, 423.2, 0], ['boat-on-trailer', 312.6, 433.4, 0],
  ['shipping-container-sealed', 330.4, 433.2, 90],
  // lights over the lot, mooring bollards along the quay
  ['flood-light', 296.4, 425.4, 0], ['flood-light', 318.2, 430.4, 0],
  ...[264, 276, 288, 300, 312, 324].map((x) => ['quay-bollard', x, 438.6, 0]),
];

/** Three flagpoles in the forecourt, the flags hanging: poles solid, cloth drawn. */
function flags() {
  return [280.4, 282.6, 284.8].flatMap((x, k) => {
    const z = 379.0 + 1.6;
    return [
      { id: `customs-flagpole-${k + 1}`, ...box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 9, C.pole) },
      { id: `customs-flagpole-${k + 1}-foot`, ...drawn(x - 0.25, z - 0.25, x + 0.25, z + 0.25, PAVE, PAVE + 0.15, C.post) },
      { id: `customs-flag-${k + 1}`, ...drawn(x + 0.06, z - 0.02, x + 1.5, z + 0.02, 7.5, 8.8, k === 1 ? C.flagMark : C.flag) },
      { id: `customs-flag-${k + 1}-band`, ...drawn(x + 0.06, z - 0.025, x + 1.5, z + 0.025, 8.0, 8.3, k === 1 ? C.flag : C.flagMark) },
    ];
  });
}

export function customsGrounds() {
  return [...fence(), ...flags(), ...PLACED.map(([name, x, z, yaw], k) => prefab(name, x, z, { id: `customs-yard-${k + 1}-${name}`, ...(yaw && { yaw }) }, PAVE))];
}
