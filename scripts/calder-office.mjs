// Calder's office building (CA-4), built for scripts/gen-calder.mjs: two offset glass slabs
// on a dark base (docs/features/maps/calder.md → Office building). Floors 1 and 3 are
// enterable. Floor 2 is a sealed mass between them: the elevators are out of order, so the
// only way up is two emergency stairs, which pass floor 2's blocked doors. The bridge from
// the garage's deck 2 runs through the mass into the west stair's landing.
//
// Both enterable floors are a loop of corridors round the elevator core, tenants off it. Voltex,
// one tenant, has floor 3's north-east wing: sales office, server room and boardroom.
// Map meters. The ground floor stands on the block slab.
import { VOLTEX_KEY } from './calder-loot.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';
import { BRIDGE, DECK } from './calder-garage.mjs';

const C = {
  base: '#5a6066',
  trim: '#43484d',
  inside: '#cfd2d0',
  floor: '#8f949a',
  carpet: '#5f6f7c',
  concrete: '#8d8f8c',
  dark: '#2b3138',
  glass: '#9fd0d8',
  slab: '#6f8ea0',
  slabLow: '#62808f',
  line: '#43596a',
  mullion: '#a9bec9',
  steel: '#8f959a',
  voltex: '#3fa0e0',
  walnut: '#4f3728',
  rug: '#5f2f2c',
  rugMiddle: '#74413a',
  yellow: '#d9b43a',
};

const FOOT = [140, 196, 180, 228];
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const SLAB_T = 0.3;
/** The stairwells' inside corners: 5.8 × 7.8 m, landings at the north. */
const WELL = { w: 5.8, d: 7.8, landing: 2.5, run: 2.9, lane: 2.7 };
const WEST = [145.1, 214.1];
const EAST = [171.1, 220.1];
const wellRect = ([x, z]) => [x, z, x + WELL.w, z + WELL.d];

const CORE = [155, 208, 167, 218];
const GROUND = {
  coffee: [140, 196, 151, 208],
  lobby: [151, 196, 171, 208],
  insurance: [171, 196, 180, 212],
  security: [140, 208, 151, 214],
  parcels: [140, 214, 145, 222],
  westStair: [145, 214, 151, 222],
  mail: [140, 222, 151, 228],
  corrW: [151, 208, 155, 222],
  corrE: [167, 208, 171, 222],
  corrS: [155, 218, 167, 222],
  core: CORE,
  copy: [171, 212, 180, 220],
  eastStair: [171, 220, 177, 228],
  exit: [177, 220, 180, 223.2],
  riser: [177, 223.2, 180, 228],
  rear: [151, 222, 171, 228],
};
const THIRD = {
  law: [140, 207, 151, 214],
  meeting: [140, 196, 145.5, 207],
  associates: [145.5, 196, 151, 207],
  voltex: [151, 196, 173, 208],
  servers: [173, 196, 180, 208],
  archive: [140, 214, 145, 222],
  westStair: GROUND.westStair,
  partner: GROUND.mail,
  corrW: GROUND.corrW,
  corrE: GROUND.corrE,
  corrS: GROUND.corrS,
  core: CORE,
  board: GROUND.copy.with(1, 208),
  eastStair: GROUND.eastStair,
  riser: [177, 220, 180, 228],
  accounts: GROUND.rear,
};

/** `street`: the block slab's top. */
export function office(street) {
  const F = street;
  const CEIL = F + DECK - SLAB_T;
  const U2 = F + DECK;
  const U3 = F + 2 * DECK;
  const TOP = U3 + 3.4;
  const BASE = TOP + 0.35;
  const id = (s) => `office-${s}`;

  // ------------------------------------------------------------ walls
  const g = (r) => ({ r, yb: F, yt: CEIL });
  const u = (r) => ({ r, yb: U3, yt: TOP });
  const op = (axis, c, at, w, y = F, h = 2.4, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at, y = F) => op(axis, c, at, 1.4, y, 2.2, { door: { color: '#59666e' } });
  const win = (axis, c, at, w) => op(axis, c, at, w, F + 1.2, 1.6, { glass: C.glass });
  // the third floor's windows: slots too narrow to climb through, either way
  const slot = (axis, c, at) => op(axis, c, at, 0.6, U3 + 0.9, 1.7, { glass: C.glass });
  const openings = [
    // ways in
    op('x', 196, 161, 4, F, 2.8),
    op('x', 228, 161, 3, F, 2.6),
    op('x', 228, 144, 4, F, 2.9),
    op('z', 180, 221.5, 1.6),
    // ground
    op('z', 151, 202, 2.2),
    op('z', 171, 204, 1.6),
    op('x', 208, 153, 2.4),
    op('x', 208, 169, 2.4),
    door('z', 151, 211),
    door('x', 208, 145),
    door('x', 214, 142.5),
    op('x', 222, 142.5, 2.4),
    op('z', 151, 215.4, 1.6),
    op('z', 151, 225, 1.8),
    op('z', 171, 215.2, 1.6),
    door('x', 212, 176),
    op('z', 171, 221.2, 1.4),
    op('z', 177, 221.5, 1.6),
    op('x', 222, 161, 4, F, 2.6),
    op('z', 155, 220, 3, F, 2.6),
    op('z', 167, 220, 3, F, 2.6),
    ...[143, 148].map((x) => win('x', 196, x, 3)),
    ...[155, 167].map((x) => win('x', 196, x, 4)),
    win('x', 196, 175.5, 4),
    ...[156, 166].map((x) => win('x', 228, x, 2.4)),
    win('z', 180, 200, 3),
    win('z', 180, 207, 3),
    win('z', 140, 202, 3),
    // third floor
    door('z', 151, 205, U3),
    door('x', 214, 142.5, U3),
    // the law firm's reception to its meeting room and its desks, and between them
    op('x', 207, 142.6, 1.6, U3),
    op('x', 207, 148.6, 1.6, U3),
    door('z', 145.5, 200, U3),
    // the accountants' wall, down along the corridor
    op('x', 222, 161, 11.8, U3, TOP - U3),
    door('z', 151, 225, U3),
    op('x', 208, 153, 2, U3),
    op('x', 208, 169, 2, U3),
    op('z', 173, 202, 1.4, U3, 2.2, {
      door: { color: '#3f7fc4', name: 'Voltex server room', key: VOLTEX_KEY },
    }),
    op('x', 208, 172, 1.2, U3), // Voltex's own way to its boardroom
    op('z', 151, 215.4, 1.6, U3),
    op('z', 151, 211.4, 1.6, U3),
    op('z', 171, 212, 1.6, U3),
    op('z', 171, 221.2, 1.4, U3),
    op('x', 222, 153, 2, U3),
    op('x', 222, 169, 2, U3),
    op('z', 155, 220, 3, U3, 2.6),
    op('z', 167, 220, 3, U3, 2.6),
    ...[141.6, 143.9, 147.4, 149.6, 153.5, 157, 160.5, 164, 167.5, 171, 176.5].map((x) =>
      slot('x', 196, x),
    ),
    ...[143, 148, 155, 159, 163, 167].map((x) => slot('x', 228, x)),
    ...[199, 204, 209, 218, 225].map((z) => slot('z', 140, z)),
    ...[202, 211, 215].map((z) => slot('z', 180, z)),
  ];
  const spaces = [...Object.values(GROUND).map(g), ...Object.values(THIRD).map(u)];
  const walls = roomWalls({ rooms: spaces, openings, inside: C.inside, outside: C.base }).map(
    (n, k) => ({ id: id(`wall-${k + 1}`), ...n }),
  );
  const trims = wallTrims({ walls, spaces, ground: F, id: id('trim'), trim: C.trim });

  // ------------------------------------------------------------ floors, the sealed floor 2
  const wells = [wellRect(WEST), wellRect(EAST)];
  // the bridge's way through floor 2 to the west stair's landing
  const passage = [139.9, BRIDGE.z0, WEST[0], BRIDGE.z1];
  const mass = (name, holes, y0, y1) =>
    union([out(FOOT, 0.1)], holes, y0, y1, C.concrete).map((n, k) => ({
      id: id(`floor-2-${name}-${k + 1}`),
      ...n,
    }));
  const floors = [
    drawn(...out(FOOT, 0.1), F, F + 0.04, C.floor, { id: id('floor') }),
    ...mass('a', wells, CEIL, U2),
    ...mass('b', [...wells, passage], U2, U2 + 2.6),
    ...mass('c', wells, U2 + 2.6, U3),
    // out under the stairwells' walls: level with their faces its edge tears
    ...union(
      [out(FOOT, -0.1)],
      wells.map((w) => out(w, 0.05)),
      U3,
      U3 + 0.02,
      C.carpet,
      { collide: false },
    ).map((n, k) => ({
      id: id(`carpet-${k + 1}`),
      ...n,
    })),
    box(...out(FOOT, 0.1), TOP, BASE, C.trim, { id: id('ceiling') }),
  ];

  // ------------------------------------------------------------ the emergency stairs
  const stairs = [];
  const well = (name, [x0, z0]) => {
    const sid = (s) => id(`${name}-${s}`);
    const x1 = x0 + WELL.w;
    const za = z0 + WELL.landing;
    const zb = za + WELL.run;
    const z1 = z0 + WELL.d;
    const flight = (k, x, y, yaw, under) =>
      stairs.push({
        id: sid(`flight-${k}`),
        type: 'stairs',
        pos: [x, y, (za + zb) / 2],
        size: [WELL.lane, DECK / 2, WELL.run],
        ...(yaw ? { yaw } : {}),
        ...(under ? { thickness: 0.22 } : {}),
        steps: 10,
        color: C.steel,
      });
    for (const k of [0, 1]) {
      const y = F + k * DECK;
      const mid = y + DECK / 2;
      // up the east side to the middle landing, back up the west to the next floor's
      flight(k * 2 + 1, x1 - WELL.lane / 2, y, 0, k > 0);
      stairs.push(
        box(x0, zb, x1, z1, k ? mid - 0.22 : F, mid, C.concrete, { id: sid(`mid-${k + 1}`) }),
      );
      if (k)
        // the flight's foot runs on under its first step: no slit between it and the landing
        stairs.push(
          box(x1 - WELL.lane, za, x1, za + 0.34, y - SLAB_T, y, C.steel, { id: sid('foot-3') }),
        );
      flight(k * 2 + 2, x0 + WELL.lane / 2, mid, 180, true);
      stairs.push(
        box(x0, z0, x1, za, y + DECK - SLAB_T, y + DECK, C.concrete, { id: sid(`top-${k + 1}`) }),
      );
    }
    stairs.push(
      box(x0 + WELL.lane, za, x1 - WELL.lane, zb, F, U3, C.concrete, { id: sid('spine') }),
    );
    // on up past the third floor, the way barricaded with the floor's furniture: the flight's
    // whole space is shut to movement, and the spine runs to the ceiling beside it
    const mid = U3 + DECK / 2;
    flight(5, x1 - WELL.lane / 2, U3, 0, true);
    stairs.push(
      box(x0, zb, x1, z1, mid - 0.22, mid, C.concrete, { id: sid('mid-3') }),
      box(x0 + WELL.lane, za, x1 - WELL.lane, zb, U3, TOP, C.concrete, { id: sid('spine-3') }),
      {
        id: sid('flight-6'),
        type: 'stairs',
        pos: [x0 + WELL.lane / 2, mid, zb - 1.3],
        size: [WELL.lane, TOP - mid, 2.6],
        yaw: 180,
        thickness: 0.22,
        steps: 9,
        color: C.steel,
      },
      prefab('stair-barricade', x1 - WELL.lane / 2, za - 0.55, { id: sid('barricade') }, U3),
      box(x1 - WELL.lane, za - 0.25, x1, za + 0.2, U3, TOP, C.steel, {
        id: sid('barricade-stop'),
        invisible: true,
      }),
    );
  };
  well('west-stair', WEST);
  well('east-stair', EAST);
  // floor 2's doors: chained on the west stair, chained and blocked on the east
  stairs.push(
    prefab('chained-fire-door', 150.85, 215.35, { id: id('floor-2-door-w'), yaw: -90 }, U2),
    prefab('chained-fire-door', 171.15, 221.35, { id: id('floor-2-door-e'), yaw: 90 }, U2),
    prefab('metal-shelving', 171.6, 221.35, { id: id('floor-2-block'), yaw: 90 }, U2),
  );
  for (const [k, x, z, text, y, o] of [
    [1, 150.89, 217.2, '2', U2, [-1, 0]],
    [2, 171.11, 219.95 + 3, '2', U2, [1, 0]],
    [3, 150.89, 217.2, '3', U3, [-1, 0]],
    [4, 171.11, 223, '3', U3, [1, 0]],
  ])
    stairs.push(
      ...paint(text, { at: [x, y + 1.5, z], out: o, cell: 0.14, color: C.yellow }).map((n, j) => ({
        id: id(`floor-number-${k}-${j + 1}`),
        ...n,
      })),
    );
  // the elevators, out of order: steel doors on the core, tape across
  for (const [f, y] of [
    [1, F],
    [3, U3],
  ])
    for (const [k, x] of [157.6, 161, 164.4].entries())
      stairs.push(
        drawn(x - 0.85, 207.84, x + 0.85, 207.9, y, y + 2.4, C.trim, { id: id(`lift-${f}-${k}`) }),
        drawn(x - 0.7, 207.8, x - 0.02, 207.84, y, y + 2.25, C.steel, {
          id: id(`lift-${f}-${k}-l`),
        }),
        drawn(x + 0.02, 207.8, x + 0.7, 207.84, y, y + 2.25, C.steel, {
          id: id(`lift-${f}-${k}-r`),
        }),
        drawn(x - 0.9, 207.77, x + 0.9, 207.8, y + 1.05, y + 1.2, C.yellow, {
          id: id(`lift-${f}-${k}-tape`),
        }),
      );
  // Voltex's name inside its own wing only, on the wall behind its reception (the building is general
  // offices: calder.md → Decisions)
  stairs.push(
    ...paint('VOLTEX', {
      at: [161, U3 + 2.3, 199.2],
      out: [0, 1],
      cell: 0.12,
      color: C.voltex,
    }).map((n, k) => ({ id: id(`sign-${k + 1}`), ...n })),
  );
  stairs.push(box(158, 199, 164, 199.2, U3, U3 + 3, C.base, { id: id('voltex-wall') }));
  // the lobby's columns
  for (const [k, [x, z]] of [
    [156, 200.4],
    [166, 200.4],
    [154.6, 205.2],
    [167.4, 205.2],
  ].entries())
    stairs.push(
      box(x - 0.35, z - 0.35, x + 0.35, z + 0.35, F, CEIL, C.base, { id: id(`column-${k + 1}`) }),
    );

  // ------------------------------------------------------------ furniture (no loot: CA-7)
  const furniture = [];
  let fn = 0;
  const put = (name, x, z, yaw = 0, y = F) =>
    furniture.push(prefab(name, x, z, { id: id(`f${++fn}-${name}`), ...(yaw ? { yaw } : {}) }, y));
  /** A piece taken out: its number stays its own, so the loot pass's ids hold. */
  const gone = (k = 1) => (fn += k);
  // lobby: the scanners inside the doors, the desk before the elevators
  put('metal-detector-arch', 159.4, 199.4);
  put('metal-detector-arch', 162.6, 199.4);
  put('reception-desk', 161, 203.6, 180);
  put('couch', 169.4, 199, -90);
  put('couch', 166.2, 198, 90);
  put('lounge-table', 167.8, 198.6);
  put('potted-plant', 152, 197);
  put('potted-plant', 170, 197);
  // coffee bar
  put('cafe-counter', 142.6, 201, 90);
  put('fridge-v2', 140.95, 204.6, 90);
  put('cafe-back-counter', 140.4, 201.2, 90);
  put('cafe-table', 147, 198.4);
  put('cafe-table', 148.6, 203.6, 90);
  put('cafe-table', 145.4, 205.4);
  put('vending-machine', 149.8, 207.4, 180);
  // security
  put('console-bank', 147, 213.2, 180);
  put('cctv-wall', 147, 213.86, 180, F + 0.2);
  put('metal-shelving', 140.5, 210.4, 90);
  put('metal-desk', 141.6, 208.6);
  // parcels and the mail room
  put('metal-shelving', 144.5, 217, 90);
  put('metal-shelving', 144.5, 218.4, 90);
  put('stock-cartons', 140.9, 219.6, 90);
  put('stock-cartons', 149.6, 223.2);
  put('crate-pallet', 147.4, 225.4, 90);
  put('metal-shelving', 148.4, 227.5);
  // insurance: two bays of desks between screens
  put('office-screen', 174.6, 201, 0);
  put('metal-desk', 174.2, 202);
  put('metal-desk', 174.2, 199.8, 180);
  put('metal-desk', 177.2, 206, -90);
  put('office-chair', 174.2, 198.8);
  put('metal-shelving', 172.4, 211.5);
  put('metal-shelving', 179.4, 209.6, 90);
  put('potted-plant', 179.2, 197);
  // copy room
  put('metal-shelving', 179.4, 214, 90);
  put('metal-shelving', 179.4, 216, 90);
  put('stock-cartons', 173.4, 218.8);
  // corridors: what people left in the rush
  put('water-cooler', 154.6, 213);
  put('stock-cartons', 170.2, 212.4, 90);
  // rear lobby
  put('vending-machine', 152, 222.6);
  put('vending-machine', 153.2, 222.6);
  put('couch', 166.2, 227.3, 180);
  put('potted-plant', 170, 227);
  // third floor. Voltex: its desk faces the elevators, its name behind it, the showroom past
  put('reception-desk', 161, 201.3, 0, U3);
  gone(2);
  put('display-partition', 166.6, 198.2, 90, U3);
  put('display-partition', 166.6, 202.4, 90, U3);
  put('ops-table', 155.8, 199, 90, U3);
  put('ops-table', 170, 200.6, 0, U3);
  gone();
  put('couch', 153.2, 199.4, 90, U3);
  put('potted-plant', 152, 197, 0, U3);
  // servers
  put('server-row', 177, 199.6, 0, U3);
  put('server-row', 177, 204.4, 0, U3);
  put('ups-cabinet', 179.2, 207.4, 180, U3);
  // law firm: a small front office off the corridor (the user's note: a hotel's reception desk
  // made no sense here), its receptionist facing the door; a meeting room and two associates'
  // desks behind
  put('desk', 147.6, 209.9, 90, U3);
  put('leather-sofa', 147.2, 213.35, 180, U3);
  put('potted-plant', 150.4, 207.7, 0, U3);
  put('metal-desk', 148.8, 199, 180, U3);
  put('office-chair', 148.8, 198.1, 0, U3);
  put('conference-table', 142.6, 200.6, 90, U3);
  put('metal-shelving', 146, 203.4, 90, U3);
  put('bookcase-tall', 145.15, 204.4, -90, U3);
  put('framed-painting', 146.5, 207.1, 0, U3);
  put('metal-desk', 148.8, 202.8, 180, U3);
  put('office-chair', 148.8, 201.9, 0, U3);
  // the case files room (the user's note: bare shelves made a bad room): a bench to sort files
  // on under the window, the boxed cases, the two filing cabinets (calder-loot); the partner's
  put('packing-bench', 140.55, 217.2, 90, U3);
  put('stock-cartons', 144.3, 219.4, 0, U3);
  gone(2);
  put('executive-desk', 143.5, 225.1, 90, U3);
  put('office-chair', 142.2, 225.1, 90, U3);
  put('leather-sofa', 147.4, 227.3, 180, U3);
  put('potted-plant', 150, 227, 0, U3);
  // Voltex's boardroom
  put('ops-table', 175.6, 212.4, 90, U3);
  put('ops-table', 175.6, 215.6, 90, U3);
  put('office-chair', 177.6, 213, -90, U3);
  put('office-chair', 173.8, 215, 90, U3);
  put('scan-display-wall', 175.6, 208.14, 0, U3 + 1.2);
  // accountants: desks in pairs between screens
  for (const x of [156.6, 161.4, 166.2]) {
    put('office-screen', x, 225.4, 90, U3);
    put('metal-desk', x - 0.9, 225.4, -90, U3);
    put('metal-desk', x + 0.9, 225.4, 90, U3);
  }
  put('metal-shelving', 161, 227.6, 180, U3);
  // corridors
  put('stock-cartons', 154.2, 216.8, 0, U3);
  // more of the partner's office: books, drinks, pictures over a panelled wall
  put('bookcase-tall', 145.6, 222.42, 0, U3);
  put('drinks-cabinet', 148.6, 222.42, 0, U3);
  put('framed-painting', 148.6, 222.1, 0, U3);
  put('filing-cabinet', 150.4, 222.52, 0, U3);
  put('framed-painting', 150.9, 226.9, -90, U3);
  put('coffee-table', 147.4, 226.1, 0, U3);
  furniture.push(
    ...[
      [140.1, 222.1, 150.9, 222.13],
      [140.1, 227.87, 150.9, 227.9],
      [140.1, 222.13, 140.13, 227.87],
      [150.87, 222.13, 150.9, 224.1],
      [150.87, 225.9, 150.9, 227.87],
    ].map((r, k) => drawn(...r, U3 + 0.02, U3 + 0.85, C.walnut, { id: id(`panel-${k + 1}`) })),
    drawn(145, 224.4, 149.8, 226.7, U3 + 0.02, U3 + 0.04, C.rug, { id: id('partner-rug') }),
    drawn(145.2, 224.6, 149.6, 226.5, U3 + 0.04, U3 + 0.05, C.rugMiddle, {
      id: id('partner-rug-middle'),
    }),
  );
  // the server room's keypad
  put('door-keypad', 172.9, 203.1, -90, U3 + 1.3);
  // the copy room's machines, a table to collate on
  for (const x of [175.6, 177.2, 178.8]) put('photocopier', x, 219.5, 180);
  put('plotter', 171.5, 213.1, 90);
  put('packing-bench', 175.4, 216, 90);
  put('mail-pigeonholes', 173.6, 212.28);
  put('paper-pile', 177, 217.6, 30, F + 0.04);
  put('paper-pile', 174, 214.2, -20, F + 0.04);
  put('paper-stacks', 179.3, 218, 90, F + 0.04);

  // more of the law firm: chairs round its table, files, more books
  for (const z of [199.8, 201.4]) {
    put('office-chair', 141.1, z, 90, U3);
    put('office-chair', 144.1, z, -90, U3);
  }
  put('bookcase-tall', 140.35, 201.5, 90, U3);
  put('bookcase-tall', 140.35, 211.3, 90, U3);
  put('filing-cabinet', 146.1, 206.5, 90, U3);
  put('potted-plant', 144.8, 196.7, 0, U3);
  put('office-screen', 148.8, 200.9, 0, U3);

  // Voltex's reception: seats facing the elevators, the demo table behind its wall
  put('office-chair', 160.4, 200.1, 0, U3);
  put('tech-display-table', 161, 198.2, 0, U3);
  put('couch', 155.4, 204.6, 90, U3);
  put('coffee-table', 156.8, 204.6, 90, U3);
  put('potted-plant', 165.2, 203.2, 0, U3);
  // pictures on the third floor's long blank walls
  put('wall-art-triptych', 161, 218.1, 0, U3);
  put('console-table', 161, 218.34, 0, U3);
  put('wall-art-triptych', 167.1, 212.8, 90, U3);
  put('wall-art-triptych', 174.8, 219.9, 180, U3);
  // the rear lobby: a sitting area by its windows, a table by the way in
  furniture.push(
    drawn(165.4, 223.8, 168.8, 226.6, F + 0.04, F + 0.06, '#4b5560', { id: id('rear-rug') }),
    drawn(165.6, 224, 168.6, 226.4, F + 0.06, F + 0.07, '#5f6a72', { id: id('rear-rug-middle') }),
  );
  // a painting, some raids, leaning on the partner's wall
  furniture.push({
    type: 'lootSpawn',
    id: id('partner-painting'),
    pos: [140.195, U3 + 0.02, 223.4],
    yaw: 90,
    lootTable: 'house-paintings',
    chance: 0.2,
  });
  put('leather-sofa', 169.9, 225, -90);
  put('coffee-table', 167.2, 225.2);
  put('console-table', 165.4, 222.36);
  put('wall-art-triptych', 165.4, 222.1);
  put('couch', 155.2, 227.3, 180);
  put('couch', 152.6, 227.3, 180);
  put('potted-plant', 157.2, 227.3);
  put('notice-board', 157.2, 222.1, 0, F);
  put('floor-lamp', 163.6, 227.2);
  // added last, so the pieces before keep the ids calder-loot names: the law firm's
  // receptionist's chair and its waiting corner's table
  put('office-chair', 146.8, 209.9, 90, U3);
  put('coffee-table', 147.2, 212.3, 0, U3);

  // ------------------------------------------------------------ outside
  const look = [];
  const [x0, z0, x1, z1] = out(FOOT, 0.1);
  // floor 2's dark windows, round the base
  const y0 = U2 + 0.7;
  const y1 = U2 + 2.5;
  look.push(
    drawn(x0 + 0.6, z0 - 0.04, x1 - 0.6, z0, y0, y1, C.dark, { id: id('band-n') }),
    drawn(x0 + 0.6, z1, x1 - 0.6, z1 + 0.04, y0, y1, C.dark, { id: id('band-s') }),
    drawn(x1, z0 + 0.6, x1 + 0.04, z1 - 0.6, y0, y1, C.dark, { id: id('band-e') }),
    drawn(x0 - 0.04, z0 + 0.6, x0, BRIDGE.z0 - 0.6, y0, y1, C.dark, { id: id('band-w1') }),
    drawn(x0 - 0.04, BRIDGE.z1 + 0.6, x0, z1 - 0.6, y0, y1, C.dark, { id: id('band-w2') }),
  );
  for (let x = 144; x < 180; x += 4)
    for (const [side, z] of [
      ['n', z0 - 0.06],
      ['s', z1],
    ])
      look.push(
        drawn(x - 0.1, z, x + 0.1, z + 0.06, y0, y1, C.base, { id: id(`band-${side}-${x}`) }),
      );
  look.push(
    // a canopy over each lobby's doors
    box(157.5, z0 - 2.6, 164.5, z0, 3.1, 3.4, C.trim, { id: id('canopy-n') }),
    box(158.5, z1, 163.5, z1 + 1.8, 3.1, 3.4, C.trim, { id: id('canopy-s') }),
  );
  // the two slabs: a line at every floor, mullions up each face
  const tower = (name, [a0, b0, a1, b1], bottom, top, color) => {
    look.push(box(a0, b0, a1, b1, bottom, top, color, { id: id(name) }));
    let n = 0;
    for (let y = bottom + 3.8; y < top - 1; y += 3.8)
      look.push(
        drawn(a0 - 0.05, b0 - 0.05, a1 + 0.05, b1 + 0.05, y, y + 0.5, C.line, {
          id: id(`${name}-floor-${++n}`),
        }),
      );
    n = 0;
    for (let x = a0 + 2; x < a1; x += 3)
      for (const z of [b0 - 0.1, b1])
        look.push(
          drawn(x, z, x + 0.18, z + 0.1, bottom, top, C.mullion, { id: id(`${name}-m${++n}`) }),
        );
    for (let z = b0 + 2; z < b1; z += 3)
      for (const x of [a0 - 0.1, a1])
        look.push(
          drawn(x, z, x + 0.1, z + 0.18, bottom, top, C.mullion, { id: id(`${name}-m${++n}`) }),
        );
    look.push(
      box(a0 - 0.2, b0 - 0.2, a1 + 0.2, b1 + 0.2, top, top + 0.8, C.trim, {
        id: id(`${name}-cap`),
      }),
    );
  };
  tower('tower-a', [144, 198, 165.8, 225], BASE, 90, C.slab);
  tower('tower-b', [166.2, 200, 178, 222], BASE, 70, C.slabLow);
  look.push(
    // the joint between them, a dark seam
    box(165.8, 201, 166.2, 221, BASE, 69, C.dark, { id: id('seam') }),
    box(149, 203, 161, 219, 90.8, 94.5, C.base, { id: id('plant') }),
    prefab('ac-condenser', 171, 208, { id: id('ac-1') }, 70.8),
    prefab('ac-condenser', 173, 214, { id: id('ac-2') }, 70.8),
  );

  return group('office', [
    group('office-structure', [...walls, ...trims, ...floors, ...stairs]),
    group('office-furniture', furniture),
    group('office-outside', look),
  ]);
}
