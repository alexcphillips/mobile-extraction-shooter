// Calder's supermarket (CA-5), built for scripts/gen-calder.mjs: the ground floor of an
// apartment block (docs/features/maps/calder.md → Supermarket). The army used it as the aid
// depot: pallets and a queue fill the floor by the loading dock, with the aisles, checkouts
// and street doors toward East Avenue. The staff strip runs down the Service Alley side.
// Everything above the store is a sealed mass. Map meters.
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const C = {
  tile: '#4f6f5f',
  base: '#39443f',
  inside: '#a8aaa2',
  floor: '#c3c2ba',
  ceiling: '#d0d0ca',
  brick: '#8a6655',
  trim: '#b5a893',
  window: '#39434c',
  curtain: '#8f8a7c',
  awning: '#a8443a',
  sign: '#e9e3d0',
  iron: '#33383b',
  glass: '#c2cdc8',
};
const FOOT = [228, 84, 258, 130];
const FLATS = [230, 86, 254, 116];
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
export const R = {
  dock: [228, 84, 246, 94],
  cold: [246, 84, 258, 94],
  cash: [228, 94, 234, 104],
  staff: [228, 104, 234, 117],
  bakery: [228, 117, 234, 130],
  floor: [234, 94, 258, 130],
};

/** `street`: the block slab's top. */
export function market(street) {
  const F = street;
  const TOP = F + 4.6;
  const ROOF = 6.2;
  const TALL = 38;
  const id = (s) => `market-${s}`;
  const op = (axis, c, at, w, h = 2.4, extra = {}) => ({ axis, c, at, w, y: F, h, ...extra });
  const door = (axis, c, at) => op(axis, c, at, 1.4, 2.2, { door: { color: '#6f7a74' } });
  const win = (axis, c, at, w) => ({ axis, c, at, w, y: F + 1.2, h: 1.9, glass: C.glass });

  const spaces = Object.values(R).map((r) => ({ r, yb: F, yt: TOP }));
  const walls = roomWalls({
    rooms: spaces,
    openings: [
      // ways in: two bays, the street doors, the alley, the cut-through
      op('x', 84, 233, 4.2, 3.4),
      op('x', 84, 241, 4.2, 3.4),
      op('z', 258, 119, 4, 2.8),
      op('z', 258, 101, 2, 2.6),
      op('z', 228, 111, 1.8),
      op('x', 130, 243, 1.8),
      // inside
      op('x', 94, 239, 3, 3),
      op('x', 94, 252.4, 2, 2.6),
      op('z', 246, 90, 2, 2.6),
      door('x', 94, 231),
      door('x', 104, 231),
      op('x', 117, 231, 1.6),
      op('z', 234, 109, 2, 2.6),
      op('z', 234, 124.6, 3, 2.6),
      // the shop window
      ...[106, 111.4, 124.6].map((z) => win('z', 258, z, 3.6)),
      win('x', 130, 252, 4),
    ],
    inside: C.inside,
    outside: C.tile,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  const structure = [
    ...walls,
    ...wallTrims({ walls, spaces, ground: F, id: id('trim'), trim: C.base }),
    drawn(...out(FOOT, 0.1), F, F + 0.04, C.floor, { id: id('floor') }),
    box(...out(FOOT, 0.1), TOP, ROOF, C.tile, { id: id('roof') }),
    drawn(...out(FOOT, -0.1), TOP - 0.05, TOP, C.ceiling, { id: id('ceiling') }),
    // the flats' weight comes down through the shop in columns
    ...[
      [241, 100.6],
      [249.6, 100.6],
      [241, 116],
      [249.6, 116],
    ].map(([x, z], k) =>
      box(x - 0.4, z - 0.4, x + 0.4, z + 0.4, F, TOP, C.inside, { id: id(`column-${k + 1}`) }),
    ),
  ];

  // ------------------------------------------------------------ furniture (no loot: CA-7)
  const furniture = [];
  let fn = 0;
  const put = (name, x, z, yaw = 0, y = F) =>
    furniture.push(prefab(name, x, z, { id: id(`f${++fn}-${name}`), ...(yaw ? { yaw } : {}) }, y));
  // the aisles: five rows, their gaps stepped so no line runs north to south through them
  const ROWS = [
    [103.6, [237.4, 240.4, 246.6]],
    [107.8, [238.8, 244.6, 247.6]],
    [112, [237.2, 242.8, 245.8]],
    [119.6, [238, 241, 247]],
    [123.6, [239.6, 244.4, 247.4]],
  ];
  ROWS.forEach(([z, xs], k) =>
    xs.forEach((x, j) => put('supermarket-shelf', x, z, (j + k) % 2 ? 180 : 0)),
  );
  for (const z of [107.6, 111, 114.4, 122.6]) put('checkout-lane', 252.6, z, 90);
  put('shopping-trolley', 256.8, 115.6, 20);
  put('shopping-trolley', 255.6, 104.4, 100);
  put('shopping-trolley', 250.2, 121.4, 70);
  put('basket-stack', 257.3, 116.6);
  put('chest-freezer', 235.2, 114.9, 90);
  put('chest-freezer', 235.2, 116.5, 90);
  // stacked stock that ends the lanes along the staff wall and the shop front
  put('crate-pallet', 234.8, 106, 90);
  put('crate-pallet', 234.8, 121.4, 90);
  put('crate-pallet', 255, 109.2);
  put('crate-pallet', 256.2, 109.2);
  put('crate-pallet', 254.9, 125);
  // greengrocery at the south end
  put('produce-stand', 238.6, 127.2);
  put('produce-stand', 246.8, 127.4, 8);
  put('produce-stand', 252.2, 127);
  put('crate-pallet', 241.2, 128, 90);
  put('crate-pallet', 249.8, 126.6, 12);
  put('retail-wall-shelf', 256, 129.6, 180);
  // aid distribution: the queue, the tables, the pallets off the trucks
  put('folding-table-set', 244.8, 97.6, 180);
  put('folding-table-set', 248, 97.6, 180);
  put('registration-screen', 246.4, 99.4);
  put('velvet-rope', 253.6, 99.4, 90);
  put('velvet-rope', 255.4, 99.4, 90);
  put('sack-pallet', 236.2, 96.4);
  put('sack-pallet', 235.4, 99.6, 90);
  put('crate-pallet', 242.4, 99.4, 10);
  put('crate-pallet', 237.8, 101, 90);
  put('wood-pallet-boxes', 250.4, 95.2, 4);
  put('wood-pallet-boxes', 256.8, 96, 90);
  put('crate-pallet', 250.4, 104.6, 85);
  put('crate-pallet', 250.2, 118.4, 4);
  // dock: pallets in, one van never unloaded
  put('box-van', 241.2, 87.6, 180);
  put('crate-pallet', 229.2, 87, 90);
  put('crate-pallet', 229.2, 88.6, 90);
  put('wood-pallet-boxes', 236.6, 86);
  put('sack-pallet', 236.8, 91.4, 90);
  put('stock-cartons', 245, 92.8);
  put('metal-shelving', 234.4, 93.6, 180);
  put('metal-shelving', 244.9, 86.4, 90);
  // cold store
  put('frozen-pallet', 248.4, 85.6);
  put('frozen-pallet', 250, 85.6);
  put('frozen-pallet', 249.6, 89.4, 90);
  put('frozen-pallet', 256.8, 87, 90);
  put('frozen-pallet', 256.8, 88.6, 90);
  put('frozen-pallet', 254, 90.2, 6);
  put('metal-shelving', 247, 93.5, 180);
  // cash office, the staff's corridor, the bakery
  put('metal-desk', 229.2, 98, 90);
  put('office-chair', 230.4, 98, -90);
  put('cash-counting-table', 233.4, 97.4, -90);
  put('metal-shelving', 233.5, 100.8, 90);
  put('stock-cartons', 229, 106);
  put('water-cooler', 233.6, 105.4);
  put('metal-shelving', 233.5, 113, 90);
  put('metal-shelving', 228.5, 114.6, 90);
  put('kitchen-range', 228.8, 120.4, 90);
  put('kitchen-range', 228.8, 123.2, 90);
  put('prep-table', 231.6, 121, 90);
  put('steel-sink', 230, 129.5, 180);
  put('metal-shelving', 233.5, 119, 90);
  // the aid drop (the aid-depot quest), next in the row of aid tables and clear of the dock's
  // way in; last, so the pieces before it keep their numbered ids
  put('aid-drop', 241.6, 97.6);

  // ------------------------------------------------------------ outside
  const look = [];
  const [, z0, x1] = out(FOOT, 0.1);
  look.push(
    box(...out(FOOT, 0.3), ROOF, ROOF + 0.4, C.trim, { id: id('cornice') }),
    // the awning over the shop front, out of reach, and its sign
    box(x1, 103.6, x1 + 1.9, 127, 3.5, 3.75, C.awning, { id: id('awning') }),
    drawn(x1 + 1.9, 103.6, x1 + 1.95, 127, 3.2, 3.75, C.sign, { id: id('awning-edge') }),
    ...paint('MARKET', { at: [x1, 4.3, 115], out: [1, 0], cell: 0.3, color: C.sign }).map(
      (n, k) => ({ id: id(`sign-${k + 1}`), ...n }),
    ),
    ...[233, 241].map((x, k) =>
      drawn(x - 2.3, z0 - 0.12, x + 2.3, z0, F + 3.4, F + 3.9, C.iron, {
        id: id(`shutter-${k + 1}`),
      }),
    ),
    // the flats
    box(...FLATS, ROOF + 0.4, TALL, C.brick, { id: id('flats') }),
    box(...out(FLATS, 0.4), TALL, TALL + 0.7, C.trim, { id: id('flats-cornice') }),
    drawn(...out(FLATS, 0.15), 14.2, 14.5, C.trim, { id: id('flats-band') }),
    prefab(
      'water-tank-tower',
      236,
      92,
      {
        id: id('water-tank'),
        colors: { tank: '#7a5c44', 'tank-dark': '#614834', accent: '#614834' },
      },
      TALL + 0.72,
    ),
    box(244, 104, 250, 110, TALL + 0.7, TALL + 3.4, C.brick, { id: id('bulkhead') }),
  );
  let wn = 0;
  const [a0, b0, a1, b1] = FLATS;
  const pane = (axis, c, t, y, dir) => {
    const drawIn = (d0, d1, half, y0, y1, color) => {
      const [p, q] = dir > 0 ? [c + d0, c + d1] : [c - d1, c - d0];
      const extra = { id: id(`pane-${++wn}`) };
      look.push(
        axis === 'x'
          ? drawn(t - half, p, t + half, q, y0, y1, color, extra)
          : drawn(p, t - half, q, t + half, y0, y1, color, extra),
      );
    };
    drawIn(0, 0.06, 0.65, y, y + 1.9, wn % 5 === 2 ? C.curtain : C.window);
    drawIn(0, 0.2, 0.8, y - 0.18, y, C.trim);
  };
  for (let y = ROOF + 1.8; y + 2 < TALL - 0.6; y += 3.4) {
    if (y < 14.6 && y + 1.9 > 14.1) continue;
    for (let x = a0 + 2; x < a1 - 1; x += 3.3) {
      pane('x', b0, x, y, -1);
      pane('x', b1, x, y, 1);
    }
    for (let z = b0 + 2; z < b1 - 1; z += 3.7) {
      pane('z', a0, z, y, -1);
      pane('z', a1, z, y, 1);
    }
  }
  // a fire escape down the alley's face: drawn, its lowest landing far out of reach
  for (let y = 9.6, k = 0; y < TALL - 3; y += 6.8, k++)
    look.push(
      drawn(a0 - 1.1, 98, a0, 104, y, y + 0.08, C.iron, { id: id(`escape-${k}-deck`) }),
      drawn(a0 - 1.1, 98, a0 - 1.04, 104, y + 0.95, y + 1.02, C.iron, {
        id: id(`escape-${k}-rail`),
      }),
      drawn(a0 - 1.1, 97.96, a0, 98.02, y + 0.95, y + 1.02, C.iron, { id: id(`escape-${k}-end`) }),
    );

  return group('supermarket', [
    group('market-structure', structure),
    group('market-furniture', furniture),
    group('market-outside', look),
  ]);
}
