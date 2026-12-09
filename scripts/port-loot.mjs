// Port's loot pass (PT-21): what each place's containers and loose spots hold, to
// docs/features/maps/port.md → Loot by place. Run by gen-port last, over the built nodes:
//   - fill: gives a placed container (a prefab holding one container, or a node that is one)
//     the place's mix instead of its kind's default;
//   - spotLoot: re-themes the loose spots built into a piece of furniture (a counter's, a
//     desk's), through the placement's spotLoot;
//   - spot: puts a loose spot on a piece of furniture, on the surface found under the point
//     (the prefab's own solids), so it lies on the shelf or bench, not in the air.
// All name nodes by id and stop the build if an id is gone, so a builder's rename shows here.
// Places whose builders set their own loot (the Substation, the cargo ship, the rail yard, the
// Ferry Terminal's keys, the Customs director's key) aren't repeated here.

/** A mix: tables by weight, then `empty` (a weight for nothing) and `each` (per item). */
export const mix = (tables, { empty, each } = {}) => ({
  tables,
  ...(empty !== undefined && { empty }),
  ...(each && { each: true }),
});

export class LootPass {
  constructor(nodes, lib, prefabs) {
    this.lib = lib;
    this.prefabs = prefabs;
    this.index = new Map();
    this.solidsOf = new Map();
    this.counts = { fill: 0, spot: 0, spotLoot: 0 };
    const walk = (list) => {
      for (const n of list) {
        if (n.id !== undefined && !this.index.has(n.id)) this.index.set(n.id, { node: n, list });
        if (n.nodes) walk(n.nodes);
      }
    };
    walk(nodes);
  }

  find(id) {
    const hit = this.index.get(id);
    if (!hit) throw new Error(`port-loot: no node '${id}' (renamed in its builder?)`);
    return hit;
  }

  /** The ids that match a pattern, for a place's run of furniture; at least one. */
  ids(re) {
    const out = [...this.index.keys()].filter((k) => re.test(k));
    if (!out.length) throw new Error(`port-loot: nothing matches ${re}`);
    return out;
  }

  /** A prefab compiled alone, in its own frame: its solids and its containers. */
  compiled(prefab) {
    let c = this.solidsOf.get(prefab);
    if (!c) {
      const out = this.lib.compileNodes([{ type: 'prefab', prefab, pos: [0, 0, 0] }], this.prefabs);
      c = {
        boxes: out.boxes,
        held: out.markers.filter((m) => m.type === 'lootContainer'),
        spots: out.markers.filter((m) => m.type === 'lootSpawn' && m.oneOf === undefined).length,
      };
      this.solidsOf.set(prefab, c);
    }
    return c;
  }

  /**
   * Gives containers (ids, or a pattern) the place's mix in place of their kind's default.
   * `kind` makes a prop that holds no container one (a safe, a wardrobe, a locker bank), with
   * its `searched` look if it has one.
   */
  fill(which, loot, { kind, searched } = {}) {
    for (const id of which instanceof RegExp ? this.ids(which) : [which].flat()) {
      const { node } = this.find(id);
      if (node.loot && !kind) {
        // a container by its placement already (a vault with its searched look): its mix only
        node.loot = { ...node.loot, mix: loot };
        delete node.loot.lootTable;
      } else if (node.type === 'prefab' && kind) {
        if (this.compiled(node.prefab).held.length)
          throw new Error(`port-loot: '${id}' (${node.prefab}) is a container already`);
        node.loot = { container: kind, mix: loot, ...(searched && { searched }) };
      } else if (node.type === 'prefab') {
        const { held } = this.compiled(node.prefab);
        if (held.length !== 1)
          throw new Error(
            `port-loot: '${id}' (${node.prefab}) holds ${held.length} containers, not 1`,
          );
        node.loot = { container: held[0].container, mix: loot };
      } else throw new Error(`port-loot: '${id}' isn't a container`);
      this.counts.fill++;
    }
  }

  /** What the loose spots built into furniture (a desk's, a counter's) roll: a table or a mix. */
  spotLoot(which, loot) {
    for (const id of [which].flat()) {
      const { node } = this.find(id);
      if (node.type !== 'prefab' || !this.compiled(node.prefab).spots)
        throw new Error(`port-loot: '${id}' has no loose spots of its own`);
      node.spotLoot = loot;
      this.counts.spotLoot++;
    }
  }

  /**
   * A loose spot on a piece of furniture: `at` is [x, z] in the furniture's own frame, and it
   * lies on the highest surface there below `under` (m above the furniture's foot).
   */
  spot(anchor, id, loot, { at = [0, 0], under = 2.4, chance, oneOf } = {}) {
    const { node, list } = this.find(anchor);
    const [ax, az] = at;
    let top = -Infinity;
    // a plain box: on its top (box nodes stand on pos, size up)
    const solids =
      node.type === 'box'
        ? [
            {
              x: 0,
              y: node.size[1] / 2,
              z: 0,
              hx: node.size[0] / 2,
              hy: node.size[1] / 2,
              hz: node.size[2] / 2,
              yaw: 0,
            },
          ]
        : node.type === 'prefab'
          ? this.compiled(node.prefab).boxes
          : null;
    if (!solids) throw new Error(`port-loot: '${anchor}' isn't a prefab or a box`);
    const inside = (b) => {
      const c = Math.cos(b.yaw);
      const s = Math.sin(b.yaw);
      const lx = (ax - b.x) * c - (az - b.z) * s;
      const lz = (ax - b.x) * s + (az - b.z) * c;
      return Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz;
    };
    // room for the item: nothing of the furniture's in the 0.25 m over the surface
    const clear = (t) =>
      !solids.some((b) => inside(b) && b.y + b.hy > t + 0.001 && b.y - b.hy < t + 0.25);
    for (const b of solids) {
      const c = Math.cos(b.yaw);
      const s = Math.sin(b.yaw);
      const dx = ax - b.x;
      const dz = az - b.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) > b.hx || Math.abs(lz) > b.hz) continue;
      const t = b.y + b.hy;
      if ((t <= under || node.type === 'box') && t > top && clear(t)) top = t;
    }
    if (top === -Infinity) throw new Error(`port-loot: nothing to lie on at ${at} on '${anchor}'`);
    const yaw = ((node.yaw ?? 0) * Math.PI) / 180;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const [px, py, pz] = node.pos ?? [0, 0, 0];
    const r = (v) => Math.round(v * 100) / 100;
    list.push({
      type: 'lootSpawn',
      id,
      pos: [r(px + ax * c + az * s), r(py + top + 0.02), r(pz - ax * s + az * c)],
      ...(typeof loot === 'string' ? { lootTable: loot } : { mix: loot }),
      ...(chance !== undefined && { chance }),
      ...(oneOf !== undefined && { oneOf }),
    });
    this.counts.spot++;
  }
}

const SAFE = { kind: 'office-safe', searched: 'office-safe-open' };
const each = (tables, empty) => mix(tables, { each: true, ...(empty !== undefined && { empty }) });
/** The Dockers' Club's safe: the club is hand-edited, so its map copy is set to match by hand. */
export const CLUB_SAFE = each({ 'cash-room-safe': 1, luxuries: 0.15, 'safe-jewelry': 0.05 }, 0.3);

/** Port's loot, place by place (the order of the doc's table). */
export function portLoot(nodes, lib, prefabs) {
  const pass = new LootPass(nodes, lib, prefabs);
  // every miss at once, not one a run
  const errors = [];
  const L = {
    fill: (...a) => {
      try {
        pass.fill(...a);
      } catch (e) {
        errors.push(e.message);
      }
    },
    spot: (...a) => {
      try {
        pass.spot(...a);
      } catch (e) {
        errors.push(e.message);
      }
    },
    spotLoot: (...a) => {
      try {
        pass.spotLoot(...a);
      } catch (e) {
        errors.push(e.message);
      }
    },
  };
  const spots = (anchors, idOf, loot, opts) =>
    anchors.forEach((a) => L.spot(a, idOf(a), loot, opts));
  const spotId = (a) => `${a}-loot`;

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
  L.fill('customs-cage-b-3', each({ contraband: 1, 'high-value': 0.3 }), { kind: 'freight-crate' });
  spots(
    ['customs-g-10-evidence-shelf', 'customs-g-11-evidence-shelf'],
    spotId,
    mix({ contraband: 1, jewelry: 0.4, documents: 0.6 }),
    { under: 1.3 },
  );
  spots(
    ['customs-g-25-display-case', 'customs-g-26-display-case'],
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
  L.fill('radio-rack', mix({ electronics: 1, 'computer-parts-basic': 0.5, intel: 0.2 }), {
    kind: 'server',
  });

  // ---- North
  // North Checkpoint: the guards' armory (the gun rack and ammo crate are the builder's).
  L.spotLoot('cp-guardhouse-rack', mix({ military: 1, weapons: 0.4, ammo: 0.6 }));
  L.fill('cp-guardhouse-lockers', each({ military: 1, rigs: 0.6, medical: 0.5 }, 0.3), {
    kind: 'locker',
  });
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
    mix({ electronics: 1, 'computer-parts-basic': 0.4 }),
    { chance: 0.5 },
  );

  // Fuel Depot: port-fuel, hydraulics; low to mid, medium.
  L.fill('loading-switchgear', each({ electrical: 1, hydraulics: 0.4 }, 0.2), {
    kind: 'electrical-cabinet',
  });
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
    mix({ industrial: 1, household: 1, electronics: 1 }),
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
    chance: 0.6,
  });

  // Dorms: workers' belongings; the west block's north-end flat bedroom one high stash.
  const belongings = each({ household: 1, medical: 0.3, craftwork: 0.2, rigs: 0.1 }, 0.3);
  L.fill(['bn-u-10-footlocker', 'bs-g-48-footlocker', 'bw-u-29-footlocker'], belongings);
  L.fill(
    ['bn-u-11-duffle-bag', 'bn-u-50-duffle-bag', 'bw-u-4-duffle-bag'],
    each({ household: 1, craftwork: 0.2 }, 0.2),
  );
  L.fill('bn-u-13-suitcase', each({ household: 1, documents: 0.3 }));
  L.fill(
    ['bn-u-3-wardrobe', 'bs-u-4-wardrobe', 'bw-u-7-wardrobe', 'bw-u-30-wardrobe'],
    each({ household: 1, craftwork: 0.15 }, 0.4),
    { kind: 'cabinet' },
  );
  L.fill(
    ['bn-g-20-metal-cabinet', 'bn-u-41-metal-cabinet'],
    each({ household: 1, medical: 0.3, industrial: 0.3 }, 0.2),
  );
  L.fill(
    ['bw-g-22-refrigerator', 'bw-g-23-refrigerator'],
    mix({ 'fridge-home': 1 }, { empty: 0.3 }),
  );
  L.fill('bn-g-19-office-safe', each({ 'cash-room-safe': 1, documents: 0.4 }, 0.3), SAFE); // the manager's office
  L.fill(
    'bw-u-37-office-safe',
    each(
      { 'cash-room-safe': 1, 'high-value': 0.4, 'safe-jewelry': 0.3, 'craftwork-fine': 0.4 },
      0.3,
    ),
    SAFE,
  ); // the stash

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
  L.fill('canteen-fridge', mix({ 'fridge-food': 1 }, { empty: 0.4 }), { kind: 'fridge' });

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
  L.fill('mg-pit-crate', each({ 'hand-tools': 1, 'power-tools': 0.5, 'depot-mechanic': 0.5 }), {
    kind: 'toolbox',
  }); // inspection pit
  L.fill(
    'mg-foreman-safe',
    each({ 'cash-room-safe': 1, 'high-value': 0.3, 'safe-jewelry': 0.15 }, 0.3),
    SAFE,
  );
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
    ['mg-lockers-1', 'ms-lockers-2', 'ms-lockers-4'],
    each({ household: 1, 'hand-tools': 0.4, rigs: 0.1 }, 0.3),
    { kind: 'locker' },
  ); // back rooms
  L.fill(
    ['mg-link-cabinet-1', 'mg-link-cabinet-2'],
    each({ electrical: 1, 'machine-parts': 0.5, 'power-tools': 0.2 }, 0.15),
  ); // compressor room
  L.spot(
    'ms-control-table',
    'ms-control-table-loot',
    mix({ electronics: 1, intel: 0.5, documents: 0.4 }),
    { chance: 0.7 },
  ); // control room
  L.fill('ms-control-rack', mix({ electronics: 1, intel: 0.3 }, { empty: 0.1 }), {
    kind: 'server',
  });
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
  L.fill('smoke-shop-freezer', mix({ 'ships-provisions': 1, 'fridge-food': 0.5 }, { empty: 0.3 }), {
    kind: 'fridge',
  });
  L.spot('smoke-packing-shelf', 'smoke-packing-shelf-loot', 'ships-provisions', {
    chance: 0.6,
    under: 1.3,
  });

  // ---- South
  // Ferry Terminal: passengers' things, the cash room and ticket office safes, servers.
  L.fill(
    ['ferry-g-64-office-safe', 'ferry-g-65-office-safe'],
    each({ 'cash-room-safe': 1, 'high-value': 0.06 }, 0.3),
    SAFE,
  );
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
    { kind: 'server' },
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
  L.fill('annex-office-safe', each({ 'cash-room-safe': 1, documents: 0.5 }, 0.3), SAFE);
  L.spot('annex-bench-1', 'annex-bench-1-loot', 'machine-parts', { chance: 0.6 });

  // Dockers' Club: the bars' bottles, the cellar's provisions, the steward's safe.
  L.fill('club-office-safe', CLUB_SAFE, SAFE);
  spots(['club-counter-1', 'club-function-bar'], spotId, 'bar', { chance: 0.6 });
  spots(['club-kegs-1', 'club-kegs-3'], spotId, 'ships-provisions', { chance: 0.7 });
  L.fill(
    'club-kitchen-fridge',
    mix({ 'fridge-food': 1, 'ships-provisions': 0.5 }, { empty: 0.3 }),
    { kind: 'fridge' },
  );
  L.spot('club-trophies', 'club-trophies-loot', mix({ craftwork: 1, jewelry: 0.2 }), {
    chance: 0.5,
  });

  // Coast Guard: rescue and patrol kit.
  L.spotLoot(
    ['cg-ops-desk', 'cg-watch-desk'],
    mix({ documents: 1, electronics: 0.6, 'military-tech': 0.3 }),
  );
  L.fill('cg-armory-cabinet', each({ 'military-tech': 1, ammo: 0.6, medical: 0.4 }, 0.2));
  L.fill('cg-ready-lockers', each({ 'marine-kit': 1, medical: 0.6, rigs: 0.2 }, 0.2), {
    kind: 'locker',
  });
  L.fill('cg-shed-tools', each({ 'marine-kit': 1, hydraulics: 0.5, 'hand-tools': 0.5 }));
  L.fill('cg-watch-radio', mix({ electronics: 1, 'military-tech': 0.3 }, { empty: 0.1 }), {
    kind: 'server',
  });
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
    { chance: 0.6 },
  );

  // Harbor plot: the lock-ups' tools.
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
  L.fill('st-lockers-1', each({ household: 1, rigs: 0.1 }, 0.3), { kind: 'locker' });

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
  L.fill('ws-lockers-2', each({ household: 1, 'hand-tools': 0.3 }, 0.3), { kind: 'locker' });
  L.spot(
    'ws-foreman-desk',
    'ws-foreman-desk-loot',
    mix({ 'machine-parts': 1, 'hand-tools': 0.5, documents: 0.4 }),
    { chance: 0.6 },
  );
  L.fill('ss-switchgear', each({ electrical: 1, substation: 0.3 }, 0.15), {
    kind: 'electrical-cabinet',
  });
  L.fill('ss-yard-chest', each({ hydraulics: 1, 'machine-parts': 0.6 }));

  // Slipway: the ship on the slip, her fitters' gear; mid, light.
  L.fill('sw-tween-chest', each({ hydraulics: 1, 'marine-kit': 0.6, 'hand-tools': 0.5 }));
  L.spot('sw-tween-table', 'sw-tween-table-loot', mix({ hydraulics: 1, 'machine-parts': 0.6 }), {
    chance: 0.7,
  });
  L.spot('sw-tween-drums', 'sw-tween-drums-loot', 'hydraulics', { chance: 0.5 });
  L.spot('sw-hold-plates', 'sw-hold-plates-loot', mix({ 'marine-kit': 1, hydraulics: 0.5 }), {
    chance: 0.5,
  });
  L.spot('sw-main-drum', 'sw-main-drum-loot', 'marine-kit', { chance: 0.6 });

  // Tug Base: marine kit, hydraulics, the crew's household.
  L.fill('ts-lockers-1', each({ household: 1, 'marine-kit': 0.5 }, 0.3), { kind: 'locker' });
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
  L.spot('tg-workshop-bench', 'tg-workshop-bench-loot', mix({ hydraulics: 1, 'marine-kit': 0.6 }), {
    chance: 0.7,
  });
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
  L.fill('s1-office-safe', each({ 'cash-room-safe': 1, 'high-value': 0.06 }, 0.3), SAFE);
  L.fill('s2-office-safe', each({ 'cash-room-safe': 1, 'high-value': 0.3 }, 0.3), SAFE);
  // in bond: the odd case of the estate reserve among the bar stock
  spots(
    ['s2-cage-display'],
    spotId,
    mix({ bar: 1, contraband: 0.6, 'fine-wine': 0.08, 'high-value': 0.1 }),
    { chance: 0.7, under: 1.3 },
  );
  spots(['s2-cage-cartons-1', 's2-cage-cartons-2'], spotId, 'contraband', { chance: 0.6 });
  L.fill(
    ['s2-opened-1', 's2-bay-a3-4', 's2-bay-c5-1'],
    each({ 'ships-provisions': 1, luxuries: 0.3, contraband: 0.2 }, 0.3),
    { kind: 'freight-crate' },
  );
  spots(['s1-display-1'], spotId, mix({ 'ships-provisions': 1, 'marine-kit': 0.6 }), {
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
  L.fill('osv-mess-fridge', mix({ 'ships-provisions': 1, 'fridge-food': 0.6 }, { empty: 0.3 }), {
    kind: 'fridge',
  });
  L.fill('osv-lockers', each({ household: 1, medical: 0.4 }, 0.3), { kind: 'locker' });
  L.spot(
    'osv-office-desk-1',
    'osv-office-desk-1-loot',
    mix({ electronics: 0.6, household: 0.6, 'ships-provisions': 0.6, documents: 0.4 }),
    { chance: 0.6 },
  );
  L.spot('osv-office-desk-2', 'osv-office-desk-2-loot', 'medical', { chance: 0.7 });
  L.spot('osv-mess-table-1', 'osv-mess-table-1-loot', 'ships-provisions', { chance: 0.6 });

  if (errors.length) throw new Error(errors.join('\n'));
  console.log(
    `port loot: ${pass.counts.fill} containers given their place's mix, ${pass.counts.spot} loose spots, ${pass.counts.spotLoot} pieces' own spots re-themed`,
  );
}
