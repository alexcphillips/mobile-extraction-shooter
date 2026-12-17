// The Port's Main Warehouse, used by gen-port.mjs: the port's distribution center (the
// user's call, 2026-12-05: not a fourth rack hall). Built in its own frame (x along its
// length, west to east; z across, north to south; origin at its middle on the ground) and
// turned to the image's angle. Laid out as a U-flow center: the docks are all on the south
// side, the reserve at the back.
//
// - The shell: walls to 11 m, a flat roof out of reach. Ways in: the van door at the west
//   end (goods-in), the cold store's door at the east end, five loading bays on the south
//   side under the image's canopy (goods-in's is shuttered; dispatch's two are open; the
//   cold store's two), the drivers' door on the west, two fire doors on the north.
// - Reserve (the north band): rows of tall storage running north to south, each with its own
//   kind of stock on its own kind of rack (RESERVE), so every aisle is short and open at
//   both ends, a back aisle along the wall and the putaway lane in front. Walk-through bays
//   cut some rows. An order picker is stuck with its cab raised in one aisle.
// - The pick tower (the middle): three levels on columns, a stair at each end of each
//   level, so none is a trap. The floor is pick racks and marked pallet bays under a low deck; the first deck
//   carton-flow aisles round a tote conveyor (a maze of short aisles); the top deck lighter (no belt),
//   railed all round, the perch over the hall. The first deck has one drop gap, and a bridge
//   from the staff block's upper floor.
// - Totes leave the tower by a spiral, an overhead line south and a low spiral onto the
//   sorter: a waist-high loop in front of the dispatch bays that you vault (the AI walks
//   round), with a stair over it and chutes to the roll cages staged for each bay.
// - Goods-in (the south-west): the van lane from the west door, receiving lanes, the
//   damaged-goods cage, the pallet wrapper, the forklift charging bay.
// - Marshalling (east of the tower): outbound pallets in lanes, the high-value cage, the
//   baler; the cold store's corridor opens off it.
// - The staff block (the west end), two storeys, laid out round its flows: drivers come in
//   at the west door to their room and the goods-in office's hatch; staff through the
//   lobby's stair hall and a corridor to first aid, the changing room, the men's and women's
//   restrooms (walled stalls), and a fire door out north. The induction room off the lobby
//   and the cold store's drying room behind it are a second way through to the changing room. Upstairs: the break area at the stair, the security room, the shift
//   office glazed over goods-in, the transport office, the manager's office and the records
//   room (a key room), and the bridge to the pick tower.
// - The cold store in the east third (the user's call): an insulated block inside the
//   shell, a cold corridor down its middle, chill and freezer rooms off it, the plant room
//   and the packing room, and the dispatch lane behind the two east loading bays.
//
// Loot: scripts/port-loot.mjs.
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

const YELLOW = '#c9a227'; // safety yellow: rails, barriers, walkway lines
const RAIL_DARK = '#3d4148';
const GRATE = '#6a7075'; // the tower's steel decks
const NAVY = '#26405f'; // the operator's color, as outside (port-warehouse-exterior.mjs)

/** A bay marked on the floor: a thin outline, drawn. */
const floorBay = (id, x0, z0, x1, z1, color = YELLOW) => {
  const t = 0.08;
  return [
    ided(`${id}-n`, drawn(x0, z0, x1, z0 + t, 0.04, 0.05, color)),
    ided(`${id}-s`, drawn(x0, z1 - t, x1, z1, 0.04, 0.05, color)),
    ided(`${id}-w`, drawn(x0, z0 + t, x0 + t, z1 - t, 0.04, 0.05, color)),
    ided(`${id}-e`, drawn(x1 - t, z0 + t, x1, z1 - t, 0.04, 0.05, color)),
  ];
};

/** @param {{ C: Record<string, any>, w: number, d: number, h?: number }} o */
export function mainWarehouse({ C, w, d, h = 11 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const steel = C.fence;
  const BAYS = [-14, -2, 10, 22, 34];
  const SHUT = new Set([-14]);
  const CX = 19; // the cold store's west wall
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id, ...(yaw ? { yaw } : {}) }, y));
  // A stair's open side: the kit's railing, from its foot to its top.
  const stairRail = (id, x, zFoot, zTop, y0, rise) =>
    n.push(...railing(id, [x, zFoot], [x, zTop], y0, RAIL_DARK, y0 + rise));
  const rail = (id, a, b, y) => n.push(...railing(id, a, b, y, YELLOW));
  // A run of steel bars (the cages' short sides and fills): rails and bars collide.
  const bars = (id, [x0, z0], [x1, z1], H = 2.5) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const k = Math.max(1, Math.round(len / 0.16));
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const t = 0.03;
    for (let i = 1; i < k; i++) {
      const [x, z] = [x0 + ((x1 - x0) * i) / k, z0 + ((z1 - z0) * i) / k];
      n.push(ided(`${id}-bar-${i}`, box(x - t, z - t, x + t, z + t, 0.1, H - 0.1, steel)));
    }
    // between the bars: lets shots through but not a hand (looting)
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const [hx, hz] = alongX ? [len / 2, 0.015] : [0.015, len / 2];
    n.push(
      ided(`${id}-reach`, {
        ...box(mx - hx, mz - hz, mx + hx, mz + hz, 0.1, H - 0.1, steel),
        invisible: true,
      }),
    );
    for (const [k2, y] of [
      ['low', 0],
      ['top', H - 0.1],
    ])
      n.push(
        ided(
          `${id}-${k2}`,
          alongX
            ? box(Math.min(x0, x1), z0 - 0.04, Math.max(x0, x1), z0 + 0.04, y, y + 0.1, steel)
            : box(x0 - 0.04, Math.min(z0, z1), x0 + 0.04, Math.max(z0, z1), y, y + 0.1, steel),
        ),
      );
  };

  // ---------------------------------------------------------------- the shell
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'z', c: hx, at: -2, w: 6, y: 0, h: 4.5 },
        { axis: 'z', c: -hx, at: 14, w: 5, y: 0, h: 4.5 },
        {
          axis: 'z',
          c: -hx,
          at: 2,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Drivers door' },
        },
        {
          axis: 'x',
          c: -hz,
          at: -20,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Warehouse north 1' },
        },
        {
          axis: 'x',
          c: -hz,
          at: 25,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Warehouse north 2' },
        },
        ...BAYS.map((x) => ({ axis: 'x', c: hz, at: x, w: 4, y: 0, h: 4.5 })),
      ],
      inside: C['ship-inside'],
      outside: C.warehouse,
    }),
  );
  n.push(ided('wh-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.warehouse)));
  // The shuttered bays: the shutter down inside the opening.
  for (const x of SHUT)
    n.push(ided(`wh-shutter-${x + 20}`, box(x - 2, hz - 0.08, x + 2, hz + 0.08, 0, 4.5, steel)));
  // The canopy over the bays (the image's white strip), on solid posts.
  const cz = [hz, hz + 6];
  n.push(ided('wh-canopy', box(BAYS[0] - 5, cz[0] + 0.1, BAYS[4] + 5, cz[1], 5.6, 5.9, C.shed)));
  for (const x of [BAYS[0] - 4.6, 4, BAYS[4] + 4.6])
    n.push(
      ided(
        `wh-canopy-post-${Math.round(x + 30)}`,
        box(x - 0.15, cz[1] - 0.4, x + 0.15, cz[1] - 0.1, 0, 5.6, steel),
      ),
    );
  // Bay bumpers, drawn.
  for (const x of BAYS)
    n.push(
      ided(
        `wh-bay-mark-${x + 20}`,
        drawn(x - 2.1, hz + 0.1, x + 2.1, hz + 0.3, 0.04, 0.05, C.crane),
      ),
    );
  // A container truck backed up to the dispatch bay.
  n.push(prefab('container-truck', 10, hz + 8.5, { id: 'wh-truck', yaw: 180 }));

  n.push(...staffBlock({ C, hx, hz, steel, stairRail }));
  pickTower({ n, put, rail, stairRail });
  reserve({ n, put, hz });
  goodsIn({ n, put, bars, hx, hz, steel });
  dispatch({ n, put, rail, stairRail, bars, steel, CX });

  // ---------------------------------------------------------------- the cold store
  n.push(...coldStore({ C, hx, hz, CX }));
  // Strip lights under the roof, drawn (out of reach), over the racks' tops.
  for (const x of [-30, -10, 10, 30])
    for (const z of [-18, 4])
      n.push(
        ided(
          `wh-light-${x + 40}-${z + 20}`,
          drawn(x - 6, z - 0.15, x + 6, z + 0.15, h - 0.6, h - 0.5, C.superstructure),
        ),
      );
  // Walkway lines, drawn: the staff walkway between the block and the tower.
  for (const x of [-43.6, -40.4])
    n.push(
      ided(
        `wh-walk-line-${x < -42 ? 'w' : 'e'}`,
        drawn(x - 0.06, -27, x + 0.06, 9, 0.04, 0.05, YELLOW),
      ),
    );
  return n;
}

// ------------------------------------------------------------------ the staff block
// The west end, two storeys inside the shell (built 0.3 m in from its walls, as the cold
// store is). Floors at 0 and 3.2; its roof at 6.4 is out of reach (the tower's top deck is
// 4 m away and railed).
function staffBlock({ C, hx, hz, steel, stairRail }) {
  const n = [];
  const [X0, X1, Z0, Z1] = [-hx + 0.3, -44, -hz + 0.3, 6];
  const [G, U] = [3.2, 6.4];
  const XC = -46.6; // the corridor's west wall
  const XA = -51.1; // first aid's west wall, the induction room's east
  const XD = -52; // the changing room's west wall, the drying room's east
  const glass = C['ship-glass'];
  const door = (name) => ({ color: steel, name });
  n.push(
    ...roomWalls({
      rooms: [
        // ground: drivers' room, goods-in office, lobby (the stair hall), the corridor and
        // the rooms off it
        { r: [X0, -1, -50, Z1], yb: 0, yt: G },
        { r: [-50, -1, X1, Z1], yb: 0, yt: G },
        { r: [X0, -10, X1, -1], yb: 0, yt: G },
        { r: [XC, Z0, X1, -10], yb: 0, yt: G },
        { r: [X0, -17, XA, -10], yb: 0, yt: G }, // induction
        { r: [XA, -17, XC, -10], yb: 0, yt: G }, // first aid
        { r: [X0, -24.5, XD, -17], yb: 0, yt: G }, // drying room
        { r: [XD, -24.5, XC, -17], yb: 0, yt: G }, // changing room
        { r: [X0, Z0, -50.5, -24.5], yb: 0, yt: G }, // men's restroom
        { r: [-50.5, Z0, XC, -24.5], yb: 0, yt: G }, // women's restroom
        // upstairs: security, shift office, the break area at the stair, the corridor (it
        // runs to the shift office's door), transport, manager, records
        { r: [X0, -1, -50, Z1], yb: G, yt: U },
        { r: [-50, -1, X1, Z1], yb: G, yt: U },
        { r: [X0, -10, XC, -1], yb: G, yt: U },
        { r: [XC, Z0, X1, -1], yb: G, yt: U },
        { r: [X0, -20, XC, -10], yb: G, yt: U },
        { r: [X0, -25, XC, -20], yb: G, yt: U },
        { r: [X0, Z0, XC, -25], yb: G, yt: U },
      ],
      openings: [
        // the west wall: the drivers' door (the shell carries the door itself)
        { axis: 'z', c: X0, at: 2, w: 1.2, y: 0, h: 2.2 },
        // the south face: the goods-in office's window; upstairs the security room's and
        // the shift office's, glazed over goods-in
        { axis: 'x', c: Z1, at: -49, w: 1.8, y: 1, h: 1.1, glass },
        { axis: 'x', c: Z1, at: -53, w: 2, y: G + 0.9, h: 1.3, glass },
        { axis: 'x', c: Z1, at: -46.2, w: 3.4, y: G + 0.9, h: 1.3, glass },
        // the east face, onto the walkway: the office's door, the lobby's, the corridor's
        // fire door; upstairs the shift office's window, the bridge door, the corridor's
        // windows and the broken one at its end (a drop within the limit)
        { axis: 'z', c: X1, at: 4.6, w: 1.2, y: 0, h: 2.1, door: door('Goods-in office') },
        { axis: 'z', c: X1, at: -3.5, w: 1.2, y: 0, h: 2.1, door: door('Staff entrance') },
        { axis: 'z', c: X1, at: -27.6, w: 1.2, y: 0, h: 2.1, door: door('Fire door') },
        { axis: 'z', c: X1, at: 1.9, w: 3.6, y: G + 0.9, h: 1.3, glass },
        { axis: 'z', c: X1, at: -2.0, w: 1.4, y: G, h: 2.2 },
        { axis: 'z', c: X1, at: -14, w: 3, y: G + 0.9, h: 1.3, glass },
        { axis: 'z', c: X1, at: -21, w: 3, y: G + 0.9, h: 1.3, glass },
        { axis: 'z', c: X1, at: -25.2, w: 1.4, y: G + 0.8, h: 1.4 },
        // the drivers' hatch into the office (a waist-high hole: vault it); upstairs the
        // door between security and the shift office
        { axis: 'z', c: -50, at: 2.5, w: 1.2, y: 1, h: 0.9 },
        { axis: 'z', c: -50, at: 4.5, w: 1, y: G, h: 2.1 },
        // z = -1: the drivers' room and the office into the lobby; upstairs security into
        // the break area, the shift office into the corridor
        { axis: 'x', c: -1, at: -53, w: 1, y: 0, h: 2.1 },
        { axis: 'x', c: -1, at: -47, w: 1, y: 0, h: 2.1 },
        { axis: 'x', c: -1, at: -51.5, w: 1, y: G, h: 2.1 },
        { axis: 'x', c: -1, at: -45.5, w: 1, y: G, h: 2.1 },
        // z = -10: the lobby into the corridor; upstairs the break area into transport
        { axis: 'x', c: -10, at: -45.3, w: 2.4, y: 0, h: 2.4 },
        { axis: 'x', c: -10, at: -50, w: 1, y: G, h: 2.1 },
        // the corridor's west wall: first aid, the changing room, the women's; upstairs the break area
        // into the corridor, transport, the manager, records
        { axis: 'z', c: XC, at: -13.5, w: 1, y: 0, h: 2.1, door: door('First aid') },
        { axis: 'z', c: XC, at: -20.5, w: 1, y: 0, h: 2.1 },
        { axis: 'z', c: XC, at: -27, w: 1, y: 0, h: 2.1, door: door('Women') },
        { axis: 'z', c: XC, at: -5, w: 2.4, y: G, h: 2.4 },
        { axis: 'z', c: XC, at: -15, w: 1, y: G, h: 2.1 },
        { axis: 'z', c: XC, at: -22, w: 1, y: G, h: 2.1, door: door('Manager') },
        { axis: 'z', c: XC, at: -28.2, w: 1, y: G, h: 2.1, door: door('Records') },
        // the changing room into the men's; upstairs transport into the manager's office
        { axis: 'x', c: -24.5, at: -51.25, w: 0.9, y: 0, h: 2.1, door: door('Men') },
        // the lobby into the induction room, on to the drying room and the changing room
        { axis: 'x', c: -10, at: -52.2, w: 1, y: 0, h: 2.1 },
        { axis: 'x', c: -17, at: -53.5, w: 1, y: 0, h: 2.1 },
        { axis: 'z', c: XD, at: -18.8, w: 1, y: 0, h: 2.1 },
        { axis: 'x', c: -20, at: -51, w: 1, y: G, h: 2.1 },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  // The upper floor, the stair's hole cut from it, and the roof.
  const hole = [X0, -7.2, -53.7, -1];
  n.push(
    // a centimeter over the walls below, whose tops would show through it
    ...union([[X0, Z0, X1, Z1]], [hole], G - 0.2, G + 0.01, '#8f8c86').map((b, k) =>
      ided(`wh-sb-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('wh-sb-roof', box(X0, Z0, X1, Z1, U, U + 0.3, C.offices)));
  // The lobby's stair up the west wall, climbing north; a solid rail on its open side and a
  // half wall round its hole upstairs.
  n.push({
    type: 'stairs',
    id: 'wh-sb-stairs',
    color: '#7d7a74',
    pos: [-54.6, 0, -4.6],
    yaw: 180,
    size: [1.4, G, 5.2],
  });
  stairRail('wh-sb-stairs-rail', -53.84, -2, -7.2, 0, G);
  n.push(ided('wh-sb-hole-wall', box(-53.75, -7.2, -53.6, -1.1, G, G + 1.05, C.offices)));

  const put = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id, ...(yaw ? { yaw } : {}) }, y));
  // Drivers' room: seats along the wall, a vending machine, the notice of the rules.
  // Clear of the door (z 2): the seats along the south wall.
  put('waiting-seats', -54.0, 5.3, 'wh-sb-drivers-seats', 180);
  put('vending-machine', -51.0, 5.4, 'wh-sb-drivers-vending', 180);
  put('notice-board', -54.0, 5.85, 'wh-sb-drivers-notice', 180);
  // Goods-in office: the clerk's desk under the hatch, files, the window desk.
  put('metal-desk', -49.0, 2.5, 'wh-sb-office-desk-1', 90);
  put('office-computer', -49.1, 2.5, 'wh-sb-office-pc', 90, 0.76);
  put('metal-desk', -47.0, 5.2, 'wh-sb-office-desk-2', 180);
  put('filing-cabinet', -44.5, -0.5, 'wh-sb-office-files', -90);
  put('office-chair', -48.2, 2.5, 'wh-sb-office-chair', -90);
  // Lobby: the reception counter, PPE pegs, the notice boards; a water cooler.
  put('reception-desk', -48.0, -7.4, 'wh-sb-reception');
  put('coat-rack', -48.2, -9.9, 'wh-sb-ppe');
  put('notice-board', -50.5, -9.85, 'wh-sb-lobby-notice', 0);
  put('water-cooler', -54.4, -9.6, 'wh-sb-lobby-water');
  // Corridor: the cleaner's cart and a wet-floor sign.
  put('janitor-cart', -45.6, -19.0, 'wh-sb-janitor', 90);
  put('wet-floor-sign', -45.0, -16.0, 'wh-sb-wet-floor');
  // First aid: two beds with a screen between them, the crash cart by them, a nurse's desk,
  // the basin and the wall cabinet, two chairs to wait on.
  put('exam-bed', -50.3, -15.9, 'wh-sb-aid-bed');
  put('frosted-screen', -49.4, -15.6, 'wh-sb-aid-screen', 90);
  put('exam-bed', -48.5, -15.9, 'wh-sb-aid-bed-2');
  put('crash-cart', -47.3, -16.4, 'wh-sb-crash-cart');
  put('metal-desk', -50.5, -12.4, 'wh-sb-aid-desk', 90);
  put('office-computer', -50.6, -12.4, 'wh-sb-aid-pc', 90, 0.76);
  put('medicine-cabinet', -49.6, -10.1, 'wh-sb-aid-cabinet', 180);
  put('wash-basin', -48.6, -10.12, 'wh-sb-aid-basin', 180);
  put('folding-chair', -47.8, -10.5, 'wh-sb-aid-chair-1', 180);
  put('folding-chair', -47.2, -10.5, 'wh-sb-aid-chair-2', 180);
  const WF = X0 + 0.1; // the west wall's face
  // The induction room: new drivers and agency staff are shown the site rules. Two rows of
  // chairs at the board on the west wall, the helmets and vests they're handed, a way down
  // the east side to the drying room.
  n.push(ided('wh-sb-ind-board', drawn(WF, -14.7, WF + 0.04, -12.3, 0.95, 2.35, '#dfe2de')));
  n.push(ided('wh-sb-ind-board-band', drawn(WF + 0.04, -14.7, WF + 0.06, -12.3, 2.05, 2.35, NAVY)));
  n.push(
    ...paint('SITE SAFETY', {
      at: [WF + 0.04, 2.12, -13.5],
      out: [1, 0],
      cell: 0.03,
      color: '#dfe2de',
    }).map((b, k) => ided(`wh-sb-ind-word-${k + 1}`, b)),
  );
  // the rules under it, as lines of text
  for (const [k, w] of [1.5, 1.9, 1.2, 1.7].entries())
    n.push(
      ided(
        `wh-sb-ind-line-${k + 1}`,
        drawn(WF + 0.04, -12.5 - w, WF + 0.05, -12.5, 1.8 - k * 0.22, 1.87 - k * 0.22, '#6b747b'),
      ),
    );
  put('lectern', -54.8, -15.6, 'wh-sb-ind-lectern', 90);
  for (const [r, x] of [-53.6, -52.6].entries())
    for (const [k, z] of [-14.7, -13.9, -13.1, -12.3].entries())
      put('folding-chair', x, z, `wh-sb-ind-chair-${r + 1}-${k + 1}`, -90);
  put('ppe-shelf', -54.4, -10.1, 'wh-sb-ind-ppe', 180);
  put('notice-board', -51.2, -15.4, 'wh-sb-ind-notice', -90);
  // The drying room: the cold store's freezer suits hung along its walls, a bench to change on.
  for (const [k, z] of [-18.6, -20.8, -23.0].entries())
    put('freezer-suit-rail', WF, z, `wh-sb-dry-rail-${k + 1}`, 90);
  put('freezer-suit-rail', -53.4, -24.4, 'wh-sb-dry-rail-4');
  put('locker-bench', -52.35, -22.4, 'wh-sb-dry-bench', 90);
  // The changing room: the lockers along its south wall, two benches under pegs down its
  // middle, the coats and the helmets by the doors.
  put('locker-bank', -49.5, -17.36, 'wh-sb-lockers-1', 180);
  put('locker-bank', -47.7, -17.36, 'wh-sb-lockers-2', 180);
  put('changing-bench', -49.3, -20.3, 'wh-sb-change-bench-1', 90);
  put('changing-bench', -49.3, -22.3, 'wh-sb-change-bench-2', 90);
  put('coat-rack', -48.6, -24.4, 'wh-sb-change-pegs');
  put('ppe-shelf', -51.9, -22.2, 'wh-sb-change-ppe', 90);
  put('notice-board', -46.7, -23.2, 'wh-sb-change-notice', -90);
  // The restrooms: the men's off the changing room, the women's off the corridor, each with two
  // walled stalls along its back wall and its own basins.
  for (const [k, x] of [-54.9, -53.9].entries()) {
    put('toilet-stall', x, -28.3, `wh-sb-men-stall-${k + 1}`);
    put('toilet', x, -28.75, `wh-sb-men-toilet-${k + 1}`);
  }
  put('bathroom-sink-counter', -50.88, -26.8, 'wh-sb-men-sinks', -90);
  for (const [k, x] of [-49.88, -48.88].entries()) {
    put('toilet-stall', x, -28.3, `wh-sb-women-stall-${k + 1}`);
    put('toilet', x, -28.75, `wh-sb-women-toilet-${k + 1}`);
  }
  for (const [k, x] of [-49.6, -48.5].entries())
    put('wash-basin', x, -24.62, `wh-sb-women-basin-${k + 1}`, 180);
  // Upstairs: the break area at the stair.
  put('vending-machine', -52.0, -9.5, 'wh-sb-break-vending', 0, G);
  put('table-and-chairs', -50.0, -4.5, 'wh-sb-break-table', 90, G);
  put('couch', -47.4, -8.5, 'wh-sb-break-couch', -90, G);
  // Security: the CCTV wall and its desk.
  put('cctv-wall', -53.7, -0.85, 'wh-sb-cctv', 0, G);
  put('monitor-desk', -53.9, 0.0, 'wh-sb-security-desk', 180, G);
  put('office-chair', -53.9, 1.2, 'wh-sb-security-chair', 180, G);
  put('metal-cabinet', -55.0, 4.0, 'wh-sb-security-cabinet', 90, G);
  // The shift office, glazed over goods-in: the window desk, the route board.
  put('desk-with-lamp', -46.2, 5.2, 'wh-sb-shift-desk', 180, G);
  put('office-chair', -46.2, 4.2, 'wh-sb-shift-chair', 0, G);
  // Transport: desks in pairs, the planning board.
  put('metal-desk', -53.5, -13.0, 'wh-sb-transport-desk-1', 0, G);
  put('metal-desk', -53.5, -16.0, 'wh-sb-transport-desk-2', 0, G);
  put('metal-desk', -49.5, -13.0, 'wh-sb-transport-desk-3', 0, G);
  put('metal-desk', -49.5, -16.0, 'wh-sb-transport-desk-4', 0, G);
  put('office-computer', -53.5, -13.0, 'wh-sb-transport-pc-1', 0, G + 0.76);
  put('office-computer', -49.5, -16.0, 'wh-sb-transport-pc-2', 0, G + 0.76);
  for (const [k, [x, z]] of [
    [-53.5, -12.1],
    [-53.5, -15.1],
    [-49.5, -12.1],
    [-49.5, -15.1],
  ].entries())
    put('office-chair', x, z, `wh-sb-transport-chair-${k + 1}`, 180, G);
  put('notice-board', -51.5, -19.85, 'wh-sb-transport-board', 0, G);
  // The manager's office.
  put('executive-desk', -52.8, -22.8, 'wh-sb-manager-desk', 90, G);
  put('office-chair', -54.0, -22.8, 'wh-sb-manager-chair', 90, G);
  put('bookcase-tall', -55.2, -22.5, 'wh-sb-manager-shelves', 90, G);
  // Records: the server racks and files (a key room, one way in).
  put('server-rack', -55.0, -26.0, 'wh-sb-records-server-1', 90, G);
  put('server-rack', -55.0, -27.0, 'wh-sb-records-server-2', 90, G);
  return n;
}

// ------------------------------------------------------------------ the pick tower
// Three levels on columns: the floor (pallet picking), the first deck at 3.2 and the top
// deck at 6.4. Stairs at each end of each level: S1 (floor to first) and S4 (first to top)
// at the west end, S3 (floor to first) and S2 (first to top) at the east end.
const T = { x0: -40, x1: -14, z0: -10, z1: 6, l1: 3.2, l2: 6.4 };
const PAIRS = [-35.9, -32.6, -29.3, -26.0, -22.7, -19.4]; // carton-flow pairs' middles
function pickTower({ n, put, rail, stairRail }) {
  const { x0, x1, z0, z1, l1, l2 } = T;
  // The stairs' footprints: west (x -39.6..-38.2) and east (x -15.8..-14.4).
  const SW = [-39.6, -38.2];
  const SE = [-15.8, -14.4];
  const stairs = (id, [sx0, sx1], zFoot, zTop, y) => {
    const zc = (zFoot + zTop) / 2;
    n.push({
      type: 'stairs',
      id,
      color: GRATE,
      pos: [(sx0 + sx1) / 2, y, zc],
      yaw: zTop < zFoot ? 180 : 0,
      size: [sx1 - sx0, l1, Math.abs(zTop - zFoot)],
      thickness: 0.25,
    });
    stairRail(`${id}-rail-w`, sx0 + 0.06, zFoot, zTop, y, l1);
    stairRail(`${id}-rail-e`, sx1 - 0.06, zFoot, zTop, y, l1);
  };
  // The floor's two start at the tower's faces; the first deck's two start 1.8 m in from
  // its edges, so there's room to step onto them, and arrive in the top deck's middle aisle.
  stairs('wh-pt-s1', SW, 5.6, 0.4, 0);
  stairs('wh-pt-s3', SE, -9.6, -4.4, 0);
  stairs('wh-pt-s2', SE, 4.2, -1.0, l1);
  stairs('wh-pt-s4', SW, -8.2, -3.0, l1);
  // Decks, each with its two stairs' holes.
  const holeS1 = [SW[0] - 0.1, 0.4, SW[1] + 0.1, 5.6];
  const holeS3 = [SE[0] - 0.1, z0, SE[1] + 0.1, -4.4];
  const holeS2 = [SE[0] - 0.1, -1.0, SE[1] + 0.1, 4.2];
  const holeS4 = [SW[0] - 0.1, -8.2, SW[1] + 0.1, -3.0];
  n.push(
    ...union([[x0, z0, x1, z1]], [holeS1, holeS3], l1 - 0.2, l1, GRATE).map((b, k) =>
      ided(`wh-pt-deck1-${k + 1}`, b),
    ),
  );
  n.push(
    ...union([[x0, z0, x1, z1]], [holeS2, holeS4], l2 - 0.2, l2, GRATE).map((b, k) =>
      ided(`wh-pt-deck2-${k + 1}`, b),
    ),
  );
  // Columns: the corners and every 6.5 m along the long sides; each in two lengths, under
  // each deck.
  const cols = [];
  for (const x of [-39.85, -33.4, -27, -20.6, -14.15])
    for (const z of [-9.85, 5.85]) cols.push([x, z]);
  cols.forEach(([x, z], k) => {
    n.push(
      ided(
        `wh-pt-col-${k + 1}-a`,
        box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0, l1 - 0.2, RAIL_DARK),
      ),
    );
    n.push(
      ided(
        `wh-pt-col-${k + 1}-b`,
        box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, l1, l2 - 0.2, RAIL_DARK),
      ),
    );
  });
  // Rails. The first deck: open at the bridge (west, z -2.7..-1.3), at its drop gap (south,
  // x -27.5..-25.5, a drop of 3.2) and where its stairs come up; the top deck railed all round.
  const e = 0.05;
  rail('wh-pt-r1-n', [x0, z0 + e], [SE[0] - 0.1, z0 + e], l1);
  rail('wh-pt-r1-s1', [SW[1] + 0.1, z1 - e], [-27.5, z1 - e], l1);
  rail('wh-pt-r1-s2', [-25.5, z1 - e], [x1, z1 - e], l1);
  rail('wh-pt-r1-w1', [x0 + e, z0 + 0.1], [x0 + e, -2.7], l1);
  rail('wh-pt-r1-w2', [x0 + e, -1.3], [x0 + e, z1 - 0.1], l1);
  rail('wh-pt-r1-e', [x1 - e, -4.3], [x1 - e, z1 - 0.1], l1);
  rail('wh-pt-r1-hole-s1', [SW[1] + 0.15, 0.45], [SW[1] + 0.15, 5.65], l1);
  rail('wh-pt-r1-hole-s1-s', [SW[0] - 0.05, 5.65], [SW[1] + 0.1, 5.65], l1);
  rail('wh-pt-r1-hole-s3', [SE[0] - 0.15, z0 + 0.1], [SE[0] - 0.15, -4.45], l1);
  rail('wh-pt-r2-n', [x0 + 0.1, z0 + e], [x1 - 0.1, z0 + e], l2);
  rail('wh-pt-r2-s', [x0 + 0.1, z1 - e], [x1 - 0.1, z1 - e], l2);
  rail('wh-pt-r2-w', [x0 + e, z0 + 0.15], [x0 + e, z1 - 0.15], l2);
  rail('wh-pt-r2-e', [x1 - e, z0 + 0.15], [x1 - e, z1 - 0.15], l2);
  rail('wh-pt-r2-hole-s4', [SW[1] + 0.15, -8.25], [SW[1] + 0.15, -3.05], l2);
  rail('wh-pt-r2-hole-s4-n', [SW[0] - 0.05, -8.25], [SW[1] + 0.1, -8.25], l2);
  rail('wh-pt-r2-hole-s2', [SE[0] - 0.15, -0.95], [SE[0] - 0.15, 4.25], l2);
  rail('wh-pt-r2-hole-s2-s', [SE[0] - 0.1, 4.25], [SE[1] + 0.05, 4.25], l2);

  // The bridge from the staff block's upper floor to the first deck's middle aisle, over the
  // walkway.
  n.push(ided('wh-pt-bridge', box(-43.9, -2.7, x0, -1.3, l1 - 0.2, l1, GRATE)));
  rail('wh-pt-bridge-n', [-43.85, -2.65], [x0 - 0.05, -2.65], l1);
  rail('wh-pt-bridge-s', [-43.85, -1.35], [x0 - 0.05, -1.35], l1);

  // The first deck: carton-flow pairs either side of the tote conveyor down its middle (it
  // stops short of both ends, so the stairs at each end join both sides).
  // `short`: only the run's inner rack, by the middle aisle (the top deck's, so no rack top
  // is within a climb of its rails).
  const flow = (y, id, px, half, short = false) => {
    const zs = half === 'n' ? (short ? [-4.8] : [-7.2, -4.8]) : short ? [1.2] : [1.2, 3.6];
    zs.forEach((z, j) => {
      put('carton-flow-rack', px - 0.45, z, `${id}-${half}-${j + 1}-w`, -90, y);
      put('carton-flow-rack', px + 0.45, z, `${id}-${half}-${j + 1}-e`, 90, y);
    });
  };
  PAIRS.forEach((px, k) => {
    flow(l1, `wh-pt-cf1-${k + 1}`, px, 'n');
    flow(l1, `wh-pt-cf1-${k + 1}`, px, 's');
  });
  for (let k = 0; k < 6; k++)
    put(
      k % 2 ? 'conveyor-belt-totes' : 'conveyor-belt',
      -34.5 + k * 3,
      -2,
      `wh-pt-belt1-${k + 1}`,
      0,
      l1,
    );
  // The top deck: lighter, every other pair gone (roll cages and totes where they stood).
  PAIRS.forEach((px, k) => {
    if (k % 2 === 0) flow(l2, `wh-pt-cf2-${k + 1}`, px, 'n', true);
    else flow(l2, `wh-pt-cf2-${k + 1}`, px, 's', true);
  });
  // No belt up here: anything waist-high in its aisle would be a step onto the racks' tops,
  // 8.7 m up. Pallet jacks left in the aisle instead.
  put('pallet-jack', -31.0, -1.8, 'wh-pt-jack2-1', 90, l2);
  put('pallet-jack', -21.5, -1.8, 'wh-pt-jack2-2', -90, l2);
  put('roll-cage', -32.6, -6.2, 'wh-pt-cage2-1', 0, l2);
  put('roll-cage', -29.3, 2.2, 'wh-pt-cage2-2', 90, l2);
  put('roll-cage', -19.4, -5.4, 'wh-pt-cage2-3', 0, l2);
  // The tower's prize: now and then a microreactor on its skid in the top deck's aisle,
  // between the jacks, where taking it means being seen from the floor and both stairs.
  n.push({
    type: 'lootSpawn',
    id: 'wh-pt-reactor',
    pos: [-26.0, l2, -2.0],
    lootTable: 'reactor-freight',
    chance: 0.03,
  });
  // The first deck's belt ends over the spiral east of the tower: a hung belt over its
  // rail, above head height.
  put('conveyor-hung', -14.4, -2, 'wh-pt-hung-1', 0, l1 + 2.1);

  // The floor under the decks: pallet picking, under each pair above. In each half a pick
  // rack (above the eye) and a marked bay with a waist-high pallet, the rack at the north end
  // of one pair and the south end of the next. Two pairs have a second rack out into the
  // middle aisle, from its north side then its south, so no line runs its length.
  const WAIST = ['wood-pallet-boxes', 'stock-cartons', 'sack-pallet', 'stock-wrapped'];
  PAIRS.forEach((px, k) => {
    const [hiN, loN, hiS, loS] = k % 2 ? [-4.6, -7.4, 1.0, 3.8] : [-7.4, -4.6, 3.8, 1.0];
    put('pick-rack', px, hiN, `wh-pt-floor-${k + 1}-n-hi`, 90);
    put('pick-rack', px, hiS, `wh-pt-floor-${k + 1}-s-hi`, 90);
    for (const [half, z, kind] of [
      ['n', loN, WAIST[k % 4]],
      ['s', loS, WAIST[(k + 2) % 4]],
    ]) {
      put(kind, px, z, `wh-pt-floor-${k + 1}-${half}-lo`, 90);
      n.push(...floorBay(`wh-pt-bay-${k + 1}-${half}`, px - 0.75, z - 0.85, px + 0.75, z + 0.85));
    }
  });
  put('pick-rack', PAIRS[1], -2.15, 'wh-pt-floor-aisle-1', 90);
  put('pick-rack', PAIRS[4], -0.65, 'wh-pt-floor-aisle-2', 90);
  // the pickers' cages, parked in a row where the west stair comes down
  put('roll-cage', -37.6, -7.6, 'wh-pt-floor-cage-1');
  put('roll-cage', -37.6, -6.7, 'wh-pt-floor-cage-2');

  // Totes leave by the spiral east of the tower, down to an overhead line south to the
  // low spiral that feeds the sorter.
  put('spiral-conveyor', -12, -2, 'wh-spiral-1');
  for (let k = 0; k < 5; k++)
    put('conveyor-overhead', -12, 0.7 + k * 3, `wh-overhead-${k + 1}`, 90);
  put('spiral-conveyor-low', -11, 15.4, 'wh-spiral-2');
}

// ------------------------------------------------------------------ reserve
// Rows of tall storage north to south, a bay to a letter from the north: a back aisle along
// the north wall (stacks against it in turn break its line) and the putaway lane in front.
// Each row holds its own kind of stock, on its own kind of rack (the user's call: racks
// mustn't repeat). Walk-through bays (T) are staggered, so no line runs across the rows.
const BAY = {
  R: 'high-bay-rack',
  P: 'high-bay-rack-picked',
  S: 'high-bay-rack-sacks',
  B: 'high-bay-rack-bulk',
  D: 'high-bay-rack-drums',
  I: 'high-bay-rack-ibc',
  C: 'high-bay-rack-crates',
  T: 'high-bay-rack-tunnel',
  H: 'bin-shelving',
};
const RESERVE = [
  { x: -36, w: 'RPTRR', e: 'PRTRP' }, // mixed cartons
  { x: -30, w: 'SBSSB', e: 'BSBSS' }, // feed and bulk bags
  { x: -24, kind: 'cantilever' }, // timber and pipe
  { x: -18, w: 'DIDTI', e: 'IDITD' }, // chemicals
  { x: -12, w: 'RRPRC', e: 'PRRCR' }, // mixed
  { x: -6, w: 'CTCCR', e: 'CTCPC' }, // machinery crates
  { x: 0, w: 'HHHHH', e: 'HHHHH' }, // spares, low bin shelving
  { x: 6, kind: 'reels' }, // paper, stacked on the floor
  { x: 12, w: 'RCTRP', e: 'PRTCR' }, // mixed
  { x: 18.86, w: 'RPBRS' }, // a single row against the cold store's wall
];
function reserve({ n, put, hz }) {
  const zs = [-25.55, -22.65, -19.75, -16.85, -13.95];
  RESERVE.forEach(({ x, w, e, kind }, r) => {
    const id = `wh-hb-${r + 1}`;
    if (kind === 'cantilever')
      for (const [k, z] of [-24.6, -19.75, -14.9].entries())
        put('cantilever-rack', x, z, `${id}-${k + 1}`, k === 1 ? -90 : 90);
    else if (kind === 'reels')
      // stacks of reels two high, set from side to side with gaps to cross through
      for (const [k, [dx, z]] of [
        [-0.3, -25.5],
        [0.4, -21.3],
        [-0.4, -17.6],
        [0.2, -13.9],
      ].entries())
        put('paper-reel-stack', x + dx, z, `${id}-${k + 1}`);
    else
      zs.forEach((z, b) => {
        const off = w[b] === 'H' ? 0.36 : 0.56;
        put(BAY[w[b]], x - off, z, `${id}-${b + 1}-w`, -90);
        if (e) put(BAY[e[b]], x + off, z, `${id}-${b + 1}-e`, 90);
      });
    // the row's number on a plate at its putaway end
    n.push(
      ided(`${id}-plate`, drawn(x - 0.3, -12.42, x + 0.3, -12.38, 2.3, 2.75, NAVY)),
      ...paint(String(r + 1).padStart(2, '0'), {
        at: [x, 2.38, -12.38],
        out: [0, 1],
        cell: 0.055,
        color: '#dfe2de',
        off: 0,
      }).map((b, k) => ided(`${id}-plate-${k + 1}`, b)),
    );
  });
  // the order picker stuck with its cab up, in the aisle between the -6 and 0 rows
  put('order-picker', -3, -20.5, 'wh-order-picker', 0);
  // the back aisle: stacks against the wall in turn
  for (const [k, x] of [
    [1, -27],
    [2, -9],
    [3, 9],
  ])
    put('pallet-stack-double', x, -hz + 1.0, `wh-back-stack-${k}`);
  // the putaway lane: pallets waiting to go up, and a forklift
  put('pallet-stack-double', -33, -11.3, 'wh-putaway-1', 90);
  put('stock-wrapped', -21, -11.4, 'wh-putaway-2', 90);
  put('pallet-stack-double', -9, -11.2, 'wh-putaway-3', 90);
  put('forklift', 3.5, -11.0, 'wh-putaway-forklift', 90);
  put('pallet-stack-double', 15, -11.3, 'wh-putaway-4', 90);
  // the walkway's north end, by the fire door
  put('pallet-stack-double', -42, -21, 'wh-walkway-stack');
}

// ------------------------------------------------------------------ goods-in
function goodsIn({ n, put, bars, hx, hz, steel }) {
  const X0 = -hx + 0.3;
  const Z1 = hz - 0.3;
  // The forklift charging bay in the south-west corner: a block wall to 1.25 with its
  // opening east, the battery racks, two trucks on charge.
  const BW = '#8f8c86';
  n.push(ided('wh-gi-charge-wall-n', box(X0, 20.9, -47.5, 21.1, 0, 1.25, BW)));
  n.push(ided('wh-gi-charge-wall-e', box(-47.6, 21.1, -47.4, 25.5, 0, 1.25, BW)));
  put('battery-rack', X0 + 0.5, 23.2, 'wh-gi-battery-1', 90);
  put('battery-rack', X0 + 0.5, 26.6, 'wh-gi-battery-2', 90);
  put('forklift', -51.3, 23.4, 'wh-gi-forklift-1', -90);
  put('forklift', -51.3, 27.2, 'wh-gi-forklift-2', -90);
  // The damaged-goods cage against the south wall, its gate on the north side.
  const [cx0, cx1, cz0] = [-44, -37.6, Z1 - 3.2];
  put('steel-bar-fence', cx0 + 1.6, cz0, 'wh-gi-cage-n');
  put('steel-bar-fence', cx0, cz0 + 1.6, 'wh-gi-cage-w', 90);
  put('steel-bar-fence', cx1, cz0 + 1.6, 'wh-gi-cage-e', 90);
  n.push({
    type: 'door',
    id: 'wh-gi-cage-gate',
    pos: [-40.1, 0, cz0],
    yaw: 0,
    size: [1.4, 2.4],
    color: steel,
    name: 'Damaged goods cage',
  });
  bars('wh-gi-cage-fill', [-39.4, cz0], [cx1 + 0.1, cz0]);
  put('wood-pallet-boxes', -42.6, 27.9, 'wh-gi-cage-pallet-1');
  put('stock-cartons', -38.8, 27.9, 'wh-gi-cage-pallet-2');
  // A box van backed in at the west door, unloading: walk-in cover in the van lane, its
  // load coming off behind it.
  put('box-van', -50.0, 14.0, 'wh-gi-van', -90);
  put('pallet-jack', -45.0, 14.4, 'wh-gi-van-jack', -90);
  put('stock-cartons', -44.4, 12.3, 'wh-gi-van-load-1');
  put('crate-pallet', -46.8, 17.6, 'wh-gi-van-load-2');
  // The van lane in from the west door stays clear past the van. Its edge: the QC bench and the scale.
  put('fab-table', -50.2, 7.4, 'wh-gi-qc-bench');
  put('platform-scale', -42.2, 8.4, 'wh-gi-scale');
  // Receiving lanes, painted, with the day's pallets in them: each lane's pallets set from
  // its north and south ends in turn, so no line runs across the floor.
  for (const x of [-38.5, -33.5, -28.5, -23.5, -18.5])
    n.push(
      ided(
        `wh-gi-lane-${Math.round(-x * 2)}`,
        drawn(x - 0.05, 9, x + 0.05, 24.5, 0.04, 0.05, YELLOW),
      ),
    );
  // A truckload to a lane, its pallets in a run: from the north end, the south, the middle and
  // the north again, the tall ones in each run ending the line across.
  const lanes = [
    ['pallet-stack-double', -36, 10.4],
    ['stock-wrapped', -36, 11.6],
    ['sack-pallet', -36, 12.8],
    ['wood-pallet-boxes', -31, 23.2],
    ['pallet-stack-double', -31, 22.0],
    ['stock-cartons', -31, 20.8],
    ['rope-coil-pallet', -26, 14.0],
    ['pallet-stack-double', -26, 15.2],
    ['stock-wrapped', -26, 16.4],
    ['pallet-stack-double', -21, 10.6],
    ['cardboard-bale', -21, 11.8],
    ['pallet-stack-double', -21, 13.0],
    ['pallet-stack-double', -31, 19.6],
    ['pallet-stack-double', -31, 18.4],
    ['crate-pallet', -26, 17.6],
    ['pallet-stack-double', -21, 21.4],
    ['stock-wrapped', -21, 22.6],
  ];
  lanes.forEach(([p, x, z], k) => put(p, x, z, `wh-gi-pallet-${k + 1}`));
  put('forklift', -40.5, 17.0, 'wh-gi-forklift-3', 180);
  put('pallet-jack', -36, 14.6, 'wh-gi-jack', 180);
  // against the tower's face, waiting to go in under the deck
  put('pallet-stack-double', -34.5, 7.2, 'wh-gi-stack-1');
  put('pallet-stack-double', -41.6, 12.2, 'wh-gi-stack-2', 90);
  // Quarantine by the damaged-goods cage: stock held, stacked, until it's checked.
  put('pallet-stack-double', -39.5, 19.6, 'wh-gi-quarantine-1', 90);
  put('pallet-stack-double', -39.5, 22.6, 'wh-gi-quarantine-2', 90);
  put('stock-wrapped', -38.3, 22.6, 'wh-gi-quarantine-3', 90);
  // the charging bay's distilled water for the batteries
  put('ibc-tote', -48.6, 22.0, 'wh-gi-battery-water');
  // Dispatch's west edge: cages staged by the floor office.
  put('pallet-stack-double', -12.5, 20.5, 'wh-ds-stack-w');
  put('roll-cage', -10.6, 22.4, 'wh-ds-cage-w-1');
  put('roll-cage', -10.6, 23.3, 'wh-ds-cage-w-2');
  // The wrapper by the shut bay, a pallet on its table.
  put('pallet-wrapper', -17.0, 25.2, 'wh-gi-wrapper', 90);
  put('stock-wrapped', -17.0, 25.2, 'wh-gi-wrapper-load', 0, 0.1);
  put('pallet-stack-double', -13.0, 27.6, 'wh-gi-bay-stack');
  // the lane along the tower's south face: a stack waiting to go in under the deck
  put('pallet-stack-double', -22.0, 7.4, 'wh-gi-tower-stack');
  // The goods-in podium.
  put('metal-desk', -30, 7.6, 'wh-gi-podium', 180);
  put('office-computer', -30, 7.6, 'wh-gi-podium-pc', 180, 0.76);
}

/**
 * A supervisor's cabin on a warehouse's floor: panels on a plinth with a post at each corner
 * and joint, a name band and a flat roof with its air unit; glazed on its south side and
 * beside its door on the east. `r` its rooms' walls.
 */
function inplantOffice({ id, r: [x0, z0, x1, z1], steel, door, h = 2.8 }) {
  const PANEL = '#b9bdba';
  const DARK = '#565d63';
  const GLASS = '#3a5566';
  const n = [];
  const cx = (x0 + x1) / 2;
  const doorAt = z1 - 0.85;
  n.push(
    ...roomWalls({
      rooms: [{ r: [x0, z0, x1, z1], yb: 0, yt: h }],
      openings: [
        { axis: 'z', c: x1, at: doorAt, w: 1, y: 0, h: 2.1, door: { color: steel, name: door } },
        { axis: 'z', c: x1, at: z0 + 1.35, w: 1.6, y: 1, h: 1.1, glass: GLASS },
        { axis: 'x', c: z1, at: cx, w: 2.6, y: 1, h: 1.1, glass: GLASS },
      ],
      inside: '#c9c8c0',
      outside: PANEL,
    }),
  );
  const add = (k, b) => n.push(ided(`${id}-${k}`, b));
  const F = 0.1; // the walls' faces
  // A strip on each face, w.r.t. the walls: plinth, sill line, name band.
  const strip = (k, y0, y1, t, color) => {
    const gap = y0 < 2.1; // broken at the door
    add(`${k}-n`, drawn(x0 - F - t, z0 - F - t, x1 + F + t, z0 - F, y0, y1, color));
    add(`${k}-s`, drawn(x0 - F - t, z1 + F, x1 + F + t, z1 + F + t, y0, y1, color));
    add(`${k}-w`, drawn(x0 - F - t, z0 - F, x0 - F, z1 + F, y0, y1, color));
    if (!gap) add(`${k}-e`, drawn(x1 + F, z0 - F, x1 + F + t, z1 + F, y0, y1, color));
    else {
      add(`${k}-e1`, drawn(x1 + F, z0 - F, x1 + F + t, doorAt - 0.58, y0, y1, color));
      add(`${k}-e2`, drawn(x1 + F, doorAt + 0.58, x1 + F + t, z1 + F, y0, y1, color));
    }
  };
  strip('plinth', 0, 0.2, 0.04, DARK);
  strip('sill', 0.88, 0.96, 0.05, DARK);
  strip('band', 2.3, 2.8, 0.05, NAVY);
  // Posts: the corners, and the joints of the two solid sides.
  const post = (k, x, z, w = 0.07) =>
    add(`post-${k}`, drawn(x - w, z - w, x + w, z + w, 0.2, 2.3, DARK));
  for (const [k, [x, z]] of [
    [x0 - F, z0 - F],
    [x1 + F, z0 - F],
    [x0 - F, z1 + F],
    [x1 + F, z1 + F],
  ].entries())
    post(k + 1, x, z);
  for (const [k, t] of [1 / 3, 2 / 3].entries()) {
    post(`n${k}`, x0 + (x1 - x0) * t, z0 - F, 0.03);
    post(`w${k}`, x0 - F, z0 + (z1 - z0) * t, 0.03);
  }
  // The south window's two mullions.
  for (const [k, u] of [-0.43, 0.43].entries())
    add(
      `mullion-${k + 1}`,
      drawn(cx + u - 0.03, z1 + F, cx + u + 0.03, z1 + F + 0.04, 1, 2.1, DARK),
    );
  // The name on the band, on the dispatch side and over the sorter.
  for (const [k, at, out] of [
    ['e', [x1 + F, 2.44, (z0 + z1) / 2], [1, 0]],
    ['s', [cx, 2.44, z1 + F], [0, 1]],
  ])
    n.push(
      ...paint('DISPATCH', { at, out, cell: 0.05, color: '#dfe2de', off: 0.05 }).map((b, j) =>
        ided(`${id}-name-${k}-${j + 1}`, b),
      ),
    );
  // The roof, its edge over the band, and the air unit with its duct up the back.
  add('roof', box(x0 - 0.25, z0 - 0.25, x1 + 0.25, z1 + 0.25, h, h + 0.15, DARK));
  add('air', box(x0 + 0.5, z0 + 0.5, x0 + 1.7, z0 + 1.4, h + 0.15, h + 0.8, '#a9aeab'));
  add('air-grille', drawn(x0 + 0.6, z0 + 1.4, x0 + 1.6, z0 + 1.42, h + 0.25, h + 0.7, DARK));
  // A lamp over the door.
  add(
    'lamp',
    drawn(x1 + F + 0.05, doorAt - 0.25, x1 + F + 0.2, doorAt + 0.25, 2.18, 2.28, '#e4dfc8'),
  );
  return n;
}

// ------------------------------------------------------------------ marshalling and dispatch
function dispatch({ n, put, rail, stairRail, bars, steel, CX }) {
  // The high-value cage against the putaway lane: bars on three sides, the cold store's
  // wall the fourth, its gate on the east end.
  const [vx0, vz0, vz1] = [7.6, -9.3, -6.1];
  for (const [k, x] of [
    [1, 9.2],
    [2, 12.4],
    [3, 15.6],
  ]) {
    put('steel-bar-fence', x, vz0, `wh-hv-n-${k}`);
    put('steel-bar-fence', x, vz1, `wh-hv-s-${k}`);
  }
  put('steel-bar-fence', vx0, (vz0 + vz1) / 2, 'wh-hv-w', 90);
  n.push({
    type: 'door',
    id: 'wh-hv-gate',
    pos: [17.25, 0, -7.7],
    yaw: 90,
    size: [1.4, 2.4],
    color: steel,
    name: 'High-value cage',
  });
  bars('wh-hv-fill-n', [17.25, vz0 + 0.1], [17.25, -8.4]);
  bars('wh-hv-fill-s', [17.25, -7.0], [17.25, vz1 - 0.1]);
  put('metal-shelving', 9.4, -8.9, 'wh-hv-shelf-1');
  put('metal-shelving', 10.8, -8.9, 'wh-hv-shelf-2');
  put('metal-shelving', 13.6, -8.9, 'wh-hv-shelf-3');
  put('flat-pack-stack', 15.6, -7.3, 'wh-hv-pallet');
  // Outbound lanes: pallets waiting for the trucks, each lane's set in turn from its ends.
  for (const x of [-5.5, -1.5, 2.5])
    n.push(
      ided(
        `wh-ms-lane-${Math.round(x * 2 + 30)}`,
        drawn(x - 0.05, -8.5, x + 0.05, 8.0, 0.04, 0.05, YELLOW),
      ),
    );
  const out = [
    ['pallet-stack-double', -7.5, -7.2],
    ['stock-wrapped', -7.5, -1.0],
    ['wood-pallet-boxes', -7.5, 5.8],
    ['stock-cartons', -3.5, -5.4],
    ['pallet-stack-double', -3.5, 1.6],
    ['sack-pallet', 0.5, -8.0],
    ['pallet-stack-double', 0.5, -2.2],
    ['pallet-stack-double', 0.5, 4.6],
  ];
  out.forEach(([p, x, z], k) => put(p, x, z, `wh-ms-pallet-${k + 1}`, k % 2 ? 90 : 0));
  put('forklift', 7.5, 1.2, 'wh-ms-forklift', 0);
  put('pallet-stack-double', 5.0, -3.2, 'wh-ms-stack-1');
  put('pallet-stack-double', 11.8, -1.2, 'wh-ms-stack-2', 90);
  put('pallet-stack-double', 8.8, 5.2, 'wh-ms-stack-3');
  put('frozen-pallet', -1.5, -7.6, 'wh-ms-frozen');
  put('pallet-stack-double', -12.0, 3.6, 'wh-ms-stack-4', 90);
  put('pallet-jack', 4.0, 2.6, 'wh-ms-jack', 30);
  // The baler against the cold store's wall, its bales stacked beside it.
  put('waste-compactor', 17.4, 5.0, 'wh-ms-baler', 180);
  put('cardboard-bale', 13.4, 8.4, 'wh-ms-bale-1');
  put('cardboard-bale', 14.6, 8.4, 'wh-ms-bale-2');
  put('cardboard-bale', 14.0, 8.4, 'wh-ms-bale-3', 0, 0.9);

  // The floor supervisor's cabin between goods-in and dispatch: glazed on the two sides it
  // watches (the sorter and dispatch), solid on the others, so it ends the lines across.
  n.push(
    ...inplantOffice({
      id: 'wh-floor-office',
      r: [-10.5, 6.5, -6.5, 10.5],
      steel,
      door: 'Floor office',
    }),
  );
  put('metal-desk', -9.2, 9.8, 'wh-floor-office-desk', 180);
  put('office-computer', -9.2, 9.8, 'wh-floor-office-pc', 180, 0.76);
  put('filing-cabinet', -10.0, 7.0, 'wh-floor-office-files', 90);
  put('notice-board', -8.3, 6.6, 'wh-floor-office-board');
  put('water-cooler', -7.0, 6.95, 'wh-floor-office-water');

  // The sorter: a loop of belts, two straights and two ends; the low spiral's feed joins its
  // west end. Chutes off its south side to the roll cages.
  const SZ = [12.5, 16.5];
  for (const [s, z] of SZ.entries())
    for (let k = 0; k < 7; k++)
      put(
        (k + s) % 3 === 1 ? 'conveyor-belt-totes' : 'conveyor-belt',
        -4.5 + k * 3,
        z,
        `wh-sort-${s ? 's' : 'n'}-${k + 1}`,
      );
  const EX = [-6.5, 15.5];
  put('conveyor-belt', EX[0], 14.5, 'wh-sort-end-w', 90);
  put('conveyor-belt', EX[1], 14.5, 'wh-sort-end-e', 90);
  // the turns, where the straights meet the ends
  put('conveyor-corner', EX[0], SZ[0], 'wh-sort-turn-nw', 0);
  put('conveyor-corner', EX[1], SZ[0], 'wh-sort-turn-ne', -90);
  put('conveyor-corner', EX[1], SZ[1], 'wh-sort-turn-se', 180);
  put('conveyor-corner', EX[0], SZ[1], 'wh-sort-turn-sw', 90);
  put('conveyor-belt-totes', -8.43, 15.4, 'wh-sort-feed');
  // the induct station inside the loop (reached by vaulting the belts)
  put('roll-cage', 9.5, 14.5, 'wh-sort-induct-cage', 90);
  // roller chutes off the south straight, down to the roll cages
  for (const x of [-3, 2, 8, 13]) put('gravity-chute', x, 17.83, `wh-sort-chute-${x + 10}`);
  // The crossover: a stair up over both straights to a deck at 1.65 and down the far side;
  // railed, a step up over dispatch.
  const [ox0, ox1, oy] = [3.9, 5.1, 1.65];
  n.push(ided('wh-cross-deck', box(ox0, 11.6, ox1, 17.4, oy - 0.2, oy, GRATE)));
  for (const [x, z] of [
    [ox0 + 0.06, 11.66],
    [ox1 - 0.06, 11.66],
    [ox0 + 0.06, 17.34],
    [ox1 - 0.06, 17.34],
  ])
    n.push(
      ided(
        `wh-cross-leg-${Math.round(x * 10)}-${Math.round(z)}`,
        box(x - 0.05, z - 0.05, x + 0.05, z + 0.05, 0, oy - 0.2, RAIL_DARK),
      ),
    );
  n.push({
    type: 'stairs',
    id: 'wh-cross-stairs-n',
    color: GRATE,
    pos: [4.5, 0, 10.25],
    size: [1.2, oy, 2.7],
    thickness: 0.2,
  });
  n.push({
    type: 'stairs',
    id: 'wh-cross-stairs-s',
    color: GRATE,
    pos: [4.5, 0, 18.75],
    yaw: 180,
    size: [1.2, oy, 2.7],
    thickness: 0.2,
  });
  for (const [k, x] of [
    ['w', ox0 + 0.06],
    ['e', ox1 - 0.06],
  ]) {
    stairRail(`wh-cross-rail-n-${k}`, x, 8.9, 11.6, 0, oy);
    stairRail(`wh-cross-rail-s-${k}`, x, 20.1, 17.4, 0, oy);
    rail(`wh-cross-rail-${k}`, [x, 11.65], [x, 17.35], oy);
  }

  // Dispatch: roll cages staged in lines beside each open bay's approach, the bays' lanes
  // clear; a forklift loading at the truck's bay; the loading checker's desk.
  const cages = [
    [-6.0, [19.6, 20.5, 21.4, 22.3]],
    [1.6, [20.2, 21.1, 22.0]],
    [6.4, [19.6, 20.5, 21.4]],
    [13.8, [19.8, 20.7, 21.6, 22.5]],
  ];
  for (const [x, zs] of cages)
    zs.forEach((z, k) => put('roll-cage', x, z, `wh-ds-cage-${Math.round(x * 10 + 100)}-${k + 1}`));
  put('forklift', 10.6, 24.6, 'wh-ds-forklift', 180);
  put('stock-wrapped', -5.8, 26.4, 'wh-ds-pallet-1');
  put('pallet-stack-double', 2.2, 27.0, 'wh-ds-pallet-2', 90);
  put('metal-desk', CX - 1.8, 26.0, 'wh-ds-desk', -90);
  put('office-computer', CX - 1.8, 26.0, 'wh-ds-desk-pc', -90, 0.76);
}

/**
 * The cold store: the warehouse's east third from x = CX, inset 0.3 m from the shell's walls
 * (the shell's openings there get a matching one in its own wall).
 */
function coldStore({ C, hx, hz, CX }) {
  const n = [];
  const H = 5;
  const [X1, Z0, Z1] = [hx - 0.3, -hz + 0.3, hz - 0.3];
  const door = (name) => ({ color: C.fence, name });
  n.push(
    ...roomWalls({
      rooms: [
        { r: [CX, Z0, 37, -6], yb: 0, yt: H }, // chill room
        { r: [37, Z0, X1, -6], yb: 0, yt: H }, // freezer 1
        { r: [CX, -6, X1, 2], yb: 0, yt: H }, // the cold corridor
        { r: [CX, 2, 37, 12], yb: 0, yt: H }, // freezer 2
        { r: [37, 2, 46, 12], yb: 0, yt: H }, // plant room
        { r: [46, 2, X1, 12], yb: 0, yt: H }, // packing
        { r: [CX, 12, X1, Z1], yb: 0, yt: H }, // dispatch
      ],
      openings: [
        { axis: 'z', c: CX, at: -2, w: 3, y: 0, h: 3.5 },
        { axis: 'z', c: X1, at: -2, w: 6, y: 0, h: 4.5 },
        { axis: 'x', c: Z0, at: 25, w: 1.2, y: 0, h: 2.2 },
        { axis: 'x', c: -6, at: 28, w: 2, y: 0, h: 3, door: door('Chill room') },
        { axis: 'x', c: -6, at: 46, w: 2, y: 0, h: 3, door: door('Freezer 1') },
        { axis: 'x', c: 2, at: 28, w: 2, y: 0, h: 3, door: door('Freezer 2') },
        { axis: 'x', c: 12, at: 30, w: 2, y: 0, h: 3 },
        { axis: 'x', c: 2, at: 41.5, w: 1.2, y: 0, h: 2.2, door: door('Plant room') },
        { axis: 'z', c: 46, at: 7, w: 1, y: 0, h: 2.1, door: door('Plant room back') },
        { axis: 'x', c: 2, at: 50, w: 1.6, y: 0, h: 2.4 },
        { axis: 'x', c: 12, at: 51, w: 2.4, y: 0, h: 3 },
        { axis: 'z', c: CX, at: 20.5, w: 4, y: 0, h: 4 },
        { axis: 'x', c: Z1, at: 22, w: 4, y: 0, h: 4.5 },
        { axis: 'x', c: Z1, at: 34, w: 4, y: 0, h: 4.5 },
      ],
      inside: '#dfe5e8',
      outside: '#c8d0d4',
    }),
  );
  n.push(ided('cs-roof', box(CX, Z0, X1, Z1, H, H + 0.3, '#c8d0d4')));
  // The way in from marshalling: the insulated door slid open along its rail against the
  // wall (solid), the opening framed and clear to see through and walk into.
  const [FRAME, SLAB] = ['#56636e', '#e6eaeb'];
  const f = CX - 0.1; // the wall's face
  n.push(ided('cs-door-slab', box(f - 0.22, -0.35, f - 0.06, 2.75, 0.06, 3.55, SLAB)));
  n.push(ided('cs-door-rail', drawn(f - 0.2, -3.8, f, 2.9, 3.62, 3.76, FRAME)));
  for (const [k, z] of [0.2, 2.2].entries())
    n.push(
      ided(
        `cs-door-hanger-${k + 1}`,
        drawn(f - 0.26, z - 0.08, f - 0.22, z + 0.08, 3.3, 3.74, FRAME),
      ),
    );
  n.push(ided('cs-door-kick', drawn(f - 0.24, -0.3, f - 0.22, 2.7, 0.06, 0.6, '#a9aeb0')));
  n.push(ided('cs-door-handle', drawn(f - 0.3, -0.12, f - 0.22, -0.06, 1.0, 1.5, FRAME)));
  n.push(
    ...paint('COLD STORE', {
      at: [f - 0.22, 2.3, 1.2],
      out: [-1, 0],
      cell: 0.05,
      color: NAVY,
      off: 0,
    }).map((b, k) => ided(`cs-door-word-${k + 1}`, b)),
  );
  n.push(ided('cs-door-jamb-n', drawn(f - 0.06, -3.7, f, -3.5, 0, 3.6, FRAME)));
  n.push(ided('cs-door-jamb-s', drawn(f - 0.06, -0.5, f, -0.36, 0, 3.6, FRAME)));
  n.push(ided('cs-door-head', drawn(f - 0.06, -3.5, f, -0.5, 3.5, 3.6, FRAME)));
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id, ...(yaw ? { yaw } : {}) }, y));
  const RACKS = ['warehouse-rack-stocked-6', 'warehouse-rack', 'warehouse-rack-stocked-3'];
  // A double rack row along x, back to back, from x0.
  const rackRow = (id, x0, count, z) => {
    for (let k = 0; k < count; k++) {
      const x = x0 + 1.45 + k * 2.9;
      put(RACKS[k % 3], x, z - 0.56, `${id}-${k + 1}-n`, 180);
      put(RACKS[(k + 1) % 3], x, z + 0.56, `${id}-${k + 1}-s`);
    }
  };
  // Pallets in clusters: each [prefab, x, z] (pallets 1.2 along x, 1.0 along z).
  const pallets = (id, list) => list.forEach(([p, x, z], k) => put(p, x, z, `${id}-${k + 1}`));
  // Air coolers hung high on a wall, blowing into the room (yaw 0 on a north wall's face,
  // 180 on a south wall's).
  const cooler = (id, x, z, yaw) => put('evaporator-unit', x, z, id, yaw, 3.7);

  // The chill room: produce. A double rack row across its middle; crates on pallets in
  // clusters either side, set so no line runs its length or depth; the north door's way in
  // and the corridor door's kept clear.
  rackRow('cs-chill-rack', 21, 5, -21.5);
  pallets('cs-chill-crates', [
    ['crate-pallet', 20.6, -27.6],
    ['crate-pallet', 29.0, -27.6],
    ['crate-pallet', 30.2, -27.6],
    ['crate-pallet', 33.5, -24.6],
    ['crate-pallet', 21.6, -16.5],
    ['crate-pallet', 22.8, -16.5],
    ['crate-pallet', 27.5, -18.0],
    ['crate-pallet', 27.5, -17.0],
    ['crate-pallet', 32.5, -14.0],
    ['crate-pallet', 33.7, -14.0],
    ['crate-pallet', 24.5, -11.5],
    ['crate-pallet', 24.5, -10.5],
    ['crate-pallet', 30.8, -9.4],
    ['crate-pallet', 35.6, -17.5],
  ]);
  put('pallet-jack', 26.2, -13.2, 'cs-chill-jack', 90);
  cooler('cs-chill-cooler-1', 23, -6.12, 180);
  cooler('cs-chill-cooler-2', 33, -6.12, 180);

  // Freezer 1: frozen stock, stored the other way to the chill room: two rows running north
  // to south, set from the north wall and the south in turn, and pallets block-stacked on
  // the floor between them.
  for (let k = 0; k < 4; k++) {
    for (const [id, x, z0] of [
      ['w', 41.6, -26.6],
      ['e', 51.2, -21.2],
    ]) {
      const z = z0 + k * 2.9;
      put(RACKS[(k + 1) % 3], x - 0.56, z, `cs-frz1-rack-${id}-${k + 1}-w`, -90);
      put(RACKS[k % 3], x + 0.56, z, `cs-frz1-rack-${id}-${k + 1}-e`, 90);
    }
  }
  // the blocks: three by two in the middle, a short one at the north-east and the south-west
  const block = (id, x0, z0, nx, nz) =>
    pallets(
      id,
      Array.from({ length: nx * nz }, (_, k) => [
        'frozen-pallet',
        x0 + (k % nx) * 1.25,
        z0 + Math.floor(k / nx) * 1.05,
      ]),
    );
  block('cs-frz1-block-a', 45.3, -20.6, 2, 4);
  block('cs-frz1-block-b', 52.6, -28.4, 2, 2);
  block('cs-frz1-block-c', 38.2, -9.2, 2, 2);
  put('pallet-jack', 47.4, -12.4, 'cs-frz1-jack', -90);
  cooler('cs-frz1-cooler-1', 41, -6.12, 180);
  cooler('cs-frz1-cooler-2', 51, -6.12, 180);

  // Freezer 2, the blast freezer: a rack row on its west wall's half, pallets and trolleys
  // in from both doors.
  for (let k = 0; k < 3; k++)
    put(RACKS[k % 3], 20.6 + 1.45 + k * 2.9, 11.2, `cs-frz2-rack-${k + 1}`, 180);
  pallets('cs-frz2-pallets', [
    ['frozen-pallet', 24.0, 6.0],
    ['frozen-pallet', 24.0, 7.0],
    ['frozen-pallet', 32.6, 5.0],
    ['frozen-pallet', 33.8, 5.0],
    ['frozen-pallet', 35.8, 9.4],
    ['frozen-pallet', 20.8, 3.8],
  ]);
  put('roll-cage', 30.6, 8.0, 'cs-frz2-cage-1');
  put('roll-cage', 31.6, 8.2, 'cs-frz2-cage-2', 10);
  cooler('cs-frz2-cooler-1', 23, 2.12, 0);
  cooler('cs-frz2-cooler-2', 33, 2.12, 0);

  // The plant room: two compressor packs face to face, the panel, the oil drums.
  put('refrigeration-compressor', 41.5, 10.6, 'cs-compressor-1', 180);
  put('refrigeration-compressor', 41.5, 6.3, 'cs-compressor-2');
  put('electrical-cabinet', 45.4, 3, 'cs-plant-cabinet', -90);
  put('spill-pallet-drums', 38.4, 3.4, 'cs-plant-drums');

  // Packing: benches along the east wall and an island pair, the cages to go out.
  put('packing-bench', 54.9, 4.6, 'cs-packing-bench-1', -90);
  put('packing-bench', 54.9, 8.2, 'cs-packing-bench-2', -90);
  put('packing-bench', 49.5, 6.6, 'cs-packing-bench-3');
  put('packing-bench', 49.5, 7.6, 'cs-packing-bench-4', 180);
  put('roll-cage', 53.4, 11.0, 'cs-packing-cage-1');
  put('roll-cage', 47.2, 10.8, 'cs-packing-cage-2');
  put('flat-pack-stack', 47.6, 3.2, 'cs-packing-flats');

  // The cold corridor (a hall 8 m wide): pallets left along it from each side in turn,
  // clear of every door.
  pallets('cs-corr-pallets', [
    ['frozen-pallet', 33.0, -4.6],
    ['frozen-pallet', 34.2, -4.6],
    ['crate-pallet', 38.6, 0.6],
    ['crate-pallet', 48.6, -4.6],
    ['frozen-pallet', 53.0, 0.6],
    ['frozen-pallet', 24.0, 0.6],
  ]);
  put('pallet-jack', 35.6, -4.4, 'cs-corr-jack', 90);
  put('pallet-jack', 44.0, 0.4, 'cs-corr-jack-2', -90);

  // Dispatch: frozen pallets staged in lanes beside each bay (the bays' own lanes clear),
  // the reefer office in the east end, a forklift and a jack.
  pallets('cs-ds-pallets', [
    ['frozen-pallet', 26.5, 16.0],
    ['frozen-pallet', 26.5, 17.1],
    ['frozen-pallet', 26.5, 21.4],
    ['frozen-pallet', 26.5, 22.5],
    ['frozen-pallet', 29.5, 18.6],
    ['frozen-pallet', 29.5, 19.7],
    ['crate-pallet', 29.5, 24.6],
    ['frozen-pallet', 38.6, 15.6],
    ['frozen-pallet', 38.6, 16.7],
    ['crate-pallet', 38.6, 22.2],
    ['frozen-pallet', 38.6, 23.3],
    ['frozen-pallet', 41.6, 19.2],
    ['frozen-pallet', 41.6, 20.3],
    ['crate-pallet', 52.0, 15.6],
    ['crate-pallet', 53.2, 15.6],
  ]);
  put('forklift', 46, 18, 'cs-forklift', 90);
  put('pallet-jack', 46.6, 24.4, 'cs-ds-jack');
  n.push(
    ...roomWalls({
      rooms: [{ r: [50, 21, 54.6, 26], yb: 0, yt: 2.8 }],
      openings: [
        { axis: 'z', c: 50, at: 24.2, w: 1, y: 0, h: 2.1, door: door('Reefer office') },
        { axis: 'x', c: 21, at: 52.3, w: 2.2, y: 1, h: 1.1, glass: '#3a5566' },
      ],
      inside: '#dfe5e8',
      outside: '#c8d0d4',
    }),
  );
  // its trims: the plinth, posts, the name band, a capped roof and its air unit
  const [RD, RB] = ['#56636e', NAVY];
  n.push(ided('cs-office-roof', box(49.75, 20.75, 54.85, 26.25, 2.8, 2.95, RD)));
  n.push(ided('cs-office-plinth-n', drawn(49.86, 20.86, 54.74, 20.9, 0, 0.2, RD)));
  n.push(ided('cs-office-plinth-w', drawn(49.86, 20.9, 49.9, 23.62, 0, 0.2, RD)));
  n.push(ided('cs-office-plinth-w2', drawn(49.86, 24.78, 49.9, 26.1, 0, 0.2, RD)));
  n.push(ided('cs-office-band-n', drawn(49.85, 20.85, 54.75, 20.9, 2.3, 2.8, RB)));
  n.push(ided('cs-office-band-w', drawn(49.85, 20.9, 49.9, 26.15, 2.3, 2.8, RB)));
  for (const [k, [x, z]] of [
    [49.88, 20.88],
    [54.72, 20.88],
    [49.88, 26.12],
  ].entries())
    n.push(
      ided(`cs-office-post-${k + 1}`, drawn(x - 0.07, z - 0.07, x + 0.07, z + 0.07, 0.2, 2.3, RD)),
    );
  for (const [k, [at, out]] of [
    [
      [52.3, 2.44, 20.9],
      [0, -1],
    ],
    [
      [49.9, 2.44, 22.6],
      [-1, 0],
    ],
  ].entries())
    n.push(
      ...paint('REEFERS', { at, out, cell: 0.05, color: '#dfe2de', off: 0.05 }).map((b, j) =>
        ided(`cs-office-name-${k + 1}-${j + 1}`, b),
      ),
    );
  n.push(ided('cs-office-air', box(52.6, 24.2, 53.8, 25.2, 2.95, 3.6, '#a9aeab')));
  put('metal-desk', 52.3, 21.9, 'cs-office-desk');
  put('filing-cabinet', 54.0, 25.3, 'cs-office-files', 180);
  put('notice-board', 52.3, 25.85, 'cs-office-board', 180);
  return n;
}
