// Blackwater's loot pass (HB-2), over the whole built map: what every place's containers and loose
// spots roll, toward the worth each place is meant to have (blackwater-loot-plan.mjs). Customs and the
// container depot have passes of their own (blackwater-customs-loot.mjs, blackwater-depot-loot.mjs), run as
// they're built; this one does the rest, last, by node id through the map kit
// (mapkit/loot-pass.mjs). Used by gen-blackwater.mjs.
// - PIECES are the containers the builders don't bring, in the frame of the group they join.
// - Each place rolls blends only it would hold; what's behind a lock is worth its key.
// - Nothing here is a key's own spot: keys turn up from `keys` alone, on any map.
import { SAFE, blend, lootPass } from './mapkit/loot-pass.mjs';
import { prefab, r2 } from './mapkit/nodes.mjs';

/** On a shelf a player can see onto, not the top one. */
const SHELF = { under: 1.4 };

/** By group: the place its ids start with, then [name, prefab, x, y, z, yaw]. Fronts face +z at yaw 0. */
const PIECES = {
  'Rail depot': [
    'rail',
    [
      ['parts-safe', 'office-safe', 556.55, 0, 118.65, 90],
      ['shop-cabinet', 'metal-cabinet', 522.45, 0, 129.2, 90],
      ['shop-chest', 'tool-chest', 522.5, 0, 133.4, 90],
      ['hall-crate-1', 'freight-crate', 559.3, 0, 139.4, -90], // parts in for the next engine, under the parts bins' end of the hall
      ['hall-crate-2', 'freight-crate', 559.3, 0, 141.2, -90],
      ['stores-cabinet', 'metal-cabinet', 565.6, 0, 128.2, -90],
      ['oil-cabinet', 'metal-cabinet', 552.55, 0, 128.4, -90],
      ['oil-toolbox', 'toolbox', 552, 0, 135.4, 180],
      ['mess-bag', 'loot-backpack', 541.5, 0, 131.8, -90],
      ['foreman-pc', 'office-computer', 537.95, 5.76, 133.8, 180],
      ['drawing-laptop', 'laptop-bag', 551.6, 5, 135.4, 180],
    ],
  ],
  'Rail signal box': [
    'rail',
    [
      ['relay-toolbox', 'toolbox', 516.6, 0, 134.2, 0],
      ['lever-bag', 'duffle-bag', 516.6, 3.6, 137.9, 200],
    ],
  ],
  'Rail yard': [
    'rail',
    [
      ['wagon-crate-3', 'freight-crate', 536.4, 1.3, 156.6, 0],
      ['wagon-crate-1', 'freight-crate', 538.2, 1.3, 156.6, 0],
      ['wagon-crate-2', 'freight-crate', 545, 1.3, 156.6, 0],
    ],
  ],
  'Coast guard station': [
    'cg',
    [
      ['armory-safe', 'office-safe', 97.45, 0, 54.35, -90],
      ['armory-crate-2', 'weapon-crate', 96.58, 0, 50.1, 180],
      ['armory-crate-3', 'weapon-crate', 90.2, 0, 54.1, 90],
      ['ready-locker', 'footlocker', 88.6, 0, 60.4, 90],
      ['ready-bag', 'duffle-bag', 97.3, 0, 60.6, -90],
      ['briefing-laptop', 'laptop-bag', 69.9, 0, 56.6, 90],
      ['bunk-locker-1', 'footlocker', 143.3, 0, 48.79, -90],
      ['bunk-locker-2', 'footlocker', 143.3, 0, 53.39, -90],
      ['bunk-locker-3', 'footlocker', 141.7, 0, 55.71, 90],
      ['sick-crate', 'medical-crate', 134.4, 0, 59.45, 180],
      ['sick-cabinet', 'medicine-cabinet', 133.12, 0, 55.6, 90],
      ['sick-cart', 'crash-cart', 138.55, 0, 59.2, -90],
      ['hangar-toolbox', 'toolbox', 80.6, 0, 82.2, 100],
      ['hangar-crate', 'freight-crate', 91.3, 0, 79.6, -90],
      ['rescue-kit', 'ems-bag', 69.4, 0, 88.2, -90],
      ['commander-laptop', 'laptop-bag', 88.6, 3.8, 53.6, 90],
    ],
  ],
  'Coast guard grounds': [
    'cg',
    [
      ['gate-ammo', 'ammo-crate', 69, -0.04, 69, 90],
      ['fuel-cabinet', 'metal-cabinet', 80.2, -0.04, 63.1, 0], // the tank stand's, by the pumps
      ['pad-ammo', 'ammo-crate', 106, -0.04, 94.5, 0],
    ],
  ],
  Ship: [
    'ship',
    [
      ['strongroom-safe', 'office-safe', 578.55, 0.5, 391.8, 90],
      ['strongroom-crate-1', 'freight-crate', 578.75, 0.5, 389.6, 90],
      ['strongroom-serova', 'serova-case', 578.75, 0.5, 394, 90],
      ['strongroom-trunk', 'suitcase', 584.3, 0.5, 389.9, -90],
      ['strongroom-case', 'briefcase', 581.4, 1.38, 391.6, 20],
      ['deck-crate-1', 'freight-crate', 595.2, 0.5, 336, -90],
      ['deck-crate-2', 'freight-crate', 595.2, 0.5, 338, -90],
      ['deck-crate-3', 'freight-crate', 595.2, 0.5, 340, -90],
      ['lobby-bag', 'duffle-bag', 578.6, 0.5, 385.4, 90],
      ['engine-chest', 'tool-chest', 585.45, 0.5, 375, 90],
      ['control-cabinet', 'electrical-cabinet', 585.35, 0.5, 389.4, 90],
      ['control-toolbox', 'toolbox', 595.4, 0.5, 394.4, -90],
      ['bunk-locker-1', 'footlocker', 593.3, 5.3, 383.9, -90],
      ['bunk-locker-2', 'footlocker', 593.3, 5.3, 388.3, -90],
      ['office-pc', 'office-computer', 578.58, 6.09, 383.6, 90],
      ['wash-cabinet', 'medicine-cabinet', 581.6, 5.3, 390.88, 180],
      ['captain-safe', 'desk-safe', 593, 9.31, 385.25, 90], // on the desk, its door to the chair's side
      ['foredeck-toolbox', 'toolbox', 587.2, 5.3, 313.6, 0],
    ],
  ],
  Berth: [
    'berth',
    [
      ['office-files', 'filing-cabinet', 538.35, 0.2, 381, 90],
      ['office-pc', 'office-computer', 539.98, 0.99, 387.8, 90],
      ['drivers-bag', 'duffle-bag', 552.9, 0.2, 386.6, -90],
      ['store-crate-1', 'freight-crate', 570.4, 0.12, 391.5, 180],
      ['store-toolbox', 'toolbox', 557.2, 0.12, 391.3, 180],
    ],
  ],
  'Cable station': [
    'cable',
    [
      ['power-cabinet', 'electrical-cabinet', 38.75, 4, 308.2, 90],
      ['vault-chest', 'tool-chest', 27, 1, 298.5, 0],
      ['control-laptop', 'laptop-bag', 45.3, 4, 303.4, 180],
    ],
  ],
  'Dorms block 1': [
    'dorms',
    [
      ['1-104-bag', 'duffle-bag', 12.6, 0.04, 0.7, 40],
      ['1-203-bag', 'loot-backpack', 12.6, 3.6, 0.7, 30],
      ['1-210-case', 'suitcase', 25.9, 3.6, 11.4, 180],
      ['1-210-papers', 'briefcase', 27.1, 4.35, 9.3, -90],
    ],
  ],
  'Dorms block 2': [
    'dorms',
    [
      ['2-203-case', 'suitcase', 9.4, 3.6, 11.9, 180],
      ['2-203-papers', 'briefcase', 11.3, 4.35, 9.5, -90],
      ['2-208-bag', 'duffle-bag', 13.8, 3.6, 20.6, 60],
      ['2-210-bag', 'loot-backpack', 24.6, 3.6, 17.4, -90],
      ['2-305-bag', 'duffle-bag', 13.8, 7.2, 11.8, 130],
      ['2-307-case', 'suitcase', 25, 7.2, 11.6, -90],
      ['2-307-papers', 'briefcase', 21.1, 7.2, 11.8, 160],
    ],
  ],
  'Dorms grounds': [
    'dorms',
    [
      // on the shuttle bus's floor, down the aisle: what the evacuees took aboard
      ['bus-bag', 'duffle-bag', 134.2, 0.36, 395.6, 80],
      ['bus-case', 'suitcase', 137.4, 0.36, 395.8, 100],
      ['bus-pack', 'loot-backpack', 140.2, 0.36, 395.5, 60],
      ['van-case-1', 'suitcase', 84.1, 1.09, 397.2, 10],
      ['van-case-2', 'suitcase', 84.9, 1.09, 397.3, 170],
      ['switch-toolbox', 'toolbox', 101.3, 0.12, 401.2, 180],
      ['shed-toolbox', 'toolbox', 65.6, 0.12, 394.4, 90],
      ['boat-tackle', 'toolbox', 61.4, 0.6, 390.2, 15],
      ['boat-bag', 'duffle-bag', 61.5, 0.6, 388.6, 80],
    ],
  ],
  'Rail end': [
    'railend',
    [
      ['wagon-crate-1', 'freight-crate', 362, 1.3, 209.4, 90],
      ['wagon-crate-2', 'freight-crate', 362, 1.3, 216.2, 90],
      ['platform-crate', 'freight-crate', 365.65, 1.3, 229.65, 180],
      ['tunnel-side-toolbox', 'toolbox', 369.2, 0.06, 211.2, 80],
    ],
  ],
  'Rail tunnel': [
    'tunnel',
    [
      ['relay-cabinet', 'electrical-cabinet', 433, 3, 156, 90],
      ['relay-toolbox', 'toolbox', 439.6, 3, 159.2, -90],
      ['wagon-crate', 'freight-crate', 423.2, 4.3, 149.3, 180],
    ],
  ],
  'Tunnel ventilation house': ['tunnel', [['vent-chest', 'tool-chest', 452.9, 8.14, 156.97, 0]]],
  'Lock keeper': [
    'lock',
    [
      ['watch-bag', 'briefcase', 388.9, 3.16, 427.79, 200],
      ['pump-chest', 'tool-chest', 394.5, 2.24, 429.6, -90],
      ['watch-pc', 'laptop-bag', 394.4, 2.24, 425.6, -90],
    ],
  ],
  'Mooring store': [
    'mooring',
    [
      ['mess-bag', 'loot-backpack', 457.6, 2.16, 411.9, 90],
      ['gear-toolbox', 'toolbox', 468.6, 2.16, 411.6, -90],
      ['gear-cabinet', 'metal-cabinet', 469.4, 2.16, 407.2, -90],
    ],
  ],
  // in the group's own frame: x 345 less the map's, z 58 less it, turned half round
  Substation: [
    'sub',
    [
      ['hall-chest', 'tool-chest', -35.88, 0.21, 16.7, 180],
      ['lobby-toolbox', 'toolbox', -28.75, 0.21, 1.77, -90],
      ['desk-pc', 'office-computer', -35.46, 4.36, -2.9, 0],
    ],
  ],
  'Divers workshop': [
    'divers',
    [
      ['shop-chest', 'tool-chest', 326.1, 2.12, 317.6, 90],
      ['shop-crate', 'freight-crate', 337.7, 2.12, 322.3, -90],
      ['shop-cabinet', 'metal-cabinet', 335.4, 2.12, 315.5, 0],
      ['suit-bag', 'duffle-bag', 324.6, 2.12, 330.2, 200],
      ['bay-kit', 'medical-crate', 326.2, 2.12, 330.3, 90],
    ],
  ],
  'Ship chandler': [
    'chandler',
    [
      ['till', 'cash-register', 329.53, 3.13, 348.3, 270],
      ['store-crate', 'freight-crate', 321.7, 2.14, 337.5, 90],
      ['shop-cabinet', 'metal-cabinet', 331.55, 2.14, 344.4, -90], // behind the counter
      ['shop-toolbox', 'toolbox', 322, 2.14, 353.3, 180],
    ],
  ],
  'Pilots office': [
    'pilots',
    [
      ['duty-pc', 'office-computer', 329.5, 2.9, 301.25, -90],
      ['chart-laptop', 'laptop-bag', 333.9, 2.14, 309.2, -90],
      ['duty-bag', 'duffle-bag', 326.7, 2.14, 302.4, 90],
    ],
  ],
  'Dockers canteen': [
    'canteen',
    [
      ['fridge', 'fridge-v2', 330.6, 2.12, 281.1, -90],
      ['freezer', 'chest-freezer', 323.6, 2.12, 287.5, 90],
    ],
  ],
  'Transit shed': [
    'transit',
    [
      ['timber-crate', 'freight-crate', 453.2, 2.12, 311, 90],
      ['paper-crate', 'freight-crate', 466.9, 2.12, 334.4, -90],
      ['paper-crate-2', 'freight-crate', 466.9, 2.12, 341, -90],
      ['tally-case', 'briefcase', 450.55, 3.07, 352.5, 185],
    ],
  ],
  'Waiting trailers': [
    'quay',
    [
      ['trailer-crate-1', 'freight-crate', 537.2, 3.08, 273.6, 90],
      ['trailer-crate-2', 'freight-crate', 537.2, 3.08, 275.4, 90],
      ['trailer-toolbox', 'toolbox', 545, 2, 268.6, 30],
    ],
  ],
};

/** What walkers left at the woods' landmarks, on the ground: [name, prefab, x, z, yaw]. */
const WOODS = [
  ['rock-pack', 'loot-backpack', 148.2, 287.6, 120],
  ['giant-locker', 'footlocker', 83.4, 250.2, 30],
  ['pine-ammo', 'ammo-crate', 196.4, 89.6, 70], // someone watched the west from here
  ['pine-bag', 'duffle-bag', 199.4, 86.6, 200],
  ['oak-picnic', 'picnic-basket', 271, 129.4, 30],
  ['walls-pack', 'loot-backpack', 99.4, 327, 80],
  // smugglers' bags, hidden off the paths a walk in from each spawn: what Customs hasn't seized yet
  ['cache-west', 'duffle-bag', 62, 190, 20],
  ['cache-north', 'duffle-bag', 262, 40, 100],
  ['cache-north-east', 'duffle-bag', 480, 84, 60],
  ['cache-shelf', 'duffle-bag', 530, 200, 140],
  ['cache-quay', 'duffle-bag', 218, 422, 80],
  ['cache-walls', 'duffle-bag', 134, 314.8, 10],
  ['cache-gully', 'duffle-bag', 76, 257.4, 70],
];

/** Cars whose trunk stands open, one or two to an area: a prefab of its own, searched on every map. */
const OPEN_TRUNKS = ['dorms-car-8', 'jammed-bridge-car-4', 'jammed-bridge-car-7'];

/** Every prefab in the Substation gets an id by its kind and turn: the user's build has none. */
function nameSubstation(nodes) {
  const seen = {};
  const walk = (list) => {
    for (const n of list) {
      if (n.type === 'prefab' && n.id === undefined) {
        seen[n.prefab] = (seen[n.prefab] ?? 0) + 1;
        n.id = `sub-${n.prefab}-${seen[n.prefab]}`;
      }
      if (n.nodes) walk(n.nodes);
    }
  };
  walk(nodes);
}

/** Adds the loot to Blackwater's groups; `groundAt` the ground's height at a point. */
export function blackwaterLoot(groups, lib, prefabs, groundAt) {
  const groupOf = (name) => {
    const g = groups.find((n) => n.name === name);
    if (!g) throw new Error(`blackwater loot: no group '${name}'`);
    return g;
  };
  nameSubstation(groupOf('Substation').nodes);
  for (const [name, [place, list]] of Object.entries(PIECES))
    groupOf(name).nodes.push(
      ...list.map(([id, kind, x, y, z, yaw]) =>
        prefab(kind, x, z, { id: `${place}-loot-${id}`, ...(yaw && { yaw }) }, y),
      ),
    );
  groupOf('Landmarks').nodes.push(
    ...WOODS.map(([id, kind, x, z, yaw]) =>
      prefab(kind, x, z, { id: `woods-loot-${id}`, yaw }, r2(groundAt(x, z))),
    ),
  );

  const L = lootPass(groups, lib, prefabs);
  const { fill, spot, spots, spotLoot } = L;
  L.swap(OPEN_TRUNKS, 'car-trunk-open');

  // ---- Rail depot: machine tools and engine parts; the parts store (key) the works' costly spares
  const spares = blend('works-spares');
  fill('rail-loot-parts-safe', blend('works-safe'), SAFE);
  fill(['rail-1-parts-store-7-in-11', 'rail-1-parts-store-7-in-12'], spares);
  spots(
    [2, 5, 9].map((k) => `rail-1-parts-store-7-in-${k}`),
    spares,
    { ...SHELF, chance: 0.6 },
  );
  spots(
    [3, 6, 8, 10, 12, 14, 16].map((k) => `rail-1-stores-6-in-${k}`),
    spares,
    { ...SHELF, chance: 0.6 },
  );
  spotLoot(['rail-1-stores-6-in-1'], blend('mechanic-desk'));
  fill('rail-loot-stores-cabinet', blend('machine-shop'));
  // the engine hall and the machine shop: what lies on the benches and the machines
  spotLoot(
    L.ids(/^rail-1-(engine-hall|machine-shop)-\d-in-(6|7|9|12|16|17)$/).filter(
      (id) =>
        !/wheel|machine-shop-2-in-(9|12)/.test(id) && !['rail-1-engine-hall-1-in-6'].includes(id),
    ),
    blend('machine-shop'),
  );
  spots(
    ['rail-1-machine-shop-2-in-1'],
    blend('machine-shop'),
    { under: 1.3, chance: 0.5 },
  );
  // on the mills' tables, clear of the head and the column: seen from the front and the side
  spots(['rail-1-machine-shop-2-in-3', 'rail-1-machine-shop-2-in-4'], blend('machine-shop'), {
    at: [0.48, 0.3],
    under: 1.3,
    chance: 0.5,
  });
  spots(['rail-1-engine-hall-1-in-13'], blend('machine-shop'), { under: 1.5, chance: 0.5 });
  fill(['rail-1-engine-hall-1-in-8', 'rail-1-engine-hall-1-in-10'], blend('tool-chest'));
  fill('rail-loot-shop-cabinet', blend('machine-shop'));
  fill('rail-loot-oil-cabinet', blend('fuel-store'));
  fill('rail-loot-shop-chest', blend('mechanic'));
  fill(['rail-loot-oil-toolbox', 'rail-loot-relay-toolbox'], blend('toolbox'));
  fill(['rail-loot-mess-bag', 'rail-loot-lever-bag'], blend('worker-locker'));
  spots(
    ['rail-2-foreman-s-office-5-in-3', 'rail-2-drawing-office-7-in-1'],
    blend('mechanic-desk'),
    { chance: 0.5 },
  );
  fill(['rail-loot-hall-crate-1', 'rail-loot-hall-crate-2'], spares);
  fill(
    [1, 2, 3].map((k) => `rail-loot-wagon-crate-${k}`),
    blend('wagon-freight'),
  );

  // ---- Coast guard station: weapons, rounds, radios, medical; the armory (key) arms and coded kit
  const kit = blend('soldier-kit');
  fill('cg-loot-armory-safe', blend('command-safe'), SAFE);
  spot('cg-ops-armory-in-4', 'cg-armory-bench-loot', blend('armory'), {
    at: [0.8, 0],
    chance: 0.8,
  });
  spotLoot('cg-ops-armory-in-4', blend('army-stores'));
  L.swap(['cg-ops-radar-plant-in-4', 'cg-ops-radar-plant-in-14'], 'loot-server');
  fill(['cg-ops-radar-plant-in-4', 'cg-ops-radar-plant-in-14'], blend('military-pc'));
  spots(['cg-ops-lobby-in-1'], blend('watch-desk'), { chance: 0.5 });
  fill(
    [
      'cg-loot-ready-locker',
      'cg-loot-ready-bag',
      'cg-loot-bunk-locker-1',
      'cg-loot-bunk-locker-2',
      'cg-loot-bunk-locker-3',
    ],
    kit,
  );
  fill(['cg-loot-briefing-laptop', 'cg-loot-commander-laptop'], blend('office-pc'));
  spotLoot(
    [1, 3, 5, 7, 9, 11].map((k) => `cg-upper-watch-room-in-${k}`),
    blend('watch-desk'),
  );
  spots(['cg-upper-watch-room-in-13'], blend('watch-desk'), { chance: 0.5 });
  spots(
    [1, 3, 5].map((k) => `cg-upper-radio-room-in-${k}`),
    blend('radio-room'),
    { at: [0.5, 0.1], chance: 0.5 },
  );
  fill(['cg-upper-commander-in-4', 'cg-upper-commander-in-5'], blend('officers-cabin'));
  spotLoot('cg-upper-commander-in-1', blend('officers-cabin'));
  spots(['cg-crew-mess-in-1', 'cg-crew-mess-in-7'], blend('galley'), { chance: 0.5 });
  fill('cg-loot-sick-crate', blend('pharmacist'));
  fill('cg-loot-sick-cabinet', blend('pharmacy'));
  fill('cg-loot-sick-cart', blend('crash-cart'));
  spots(['cg-crew-sick-bay-in-3', 'cg-crew-sick-bay-in-4'], blend('pharmacist'), {
    ...SHELF,
    chance: 0.5,
  });
  spots(
    [6, 8, 10, 11].map((k) => `cg-hangar-hangar-hall-in-${k}`),
    blend('aircraft-parts'),
    { ...SHELF, chance: 0.5 },
  );
  fill('cg-loot-hangar-crate', blend('aircraft-parts'));
  fill('cg-loot-hangar-toolbox', blend('toolbox'));
  fill(['cg-hangar-workshop-in-4', 'cg-hangar-workshop-in-5'], blend('mechanic'));
  fill('cg-loot-fuel-cabinet', blend('fuel-store'));
  spotLoot(['cg-hangar-workshop-in-1', 'cg-hangar-workshop-in-2'], blend('aircraft-parts'));
  spotLoot('cg-hangar-rescue-gear-in-4', blend('boat-tools'));

  // ---- The ship: cargo, the crew's cabins, the Captain's; the strongroom (key) goods under bond
  fill('ship-loot-strongroom-safe', blend('bonded-safe'), SAFE);
  fill(
    [
      'ship-loot-strongroom-case',
      'ship-loot-strongroom-trunk',
    ],
    blend('bonded-luxuries'),
  );
  fill('ship-loot-strongroom-crate-1', blend('high-value-cage'));
  fill('ship-loot-strongroom-serova', blend('serova-shipment'));
  spot('ship-vehicle-strongroom-in-5', 'ship-strongroom-table-loot', blend('high-value-goods'), {
    at: [0.5, 0.2],
    chance: 0.9,
  });
  spot('ship-vehicle-strongroom-in-5', 'ship-strongroom-goods-loot', blend('bonded-luxuries'), {
    at: [0.5, -0.3],
    chance: 0.9,
  });
  fill(
    [1, 2, 3].map((k) => `ship-loot-deck-crate-${k}`),
    blend('ship-cargo'),
  );
  fill('ship-loot-lobby-bag', blend('worker-locker'));
  fill(['ship-loot-bunk-locker-1', 'ship-loot-bunk-locker-2'], blend('sailor-kit', 0.1));
  spots(['ship-vehicle-engine-room-in-4'], blend('machine-shop'), { chance: 0.6 });
  spots(['ship-vehicle-control-room-in-5', 'ship-vehicle-control-room-in-6'], blend('boat-shop'), {
    at: [0.1, 0.1], // the rack's bare stretch of shelf
    under: 1.6,
    chance: 0.5,
  });
  spots(['ship-vehicle-control-room-in-1'], blend('electrician'), { chance: 0.5 });
  spots(['ship-top-mess-and-galley-in-1', 'ship-top-mess-and-galley-in-6'], blend('galley'), {
    under: 1.2,
    chance: 0.5,
  });
  spots(['ship-top-mess-and-galley-in-8', 'ship-top-mess-and-galley-in-10'], blend('sailor-kit'), {
    chance: 0.4,
  });
  spots(['ship-top-ship-office-in-1'], blend('harbor-office'), { at: [-0.5, 0.1], chance: 0.6 });
  fill('ship-loot-wash-cabinet', blend('pharmacy'));
  spots(['ship-command-bridge-in-1'], blend('radio-room'), { chance: 0.6 });
  spots(['ship-command-bridge-in-2'], blend('boat-locker'), { chance: 0.6 });
  spots(['ship-command-radio-room-in-1'], blend('radio-room'), { at: [0.9, 0.1], chance: 0.6 });
  fill('ship-loot-captain-safe', blend('desk-safe'), { kind: 'desk-safe', searched: 'desk-safe-open' });
  spots(['ship-command-captain-s-cabin-in-1'], blend('executive-desk'), { chance: 0.7 });
  spots(
    ['ship-command-captain-s-cabin-in-6', 'ship-command-captain-s-cabin-in-8'],
    blend('officers-cabin'),
    { chance: 0.5 },
  );
  // her berth: the drivers' check-in and the office, the lashing store outside
  fill('berth-loot-office-files', blend('records-cabinet'));
  fill('berth-loot-drivers-bag', blend('worker-locker'));
  spots(
    [
      'ship-berth-drivers-check-in-in-1',
      'ship-berth-berth-office-in-1',
      'ship-berth-berth-office-in-7',
    ],
    blend('harbor-office'),
    { chance: 0.5 },
  );
  fill('berth-loot-store-crate-1', blend('ship-cargo'));

  // ---- Substation: grid spares and switchgear; the key room its control servers
  const grid = blend('grid-stores');
  L.fill(['sub-loot-server-1', 'sub-loot-server-3'], blend('server-highend'));
  L.fill(['sub-loot-server-2'], blend('office-pc'));
  fill(
    L.ids(/^sub-(electrical|metal)-cabinet-\d+$/).filter((id) => id !== 'sub-metal-cabinet-4'),
    grid,
  );
  fill('sub-metal-cabinet-4', blend('fuel-store')); // in the oil store
  fill(L.ids(/^sub-freight-crate-\d+$/), grid);
  spots(
    [1, 3, 5].map((k) => `sub-metal-shelving-${k + 1}`),
    grid,
    { ...SHELF, chance: 0.6 },
  );
  spotLoot(L.ids(/^sub-workbench-\d+$/), blend('electrician'));
  spots(
    ['sub-folding-table-2', 'sub-folding-table-5', 'sub-folding-table-13', 'sub-folding-table-17'],
    blend('watch-desk'),
    { chance: 0.4 },
  );
  spots(['sub-metal-desk-2'], blend('watch-desk'), { chance: 0.5 });
  fill('sub-loot-hall-chest', blend('tool-chest'));
  fill('sub-loot-lobby-toolbox', blend('toolbox'));
  spots(['sub-switching-desk-1', 'sub-console-bank-1'], grid, { chance: 0.6 });

  // ---- Cable station: telecom racks and splicers' tools
  const racks = [5, 14, 24].map((k) => `cable-transmission-room-in-${k}`);
  L.swap(racks, 'loot-server');
  fill(racks, blend('telecom-rack'));
  fill('cable-loot-power-cabinet', grid);
  fill('cable-loot-control-laptop', blend('office-pc'));
  spots(['cable-control-room-in-1', 'cable-control-room-in-5'], blend('telecom-rack'), {
    chance: 0.6,
  });
  spots(['cable-cable-vault-in-3'], blend('electrician'), { chance: 0.7 });

  // ---- Dorms: household things; the locked flats (a key each) in three tiers. 1-210 is the
  // easiest reached and holds ordinary things; 2-203 a dealer's kit; 2-307, on the top floor,
  // an armory with a kitted gun laid out.
  const FLATS = { '1-210': 'locked-flat', '2-203': 'locked-flat-kit', '2-307': 'locked-flat-armory' };
  const inFlat = (id) => Object.keys(FLATS).some((f) => id.includes(`-${f}-`));
  const wardrobes = L.ids(/^dorms-[12]-\d-.*-in-\d+$/).filter(
    (id) => L.prefabOf(id) === 'dorm-wardrobe',
  );
  fill(
    wardrobes.filter((id) => !inFlat(id)),
    blend('home'),
  );
  for (const [f, tier] of Object.entries(FLATS)) {
    fill(
      wardrobes.filter((id) => id.includes(`-${f}-`)),
      blend(tier),
    );
    fill(`dorms-loot-${f}-case`, blend(tier));
    fill(`dorms-loot-${f}-papers`, { tables: { safekeeping: 1 } });
  }
  spots(['dorms-2-2-2-203-5-in-6'], blend('locked-flat-kit'), { at: [-0.1, -0.1], chance: 0.8 });
  spots(['dorms-2-3-2-307-9-in-4'], 'kitted-guns', { chance: 0.8 });
  // armor and rigs are too big for a case, so the armory's are laid out on the bed
  spot('dorms-2-3-2-307-9-in-1', 'dorms-2-307-bed-loot-1', blend('locked-flat-armory'), {
    at: [0.45, 0],
    chance: 0.9,
  });
  spot('dorms-2-3-2-307-9-in-1', 'dorms-2-307-bed-loot-2', blend('locked-flat-armory'), {
    at: [-0.45, 0],
    chance: 0.9,
  });
  const BAGS = [
    'dorms-loot-1-104-bag',
    'dorms-loot-1-203-bag',
    'dorms-loot-2-208-bag',
    'dorms-loot-2-210-bag',
    'dorms-loot-2-305-bag',
  ];
  fill(BAGS, blend('personal-bag'));
  // an ordinary room holds two finds at most: its wardrobe and a bag, or a desk's things where
  // there is neither
  const roomOf = (id) => /^dorms-(?:loot-|\d-\d-)?(\d-\d{3})-/.exec(id)?.[1];
  const stocked = new Set([...wardrobes, ...BAGS].map(roomOf));
  const desks = L.ids(/^dorms-[12]-\d-[12]-\d{3}-\d+-in-\d+$/).filter(
    (id) =>
      ['dorm-desk', 'dorm-table'].includes(L.prefabOf(id)) && !inFlat(id) && !stocked.has(roomOf(id)),
  );
  spots(desks, blend('bedside'), { chance: 0.35 });
  spots(['dorms-1-1-reception-5-in-1', 'dorms-2-1-receptiontv-4-in-1'], blend('living-room'), {
    chance: 0.5,
  });
  spots(['dorms-1-1-common-6-in-4', 'dorms-1-1-laundry-9-in-7'], blend('living-room'), {
    chance: 0.4,
  });
  spots(
    ['dorms-2-1-pantry-3-in-1', 'dorms-2-1-pantry-3-in-3', 'dorms-2-1-pantry-3-in-5'],
    blend('ships-stores'),
    { ...SHELF, chance: 0.5 },
  );
  spots(['dorms-2-3-linen-4-in-2', 'dorms-2-3-linen-4-in-4'], 'household', {
    ...SHELF,
    chance: 0.4,
  });
  fill(['dorms-loot-bus-bag', 'dorms-loot-bus-case', 'dorms-loot-bus-pack'], blend('evacuee-bag'));
  fill(['dorms-loot-van-case-1', 'dorms-loot-van-case-2'], blend('home'));
  fill('dorms-loot-boat-tackle', blend('toolbox'));
  fill('dorms-loot-boat-bag', blend('personal-bag'));

  // ---- The harbor row, each house its trade
  fill(['divers-loot-shop-crate', 'divers-loot-shop-cabinet'], blend('salvage'));
  fill('divers-loot-suit-bag', blend('worker-locker'));
  fill('divers-loot-bay-kit', blend('ship-medic'));
  spots(['divers-room-1-in-2', 'divers-room-1-in-3'], blend('boat-tools'), { chance: 0.9 }); // a bench holds tools; what came up off the wrecks is in the rack and the crate
  spots(['divers-room-1-in-4'], blend('salvage'), { under: 1.6, chance: 0.7 });
  fill('chandler-loot-store-crate', blend('boat-shop'));
  fill(['chandler-loot-shop-cabinet', 'chandler-loot-shop-toolbox'], blend('boat-shop')); // its shelves are full: nothing lies on them
  spot('chandler-room-1-in-5', 'chandler-counter-loot', blend('harbor-counter'), {
    at: [-0.8, 0],
    chance: 0.6,
  });
  spot('pilots-room-1-in-1', 'pilots-duty-loot', blend('harbor-office'), {
    at: [-0.5, 0.1],
    chance: 0.6,
  });
  spots(['pilots-room-2-in-1', 'pilots-room-2-in-4'], blend('boat-locker'), { chance: 0.9 });
  spots(['pilots-room-2-in-2'], blend('radio-room'), { at: [0.9, 0.1], chance: 0.8 });
  fill('pilots-loot-duty-bag', blend('worker-locker'));
  fill('canteen-loot-fridge', blend('fridge'));
  fill('canteen-loot-freezer', blend('fridge'));
  spots(['canteen-room-1-in-2', 'canteen-room-2-in-3'], blend('kitchen'), { chance: 0.6 });
  spots(['canteen-room-3-in-1', 'canteen-room-3-in-4'], blend('ships-stores'), {
    ...SHELF,
    chance: 0.6,
  });

  // ---- The lock, the mooring gang's store, the transit shed, the quay's trailers
  fill('lock-loot-watch-bag', blend('keepers-things'));
  fill('lock-loot-watch-pc', blend('office-pc'));
  spot('lock-room-1-in-1', 'lock-desk-loot', blend('keepers-things'), {
    at: [1, 0.25],
    chance: 0.8,
  });
  spot('lock-room-1-in-3', 'lock-table-loot', blend('keepers-things'), {
    at: [0.8, 0],
    chance: 0.8,
  });
  fill('mooring-loot-mess-bag', blend('worker-locker'));
  fill('mooring-loot-gear-cabinet', blend('boat-shop'));
  spots(['mooring-room-2-in-5'], blend('boat-tools'), { chance: 0.6 });
  fill(
    ['transit-loot-timber-crate', 'transit-loot-paper-crate', 'transit-loot-paper-crate-2'],
    blend('ship-cargo'),
  );
  fill('transit-loot-tally-case', blend('tally-books'));
  spotLoot('transit-room-3-in-1', blend('tally-books'));
  spot('transit-room-3-in-4', 'transit-tally-haul', blend('smugglers-haul'), {
    ...SHELF,
    chance: 0.8,
  });
  spot('transit-room-3-in-5', 'transit-tally-haul-2', blend('smugglers-haul'), {
    at: [0.2, 0],
    ...SHELF,
    chance: 0.5,
  });
  L.swap(['wait-trailer-5'], 'dock-trailer');
  fill(['quay-loot-trailer-crate-1', 'quay-loot-trailer-crate-2'], blend('ship-cargo'));

  // ---- Between them: the rail end, the tunnel, the woods' landmarks
  fill(
    ['railend-loot-wagon-crate-1', 'railend-loot-wagon-crate-2', 'railend-loot-platform-crate'],
    blend('wagon-freight'),
  );
  fill('tunnel-loot-relay-cabinet', grid);
  fill('tunnel-loot-wagon-crate', blend('wagon-freight'));
  spots(['tunnel-low-in-3'], blend('electrician'), { chance: 0.6 });
  // two smugglers' caches (the gully and the quay, their ways in); the rest are a walker's bag: the
  // woods give a spawn a first find, never a place's worth (the user's call)
  fill(['woods-loot-cache-gully', 'woods-loot-cache-quay'], blend('smuggler-bag'));
  fill(
    L.ids(/^woods-loot-cache-/).filter((id) => !/-(gully|quay)$/.test(id)),
    blend('personal-bag'),
  );
  fill('woods-loot-giant-locker', blend('soldier-kit'));
  fill(
    ['woods-loot-rock-pack', 'woods-loot-walls-pack', 'woods-loot-pine-bag'],
    blend('personal-bag'),
  );

  L.done('blackwater');
}
