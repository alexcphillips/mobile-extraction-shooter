// The cargo docks' berth (the user's pick: a break-bulk berth, where everything ashore works
// the ship), used by gen-port.mjs. Built in the quay's frame: x along the quay from its west
// end (east-south-east), z inland from its edge (south-south-west), the ground at 0. The
// ship lies off z 0, her superstructure off x 54..88, her gangways' feet at x 105, 137, 169.
//
// - The break-bulk shed (west): one tall hall of heavy cargo, not racks or crates: paper
//   reels stood in a forest along the west end, steel coils in waist-high rows and a crated
//   machine under the overhead crane in the middle, strapped timber packages in the east. Two
//   big doors to the quay and two to the land side, staggered so no line runs through the
//   hall. A mezzanine across the east end: the gear store under it, open to the hall; on it
//   the checker's office glazed over the floor, a stair up from the hall and a door out to a
//   steel stair down the east gable, so it has two ways down.
// - The stevedores' tower (between gangways 3 and 2, behind the cranes): the shore's answer
//   to the ship's bridge. The muster room, the mess, the tally office, and on top the
//   foreman's lookout glazed all round, with a railed walkway round it. A scissor stair up
//   the middle (each floor rings round it) and a steel stair up the east face to every
//   floor's door and the walkway, so every floor has two ways down and the AI follows both.
//
// What looks structural collides; roofs are out of reach. No loot: the user's.
import { deckOffice } from './port-berth-office.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

export const BERTH_LOOK = {
  clad: '#a3aaa5', // the shed's cladding
  inside: '#c4c1b6',
  office: '#dad6ca', // the mezzanine's office, boarded
  render: '#d9d6cd', // the tower
  renderIn: '#d3cec2',
  floor: '#8f8b82',
  slab: '#8a8478',
  steel: '#3d4148',
  green: '#2e6b3f', // the stevedores' color: bands, rails, the name
  crane: '#c98f1c',
};

/** The shed: x 14..56 along the quay, z 12..38 inland, walls to 9. */
export const SHED = { x0: 14, x1: 56, z0: 12, z1: 38, h: 9, mezz: 46, deck: 3.2 };
/** The tower: x 116..126, z 22..30, floors every 3.2 m, the lookout on the third. */
export const TOWER = { x0: 116, x1: 126, z0: 22, z1: 30, f: 3.2, cab: [117.5, 23.6, 124.4, 28.4] };

/** The break-bulk shed, in the quay's frame. */
export function berthShed({ C }) {
  const L = BERTH_LOOK;
  const S = SHED;
  const out = [];
  const door = (name) => ({ color: C.fence, name });
  const glass = C['ship-glass'];
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    out.push(prefab(name, x, z, { id: `bb-${id}`, ...(yaw ? { yaw } : {}) }, y));

  out.push(
    ...roomWalls({
      floor: L.floor,
      rooms: [{ r: [S.x0, S.z0, S.x1, S.z1], yb: 0, yt: S.h }],
      openings: [
        // the quay side: two big doors, a clerestory high up between them
        { axis: 'x', c: S.z0, at: 21, w: 6, y: 0, h: 5.5 },
        { axis: 'x', c: S.z0, at: 35, w: 6, y: 0, h: 5.5 },
        { axis: 'x', c: S.z0, at: 28, w: 6, y: 6.6, h: 1.4, glass },
        { axis: 'x', c: S.z0, at: 48, w: 6, y: 6.6, h: 1.4, glass },
        // the land side: two truck doors, staggered against the quay's
        { axis: 'x', c: S.z1, at: 27, w: 5, y: 0, h: 5 },
        { axis: 'x', c: S.z1, at: 41, w: 5, y: 0, h: 5 },
        { axis: 'x', c: S.z1, at: 19, w: 6, y: 6.6, h: 1.4, glass },
        { axis: 'x', c: S.z1, at: 50.5, w: 5, y: 6.6, h: 1.4, glass },
        // the west gable's door; the east gable's gear store door and the mezzanine's door
        // out to its stair
        { axis: 'z', c: S.x0, at: 25, w: 1.2, y: 0, h: 2.2, door: door('Shed west') },
        { axis: 'z', c: S.x1, at: 31, w: 1.2, y: 0, h: 2.2, door: door('Gear store') },
        { axis: 'z', c: S.x1, at: 15, w: 1.1, y: S.deck, h: 2.1, door: door('Mezzanine') },
      ],
      inside: L.inside,
      outside: L.clad,
    }),
  );
  // the ceiling slab (the roof stands on it)
  out.push(
    ided(
      'bb-ceiling',
      box(S.x0 - 0.1, S.z0 - 0.1, S.x1 + 0.1, S.z1 + 0.1, S.h, S.h + 0.2, L.inside),
    ),
  );

  // ---------------------------------------------------------------- the mezzanine
  const [mx, dy] = [S.mezz, S.deck];
  out.push(
    ided('bb-mezz-deck', box(mx, S.z0 + 0.1, S.x1 - 0.1, S.z1 - 0.1, dy - 0.2, dy, L.steel)),
  );
  out.push(
    ided('bb-mezz-beam', box(mx, S.z0 + 0.1, mx + 0.3, S.z1 - 0.1, dy - 0.6, dy - 0.2, L.steel)),
  );
  for (const [k, z] of [18, 24, 30, 36].entries())
    out.push(
      ided(`bb-mezz-col-${k + 1}`, box(mx, z - 0.15, mx + 0.3, z + 0.15, 0, dy - 0.6, L.steel)),
    );
  // its stair up from the hall along the quay wall, landing on the deck's edge
  out.push({
    type: 'stairs',
    id: 'bb-mezz-stairs',
    color: L.steel,
    pos: [mx - 2.56, 0, 13.0],
    yaw: 90,
    size: [1.2, dy, 5.12],
    thickness: 0.2,
  });
  out.push(...railing('bb-mezz-stairs-rail', [mx - 5.12, 13.65], [mx, 13.65], 0, L.green, dy));
  // the deck's edge railed but for the stair's top
  out.push(...railing('bb-mezz-rail', [mx + 0.05, 13.75], [mx + 0.05, S.z1 - 0.15], dy, L.green));
  // the office on the deck, two rooms: the checkers', glazed over the hall, and the drivers'
  // rest room behind it with its own door to the deck, so there's a way through
  const of = [50.5, 27.2, S.x1 - 0.3, S.z1 - 0.3];
  const zm = 33.2;
  const officeRooms = [
    { r: [of[0], of[1], of[2], zm], yb: dy, yt: dy + 2.8 },
    { r: [of[0], zm, of[2], of[3]], yb: dy, yt: dy + 2.8 },
  ];
  const office = roomWalls({
    rooms: officeRooms,
    openings: [
      { axis: 'z', c: of[0], at: 30.2, w: 3.8, y: dy + 0.95, h: 1.3, glass },
      { axis: 'z', c: of[0], at: 34.2, w: 1, y: dy, h: 2.1, door: door("Drivers' rest room") },
      { axis: 'z', c: of[0], at: 36.2, w: 1.6, y: dy + 0.95, h: 1.3, glass },
      { axis: 'x', c: of[1], at: 52.2, w: 1, y: dy, h: 2.1, door: door("Checker's office") },
      { axis: 'x', c: of[1], at: 54.2, w: 1.6, y: dy + 0.95, h: 1.3, glass },
      { axis: 'x', c: zm, at: 54.4, w: 0.9, y: dy, h: 2.1 },
    ],
    inside: L.inside,
    outside: L.office,
  }).map((n, k) => (n.id ? n : { ...n, id: `bb-office-wall-${k + 1}` }));
  out.push(...office, ...deckOffice({ nodes: office, rooms: officeRooms, rect: of, dy }));
  // the checkers: the desks at the glass, the shelf of tallies, the mail for the ships
  put('metal-desk', 51.05, 29.4, 'office-desk', 90, dy);
  put('desk-with-lamp', 54.3, 27.75, 'office-plan-desk', 0, dy);
  put('metal-shelving', 55.3, 29.2, 'office-shelf', -90, dy);
  put('mail-pigeonholes', of[2] - 0.28, 31.6, 'office-mail', -90, dy);
  put('notice-board', 52.2, zm - 0.12, 'office-board', 180, dy);
  // the crane drivers' rest room
  put('kitchen-run', 52.2, of[3] - 0.45, 'rest-kitchen', 180, dy);
  put('table-and-chairs', 53.2, 35.3, 'rest-table', 0, dy);
  put('locker-bank', of[2] - 0.4, 36.5, 'rest-lockers', -90, dy);
  put('coat-rack', 52.6, zm + 0.11, 'rest-coats', 0, dy);
  // a bench along its front, over the hall
  put('mall-bench', of[0] - 0.55, 30.2, 'deck-bench', -90, dy);
  // on the open deck: light cargo set aside, the lashing gear waiting to go aboard
  put('lashing-cage', 52.0, 16.2, 'deck-cage-1', 0, dy);
  put('stock-wrapped', 48.2, 22.5, 'deck-stock-1', 0, dy);
  put('crate-pallet', 52.8, 22.0, 'deck-crates', 90, dy);
  // the stair down the east gable, outside, from the mezzanine's door
  out.push(ided('bb-ext-landing', box(S.x1 + 0.1, 13.6, S.x1 + 1.5, 16.4, dy - 0.2, dy, L.steel)));
  out.push({
    type: 'stairs',
    id: 'bb-ext-stairs',
    color: L.steel,
    pos: [S.x1 + 0.8, 0, 16.4 + 2.56],
    yaw: 180,
    size: [1.2, dy, 5.12],
    thickness: 0.2,
  });
  out.push(
    ...railing('bb-ext-landing-rail-e', [S.x1 + 1.45, 13.65], [S.x1 + 1.45, 16.3], dy, L.green),
  );
  out.push(
    ...railing('bb-ext-landing-rail-n', [S.x1 + 0.15, 13.65], [S.x1 + 1.4, 13.65], dy, L.green),
  );
  out.push(
    ...railing('bb-ext-stairs-rail', [S.x1 + 1.45, 21.52], [S.x1 + 1.45, 16.45], 0, L.green, dy),
  );

  // ---------------------------------------------------------------- the gear store
  // under the mezzanine, open to the hall: lashing cages, the slings' rack, the bench
  put('lashing-cage', 48.6, 26.8, 'gear-cage-1', 90);
  put('lashing-cage', 48.6, 33.8, 'gear-cage-2', 90);
  put('lashing-cage', 52.4, 13.3, 'gear-cage-3', 0);
  put('rope-coil-pallet', 54.9, 19.6, 'gear-ropes', 90);
  put('workbench', 55.0, 24.6, 'gear-bench', -90);
  put('metal-shelving', 55.2, 35.6, 'gear-shelf', -90);
  put('cable-drum-small', 51.6, 20.6, 'gear-drum', 0);

  // ---------------------------------------------------------------- the floor's cargo
  // Paper reels in a forest along the west end, gaps between the stows; steel coils in rows
  // across the hall, waist high; the crated machine under the crane; timber packages in the
  // east, eye and waist high in turn.
  const cargo = [
    ['paper-reel-stack', 16.2, 15.0, 0],
    ['paper-reel-pair', 15.4, 18.4, 0],
    ['paper-reel-stack', 16.2, 21.6, 0],
    ['paper-reel-pair', 18.9, 24.6, 0],
    ['paper-reel-stack', 16.2, 28.0, 0],
    ['paper-reel-pair', 15.4, 31.4, 0],
    ['paper-reel-stack', 16.6, 35.0, 0],
    ['paper-reel-stack', 21.6, 31.6, 0],
    ['paper-reel-pair', 20.2, 19.6, 0],
    ['steel-coil-row', 26.4, 16.6, 90],
    ['steel-coil-row', 25.6, 24.8, 90],
    ['steel-coil-row', 32.0, 33.4, 90],
    ['project-crate', 30.4, 27.6, 90],
    ['timber-package-stack', 41.4, 18.4, 0],
    ['timber-package', 40.6, 22.6, 0],
    ['timber-package-stack', 39.2, 27.0, 0],
    ['timber-package', 42.6, 31.2, 0],
    ['timber-package-stack', 36.8, 35.4, 0],
    ['forklift', 34.6, 22.0, 35],
  ];
  cargo.forEach(([name, x, z, yaw], k) => put(name, x, z, `cargo-${k + 1}`, yaw));

  // ---------------------------------------------------------------- the overhead crane
  // Runway beams along both long walls, the bridge across the hall over the crated machine,
  // its crab and the hook block hanging over it. All above any reach, drawn.
  const ry = 7.4;
  out.push(
    ided(
      'bb-runway-n',
      drawn(S.x0 + 0.2, S.z0 + 0.1, S.x1 - 0.2, S.z0 + 0.5, ry, ry + 0.5, L.steel),
    ),
  );
  out.push(
    ided(
      'bb-runway-s',
      drawn(S.x0 + 0.2, S.z1 - 0.5, S.x1 - 0.2, S.z1 - 0.1, ry, ry + 0.5, L.steel),
    ),
  );
  out.push(
    ided('bb-crane-bridge', drawn(29.6, S.z0 + 0.6, 31.2, S.z1 - 0.6, ry + 0.5, ry + 1.2, L.crane)),
  );
  out.push(
    ided('bb-crane-end-n', drawn(29.2, S.z0 + 0.1, 31.6, S.z0 + 0.6, ry + 0.5, ry + 1.0, L.crane)),
  );
  out.push(
    ided('bb-crane-end-s', drawn(29.2, S.z1 - 0.6, 31.6, S.z1 - 0.1, ry + 0.5, ry + 1.0, L.crane)),
  );
  out.push(ided('bb-crane-crab', drawn(29.4, 26.4, 31.4, 28.6, ry + 1.2, ry + 1.8, L.steel)));
  out.push(ided('bb-crane-ropes', drawn(30.35, 27.45, 30.45, 27.55, 4.6, ry + 0.5, L.steel)));
  out.push(ided('bb-crane-hook', drawn(30.1, 27.2, 30.7, 27.8, 4.1, 4.6, L.crane)));
  return out;
}

/** The stevedores' tower, in the quay's frame. */
export function stevedoreTower({ C }) {
  const L = BERTH_LOOK;
  const T = TOWER;
  const F = T.f;
  const out = [];
  const door = (name) => ({ color: C.fence, name });
  const glass = C['ship-glass'];
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    out.push(prefab(name, x, z, { id: `st-${id}`, ...(yaw ? { yaw } : {}) }, y));
  const r = [T.x0, T.z0, T.x1, T.z1];
  const rooms = [0, 1, 2].map((k) => ({ r, yb: k * F, yt: (k + 1) * F }));
  // Openings on one wall line don't overlap along it, whatever the storey.
  out.push(
    ...roomWalls({
      floor: L.floor,
      rooms,
      openings: [
        // quay side (north)
        { axis: 'x', c: T.z0, at: 124.4, w: 1.1, y: 0, h: 2.2, door: door('Muster room') },
        { axis: 'x', c: T.z0, at: 117.5, w: 1.6, y: 0.95, h: 1.3, glass },
        { axis: 'x', c: T.z0, at: 119.8, w: 1.6, y: F + 0.95, h: 1.3, glass },
        { axis: 'x', c: T.z0, at: 122.1, w: 1.6, y: 2 * F + 0.95, h: 1.3, glass },
        // land side (south)
        { axis: 'x', c: T.z1, at: 119, w: 1.1, y: 0, h: 2.2, door: door('Muster room back') },
        { axis: 'x', c: T.z1, at: 124.9, w: 1.4, y: 0.95, h: 1.3, glass },
        { axis: 'x', c: T.z1, at: 122, w: 1.6, y: F + 0.95, h: 1.3, glass },
        { axis: 'x', c: T.z1, at: 117.2, w: 1.4, y: 2 * F + 0.95, h: 1.3, glass },
        // west
        { axis: 'z', c: T.x0, at: 27, w: 1.4, y: 0.95, h: 1.3, glass },
        { axis: 'z', c: T.x0, at: 23.4, w: 1.4, y: F + 0.95, h: 1.3, glass },
        { axis: 'z', c: T.x0, at: 24.9, w: 1.4, y: 2 * F + 0.95, h: 1.3, glass },
        // east: the outside stair's doors at the first and second floors
        // hinged on the north, so it opens along the landing's rail, clear of the flight's head
        {
          axis: 'z',
          c: T.x1,
          at: 22.75,
          w: 1,
          y: F,
          h: 2.1,
          door: { ...door('Mess'), hinge: 'right' },
        },
        { axis: 'z', c: T.x1, at: 29.2, w: 1, y: 2 * F, h: 2.1, door: door('Tally office') },
      ],
      inside: L.renderIn,
      outside: L.render,
    }),
  );

  // ---------------------------------------------------------------- the scissor stair
  // Two lanes up the middle; each flight rises a storey, alternating lanes and directions, so
  // each floor rings round the stair.
  const sx = [117.6, 122.72]; // the flights' ends
  const A = [24.2, 25.4]; // lane A (flights up +x from the ground and the second floor)
  const B = [25.5, 26.7]; // lane B (up −x from the first floor)
  const flight = (id, lane, y, up) => ({
    type: 'stairs',
    id,
    color: L.steel,
    pos: [(sx[0] + sx[1]) / 2, y, (lane[0] + lane[1]) / 2],
    yaw: up ? 90 : -90,
    size: [1.2, F, sx[1] - sx[0]],
    thickness: 0.2,
  });
  out.push(flight('st-stairs-1', A, 0, true));
  out.push(flight('st-stairs-2', B, F, false));
  out.push(flight('st-stairs-3', A, 2 * F, true));
  const outer = [T.x0, T.z0, T.x1, T.z1];
  const hole = (lane) => [[sx[0], lane[0], sx[1], lane[1]]];
  out.push(
    ...union([outer], hole(A), F - 0.2, F, L.slab).map((b, k) => ided(`st-floor-1-${k + 1}`, b)),
  );
  out.push(
    ...union([outer], [[sx[0], B[0], sx[1], B[1] + 0.2]], 2 * F - 0.2, 2 * F, L.slab).map((b, k) =>
      ided(`st-floor-2-${k + 1}`, b),
    ),
  );
  // the third floor: the lookout and its walkway, one slab
  out.push(
    ...union([outer], hole(A), 3 * F - 0.2, 3 * F, L.slab).map((b, k) =>
      ided(`st-floor-3-${k + 1}`, b),
    ),
  );
  // rails round each floor's hole, open where its flight arrives, and up each flight's open side
  const mid = (A[1] + B[0]) / 2;
  out.push(...railing('st-rail-1-mid', [sx[0], mid], [sx[1], mid], F, L.steel));
  out.push(...railing('st-rail-1-w', [sx[0] - 0.05, A[0]], [sx[0] - 0.05, A[1]], F, L.steel));
  out.push(...railing('st-rail-2-mid', [sx[0], mid], [sx[1], mid], 2 * F, L.steel));
  out.push(...railing('st-rail-2-s', [sx[0], B[1] + 0.25], [sx[1], B[1] + 0.25], 2 * F, L.steel));
  out.push(
    ...railing('st-rail-2-e', [sx[1] + 0.05, B[0]], [sx[1] + 0.05, B[1] + 0.2], 2 * F, L.steel),
  );
  out.push(...railing('st-rail-3-mid', [sx[0], mid], [sx[1], mid], 3 * F, L.steel));
  // (the lookout's west wall closes the third floor's hole at its west end)
  out.push(...railing('st-rail-f1', [sx[1], B[1] + 0.1], [sx[0], B[1] + 0.1], F, L.steel, 2 * F));

  // ---------------------------------------------------------------- the lookout and walkway
  const cab = T.cab;
  const cy = 3 * F;
  out.push(
    ...roomWalls({
      rooms: [{ r: cab, yb: cy, yt: cy + 2.8 }],
      openings: [
        { axis: 'x', c: cab[1], at: 120.95, w: 6.2, y: cy + 0.9, h: 1.6, glass },
        { axis: 'x', c: cab[3], at: 120, w: 4.4, y: cy + 0.9, h: 1.6, glass },
        { axis: 'x', c: cab[3], at: 123.5, w: 1, y: cy, h: 2.1, door: door('Lookout') },
        { axis: 'z', c: cab[0], at: 26, w: 4, y: cy + 0.9, h: 1.6, glass },
        { axis: 'z', c: cab[2], at: 26, w: 4, y: cy + 0.9, h: 1.6, glass },
      ],
      inside: L.renderIn,
      outside: L.render,
    }).map((n, k) => (n.id ? n : { ...n, id: `st-cab-wall-${k + 1}` })),
  );
  // its roof overhangs as a sunshade, out of a jump's reach from the walkway's rail
  out.push(
    ided(
      'st-cab-roof',
      box(cab[0] - 0.5, cab[1] - 0.5, cab[2] + 0.5, cab[3] + 0.5, cy + 2.8, cy + 3.0, L.render),
    ),
  );
  // the walkway's rail round the edge, open on the east to the outside stair's landing
  const e = 0.05;
  out.push(...railing('st-walk-rail-n', [T.x0 + e, T.z0 + e], [T.x1 - e, T.z0 + e], cy, L.green));
  out.push(...railing('st-walk-rail-w', [T.x0 + e, T.z0 + e], [T.x0 + e, T.z1 - e], cy, L.green));
  out.push(...railing('st-walk-rail-s', [T.x0 + e, T.z1 - e], [T.x1 - e, T.z1 - e], cy, L.green));
  out.push(...railing('st-walk-rail-e', [T.x1 - e, 23.5], [T.x1 - e, T.z1 - e], cy, L.green));

  // ---------------------------------------------------------------- the outside stair
  // Up the east face: the ground to the first floor's landing (north end) in the inner lane,
  // on to the second floor's (south end) in the outer, and up to the walkway in the inner.
  const xi = [T.x1 + 0.1, T.x1 + 1.3];
  const xo = [T.x1 + 1.6, T.x1 + 2.8];
  const zs = [23.4, 28.52];
  const run = (id, lane, y, north) => ({
    type: 'stairs',
    id,
    color: L.steel,
    pos: [(lane[0] + lane[1]) / 2, y, (zs[0] + zs[1]) / 2],
    yaw: north ? 180 : 0,
    size: [1.2, F, zs[1] - zs[0]],
    thickness: 0.2,
  });
  out.push(run('st-ext-stairs-1', xi, 0, true));
  out.push(run('st-ext-stairs-2', xo, F, false));
  out.push(run('st-ext-stairs-3', xi, 2 * F, true));
  const xe = xo[1] + 0.1; // the landings' outer edge
  out.push(ided('st-ext-landing-1', box(xi[0], T.z0, xe, zs[0], F - 0.2, F, L.steel)));
  out.push(ided('st-ext-landing-2', box(xi[0], zs[1], xe, T.z1, 2 * F - 0.2, 2 * F, L.steel)));
  out.push(ided('st-ext-landing-3', box(xi[0], T.z0, xe, zs[0], 3 * F - 0.2, 3 * F, L.steel)));
  for (const [k, y] of [F, 3 * F].entries()) {
    out.push(
      ...railing(`st-ext-rail-n-${2 * k + 1}`, [xi[0], T.z0 + e], [xe - e, T.z0 + e], y, L.green),
    );
    out.push(
      ...railing(
        `st-ext-rail-e-${2 * k + 1}`,
        [xe - e, T.z0 + e],
        [xe - e, zs[0] - 0.1],
        y,
        L.green,
      ),
    );
  }
  out.push(...railing('st-ext-rail-s-2', [xi[0], T.z1 - e], [xe - e, T.z1 - e], 2 * F, L.green));
  out.push(
    ...railing('st-ext-rail-e-2', [xe - e, zs[1] + 0.1], [xe - e, T.z1 - e], 2 * F, L.green),
  );
  // the top landing's edge over the outer lane (a storey's drop to its flight)
  out.push(
    ...railing(
      'st-ext-rail-s-3',
      [xo[0] - 0.05, zs[0] + 0.05],
      [xe - e, zs[0] + 0.05],
      3 * F,
      L.green,
    ),
  );
  // up each flight's open sides: the outer flight both sides, the inner ones their outer side
  out.push(...railing('st-ext-run-rail-2', [xe - e, zs[0]], [xe - e, zs[1]], F, L.green, 2 * F));
  out.push(
    ...railing(
      'st-ext-run-rail-2i',
      [xo[0] - 0.08, zs[0]],
      [xo[0] - 0.08, zs[1]],
      F,
      L.green,
      2 * F,
    ),
  );
  out.push(
    ...railing('st-ext-run-rail-1', [xi[1] + 0.08, zs[1]], [xi[1] + 0.08, zs[0]], 0, L.green, F),
  );
  out.push(
    ...railing(
      'st-ext-run-rail-3',
      [xi[1] + 0.08, zs[1]],
      [xi[1] + 0.08, zs[0]],
      2 * F,
      L.green,
      3 * F,
    ),
  );

  // ---------------------------------------------------------------- the rooms
  // Ground: the muster room, lockers along the back, benches, the jobs board by the door.
  put('locker-bank', 120.8, 29.55, 'lockers-1', 180);
  put('locker-bank', 122.8, 29.55, 'lockers-2', 180);
  put('mall-bench', 120.2, 22.75, 'bench-1', 0);
  put('mall-bench', 123.6, 27.5, 'bench-2', 0);
  put('notice-board', 125.82, 24.0, 'jobs-board', -90);
  put('coat-rack', 116.16, 29.0, 'coats', 90);
  // First: the mess.
  put('table-and-chairs', 124.2, 29.15, 'mess-table-1', 90, F);
  put('table-and-chairs', 120.6, 29.15, 'mess-table-2', 90, F);
  put('steel-sink', 122.2, 22.48, 'mess-sink', 0, F);
  // Second: the tally office.
  put('metal-desk', 124.6, 23.1, 'tally-desk-1', 0, 2 * F);
  put('metal-desk', 122.2, 28.9, 'tally-desk-2', 180, 2 * F);
  put('office-chair', 122.2, 28.0, 'tally-chair', 0, 2 * F);
  put('metal-shelving', 116.5, 23.4, 'tally-shelf', 90, 2 * F);
  put('notice-board', 120.0, 22.18, 'tally-plan', 0, 2 * F);
  // Third: the lookout over the ship.
  // the foreman's desk along the east glass, looking down the quay at the gangways and the
  // cranes; the stair arrives beside it
  put('monitor-desk', 123.88, 25.4, 'lookout-desk', 90, cy);
  put('office-chair', 123.0, 25.4, 'lookout-chair', 90, cy);
  return out;
}
