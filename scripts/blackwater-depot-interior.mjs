// The container depot's furniture (HB-2), laid from the plan's own list (blackwater-depot-plan.mjs), so
// moving a piece means moving it on the plan. Used by gen-blackwater.mjs; y 0 the hall's floor.
// The racks, the sort line and its chutes come off the plan's shared spacings. Which load stands in
// which bay is written out below, bay by bay. What anything rolls comes with the loot pass.
import { FLOOR, FLOORS, GATE_ROOM, RACK_ROWS } from './blackwater-depot-plan.mjs';
import { desk } from './blackwater-customs-interior.mjs';
import { onWall, piece, row, settle } from './blackwater-dorms-interior.mjs';
import { prefab, r2 } from './mapkit/nodes.mjs';
import { FLOOR_TOP } from './mapkit/rooms.mjs';
import { GATE_FLOOR } from './blackwater-depot.mjs';

/** Plan names that are one prefab. */
const ONE = {
  vending: 'vending-machine', bench: 'mall-bench', 'break table': 'table-and-chairs', cooler: 'water-cooler', filing: 'filing-cabinet', batteries: 'battery-rack',
  forklift: 'forklift', 'tool chest': 'tool-chest', workbench: 'workbench', 'packing bench': 'packing-bench', 'map table': 'chart-table', 'scan tunnel': 'baggage-xray',
};
/** Plan names that are a row of one prefab along the rectangle: [prefab, its length]. */
const ROW = { 'sort line': ['conveyor-belt', 3], chute: ['conveyor-belt', 3], '(cages)': ['roll-cage', 0.8], 'parcel racks': ['metal-shelving', 1.24], servers: ['server-rack', 0.7], server: ['server-rack', 0.7] };

function lay({ name, rect }, r) {
  const [x0, z0, x1, z1] = rect;
  const room = r.rect;
  if (name === '(catwalk stair)') return []; // the bones'
  if (ONE[name]) return [piece(ONE[name], rect, room)];
  if (ROW[name]) return row(ROW[name][0], rect, room, Math.max(1, Math.floor(Math.max(x1 - x0, z1 - z0) / ROW[name][1] + 0.05)));
  switch (name) {
    case 'key board':
      return [{ ...onWall('dorm-key-board', rect, room), wall: true }];
    case 'desk':
      return desk('metal-desk', rect, room);
    case 'gate counter': // to the drivers, in from the west
      return [piece('clearance-counter', rect, room, { face: [room[0], (z0 + z1) / 2] })];
    case 'gate desk': // at the road window
      return desk('monitor-desk', rect, room);
    case 'control desk': // facing the window over the hall
      return desk('monitor-desk', rect, room, 180);
    case 'desks': // two, back to back
      return [[z0, (z0 + z1) / 2], [(z0 + z1) / 2, z1]].flatMap(([a, b], k) => desk('metal-desk', [x0 + 0.75, a, x1 - 0.75, b], room, k ? 0 : 180));
    case 'racks': // the cage's: two rows back to back
      if (r.name === 'Rack hall') return [];
      return [[z0, z0 + 0.5, 180], [z1 - 0.5, z1, 0]].flatMap(([a, b, yaw]) => Array.from({ length: 5 }, (_, i) => piece('metal-shelving', [x0 + ((x1 - x0) * i) / 5, a, x0 + ((x1 - x0) * (i + 1)) / 5, b], room, { yaw })));
    default:
      throw new Error(`blackwater-depot-interior: no piece for plan item "${name}"`);
  }
}

/** The rack hall's bays, west to east: north side, then south, of each double row; 3 is a bay open at the floor. */
const LOADS = [['1362712', '7321617'], ['2171632', '1627131'], ['6137261', '2731176']];
function racks() {
  return RACK_ROWS.flatMap(({ x, z, bay, bays, tunnel }, k) => LOADS[k].flatMap((loads, side) =>
    Array.from({ length: bays }, (_, i) => {
      // the tunnel is a bay open on both sides, to walk through under the loads
      const load = i === tunnel ? 3 : loads[i] === '3' ? 6 : loads[i];
      return prefab(`warehouse-rack-stocked-${load}`, r2(x + (i + 0.5) * bay), r2(z + (side ? 0.65 : -0.65)), { id: `depot-rack-${k + 1}-${side ? 's' : 'n'}-${i + 1}`, ...(side ? {} : { yaw: 180 }) });
    }),
  ));
}

export function depotInterior() {
  const out = racks();
  FLOORS.forEach((f, k) => f.rooms.forEach((r, i) => {
    const laid = r.things.flatMap((t) => lay(t, r));
    if (!r.name.endsWith(' hall')) settle(laid, r.rect); // the halls' pieces stand on their grid
    const tag = (r.name || r.why || r.kind).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    laid.forEach((p, j) => out.push(prefab(p.id, r2(p.x), r2(p.z), { id: `depot-${k + 1}-${tag}-${i + 1}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }) }, k ? FLOOR : FLOOR_TOP)));
  }));
  return out;
}

/** The gate office's, y 0 the ground. */
export function depotGateInterior() {
  const laid = GATE_ROOM.things.flatMap((t) => lay(t, GATE_ROOM));
  settle(laid, GATE_ROOM.rect);
  return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `depot-gate-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }) }, GATE_FLOOR));
}
