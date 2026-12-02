// The Port's dry dock and radar tower (the user's calls), used by gen-port.mjs.
//
// - The dry dock (map coordinates; part of the Shipyard Workshop, where the image's paint
//   shop and quay store stood): a basin 7 m deep cut into the quay (terrain holes, a
//   concrete floor and walls), its gate on a short inlet from the sea, a hull under
//   construction on keel blocks you walk under, bridges onto its deck from both sides, a
//   gantry crane over it. Ways down: stairs down the north and south walls and a ramp at
//   the head (the AI's way too). Every edge railed but where you step off; the stairs' and
//   the ramp's open sides walled, as an open side there is a long fall.
// - The tower crane (its own frame, by the storage sheds where the image has a big yellow
//   lattice crane): a lattice mast on a ballasted footing, the jib out over the yard, the
//   counter-jib's weights, the cab. Not climbable (the user's call): no ladder, the mast's
//   lattice drawn only; its posts and the footing's ballast are the solid parts.
// - The radar tower (its own frame, on the knoll in the north-west woods): four flights up a
//   7 × 9 m core, switching back, a slab at each level; the glazed cab at 14.4 m, a perch
//   over the west the AI follows you up to, with one way down; the equipment room at its foot.
//
// No loot yet: loot comes last, from the user.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

/** The basin, in the map: x0..x1 dry (x1 the gate's sea face), z0..z1, its floor. */
export const DOCK = { x0: 664, x1: 710, z0: 256, z1: 272, floor: -7 };
/** The inlet between the gate and the sea: sea bed. */
export const INLET = { x0: 710, x1: 716 };

/** The dry dock's nodes, in the map. */
export function dryDock({ C }) {
  const { x0, x1, z0, z1, floor } = DOCK;
  const n = [];
  const G = x1 - 2; // the gate's basin face
  const rail = (id, a, b, c, alongX, y0 = 0) =>
    n.push(
      ided(
        id,
        alongX
          ? box(a, c - 0.05, b, c + 0.05, y0, y0 + 1.1, C.crane)
          : box(c - 0.05, a, c + 0.05, b, y0, y0 + 1.1, C.crane),
      ),
    );
  /** A rail along a line from a to b with gaps [g0, g1] where you step off. */
  const rails = (id, a, b, c, alongX, gaps, y0 = 0) => {
    let t = a;
    let k = 0;
    for (const [g0, g1] of [...gaps, [b, b]]) {
      if (g0 - t > 0.3) rail(`${id}-${++k}`, t, g0, c, alongX, y0);
      t = g1;
    }
  };
  // the basin: floor, walls, the gate (walk across its top)
  n.push(ided('dd-floor', box(x0, z0, G, z1, floor - 0.5, floor, C.concrete)));
  n.push(ided('dd-wall-n', box(x0, z0, G, z0 + 1, floor, 0, C['quay-face'])));
  n.push(ided('dd-wall-s', box(x0, z1 - 1, G, z1, floor, 0, C['quay-face'])));
  n.push(ided('dd-wall-w', box(x0, z0 + 1, x0 + 1, z1 - 1, floor, 0, C['quay-face'])));
  n.push(ided('dd-gate', box(G, z0, x1, z1, floor, 0.4, C.hull)));
  // the north stairs (rising west to a landing), the south stairs (rising east), the ramp
  n.push({
    type: 'stairs',
    id: 'dd-stairs-n',
    color: C.concrete,
    pos: [696, floor, z0 + 2.5],
    yaw: -90,
    size: [3, -floor, 12],
  });
  n.push(ided('dd-landing-n', box(686, z0 + 1, 690, z0 + 4, floor, 0, C.concrete)));
  n.push({
    type: 'stairs',
    id: 'dd-stairs-s',
    color: C.concrete,
    pos: [676, floor, z1 - 2.5],
    yaw: 90,
    size: [3, -floor, 12],
  });
  n.push(ided('dd-landing-s', box(682, z1 - 4, 686, z1 - 1, floor, 0, C.concrete)));
  n.push({
    type: 'ramp',
    id: 'dd-ramp',
    color: C.concrete,
    pos: [x0 + 9, floor, (z0 + z1) / 2],
    yaw: -90,
    size: [5, -floor, 16],
  });
  // the open sides of the flights and the ramp, walled to a rail's height over the quay
  n.push(ided('dd-stairs-n-side', box(690, z0 + 4, 702, z0 + 4.1, floor, 1.1, C['quay-face'])));
  n.push(ided('dd-stairs-s-side', box(670, z1 - 4.1, 682, z1 - 4, floor, 1.1, C['quay-face'])));
  n.push(ided('dd-ramp-side-n', box(x0 + 1, 261.4, x0 + 17, 261.5, floor, 1.1, C['quay-face'])));
  n.push(ided('dd-ramp-side-s', box(x0 + 1, 266.5, x0 + 17, 266.6, floor, 1.1, C['quay-face'])));
  // the hull on its keel blocks, the bridges onto it
  for (let k = 0; k < 5; k++) {
    const bx = 686 + k * 4.5;
    n.push(
      ided(`dd-keel-block-${k + 1}`, box(bx, 262, bx + 1.6, 266, floor, floor + 2.2, C.concrete)),
    );
  }
  n.push(ided('dd-hull', box(684, 260.5, 706, 267.5, floor + 2.2, 0.4, C.hull)));
  n.push(ided('dd-hull-deck', drawn(684.05, 260.55, 705.95, 267.45, 0.4, 0.41, C.deck)));
  n.push(ided('dd-bridge-n', box(702.5, z0 + 1, 705.5, 260.5, -0.1, 0.4, C.fence)));
  n.push(ided('dd-bridge-s', box(686.5, 267.5, 689.5, z1 - 1, -0.1, 0.4, C.fence)));
  // rails: the basin's rim, the landings' open sides, the gate, the bridges, the hull's deck
  // (the gantry's leg beams stand on the walls between 689.5 and 700.5: they're the edge there)
  rails('dd-rail-n', x0, G, z0 + 0.95, true, [
    [686, 700.5],
    [702.5, 705.5],
  ]);
  rails('dd-rail-s', x0, G, z1 - 0.95, true, [[682, 700.5]]);
  rails('dd-rail-w', z0 + 1, z1 - 1, x0 + 0.95, false, [[261.5, 266.5]]);
  rail('dd-landing-n-rail-w', z0 + 1, z0 + 4, 686.05, false);
  rail('dd-landing-n-rail-s', 686, 690, z0 + 3.95, true);
  rail('dd-landing-s-rail-e', z1 - 4, z1 - 1, 685.95, false);
  rail('dd-landing-s-rail-n', 682, 686, z1 - 3.95, true);
  rail('dd-gate-rail-w', z0, z1, G + 0.05, false, 0.4);
  rail('dd-gate-rail-e', z0, z1, x1 - 0.05, false, 0.4);
  for (const [k, x] of [
    ['n', 702.5],
    ['s', 686.5],
  ]) {
    const [za, zb] = k === 'n' ? [z0 + 1, 260.5] : [267.5, z1 - 1];
    rail(`dd-bridge-${k}-rail-w`, za, zb, x + 0.05, false, 0.4);
    rail(`dd-bridge-${k}-rail-e`, za, zb, x + 2.95, false, 0.4);
  }
  rails('dd-hull-rail-n', 684, 706, 260.55, true, [[702.5, 705.5]], 0.4);
  rails('dd-hull-rail-s', 684, 706, 267.45, true, [[686.5, 689.5]], 0.4);
  rail('dd-hull-rail-w', 260.6, 267.4, 684.05, false, 0.4);
  rail('dd-hull-rail-e', 260.6, 267.4, 705.95, false, 0.4);
  // the gantry crane over the hull, its leg beams along the basin's walls, its load hung high
  n.push(prefab('gantry-crane', 695, (z0 + z1) / 2, { id: 'dd-gantry', yaw: 90 }));
  return n;
}

/** The radar tower in its own frame: the core 7 × 9 m, the door on +z. */
export function radarTower({ C }) {
  const n = [];
  const [hx, hz] = [3.5, 5];
  const L = 3.6; // a level's rise
  const LEVELS = 4; // the cab's floor at LEVELS × L
  const A = [-3.3, -1.1];
  const B = [1.1, 3.3];
  const FZ = [-3.5, 3.5];
  const glass = C['ship-glass'];
  const rooms = [];
  const openings = [
    {
      axis: 'x',
      c: hz,
      at: 0,
      w: 1.4,
      y: 0,
      h: 2.3,
      door: { color: C.fence, name: 'Radar tower' },
    },
    {
      axis: 'z',
      c: hx,
      at: 3.5,
      w: 1.1,
      y: 0,
      h: 2.2,
      door: { color: C.fence, name: 'Equipment room' },
    },
  ];
  for (let k = 0; k <= LEVELS; k++) {
    const y = k * L;
    const top = k === LEVELS ? y + 3 : y + L - 0.2;
    rooms.push({ r: [-hx, -hz, hx, hz], yb: y, yt: top });
    if (k > 0 && k < LEVELS) {
      openings.push({ axis: 'z', c: -hx, at: 0, w: 1, y: y + 1, h: 1, glass });
      openings.push({ axis: 'z', c: hx, at: -1.5, w: 1, y: y + 1, h: 1, glass });
    }
  }
  // the cab: glazed all round
  const cy = LEVELS * L;
  openings.push({ axis: 'x', c: -hz, at: 0, w: 6, y: cy + 0.9, h: 1.7, glass });
  openings.push({ axis: 'x', c: hz, at: 0, w: 6, y: cy + 0.9, h: 1.7, glass });
  openings.push({ axis: 'z', c: -hx, at: 0, w: 8, y: cy + 0.9, h: 1.7, glass });
  openings.push({ axis: 'z', c: hx, at: 0, w: 8, y: cy + 0.9, h: 1.7, glass });
  // the equipment room at the foot, on the +x side
  rooms.push({ r: [hx, 0, hx + 6, 7], yb: 0, yt: 3.2 });
  openings.push({ axis: 'x', c: 7, at: hx + 3, w: 2, y: 1, h: 1, glass });
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms,
      openings,
      inside: C['ship-inside'],
      outside: C.superstructure,
    }),
  );
  n.push(ided('rt-equipment-roof', box(hx, -0.2, hx + 6.2, 7.2, 3.2, 3.45, C.superstructure)));
  // the flights: lane A rising +z on even levels, lane B rising −z on odd; slabs between
  for (let k = 0; k < LEVELS; k++) {
    const lane = k % 2 ? B : A;
    n.push({
      type: 'stairs',
      id: `rt-stairs-${k + 1}`,
      color: C.fence,
      pos: [(lane[0] + lane[1]) / 2, k * L, 0],
      yaw: k % 2 ? 180 : 0,
      size: [lane[1] - lane[0], L, FZ[1] - FZ[0]],
    });
    // the flight's inner side walled, so its edge isn't a drop
    const wx = k % 2 ? [B[0] - 0.1, B[0]] : [A[1], A[1] + 0.1];
    n.push(
      ided(
        `rt-stairs-${k + 1}-side`,
        box(wx[0], FZ[0], wx[1], FZ[1], k * L, (k + 1) * L - 0.2, C.fence),
      ),
    );
    // the slab it arrives at, open over it; railed round that hole
    const y = (k + 1) * L;
    n.push(
      ...union([[-hx, -hz, hx, hz]], [[lane[0], FZ[0], lane[1], FZ[1]]], y - 0.2, y, C.deck).map(
        (b, j) => ided(`rt-floor-${k + 1}-${j + 1}`, b),
      ),
    );
    n.push(ided(`rt-rail-${k + 1}-side`, box(wx[0], FZ[0], wx[1], FZ[1], y, y + 1.1, C.crane)));
    const zEnd = k % 2 ? FZ[1] : FZ[0]; // the hole's end away from the flight's top
    n.push(
      ided(
        `rt-rail-${k + 1}-end`,
        box(lane[0], zEnd - 0.05, lane[1], zEnd + 0.05, y, y + 1.1, C.crane),
      ),
    );
  }
  n.push(
    ided(
      'rt-roof',
      box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, cy + 3, cy + 3.3, C.superstructure),
    ),
  );
  // the radar on its mast, out of reach
  n.push(ided('rt-mast', drawn(-0.2, -0.2, 0.2, 0.2, cy + 3.3, cy + 6, C.fence)));
  n.push(ided('rt-radar', drawn(-3, -0.3, 3, 0.3, cy + 6, cy + 6.6, C.superstructure)));
  // furnishings (no loot)
  n.push(prefab('monitor-desk', -2.2, -hz + 0.9, { id: 'rt-cab-desk-1' }, cy)); // clear of the stairs' landing
  n.push(prefab('monitor-desk', -2, hz - 0.9, { id: 'rt-cab-desk-2', yaw: 180 }, cy));
  n.push(prefab('server-row', hx + 3, 2, { id: 'rt-servers' }));
  n.push(prefab('electrical-cabinet', hx + 5.4, 5.5, { id: 'rt-cabinet', yaw: -90 }));
  return n;
}

/**
 * The tower crane: +x along the jib, origin at the mast's foot. Built to read big from across
 * the map (the user's note: the first one read small and thin, with nothing on the jib's
 * end): a 2.4 m mast of heavy posts, a deep triangular jib tapering to a closed tip with
 * its sheave and a warning light, a pyramid head with paired ties, a decked counter-jib
 * with its winch house and weight slabs, and a container hanging from the hook high over
 * the yard. Not climbable: no ladder, the bracing drawn only, from 3 m up; the posts, the
 * footing and its ballast are the solid parts.
 */
export function towerCrane({ C, id = 'tower-crane', H = 46, JIB = 55, TAIL = 16 }) {
  const n = [];
  const yel = C.crane;
  const dark = C['crane-dark'];
  const add = (k, node) => n.push({ id: `${id}-${k}`, ...node });
  const bar = (k, a, b, w, color = dark, extra = {}) =>
    n.push(along(a, b, w, w, color, { id: `${id}-${k}`, ...extra }));
  const M = 1.2; // the posts' half spacing
  const P = 0.18; // the posts' half width
  add('footing', box(-4, -4, 4, 4, -0.3, 0.8, C.concrete));
  for (const [k, sx, sz] of [
    [1, -1, -1],
    [2, 1, -1],
    [3, -1, 1],
    [4, 1, 1],
  ]) {
    const [x0, x1] = sx < 0 ? [-3.9, -1.9] : [1.9, 3.9];
    const [z0, z1] = sz < 0 ? [-3.9, -1.9] : [1.9, 3.9];
    add(`ballast-${k}`, box(x0, z0, x1, z1, 0.8, 2, C['quay-face']));
    add(
      `post-${k}`,
      box(sx * M - P, sz * M - P, sx * M + P, sz * M + P, 0.8, H, yel, { landmark: true }),
    );
  }
  // the mast's bracing: a band and a diagonal on each face every 3 m, from 3 m up
  const faces = [
    [
      [-M, -M],
      [M, -M],
    ],
    [
      [M, -M],
      [M, M],
    ],
    [
      [M, M],
      [-M, M],
    ],
    [
      [-M, M],
      [-M, -M],
    ],
  ];
  for (let y = 3, k = 1; y + 3 <= H; y += 3, k++)
    faces.forEach(([[ax, az], [bx, bz]], f) => {
      add(
        `band-${k}-${f + 1}`,
        drawn(
          Math.min(ax, bx) - 0.1,
          Math.min(az, bz) - 0.1,
          Math.max(ax, bx) + 0.1,
          Math.max(az, bz) + 0.1,
          y,
          y + 0.2,
          yel,
        ),
      );
      const [lo, hi] =
        k % 2
          ? [
              [ax, az],
              [bx, bz],
            ]
          : [
              [bx, bz],
              [ax, az],
            ];
      bar(`brace-${k}-${f + 1}`, [lo[0], y + 0.15, lo[1]], [hi[0], y + 3, hi[1]], 0.16);
    });
  // the slewing ring and the cab on its side
  const JY = H + 1.4; // the jib's bottom chords
  add('slewing', drawn(-1.7, -1.7, 1.7, 1.7, H, JY, dark, { landmark: true }));
  add('cab', drawn(1.4, 1.3, 4, 3.7, H - 0.6, H + 2.2, yel, { landmark: true }));
  add('cab-roof', drawn(1.3, 1.2, 4.1, 3.8, H + 2.2, H + 2.4, dark));
  add('cab-glass-front', drawn(4, 1.5, 4.06, 3.5, H + 0.4, H + 1.9, C['ship-glass']));
  add('cab-glass-side', drawn(1.7, 3.7, 3.8, 3.76, H + 0.4, H + 1.9, C['ship-glass']));
  // the jib: two bottom chords, a top chord tapering toward the tip, braced in a W
  const Z = 1; // the bottom chords' half spacing
  const topAt = (x) => JY + 2.6 - (1.4 * x) / JIB; // the top chord's underside
  add(
    'jib-chord-a',
    drawn(-1.7, -Z - 0.17, JIB, -Z + 0.17, JY, JY + 0.34, yel, { landmark: true }),
  );
  add('jib-chord-b', drawn(-1.7, Z - 0.17, JIB, Z + 0.17, JY, JY + 0.34, yel, { landmark: true }));
  bar('jib-chord-top', [0, topAt(0) + 0.17, 0], [JIB, topAt(JIB) + 0.17, 0], 0.34, yel, {
    landmark: true,
  });
  const STEP = 4.5;
  for (let x = 1.7, k = 1; x + STEP <= JIB + 0.01; x += STEP, k++) {
    const mid = x + STEP / 2;
    for (const [s, z] of [
      ['a', -Z],
      ['b', Z],
    ]) {
      bar(`jib-up-${k}${s}`, [x, JY + 0.3, z], [mid, topAt(mid), 0], 0.14);
      bar(`jib-down-${k}${s}`, [mid, topAt(mid), 0], [x + STEP, JY + 0.3, z], 0.14);
    }
    add(`jib-cross-${k}`, drawn(x - 0.08, -Z, x + 0.08, Z, JY, JY + 0.2, dark));
  }
  // the tip: an end frame closing the truss, the sheave, a warning light
  add(
    'jib-tip',
    drawn(JIB, -Z - 0.2, JIB + 0.5, Z + 0.2, JY - 0.1, topAt(JIB) + 0.4, yel, { landmark: true }),
  );
  add('jib-sheave', drawn(JIB + 0.5, -0.4, JIB + 1.3, 0.4, JY - 0.7, JY + 0.5, dark));
  add(
    'jib-light',
    drawn(JIB + 0.05, -0.2, JIB + 0.45, 0.2, topAt(JIB) + 0.4, topAt(JIB) + 0.8, '#c0392b'),
  );
  // the head: a pyramid over the mast, its ties paired to the jib and the tail
  const AY = JY + 10;
  for (const [k, sx, sz] of [
    [1, -1, -1],
    [2, 1, -1],
    [3, -1, 1],
    [4, 1, 1],
  ])
    bar(`head-leg-${k}`, [sx * 1.1, JY + 0.3, sz * 1.1], [0, AY, 0], 0.3, yel, { landmark: true });
  add('head-cap', drawn(-0.4, -0.4, 0.4, 0.4, AY - 0.3, AY + 0.5, dark));
  for (const [s, z] of [
    ['a', -0.2],
    ['b', 0.2],
  ]) {
    bar(`tie-jib-${s}`, [0, AY, z], [JIB * 0.62, topAt(JIB * 0.62) + 0.34, z], 0.14);
    bar(`tie-tail-${s}`, [0, AY, z * 5], [-TAIL + 1.5, JY + 0.6, z * 5], 0.14);
  }
  // the counter-jib: chords, a deck with rails, the winch house, the weight slabs
  add('cj-chord-a', drawn(-TAIL, -1.3, -1.7, -1, JY, JY + 0.45, yel, { landmark: true }));
  add('cj-chord-b', drawn(-TAIL, 1, -1.7, 1.3, JY, JY + 0.45, yel, { landmark: true }));
  add('cj-deck', drawn(-TAIL, -1, -1.7, 1, JY + 0.3, JY + 0.4, dark));
  for (const [s, z] of [
    ['a', -1.3],
    ['b', 1.2],
  ])
    add(`cj-rail-${s}`, drawn(-TAIL + 3.5, z, -1.7, z + 0.1, JY + 1.4, JY + 1.5, yel));
  add('winch-house', drawn(-8.5, -1, -4.5, 1, JY + 0.4, JY + 2.6, dark, { landmark: true }));
  for (let k = 0; k < 4; k++)
    add(
      `weight-${k + 1}`,
      drawn(
        -TAIL + k * 0.85,
        -1.6,
        -TAIL + k * 0.85 + 0.8,
        1.6,
        JY - 3.4,
        JY + 0.9,
        k % 2 ? '#8c8a84' : C.concrete,
        { landmark: true },
      ),
    );
  // the trolley, the hook block and a container hanging from it, high over the yard
  const TX = JIB * 0.55;
  const LY = 22; // the container's underside
  add('trolley', drawn(TX - 1.2, -1.2, TX + 1.2, 1.2, JY - 0.7, JY, dark));
  for (const [s, z] of [
    ['a', -0.3],
    ['b', 0.3],
  ])
    add(
      `rope-${s}`,
      drawn(TX - 0.05, z - 0.05, TX + 0.05, z + 0.05, LY + 5.2, JY - 0.7, '#2f2f30'),
    );
  add('hook-block', drawn(TX - 0.6, -0.6, TX + 0.6, 0.6, LY + 4, LY + 5.2, yel));
  for (const [k, cx, cz] of [
    [1, -2.8, -1.1],
    [2, 2.8, -1.1],
    [3, -2.8, 1.1],
    [4, 2.8, 1.1],
  ])
    bar(`sling-${k}`, [TX, LY + 4, 0], [TX + cx, LY + 2.6, cz], 0.06, '#2f2f30');
  add('load', drawn(TX - 3, -1.2, TX + 3, 1.2, LY, LY + 2.6, '#2f5f8a', { landmark: true }));
  return n;
}
