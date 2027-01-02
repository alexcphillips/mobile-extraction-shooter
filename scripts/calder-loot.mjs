// Calder's loot pass (CA-7): the pieces that hold its loot, and what each place's containers
// and loose spots roll, to docs/features/maps/calder.md → Loot by place. Run by gen-calder
// last, over the built nodes by id, through the map kit (mapkit/loot-pass.mjs).
import { SAFE, blend, each, lootPass, mix } from './mapkit/loot-pass.mjs';
import { group, prefab, r2 } from './mapkit/nodes.mjs';

/** The locked rooms' keys; they turn up only from `keys` (a reception desk's own spot, a lab coat). */
export const COMMAND_KEY = 'hotel-command-key';
export const VOLTEX_KEY = 'voltex-server-key';
export const DEPOSIT_KEY = 'bank-deposit-key';
/** The mechanic depot's parts store. */
export const PARTS_KEY = 'depot-parts-key';
/** The decon point's two booths, one key (the laundromat, CA-9). */
export const DECON_KEY = 'decon-booth-key';

/** A desk's top, over its floor. */
const DESK = 0.76;
/**
 * A spot inside a pawn-case: on the felt under its lid, toward the front pane, so a player
 * at the case sees it under the lid once the pane is broken.
 */
const IN_CASE = { at: [0, 0.15], under: 1 };

/**
 * Containers the builders don't place: [place, name, prefab, floor, x, z, yaw?, up?]. They
 * stand on the floor of the placed piece named by `floor`, or `up` over it. Fronts face +z at
 * yaw 0.
 */
const PIECES = [
  // Hotel: the evacuees' bags, the command post's records and rounds
  ['hotel', 'lobby-case', 'suitcase', 'hotel-lobby-reception-desk-1', 180.2, 85.4, 20],
  ['hotel', 'hall-bag-1', 'duffle-bag', 'hotel-lobby-reception-desk-1', 160.8, 107, 90],
  ['hotel', 'hall-bag-2', 'duffle-bag', 'hotel-lobby-reception-desk-1', 174.8, 108.6, -90],
  ['hotel', 'bag-room-case-1', 'suitcase', 'hotel-lobby-reception-desk-1', 207.2, 102.4, 70],
  ['hotel', 'bag-room-case-2', 'suitcase', 'hotel-lobby-reception-desk-1', 210.6, 106.6, -30],
  ['hotel', 'command-safe', 'office-safe', 'hotel-command-ops-table-1', 160.58, 86.52, 90],
  ['hotel', 'command-files', 'filing-cabinet', 'hotel-command-ops-table-1', 172.5, 88, -90],
  ['hotel', 'command-ammo', 'ammo-crate', 'hotel-command-ops-table-1', 169.2, 84.8, 0],
  ['hotel', 'bunk-locker-1', 'footlocker', 'hotel-command-ops-table-1', 195.6, 84.6, 0],
  ['hotel', 'bunk-locker-2', 'footlocker', 'hotel-command-ops-table-1', 199.6, 84.6, 0],
  ['hotel', 'waiting-case-1', 'suitcase', 'hotel-lobby-reception-desk-1', 198.4, 107.3, 70],
  ['hotel', 'waiting-case-2', 'suitcase', 'hotel-lobby-reception-desk-1', 201.6, 102.9, -15],
  ['hotel', 'upstairs-bag', 'duffle-bag', 'hotel-command-ops-table-1', 177.6, 94.6, 25],
  // the army's arms upstairs: one in the command room, one at the post over the stairs
  ['hotel', 'command-arms', 'weapon-crate', 'hotel-command-ops-table-1', 170.3, 95.35, 90],
  ['hotel', 'post-arms', 'weapon-crate', 'hotel-command-ops-table-1', 189.8, 95.35, 90],
  // Offices
  // the hunting store manager's computer (the user's note)
  ['hunting', 'pc', 'office-computer', 'hunting-office-metal-desk-1', 39.85, 305.6, 180, DESK],
  // the guards' desk, two of Voltex's sales desks, the mail room's desk
  ['office', 'pc-1', 'office-computer', 'office-security-metal-desk-1', 178.55, 219.28, 180, DESK],
  ['office', 'pc-2', 'office-computer', 'office-sales-metal-desk-1', 159.25, 198.37, 180, DESK],
  ['office', 'pc-3', 'office-computer', 'office-sales-metal-desk-5', 161.35, 199.13, 0, DESK],
  ['office', 'pc-4', 'office-computer', 'office-mail-metal-desk-1', 149.25, 208.68, 0, DESK],
  // Voltex's server room: three racks to search along its south wall
  ['office', 'server-1', 'loot-server', 'office-servers-server-row-1', 174.31, 207.52, 180],
  ['office', 'voltex-rack', 'loot-server', 'office-servers-server-row-1', 175.31, 207.52, 180],
  ['office', 'server-2', 'loot-server', 'office-servers-server-row-1', 176.31, 207.52, 180],
  // its safe on the east wall and the technicians' toolbox by the UPS (the user's notes)
  ['office', 'voltex-safe', 'office-safe', 'office-servers-server-row-1', 179.5, 204.05, -90],
  ['office', 'voltex-toolbox', 'toolbox', 'office-servers-server-row-1', 177.5, 207.4, 8],
  // the boardroom's own machine, outside the locked room
  ['office', 'server-3', 'loot-server', 'office-board-conference-table-long-1', 179.6, 212.6, -90],
  ['office', 'voltex-laptop', 'laptop-bag', 'office-sales-ops-table-1', 171.2, 200, 0],
  ['office', 'board-laptop', 'laptop-bag', 'office-board-conference-table-long-1', 177.6, 219.3, 180],
  // the law firm's files: two drawers in the records room, two on the associates' floor
  ['office', 'archive-files', 'filing-cabinet', 'office-records-plan-chest-1', 144.6, 216.77, -90],
  ['office', 'associates-files', 'filing-cabinet', 'office-associates-desk-1', 140.52, 196.54, 90],
  // The mechanic depot
  ['depot', 'store-safe', 'office-safe', 'depot-store-metal-shelving-1', 102.45, 228.9, 90],
  ['depot', 'shop-chest', 'tool-chest', 'depot-shop-workbench-1', 133.7, 234.4, -90],
  ['depot', 'body-toolbox', 'toolbox', 'depot-body-car-on-stands-1', 126.5, 252.6, 15],
  ['depot', 'bus-toolbox', 'toolbox', 'depot-bus-bus-on-lifts-1', 119.2, 199.6, -10],
  ['depot', 'crew-locker', 'footlocker', 'depot-crew-folding-table-set-1', 131.4, 211.5, 0],
  ['depot', 'foreman-pc', 'office-computer', 'depot-foreman-metal-desk-1', 116.75, 212.6, 180, DESK],
  // Bank
  // the bank's safe, in the locked deposit room (the user's call)
  ['bank', 'manager-safe', 'office-safe', 'bank-deposit-deposit-boxes-1', 248.55, 185.2, 90],
  ['bank', 'pc', 'office-computer', 'bank-loans-metal-desk-1', 254.05, 171, 0, DESK],
  ['bank', 'bay-toolbox', 'toolbox', 'bank-court-armored-van-1', 243.4, 161, -10],
  ['bank', 'staff-pack', 'loot-backpack', 'bank-staff-folding-table-set-1', 235.6, 177.3, 20],
  // beside the machines someone was emptying
  ['bank', 'machines-bag', 'duffle-bag', 'bank-atms-atm-1', 234.2, 189.7, 15],
  ['bank', 'vault-bag', 'duffle-bag', 'bank-drill-coin-pallet-1', 246.6, 157.4, 60],
  ['bank', 'guards-locker', 'footlocker', 'bank-guards-console-bank-1', 256.9, 148.7, 0],
  // the bank's papers. One cabinet where a room has files (the user's call): a pair side by side
  // is two searches for the same papers.
  ['bank', 'loans-files', 'filing-cabinet', 'bank-loans-metal-desk-1', 256.9, 168.5, 0],
  ['bank', 'accounts-files-1', 'filing-cabinet', 'bank-accounts-desk-1', 228.5, 181.6, 90],
  ['bank', 'ledger-files', 'filing-cabinet', 'bank-ledgers-metal-desk-1', 238.5, 172.6, 90],
  // Laundromat, the decon point: the crew's footlockers by their cots
  ['laundromat', 'crew-locker-1', 'footlocker', 'laundromat-f14-army-cot', 147.35, 55.9, 0],
  ['laundromat', 'crew-locker-2', 'footlocker', 'laundromat-f14-army-cot', 144.1, 55.9, 0],
  // Supermarket
  ['market', 'aid-kit-2', 'medical-crate', 'market-f65-metal-desk', 242.4, 94.96, 180],
  ['market', 'dock-cabinet', 'metal-cabinet', 'market-f65-metal-desk', 249.4, 93.6, 180],
  ['market', 'staff-cabinet', 'metal-cabinet', 'market-f65-metal-desk', 228.5, 102.4, 90],
  ['market', 'pc', 'office-computer', 'market-f65-metal-desk', 229.2, 98, 90, DESK],
  ['market', 'dock-bag', 'duffle-bag', 'market-f65-metal-desk', 253, 84.5, 15],
  ['market', 'queue-case', 'suitcase', 'market-f65-metal-desk', 254.5, 101, 25],
  ['market', 'queue-bag', 'duffle-bag', 'market-f65-metal-desk', 247, 101, 70],
  // Pharmacy
  // (a kit in the dispensary and one in receiving; a cabinet either side of the consulting room's wall)
  ['pharmacy', 'stock-kit', 'medical-crate', 'pharmacy-dispensary-metal-desk-1', 54.6, 99, 0],
  ['pharmacy', 'receiving-kit', 'medical-crate', 'pharmacy-dispensary-metal-desk-1', 61.5, 129.3, 180],
  ['pharmacy', 'wall-cabinet-1', 'medicine-cabinet', 'pharmacy-dispensary-metal-desk-1', 49.5, 112.12, 0],
  ['pharmacy', 'wall-cabinet-2', 'medicine-cabinet', 'pharmacy-dispensary-metal-desk-1', 54.5, 111.88, 180],
  ['pharmacy', 'cart', 'crash-cart', 'pharmacy-dispensary-metal-desk-1', 49, 118.8, 0],
  // Liquor store, gas station, pawn shop
  ['liquor', 'stock', 'freight-crate', 'liquor-stock-metal-desk-1', 223.8, 58.4, 0],
  ['liquor', 'bag', 'duffle-bag', 'liquor-stock-metal-desk-1', 222.4, 63.8, 30],
  ['gas', 'tool-chest', 'tool-chest', 'gas-bay-workbench-1', 322.4, 65.5, 180],
  ['gas', 'toolbox', 'toolbox', 'gas-bay-workbench-1', 316.4, 51.2, 0],
  ['pawn', 'tools', 'tool-chest', 'pawn-sales-pawn-case-1', 36.5, 191, 90],
  ['pawn', 'cabinet', 'metal-cabinet', 'pawn-sales-pawn-case-1', 36.45, 185, 90],
  ['pawn', 'toolbox', 'toolbox', 'pawn-sales-pawn-case-1', 42, 199, 160],
  // Phone repair's back room
  ['phone-repair', 'toolbox-1', 'toolbox', 'phone-repair-shop-pawn-case-1', 300.6, 184.2, 0],
  ['phone-repair', 'tool-chest', 'tool-chest', 'phone-repair-shop-pawn-case-1', 295.6, 193.4, 180],
  // The motor pool: the crews' kit
  ['motorpool', 'tent-kit', 'medical-crate', 'motorpool-15-army-tent', 201.4, 209.4, 0],
  ['motorpool', 'locker', 'footlocker', 'motorpool-15-army-tent', 203.6, 209, 0],
  ['motorpool', 'ammo', 'ammo-crate', 'motorpool-15-army-tent', 206.2, 207, 90],
  ['motorpool', 'tool-chest', 'tool-chest', 'motorpool-15-army-tent', 193.2, 213.4, 90],
  ['motorpool', 'toolbox', 'toolbox', 'motorpool-15-army-tent', 206.4, 222.6, 20],
  // Corner grocery's flat
  ['grocery', 'flat-case', 'suitcase', 'grocery-bedroom-bed-double-1', 184.6, 60.6, 10],
  ['grocery', 'flat-medicine', 'medicine-cabinet', 'grocery-bedroom-bed-double-1', 177, 47.62, 0],
  // the shop's books, by the bedroom desk
  ['grocery', 'office-files', 'filing-cabinet', 'grocery-bedroom-bed-double-1', 185.2, 52.45, 0],
  // Restaurant: the till, the cold store's freezer
  ['restaurant', 'till', 'cash-register', 'restaurant-dining-booth-seat-1', 231.2, 291.4, 90, 1.1],
  ['restaurant', 'freezer', 'chest-freezer', 'restaurant-dining-booth-seat-1', 241.5, 295.2, -90],
  // Inner checkpoint: the rounds and one crate of arms, by its tents
  ['checkpoint', 'arms', 'weapon-crate', 'checkpoint-26-tent-shelter', 131.6, 125.8, 43],
  ['checkpoint', 'ammo', 'ammo-crate', 'checkpoint-27-tent-shelter', 132.4, 121.4, -137],
  // The plaza's army tents
  ['plaza', 'tent-kit', 'medical-crate', 'plaza-tent-1', 160.2, 129.56, 180],
  ['plaza', 'south-bag', 'duffle-bag', 'plaza-tent-1', 201.3, 184.3, 35],
  ['plaza', 'tent-bag', 'duffle-bag', 'plaza-tent-2', 167.2, 131.6, 30],
  // left round the plaza in the rush
  ['plaza', 'cafe-bag', 'duffle-bag', 'plaza-tent-1', 149.6, 180.9, -20],
  ['plaza', 'bench-pack', 'loot-backpack', 'plaza-tent-1', 144, 157.3, 100],
  ['plaza', 'picnic', 'picnic-basket', 'plaza-tent-1', 187.55, 149.8, 75, 0.99],
  ['plaza', 'truck-toolbox', 'toolbox', 'plaza-tent-1', 212.4, 147.3, 160],
  // in the buses: what was too much to carry on
  ['bus-lot', 'bus-bag', 'duffle-bag', 'bus-lot-bus-1', 155.15, 290.32, 82, 0.36],
  ['bus-lot', 'bus-pack', 'loot-backpack', 'bus-lot-bus-1', 185.91, 305.37, 60, 0.36],
  ['street', 'bus-bag', 'duffle-bag', 'breaker-7', 263.71, 39.66, 86, 0.36],
  ['street', 'bus-pack', 'loot-backpack', 'breaker-7', 268.44, 39.39, 20, 0.36],
  // Ball court: left by someone who got on a truck
  ['court', 'bag', 'duffle-bag', 'court-bench-1', 33.2, 38.6, 15],
  // Bus lot: what the evacuees left between the buses
  ['bus-lot', 'case-1', 'suitcase', 'bus-lot-bus-1', 168.6, 290, 25],
  ['bus-lot', 'case-2', 'suitcase', 'bus-lot-bus-1', 194.6, 305.4, -40],
  ['bus-lot', 'bag-1', 'duffle-bag', 'bus-lot-bus-1', 186.6, 291, 80],
  ['bus-lot', 'bag-2', 'duffle-bag', 'bus-lot-bus-1', 176, 305.2, 10],
  // The museum: what visitors and staff set down and left (the user's note: the galleries
  // were bare when no painting rolled): the history hall, the gallery upstairs, the store,
  // the director's room
  ['museum', 'hall-case', 'briefcase', 'museum-history-mall-bench-1', 286.2, 222.7, -80],
  ['museum', 'gallery-pack', 'loot-backpack', 'museum-gallery-mall-bench-1', 288.4, 236.5, 70],
  ['museum', 'store-pack', 'loot-backpack', 'museum-store-painting-rack-1', 300.6, 257.2, 30],
  ['museum', 'director-laptop', 'laptop-bag', 'museum-director-executive-desk-1', 287.3, 227.6, 0],
  // Service Alley
  ['alley', 'toolbox-1', 'toolbox', 'alley-6-crate-pallet', 226.4, 121.8, 90],
  ['alley', 'toolbox-2', 'toolbox', 'alley-6-crate-pallet', 215.4, 162.8, 90],
];

/** The pieces, as a group, over the built nodes (whose floors they stand on). */
/**
 * Loose spots on the ground, on the floor of the piece named (a tent has no floor of its own
 * for a spot to lie on): [id, table, floor's piece, x, z, chance].
 */
const GROUND_SPOTS = [
  // Voltex's server room: kit dropped in the aisle between its rows (the user's note); its
  // blend carries the mythic electronics
  [
    'office-voltex-mythic',
    { blend: 'server-highend' },
    'office-servers-server-row-1',
    177.95,
    201.99,
    0.4,
  ],
];

export function lootFurniture(nodes) {
  const floors = new Map();
  const walk = (list) => {
    for (const n of list) {
      if (n.id !== undefined && n.pos) floors.set(n.id, n.pos[1]);
      if (n.nodes) walk(n.nodes);
    }
  };
  walk(nodes);
  const floorOf = (floor) => {
    if (!floors.has(floor)) throw new Error(`calder-loot: no node '${floor}'`);
    return floors.get(floor);
  };
  return group('Loot furniture', [
    ...PIECES.map(([place, name, kind, floor, x, z, yaw, up = 0]) =>
      prefab(
        kind,
        x,
        z,
        { id: `${place}-loot-${name}`, ...(yaw ? { yaw } : {}) },
        r2(floorOf(floor) + up),
      ),
    ),
    ...GROUND_SPOTS.map(([id, loot, floor, x, z, chance]) => ({
      type: 'lootSpawn',
      id,
      pos: [x, r2(floorOf(floor) + 0.02), z],
      ...(typeof loot === 'string' ? { lootTable: loot } : { mix: loot }),
      chance,
    })),
  ]);
}

/** Calder's loot, place by place (the order of the doc's table). */
export function calderLoot(nodes, lib, prefabs) {
  const L = lootPass(nodes, lib, prefabs);
  // a desk is never a container (the user's call): what's on it lies loose, on an end
  const onDesk = (ids, loot, chance = 0.5) =>
    L.spots([ids].flat(), loot, { at: [-0.55, 0.1], chance });
  // a computer's a better find than a bag: parts, and hardly ever nothing (the user's call)
  const pc = blend('office-pc', 0.04);

  // ---- Hotel: the evacuees' papers and things; the command room (key) intel and kit.
  const belongings = blend('personal-bag');
  L.spots(
    ['hotel-lobby-luggage-cart-1', 'hotel-dock-luggage-cart-1', 'hotel-bags-luggage-cart-1'],
    belongings,
    { chance: 0.6 },
  );
  L.spots(['hotel-bags-metal-shelving-1', 'hotel-bags-metal-shelving-3'], belongings, {
    chance: 0.6,
    under: 1.3,
  });
  // a table set's own spot, by its laptops: electronics among what the queue left
  const tables = (ids, loot) => ids.forEach((t) => L.spotLoot(t, loot));
  tables(
    [
      'hotel-lobby-folding-table-set-1',
      'hotel-ballroom-folding-table-set-1',
      'hotel-ballroom-folding-table-set-3',
      'hotel-ballroom-folding-table-set-4',
      'hotel-hall-folding-table-set-1',
      'hotel-hall-folding-table-set-2',
    ],
    blend('camp-table'),
  );
  L.fill(
    [
      'hotel-loot-lobby-case',
      'hotel-loot-waiting-case-1',
      'hotel-loot-waiting-case-2',
      'hotel-loot-bag-room-case-1',
      'hotel-loot-bag-room-case-2',
    ],
    blend('evacuee-bag', 0.1),
  );
  L.fill(['hotel-loot-hall-bag-1', 'hotel-loot-hall-bag-2'], blend('evacuee-bag', 0.1));
  L.fill('hotel-kitchen-fridge-v2-1', mix({ groceries: 1 }, { empty: 0.35 }));
  L.spots(['hotel-bar-bar-counter-1', 'hotel-bar-metal-shelving-2'], 'bar', {
    chance: 0.5,
    under: 1.3,
  });
  L.fill(['hotel-loot-bunk-locker-1', 'hotel-loot-bunk-locker-2'], blend('soldier-kit', 0.14));
  L.swap(['hotel-command-server-rack-1'], 'loot-server');
  tables(['hotel-signals-folding-table-set-1'], blend('camp-table'));
  // the post's radios: military kit lying at the sets, where a second server once matched the
  // locked room's
  L.spots(
    ['hotel-signals-field-radio-desk-1', 'hotel-signals-field-radio-desk-2'],
    blend('signals-desk'),
    { chance: 0.85 },
  );
  L.fill('hotel-loot-command-safe', blend('command-safe'), SAFE);
  // the command post's files are the one cabinet of secrets on the map
  L.fill('hotel-loot-command-files', blend('secrets-cabinet'));
  // plain record drawers: the law firm's, the shopkeeper's
  L.fill(
    [
      'office-loot-archive-files',
      'office-loot-associates-files',
      'grocery-loot-office-files',
    ],
    blend('records-cabinet'),
  );
  // the bank's own paperwork, not the command post's or the law firm's
  L.fill(
    [
      'bank-loot-loans-files',
      'bank-loot-accounts-files-1',
      'bank-loot-ledger-files',
    ],
    blend('bank-records'),
  );
  L.spot('hotel-command-ops-table-1', 'hotel-command-ops-loot', 'intel');
  tables(['hotel-command-folding-table-set-1'], blend('secrets-desk'));
  onDesk('hotel-command-metal-desk-1', blend('secrets-desk'), 0.9);
  L.fill('hotel-command-server-rack-1', blend('military-server'));
  L.fill('hotel-loot-command-arms', blend('armory-crate', 0.05));
  L.fill('hotel-loot-post-arms', blend('armory-crate', 0.05));
  // papers on the command room's side table, behind its key; the blend carries mythic intel
  L.spot('hotel-command-folding-table', 'hotel-command-intel', blend('secrets-cabinet'), {
    at: [0.5, 0],
    chance: 0.5,
  });
  // a painting the army took down, leaning on the room's screen (the user's spot)
  L.lean('hotel-command-screen', 'hotel-command-painting', 'all-paintings', {
    side: -1,
    along: -0.5,
    chance: 0.5,
  });

  // the registration hall upstairs: what the queue and the shelves were left with
  L.spots(['hotel-landing-metal-shelving-1'], belongings, {
    chance: 0.5,
    under: 1.3,
  });
  L.fill('hotel-loot-upstairs-bag', blend('personal-bag', 0.11));

  L.spot('hotel-hall-bar-counter-1', 'hotel-upstairs-bar-loot', 'bar', { chance: 0.5, under: 1.3 });

  // ---- Offices: electronics and desk things; Voltex's server room (key) one good item.
  const clerk = blend('office-desk');
  // Voltex's sales desks, the associates' and the mail room's
  onDesk(L.ids(/^office-sales-metal-desk-[246]$/), clerk);
  onDesk(L.ids(/^office-associates-desk-[135]$/), clerk);
  onDesk('office-mail-metal-desk-1', clerk);
  L.fill(
    [1, 2, 3, 4].map((n) => `office-loot-pc-${n}`),
    pc,
  );
  L.spotLoot('office-partner-executive-desk-1', blend('executive-desk'));
  // mail and parcels, the ground floor's draw: what came in by the dock, shelved and half sorted
  // (parcels for a tower of offices: electronics and parts, not freight)
  L.spots(L.ids(/^office-mail-bond-shelf-\d+$/), blend('tech-shop'), { chance: 0.7, under: 1.3 });
  L.spots(L.ids(/^office-mail-packing-bench-\d+$/), blend('tech-shop'), {
    at: [-0.5, 0.15],
    chance: 0.6,
    under: 1.3,
  });
  // the signed-for parcels, caged till their tenant comes down for them
  L.spots(L.ids(/^office-mail-roll-cage-\d+$/), blend('high-value-cage'), { chance: 0.5 });
  // the print shop's paper and toner, and what was left on its counter
  L.spots(L.ids(/^office-print-metal-shelving-\d+$/), clerk, { chance: 0.5, under: 1.3 });
  L.spotLoot('office-print-till-counter-1', blend('service-counter'));
  // the guards' cabinet
  L.fill('office-security-metal-cabinet-1', blend('office-desk', 0.3));
  // the law firm: papers on the waiting corner's table, its records on the plan chest
  L.spotLoot('office-law-coffee-table-1', 'documents');
  L.spots(['office-records-plan-chest-1'], blend('records-cabinet'), { chance: 0.6 });
  L.spot('office-cafe-cafe-counter-1', 'office-cafe-loot', blend('shop-counter'), {
    at: [0.35, -0.2],
    chance: 0.6,
  });
  for (const f of L.ids(/^office-cafe-fridge-v2-\d+$/))
    L.fill(f, mix({ groceries: 1 }, { empty: 0.4 }));
  L.spot('office-sales-ops-table-1', 'office-demo-loot', blend('tech-desk'), { chance: 0.7 });
  L.fill(['office-loot-voltex-laptop', 'office-loot-board-laptop'], blend('tech-desk', 0.1));
  L.spot('office-board-conference-table-long-1', 'office-board-loot', blend('secrets-desk'), {
    chance: 0.7,
  });
  L.fill('office-loot-server-1', blend('server-highend'));
  // the boardroom's, outside the locked room
  L.fill('office-loot-server-3', blend('office-pc'));
  L.fill('office-loot-server-2', blend('server-highend'));
  L.fill('office-loot-voltex-rack', blend('server-highend')); // a third (the user's call)
  // the locked room's safe holds what the room is for (calder.md): the company's backups,
  // encryption kit and prototype parts
  L.fill('office-loot-voltex-safe', blend('voltex-safe'), SAFE);

  // ---- Bank: customers' things and a little cash; the safe deposit room (key) the map's best
  // single room, sometimes a legendary, but the bank as a whole under the hotel and offices.
  const B = (t) => `bank-${t}`;
  const cash = blend('bank-cash');
  // the unlocked rooms at street level hold small sums; the big bundles are down in the vaults (the user's call)
  const counts = blend('counted-cash');
  // a counting table's front edge, clear of the machines
  const counted = { at: [-0.06, 0.32], chance: 0.5, under: 0.9 };
  L.spots([2, 3, 4].map((n) => B(`hall-teller-counter-${n}`)), blend('bank-teller'), { at: [0.2, -0.2], chance: 0.5, under: 1.3 }); // the staff's side, clear of the grille
  L.spots([B('counting-cash-counting-table-1'), B('counting-cash-counting-table-2')], counts, counted);
  L.spots([B('counting-cash-shelf-1'), B('counting-cash-shelf-3')], counts, { chance: 0.5, under: 1.3 });
  L.fill(B('loot-pc'), pc);
  L.fill(B('loot-staff-pack'), blend('personal-bag', 0.11));
  L.fill(B('loot-bay-toolbox'), mix({ 'hand-tools': 1 }, { empty: 0.25 }));
  L.fill(B('loot-guards-locker'), blend('footlocker'));
  L.fill(B('loot-machines-bag'), blend('counted-cash', 0.2));
  L.fill(B('staff-fridge-v2-1'), mix({ 'fridge-food': 1 }, { empty: 0.4 }));
  L.spotLoot(B('staff-kitchen-run-1'), blend('kitchen'));
  L.spotLoot(B('manager-executive-desk-1'), blend('executive-desk'));
  L.spot(B('ledgers-metal-desk-1'), B('ledgers-desk-loot'), blend('bank-records'), { at: [-0.5, 0.1], chance: 0.6 });
  // the cash hall: the busy unlocked room
  L.spots([1, 2, 3].map((n) => B(`cash-cash-counting-table-${n}`)), counts, counted);
  L.spot(B('cash-cash-pallet-1'), B('cash-pallet-loot'), counts, { at: [0.3, -0.25], chance: 0.5 });
  L.spots([B('cash-cash-shelf-1')], counts, { chance: 0.5, under: 1.3 });
  // the second vault's lobby: worth the trip down in every raid (raid-events.md)
  L.spots([1, 2, 3, 4].map((n) => B(`drill-cash-pallet-${n}`)), cash, { at: [0.3, -0.25], chance: 0.5 });
  L.spots([1, 2, 3].map((n) => B(`drill-cash-shelf-${n}`)), cash, { chance: 0.5, under: 1.3 });
  L.fill(B('loot-vault-bag'), blend('bank-cash', 0.06));
  // the key room
  L.fill(B('loot-manager-safe'), blend('private-safe'), SAFE);
  L.fill(L.ids(/^bank-deposit-deposit-boxes-\d$/), blend('deposit-box', 0.65), { kind: 'deposit-boxes', searched: 'deposit-boxes-open' });

  // ---- Supermarket: groceries and household; the aid depot's medical.
  L.spots(
    [
      'market-f26-crate-pallet',
      'market-f29-crate-pallet',
      'market-f35-crate-pallet',
      'market-f48-crate-pallet',
    ],
    'groceries',
    { chance: 0.6 },
  );
  L.spots(['market-f31-produce-stand', 'market-f33-produce-stand'], 'groceries', {
    at: [-0.3, 0.4], // on the fruit, clear of the middle board and its sign
    chance: 0.5,
    under: 1.3,
  });
  L.fill('market-f24-chest-freezer', mix({ 'fridge-food': 1 }, { empty: 0.3 }), {});
  L.spots(['market-f16-checkout-lane', 'market-f19-checkout-lane'], blend('shop-counter'), {
    chance: 0.5,
    under: 1.3,
  });
  tables(['market-f37-folding-table-set', 'market-f38-folding-table-set'], blend('aid-station'));
  L.fill('market-loot-aid-kit-2', blend('aid-station', 0.13));
  L.spots(
    [
      'market-f56-metal-shelving',
      'market-f64-metal-shelving',
      'market-f71-metal-shelving',
      'market-f77-metal-shelving',
    ],
    blend('shop-shelf'),
    { chance: 0.6, under: 1.3 },
  );
  L.fill('market-loot-staff-cabinet', blend('shop-shelf', 0.1));
  L.fill('market-loot-pc', pc);
  L.fill(['market-loot-queue-case', 'market-loot-queue-bag'], blend('evacuee-bag', 0.1));
  // the aisles: what's left on the shelves
  for (const n of [1, 4, 6, 9, 11, 14])
    L.spot(`market-f${n}-supermarket-shelf`, `market-f${n}-loot`, 'groceries', {
      at: [0.2, 0.26],
      chance: 0.4,
      under: 1.3,
    });
  for (const n of [3, 8, 13])
    L.spot(`market-f${n}-supermarket-shelf`, `market-f${n}-loot`, 'household', {
      at: [0.2, 0.26],
      chance: 0.4,
      under: 1.3,
    });

  // ---- Pharmacy: the map's medical place.
  // The dispensary is the draw: the prescription stock is on its shelves, the shop's own
  // lines on receiving's.
  L.spots(L.ids(/^pharmacy-dispensary-metal-shelving-(2|6|11)$/), blend('pharmacist'), {
    chance: 0.6,
    under: 1.3,
  });
  L.spots(
    ['pharmacy-dispensary-metal-shelving-8', ...L.ids(/^pharmacy-receiving-metal-shelving-(2|7)$/)],
    blend('pharmacy'),
    { chance: 0.7, under: 1.3 },
  );
  L.spots(['pharmacy-sales-retail-gondola-1'], blend('pharmacy'), {
    at: [0.4, 0],
    chance: 0.5,
  });
  L.spotLoot('pharmacy-sales-till-counter-1', blend('pharmacy'));
  L.fill(['pharmacy-loot-stock-kit', 'pharmacy-loot-receiving-kit'], blend('pharmacist', 0.09));
  onDesk('pharmacy-consulting-metal-desk-1', blend('pharmacist'), 0.6);

  // ---- The small shops, each its own trade.
  // the liquor store: bottles on the sales floor's shelves and the stockroom's, and in its crates
  L.spots(L.ids(/^liquor-sales-liquor-shelf-\d+$/), 'bar', { at: [0, 0.2], chance: 0.4, under: 1.3 });
  L.spots(
    ['liquor-stock-liquor-shelf-1', ...L.ids(/^liquor-stock-stock-crate-\d+$/), 'liquor-stock-metal-shelving-1'],
    'bar',
    { chance: 0.4, under: 1.3 },
  );
  L.spot('liquor-sales-bar-counter-1', 'liquor-counter-loot', blend('bar-back'), { chance: 0.6 });
  L.fill('liquor-loot-stock', each({ bar: 1 }, 0.1));
  // the dear bottles on the top shelf behind the counter, in view of the front door (the same
  // table as the bottle in Port's captain's cabin), so the Hangar's secure locker is a chase
  // on either map
  L.spot('liquor-sales-back-bar-1', 'liquor-fine-wine', 'top-shelf', { at: [-0.8, 0], chance: 0.3 });
  L.fill('liquor-loot-bag', blend('personal-bag', 0.12));
  onDesk('liquor-stock-metal-desk-1', blend('bar-back'));
  L.fill('liquor-stock-office-computer-1', pc);

  L.spotLoot('gas-store-till-counter-1', blend('shop-counter'));
  L.fill('gas-store-fridge-v2-1', mix({ groceries: 1 }, { empty: 0.35 }));
  L.spots(['gas-bay-workbench-1', 'gas-bay-metal-shelving-1'], blend('fuel-store'), {
    chance: 0.7,
    under: 1.3,
  });
  L.fill('gas-loot-tool-chest', blend('fuel-store', 0.06));
  // a toolbox holds hand tools whatever the shop: the bay's parts are in its chest and on its bench
  L.fill('gas-loot-toolbox', blend('toolbox', 0.12));

  L.spot('restaurant-dining-bar-counter-1', 'restaurant-counter-loot', blend('diner'), {
    chance: 0.6,
  });
  L.fill('restaurant-cold-fridge-v2-1', mix({ 'fridge-food': 1 }, { empty: 0.25 }));
  L.fill('restaurant-loot-till', mix({ till: 1 }, { empty: 0.5 }));
  L.fill('restaurant-loot-freezer', mix({ 'fridge-food': 1 }, { empty: 0.25 }));
  L.spots(['restaurant-dining-diner-table-1', 'restaurant-dining-diner-table-3'], mix({ 'personal-kit': 1 }), {
    chance: 0.4,
  });
  L.spots(['restaurant-dining-metal-shelving-1', 'restaurant-dining-metal-shelving-2'], 'bar', {
    chance: 0.5,
    under: 1.3,
  });
  L.spots(['restaurant-kitchen-metal-shelving-1'], blend('diner'), {
    chance: 0.6,
    under: 1.3,
  });
  L.spots(['restaurant-kitchen-prep-table-1'], 'diner', { chance: 0.5, under: 1.3 });
  // the cold room is where the restaurant's fine goods are kept
  L.spots(['restaurant-cold-metal-shelving-1'], blend('cold-store'), { chance: 0.5, under: 1.3 });

  // ---- Laundromat, the decon point (CA-9): what evacuees handed over, the crew's kit, the
  // samples; no medical (the user's call). The tagged bags are the draw: open bays a fair
  // chance each, booth C (key) the better bags, quarantine (key) a long shot.
  const lm = (n) => `laundromat-${n}`;
  L.spots([lm('f7-folding-table'), lm('f8-folding-table')], blend('personal-bag'), {
    chance: 0.45,
    under: 1.3,
  });
  L.spots(
    [1, 2, 3, 4].map((k) => lm(`f${k}-washer-row`)),
    blend('coat-pockets'),
    { chance: 0.25 },
  );
  L.spot(lm('f11-intake-desk'), lm('intake-loot'), 'documents', { at: [0.9, -0.1], chance: 0.5 });
  // the crew post: their jackets on the rail are guard jackets as they stand
  L.fill([lm('loot-crew-locker-1'), lm('loot-crew-locker-2')], blend('decon-crew', 0.1));
  L.spot(lm('f18-ammo-can-stack'), lm('crew-ammo'), 'ammo', { chance: 0.6 });
  L.spot(lm('f13-field-radio-desk'), lm('crew-radio'), 'military-tech', {
    at: [0.45, -0.25],
    chance: 0.15,
  });
  L.spots([lm('f17-metal-shelving')], blend('decon-crew'), { chance: 0.5, under: 1.3 });
  // the strip room: the evacuees' coats, and the bins of what they took off
  L.fill([lm('f21-jacket-rail'), lm('f22-jacket-rail')], blend('coat-pockets', 0.5));
  L.spots([lm('f23-changing-bench')], blend('coat-pockets'), { chance: 0.5, under: 1 });
  // the canvas bays: three spots on each shelf's free decks (its own frame: the shelf's at
  // z -1.02 in the bay's)
  for (const bay of [lm('f32-canvas-bay'), lm('f33-canvas-bay')])
    for (const [k, [x, under]] of [
      [0.33, 1.3],
      [-0.4, 1.8],
      [0.35, 1.8],
    ].entries())
      L.spot(bay, `${bay}-loot-${k + 1}`, blend('confiscated-bag'), {
        at: [x, -1.02],
        under,
        chance: 0.55,
      });
  // booth C (key): the better bags
  for (const [k, [x, under]] of [
    [0.33, 1.3],
    [-0.4, 1.8],
    [0.35, 1.8],
  ].entries())
    L.spot(
      lm('f34-belongings-shelf'),
      lm(`booth-c-loot-${k + 1}`),
      blend('confiscated-valuables'),
      {
        at: [x, 0],
        under,
        chance: 0.4,
      },
    );
  // quarantine (key): the flagged sacks' long shot, and its shelf of bags
  // (on the shelf's free middle deck: the cart's sacks are drawn, and nothing lies in them)
  L.spot(lm('f36-belongings-shelf'), lm('quarantine-loot'), blend('high-value-goods'), {
    at: [0.33, 0],
    under: 1.3,
    chance: 0.12,
  });
  for (const [k, x] of [-0.4, 0.35].entries())
    L.spot(
      lm('f36-belongings-shelf'),
      lm(`quarantine-shelf-loot-${k + 1}`),
      blend('confiscated-valuables'),
      {
        at: [x, 0],
        under: 1.8,
        chance: 0.4,
      },
    );
  // sampling: the bench, the cooler, the swab shelf
  L.spots([lm('f38-lab-bench')], blend('decon-samples'), { chance: 0.6 });
  L.spot(lm('f39-sample-cooler'), lm('cooler-loot'), blend('decon-samples'), {
    at: [-0.2, 0],
    under: 1.2,
    chance: 0.5,
  });
  L.spots([lm('f40-metal-shelving')], blend('decon-samples'), { chance: 0.4, under: 1.3 });

  // inside the glass cases, on the felt toward the front pane (pawn-case: break it to take it)
  L.spots(['pawn-sales-pawn-case-2', 'pawn-sales-pawn-case-3'], blend('pawn-case'), {
    chance: 0.6,
    ...IN_CASE,
  });
  L.spots(
    L.ids(/^pawn-pledge-evidence-shelf-(2|4|7)$/),
    blend('pawn-shelf'),
    { chance: 0.5, under: 1.3 },
  );
  // the workshop behind: what was being mended to sell
  L.spots(
    ['pawn-workshop-workbench-1', 'pawn-workshop-workbench-2', 'pawn-workshop-metal-shelving-1'],
    blend('repair-bench'),
    { chance: 0.5, under: 1.3 },
  );
  L.fill('pawn-loot-cabinet', blend('pawn-shelf', 0.11));
  L.spotLoot('pawn-sales-jewelry-case-1', blend('pawn-case'));
  L.spotLoot('pawn-sales-till-counter-1', blend('pawn-shelf'));
  L.fill('pawn-loot-toolbox', blend('repair-bench', 0.12));
  L.fill('pawn-sales-wardrobe-1', blend('home', 0.17));
  L.fill('pawn-loot-tools', blend('tool-chest'));

  L.spots(['phone-repair-shop-pawn-case-1'], 'gadgets', { chance: 0.6, ...IN_CASE });
  L.spots(['phone-repair-workshop-workbench-1', 'phone-repair-workshop-workbench-2'], 'gadgets', {
    chance: 0.6,
    under: 1.3,
  });
  L.spot('phone-repair-workshop-metal-shelving-2', 'phone-repair-spares-loot', blend('repair-bench'), {
    chance: 0.5,
    under: 1.3,
  });
  L.fill('phone-repair-workshop-office-computer-1', pc);
  L.fill('phone-repair-loot-toolbox-1', blend('repair-bench', 0.11));
  // the workshop's chest: the better tools, as the pawn shop's
  L.fill('phone-repair-loot-tool-chest', blend('tool-chest'));

  L.spotLoot('grocery-living-kitchen-run-1', blend('kitchen'));
  L.spotLoot('grocery-sales-till-counter-1', blend('shop-counter'));
  // the stockroom's shelving, every other bay
  L.spots(L.ids(/^grocery-stock-metal-shelving-(2|4|6|7|9)$/), blend('shop-shelf'), {
    chance: 0.6,
    under: 1.3,
  });
  L.spot('grocery-stock-crate-pallet-1', 'grocery-stock-loot', 'groceries', { chance: 0.6 });
  L.fill('grocery-sales-fridge-v2-1', mix({ groceries: 1 }, { empty: 0.35 }));
  L.fill('grocery-living-fridge-v2-1', mix({ 'fridge-food': 1 }, { empty: 0.4 }));
  L.fill('grocery-bedroom-office-computer-1', pc);
  L.fill('grocery-loot-flat-case', blend('personal-bag', 0.05));

  // ---- The mechanic depot (CA-15): the town's industrial place. Machine parts and tools through
  // both halls, a few loose spares at the counter, and the costly ones behind the parts store's key.
  const D = (s) => `depot-${s}`;
  L.fill(L.ids(/^depot-(bus|service)-tool-chest-\d$/), blend('tool-chest'));
  L.fill(D('loot-shop-chest'), blend('machine-shop'));
  L.fill([D('loot-body-toolbox'), D('loot-bus-toolbox')], blend('toolbox', 0.09));
  L.fill(D('loot-crew-locker'), blend('worker-locker'));
  L.spots(L.ids(/^depot-bus-repair-bench-\d$/), blend('mechanic'), { chance: 0.6, under: 1.3 });
  L.spots([D('service-repair-bench-1')], blend('mechanic'), { chance: 0.6, under: 1.3 });
  L.spotLoot(L.ids(/^depot-shop-workbench-\d$/), blend('machine-shop'));
  L.spotLoot(D('counter-issue-counter-1'), blend('service-counter'));
  L.spotLoot(D('counter-issue-counter-2'), blend('mechanic-desk'));
  L.spots([D('counter-metal-shelving-1'), D('counter-metal-shelving-2')], blend('mechanic'), { chance: 0.5, under: 1.3 });
  onDesk(D('foreman-metal-desk-1'), blend('mechanic-desk'));
  L.fill(D('loot-foreman-pc'), pc);
  L.spotLoot(D('crew-kitchen-run-1'), blend('kitchen'));
  L.fill(D('crew-fridge-v2-1'), mix({ 'fridge-food': 1 }, { empty: 0.4 }));
  // the parts store: a bay in every other rack, and the safe the dear ones are kept in
  for (const k of [1, 3, 4, 6]) L.spot(D(`store-bus-parts-rack-${k}`), D(`store-rack-loot-${k}`), blend('works-spares'), { at: [0.6, 0.27], under: 1.3 });
  L.spots([D('store-metal-shelving-1')], blend('works-spares'), { under: 1.3 });
  L.fill(D('loot-store-safe'), blend('works-safe'), SAFE);

  // ---- The deck's and the gas station forecourt's trunks left open. Few on purpose (the user's call):
  // open trunks were a ninth of the map's containers and its least interesting loot.
  const DECK_TRUNKS = [1, 3, 4];
  L.swap(
    [
      ...DECK_TRUNKS.map((n) => `depot-deck-car-${n}`),
      ...['gas-lot-car-1', 'yard-5-car', 'yard-18-car'],
    ],
    'car-trunk-open',
  );

  // ---- The motor pool: the crews' kit, what the trucks run on.
  L.fill('motorpool-loot-tent-kit', each({ meds: 1 }, 0.2));
  L.fill('motorpool-loot-locker', blend('soldier-kit', 0.09));
  L.fill('motorpool-loot-tool-chest', blend('mechanic', 0.09));
  L.fill('motorpool-loot-toolbox', blend('toolbox', 0.09));
  L.spots(['motorpool-9-crate-pallet', 'motorpool-11-crate-pallet'], blend('army-stores'), {
    chance: 0.6,
  });

  // ---- Checkpoint: the guards' entry-level kit.
  L.fill('checkpoint-loot-arms', blend('armory-crate', 0.05));
  L.spot('checkpoint-29-folding-table', 'checkpoint-29-loot', blend('army-stores'));
  L.spot('checkpoint-32-crate-pallet', 'checkpoint-32-loot', blend('army-stores'), {
    chance: 0.6,
  });

  // ---- Plaza: the army's post, the stalls.
  L.fill('plaza-loot-tent-kit', each({ meds: 1 }, 0.2));
  L.fill('plaza-loot-tent-bag', blend('soldier-kit', 0.13));
  tables(['plaza-desk-1'], blend('camp-table'));
  L.spots(['plaza-food-stand-1', 'plaza-food-stand-3'], blend('shop-counter'), {
    chance: 0.6,
    at: [0.35, 0.55],
    under: 1.3,
  });
  L.spot('plaza-umbrella-table-2', 'plaza-umbrella-table-2-loot', blend('personal-bag'), {
    chance: 0.4,
    at: [0.35, 0],
    under: 1.3,
  });

  // ---- Ball court: one bag.
  L.fill('court-loot-bag', blend('personal-bag', 0.14));

  // ---- Bus lot: what the evacuees dropped.
  L.fill(
    [
      'bus-lot-loot-case-1',
      'bus-lot-loot-case-2',
      'bus-lot-loot-bag-1',
      'bus-lot-loot-bag-2',
      'bus-lot-loot-bus-bag',
      'bus-lot-loot-bus-pack',
      'street-loot-bus-bag',
      'street-loot-bus-pack',
      'plaza-loot-south-bag',
      'plaza-loot-cafe-bag',
      'plaza-loot-bench-pack',
    ],
    blend('evacuee-bag', 0.1),
  );

  // ---- Service Alley: hand tools and junk.
  L.fill(
    ['alley-loot-toolbox-1', 'alley-loot-toolbox-2'],
    mix({ 'hand-tools': 1 }, { empty: 0.25 }),
  );
  L.spots(
    ['alley-9-crate-pallet', 'alley-20-crate-pallet', 'alley-27-crate-pallet'],
    'hand-tools',
    {
      chance: 0.5,
    },
  );

  // ---- Hunting store (CA-10): kit, not guns (the army took those); scopes and ammo at the
  // counters, camping kit and the odd rig on the shelves and racks, the gunsmith's parts.
  L.spots(
    [
      'hunting-sales-pawn-case-1',
      'hunting-sales-pawn-case-2',
      'hunting-sales-pawn-case-3',
      'hunting-sales-pawn-case-4',
    ],
    blend('gun-counter'),
    // the store's draw: every case holds something, mostly rounds, a scope in some
    // (docs/optics.md → Value and odds: a place stocks a few)
    { chance: 1, ...IN_CASE },
  );
  L.spots(
    [
      'hunting-sales-outdoor-shelf-low-1',
      'hunting-sales-outdoor-shelf-low-2',
      'hunting-sales-outdoor-shelf-low-3',
      'hunting-sales-hunting-wall-shelf-1',
      'hunting-sales-hunting-wall-shelf-2',
      'hunting-mezzanine-hunting-wall-shelf-1',
      'hunting-mezzanine-boot-wall-1',
    ],
    blend('outdoor-shelf'),
    { chance: 0.5, under: 1.3 },
  );
  // its boards are full of stock: what's for the taking stands in front of it
  // (out far enough that a rig or a pack lying flat clears it: loot-spots-clear.test.mjs)
  L.lean('hunting-sales-store-shelf-1', 'hunting-sales-store-shelf-1-loot', blend('outdoor-shelf'), {
    chance: 0.5,
    gap: 0.4,
  });
  L.spots(['hunting-sales-camp-display-1'], blend('outdoor-shelf'), { chance: 0.5 });
  // the emptied gun racks: now and then a gun the army missed, cheap ones likeliest
  // (hunting-guns: civilian guns, odds falling with value), out in the aisle behind the
  // counter so a rifle lying flat clears the wall (loot-spots-clear.test.mjs)
  for (const r of ['hunting-gun-rack-empty-1', 'hunting-gun-rack-empty-2'])
    L.lean(r, `${r}-gun`, 'hunting-guns', { chance: 0.3, gap: 0.8 });
  // the decoys' stand is all ducks: nothing to set loot among
  // the clothing racks: a vest or a rig among the jackets
  for (const r of [
    'hunting-sales-round-rack-1',
    'hunting-sales-round-rack-2',
    'hunting-mezzanine-round-rack-1',
    'hunting-mezzanine-round-rack-2',
  ])
    // the mezzanine's a little likelier: the user found it bare
    L.lean(r, `${r}-rig`, 'rigs', { chance: /mezzanine/.test(r) ? 0.6 : 0.45 });
  // the mezzanine's wall shelf stocks both ends
  L.spot('hunting-mezzanine-hunting-wall-shelf-1', 'hunting-mezzanine-shelf-end', blend('outdoor-shelf'), {
    at: [1, 0],
    chance: 0.5,
    under: 1.3,
  });
  L.spots(
    [
      'hunting-stock-bond-shelf-1',
      'hunting-stock-bond-shelf-2',
      'hunting-stock-bond-shelf-3',
      'hunting-stock-bond-shelf-4',
    ],
    blend('outdoor-shelf'),
    {
      chance: 0.4,
      under: 1.3,
    },
  );
  L.spotLoot('hunting-sales-till-counter-1', blend('shop-counter'));
  L.spotLoot('hunting-service-issue-counter-1', blend('returns-counter'));
  L.spots(['hunting-service-workbench-1'], blend('repair-bench'), { chance: 0.5, under: 1.3 });
  // the gunsmith's bench: scopes being fitted, parts in the drawers
  L.spots(['hunting-gunsmith-workbench-1'], blend('gunsmith-bench'), {
    chance: 0.8,
    under: 1.3,
  });
  L.spots(['hunting-gunsmith-repair-bench-1'], blend('gunsmith-bench'), { chance: 0.8, under: 1.3 });
  L.lean('hunting-gunsmith-hardware-shelf-1', 'hunting-gunsmith-hardware-shelf-1-loot', 'attachments', {
    chance: 0.8,
    gap: 0.3,
  });
  L.fill('hunting-gunsmith-tool-chest-1', blend('tool-chest'));
  L.fill('hunting-office-filing-cabinet-1', blend('records-cabinet'));
  // the scopes are kept upstairs where the gunsmith fits them, so the draw is up a stair;
  // the stockroom's cabinet holds the outdoor stock
  // the counter's stock: boxed rounds and the odd scope (the southwest spawn's own
  // place holds as much as the southeast's museum: calder.md → Edge band and spawns)
  L.fill('hunting-gunsmith-metal-cabinet-1', blend('scope-stock'));
  // and the outdoor stock: vests and packs, camping kit
  L.fill('hunting-stock-metal-cabinet-1', blend('outdoor-stock'));
  // the manager's office: the desks, the store's safe
  L.spots(['hunting-office-monitor-desk-1'], blend('office-desk'), { chance: 0.4 });
  // the manager's desk: the computer, and what's on the desk's other end (no safe: the
  // user's note, one too many on the map)
  onDesk('hunting-office-metal-desk-1', blend('office-desk'), 0.4);
  L.fill('hunting-loot-pc', pc);

  // ---- City museum (CA-10, cut down in CA-15): its worth spread over three floors (the
  // user's call: no one hot room). Paintings lean against the title wall, the store's racks
  // and the crates, taken down to be packed; the city's silver and coins in the cases;
  // records where its business was done. No safe.
  for (const p of L.ids(/^museum-history-display-partition-[12]$/))
    for (const side of [1, -1])
      L.lean(p, `${p}-painting-${side > 0 ? 'n' : 's'}`, 'all-paintings', {
        side,
        chance: 0.08,
        gap: 0.16,
      });
  for (const p of L.ids(/^museum-store-painting-rack-\d+$/))
    L.lean(p, `${p}-painting`, 'all-paintings', { chance: 0.12, gap: 0.16 });
  for (const p of L.ids(/^museum-(dock|store)-painting-crate-\d+$/))
    L.lean(p, `${p}-painting`, 'all-paintings', { chance: 0.05, gap: 0.16 });
  L.spots(
    L.ids(/^museum-(history|gallery)-museum-vitrine-\d+$/),
    blend('museum-case'),
    // inside, on the felt under the glass, not on the lid
    { chance: 0.35, under: 1 },
  );
  // a visitor's things left on a bench, so the hall and the gallery aren't empty half the
  // time (the press has no clear surface). Not papers: the museum's are with its records
  L.spot('museum-history-mall-bench-1', 'museum-hall-bench-spot', blend('personal-bag'), {
    chance: 0.4,
  });
  L.spot('museum-gallery-mall-bench-1', 'museum-gallery-bench-spot', blend('personal-bag'), {
    chance: 0.4,
  });
  // the visitors' and staff's bags, and an appraiser's case
  L.fill(['museum-loot-gallery-pack', 'museum-loot-store-pack'], blend('personal-bag', 0.11));
  L.fill('museum-loot-director-laptop', blend('tech-desk', 0.1));
  L.fill('museum-loot-hall-case', mix({ 'gallery-papers': 1 }));
  // the gallery's charters on their racks; the store's lesser pieces on its shelving
  L.spots(L.ids(/^museum-gallery-plan-rack-\d+$/), 'documents', { chance: 0.3, under: 1.3 });
  L.spots(L.ids(/^museum-store-metal-shelving-\d+$/), 'craftwork', { chance: 0.3, under: 1.3 });
  // the shop: its shelves, and the boxed stock on the display between them (the user found
  // the shop bare)
  L.spots(['museum-shop-carton-display-1'], 'craftwork', { chance: 0.4 });
  L.spots(L.ids(/^museum-shop-gift-shop-shelf-\d+$/), 'craftwork', { chance: 0.45, under: 1.3 });
  L.spotLoot('museum-entrance-reception-desk-1', blend('service-counter'));
  // the shop's till: a register and the clerk's things, no groceries
  L.spotLoot('museum-shop-till-counter-1', blend('service-counter'));
  for (const p of L.ids(/^museum-dock-freight-crate-\d+$/)) L.fill(p, blend('museum-crate', 0.3));
  // the city's records: on the plan chests in the gallery and the director's room, papers
  // on the reading table's free end, the director's own in the desk and the bookcase
  L.spots(L.ids(/^museum-(gallery|director)-plan-chest-\d+$/), blend('records-cabinet'), {
    chance: 0.6,
  });
  L.spots(['museum-director-archive-reading-table-1'], 'documents', {
    at: [0.6, 0.2],
    chance: 0.5,
  });
  L.spots(['museum-director-bookcase-tall-1'], 'documents', { chance: 0.5, under: 1.3 });
  L.spotLoot('museum-director-executive-desk-1', blend('executive-desk'));

  // Freight where goods come in (the user's call): the loading docks' pallets roll
  // `freight-floor`, a shop's stock room or receiving `stock-room`. They carry the shuttle
  // robot and the industrial mythics, which lie only at freight spots (looting.md).
  L.spots(
    [
      'market-f51-crate-pallet',
      'market-f53-wood-pallet-boxes',
      'hotel-dock-wood-pallet-boxes-1',
      'hotel-dock-crate-pallet-3',
    ],
    blend('freight-floor'),
    { chance: 0.5 },
  );
  L.spots(
    [
      'pharmacy-receiving-crate-pallet-1',
      'liquor-stock-crate-pallet-1',
      'grocery-sales-crate-pallet-1',
      'phone-repair-workshop-stock-cartons-3',
      'hunting-stock-stock-crate-1',
    ],
    blend('stock-room'),
    { chance: 0.5 },
  );

  // What keeps the two big buildings running, at their service docks: the hotel's and the
  // office tower's maintenance stores (cooling, pumps and fans, sheet and bar stock). The
  // town's only places for those Hangar inputs, so they're worth the trip to a dock.
  L.spots(
    [
      'hotel-dock-crate-pallet-1',
      'hotel-dock-crate-pallet-2',
      'office-dock-crate-pallet-1',
      'office-dock-crate-pallet-2',
    ],
    blend('building-maintenance'),
    { chance: 0.7 },
  );
  L.spots(
    ['hotel-dock-metal-shelving-1', 'office-dock-metal-shelving-1'],
    blend('building-maintenance'),
    { chance: 0.7, under: 1.3 },
  );

  // Work sites (the user's call): a job's materials stand where the work was, on the pallets
  // by the alley's scaffolds and in the delivery yards, never in a hand toolbox. With the stock rooms
  // and docks, these are the town's building materials.
  L.spots(
    [
      'alley-13-crate-pallet',
      'alley-14-crate-pallet',
      'alley-15-crate-pallet',
      'alley-25-crate-pallet',
      'gap-pharmacy-yard-3',
      'gap-garage-lane-2',
    ],
    blend('building-site'),
    { chance: 0.6 },
  );

  L.done('calder');
}
