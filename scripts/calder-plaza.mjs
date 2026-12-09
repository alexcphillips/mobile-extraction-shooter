// Calder's plaza, built for scripts/gen-calder.mjs: the square between the hotel and the
// offices (docs/features/maps/calder.md → The plaza). Corwin Way crosses it as a promenade
// and a second walk crosses that, with a fountain where they meet; the four quarters between
// the walks are lawns, kerbed and hedged, and every tree stands on one. Each corner of the
// square has one job: food court (by the alley), market stalls and cafe (by the bank and the
// offices), the clock at the promenade's end, the army's registration tents by the hotel.
// Nothing stands here that isn't part of one of those. Map meters.
import { DIAGONAL } from './calder-plan.mjs';
import { box, drawn, group, prefab, r2 } from './mapkit/nodes.mjs';

const C = {
  kerb: '#a59f92',
  grass: '#61804c',
  soil: '#54463a',
  sprig: '#4f6b41',
  walk: '#bdb29b',
  terrace: '#a8836a',
  round: '#aea48f',
  bloom: ['#b65a6a', '#e0b85a', '#d8cfc0'],
};
const CANOPY = ['#b5483a', '#3f5f5a', '#c9912f'];

/** The fountain, on Corwin Way's line; the square's frame turns to run along the way. */
const CX = 177;
const CENTER = [CX, DIAGONAL.at[1] + (CX - DIAGONAL.at[0]) * DIAGONAL.slope];
const YAW = r2((-Math.atan(DIAGONAL.slope) * 180) / Math.PI);
/** The walks' half width (how far the lawns keep off both lines), and the lawns' side. */
const WALK = 7;
const SIDE = 12;
/** The grass's height over the paving, and its kerb's. */
const GRASS = 0.22;
const KERB = 0.32;

/** A kerbed lawn over [x0, z0, x1, z1], its feet at `y`. */
export function lawn(id, [x0, z0, x1, z1], y) {
  const w = 0.3;
  const kerb = (tag, r) => box(...r, y, y + KERB, C.kerb, { id: `${id}-kerb-${tag}` });
  return [
    box(x0 + w, z0 + w, x1 - w, z1 - w, y, y + GRASS, C.grass, { id: `${id}-grass` }),
    kerb('n', [x0, z0, x1, z0 + w]),
    kerb('s', [x0, z1 - w, x1, z1]),
    kerb('w', [x0, z0 + w, x0 + w, z1 - w]),
    kerb('e', [x1 - w, z0 + w, x1, z1 - w]),
  ];
}

/** A flower bed on a lawn: low green in a soil edge, its blooms a color to a row; drawn. */
function bed(id, [x0, z0, x1, z1], y) {
  const out = [
    drawn(x0, z0, x1, z1, y, y + 0.06, C.soil, { id: `${id}-soil` }),
    drawn(x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15, y + 0.06, y + 0.2, C.sprig, {
      id: `${id}-sprig`,
    }),
  ];
  const nx = Math.round((x1 - x0) / 0.5);
  const nz = Math.max(2, Math.round((z1 - z0) / 0.7));
  for (let j = 0; j < nz; j++)
    for (let i = j % 2; i < nx; i += 2) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / nx;
      const z = z0 + ((j + 0.5) * (z1 - z0)) / nz;
      out.push(
        drawn(x - 0.1, z - 0.1, x + 0.1, z + 0.1, y + 0.2, y + 0.32, C.bloom[j % 3], {
          id: `${id}-bloom-${i}-${j}`,
        }),
      );
    }
  return out;
}

export const tree = (id, x, z, y) => prefab('park-tree', x, z, { id }, y);

/**
 * The four lawns, by their inner corner's signs along and across Corwin Way. Pieces are
 * [name, u, v, yaw?], from the lawn's inner corner out, so each reads the same way round:
 * hedges just inside the kerb, trees in the outer half. No two are the same.
 */
const LAWNS = {
  // by the hotel: three trees, hedged to the fountain
  north: {
    at: [-1, -1],
    trees: [
      [4, 8.5],
      [8.6, 9.2],
      [9.4, 4],
    ],
    pieces: [
      ['hedge-planter', 3, 1.2],
      ['hedge-planter', 8.4, 1.2],
      ['hedge-planter', 1.2, 5, 90],
    ],
    bed: [4.4, 4, 6.8, 5.8],
  },
  // by the food court: picnic benches in the shade
  east: {
    at: [1, -1],
    trees: [
      [9, 9],
      [3.6, 9.6],
    ],
    pieces: [
      ['hedge-planter', 3.2, 1.2],
      ['hedge-planter', 1.2, 6, 90],
      ['hedge-planter', 10.7, 4.6, 90],
      ['picnic-bench', 6, 4.6, 90],
      ['picnic-bench', 7, 7.6],
    ],
  },
  // before the offices: the sculpture
  south: {
    at: [1, 1],
    trees: [[9.4, 9.4]],
    pieces: [
      ['art-slabs', 6, 6, 45],
      ['hedge-planter', 8, 1.2],
      ['hedge-planter', 1.2, 8, 90],
    ],
    bed: [2, 2, 4, 4],
  },
  // by the bank: the flower garden
  west: {
    at: [-1, 1],
    trees: [
      [9, 8.8],
      [4.6, 9.6],
    ],
    pieces: [
      ['hedge-planter', 7.6, 1.2],
      ['hedge-planter', 1.2, 3.4, 90],
      ['hedge-planter', 10.7, 4.4, 90],
    ],
    bed: [3.4, 3.4, 8.2, 5.8],
  },
};

/** `street`: the block slab's top. */
export function plaza(street) {
  const id = (s) => `plaza-${s}`;
  const y = street + 0.02; // on the paving
  const nodes = [];
  const counts = {};
  /** A piece; its id counts per prefab unless named. */
  const put = (name, x, z, yaw = 0, extra = {}) => {
    const k = (counts[name] = (counts[name] ?? 0) + 1);
    nodes.push(
      prefab(name, x, z, { id: id(`${name}-${k}`), ...(yaw ? { yaw } : {}), ...extra }, y),
    );
  };

  /** A terrace's paving, a tone warmer than the square's, inside a pale edge; drawn. */
  const terrace = (tag, [x0, z0, x1, z1]) =>
    nodes.push(
      drawn(x0, z0, x1, z1, street + 0.02, street + 0.03, C.kerb, { id: id(`${tag}-edge`) }),
      drawn(x0 + 0.25, z0 + 0.25, x1 - 0.25, z1 - 0.25, street + 0.03, street + 0.04, C.terrace, {
        id: id(`${tag}-paving`),
      }),
    );

  // ------------------------------------------------------------ the garden, in its own frame
  // (u along Corwin Way toward the offices, v across it toward the bank, from the fountain)
  const L0 = WALK + SIDE;
  const W0 = WALK - 0.55;
  const garden = [
    prefab('plaza-fountain', 0, 0, { id: id('fountain') }),
    // the walks' paving, each laid up to the fountain's round
    drawn(-L0, -W0, L0, W0, 0.01, 0.02, C.walk, { id: id('walk-u') }),
    drawn(-W0, -L0, W0, -W0, 0.01, 0.02, C.walk, { id: id('walk-v-1') }),
    drawn(-W0, W0, W0, L0, 0.01, 0.02, C.walk, { id: id('walk-v-2') }),
    {
      id: id('round'),
      type: 'cylinder',
      pos: [0, 0.02, 0],
      radius: 8.2,
      height: 0.01,
      sides: 16,
      color: C.round,
      collide: false,
    },
  ];
  for (const [name, L] of Object.entries(LAWNS)) {
    const [su, sv] = L.at;
    const P = (u, v) => [su * (WALK + u), sv * (WALK + v)];
    const rect = ([u0, v0, u1, v1]) => {
      const [a, b] = [P(u0, v0), P(u1, v1)];
      return [
        Math.min(a[0], b[0]),
        Math.min(a[1], b[1]),
        Math.max(a[0], b[0]),
        Math.max(a[1], b[1]),
      ];
    };
    const lid = id(`lawn-${name}`);
    garden.push(...lawn(lid, rect([0, 0, SIDE, SIDE]), 0));
    L.trees.forEach(([u, v], k) => garden.push(tree(`${lid}-tree-${k + 1}`, ...P(u, v), GRASS)));
    L.pieces.forEach(([p, u, v, yaw], k) =>
      garden.push(
        prefab(p, ...P(u, v), { id: `${lid}-${k + 1}-${p}`, ...(yaw ? { yaw } : {}) }, GRASS),
      ),
    );
    if (L.bed) garden.push(...bed(`${lid}-bed`, rect(L.bed), GRASS));
    // benches on both walks with their backs to the lawn, a lamp at its inner corner
    const bench = (tag, u, v, yaw) =>
      garden.push(prefab('park-bench', ...P(u, v), { id: `${lid}-bench-${tag}`, yaw }));
    bench('u', 5.2, -0.5, sv > 0 ? 180 : 0);
    bench('v', -0.5, 5.2, su > 0 ? -90 : 90);
    garden.push(prefab('street-lamp', ...P(-0.4, -0.4), { id: `${lid}-lamp` }));
  }
  nodes.push({ type: 'group', pos: [r2(CENTER[0]), y, r2(CENTER[1])], yaw: YAW, nodes: garden });

  // ------------------------------------------------------------ the food court (NE)
  // two trucks backed to the alley's wall between its gaps, hatches to the tables
  put('food-truck', 211.8, 143.6, 180);
  put('food-truck', 211.8, 163.4, 180, {
    colors: { paint: '#3f5f5a', trim: '#33504b', stripe: '#d9cfb8', sign: '#b5483a' },
  });
  put('food-cart', 197.6, 137.6, 8);
  [
    [204.6, 140.4],
    [199.4, 143.4],
    [205.2, 146],
    [198.8, 148.4],
    [204, 150],
  ].forEach(([x, z], k) =>
    put('umbrella-table', x, z, k * 20, { colors: { canopy: CANOPY[k % 3] } }),
  );
  // its terrace, hedged on the square's sides, open by the court and at its corner
  terrace('food-court', [194, 135, 209, 153]);
  put('hedge-planter', 194.6, 141.4, 90);
  put('hedge-planter', 194.6, 144.5, 90);
  put('hedge-planter', 194.6, 150.6, 90);
  put('hedge-planter', 197.4, 152.6);
  put('hedge-planter', 203.4, 152.8);
  put('hedge-planter', 202.4, 135.5);
  put('hedge-planter', 205.5, 135.5);
  put('street-lamp', 208.4, 137.2);
  put('street-lamp', 208.4, 157.6);

  // ------------------------------------------------------------ the market (SW)
  // a row of stalls behind the bank, facing the square
  put('food-stand', 140.4, 176, 90);
  put('food-stand', 140.4, 181, 90, { colors: { stripe: '#3f5f5a' } });
  put('food-stand', 140.4, 186, 90, { colors: { stripe: '#c9912f' } });
  // the offices' coffee bar's terrace beside it
  [
    [147, 178.4],
    [151.4, 182],
    [147.2, 185.8],
    [152, 188],
  ].forEach(([x, z], k) =>
    put('umbrella-table', x, z, k * 25, { colors: { canopy: CANOPY[(k + 1) % 3] } }),
  );
  terrace('cafe', [143.4, 174.6, 156.4, 191]);
  put('hedge-planter', 155.8, 177, 90);
  put('hedge-planter', 155.8, 180.1, 90);
  put('hedge-planter', 155.8, 186.2, 90);
  put('hedge-planter', 149.4, 175.2);
  put('hedge-planter', 152.5, 175.2);
  put('street-lamp', 143.6, 190.4);
  // the offices' front: planters either side of the lobby's doors
  put('flower-planter', 156.6, 193.4);
  put('flower-planter', 165.4, 193.4);

  // ------------------------------------------------------------ the bank's back (W)
  // the cash van at the staff door's kerb, the newsstand, a bench by it
  put('armored-van', 134.4, 159.6);
  put('kiosk-booth', 143, 147.6, 90);
  // a strip of lawn behind the bank, its benches to the square
  nodes.push(
    ...lawn(id('strip'), [139, 152, 143.6, 168], y),
    tree(id('strip-tree-1'), 141.2, 154.6, y + GRASS),
    tree(id('strip-tree-2'), 141, 165.2, y + GRASS),
    prefab('hedge-planter', 140.2, 160, { id: id('strip-hedge-1'), yaw: 90 }, y + GRASS),
    prefab('hedge-planter', 142.6, 158, { id: id('strip-hedge-2'), yaw: 90 }, y + GRASS),
  );
  put('park-bench', 144.4, 156, 90);
  put('park-bench', 144.4, 163, 90);

  // ------------------------------------------------------------ the promenade's end (SE)
  // the clock on its own paved round, hedges and benches about it
  terrace('clock', [191.4, 179.6, 205.4, 192.4]);
  put('clock-tower', 198.4, 186);
  for (const x of [194, 202.8]) {
    put('hedge-planter', x, 180.2);
    put('hedge-planter', x, 191.8);
    for (const z of [183.4, 188.6]) put('flower-planter', x < 198 ? 192.6 : 204.2, z);
  }
  put('park-bench', 194.6, 186, -90);
  put('park-bench', 202.2, 186, 90);
  put('street-lamp', 198.4, 180.4);
  // a cart on the way out to the alley
  put('food-cart', 208.4, 177.4, -90, { colors: { paint: '#b5483a' } });

  // ------------------------------------------------------------ registration (N, the hotel)
  // the army's two tents in a row before the ballroom, stores behind them
  put('army-tent', 157.6, 130.6, 0, { id: id('tent-1') });
  put('army-tent', 165.4, 130.6, 0, { id: id('tent-2') });
  put('folding-table-set', 157.6, 130.4, 0, { id: id('desk-1') });
  put('folding-table', 165.4, 130.4, 0, { id: id('desk-2') });
  put('crate-pallet', 152.4, 129);
  put('crate-pallet', 152.4, 130.8, 4);
  put('sandbag-wall', 169.8, 130.6, 90);

  return group('Plaza cover', nodes);
}

/**
 * The pocket square north of the bank: one lawn with trees between the subway stair and
 * North Street, benches along it.
 */
export function pocketSquare(street) {
  const id = (s) => `pocket-${s}`;
  const g = street + GRASS;
  const at = (name, x, z, yaw, tag, y = street) =>
    prefab(name, x, z, { id: id(tag), ...(yaw ? { yaw } : {}) }, y);
  return [
    ...lawn(id('lawn'), [103, 89, 116, 108], street),
    tree(id('tree-1'), 106, 92.4, g),
    tree(id('tree-2'), 112.8, 97.4, g),
    tree(id('tree-3'), 106.4, 104.6, g),
    ...bed(id('bed'), [111, 102.4, 114.4, 105.4], g),
    at('hedge-planter', 104.2, 98.6, 90, 'hedge-1', g),
    at('hedge-planter', 110.6, 90.2, 0, 'hedge-2', g),
    at('hedge-planter', 114.8, 91.8, 90, 'hedge-3', g),
    at('hedge-planter', 110.4, 106.8, 0, 'hedge-4', g),
    at('park-bench', 117, 101, 90, 'bench-1'),
    at('park-bench', 106.4, 109, 0, 'bench-2'),
    at('park-bench', 102, 94, -90, 'bench-3'),
  ];
}
