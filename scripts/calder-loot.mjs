// Calder's loot pass (CA-7): the pieces that hold its loot, and what each place's containers
// and loose spots roll, to docs/features/maps/calder.md → Loot by place. Run by gen-calder
// last, over the built nodes by id, through the map kit (mapkit/loot-pass.mjs).
import { SAFE, each, lootPass, mix } from './mapkit/loot-pass.mjs';
import { group, prefab, r2 } from './mapkit/nodes.mjs';

/** The locked rooms' keys; each lies loose at one of three spots its holders would use. */
export const COMMAND_KEY = 'hotel-command-key';
export const VOLTEX_KEY = 'voltex-server-key';
export const DEPOSIT_KEY = 'bank-deposit-key';

/**
 * Containers the builders don't place: [place, name, prefab, floor, x, z, yaw?]. They stand
 * on the floor of the placed piece named by `floor`. Fronts face +z at yaw 0.
 */
const PIECES = [
  // Hotel: the evacuees' bags, the command post's records and rounds
  ['hotel', 'lobby-case', 'suitcase', 'hotel-f1-reception-desk', 180.2, 85.4, 20],
  ['hotel', 'hall-bag-1', 'duffle-bag', 'hotel-f1-reception-desk', 160.8, 107, 90],
  ['hotel', 'hall-bag-2', 'duffle-bag', 'hotel-f1-reception-desk', 174.8, 108.6, -90],
  ['hotel', 'bag-room-case-1', 'suitcase', 'hotel-f1-reception-desk', 207.2, 102.4, 70],
  ['hotel', 'bag-room-case-2', 'suitcase', 'hotel-f1-reception-desk', 210.6, 106.6, -30],
  ['hotel', 'command-safe', 'office-safe', 'hotel-f70-ops-table', 168.4, 95.4, 180],
  ['hotel', 'command-files', 'filing-cabinet', 'hotel-f70-ops-table', 166.9, 95.5, 180],
  ['hotel', 'command-ammo', 'ammo-crate', 'hotel-f70-ops-table', 169.2, 84.8, 0],
  ['hotel', 'bunk-locker-1', 'footlocker', 'hotel-f70-ops-table', 195.6, 84.6, 0],
  ['hotel', 'bunk-locker-2', 'footlocker', 'hotel-f70-ops-table', 201, 84.6, 0],
  // Offices
  ['office', 'insurance-files', 'filing-cabinet', 'office-f28-metal-desk', 171.5, 200.5, 90],
  ['office', 'archive-files-1', 'filing-cabinet', 'office-f55-ops-table', 140.6, 219.6, 90],
  ['office', 'archive-files-2', 'filing-cabinet', 'office-f55-ops-table', 140.6, 220.5, 90],
  ['office', 'partner-safe', 'office-safe', 'office-f55-ops-table', 143.6, 227.3, 180],
  ['office', 'voltex-laptop', 'laptop-bag', 'office-f55-ops-table', 157, 207.2, 180],
  ['office', 'board-laptop', 'laptop-bag', 'office-f55-ops-table', 179.2, 219.2, 180],
  // Bank
  ['bank', 'manager-safe', 'office-safe', 'bank-f13-metal-desk', 117.5, 173.3, 180],
  ['bank', 'loan-files', 'filing-cabinet', 'bank-f13-metal-desk', 108.2, 173.4, 180],
  ['bank', 'vault-bag', 'duffle-bag', 'bank-f46-deposit-boxes', 122.4, 153.6, 60],
  // Supermarket
  ['market', 'cash-safe', 'office-safe', 'market-f68-metal-desk', 229, 102.6, 90],
  ['market', 'aid-kit-1', 'medical-crate', 'market-f68-metal-desk', 253.2, 95, 0],
  ['market', 'aid-kit-2', 'medical-crate', 'market-f68-metal-desk', 241.6, 94.9, 0],
  // Pharmacy
  ['pharmacy', 'stock-kit', 'medical-crate', 'pharmacy-f17-metal-desk', 53, 128.6, 0],
  ['pharmacy', 'receiving-kit', 'medical-crate', 'pharmacy-f17-metal-desk', 57.4, 121.6, 0],
  ['pharmacy', 'wall-cabinet-1', 'medicine-cabinet', 'pharmacy-f17-metal-desk', 50.4, 110.12, 0],
  ['pharmacy', 'wall-cabinet-2', 'medicine-cabinet', 'pharmacy-f17-metal-desk', 51, 109.88, 180],
  ['pharmacy', 'cart', 'crash-cart', 'pharmacy-f17-metal-desk', 55.3, 111.6, -90],
  // Liquor store, gas station, pawn shop
  ['liquor', 'safe', 'office-safe', 'liquor-f19-metal-desk', 227.2, 65.3, 180],
  ['gas', 'tool-chest', 'tool-chest', 'gas-f15-workbench', 322.4, 65.5, 180],
  ['gas', 'toolbox', 'toolbox', 'gas-f15-workbench', 316.4, 51.2, 0],
  ['pawn', 'safe', 'office-safe', 'pawn-f1-pawn-case', 43.3, 177, 180],
  // Corner grocery's flat
  ['grocery', 'flat-case', 'suitcase', 'grocery-u1-bed-double', 183.6, 41, 0],
  // Subway: lost property, the newsstand, the police post
  ['subway', 'lost-case-1', 'suitcase', 'subway-lost-property', 169.6, 149.4, 15],
  ['subway', 'lost-case-2', 'suitcase', 'subway-lost-property', 176.6, 149.2, -20],
  ['subway', 'lost-bag', 'duffle-bag', 'subway-lost-property', 176.6, 152.8, 40],
  ['subway', 'police-locker', 'footlocker', 'subway-police-booth', 247.6, 148.8, 0],
  ['subway', 'police-ammo', 'ammo-crate', 'subway-police-booth', 254.4, 148.9, 0],
  // Inner checkpoint: the rounds and one crate of arms, by its tents
  ['checkpoint', 'arms', 'weapon-crate', 'checkpoint-26-tent-shelter', 131.6, 125.8, 43],
  ['checkpoint', 'ammo', 'ammo-crate', 'checkpoint-27-tent-shelter', 132.4, 121.4, -137],
  // The plaza's army tents
  ['plaza', 'tent-kit', 'medical-crate', 'plaza-tent-1', 159.5, 128.9, 0],
  ['plaza', 'tent-bag', 'duffle-bag', 'plaza-tent-2', 167.2, 131.6, 30],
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
export function lootFurniture(nodes) {
  const floors = new Map();
  const walk = (list) => {
    for (const n of list) {
      if (n.id !== undefined && n.pos) floors.set(n.id, n.pos[1]);
      if (n.nodes) walk(n.nodes);
    }
  };
  walk(nodes);
  return group(
    'Loot furniture',
    PIECES.map(([place, name, kind, floor, x, z, yaw]) => {
      if (!floors.has(floor)) throw new Error(`calder-loot: no node '${floor}'`);
      return prefab(
        kind,
        x,
        z,
        { id: `${place}-loot-${name}`, ...(yaw ? { yaw } : {}) },
        r2(floors.get(floor)),
      );
    }),
  );
}

/** Calder's loot, place by place (the order of the doc's table). */
export function calderLoot(nodes, lib, prefabs) {
  const L = lootPass(nodes, lib, prefabs);
  const desk = { kind: 'desk' };
  const fridge = { kind: 'fridge' };
  const key = (id, spots) =>
    spots.forEach((s, k) => L.spot(s, `${id}-spot-${k + 1}`, id, { chance: 0.5, oneOf: id }));

  // ---- Hotel: the evacuees' papers and things; the command room (key) intel and kit.
  const belongings = mix({ 'personal-kit': 1, household: 0.6, documents: 0.2 });
  L.spots(
    ['hotel-f2-luggage-cart', 'hotel-f46-luggage-cart', 'hotel-f54-luggage-cart'],
    belongings,
    { chance: 0.6 },
  );
  L.spots(['hotel-f51-metal-shelving', 'hotel-f53-metal-shelving'], belongings, {
    chance: 0.6,
    under: 1.3,
  });
  L.spots(
    ['hotel-f17-folding-table-set', 'hotel-f18-folding-table-set', 'hotel-f23-folding-table-set'],
    mix({ 'personal-kit': 1, documents: 0.4, medical: 0.4 }),
    { chance: 0.7 },
  );
  L.fill(
    ['hotel-loot-lobby-case', 'hotel-loot-bag-room-case-1', 'hotel-loot-bag-room-case-2'],
    each({ 'personal-kit': 1, household: 0.5, documents: 0.2, craftwork: 0.15 }, 0.2),
  );
  L.fill(
    ['hotel-loot-hall-bag-1', 'hotel-loot-hall-bag-2'],
    each({ 'personal-kit': 1, household: 0.6, medical: 0.3 }, 0.2),
  );
  L.fill('hotel-f41-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }), fridge);
  L.spots(['hotel-f58-bar-counter', 'hotel-f65-metal-shelving'], 'bar', {
    chance: 0.5,
    under: 1.3,
  });
  L.fill(
    ['hotel-loot-bunk-locker-1', 'hotel-loot-bunk-locker-2'],
    each({ rigs: 0.5, 'personal-kit': 1, ammo: 0.4 }, 0.3),
  );
  L.fill('hotel-f95-server-rack', mix({ electronics: 1, 'military-tech': 0.15 }, { empty: 0.2 }), {
    kind: 'server',
  });
  L.spot('hotel-f94-folding-table-set', 'hotel-f94-loot', mix({ electronics: 1, ammo: 0.4 }), {
    chance: 0.6,
  });
  L.fill(
    'hotel-loot-command-safe',
    each({ keepsakes: 0.5, intel: 1, 'military-tech': 0.5 }, 0.1),
    SAFE,
  );
  // the filing cabinets keep their drawers' own mix
  L.spot('hotel-f70-ops-table', 'hotel-f70-loot', 'intel');
  L.spot('hotel-f73-folding-table-set', 'hotel-f73-loot', mix({ intel: 1, electronics: 1 }));
  L.fill(
    'hotel-f75-metal-desk',
    each({ intel: 1, 'military-tech': 0.5, attachments: 0.4 }, 0.1),
    desk,
  );
  L.fill('hotel-f71-server-rack', mix({ 'military-tech': 0.6, electronics: 1 }, { empty: 0.1 }), {
    kind: 'server',
  });

  // ---- Offices: electronics and desk things; Voltex's server room (key) one good item.
  const clerk = mix({ electronics: 1, household: 0.8, documents: 0.2 }, { empty: 0.35 });
  L.fill(
    [
      'office-f28-metal-desk',
      'office-f31-metal-desk',
      'office-f66-metal-desk',
      'office-f73-metal-desk',
      'office-f90-metal-desk',
      'office-f94-metal-desk',
      'office-f97-metal-desk',
    ],
    clerk,
    desk,
  );
  L.fill(
    'office-f79-metal-desk',
    each({ electronics: 1, documents: 0.3, luxuries: 0.15 }, 0.2),
    desk,
  );
  L.fill(
    'office-loot-partner-safe',
    each({ keepsakes: 0.7, documents: 0.5, till: 0.4 }, 0.2),
    SAFE,
  );
  L.spots(
    ['office-f21-metal-shelving', 'office-f26-metal-shelving'],
    mix({ household: 1, electronics: 0.8 }),
    { chance: 0.6, under: 1.3 },
  ); // mail and parcels
  L.spot('office-f10-bar-counter', 'office-f10-loot', mix({ groceries: 1, till: 0.4 }), {
    chance: 0.6,
  });
  L.fill('office-f11-fridge-v2', mix({ groceries: 1 }, { empty: 0.4 }), fridge);
  L.fill('office-f20-metal-desk', mix({ electronics: 1, ammo: 0.4 }, { empty: 0.3 }), desk);
  L.spot(
    'office-f56-ops-table',
    'office-f56-loot',
    mix({ electronics: 1, 'computer-parts-basic': 0.6 }),
    { chance: 0.7 },
  );
  L.fill('office-f57-server-row-short', mix({ 'computer-parts-basic': 1 }, { empty: 0.3 }), {
    kind: 'server',
  });
  L.fill(
    ['office-loot-voltex-laptop', 'office-loot-board-laptop'],
    mix({ electronics: 1, 'computer-parts-basic': 0.6, documents: 0.2 }, { empty: 0.2 }),
  );
  L.spot(
    'office-f83-ops-table',
    'office-f83-loot',
    mix({ electronics: 1, documents: 0.5, intel: 0.15 }),
    { chance: 0.7 },
  );
  L.fill(
    'office-f60-server-row',
    each({ 'computer-parts-highend': 1, 'legendary-electronics': 0.12 }),
    { kind: 'server' },
  );
  L.fill('office-f61-server-row', mix({ 'computer-parts-highend': 1, 'computer-parts-basic': 1 }), {
    kind: 'server',
  });

  // ---- Bank: customers' things and a little cash; the safe deposit room (key) the map's best
  // single room, sometimes a legendary, but the bank as a whole under the hotel and offices.
  L.spots(
    ['bank-f1-teller-counter', 'bank-f3-teller-counter', 'bank-f4-teller-counter'],
    mix({ 'personal-kit': 1, electronics: 0.6, till: 0.4 }),
    { chance: 0.5 },
  );
  L.spots(
    ['bank-f31-cash-counting-table', 'bank-f32-cash-shelf'],
    mix({ electronics: 1, craftwork: 0.6, till: 0.8 }),
    { chance: 0.6, under: 1.3 },
  );
  L.fill(['bank-f15-metal-desk', 'bank-f20-metal-desk'], clerk, desk);
  L.fill('bank-loot-manager-safe', each({ keepsakes: 0.5, documents: 0.4, till: 0.4 }, 0.2), SAFE);
  L.spots(
    ['bank-f58-cash-shelf', 'bank-f60-cash-shelf', 'bank-f63-cash-counting-table'],
    mix({ craftwork: 1, till: 0.6 }),
    { chance: 0.6, under: 1.3 },
  );
  L.fill('bank-loot-vault-bag', each({ craftwork: 0.6, 'personal-kit': 0.5, till: 0.4 }, 0.1));
  L.fill('bank-f64-deposit-boxes', each({ craftwork: 0.5, documents: 0.4 }, 0.3), {
    kind: 'cabinet',
  });
  L.fill(
    [
      'bank-f46-deposit-boxes',
      'bank-f47-deposit-boxes',
      'bank-f48-deposit-boxes',
      'bank-f49-deposit-boxes',
      'bank-f50-deposit-boxes',
    ],
    each({ keepsakes: 1, 'craftwork-fine': 0.06 }, 0.25),
    { kind: 'cabinet' },
  );

  // ---- Supermarket: groceries and household; the aid depot's medical.
  L.spots(
    [
      'market-f29-crate-pallet',
      'market-f32-crate-pallet',
      'market-f38-crate-pallet',
      'market-f51-crate-pallet',
    ],
    'groceries',
    { chance: 0.6 },
  );
  L.spots(['market-f34-produce-stand', 'market-f36-produce-stand'], 'groceries', {
    chance: 0.5,
    under: 1.3,
  });
  L.fill('market-f27-chest-freezer', mix({ 'fridge-food': 1 }, { empty: 0.3 }), fridge);
  L.spots(
    ['market-f19-checkout-lane', 'market-f22-checkout-lane'],
    mix({ groceries: 1, till: 0.4 }),
    {
      chance: 0.5,
      under: 1.3,
    },
  );
  L.spots(
    ['market-f40-folding-table-set', 'market-f41-folding-table-set'],
    mix({ medical: 1, groceries: 1, 'personal-kit': 0.5 }),
    { chance: 0.7 },
  );
  L.fill(
    ['market-loot-aid-kit-1', 'market-loot-aid-kit-2'],
    each({ medical: 1, 'personal-kit': 0.4 }, 0.2),
  );
  L.spots(
    [
      'market-f59-metal-shelving',
      'market-f67-metal-shelving',
      'market-f74-metal-shelving',
      'market-f80-metal-shelving',
    ],
    mix({ household: 1, groceries: 0.6 }),
    { chance: 0.6, under: 1.3 },
  );
  L.fill('market-loot-cash-safe', each({ keepsakes: 0.4, household: 0.6, till: 0.4 }, 0.2), SAFE);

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
  L.spot('pharmacy-f8-bar-counter', 'pharmacy-f8-loot', mix({ 'medicine-cabinet': 1, till: 0.4 }), {
    chance: 0.5,
  });
  L.fill(
    ['pharmacy-loot-stock-kit', 'pharmacy-loot-receiving-kit'],
    each({ medical: 1, 'medical-loot': 0.5 }, 0.15),
  );
  L.fill(
    'pharmacy-f19-metal-desk',
    mix({ 'medical-loot': 1, documents: 0.2, household: 0.4 }, { empty: 0.3 }),
    desk,
  );

  // ---- The small shops, each its own trade.
  L.spots(
    ['liquor-f12-stock-crate', 'liquor-f18-metal-shelving', 'liquor-f21-metal-shelving'],
    'bar',
    { chance: 0.6, under: 1.3 },
  );
  L.spot('liquor-f8-bar-counter', 'liquor-f8-loot', mix({ bar: 1, till: 0.4 }), { chance: 0.6 });
  L.fill('liquor-loot-safe', each({ keepsakes: 0.3, bar: 0.7, till: 0.4 }, 0.2), SAFE);

  L.spot('gas-f5-bar-counter', 'gas-f5-loot', mix({ groceries: 1, till: 0.4 }), { chance: 0.6 });
  L.fill('gas-f6-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }), fridge);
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

  L.spot('restaurant-f9-bar-counter', 'restaurant-f9-loot', mix({ groceries: 1, till: 0.4 }), {
    chance: 0.6,
  });
  L.fill('restaurant-f22-fridge-v2', mix({ 'fridge-food': 1 }, { empty: 0.25 }), fridge);
  L.spots(['restaurant-f18-prep-table', 'restaurant-f26-metal-shelving'], 'groceries', {
    chance: 0.5,
    under: 1.3,
  });

  L.fill(
    ['laundromat-f4-dryer-bank', 'laundromat-f9-dryer-bank'],
    mix({ household: 1, 'personal-kit': 0.5 }, { empty: 0.4 }),
    { kind: 'cabinet' },
  );
  L.spots(
    ['laundromat-f12-folding-table', 'laundromat-f21-metal-shelving'],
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
  L.fill('pawn-f12-wardrobe', mix({ craftwork: 1, household: 1 }, { empty: 0.4 }), {
    kind: 'cabinet',
  });
  L.fill('pawn-loot-safe', each({ keepsakes: 0.6, craftwork: 0.6, till: 0.3 }, 0.2), SAFE);

  L.spots(
    ['phone-repair-f1-pawn-case', 'phone-repair-f8-workbench', 'phone-repair-f9-workbench'],
    'electronics',
    {
      chance: 0.6,
      under: 1.3,
    },
  );
  L.spot(
    'phone-repair-f14-metal-shelving',
    'phone-repair-f14-loot',
    mix({ electronics: 1, 'pc-parts': 0.3 }),
    {
      chance: 0.5,
      under: 1.3,
    },
  );
  L.fill(
    'phone-repair-f10-metal-desk',
    mix({ electronics: 1, 'computer-parts-basic': 1 }, { empty: 0.2 }),
    desk,
  );

  L.spot('grocery-f12-bar-counter', 'grocery-f12-loot', mix({ groceries: 1, till: 0.4 }), {
    chance: 0.6,
  });
  L.spot('grocery-f13-metal-shelving', 'grocery-f13-loot', mix({ household: 1, groceries: 1 }), {
    chance: 0.6,
    under: 1.3,
  });
  L.fill('grocery-f8-fridge-v2', mix({ groceries: 1 }, { empty: 0.35 }), fridge);
  L.fill(
    ['grocery-u2-wardrobe', 'grocery-u9-wardrobe'],
    mix({ household: 1, craftwork: 0.15 }, { empty: 0.35 }),
    {
      kind: 'cabinet',
    },
  );
  L.fill('grocery-u12-fridge-v2', mix({ 'fridge-home': 1 }, { empty: 0.4 }), fridge);
  L.fill('grocery-loot-flat-case', each({ 'personal-kit': 1, household: 0.5 }, 0.2));

  // ---- Garage and gas station forecourt: glove boxes.
  L.fill(
    [1, 4, 7, 9, 12, 17, 20, 22, 26].map((n) => `garage-v${n}-car`),
    undefined,
    { kind: 'glove-box' },
  );
  L.fill(['gas-car-1', 'gas-f12-car', 'yard-5-car', 'yard-9-car', 'yard-18-car'], undefined, {
    kind: 'glove-box',
  });
  L.fill('garage-v30-metal-desk', mix({ till: 0.4, household: 1 }, { empty: 0.3 }), desk);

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
  L.spot('plaza-desk-1', 'plaza-desk-1-loot', mix({ documents: 0.4, 'personal-kit': 1 }), {
    chance: 0.6,
  });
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

  // ---- Subway: lost property, the newsstand, the police post, the stalled train.
  L.fill(
    ['subway-loot-lost-case-1', 'subway-loot-lost-case-2', 'subway-loot-lost-bag'],
    each({ 'personal-kit': 1, electronics: 0.3, craftwork: 0.25 }, 0.2),
  );
  L.fill('subway-loot-police-locker', each({ rigs: 0.6, medical: 0.5, 'personal-kit': 0.6 }, 0.2));
  L.spots(['subway-car-2', 'subway-car-4'], mix({ 'personal-kit': 1, electronics: 0.5 }), {
    chance: 0.6,
    under: 2,
  });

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
  key(VOLTEX_KEY, ['office-f17-console-bank', 'office-f3-reception-desk', 'office-f55-ops-table']);
  key(DEPOSIT_KEY, ['bank-f22-reception-desk', 'bank-f37-reception-desk', 'bank-f44-metal-desk']);

  L.done('calder');
}
