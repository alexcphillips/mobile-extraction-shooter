// Calder's subway (CA-3), built under the plaza for scripts/gen-calder.mjs: a New York-style
// station on two levels (docs/features/maps/calder.md → The subway). The mezzanine (fare
// control, a token booth) takes the three entrances' short stairs; it overlooks the hall,
// where two side platforms flank three tracks with a stalled train on the middle one. A
// stair from the mezzanine down to the north platform, a footbridge over the tracks at the
// east end with a stair down to each platform, and steps down to the track bed at the
// platforms' east ends, so the AI reaches every part; players can also cut through the
// train. A short track stub west, and the east tunnel: the far exit, an extract.
//
// Everything below ground stands in terrain holes: rooms' walls run up to the street (0),
// their ceilings fill between the walls, the block slabs above keep holes only where a
// stairwell comes up. All the rects are on the terrain's 2 m cells.
import { box, group, prefab, r2 } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { runLength, stairRun } from './mapkit/runs.mjs';

/** plazaShaft → plaza-shaft, for ids. */
export const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Floor levels below the street. */
export const LEVEL = { mezzanine: -5, platform: -9.7, bed: -11 };
const TRACK_Y = LEVEL.bed + 0.2; // a track's origin: its ballast hangs 0.2 below
const T = 0.4; // floor slab thickness
const W = 0.1; // half a wall

const C = {
  tile: '#c9c6b6',
  floor: '#5f5e59',
  platform: '#8c8a83',
  edge: '#d9b43a',
  ceiling: '#3b3e42',
  column: '#4a5a4e',
  rail: '#2f5a3a',
  stair: '#7a7870',
  fare: '#585d61',
};

// The spaces, [x0, z0, x1, z1]: walls stand on their edges.
const R = {
  hall: [146, 148, 266, 182],
  mezzanine: [146, 140, 206, 148],
  stub: [136, 154, 146, 176],
  tunnel: [266, 154, 294, 176],
  plazaShaft: [176, 128, 188, 134],
  plazaLink: [184, 134, 188, 140],
  hotelShaft: [198, 102, 202, 112],
  hotelLink: [198, 112, 202, 140],
  pocketShaft: [110, 126, 122, 130],
  pocketLink: [122, 126, 150, 130],
  pocketDrop: [146, 130, 150, 140],
};
const SHAFTS = ['plazaShaft', 'hotelShaft', 'pocketShaft'];

/**
 * The entrances' flights: each climbs from the mezzanine to its top at the street, on its
 * shaft's open side, filling the shaft wall to wall (no gap to fall down beside it).
 */
const ENTRANCES = [
  { id: 'plaza-entrance', shaft: 'plazaShaft', top: [176 + W, 131], yaw: -90 },
  { id: 'hotel-entrance', shaft: 'hotelShaft', top: [200, 102 + W], yaw: 180 },
  { id: 'pocket-entrance', shaft: 'pocketShaft', top: [110 + W, 128], yaw: -90 },
];
/** One straight flight, its base on the floor it starts from. */
const FLIGHT = { flight: 6, base: 0 };

/**
 * Where each stairwell opens in the street (or a floor): over its flight only, so the
 * landing at its foot stays roofed. `{ id, r, flight, open }`: `open` the top's side.
 */
export function openings(slab) {
  return ENTRANCES.map((e) => {
    const [x0, z0, x1, z1] = R[e.shaft];
    const width = Math.min(x1 - x0, z1 - z0) - 2 * W;
    const flight = { ...FLIGHT, rise: slab - LEVEL.mezzanine, width };
    const len = runLength('stairs', flight).length;
    const a = (e.yaw * Math.PI) / 180;
    const [dx, dz] = [Math.round(Math.sin(a)), Math.round(Math.cos(a))]; // the axes only
    const foot = [e.top[0] - dx * len, e.top[1] - dz * len];
    const [hx, hz] = [Math.abs(dz) * (width / 2), Math.abs(dx) * (width / 2)];
    const r = [
      r2(Math.min(e.top[0], foot[0]) - hx),
      r2(Math.min(e.top[1], foot[1]) - hz),
      r2(Math.max(e.top[0], foot[0]) + hx),
      r2(Math.max(e.top[1], foot[1]) + hz),
    ];
    const open = dx < 0 ? 'w' : dx > 0 ? 'e' : dz < 0 ? 'n' : 's';
    return { ...e, r, flight, open };
  });
}

/** The spaces below ground, for whatever the street above them needs to know. */
export const SPACES = R;

/** Terrain cells to leave out: every space below ground, [i, j] from the origin. */
export function terrainHoles(origin, cell) {
  const out = new Set();
  for (const [x0, z0, x1, z1] of Object.values(R))
    for (let x = x0; x < x1; x += cell)
      for (let z = z0; z < z1; z += cell)
        out.add(`${(x - origin[0]) / cell},${(z - origin[1]) / cell}`);
  return [...out].map((k) => k.split(',').map(Number));
}

/** The station's nodes. `slab` is the street's block level (the curb). */
export function subway(slab) {
  const nodes = [];
  const M = LEVEL.mezzanine;
  const P = LEVEL.platform;
  const B = LEVEL.bed;
  const id = (s) => `subway-${kebab(s)}`;
  const solid = (name, x0, z0, x1, z1, y0, y1, color, extra = {}) =>
    nodes.push(box(x0, z0, x1, z1, y0, y1, color, { id: id(name), ...extra }));

  // walls: every room up to the street (0), the shafts to the curb; openings join them
  const door = 2.8;
  nodes.push(
    ...roomWalls({
      rooms: [
        { r: R.hall, yb: B, yt: 0 },
        { r: R.mezzanine, yb: M, yt: 0 },
        { r: R.stub, yb: B, yt: 0 },
        { r: R.tunnel, yb: B, yt: 0 },
        { r: R.plazaLink, yb: M, yt: 0 },
        { r: R.hotelLink, yb: M, yt: 0 },
        { r: R.pocketLink, yb: M, yt: 0 },
        { r: R.pocketDrop, yb: M, yt: 0 },
        ...SHAFTS.map((k) => ({ r: R[k], yb: M, yt: 0 })),
      ],
      openings: [
        // into the mezzanine from the three links
        { axis: 'x', c: 140, at: 148, w: 3.6, y: M, h: door },
        { axis: 'x', c: 140, at: 186, w: 3.6, y: M, h: door },
        { axis: 'x', c: 140, at: 200, w: 3.6, y: M, h: door },
        // the mezzanine opens over the hall
        { axis: 'x', c: 148, at: 176, w: 59, y: M, h: 4.4 },
        // the tracks run on west and east
        { axis: 'z', c: 146, at: 165, w: 21.6, y: B, h: 5 },
        { axis: 'z', c: 266, at: 165, w: 21.6, y: B, h: 5 },
        // shafts to their links, and the pocket link's turn
        { axis: 'x', c: 134, at: 186, w: 3.6, y: M, h: door },
        { axis: 'x', c: 112, at: 200, w: 3.6, y: M, h: door },
        { axis: 'z', c: 122, at: 128, w: 3.6, y: M, h: door },
        { axis: 'x', c: 130, at: 148, w: 3.6, y: M, h: door },
      ],
      inside: C.tile,
      outside: C.tile,
    }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n })),
  );

  // floors and ceilings, inside the walls
  const inset = ([x0, z0, x1, z1]) => [x0 + W, z0 + W, x1 - W, z1 - W];
  for (const k of ['hall', 'stub', 'tunnel'])
    solid(`${k}-floor`, ...inset(R[k]), B - T, B, C.floor);
  for (const k of ['plazaLink', 'hotelLink', 'pocketLink', 'pocketDrop', ...SHAFTS])
    solid(`${k}-floor`, ...inset(R[k]), M - T, M, C.floor);
  solid('hall-ceiling', ...inset(R.hall), -0.6, 0, C.ceiling);
  solid('mezzanine-ceiling', ...inset(R.mezzanine), -0.6, 0, C.ceiling);
  for (const k of ['stub', 'tunnel']) solid(`${k}-ceiling`, ...inset(R[k]), -6, 0, C.ceiling);
  for (const k of ['plazaLink', 'hotelLink', 'pocketLink', 'pocketDrop'])
    solid(`${k}-ceiling`, ...inset(R[k]), M + 3, 0, C.ceiling);

  // the mezzanine's floor: its own strip, then a balcony out over the north platform
  solid('mezzanine-floor', 146 + W, 140 + W, 206, 148 - W, M - T, M, C.floor);
  solid('mezzanine-balcony', 146 + W, 148 + W, 206, 156, M - T, M, C.floor);
  // over the wall's top between the two, so the floor reads as one
  solid('mezzanine-seam', 146 + W, 148 - W - 0.05, 206, 148 + W + 0.05, M, M + 0.01, C.floor, {
    collide: false,
  });
  nodes.push(...railing(id('balcony-rail'), [146 + W, 156], [206, 156], M, C.rail));
  nodes.push(...railing(id('balcony-rail-e1'), [206, 148 + W], [206, 149.4], M, C.rail));
  nodes.push(...railing(id('balcony-rail-e2'), [206, 151.6], [206, 156], M, C.rail));
  // fare control across it: turnstile posts with gaps, and the token booth
  for (let z = 140.3, k = 1; z + 1.2 <= 155.8; z += 2.1, k++)
    solid(`fare-${k}`, 169.85, z, 170.15, z + 1.2, M, M + 1, C.fare);
  nodes.push(prefab('guard-booth', 165, 144, { id: id('token-booth'), yaw: 90 }, M));

  // platforms (level with the train's floor) and their yellow edges
  const PX1 = 258; // the platforms stop short of the east wall: steps down to the bed there
  solid('platform-n', 146 + W, 148 + W, PX1, 156, B, P, C.platform);
  solid('platform-s', 146 + W, 174, PX1, 182 - W, B, P, C.platform);
  solid('edge-n', 146 + W, 155.4, PX1, 156, P, P + 0.01, C.edge, { collide: false });
  solid('edge-s', 146 + W, 174, PX1, 174.6, P, P + 0.01, C.edge, { collide: false });
  for (const [k, z] of [
    ['n', 151],
    ['s', 178],
  ])
    nodes.push({
      id: id(`bed-steps-${k}`),
      type: 'stairs',
      pos: [r2(PX1 + 1.3), B, z],
      size: [2.4, r2(P - B), 2.6],
      yaw: -90,
      color: C.stair,
    });

  // tracks, end to end from the stub to the tunnel's end, and buffer stops in the stub
  const TRACKS = [157.65, 165, 172.35];
  for (const [t, z] of TRACKS.entries()) {
    for (let x = R.stub[0] + W + 3, k = 1; x + 3 <= R.tunnel[2] - W; x += 6, k++)
      nodes.push(prefab('track', x, z, { id: id(`track-${t + 1}-${k}`) }, TRACK_Y));
    nodes.push(
      prefab('buffer-stop', R.stub[0] + 1.5, z, { id: id(`buffer-${t + 1}`), yaw: 180 }, TRACK_Y),
    );
  }
  // the stalled train on the middle track
  for (let k = 0; k < 5; k++)
    nodes.push(prefab('subway-car', 160 + k * 18.2, 165, { id: id(`car-${k + 1}`) }, TRACK_Y));

  // stairs: the mezzanine down to the north platform, the footbridge's two
  const withStair = new Set(); // a flight's railings, kept in its level's group
  const run = (name, o) => {
    const len = runLength('stairs', { flight: 6, base: 0, ...o }).length;
    const a = (o.yaw * Math.PI) / 180;
    // (o.x, o.z) is where the top lands: the foot is a run's length back along the climb
    // one straight flight each, no landing, its base on the floor it starts from
    const { node, top } = stairRun({
      flight: 6,
      base: 0,
      ...o,
      id: id(name),
      x: r2(o.x - Math.sin(a) * len),
      z: r2(o.z - Math.cos(a) * len),
    });
    if (Math.hypot(top.x - o.x, top.z - o.z) > 0.3)
      console.warn(`${name}: top lands at ${r2(top.x)}, ${r2(top.z)}, not ${o.x}, ${o.z}`);
    nodes.push(node);
    // a free-standing flight gets a railing up each side: nobody steps off it sideways
    if (o.rails) {
      const [dx, dz] = [Math.round(Math.sin(a)), Math.round(Math.cos(a))];
      const [px, pz] = [dz, -dx];
      const foot = [o.x - dx * len, o.z - dz * len];
      for (const s of [-1, 1]) {
        const o2 = (o.width / 2 + 0.05) * s;
        const rail = railing(
          id(`${name}-rail-${s < 0 ? 'a' : 'b'}`),
          [foot[0] + px * o2, foot[1] + pz * o2],
          [o.x + px * o2, o.z + pz * o2],
          o.y,
          C.rail,
          o.y + o.rise,
        );
        for (const n of rail) withStair.add(n.id);
        nodes.push(...rail);
      }
    }
  };
  const rise = M - P;
  run('mezzanine-stair', {
    rails: true,
    x: 206,
    z: 150.5,
    y: P,
    yaw: -90,
    rise,
    width: 2,
    color: C.stair,
  });
  solid('bridge', 236, 148 + W, 240, 182 - W, M - T, M, C.floor);
  run('bridge-stair-n', {
    rails: true,
    x: 236,
    z: 150.5,
    y: P,
    yaw: 90,
    rise,
    width: 2,
    color: C.stair,
  });
  run('bridge-stair-s', {
    rails: true,
    x: 240,
    z: 180,
    y: P,
    yaw: -90,
    rise,
    width: 2,
    color: C.stair,
  });
  nodes.push(...railing(id('bridge-rail-w1'), [236, 148 + W], [236, 149.4], M, C.rail));
  nodes.push(...railing(id('bridge-rail-w2'), [236, 151.6], [236, 182 - W], M, C.rail));
  nodes.push(...railing(id('bridge-rail-e'), [240, 148 + W], [240, 178.9], M, C.rail));
  nodes.push(...railing(id('bridge-rail-e2'), [240, 181.1], [240, 182 - W], M, C.rail));

  // the stairwells up to the street, railed round their openings but the top's side
  for (const e of openings(slab)) {
    run(e.id, { ...e.flight, x: e.top[0], z: e.top[1], y: M, yaw: e.yaw, color: C.stair });
    const [x0, z0, x1, z1] = e.r;
    const sides = {
      n: [
        [x0, z0],
        [x1, z0],
      ],
      s: [
        [x0, z1],
        [x1, z1],
      ],
      w: [
        [x0, z0],
        [x0, z1],
      ],
      e: [
        [x1, z0],
        [x1, z1],
      ],
    };
    for (const [side, [a, b]] of Object.entries(sides))
      if (side !== e.open) nodes.push(...railing(id(`${e.id}-rail-${side}`), a, b, slab, C.rail));
  }

  // columns: down each platform and between the tracks, clear of the footbridge
  let col = 0;
  for (let x = 152; x <= 256; x += 6) {
    if (x > 234 && x < 242) continue;
    for (const z of [154.6, 175.4, 161.3, 168.7]) {
      const top = z === 154.6 && x - 0.2 < 206 ? M - T : -0.6;
      const bottom = z === 154.6 || z === 175.4 ? P : B;
      const holds = top === M - T; // holding the balcony up: the mezzanine's
      solid(
        `column-${holds ? 'b' : ''}${++col}`,
        x - 0.2,
        z - 0.2,
        x + 0.2,
        z + 0.2,
        bottom,
        top,
        C.column,
      );
    }
  }

  // on the platforms: lost property and the transit police booth
  nodes.push(prefab('kiosk-booth', 197, 178.4, { id: id('newsstand') }, P));
  nodes.push(prefab('kiosk-booth', 173, 151.6, { id: id('lost-property'), yaw: 180 }, P));
  nodes.push(prefab('guard-booth', 251, 151, { id: id('police-booth'), yaw: 90 }, P));
  // two groups, one per level, so each has its own floor height (map-overlaps' bare check)
  const low = (n) =>
    withStair.has(n.id) || (n.pos[1] <= P + 0.01 && !n.id?.startsWith('subway-column-b'));
  return [
    group('subway-platforms', nodes.filter(low)),
    group(
      'subway-mezzanine',
      nodes.filter((n) => !low(n)),
    ),
  ];
}
