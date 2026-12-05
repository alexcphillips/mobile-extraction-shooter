// The Port's coast guard station and mini POIs (the user's calls), used by gen-port.mjs. Each
// is built in its own frame (origin at its middle on the ground) and turned in gen-port:
//
// - The coast guard station (a secondary POI) on the point at the coast loop's bend: two
//   floors, the ops room, the armory (the station's good spot; one way in), the ready room
//   and a walled stairwell below, the crew's bunks and the watch room over the sea above; a
//   boat shed with the RIB on its trailer.
// - The beached trawler (a mini) in the cove west of it: upright on the shore, a gangplank
//   up its side, the wheelhouse you walk into from the foredeck, the fish hold's hatch.
// - The cash van crash (a mini) on the long avenue: an armored van slewed across the lanes
//   into the barriers it knocked aside, its rear doors open; loot in the open.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });

/** The coast guard station: +z toward the sea. */
export function coastGuard({ C }) {
  const n = [];
  const G = 3.4;
  const U = 3.6;
  const UT = 7;
  const [hx, hz] = [11, 6];
  const glass = C['ship-glass'];
  const win = (axis, c, at, w, y) => ({ axis, c, at, w, y, h: 1.3, glass });
  const lane = [8.8, 10.8];
  const flight = [-3.5, 2.5];
  const rooms = [
    { r: [-hx, -hz, -1, hz], yb: 0, yt: G }, // ops room
    { r: [-1, -hz, 5, 0], yb: 0, yt: G }, // armory
    { r: [-1, 0, 5, hz], yb: 0, yt: G }, // ready room
    { r: [5, -hz, hx, hz], yb: 0, yt: G }, // stairwell
    { r: [-hx, -hz, -1, hz], yb: U, yt: UT }, // crew
    { r: [-1, -hz, 5, hz], yb: U, yt: UT }, // watch room
    { r: [5, -hz, hx, hz], yb: U, yt: UT }, // stairwell
  ];
  const openings = [
    { axis: 'x', c: -hz, at: -6, w: 1.6, y: 0, h: 2.3, door: doorOf(C, 'Coast guard') },
    { axis: 'z', c: -hx, at: 2, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Coast guard west') },
    { axis: 'z', c: -1, at: -3, w: 1.1, y: 0, h: 2.1, door: doorOf(C, 'Coast guard armory') },
    { axis: 'z', c: -1, at: 3, w: 1.2, y: 0, h: 2.2 },
    { axis: 'x', c: hz, at: 2, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Coast guard slip') },
    { axis: 'z', c: 5, at: 4, w: 1.2, y: 0, h: 2.2 },
    { axis: 'z', c: hx, at: 4.6, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Coast guard east') },
    win('x', hz, -6, 4, 0.9),
    win('x', -hz, -9.5, 2, 0.9),
    win('x', -hz, -2.5, 2, 0.9),
    // upstairs: crew to the watch room, the watch room to the stairwell; the sea in view
    { axis: 'z', c: -1, at: -4, w: 1, y: U, h: 2.1, door: doorOf(C, 'Crew room') },
    { axis: 'z', c: 5, at: -5, w: 1.2, y: U, h: 2.2 },
    win('x', hz, 2, 5, U + 0.8),
    win('z', hx, -1, 2, U + 0.9),
    win('x', hz, -6, 4, U + 0.9),
    win('x', -hz, -6, 4, U + 0.9),
  ];
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms,
      openings,
      inside: C['ship-inside'],
      outside: C.superstructure,
    }),
  );
  n.push(
    ...union([[-hx, -hz, hx, hz]], [[lane[0], flight[0], lane[1], flight[1]]], G, U, C.deck).map(
      (b, k) => ided(`cg-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('cg-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, UT, UT + 0.3, C.hull)));
  n.push({
    type: 'stairs',
    id: 'cg-stairs',
    color: C.fence,
    pos: [(lane[0] + lane[1]) / 2, 0, (flight[0] + flight[1]) / 2],
    yaw: 180,
    size: [lane[1] - lane[0], U, flight[1] - flight[0]],
  });
  n.push(ided('cg-stairs-wall', box(lane[0] - 0.1, flight[0], lane[0], flight[1], 0, G, C.fence)));
  n.push(
    ided(
      'cg-stairs-rail',
      box(lane[0] - 0.1, flight[0], lane[0], flight[1] + 0.1, U, U + 1.1, C.crane),
    ),
  );
  n.push(
    ided(
      'cg-stairs-rail-s',
      box(lane[0], flight[1], lane[1], flight[1] + 0.1, U, U + 1.1, C.crane),
    ),
  );
  // the radar mast and the flagpole on the roof (out of reach)
  n.push(ided('cg-mast', drawn(1.8, -0.2, 2.2, 0.2, UT + 0.3, UT + 4, C.fence)));
  n.push(ided('cg-radar', drawn(0.4, -0.15, 3.6, 0.15, UT + 4, UT + 4.15, C.superstructure)));
  // furnishings (no loot)
  const put = (name, x, z, id, yaw = 0, y = 0) => n.push(prefab(name, x, z, { id, yaw }, y));
  put('monitor-desk', -6, hz - 0.9, 'cg-ops-desk', 180);
  put('ops-table', -6, -1, 'cg-ops-table');
  put('filing-cabinet', -hx + 0.5, -4, 'cg-ops-files', 90);
  put('gun-wall-rack', 2, -hz + 0.35, 'cg-armory-rack');
  put('metal-cabinet', 4.3, -2.5, 'cg-armory-cabinet', -90);
  put('locker-bank', 2, hz - 0.4, 'cg-ready-lockers', 180);
  put('mall-bench', 2, 2.2, 'cg-ready-bench');
  for (const [k, x] of [
    [1, -9.8],
    [2, -7],
    [3, -4.2],
  ])
    put('bunk-bed', x, -hz + 1.2, `cg-bunk-${k}`, 0, U);
  put('table-and-chairs', -6, 3, 'cg-crew-table', 0, U);
  put('monitor-desk', 2, hz - 0.9, 'cg-watch-desk', 180, U);
  put('server-rack', 4.3, -2, 'cg-watch-radio', -90, U);

  // The boat shed south-west of the station: the RIB on its trailer, the door to the land.
  const S = [-10, 7.5, 2, 16.5];
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: S, yb: 0, yt: 4.5 }],
      openings: [
        { axis: 'x', c: S[1], at: -4, w: 4.5, y: 0, h: 3.6 },
        { axis: 'z', c: S[2], at: 14, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Boat shed') },
        { axis: 'x', c: S[3], at: -4, w: 3, y: 1.2, h: 1.2, glass },
      ],
      inside: C['ship-inside'],
      outside: C.superstructure,
    }).map((w, k) => ({ ...w, id: `cg-shed-wall-${k + 1}` })),
  );
  n.push(
    ided('cg-shed-roof', box(S[0] - 0.3, S[1] - 0.3, S[2] + 0.3, S[3] + 0.3, 4.5, 4.8, C.hull)),
  );
  n.push(ided('cg-rib-trailer', box(-7.2, 11, -6.8, 15, 0, 0.5, C.fence)));
  n.push(ided('cg-rib-trailer-2', box(-5.2, 11, -4.8, 15, 0, 0.5, C.fence)));
  n.push(ided('cg-rib-hull', box(-7.3, 10.2, -4.7, 15.8, 0.5, 1.3, C.crane)));
  n.push(ided('cg-rib-console', box(-6.5, 12.5, -5.5, 13.4, 1.3, 2.2, C['shed-dark'])));
  n.push(prefab('tool-chest', 1.4, 9, { id: 'cg-shed-tools', yaw: -90 }));
  return n;
}

/** The beached trawler: upright on the shore, bow +z, the gangplank up its −x side. */
export function trawler({ C }) {
  const n = [];
  const hullC = '#2f5f6b';
  const D = 2.2; // the deck
  n.push(ided('tr-hull', box(-2.5, -8, 2.5, 6, 0, D, hullC)));
  n.push(ided('tr-bow', box(-1.6, 6, 1.6, 8.2, 0.4, D, hullC)));
  n.push(ided('tr-boot-top', drawn(-2.53, -8.03, 2.53, 6, D - 0.35, D - 0.2, C.superstructure)));
  // the bulwark: high along the +x side and the stern, a gap on −x for the gangplank
  n.push(ided('tr-bulwark-e', box(2.3, -8, 2.5, 6, D, D + 0.7, hullC)));
  n.push(ided('tr-bulwark-s', box(-2.5, -8, 2.3, -7.8, D, D + 0.7, hullC)));
  n.push(ided('tr-bulwark-w', box(-2.5, -7.8, -2.3, -3, D, D + 0.7, hullC)));
  n.push(ided('tr-bulwark-w2', box(-2.5, -0.5, -2.3, 6, D, D + 0.7, hullC)));
  // the wheelhouse aft of midships: a door on −x, glass forward
  n.push(
    ...roomWalls({
      rooms: [{ r: [-1.9, -6.5, 1.9, -2.5], yb: D, yt: D + 2.3 }],
      openings: [
        // the door forward, onto the deck before the hatch (the sides are too close to the rail)
        { axis: 'x', c: -2.5, at: 1.1, w: 1.2, y: D, h: 2 },
        { axis: 'x', c: -2.5, at: -0.7, w: 1.8, y: D + 1, h: 0.9, glass: C['ship-glass'] },
        { axis: 'z', c: -1.9, at: -4.5, w: 1.6, y: D + 1, h: 0.9, glass: C['ship-glass'] },
        { axis: 'z', c: 1.9, at: -4.5, w: 1.6, y: D + 1, h: 0.9, glass: C['ship-glass'] },
      ],
      inside: C['ship-inside'],
      outside: C.superstructure,
    }).map((w, k) => ({ ...w, id: `tr-wheelhouse-${k + 1}` })),
  );
  n.push(ided('tr-wheelhouse-roof', box(-2, -6.6, 2, -2.4, D + 2.3, D + 2.45, C.superstructure)));
  n.push(ided('tr-wheel-console', box(-0.8, -3.1, 0.8, -2.7, D, D + 1, C['shed-dark'])));
  // the fish hold's hatch, the mast, the gantry over the stern (its legs solid)
  n.push(ided('tr-hatch', box(-1.2, 0.5, 1.2, 3.5, D, D + 0.5, C.superstructure)));
  n.push(ided('tr-mast', box(-0.15, 4.3, 0.15, 4.6, D, D + 7, C.superstructure)));
  for (const [k, x] of [
    [1, -2],
    [2, 2],
  ])
    n.push(ided(`tr-gantry-leg-${k}`, box(x - 0.12, -7.7, x + 0.12, -7.45, D, D + 4, C.crane)));
  n.push(ided('tr-gantry-beam', drawn(-2.1, -7.7, 2.1, -7.45, D + 4, D + 4.25, C.crane)));
  n.push(ided('tr-nets', drawn(-1.6, -7.4, 1.6, -6.7, D, D + 0.4, '#4a6b3a')));
  // the gangplank: a ramp up from the shore onto the −x side, square to it
  n.push(
    group(
      'Gangplank',
      [{ type: 'ramp', id: 'tr-gangplank', color: C.fence, pos: [0, 0, 0], size: [1.2, D, 5] }],
      { pos: [-5, 0, -1.75], yaw: 90 },
    ),
  );
  return n;
}

/**
 * The boat jetty (the user's call): a timber jetty off the east headland's rocks into the
 * bay, a harbor launch tied up along its −z side, the extraction on its head and the boat.
 * Its frame: the land end at x 0, +x out over the water, the deck flush with the land (y 0).
 * Falling off isn't a risk (deep water keeps you on), so it has no rails; the launch's deck
 * sits a step down, its rail open on the jetty side to board it. Crates on the jetty's
 * landward half give the head some cover from the shore.
 */
export const JETTY = { L: 24, W: 3, boatDeck: -0.4 };
export function boatJetty({ C }) {
  const n = [];
  const { L, W, boatDeck: BD } = JETTY;
  const hw = W / 2;
  const x0 = 0.3; // clear of the shore's face
  const timber = '#7a6650';
  n.push(ided('bj-deck', box(x0, -hw, L, hw, -0.3, 0, timber)));
  for (let k = 0, x = x0 + 0.5; x < L; k++, x += 4)
    for (const [s, z] of [
      ['n', hw - 0.3],
      ['s', -hw + 0.3],
    ])
      n.push(
        ided(`bj-pile-${s}${k + 1}`, box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, -6.5, -0.3, C.fence)),
      );
  for (const [k, x] of [
    [1, 10],
    [2, 13],
    [3, L - 0.6],
  ])
    n.push(ided(`bj-bollard-${k}`, box(x - 0.2, -hw + 0.1, x + 0.2, -hw + 0.5, 0, 0.5, C.fence)));
  n.push(prefab('wood-pallet-boxes', 6, 0.4, { id: 'bj-crates-1', yaw: 90 }));
  n.push(prefab('steel-barrel', 8, -0.8, { id: 'bj-barrel-1' }));

  // The launch: bow out to sea (+x), across from the jetty's head, its deck a step down.
  const b = [];
  const hull = C.superstructure;
  const top = BD + 0.6; // the gunwale
  b.push(ided('bj-boat-hull', box(-4.5, -1.4, 4.5, 1.4, -1.9, BD, hull)));
  b.push(ided('bj-boat-bow', box(4.5, -0.9, 6, 0.9, -1.6, BD, hull)));
  b.push(ided('bj-boat-boot-top', drawn(-4.53, -1.43, 4.53, 1.43, BD - 0.25, BD - 0.1, '#3d5f8a')));
  // the gunwale: whole on the sea side, bow and stern; open amidships on the jetty side
  b.push(ided('bj-boat-rail-s', box(-4.5, -1.4, 4.5, -1.25, BD, top, hull)));
  b.push(ided('bj-boat-rail-stern', box(-4.5, -1.25, -4.35, 1.25, BD, top, hull)));
  b.push(ided('bj-boat-rail-bow', box(4.35, -1.25, 4.5, 1.25, BD, top, hull)));
  b.push(ided('bj-boat-rail-n1', box(-4.5, 1.25, -2.5, 1.4, BD, top, hull)));
  b.push(ided('bj-boat-rail-n2', box(2.5, 1.25, 4.5, 1.4, BD, top, hull)));
  // the console amidships with its windshield, the outboard on the stern
  b.push(ided('bj-boat-console', box(0.4, -0.5, 1.2, 0.5, BD, BD + 1, C['shed-dark'])));
  b.push(ided('bj-boat-screen', drawn(1.2, -0.6, 1.3, 0.6, BD + 1, BD + 1.45, C['ship-glass'])));
  b.push(ided('bj-boat-seat', box(-0.8, -0.5, -0.2, 0.5, BD, BD + 0.45, C.superstructure)));
  b.push(ided('bj-boat-motor', box(-5.1, -0.3, -4.5, 0.3, -1.4, BD + 0.5, C['shed-dark'])));
  // fenders against the jetty
  for (const [k, x] of [
    [1, -3],
    [2, 3],
  ])
    b.push(
      ided(`bj-boat-fender-${k}`, drawn(x - 0.25, 1.4, x + 0.25, 1.55, BD - 0.6, BD, '#c8642a')),
    );
  n.push(group('Launch', b, { pos: [L - 6, 0, -hw - 1.5] }));
  return n;
}

/**
 * The cash van crash (the user's call): the van crashed nose first into the car park's north
 * wall, through a hole the car park leaves for it, its open rear doors to the junction; the
 * barriers it knocked aside on the way. In the van's frame (its nose on +z); gen-port places
 * it at the car park's hole.
 */
export function cashVanCrash() {
  // The van's cargo box: floor top at 0.8, walls' inner faces at x ±1.05, the cab's bulkhead
  // at z 0.8, the open rear doors at −z (props.md → Armored van). What it was carrying (the
  // user's call: valuables in transit, not raw cash): a safe bolted to the bulkhead and a
  // jewelry case on a shelf on the left wall.
  const FLOOR = 0.8;
  const SHELF = FLOOR + 1.2;
  return [
    prefab('armored-van', 0, 0, { id: 'cash-van' }),
    // the safe bolted to the bulkhead, its door to the rear doors: valuables in transit
    prefab(
      'office-safe',
      0,
      0.42,
      {
        id: 'cash-van-safe',
        yaw: 180,
        loot: {
          container: 'office-safe',
          searched: 'office-safe-open',
          // jewelry from the container-safe table (mythics are loose only: loot-rules.test)
          mix: {
            tables: { 'foreman-jewelry': 1, 'high-value': 0.35, 'craftwork-fine': 0.2 },
            each: true,
          },
        },
      },
      FLOOR,
    ),
    // the case's shelf at chest height, so you see into the case's open front (ground loot
    // is taken only in sight), on two drawn brackets
    { id: 'cash-van-shelf', ...box(-1.04, -1.75, -0.55, -0.85, SHELF - 0.04, SHELF, '#6b6f73') },
    ...[-1.6, -1.0].map((z, k) => ({
      id: `cash-van-shelf-bracket-${k + 1}`,
      ...drawn(-1.04, z - 0.02, -0.7, z + 0.02, SHELF - 0.3, SHELF - 0.04, '#55595d'),
    })),
    prefab('jewelry-case', -0.8, -1.3, { id: 'cash-van-jewelry', yaw: 90 }, SHELF),
    prefab('jersey-barrier', -3.4, -0.6, { id: 'cash-van-barrier-1', yaw: 70 }),
    prefab('jersey-barrier', 3.4, -2.2, { id: 'cash-van-barrier-2', yaw: 20 }),
  ];
}

/**
 * The old quay ruins (the user's call): along the shore from the coast guard's point to the
 * pilot station's pier, on the image's ruined breakwater, a covered way by the water. Its
 * frame: x along the quay (east-south-east), +z toward the sea; it keeps inland of the shore.
 * Cover every 10 m or so, staggered across the strip, so no line runs its length: a roofless
 * shed shell with gaps in its walls, the toppled crane's pedestal and its jib lying across
 * the way, fallen wall slabs, a three-walled hut, clusters of concrete blocks.
 */
export function oldQuay({ C }) {
  const n = [];
  const wall = (id, x0, z0, x1, z1, h, color = C.concrete) =>
    n.push(ided(id, box(x0, z0, x1, z1, 0, h, color)));
  // the shed shell: x −30..−8, z −11..−1, walls broken to different heights, gaps to slip in
  for (const [k, a, b, h] of [
    [1, -30, -22, 3.2],
    [2, -19, -12, 2.4],
    [3, -12, -8, 3.4],
  ])
    wall(`oq-shed-n-${k}`, a, -11, b, -10.7, h);
  for (const [k, a, b, h] of [
    [1, -30, -26, 2.8],
    [2, -23, -14, 3.4],
    [3, -11, -8, 2.2],
  ])
    wall(`oq-shed-s-${k}`, a, -1.3, b, -1, h);
  wall('oq-shed-w-1', -30, -10.7, -29.7, -7, 3.2);
  wall('oq-shed-w-2', -30, -5, -29.7, -1.3, 2.6);
  wall('oq-shed-e-1', -8.3, -10.7, -8, -6, 3);
  wall('oq-shed-e-2', -8.3, -3.5, -8, -1.3, 2);
  n.push(ided('oq-shed-truss', drawn(-20, -10.7, -19.6, -1.3, 3.3, 3.5, C.fence)));
  n.push(prefab('rock-large', -24, -6, { id: 'oq-shed-rubble-1', yaw: 30 }, -0.3));
  n.push(prefab('rock-large', -13, -8, { id: 'oq-shed-rubble-2', yaw: 110 }, -0.3));
  // the toppled crane: its pedestal, the jib lying across the way
  wall('oq-crane-base', 0, -6, 4, -2, 2.4, C['crane-dark']);
  n.push({
    type: 'group',
    name: 'Fallen jib',
    pos: [11, 0, -5],
    yaw: -32,
    nodes: [
      ided('oq-jib', box(-7, -0.6, 7, 0.6, 0, 1.1, C.crane)),
      ided('oq-jib-lattice', drawn(-6.98, -0.62, 6.98, 0.62, 0.3, 0.8, C['crane-dark'])), // 2 cm short of the beam's ends: one end face, no tearing
    ],
  });
  // fallen wall slabs at angles, a three-walled hut, concrete blocks
  for (const [k, x, z, yaw] of [
    [1, 18, -9, 60],
    [2, 29, -1.5, -20],
    [3, -36, -9, 75],
  ])
    n.push({
      type: 'group',
      name: `Wall slab ${k}`,
      pos: [x, 0, z],
      yaw,
      nodes: [ided(`oq-slab-${k}`, box(-2, -0.2, 2, 0.2, 0, 2.6, C.concrete))],
    });
  wall('oq-hut-n', 22, -13, 28, -12.7, 2.4);
  wall('oq-hut-w', 22, -12.7, 22.3, -8, 2.4);
  wall('oq-hut-e', 27.7, -12.7, 28, -8, 2);
  // (blocks butt every 1.4 m, square to each other)
  for (const [k, x, z] of [
    [1, -36, -3],
    [2, -34.6, -3],
    [3, 7, -10],
    [4, 21, -4],
    [5, 22.4, -4],
    [6, 34, -7],
    [7, 35.4, -7],
  ])
    n.push(prefab('barrier-block', x, z, { id: `oq-block-${k}` }));
  // the old bollards along the water's edge
  for (let k = 0; k < 9; k++)
    n.push({
      type: 'cylinder',
      id: `oq-bollard-${k + 1}`,
      pos: [-34 + k * 8.5, 0, 2.5],
      radius: 0.3,
      height: 0.6,
      sides: 8,
      color: C.fence,
    });
  return n;
}
