// Calder's loot pass (CA-7): the pieces that hold its loot, and what each place's containers
// and loose spots roll, to docs/features/maps/calder.md → Loot by place. Run by gen-calder
// last, over the built nodes by id, through the map kit (mapkit/loot-pass.mjs).
import { SAFE, blend, each, lootPass, mix } from './mapkit/loot-pass.mjs';
import { group, prefab, r2 } from './mapkit/nodes.mjs';

/** The locked rooms' keys; they turn up only from `keys` (a reception desk's own spot, a lab coat). */
export const COMMAND_KEY = 'hotel-command-key';
export const VOLTEX_KEY = 'voltex-server-key';
export const DEPOSIT_KEY = 'bank-deposit-key';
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
  ['hotel', 'lobby-case', 'suitcase', 'hotel-f1-reception-desk', 180.2, 85.4, 20],
  ['hotel', 'hall-bag-1', 'duffle-bag', 'hotel-f1-reception-desk', 160.8, 107, 90],
  ['hotel', 'hall-bag-2', 'duffle-bag', 'hotel-f1-reception-desk', 174.8, 108.6, -90],
  ['hotel', 'bag-room-case-1', 'suitcase', 'hotel-f1-reception-desk', 207.2, 102.4, 70],
  ['hotel', 'bag-room-case-2', 'suitcase', 'hotel-f1-reception-desk', 210.6, 106.6, -30],
  ['hotel', 'command-safe', 'office-safe', 'hotel-f66-ops-table', 160.58, 86.52, 90],
  ['hotel', 'command-files', 'filing-cabinet', 'hotel-f66-ops-table', 172.5, 88, -90],
  ['hotel', 'command-ammo', 'ammo-crate', 'hotel-f66-ops-table', 169.2, 84.8, 0],
  ['hotel', 'bunk-locker-1', 'footlocker', 'hotel-f66-ops-table', 195.6, 84.6, 0],
  ['hotel', 'bunk-locker-2', 'footlocker', 'hotel-f66-ops-table', 201, 84.6, 0],
  ['hotel', 'waiting-case-1', 'suitcase', 'hotel-f1-reception-desk', 198.4, 107.3, 70],
  ['hotel', 'waiting-case-2', 'suitcase', 'hotel-f1-reception-desk', 201.6, 102.9, -15],
  ['hotel', 'upstairs-bag', 'duffle-bag', 'hotel-f66-ops-table', 177.6, 94.6, 25],
  // the army's arms upstairs: one in the command room, one at the post over the stairs
  ['hotel', 'command-arms', 'weapon-crate', 'hotel-f66-ops-table', 170.3, 95.35, 90],
  ['hotel', 'post-arms', 'weapon-crate', 'hotel-f66-ops-table', 189.8, 95.35, 90],
  // Offices
  // the hunting store manager's computer (the user's note)
  ['hunting', 'pc', 'office-computer', 'hunting-f49-metal-desk', 43.95, 304.0, 0, DESK],
  ['office', 'pc-1', 'office-computer', 'office-f27-metal-desk', 174.2, 202, 0, DESK],
  ['office', 'pc-2', 'office-computer', 'office-f59-metal-desk', 148.8, 199, 180, DESK],
  ['office', 'pc-3', 'office-computer', 'office-f81-metal-desk', 155.7, 225.4, -90, DESK],
  ['office', 'pc-4', 'office-computer', 'office-f88-metal-desk', 167.1, 225.4, 90, DESK],
  ['office', 'server-1', 'loot-server', 'office-f48-ops-table', 174.4, 196.4, 0],
  ['office', 'server-2', 'loot-server', 'office-f48-ops-table', 178.6, 196.4, 0],
  ['office', 'voltex-rack', 'loot-server', 'office-f48-ops-table', 176.5, 196.4, 0],
  // the server room's safe in its south-west corner and the technicians' toolbox by the UPS
  // (the user's notes)
  ['office', 'voltex-safe', 'office-safe', 'office-f48-ops-table', 174.1, 207.45, 180],
  ['office', 'voltex-toolbox', 'toolbox', 'office-f48-ops-table', 177.7, 207.55, 8],
  ['office', 'server-3', 'loot-server', 'office-f48-ops-table', 179.4, 217, -90],
  ['office', 'partner-safe', 'office-safe', 'office-f48-ops-table', 140.8, 227.3, 180],
  ['office', 'voltex-laptop', 'laptop-bag', 'office-f48-ops-table', 163.1, 200.2, 0],
  ['office', 'board-laptop', 'laptop-bag', 'office-f48-ops-table', 179.2, 219.2, 180],
  ['office', 'archive-toolbox', 'toolbox', 'office-f67-packing-bench', 144, 221.4, 180],
  ['office', 'archive-files', 'filing-cabinet', 'office-f67-packing-bench', 144.5, 217.3, -90],
  ['office', 'archive-files-2', 'filing-cabinet', 'office-f67-packing-bench', 144.5, 216.7, -90],
  // the law firm's associates: their clients' files
  ['office', 'associates-files', 'filing-cabinet', 'office-f48-ops-table', 150.65, 196.9, -90],
  // Bank
  // the bank's safe, in the locked deposit room (the user's call)
  ['bank', 'manager-safe', 'office-safe', 'bank-f36-deposit-boxes', 119.4, 161.5, 180],
  ['bank', 'pc', 'office-computer', 'bank-f13-metal-desk', 104.4, 144.4, 90, DESK],
  ['bank', 'bay-toolbox', 'toolbox', 'bank-f24-armored-van', 123.55, 144.4, -90],
  ['bank', 'staff-pack', 'loot-backpack', 'bank-f28-folding-table-set', 126.4, 166.5, 20],
  ['bank', 'vault-bag', 'duffle-bag', 'bank-f36-deposit-boxes', 122.4, 153.6, 60],
  ['bank', 'manager-desk', 'executive-desk', 'bank-f18-metal-shelving', 116, 171.6, 180],
  ['bank', 'manager-files', 'filing-cabinet', 'bank-f18-metal-shelving', 113.6, 173.5, 180],
  // the accounts office's ledgers, the loans office's files
  ['bank', 'accounts-files-1', 'filing-cabinet', 'bank-f18-metal-shelving', 108.6, 142.35, 0],
  ['bank', 'accounts-files-2', 'filing-cabinet', 'bank-f18-metal-shelving', 109.15, 142.35, 0],
  ['bank', 'loans-files', 'filing-cabinet', 'bank-f18-metal-shelving', 107.6, 173.65, 180],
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
  ['pharmacy', 'stock-kit', 'medical-crate', 'pharmacy-f17-metal-desk', 53, 128.6, 0],
  ['pharmacy', 'receiving-kit', 'medical-crate', 'pharmacy-f17-metal-desk', 58.2, 122.4, 180],
  ['pharmacy', 'wall-cabinet-1', 'medicine-cabinet', 'pharmacy-f17-metal-desk', 50.4, 110.12, 0],
  ['pharmacy', 'wall-cabinet-2', 'medicine-cabinet', 'pharmacy-f17-metal-desk', 51, 109.88, 180],
  ['pharmacy', 'cart', 'crash-cart', 'pharmacy-f17-metal-desk', 55.3, 111.6, -90],
  // Liquor store, gas station, pawn shop
  ['liquor', 'stock', 'freight-crate', 'liquor-f16-metal-desk', 222.6, 45.6, 0],
  ['liquor', 'bag', 'duffle-bag', 'liquor-f16-metal-desk', 226.8, 62.4, 30],
  ['gas', 'tool-chest', 'tool-chest', 'gas-f15-workbench', 322.4, 65.5, 180],
  ['gas', 'toolbox', 'toolbox', 'gas-f15-workbench', 316.4, 51.2, 0],
  ['pawn', 'tools', 'tool-chest', 'pawn-f1-pawn-case', 43.3, 176.5, 0],
  ['pawn', 'cabinet', 'metal-cabinet', 'pawn-f1-pawn-case', 43.6, 184.1, -90],
  ['pawn', 'toolbox', 'toolbox', 'pawn-f1-pawn-case', 41.9, 199, 160],
  // Phone repair's back room
  ['phone-repair', 'toolbox-1', 'toolbox', 'phone-repair-f1-pawn-case', 299.9, 188.5, 0],
  ['phone-repair', 'toolbox-2', 'toolbox', 'phone-repair-f1-pawn-case', 295.2, 193.4, 180],
  // The motor pool: the crews' kit
  ['motorpool', 'tent-kit', 'medical-crate', 'motorpool-15-army-tent', 201.4, 209.4, 0],
  ['motorpool', 'locker', 'footlocker', 'motorpool-15-army-tent', 203.6, 209, 0],
  ['motorpool', 'ammo', 'ammo-crate', 'motorpool-15-army-tent', 206.2, 207, 90],
  ['motorpool', 'tool-chest', 'tool-chest', 'motorpool-15-army-tent', 193.2, 213.4, 90],
  ['motorpool', 'toolbox', 'toolbox', 'motorpool-15-army-tent', 206.4, 222.6, 20],
  // Corner grocery's flat
  ['grocery', 'flat-case', 'suitcase', 'grocery-u1-bed-double', 184.7, 61.4, 10],
  ['grocery', 'flat-medicine', 'medicine-cabinet', 'grocery-u1-bed-double', 182.48, 53.2, -90],
  // the shopkeeper's office: the shop's books
  ['grocery', 'office-files', 'filing-cabinet', 'grocery-u1-bed-double', 181.7, 58.2, -90],
  // Restaurant: the till, the cold store's freezer
  ['restaurant', 'till', 'cash-register', 'restaurant-f1-booth-seat', 230.4, 290.2, 90, 1.1],
  ['restaurant', 'freezer', 'chest-freezer', 'restaurant-f1-booth-seat', 245.4, 296.6, -90],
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
  // Museum galleries: what visitors set down and left (the user's note: the galleries were
  // bare when no painting rolled); the paintings room, then the masters' room upstairs
  ['museum', 'gallery-pack', 'loot-backpack', 'museum-f59-mall-bench', 299.2, 218.3, 70],
  ['museum', 'gallery-case', 'briefcase', 'museum-f59-mall-bench', 310.9, 216, -80],
  ['museum', 'masters-laptop', 'laptop-bag', 'museum-f101-mall-bench', 296.85, 219.8, 0, 0.48],
  ['museum', 'masters-pack', 'loot-backpack', 'museum-f101-mall-bench', 288.2, 221.8, 30],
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
    'office-f48-ops-table',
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
    ['hotel-f2-luggage-cart', 'hotel-f44-luggage-cart', 'hotel-f52-luggage-cart'],
    belongings,
    { chance: 0.6 },
  );
  L.spots(['hotel-f49-metal-shelving', 'hotel-f51-metal-shelving'], belongings, {
    chance: 0.6,
    under: 1.3,
  });
  // a table set's own spot, by its laptops: electronics among what the queue left
  const tables = (ids, loot) => ids.forEach((t) => L.spotLoot(t, loot));
  tables(
    [
      'hotel-f9-folding-table-set',
      'hotel-f15-folding-table-set',
      'hotel-f16-folding-table-set',
      'hotel-f21-folding-table-set',
      'hotel-f79-folding-table-set',
      'hotel-f84-folding-table-set',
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
  L.fill('hotel-f39-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }));
  L.spots(['hotel-f55-bar-counter', 'hotel-f62-metal-shelving'], 'bar', {
    chance: 0.5,
    under: 1.3,
  });
  L.fill(['hotel-loot-bunk-locker-1', 'hotel-loot-bunk-locker-2'], blend('soldier-kit', 0.14));
  L.swap(['hotel-f91-server-rack', 'hotel-f67-server-rack'], 'loot-server');
  L.fill('hotel-f91-server-rack', blend('military-server'));
  tables(['hotel-f90-folding-table-set'], blend('camp-table'));
  L.fill('hotel-loot-command-safe', blend('command-safe'), SAFE);
  // the command post's files are the one cabinet of secrets on the map
  L.fill('hotel-loot-command-files', blend('intel-files'));
  // plain record drawers: the law firm's, the shopkeeper's
  L.fill(
    [
      'office-f94-filing-cabinet',
      'office-f113-filing-cabinet',
      'office-loot-archive-files',
      'office-loot-archive-files-2',
      'office-loot-associates-files',
      'grocery-loot-office-files',
    ],
    blend('records-cabinet'),
  );
  // the bank's own paperwork, not the command post's or the law firm's
  L.fill(
    [
      'bank-loot-manager-files',
      'bank-loot-accounts-files-1',
      'bank-loot-accounts-files-2',
      'bank-loot-loans-files',
    ],
    blend('bank-records'),
  );
  L.spot('hotel-f66-ops-table', 'hotel-f70-loot', 'intel');
  tables(['hotel-f69-folding-table-set'], blend('office-intel'));
  onDesk('hotel-f71-metal-desk', blend('office-intel'), 0.9);
  L.fill('hotel-f67-server-rack', blend('military-server'));
  L.fill('hotel-loot-command-arms', blend('armory', 0.05));
  L.fill('hotel-loot-post-arms', blend('armory', 0.05));
  // papers on the command room's side table, behind its key; the blend carries mythic intel
  L.spot('hotel-command-folding-table', 'hotel-command-intel', blend('intel-files'), {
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
  L.spots(['hotel-f93-metal-shelving'], belongings, {
    chance: 0.5,
    under: 1.3,
  });
  L.fill('hotel-loot-upstairs-bag', blend('personal-bag', 0.11));

  L.spot('hotel-f106-bar-counter', 'hotel-upstairs-bar-loot', 'bar', { chance: 0.5, under: 1.3 });

  // ---- Offices: electronics and desk things; Voltex's server room (key) one good item.
  const clerk = blend('office-desk');
  onDesk(['office-f29-metal-desk', 'office-f65-metal-desk', 'office-f84-metal-desk'], clerk);
  L.fill(
    [1, 2, 3, 4].map((n) => `office-loot-pc-${n}`),
    pc,
  );
  L.spotLoot('office-f71-executive-desk', blend('executive-desk'));
  L.fill('office-loot-partner-safe', blend('private-safe'), SAFE);
  L.spots(['office-f20-metal-shelving', 'office-f25-metal-shelving'], blend('office-desk'), {
    chance: 0.6,
    under: 1.3,
  }); // mail and parcels
  L.spots(['office-f34-metal-shelving'], blend('office-desk'), {
    chance: 0.5,
    under: 1.3,
  }); // the copy room's supplies
  // the law firm's front office: papers left on the waiting corner's table
  L.spotLoot('office-f135-coffee-table', 'documents');
  // the law firm's case files: papers being sorted on the bench
  L.spot('office-f67-packing-bench', 'office-cases-loot', 'documents', {
    at: [-0.5, 0.15],
    chance: 0.6,
    under: 1.3,
  });
  L.spot('office-f102-packing-bench', 'office-copy-loot', clerk, {
    at: [-0.5, 0.15],
    chance: 0.6,
    under: 1.3,
  });
  L.spot('office-f9-cafe-counter', 'office-cafe-loot', blend('shop-counter'), {
    at: [0.35, -0.2],
    chance: 0.6,
  });
  L.fill('office-f10-fridge-v2', mix({ groceries: 1 }, { empty: 0.4 }));
  onDesk('office-f19-metal-desk', blend('office-desk'));
  L.spot('office-f49-ops-table', 'office-f56-loot', blend('tech-desk'), { chance: 0.7 });
  L.fill(['office-loot-voltex-laptop', 'office-loot-board-laptop'], blend('tech-desk', 0.1));
  L.spot('office-f75-ops-table', 'office-f83-loot', blend('office-intel'), { chance: 0.7 });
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
  L.spots(
    ['bank-f2-teller-counter', 'bank-f3-teller-counter', 'bank-f4-teller-counter'],
    blend('bank-teller'),
    { at: [0.2, -0.2], chance: 0.5, under: 1.3 }, // the staff's side, clear of the grille
  );
  L.spots(
    ['bank-f26-cash-counting-table'],
    blend('bank-cash'),
    { at: [-0.06, 0.32], chance: 0.6, under: 0.9 }, // its front edge, clear of the machines
  );
  L.spots(['bank-f27-cash-shelf'], blend('bank-cash'), {
    chance: 0.6,
    under: 1.3,
  });
  L.fill('bank-loot-pc', pc);
  L.fill('bank-loot-staff-pack', blend('personal-bag', 0.11));
  L.fill('bank-loot-bay-toolbox', mix({ 'hand-tools': 1 }, { empty: 0.25 }));
  L.spotLoot('bank-loot-manager-desk', clerk);
  L.spot('bank-f18-metal-shelving', 'bank-f18-loot', clerk, { chance: 0.4, under: 1.3 });
  L.spot('bank-f25-cash-pallet', 'bank-f25-loot', blend('bank-cash'), {
    at: [0.3, -0.25],
    chance: 0.5,
  });
  onDesk('bank-f16-metal-desk', clerk);
  L.fill('bank-loot-manager-safe', blend('private-safe'), SAFE);
  L.spots(['bank-f48-cash-shelf', 'bank-f50-cash-shelf'], blend('bank-cash'), {
    chance: 0.6,
    under: 1.3,
  });
  L.spot('bank-f53-cash-counting-table', 'bank-f53-cash-loot', blend('bank-cash'), {
    at: [-0.06, 0.32],
    chance: 0.6,
    under: 0.9,
  });
  L.fill('bank-loot-vault-bag', blend('bank-cash', 0.06));
  L.fill(
    [
      'bank-f36-deposit-boxes',
      'bank-f37-deposit-boxes',
      'bank-f38-deposit-boxes',
      'bank-f39-deposit-boxes',
      'bank-f40-deposit-boxes',
    ],
    blend('deposit-box', 0.55),
    { kind: 'deposit-boxes', searched: 'deposit-boxes-open' },
  );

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
  L.spots(
    ['pharmacy-f11-metal-shelving', 'pharmacy-f13-metal-shelving', 'pharmacy-f14-metal-shelving'],
    blend('pharmacy'),
    { chance: 0.7, under: 1.3 },
  );
  L.spots(['pharmacy-f24-metal-shelving', 'pharmacy-f25-metal-shelving'], blend('pharmacist'), {
    chance: 0.6,
    under: 1.3,
  });
  L.spots(['pharmacy-f5-retail-gondola'], blend('pharmacy'), {
    at: [0.4, 0],
    chance: 0.5,
  });
  L.spotLoot('pharmacy-f8-till-counter', blend('pharmacy'));
  L.fill(['pharmacy-loot-stock-kit', 'pharmacy-loot-receiving-kit'], blend('pharmacist', 0.09));
  onDesk('pharmacy-f19-metal-desk', blend('pharmacist'), 0.6);

  // ---- The small shops, each its own trade.
  L.spots(
    ['liquor-f9-stock-crate', 'liquor-f15-metal-shelving', 'liquor-f18-metal-shelving'],
    'bar',
    { chance: 0.6, under: 1.3 },
  );
  L.spot('liquor-f5-bar-counter', 'liquor-f8-loot', blend('bar-back'), { chance: 0.6 });
  L.fill('liquor-loot-stock', each({ bar: 1 }, 0.1));
  L.spots(['liquor-f22-liquor-shelf'], 'bar', { at: [0, 0.2], chance: 0.6, under: 1.3 });
  // the dear bottles on the top shelf, out of reach of the counter (the same table as the
  // bottle in Port's captain's cabin), so the Hangar's secure locker is a chase on either map
  L.spot('liquor-f22-liquor-shelf', 'liquor-f22-fine-wine', 'top-shelf', {
    at: [-0.8, 0.1],
    chance: 0.3,
  });
  L.fill('liquor-loot-bag', blend('personal-bag', 0.12));
  onDesk('liquor-f16-metal-desk', blend('bar-back'));
  L.fill('liquor-f21-office-computer', pc);

  L.spotLoot('gas-f5-till-counter', blend('shop-counter'));
  L.fill('gas-f6-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }));
  L.spots(['gas-f15-workbench', 'gas-f16-metal-shelving'], blend('fuel-store'), {
    chance: 0.7,
    under: 1.3,
  });
  L.fill('gas-loot-tool-chest', blend('fuel-store', 0.06));
  L.fill('gas-loot-toolbox', blend('mechanic', 0.12));

  L.spot('restaurant-f8-bar-counter', 'restaurant-f9-loot', blend('diner'), {
    chance: 0.6,
  });
  L.fill('restaurant-f20-fridge-v2', mix({ 'fridge-food': 1 }, { empty: 0.25 }));
  L.fill('restaurant-loot-till', mix({ till: 1 }, { empty: 0.5 }));
  L.fill('restaurant-loot-freezer', mix({ 'fridge-food': 1 }, { empty: 0.25 }));
  L.spots(['restaurant-f6-diner-table', 'restaurant-f7-diner-table'], mix({ 'personal-kit': 1 }), {
    chance: 0.4,
  });
  L.spots(['restaurant-f10-metal-shelving', 'restaurant-f11-metal-shelving'], 'bar', {
    chance: 0.5,
    under: 1.3,
  });
  L.spots(['restaurant-f19-metal-shelving'], blend('diner'), {
    chance: 0.6,
    under: 1.3,
  });
  L.spots(['restaurant-f16-prep-table', 'restaurant-f24-metal-shelving'], 'diner', {
    chance: 0.5,
    under: 1.3,
  });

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
  L.spot(lm('f36-belongings-shelf'), lm('quarantine-loot'), 'high-value', {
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
  L.spots([lm('f38-lab-bench')], 'decon-samples', { chance: 0.6 });
  L.spot(lm('f39-sample-cooler'), lm('cooler-loot'), 'decon-samples', {
    at: [-0.2, 0],
    under: 1.2,
    chance: 0.5,
  });
  L.spots([lm('f40-metal-shelving')], 'decon-samples', { chance: 0.4, under: 1.3 });

  // inside the glass cases, on the felt toward the front pane (pawn-case: break it to take it)
  L.spots(['pawn-f1-pawn-case', 'pawn-f3-pawn-case'], blend('pawn-case'), {
    chance: 0.6,
    ...IN_CASE,
  });
  L.spots(
    ['pawn-f14-evidence-shelf', 'pawn-f16-evidence-shelf', 'pawn-f18-evidence-shelf'],
    blend('pawn-shelf'),
    { chance: 0.5, under: 1.3 },
  );
  // the workshop behind: what was being mended to sell
  L.spots(
    ['pawn-f20-workbench', 'pawn-f21-workbench', 'pawn-f22-metal-shelving'],
    blend('repair-bench'),
    { chance: 0.5, under: 1.3 },
  );
  L.fill('pawn-loot-cabinet', blend('pawn-shelf', 0.11));
  L.spotLoot('pawn-f26-jewelry-case', blend('pawn-case'));
  L.spotLoot('pawn-f24-till-counter', blend('pawn-shelf'));
  L.fill('pawn-loot-toolbox', blend('repair-bench', 0.12));
  L.fill('pawn-f12-wardrobe', blend('home', 0.17));
  L.fill('pawn-loot-tools', blend('tool-chest'));

  L.spots(['phone-repair-f1-pawn-case'], 'electronics', { chance: 0.6, ...IN_CASE });
  L.spots(['phone-repair-f7-workbench', 'phone-repair-f8-workbench'], 'electronics', {
    chance: 0.6,
    under: 1.3,
  });
  L.spot('phone-repair-f13-metal-shelving', 'phone-repair-f14-loot', blend('repair-bench'), {
    chance: 0.5,
    under: 1.3,
  });
  L.fill('phone-repair-f23-office-computer', pc);
  L.fill(
    ['phone-repair-loot-toolbox-1', 'phone-repair-loot-toolbox-2'],
    blend('repair-bench', 0.11),
  );

  L.spotLoot('grocery-u10-kitchen-run', blend('kitchen'));
  L.spotLoot('grocery-f12-till-counter', blend('shop-counter'));
  L.spot('grocery-f13-metal-shelving', 'grocery-f13-loot', blend('shop-shelf'), {
    chance: 0.6,
    under: 1.3,
  });
  // the storeroom upstairs
  L.spots(
    ['grocery-u29-metal-shelving', 'grocery-u34-metal-shelving', 'grocery-u37-metal-shelving'],
    blend('shop-shelf'),
    { chance: 0.5, under: 1.3 },
  );
  L.spot('grocery-u40-crate-pallet', 'grocery-u40-loot', 'groceries', { chance: 0.6 });
  L.fill('grocery-f8-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }));
  L.fill('grocery-u11-fridge-v2', mix({ 'fridge-food': 1 }, { empty: 0.4 }));
  L.fill('grocery-loot-flat-case', blend('personal-bag', 0.12));

  // ---- Garage and gas station forecourt: trunks left open. Few on purpose (the user's call):
  // open trunks were a ninth of the map's containers and its least interesting loot.
  const GARAGE_TRUNKS = [1, 7, 9, 17, 20, 26];
  L.swap(
    [
      ...GARAGE_TRUNKS.map((n) => `garage-v${n}-car`),
      ...['gas-car-1', 'yard-5-car', 'yard-18-car'],
    ],
    'car-trunk-open',
  );
  // parked nose in, their trunks to the aisle
  for (const n of GARAGE_TRUNKS) L.turn(`garage-v${n}-car`, 180);
  onDesk('garage-v30-metal-desk', blend('mechanic-desk'));

  // ---- The motor pool: the crews' kit, what the trucks run on.
  L.fill('motorpool-loot-tent-kit', each({ medical: 1 }, 0.2));
  L.fill('motorpool-loot-locker', blend('soldier-kit', 0.09));
  L.fill(['motorpool-loot-tool-chest', 'motorpool-loot-toolbox'], blend('mechanic', 0.09));
  L.spots(['motorpool-9-crate-pallet', 'motorpool-11-crate-pallet'], blend('army-stores'), {
    chance: 0.6,
  });

  // ---- Checkpoint: the guards' entry-level kit.
  L.fill('checkpoint-loot-arms', blend('armory', 0.05));
  L.spot('checkpoint-29-folding-table', 'checkpoint-29-loot', blend('army-stores'));
  L.spot('checkpoint-32-crate-pallet', 'checkpoint-32-loot', blend('army-stores'), {
    chance: 0.6,
  });

  // ---- Plaza: the army's post, the stalls.
  L.fill('plaza-loot-tent-kit', each({ medical: 1 }, 0.2));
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
      'hunting-f4-pawn-case',
      'hunting-f5-pawn-case',
      'hunting-f6-pawn-case',
      'hunting-f7-pawn-case',
    ],
    blend('gun-counter'),
    // the store's draw: every case holds something, mostly rounds, a scope in some
    // (docs/optics.md → Value and odds: a place stocks a few)
    { chance: 1, ...IN_CASE },
  );
  L.spots(
    [
      'hunting-f11-outdoor-shelf-low',
      'hunting-f12-outdoor-shelf-low',
      'hunting-f13-outdoor-shelf-low',
      'hunting-f23-retail-wall-shelf',
      'hunting-f24-retail-wall-shelf',
      'hunting-f42-retail-wall-shelf',
      'hunting-f41-boot-wall',
    ],
    blend('outdoor-shelf'),
    { chance: 0.5, under: 1.3 },
  );
  // its boards are full of stock: what's for the taking stands in front of it
  // (out far enough that a rig or a pack lying flat clears it: loot-spots-clear.test.mjs)
  L.lean('hunting-f14-store-shelf', 'hunting-f14-store-shelf-loot', blend('outdoor-shelf'), {
    chance: 0.5,
    gap: 0.4,
  });
  L.spots(['hunting-f15-camp-display'], blend('outdoor-shelf'), { chance: 0.5 });
  // the emptied gun racks: now and then a gun the army missed, cheap ones likeliest
  // (hunting-guns: civilian guns, odds falling with value), out in the aisle behind the
  // counter so a rifle lying flat clears the wall (loot-spots-clear.test.mjs)
  for (const r of ['hunting-f8-gun-rack-empty', 'hunting-f9-gun-rack-empty'])
    L.lean(r, `${r}-gun`, 'hunting-guns', { chance: 0.3, gap: 0.8 });
  // the decoys' stand is all ducks: nothing to set loot among
  // the clothing racks: a vest or a rig among the jackets
  for (const r of [
    'hunting-f20-round-rack',
    'hunting-f21-round-rack',
    'hunting-f37-round-rack',
    'hunting-f38-round-rack',
  ])
    // the mezzanine's a little likelier: the user found it bare
    L.lean(r, `${r}-rig`, 'rigs', { chance: /f3[78]/.test(r) ? 0.6 : 0.45 });
  // the mezzanine's wall shelf stocks both ends
  L.spot('hunting-f42-retail-wall-shelf', 'hunting-f42-shelf-end', blend('outdoor-shelf'), {
    at: [1, 0],
    chance: 0.5,
    under: 1.3,
  });
  L.spots(
    [
      'hunting-f28-bond-shelf',
      'hunting-f29-bond-shelf',
      'hunting-f30-bond-shelf',
      'hunting-f57-bond-shelf',
    ],
    blend('outdoor-shelf'),
    {
      chance: 0.4,
      under: 1.3,
    },
  );
  L.spotLoot('hunting-f1-till-counter', blend('shop-counter'));
  L.spotLoot('hunting-f34-issue-counter', blend('returns-counter'));
  L.spots(['hunting-f36-workbench'], blend('repair-bench'), { chance: 0.5, under: 1.3 });
  // the gunsmith's bench: scopes being fitted, parts in the drawers
  L.spots(['hunting-f45-workbench'], blend('gunsmith-bench'), {
    chance: 0.8,
    under: 1.3,
  });
  L.spots(['hunting-f46-repair-bench'], blend('gunsmith-bench'), { chance: 0.8, under: 1.3 });
  L.lean('hunting-f48-hardware-shelf', 'hunting-f48-hardware-shelf-loot', 'attachments', {
    chance: 0.8,
    gap: 0.3,
  });
  L.fill('hunting-f47-tool-chest', blend('tool-chest'));
  L.fill('hunting-f51-filing-cabinet', blend('records-cabinet'));
  // the stockroom's cabinets: the counter's stock (scopes, boxed rounds) in one, outdoor stock in the other
  // the counter's stock: boxed rounds and the odd scope (the southwest spawn's own
  // place holds as much as the southeast's museum: calder.md → Edge band and spawns)
  L.fill('hunting-f55-metal-cabinet', blend('scope-stock'));
  // and the outdoor stock: vests and packs, camping kit
  L.fill('hunting-f56-metal-cabinet', blend('outdoor-stock'));
  // the manager's office: the desks, the store's safe
  L.spots(['hunting-f58-monitor-desk'], blend('office-desk'), { chance: 0.4 });
  // the manager's desk: the computer, and what's on the desk's other end (no safe: the
  // user's note, one too many on the map)
  onDesk('hunting-f49-metal-desk', blend('office-desk'), 0.4);
  L.fill('hunting-loot-pc', pc);
  // the break room: someone's things on the table, food on the counter
  L.spots(['hunting-f52-wooden-table'], blend('personal-bag'), { chance: 0.5 });
  L.spots(['hunting-f63-kitchen-run'], 'groceries', { chance: 0.4, under: 1.3 });
  L.fill('hunting-f53-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }));

  // ---- City museum (CA-10): its worth spread over three floors (the user's call: no one
  // hot room). Paintings lean against the free walls and the crates, taken down to be packed;
  // the city's silver and coins in the cases; records where its business was done. No safe.
  for (const p of [
    'museum-f53-display-partition',
    'museum-f56-display-partition',
    'museum-f94-display-partition',
    'museum-f97-display-partition',
  ])
    for (const side of [1, -1])
      L.lean(p, `${p}-painting-${side > 0 ? 'n' : 's'}`, 'all-paintings', {
        side,
        chance: 0.1,
        gap: 0.16,
      });
  for (const p of [
    'museum-f39-painting-crate',
    'museum-f40-painting-crate',
    'museum-f41-painting-crate',
    'museum-f42-painting-crate',
    'museum-f84-painting-crate',
    'museum-f85-painting-crate',
  ])
    L.lean(p, `${p}-painting`, 'all-paintings', { chance: 0.05, gap: 0.16 });
  L.spots(
    [
      'museum-f2-museum-vitrine',
      'museum-f3-museum-vitrine',
      'museum-f60-museum-vitrine',
      'museum-f61-museum-vitrine',
      'museum-f62-museum-vitrine',
      'museum-f63-museum-vitrine',
      'museum-f65-museum-vitrine',
    ],
    blend('museum-case'),
    // inside, on the felt under the glass, not on the lid
    { chance: 0.3, under: 1 },
  );
  // the history hall's bench: a visitor's things left behind, so the hall isn't empty half
  // the time (the press has no clear surface). Not papers: the museum's are in its archive,
  // library and offices
  L.spot('museum-f12-mall-bench', 'museum-hall-bench-spot', blend('personal-bag'), { chance: 0.4 });
  // the paintings gallery's bench too: the user found the gallery bare
  L.spot('museum-f59-mall-bench', 'museum-gallery-bench-spot', blend('personal-bag'), {
    chance: 0.4,
  });
  // the galleries' side tables, the visitors' bags and an appraiser's case
  L.spots(L.ids(/^museum-f\d+-console-table$/), 'gallery-papers', { at: [0.3, 0], chance: 0.5 });
  L.fill(['museum-loot-gallery-pack', 'museum-loot-masters-pack'], blend('personal-bag', 0.11));
  L.fill('museum-loot-masters-laptop', blend('tech-desk', 0.1));
  L.fill('museum-loot-gallery-case', mix({ 'gallery-papers': 1 }));
  L.spots(
    ['museum-f64-plan-rack', 'museum-f71-metal-shelving', 'museum-f72-metal-shelving'],
    'documents',
    {
      chance: 0.3,
      under: 1.3,
    },
  );
  L.spots(
    ['museum-f81-bond-shelf', 'museum-f82-bond-shelf', 'museum-f83-bond-shelf'],
    'craftwork',
    {
      chance: 0.3,
      under: 1.3,
    },
  );
  L.spots(['museum-f76-conservation-table', 'museum-f77-conservation-table'], 'craftwork-fine', {
    chance: 0.1,
    under: 1.3,
  });
  L.spots(['museum-f69-bookcase-tall', 'museum-f117-bookcase-tall'], 'documents', {
    chance: 0.4,
    under: 1.3,
  });
  // the library split (the user's note): papers on the reading room's tables, and the rare
  // books room's old volumes, its glass cases a manuscript's and a fine piece's (inside, on
  // the felt)
  L.spots(['museum-f119-wooden-table', 'museum-reading-table-2'], 'documents', { chance: 0.5 });
  L.spots(['museum-f118-bookcase-tall'], 'gallery-papers', { chance: 0.4, under: 1.3 });
  L.spots(['museum-rare-case-1'], 'gallery-papers', { chance: 0.5, under: 1 });
  L.spots(['museum-rare-case-2'], 'craftwork-fine', { chance: 0.5, under: 1 });
  // the shop: its shelves, and the boxed stock on the display between them (the user found
  // the shop bare)
  L.spots(['museum-f37-carton-display'], 'craftwork', { chance: 0.4 });
  L.spots(['museum-f35-gift-shop-shelf', 'museum-f36-gift-shop-shelf'], 'craftwork', {
    chance: 0.55,
    under: 1.3,
  });
  L.spotLoot('museum-f13-reception-desk', blend('service-counter'));
  // the shop's till: a register and the clerk's things, no groceries
  L.spotLoot('museum-f34-till-counter', blend('service-counter'));
  L.spotLoot('museum-f26-monitor-desk', blend('office-desk'));
  L.fill('museum-f29-metal-cabinet', blend('office-desk', 0.2));
  // the collection store's cabinet: lesser pieces, like the shelves beside it
  L.fill('museum-f80-metal-cabinet', blend('museum-crate', 0.2));
  L.fill('museum-f43-freight-crate', blend('museum-crate', 0.3));
  L.spotLoot('museum-f67-desk', blend('office-desk'));
  // the archive: the city's records on the plan chest, papers on the reading table's free end
  L.spots(L.ids(/^museum-f\d+-plan-chest$/), blend('records-cabinet'), { chance: 0.6 });
  L.spots(L.ids(/^museum-f\d+-archive-reading-table$/), 'documents', {
    at: [0.6, 0.2],
    chance: 0.5,
  });
  L.spotLoot('museum-f111-executive-desk', blend('executive-desk'));
  // the office's filing cabinet holds files, like any other
  L.fill('museum-f70-filing-cabinet', blend('records-cabinet'));
  L.spot('museum-f102-conference-table', 'museum-board-spot', 'documents', { chance: 0.5 });

  // Freight where goods come in (the user's call): the loading docks' pallets roll
  // `freight-floor`, a shop's stock room or receiving `stock-room`. They carry the shuttle
  // robot and the industrial mythics, which lie only at freight spots (looting.md).
  L.spots(
    [
      'market-f51-crate-pallet',
      'market-f53-wood-pallet-boxes',
      'hotel-f42-wood-pallet-boxes',
      'hotel-f45-crate-pallet',
    ],
    blend('freight-floor'),
    { chance: 0.5 },
  );
  L.spots(
    [
      'pharmacy-f26-crate-pallet',
      'liquor-f11-crate-pallet',
      'grocery-u38-crate-pallet',
      'phone-repair-f22-stock-cartons',
      'hunting-f31-stock-crate',
    ],
    blend('stock-room'),
    { chance: 0.5 },
  );

  L.done('calder');
}
