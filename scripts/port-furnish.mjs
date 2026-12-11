// Pieces put over the built places, from the user's walk of Port (content/notes/port.json):
// a chair at every desk, the finds that may turn up in a van or a corner, and containers and
// furniture in rooms that had nothing to come in for. Run by gen-port before the loot pass
// (port-loot.mjs), which gives these containers their place's mixes by id.
import { mixCars } from './mapkit/cars.mjs';
import { prefab } from './mapkit/nodes.mjs';
import { CLUB_LOOK } from './port-club-exterior.mjs';

const DESKS = new Set(['desk', 'metal-desk', 'monitor-desk', 'desk-with-lamp', 'executive-desk']);
/** Stood at, not sat at: counters, a lectern, a workbench. */
const STANDING = new Set([
  'wh-gi-podium',
  'depot-counter',
  'annex-workbench',
  'tires-desk', // too near the wall for a chair (the user's note, 2026-12-10)
]);
/** Built with the sitting side to a wall, or their chair behind the desk: turned round. */
const TURNED = new Set([
  'cm-office-desk-1',
  'mg-foreman-desk',
  'mg-office-desk',
  'ms-control-desk',
  'ms-dispatch-desk',
  'ms-dispatch-up-desk',
  'ms-office-desk-2',
  'osv-office-desk-1',
  'osv-office-desk-2',
  'st-lookout-desk',
  'wh-sb-security-desk',
]);
/** Huts and yards, where it's a folding chair. */
const ROUGH = /^(cp-guardhouse|weighbridge-hut|tires|plot-lockup|rail-shed|wh-ds|wh-floor-office)-/;

/** What may lie loose in a corner: small enough to carry, so nothing here is cover. */
const FIND = {
  prefabs: { toolbox: 2, 'duffle-bag': 1.5, 'ems-bag': 0.7, footlocker: 0.8 },
  empty: 5,
};
/** A find that's more often there than not. */
const LIKELY = { ...FIND, empty: 2 };

/** Desks short of room behind: the chair pushed in. */
const SNUG = new Set([
  'cm-office-desk-2',
  'yc-offices-desk-1',
  'yc-offices-desk-2',
  'yc-offices-desk-3',
]);

const RAD = Math.PI / 180;
const r2 = (v) => Math.round(v * 100) / 100;
/** A point in a node's own frame, in the frame the node is placed in. */
function at(node, dx, dz) {
  const yaw = (node.yaw ?? 0) * RAD;
  const [x, , z] = node.pos;
  return [
    r2(x + dx * Math.cos(yaw) + dz * Math.sin(yaw)),
    r2(z - dx * Math.sin(yaw) + dz * Math.cos(yaw)),
  ];
}

/** A chair at each desk that has none, on the side it's used from. */
function seatDesks(list) {
  const chairs = list.filter((n) => /chair|stool/.test(n.prefab ?? ''));
  for (const d of [...list]) {
    if (d.nodes) seatDesks(d.nodes);
    if (!DESKS.has(d.prefab) || STANDING.has(d.id)) continue;
    if (TURNED.has(d.id)) d.yaw = ((d.yaw ?? 0) + 180) % 360;
    const seated = chairs.some(
      (c) =>
        Math.abs(c.pos[1] - d.pos[1]) < 0.5 &&
        Math.hypot(c.pos[0] - d.pos[0], c.pos[2] - d.pos[2]) < 1.6,
    );
    if (seated) continue;
    // an executive desk's modesty panel is on its +z side
    const side = d.prefab === 'executive-desk' ? -1 : 1;
    const [x, z] = at(d, 0, side * (side < 0 ? 1.2 : SNUG.has(d.id) ? 0.7 : 0.9));
    list.push(
      prefab(
        ROUGH.test(d.id ?? '') ? 'folding-chair' : 'office-chair',
        x,
        z,
        {
          ...(d.id && { id: `${d.id}-chair` }),
          yaw: ((d.yaw ?? 0) + (side > 0 ? 180 : 0)) % 360,
        },
        d.pos[1],
      ),
    );
  }
}

/** Whose vans they are, by id: the rest (crews', impounded ones) are plain. */
const VAN_NAMES = {
  'customs-hall-van': 'tideway',
  'customs-yard-van': 'hale-bros',
  'customs-impound-5': 'swift',
  'club-gr-van': 'orchard',
  'court-gr-tenant-van': 'hale-bros',
  'blg-van': 'hale-bros',
  'cm-h3-van': 'swift',
  'bg-tower-van': 'tideway',
  'wh-gi-van': 'swift',
};
function nameVans(list) {
  for (const n of list) {
    if (n.nodes) nameVans(n.nodes);
    if (n.prefab === 'box-van' && VAN_NAMES[n.id]) n.prefab = `box-van-${VAN_NAMES[n.id]}`;
  }
}

/** A find in the back of every box van, against the bulkhead. */
function stockVans(list) {
  for (const n of [...list]) {
    if (n.nodes) stockVans(n.nodes);
    if (!/^box-van/.test(n.prefab ?? '')) continue;
    const [x, z] = at(n, 0.3, 0.9);
    list.push(
      prefab(
        'toolbox',
        x,
        z,
        { ...(n.id && { id: `${n.id}-find` }), yaw: (n.yaw ?? 0) + 12, oneOf: FIND },
        n.pos[1] + 0.95,
      ),
    );
  }
}

/** Port's extra pieces, by place, in map meters. */
export function portFurnish(nodes) {
  seatDesks(nodes);
  nameVans(nodes);
  mixCars(nodes, {
    keep: /lift|taxi/, // set up on its lift's arms; a rank's alike
    as: { 'cove-tow-car': 'car-pickup', 'mfg-fitter-car': 'car-pickup' },
  });
  stockVans(nodes);
  const place = (name) => {
    const g = nodes.find((n) => n.name === name);
    if (!g) throw new Error(`furnish: no place '${name}'`);
    return (kind, x, y, z, id, yaw = 0, extra = {}) =>
      g.nodes.push(prefab(kind, x, z, { id, yaw, ...extra }, y));
  };

  // Customs Office
  {
    const put = place('Customs Office');
    const U = 3.6;
    put('tool-chest', 142.6, 0.04, 60.2, 'customs-shed-tools');
    put('freight-crate', 124.0, 1.1, 92.9, 'customs-dock-s-crate', 90);
    put('metal-cabinet', 123.0, 1.1, 70.9, 'customs-dock-n-cabinet', 90);
    // scan room: luggage waiting to be opened, and the officer's desk
    put('suitcase', 146.1, U, 82.7, 'customs-scan-suitcase', 25);
    put('open-laptop', 150.9, U + 0.78, 80.8, 'customs-scan-laptop', -90);
    // cash counting: the day's takings, and used desks
    for (const [k, x] of [
      [1, 174.0],
      [2, 180.8],
    ]) {
      put('paper-stacks', x - 0.35, U + 0.78, 75.15, `customs-cash-papers-${k}`, 8);
      put('desk-lamp', x + 0.55, U + 0.78, 75.0, `customs-cash-lamp-${k}`, 200);
    }
    put('open-laptop', 181.02, U + 0.78, 75.3, 'customs-cash-laptop');
    // the open office's two pairs of desks
    for (const [k, x] of [
      [1, 199.4],
      [2, 203.7],
    ]) {
      put('open-laptop', x + 0.1, U + 0.78, 81.4, `customs-office-laptop-${k}`, 180);
      put('paper-stacks', x - 0.35, U + 0.78, 82.4, `customs-office-papers-${k}`, 12);
      put('desk-lamp', x + 0.55, U + 0.78, 82.2, `customs-office-lamp-${k}`, 200);
    }
    // the terrace: a lookout's rounds, against its south parapet
    put('ammo-crate', 206.9, U, 102.9, 'customs-terrace-ammo');
    // one interview room: what they were holding
    put('briefcase', 176.5, 0.78, 78.9, 'customs-interview-case', 20);
  }

  // Dockers' Club: the roof terrace, set out for drinks
  {
    const put = place('Dockers Club');
    const deck = { pos: [160, 3.2, 324.9], yaw: 159 };
    const on = (kind, dx, dz, id, yaw = 0, extra) => {
      const [x, z] = at(deck, dx, dz);
      put(kind, x, 3.2, z, id, deck.yaw + yaw, extra);
    };
    on('picnic-bench', 2.6, -2.2, 'club-terrace-bench-1');
    on('parasol', 0.9, -2.9, 'club-terrace-parasol', 0, { colors: { canopy: CLUB_LOOK.maroon } });
    on('picnic-bench', 0.6, 2.4, 'club-terrace-bench-2', 8);
    on('keg-stack', -4.1, 2.9, 'club-terrace-kegs');
    on('duffle-bag', 4.1, -1.6, 'club-terrace-bag', 35);
  }

  // Back Lane: the welding shop's store
  {
    const put = place('Back Lane');
    put('metal-shelving', 154.6, 0, 284.22, 'welding-store-shelf-2', 180);
    put('toolbox', 155.0, 1.8, 284.22, 'welding-store-find', 90, {
      oneOf: { prefabs: { toolbox: 1 }, empty: 0.6 },
    });
  }

  // Radio Hut: by the generator
  place('Radio Hut')('toolbox', 194.6, 0.04, 8.6, 'radio-toolbox', 80);

  // Building Site: the trades' kit, a container to each floor
  {
    const put = place('Building Site');
    put('tool-chest', 85.75, 0.3, 160.6, 'site-tool-chest', 90);
    put('toolbox', 90.4, 0.3, 167.4, 'site-0-find', 20, { oneOf: LIKELY });
    put('footlocker', 94.2, 3.55, 168.2, 'site-1-footlocker', 180);
    put('duffle-bag', 79.8, 3.55, 168.0, 'site-1-bag', 30);
    put('toolbox', 84.9, 7.05, 158.4, 'site-2-toolbox', -15);
  }

  // Substation: the yards, and the switch house's hall
  {
    const put = place('Substation');
    put('toolbox', 28.9, 0.1, 54.9, 'ss-drums-toolbox', 200);
    put('footlocker', 29.9, 0.1, 60.4, 'ss-timber-find', 180, { oneOf: LIKELY });
    put('toolbox', 33.2, 0.1, 32.0, 'ss-generator-toolbox', 70);
    put('duffle-bag', 19.5, 0.1, 30.3, 'ss-gate-bag', 40);
    put('electrical-cabinet', 36.98, 0.2, 35.4, 'ss-hall-cabinet', 90);
    put('tool-chest', 37.0, 0.2, 37.6, 'ss-hall-chest', 90);
    // the dig, by its pump
    nodes
      .find((n) => n.name === 'Substation')
      .nodes.push({
        type: 'lootSpawn',
        id: 'ss-dig-loot',
        pos: [22.71, -2.98, 99.98],
        mix: { tables: { substation: 1, 'hand-tools': 1 } },
        chance: 0.8,
      });
  }

  // Main Warehouse, its cold store, and the pallet depot
  {
    const put = place('Main Warehouse');
    put('freight-crate', 322.0, 0, 162.3, 'wh-hv-crate', -10);
    put('medical-crate-pallet', 346.2, 0, 156.0, 'cs-chill-medical', -10);
    put('freight-crate', 338.6, 0, 156.4, 'cs-chill-freight-1', -10);
    put('freight-crate', 342.4, 0, 160.6, 'cs-chill-freight-2', 80);
    put('tool-chest', 242.7, 0, 169.6, 'depot-kiln-chest', 180);
    put('tool-chest', 235.9, 0.04, 148.2, 'depot-shed-chest');
    // the depot manager's office: a sitting corner, a table of plans, the stock cupboard
    const F = 3.2;
    put('floor-rug', 227.4, F, 166.9, 'depot-manager-rug', 90);
    put('couch', 226.1, F, 166.9, 'depot-manager-couch', 90);
    put('coffee-table', 227.5, F, 166.9, 'depot-manager-table', 90);
    put('folding-table', 229.6, F, 165.2, 'depot-manager-plans-table');
    put('paper-pile', 229.4, F + 0.74, 165.2, 'depot-manager-plans', 10);
    put('metal-cabinet', 230.2, F, 162.5, 'depot-manager-cabinet');
    put('potted-plant', 226.0, F, 169.4, 'depot-manager-plant');
    put('water-cooler', 232.1, F, 168.6, 'depot-manager-water', -90);
  }

  // Lockup court: the site office's chair
  place('Truck Yard')('folding-chair', 373.64, 2.7, 158.1, 'court-site-chair', 170);

  // Ferry Terminal: the food court, left in a hurry
  {
    const put = place('Ferry Terminal');
    put('suitcase', 312.3, 0.04, 292.3, 'ferry-food-suitcase', 30);
  }

  // The big floors that had nothing to find (loot-report.mjs --gaps), a container where each
  // has a wall or a load to stand it against. Their mixes are port-loot.mjs's "big floors".
  {
    const put = place('Main Warehouse');
    put('freight-crate', 289.4, 0, 142.47, 'wh-hb-crate', -100);
    put('tool-chest', 316.41, 0, 166.32, 'wh-ms-tools', -10);
    put('freight-crate', 306.89, 0, 196.35, 'wh-dock-crate', 170);
    put('footlocker', 294.74, 0, 194.47, 'wh-dock-locker', 170);
    put('toolbox', 289.78, 3.2, 160.62, 'wh-pick-toolbox', -10);
    put('freight-crate', 281.81, 6.4, 157.74, 'wh-pick-crate', -100);
    put('footlocker', 277.83, 6.4, 162.82, 'wh-pick-locker', -100);
    put('footlocker', 314.72, 0, 151.42, 'wh-bins-locker', 80);
    // the cold store
    put('freight-crate', 366.11, 0, 148.62, 'cs-frz1-crate-2', -10);
    put('freight-crate', 336.78, 0, 201.32, 'cs-dispatch-crate-2', 170);
    put('freight-crate', 359.73, 0, 169.64, 'cs-frz1-crate', 170);
    put('freight-crate', 340.71, 0, 175.8, 'cs-frz2-crate', -10);
    put('freight-crate', 355.74, 0, 197.93, 'cs-dispatch-crate', -100);
    put('tool-chest', 354.26, 0, 184.99, 'cs-plant-tools', -100);
    put('footlocker', 360.22, 0, 200.54, 'cs-office-locker', -100);
  }
  {
    const put = place('Shipyard Workshop');
    put('tool-chest', 438.24, 0, 171.52, 'ws-frame-tools', -105);
    put('tool-chest', 417.71, 0, 170.58, 'ws-rolls-tools', -105);
    put('tool-chest', 475.86, 0, 187.94, 'ws-hall-tools', -105);
    put('tool-chest', 504.85, 0, 194.76, 'ws-bay-tools', -105);
    put('footlocker', 449.54, 0, 168.09, 'ws-panel-locker', 75);
    put('footlocker', 460.77, 0, 180.03, 'ws-frame-locker', -105);
    put('freight-crate', 431.37, 0, 192.5, 'ws-parts-crate', 165);
    put('freight-crate', 489.68, 0, 189.85, 'ws-hall-crate', -105);
    put('footlocker', 491.74, 0, 167.14, 'ws-container-locker', -15);
    put('tool-chest', 453.76, 0, 201.5, 'ws-stores-tools', 75);
    put('freight-crate', 452.68, 0, 152.93, 'ws-north-crate', -15);
    // the steel shed, along its back wall
    put('tool-chest', 484.89, 0, 134.26, 'ss-steel-tools-1', -15);
    put('footlocker', 500.61, 0, 138.5, 'ss-steel-locker', -15);
    put('tool-chest', 518.21, 0, 143.19, 'ss-steel-tools-2', -15);
  }
  {
    const put = place('Storage Sheds');
    put('tool-chest', 397.09, 0, 278.74, 's1-hall-tools', 170);
    put('footlocker', 423.33, 0, 268.26, 's1-bay-locker-1', 170);
    put('footlocker', 417.34, 0, 281.95, 's1-bay-locker-2', 84);
    put('footlocker', 393.31, 2.8, 274.44, 's1-loft-locker', 0);
    put('freight-crate', 462.45, 0, 264.81, 's2-hall-crate-1', -8);
    put('freight-crate', 439.85, 0, 293.84, 's2-hall-crate-2', 172);
    put('tool-chest', 467.93, 0, 281.86, 's2-hall-tools', 80);
    put('footlocker', 476.0, 0, 295.45, 's2-hall-locker', 170);
    put('freight-crate', 452.61, 0, 306.82, 'yard-crate', 82);
    put('tool-chest', 484.73, 0, 263.11, 'sheds-road-tools', -8);
  }
  {
    const put = place('Ferry Terminal');
    put('freight-crate', 375.43, 0, 268.53, 'annex-hall-crate', 90);
    put('footlocker', 361.12, 0, 279.34, 'annex-hall-locker', -4);
    put('toolbox', 326.93, 3.2, 271.97, 'annex-mezz-toolbox', 90);
    put('duffle-bag', 287.84, 0, 292.54, 'ferry-hall-bag', -90);
    put('suitcase', 283.74, 0, 278.6, 'ferry-hall-suitcase', -90);
  }
  {
    const put = place('Cargo Docks');
    put('freight-crate', 440.1, 0, 83.94, 'bb-hall-crate', 67);
    put('tool-chest', 435.85, 0, 94.39, 'bb-hall-tools', 157);
    put('footlocker', 456.87, 3.2, 87.02, 'bb-deck-locker', 67);
  }
  {
    const put = place('Customs Office');
    put('footlocker', 195.68, 3.6, 63.48, 'customs-unh-locker', 180);
    put('suitcase', 169.9, 3.6, 95.25, 'customs-uwh-suitcase', 90);
  }
  place('Maintenance Facility')('tool-chest', 118.16, 0, 237.79, 'ms-row-tools', 90);

  // The ships' empty decks and holds, in each ship's own frame: port-ship.mjs's and
  // port-supply-ship.mjs's
  {
    const put = place('Cargo ship');
    const [FLOOR, MAIN, COVER] = [-1, 6, 8];
    put('footlocker', 495.56, FLOOR, 42.32, 'cm-h1-locker');
    put('freight-crate', 493.77, FLOOR, 112.58, 'cm-h3-freight-2');
    put('tool-chest', 486.29, FLOOR, 159.52, 'cm-er-chest-2', 90);
    put('toolbox', 473.82, 2.6, 166.28, 'cm-er-flat-toolbox', -90);
    put('footlocker', 499.08, 2.6, 160.66, 'cm-er-flat-locker', -90);
    // the wing passage, against her side
    put('footlocker', 470.92, 2.6, 65.54, 'cm-wing-locker', 90);
    put('toolbox', 470.78, 2.6, 102.62, 'cm-wing-toolbox', 90);
    put('freight-crate', 476.02, MAIN, 117.07, 'cm-deck-crate', -90);
    put('footlocker', 476.28, MAIN, 84.46, 'cm-deck-locker', -90);
    put('toolbox', 487.28, MAIN, 40.75, 'cm-deck-toolbox');
    put('freight-crate', 490.73, COVER, 51.82, 'cm-h1-top-crate', 180);
    put('footlocker', 489.08, COVER, 57.66, 'cm-h1-top-locker', -90);
    put('duffle-bag', 490.69, COVER, 70.63, 'cm-h1-top-bag');
    put('footlocker', 485.06, 8.6, 18.92, 'cm-bow-locker');
    put('footlocker', 474.42, MAIN, 144.84, 'cm-mess-locker', 90);
    put('footlocker', 487.46, 15.6, 152.82, 'cm-bridge-locker');
  }
  {
    const put = place('Supply ship');
    const [FLOOR, MAIN] = [-1, 2];
    put('freight-crate', -32.68, FLOOR, 59.07, 'osv-stores-crate', -90);
    put('footlocker', -42.04, FLOOR, 58.72, 'osv-engine-locker');
    put('tool-chest', -42.38, FLOOR, 63.31, 'osv-engine-tools', 180);
    put('footlocker', 10.48, FLOOR, 65.66, 'osv-fore-locker', -90);
    put('freight-crate', -33.13, MAIN, 52.98, 'osv-deck-crate');
    put('footlocker', -52.04, MAIN, 52.72, 'osv-deck-locker');
    put('footlocker', 3.58, 5.2, 64.71, 'osv-cabin-locker', -90);
    put('duffle-bag', 5.23, 8.4, 61.81, 'osv-bridge-bag', 90);
  }

  // The user's walk, 2026-12-10: single pieces
  {
    const put = place('Cargo Docks');
    put('toolbox', 448.4, 0.04, 88.26, 'bb-hall-toolbox', 20);
    put('toolbox', 477.89, 0.03, 99.41, 'bg-toolbox', -35);
    const F = 3.2;
    put('tool-chest', 455.67, F, 92.32, 'bb-deck-chest', -113);
    put('office-computer', 455.47, F, 96.1, 'bb-office-floor-pc', 67);
    put('electrical-cabinet', 450.71, F, 100.74, 'bb-deck-cabinet', 157);
  }
  // on a container's roof
  place('Container Yard')('tool-chest', 343.22, 2.8, 62.74, 'yc-top-chest', 80);
  place('Main Warehouse')('tool-chest', 347.61, 0.04, 145.04, 'cs-chill-chest', -10);
  {
    const put = place('Storage Sheds');
    put('tool-chest', 392.39, 0.04, 268.65, 's1-paint-chest', 82);
    put('gas-cylinder-cage', 390.16, 0.04, 286.27, 's1-gas-cage', 82);
    put('loot-backpack', 412.05, 0.04, 258.3, 's1-office-backpack', -98);
  }
  place('Ferry Terminal')('rifle-case-stack', 327.05, 3.2, 258.22, 'annex-mezz-cases', 90);
  // computers, to one side of their desks: the rest of the top is for what lies loose
  computers(nodes, [
    ...['s1-office-desk', 's2-office-desk-1', 's2-office-desk-2', 'cs-office-desk'],
    ...['ferry-cubicle-1-desk-ne', 'ferry-cubicle-1-desk-sw', 'ferry-cubicle-3-desk-nw'],
    ...['ferry-cubicle-2-desk-nw', 'ferry-cubicle-2-desk-se'],
  ]);
}

/** A searchable computer on each of these desks, by id. */
function computers(nodes, ids) {
  const left = new Set(ids);
  const walk = (list) => {
    for (const d of [...list]) {
      if (d.nodes) walk(d.nodes);
      if (!left.delete(d.id)) continue;
      const [x, z] = at(d, -0.32, 0);
      list.push(
        prefab('office-computer', x, z, { id: `${d.id}-pc`, yaw: d.yaw ?? 0 }, d.pos[1] + 0.76),
      );
    }
  };
  walk(nodes);
  if (left.size) throw new Error(`furnish: no desk ${[...left].join(', ')}`);
}
