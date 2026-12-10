// The depot keeper's cottage by the ring road, outside the Fuel Depot's north wall, used by
// gen-port.mjs. In its own frame (x along the road, z across it, the road on +z, the garden
// on +x). The depot's wall stands too close behind for anyone to walk there, so nothing opens
// on that side: the second way out is the garden door, in the +x gable.
//
// - From the garden end: the kitchen, the living room, the hall (the front door), then the
//   bedroom and the bathroom, joined so neither is a dead end. The doorways are staggered, so
//   no line runs the length of the house.
// - The garden: a picket fence with a gate to the road, the washing between the gate and the
//   garden door, the log store in the corner by the depot's wall.
//
// Its look: cream-painted brick over a brick base, a steep slate roof, one brick chimney,
// dark green doors and windows. The eaves are short: the depot's barbed wire leans out behind.
import { buildingKit } from './mapkit/building.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { FLOOR_TOP, roomWalls } from './mapkit/rooms.mjs';

const ID = 'keeper-house';
const H = 3;
// Wall lines, garden end to far end; front and back.
const [GARDEN, KIT, LIV, BED, END] = [5.95, 2.125, -1.375, -2.875, -5.95];
const [FRONT, BACK, BATH] = [2.85, -3.25, -0.975];
const L = {
  wall: '#d9d0bd',
  inside: '#c9c2b2',
  brick: '#7d4a3c',
  brickDark: '#643a30',
  roof: '#4c545b',
  ridge: '#3f464c',
  green: '#2e4a3a',
  floor: '#7d6a52',
  stone: '#8c8780',
  soot: '#2b2826',
  timber: '#6b5138',
  soil: '#4a3b2c',
  leaf: '#5c7040',
  path: '#8f8a7e',
};

const ROOMS = [
  { r: [KIT, BACK, GARDEN, FRONT], yb: 0, yt: H },
  { r: [LIV, BACK, KIT, FRONT], yb: 0, yt: H },
  { r: [BED, BACK, LIV, FRONT], yb: 0, yt: H },
  { r: [END, BATH, BED, FRONT], yb: 0, yt: H },
  { r: [END, BACK, BED, BATH], yb: 0, yt: H },
];

export function keeperHouse({ C }) {
  const n = [];
  const add = (id, node) => n.push({ id: `${ID}-${id}`, ...node });
  const put = (id, name, x, z, yaw = 0) =>
    n.push(prefab(name, x, z, { id: `${ID}-${id}`, ...(yaw ? { yaw } : {}) }));
  const door = (name, color = L.timber) => ({ color, name });
  const win = (axis, c, at, w) => ({ axis, c, at, w, y: 1, h: 1.2, glass: C['ship-glass'] });
  n.push(
    ...roomWalls({
      floor: L.floor,
      rooms: ROOMS,
      openings: [
        { axis: 'x', c: FRONT, at: -2.125, w: 1, y: 0, h: 2.1, door: door('House front', L.green) },
        {
          axis: 'z',
          c: GARDEN,
          at: -1.55,
          w: 1,
          y: 0,
          h: 2.1,
          door: door('House garden', L.green),
        },
        { axis: 'z', c: KIT, at: 0, w: 1.1, y: 0, h: 2.1 },
        { axis: 'z', c: LIV, at: -2.05, w: 1.4, y: 0, h: 2.1 },
        { axis: 'z', c: BED, at: 0.35, w: 1, y: 0, h: 2.1, door: door('House bedroom') },
        { axis: 'z', c: BED, at: -2.3, w: 0.9, y: 0, h: 2.1, door: door('House bathroom') },
        { axis: 'x', c: BATH, at: -3.5, w: 0.9, y: 0, h: 2.1 },
        win('x', FRONT, 4.2, 1.6),
        win('x', FRONT, 0.45, 1.8),
        win('x', FRONT, -3.95, 1.1),
        win('z', GARDEN, 1.1, 1.4),
        win('z', END, 0.3, 1),
      ],
      inside: L.inside,
      outside: L.wall,
    }),
  );

  // ---------------------------------------------------------------- the rooms
  put('kitchen', 'kitchen-run', 3.5, -2.82);
  put('fridge', 'fridge-v2', 2.9, -1.12, 90);
  put('table', 'table-and-chairs', 4.2, 1.1);
  put('bookcase', 'bookcase-tall', -1.03, 1.15, 90);
  put('couch', 'couch', 0.5, 1.0, 180);
  put('coffee-table', 'coffee-table', 0.4, 0);
  put('tv', 'tv-unit', 1.77, -1.75, -90);
  put('hall-table', 'nightstand', -2.125, -2.9);
  put('bed', 'bed-double', -4.72, 1.83, 90);
  put('wardrobe', 'wardrobe', -4.88, -0.55);
  put('nightstand', 'nightstand', -5.6, 0.6, 90);
  put('basin', 'wash-basin', -4.2, -3.14);
  put('toilet', 'toilet', -4.74, -2.77);
  put('bath', 'bathtub', -5.43, -2.1);
  // the fireplace: brick breast with its hearth, a mantel, the sooty opening
  const [fx, fb] = [0.2, BACK + 0.1];
  add('breast-a', box(fx - 0.75, fb, fx - 0.4, fb + 0.45, 0, 1.1, L.brick));
  add('breast-b', box(fx + 0.4, fb, fx + 0.75, fb + 0.45, 0, 1.1, L.brick));
  add('breast-back', box(fx - 0.4, fb, fx + 0.4, fb + 0.12, 0, 1.1, L.soot));
  add('breast-top', box(fx - 0.75, fb, fx + 0.75, fb + 0.45, 1.1, H, L.brick));
  add('mantel', drawn(fx - 0.85, fb, fx + 0.85, fb + 0.55, 1.2, 1.28, L.timber));
  add('hearth', box(fx - 0.8, fb + 0.45, fx + 0.8, fb + 0.75, 0, 0.1, L.stone));
  for (const [k, z] of [0.2, 0.32].entries())
    add(`log-${k + 1}`, drawn(fx - 0.3, fb + z, fx + 0.3, fb + z + 0.1, FLOOR_TOP, 0.16, L.timber));

  // ---------------------------------------------------------------- the roof
  const [x0, x1, z0, z1] = [END - 0.1, GARDEN + 0.1, BACK - 0.1, FRONT + 0.1];
  add('ceiling', box(x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, H, H + 0.12, L.inside));
  const { roof } = buildingKit({ C: {} });
  const EAVE = 3.3;
  const r = roof(`${ID}-roof`, x0, x1, z0 + 0.25, z1 - 0.25, EAVE, 30, {
    roof: L.roof,
    gable: L.wall,
  });
  n.push(...r.nodes);
  const zc = (z0 + z1) / 2;
  add('ridge', drawn(x0 - 0.32, zc - 0.12, x1 + 0.32, zc + 0.12, r.ridge, r.ridge + 0.12, L.ridge));
  // the walls' heads up to the roof: the long sides under the slope, the gable ends
  add('plate-front', box(x0, z1 - 0.2, x1, z1, H, 3.07, L.wall));
  add('plate-back', box(x0, z0, x1, z0 + 0.2, H, 3.07, L.wall));
  add('plate-garden', box(x1 - 0.2, z0 + 0.25, x1, z1 - 0.25, H, EAVE - 0.08, L.wall));
  add('plate-end', box(x0, z0 + 0.25, x0 + 0.2, z1 - 0.25, H, EAVE - 0.08, L.wall));
  // bargeboards up each gable
  const t = Math.tan(Math.PI / 6);
  const eaveZ = (z1 - z0) / 2 + 0.15;
  for (const [end, x] of [
    ['garden', x1 + 0.32],
    ['end', x0 - 0.32],
  ])
    for (const s of [-1, 1])
      add(
        `barge-${end}-${s < 0 ? 'back' : 'front'}`,
        along(
          [x, r.ridge - eaveZ * t - 0.04, zc + s * eaveZ],
          [x, r.ridge - 0.04, zc],
          0.05,
          0.24,
          L.green,
        ),
      );
  // the chimney over the fireplace, drawn: it goes through the roof, out of reach
  add('stack', drawn(fx - 0.45, BACK + 0.25, fx + 0.45, BACK + 0.85, H + 0.12, 6.1, L.brick));
  add('stack-band', drawn(fx - 0.5, BACK + 0.2, fx + 0.5, BACK + 0.9, 5.9, 6.0, L.brickDark));
  add('stack-cap', drawn(fx - 0.52, BACK + 0.18, fx + 0.52, BACK + 0.92, 6.1, 6.18, L.stone));
  for (const [k, x] of [fx - 0.22, fx + 0.22].entries())
    add(`pot-${k + 1}`, drawn(x - 0.11, BACK + 0.44, x + 0.11, BACK + 0.66, 6.18, 6.5, '#a0603f'));

  // ---------------------------------------------------------------- the outside
  const d = dresser({ id: ID, nodes: n, rooms: ROOMS, colors: [L.wall] });
  for (const f of d.faces) {
    d.cover(f, 0, 0.5, 0.04, L.brick, 'base');
    d.cover(f, 0.5, 0.56, 0.06, L.stone, 'course');
    d.trims(f, { color: L.green, sill: L.stone });
    d.bars(f, { color: L.green });
  }
  d.corners(cornersOf([x0, z0, x1, z1]), 0, H, L.brick);
  // a slate hood on brackets over each door, and its step
  d.put(drawn(-2.85, z1, -1.4, z1 + 0.5, 2.3, 2.4, L.roof), 'hood');
  d.put(drawn(x1, -2.25, x1 + 0.6, -0.85, 2.3, 2.4, L.roof), 'hood');
  for (const x of [-2.75, -1.58])
    d.put(drawn(x, z1, x + 0.08, z1 + 0.4, 2.22, 2.3, L.green), 'bracket');
  for (const z of [-2.18, -1.0])
    d.put(drawn(x1, z, x1 + 0.5, z + 0.08, 2.22, 2.3, L.green), 'bracket');
  d.put(box(-2.75, z1 + 0.07, -1.5, z1 + 0.36, 0, 0.12, L.stone), 'step');
  d.put(box(x1 + 0.07, -2.2, x1 + 0.6, -0.9, 0, 0.12, L.stone), 'step');
  return [...n, ...d.out];
}

/** The garden, in the cottage's frame. */
export function keeperGarden() {
  const n = [];
  let k = 0;
  const add = (name, node) => n.push({ id: `keeper-garden-${name}-${++k}`, ...node });
  const put = (name, x, z, yaw = 0) => add(name, prefab(name, x, z, yaw ? { yaw } : {}));
  // the fence: the gate and a panel to the road, two panels up the far side, to the log store
  put('picket-fence', 7.75, 3.12);
  put('picket-fence-gap', 10.85, 3.12, 180);
  put('picket-fence', 12.4, 1.5, 90);
  put('picket-fence', 12.4, -1.6, 90);
  put('woodshed', 10.25, -2.35);
  put('clothes-line', 9.8, 0.5);
  // the vegetable bed: boards, soil, two rows of greens
  const [bx0, bz0, bx1, bz1] = [6.9, 1.9, 8.7, 2.7];
  add('bed', box(bx0, bz0, bx1, bz1, 0, 0.4, L.timber));
  add('soil', drawn(bx0 + 0.08, bz0 + 0.08, bx1 - 0.08, bz1 - 0.08, 0.4, 0.42, L.soil));
  for (const z of [2.1, 2.5])
    for (const [i, x] of [7.15, 7.6, 8.05, 8.45].entries())
      add(
        'greens',
        drawn(x - 0.12, z - 0.1, x + 0.12, z + 0.1, 0.42, 0.58 + (i % 2) * 0.1, L.leaf),
      );
  // stepping stones from the gate, round the washing to the garden door
  for (const [x, z] of [
    [10.7, 2.3],
    [9.9, 1.7],
    [9.1, 1.4],
    [8.2, 1.35],
    [7.3, 0.7],
    [7.0, -0.1],
    [7.1, -0.9],
  ])
    add('stone', drawn(x - 0.3, z - 0.25, x + 0.3, z + 0.25, 0, 0.03, L.path));
  return n;
}
