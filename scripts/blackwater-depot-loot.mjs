// The container depot's loot pass (HB-2, last, over the bones and the furniture): what each room's
// containers and loose spots roll, by the room's job on the plan (blackwater-depot-plan.mjs, its `loot`
// lines), through the map kit (mapkit/loot-pass.mjs). Used by gen-blackwater.mjs.
// - Goods in transit, no weapons (docs/features/maps/blackwater.md → Places). The draw is the cage of
//   high-value stock: unlocked, so good rather than top loot (the user's call).
// - The two trailers open to the hall are searched from inside: small goods in the west one, at
//   the racks; bulk stock in the east one, at the sort line.
// - The container yard's open containers hold a ship's cargo, a crate in each.
// - Crates stand in the load's own line, against a trailer's or container's side.
import { DOCKS, FLOOR, HALL, STACKS } from './blackwater-depot-plan.mjs';
import { blend, lootPass } from './mapkit/loot-pass.mjs';
import { prefab, r2 } from './mapkit/nodes.mjs';
import { FLOOR_TOP } from './mapkit/rooms.mjs';

/** A desk's top, over its floor. */
const DESK = 0.76;
/** On a shelf a player can see onto, not the top one. */
const SHELF = { under: 1.3 };
const PAVE = 0.12;

/** Containers the furniture doesn't bring: [name, prefab, floor, x, z, yaw]. */
const PIECES = [
  ['waiting-bag', 'duffle-bag', 0, 158.5, 207.15, 0], // by the drivers' benches
  ['waiting-backpack', 'loot-backpack', 0, 155.5, 212.0, 90],
  ['returns-toolbox', 'toolbox', 0, 158.75, 262.5, 90], // at the end of the packing benches
  ['cage-crate', 'freight-crate', 0, 175.3, 261.4, 90], // crated stock on the cage's outside wall
];

/** Rooms with computers on some of their desks: [room, which of its desks]. */
const COMPUTERS = [['1-dispatch', [0, 1]], ['2-transport-office', [0, 2]], ['2-sort-control', [0]]];

/** The crates in a trailer open to the hall: three along its side, from the nose back. */
const trailers = () => DOCKS.filter(([, , what]) => what === 'load').map(([x, z]) => {
  const out = x === HALL[0] ? -1 : 1;
  return [out < 0 ? 'west' : 'east', [12.6, 10.6, 8.6].map((d) => [r2(x + out * d), r2(z + 0.66)])];
});

/** Finds a room's pieces of one prefab, in the order the furniture was laid. */
const finder = (nodes) => (room, id, which) => {
  const at = new RegExp(`^depot-${room}-\\d+-in-\\d+$`);
  const all = nodes.filter((n) => n.prefab === id && at.test(n.id)).map((n) => n.id);
  if (!all.length) throw new Error(`depot loot: no ${id} in ${room}`);
  return which ? which.map((k) => all[k]) : all;
};

/** Adds the warehouse's loot to its built nodes (y 0 the hall's floor). */
export function depotLoot(nodes, lib, prefabs) {
  const ids = finder(nodes);
  nodes.push(
    ...PIECES.map(([name, id, floor, x, z, yaw]) => prefab(id, x, z, { id: `depot-loot-${name}`, ...(yaw && { yaw }) }, floor ? FLOOR : FLOOR_TOP)),
    ...COMPUTERS.flatMap(([room, which]) => ids(room, 'metal-desk', which).map((key, k) => {
      const d = nodes.find((n) => n.id === key);
      return prefab('office-computer', d.pos[0], d.pos[2], { id: `depot-loot-${room}-pc-${k + 1}`, ...(d.yaw && { yaw: d.yaw }) }, d.pos[1] + DESK);
    })),
    ...trailers().flatMap(([side, at]) => at.map(([x, z], k) => prefab('freight-crate', x, z, { id: `depot-loot-trailer-${side}-${k + 1}`, yaw: 180 }, 0))),
  );

  const L = lootPass(nodes, lib, prefabs);
  const { fill, spotLoot, spots } = L;

  // ---- the offices, ground floor
  fill(['depot-loot-waiting-bag', 'depot-loot-waiting-backpack'], blend('personal-bag'));
  spots(ids('1-dispatch', 'chart-table'), blend('harbor-office'), { chance: 0.6 });
  fill(ids('1-charging-bay', 'tool-chest'), blend('tool-chest'));
  spotLoot(ids('1-charging-bay', 'workbench'), blend('electrician'));

  // ---- the halls: parcels on the chutes, stock on the racks' floor pallets, a row of bays at a time
  spots(ids('1-sorting-hall', 'conveyor-belt', [0, 2, 4, 6, 8, 10, 11, 13]), blend('freight-floor'), { chance: 0.5 });
  const racks = [['1-n', [1, 5]], ['1-s', [3, 6]], ['2-n', [2, 4]], ['2-s', [3, 7]], ['3-n', [2, 6]], ['3-s', [1, 5]]].flatMap(([row, bays]) => bays.map((b) => `depot-rack-${row}-${b}`));
  for (const id of racks) L.spot(id, `${id}-loot`, blend('freight-floor'), { at: [0.68, 0], under: 1.9, chance: 0.4 });

  // ---- returns: what came back, on the benches and the shelves
  spots(ids('1-returns', 'packing-bench'), blend('tech-shop'), { under: 1.2, chance: 0.5 });
  spots(ids('1-returns', 'metal-shelving', [0, 2, 4, 6]), blend('warehouse-goods'), { ...SHELF, chance: 0.4 });
  fill('depot-loot-returns-toolbox', blend('toolbox'));

  // ---- the high-value cage: a crate, stock on every shelf row
  fill('depot-loot-cage-crate', blend('high-value-cage'));
  spots(ids('1-high-value-cage', 'metal-shelving', [0, 3, 6, 9, 11, 14, 15, 18]), blend('high-value-cage'), { ...SHELF, chance: 0.3 });

  // ---- the offices, upper floor
  fill(ids('2-transport-office', 'filing-cabinet'), blend('records-cabinet'));
  spots(ids('2-transport-office', 'chart-table'), blend('harbor-office'), { chance: 0.5 });
  spotLoot(ids('2-sort-control', 'monitor-desk'), blend('tech-desk'));
  const server = ids('2-sort-control', 'server-rack', [3]); // the one that stands apart, still running
  L.swap(server, 'loot-server');
  fill(server, blend('office-pc'));

  // ---- the trailers open to the hall
  fill([1, 2, 3].map((k) => `depot-loot-trailer-west-${k}`), blend('tech-shop'));
  fill([1, 2, 3].map((k) => `depot-loot-trailer-east-${k}`), blend('warehouse-goods'));

  L.done('depot');
  return nodes;
}

/** The gate office's (y 0 the ground). */
export function depotGateLoot(nodes, lib, prefabs) {
  const L = lootPass(nodes, lib, prefabs);
  const at = (id) => nodes.filter((n) => n.prefab === id).map((n) => n.id);
  L.spotLoot([...at('clearance-counter'), ...at('monitor-desk')], blend('harbor-office'));
  L.done('depot gate');
  return nodes;
}

/** The container yard's: a crate of cargo inside each open container (y 0 the ground). */
export function depotYardLoot(nodes, lib, prefabs) {
  const crates = STACKS.filter((s) => s.open).map(({ rect: [x0, z0, x1, z1] }, k) =>
    prefab('freight-crate', r2((x0 + x1) / 2), r2((z0 + z1) / 2 + 0.72), { id: `depot-loot-container-${k + 1}`, yaw: 180 }, PAVE + 0.2));
  nodes.push(...crates);
  const L = lootPass(nodes, lib, prefabs);
  L.fill(crates.map((n) => n.id), blend('ship-cargo'));
  // the best of the shipment, in one of the open containers a raid: a reason to look in each (the user's call)
  for (const n of crates) L.spot(n.id, `${n.id}-find`, blend('high-value-cage'), { oneOf: 'depot-yard-find' });
  L.done('depot yard');
  return nodes;
}
