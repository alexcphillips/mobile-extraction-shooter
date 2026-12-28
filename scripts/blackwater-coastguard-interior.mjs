// The coast guard station's furniture (HB-2), laid from the plan's own list
// (blackwater-coastguard-plan.mjs), so moving a piece means moving it on the plan. Used by
// gen-blackwater.mjs; y 0 the buildings' floor. What anything rolls comes with the loot pass.
import { FLOOR, FLOORS } from './blackwater-coastguard-plan.mjs';
import { desk } from './blackwater-customs-interior.mjs';
import { onWall, piece, row, settle } from './blackwater-dorms-interior.mjs';
import { prefab, r2 } from './mapkit/nodes.mjs';

/** Plan names that are one prefab. */
const ONE = {
  'front desk': 'dorm-front-desk', lectern: 'lectern', 'gun bench': 'fab-table', 'plot table': 'ops-table', bench: 'mall-bench', table: 'chart-table',
  bunk: 'bunk-bed', shower: 'dorm-shower', stall: 'dorm-toilet-stall', basins: 'dorm-sinks', bed: 'exam-bed', 'rifle rack': 'rifle-rack',
  'work stand': 'maintenance-stand', 'engine on its stand': 'engine-stand', 'rotor blades': 'rotor-blade-rack', forklift: 'forklift', workbench: 'workbench', lathe: 'lathe', 'winch bench': 'workbench', litters: 'rescue-litters',
};
/** Plan names that are a row of one prefab along the rectangle: [prefab, its length]. */
const ROW = {
  racks: ['server-rack', 0.72], ups: ['ups-cabinet', 1.25], lockers: ['locker-bank', 1.85], 'flight suits': ['ppe-shelf', 1.45], ammo: ['ammo-crate', 1.05], 'radio racks': ['radio-rack', 1.1], cabinets: ['metal-cabinet', 1.4],
 'medical shelf': ['metal-shelving', 1.2], 'parts racks': ['metal-shelving', 1.3], 'tool chests': ['tool-chest', 0.8],
};
const WALL = { 'map board': 'case-board', 'status board': 'crew-roster-board' };

function lay({ name, rect }, r) {
  const [x0, z0, x1, z1] = rect, room = r.rect, mid = [(x0 + x1) / 2, (z0 + z1) / 2];
  const share = (n, k) => (x1 - x0 > z1 - z0 ? [x0 + ((x1 - x0) * k) / n, z0, x0 + ((x1 - x0) * (k + 1)) / n, z1] : [x0, z0 + ((z1 - z0) * k) / n, x1, z0 + ((z1 - z0) * (k + 1)) / n]);
  if (r.name === 'Bunk room' && name === 'lockers') return row('dorm-locker', rect, room, 5);
  if (name === 'serving counter') return [0, 1, 2].map((k) => piece('dorm-serving-counter', share(3, k), room, { yaw: 0 })); // its shelf to the tables
  if (name === 'vending') return [0, 1].map((k) => piece('vending-machine', share(2, k), room, { yaw: 180 })); // side by side on the back wall
  if (r.name === 'Mess' && name === 'table') return [piece('dorm-mess-table', rect, room)];
  if (WALL[name]) return [{ ...onWall(WALL[name], rect, room), wall: true }];
  if (ONE[name]) return [piece(ONE[name], rect, room, name === 'front desk' ? { yaw: 90 } : {})];
  if (ROW[name]) return row(ROW[name][0], rect, room, Math.max(1, Math.floor(Math.max(x1 - x0, z1 - z0) / ROW[name][1] + 0.05)));
  switch (name) {
    case 'chairs': // to the board and the lectern
      return [0, 1, 2].map((k) => piece('folding-chair', share(3, k), room, { yaw: 270 }));
    case 'weapon crates': // its model is turned a quarter inside the prefab; the catches to the room
      return [{ id: 'weapon-crate', x: mid[0] - 0.17, z: mid[1], yaw: 180 }];
    case 'watch desk': // to the long window
      return desk('monitor-desk', rect, room, 90);
    case 'radio desk':
      return desk('field-radio-desk', rect, room);
    case 'desk': // the commander's: back to the cabinets, facing the door
      return desk('desk', rect, room, 90);
    case 'kitchen range': {
      const ids = ['dorm-counter', 'dorm-range', 'dorm-counter', 'dorm-counter-sink', 'dorm-counter'], w = [1.2, 0.8, 1.2, 1.2, 1.2];
      return ids.map((id, k) => { const a = x0 + w.slice(0, k).reduce((s, q) => s + q + 0.02, 0); return piece(id, [a, z0, a + w[k], z1], room, { yaw: 180 }); });
    }
    case 'rescue shelves':
      return z0 < 90 ? row('liferaft-rack', rect, room, 1) : row('ppe-shelf', rect, room, 2);
    case 'helicopter, blades off': // nose to the mouth
      return [piece('rescue-helicopter-stripped', rect, room, { yaw: 0 })];
    default:
      throw new Error(`blackwater-coastguard-interior: no piece for plan item "${name}" at ${mid}`);
  }
}

export function coastguardInterior() {
  return Object.entries(FLOORS).flatMap(([key, f]) => f.rooms.flatMap((r) => {
    const laid = r.things.flatMap((t) => lay(t, r));
    settle(laid, r.rect);
    const tag = r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `cg-${key}-${tag}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }) }, key === 'upper' ? FLOOR : 0));
  }));
}
