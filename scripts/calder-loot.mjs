// Calder's loot pass (CA-7): the pieces that hold its loot, and what each place's containers
// and loose spots roll, to docs/features/maps/calder.md → Loot by place. Run by gen-calder
// last, over the built nodes by id, through the map kit (mapkit/loot-pass.mjs).
import { SAFE, each, lootPass, mix } from './mapkit/loot-pass.mjs';
import { group, prefab, r2 } from './mapkit/nodes.mjs';

/** The locked rooms' keys; each lies loose at one of three spots its holders would use. */
export const COMMAND_KEY = 'hotel-command-key';
export const VOLTEX_KEY = 'voltex-server-key';
export const DEPOSIT_KEY = 'bank-deposit-key';

/** A desk's top, over its floor. */
const DESK = 0.76;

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
  ['office', 'pc-1', 'office-computer', 'office-f27-metal-desk', 174.2, 202, 0, DESK],
  ['office', 'pc-2', 'office-computer', 'office-f59-metal-desk', 148.8, 199, 180, DESK],
  ['office', 'pc-3', 'office-computer', 'office-f81-metal-desk', 155.7, 225.4, -90, DESK],
  ['office', 'pc-4', 'office-computer', 'office-f88-metal-desk', 167.1, 225.4, 90, DESK],
  ['office', 'server-1', 'loot-server', 'office-f48-ops-table', 174.4, 196.4, 0],
  ['office', 'server-2', 'loot-server', 'office-f48-ops-table', 178.6, 196.4, 0],
  ['office', 'server-3', 'loot-server', 'office-f48-ops-table', 179.4, 217, -90],
  ['office', 'partner-safe', 'office-safe', 'office-f48-ops-table', 140.8, 227.3, 180],
  ['office', 'voltex-laptop', 'laptop-bag', 'office-f48-ops-table', 163.1, 200.2, 0],
  ['office', 'board-laptop', 'laptop-bag', 'office-f48-ops-table', 179.2, 219.2, 180],
  ['office', 'archive-toolbox', 'toolbox', 'office-f67-metal-shelving', 144, 221.4, 180],
  ['office', 'archive-files', 'filing-cabinet', 'office-f67-metal-shelving', 144.5, 217.3, -90],
  // Bank
  // the bank's safe, in the locked deposit room (the user's call)
  ['bank', 'manager-safe', 'office-safe', 'bank-f36-deposit-boxes', 119.4, 161.5, 180],
  ['bank', 'pc', 'office-computer', 'bank-f13-metal-desk', 104.4, 144.4, 90, DESK],
  ['bank', 'bay-toolbox', 'toolbox', 'bank-f24-armored-van', 123.55, 144.4, -90],
  ['bank', 'staff-pack', 'loot-backpack', 'bank-f28-folding-table-set', 126.4, 166.5, 20],
  ['bank', 'vault-bag', 'duffle-bag', 'bank-f36-deposit-boxes', 122.4, 153.6, 60],
  ['bank', 'manager-desk', 'executive-desk', 'bank-f18-metal-shelving', 116, 171.6, 180],
  ['bank', 'manager-files', 'filing-cabinet', 'bank-f18-metal-shelving', 113.6, 173.5, 180],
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
  // the motor pool's tent: a warehouse robot off a convoy, at the back clear of the crews' kit
  // (the user's call; looting.md)
  ['motorpool-tent-robot', 'warehouse-robotics', 'motorpool-15-army-tent', 204.6, 211.1, 0.2],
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
    ...GROUND_SPOTS.map(([id, lootTable, floor, x, z, chance]) => ({
      type: 'lootSpawn',
      id,
      pos: [x, r2(floorOf(floor) + 0.02), z],
      lootTable,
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
  const pc = mix({ 'computer-parts-basic': 1, electronics: 0.2 }, { empty: 0.05 });
  const key = (id, spots) =>
    spots.forEach((s, k) => L.spot(s, `${id}-spot-${k + 1}`, id, { chance: 0.5, oneOf: id }));

  // ---- Hotel: the evacuees' papers and things; the command room (key) intel and kit.
  const belongings = mix({ 'personal-kit': 1, household: 0.6, documents: 0.2 });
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
    mix({ electronics: 1, 'personal-kit': 0.8, documents: 0.2, medical: 0.2 }),
  );
  L.fill(
    [
      'hotel-loot-lobby-case',
      'hotel-loot-waiting-case-1',
      'hotel-loot-waiting-case-2',
      'hotel-loot-bag-room-case-1',
      'hotel-loot-bag-room-case-2',
    ],
    each({ 'personal-kit': 1, household: 0.5, documents: 0.2, craftwork: 0.15 }, 0.2),
  );
  L.fill(
    ['hotel-loot-hall-bag-1', 'hotel-loot-hall-bag-2'],
    each({ 'personal-kit': 1, household: 0.6, medical: 0.3 }, 0.2),
  );
  L.fill('hotel-f39-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }));
  L.spots(['hotel-f55-bar-counter', 'hotel-f62-metal-shelving'], 'bar', {
    chance: 0.5,
    under: 1.3,
  });
  L.fill(
    ['hotel-loot-bunk-locker-1', 'hotel-loot-bunk-locker-2'],
    each({ rigs: 0.5, 'personal-kit': 1, ammo: 0.4 }, 0.3),
  );
  L.swap(['hotel-f91-server-rack', 'hotel-f67-server-rack'], 'loot-server');
  L.fill('hotel-f91-server-rack', mix({ electronics: 1, 'military-tech': 0.15 }));
  tables(['hotel-f90-folding-table-set'], mix({ electronics: 1, ammo: 0.4 }));
  L.fill('hotel-loot-command-safe', mix({ 'command-safe': 1 }), SAFE);
  // the filing cabinets keep their drawers' own mix
  L.spot('hotel-f66-ops-table', 'hotel-f70-loot', 'intel');
  tables(['hotel-f69-folding-table-set'], mix({ intel: 1, electronics: 1 }));
  onDesk('hotel-f71-metal-desk', mix({ intel: 1, 'military-tech': 0.5, attachments: 0.4 }), 0.9);
  L.fill('hotel-f67-server-rack', mix({ 'military-tech': 0.6, electronics: 1 }));
  L.fill('hotel-loot-command-arms', each({ attachments: 1, weapons: 0.3, ammo: 0.6 }, 0.1));
  L.fill('hotel-loot-post-arms', each({ attachments: 0.8, ammo: 1, weapons: 0.25 }, 0.1));
  // rare finds on the command room's side table, behind its key
  L.spot('hotel-command-folding-table', 'hotel-command-gold-bar', 'gold-bar', {
    at: [-0.5, 0],
    chance: 0.08,
  });
  L.spot('hotel-command-folding-table', 'hotel-command-launch-protocols', 'launch-protocols', {
    at: [0.5, 0],
    chance: 0.05,
  });

  // the registration hall upstairs: what the queue and the shelves were left with
  L.spots(['hotel-f93-metal-shelving'], belongings, {
    chance: 0.5,
    under: 1.3,
  });
  L.fill('hotel-loot-upstairs-bag', each({ 'personal-kit': 1, household: 0.6 }, 0.2));

  L.spot('hotel-f106-bar-counter', 'hotel-upstairs-bar-loot', 'bar', { chance: 0.5, under: 1.3 });

  // ---- Offices: electronics and desk things; Voltex's server room (key) one good item.
  const clerk = mix({ electronics: 1, household: 0.8, documents: 0.2 });
  onDesk(['office-f29-metal-desk', 'office-f65-metal-desk', 'office-f84-metal-desk'], clerk);
  L.fill(
    [1, 2, 3, 4].map((n) => `office-loot-pc-${n}`),
    pc,
  );
  L.spotLoot('office-f71-executive-desk', mix({ electronics: 1, documents: 0.3, luxuries: 0.15 }));
  L.fill(
    'office-loot-partner-safe',
    each({ keepsakes: 0.7, documents: 0.5, till: 0.4 }, 0.2),
    SAFE,
  );
  L.spots(
    ['office-f20-metal-shelving', 'office-f25-metal-shelving'],
    mix({ household: 1, electronics: 0.8 }),
    { chance: 0.6, under: 1.3 },
  ); // mail and parcels
  L.spots(
    ['office-f34-metal-shelving', 'office-f68-metal-shelving'],
    mix({ household: 1, electronics: 0.8, documents: 0.2 }),
    { chance: 0.5, under: 1.3 },
  ); // the copy room's supplies, the archive's boxes
  L.spot('office-f102-packing-bench', 'office-copy-loot', clerk, {
    at: [-0.5, 0.15],
    chance: 0.6,
    under: 1.3,
  });
  L.spot('office-f9-cafe-counter', 'office-cafe-loot', mix({ groceries: 1, till: 0.4 }), {
    at: [0.35, -0.2],
    chance: 0.6,
  });
  L.fill('office-f10-fridge-v2', mix({ groceries: 1 }, { empty: 0.4 }));
  onDesk('office-f19-metal-desk', mix({ electronics: 1, ammo: 0.4 }));
  L.spot(
    'office-f49-ops-table',
    'office-f56-loot',
    mix({ electronics: 1, 'computer-parts-basic': 0.6 }),
    { chance: 0.7 },
  );
  L.fill(
    ['office-loot-voltex-laptop', 'office-loot-board-laptop'],
    mix({ electronics: 1, 'computer-parts-basic': 0.6, documents: 0.2 }, { empty: 0.2 }),
  );
  L.spot(
    'office-f75-ops-table',
    'office-f83-loot',
    mix({ electronics: 1, documents: 0.5, intel: 0.15 }),
    { chance: 0.7 },
  );
  L.fill(
    'office-loot-server-1',
    each({ 'computer-parts-highend': 1, 'legendary-electronics': 0.12 }),
  );
  // the boardroom's, outside the locked room
  L.fill(
    'office-loot-server-3',
    mix({ 'computer-parts-basic': 1, 'computer-parts-highend': 0.25 }),
  );
  L.fill('office-loot-server-2', mix({ 'computer-parts-highend': 1, 'computer-parts-basic': 1 }));

  // ---- Bank: customers' things and a little cash; the safe deposit room (key) the map's best
  // single room, sometimes a legendary, but the bank as a whole under the hotel and offices.
  L.spots(
    ['bank-f2-teller-counter', 'bank-f3-teller-counter', 'bank-f4-teller-counter'],
    mix({ 'personal-kit': 1, electronics: 0.6, till: 0.4 }),
    { at: [0.2, -0.2], chance: 0.5, under: 1.3 }, // the staff's side, clear of the grille
  );
  L.spots(
    ['bank-f26-cash-counting-table'],
    mix({ electronics: 1, craftwork: 0.6, till: 0.8 }),
    { at: [-0.06, 0.32], chance: 0.6, under: 0.9 }, // its front edge, clear of the machines
  );
  L.spots(['bank-f27-cash-shelf'], mix({ electronics: 1, craftwork: 0.6, till: 0.8 }), {
    chance: 0.6,
    under: 1.3,
  });
  L.fill('bank-loot-pc', pc);
  L.fill('bank-loot-staff-pack', each({ 'personal-kit': 1, household: 0.6 }, 0.2));
  L.fill('bank-loot-bay-toolbox', mix({ 'hand-tools': 1 }, { empty: 0.25 }));
  L.spotLoot('bank-loot-manager-desk', clerk);
  L.spot('bank-f18-metal-shelving', 'bank-f18-loot', clerk, { chance: 0.4, under: 1.3 });
  L.spot('bank-f25-cash-pallet', 'bank-f25-loot', mix({ craftwork: 0.5, till: 1 }), {
    at: [0.3, -0.25],
    chance: 0.5,
  });
  onDesk('bank-f16-metal-desk', clerk);
  L.fill('bank-loot-manager-safe', each({ keepsakes: 1, valuables: 0.35 }), SAFE);
  L.spots(['bank-f48-cash-shelf', 'bank-f50-cash-shelf'], mix({ craftwork: 1, till: 0.6 }), {
    chance: 0.6,
    under: 1.3,
  });
  L.spot('bank-f53-cash-counting-table', 'bank-f53-cash-loot', mix({ craftwork: 1, till: 0.6 }), {
    at: [-0.06, 0.32],
    chance: 0.6,
    under: 0.9,
  });
  L.fill('bank-loot-vault-bag', each({ craftwork: 0.6, 'personal-kit': 0.5, till: 0.4 }, 0.1));
  L.fill(
    [
      'bank-f36-deposit-boxes',
      'bank-f37-deposit-boxes',
      'bank-f38-deposit-boxes',
      'bank-f39-deposit-boxes',
      'bank-f40-deposit-boxes',
    ],
    each({ keepsakes: 1, 'craftwork-fine': 0.06 }, 1.3),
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
  L.spots(
    ['market-f16-checkout-lane', 'market-f19-checkout-lane'],
    mix({ groceries: 1, till: 0.4 }),
    {
      chance: 0.5,
      under: 1.3,
    },
  );
  tables(
    ['market-f37-folding-table-set', 'market-f38-folding-table-set'],
    mix({ medical: 1, electronics: 0.7, 'personal-kit': 0.5 }),
  );
  L.fill('market-loot-aid-kit-2', each({ medical: 1, 'personal-kit': 0.4 }, 0.2));
  L.spots(
    [
      'market-f56-metal-shelving',
      'market-f64-metal-shelving',
      'market-f71-metal-shelving',
      'market-f77-metal-shelving',
    ],
    mix({ household: 1, groceries: 0.6 }),
    { chance: 0.6, under: 1.3 },
  );
  L.fill('market-loot-staff-cabinet', each({ household: 1, groceries: 0.5, medical: 0.3 }, 0.2));
  L.fill('market-loot-pc', pc);
  L.fill(
    ['market-loot-queue-case', 'market-loot-queue-bag'],
    each({ 'personal-kit': 1, household: 0.6 }, 0.2),
  );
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
    mix({ 'medicine-cabinet': 1, medical: 0.6 }),
    { chance: 0.7, under: 1.3 },
  );
  L.spots(
    ['pharmacy-f24-metal-shelving', 'pharmacy-f25-metal-shelving'],
    mix({ 'medical-loot': 1, household: 0.5 }),
    {
      chance: 0.6,
      under: 1.3,
    },
  );
  L.spots(['pharmacy-f5-retail-gondola'], mix({ 'medicine-cabinet': 1, household: 0.8 }), {
    at: [0.4, 0],
    chance: 0.5,
  });
  L.spotLoot('pharmacy-f8-till-counter', mix({ 'medicine-cabinet': 1, till: 0.4 }));
  L.fill(
    ['pharmacy-loot-stock-kit', 'pharmacy-loot-receiving-kit'],
    each({ medical: 1, 'medical-loot': 0.5 }, 0.15),
  );
  onDesk('pharmacy-f19-metal-desk', mix({ 'medical-loot': 1, household: 0.4 }), 0.6);

  // ---- The small shops, each its own trade.
  L.spots(
    ['liquor-f9-stock-crate', 'liquor-f15-metal-shelving', 'liquor-f18-metal-shelving'],
    'bar',
    { chance: 0.6, under: 1.3 },
  );
  L.spot('liquor-f5-bar-counter', 'liquor-f8-loot', mix({ bar: 1, till: 0.4 }), { chance: 0.6 });
  L.fill('liquor-loot-stock', each({ bar: 1 }, 0.1));
  L.spots(['liquor-f22-liquor-shelf'], 'bar', { at: [0, 0.2], chance: 0.6, under: 1.3 });
  L.fill('liquor-loot-bag', each({ 'personal-kit': 1, bar: 0.5 }, 0.2));
  onDesk('liquor-f16-metal-desk', mix({ till: 0.6, household: 1 }));
  L.fill('liquor-f21-office-computer', pc);

  L.spotLoot('gas-f5-till-counter', mix({ groceries: 1, till: 0.4 }));
  L.fill('gas-f6-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }));
  L.spots(
    ['gas-f15-workbench', 'gas-f16-metal-shelving'],
    mix({ 'port-fuel': 1, 'depot-mechanic': 0.5 }),
    {
      chance: 0.7,
      under: 1.3,
    },
  );
  L.fill('gas-loot-tool-chest', each({ 'depot-mechanic': 1, 'port-fuel': 0.6 }, 0.1));
  L.fill('gas-loot-toolbox', mix({ 'depot-mechanic': 1, 'hand-tools': 0.5 }, { empty: 0.2 }));

  L.spot('restaurant-f8-bar-counter', 'restaurant-f9-loot', mix({ diner: 1, till: 0.4 }), {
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
  L.spots(['restaurant-f19-metal-shelving'], mix({ diner: 1, household: 0.3 }), {
    chance: 0.6,
    under: 1.3,
  });
  L.spots(['restaurant-f16-prep-table', 'restaurant-f24-metal-shelving'], 'diner', {
    chance: 0.5,
    under: 1.3,
  });

  L.spots(
    [
      'laundromat-f12-folding-table',
      'laundromat-f21-metal-shelving',
      'laundromat-f23-metal-shelving',
    ],
    mix({ household: 1, 'personal-kit': 0.5 }),
    {
      chance: 0.6,
      under: 1.3,
    },
  );

  L.spots(['pawn-f1-pawn-case', 'pawn-f3-pawn-case'], mix({ craftwork: 1, jewelry: 0.08 }), {
    chance: 0.6,
    under: 1.3,
  });
  L.spots(
    ['pawn-f14-evidence-shelf', 'pawn-f16-evidence-shelf', 'pawn-f18-evidence-shelf'],
    mix({ craftwork: 1, electronics: 0.4, 'power-tools': 0.4 }),
    { chance: 0.5, under: 1.3 },
  );
  // the workshop behind: what was being mended to sell
  L.spots(
    ['pawn-f20-workbench', 'pawn-f21-workbench', 'pawn-f22-metal-shelving'],
    mix({ electronics: 1, 'hand-tools': 0.8, 'power-tools': 0.3 }),
    { chance: 0.5, under: 1.3 },
  );
  L.fill('pawn-loot-cabinet', mix({ craftwork: 1, 'hand-tools': 0.6 }, { empty: 0.2 }));
  L.spotLoot('pawn-f26-jewelry-case', mix({ jewelry: 0.4, craftwork: 1 }));
  L.spotLoot('pawn-f24-till-counter', mix({ craftwork: 1, electronics: 0.5, till: 0.4 }));
  L.fill('pawn-loot-toolbox', mix({ 'hand-tools': 1, electronics: 0.5 }, { empty: 0.2 }));
  L.fill('pawn-f12-wardrobe', mix({ craftwork: 1, household: 1 }, { empty: 0.4 }));
  L.fill('pawn-loot-tools', each({ 'power-tools': 0.5, 'hand-tools': 0.6, craftwork: 0.5 }, 0.2));

  L.spots(
    ['phone-repair-f1-pawn-case', 'phone-repair-f7-workbench', 'phone-repair-f8-workbench'],
    'electronics',
    {
      chance: 0.6,
      under: 1.3,
    },
  );
  L.spot(
    'phone-repair-f13-metal-shelving',
    'phone-repair-f14-loot',
    mix({ electronics: 1, 'pc-parts': 0.3 }),
    {
      chance: 0.5,
      under: 1.3,
    },
  );
  L.fill('phone-repair-f23-office-computer', pc);
  L.fill(
    ['phone-repair-loot-toolbox-1', 'phone-repair-loot-toolbox-2'],
    mix({ 'hand-tools': 1, electronics: 0.6 }, { empty: 0.2 }),
  );

  L.spotLoot('grocery-u10-kitchen-run', mix({ household: 1, 'fridge-food': 0.3 }));
  L.spotLoot('grocery-f12-till-counter', mix({ groceries: 1, till: 0.4 }));
  L.spot('grocery-f13-metal-shelving', 'grocery-f13-loot', mix({ household: 1, groceries: 1 }), {
    chance: 0.6,
    under: 1.3,
  });
  // the storeroom upstairs
  L.spots(
    ['grocery-u29-metal-shelving', 'grocery-u34-metal-shelving', 'grocery-u37-metal-shelving'],
    mix({ groceries: 1, household: 0.8 }),
    { chance: 0.5, under: 1.3 },
  );
  L.spot('grocery-u40-crate-pallet', 'grocery-u40-loot', 'groceries', { chance: 0.6 });
  L.fill('grocery-f8-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }));
  L.fill('grocery-u11-fridge-v2', mix({ 'fridge-home': 1 }, { empty: 0.4 }));
  L.fill('grocery-loot-flat-case', each({ 'personal-kit': 1, household: 0.5 }, 0.2));

  // ---- Garage and gas station forecourt: trunks left open.
  L.swap(
    [
      ...[1, 4, 7, 9, 12, 17, 20, 22, 26].map((n) => `garage-v${n}-car`),
      ...['gas-car-1', 'gas-f12-car', 'yard-5-car', 'yard-9-car', 'yard-18-car'],
    ],
    'car-trunk-open',
  );
  // parked nose in, their trunks to the aisle
  for (const n of [1, 4, 7, 9, 12, 17, 20, 22, 26]) L.turn(`garage-v${n}-car`, 180);
  onDesk('garage-v30-metal-desk', mix({ till: 0.4, household: 1 }));

  // ---- The motor pool: the crews' kit, what the trucks run on.
  L.fill('motorpool-loot-tent-kit', each({ medical: 1 }, 0.2));
  L.fill('motorpool-loot-locker', each({ rigs: 0.6, 'personal-kit': 1, ammo: 0.5 }, 0.2));
  L.fill(
    ['motorpool-loot-tool-chest', 'motorpool-loot-toolbox'],
    mix({ 'depot-mechanic': 1, 'port-fuel': 0.6, 'hand-tools': 0.4 }, { empty: 0.2 }),
  );
  L.spots(
    ['motorpool-9-crate-pallet', 'motorpool-11-crate-pallet'],
    mix({ groceries: 1, ammo: 0.4 }),
    {
      chance: 0.6,
    },
  );

  // ---- Checkpoint: the guards' entry-level kit.
  L.fill('checkpoint-loot-arms', each({ weapons: 0.5, attachments: 0.4, ammo: 1 }, 0.1));
  L.spot(
    'checkpoint-29-folding-table',
    'checkpoint-29-loot',
    mix({ ammo: 1, rigs: 0.6, medical: 0.4 }),
  );
  L.spot('checkpoint-32-crate-pallet', 'checkpoint-32-loot', mix({ rigs: 1, ammo: 1 }), {
    chance: 0.6,
  });

  // ---- Plaza: the army's post, the stalls.
  L.fill('plaza-loot-tent-kit', each({ medical: 1 }, 0.2));
  L.fill('plaza-loot-tent-bag', each({ 'personal-kit': 1, rigs: 0.4 }, 0.2));
  tables(['plaza-desk-1'], mix({ electronics: 1, 'personal-kit': 1, documents: 0.2 }));
  L.spots(['plaza-food-stand-1', 'plaza-food-stand-3'], mix({ groceries: 1, till: 0.3 }), {
    chance: 0.6,
    at: [0.35, 0.55],
    under: 1.3,
  });
  L.spot(
    'plaza-umbrella-table-2',
    'plaza-umbrella-table-2-loot',
    mix({ 'personal-kit': 1, groceries: 1 }),
    {
      chance: 0.4,
      at: [0.35, 0],
      under: 1.3,
    },
  );

  // ---- Ball court: one bag.
  L.fill('court-loot-bag', each({ 'personal-kit': 1, household: 0.6 }, 0.25));

  // ---- Bus lot: what the evacuees dropped.
  L.fill(
    ['bus-lot-loot-case-1', 'bus-lot-loot-case-2', 'bus-lot-loot-bag-1', 'bus-lot-loot-bag-2'],
    each({ 'personal-kit': 1, household: 0.6 }, 0.25),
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

  // ---- The locked rooms' keys.
  key(COMMAND_KEY, ['hotel-f1-reception-desk', 'checkpoint-29-folding-table', 'plaza-desk-2']);
  key(VOLTEX_KEY, ['office-f16-console-bank', 'office-f3-reception-desk', 'office-f48-ops-table']);
  key(DEPOSIT_KEY, ['bank-f16-metal-desk', 'bank-f32-reception-desk', 'bank-f35-metal-desk']);

  L.done('calder');
}
