// The marina boatyard (the user's pick: the Boathouse's field, the last open ground on the
// east road before the East extraction), used by gen-port.mjs. Leisure boats, the one place
// on Port that deals in them. In its own frame, square to the east road (x along it, east;
// z across it, toward the inlet; origin the field's middle), between the Storage Sheds'
// precast wall (west), the road (north) and the inlet (south):
//
// - The marina office (by the road, west): the chandlery shop below, two single restrooms off
//   it, the hall and its stair, the store with its yard door; upstairs the marina office and
//   the lookout, its balcony over the yard with an outside stair down, so upstairs has two
//   ways down.
// - The boat shed over the inlet's head (the old boathouse's place, its west wall closing the
//   sheds' wall to the water): a yacht up on stands for work, the benches, its big door to
//   the yard; the sail loft along its west wall up a stair. Every way in is from the land.
// - The hardstand: yachts and motor cruisers up on stands in two staggered rows, a lane
//   between them for the hoist; eye-height cover you can see under at knee height. The road
//   side fenced with the masts laid up along it; the entrance under the marina's sign.
// - The lifting dock: two piers out into the inlet with the travel hoist straddling them, a
//   yacht in its slings: the landmark, seen down the east road.
//
// What looks structural collides; the roofs are out of reach. Loot: scripts/port-loot.mjs.
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './mapkit/faces.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { railing } from './mapkit/railing.mjs';
import { FLOOR_TOP, roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.2; // the office's upper floor
const UT = 6.2; // its eaves
const SHED_H = 6.5;
const DY = 0.15; // the boat shed's deck, a step over the ground
export const MARINA_LOOK = {
  white: '#e9e6dd',
  inside: '#d8d2c4',
  blue: '#2f5f8a',
  slate: '#4a5560',
  shed: '#9aa8b0',
  rib: '#7f8d96',
  steel: '#3d4148',
  yard: '#8f8b82',
  concrete: '#a8a398',
  deck: '#7a6a52',
  sign: '#26405f',
};

/** The marina's rooms (its dressing reads them). */
export const MARINA_ROOMS = {
  office: [
    { r: [-29, -12, -21, -4], yb: 0, yt: G }, // chandlery
    { r: [-21, -12, -15, -4], yb: 0, yt: G }, // hall and stair
    { r: [-29, -4, -26.5, 0], yb: 0, yt: G }, // restroom 1
    { r: [-26.5, -4, -24, 0], yb: 0, yt: G }, // restroom 2
    { r: [-24, -4, -15, 0], yb: 0, yt: G }, // store
    { r: [-29, -12, -21, 0], yb: G, yt: UT }, // marina office
    { r: [-21, -12, -15, 0], yb: G, yt: UT }, // lookout
  ],
  shed: [{ r: [-25.8, 12.57, -7.8, 32], yb: 0, yt: SHED_H }],
};

/** The quay's line: how far south the yard's ground runs at x (from the terrain). */
const quayAt = (x) =>
  x < -12
    ? 14.6
    : x < 0
      ? 14.6
      : x < 10
        ? 15.1
        : x < 20
          ? 15.6
          : x < 30
            ? 18
            : x < 40
              ? 20.5
              : 22.5;
/** The road's south edge at x, with a step in. */
const roadAt = (x) =>
  x <= -3
    ? -16.4
    : x <= 5
      ? -16.4 + (x + 3) * 0.08
      : x <= 25
        ? -15.8 + (x - 5) * 0.155
        : -12.7 + (x - 25) * 0.13;

export function marina({ C }) {
  const out = [];
  const L = MARINA_LOOK;
  const door = (name) => ({ color: C.fence, name });
  const glass = C['ship-glass'];
  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    out.push(prefab(name, x, z, { id: `marina-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));

  // ---------------------------------------------------------------- the marina office
  out.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms: MARINA_ROOMS.office,
      openings: [
        // the chandlery: its door and windows to the road, a window to the alley, the doors
        // to the hall and the two restrooms
        { axis: 'x', c: -12, at: -25, w: 1.2, y: 0, h: 2.2, door: door('Chandlery') },
        { axis: 'x', c: -12, at: -27.4, w: 1.4, y: 1, h: 1.3, glass },
        { axis: 'x', c: -12, at: -22.6, w: 1.4, y: 1, h: 1.3, glass },
        { axis: 'z', c: -29, at: -8, w: 1.6, y: 1, h: 1.2, glass },
        { axis: 'z', c: -21, at: -8.5, w: 1, y: 0, h: 2.1, door: door('Chandlery to hall') },
        // the restrooms' doors to one side, so their swing sits in the corner
        {
          axis: 'x',
          c: -4,
          at: -28.35,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: { ...door('Restroom'), vacancy: true },
        },
        {
          axis: 'x',
          c: -4,
          at: -25.85,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: { ...door('Restroom'), vacancy: true },
        },
        { axis: 'x', c: 0, at: -27.75, w: 0.6, y: 1.6, h: 0.5, glass },
        { axis: 'x', c: 0, at: -25.25, w: 0.6, y: 1.6, h: 0.5, glass },
        // the hall: its door to the road, the door into the store; the store's yard door
        { axis: 'x', c: -12, at: -18, w: 1.1, y: 0, h: 2.2, door: door('Marina office') },
        { axis: 'x', c: -4, at: -19.5, w: 1, y: 0, h: 2.1, door: door('Store') },
        { axis: 'x', c: 0, at: -21.5, w: 1.2, y: 0, h: 2.2, door: door('Store yard') },
        { axis: 'z', c: -15, at: -2, w: 1.4, y: 1, h: 1.2, glass },
        // upstairs: the office's windows, its door to the lookout; the lookout's windows over
        // the yard and the inlet, its door to the balcony
        { axis: 'x', c: -12, at: -26.5, w: 1.6, y: G + 1, h: 1.2, glass },
        { axis: 'x', c: -12, at: -23, w: 1.6, y: G + 1, h: 1.2, glass },
        { axis: 'z', c: -29, at: -4, w: 1.6, y: G + 1, h: 1.2, glass },
        { axis: 'z', c: -21, at: -10.6, w: 1, y: G, h: 2.1, door: door('Office to lookout') },
        { axis: 'z', c: -15, at: -6, w: 2.4, y: G + 0.9, h: 1.4, glass },
        { axis: 'x', c: 0, at: -20, w: 1.6, y: G + 0.9, h: 1.4, glass },
        { axis: 'x', c: 0, at: -17, w: 1, y: G, h: 2.1, door: door('Balcony') },
        { axis: 'x', c: 0, at: -25, w: 1.6, y: G + 1, h: 1.2, glass },
      ],
      inside: L.inside,
      outside: L.white,
    }),
  );
  out.push(
    ...union([[-29, -12, -15, 0]], [[-16.45, -9.85, -15, -4.5]], G - 0.2, G, '#8a8478').map(
      (b, k) => ided(`marina-office-floor-${k + 1}`, b),
    ),
  );
  out.push({
    type: 'stairs',
    id: 'marina-office-stairs',
    color: L.steel,
    // to the hole's west and north edges: short of them it left slits onto the drop
    // (map-voids.mjs)
    pos: [-15.825, 0, -7.225],
    yaw: 180,
    size: [1.25, G, 5.25],
    thickness: 0.2,
  });
  out.push(...railing('marina-office-stairs-rail', [-16.45, -4.6], [-16.45, -9.8], 0, L.steel, G));
  out.push(...railing('marina-office-hole-rail', [-16.5, -4.55], [-16.5, -9.7], G, L.steel));
  out.push(...railing('marina-office-hole-rail-s', [-16.45, -4.5], [-15.15, -4.5], G, L.steel));
  // the balcony over the yard and its outside stair down to the east
  out.push(ided('marina-balcony', box(-21, 0.1, -14.6, 1.8, G - 0.2, G, L.steel)));
  out.push(...railing('marina-balcony-rail-s', [-20.95, 1.75], [-14.65, 1.75], G, L.steel));
  out.push(...railing('marina-balcony-rail-w', [-20.95, 0.15], [-20.95, 1.7], G, L.steel));
  out.push({
    type: 'stairs',
    id: 'marina-balcony-stairs',
    color: L.steel,
    pos: [-11.95, 0, 0.85], // its head at the balcony's edge, -14.6
    yaw: -90,
    size: [1.2, G, 5.3],
    thickness: 0.2,
  });
  out.push(...railing('marina-balcony-stairs-rail', [-9.3, 1.5], [-14.6, 1.5], 0, L.steel, G));
  // its roof: gabled, slate
  const kit = buildingKit({ C: {} });
  out.push(
    ...kit.roof('marina-office-roof', -29.1, -14.9, -12.1, 0.1, UT, 25, {
      roof: L.slate,
      gable: L.white,
    }).nodes,
  );
  // inside: the chandlery's shelves, counter and ropes; the restrooms; the store; upstairs
  put('retail-wall-shelf', -28.55, -8.2, 'shop-shelf-1', 90);
  put('retail-wall-shelf', -21.4, -5.9, 'shop-shelf-2', -90);
  put('till-counter', -23.0, -9.8, 'shop-counter', 0);
  // its register faces the clerk, behind the counter
  put('cash-register', -23.9, -9.8, 'shop-till', 180, 1.02);
  put('carton-display', -26.3, -7.5, 'shop-display', 90);
  put('rope-coil-pallet', -24.2, -6.4, 'shop-ropes');
  for (const [k, x] of [-27.75, -25.25].entries()) {
    put('toilet', x, -0.45, `wc-${k + 1}-toilet`, 180);
    // the basin on each room's east wall, clear of the door's swing
    put('wash-basin', x + 1.1, -1.6, `wc-${k + 1}-basin`, -90);
  }
  put('metal-shelving', -23.5, -2.0, 'store-shelf-1', 90);
  put('metal-shelving', -16.0, -0.5, 'store-shelf-2', 180);
  put('liferaft-rack', -20.0, -2.6, 'store-liferafts', 0);
  put('desk-with-lamp', -26.0, -1.0, 'office-desk', 180, G);
  put('office-chair', -26.0, -1.9, 'office-chair', 0, G);
  put('filing-cabinet', -28.55, -7.0, 'office-files-1', 90, G);
  put('notice-board', -24.75, -11.85, 'office-board', 0, G);
  put('monitor-desk', -16.4, -2.6, 'lookout-radio', -90, G);
  put('office-chair', -17.6, -2.6, 'lookout-chair', 90, G);

  // ---------------------------------------------------------------- the boat shed
  const shed = [];
  shed.push(
    ...roomWalls({
      rooms: MARINA_ROOMS.shed,
      openings: [
        { axis: 'x', c: 12.57, at: -16.8, w: 6, y: 0, h: 5 },
        { axis: 'x', c: 12.57, at: -10.1, w: 1, y: 0, h: 2.1, door: door('Boat shed') },
        { axis: 'z', c: -7.8, at: 13.9, w: 1, y: 0, h: 2.1, door: door('Boat shed side') },
        { axis: 'z', c: -7.8, at: 20, w: 3, y: 3.8, h: 1.2, glass },
        { axis: 'z', c: -7.8, at: 26.5, w: 3, y: 3.8, h: 1.2, glass },
        { axis: 'z', c: -25.8, at: 26.5, w: 3, y: 4.4, h: 1.0, glass },
      ],
      inside: C['ship-inside'],
      outside: L.shed,
    }),
  );
  // the sail loft along the west wall, up a stair from the floor at the water end
  shed.push(ided('marina-loft', box(-25.7, 14.6, -21.8, 31.9, 3.0, 3.2, L.deck)));
  shed.push(...railing('marina-loft-rail-e', [-21.85, 14.65], [-21.85, 30.1], 3.2, L.steel));
  shed.push(...railing('marina-loft-rail-n', [-25.65, 14.65], [-21.9, 14.65], 3.2, L.steel));
  shed.push({
    type: 'stairs',
    id: 'marina-loft-stairs',
    color: L.steel,
    pos: [-19.3, 0, 30.9],
    yaw: -90,
    size: [1.2, 3.2, 5.0],
    thickness: 0.2,
  });
  const sput = (name, x, z, id, yaw = 0, y = 0) =>
    shed.push(prefab(name, x, z, { id: `marina-${id}`, ...(yaw ? { yaw } : {}) }, y));
  sput('yacht-on-stands', -14.6, 21.5, 'shed-yacht');
  sput('workbench', -8.45, 18.5, 'shed-bench-1', -90);
  sput('workbench', -8.45, 22.5, 'shed-bench-2', -90);
  sput('tool-chest', -8.45, 26.0, 'shed-tools', -90);
  sput('metal-shelving', -8.45, 29.5, 'shed-shelf', -90);
  sput('steel-barrel', -20.6, 13.5, 'shed-drum-1');
  sput('steel-barrel', -21.5, 13.4, 'shed-drum-2');
  sput('folding-table', -23.7, 22.0, 'loft-table', 90, 3.2);
  sput('rope-coil-pallet', -23.9, 17.0, 'loft-ropes', 0, 3.2);
  sput('sack-pallet', -23.9, 27.0, 'loft-sails', 90, 3.2);
  out.push(group('Boat shed inside', shed, { pos: [0, DY, 0] }));
  // the Storage Sheds' precast wall closed from its corner to the shed: two bays, posts at
  // their east ends (the corner has its own), and a stub against the shed's wall
  for (const [k, x] of [-30.86, -27.86].entries())
    put('concrete-panel-fence', x, 12.57, `sheds-close-${k + 1}`, 180);
  out.push(ided('marina-sheds-close-stub', box(-26.24, 12.45, -25.92, 12.69, 0, 2.6, '#9d998f')));
  // the deck it stands on, on piles over the water
  out.push(ided('marina-shed-deck', box(-26.3, 12.0, -7.25, 32.6, 0, DY, L.deck)));
  for (const [k, [x, z]] of [
    [-25.8, 22],
    [-25.8, 32],
    [-16.8, 32],
    [-7.8, 32],
    [-7.8, 22],
  ].entries())
    out.push(
      ided(
        `marina-shed-pile-${k + 1}`,
        box(x - 0.25, z - 0.25, x + 0.25, z + 0.25, -6.5, 0, L.steel),
      ),
    );
  // its roof: gabled, ridge along the shed (north–south), so its gables face the yard and the
  // water; built with the kit (ridge along x) in a frame turned a quarter
  const [sx0, sz0, sx1, sz1] = MARINA_ROOMS.shed[0].r;
  const sRoof = kit.roof(
    'marina-shed-roof',
    -(sz1 - sz0) / 2 - 0.1,
    (sz1 - sz0) / 2 + 0.1,
    -(sx1 - sx0) / 2 - 0.1,
    (sx1 - sx0) / 2 + 0.1,
    SHED_H + DY,
    22,
    { roof: L.slate, gable: L.shed },
  );
  out.push(
    group('Boat shed roof', sRoof.nodes, { pos: [(sx0 + sx1) / 2, 0, (sz0 + sz1) / 2], yaw: 90 }),
  );

  // ---------------------------------------------------------------- the lifting dock
  for (const [k, [x0, x1]] of [
    [20.5, 23.5],
    [28.5, 31.5],
  ].entries()) {
    out.push(ided(`marina-pier-${k + 1}`, box(x0, 16, x1, 34, 0, DY, L.concrete)));
    for (const [j, z] of [26, 30, 33.6].entries())
      out.push(
        ided(
          `marina-pier-${k + 1}-pile-${j + 1}`,
          box(x0 + 0.3, z - 0.3, x0 + 0.9, z + 0.3, -6.5, 0, L.steel),
        ),
      );
    for (const [j, z] of [19.5, 33.2].entries())
      put(
        'quay-bollard',
        x0 < 25 ? x0 + 0.45 : x1 - 0.45,
        z,
        `pier-${k + 1}-bollard-${j + 1}`,
        0,
        DY,
      );
  }
  put('travel-hoist', 26, 26.5, 'hoist', 0, DY);
  put('yacht-hull', 26, 27, 'hoist-yacht', 0, 0.6, {
    colors: { topsides: '#26405f', stripe: '#e8e6e0' },
  });

  // ---------------------------------------------------------------- the hardstand
  // two staggered rows, the hoist's lane between them, its way down to the dock kept clear
  for (const [k, [name, x, z, yaw, topsides]] of [
    ['yacht-on-stands', 2.5, -5.6, 2, '#e8e6e0'],
    ['motor-cruiser-on-stands', 8.6, -5.0, -1, '#e8e6e0'],
    ['yacht-on-stands', 15.0, -5.3, 1, '#2f4a3a'],
    ['yacht-on-stands', 21.6, -5.0, -2, '#e8e6e0'],
    ['motor-cruiser-on-stands', 28.2, -4.4, 1, '#e8e6e0'],
    ['yacht-on-stands', 35.2, -3.9, -1, '#7a3b2e'],
    ['yacht-on-stands', 4.2, 8.6, -2, '#26405f'],
    ['motor-cruiser-on-stands', 10.6, 9.3, 1, '#e8e6e0'],
    ['yacht-on-stands', 16.6, 8.4, 3, '#e8e6e0'],
    ['yacht-on-stands', 36.4, 10.4, -1, '#e8e6e0'],
    ['motor-cruiser-on-stands', 42.4, 10.0, 2, '#2f4a5c'],
  ].entries())
    put(name, x, z, `hardstand-${k + 1}`, yaw, 0, { colors: { topsides: topsides } });
  // the masts laid up along the road fence, the dinghies between the office and the shed
  put('mast-rack', 11.5, -12.0, 'masts', -7.3);
  put('dinghy-rack', -26.5, 2.6, 'dinghies-1');
  put('dinghy-rack', -22.6, 2.9, 'dinghies-2', 4);
  put('wheelie-bin', -14.4, -0.6, 'bin-1', 90);
  put('ibc-tote', 44.2, -3.0, 'tote', 15);
  // the hardstand's surface, from the road to the quay, round the buildings and the piers
  const strips = [];
  for (let x = -32; x < 46; x += 4)
    strips.push([x, roadAt(x + 4) + 0.3, x + 4, quayAt(x + 2) - 0.4]);
  // the alley's mouth between the office and the sheds' precast wall, out toward the wall
  strips.push([-37.6, -16.2, -32, -12], [-37.2, -12, -32, -6], [-34.6, -6, -32, 4]);
  const holes = [
    [-29.15, -12.15, -14.85, 0.15],
    [-26.35, 11.95, -7.2, 32.65],
    [20.45, 15.95, 23.55, 34],
    [28.45, 15.95, 31.55, 34],
  ];
  for (const [k, s] of strips.entries())
    out.push(
      ...union([s], holes, 0, FLOOR_TOP, L.yard, { collide: false }).map((b, j) =>
        ided(`marina-yard-${k + 1}-${j + 1}`, b),
      ),
    );

  // ---------------------------------------------------------------- the road side
  // the fence from the entrance east, its panels a hair apart so their posts never coincide
  const [fx0, fz0, fx1, fz1] = [-6.85, roadAt(-6.85) + 0.9, 46, roadAt(46) + 0.9];
  const dir = [fx1 - fx0, fz1 - fz0];
  const len = Math.hypot(...dir);
  const yaw = Math.round((Math.atan2(-dir[1], dir[0]) * 1800) / Math.PI) / 10;
  for (let i = 0, t = 0; t + 3.0 <= len; i++, t += 3.12) {
    const m = (t + 1.5) / len;
    put('steel-bar-fence', fx0 + dir[0] * m, fz0 + dir[1] * m, `fence-${i + 1}`, yaw);
  }
  // the entrance under the marina's sign, between the office and the fence
  for (const [j, x] of [-14.4, -8.7].entries())
    out.push(
      ided(`marina-sign-post-${j + 1}`, box(x - 0.15, -15.55, x + 0.15, -15.25, 0, 4.6, L.blue)),
    );
  out.push(ided('marina-sign-board', drawn(-14.25, -15.47, -8.85, -15.33, 3.5, 4.4, L.sign)));
  // the name sized to the board, a margin clear of the posts each end, centered up and down
  const text = 'EAST BASIN MARINA';
  const cell = Math.floor(((-8.85 - -14.25 - 0.6) / textLength(text, 1)) * 1000) / 1000;
  const textY = Math.round(((3.5 + 4.4) / 2 - (5 * cell) / 2) * 100) / 100;
  for (const [s, zf] of [
    [-1, -15.47],
    [1, -15.33],
  ])
    paint(text, { at: [-11.55, textY, zf], out: [0, s], cell, color: L.white, off: 0.01 }).forEach(
      (b, j) => out.push(ided(`marina-sign-letter-${s > 0 ? 'n' : 's'}-${j + 1}`, b)),
    );

  out.push(...marinaOutside({ nodes: out }));
  return out;
}

/** The outside's dressing, from the walls the builder made (docs/exteriors.md). */
function marinaOutside({ nodes }) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `marina-ext-${name}-${++k}`, ...node });
  const skin = faceSkin(put);
  const L = MARINA_LOOK;
  const faceAt = (f, u, y, off) => {
    const c = f.c + f.s * (f.t / 2 + off);
    return f.alongZ ? [c, y, u] : [u, y, c];
  };
  const outN = (f) => (f.alongZ ? [f.s, 0] : [0, f.s]);
  const board = (f, text, u, y, cell, back, fore) => {
    const len = textLength(text, cell);
    skin(
      f,
      u - len / 2 - 0.3,
      u + len / 2 + 0.3,
      y - 0.15,
      y + 5 * cell + 0.15,
      0.05,
      back,
      'board',
    );
    paint(text, { at: faceAt(f, u, y, 0.05), out: outN(f), cell, color: fore, off: 0 }).forEach(
      (b) => put(b, 'letter'),
    );
  };

  // the office: a blue band at the floor line, blue trims round the openings, a slate plinth
  for (const f of outsideFaces(nodes, MARINA_ROOMS.office, [L.white])) {
    const fs = { ...f, ops: f.ops.filter((o) => o.b > f.a && o.a < f.b) };
    if (fs.yb < 0.1) {
      for (const [a, b] of less(
        [fs.a, fs.b],
        opsIn(fs, 0, 0.5).map((o) => [o.a, o.b]),
      ))
        skin(fs, a, b, 0, 0.5, 0.03, L.slate, 'plinth');
      if (fs.yt >= G - 0.05) skin(fs, fs.a, fs.b, G - 0.25, G + 0.05, 0.05, L.blue, 'band');
    }
    for (const o of fs.ops) {
      if (o.top > G - 0.3 && o.bottom < G - 0.3) continue;
      skin(fs, o.a - 0.08, o.a, Math.max(o.bottom, 0.5), o.top, 0.04, L.blue, 'trim');
      skin(fs, o.b, o.b + 0.08, Math.max(o.bottom, 0.5), o.top, 0.04, L.blue, 'trim');
      skin(fs, o.a - 0.08, o.b + 0.08, o.top, o.top + 0.08, 0.04, L.blue, 'trim');
    }
    // CHANDLERY over its door to the road
    if (!fs.alongZ && fs.s < 0 && fs.yb < 0.1 && fs.a < -24 && fs.b > -26)
      board(fs, 'CHANDLERY', -25, 2.45, 0.06, L.blue, L.white);
  }
  // the shed: profiled sheeting's ribs, its name over the big door to the yard, the water
  // doors drawn shut on its south gable
  for (const f of outsideFaces(nodes, MARINA_ROOMS.shed, [L.shed])) {
    const fs = { ...f, ops: f.ops.filter((o) => o.b > f.a && o.a < f.b) };
    for (let u = fs.a + 0.4; u < fs.b - 0.2; u += 0.9) {
      const over = fs.ops.filter((o) => u > o.a - 0.06 && u < o.b + 0.06);
      if (over.length) {
        const top = Math.max(...over.map((o) => o.top));
        const bot = Math.min(...over.map((o) => o.bottom));
        if (bot > 0.3) skin(fs, u - 0.04, u + 0.04, fs.yb, bot, 0.05, L.rib, 'rib');
        skin(fs, u - 0.04, u + 0.04, top, fs.yt, 0.05, L.rib, 'rib');
      } else skin(fs, u - 0.04, u + 0.04, fs.yb, fs.yt, 0.05, L.rib, 'rib');
    }
    const big = fs.ops.find((o) => o.w >= 5);
    if (big && !fs.alongZ && fs.s < 0)
      board(fs, 'EAST BASIN MARINA', big.at, big.top + 0.35, 0.09, L.sign, L.white);
    if (!fs.alongZ && fs.s > 0) {
      // the water doors: two leaves and their track, drawn on the south wall
      const mid = (fs.a + fs.b) / 2;
      skin(fs, mid - 4, mid + 4, fs.yb, fs.yb + 5, 0.07, L.white, 'water-door');
      skin(fs, mid - 0.04, mid + 0.04, fs.yb, fs.yb + 5, 0.09, L.steel, 'water-door-joint');
      skin(fs, mid - 4.2, mid + 4.2, fs.yb + 5, fs.yb + 5.2, 0.12, L.steel, 'water-door-track');
    }
  }
  // the office's chimney-less ridge gets a flagpole by the entrance instead: the club's flag
  put(box(-13.4, -13.6, -13.25, -13.45, 0, 7.5, L.white), 'flagpole');
  put(drawn(-13.3, -13.56, -11.9, -13.5, 6.4, 7.3, L.blue), 'flag');
  return out;
}

/** Where the marina's frame sits in the map, and its turn. */
export const MARINA_AT = { pos: [545, 0, 278], yaw: -20 };
