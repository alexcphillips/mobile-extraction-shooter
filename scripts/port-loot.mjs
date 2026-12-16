// Port's loot pass (PT-21): what each place's containers and loose spots hold, to
// docs/features/maps/port.md → Loot by place. Run by gen-port last, over the built nodes by id, through
// the map kit (mapkit/loot-pass.mjs).
// Places whose builders set their own loot (the Substation, the cargo ship, the rail yard, the
// Ferry Terminal's keys, the Customs director's key) aren't repeated here.

import { SAFE, blend, each, lootPass, mix } from './mapkit/loot-pass.mjs';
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
  // The warehouse shuttle robot lies loose in warehouse and cargo places only (looting.md):
  // the warehouse-goods and rail-freight blends hold it.

  // ---- West
  // Customs Office: seized goods, the firearms locker; high, heavy; the vault top.
  L.fill('customs-director-safe', mix({ vault: 1 }));
  L.spotLoot('customs-armory-counter', blend('armory'));
  spots(
    ['customs-armory-cases', 'customs-cage-a-cases', 'customs-g-56-rifle-case-stack'],
    spotId,
    blend('armory'),
    { chance: 0.6 },
  );
  spots(['customs-armory-ammo', 'customs-g-55-ammo-can-stack'], spotId, 'ammo');
  spots(
    ['customs-cage-b-1', 'customs-cage-b-2', 'customs-dock-n-1', 'customs-dock-s-5'],
    spotId,
    'contraband',
    { chance: 0.6 },
  );
  L.fill('customs-cage-b-3', blend('seized-goods'));
  spots(
    ['customs-g-10-evidence-shelf', 'customs-g-11-evidence-shelf'],
    spotId,
    blend('smugglers-haul'),
    { under: 1.3 },
  );
  spots(
    ['customs-g-25-folding-table', 'customs-g-26-folding-table'],
    spotId,
    blend('smugglers-haul'),
    { chance: 0.5 },
  );
  spots(['customs-g-5-lab-bench', 'customs-g-7-lab-bench'], spotId, blend('seized-goods'), {
    chance: 0.6,
  });
  spots(
    ['customs-u-15-cash-counting-table', 'customs-u-17-cash-counting-table'],
    spotId,
    'cash-room-safe',
    { chance: 0.5 },
  );
  spots(['customs-u-23-cash-shelf', 'customs-u-25-cash-shelf'], spotId, 'till', {
    chance: 0.5,
    under: 1.3,
  });

  // Building Site: building materials, the trades' tools in the open store; low, light.
  L.spot('site-2-crate', 'site-2-crate-loot', 'building-materials');
  L.spot('site-bags-1', 'site-bags-1-loot', 'building-materials', { chance: 0.5 });
  L.spot('site-0-lumber', 'site-0-lumber-loot', 'building-materials', { chance: 0.6 });
  L.spot('site-1-bags', 'site-1-bags-loot', 'building-materials', { chance: 0.5 });
  L.spot('site-store-2', 'site-store-2-loot', blend('building-site'), { chance: 0.7 });

  // Radio Hut: electrical, electronics, a chance of intel; mid, light.
  L.fill('radio-cabinet', blend('electrician', 0.09));
  L.fill('radio-rack', blend('tech-shop'));

  // ---- North
  // North Checkpoint: the guards' armory (the gun rack and ammo crate are the builder's).
  L.spotLoot('cp-guardhouse-rack', blend('armory'));
  L.spot('cp-guardhouse-desk', 'cp-guardhouse-desk-loot', blend('army-stores'));

  // Container Yard: electronics; the inspection bay's one seized-goods roll.
  L.spot('yc-customs-cargo-2', 'yc-customs-cargo-2-loot', blend('seized-goods'), { chance: 0.6 });
  spots(['yc-customs-cargo-3', 'yc-flat-north-crate-1'], spotId, blend('freight-floor'), {
    chance: 0.5,
  });

  // Fuel Depot: port-fuel, hydraulics; low to mid, medium.
  L.fill('loading-switchgear', blend('electrician', 0.13));
  L.spot('fuel-office-desk', 'fuel-office-desk-loot', blend('fuel-store'), { chance: 0.7 });
  L.spot('foam-skid', 'foam-skid-loot', blend('fuel-store'), { chance: 0.7 });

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
    blend('freight-floor'),
    { chance: 0.6 },
  );
  spots(['wh-gi-cage-pallet-1', 'wh-gi-cage-pallet-2'], spotId, blend('high-value-cage'), {
    chance: 0.7,
  });
  // Cold store (the warehouse's): what's left on the packing line.
  spots(['cs-packing-bench-1', 'cs-packing-bench-3'], spotId, 'fridge-food', { chance: 0.6 });

  // Pallet depot: building materials, industrial; low, light.
  L.fill('depot-shed-tools', blend('workbench'));
  L.spot('depot-manager-desk', 'depot-manager-desk-loot', blend('records-cabinet'), {
    chance: 0.7,
  });
  L.spot('depot-bench-1', 'depot-bench-1-loot', blend('building-site'), {
    at: [0.7, 0], // on the parts bin: the pallet under repair covers the rest
    chance: 0.6,
  });

  // Dorms: workers' belongings, thin for the many rooms (the user's call: the open rooms'
  // halved, so each piece is empty twice as often); the west block's north-end flat bedroom
  // one high stash.
  /** A blend half as rich: its empty share raised so it rolls half as often. */
  const halved = (id, empty = 0) => blend(id, Math.round((1 - (1 - empty) / 2) * 100) / 100);
  const open = (kind) => new RegExp(`^b[ns]-[gu]-\\d+-${kind}$`);
  L.fill(open('footlocker'), halved('bedside', 0.38));
  L.fill(open('duffle-bag'), halved('home', 0.45));
  L.fill(open('suitcase'), halved('personal-bag', 0.43));
  L.fill(open('wardrobe'), halved('home', 0.61));
  L.fill(open('metal-cabinet'), halved('home', 0.11));
  // one table needs no blend: half as often, as it was
  L.fill(open('fridge-v2'), mix({ 'fridge-food': 1 }, { empty: 4 }));
  L.fill(open('medicine-cabinet'), halved('pharmacy', 0.23));
  L.fill(open('crash-cart'), halved('crash-cart', 0.15));
  // the loose spots built into their furniture, their own blends, there half as often
  for (const [kind, id] of Object.entries({
    nightstand: 'bedside',
    desk: 'office-desk',
    'tv-unit': 'living-room',
    'kitchen-run': 'kitchen',
    'coffee-table': 'living-room',
    'prep-table': 'kitchen',
    'kitchen-range': 'kitchen',
    workbench: 'workbench',
  }))
    L.spotLoot(L.ids(open(kind)), halved(id));
  // the west block as it was
  L.fill('bw-u-29-footlocker', blend('bedside', 0.16));
  L.fill('bw-u-4-duffle-bag', blend('home', 0.14));
  L.fill(['bw-u-7-wardrobe', 'bw-u-30-wardrobe'], blend('home', 0.26));
  // the sick bay's dispensary and the two locked flats (2-210, 3-203): the Dorms' best
  L.fill('bn-g-dispensary-crate', blend('ship-medic'));
  L.fill(['bn-u-flat-wardrobe', 'bs-u-flat-wardrobe'], blend('locked-flat'));
  L.fill(['bn-u-flat-cabinet', 'bs-u-flat-cabinet'], blend('locked-flat'));
  L.fill(['bn-u-flat-locker', 'bs-u-flat-locker'], blend('army-stores'));
  L.fill(
    ['bw-g-22-refrigerator', 'bw-g-23-refrigerator'],
    mix({ 'fridge-food': 1 }, { empty: 0.3 }),
  );

  // Truck Yard: tally sheds and weighbridge documents; the canteen till and food.
  L.spot('weighbridge-hut-desk', 'weighbridge-hut-desk-loot', blend('living-room'), {
    chance: 0.6,
  });
  L.spot('weighbridge-hut-shelf', 'weighbridge-hut-shelf-loot', blend('mechanic-desk'), {
    chance: 0.5,
    under: 1.3,
  });
  L.fill('canteen-fridge', mix({ 'fridge-food': 1 }, { empty: 0.4 }));

  // Lockup court: the smugglers' stash high; the other lockups a rummage.
  // the stash behind lockup 4's false wall: its weapon crate keeps its kind's mix
  L.spot('court-stash-cases', 'court-stash-cases-loot', blend('seized-goods'));
  L.spot('court-stash-cases', 'court-stash-cases-loot-2', blend('smugglers-haul'), {
    at: [0, 0.3],
    chance: 0.7,
  });
  L.spot('court-lockup-5-cartons-1', 'court-lockup-5-cartons-1-loot', blend('warehouse-goods'), {
    chance: 0.5,
  });
  L.fill('court-lockup-2-cabinet', blend('warehouse-goods', 0.12));
  L.fill('court-lockup-3-tools', blend('workbench'));
  L.fill(['court-works-tools-1', 'court-works-tools-2'], blend('mechanic'));
  spots(['court-parts-shelf-1', 'court-parts-batteries'], spotId, 'depot-mechanic', {
    chance: 0.6,
    under: 1.3,
  });

  // Maintenance Facility (roadmap PT-13): vehicle parts, electrical; the foreman's office high.
  const shopTools = blend('mechanic');
  L.fill(['mg-tool-chest-1', 'mg-tool-chest-2', 'ms-bay1-tools', 'ms-bay2-tools'], shopTools);
  L.fill(['ms-crib-tools-1', 'ms-crib-tools-2'], blend('tool-chest'));
  spots(
    ['mg-parts-shelf-1', 'mg-parts-island-2', 'mg-parts-island-4', 'mg-parts-batteries'],
    spotId,
    'depot-mechanic',
    { chance: 0.6, under: 1.3 },
  ); // parts store
  L.fill('mg-pit-crate', blend('mechanic')); // inspection pit
  L.spot('mg-foreman-desk', 'mg-foreman-desk-loot', blend('office-intel')); // foreman's office
  L.spot('mg-foreman-shelf', 'mg-foreman-shelf-loot', blend('mechanic-desk'), {
    chance: 0.7,
    under: 1.3,
  });
  L.fill(['mg-link-cabinet', 'mg-mezz-cabinet'], blend('electrician', 0.08)); // compressor room and the mezzanine
  L.fill(['mg-parts-toolbox', 'mg-mezz-toolbox', 'mg-lift-bag'], shopTools);
  L.fill(['os-tool-chest', 'os-toolbox'], blend('fuel-store', 0.1)); // oil store
  L.spot('os-shelf-2', 'os-shelf-2-loot', 'port-fuel', { chance: 0.6, under: 1.3 });
  L.spotLoot('mg-office-counter', blend('mechanic-desk'));
  L.spot('ms-control-table', 'ms-control-table-loot', blend('office-intel'), { chance: 0.7 }); // control room
  L.fill('ms-control-rack', blend('office-intel', 0.07));
  L.spot('ms-dispatch-up-desk', 'ms-dispatch-up-desk-loot', blend('office-desk'), { chance: 0.7 }); // dispatch upstairs
  spots(['os-cage-shelf', 'os-shelf-1'], spotId, 'port-fuel', { under: 1.3 }); // oil store's flammables cage

  // Back Lane: welding shop, tire shop, the Smokehouse.
  L.fill('welding-tools-1', blend('workbench'));
  L.spot('welding-shelf', 'welding-shelf-loot', 'industrial', { chance: 0.6, under: 1.3 });
  L.spot('tires-shelf-1', 'tires-shelf-1-loot', 'depot-mechanic', { chance: 0.6, under: 1.3 });
  L.spotLoot('smoke-counter', blend('harbor-counter'));
  L.fill('smoke-kiln-crate', mix({ 'ships-provisions': 1 }, { empty: 0.2 }));
  L.fill('smoke-shop-freezer', blend('galley', 0.17));
  L.spot('smoke-packing-shelf', 'smoke-packing-shelf-loot', 'ships-provisions', {
    chance: 0.6,
    under: 1.3,
  });

  // ---- South
  // Ferry Terminal: passengers' things, the cash room and ticket office safes, servers.
  L.fill('ferry-u-24-office-safe', undefined, SAFE); // harbor master
  L.fill(['ferry-g-41-deposit-boxes', 'ferry-g-66-deposit-boxes'], blend('records-cabinet', 0.14), {
    kind: 'cabinet',
  });
  spots(
    [
      'ferry-g-36-luggage-cart',
      'ferry-g-52-luggage-cart',
      'ferry-g-56-luggage-cart',
      'ferry-g-162-luggage-cart',
    ],
    spotId,
    blend('living-room'),
    { chance: 0.5 },
  );
  L.fill(['ferry-u-67-server-rack', 'ferry-u-68-server-rack'], blend('server-highend', 0.06));
  spots(['ferry-u-11-ops-table', 'ferry-u-48-ops-table'], spotId, blend('office-intel'), {
    chance: 0.7,
  });
  // the annex's spares store (its key room) and workshop: marine spares
  L.spotLoot('annex-spares-counter', blend('boat-shop'));
  L.fill(['annex-spares-cabinet', 'annex-cage-cabinet'], blend('boat-shop'));
  L.fill(['annex-tool-chest', 'annex-tool-chest-1'], blend('tool-chest'));
  // the lamp shop and the dive store
  L.spotLoot('annex-lamp-bench', blend('electrician'));
  L.spot('annex-dive-desk', 'annex-dive-desk-loot', blend('boat-locker'), {
    chance: 0.5,
  });
  L.fill('annex-dive-cabinet', blend('ship-medic', 0.17));
  L.fill('annex-dive-locker', blend('sailor-kit', 0.12));
  // the terminal's dispatch and drill room
  L.spot('ferry-dispatch-desk', 'ferry-dispatch-desk-loot', blend('harbor-office'), {
    chance: 0.6,
  });
  L.fill('ferry-drill-bag', each({ medical: 1 }, 0.3));
  L.fill('ferry-drill-locker', blend('boat-locker', 0.13));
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
  L.spot('club-pool-1', 'club-pool-loot', blend('bar-back'), {
    at: [0.6, 0.1],
    chance: 0.6,
  });
  // the stage, by the DJ's booth; the steward's van's load
  L.spot('club-stage', 'club-stage-loot', 'electronics', { at: [-0.03, -2.74], chance: 0.6 });
  L.spot('club-gr-van', 'club-van-loot', blend('galley'), {
    at: [0.7, -0.21],
    under: 1.4,
    chance: 0.6,
  });
  spots(['club-kegs-1', 'club-kegs-3'], spotId, 'ships-provisions', { chance: 0.7 });
  L.fill('club-kitchen-fridge', blend('galley', 0.17));

  // Coast Guard: rescue and patrol kit.
  L.spotLoot(['cg-ops-desk', 'cg-watch-desk'], blend('office-intel'));
  L.fill('cg-armory-cabinet', blend('army-stores', 0.09));
  L.fill('cg-shed-tools', blend('boat-tools'));
  L.fill('cg-watch-radio', blend('military-pc', 0.07));
  L.spot('cg-crew-table', 'cg-crew-table-loot', blend('ship-medic'), {
    chance: 0.6,
  });

  // Pilot Station: charts and records.
  L.spot('pilot-table', 'pilot-table-loot', blend('harbor-office'), { chance: 0.6 });

  L.spotLoot('pilot-desk', blend('harbor-office'));
  L.fill('pilot-radio', blend('harbor-office', 0.07));
  L.fill('pilot-gear-locker', blend('boat-locker', 0.13));

  // Rail yard: the goods shed's mess (its freight is placed by its builder).
  L.fill('rail-mess-locker', blend('living-room', 0.13));

  // Marina: marine kit, household.
  L.spotLoot('marina-shop-counter', blend('harbor-counter'));
  L.fill('marina-shed-tools', blend('boat-tools'));
  spots(['marina-store-shelf-1', 'marina-store-shelf-2'], spotId, 'marine-kit', {
    chance: 0.7,
    under: 1.3,
  });
  L.spot(
    'marina-shop-display',
    'marina-shop-display-loot',
    blend('boat-locker'),
    { at: [0.46, 0], chance: 0.6 }, // the rim beside its cartons
  );

  // South quay: the sailboat's cockpit seat.
  L.spot('south-quay-sailboat', 'south-quay-sailboat-loot', 'marine-kit', {
    at: [-0.82, -2.75],
    chance: 0.6,
  });

  // Harbor plot: the lock-ups' tools, the café's coffee things.
  L.spot('plot-cafe-back', 'plot-cafe-coffee', 'coffee-shop', { at: [0.38, 0.05], chance: 0.5 });
  L.fill('plot-lockup-tools', blend('workbench'));
  L.spot('plot-lockup-shelf', 'plot-lockup-shelf-loot', 'industrial', { chance: 0.6, under: 1.3 });

  // ---- East
  // Cargo Docks: break-bulk freight; the stevedores' tower shipping records.
  L.spot('bb-gear-bench', 'bb-gear-bench-loot', blend('boat-tools'), {
    chance: 0.6,
  });
  spots(['bb-office-desk', 'st-tally-desk-1', 'st-tally-desk-2'], spotId, blend('living-room'), {
    chance: 0.5,
  });

  // Shipyard Workshop: welding and fabrication, marine and hydraulic; services electrical.
  L.fill(['ws-tool-chest-1', 'ws-tool-chest-2'], blend('machine-shop'));
  spots(['ws-crib-shelf-1', 'ws-crib-shelf-3'], spotId, blend('machine-shop'), {
    chance: 0.7,
    under: 1.3,
  });
  spots(['ws-stores-shelf-1', 'ws-stores-shelf-2'], spotId, blend('hydraulics-bay'), {
    chance: 0.7,
    under: 1.3,
  });
  L.spot('ws-foreman-desk', 'ws-foreman-desk-loot', blend('toolbox'), { chance: 0.6 });
  L.fill('ss-switchgear', blend('switch-room', 0.1));
  L.fill('ss-yard-chest', blend('hydraulics-bay'));

  // Slipway: the ship on the slip, her fitters' gear; mid, light.
  L.fill('sw-tween-chest', blend('boat-tools'));
  L.spotLoot('sw-tween-table', blend('hydraulics-bay'));
  L.spot('sw-tween-drums', 'sw-tween-drums-loot', 'hydraulics', { chance: 0.5 });
  L.spot('sw-hold-plates', 'sw-hold-plates-loot', blend('boat-shop'), {
    chance: 0.5,
  });
  L.spot('sw-main-drum', 'sw-main-drum-loot', 'marine-kit', { chance: 0.6 });

  // Tug Base: marine kit, hydraulics, the crew's household.
  L.spot('ts-office-shelf', 'ts-office-shelf-loot', blend('boat-locker'), {
    chance: 0.7,
    under: 1.3,
  });
  L.spot('ts-skipper-desk', 'ts-skipper-desk-loot', blend('harbor-office'), { chance: 0.6 });
  spots(['tug-a-mess-table', 'tug-b-mess-table'], spotId, blend('ships-stores'), { chance: 0.5 });

  // Storage Sheds: trade goods in bond.
  L.spotLoot(['s1-counter-1', 's1-counter-2', 's1-counter-3'], blend('harbor-counter'));
  // in bond: the odd case of the estate reserve among the bar stock
  spots(['s2-cage-display'], spotId, blend('bonded-store'), {
    at: [0.46, 0],
    chance: 0.7,
    under: 1.3,
  });
  spots(['s2-cage-cartons-1', 's2-cage-cartons-2'], spotId, 'contraband', { chance: 0.6 });
  L.fill(['s2-opened-1', 's2-bay-c5-1'], blend('contraband-freight', 0.17));
  spots(['s1-display-1'], spotId, blend('ships-stores'), {
    at: [0.46, 0],
    chance: 0.6,
    under: 1.3,
  });

  // Boat Jetty: a crew footlocker, marine kit.
  L.fill('jetty-cabin-footlocker', blend('boat-locker', 0.16));
  L.spot('bj-crates-1', 'bj-crates-1-loot', 'marine-kit', { chance: 0.5 });

  // Trawler: provisions, the crew's things; the wheelhouse a small high chance.
  L.spot('tr-hatch', 'tr-hatch-loot', blend('ships-stores'));
  L.spot('tr-wheel-console', 'tr-wheel-console-loot', blend('harbor-office'), { chance: 0.7 });

  // ---- Ships: the supply ship's stores (the cargo ship is port-ship.mjs's).
  L.fill('osv-tools', blend('machine-shop'));
  L.fill('osv-mess-fridge', blend('galley', 0.16));
  L.spot('osv-office-desk-1', 'osv-office-desk-1-loot', blend('living-room'), { chance: 0.6 });
  L.spot('osv-office-desk-2', 'osv-office-desk-2-loot', 'medical', { chance: 0.7 });
  L.spot('osv-mess-table-1', 'osv-mess-table-1-loot', 'ships-provisions', { chance: 0.6 });

  // The pieces from the user's walk of Port (port-furnish.mjs).
  // custody: what was taken off the prisoners; the duty office: the day's takings
  L.fill('customs-prop-boxes', blend('records-cabinet', 0.14), {
    kind: 'cabinet',
  });
  L.fill(['customs-prop-bag', 'customs-prop-case'], blend('smuggler-bag', 0.13));
  L.fill('customs-duty-case', blend('smuggler-bag', 0.13));
  L.spot('customs-duty-cash-desk', 'customs-duty-desk-loot', 'cash-room-safe', { chance: 0.5 });
  L.fill('customs-shed-tools', blend('mechanic', 0.12));
  L.fill('customs-dock-s-crate', blend('sailor-kit', 0.13));
  L.fill('customs-dock-n-cabinet', blend('toolbox', 0.17));
  L.fill('customs-scan-suitcase', blend('smuggler-bag', 0.12));
  L.spot('customs-u-20-metal-desk', 'customs-cash-desk-loot', 'cash-room-safe', {
    at: [0.1, 0.2],
    chance: 0.5,
  });
  L.spot('customs-u-34-ops-table', 'customs-ops-loot', blend('office-desk'), {
    at: [0.4, 0.2],
    chance: 0.7,
  });
  L.spot('customs-u-5-metal-desk', 'customs-scan-desk-loot', blend('seized-goods'), {
    at: [0.3, 0.2],
    chance: 0.6,
  });
  for (const id of ['customs-u-41-metal-desk', 'customs-u-44-metal-desk'])
    L.spot(id, `${id}-loot`, blend('office-desk'), {
      at: [-0.3, 0.2],
      chance: 0.6,
    });
  L.spot('club-terrace-bench-1', 'club-terrace-loot', 'bar', { at: [0.3, 0], chance: 0.6 });
  L.spot('cq-bench-1', 'cq-bench-loot', 'fridge-food', { at: [0.2, 0], chance: 0.8 });
  L.fill('site-tool-chest', blend('building-site', 0.07));
  L.fill('site-1-footlocker', blend('worker-locker', 0.17));
  L.fill('ss-hall-cabinet', each({ substation: 1 }, 0.6));
  L.fill('ss-hall-chest', blend('electrician', 0.25));
  L.fill('wh-hv-crate', blend('high-value-cage', 0.11));
  for (const id of ['wh-hv-shelf-2', 'wh-hv-shelf-3'])
    L.spot(id, `${id}-loot`, blend('high-value-cage'), {
      chance: 0.6,
      under: 1.9,
    });
  L.fill(['cs-chill-freight-1', 'cs-chill-freight-2'], blend('kitchen', 0.11));
  L.fill(['wh-sb-records-server-1', 'wh-sb-records-server-2'], blend('office-pc'));
  L.fill('depot-kiln-chest', blend('workbench', 0.17));
  L.fill('depot-shed-chest', blend('tool-chest'));
  L.fill('depot-manager-cabinet', blend('living-room', 0.14));
  L.spot('wh-sb-manager-desk', 'wh-sb-manager-loot', blend('executive-desk'), {
    at: [0.4, 0],
    chance: 0.7,
  });
  L.fill(
    [
      'ferry-food-suitcase',
      'ferry-belt-suitcase',
      'ferry-carousel-bag-1',
      'ferry-carousel-bag-2',
      'ferry-carousel-bag-3',
    ],
    blend('home', 0.13),
  );
  // the first-aid room's medicine cabinet (its trolley and bag hold their own kinds)
  L.fill('ferry-g-26-metal-cabinet', each({ medical: 1 }, 0.3));
  L.spot('ferry-g-127-food-court-table', 'ferry-food-loot', 'fridge-food', { chance: 0.6 });

  // The big floors (loot-report.mjs --gaps): the containers are port-furnish.mjs's, with loose
  // spots on the loads and benches already there.
  // Main Warehouse: general freight
  const freight = blend('warehouse-goods', 0.08);
  L.fill(['wh-hb-crate', 'wh-dock-crate', 'wh-pick-crate'], freight);
  L.fill('wh-ms-tools', blend('workbench', 0.11));
  L.fill('wh-pick-toolbox', blend('toolbox', 0.13));
  L.fill(['wh-dock-locker', 'wh-pick-locker', 'wh-bins-locker'], blend('personal-bag', 0.17));
  spots(
    [
      ...['wh-pt-floor-2-n-lo', 'wh-pt-floor-6-n-lo', 'wh-ms-pallet-4'],
      ...['wh-pt-belt1-3', 'wh-pt-belt1-5', 'wh-sort-n-4', 'wh-sort-s-5'],
    ],
    spotId,
    blend('freight-floor'),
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
    blend('galley', 0.08),
  );
  L.fill('cs-plant-tools', blend('electrician', 0.09));
  L.fill('cs-office-locker', blend('personal-bag', 0.17));
  spots(
    ['cs-packing-bench-2', 'cs-packing-bench-4', 'cs-chill-crates-5', 'cs-ds-pallets-14'],
    spotId,
    blend('galley'),
    { chance: 0.6 },
  );
  L.spot('cs-corr-pallets-3', 'cs-corr-pallets-3-loot', 'groceries', { chance: 0.5 });
  L.spot('cs-office-desk', 'cs-office-desk-loot', blend('office-desk'), {
    at: [0.5, 0],
    chance: 0.6,
  });

  // Shipyard Workshop's halls and steel shed
  L.fill(
    [
      ...['ws-frame-tools', 'ws-rolls-tools', 'ws-hall-tools', 'ws-bay-tools', 'ws-stores-tools'],
      ...['ss-steel-tools-1', 'ss-steel-tools-2'],
    ],
    blend('machine-shop', 0.1),
  );
  L.fill(
    ['ws-panel-locker', 'ws-frame-locker', 'ws-container-locker', 'ss-steel-locker'],
    blend('worker-locker', 0.13),
  );
  L.fill(['ws-parts-crate', 'ws-hall-crate', 'ws-north-crate'], blend('boat-shop', 0.08));
  spots(
    ['ws-panel-1', 'ws-panel-2', 'ws-plates-2', 'ss-plates-1', 'ss-plates-2'],
    spotId,
    blend('workbench'),
    { chance: 0.5 },
  );
  // its strip's rooms: the trades' tools and stores, the yard office's records
  L.fill(
    ['ws-pipe-tools', 'ws-crib-tools', 'ws-prop-tools', 'ws-rig-tools', 'ws-loft-tools'],
    blend('workbench', 0.09),
  );
  L.fill('ws-paint-cabinet', blend('machine-shop', 0.06));
  L.fill(['ws-xray-cabinet', 'ws-xray-toolbox'], blend('warehouse-goods', 0.09));
  L.fill(['ws-change-locker', 'ws-pattern-locker'], blend('personal-bag', 0.17));
  L.fill(['ws-prop-crate', 'ws-rig-crate'], blend('boat-shop', 0.08));
  spots(['ws-paint-shelf-1', 'ws-paint-shelf-2'], spotId, blend('building-site'), {
    chance: 0.7,
    under: 1.3,
  });
  L.spot('ws-meeting-table', 'ws-meeting-table-loot', blend('office-desk'), {
    chance: 0.6,
  });
  L.spot('ws-stores-desk', 'ws-stores-desk-loot', blend('hydraulics-bay'), {
    chance: 0.6,
  });

  // Storage Sheds and their yard: trade goods, the porters' things
  L.fill(['s2-hall-crate-1', 's2-hall-crate-2', 'yard-crate'], blend('ships-stores', 0.09));
  L.fill(['s1-hall-tools', 's2-hall-tools', 'sheds-road-tools'], blend('boat-tools', 0.11));
  L.fill(
    ['s1-bay-locker-1', 's1-bay-locker-2', 's1-loft-locker', 's2-hall-locker'],
    blend('sailor-kit', 0.13),
  );
  spots(['s1-loft-lifejackets'], spotId, blend('ships-stores'), {
    chance: 0.6,
  });
  spots(['s2-bay-a3-2', 's2-bay-b3-4', 's2-bay-d1-1'], spotId, blend('ships-stores'), {
    chance: 0.6,
  });
  L.spotLoot(['s2-bench-1', 's2-bench-2'], blend('ships-stores'));
  // beside their computers
  spots(['s1-office-desk', 's2-office-desk-2'], spotId, blend('office-desk'), {
    at: [0.5, 0],
    chance: 0.6,
  });
  spots(['yard-crates-1', 'yard-crates-2'], spotId, 'marine-kit', { chance: 0.5 });

  // Ferry Terminal: the annex's racks and mezzanine, and bags left in the hall
  L.fill('annex-hall-crate', blend('boat-shop', 0.11));
  L.fill('annex-hall-locker', blend('worker-locker', 0.17));
  L.fill('annex-mezz-toolbox', blend('toolbox', 0.12));
  spots(
    [
      'annex-mezz-cartons',
      'annex-survey-boat',
      'annex-pallet-2',
      'annex-bay-1',
      'annex-goods-bench',
    ],
    spotId,
    blend('boat-shop'),
    { chance: 0.5 },
  );
  L.fill(['ferry-hall-bag', 'ferry-hall-suitcase'], blend('home', 0.13));

  // Cargo Docks' berth shed
  L.fill('bb-hall-crate', freight);
  L.fill('bb-hall-tools', blend('boat-tools', 0.12));
  L.fill('bb-deck-locker', blend('personal-bag', 0.17));
  spots(['bb-office-shelf', 'bb-gear-shelf'], spotId, blend('freight-floor'), {
    chance: 0.5,
    under: 1.5,
  });

  // Customs' halls upstairs, and the machine shop's rows
  L.fill('customs-unh-locker', blend('smuggler-bag', 0.18));
  L.fill('customs-uwh-suitcase', blend('smuggler-bag', 0.12));
  L.fill('ms-row-tools', shopTools);

  // The ships' empty decks and holds. The cargo ship's crew: their kit.
  const crew = blend('personal-bag', 0.13);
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
    blend('machine-shop', 0.06),
  );
  L.fill('cm-er-flat-locker', blend('worker-locker', 0.14));
  // her officers', toward the top
  L.fill('cm-bridge-locker', blend('office-desk', 0.1));
  spots(
    ['cm-bridge-console-2', 'cm-wing-w-console', 'cm-wing-e-console', 'cm-ecr-console'],
    spotId,
    blend('office-desk'),
    { chance: 0.5 },
  );
  spots(['cm-mess-table-1', 'cm-lounge-table'], spotId, blend('bar-back'), {
    chance: 0.6,
  });
  // the supply ship: her stores and her crew's things
  L.fill(['osv-stores-crate', 'osv-deck-crate'], blend('ships-stores', 0.1));
  L.fill('osv-engine-tools', blend('tool-chest'));
  L.fill(
    ['osv-engine-locker', 'osv-fore-locker', 'osv-deck-locker', 'osv-cabin-locker'],
    blend('sailor-kit', 0.14),
  );
  L.fill('osv-bridge-bag', blend('harbor-office', 0.1));
  L.spot('osv-mess-table-2', 'osv-mess-table-2-loot', blend('ships-stores'), {
    chance: 0.6,
  });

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
  L.fill(['yc-top-chest', 'bb-deck-chest', 's1-paint-chest'], blend('boat-tools', 0.09));
  L.fill('cs-chill-chest', blend('tool-chest'));
  L.spot('annex-mezz-cases', 'annex-mezz-cases-loot', blend('armory'), {
    chance: 0.4,
  });

  L.done('port');
}
