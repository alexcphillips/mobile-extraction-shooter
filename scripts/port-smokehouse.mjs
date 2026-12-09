// The fish smokehouse on the Back Lane (the user's pick: the lot was a scrap yard, which the
// lockup court's compound already is), used by gen-port.mjs. A fish merchant's smokehouse,
// the only place on the map that deals in fish. In its own frame (x along the road, z across
// it, the road on +z, origin the lot's middle), on the scrap yard's 20 × 14 m lot:
//
// - The shop (front west): the counter, the display case, the chest freezer, the price board; the door to the road, the shop
//   window; a door through to the packing room.
// - The packing room (behind it): the filleting tables, fish boxes, the scale; a stair up the
//   west wall to the loft, a wide door to the yard, a door into the first kiln.
// - The loft over it: the box and wood store, its hoist door over the yard a drop under the
//   limit, so upstairs has two ways down.
// - The kilns (two walk-in brick smoke kilns in a row at the back of the yard): the first
//   opens from the packing room and the yard, a way through; the second only from the yard,
//   a dead end on purpose (a loot spot for the user). Their chimneys are the landmark.
// - The yard (east and front): a brick wall round it, the gate to the road, a gap at the back
//   to the lane behind; the insulated van, the woodshed for the oak, the ice machine, fish
//   boxes.
//
// Its own look, not the welding or tire shops' next door: tarred black weatherboard with
// white trim, sooty brick kilns, a deep green shopfront. The roofs and chimneys collide and
// are out of reach; what looks structural collides; the rest is drawn.
import { buildingKit } from './mapkit/building.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './mapkit/faces.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { FLOOR_TOP, roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.2; // the ground floor's ceiling, the loft's floor (the hoist door's drop)
const LOFT = 5.8;
const KILN = G; // the kilns' roof: the loft's floor, so their shared wall has one height
export const SMOKE_LOOK = {
  wash: '#cfc8b8', // the walls' own color: whitewash inside, tarred over outside
  tar: '#2b2a28',
  board: '#3a3835',
  white: '#e8e6e0',
  green: '#2f4a3a',
  cream: '#ddd6c4',
  brick: '#6e3e30',
  soot: '#2f2a28',
  roof: '#3e4246',
  yard: '#77736b',
  steel: '#3d4148',
};

/** The smokehouse's rooms (its outside's dressing reads them). */
export const SMOKE_ROOMS = [
  { r: [-10, 2, -3.5, 7], yb: 0, yt: G }, // shop
  { r: [-10, -7, -1, 2], yb: 0, yt: G }, // packing room
  { r: [-10, -7, -1, 2], yb: G, yt: LOFT }, // loft
  { r: [-1, -7, 3, -2.5], yb: 0, yt: KILN }, // kiln 1
  { r: [3, -7, 7, -2.5], yb: 0, yt: KILN }, // kiln 2
];

export function smokehouse({ C, id }) {
  const out = [];
  const L = SMOKE_LOOK;
  const door = (name) => ({ color: C.fence, name });
  const glass = C['ship-glass'];
  const put = (name, x, z, pid, yaw = 0, y = 0, extra = {}) =>
    out.push(prefab(name, x, z, { id: `${id}-${pid}`, ...(yaw ? { yaw } : {}), ...extra }, y));

  out.push(
    ...roomWalls({
      floor: '#8a8478',
      rooms: SMOKE_ROOMS,
      openings: [
        // the shop: its door and window to the road, the door through to the packing room
        { axis: 'x', c: 7, at: -8, w: 1.1, y: 0, h: 2.2, door: door('Smokehouse shop') },
        { axis: 'x', c: 7, at: -5.4, w: 2.4, y: 0.8, h: 1.5, glass },
        { axis: 'x', c: 2, at: -5.5, w: 1, y: 0, h: 2.1, door: door('Smokehouse counter') },
        // the packing room: the wide door to the yard, the door into the first kiln, windows
        { axis: 'z', c: -1, at: 0.2, w: 1.6, y: 0, h: 2.3, door: door('Smokehouse yard') },
        { axis: 'z', c: -1, at: -5, w: 1, y: 0, h: 2.1, door: door('Kiln 1 back') },
        { axis: 'x', c: -7, at: -5.5, w: 1.6, y: 1.2, h: 1, glass },
        { axis: 'z', c: -10, at: -2, w: 1.4, y: 1.2, h: 1, glass },
        // the loft: the hoist door over the yard (no leaf: it stands open), windows
        { axis: 'z', c: -1, at: 0.6, w: 1.2, y: G, h: 2 },
        { axis: 'x', c: 2, at: -7.5, w: 1.2, y: G + 0.9, h: 1, glass },
        { axis: 'x', c: -7, at: -3.5, w: 1.6, y: G + 0.8, h: 1, glass },
        // the kilns: each a door to the yard
        { axis: 'x', c: -2.5, at: 1, w: 1.3, y: 0, h: 2.2, door: door('Kiln 1') },
        { axis: 'x', c: -2.5, at: 5, w: 1.3, y: 0, h: 2.2, door: door('Kiln 2') },
      ],
      inside: '#8a8478',
      outside: L.wash,
    }),
  );
  // the loft's floor, its hole over the stair; the flat roofs; the stair and its rails
  out.push(
    ...union([[-10, -7, -1, 2]], [[-10, -5.6, -8.65, -0.4]], G - 0.2, G, '#6b5a48').map((b, k) =>
      ided(`${id}-loft-floor-${k + 1}`, b),
    ),
  );
  out.push(ided(`${id}-shop-roof`, box(-10.1, 2.1, -3.4, 7.15, G, G + 0.2, L.roof)));
  out.push(ided(`${id}-kiln-roof`, box(-0.9, -7.1, 7.1, -2.4, KILN, KILN + 0.2, L.soot)));
  out.push({
    type: 'stairs',
    id: `${id}-loft-stairs`,
    color: L.steel,
    pos: [-9.3, 0, -3.0],
    yaw: 180,
    size: [1.2, G, 5.2],
    thickness: 0.2,
  });
  out.push(...railing(`${id}-loft-stairs-rail`, [-8.62, -0.4], [-8.62, -5.6], 0, L.steel, G));
  out.push(...railing(`${id}-loft-rail`, [-8.6, -5.5], [-8.6, -0.35], G, L.steel));
  out.push(...railing(`${id}-loft-rail-s`, [-9.9, -0.35], [-8.65, -0.35], G, L.steel));
  const { roof } = buildingKit({ C: {} });
  const r = roof(`${id}-roof`, -10.1, -0.9, -7.1, 2.1, LOFT, 30, { roof: L.roof, gable: L.tar });
  out.push(...r.nodes);

  // ---------------------------------------------------------------- the shop
  put('shop-counter', -6.2, 4.0, 'counter');
  put('display-case', -8.75, 4.0, 'display');
  put('fridge-v2', -4.35, 2.8, 'shop-fridge');
  put('retail-wall-shelf', -3.88, 5.1, 'shop-shelf', -90);
  // the chest freezer by the door for the frozen packs, the price board over the counter
  put('chest-freezer', -9.5, 6.0, 'shop-freezer', 90);
  put('menu-board', -8.0, 2.11, 'menu', 0, 1.75);

  // ---------------------------------------------------------------- the packing room
  put('filleting-table', -5.5, -6.45, 'fillet-1');
  put('filleting-table', -5.0, -3.0, 'fillet-2', 90);
  put('fish-box-stack', -2.0, -6.2, 'boxes-1');
  put('fish-box-stack', -3.3, -6.2, 'boxes-2');
  put('platform-scale', -2.0, -2.0, 'scale', -90);
  put('ibc-tote', -7.4, -6.3, 'brine');
  put('metal-shelving', -7.6, 1.6, 'packing-shelf', 180);

  // ---------------------------------------------------------------- the loft
  put('wood-pallet-boxes', -6.0, -6.0, 'loft-boxes-1', 0, G);
  put('fish-box-stack', -3.0, -6.1, 'loft-boxes-2', 0, G);
  put('fish-box-stack', -4.3, -6.1, 'loft-boxes-3', 0, G);
  put('sack-pallet', -3.0, 1.3, 'loft-chips', 0, G);
  put('metal-shelving', -6.5, 1.6, 'loft-shelf', 180, G);
  put('log-pile', -5.0, -3.5, 'loft-logs', 0, G);

  // ---------------------------------------------------------------- the kilns
  for (const [k, [x0, t1, t2]] of [
    [-1, 1.2, 2.3],
    [3, 4.1, 5.9],
  ].entries()) {
    // the hearth at the back, the trolleys on smoke
    out.push(ided(`${id}-hearth-${k + 1}`, box(x0 + 0.6, -6.85, x0 + 3.4, -6.2, 0, 0.4, L.brick)));
    out.push(
      ided(`${id}-embers-${k + 1}`, drawn(x0 + 0.8, -6.8, x0 + 3.2, -6.3, 0.4, 0.43, '#5a2a1e')),
    );
    put('smoking-trolley', t1, -5.4, `kiln-${k + 1}-trolley-1`);
    put('smoking-trolley', t2, -5.4, `kiln-${k + 1}-trolley-2`);
  }
  put('smoking-trolley', 6.3, -3.6, 'kiln-2-trolley-3', 90);

  // ---------------------------------------------------------------- the yard
  // its surface round the buildings; its brick wall, the gate to the road, the back gap
  out.push(
    ...union(
      [[-10, -7, 10, 7]],
      [
        [-10, 2, -3.5, 7],
        [-10, -7, -1, 2],
        [-1, -7, 7, -2.5],
      ].map(([x0, z0, x1, z1]) => [x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15]),
      0,
      FLOOR_TOP,
      L.yard,
      { collide: false },
    ).map((b, k) => ided(`${id}-yard-${k + 1}`, b)),
  );
  const wall = (name, x0, z0, x1, z1) => {
    out.push(ided(`${id}-wall-${name}`, box(x0, z0, x1, z1, 0, 1.8, L.brick)));
    out.push(
      ided(
        `${id}-wall-${name}-coping`,
        drawn(x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04, 1.8, 1.88, '#8c8780'),
      ),
    );
  };
  wall('front-1', -3.35, 6.8, 1.8, 7.05);
  wall('front-2', 5.2, 6.8, 10.0, 7.05);
  wall('east', 9.75, -7.0, 10.0, 6.8);
  wall('back', 7.1, -7.0, 7.9, -6.75);
  for (const [k, x] of [2.0, 5.0].entries())
    out.push(ided(`${id}-gatepost-${k + 1}`, box(x - 0.2, 6.75, x + 0.2, 7.1, 0, 2.2, L.brick)));
  // the van in from the gate, the woodshed for the oak, the ice machine, boxes
  put('box-van', 7.7, 2.2, 'van', 0, 0, { colors: { paint: L.white, stripe: L.green } });
  put('woodshed', -1.0, 5.2, 'woodshed', 180);
  put('ice-machine', 9.05, -4.3, 'ice', -90);
  put('fish-box-stack', 1.6, 0.6, 'yard-boxes-1');
  put('fish-box-stack', 2.9, 0.6, 'yard-boxes-2');
  put('fish-box-stack', 4.6, 3.6, 'yard-boxes-3', 90);

  out.push(...smokehouseOutside({ id, nodes: out }));
  return out;
}

/** The outside's dressing, from the walls the builder made (docs/exteriors.md). */
function smokehouseOutside({ id, nodes }) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `${id}-ext-${name}-${++k}`, ...node });
  const skin = faceSkin(put);
  const L = SMOKE_LOOK;
  const faceAt = (f, u, y, off) => {
    const c = f.c + f.s * (f.t / 2 + off);
    return f.alongZ ? [c, y, u] : [u, y, c];
  };
  const outN = (f) => (f.alongZ ? [f.s, 0] : [0, f.s]);
  const letters = (f, text, u, y, cell, color, off) =>
    paint(text, { at: faceAt(f, u, y, off), out: outN(f), cell, color, off: 0 }).forEach((b) =>
      put(b, 'letter'),
    );
  const isKiln = (f) =>
    f.yb < 0.1 && (f.alongZ ? f.c > -1.5 && f.b <= -2.4 : f.a >= -1.1 && f.c <= -2.4);
  // a face's stretches, the back wall's split where the kilns start (it runs the whole way),
  // each with only the openings in it
  const stretches = outsideFaces(nodes, SMOKE_ROOMS, [L.wash]).flatMap((f) =>
    (!f.alongZ && f.yb < 0.1 && f.c <= -2.4 && f.a < -1 && f.b > -1
      ? [
          { ...f, b: -1 },
          { ...f, a: -1 },
        ]
      : [f]
    ).map((g) => ({ ...g, ops: g.ops.filter((o) => o.b > g.a && o.a < g.b) })),
  );

  for (const f of stretches) {
    if (isKiln(f)) {
      // sooty brick: the brick skin, its soot band at the top, a lintel over each door
      for (const [p, q] of less(
        [f.a, f.b],
        opsIn(f, 0, f.yt).map((o) => [o.a, o.b]),
      ))
        skin(f, p, q, 0, f.yt, 0.03, L.brick, 'brick');
      for (const o of f.ops.filter((q) => q.bottom < 0.1)) {
        skin(f, o.a, o.b, o.top, f.yt, 0.03, L.brick, 'brick');
        skin(f, o.a - 0.2, o.b + 0.2, o.top, o.top + 0.25, 0.06, '#8c8780', 'lintel');
      }
      skin(f, f.a, f.b, f.yt - 0.7, f.yt, 0.05, L.soot, 'soot');
      continue;
    }
    // tarred weatherboard: the tar cut round every opening band by band, its laps every
    // 0.4 m; white trim round the openings
    const cuts = [...new Set([f.yb, f.yt, ...f.ops.flatMap((o) => [o.bottom, o.top])])]
      .filter((y) => y >= f.yb && y <= f.yt)
      .sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const holes = opsIn(f, cuts[i] + 0.01, cuts[i + 1] - 0.01).map((o) => [o.a, o.b]);
      for (const [p, q] of less([f.a, f.b], holes))
        skin(f, p, q, cuts[i], cuts[i + 1], 0.02, L.tar, 'tar');
    }
    for (let y = 0.4; y < f.yt - f.yb - 0.1; y += 0.4) {
      const yy = f.yb + y;
      const holes = opsIn(f, yy - 0.03, yy + 0.03).map((o) => [o.a - 0.08, o.b + 0.08]);
      for (const [p, q] of less([f.a, f.b], holes))
        skin(f, p, q, yy - 0.03, yy, 0.04, L.board, 'lap');
    }
    for (const o of f.ops) {
      skin(f, o.a - 0.08, o.a, o.bottom, o.top, 0.05, L.white, 'trim');
      skin(f, o.b, o.b + 0.08, o.bottom, o.top, 0.05, L.white, 'trim');
      skin(f, o.a - 0.08, o.b + 0.08, o.top, o.top + 0.08, 0.05, L.white, 'trim');
      if (o.bottom > 0.3)
        skin(f, o.a - 0.12, o.b + 0.12, o.bottom - 0.08, o.bottom, 0.08, L.white, 'sill');
    }
  }
  const faces = outsideFaces(nodes, SMOKE_ROOMS, [L.wash]);
  // the kilns' outer corners, brick round the walls' ends
  for (const z of [-7, -2.5])
    put(drawn(6.87, z - 0.13, 7.13, z + 0.13, 0, KILN, L.brick), 'corner');
  // the shopfront: the green fascia over the door and window, FRESH FISH on it
  const front = faces.find((f) => !f.alongZ && f.s > 0 && f.c > 6);
  if (front) {
    skin(front, -9.9, -3.6, 2.45, 3.05, 0.09, L.green, 'fascia');
    letters(front, 'FRESH FISH', -6.75, 2.6, 0.07, L.cream, 0.09);
    skin(front, -6.6, -4.2, 0, 0.72, 0.05, L.green, 'stallriser');
  }
  // the loft's gable to the road, over the shop's roof: SMOKEHOUSE painted on the boards
  const gable = faces.find((f) => !f.alongZ && f.s > 0 && f.yb > 1 && Math.abs(f.c - 2) < 0.3);
  if (gable) letters(gable, 'SMOKEHOUSE', -4.0, 4.65, 0.09, L.white, 0.04);
  // the hoist beam out over the loft's door, its block
  put(drawn(-0.88, 0.5, 0.2, 0.7, G + 2.3, G + 2.5, L.steel), 'hoist-beam');
  put(drawn(-0.05, 0.53, 0.15, 0.67, G + 1.9, G + 2.3, L.steel), 'hoist-block');
  // the kilns' chimneys: brick stacks with louvred caps, out of reach
  for (const x of [1, 5]) {
    put(box(x - 0.45, -6.6, x + 0.45, -5.7, KILN + 0.2, KILN + 3.4, L.brick), 'stack');
    put(drawn(x - 0.5, -6.65, x + 0.5, -5.65, KILN + 3.1, KILN + 3.25, '#8c8780'), 'stack-band');
    for (const y of [KILN + 3.4, KILN + 3.65])
      put(drawn(x - 0.35, -6.5, x + 0.35, -5.8, y, y + 0.12, L.soot), 'louver');
    for (const [dx, dz] of [
      [-0.4, -6.55],
      [0.33, -6.55],
      [-0.4, -5.82],
      [0.33, -5.82],
    ])
      put(
        drawn(x + dx, dz, x + dx + 0.07, dz + 0.07, KILN + 3.4, KILN + 3.8, L.brick),
        'stack-post',
      );
    put(box(x - 0.55, -6.7, x + 0.55, -5.6, KILN + 3.8, KILN + 3.9, L.soot), 'stack-cap');
  }
  return out;
}
