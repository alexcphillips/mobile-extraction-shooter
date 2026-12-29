// Blackwater Customs' loot pass (HB-2, last, over the bones and the furniture): what each room's
// containers and loose spots roll, by the room's job on the plan (blackwater-customs-plan.mjs, its
// `loot` lines), through the map kit (mapkit/loot-pass.mjs). Used by gen-blackwater.mjs.
// - Enforcement loot, no weapons (docs/features/maps/blackwater.md → Places): confiscated goods,
//   contraband, cash, drug samples, intel.
// - The two key rooms differ: antiquities holds museum pieces and paintings, the strongroom the
//   director's safe, jewelry and high-value goods. Their keys have no spot of
//   their own: they turn up only from `keys` (the lobby's reception desk, as on every map); the
//   locks are on the doors in blackwater-customs.mjs.
// - The Long Room holds nothing for now (the user's call), its goods case on the plan included.
import { FLOOR } from './blackwater-customs-plan.mjs';
import { blend, lootPass, mix } from './mapkit/loot-pass.mjs';
import { prefab } from './mapkit/nodes.mjs';
import { FLOOR_TOP } from './mapkit/rooms.mjs';

/** A desk's top, over its floor. */
const DESK = 0.76;
/** On a shelf a player can see onto, not the top one. */
const SHELF = { under: 1.3 };

/** Containers the furniture doesn't bring: [name, prefab, floor, x, z, yaw, up]. Fronts face +z at yaw 0. */
const PIECES = [
  ['waiting-suitcase', 'suitcase', 0, 267.5, 388.5, 0, 0], // left at the end of the bench
  ['restroom-cabinet', 'medicine-cabinet', 0, 337.89, 403, -90, 0], // over the basin
  ['director-safe', 'desk-safe', 1, 292.05, 410.06, 0, 0.82], // on the desk, its door to the chair's side
  ['inspection-bag', 'duffle-bag', 0, 292.5, 407.2, 15, 0.9], // open on the exam tables
  ['inspection-briefcase', 'briefcase', 0, 295.2, 407.2, -10, 0.9],
  ['inspection-suitcase', 'suitcase', 0, 295.7, 402.7, -90, 0],
  ['seizure-bag', 'duffle-bag', 0, 326.55, 406.98, 90, 0], // between the shelves
  ['seizure-suitcase', 'suitcase', 0, 325.4, 409.5, 80, 0], // by the haul table
  ['director-laptop', 'laptop-bag', 1, 293.75, 408.2, -90, 0],
  ['cash-bag', 'duffle-bag', 1, 266.7, 407.95, 90, 0], // between the counting tables
  ['conference-laptop', 'laptop-bag', 1, 323.6, 403.6, -90, 0],
];

/** Rooms with computers on some of their desks: [room, which of its desks]. */
const COMPUTERS = [
  ['1-declarations', [0]],
  ['1-case-officer', [0]],
  ['1-seizure-clerk', [0]],
  ['2-scan-review', [0]],
  ['2-intelligence', [0]],
  ['2-analysts', [0]],
];

/** Adds Customs' loot to its built nodes (map coordinates, the ground at y 0). */
export function customsLoot(nodes, lib, prefabs) {
  /** A room's pieces of one prefab, in the order the furniture was laid. */
  const of = (room, id) => {
    const at = new RegExp(`^customs-${room}-\\d+-in-\\d+$`);
    const hit = nodes.filter((n) => n.prefab === id && at.test(n.id));
    if (!hit.length) throw new Error(`customs loot: no ${id} in ${room}`);
    return hit;
  };
  const ids = (room, id, which) => {
    const all = of(room, id).map((n) => n.id);
    return which ? which.map((k) => all[k]) : all;
  };
  nodes.push(
    ...PIECES.map(([name, id, floor, x, z, yaw, up]) =>
      prefab(id, x, z, { id: `customs-loot-${name}`, ...(yaw && { yaw }) }, (floor ? FLOOR : FLOOR_TOP) + up)),
    ...COMPUTERS.flatMap(([room, which]) => which.map((k) => {
      const d = of(room, 'metal-desk')[k];
      return prefab('office-computer', d.pos[0], d.pos[2], { id: `customs-loot-${room}-pc-${k + 1}`, ...(d.yaw && { yaw: d.yaw }) }, d.pos[1] + DESK);
    })),
  );

  const L = lootPass(nodes, lib, prefabs);
  const { fill, spots } = L;

  // ---- the customs house, ground floor
  spots(ids('1-duty-office', 'metal-desk'), blend('office-desk'), { chance: 0.5 });
  fill('customs-loot-waiting-suitcase', blend('personal-bag'));
  fill(ids('1-room', 'loot-server'), blend('server'));
  fill('customs-loot-inspection-bag', blend('smuggler-bag'));
  fill(['customs-loot-inspection-briefcase', 'customs-loot-inspection-suitcase'], blend('personal-bag')); // nothing found in these yet
  spots(ids('1-inspection', 'evidence-shelf', [0, 2]), blend('smuggler-bag'), { ...SHELF, chance: 0.4 });

  // ---- the customs house, upper floor
  spots(ids('2-archive', 'file-shelf', [0, 2]), 'documents', { ...SHELF, chance: 0.35 });
  fill(ids('2-archive', 'loot-server'), blend('server'));
  spots(ids('2-drug-lab', 'lab-bench', [0, 3, 4]), blend('lab-kit'), { chance: 0.5 });
  spots(ids('2-drug-lab', 'metal-shelving', [0]), blend('lab-kit'), { ...SHELF, chance: 0.4 });
  spots(ids('2-cold-store', 'cold-shelf'), blend('pharmacy'), { ...SHELF, chance: 0.9 });
  spots(ids('2-maintenance-store', 'metal-shelving'), blend('toolbox'), { ...SHELF, chance: 0.4 });
  spots(ids('2-radio-room', 'field-radio-desk', [1]), blend('tech-desk'), { chance: 0.5 });
  spots(ids('2-case-room', 'metal-desk'), blend('secrets-desk'), { chance: 0.4 });
  fill('customs-loot-director-safe', blend('desk-safe'), { kind: 'desk-safe', searched: 'desk-safe-open' });
  fill('customs-loot-director-laptop', blend('tech-desk'));
  spots(ids('2-director', 'bookcase-tall'), 'documents', { ...SHELF, chance: 0.4 });

  // the seized cash room: no key, and cash fits the secure container, so it can't pay for a run in with
  // no gear (the user's call): one bag, and now and then a strap left on the shelf
  fill('customs-loot-cash-bag', blend('seized-cash', 0.4));
  spots(ids('2-seized-cash', 'cash-shelf'), blend('seized-cash'), { under: 1.4, chance: 0.4 });

  // the strongroom, locked: the safe, the evidence server, high-value goods on the shelves.
  // Customs leans to electronics; its craftwork is the antiquities room's (the user's call).
  fill(ids('2-strongroom', 'office-safe'), blend('strongroom'));
  spots(ids('2-strongroom', 'dorm-shelving'), blend('high-value-goods'), { ...SHELF, chance: 0.3 });
  fill(ids('2-strongroom', 'loot-server'), blend('server-highend'));
  fill(ids('2-intelligence', 'loot-server'), blend('server-highend'));

  // ---- the seizure building, ground floor
  spots(ids('1-lobby', 'museum-vitrine'), blend('smuggler-bag'), { under: 1, chance: 0.6 });
  spots(ids('1-bonded-store', 'bond-shelf'), blend('bonded-store'), { ...SHELF, chance: 0.35 });
  spots(ids('1-bonded-store', 'stock-cartons'), blend('bonded-store'), { chance: 0.4 });
  fill(ids('1-bonded-store', 'freight-crate'), blend('contraband-freight'));
  spots(ids('1-evidence-store', 'evidence-shelf', [1, 3, 5, 7]), blend('smuggler-bag'), { ...SHELF, chance: 0.35 });
  spots(ids('1-evidence-store', 'cataloging-table'), blend('records-cabinet'), { chance: 0.5 });
  spots(ids('1-vehicle-search-bay', 'contraband-pallet'), blend('contraband-freight'), { chance: 0.6 });
  fill(ids('1-seizure-room', 'freight-crate'), blend('seized-goods'));
  fill(['customs-loot-seizure-bag', 'customs-loot-seizure-suitcase'], blend('confiscated-bag'));
  spots(ids('1-seizure-room', 'folding-table'), blend('seized-goods'), { chance: 0.4 });
  spots(ids('1-seizure-room', 'evidence-shelf', [0, 3, 4]), blend('confiscated-bag'), { ...SHELF, chance: 0.5 });
  spots(ids('1-seizure-room', 'contraband-pallet', [0]), blend('contraband-freight'), { chance: 0.5 });

  // the antiquities room, locked: pieces under glass, two relic crates, paintings against the racks (likelier than in Calder's open museum: the room is locked, the user's call)
  spots(ids('1-antiquities', 'museum-vitrine'), blend('museum-case'), { under: 1, chance: 0.8 });
  fill(ids('1-antiquities', 'freight-crate'), blend('museum-crate'));
  for (const id of ids('1-antiquities', 'painting-rack')) L.lean(id, `${id}-painting`, 'all-paintings', { chance: 0.5, gap: 0.16 });

  // ---- the seizure building, upper floor
  fill('customs-loot-conference-laptop', blend('office-pc'));
  fill(ids('2-file-room', 'filing-cabinet', [0]), blend('secrets-cabinet'));
  spots(ids('2-file-room', 'file-shelf', [1, 5]), blend('records-cabinet'), { ...SHELF, chance: 0.35 });
  spots(ids('2-scanner-control', 'scanner-console'), blend('tech-desk'), { chance: 0.5 });
  spots([...ids('2-intelligence', 'ops-table'), ...ids('2-intelligence', 'metal-desk', [2])], blend('secrets-desk'), { chance: 0.35 });

  spots(ids('2-analysts', 'file-shelf', [1]), blend('records-cabinet'), { ...SHELF, chance: 0.35 });

  L.done('customs');
  return nodes;
}
