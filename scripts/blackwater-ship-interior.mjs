// The ship's furniture and what stands on her decks (HB-2), laid from the plan's own list
// (blackwater-ship-plan.mjs), so moving a piece means moving it on the plan. Used by gen-blackwater.mjs;
// y 0 the quay's ground. What anything rolls, and the strongroom's safe, come with the loot pass.
import { desk } from './blackwater-customs-interior.mjs';
import { onWall, piece, row, settle } from './blackwater-dorms-interior.mjs';
import { DECK, FLOORS, LEVELS, OFFICE_PLAN, STACKS } from './blackwater-ship-plan.mjs';
import { prefab, r2 } from './mapkit/nodes.mjs';

/** Plan names that are one prefab: [id, yaw (left to the walls when missing)]. */
const ONE = {
  truck: ['container-truck', 180], trailer: ['freight-trailer', 180], van: ['cargo-van', 180], 'lashing gear': ['lashing-rack'], bench: ['ship-bench'], 'main engine': ['ship-main-engine'], generator: ['ship-generator'], workbench: ['ship-workbench'],
  'control desk': ['ship-control-desk', 0], table: ['ship-mess-table'], 'plan chest': ['ship-plan-chest'], stall: ['ship-stall'], shower: ['ship-shower'], basins: ['ship-basins'], 'helm and consoles': ['ship-bridge-console', 0], 'chart table': ['ship-chart-table', 0],
  bed: ['captain-bed', 180], 'low table': ['captain-low-table'], wardrobe: ['captain-wardrobe'], 'dining table': ['captain-dining-table'], 'radio desks': ['ship-radio-desk'], winch: ['ship-winch', 0], funnel: ['ship-funnel', 0], 'life rafts': ['liferaft-rack'], 'stowage table': ['ship-chart-table', 90], 'seats, facing the counter': ['berth-seats', 270], 'water cooler': ['water-cooler'], copier: ['photocopier'], counter: ['berth-counter', 90], seats: ['berth-seats'],
};
/** Plan names that are a row of one prefab: [id, how many]. */
const ROW = { 'immersion suits': ['ship-suit-rack', 2], switchboards: ['ship-switchboard', 3], spares: ['ship-spares-rack', 2], 'bonded shelves': ['bonded-locker', 2], 'serving counter': ['ship-serving-counter', 3], settee: ['ship-settee', 2], lockers: ['locker-bank', 2], 'radio racks': ['ship-radio-rack', 2], vending: ['vending-machine', 2] };
/** The cars' paints, in turn: what a dealer orders, mostly white and gray. */
const PAINTS = ['#d5d6d0', '#6f7f8a', '#4a4f54', '#b9bdb8', '#7d3a34', '#d5d6d0', '#3f5468'];

function lay({ name, rect }, r, k) {
  const [x0, z0, x1, z1] = rect, room = r.rect, share = (n, q) => [x0 + ((x1 - x0) * q) / n, z0, x0 + ((x1 - x0) * (q + 1)) / n, z1];
  if (name === 'lashing gear') return row('lashing-rack', rect, room, 2);
  if (name === 'table' && r.name === 'Strongroom') return [piece('bonded-table', rect, room)];
  if (name === 'settee' && r.name !== 'Mess and galley') return row('ship-settee', [x0, z0, x0 + 1.9, z1], room, 1).concat(row('ship-settee', [x0 + 1.9, z0, x0 + 3.8, z1], room, 1));
  if (ONE[name]) return [piece(ONE[name][0], rect, room, ONE[name][1] == null ? {} : { yaw: ONE[name][1] })];
  if (ROW[name]) return row(ROW[name][0], rect, room, ROW[name][1]);
  switch (name) {
    case 'car': // noses to the ramp, two bodies in turn
      return [{ ...piece(k % 3 === 1 ? 'export-suv' : 'export-city-van', rect, room, { yaw: 180 }), colors: { paint: PAINTS[k % PAINTS.length] } }];
    case 'release': // a short clack at the door, never an alarm (the user's call)
      return [{ id: 'door-release-post', x: (x0 + x1) / 2, z: (z0 + z1) / 2, yaw: 270, wall: true, switch: { name: 'Engine room door', useTime: 2, rows: [{ opens: 'ship-engine-door', openNoise: 'gate-release' }] } }];
    case 'safe':
      return [];
    case 'notice board':
      return [{ ...onWall('notice-board', rect, room), x: room[2] - 0.13, z: (z0 + z1) / 2, yaw: 270, wall: true }];
    case 'bunk': // open to the gap it shares with the next
      return [piece('ship-bunk', rect, room, { yaw: x1 - x0 > 1.5 ? (z0 < 384 ? 270 : 90) : x0 < 589 ? 0 : 180 })];
    case 'galley range':
      return ['ship-galley-counter', 'ship-galley-range', 'ship-galley-range', 'ship-galley-counter'].map((id, q) => piece(id, [x0, z0 + (q * (z1 - z0)) / 4, x1, z0 + ((q + 1) * (z1 - z0)) / 4], room));
    case 'pilot chairs': // to the consoles
      return [0, 2].map((q) => piece('ship-pilot-chair', share(3, q), room, { yaw: 180 }));
    case 'desk': // the captain's faces the door; the others stand to their wall or window
      return desk(r.name === "Captain's cabin" ? 'captain-desk' : 'ship-office-desk', rect, room, 90);
    case 'berth board': // it has no solid part to measure: hung on the south wall
      return [{ id: 'berth-board', x: (x0 + x1) / 2, z: room[3] - 0.105, yaw: 180, wall: true }];
    default:
      throw new Error(`blackwater-ship-interior: no piece for plan item "${name}" at ${rect}`);
  }
}
const nodeOf = (p, id, y) => prefab(p.id, r2(p.x), r2(p.z), { id, ...(p.yaw && { yaw: p.yaw }), ...(p.colors && { colors: p.colors }), ...(p.switch && { switch: p.switch }) }, y);
const furnish = (key, floor, y) => floor.rooms.flatMap((r) => {
  const laid = r.things.flatMap((t, k) => lay(t, r, k));
  settle(laid, r.rect);
  return laid.map((p, j) => nodeOf(p, `ship-${key}-${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-in-${j + 1}`, y));
});

/** Shipping lines' paints: [side, shade]. */
export const LINES = [['#7a4a3a', '#5e3a2e'], ['#3f5f73', '#314a5a'], ['#5f6f55', '#4a5743'], ['#8a7a4e', '#6c603e'], ['#6d7276', '#54595c']];
/** A container, or a stack of them, long along z, or along x when `flat`. */
export function containers(id, [x0, z0, x1, z1], y, high, line, flat) {
  return Array.from({ length: high }, (_, k) => {
    const [main, shade] = LINES[(line + k * 2) % LINES.length], up = k > 0;
    return prefab(up ? 'shipping-container-stacked' : 'shipping-container-sealed', r2((x0 + x1) / 2), r2((z0 + z1) / 2), { id: `${id}${up ? '-up' : ''}`, ...(flat && { yaw: 90 }), colors: up ? { paint: main, 'paint-dark': shade } : { 'shipping-container-red-dark': main, 'shipping-container-red-shade': shade } }, r2(y + k * 2.8));
  });
}

function deck() {
  const heights = STACKS.flat().filter(Boolean), TOP = LEVELS[1], hull = [578, 300, 596, 396];
  let c = 0;
  return DECK.flatMap((t, k) => {
    const id = `ship-deck-${k + 1}`, [x0, z0, x1] = t.rect;
    if (t.name === 'companion') return []; // in the bones
    if (t.name === '2 high' || t.name === 'container') { const n = c++; return containers(id, t.rect, TOP, heights[n], n * 2 + Math.floor(n / 3)); }
    if (t.name === 'vent') return [nodeOf(piece(x1 - x0 > 2 ? 'ship-vent-house' : 'ship-vent-house-small', t.rect, hull, { yaw: 0 }), id, TOP)];
    return [nodeOf(piece(ONE[t.name][0], t.rect, hull, { yaw: t.rect[1] < 370 && t.name === 'life rafts' ? 180 : 0 }), id, TOP)];
  });
}

export const shipInterior = () => [...furnish('vehicle', FLOORS.vehicle, LEVELS[0]), ...furnish('top', FLOORS.top, LEVELS[1]), ...furnish('command', FLOORS.command, LEVELS[2]), ...deck()];
/** The berth office's furniture; `y` its floor. */
export const berthOfficeInterior = (y) => furnish('berth', OFFICE_PLAN, y);
