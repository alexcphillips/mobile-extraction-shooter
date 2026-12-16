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
// Loot: scripts/port-loot.mjs.
import { along, box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { coastExterior } from './port-coast-exterior.mjs';

/** Painted on a hull: `text` at each of `spots` ({ at, out, cell }), ids `id`-n. */
const named = (id, text, color, spots) =>
  spots.flatMap((o, j) =>
    paint(text, { color, ...o }).map((b, k) => ided(`${id}-${j + 1}-${k + 1}`, b)),
  );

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
    thickness: 0.25, // open under (the user's report: walled in, it left odd gaps round it)
  });
  const railX = lane[0] - 0.06;
  n.push(
    ...railing('cg-stairs-rail', [railX, flight[1]], [railX, flight[0] + 0.1], 0.2, C.crane, U),
    ...railing('cg-stairs-rail-u', [railX, flight[0] + 0.1], [railX, flight[1] + 0.06], U, C.crane),
    ...railing(
      'cg-stairs-rail-s',
      [lane[0], flight[1] + 0.06],
      [10.85, flight[1] + 0.06],
      U,
      C.crane,
    ),
  );
  // the radar mast and the flagpole on the roof (out of reach)
  n.push(ided('cg-mast', drawn(1.8, -0.2, 2.2, 0.2, UT + 0.3, UT + 4, C.fence)));
  n.push(ided('cg-radar', drawn(0.4, -0.15, 3.6, 0.15, UT + 4, UT + 4.15, C.superstructure)));
  // furnishings (no loot): a working military station, each room by its job
  const put = (name, x, z, id, yaw = 0, y = 0) => n.push(prefab(name, x, z, { id, yaw }, y));
  // the ops room: a guard post facing the front door, the chart table, the plot desk under
  // the sea window, the console and its screens on the armory's wall, the radio racks
  put('sandbag-wall', -6, -2.9, 'cg-ops-post');
  put('ops-table', -6, 0.6, 'cg-ops-table');
  put('monitor-desk', -6, hz - 0.9, 'cg-ops-desk', 180);
  put('office-chair', -6, hz - 2.0, 'cg-ops-chair');
  put('console-bank', -1.75, 0.1, 'cg-ops-console', -90);
  put('office-chair', -2.9, 0.1, 'cg-ops-console-chair', 90);
  put('cctv-wall', -1.18, 0.1, 'cg-ops-screens', -90, 0.2);
  put('server-rack', -hx + 0.55, 4.0, 'cg-ops-radio-1', 90);
  put('server-rack', -hx + 0.55, 4.9, 'cg-ops-radio-2', 90);
  put('notice-board', -hx + 0.14, -1.2, 'cg-ops-board', 90, 0.3);
  // the armory
  put('gun-wall-rack', 2, -hz + 0.35, 'cg-armory-rack');
  put('metal-cabinet', 4.5, -2.5, 'cg-armory-cabinet', -90);
  put('weapon-crate', 4.35, -4.5, 'cg-armory-case');
  put('rifle-rack', 1.2, -0.45, 'cg-armory-rifles', 180);
  put('ammo-can-stack', 3.6, -0.75, 'cg-armory-cans');
  put('rifle-case-stack', -0.45, -5.1, 'cg-armory-cases', 90);
  // the ready room: lockers both sides of the slip's door, rafts ready to go
  put('locker-bank', 4.6, 1.5, 'cg-ready-lockers', -90);
  put('locker-bank', 1.0, 0.4, 'cg-ready-lockers-2');
  put('liferaft-rack', -0.4, 4.9, 'cg-ready-rafts', 90);
  put('mall-bench', 2, 2.4, 'cg-ready-bench');
  // the stair hall: the duty desk inside the east door, the watch's board, gear stowed
  // under the landing
  put('reception-desk', 6.6, -2.4, 'cg-duty-desk', 90);
  put('office-chair', 5.65, -2.4, 'cg-duty-chair', 90);
  put('mall-bench', 5.5, 1.4, 'cg-hall-bench', 90);
  put('notice-board', 5.14, 1.4, 'cg-hall-board', 90, 0.3);
  put('liferaft-rack', 9.8, -5.35, 'cg-hall-rafts');
  put('couch', 10.42, -3.7, 'cg-hall-couch', -90);
  // upstairs: the crew's bunks along the west wall, clear of both windows
  for (const [k, z] of [
    [1, -5.2],
    [2, -2.5],
    [3, 0.2],
  ])
    put('bunk-bed', -9.8, z, `cg-bunk-${k}`, 90, U);
  put('wardrobe', -1.45, 0.5, 'cg-crew-wardrobe', -90, U);
  put('wardrobe', -1.45, 2.5, 'cg-crew-wardrobe-2', -90, U);
  put('table-and-chairs', -6, 1.6, 'cg-crew-table', 0, U);
  // the watch room
  put('monitor-desk', 2, hz - 0.9, 'cg-watch-desk', 180, U);
  put('office-chair', 2, hz - 2.0, 'cg-watch-chair', 0, U);
  put('filing-cabinet', 3.74, hz - 0.48, 'cg-watch-files', 180, U);
  put('ops-table', 1.8, -1.2, 'cg-watch-chart', 90, U);
  put('server-rack', 4.5, -2, 'cg-watch-radio', -90, U);
  put('notice-board', -0.86, 1, 'cg-watch-board', 90, U + 0.3);
  // the landing: stores by the stair, the crew's gym at the sea end
  put('metal-shelving', 5.4, -2.2, 'cg-landing-stores-1', 90, U);
  put('metal-shelving', 5.4, -0.9, 'cg-landing-stores-2', 90, U);
  put('treadmill', 6.0, 4.8, 'cg-gym-treadmill', 180, U);
  put('weight-bench', 8.6, 4.4, 'cg-gym-bench', 0, U);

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
  n.push(
    ...named(
      'cg-rib-no',
      'CG 3',
      '#2b2d33',
      [
        [-7.3, -1],
        [-4.7, 1],
      ].map(([x, s]) => ({ at: [x, 0.6, 13], out: [s, 0], cell: 0.12 })),
    ),
  );
  n.push(ided('cg-rib-console', box(-6.5, 12.5, -5.5, 13.4, 1.3, 2.2, C['shed-dark'])));
  // Doc's quest spot (QC-5): the RIB's trauma kit, stocked from beside her console, where the
  // last evacuees came ashore.
  n.push({ type: 'questMarker', id: 'port-quest-rib-kit', pos: [-4.2, 0, 13] });
  n.push(prefab('tool-chest', 1.4, 9, { id: 'cg-shed-tools', yaw: -90 }));
  put('liferaft-rack', 1.35, 11.6, 'cg-shed-rafts', -90);
  put('rope-coil-pallet', -9.2, 15.6, 'cg-shed-rope');
  n.push(
    ...coastExterior({
      nodes: n,
      rooms: [...rooms, { r: S, yb: 0, yt: 4.5 }],
      wall: C.superstructure,
      half: [hx, hz],
      top: UT + 0.3,
      shed: S,
    }),
  );
  return n;
}

/** The beached trawler: upright on the shore, bow +z, the gangplank up its −x side. */
export function trawler({ C }) {
  const n = [];
  const hullC = '#2f5f6b';
  const D = 2.2; // the deck
  const red = '#7a3a30';
  const deck = '#8a6f52';
  n.push(ided('tr-hull', box(-2.5, -8, 2.5, 6, 0, D, hullC)));
  // the bow: the hull's end turned on its corner to a point, the deck's height carried on
  n.push(
    ided('tr-bow', {
      type: 'box',
      pos: [0, 0, 6],
      yaw: 45,
      size: [3.5, D - 0.01, 3.5],
      color: hullC,
      collide: false,
    }),
  );
  n.push(ided('tr-bow-solid', box(-1.3, 6, 1.3, 7.1, 0, D - 0.02, hullC)));
  // the boot top, the red bottom below the waterline, and a rubbing strake along each side
  n.push(ided('tr-boot-top', drawn(-2.53, -8.03, 2.53, 6, D - 0.35, D - 0.2, C.superstructure)));
  n.push(ided('tr-bottom', drawn(-2.52, -8.02, 2.52, 6, 0, 0.45, red)));
  n.push(
    ided('tr-bow-bottom', {
      type: 'box',
      pos: [0, 0, 6],
      yaw: 45,
      size: [3.54, 0.45, 3.54],
      color: red,
      collide: false,
    }),
  );
  for (const x of [-1, 1])
    n.push(
      ided(
        `tr-strake-${x < 0 ? 'w' : 'e'}`,
        drawn(Math.min(x * 2.5, x * 2.6), -8, Math.max(x * 2.5, x * 2.6), 6, 1.5, 1.62, '#1f3f48'),
      ),
    );
  // the deck's planks, forward of the wheelhouse
  for (let x = -2.1, k = 0; x < 2.2; x += 0.6, k++)
    n.push(
      ided(
        `tr-plank-${k + 1}`,
        drawn(x - 0.28, -2.3, x + 0.28, 5.9, D, D + 0.03, k % 2 ? deck : '#7d6449'),
      ),
    );
  // old tires for fenders, along the landing side
  for (const [k, z] of [-6.5, -4.2, 5.4].entries())
    n.push(
      ided(`tr-fender-${k + 1}`, {
        type: 'cylinder',
        pos: [-2.62, 0.95, z],
        radius: 0.38,
        height: 0.22,
        sides: 10,
        roll: 90,
        color: '#23252a',
        collide: false,
      }),
    );
  // a fishing boat's port letters and number on both bows, its name and port on the stern
  n.push(
    ...named(
      'tr-reg',
      'HV 112',
      '#f0ede4',
      [-1, 1].map((s) => ({ at: [s * 2.5, 0.6, 3], out: [s, 0], cell: 0.2 })),
    ),
  );
  n.push(
    ...named('tr-name', 'SPARROW', '#f0ede4', [{ at: [0, 1.0, -8], out: [0, -1], cell: 0.13 }]),
  );
  n.push(
    ...named('tr-port', 'HAVENMOUTH', '#f0ede4', [{ at: [0, 0.45, -8], out: [0, -1], cell: 0.08 }]),
  );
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
  // the wheelhouse's dressing: a brow over its windows, a radar, a life ring by the door
  n.push(ided('tr-brow', drawn(-2.1, -2.45, 2.1, -2.1, D + 2.05, D + 2.3, hullC)));
  n.push(ided('tr-radar-post', drawn(-0.08, -5.1, 0.08, -4.9, D + 2.45, D + 3.6, C.fence)));
  n.push(ided('tr-radar', drawn(-0.8, -5.1, 0.8, -4.9, D + 3.6, D + 3.75, C.superstructure)));
  n.push(
    ided('tr-life-ring', {
      type: 'cylinder',
      pos: [-0.7, D + 0.35, -2.36],
      radius: 0.3,
      height: 0.08,
      sides: 10,
      pitch: 90,
      color: C.crane,
      collide: false,
    }),
  );
  // the net drum across the stern, under the gantry
  n.push(
    ided('tr-drum', {
      type: 'cylinder',
      pos: [0, D - 0.05, -7.15],
      radius: 0.4,
      height: 2.2,
      sides: 10,
      roll: 90,
      color: '#4a6b3a',
      collide: false,
    }),
  );
  // fish boxes on the foredeck, off the way aft
  n.push(prefab('fish-box-stack', 1.6, 4.9, { id: 'tr-fish-boxes', yaw: 90 }, D));
  // The gangplank: planks on two bearers up from the shore onto the −x side, cleats across
  // it and a handrail either side, its foot on a timber pad.
  {
    const [x0, x1, z] = [-7.6, -2.45, -1.75];
    const wood = '#8d7353';
    const at = (t) => [x0 + (x1 - x0) * t, D * t];
    n.push(
      ided('tr-gangplank', along([x0, 0.02, z], [x1, D, z], 1.3, 0.12, wood, { collide: true })),
    );
    for (let t = 0.06, k = 1; t < 0.97; t += 0.075, k++) {
      const [x, y] = at(t);
      n.push(
        ided(`tr-cleat-${k}`, drawn(x - 0.03, z - 0.6, x + 0.03, z + 0.6, y, y + 0.06, '#5e4a34')),
      );
    }
    for (const [s, side] of [
      [-1, 'n'],
      [1, 's'],
    ])
      n.push(
        ...railing(
          `tr-gangplank-rail-${side}`,
          [x0 + 0.2, z + s * 0.68],
          [x1 - 0.1, z + s * 0.68],
          0.05,
          C.fence,
          D,
        ),
      );
    n.push(ided('tr-gangplank-pad', box(x0 - 0.5, z - 0.8, x0 + 0.3, z + 0.8, 0, 0.08, '#5e4a34')));
    // a trestle under the middle
    const [mx, my] = at(0.55);
    for (const dz of [-0.5, 0.5])
      n.push(
        ided(
          `tr-trestle-${dz < 0 ? 1 : 2}`,
          box(mx - 0.08, z + dz - 0.08, mx + 0.08, z + dz + 0.08, 0, my - 0.1, '#5e4a34'),
        ),
      );
  }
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
  // the harbor board's number on both sides, amidships between the fenders
  b.push(
    ...named(
      'bj-boat-no',
      'HB 02',
      '#2b2d33',
      [-1, 1].map((s) => ({ at: [0, -1.3, s * 1.4], out: [0, s], cell: 0.12 })),
    ),
  );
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
  // user's call: valuables in transit, not raw cash): a small vault bolted to the bulkhead and a
  // jewelry case on a shelf on the left wall.
  const FLOOR = 0.8;
  const SHELF = FLOOR + 1.2;
  return [
    prefab('armored-van', 0, 0, { id: 'cash-van' }),
    // the safe (the game's one), bolted down with its back to the bulkhead, its door to the
    // rear doors; it rolls a safe's own loot
    prefab(
      'office-safe',
      0,
      0.38,
      {
        id: 'cash-van-safe',
        yaw: 180,
        loot: { container: 'office-safe', searched: 'office-safe-open' },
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
    // its own table: the jewelry cases elsewhere keep theirs
    prefab(
      'jewelry-case',
      -0.8,
      -1.3,
      { id: 'cash-van-jewelry', yaw: 90, spotLoot: 'jewelry-mixed' },
      SHELF,
    ),
    prefab('jersey-barrier', -3.4, -0.6, { id: 'cash-van-barrier-1', yaw: 70 }),
    // shoved off the road by the van, against the car park's wall clear of the hole's gaps
    prefab('jersey-barrier', 4.4, 1.1, { id: 'cash-van-barrier-2', yaw: 20 }),
  ];
}
