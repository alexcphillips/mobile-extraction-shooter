// The cable landing station's furniture (HB-2), laid from the plan's own list
// (blackwater-cable-plan.mjs), so moving a piece means moving it on the plan. Used by gen-blackwater.mjs.
// The gate release at the watch desk's end is the only way to open the jetty's gate. What anything
// rolls comes with the map's loot pass.
import { FLOORS, LOW, TOP } from './blackwater-cable-plan.mjs';
import { onWall, piece, row, settle } from './blackwater-dorms-interior.mjs';
import { prefab, r2 } from './mapkit/nodes.mjs';

/** The jetty gate's door, opened from the control room (blackwater-cable-grounds.mjs hangs it). */
export const GATE_ID = 'cable-jetty-gate';
/** Plan names to [prefab, yaw]. */
const ONE = { console: ['cable-console', 90], chair: ['office-chair'], desk: ['ship-office-desk'], switchgear: ['switchgear-cabinet'], 'cable frame': ['cable-frame'], 'splicing bench': ['splicing-bench', 180], 'cable coil': ['cable-coil'] };
/** Plan names that are a row of one prefab: [prefab, its length]. */
const ROW = { racks: ['server-rack', 0.7], batteries: ['cable-battery-stand', 2] };

function lay({ name, rect }, room) {
  const [x0, z0, x1, z1] = rect;
  if (name === 'status board') return [{ ...onWall('cable-route-board', rect, room), wall: true }];
  if (name === 'gate release') return [{ id: 'door-release-post', x: (x0 + x1) / 2, z: (z0 + z1) / 2, yaw: 90, wall: true, switch: { name: 'Jetty gate', useTime: 2, rows: [{ opens: GATE_ID, openNoise: 'gate-release' }] } }];
  if (ROW[name]) return row(ROW[name][0], rect, room, Math.max(1, Math.floor(Math.max(x1 - x0, z1 - z0) / ROW[name][1] + 0.05)));
  if (!ONE[name]) throw new Error(`blackwater-cable-interior: no piece for plan item "${name}"`);
  const [id, yaw] = ONE[name];
  return [piece(id, rect, room, yaw == null ? {} : { yaw })];
}

export const cableInterior = () => Object.entries(FLOORS).flatMap(([key, f]) => f.rooms.flatMap((r) => {
  const laid = r.things.flatMap((t) => lay(t, r.rect));
  settle(laid, r.rect);
  const tag = r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `cable-${tag}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }), ...(p.switch && { switch: p.switch }) }, key === 'upper' ? TOP : LOW));
}));
