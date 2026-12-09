// The Port's Shipyard Workshop (roadmap PT-7), used by gen-port.mjs. Each building is built
// in its own frame (x along its length, z across it, origin at its middle on the ground) and
// turned to the image's angle there:
//
// - The workshop: the fabrication hall and the assembly bay along its east side, one
//   building. The hall follows a shipyard's flow, west to east: the plate shop (the plasma
//   cutter, the plate rolls, A-frame plate racks), the panel line (deck panels on jigs, web
//   frames stood on edge) and block fitting (a walk-in hull block with a scaffold stair onto
//   its deck), out through the bay to the ship on the slipway. The racks and frames stand across the
//   hall in staggered bands so no line runs its length. Along its south side (the image's
//   lower roof) a two-storey strip: the plate store, lockers, the tool crib, the stair hall,
//   the gas store and the welding stores below; the drawing office, the break room, the
//   foreman's office and a meeting room above. Two railed balconies over the hall floor,
//   split at the stair hall (the offices join them inside): the west one has its stair down,
//   the east one a gap in its rail over a container, the quick way down. The bay is taller,
//   open at both ends: a walk-in hull block under the gantry crane, a scaffold stair onto its
//   deck, and a block on stools screening the south end.
// - The steel shed (north): open-sided on solid columns, cantilever racks of steel stock.
//
// Loot: scripts/port-loot.mjs.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

// The workshop, in its own frame.
const HX = 42.75; // the hall's half length
const HZ0 = -28.1; // the hall's north wall
const LZ = 17; // the hall's south wall, the strip's north
const HZ1 = 28.1; // the strip's south wall
const BZ = 15; // the balcony's edge
const HH = 12; // the hall's walls
const BX1 = 66.1; // the bay's east wall
const BZ0 = -34.35;
const BZ1 = 26.4;
const BH = 16;
const G = 4.2;
const U = 4.4;
const UT = 8.4;
const LANE = [7.8, 9.8]; // the stair hall's flight (x), rising north
const FLIGHT = [19, 26];
const BLANE = [-36, -33.6]; // the balcony's stair (x), rising south onto it
const SPLIT = [-2, 10]; // no balcony in front of the stair hall (x)
const DROP = [20.6, 23.4]; // the east balcony's gap in its rail, over the container (x)

/** The workshop: the hall, its two-storey strip and balcony, the assembly bay. */
export function shipyardWorkshop({ C }) {
  const n = [];
  const steel = C.fence;
  const inside = C['ship-inside'];
  const glass = C['ship-glass'];
  const door = (name) => ({ color: steel, name });
  const win = (axis, c, at, w, y = 1) => ({ axis, c, at, w, y, h: 1.4, glass });

  const rooms = [
    { r: [-HX, HZ0, HX, LZ], yb: 0, yt: HH }, // the hall
    { r: [HX, BZ0, BX1, BZ1], yb: 0, yt: BH }, // the assembly bay
    // the strip, ground floor
    { r: [-HX, LZ, -28, HZ1], yb: 0, yt: G }, // plate store
    { r: [-28, LZ, -14, HZ1], yb: 0, yt: G }, // lockers
    { r: [-14, LZ, -2, HZ1], yb: 0, yt: G }, // tool crib
    { r: [-2, LZ, 10, HZ1], yb: 0, yt: G }, // stair hall
    { r: [10, LZ, 24, HZ1], yb: 0, yt: G }, // gas store
    { r: [24, LZ, HX, HZ1], yb: 0, yt: G }, // welding stores
    // upstairs
    { r: [-HX, LZ, -20, HZ1], yb: U, yt: UT }, // drawing office
    { r: [-20, LZ, -2, HZ1], yb: U, yt: UT }, // break room
    { r: [-2, LZ, 10, HZ1], yb: U, yt: UT }, // stair hall
    { r: [10, LZ, 26, HZ1], yb: U, yt: UT }, // foreman
    { r: [26, LZ, HX, HZ1], yb: U, yt: UT }, // meeting room
  ];
  const openings = [
    // the hall: two big doors north, a door west; through to the bay
    { axis: 'x', c: HZ0, at: -20, w: 8, y: 0, h: 7 },
    { axis: 'x', c: HZ0, at: 15, w: 8, y: 0, h: 7 },
    { axis: 'z', c: -HX, at: -10, w: 1.4, y: 0, h: 2.2, door: door('Workshop west') },
    { axis: 'z', c: HX, at: -10, w: 8, y: 0, h: 7 },
    // the plate shop's delivery door, off the apron to the cross road
    { axis: 'z', c: -HX, at: 5, w: 6, y: 0, h: 5 },
    // the hall's south wall (one run to its top, so the floors' openings are staggered)
    { axis: 'x', c: LZ, at: -35, w: 5, y: 0, h: 3.8 },
    { axis: 'x', c: LZ, at: -16, w: 1, y: 0, h: 2.1, door: door('Lockers') },
    { axis: 'x', c: LZ, at: -8, w: 1.2, y: 0, h: 2.1, door: door('Tool crib') },
    { axis: 'x', c: LZ, at: 4, w: 2, y: 0, h: 2.3 },
    { axis: 'x', c: LZ, at: 14, w: 1, y: 0, h: 2.1, door: door('Gas store') },
    { axis: 'x', c: LZ, at: 28, w: 1, y: 0, h: 2.1, door: door('Welding stores') },
    { axis: 'x', c: LZ, at: -30, w: 1, y: U, h: 2.1, door: door('Drawing office') },
    win('x', LZ, -41, 2.5, U + 1),
    win('x', LZ, -25, 6, U + 1),
    { axis: 'x', c: LZ, at: -18, w: 1, y: U, h: 2.1, door: door('Break room') },
    win('x', LZ, -12, 5, U + 1),
    { axis: 'x', c: LZ, at: 11.5, w: 1, y: U, h: 2.1, door: door('Foreman') },
    win('x', LZ, 19.5, 7, U + 1),
    { axis: 'x', c: LZ, at: 30.5, w: 1, y: U, h: 2.1, door: door('Meeting room') },
    win('x', LZ, 37, 6, U + 1),
    // the strip's outside: the plate store's roller door, doors, windows
    { axis: 'x', c: HZ1, at: -35, w: 5, y: 0, h: 3.8 },
    { axis: 'x', c: HZ1, at: -26, w: 1.2, y: 0, h: 2.2, door: door('Lockers south') },
    { axis: 'x', c: HZ1, at: 0, w: 1.4, y: 0, h: 2.2, door: door('Workshop south') },
    win('x', HZ1, -8, 3),
    win('x', HZ1, 18, 3),
    win('x', HZ1, 33, 3),
    win('x', HZ1, -31, 6, U + 1),
    win('x', HZ1, -11, 6, U + 1),
    win('x', HZ1, 18, 6, U + 1),
    win('x', HZ1, 34, 6, U + 1),
    // between the upstairs rooms
    { axis: 'z', c: -20, at: 24, w: 1, y: U, h: 2.1 },
    { axis: 'z', c: -2, at: 22, w: 1, y: U, h: 2.1 },
    { axis: 'z', c: 10, at: 18, w: 1, y: U, h: 2.1 },
    { axis: 'z', c: 26, at: 24, w: 1, y: U, h: 2.1, door: door('Meeting room side') },
    // the bay: open both ends, a side door, the welding stores' door
    { axis: 'x', c: BZ0, at: (HX + BX1) / 2, w: 10, y: 0, h: 10 },
    { axis: 'x', c: BZ1, at: (HX + BX1) / 2, w: 10, y: 0, h: 10 },
    { axis: 'z', c: BX1, at: 0, w: 1.4, y: 0, h: 2.2, door: door('Assembly bay east') },
    { axis: 'z', c: HX, at: 22, w: 1.2, y: 0, h: 2.2, door: door('Bay stores') },
  ];
  n.push(...roomWalls({ floor: '#8a8780', rooms, openings, inside, outside: C.workshop }));

  // The strip's upper floor and the balconies, one slab (none in front of the stair hall);
  // the roofs.
  n.push(
    ...union(
      [[-HX, BZ, HX, HZ1]],
      [
        [LANE[0], FLIGHT[0], LANE[1], FLIGHT[1]],
        [SPLIT[0], BZ, SPLIT[1], LZ],
      ],
      G,
      U,
      C.deck,
    ).map((b, k) => ided(`ws-floor-${k + 1}`, b)),
  );
  n.push(ided('ws-hall-roof', box(-HX - 0.3, HZ0 - 0.3, HX, LZ, HH, HH + 0.3, C.workshop)));
  n.push(ided('ws-strip-roof', box(-HX - 0.3, LZ, HX, HZ1 + 0.3, UT, UT + 0.3, C.workshop)));
  n.push(ided('ws-bay-roof', box(HX, BZ0 - 0.3, BX1 + 0.3, BZ1 + 0.3, BH, BH + 0.3, C.workshop)));

  // The stair hall's flight, walled below, railed round its hole above.
  n.push({
    type: 'stairs',
    id: 'ws-stairs',
    color: steel,
    pos: [(LANE[0] + LANE[1]) / 2, 0, (FLIGHT[0] + FLIGHT[1]) / 2],
    yaw: 180,
    size: [LANE[1] - LANE[0], U, FLIGHT[1] - FLIGHT[0]],
  });
  n.push(ided('ws-stairs-wall', box(LANE[0] - 0.1, FLIGHT[0], LANE[0], FLIGHT[1], 0, G, steel)));
  n.push(
    ided(
      'ws-stairs-rail',
      box(LANE[0] - 0.1, FLIGHT[0], LANE[0], FLIGHT[1] + 0.1, U, U + 1.1, C.crane),
    ),
  );
  n.push(
    ided(
      'ws-stairs-rail-s',
      box(LANE[0], FLIGHT[1], LANE[1], FLIGHT[1] + 0.1, U, U + 1.1, C.crane),
    ),
  );
  // The balcony: its stair up from the hall floor, its rail, the columns under it.
  n.push({
    type: 'stairs',
    id: 'ws-balcony-stairs',
    color: steel,
    pos: [(BLANE[0] + BLANE[1]) / 2, 0, BZ - 3.5],
    size: [BLANE[1] - BLANE[0], U, 7],
  });
  // Its upper half walled both sides: an open side there is a 3.9 m drop.
  n.push(
    ided('ws-balcony-stairs-side-w', box(BLANE[0] - 0.1, BZ - 4, BLANE[0], BZ, 0, U + 1.1, steel)),
  );
  n.push(
    ided('ws-balcony-stairs-side-e', box(BLANE[1], BZ - 4, BLANE[1] + 0.1, BZ, 0, U + 1.1, steel)),
  );
  // The rails: the west balcony's either side of its stair, the east one's either side of
  // its drop gap, and each one's end at the split.
  const rail = (id, x0, x1) => n.push(ided(id, box(x0, BZ, x1, BZ + 0.1, U, U + 1.1, C.crane)));
  rail('ws-balcony-rail-w', -HX + 0.1, BLANE[0]);
  rail('ws-balcony-rail-w2', BLANE[1], SPLIT[0]);
  rail('ws-balcony-rail-e', SPLIT[1], DROP[0]);
  rail('ws-balcony-rail-e2', DROP[1], HX - 0.1);
  n.push(
    ided(
      'ws-balcony-end-w',
      box(SPLIT[0] - 0.1, BZ + 0.1, SPLIT[0], LZ - 0.1, U, U + 1.1, C.crane),
    ),
  );
  n.push(
    ided(
      'ws-balcony-end-e',
      box(SPLIT[1], BZ + 0.1, SPLIT[1] + 0.1, LZ - 0.1, U, U + 1.1, C.crane),
    ),
  );
  for (let k = 0; k < 9; k++) {
    const x = -38 + k * 9.5;
    if (x > BLANE[0] - 0.6 && x < BLANE[1] + 0.6) continue;
    if (x > SPLIT[0] - 0.6 && x < SPLIT[1] + 0.6) continue;
    n.push(
      ided(`ws-balcony-column-${k + 1}`, box(x - 0.2, BZ + 0.1, x + 0.2, BZ + 0.5, 0, G, steel)),
    );
  }

  // The overhead crane: columns along the north wall, its rails and bridge out of reach.
  for (let k = 0; k < 9; k++) {
    const x = -38 + k * 9.5;
    n.push(
      ided(`ws-crane-column-${k + 1}`, box(x - 0.3, HZ0 + 0.1, x + 0.3, HZ0 + 0.7, 0, 9.5, steel)),
    );
  }
  n.push(
    ided('ws-crane-rail-n', drawn(-HX + 0.1, HZ0 + 0.1, HX - 0.1, HZ0 + 0.7, 9.5, 10, C.crane)),
  );
  n.push(ided('ws-crane-rail-s', drawn(-HX + 0.1, LZ - 0.7, HX - 0.1, LZ - 0.1, 9.5, 10, C.crane)));
  n.push(ided('ws-crane-bridge', drawn(4, HZ0 + 0.7, 6, LZ - 0.7, 10, 11, C.crane)));
  n.push(ided('ws-crane-hook', drawn(4.6, -8.4, 5.4, -7.6, 7.5, 10, steel)));

  // The hall floor, west to east: the plate shop, the panel line, block fitting. Eye-height
  // pieces stand across the hall (yaw 90) in staggered bands, so a line down it meets one
  // every 12–30 m; the cutter, the rolls and the panels between are waist cover.
  const place = (id, name, x, z, yaw = 0) => n.push(prefab(name, x, z, { id, yaw }));
  // the plate shop: the cutter along the north wall, the rolls, A-frame racks of plate
  place('ws-plasma-cutter', 'plasma-cutter', -31, -21.6);
  place('ws-plate-rolls', 'plate-rolls', -28, -1);
  for (const [k, x, z] of [
    [1, -39, -12], // facing the west door
    [2, -17, -17],
    [3, -21, -10],
    [4, -38.5, 2.5], // inside the delivery door
    [5, -22, 6],
  ])
    place(`ws-plate-rack-${k}`, 'plate-rack-a-frame', x, z, 90);
  place('ws-plates-1', 'plate-stack', -35, -6, 90);
  place('ws-plates-2', 'plate-stack', -12, 13);
  place('ws-plates-3', 'plate-stack', 37, 10, 90);
  // the panel line: two panels on jigs (crawl under, vault onto), web frames stood on edge
  place('ws-panel-1', 'panel-jig', -5, -19);
  place('ws-panel-2', 'panel-jig', 4, 6);
  for (const [k, x, z] of [
    [1, -12, -4],
    [2, 3, -16],
    [3, -8, 4.5],
    [5, 16, -18.5],
    [6, 38, -8], // screening the way through from the bay, its hole off the bay's axis
    [8, 12, -2],
    [9, -5, 11.5],
    [12, 14, 7],
  ])
    place(`ws-web-frame-${k}`, 'web-frame', x, z, 90);
  // bulkheads among them, solid where a frame's hole would leave a line
  for (const [k, x, z] of [
    [1, 8, -24.3], // across the lane along the north wall
    [2, 6, -10],
    [3, -2, 0],
    [4, -12, -23.5], // the north wall's lane, west half
    [5, 30, -22], // north of the hull block
  ])
    place(`ws-bulkhead-${k}`, 'bulkhead-panel', x, z, 90);
  // block fitting: the walk-in hull block, its scaffold stair onto its deck from the north
  place('ws-hull-block', 'hull-block', 28, -13);
  place('ws-hull-block-stair', 'scaffold-stair', 25, -19.95);
  // containers: one across the north wall's lane, one under the east balcony's drop gap
  place('ws-container', 'shipping-container-closed-doors', 36, -25.6, 90);
  place('ws-container-drop', 'shipping-container-closed-doors', 22, 11.2); // its end under the balcony's edge
  place('ws-container-2', 'shipping-container-sealed', 30, 4);
  n.push(prefab('forklift', -15, 9, { id: 'ws-forklift' }));
  n.push(prefab('steel-barrel-pallet-1', 18, 11, { id: 'ws-drums' }));
  n.push(prefab('cable-drum', -30, 12, { id: 'ws-cable-drum' }));
  n.push(prefab('cable-drum-small', -3, -12, { id: 'ws-cable-drum-small' }));
  n.push(prefab('tool-chest', -41.5, 13, { id: 'ws-tool-chest-1', yaw: 90 }));
  n.push(prefab('tool-chest', 40.5, 10, { id: 'ws-tool-chest-2', yaw: -90 }));

  // The strip's rooms.
  n.push(prefab('wood-pallet-large', -38, 22, { id: 'ws-plate-pallet-1' }));
  n.push(prefab('steel-stock-rack', -41.3, 20.5, { id: 'ws-stock-rack-1', yaw: 90 }));
  n.push(prefab('steel-stock-rack', -41.3, 25, { id: 'ws-stock-rack-2', yaw: 90 }));
  n.push(prefab('wood-pallet-large', -32, 24, { id: 'ws-plate-pallet-2' }));
  for (const [k, x] of [
    [1, -26],
    [2, -23.5],
    [3, -21],
  ])
    n.push(prefab('locker-bank', x, 27.4, { id: `ws-lockers-${k}`, yaw: 180 }));
  n.push(prefab('table-and-chairs', -18, 21, { id: 'ws-locker-table' }));
  n.push(prefab('steel-bar-fence', -8, 21.5, { id: 'ws-crib-cage' }));
  for (const [k, x] of [
    [1, -12.5],
    [2, -9],
    [3, -5.5],
  ])
    n.push(prefab('metal-shelving', x, 27.4, { id: `ws-crib-shelf-${k}`, yaw: 180 }));
  n.push(prefab('gas-cylinder-cage', 13, 27.3, { id: 'ws-gas-cage', yaw: 180 }));
  n.push(prefab('steel-barrel-pallet-1', 20, 25, { id: 'ws-gas-pallet' }));
  n.push(prefab('metal-shelving', 30, 27.4, { id: 'ws-stores-shelf-1', yaw: 180 }));
  n.push(prefab('metal-shelving', 34, 27.4, { id: 'ws-stores-shelf-2', yaw: 180 }));
  n.push(prefab('metal-desk', 38, 21, { id: 'ws-stores-desk' }));
  n.push(prefab('desk', -38, 24, { id: 'ws-drawing-desk-1' }, U));
  n.push(prefab('desk', -32, 24, { id: 'ws-drawing-desk-2' }, U));
  n.push(prefab('desk', -26, 24, { id: 'ws-drawing-desk-3' }, U));
  n.push(prefab('filing-cabinet', -42, 20, { id: 'ws-drawing-files', yaw: 90 }, U));
  n.push(prefab('table-and-chairs', -14, 23, { id: 'ws-break-table' }, U));
  n.push(prefab('vending-machine', -3, 27.4, { id: 'ws-break-vending', yaw: 180 }, U));
  n.push(prefab('metal-desk', 18, 25, { id: 'ws-foreman-desk', yaw: 180 }, U));
  n.push(prefab('ops-table', 34, 23, { id: 'ws-meeting-table', yaw: 90 }, U));

  // The bay: the walk-in hull block long down the bay, its open ends to the bay's, its side
  // to the way in from the hall; a scaffold stair onto its deck at the north end. The gantry
  // crane stands north of it, its container hung over the floor. A closed block on stools
  // screens the south door (crouch under it, nothing climbs it).
  const mid = (HX + BX1) / 2;
  n.push(prefab('hull-block', mid, -6, { id: 'ws-bay-block', yaw: 90 }));
  n.push(prefab('scaffold-stair', mid - 2.4, -14.95, { id: 'ws-bay-block-stair' }));
  n.push(prefab('gantry-crane', mid, -21, { id: 'ws-bay-gantry' }));
  n.push(prefab('hull-block-on-stools', mid, 14, { id: 'ws-bay-block-stools' }));
  n.push(prefab('plate-stack', 48, -28.75, { id: 'ws-bay-plates-1' }));
  n.push(prefab('plate-stack', 61, 4, { id: 'ws-bay-plates-2', yaw: 90 }));
  n.push(prefab('cable-drum', 62, -30, { id: 'ws-bay-cable-drum' }));
  n.push(prefab('steel-barrel-pallet-1', 46, 18, { id: 'ws-bay-drums' }));
  n.push(prefab('forklift', 46.5, 6, { id: 'ws-bay-forklift' }));
  return n;
}

/** The steel shed: open-sided, w × d, the roof at h on columns, a back wall, steel stock. */
export function steelShed({ C, w, d, h = 7 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const cols = Math.round(w / 7.5);
  for (let k = 0; k <= cols; k++) {
    const x = -hx + 0.3 + (k * (w - 0.6)) / cols;
    for (const z of [-hz + 0.3, hz - 0.3])
      n.push(
        ided(
          `ss-column-${k}-${z < 0 ? 'n' : 's'}`,
          box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, h, C.fence),
        ),
      );
  }
  n.push(ided('ss-roof', box(-hx, -hz, hx, hz, h, h + 0.3, C.shed)));
  n.push(
    ided('ss-back-wall', box(-hx + 0.6, -hz + 0.6, hx - 0.6, -hz + 0.8, 0, 3, C['shed-dark'])),
  );
  // Cantilever racks of steel stock in three rows along x, the gaps in each row staggered
  // against the next so no lane runs the shed's length; plate and a forklift between.
  for (const [row, z, runs] of [
    [
      1,
      -5,
      [
        [-19, 3],
        [-5, 2],
        [8, 3],
      ],
    ],
    [
      2,
      1,
      [
        [-11, 2],
        [2, 3],
        [16, 2],
      ],
    ],
    [
      3,
      7,
      [
        [-19, 2],
        [-6, 3],
        [11, 3],
      ],
    ],
  ])
    for (const [x0, count] of runs)
      for (let k = 0; k < count; k++)
        n.push(
          prefab('steel-stock-rack', x0 + k * 3, z, { id: `ss-rack-${row}-${x0 + 20}-${k + 1}` }),
        );
  n.push(prefab('plate-stack', -1, -1.6, { id: 'ss-plates-1' }));
  n.push(prefab('plate-stack', 14, 4, { id: 'ss-plates-2' }));
  n.push(prefab('forklift', 6, 4.2, { id: 'ss-forklift', yaw: 90 }));
  return n;
}
