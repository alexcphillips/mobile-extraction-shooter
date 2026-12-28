// The rail depot's furniture (HB-2), laid from the plan's own list (blackwater-rail-plan.mjs), so
// moving a piece means moving it on the plan. Used by gen-blackwater.mjs; y 0 the buildings' floor.
// The engines and the spare wheels stand on their rails. What anything rolls comes with the loot pass.
import { FLOOR, FLOORS, ROADS, SIGNAL, SIGNAL_FLOOR } from './blackwater-rail-plan.mjs';
import { desk } from './blackwater-customs-interior.mjs';
import { onWall, piece, row, settle } from './blackwater-dorms-interior.mjs';
import { GATE_ID, OPEN_FOR } from './blackwater-railend-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { GROUND, RAIL_TOP } from './blackwater-rail.mjs';

/** Plan names that are one prefab. */
const ONE = {
  lathe: 'lathe', mill: 'milling-machine', press: 'hydraulic-press', 'hoist rack': 'hoist-rack', 'fab table': 'fab-table', workbench: 'workbench', chest: 'tool-chest',
  table: 'table-and-chairs', vending: 'vending-machine', bench: 'mall-bench', counter: 'issue-counter', crate: 'freight-crate', 'stock rack': 'steel-stock-rack', filing: 'filing-cabinet', 'chart table': 'chart-table', 'plan chest': 'plan-chest', cooler: 'water-cooler', fridge: 'fridge-v2',
};
/** Plan names that are a row of one prefab along the rectangle: [prefab, its length]. */
const ROW = { shelves: ['metal-shelving', 1.24], drums: ['drum-rack', 1.42], oil: ['lube-tank-bank', 2.7], 'relay racks': ['server-rack', 0.7] };

function lay({ name, rect }, r) {
  const [x0, z0, x1, z1] = rect;
  const room = r.rect;
  if (name === '(stair)') return []; // the bones'
  if (name === 'safe') return []; // built with the loot pass: a safe never stands without its loot (loot-rules.test.mjs)
  if (name === 'table' && r.name === "Foreman's office") return [piece('plan-chest', rect, room)];
  if (ONE[name]) return [piece(ONE[name], rect, room)];
  if (ROW[name]) return row(ROW[name][0], rect, room, Math.max(1, Math.floor(Math.max(x1 - x0, z1 - z0) / ROW[name][1] + 0.05)));
  const mid = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  switch (name) {
    case 'main-line engine': // nose to the doors
      return [{ id: 'diesel-loco', ...mid, z: ROADS[1], yaw: 180, y: -GROUND }];
    case 'shunter':
      return [{ id: 'switcher-loco', ...mid, z: ROADS[0], yaw: 180, y: -GROUND }];
    case 'wheels':
      return [{ id: 'wheel-set', ...mid, yaw: 0, y: RAIL_TOP }];
    case 'parts bins': // back to back, out from the wall
      return [-1, 1].map((s) => ({ id: 'bin-shelving', x: mid.x + s * 0.3, z: mid.z, yaw: s * 90 }));
    case 'release': // the stores' yard door, let go from behind the counter: a short clack at the door, never an alarm (the user's call)
      return [{ id: 'door-release-post', ...mid, yaw: 180, switch: { name: 'Yard door', useTime: 2, rows: [{ opens: 'rail-stores-yard-door', openNoise: 'gate-release' }] } }];
    case 'kitchen': // a sink and a counter, side by side
      return ['dorm-counter-sink', 'dorm-counter'].map((id, i) => piece(id, [x0, z0 + ((z1 - z0) * i) / 2, x1, z0 + ((z1 - z0) * (i + 1)) / 2], room));
    case 'key board':
      return [{ ...onWall('dorm-key-board', rect, room), wall: true }];
    case 'desk':
      if (r.name === "Foreman's office") return desk('metal-desk', rect, room, 180); // to the window over the hall
      return desk(r.name === 'Drawing office' ? 'desk' : 'metal-desk', rect, room);
    default:
      throw new Error(`blackwater-rail-interior: no piece for plan item "${name}"`);
  }
}

export function railInterior() {
  return FLOORS.flatMap((f, k) => f.rooms.flatMap((r, i) => {
    const laid = r.things.flatMap((t) => lay(t, r));
    if (r.name !== 'Engine hall') settle(laid, r.rect); // the hall's stand on their rails and lines
    const tag = (r.name || r.why || r.kind).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `rail-${k + 1}-${tag}-${i + 1}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }), ...(p.switch && { switch: p.switch }) }, p.y ?? k * FLOOR));
  }));
}

export function signalInterior() {
  return SIGNAL.flatMap((f, k) => {
    const laid = f.things.flatMap((t) => (t.name === 'lever frame' ? [piece('signal-lever-frame', t.rect, f.rect)] : lay(t, f)));
    settle(laid, f.rect);
    return laid.flatMap((p, j) => {
      const id = `signal-${k + 1}-in-${j + 1}`, y = k * SIGNAL_FLOOR;
      if (p.id !== 'signal-lever-frame') return [prefab(p.id, r2(p.x), r2(p.z), { id, ...(p.yaw && { yaw: p.yaw }) }, y)];
      // the lever that opens the west portal's gate for a short while: a noise at the gate, no alarm (the user's
      // call), and what it does on the frame's front, where whoever works it stands
      const front = r2(p.z) - 0.3;
      return [
        prefab(p.id, r2(p.x), r2(p.z), { id, yaw: p.yaw, switch: { name: 'Inland gate', useTime: 3, rows: [{ opens: GATE_ID, openNoise: 'gate-release', openFor: OPEN_FOR }] } }, y),
        { id: `${id}-board`, ...drawn(r2(p.x) - 1.75, front - 0.02, r2(p.x) + 1.75, front, y + 0.12, y + 0.42, '#d8d3c2') },
        ...paint('WEST PORTAL GATE', { at: [r2(p.x), y + 0.18, front - 0.02], out: [0, -1], cell: 0.034, color: '#26282a', off: 0, depth: 0.008, fine: true }).map((n, i) => ({ id: `${id}-word-${i + 1}`, ...n })),
      ];
    });
  });
}
