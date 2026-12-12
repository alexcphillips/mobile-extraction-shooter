// Port's loot pass (PT-21): what each place's containers and loose spots hold, to
// docs/features/maps/port.md → Loot by place. Run by gen-port last, over the built nodes by id, through
// the map kit (mapkit/loot-pass.mjs).
// Places whose builders set their own loot (the Substation, the cargo ship, the rail yard, the
// Ferry Terminal's keys, the Customs director's key) aren't repeated here.

import { SAFE, each, lootPass, mix } from './mapkit/loot-pass.mjs';
import { CARGO_MIX } from './port-ship.mjs';

/** Port's loot, place by place (the order of the doc's table). */
export function portLoot(nodes, lib, prefabs) {
  const L = lootPass(nodes, lib, prefabs);
  // A prefab is searchable everywhere or nowhere (looting.md), so these take the searchable look
  L.swap(
    [
      ...['radio-rack', 'ms-control-rack', 'cg-watch-radio', 'pilot-radio'],
      ...['ferry-u-67-server-rack', 'ferry-u-68-server-rack'],
      ...['wh-sb-records-server-1', 'wh-sb-records-server-2'],
    ],
    'loot-server',
  );
  L.swap('mg-pit-crate', 'toolbox');
  L.swap(['loading-switchgear', 'ss-switchgear'], 'electrical-cabinet');
  L.swap(['customs-cage-b-3', 's2-opened-1', 's2-bay-c5-1'], 'freight-crate');
  const spots = (anchors, idOf, loot, opts) =>
    anchors.forEach((a) => L.spot(a, idOf(a), loot, opts));
  const spotId = (a) => `${a}-loot`;
  // The warehouse shuttle robot lies loose in warehouse and cargo places only (looting.md).
  const ROBOT = { 'warehouse-robotics': 0.05 };

  // ---- West
  // Customs Office: seized goods, the firearms locker; high, heavy; the vault top.
  L.fill(
    'customs-director-vault',
    each({ contraband: 1, 'high-value': 1, 'safe-jewelry': 0.6, weapons: 0.3 }),
  );
  L.spotLoot('customs-armory-counter', mix({ weapons: 1, attachments: 0.5, ammo: 1 }));
  spots(
    ['customs-armory-cases', 'customs-cage-a-cases', 'customs-g-56-rifle-case-stack'],
    spotId,
    mix({ weapons: 1, attachments: 1 }),
    { chance: 0.6 },
  );
  spots(['customs-armory-ammo', 'customs-g-55-ammo-can-stack'], spotId, 'ammo');
  spots(
    ['customs-cage-b-1', 'customs-cage-b-2', 'customs-dock-n-1', 'customs-dock-s-5'],
    spotId,
    'contraband',
    { chance: 0.6 },
  );
  L.fill('customs-cage-b-3', each({ contraband: 1, 'high-value': 0.3 }));
  spots(
    ['customs-g-10-evidence-shelf', 'customs-g-11-evidence-shelf'],
    spotId,
    mix({ contraband: 1, jewelry: 0.4, documents: 0.6 }),
    { under: 1.3 },
  );
  spots(
    ['customs-g-25-folding-table', 'customs-g-26-folding-table'],
    spotId,
    mix({ jewelry: 1, contraband: 1 }),
    { chance: 0.5 },
  );
  spots(
    ['customs-g-5-lab-bench', 'customs-g-7-lab-bench'],
    spotId,
    mix({ contraband: 1, documents: 0.5 }),
    { chance: 0.6 },
  );
  spots(
    ['customs-u-15-cash-counting-table', 'customs-u-17-cash-counting-table'],
    spotId,
    'cash-room-safe',
    { chance: 0.5 },
  );
  spots(
    ['customs-u-23-cash-shelf', 'customs-u-25-cash-shelf'],
    spotId,
    mix({ 'cash-room-safe': 1, 'high-value': 0.2 }),
    { chance: 0.5, under: 1.3 },
  );

  // Building Site: building materials, the trades' tools in the open store; low, light.
  L.spot('site-2-crate', 'site-2-crate-loot', 'building-materials');
  L.spot('site-bags-1', 'site-bags-1-loot', 'building-materials', { chance: 0.5 });
  L.spot('site-0-lumber', 'site-0-lumber-loot', 'building-materials', { chance: 0.6 });
  L.spot('site-1-bags', 'site-1-bags-loot', 'building-materials', { chance: 0.5 });
  L.spot(
    'site-store-2',
    'site-store-2-loot',
    mix({ 'building-materials': 1, 'power-tools': 0.6, 'hand-tools': 0.6 }),
    { chance: 0.7 },
  );

  // Radio Hut: electrical, electronics, a chance of intel; mid, light.
  L.fill('radio-cabinet', each({ electrical: 1, electronics: 0.6 }, 0.15));
  L.fill('radio-rack', mix({ electronics: 1, 'computer-parts-basic': 0.5, intel: 0.2 }));

  // ---- North
  // North Checkpoint: the guards' armory (the gun rack and ammo crate are the builder's).
  L.spotLoot('cp-guardhouse-rack', mix({ military: 1, weapons: 0.4, ammo: 0.6 }));
  L.spot(
    'cp-guardhouse-desk',
    'cp-guardhouse-desk-loot',
    mix({ medical: 1, ammo: 0.6, documents: 0.4 }),
  );

  // Container Yard: electronics; the inspection bay's one seized-goods roll.
  L.spot(
    'yc-customs-cargo-2',
    'yc-customs-cargo-2-loot',
    mix({ contraband: 1, 'high-value': 0.2 }),
    { chance: 0.6 },
  );
  spots(
    ['yc-customs-cargo-3', 'yc-flat-north-crate-1'],
    spotId,
    mix({ electronics: 1, 'computer-parts-basic': 0.4, ...ROBOT }),
    { chance: 0.5 },
  );

  // Fuel Depot: port-fuel, hydraulics; low to mid, medium.
  L.fill('loading-switchgear', each({ electrical: 1, hydraulics: 0.4 }, 0.2));
  L.spot(
    'fuel-office-desk',
    'fuel-office-desk-loot',
    mix({ 'port-fuel': 1, electronics: 0.4, documents: 0.4 }),
    { chance: 0.7 },
  );
  L.spot('foam-skid', 'foam-skid-loot', mix({ 'port-fuel': 1, hydraulics: 0.6 }), { chance: 0.7 });

  // ---- Middle
  // Main Warehouse: general freight; the goods-in cage high.
  spots(
    [
      'wh-pt-floor-1-n-lo',
      'wh-pt-floor-4-s-lo',
      'wh-pt-floor-5-n-lo',
      'wh-gi-pallet-4',
      'wh-ms-pallet-3',
    ],
    spotId,
    mix({ industrial: 1, household: 1, electronics: 1, ...ROBOT }),
    { chance: 0.6 },
  );
  spots(
    ['wh-gi-cage-pallet-1', 'wh-gi-cage-pallet-2'],
    spotId,
    mix({ electronics: 1, 'high-value': 0.3 }),
    { chance: 0.7 },
  );
  // Cold store (the warehouse's): what's left on the packing line.
  spots(['cs-packing-bench-1', 'cs-packing-bench-3'], spotId, 'fridge-food', { chance: 0.6 });

  // Pallet depot: building materials, industrial; low, light.
  L.fill('depot-shed-tools', each({ industrial: 1, 'hand-tools': 1, 'power-tools': 0.3 }));
  L.spot(
    'depot-manager-desk',
    'depot-manager-desk-loot',
    mix({ household: 1, 'cash-room-safe': 0.3, documents: 0.4 }),
    { chance: 0.7 },
  );
  L.spot('depot-bench-1', 'depot-bench-1-loot', mix({ industrial: 1, 'building-materials': 1 }), {
    at: [0.7, 0], // on the parts bin: the pallet under repair covers the rest
    chance: 0.6,
  });

  // Dorms: workers' belongings, thin for the many rooms (the user's call: the open rooms'
  // halved, so each piece is empty twice as often); the west block's north-end flat bedroom
  // one high stash.
  /** A mix half as rich: its empty weight raised so it rolls half as often. */
  const halved = (tables, empty = 0, eachRoll = true) => {
    const t = Object.values(tables).reduce((p, q) => p + q, 0);
    return mix(tables, { empty: 2 * empty + t, ...(eachRoll && { each: true }) });
  };
  const open = (kind) => new RegExp(`^b[ns]-[gu]-\\d+-${kind}$`);
  L.fill(open('footlocker'), halved({ household: 1, medical: 0.3, craftwork: 0.2, rigs: 0.1 }, 1));
  L.fill(open('duffle-bag'), halved({ household: 1, craftwork: 0.2 }, 1));
  L.fill(open('suitcase'), halved({ household: 1, documents: 0.3 }, 1));
  L.fill(open('wardrobe'), halved({ household: 1, craftwork: 0.15 }, 1.8));
  L.fill(open('metal-cabinet'), halved({ household: 1, medical: 0.3, industrial: 0.3 }, 0.2));
  L.fill(open('fridge-v2'), halved({ 'fridge-home': 1 }, 1.5, false));
  L.fill(open('medicine-cabinet'), halved({ medical: 0.4, 'medicine-cabinet': 0.6 }, 0.3));
  L.fill(open('crash-cart'), halved({ medical: 0.6, 'crash-cart': 0.5 }, 0.2));
  // the loose spots built into their furniture, the same tables, there half as often
  for (const [kind, tables] of Object.entries({
    nightstand: { household: 2, medical: 1, documents: 0.5 },
    desk: { documents: 0.5, electronics: 1.5, household: 1 },
    'tv-unit': { household: 1, electronics: 1 },
    'kitchen-run': { 'fridge-food': 2, household: 1 },
    'coffee-table': { household: 2, electronics: 0.5, documents: 0.5 },
    'prep-table': { groceries: 1, 'fridge-food': 0.7 },
    'kitchen-range': { groceries: 1, 'fridge-food': 0.6 },
    workbench: { 'hand-tools': 1, industrial: 0.4 },
  }))
    L.spotLoot(L.ids(open(kind)), halved(tables, 0, false));
  // the west block as it was
  L.fill(
    'bw-u-29-footlocker',
    each({ household: 1, medical: 0.3, craftwork: 0.2, rigs: 0.1 }, 0.3),
  );
  L.fill('bw-u-4-duffle-bag', each({ household: 1, craftwork: 0.2 }, 0.2));
  L.fill(['bw-u-7-wardrobe', 'bw-u-30-wardrobe'], each({ household: 1, craftwork: 0.15 }, 0.4));
  // the sick bay's dispensary and the two locked flats (2-210, 3-203): the Dorms' best
  L.fill('bn-g-dispensary-crate', each({ medical: 1, 'medical-loot': 0.5 }));
  L.fill(['bn-u-flat-wardrobe', 'bs-u-flat-wardrobe'], each({ keepsakes: 1, household: 0.6 }));
  L.fill(['bn-u-flat-cabinet', 'bs-u-flat-cabinet'], each({ valuables: 1, electronics: 0.5 }));
  L.fill(
    ['bn-u-flat-locker', 'bs-u-flat-locker'],
    each({ ammo: 1, attachments: 0.6, contraband: 0.4, medical: 0.4 }),
  );
  L.fill(
    ['bw-g-22-refrigerator', 'bw-g-23-refrigerator'],
    mix({ 'fridge-home': 1 }, { empty: 0.3 }),
  );

  // Truck Yard: tally sheds and weighbridge documents; the canteen till and food.
  L.spot(
    'weighbridge-hut-desk',
    'weighbridge-hut-desk-loot',
    mix({ household: 1, electronics: 0.6, documents: 0.4 }),
    { chance: 0.6 },
  );
  L.spot(
    'weighbridge-hut-shelf',
    'weighbridge-hut-shelf-loot',
    mix({ 'depot-mechanic': 1, documents: 0.3 }),
    { chance: 0.5, under: 1.3 },
  );
  L.fill('canteen-fridge', mix({ 'fridge-food': 1 }, { empty: 0.4 }));

  // Lockup court: the smugglers' stash high; the other lockups a rummage.
  // the stash behind lockup 4's false wall: its weapon crate keeps its kind's mix
  L.spot('court-stash-cases', 'court-stash-cases-loot', mix({ contraband: 1, 'high-value': 0.5 }));
  L.spot('court-stash-cases', 'court-stash-cases-loot-2', mix({ contraband: 1, jewelry: 0.3 }), {
    at: [0, 0.3],
    chance: 0.7,
  });
  L.spot(
    'court-lockup-5-cartons-1',
    'court-lockup-5-cartons-1-loot',
    mix({ household: 1, industrial: 1 }),
    { chance: 0.5 },
  );
  L.fill('court-lockup-2-cabinet', each({ industrial: 1, household: 0.5 }, 0.2));
  L.fill('court-lockup-3-tools', each({ 'hand-tools': 1, industrial: 0.5 }));
  L.fill(
    ['court-works-tools-1', 'court-works-tools-2'],
    each({ 'depot-mechanic': 1, 'hand-tools': 0.5 }),
  );
  spots(['court-parts-shelf-1', 'court-parts-batteries'], spotId, 'depot-mechanic', {
    chance: 0.6,
    under: 1.3,
  });

  // Maintenance Facility (roadmap PT-13): vehicle parts, electrical; the foreman's office high.
  const shopTools = each({ 'depot-mechanic': 1, 'hand-tools': 0.6, 'power-tools': 0.3 });
  L.fill(['mg-tool-chest-1', 'mg-tool-chest-2', 'ms-bay1-tools', 'ms-bay2-tools'], shopTools);
  L.fill(
    ['ms-crib-tools-1', 'ms-crib-tools-2'],
    each({ 'hand-tools': 1, 'power-tools': 0.5, 'machine-parts': 0.3 }),
  );
  spots(
    ['mg-parts-shelf-1', 'mg-parts-island-2', 'mg-parts-island-4', 'mg-parts-batteries'],
    spotId,
    'depot-mechanic',
    { chance: 0.6, under: 1.3 },
  ); // parts store
  L.fill('mg-pit-crate', each({ 'hand-tools': 1, 'power-tools': 0.5, 'depot-mechanic': 0.5 })); // inspection pit
  L.spot(
    'mg-foreman-desk',
    'mg-foreman-desk-loot',
    mix({ electronics: 0.6, intel: 0.6, documents: 0.4, 'high-value': 0.1 }),
  ); // foreman's office
  L.spot(
    'mg-foreman-shelf',
    'mg-foreman-shelf-loot',
    mix({ 'depot-mechanic': 1, documents: 0.3, jewelry: 0.2 }),
    { chance: 0.7, under: 1.3 },
  );
  L.fill(
    ['mg-link-cabinet', 'mg-mezz-cabinet'],
    each({ electrical: 1, 'machine-parts': 0.5, 'power-tools': 0.2 }, 0.15),
  ); // compressor room and the mezzanine
  L.fill(['mg-parts-toolbox', 'mg-mezz-toolbox', 'mg-lift-bag'], shopTools);
  L.fill(
    ['os-tool-chest', 'os-toolbox'],
    each({ 'port-fuel': 1, 'hand-tools': 0.6, 'power-tools': 0.2 }, 0.2),
  ); // oil store
  L.spot('os-shelf-2', 'os-shelf-2-loot', 'port-fuel', { chance: 0.6, under: 1.3 });
  L.spotLoot('mg-office-counter', mix({ 'depot-mechanic': 1, documents: 0.4 }));
  L.spot(
    'ms-control-table',
    'ms-control-table-loot',
    mix({ electronics: 1, intel: 0.5, documents: 0.4 }),
    { chance: 0.7 },
  ); // control room
  L.fill('ms-control-rack', mix({ electronics: 1, intel: 0.3 }, { empty: 0.1 }));
  L.spot(
    'ms-dispatch-up-desk',
    'ms-dispatch-up-desk-loot',
    mix({ electronics: 1, household: 0.6, documents: 0.4, intel: 0.2 }),
    { chance: 0.7 },
  ); // dispatch upstairs
  spots(['os-cage-shelf', 'os-shelf-1'], spotId, 'port-fuel', { under: 1.3 }); // oil store's flammables cage

  // Back Lane: welding shop, tire shop, the Smokehouse.
  L.fill('welding-tools-1', each({ industrial: 1, 'hand-tools': 0.5 }));
  L.spot('welding-shelf', 'welding-shelf-loot', 'industrial', { chance: 0.6, under: 1.3 });
  L.spot('tires-shelf-1', 'tires-shelf-1-loot', 'depot-mechanic', { chance: 0.6, under: 1.3 });
  L.spotLoot('smoke-counter', mix({ 'ships-provisions': 1, register: 0.5 }));
  L.fill('smoke-kiln-crate', mix({ 'ships-provisions': 1 }, { empty: 0.2 }));
  L.fill('smoke-shop-freezer', mix({ 'ships-provisions': 1, 'fridge-food': 0.5 }, { empty: 0.3 }));
  L.spot('smoke-packing-shelf', 'smoke-packing-shelf-loot', 'ships-provisions', {
    chance: 0.6,
    under: 1.3,
  });

  // ---- South
  // Ferry Terminal: passengers' things, the cash room and ticket office safes, servers.
  L.fill(
    'ferry-u-24-office-safe',
    each({ 'cash-room-safe': 1, intel: 0.3, 'safe-jewelry': 0.1 }, 0.3),
    SAFE,
  ); // harbor master
  L.fill(
    ['ferry-g-41-deposit-boxes', 'ferry-g-66-deposit-boxes'],
    each({ household: 1, documents: 0.6, 'safe-jewelry': 0.3 }, 0.3),
    { kind: 'cabinet' },
  );
  spots(
    [
      'ferry-g-36-luggage-cart',
      'ferry-g-52-luggage-cart',
      'ferry-g-56-luggage-cart',
      'ferry-g-162-luggage-cart',
    ],
    spotId,
    mix({ household: 1, documents: 0.5, electronics: 0.4 }),
    { chance: 0.5 },
  );
  L.fill(
    ['ferry-u-67-server-rack', 'ferry-u-68-server-rack'],
    mix({ 'computer-parts-highend': 1, 'computer-parts-basic': 0.5, intel: 0.2 }, { empty: 0.1 }),
  );
  spots(
    ['ferry-u-11-ops-table', 'ferry-u-48-ops-table'],
    spotId,
    mix({ electronics: 1, intel: 0.6, documents: 0.4 }),
    { chance: 0.7 },
  );
  // the annex's spares store (its key room) and workshop: marine spares
  L.spotLoot('annex-spares-counter', mix({ 'marine-kit': 1, 'machine-parts': 0.6, register: 0.3 }));
  L.fill(
    ['annex-spares-cabinet', 'annex-cage-cabinet'],
    each({ 'marine-kit': 1, hydraulics: 0.6, 'machine-parts': 0.5 }),
  );
  L.fill(
    ['annex-tool-chest', 'annex-tool-chest-1'],
    each({ 'hand-tools': 1, 'machine-parts': 0.5, 'marine-kit': 0.3 }),
  );
  // the lamp shop and the dive store
  L.spotLoot('annex-lamp-bench', mix({ electrical: 1, 'hand-tools': 0.7 }));
  L.spot('annex-dive-desk', 'annex-dive-desk-loot', mix({ 'marine-kit': 1, documents: 0.5 }), {
    chance: 0.5,
  });
  L.fill('annex-dive-cabinet', each({ medical: 1, 'marine-kit': 0.5 }, 0.3));
  L.fill('annex-dive-locker', each({ 'marine-kit': 1, 'personal-kit': 0.5 }, 0.2));
  // the terminal's dispatch and drill room
  L.spot(
    'ferry-dispatch-desk',
    'ferry-dispatch-desk-loot',
    mix({ documents: 1, electronics: 0.5 }),
    {
      chance: 0.6,
    },
  );
  L.fill('ferry-drill-bag', each({ medical: 1 }, 0.3));
  L.fill('ferry-drill-locker', each({ 'marine-kit': 1, medical: 0.3 }, 0.2));
  L.spot('annex-office-desk-3', 'annex-office-desk-3-loot', 'documents', { chance: 0.6 });
  L.spot('annex-bench-1', 'annex-bench-1-loot', 'machine-parts', { chance: 0.6 });

  // Dockers' Club: the bars' bottles, the cellar's provisions.
  // the long bar: three spots along it, one rolled apart from another
  for (const [k, x] of [2.4, -0.6, -3.4].entries())
    L.spot('club-bar-top', k ? `club-bar-loot-${k + 1}` : 'club-bar-loot', 'bar', {
      at: [x, 0.15],
      chance: k ? 0.35 : 0.6,
    });
  L.spot('club-booth-2', 'club-booth-loot', 'bar', { chance: 0.5 });
  L.spot('club-cards', 'club-cards-loot', 'bar', { at: [0.3, 0.2], chance: 0.6 });
  spots(['club-function-bar'], spotId, 'bar', { chance: 0.6 });
  // the games room: a drink or a wager left on a pool table
  L.spot('club-pool-1', 'club-pool-loot', mix({ household: 1, till: 0.6, bar: 0.5 }), {
    at: [0.6, 0.1],
    chance: 0.6,
  });
  // the stage, by the DJ's booth; the steward's van's load
  L.spot('club-stage', 'club-stage-loot', 'electronics', { at: [-0.03, -2.74], chance: 0.6 });
  L.spot('club-gr-van', 'club-van-loot', mix({ 'ships-provisions': 1, groceries: 0.6 }), {
    at: [0.7, -0.21],
    under: 1.4,
    chance: 0.6,
  });
  spots(['club-kegs-1', 'club-kegs-3'], spotId, 'ships-provisions', { chance: 0.7 });
  L.fill('club-kitchen-fridge', mix({ 'fridge-food': 1, 'ships-provisions': 0.5 }, { empty: 0.3 }));

  // Coast Guard: rescue and patrol kit.
  L.spotLoot(
    ['cg-ops-desk', 'cg-watch-desk'],
    mix({ documents: 1, electronics: 0.6, 'military-tech': 0.3 }),
  );
  L.fill('cg-armory-cabinet', each({ 'military-tech': 1, ammo: 0.6, medical: 0.4 }, 0.2));
  L.fill('cg-shed-tools', each({ 'marine-kit': 1, hydraulics: 0.5, 'hand-tools': 0.5 }));
  L.fill('cg-watch-radio', mix({ electronics: 1, 'military-tech': 0.3 }, { empty: 0.1 }));
  L.spot('cg-crew-table', 'cg-crew-table-loot', mix({ medical: 1, documents: 0.5 }), {
    chance: 0.6,
  });

  // Pilot Station: charts and records.
  L.spot(
    'pilot-table',
    'pilot-table-loot',
    mix({ electronics: 1, 'marine-kit': 0.6, documents: 0.4 }),
    { chance: 0.6 },
  );

  L.spotLoot('pilot-desk', mix({ documents: 1, electronics: 0.6 }));
  L.fill('pilot-radio', mix({ electronics: 1, 'marine-kit': 0.3 }, { empty: 0.1 }));
  L.fill('pilot-gear-locker', each({ 'marine-kit': 1, medical: 0.3 }, 0.2));

  // Rail yard: the goods shed's mess (its freight is placed by its builder).
  L.fill('rail-mess-locker', each({ household: 1, 'hand-tools': 0.4 }, 0.2));

  // Marina: marine kit, household.
  L.spotLoot('marina-shop-counter', mix({ 'marine-kit': 1, register: 0.5 }));
  L.fill('marina-shed-tools', each({ 'marine-kit': 1, hydraulics: 0.4, 'hand-tools': 0.4 }));
  spots(['marina-store-shelf-1', 'marina-store-shelf-2'], spotId, 'marine-kit', {
    chance: 0.7,
    under: 1.3,
  });
  L.spot(
    'marina-shop-display',
    'marina-shop-display-loot',
    mix({ 'marine-kit': 1, household: 0.5 }),
    { at: [0.46, 0], chance: 0.6 }, // the rim beside its cartons
  );

  // South quay: the sailboat's cockpit seat.
  L.spot('south-quay-sailboat', 'south-quay-sailboat-loot', 'marine-kit', {
    at: [-0.82, -2.75],
    chance: 0.6,
  });

  // Harbor plot: the lock-ups' tools, the café's coffee things.
  L.spot('plot-cafe-back', 'plot-cafe-coffee', 'coffee-shop', { at: [0.38, 0.05], chance: 0.5 });
  L.fill('plot-lockup-tools', each({ industrial: 1, 'hand-tools': 0.6 }));
  L.spot('plot-lockup-shelf', 'plot-lockup-shelf-loot', 'industrial', { chance: 0.6, under: 1.3 });

  // ---- East
  // Cargo Docks: break-bulk freight; the stevedores' tower shipping records.
  L.spot('bb-gear-bench', 'bb-gear-bench-loot', mix({ 'hand-tools': 1, 'marine-kit': 0.5 }), {
    chance: 0.6,
  });
  spots(
    ['bb-office-desk', 'st-tally-desk-1', 'st-tally-desk-2'],
    spotId,
    mix({ household: 1, 'hand-tools': 0.5, electronics: 0.4, documents: 0.4 }),
    { chance: 0.5 },
  );

  // Shipyard Workshop: welding and fabrication, marine and hydraulic; services electrical.
  L.fill(
    ['ws-tool-chest-1', 'ws-tool-chest-2'],
    each({ industrial: 1, hydraulics: 0.5, 'machine-parts': 0.5 }),
  );
  spots(['ws-crib-shelf-1', 'ws-crib-shelf-3'], spotId, mix({ industrial: 1, hydraulics: 0.5 }), {
    chance: 0.7,
    under: 1.3,
  });
  spots(
    ['ws-stores-shelf-1', 'ws-stores-shelf-2'],
    spotId,
    mix({ hydraulics: 1, 'machine-parts': 1 }),
    { chance: 0.7, under: 1.3 },
  );
  L.spot(
    'ws-foreman-desk',
    'ws-foreman-desk-loot',
    mix({ 'machine-parts': 1, 'hand-tools': 0.5, documents: 0.4 }),
    { chance: 0.6 },
  );
  L.fill('ss-switchgear', each({ electrical: 1, substation: 0.3 }, 0.15));
  L.fill('ss-yard-chest', each({ hydraulics: 1, 'machine-parts': 0.6 }));

  // Slipway: the ship on the slip, her fitters' gear; mid, light.
  L.fill('sw-tween-chest', each({ hydraulics: 1, 'marine-kit': 0.6, 'hand-tools': 0.5 }));
  L.spotLoot('sw-tween-table', mix({ hydraulics: 1, 'machine-parts': 0.6 }));
  L.spot('sw-tween-drums', 'sw-tween-drums-loot', 'hydraulics', { chance: 0.5 });
  L.spot('sw-hold-plates', 'sw-hold-plates-loot', mix({ 'marine-kit': 1, hydraulics: 0.5 }), {
    chance: 0.5,
  });
  L.spot('sw-main-drum', 'sw-main-drum-loot', 'marine-kit', { chance: 0.6 });

  // Tug Base: marine kit, hydraulics, the crew's household.
  L.spot('ts-office-shelf', 'ts-office-shelf-loot', mix({ 'marine-kit': 1, documents: 0.3 }), {
    chance: 0.7,
    under: 1.3,
  });
  L.spot(
    'ts-skipper-desk',
    'ts-skipper-desk-loot',
    mix({ 'marine-kit': 0.6, electronics: 0.6, household: 0.6, documents: 0.4 }),
    { chance: 0.6 },
  );
  spots(
    ['tug-a-mess-table', 'tug-b-mess-table'],
    spotId,
    mix({ household: 1, 'ships-provisions': 0.5 }),
    { chance: 0.5 },
  );

  // Storage Sheds: trade goods in bond.
  L.spotLoot(
    ['s1-counter-1', 's1-counter-2', 's1-counter-3'],
    mix({ 'ships-provisions': 1, 'marine-kit': 1, register: 0.4 }),
  );
  // in bond: the odd case of the estate reserve among the bar stock
  spots(
    ['s2-cage-display'],
    spotId,
    mix({ bar: 1, contraband: 0.6, 'fine-wine': 0.08, 'high-value': 0.1 }),
    { at: [0.46, 0], chance: 0.7, under: 1.3 },
  );
  spots(['s2-cage-cartons-1', 's2-cage-cartons-2'], spotId, 'contraband', { chance: 0.6 });
  L.fill(
    ['s2-opened-1', 's2-bay-c5-1'],
    each({ 'ships-provisions': 1, luxuries: 0.3, contraband: 0.2 }, 0.3),
  );
  spots(['s1-display-1'], spotId, mix({ 'ships-provisions': 1, 'marine-kit': 0.6 }), {
    at: [0.46, 0],
    chance: 0.6,
    under: 1.3,
  });

  // Boat Jetty: a crew footlocker, marine kit.
  L.fill('jetty-cabin-footlocker', each({ 'marine-kit': 1, household: 0.6 }, 0.3));
  L.spot('bj-crates-1', 'bj-crates-1-loot', 'marine-kit', { chance: 0.5 });

  // Trawler: provisions, the crew's things; the wheelhouse a small high chance.
  L.spot('tr-hatch', 'tr-hatch-loot', mix({ 'ships-provisions': 1, household: 0.5 }));
  L.spot(
    'tr-wheel-console',
    'tr-wheel-console-loot',
    mix({ electronics: 1, 'marine-kit': 0.6, documents: 0.3, 'high-value': 0.15 }),
    { chance: 0.7 },
  );

  // ---- Ships: the supply ship's stores (the cargo ship is port-ship.mjs's).
  L.fill('osv-tools', each({ industrial: 1, hydraulics: 0.5 }));
  L.fill('osv-mess-fridge', mix({ 'ships-provisions': 1, 'fridge-food': 0.6 }, { empty: 0.3 }));
  L.spot(
    'osv-office-desk-1',
    'osv-office-desk-1-loot',
    mix({ electronics: 0.6, household: 0.6, 'ships-provisions': 0.6, documents: 0.4 }),
    { chance: 0.6 },
  );
  L.spot('osv-office-desk-2', 'osv-office-desk-2-loot', 'medical', { chance: 0.7 });
  L.spot('osv-mess-table-1', 'osv-mess-table-1-loot', 'ships-provisions', { chance: 0.6 });

  // The pieces from the user's walk of Port (port-furnish.mjs).
  // custody: what was taken off the prisoners; the duty office: the day's takings
  L.fill('customs-prop-boxes', each({ household: 1, 'safe-jewelry': 0.3, documents: 0.5 }, 0.3), {
    kind: 'cabinet',
  });
  L.fill(['customs-prop-bag', 'customs-prop-case'], each({ household: 1, contraband: 0.4 }, 0.2));
  L.fill('customs-duty-case', each({ household: 1, contraband: 0.3 }, 0.2));
  L.spot('customs-duty-cash-desk', 'customs-duty-desk-loot', 'cash-room-safe', { chance: 0.5 });
  L.fill('customs-shed-tools', each({ 'hand-tools': 1, 'depot-mechanic': 0.5 }, 0.2));
  L.fill('customs-dock-s-crate', each({ contraband: 0.4, 'marine-kit': 1, household: 0.6 }, 0.3));
  L.fill('customs-dock-n-cabinet', each({ 'hand-tools': 1, contraband: 0.3, documents: 0.2 }, 0.3));
  L.fill('customs-scan-suitcase', each({ household: 1, contraband: 0.5 }, 0.2));
  L.spot('customs-u-20-metal-desk', 'customs-cash-desk-loot', 'cash-room-safe', {
    at: [0.1, 0.2],
    chance: 0.5,
  });
  L.spot('customs-u-34-ops-table', 'customs-ops-loot', mix({ electronics: 1, documents: 0.3 }), {
    at: [0.4, 0.2],
    chance: 0.7,
  });
  L.spot(
    'customs-u-5-metal-desk',
    'customs-scan-desk-loot',
    mix({ contraband: 1, electronics: 0.6 }),
    { at: [0.3, 0.2], chance: 0.6 },
  );
  for (const id of ['customs-u-41-metal-desk', 'customs-u-44-metal-desk'])
    L.spot(id, `${id}-loot`, mix({ electronics: 1, household: 0.6, documents: 0.3 }), {
      at: [-0.3, 0.2],
      chance: 0.6,
    });
  L.spot('club-terrace-bench-1', 'club-terrace-loot', 'bar', { at: [0.3, 0], chance: 0.6 });
  L.spot('cq-bench-1', 'cq-bench-loot', 'fridge-food', { at: [0.2, 0], chance: 0.8 });
  L.fill(
    'site-tool-chest',
    each({ 'hand-tools': 1, 'power-tools': 0.5, 'building-materials': 1 }, 0.2),
  );
  L.fill('site-1-footlocker', each({ 'building-materials': 1, 'personal-kit': 0.5 }, 0.3));
  L.fill('ss-hall-cabinet', each({ substation: 1 }, 0.6));
  L.fill('ss-hall-chest', each({ 'hand-tools': 1, substation: 0.5 }, 0.5));
  L.fill(
    'wh-hv-crate',
    each({ electronics: 1, 'computer-parts-highend': 0.4, 'high-value': 0.25 }, 0.2),
  );
  for (const id of ['wh-hv-shelf-2', 'wh-hv-shelf-3'])
    L.spot(id, `${id}-loot`, mix({ electronics: 1, 'high-value': 0.2 }), {
      chance: 0.6,
      under: 1.9,
    });
  L.fill(
    ['cs-chill-freight-1', 'cs-chill-freight-2'],
    each({ 'fridge-food': 1, groceries: 0.6 }, 0.2),
  );
  L.fill(
    ['wh-sb-records-server-1', 'wh-sb-records-server-2'],
    mix({ 'computer-parts-basic': 1, electronics: 0.5 }),
  );
  L.fill('depot-kiln-chest', each({ 'hand-tools': 1, industrial: 0.5 }, 0.3));
  L.fill('depot-shed-chest', each({ 'hand-tools': 1, 'power-tools': 0.5, industrial: 0.5 }, 0.2));
  L.fill(
    'depot-manager-cabinet',
    each({ 'building-materials': 0.6, household: 1, documents: 0.3 }, 0.3),
  );
  L.spot(
    'wh-sb-manager-desk',
    'wh-sb-manager-loot',
    mix({ electronics: 1, jewelry: 0.3, documents: 0.2 }),
    {
      at: [0.4, 0],
      chance: 0.7,
    },
  );
  L.fill(
    [
      'ferry-food-suitcase',
      'ferry-belt-suitcase',
      'ferry-carousel-bag-1',
      'ferry-carousel-bag-2',
      'ferry-carousel-bag-3',
    ],
    each({ household: 1, keepsakes: 0.4 }, 0.2),
  );
  // the first-aid room's medicine cabinet (its trolley and bag hold their own kinds)
  L.fill('ferry-g-26-metal-cabinet', each({ medical: 1 }, 0.3));
  L.spot('ferry-g-127-food-court-table', 'ferry-food-loot', 'fridge-food', { chance: 0.6 });

  // The big floors (loot-report.mjs --gaps): the containers are port-furnish.mjs's, with loose
  // spots on the loads and benches already there.
  // Main Warehouse: general freight
  const freight = each({ industrial: 1, household: 0.7, electronics: 0.7 }, 0.2);
  L.fill(['wh-hb-crate', 'wh-dock-crate', 'wh-pick-crate'], freight);
  L.fill('wh-ms-tools', each({ 'hand-tools': 1, industrial: 0.6 }, 0.2));
  L.fill('wh-pick-toolbox', each({ 'hand-tools': 1, 'power-tools': 0.4 }, 0.2));
  L.fill(
    ['wh-dock-locker', 'wh-pick-locker', 'wh-bins-locker'],
    each({ household: 1, 'personal-kit': 0.5 }, 0.3),
  );
  spots(
    [
      ...['wh-pt-floor-2-n-lo', 'wh-pt-floor-6-n-lo', 'wh-ms-pallet-4'],
      ...['wh-pt-belt1-3', 'wh-pt-belt1-5', 'wh-sort-n-4', 'wh-sort-s-5'],
    ],
    spotId,
    mix({ industrial: 0.6, household: 1, electronics: 1, ...ROBOT }),
    { chance: 0.5 },
  );
  // its cold store: frozen stock, the plant's tools, the dispatch clerk's things
  L.fill(
    [
      'cs-frz1-crate',
      'cs-frz1-crate-2',
      'cs-frz2-crate',
      'cs-dispatch-crate',
      'cs-dispatch-crate-2',
    ],
    each({ 'fridge-food': 1, groceries: 0.6, 'ships-provisions': 0.6 }, 0.2),
  );
  L.fill('cs-plant-tools', each({ 'hand-tools': 1, electrical: 0.6, 'machine-parts': 0.5 }, 0.2));
  L.fill('cs-office-locker', each({ household: 1, 'personal-kit': 0.5 }, 0.3));
  spots(
    ['cs-packing-bench-2', 'cs-packing-bench-4', 'cs-chill-crates-5', 'cs-ds-pallets-14'],
    spotId,
    mix({ 'fridge-food': 1, groceries: 0.7, 'ships-provisions': 0.5 }),
    { chance: 0.6 },
  );
  L.spot('cs-corr-pallets-3', 'cs-corr-pallets-3-loot', 'groceries', { chance: 0.5 });
  L.spot('cs-office-desk', 'cs-office-desk-loot', mix({ electronics: 1, household: 0.6 }), {
    at: [0.5, 0],
    chance: 0.6,
  });

  // Shipyard Workshop's halls and steel shed
  L.fill(
    [
      ...['ws-frame-tools', 'ws-rolls-tools', 'ws-hall-tools', 'ws-bay-tools', 'ws-stores-tools'],
      ...['ss-steel-tools-1', 'ss-steel-tools-2'],
    ],
    each({ industrial: 1, hydraulics: 0.4, 'machine-parts': 0.4 }, 0.2),
  );
  L.fill(
    ['ws-panel-locker', 'ws-frame-locker', 'ws-container-locker', 'ss-steel-locker'],
    each({ 'hand-tools': 1, 'personal-kit': 0.5, industrial: 0.5 }, 0.3),
  );
  L.fill(
    ['ws-parts-crate', 'ws-hall-crate', 'ws-north-crate'],
    each({ 'marine-kit': 1, hydraulics: 0.6, 'machine-parts': 0.6 }, 0.2),
  );
  spots(
    ['ws-panel-1', 'ws-panel-2', 'ws-plates-2', 'ss-plates-1', 'ss-plates-2'],
    spotId,
    mix({ industrial: 1, 'hand-tools': 0.4 }),
    { chance: 0.5 },
  );
  // its strip's rooms: the trades' tools and stores, the yard office's records
  L.fill(
    ['ws-pipe-tools', 'ws-crib-tools', 'ws-prop-tools', 'ws-rig-tools', 'ws-loft-tools'],
    each({ industrial: 1, hydraulics: 0.5, 'hand-tools': 0.5 }, 0.2),
  );
  L.fill('ws-paint-cabinet', each({ industrial: 1, 'machine-parts': 0.5 }, 0.1));
  L.fill(['ws-xray-cabinet', 'ws-xray-toolbox'], each({ electronics: 1, industrial: 0.6 }, 0.15));
  L.fill(
    ['ws-change-locker', 'ws-pattern-locker'],
    each({ 'personal-kit': 1, household: 0.5 }, 0.3),
  );
  L.fill(
    ['ws-prop-crate', 'ws-rig-crate'],
    each({ 'marine-kit': 1, hydraulics: 0.6, 'machine-parts': 0.6 }, 0.2),
  );
  spots(
    ['ws-paint-shelf-1', 'ws-paint-shelf-2'],
    spotId,
    mix({ industrial: 1, 'building-materials': 0.5 }),
    { chance: 0.7, under: 1.3 },
  );
  L.spot('ws-meeting-table', 'ws-meeting-table-loot', mix({ electronics: 1, household: 0.5 }), {
    chance: 0.6,
  });
  L.spot('ws-stores-desk', 'ws-stores-desk-loot', mix({ hydraulics: 1, 'machine-parts': 1 }), {
    chance: 0.6,
  });

  // Storage Sheds and their yard: trade goods, the porters' things
  L.fill(
    ['s2-hall-crate-1', 's2-hall-crate-2', 'yard-crate'],
    each({ 'ships-provisions': 1, 'marine-kit': 0.6, luxuries: 0.3, contraband: 0.15 }, 0.2),
  );
  L.fill(
    ['s1-hall-tools', 's2-hall-tools', 'sheds-road-tools'],
    each({ 'hand-tools': 1, 'marine-kit': 0.6 }, 0.2),
  );
  L.fill(
    ['s1-bay-locker-1', 's1-bay-locker-2', 's1-loft-locker', 's2-hall-locker'],
    each({ 'marine-kit': 1, household: 0.7, 'personal-kit': 0.4 }, 0.3),
  );
  spots(
    ['s1-loft-lifejackets'],
    spotId,
    mix({ 'ships-provisions': 1, 'marine-kit': 0.6, bar: 0.4 }),
    {
      chance: 0.6,
    },
  );
  spots(
    ['s2-bay-a3-2', 's2-bay-b3-4', 's2-bay-d1-1'],
    spotId,
    mix({ 'ships-provisions': 1, 'marine-kit': 0.6, bar: 0.4, ...ROBOT }),
    { chance: 0.6 },
  );
  L.spotLoot(
    ['s2-bench-1', 's2-bench-2'],
    mix({ 'ships-provisions': 1, 'marine-kit': 0.6, 'hand-tools': 0.4 }),
  );
  // beside their computers
  spots(['s1-office-desk', 's2-office-desk-2'], spotId, mix({ electronics: 1, household: 1 }), {
    at: [0.5, 0],
    chance: 0.6,
  });
  spots(['yard-crates-1', 'yard-crates-2'], spotId, 'marine-kit', { chance: 0.5 });

  // Ferry Terminal: the annex's racks and mezzanine, and bags left in the hall
  L.fill('annex-hall-crate', each({ 'marine-kit': 1, 'machine-parts': 0.6 }, 0.2));
  L.fill('annex-hall-locker', each({ 'hand-tools': 1, 'personal-kit': 0.5 }, 0.3));
  L.fill('annex-mezz-toolbox', each({ 'hand-tools': 1, 'machine-parts': 0.5 }, 0.2));
  spots(
    [
      'annex-mezz-cartons',
      'annex-survey-boat',
      'annex-pallet-2',
      'annex-bay-1',
      'annex-goods-bench',
    ],
    spotId,
    mix({ 'marine-kit': 1, 'machine-parts': 0.6 }),
    { chance: 0.5 },
  );
  L.fill(['ferry-hall-bag', 'ferry-hall-suitcase'], each({ household: 1, keepsakes: 0.4 }, 0.2));

  // Cargo Docks' berth shed
  L.fill('bb-hall-crate', freight);
  L.fill('bb-hall-tools', each({ 'hand-tools': 1, 'marine-kit': 0.5 }, 0.2));
  L.fill('bb-deck-locker', each({ household: 1, 'personal-kit': 0.5 }, 0.3));
  spots(
    ['bb-office-shelf', 'bb-gear-shelf'],
    spotId,
    mix({ industrial: 1, 'marine-kit': 0.6, ...ROBOT }),
    {
      chance: 0.5,
      under: 1.5,
    },
  );

  // Customs' halls upstairs, and the machine shop's rows
  L.fill('customs-unh-locker', each({ household: 1, contraband: 0.4 }, 0.3));
  L.fill('customs-uwh-suitcase', each({ household: 1, contraband: 0.5 }, 0.2));
  L.fill('ms-row-tools', shopTools);

  // The ships' empty decks and holds. The cargo ship's crew: their kit.
  const crew = each({ household: 1, 'personal-kit': 0.5, rigs: 0.15 }, 0.25);
  L.fill(
    [
      'cm-h1-locker',
      'cm-deck-locker',
      'cm-h1-top-locker',
      'cm-bow-locker',
      'cm-mess-locker',
      'cm-wing-locker',
    ],
    crew,
  );
  L.fill('cm-h1-top-bag', crew);
  L.fill(['cm-h3-freight-2', 'cm-deck-crate', 'cm-h1-top-crate'], CARGO_MIX);
  L.fill(
    ['cm-er-chest-2', 'cm-er-flat-toolbox', 'cm-deck-toolbox', 'cm-wing-toolbox'],
    each({ industrial: 1, hydraulics: 0.6, 'machine-parts': 0.6 }, 0.15),
  );
  L.fill('cm-er-flat-locker', each({ 'machine-parts': 1, 'personal-kit': 0.5 }, 0.25));
  // her officers', toward the top
  L.fill(
    'cm-bridge-locker',
    each({ electronics: 1, household: 0.5, documents: 0.2, intel: 0.1 }, 0.2),
  );
  spots(
    ['cm-bridge-console-2', 'cm-wing-w-console', 'cm-wing-e-console', 'cm-ecr-console'],
    spotId,
    mix({ electronics: 1, intel: 0.15 }),
    { chance: 0.5 },
  );
  spots(['cm-mess-table-1', 'cm-lounge-table'], spotId, mix({ household: 1, bar: 0.5 }), {
    chance: 0.6,
  });
  // the supply ship: her stores and her crew's things
  L.fill(
    ['osv-stores-crate', 'osv-deck-crate'],
    each({ 'ships-provisions': 1, industrial: 0.6, medical: 0.3 }, 0.2),
  );
  L.fill('osv-engine-tools', each({ 'hand-tools': 1, hydraulics: 0.6, 'machine-parts': 0.5 }, 0.2));
  L.fill(
    ['osv-engine-locker', 'osv-fore-locker', 'osv-deck-locker', 'osv-cabin-locker'],
    each({ household: 1, 'marine-kit': 0.5, 'personal-kit': 0.4 }, 0.3),
  );
  L.fill('osv-bridge-bag', each({ electronics: 1, 'marine-kit': 0.6, documents: 0.2 }, 0.2));
  L.spot(
    'osv-mess-table-2',
    'osv-mess-table-2-loot',
    mix({ 'ships-provisions': 1, household: 1 }),
    {
      chance: 0.6,
    },
  );

  // Lockers can't be searched, any of them (the user's call). The builders' rows of banks are
  // thinned to these, one or two a room.
  const LOCKERS = new Set([
    ...['customs-g-47-locker-bank', 'customs-g-49-locker-bank', 'cp-guardhouse-lockers'],
    ...['cg-ready-lockers', 'ts-lockers-1', 'osv-lockers', 'st-lockers-1', 'ws-lockers-2'],
    ...['bw-g-28-locker-bank', 'wh-sb-lockers-1', 'wh-sb-lockers-2'],
    ...['depot-mess-lockers', 'mg-parts-lockers', 'mg-lockers-1', 'mg-mezz-lockers'],
    ...['ms-break-lockers', 'ms-lockers-2', 'ms-lockers-4', 'ferry-pilots-lockers'],
    ...['ferry-g-103-locker-bank', 'ferry-g-106-locker-bank', 'annex-mess-lockers'],
  ]);
  const thinLockers = (list) => {
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].prefab === 'locker-bank' && !LOCKERS.has(list[i].id)) list.splice(i, 1);
      else if (list[i].nodes) thinLockers(list[i].nodes);
    }
  };
  thinLockers(nodes);

  // The pieces furnish adds from the user's walk
  L.fill(
    ['yc-top-chest', 'bb-deck-chest', 's1-paint-chest'],
    each({ 'hand-tools': 1, industrial: 0.6, 'marine-kit': 0.4 }, 0.2),
  );
  L.fill('cs-chill-chest', each({ 'hand-tools': 1, 'machine-parts': 0.6 }, 0.2));
  L.spot('annex-mezz-cases', 'annex-mezz-cases-loot', mix({ weapons: 1, attachments: 1 }), {
    chance: 0.4,
  });

  L.done('port');
}
