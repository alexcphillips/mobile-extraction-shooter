// Calder's parking garage (CA-4), built for scripts/gen-calder.mjs: the ground floor and
// deck 2 are enterable, the decks above a sealed mass, so there's no roof to perch on
// (docs/features/maps/calder.md → Parking garage). A ramp climbs the middle, a stair the
// north-east corner, and the bridge leaves deck 2 for the offices' west emergency stair.
// Walls stand only between bays, never across a drive aisle (the user's call): vans cut the
// aisles. Map meters.
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

/** Floor to floor: the garage's deck 2 and the offices' floor 2 are level. */
export const DECK = 3.6;
/** The bridge's clear width between the garage and the offices. */
export const BRIDGE = { x0: 134.1, x1: 139.9, z0: 214.2, z1: 216.5 };

const FOOT = [102, 206, 134, 258];
const C = {
  concrete: '#a29f96',
  inside: '#b3b0a8',
  dark: '#2f3236',
  floor: '#7d7c78',
  line: '#e0ddd2',
  ramp: '#8b8a85',
  column: '#c9a53a',
  steel: '#5d6166',
  glass: '#9fd0d8',
  blue: '#2f5f9a',
};
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
/** The ramp: its foot at the south, its top on deck 2; deck 2 is open over all of it. */
const RAMP = { x0: 115.5, x1: 120.5, top: 212, foot: 236, well: 236 };
/** The stair along the north wall, climbing east. */
const STAIR = { x0: 126.4, x1: 132.2, z0: 206.1, z1: 208.12, well: 126.4 };

/** `street`: the block slab's top. */
export function garage(street) {
  const F = street;
  const U = F + DECK;
  const CEIL = U - 0.3;
  const TOP = U + 3.2;
  const ROOF = 22;
  const id = (s) => `garage-${s}`;
  const nodes = [];

  const op = (axis, c, at, w, y, h) => ({ axis, c, at, w, y, h });
  // vent bands: over head height on the ground, a shooting slit too low to climb on deck 2
  const vent = (axis, c, at, w) => op(axis, c, at, w, F + 2.1, 0.8);
  const slit = (axis, c, at, w) => op(axis, c, at, w, U + 1.1, 0.6);
  const walls = roomWalls({
    rooms: [
      { r: FOOT, yb: F, yt: CEIL },
      { r: [125, 206, 134, 214], yb: F, yt: CEIL },
      { r: FOOT, yb: U, yt: TOP },
    ],
    openings: [
      op('z', 102, 242, 6, F, 3),
      op('x', 258, 126, 2.4, F, 2.4),
      op('z', 134, 211.5, 2, F, 2.4),
      op('z', 125, 211, 1.6, F, 2.4),
      op('z', 134, (BRIDGE.z0 + BRIDGE.z1) / 2, 2.2, U, 2.4),
      ...[212, 222, 232].map((z) => vent('z', 102, z, 7)),
      vent('z', 102, 252, 7),
      ...[220, 230, 240, 250].map((z) => vent('z', 134, z, 7)),
      ...[107, 117].map((x) => vent('x', 258, x, 7)),
      ...[213, 225, 237, 249].map((z) => slit('z', 102, z, 7)),
      ...[108, 118, 128].map((x) => slit('x', 258, x, 6)),
      ...[226, 240].map((z) => slit('z', 134, z, 5)),
    ],
    inside: C.inside,
    outside: C.concrete,
  });
  nodes.push(...walls.map((n, k) => ({ id: id(`wall-${k + 1}`), ...n })));

  // floors, the ramp, the stair
  const rampWell = [RAMP.x0, RAMP.top, RAMP.x1, RAMP.well];
  const stairWell = [STAIR.well, STAIR.z0, STAIR.x1, STAIR.z1];
  nodes.push(
    drawn(...out(FOOT, 0.1), F, F + 0.04, C.floor, { id: id('floor') }),
    ...union([out(FOOT, 0.1)], [rampWell, stairWell], CEIL, U, C.floor).map((n, k) => ({
      id: id(`deck-${k + 1}`),
      ...n,
    })),
    {
      id: id('ramp'),
      type: 'ramp',
      pos: [(RAMP.x0 + RAMP.x1) / 2, F, (RAMP.top + RAMP.foot) / 2],
      size: [RAMP.x1 - RAMP.x0, DECK, RAMP.foot - RAMP.top],
      yaw: 180,
      color: C.ramp,
    },
    {
      id: id('stair'),
      type: 'stairs',
      pos: [(STAIR.x0 + STAIR.x1) / 2, F, (STAIR.z0 + STAIR.z1) / 2],
      size: [STAIR.z1 - STAIR.z0, DECK, STAIR.x1 - STAIR.x0],
      yaw: 90,
      steps: 20,
      color: C.steel,
    },
  );
  // solid past the stair's head, under deck 2: no pocket to get shut in
  nodes.push(box(STAIR.x1, STAIR.z0, 133.9, STAIR.z1, F, CEIL, C.inside, { id: id('stair-end') }));
  const rail = (name, x0, z0, x1, z1) =>
    nodes.push(box(x0, z0, x1, z1, U, U + 1, C.concrete, { id: id(`rail-${name}`) }));
  rail('ramp-w', RAMP.x0 - 0.2, RAMP.top, RAMP.x0, RAMP.well);
  rail('ramp-e', RAMP.x1, RAMP.top, RAMP.x1 + 0.2, RAMP.well);
  rail('ramp-s', RAMP.x0 - 0.2, RAMP.well, RAMP.x1 + 0.2, RAMP.well + 0.2);
  rail('stair-s', STAIR.well, STAIR.z1, STAIR.x1, STAIR.z1 + 0.12);
  rail('stair-w', STAIR.well - 0.12, STAIR.z0, STAIR.well, STAIR.z1 + 0.12);

  // columns, and the shear walls between bays: a different set on each floor
  const floorsAt = [
    [1, F, CEIL],
    [2, U, TOP],
  ];
  const shear = {
    1: [
      [102.1, 219.4, 106.6, 219.7],
      [129.4, 237, 133.9, 237.3],
    ],
    2: [
      [102.1, 231, 107.6, 231.3],
      [129.4, 232, 133.9, 232.3],
      [102.1, 246.4, 106.6, 246.7],
    ],
  };
  for (const [f, y0, y1] of floorsAt) {
    for (const x of [109, 127])
      for (const z of [215.2, 224, 233, 241.4, 249]) {
        nodes.push(
          box(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y0, y1, C.inside, {
            id: id(`column-${f}-${x}-${Math.round(z)}`),
          }),
          drawn(x - 0.33, z - 0.33, x + 0.33, z + 0.33, y0 + 0.1, y0 + 0.9, C.column, {
            id: id(`guard-${f}-${x}-${Math.round(z)}`),
          }),
        );
      }
    // deck 2's south end: one pillar where a wall was
    if (f === 2)
      nodes.push(
        box(117.25, 250.7, 117.85, 251.3, y0, y1, C.inside, { id: id('column-2-south') }),
        drawn(117.22, 250.67, 117.88, 251.33, y0 + 0.1, y0 + 0.9, C.column, {
          id: id('guard-2-south'),
        }),
      );
    for (const [k, r] of shear[f].entries())
      nodes.push(box(...r, y0, y1, C.inside, { id: id(`shear-${f}-${k + 1}`) }));
    // bay lines along both long walls
    for (let z = 209; z <= 256; z += 3)
      for (const [side, a, b] of [
        ['w', 102.2, 106.6],
        ['e', 129.4, 133.8],
      ]) {
        if (side === 'e' && z < 218) continue;
        const y = f === 1 ? y0 + 0.04 : y0;
        nodes.push(
          drawn(a, z - 0.06, b, z + 0.06, y, y + 0.01, C.line, { id: id(`bay-${f}-${side}-${z}`) }),
        );
      }
  }

  // cars
  const cars = [];
  let n = 0;
  const PAINT = ['#7f8c8d', '#6b2f2c', '#39485a', '#b9b6ab', '#4c5a4a', '#2f3337'];
  const car = (name, x, z, yaw, y) =>
    cars.push(
      prefab(
        name,
        x,
        z,
        {
          id: id(`v${++n}-${name}`),
          ...(yaw ? { yaw } : {}),
          ...(name === 'car' ? { colors: { paint: PAINT[n % PAINT.length] } } : {}),
        },
        y,
      ),
    );
  for (const [x, z, yaw] of [
    [104.6, 210.5, 90],
    [104.6, 216.5, -90],
    [104.6, 225.5, 90],
    [104.6, 228.5, 90],
    [104.6, 237, -90],
    [104.6, 255.5, 90],
    [131.4, 219.5, -90],
    [131.4, 225.5, 90],
    [131.4, 234.5, -90],
    [131.4, 240.5, -90],
    [131.4, 246.5, 90],
    [111.4, 238, 12],
  ])
    car('car', x, z, yaw, F);
  car('box-van', 112, 223, 4, F);
  car('box-van', 124, 243.6, -8, F);
  car('covered-car', 131.4, 252.5, 90, F);
  car('armored-van', 110, 251.6, 84, F);
  for (const [x, z, yaw] of [
    [104.6, 210.5, -90],
    [104.6, 219.5, 90],
    [104.6, 225.5, -90],
    [104.6, 240.5, 90],
    [104.6, 252.5, 90],
    [131.4, 222.5, 90],
    [131.4, 228.5, -90],
    [131.4, 237.5, 90],
    [131.4, 249.5, -90],
    [123.8, 230, 8],
  ])
    car('car', x, z, yaw, U);
  car('box-van', 111.6, 236.6, -6, U);
  car('covered-car', 131.4, 255.5, 90, U);
  car('box-van', 124.4, 247.4, 88, U);
  // the attendant's corner
  car('metal-desk', 126, 213.2, 180, F);
  car('vending-machine', 130.4, 213.4, 180, F);
  car('metal-shelving', 128.4, 213.6, 180, F);

  // the bridge: its deck, waist walls, roof on posts
  const { x0, x1, z0, z1 } = BRIDGE;
  const bridge = [
    box(x0, z0 - 0.2, x1, z1 + 0.2, CEIL, U, C.steel, { id: id('bridge-deck') }),
    box(x0, z0 - 0.2, x1, z1 + 0.2, U + 2.6, U + 2.8, C.steel, { id: id('bridge-roof') }),
  ];
  for (const [k, z] of [z0 - 0.2, z1].entries()) {
    bridge.push(box(x0, z, x1, z + 0.2, U, U + 1.15, C.steel, { id: id(`bridge-wall-${k + 1}`) }));
    for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1])
      bridge.push(
        box(x - 0.1, z, x + 0.1, z + 0.2, U + 1.15, U + 2.6, C.steel, {
          id: id(`bridge-post-${k + 1}-${Math.round(x)}`),
        }),
      );
  }

  // the sealed decks above: a mass, its dark openings drawn round it
  const mass = [];
  const [a0, b0, a1, b1] = out(FOOT, 0.1);
  mass.push(box(a0, b0, a1, b1, TOP, ROOF, C.concrete, { id: id('mass') }));
  let k = 0;
  for (let y = TOP + 1.2; y + 1.5 < ROOF; y += DECK) {
    k++;
    mass.push(
      drawn(a0 + 1, b1, a1 - 1, b1 + 0.04, y, y + 1.4, C.dark, { id: id(`band-s-${k}`) }),
      drawn(a0 + 1, b0 - 0.04, a1 - 1, b0, y, y + 1.4, C.dark, { id: id(`band-n-${k}`) }),
      drawn(a0 - 0.04, b0 + 1, a0, b1 - 1, y, y + 1.4, C.dark, { id: id(`band-w-${k}`) }),
      drawn(a1, b0 + 1, a1 + 0.04, b1 - 1, y, y + 1.4, C.dark, { id: id(`band-e-${k}`) }),
    );
  }
  mass.push(
    // the brick of its stair tower over the roof, and the blue parking blade on the avenue
    box(125, 207, 133, 213, ROOF, ROOF + 4, '#8a5a48', { id: id('tower') }),
    box(a0 - 1.2, 245.6, a0, 246, 8, 16, C.blue, { id: id('blade') }),
    drawn(a0 - 0.95, 246, a0 - 0.75, 246.05, 13, 15.4, '#ffffff', { id: id('blade-p1') }),
    drawn(a0 - 0.75, 246, a0 - 0.25, 246.05, 15.15, 15.4, '#ffffff', { id: id('blade-p2') }),
    drawn(a0 - 0.75, 246, a0 - 0.25, 246.05, 14, 14.25, '#ffffff', { id: id('blade-p3') }),
    drawn(a0 - 0.45, 246, a0 - 0.25, 246.05, 14.25, 15.15, '#ffffff', { id: id('blade-p4') }),
  );

  return group('garage', [
    group('garage-structure', nodes),
    group('garage-cars', cars),
    group('garage-bridge', bridge),
    group('garage-outside', mass),
  ]);
}
