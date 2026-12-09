// The supply ship moored at the storage sheds' quay (roadmap PT-14, the user's calls: an
// offshore supply vessel, about 80 m, alongside the quay so it's boarded from it), used by
// gen-port.mjs. Its own place, unlike the cargo ship: a tall tower forward watching a long,
// low, open cargo deck aft, and the ship's stores and engine room below.
//
// Built in its own frame: x along the ship (stern −40, bow +40), z across (the quay side −z,
// its hull's face at −9), y up. The generator lays it in Shed 2's frame.
//
// - The cargo deck aft is open: deck cargo in lanes (a container to walk through, a closed
//   one, a pipe bundle, tanks and drums), crash posts inside the bulwarks, the deck crane on
//   the quay side with its boom in its rest. Two gangways from the quay, each a stair and a
//   railed landing over the gap.
// - The tower forward steps back as it climbs, so each level has an open terrace over the one
//   below, a drop you can take (under 3.3 m) through a gap in its railing: the mess and the
//   ship's office on the deck, cabins above, the bridge on top glazed all round with railed
//   wings over the quay and the water. One stairwell from below deck to the bridge, and an
//   outside way too: a stair from the cargo deck to the cabins' terrace, and one from the
//   bridge's front down to the foredeck, whose door leads back in. So the AI follows you all
//   the way up, and the bridge isn't a one-way trap.
// - Below deck: the engine room aft (in by a companionway from the cargo deck), the ship's
//   stores, and the workshop under the tower where the stairwell starts.
// - Named on both bows and the stern, with its home port (a ship's name, not a number).
//
// No loot: loot is the user's to place. The dressing is loot-free (no cabinets or crates
// with loot in them).
import { paint, textLength } from './mapkit/lettering.mjs';
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

/** The ship's name and home port, painted on it. */
export const SUPPLY_SHIP = { name: 'NORTH TERN', port: 'HAVENMOUTH' };

const ided = (id, node) => ({ id, ...node });
const DECK = 2; // the cargo deck and the tower's first floor
const BELOW = -1; // below deck, just over the water (-1.5)
const L1 = 5.2; // cabins and the foredeck: a step-off drop of 3.2 m
const L2 = 8.4; // the bridge
const ROOF = 11.2;
const SLAB = 0.2;
const BUL = 1.1; // bulwarks over their deck
const HS = 9; // the hull's half beam
const IN = 8.6; // inside its plating
const TS = 7.4; // the tower's half width: a walkway each side
const TX = [10, 27.9]; // the tower, aft face to front
const FO = 28; // the foredeck's (forecastle's) aft end
/** The bow in steps: [x0, x1, half beam]. */
const BOW = [
  [FO, 33, HS],
  [33, 37, 6.5],
  [37, 40, 3.5],
];
/** The stairwell's lanes (z) and run (x) in the tower; flights alternate along x. */
const LANE_A = [6.2, 7.2];
const LANE_B = [4.4, 6.0];
const RUN = [19, 24];
/** The gangways' openings in the quay-side bulwark (x). */
const GANGWAYS = [
  [-17.5, -15],
  [-6, -3.5],
];
/** The quay's edge in the ship's frame (z), as the generator lays it (Shed 2's v 48.8). */
export const SUPPLY_QUAY_Z = -12.2;

/** Straight stairs over [z0, z1] climbing along x from `from` (y) to `to` (y + rise). */
function flightX(id, [z0, z1], from, to, y, rise, color) {
  const up = to > from;
  return {
    type: 'stairs',
    id,
    color,
    pos: [(from + to) / 2, y, (z0 + z1) / 2],
    yaw: up ? 90 : -90,
    size: [z1 - z0, rise, Math.abs(to - from)],
    thickness: 0.22,
  };
}

/** @param {{ C: Record<string, any>, BED: number }} h */
export function supplyShip({ C, BED }) {
  const n = [];
  const col = {
    hull: '#2f4659',
    boot: '#7d3a30',
    deck: '#6b6f70',
    wood: '#6e5b45',
    house: '#dcd8ce',
    inside: C['ship-inside'],
    floor: '#8f8c84',
    steel: C.fence,
    engine: C['ship-engine'],
    glass: C['ship-glass'],
    rail: '#3d4148',
    crane: C.crane,
    line: '#c9c2a8',
    name: '#f0ede4',
  };
  const put = (id, node) => n.push(ided(`osv-${id}`, node));
  const rail = (id, a, b, y, y1 = y) => n.push(...railing(`osv-${id}`, a, b, y, col.rail, y1));
  const at = (name, x, z, yaw, id, y = DECK, extra = {}) =>
    n.push(prefab(name, x, z, { id: `osv-${id}`, yaw, ...extra }, y));
  const door = (name) => ({ color: col.steel, name });

  // ---------------------------------------------------------------- the hull
  // Plating each side, stern to the foredeck, up to the bulwarks; on the quay side open
  // above the deck at each gangway.
  let x = -40;
  for (const [k, [g0, g1]] of GANGWAYS.entries()) {
    put(`side-q-${k + 1}`, box(x, -HS, g0, -IN, BED, DECK + BUL, col.hull));
    put(`side-q-${k + 1}-low`, box(g0, -HS, g1, -IN, BED, DECK, col.hull));
    x = g1;
  }
  put('side-q-fwd', box(x, -HS, FO, -IN, BED, DECK + BUL, col.hull));
  put('side-s', box(-40, IN, FO, HS, BED, DECK + BUL, col.hull));
  put('stern', box(-40, -IN, -39.6, IN, BED, DECK + BUL, col.hull));
  // under the floor below deck, and solid under the tower's front
  put('bilge', box(-39.6, -IN, 25, IN, BED, BELOW, col.floor));
  // (in two, so it has a floor at below deck's level like the rest: map-overlaps' `bare`)
  put('fore-solid-low', box(25, -IN, FO, IN, BED, BELOW, col.floor));
  put('fore-solid', box(25, -IN, FO, IN, BELOW, DECK, col.deck));
  // the foredeck on the bow's steps, solid to its deck, bulwarked round
  for (const [k, [x0, x1, w]] of BOW.entries()) {
    put(`bow-${k + 1}`, box(x0, -w, x1, w, BED, L1 - SLAB, col.hull));
    put(`foredeck-${k + 1}`, box(x0, -w, x1, w, L1 - SLAB, L1, col.deck));
  }
  const bt = 0.3;
  for (const s of [-1, 1]) {
    const sd = s < 0 ? 'q' : 's';
    put(
      `fo-bul-${sd}-1`,
      box(FO, s < 0 ? -HS : HS - bt, 33 - bt, s < 0 ? -HS + bt : HS, L1, L1 + BUL, col.hull),
    );
    put(
      `fo-bul-${sd}-1e`,
      box(33 - bt, s < 0 ? -HS : 6.5, 33, s < 0 ? -6.5 : HS, L1, L1 + BUL, col.hull),
    );
    put(
      `fo-bul-${sd}-2`,
      box(33, s < 0 ? -6.5 : 6.5 - bt, 37 - bt, s < 0 ? -6.5 + bt : 6.5, L1, L1 + BUL, col.hull),
    );
    put(
      `fo-bul-${sd}-2e`,
      box(37 - bt, s < 0 ? -6.5 : 3.5, 37, s < 0 ? -3.5 : 6.5, L1, L1 + BUL, col.hull),
    );
    put(
      `fo-bul-${sd}-3`,
      box(37, s < 0 ? -3.5 : 3.5 - bt, 40 - bt, s < 0 ? -3.5 + bt : 3.5, L1, L1 + BUL, col.hull),
    );
  }
  put('fo-bul-stem', box(40 - bt, -3.5, 40, 3.5, L1, L1 + BUL, col.hull));
  // the boot-top at the waterline, a band of the antifouling's red
  for (const s of [-1, 1])
    put(
      `boot-${s < 0 ? 'q' : 's'}`,
      drawn(
        -40,
        s * HS + (s < 0 ? -0.03 : 0.01),
        33,
        s * HS + (s < 0 ? -0.01 : 0.03),
        -1.6,
        -0.9,
        col.boot,
      ),
    );

  // ---------------------------------------------------------------- the decks
  // the cargo deck (wood-sheathed) and the tower's deck, holes for the companionway and the
  // stairwell's first flight
  const COMP = [-37.5, 4.3, -32.5, 5.9]; // the companionway's flight, below deck to the deck
  n.push(
    ...union([[-39.6, -IN, TX[0], IN]], [COMP], DECK - SLAB, DECK, col.wood).map((b, k) =>
      ided(`osv-deck-${k + 1}`, b),
    ),
  );
  n.push(
    ...union(
      [[TX[0], -IN, 25, IN]],
      [[RUN[0], LANE_A[0], RUN[1], LANE_A[1]]],
      DECK - SLAB,
      DECK,
      col.deck,
    ).map((b, k) => ided(`osv-tdeck-${k + 1}`, b)),
  );

  // ---------------------------------------------------------------- below deck
  n.push(
    ...roomWalls({
      rooms: [
        { r: [-39.5, -8.5, -18, 8.5], yb: BELOW, yt: DECK - SLAB },
        { r: [-18, -8.5, 6, 8.5], yb: BELOW, yt: DECK - SLAB },
        { r: [6, -8.5, 24.9, 8.5], yb: BELOW, yt: DECK - SLAB },
      ],
      openings: [
        { axis: 'z', c: -18, at: 0, w: 1.2, y: BELOW, h: 2.1, door: door('Engine room') },
        { axis: 'z', c: 6, at: -3, w: 1.6, y: BELOW, h: 2.1 },
      ],
      inside: col.inside,
      outside: col.inside,
    }).map((w, k) => ({ id: `osv-below-${k + 1}`, ...w })),
  );
  // the companionway: a flight from the engine room up into its deckhouse on the cargo deck
  n.push(
    flightX(
      'osv-comp-stairs',
      [COMP[1], COMP[3]],
      COMP[2],
      COMP[0],
      BELOW,
      DECK - BELOW,
      col.steel,
    ),
  );
  n.push(
    ...roomWalls({
      rooms: [{ r: [-39.4, 4, -31.5, 7.6], yb: DECK, yt: DECK + 2.3 }],
      openings: [
        { axis: 'x', c: 4, at: -38.4, w: 1.0, y: DECK, h: 2.1, door: door('Engine room hatch') },
      ],
      inside: col.inside,
      outside: col.house,
    }).map((w, k) => ({ id: `osv-hatch-${k + 1}`, ...w })),
  );
  put('hatch-roof', box(-39.5, 3.9, -31.4, 7.7, DECK + 2.3, DECK + 2.5, col.house));
  // the engine room: two engines on their beds, the generator, the switchboard
  put('engine-1', box(-30, -5, -22, -2.6, BELOW, BELOW + 1.8, col.engine));
  put('engine-2', box(-30, 2.6, -22, 5, BELOW, BELOW + 1.8, col.engine));
  at('bunker-generator', -35.5, -5.5, 0, 'generator', BELOW);
  at('switchgear-cabinet', -24, -7.95, 0, 'switchboard', BELOW);
  at('lube-tank-bank', -20, 7.9, 180, 'lube-tanks', BELOW);
  // the ship's stores: racks and loads in lanes, a cross lane to the workshop
  for (const [k, sx] of [-15, -8, -1].entries())
    at('steel-stock-rack', sx, -7.6, 0, `stores-rack-${k + 1}`, BELOW);
  at('rope-coil-pallet', -14, 3.5, 0, 'stores-rope-1', BELOW);
  at('rope-coil-pallet', -12.6, 3.6, 8, 'stores-rope-2', BELOW);
  at('sack-pallet', -6, 6.8, 0, 'stores-sacks-1', BELOW);
  at('sack-pallet', -4.6, 6.9, -5, 'stores-sacks-2', BELOW);
  at('pallet-stack-double', -9, 1.5, 0, 'stores-stack-1', BELOW);
  at('pallet-stack-double', 1, 3, 90, 'stores-stack-2', BELOW);
  at('gas-cylinder-cage', 3.5, 7.8, 180, 'stores-gas', BELOW);
  at('ibc-tote', -16, -2.5, 0, 'stores-ibc-1', BELOW);
  // the workshop under the tower: benches along the hull, the stairwell's foot
  put('bench-1', box(8, -8.4, 14, -7.6, BELOW, BELOW + 0.9, col.steel));
  put('bench-2', box(14.5, 7.4, 18, 8.4, BELOW, BELOW + 0.9, col.steel));
  at('tool-chest', 15.5, -7.9, 0, 'tools', BELOW);
  at('locker-bank', 10, 8.1, 180, 'lockers', BELOW);
  put('lathe', box(18, -6, 21, -4.8, BELOW, BELOW + 1.3, col.engine));

  // ---------------------------------------------------------------- the cargo deck
  // crash posts inside the bulwarks (no posts at the gangways or the outside stair's foot)
  for (const s of [-1, 1])
    for (let px = -37; px <= 8; px += 4) {
      if (s < 0 && GANGWAYS.some(([g0, g1]) => px > g0 - 1 && px < g1 + 1)) continue;
      const pz = s * 8.3;
      put(
        `crash-${s < 0 ? 'q' : 's'}-${px + 40}`,
        box(px - 0.15, pz - 0.15, px + 0.15, pz + 0.15, DECK, DECK + 3, col.steel),
      );
    }
  // the deck crane on the quay side, its boom resting aft (out of reach: drawn)
  n.push({
    type: 'cylinder',
    id: 'osv-crane-pedestal',
    color: col.crane,
    pos: [-12, DECK, -6.3],
    radius: 0.9,
    height: 4.2,
    sides: 12,
  });
  put('crane-house', box(-13.2, -7.4, -10.8, -5.2, DECK + 4.2, DECK + 6.2, col.crane));
  put('crane-boom', {
    ...along([-12, DECK + 6.8, -6.3], [-31, DECK + 6.3, -4.5], 0.7, 0.7, col.crane),
    collide: false,
  });
  put('crane-rest', box(-31.2, -4.7, -30.8, -4.3, DECK, DECK + 5.9, col.crane));
  // deck cargo in lanes, staggered so no line runs the deck's length
  put('pipes', box(-30, -6.2, -20, -4.2, DECK, DECK + 1.3, '#4f5357'));
  for (const px of [-29, -21])
    put(
      `pipes-cradle-${px + 40}`,
      drawn(px - 0.3, -6.4, px + 0.3, -4.0, DECK, DECK + 1.45, col.wood),
    );
  at('shipping-container-closed-doors', -15, 3.5, 90, 'box-1', DECK, {
    colors: {
      'shipping-container-orange-dark': '#d0662a',
      'shipping-container-orange-shade': '#a24e20',
    },
  });
  at('shipping-container-open-no-doors', -1.5, -3, 90, 'box-2');
  at('cable-drum', -30, 3, 0, 'drum');
  at('lube-tank-bank', 2, 4, 90, 'tanks');
  at('ibc-tote', -25, 6.6, 0, 'ibc-1');
  at('ibc-tote', -23.7, 6.7, 6, 'ibc-2');
  at('ibc-tote', -25, 5.4, -4, 'ibc-3');
  at('steel-barrel-pallet-1', -8, 6.6, 0, 'barrels');
  at('pallet-stack-double', -9.5, -6.6, 0, 'stack-1');
  at('rope-coil-pallet', -36, -6.6, 0, 'rope');
  // mooring bitts by the bulwarks
  for (const [k, bx] of [-37, -11, 3].entries())
    put(`bitt-${k + 1}`, box(bx - 0.4, -8.4, bx + 0.4, -8.0, DECK, DECK + 0.6, col.steel));

  // ---------------------------------------------------------------- the tower
  const [T0, T1] = TX;
  // the deck level: mess aft, the stair hall, the ship's office, the changing room forward
  n.push(
    ...roomWalls({
      rooms: [
        { r: [T0, -TS, 18, TS], yb: DECK, yt: L1 - SLAB },
        { r: [18, 1, 25, TS], yb: DECK, yt: L1 - SLAB },
        { r: [18, -TS, 25, 1], yb: DECK, yt: L1 - SLAB },
        { r: [25, -TS, T1, TS], yb: DECK, yt: L1 - SLAB },
      ],
      openings: [
        { axis: 'z', c: T0, at: -3, w: 1.2, y: DECK, h: 2.1, door: door('Mess') },
        { axis: 'z', c: T0, at: 2.5, w: 2.4, y: DECK + 1, h: 1.1, glass: col.glass },
        { axis: 'x', c: TS, at: 13.5, w: 1.0, y: DECK, h: 2.1, door: door('Mess starboard') },
        { axis: 'x', c: -TS, at: 13.5, w: 2, y: DECK + 1, h: 1.1, glass: col.glass },
        { axis: 'z', c: 18, at: 2.5, w: 1.4, y: DECK, h: 2.2 },
        { axis: 'x', c: 1, at: 21.5, w: 1.0, y: DECK, h: 2.1, door: door('Ship office') },
        { axis: 'x', c: -TS, at: 21.5, w: 2, y: DECK + 1, h: 1.1, glass: col.glass },
        { axis: 'z', c: 25, at: 2.8, w: 1.2, y: DECK, h: 2.1, door: door('Changing room') },
        { axis: 'x', c: -TS, at: 26.5, w: 1.0, y: DECK, h: 2.1, door: door('Tower quay side') },
        { axis: 'x', c: TS, at: 26.5, w: 1.0, y: DECK, h: 2.1, door: door('Tower starboard') },
      ],
      inside: col.inside,
      outside: col.house,
    }).map((w, k) => ({ id: `osv-l0-${k + 1}`, ...w })),
  );
  // the stairwell: below deck up to the deck (lane A, +x), the deck to the cabins (lane B, -x),
  // the cabins to the bridge (lane A, +x)
  n.push(flightX('osv-stairs-1', LANE_A, RUN[0], RUN[1], BELOW, DECK - BELOW, col.steel));
  n.push(flightX('osv-stairs-2', LANE_B, RUN[1], RUN[0], DECK, L1 - DECK, col.steel));
  n.push(flightX('osv-stairs-3', LANE_A, RUN[0], RUN[1], L1, L2 - L1, col.steel));
  // the well's open sides
  rail('well-1-rail', [RUN[0], LANE_A[0] - 0.05], [RUN[1] - 0.1, LANE_A[0] - 0.05], BELOW, DECK);
  rail('well-2-rail', [RUN[1], LANE_B[0] - 0.05], [RUN[0] + 0.1, LANE_B[0] - 0.05], DECK, L1);
  rail('well-3-rail', [RUN[0], LANE_A[0] - 0.05], [RUN[1] - 0.1, LANE_A[0] - 0.05], L1, L2);
  // the deck level's dressing
  at('table-and-chairs', 12.5, -1, 90, 'mess-table-1');
  at('table-and-chairs', 15.5, -1, 90, 'mess-table-2');
  at('fridge-v2', 11, 6.6, 180, 'mess-fridge');
  put('mess-counter', box(14, -TS + 0.1, 17, -TS + 0.8, DECK, DECK + 0.95, col.steel));
  at('metal-desk', 20, -6.8, 180, 'office-desk-1');
  at('metal-desk', 23, -6.8, 180, 'office-desk-2');
  at('office-chair', 20, -6, 0, 'office-chair');
  at('locker-bank', 26.6, 6.95, 180, 'changing-lockers');

  // the cabins' floor, over the mess (its roof is the terrace) to the front
  n.push(
    ...union(
      [[T0, -TS, T1, TS]],
      [[RUN[0], LANE_B[0], RUN[1], LANE_B[1]]],
      L1 - SLAB,
      L1,
      col.deck,
    ).map((b, k) => ided(`osv-l1-floor-${k + 1}`, b)),
  );
  n.push(
    ...roomWalls({
      rooms: [
        { r: [14, -TS, 18, -0.5], yb: L1, yt: L2 - SLAB },
        { r: [14, -0.5, 18, 1], yb: L1, yt: L2 - SLAB },
        { r: [14, 1, 18, TS], yb: L1, yt: L2 - SLAB },
        { r: [18, -0.5, 25, TS], yb: L1, yt: L2 - SLAB },
        { r: [18, -TS, 25, -0.5], yb: L1, yt: L2 - SLAB },
        { r: [25, -TS, T1, -0.5], yb: L1, yt: L2 - SLAB },
        { r: [25, -0.5, T1, TS], yb: L1, yt: L2 - SLAB },
      ],
      openings: [
        { axis: 'z', c: 14, at: 0.25, w: 1.0, y: L1, h: 2.1, door: door('Accommodation') },
        { axis: 'z', c: 18, at: 0.25, w: 1.2, y: L1, h: 2.2 },
        { axis: 'x', c: -0.5, at: 16, w: 1.0, y: L1, h: 2.1, door: door('Cabin 1') },
        { axis: 'x', c: 1, at: 16, w: 1.0, y: L1, h: 2.1, door: door('Cabin 2') },
        { axis: 'x', c: -0.5, at: 22.5, w: 1.0, y: L1, h: 2.1, door: door("Master's cabin") },
        { axis: 'x', c: -0.5, at: 26.5, w: 1.0, y: L1, h: 2.1, door: door('Cabin 3') },
        { axis: 'z', c: 25, at: 2.8, w: 1.2, y: L1, h: 2.2 },
        { axis: 'z', c: T1, at: 2.8, w: 1.0, y: L1, h: 2.1, door: door('Foredeck') },
        { axis: 'x', c: -TS, at: 16, w: 0.8, y: L1 + 1, h: 0.8, glass: col.glass },
        { axis: 'x', c: TS, at: 16, w: 0.8, y: L1 + 1, h: 0.8, glass: col.glass },
        { axis: 'x', c: -TS, at: 21.5, w: 0.8, y: L1 + 1, h: 0.8, glass: col.glass },
        { axis: 'x', c: -TS, at: 26.5, w: 0.8, y: L1 + 1, h: 0.8, glass: col.glass },
      ],
      inside: col.inside,
      outside: col.house,
    }).map((w, k) => ({ id: `osv-l1-${k + 1}`, ...w })),
  );
  at('bunk-bed', 16.5, -6.3, 90, 'cabin-1-bunk', L1);
  at('bunk-bed', 16.5, 6.3, 90, 'cabin-2-bunk', L1);
  at('bed-double', 21, -6, 0, 'master-bed', L1);
  at('wardrobe', 24.6, -4, -90, 'master-wardrobe', L1);
  at('bunk-bed', 27, -4.5, 0, 'cabin-3-bunk', L1);
  // the terrace on the mess's roof: railed, but for the outside stair's top and a drop gap
  rail('terrace-1-aft-q', [T0 + 0.05, -TS + 0.05], [T0 + 0.05, -2], L1);
  rail('terrace-1-aft-s', [T0 + 0.05, 0], [T0 + 0.05, 5.9], L1);
  rail('terrace-1-q', [T0 + 0.05, -TS + 0.05], [14, -TS + 0.05], L1);
  rail('terrace-1-s', [T0 + 0.05, TS - 0.05], [14, TS - 0.05], L1);
  // the outside stair from the cargo deck up to the terrace
  n.push(flightX('osv-stairs-out-1', [6.0, 7.2], 5, T0, DECK, L1 - DECK, col.steel));
  rail('stairs-out-1-rail', [5.1, 5.95], [T0, 5.95], DECK, L1);

  // the bridge's floor, its wings out over each side, the cabins' roof (a terrace) aft
  n.push(
    ...union(
      [
        [14, -TS, T1, TS],
        [24, -9.4, T1, -TS],
        [24, TS, T1, 9.4],
      ],
      [[RUN[0], LANE_A[0], RUN[1], LANE_A[1]]],
      L2 - SLAB,
      L2,
      col.deck,
    ).map((b, k) => ided(`osv-l2-floor-${k + 1}`, b)),
  );
  n.push(
    ...roomWalls({
      rooms: [{ r: [18, -TS, T1, TS], yb: L2, yt: ROOF - SLAB }],
      openings: [
        { axis: 'z', c: T1, at: -5, w: 1.0, y: L2, h: 2.1, door: door('Bridge front') },
        { axis: 'z', c: T1, at: -2.5, w: 3, y: L2 + 0.9, h: 1.4, glass: col.glass },
        { axis: 'z', c: T1, at: 1.5, w: 3, y: L2 + 0.9, h: 1.4, glass: col.glass },
        { axis: 'z', c: T1, at: 5, w: 3, y: L2 + 0.9, h: 1.4, glass: col.glass },
        { axis: 'z', c: 18, at: -3, w: 1.0, y: L2, h: 2.1, door: door('Bridge aft') },
        { axis: 'z', c: 18, at: 1, w: 2.4, y: L2 + 0.9, h: 1.4, glass: col.glass },
        { axis: 'x', c: -TS, at: 26, w: 1.0, y: L2, h: 2.1, door: door('Bridge wing quay') },
        { axis: 'x', c: TS, at: 26, w: 1.0, y: L2, h: 2.1, door: door('Bridge wing') },
        { axis: 'x', c: -TS, at: 21.5, w: 3, y: L2 + 0.9, h: 1.4, glass: col.glass },
        { axis: 'x', c: TS, at: 21, w: 2, y: L2 + 0.9, h: 1.4, glass: col.glass },
      ],
      inside: col.inside,
      outside: col.house,
    }).map((w, k) => ({ id: `osv-l2-${k + 1}`, ...w })),
  );
  put('bridge-roof', box(17.9, -TS - 0.1, T1 + 0.1, TS + 0.1, ROOF - SLAB, ROOF, col.house));
  put('bridge-console', box(26.4, -4, 27.4, 4, L2, L2 + 1.1, col.engine));
  put('bridge-aft-console', box(18.3, -1, 19, 3, L2, L2 + 1.1, col.engine));
  put('chart-table', box(22, -5.5, 24, -4, L2, L2 + 0.95, col.steel));
  at('office-chair', 25.6, -1, 90, 'bridge-chair-1', L2);
  at('office-chair', 25.6, 1.5, 90, 'bridge-chair-2', L2);
  // the mast and radar on the roof (out of reach)
  put('mast', box(22.8, -0.2, 23.2, 0.2, ROOF, ROOF + 4, col.steel));
  put('radar', { ...box(21.6, -0.1, 24.4, 0.1, ROOF + 3, ROOF + 3.25, col.steel), collide: false });
  // the cabins' roof, a terrace: railed, a drop gap over the mess's terrace
  rail('terrace-2-aft-q', [14.05, -TS + 0.05], [14.05, 2], L2);
  rail('terrace-2-aft-s', [14.05, 4], [14.05, TS - 0.05], L2);
  rail('terrace-2-q', [14.05, -TS + 0.05], [18, -TS + 0.05], L2);
  rail('terrace-2-s', [14.05, TS - 0.05], [18, TS - 0.05], L2);
  // the wings: railed round (a fall to the water or the quay)
  for (const s of [-1, 1]) {
    const sd = s < 0 ? 'q' : 's';
    rail(`wing-${sd}-out`, [24.05, s * 9.35], [T1 - 0.05, s * 9.35], L2);
    rail(`wing-${sd}-aft`, [24.05, s * (TS + 0.05)], [24.05, s * 9.35], L2);
    rail(`wing-${sd}-fwd`, [T1 - 0.05, s * (TS + 0.05)], [T1 - 0.05, s * 9.35], L2);
  }
  // the outside stair from the bridge's front door down to the foredeck
  n.push(flightX('osv-stairs-out-2', [-5.5, -4.5], T1 + 5, T1, L1, L2 - L1, col.steel));
  rail('stairs-out-2-rail-q', [T1 + 0.1, -5.55], [T1 + 5, -5.55], L2, L1);
  rail('stairs-out-2-rail-s', [T1 + 0.1, -4.45], [T1 + 5, -4.45], L2, L1);
  // the foredeck: windlass, bitts, the anchor chains
  put('windlass', box(34, -2.2, 35.6, 2.2, L1, L1 + 1.1, col.engine));
  for (const s of [-1, 1]) {
    put(
      `fo-bitt-${s < 0 ? 'q' : 's'}`,
      box(30.5, s * 7.9 - 0.3, 31.3, s * 7.9 + 0.3, L1, L1 + 0.6, col.steel),
    );
    put(
      `chain-${s < 0 ? 'q' : 's'}`,
      drawn(35.6, s * 1.6 - 0.15, 38.8, s * 1.6 + 0.15, L1, L1 + 0.08, '#2b2b2d'),
    );
  }

  // ---------------------------------------------------------------- the name
  const nameCell = 0.32;
  for (const s of [-1, 1])
    n.push(
      ...paint(SUPPLY_SHIP.name, {
        at: [22, 0.3, s * HS],
        out: [0, s],
        cell: nameCell,
        color: col.name,
      }).map((b, k) => ided(`osv-name-${s < 0 ? 'q' : 's'}-${k + 1}`, b)),
    );
  n.push(
    ...paint(SUPPLY_SHIP.name, { at: [-40, 0.3, 0], out: [-1, 0], cell: 0.3, color: col.name }).map(
      (b, k) => ided(`osv-name-stern-${k + 1}`, b),
    ),
  );
  n.push(
    ...paint(SUPPLY_SHIP.port, {
      at: [-40, -0.9, 0],
      out: [-1, 0],
      cell: 0.2,
      color: col.name,
    }).map((b, k) => ided(`osv-port-stern-${k + 1}`, b)),
  );
  if (textLength(SUPPLY_SHIP.name, nameCell) > 13)
    throw new Error('supply ship: the name runs past the bow');

  // ---------------------------------------------------------------- alongside
  // the gangways: a stair on the quay along the ship, and a railed landing over the gap
  const QZ = SUPPLY_QUAY_Z;
  const lane = [QZ - 2.6, QZ - 1.2];
  for (const [k, [g0, g1]] of GANGWAYS.entries()) {
    const id = `gangway-${k + 1}`;
    n.push(flightX(`osv-${id}-stairs`, lane, g0 - 3.4, g0, 0, DECK, col.steel));
    put(`${id}-landing`, box(g0, lane[0], g1, -HS, DECK - 0.3, DECK, col.steel));
    rail(`${id}-rail-in`, [g0 - 3.3, lane[1] + 0.05], [g0, lane[1] + 0.05], 0, DECK);
    rail(`${id}-rail-out`, [g0 - 3.3, lane[0] - 0.05], [g0, lane[0] - 0.05], 0, DECK);
    rail(`${id}-rail-end`, [g1, lane[0]], [g1, -HS - 0.05], DECK);
    rail(`${id}-rail-side`, [g0 + 0.1, lane[0] - 0.05], [g1, lane[0] - 0.05], DECK);
    rail(`${id}-rail-start`, [g0, lane[1] + 0.05], [g0, -HS - 0.05], DECK);
  }
  // fenders in the gap, clear of the gangways and the name
  for (const fx of [-34, -22, -10, 4])
    n.push({
      type: 'cylinder',
      id: `osv-fender-${fx + 40}`,
      color: '#2b2b2d',
      pos: [fx, -1.6, -9.5],
      radius: 0.45,
      height: 2,
      sides: 10,
    });
  return n;
}

/**
 * The mooring lines, drawn, from the ship's bitts (its frame) to the quay's bollards (given in
 * the ship's frame by the generator): stern line, springs and head line.
 */
export function mooringLines(bollards) {
  // from the fairleads on the bulwarks' tops over each bitt
  const bitts = [
    [-37, DECK + BUL + 0.05, -8.8],
    [-11, DECK + BUL + 0.05, -8.8],
    [3, DECK + BUL + 0.05, -8.8],
    [30.9, L1 + BUL + 0.05, -8.85],
  ];
  return bitts.map((b, k) => {
    const [bx, bz] = bollards[k];
    return {
      id: `osv-line-${k + 1}`,
      ...along(b, [bx, 0.45, bz], 0.06, 0.06, '#c9c2a8', { collide: false }),
    };
  });
}
