// The double-sided store shelves, with goods you can name from across the aisle (the user's
// notes on Calder: "update this prefab so I can tell what's on it"). `node
// scripts/store-shelves.mjs` writes them through the guarded writer:
//   retail-gondola-tall  the general store's tall gondola (Port's ferry shop recolors it)
//   pharmacy-gondola     picked over: a few packs, boxes and bottles left, knocked about
//   pawn-gondola         picked over: a boxed TV, a speaker, a radio, games knocked over
//   store-shelf-low      the general store's low shelf (Port's chandlery)
//   outdoor-shelf-low    the hunting store's, picked over: a few sleeping bags, a box, a boot
//   gift-shop-shelf      the museum shop's: framed prints, books, mugs; gift-shop-wall-shelf its one face
// The tall ones are 3 × 1.9 × 0.7 m, the low ones 3 × 1.25 × 0.9 m, as the old block-goods
// shelves were, so a swap never moves cover. Origin on the floor under the middle, long
// along x, goods on both faces (±z). The plinth, the board down the middle, the end panels
// and the shelves collide; the goods are drawn. No loot: the loot pass gives each placement
// its spots (the low ones' on the middle board's top).
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A box by its ends. */
const b = (x0, x1, y0, y1, z0, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
/** Drawn only. */
const d = (x0, x1, y0, y1, z0, z1, color, extra = {}) =>
  b(x0, x1, y0, y1, z0, z1, color, { collide: false, ...extra });
/** A drawn box by its middle (x, z), bottom y and size. */
const at = (x, y, z, w, h, dp, color, extra = {}) =>
  d(x - w / 2, x + w / 2, y, y + h, z - dp / 2, z + dp / 2, color, extra);
/** An upright drawn cylinder standing at (x, y, z). */
const cyl = (x, y, z, radius, height, color, sides = 6) => ({
  type: 'cylinder',
  pos: [r3(x), r3(y), r3(z)],
  radius,
  height,
  sides,
  color,
  collide: false,
});
/** A drawn cylinder lying along z, its middle at (x, yc, zc). */
const lyingZ = (x, yc, zc, radius, length, color, sides = 8) => ({
  ...cyl(x, yc - length / 2, zc, radius, length, color, sides),
  pitch: 90,
});
const prefab = (id, name, tags, colors, nodes) => ({
  formatVersion: 3,
  id,
  name,
  tags,
  colors,
  nodes,
});

/** The middles of n units w wide, `gap` apart, centered on cx. */
const spread = (cx, n, w, gap) =>
  Array.from({ length: n }, (_, i) => r3(cx + (i - (n - 1) / 2) * (w + gap)));

/** A node seen from the other face: z mirrored, and its turns with it. */
function mirror(n) {
  const m = { ...n, pos: [n.pos[0], n.pos[1], r3(-n.pos[2])] };
  if (n.pitch) m.pitch = -n.pitch;
  if (n.yaw) m.yaw = -n.yaw;
  return m;
}

// ---------------------------------------------------------------- the frames
// Tall: a plinth, a pegboard spine, end panels to 1.9 m, three shelves a face, a header.
const TALL = { hx: 1.5, hz: 0.35, top: 1.9, spine: 0.02, shelf: 0.34 };
/** The tall shelves' levels, [bottom, clear height], same on both faces. */
const TALL_LEVELS = [
  [0.12, 0.46],
  [0.61, 0.42],
  [1.06, 0.42],
  [1.51, 0.39],
];
function tallFrame() {
  const { hx, hz, top, spine, shelf } = TALL;
  const ix = hx - 0.04;
  const out = [
    b(-ix, ix, 0, 0.12, -hz, hz, 'base'),
    b(-ix, ix, 0.12, top, -spine, spine, 'body'),
    b(-hx, -ix, 0, top, -hz, hz, 'body'),
    b(ix, hx, 0, top, -hz, hz, 'body'),
    d(-hx, hx, top, top + 0.22, -0.07, 0.07, 'header'),
  ];
  for (const s of [1, -1])
    for (const [y] of TALL_LEVELS.slice(1)) {
      const z0 = s > 0 ? spine : -shelf;
      const z1 = s > 0 ? shelf : -spine;
      out.push(b(-ix, ix, y - 0.03, y, z0, z1, 'body'));
      // the price strip along its front
      const f = s * shelf;
      out.push(
        d(
          -ix,
          ix,
          y - 0.035,
          y + 0.005,
          Math.min(f, f + s * 0.005),
          Math.max(f, f + s * 0.005),
          'edge',
        ),
      );
    }
  // the plinth's price strip
  for (const s of [1, -1])
    out.push(
      d(
        -ix,
        ix,
        0.085,
        0.125,
        Math.min(s * hz, s * (hz + 0.005)),
        Math.max(s * hz, s * (hz + 0.005)),
        'edge',
      ),
    );
  return out;
}
/** The header's sign on both faces: a panel, and what's on it. */
const sign = (w, mark = []) =>
  [1, -1].flatMap((s) => {
    const z0 = s * 0.07;
    const z1 = s * 0.076;
    const nodes = [
      d(
        -w / 2,
        w / 2,
        TALL.top + 0.03,
        TALL.top + 0.19,
        Math.min(z0, z1),
        Math.max(z0, z1),
        'sign',
      ),
    ];
    for (const m of mark) nodes.push(s > 0 ? m : mirror(m));
    return nodes;
  });

// Low: a plinth, a middle board to 1.25 m (where loot lies), end panels, a shelf a face.
const LOW = { hx: 1.5, hz: 0.45, top: 1.25, spine: 0.08, shelf: 0.42 };
const LOW_LEVELS = [
  [0.12, 0.47],
  [0.63, 0.58],
];
function lowFrame() {
  const { hx, hz, top, spine, shelf } = LOW;
  const ix = hx - 0.04;
  const out = [
    b(-ix, ix, 0, 0.12, -hz, hz, 'base'),
    b(-ix, ix, 0.12, top, -spine, spine, 'body'),
    // the ends stop under the board's top, so loot finds the board, not an end
    b(-hx, -ix, 0, top - 0.03, -hz, hz, 'body'),
    b(ix, hx, 0, top - 0.03, -hz, hz, 'body'),
  ];
  for (const s of [1, -1]) {
    const y = LOW_LEVELS[1][0];
    out.push(b(-ix, ix, y - 0.03, y, s > 0 ? spine : -shelf, s > 0 ? shelf : -spine, 'body'));
    const f = s * shelf;
    out.push(
      d(
        -ix,
        ix,
        y - 0.035,
        y + 0.005,
        Math.min(f, f + s * 0.005),
        Math.max(f, f + s * 0.005),
        'edge',
      ),
    );
    out.push(
      d(
        -ix,
        ix,
        0.085,
        0.125,
        Math.min(s * hz, s * (hz + 0.005)),
        Math.max(s * hz, s * (hz + 0.005)),
        'edge',
      ),
    );
  }
  return out;
}

/**
 * Goods on both faces: `face(k)` gives face k's (0 the +z face, 1 the −z) as if it were +z,
 * a level at a time ([bottom y, clear height] → nodes), and they're mirrored onto −z.
 */
const faces = (levels, face) =>
  [0, 1].flatMap((k) =>
    levels.flatMap((lv, i) => face(k, i, ...lv)).map((n) => (k === 0 ? n : mirror(n))),
  );

// ---------------------------------------------------------------- the goods
/** A box with a band across its front, by its front's middle at z. */
const banded = (x, y, z, w, h, dp, color, band, by = 0.35, bh = 0.25) => [
  at(x, y, z - dp / 2, w, h, dp, color),
  d(x - w / 2 + 0.01, x + w / 2 - 0.01, y + h * by, y + h * (by + bh), z, z + 0.004, band),
];
/** A bottle: its body and its cap. */
const bottle = (x, y, z, r, h, color, cap, ch = 0.03) => [
  cyl(x, y, z, r, h, color),
  cyl(x, y + h, z, r * 0.62, ch, cap),
];

// the general store: cases, tall boxes, bottles and jars, in the three goods colors
const GOODS = ['goods-a', 'goods-b', 'goods-c'];
function generalTall(k, i, y) {
  const g = (n) => GOODS[(n + k + i) % 3];
  const z = 0.31;
  if (i === 0)
    return spread(0, 5, 0.5, 0.06).flatMap((x, n) =>
      banded(x, y, z, 0.5, 0.34, 0.26, g(n), 'label'),
    );
  if (i === 1)
    return spread(0, 12, 0.18, 0.05).flatMap((x, n) =>
      banded(x, y, z, 0.18, 0.3, 0.1, g(n >> 2), 'label', 0.55, 0.2),
    );
  if (i === 2)
    return spread(0, 10, 0.12, 0.17).flatMap((x, n) =>
      bottle(x, y, 0.2, 0.05, 0.24, g(n >> 2), 'label', 0.06),
    );
  return spread(0, 10, 0.2, 0.08).flatMap((x, n) =>
    n % 2
      ? [cyl(x, y, 0.2, 0.09, 0.14, g(n >> 1))]
      : banded(x, y, z, 0.2, 0.22, 0.16, g(n >> 1), 'label'),
  );
}
function generalLow(k, i, y) {
  const g = (n) => GOODS[(n + k + i) % 3];
  const z = 0.4;
  if (i === 0)
    return spread(0, 5, 0.48, 0.07).flatMap((x, n) =>
      banded(x, y, z, 0.48, 0.34, 0.28, g(n), 'label'),
    );
  return spread(0, 12, 0.14, 0.09).flatMap((x, n) =>
    n % 3 === 2
      ? banded(x, y, z - 0.05, 0.16, 0.26, 0.12, g(n), 'label', 0.5, 0.2)
      : bottle(x, y, 0.28, 0.055, 0.22, g(n), 'label', 0.05),
  );
}

// the pharmacy, picked over (the user's note: a full shelf of medicine you can't take reads
// wrong): what's left is the odd pack, boxes knocked flat, a few bottles, one on its side;
// the first-aid kits are long gone, their shelf bare but for a box of bandages
function pharmacy(k, i, y) {
  const z = 0.31;
  const flip = (x) => (k ? -x : x);
  if (i === 0)
    return [
      ...banded(flip(-0.9), y, z, 0.48, 0.34, 0.26, 'pack', 'white', 0.45, 0.3),
      // one tipped onto its side
      at(flip(0.55), y, 0.19, 0.34, 0.26, 0.48, 'white', { yaw: flip(80) }),
    ];
  if (i === 1)
    return [
      ...spread(flip(-0.95), 2, 0.19, 0.03).map((x) =>
        at(x, y, z - 0.06, 0.19, 0.22, 0.12, 'white'),
      ),
      d(flip(-0.95) - 0.2, flip(-0.95) + 0.2, y + 0.08, y + 0.13, z, z + 0.004, k ? 'blue' : 'red'),
      // knocked flat, askew
      at(flip(0.1), y, 0.2, 0.22, 0.12, 0.19, 'white', { yaw: flip(25) }),
      at(flip(0.9), y, 0.22, 0.22, 0.12, 0.19, 'white', { yaw: flip(-40) }),
    ];
  if (i === 2)
    return [
      ...[-0.6, -0.5].flatMap((x) => bottle(flip(x), y, 0.22, 0.045, 0.13, 'amber', 'cap')),
      // one rolled onto its side
      {
        ...cyl(flip(-0.25), y + 0.045 - 0.065, 0.2, 0.045, 0.13, 'amber'),
        roll: 90,
        yaw: flip(20),
      },
      cyl(flip(0.7), y, 0.19, 0.08, 0.15, 'white', 8),
    ];
  return banded(flip(0.4), y, z, 0.3, 0.2, 0.16, 'white', 'green', 0.4, 0.3);
}

// the pawn shop, picked over (the user's call, as the pharmacy's): the small valuables are
// gone; what's left is what nobody wanted to carry: a boxed TV, a speaker, a radio, games
// knocked over, an empty tool case, a fallen trophy
function pawn(k, i, y) {
  const z = 0.31;
  const flip = (x) => (k ? -x : x);
  if (i === 0)
    return [
      at(flip(-1.2), y, z - 0.13, 0.3, 0.42, 0.26, 'black'),
      lyingZ(flip(-1.2), y + 0.15, z + 0.006, 0.1, 0.012, 'steel'),
      lyingZ(flip(-1.2), y + 0.33, z + 0.006, 0.045, 0.012, 'steel'),
      at(flip(0.45), y, z - 0.06, 1.1, 0.42, 0.12, 'carton', { yaw: flip(4) }),
      d(flip(0.45) - 0.4, flip(0.45) + 0.4, y + 0.08, y + 0.34, z, z + 0.004, 'screen', {
        yaw: flip(4),
      }),
    ];
  if (i === 1)
    // an empty tool case, open, its lid back against the board
    return [
      at(flip(0.7), y, 0.2, 0.42, 0.06, 0.28, 'case'),
      at(flip(0.7), y + 0.06, 0.06, 0.42, 0.24, 0.03, 'case'),
    ];
  if (i === 2)
    // a few games, one run standing, the rest knocked flat
    return [
      ...spread(flip(-0.8), 3, 0.03, 0.012).map((x, n) =>
        at(x, y, 0.2, 0.03, 0.19, 0.14, ['red', 'blue', 'green'][(n + k) % 3]),
      ),
      at(flip(-0.45), y, 0.2, 0.19, 0.03, 0.14, 'white', { yaw: flip(20) }),
      at(flip(-0.2), y, 0.22, 0.19, 0.03, 0.14, 'blue', { yaw: flip(-35) }),
    ];
  // a radio, and a trophy on its side
  return [
    at(flip(-0.6), y, 0.2, 0.46, 0.2, 0.14, 'steel'),
    lyingZ(flip(-0.73), y + 0.1, 0.273, 0.06, 0.006, 'black'),
    lyingZ(flip(-0.47), y + 0.1, 0.273, 0.06, 0.006, 'black'),
    { ...cyl(flip(0.6), y + 0.05 - 0.11, 0.18, 0.05, 0.22, 'brass', 8), roll: 90, yaw: flip(30) },
  ];
}

// the hunting store, picked over (the user's call, as the pharmacy's): the kit worth having
// is gone; a few sleeping bags are left, one fallen off its row, an emptied stove box, a
// lone boot
function outdoor(k, i, y) {
  const flip = (x) => (k ? -x : x);
  if (i === 0) {
    const bag = (x, c, yaw = 0) => [
      { ...lyingZ(x, y + 0.13, 0.26, 0.13, 0.32, c), ...(yaw && { yaw }) },
      { ...lyingZ(x, y + 0.13, 0.26, 0.136, 0.03, 'black'), ...(yaw && { yaw }) },
    ];
    return [
      ...bag(flip(-1.1), k ? 'navy' : 'olive'),
      ...bag(flip(-0.75), 'orange'),
      // rolled out of line
      ...bag(flip(0.5), k ? 'olive' : 'navy', flip(70)),
    ];
  }
  return [
    // the stove's box, opened and emptied, its flap up
    at(flip(-0.6), y, 0.3, 0.3, 0.2, 0.22, 'navy', { yaw: flip(10) }),
    at(flip(-0.6), y + 0.2, 0.2, 0.3, 0.12, 0.01, 'orange', { yaw: flip(10) }),
    // one boot, fallen over: its sole, the foot on it, the shaft lying out behind
    at(flip(0.7), y, 0.26, 0.29, 0.025, 0.13, 'sole', { yaw: flip(-15) }),
    at(flip(0.7), y + 0.025, 0.26, 0.28, 0.08, 0.12, 'boot', { yaw: flip(-15) }),
    at(flip(0.7), y + 0.105, 0.26, 0.12, 0.08, 0.11, 'boot', { yaw: flip(-15) }),
  ];
}

// the museum shop: framed prints leaning on the board below; books and mugs above
function giftShop(k, i, y) {
  if (i === 0) {
    const out = [];
    spread(0, 4, 0.5, 0.2).forEach((x, n) => {
      // leaning back on the board: its foot out on the plinth, its top on the board
      out.push(at(x, y, 0.15, 0.5, 0.4, 0.03, 'frame', { pitch: -12 }));
      out.push(
        at(x, y + 0.05, 0.168, 0.4, 0.3, 0.01, ['print', 'print2', 'print3'][(n + k) % 3], {
          pitch: -12,
        }),
      );
    });
    return out;
  }
  const out = [];
  // books standing in two runs, a bookend each
  for (const cx of k ? [0.75] : [-0.95, 0.75]) {
    spread(cx, 9, 0.04, 0.004).forEach((x, n) =>
      out.push(
        at(
          x,
          y,
          0.3,
          0.04,
          0.2 + ((n * 7 + k) % 4) * 0.02,
          0.16,
          ['book', 'book2', 'book3', 'book4'][(n + k) % 4],
        ),
      ),
    );
    out.push(at(cx + 0.23, y, 0.3, 0.012, 0.18, 0.12, 'black'));
  }
  // mugs, their handles out to the side
  for (const x of spread(k ? -0.85 : -0.1, 4, 0.1, 0.06))
    out.push(
      cyl(x, y, 0.3, 0.045, 0.1, 'mug', 8),
      at(x + 0.055, y + 0.025, 0.3, 0.02, 0.05, 0.012, 'mug'),
    );
  // a boxed jigsaw of the city
  if (k)
    out.push(
      at(-0.15, y, 0.28, 0.4, 0.06, 0.28, 'print2'),
      d(-0.32, 0.02, y + 0.06, y + 0.064, 0.16, 0.4, 'print'),
    );
  return out;
}

// ---------------------------------------------------------------- the prefabs
const tall = (id, name, colors, fill, signNodes = []) =>
  prefab(id, name, ['store'], colors, [
    ...tallFrame(),
    ...sign(1.2, signNodes),
    ...faces(TALL_LEVELS, fill),
  ]);
const low = (id, name, colors, fill) =>
  prefab(id, name, ['store'], colors, [...lowFrame(), ...faces(LOW_LEVELS, fill)]);

const S = TALL.top;
/** A cross on the header's sign, on its +z face (sign mirrors it). */
const cross = (color) => [
  d(-0.1, 0.1, S + 0.09, S + 0.13, 0.076, 0.08, color),
  d(-0.02, 0.02, S + 0.05, S + 0.17, 0.08, 0.084, color),
];

const prefabs = [
  tall(
    'retail-gondola-tall',
    'Tall retail gondola',
    {
      base: '#5a5f63',
      body: '#d7d9d8',
      'goods-a': '#e07b2e',
      'goods-b': '#3f6f9a',
      'goods-c': '#e6e0d3',
      edge: '#8d9296',
      label: '#2b2d33',
      header: '#2b2d33',
      sign: '#e6e0d3',
    },
    generalTall,
  ),
  tall(
    'pharmacy-gondola',
    'Pharmacy gondola',
    {
      base: '#5a5f63',
      body: '#e4e6e3',
      edge: '#3d7a55',
      header: '#3d7a55',
      sign: '#f2efe4',
      pack: '#9fc4dc',
      white: '#eeece6',
      red: '#c0453a',
      blue: '#3f6f9a',
      green: '#4f8a5a',
      amber: '#b8742e',
      cap: '#f4f4f0',
      kit: '#b83a32',
    },
    pharmacy,
    cross('green'),
  ),
  tall(
    'pawn-gondola',
    'Pawn shop gondola',
    {
      base: '#3a3d40',
      body: '#c9cbc8',
      edge: '#d9a441',
      header: '#2b2d33',
      sign: '#d9a441',
      black: '#26282b',
      steel: '#9aa1a6',
      carton: '#a88458',
      screen: '#3a4650',
      tool: '#e0b02e',
      tool2: '#2e8a8a',
      case: '#b8413a',
      red: '#b8413a',
      blue: '#3f6f9a',
      green: '#4f8a5a',
      white: '#e6e0d3',
      brass: '#c9a23a',
      velvet: '#6b2430',
    },
    pawn,
  ),
  low(
    'store-shelf-low',
    'Low store shelf',
    {
      base: '#5a5f63',
      body: '#d7d9d8',
      edge: '#8d9296',
      'goods-a': '#b8413a',
      'goods-b': '#e6e0d3',
      'goods-c': '#2f7f86',
      label: '#2b2d33',
    },
    generalLow,
  ),
  low(
    'outdoor-shelf-low',
    'Outdoor gear shelf',
    {
      base: '#3a3d40',
      body: '#7a6a55',
      edge: '#3a3d40',
      olive: '#4f6b3a',
      orange: '#c0602e',
      navy: '#2f4a6a',
      black: '#2b2b2b',
      lantern: '#3d5a3a',
      'lamp-glass': '#e6d98c',
      canister: '#2f5f9a',
      steel: '#9aa3a8',
      boot: '#6b4a2e',
      sole: '#2b2b2b',
      canteen: '#5f7f6a',
    },
    outdoor,
  ),
  low(
    'gift-shop-shelf',
    'Museum shop shelf',
    {
      base: '#3a2f28',
      body: '#5a4636',
      edge: '#c9a23a',
      frame: '#2e2a26',
      print: '#5d7d8a',
      print2: '#b89a5a',
      print3: '#7a2e2a',
      book: '#7a2e2a',
      book2: '#2f4a6a',
      book3: '#d8d0c0',
      book4: '#3d5a3a',
      black: '#2b2b2b',
      mug: '#f0ede6',
    },
    giftShop,
  ),
];

// The museum shop's shelf with one face, to stand against a wall: its back at -z, 0.47 m deep.
{
  const gift = prefabs.find((p) => p.id === 'gift-shop-shelf');
  const zs = (n) => [n.pos[2] - (n.size?.[2] ?? 0) / 2, n.pos[2] + (n.size?.[2] ?? 0) / 2];
  const nodes = gift.nodes.flatMap((n) => {
    const [z0, z1] = zs(n);
    if (z1 <= 0.001 || n.pos[2] < -0.05) return [];
    const from = Math.max(z0, -0.02);
    const size = n.size && [n.size[0], n.size[1], r3(z1 - from)];
    const z = n.size ? (from + z1) / 2 : n.pos[2];
    return [{ ...n, pos: [n.pos[0], n.pos[1], r3(z - 0.215)], ...(size ? { size } : {}) }];
  });
  prefabs.push({ ...gift, id: 'gift-shop-wall-shelf', name: 'Museum shop shelf, one face', front: 0, nodes });
}

await writePrefabs(prefabs, { by: import.meta.url, replace: process.argv.includes('--replace') });
