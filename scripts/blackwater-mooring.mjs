// Blackwater's mooring gang's store (HB-2), built from its plan (blackwater-middle-plan.mjs, `mooring-store`),
// used by gen-blackwater.mjs in map meters, heights too: the mess and the gear store of the gang that
// ties the ships up, on the quay between the lock and the berth. Tarred weatherboard on a stone
// base, white trim and a rusty iron roof, unlike the lock's brick across the road. It hides the
// spawn south of it from the north, so its south wall has no window. Its loot is blackwater-loot.mjs.
import { BUILDINGS, outline } from './blackwater-middle-plan.mjs';
import { planFurniture, planHouse } from './blackwater-plan-house.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { drawn, prefab, r2 } from './mapkit/nodes.mjs';

const PLAN = BUILDINGS.find((b) => b.id === 'mooring-store');
/** The ground, the floor over it, the walls' top. */
const GROUND = 2, FLOOR = 2.16, TOP = r2(FLOOR + PLAN.h), T = 0.1, PITCH = 32;
const C = { board: '#33373a', lap: '#3d4245', stone: '#8f8b7f', white: '#d3d0c4', roof: '#7a4a3a', ridge: '#643c30', door: '#a5803c', floor: '#7f7a6e', inside: '#a89f8a', lining: '#aba28d', ceiling: '#8d8570', glass: '#c2cdc8', step: '#a5a196' };
const RECT = outline(PLAN), [X0, Z0, X1, Z1] = RECT, OUT = [X0 - T, Z0 - T, X1 + T, Z1 + T];

function outside(nodes) {
  const D = dresser({ id: 'mooring', nodes, rooms: [{ r: RECT, yb: FLOOR, yt: TOP }], colors: [C.lining] });
  for (const f of D.faces) {
    D.cover(f, FLOOR, FLOOR + 0.55, 0.07, C.stone, 'base');
    D.cover(f, FLOOR + 0.55, TOP, 0.02, C.board, 'tar'); // on the outside only: the walls are lined pale within
    D.laps(f, FLOOR + 0.55, TOP, { step: 0.3, p: 0.045, color: C.lap });
    D.trims(f, { color: C.white, w: 0.12, p: 0.06 });
    D.bars(f, { color: C.white, pane: 0.7, cross: true });
  }
  D.corners(cornersOf(RECT), FLOOR + 0.55, TOP, C.white);
  // its name, over the door on the lock's road and long on the wall toward the bridge
  D.sign(D.face('-x', FLOOR + 1, X0), 'MOORINGS', 408.5, FLOOR + 2.5, 0.16, { board: C.white, color: C.board, p: 0.07 });
  D.sign(D.face('-z', FLOOR + 1, Z0), 'MOORINGS', (X0 + X1) / 2, FLOOR + 1.5, 0.28, { board: C.white, color: C.board, p: 0.07 });
  const eave = r2(TOP + 0.2), { nodes: slopes, ridge } = buildingKit({ C: {} }).roof('mooring-roof', OUT[0], OUT[2], OUT[1], OUT[3], eave, PITCH, { roof: C.roof, gable: C.board }), z = (Z0 + Z1) / 2;
  return [...D.out, ...slopes, { id: 'mooring-ridge', ...drawn(OUT[0] - 0.32, z - 0.14, OUT[2] + 0.32, z + 0.14, ridge - 0.02, ridge + 0.13, C.ridge) }];
}

const KIT = { table: 'table-and-chairs', bench: 'ship-bench', 'hawser drum': 'cable-drum', 'lashing rack': 'lashing-rack', 'hoist rack': 'hoist-rack', 'splicing bench': 'ship-workbench', 'rope coils': 'rope-coil-pallet' };
const ON_WALL = { oilskins: 'coat-rack', board: 'notice-board' };

/** The gang's winch and a spare hawser drum behind the store, one each side of the spawn there: the
 * store hides it from the north, these from along the quay, both low enough to fire over. */
const yard = () => [
  prefab('mooring-winch', 456.6, 416.6, { id: 'mooring-winch', yaw: 90 }, GROUND),
  prefab('cable-drum', 469.6, 416.4, { id: 'mooring-drum', yaw: 90 }, GROUND),
];

export const MOORING_RECTS = [OUT];
export function mooringStore() {
  const { nodes } = planHouse({ plan: PLAN, id: 'mooring', ground: GROUND, floor: FLOOR, colors: C });
  return [...nodes, ...planFurniture({ plan: PLAN, id: 'mooring', floor: FLOOR, kit: KIT, walls: ON_WALL }), ...outside(nodes), ...yard()];
}
