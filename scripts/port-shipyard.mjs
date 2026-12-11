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
//   lower roof) a strip of workrooms (scripts/port-shipyard-plan.mjs draws it): the pipe
//   shop, the changing room, the tool store, the propeller bay (full height, open to the
//   hall), the paint and gas store, the weld test shop and the X-ray room below; the mould
//   loft, the plan room and the pattern deck above to the west, the yard office and the
//   rigging loft to the east, joined by a bridge over the propeller bay. Two railed balconies
//   over the hall floor: the west one has its stair down, the east one a gap in its rail over
//   a container, the quick way down; the rigging loft has a hoist well down into the weld
//   test shop and a loading door over the bay. The bay is taller,
//   open at both ends: a walk-in hull block under the gantry crane, a scaffold stair onto its
//   deck, and a block on stools screening the south end.
// - The steel shed (north): open-sided on solid columns, cantilever racks of steel stock.
//
// Loot: scripts/port-loot.mjs.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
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
const FLIGHT = [6.4, 17.5, 8.4, 24.2]; // the propeller bay's stair, rising south onto the bridge
const BRIDGE = [24.2, 26.6]; // the bridge over it (z)
const BSTAIR = [-29.5, 13.1, -23, 14.9]; // the balcony's stair, rising west along its edge
const LAND = -31.1; // its landing's west end
const SPLIT = [-2, 10]; // the propeller bay: no floor over it, no balcony in front (x)
const WELL = [29, 20, 31.5, 22.5]; // the rigging loft's hoist well
const DROP = [20.6, 23.4]; // the east balcony's gap in its rail, over the container (x)

/** The workshop's rooms (its outside and its front read their walls from them). */
export const WORKSHOP_ROOMS = [
  { r: [-HX, HZ0, HX, LZ], yb: 0, yt: HH }, // the hall
  { r: [HX, BZ0, BX1, BZ1], yb: 0, yt: BH }, // the assembly bay
  // the strip, ground floor
  { r: [-HX, LZ, -28, HZ1], yb: 0, yt: G }, // pipe shop
  { r: [-28, LZ, -14, HZ1], yb: 0, yt: G }, // changing room
  { r: [-14, LZ, -2, HZ1], yb: 0, yt: G }, // tool store
  { r: [-2, LZ, 10, HZ1], yb: 0, yt: UT }, // propeller bay, full height
  { r: [10, LZ, 24, HZ1], yb: 0, yt: G }, // paint and gas store
  { r: [24, LZ, 34, HZ1], yb: 0, yt: G }, // weld test shop
  { r: [34, LZ, HX, HZ1], yb: 0, yt: G }, // X-ray room
  // upstairs
  { r: [-HX, LZ, -22, HZ1], yb: U, yt: UT }, // mould loft
  { r: [-22, LZ, -14, HZ1], yb: U, yt: UT }, // plan room
  { r: [-14, LZ, -2, HZ1], yb: U, yt: UT }, // pattern deck
  { r: [10, LZ, 26, HZ1], yb: U, yt: UT }, // yard office
  { r: [26, LZ, HX, HZ1], yb: U, yt: UT }, // rigging loft
];

/** The workshop: the hall, its two-storey strip and balcony, the assembly bay. */
export function shipyardWorkshop({ C }) {
  const n = [];
  const steel = C.fence;
  const inside = C['ship-inside'];
  const glass = C['ship-glass'];
  const door = (name) => ({ color: steel, name });
  const win = (axis, c, at, w, y = 1) => ({ axis, c, at, w, y, h: 1.4, glass });

  const rooms = WORKSHOP_ROOMS;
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
    { axis: 'x', c: LZ, at: -16, w: 1.2, y: 0, h: 2.1, door: door('Changing room') },
    // the tool store and the pattern deck over it, one opening (the store's front is below)
    { axis: 'x', c: LZ, at: -8, w: 10, y: 0, h: 7.4 },
    { axis: 'x', c: LZ, at: 4, w: 11.4, y: 0, h: 7.6 }, // the propeller bay's open front
    { axis: 'x', c: LZ, at: 14, w: 1.2, y: 0, h: 2.1, door: door('Paint and gas') },
    { axis: 'x', c: LZ, at: 28, w: 1.2, y: 0, h: 2.1, door: door('Weld test') },
    { axis: 'x', c: LZ, at: -30, w: 1.2, y: U, h: 2.1, door: door('Mould loft') },
    win('x', LZ, -41, 2.5, U + 1),
    win('x', LZ, -25.3, 5, U + 1),
    { axis: 'x', c: LZ, at: -18, w: 1, y: U, h: 2.1, door: door('Plan room') },
    win('x', LZ, -20.2, 2, U + 1),
    { axis: 'x', c: LZ, at: 11.5, w: 1, y: U, h: 2.1, door: door('Yard office') },
    win('x', LZ, 19.5, 7, U + 1),
    { axis: 'x', c: LZ, at: 30.5, w: 1.2, y: U, h: 2.1, door: door('Rigging loft') },
    win('x', LZ, 37, 6, U + 1),
    // the strip's outside: the pipe shop's roller door, doors, windows
    { axis: 'x', c: HZ1, at: -35, w: 5, y: 0, h: 3.8 },
    { axis: 'x', c: HZ1, at: -26, w: 1.2, y: 0, h: 2.2, door: door('Changing room south') },
    { axis: 'x', c: HZ1, at: 0, w: 1.4, y: 0, h: 2.2, door: door('Workshop south') },
    win('x', HZ1, 5.5, 5, U + 1), // behind the bridge
    win('x', HZ1, -8, 3),
    win('x', HZ1, 18, 3),
    win('x', HZ1, 29.5, 3),
    win('x', HZ1, -31, 6, U + 1),
    win('x', HZ1, -11, 4, U + 1),
    win('x', HZ1, 18, 6, U + 1),
    win('x', HZ1, 34, 6, U + 1),
    // between the rooms, below and above
    { axis: 'z', c: -28, at: 20, w: 1.2, y: 0, h: 2.1 },
    { axis: 'z', c: -14, at: 26, w: 1.2, y: 0, h: 2.1 },
    { axis: 'z', c: -2, at: 22, w: 1.2, y: 0, h: 2.1 },
    { axis: 'z', c: 10, at: 21.5, w: 1.2, y: 0, h: 2.1 },
    { axis: 'z', c: 24, at: 26.5, w: 1.2, y: 0, h: 2.1 },
    { axis: 'z', c: 34, at: 19, w: 1.2, y: 0, h: 2.1 },
    { axis: 'z', c: -22, at: 25, w: 1.2, y: U, h: 2.1 },
    { axis: 'z', c: -14, at: 20, w: 1.2, y: U, h: 2.1 },
    { axis: 'z', c: -2, at: 25.4, w: 2, y: U, h: 2.3 },
    { axis: 'z', c: 10, at: 25.4, w: 1.2, y: U, h: 2.1 },
    { axis: 'z', c: 26, at: 21, w: 1.2, y: U, h: 2.1 },
    { axis: 'z', c: HX, at: 24.4, w: 2.8, y: U, h: 2.4 }, // the rigging loft's loading door
    // the bay: open both ends, a side door, the welding stores' door
    { axis: 'x', c: BZ0, at: (HX + BX1) / 2, w: 10, y: 0, h: 10 },
    { axis: 'x', c: BZ1, at: (HX + BX1) / 2, w: 10, y: 0, h: 10 },
    { axis: 'z', c: BX1, at: 0, w: 1.4, y: 0, h: 2.2, door: door('Assembly bay east') },
    { axis: 'z', c: HX, at: 22, w: 1.2, y: 0, h: 2.2, door: door('Bay stores') },
  ];
  // The propeller bay's side walls are inside: roomWalls reads them as outside, their middle
  // falling in the gap between the floors beside them, and the outside dressing would band them.
  const walls = roomWalls({ floor: '#8a8780', rooms, openings, inside, outside: C.workshop });
  for (const w of walls)
    if (w.type === 'wall' && w.yaw === 90 && SPLIT.includes(w.pos[0])) w.color = inside;
  n.push(...walls);

  // The strip's upper floor and the balconies, one slab (none over the propeller bay or in
  // front of it, a hole for the hoist well); the roofs.
  n.push(
    ...union([[-HX, BZ, HX, HZ1]], [[SPLIT[0], BZ, SPLIT[1], HZ1], WELL], G, U, C.deck).map(
      (b, k) => ided(`ws-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('ws-hall-roof', box(-HX - 0.3, HZ0 - 0.3, HX, LZ, HH, HH + 0.3, C.workshop)));
  n.push(ided('ws-strip-roof', box(-HX - 0.3, LZ, HX, HZ1 + 0.3, UT, UT + 0.3, C.workshop)));
  n.push(ided('ws-bay-roof', box(HX, BZ0 - 0.3, BX1 + 0.3, BZ1 + 0.3, BH, BH + 0.3, C.workshop)));

  // The propeller bay's open stair up to the bridge across it, railed both sides.
  const [fx0, fz0, fx1, fz1] = FLIGHT;
  n.push({
    type: 'stairs',
    id: 'ws-stairs',
    color: steel,
    pos: [(fx0 + fx1) / 2, 0, (fz0 + fz1) / 2],
    size: [fx1 - fx0, U, fz1 - fz0],
    thickness: 0.2,
  });
  for (const [k, x] of [
    ['w', fx0 + 0.04],
    ['e', fx1 - 0.04],
  ])
    n.push(...railing(`ws-stairs-rail-${k}`, [x, fz0 + 0.1], [x, fz1 - 0.05], 0, C.crane, U));
  const [bz0, bz1] = BRIDGE;
  n.push(ided('ws-bridge', box(SPLIT[0] + 0.1, bz0, SPLIT[1] - 0.1, bz1, G, U, steel)));
  n.push(...railing('ws-bridge-rail-n', [-1.85, bz0 + 0.05], [fx0 - 0.05, bz0 + 0.05], U, C.crane));
  n.push(...railing('ws-bridge-rail-ne', [fx1 + 0.05, bz0 + 0.05], [9.85, bz0 + 0.05], U, C.crane));
  n.push(...railing('ws-bridge-rail-s', [-1.85, bz1 - 0.05], [9.85, bz1 - 0.05], U, C.crane));
  for (const [k, x] of [
    [1, 2.6],
    [2, 5.6],
  ])
    n.push(ided(`ws-bridge-post-${k}`, box(x - 0.1, 25.2, x + 0.1, 25.4, 0, G, steel)));

  // The balcony's stair, open under, along its edge to a landing beside it.
  const [sx0, sz0, sx1, sz1] = BSTAIR;
  n.push({
    type: 'stairs',
    id: 'ws-balcony-stairs',
    color: steel,
    pos: [(sx0 + sx1) / 2, 0, (sz0 + sz1) / 2],
    yaw: -90,
    size: [sz1 - sz0, U, sx1 - sx0],
    thickness: 0.2,
  });
  n.push(ided('ws-balcony-landing', box(LAND, sz0, sx0, BZ, G, U, steel)));
  n.push(ided('ws-balcony-landing-post', box(LAND, sz0, LAND + 0.2, sz0 + 0.2, 0, G, steel)));
  n.push(
    ...railing(
      'ws-balcony-stairs-rail-n',
      [sx0 + 0.05, sz0 + 0.04],
      [sx1 - 0.1, sz0 + 0.04],
      U,
      C.crane,
      0,
    ),
  );
  n.push(
    ...railing(
      'ws-balcony-stairs-rail-s',
      [sx0 + 0.05, sz1 - 0.04],
      [sx1 - 0.1, sz1 - 0.04],
      U,
      C.crane,
      0,
    ),
  );
  n.push(
    ...railing(
      'ws-balcony-landing-rail-n',
      [LAND + 0.05, sz0 + 0.04],
      [sx0 - 0.05, sz0 + 0.04],
      U,
      C.crane,
    ),
  );
  n.push(
    ...railing(
      'ws-balcony-landing-rail-w',
      [LAND + 0.05, sz0 + 0.2],
      [LAND + 0.05, BZ - 0.05],
      U,
      C.crane,
    ),
  );
  // The rails: the west balcony's either side of its stair, the east one's either side of
  // its drop gap, and each one's end at the split.
  const rail = (id, x0, x1) => n.push(ided(id, box(x0, BZ, x1, BZ + 0.1, U, U + 1.1, C.crane)));
  rail('ws-balcony-rail-w', -HX + 0.1, LAND);
  rail('ws-balcony-rail-w2', BSTAIR[0], SPLIT[0]);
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
    if (x > SPLIT[0] - 0.6 && x < SPLIT[1] + 0.6) continue;
    n.push(
      ided(`ws-balcony-column-${k + 1}`, box(x - 0.2, BZ + 0.1, x + 0.2, BZ + 0.5, 0, G, steel)),
    );
  }

  // The overhead crane: columns along the north wall, its rails and bridge out of reach.
  // (evenly spaced, but stood beside the two vehicle doors rather than in them)
  for (let k = 0; k < 9; k++) {
    const x = { 2: -15.4, 6: 19.6 }[k] ?? -38 + k * 9.5;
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
    [6, -16.5, 0], // the line in at the delivery door, down the hall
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
  n.push(prefab('cable-drum', -34.5, 11.5, { id: 'ws-cable-drum' }));
  n.push(prefab('cable-drum-small', -3, -12, { id: 'ws-cable-drum-small' }));
  n.push(prefab('tool-chest', -41.5, 13, { id: 'ws-tool-chest-1', yaw: 90 }));
  n.push(prefab('tool-chest', 40.5, 10, { id: 'ws-tool-chest-2', yaw: -90 }));

  // The strip's rooms (each one's reason is in the plan, port-shipyard-plan.mjs).
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id: `ws-${id}`, ...(yaw ? { yaw } : {}) }, y));

  // The pipe shop: the lane through from the south kept clear, stock and spools beside it.
  put('steel-stock-rack', -41.3, 19.4, 'stock-rack-1', 90);
  put('steel-stock-rack', -41.3, 25.6, 'stock-rack-2', 90);
  put('steel-stock-rack', -38.4, 22.4, 'stock-rack-3', 90);
  put('pipe-spool', -38.3, 26.3, 'spool-1', 90);
  put('pipe-spool', -31.6, 18.6, 'spool-2', 0);
  put('pipe-bender', -30.6, 23.6, 'pipe-bender', -90);
  put('workbench', -28.6, 26.4, 'pipe-bench', -90);
  put('tool-chest', -42.35, 22.5, 'pipe-tools', 90);

  // The changing room: rows of benches and pegs set across the way through, the wash-up
  // walled off with its two stalls.
  for (const [k, x, z, yaw] of [
    [1, -25, 22.6, 90],
    [2, -22.4, 19.6, 90],
    [3, -19.6, 22.2, 90],
    [4, -16.6, 22, 90],
  ])
    put('changing-bench', x, z, `changing-${k}`, yaw);
  put('locker-bank', -24.6, 17.4, 'lockers-2');
  put('footlocker', -27.5, 23.4, 'change-locker', 90);
  n.push(prefab('notice-board', -27.89, 25.2, { id: 'ws-rota', yaw: 90 }, 1.2));
  n.push(ided('ws-wash-wall-w', box(-23.5, 24.4, -23.4, HZ1 - 0.1, 0, G, inside)));
  n.push(ided('ws-wash-wall-e', box(-18.1, 24.4, -18, HZ1 - 0.1, 0, G, inside)));
  n.push(ided('ws-wash-wall-n', box(-23.4, 24.4, -19.5, 24.5, 0, G, inside)));
  n.push(ided('ws-wash-head', box(-19.5, 24.4, -18.1, 24.5, 2.3, G, inside)));
  for (const [k, x] of [
    [1, -22.8],
    [2, -21.75],
  ]) {
    put('toilet-stall', x, 27.2, `wash-stall-${k}`, 180);
    put('toilet', x, 27.65, `wash-toilet-${k}`, 180);
  }
  put('wash-basin', -20.4, 28, 'wash-basin-1', 180);
  put('wash-basin', -19.5, 28, 'wash-basin-2', 180);

  // The tool store: a shop front onto the hall, the counter and bars wall to wall behind it
  // with a gate, aisles of shelving. Its front's wall stands under the pattern deck.
  n.push(ided('ws-store-front-w', box(-13, LZ - 0.1, -9.5, LZ + 0.1, 0, G, inside)));
  n.push(ided('ws-store-front-e', box(-6.5, LZ - 0.1, -3, LZ + 0.1, 0, G, inside)));
  n.push(ided('ws-store-front-head', box(-9.5, LZ - 0.1, -6.5, LZ + 0.1, 2.8, G, inside)));
  put('issue-counter', -12.35, 20, 'crib-counter', 180);
  put('steel-bar-fence', -9.25, 20, 'crib-cage-1');
  n.push(ided('ws-crib-post-w', box(-7.65, 19.9, -7.5, 20.1, 0, 2.6, steel)));
  put('steel-bar-fence', -4.3, 20, 'crib-cage-2');
  n.push(ided('ws-crib-post-e', box(-2.7, 19.85, -2.1, 20.15, 0, 2.6, steel)));
  put('bin-shelving', -10.9, 23.7, 'crib-bins-1', 90);
  put('bin-shelving', -8.2, 24.6, 'crib-bins-2', 90);
  put('bin-shelving', -5.4, 23.4, 'crib-bins-3', 90);
  put('metal-shelving', -12.9, 27.7, 'crib-shelf-1', 180);
  put('metal-shelving', -5.6, 27.7, 'crib-shelf-2', 180);
  put('metal-shelving', -4.2, 27.7, 'crib-shelf-3', 180);
  put('tool-chest', -13.55, 22.4, 'crib-tools', 90);

  // The propeller bay: a propeller and its shaft gear under the bridge, the hall's light.
  put('ship-propeller', 2.2, 20.4, 'propeller', 20);
  put('lathe', 3.6, 27.4, 'shaft-lathe', 180);
  put('pump-set', 7.4, 27.4, 'stern-pump', 180);
  put('tool-chest', -1.6, 19, 'prop-tools', 90);
  put('freight-crate', 4.3, 23.3, 'prop-crate', 90);

  // The paint and gas store: tanks, drums and cylinders in islands to circle.
  put('oil-tank-horizontal', 17.6, 21, 'paint-tank');
  put('gas-cylinder-cage', 13, 27.3, 'gas-cage', 180);
  put('gas-cylinder-cage', 22.3, 17.8, 'gas-cage-2');
  put('lube-tank-bank', 19.6, 27.5, 'paint-lube', 180);
  put('ibc-tote', 22.9, 20.9, 'paint-ibc-1');
  put('ibc-tote', 22.9, 22.2, 'paint-ibc-2');
  put('drum-rack', 13, 23.6, 'paint-drum-rack', 90);
  put('spill-pallet-drums', 17.2, 24.4, 'paint-spill');
  for (const [k, x, z, name] of [
    [1, 11, 18.1, 'steel-barrel'],
    [2, 11.7, 18.4, 'steel-barrel'],
    [3, 15.5, 24.1, 'hazard-barrel-red'],
    [4, 15.8, 24.9, 'steel-barrel'],
    [5, 20.5, 24.1, 'hazard-barrel-red'],
    [6, 19.9, 24.8, 'steel-barrel'],
    [7, 10.6, 25, 'hazard-barrel-green'],
    [8, 10.7, 25.8, 'steel-barrel'],
  ])
    put(name, x, z, `paint-barrel-${k}`);
  put('metal-shelving', 16.4, 17.4, 'paint-shelf-1');
  put('metal-shelving', 17.7, 17.4, 'paint-shelf-2');
  put('metal-cabinet', 19.6, 17.5, 'paint-cabinet');

  // The weld test shop: curtained booths along its south wall, the bend-test press, the
  // crates the hoist well lands on.
  put('weld-booth', 27, 27, 'booth-1', 180);
  put('weld-booth', 29.6, 27, 'booth-2', 180);
  put('weld-booth', 32.2, 27, 'booth-3', 180);
  put('hydraulic-press', 24.65, 20.2, 'bend-press', 90);
  put('stock-crate', 29.6, 21.2, 'well-crate-1');
  put('stock-crate', 30.9, 21.3, 'well-crate-2', 4);
  put('metal-shelving', 30.4, 17.4, 'stores-shelf-1');
  put('metal-shelving', 31.7, 17.4, 'stores-shelf-2');
  put('metal-desk', 33.4, 22.8, 'stores-desk', -90);

  // The X-ray room: two baffle walls, so nothing is seen through it from door to door.
  n.push(ided('ws-xray-baffle-1', box(36.4, LZ + 0.1, 36.9, 24.5, 0, G, '#9a9690')));
  n.push(ided('ws-xray-baffle-2', box(39.8, 20, 40.3, HZ1 - 0.1, 0, G, '#9a9690')));
  for (const [k, x, z0, z1] of [
    [1, 36.38, 17.2, 24.4],
    [2, 39.78, 20.1, 27.9],
    [3, 36.9, 17.2, 24.4],
    [4, 40.3, 20.1, 27.9],
  ])
    n.push(ided(`ws-xray-stripe-${k}`, drawn(x, z0, x + 0.02, z1, 1.3, 1.5, '#b3923c')));
  put('pipe-spool', 38.35, 26.3, 'xray-spool', 90);
  put('xray-set', 37.5, 22.4, 'xray', 90);
  put('monitor-desk', 35.3, 27.6, 'xray-desk', 180);
  put('metal-cabinet', 34.45, 22.4, 'xray-cabinet', 90);
  put('toolbox', 41.2, 27.5, 'xray-toolbox', 180);

  // The mould loft: the ship's lines drawn full size on the boards, her frame moulds in
  // racks across it, the lofting tables.
  const ply = '#a68a62';
  n.push(ided('ws-loft-boards', drawn(-HX + 0.1, LZ + 0.1, -22.1, HZ1 - 0.1, U, U + 0.02, ply)));
  for (let k = 0; k < 7; k++) {
    const z = 18.6 + k * 1.35;
    n.push(
      ided(
        `ws-loft-line-${k + 1}`,
        drawn(-41, z, -23.6 - k * 0.5, z + 0.03, U + 0.02, U + 0.03, '#5d4a33'),
      ),
    );
  }
  for (const [k, x, z, yaw] of [
    [1, -38.6, 20.6, 90],
    [2, -34.6, 24.4, 90],
    [3, -28, 22.6, 90],
    [4, -25, 20.4, 90],
  ])
    put('mould-rack', x, z, `mould-${k}`, yaw, U);
  put('fab-table', -32, 21.2, 'loft-table-1', 0, U);
  put('fab-table', -39.6, 25, 'loft-table-2', 90, U);
  put('lumber-stack', -31, 27.2, 'loft-timber', 0, U);
  put('workbench', -42.2, 20.4, 'loft-bench', 90, U);
  put('toolbox', -24.4, 17.5, 'loft-tools', 0, U);

  // The other upstairs floors, over the slab's deck green.
  for (const [id, x0, x1, color] of [
    ['plan', -21.9, -14.1, '#8b857a'],
    ['pattern', -13.9, -2.1, '#74777a'],
    ['office', 10.1, 25.9, '#6f6a63'],
    ['rigging', 26.1, HX - 0.1, '#857458'],
  ])
    n.push(
      ...union(
        [[x0, LZ + 0.1, x1, HZ1 - 0.1]],
        id === 'rigging' ? [WELL] : [],
        U,
        U + 0.02,
        color,
        { collide: false },
      ).map((b, k) => ided(`ws-${id}-floor-${k + 1}`, b)),
    );

  // The plan room: the rolled plans, the plotter, the records.
  put('plan-rack', -17.2, 24, 'plans-1', 90, U);
  put('plan-rack', -18.8, 20.8, 'plans-2', 0, U);
  put('plotter', -20.6, 27.6, 'plotter', 180, U);
  put('metal-desk', -15, 23.4, 'drawing-desk-1', -90, U);
  put('office-computer', -15, 23.1, 'drawing-computer', -90, U + 0.8);
  put('filing-cabinet', -14.5, 27.4, 'drawing-files', -90, U);
  put('filing-cabinet', -14.5, 26.7, 'drawing-files-2', -90, U);

  // The pattern deck: timber patterns stored over the tools, open to the hall.
  put('mould-rack', -11.2, 23.6, 'pattern-1', 90, U);
  put('mould-rack', -5.6, 20.4, 'pattern-2', 0, U);
  put('fab-table', -9.4, 19.6, 'pattern-table', 0, U);
  put('stock-crate', -2.9, 19, 'pattern-crate-2', 90, U);
  put('timber-package', -6.6, 23.4, 'pattern-timber', 90, U);
  put('stock-crate', -4, 27.3, 'pattern-crate', 0, U);
  put('footlocker', -13.3, 27.4, 'pattern-locker', 90, U);

  // The yard office: the manager's desk, the ship they're building, the build board.
  put('hull-model-case', 15.4, 21.4, 'model', 90, U);
  put('ops-table', 20.4, 21, 'meeting-table', 0, U);
  put('metal-desk', 18, 25.6, 'foreman-desk', 180, U);
  put('monitor-desk', 23.6, 27.6, 'office-planner', 180, U);
  put('filing-cabinet', 13.2, 27.7, 'office-files', 180, U);
  put('filing-cabinet', 13.9, 27.7, 'office-files-2', 180, U);
  put('notice-board', 25.89, 24.4, 'build-board-1', -90, U + 1);
  put('notice-board', 25.89, 26, 'build-board-2', -90, U + 1);

  // The rigging loft: hoists, slings and rope, the well down into the weld test shop (its
  // rail open on the south), the loading door over the bay, railed.
  const [wx0, wz0, wx1, wz1] = WELL;
  n.push(...railing('ws-well-rail-n', [wx0, wz0 - 0.05], [wx1, wz0 - 0.05], U, C.crane));
  n.push(...railing('ws-well-rail-w', [wx0 - 0.05, wz0 + 0.1], [wx0 - 0.05, wz1], U, C.crane));
  n.push(...railing('ws-well-rail-e', [wx1 + 0.05, wz0 + 0.1], [wx1 + 0.05, wz1], U, C.crane));
  n.push(...railing('ws-loading-rail', [HX - 0.2, 23.1], [HX - 0.2, 25.7], U, C.crane));
  put('hoist-rack', 34.4, 20, 'hoists-1', 90, U);
  put('hoist-rack', 37.6, 25, 'hoists-2', 90, U);
  put('mooring-winch', 38.6, 20, 'rig-winch', 90, U);
  put('rope-coil-pallet', 33, 26.8, 'rig-rope-1', 0, U);
  put('rope-coil-pallet', 34.4, 23, 'rig-rope-2', 0, U);
  put('rope-coil-pallet', 41.6, 19, 'rig-rope-3', 0, U);
  put('cable-drum-small', 40, 27.2, 'rig-drum', 0, U);
  put('workbench', 29.4, 27.5, 'rig-bench', 180, U);
  put('tool-chest', 27.2, 27.7, 'rig-tools', 180, U);
  put('freight-crate', 35, 27.3, 'rig-crate', 180, U);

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
