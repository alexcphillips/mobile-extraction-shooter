// The Port's Container Yard and Fuel Depot (roadmap PT-8), used by gen-port.mjs.
//
// - Container blocks: the image's stacks as blocks of containers side by side, 1 to 3 high,
//   built in the block's own frame (x along its length, z across it, origin at its middle)
//   and turned to the image's angle in gen-port. Narrow alleys cross a block between its bays
//   and a lane can run down its length, so a block is a maze you can get into, not a wall.
//   The stacks are `shipping-container-stacked` (a low-poly container: one solid box and
//   drawn trim, for the triangle budget) in the image's colors; the walk-in containers by the
//   lanes are the full prefabs.
// - The fuel depot (map coordinates): the image's six tanks with roofs, the bund wall round
//   them with gaps to walk in, a pipe rack down the aisle between the rows, the loading
//   lane on the east with a tanker under its canopy and a raised loading platform (a perch
//   the AI reaches by its stair), the pipe bridge out to it, and the fuel office.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const LEN = 8; // a container's length
const WID = 3; // its width
const TIER = 2.8;
// Between neighbors: the stacked container's rails stand 2 cm proud all round, so set flush
// they cut into each other and their faces tear (coplanar-faces.mjs).
const GAP = 0.05;

/** A seeded random for one block, so changing one doesn't reshuffle the others. */
function seeded(text) {
  let s = 7;
  for (const ch of text) s = (s * 31 + ch.charCodeAt(0)) % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A color's darker shade, for a stacked container's trim. */
function darker(hex, f = 0.75) {
  const v = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((sh) => Math.round(((v >> sh) & 255) * f));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * A container block in its own frame: `cols` containers end to end along x in bays of `bay`
 * (an alley `alley` m wide between bays), `rows` side by side along z (a lane `lane` m wide
 * after row `laneAfter`, if given), each stack 1 to 3 high, a few cells left empty.
 * @param {{ id: string, C: Record<string, any>, cols: number, rows: number, bay?: number,
 *   alley?: number, laneAfter?: number, lane?: number, empty?: number, high?: number }} o
 */
export function containerBlock(o) {
  const { id, C, cols, rows, bay = 2, alley = 1.6, laneAfter, lane = 2.4 } = o;
  const empty = o.empty ?? 0.06;
  const high = o.high ?? 0.35;
  const rand = seeded(id);
  const xs = [];
  let x = 0;
  for (let i = 0; i < cols; i++) {
    if (i && i % bay === 0) x += alley;
    xs.push(x + LEN / 2);
    x += LEN + GAP;
  }
  const zs = [];
  let z = 0;
  for (let j = 0; j < rows; j++) {
    if (laneAfter !== undefined && j === laneAfter) z += lane;
    zs.push(z + WID / 2);
    z += WID + GAP;
  }
  const [ox, oz] = [x / 2, z / 2];
  const n = [];
  zs.forEach((cz, j) =>
    xs.forEach((cx, i) => {
      if (rand() < empty) return;
      const r = rand();
      const tiers = r < high ? 3 : r < 0.8 ? 2 : 1;
      for (let l = 0; l < tiers; l++) {
        const paint = C.container[Math.floor(rand() * C.container.length)];
        n.push(
          prefab(
            'shipping-container-stacked',
            Math.round((cx - ox) * 100) / 100,
            Math.round((cz - oz) * 100) / 100,
            {
              id: `${id}-${i + 1}-${j + 1}-${l + 1}`,
              yaw: rand() < 0.5 ? 90 : -90,
              colors: { paint, 'paint-dark': darker(paint) },
            },
            l * TIER,
          ),
        );
      }
    }),
  );
  return n;
}

/**
 * The fuel depot in map coordinates.
 * @param {{ C: Record<string, any>, tanks: [number, number][], R: number }} o the tanks'
 *   middles in the map and their radius
 */
export function fuelDepot({ C, tanks, R }) {
  const n = [];
  const steel = C.fence;
  const roof = darker(C.tank, 0.85);
  const H = 11; // a tank's wall
  tanks.forEach(([x, z], k) => {
    n.push({
      type: 'cylinder',
      id: `tank-${k + 1}`,
      pos: [x, 0, z],
      radius: R,
      height: H,
      sides: 16,
      color: C.tank,
      ...(k === 2 ? { landmark: true } : {}),
    });
    n.push({
      type: 'cylinder',
      id: `tank-${k + 1}-roof`,
      pos: [x, H, z],
      radius: R + 0.15,
      radiusTop: 1,
      height: 1.3,
      sides: 16,
      color: roof,
    });
    for (const [b, y] of [
      ['low', 3.6],
      ['high', 7.4],
    ])
      n.push({
        type: 'cylinder',
        id: `tank-${k + 1}-band-${b}`,
        pos: [x, y, z],
        radius: R + 0.04,
        height: 0.14,
        sides: 16,
        color: roof,
        collide: false,
      });
  });

  // The bund: a low concrete wall round the tanks (vaulted, not climbed onto anything), with
  // gaps to walk in: west and east of the aisle, north by the office, south.
  const B = [297, 78.5, 352, 133.5];
  const bh = 1.1;
  const t = 0.3;
  const wall = (id, x0, z0, x1, z1) => n.push(ided(id, box(x0, z0, x1, z1, 0, bh, C.concrete)));
  wall('bund-n-1', B[0], B[1], 330, B[1] + t);
  wall('bund-n-2', 333.5, B[1], B[2], B[1] + t);
  wall('bund-s-1', B[0], B[3] - t, 316, B[3]);
  wall('bund-s-2', 319.5, B[3] - t, B[2], B[3]);
  wall('bund-w-1', B[0], B[1] + t, B[0] + t, 101);
  wall('bund-w-2', B[0], 104.5, B[0] + t, B[3] - t);
  wall('bund-e-1', B[2] - t, B[1] + t, B[2], 126);
  wall('bund-e-2', B[2] - t, 129.5, B[2], B[3] - t);

  // The pipe rack down the aisle between the rows: three lines on sleepers, a gap at the
  // valve pit to step through; tanks feed it from either side.
  const AZ = 102.75; // the aisle's middle
  // A pitched cylinder turns about its middle: `pos` is that middle, less half its length.
  const pipe = (id, x0, x1, z, y, r) =>
    n.push({
      type: 'cylinder',
      id,
      pos: [(x0 + x1) / 2, y - (x1 - x0) / 2, z],
      yaw: 90,
      pitch: 90,
      radius: r,
      height: x1 - x0,
      sides: 8,
      color: steel,
    });
  for (const [k, x0, x1] of [
    ['w', 299.5, 322.5],
    ['e', 326, 349.5],
  ]) {
    for (const [p, dz] of [
      [1, -0.7],
      [2, 0],
      [3, 0.7],
    ])
      pipe(`pipe-${k}-${p}`, x0, x1, AZ + dz, 0.6, 0.28);
    for (let s = 0; s < 4; s++) {
      const sx = x0 + 1.5 + (s * (x1 - x0 - 3)) / 3;
      n.push(
        ided(
          `pipe-${k}-sleeper-${s + 1}`,
          box(sx - 0.2, AZ - 1.2, sx + 0.2, AZ + 1.2, 0, 0.32, C.concrete),
        ),
      );
    }
  }
  n.push(ided('valve-pit', drawn(322.6, AZ - 1.3, 325.9, AZ + 1.3, 0, 0.02, steel)));
  for (const [k, x] of [
    [1, 323.4],
    [2, 325.1],
  ])
    n.push(ided(`valve-${k}`, box(x - 0.25, AZ - 0.25, x + 0.25, AZ + 0.25, 0, 1.1, C.crane)));

  // The pipe bridge out over the bund to the loading lane: posts below, pipes out of reach.
  // (above a jump from the platform: 3.2 + 1.7 m)
  n.push(ided('pipe-bridge-post', box(349.4, AZ - 0.2, 349.8, AZ + 0.2, 0, 5.2, steel)));
  n.push(ided('pipe-bridge-beam', drawn(349.4, AZ - 0.9, 353.1, AZ + 0.9, 5.2, 5.35, steel)));
  for (const [p, dz] of [
    [1, -0.4],
    [2, 0.4],
  ])
    n.push({
      type: 'cylinder',
      id: `pipe-bridge-${p}`,
      pos: [351.25, 5.35 - 1.75, AZ + dz],
      yaw: 90,
      pitch: 90,
      radius: 0.2,
      height: 3.5,
      sides: 8,
      color: steel,
      collide: false,
    });

  // The loading lane: the canopy on columns, a tanker under it, the raised platform along
  // its west side with its stair at the south end.
  const LX = [353.6, 362.4];
  const LZ = [95, 125];
  for (let k = 0; k <= 4; k++) {
    const z = LZ[0] + (k * (LZ[1] - LZ[0])) / 4;
    n.push(
      ided(`loading-column-e-${k + 1}`, box(LX[1] - 0.4, z - 0.2, LX[1], z + 0.2, 0, 6, steel)),
    );
  }
  n.push(
    ided('loading-canopy', box(352.4, LZ[0] - 0.5, LX[1] + 0.2, LZ[1] + 0.5, 6, 6.3, C.offices)),
  );
  const PX = [352.6, 355];
  const PZ = [97, 124];
  const PY = 3.2; // under 3.3 m, so its open side is a free drop
  n.push(ided('loading-platform', box(PX[0], PZ[0], PX[1], PZ[1], PY - 0.2, PY, C.deck)));
  for (let k = 0; k <= 3; k++) {
    const z = PZ[0] + 0.3 + (k * (PZ[1] - PZ[0] - 0.6)) / 3;
    n.push(
      ided(
        `loading-platform-post-${k + 1}`,
        box(PX[0] + 0.1, z - 0.15, PX[0] + 0.4, z + 0.15, 0, PY - 0.2, steel),
      ),
    );
  }
  n.push(
    ided('loading-platform-rail-w', box(PX[0], PZ[0], PX[0] + 0.1, PZ[1], PY, PY + 1.1, C.crane)),
  );
  n.push(
    ided(
      'loading-platform-rail-n',
      box(PX[0] + 0.1, PZ[0], PX[1], PZ[0] + 0.1, PY, PY + 1.1, C.crane),
    ),
  );
  n.push({
    type: 'stairs',
    id: 'loading-platform-stairs',
    color: steel,
    pos: [(PX[0] + PX[1]) / 2, 0, PZ[1] + 3.25],
    yaw: 180,
    size: [PX[1] - PX[0], PY, 6.5],
  });
  // loading arms over the lane, drawn (out of reach)
  for (const [k, z] of [
    [1, 104],
    [2, 116],
  ])
    n.push(ided(`loading-arm-${k}`, drawn(PX[1], z - 0.15, 358.5, z + 0.15, 4.4, 4.6, C.crane)));
  // the tanker: a container truck's chassis with a tank on its deck
  n.push({
    type: 'group',
    name: 'Tanker',
    pos: [358, 0, 108],
    nodes: [
      prefab('container-truck', 0, 0, { id: 'tanker-truck' }),
      {
        type: 'cylinder',
        id: 'tanker-tank',
        pos: [0, 2.55 - 4, 0],
        pitch: 90,
        radius: 1.25,
        height: 8,
        sides: 12,
        color: C.tank,
      },
    ],
  });
  n.push(prefab('fuel-pump', 356.4, 121, { id: 'loading-pump', yaw: 90 }));

  // The fuel office (the image's white roof north of the tanks): one room.
  const O = [316.8, 61.2, 329.85, 66.6];
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms: [{ r: O, yb: 0, yt: 3.2 }],
      openings: [
        {
          axis: 'x',
          c: O[3],
          at: 320,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Fuel office' },
        },
        { axis: 'x', c: O[3], at: 326, w: 3, y: 1, h: 1.2, glass: C['ship-glass'] },
        { axis: 'x', c: O[1], at: 323.3, w: 4, y: 1, h: 1.2, glass: C['ship-glass'] },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(
    ided(
      'fuel-office-roof',
      box(O[0] - 0.2, O[1] - 0.2, O[2] + 0.2, O[3] + 0.2, 3.2, 3.45, C.offices),
    ),
  );
  n.push(prefab('metal-desk', 325, 62.4, { id: 'fuel-office-desk' }));
  n.push(prefab('filing-cabinet', 317.6, 63, { id: 'fuel-office-files', yaw: 90 }));
  return n;
}
