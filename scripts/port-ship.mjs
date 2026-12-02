// The Port's cargo ship (roadmap PT-3), used by gen-port.mjs: the richest place on the map
// and the boss's ground (the user's call). Built in its own frame and turned onto the cargo
// docks' quay by the generator:
//
// - Frame: x across (476..500, the quay on +x), z along (20..160), bow at z 20 (−z), deck at
//   6, hold and engine room floors at −1, the sea bed at −6.
// - Three holds, open below the deck through hatches with 1.4 m coamings (going in over one
//   is a choice), each with railed stairs up at the hatch's south-west corner, and cargo in
//   lanes: containers along both sides and down the middle, one or two high, a gap for the
//   cross lane, an open container to walk through.
// - The engine room under the aft deck: two engines, a generator, a control booth; in from
//   hold 3 through a bulkhead door, and up a switchback stair into the superstructure.
// - The superstructure aft: the mess on the deck (doors forward and to both side decks),
//   crew cabins above, the bridge on top glazed all round with open wings over the water and
//   the quay, an exposed perch over the port. One stairwell from the engine room to the
//   bridge, so the AI follows you all the way up.
// - Three gangways from the quay (stairs and a railed bridge onto the deck).
//
// No loot yet: loot comes last, from the user.
import { along, box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const SHIP = { x0: 476, x1: 500, z0: 20, len: 140, deck: 6, z1: 160 };
/** The quay's edge in the ship's frame (x): the gangways' stairs stand past it. */
export const SHIP_QUAY_X = 503;
/** A spot on the deck between holds 1 and 2 (for the map's label). */
export const SHIP_DECK_SPOT = [488, 58.5];

const HOLDS = [30, 62, 94].map((z0, k) => ({
  id: `hold-${k + 1}`,
  z0,
  z1: z0 + 25,
  hatch: [481, z0 + 4, 495, z0 + 21],
}));
const GANGWAYS = [55, 87, 119].map((z, k) => ({ id: `gangway-${k + 1}`, z }));

// The superstructure's footprint and levels (deck, cabins, bridge, roof).
const SS = { x0: 478, z0: 133, x1: 498, z1: 150 };
const L0 = 6;
const L1 = 9.2;
const L2 = 12.4;
const ROOF = 15.4;
const SLAB = 0.2;
// The stairwell's two lanes (x) along the superstructure's quay side.
const LANE_W = [494.3, 495.9];
const LANE_E = [496.1, 497.7];

/** A rail along a slope (stairs), 1.1 m over the line, short of each end; solid. */
function slopeRail(id, [ax, ay, az], [bx, by, bz], color) {
  const t = 0.4 / Math.hypot(bx - ax, by - ay, bz - az);
  const a = [ax + (bx - ax) * t, ay + (by - ay) * t + 0.75, az + (bz - az) * t];
  const b = [bx - (bx - ax) * t, by - (by - ay) * t + 0.75, bz - (bz - az) * t];
  return { id, ...along(a, b, 0.1, 1.1, color, { collide: true }) };
}
const ided = (id, node) => ({ id, ...node });
/** Straight stairs over [x0, x1] climbing from z `from` (y) toward z `to` (y + rise). */
function flight(id, [x0, x1], from, to, y, rise, color) {
  const up = to > from;
  return {
    type: 'stairs',
    id,
    color,
    pos: [r2((x0 + x1) / 2), y, r2((from + to) / 2)],
    ...(up ? {} : { yaw: 180 }),
    size: [r2(x1 - x0), rise, r2(Math.abs(to - from))],
  };
}

/** @param {{ C: Record<string, any>, BED: number, rand: () => number }} h */
export function shipNodes({ C, BED, rand }) {
  const { x0, x1, z0, z1, deck } = SHIP;
  const n = [];
  const ix0 = x0 + 0.6;
  const ix1 = x1 - 0.6;
  const bul = deck + 1.1;
  const col = {
    hull: C.hull,
    deck: C.deck,
    house: C.superstructure,
    inside: C['ship-inside'],
    steel: C.fence,
    engine: C['ship-engine'],
    glass: C['ship-glass'],
    rail: C.crane,
  };

  // ---------------------------------------------------------------- the hull
  // Sides (the quay side open above the deck at each gangway) and ends.
  let z = z0;
  for (const g of GANGWAYS) {
    n.push(ided(`ship-side-e-${g.id}`, box(ix1, z, x1, g.z, BED, bul, col.hull)));
    n.push(
      ided(`ship-side-e-${g.id}-low`, box(ix1, g.z, x1, g.z + 2.5, BED, deck - 0.3, col.hull)),
    );
    z = g.z + 2.5;
  }
  n.push(ided('ship-side-e-aft', box(ix1, z, x1, z1, BED, bul, col.hull)));
  n.push(ided('ship-side-w', box(x0, z0, ix0, z1, BED, bul, col.hull)));
  n.push(ided('ship-bow', box(ix0, z0, ix1, z0 + 0.6, BED, bul + 2, col.hull)));
  n.push(ided('ship-stern', box(ix0, z1 - 0.6, ix1, z1, BED, bul, col.hull)));
  // Solid between the holds and forward of the first, decked at `deck`.
  n.push(ided('ship-solid-fore', box(ix0, z0 + 0.6, ix1, HOLDS[0].z0, BED, deck, col.deck)));
  for (let k = 1; k < HOLDS.length; k++)
    n.push(
      ided(`ship-solid-${k}`, box(ix0, HOLDS[k - 1].z1, ix1, HOLDS[k].z0, BED, deck, col.deck)),
    );
  n.push(ided('ship-forecastle', box(ix0, z0 + 0.6, ix1, 27, deck, deck + 2.2, col.hull)));
  n.push(
    ided('ship-forecastle-stairs', {
      type: 'stairs',
      color: col.deck,
      pos: [486, deck, 28.5],
      yaw: 180,
      size: [3, 2.2, 3],
    }),
  );

  // ---------------------------------------------------------------- the holds
  for (const h of HOLDS) {
    const [hx0, hz0, hx1, hz1] = h.hatch;
    n.push(ided(`${h.id}-floor`, box(ix0, h.z0, ix1, h.z1, BED, -1, col.deck)));
    [
      [ix0, h.z0, ix1, hz0],
      [ix0, hz1, ix1, h.z1],
      [ix0, hz0, hx0, hz1],
      [hx1, hz0, ix1, hz1],
    ].forEach(([a, b, c, d], k) =>
      n.push(ided(`${h.id}-deck-${k + 1}`, box(a, b, c, d, deck - 0.3, deck, col.deck))),
    );
    const coaming = (k, a, b, c, d) =>
      n.push(ided(`${h.id}-coaming-${k}`, box(a, b, c, d, deck, deck + 1.4, col.hull)));
    coaming('n', hx0, hz0 - 0.4, hx1, hz0);
    coaming('w', hx0 - 0.4, hz0, hx0, hz1);
    coaming('e', hx1, hz0, hx1 + 0.4, hz1);
    coaming('s', hx0 + 3, hz1, hx1, hz1 + 0.4);
    n.push(
      flight(`${h.id}-stairs`, [hx0 + 0.2, hx0 + 2.8], hz1 - 9.6, hz1, -1, deck + 1, col.deck),
    );
    n.push(
      slopeRail(
        `${h.id}-stairs-rail-e`,
        [hx0 + 2.86, -1, hz1 - 9.6],
        [hx0 + 2.86, deck, hz1],
        col.rail,
      ),
    );
    n.push(
      slopeRail(
        `${h.id}-stairs-rail-w`,
        [hx0 + 0.14, -1, hz1 - 9.6],
        [hx0 + 0.14, deck, hz1],
        col.rail,
      ),
    );
    // Cargo in lanes: [x middle, z from the hold's start, high], containers along z.
    const stacks = [
      [478.6, 5, 1 + Math.round(rand())],
      [478.6, 15, 1],
      [488, 6, 0], // 0: an open container, the walk-through
      [488, 17, 1], // under the hatch: one high, so no perch you can only leave by a long fall
      [497.4, 7, 2],
      [497.4, 18, 1 + Math.round(rand())],
    ];
    stacks.forEach(([x, dz, high], k) => {
      const levels = high === 0 ? 1 : high;
      for (let l = 0; l < levels; l++) {
        const kind =
          high === 0
            ? 'shipping-container-open-no-doors'
            : pick(rand, ['shipping-container-sealed', 'shipping-container-closed-doors']);
        n.push(prefab(kind, x, h.z0 + dz, { id: `${h.id}-can-${k + 1}-${l + 1}` }, -1 + l * 2.8));
      }
    });
  }

  // ---------------------------------------------------------------- the engine room
  const ER = { z0: 119, z1: z1 - 0.6 };
  n.push(ided('engine-floor', box(ix0, ER.z0, ix1, ER.z1, BED, -1, col.deck)));
  // The bulkhead from hold 3, with a door.
  n.push(ided('engine-bulkhead-w', box(ix0, ER.z0, 486, ER.z0 + 0.6, -1, deck - 0.3, col.hull)));
  n.push(ided('engine-bulkhead-e', box(488.4, ER.z0, ix1, ER.z0 + 0.6, -1, deck - 0.3, col.hull)));
  n.push(
    ided('engine-bulkhead-lintel', box(486, ER.z0, 488.4, ER.z0 + 0.6, 1.3, deck - 0.3, col.hull)),
  );
  // The aft deck over it, open over the stairs up into the superstructure.
  const stairHoleDeck = [LANE_E[0], 135.6, LANE_E[1], 141.2];
  n.push(
    ...union([[ix0, ER.z0, ix1, ER.z1]], [stairHoleDeck], deck - 0.3, deck, col.deck).map((b, k) =>
      ided(`aft-deck-${k + 1}`, b),
    ),
  );
  // Two engines and a generator, solid; their heads and pipes drawn.
  for (const [k, ex] of [
    [1, 482],
    [2, 489],
  ]) {
    n.push(ided(`engine-${k}`, box(ex - 2, 123, ex + 2, 133, -1, 2.4, col.engine)));
    for (let c = 0; c < 6; c++)
      n.push(
        ided(
          `engine-${k}-head-${c + 1}`,
          drawn(ex - 0.6, 124 + c * 1.5, ex + 0.6, 125 + c * 1.5, 2.4, 2.8, col.steel),
        ),
      );
  }
  n.push(ided('engine-generator', box(479, 138, 484, 143, -1, 1.2, col.engine)));
  n.push(ided('engine-pipe-1', drawn(477, 121, 477.4, 157, 4.6, 5, col.steel)));
  n.push(ided('engine-pipe-2', drawn(481, 135, 492, 135.4, 4.8, 5.2, col.steel)));
  // The control booth in the stern, glazed toward the engines.
  n.push(
    ...roomWalls({
      rooms: [{ r: [480, 149, 490, 157], yb: -1, yt: 1.8 }],
      openings: [
        {
          axis: 'x',
          c: 149,
          at: 487.5,
          w: 1.0,
          y: -1,
          h: 2.1,
          door: { color: col.steel, name: 'Engine control' },
        },
        { axis: 'x', c: 149, at: 483, w: 3.2, y: 0, h: 1.2, glass: col.glass },
      ],
      inside: col.inside,
      outside: col.steel,
    }),
  );
  n.push(ided('engine-booth-roof', box(479.9, 148.9, 490.1, 157.1, 1.8, 2.0, col.steel)));
  n.push(ided('engine-console', box(481, 155.6, 488, 156.6, -1, -0.1, col.engine)));
  // The stairs: a switchback up from the floor to the superstructure's deck.
  n.push(flight('engine-stairs-1', LANE_W, 134, 139.6, -1, 3.5, col.steel));
  n.push(
    ided('engine-stairs-landing', box(LANE_W[0], 139.6, LANE_E[1], 141.2, -1, 2.5, col.steel)),
  );
  n.push(flight('engine-stairs-2', LANE_E, 141.2, 135.6, 2.5, 3.5, col.steel));
  // Its walls, floor to deck, on the open sides (the foot and the top stay open).
  n.push(ided('engine-stairs-wall-w', box(494.15, 134, 494.25, 141.35, -1, deck - 0.3, col.steel)));
  n.push(
    ided('engine-stairs-wall-s', box(494.25, 141.25, 497.85, 141.35, -1, deck - 0.3, col.steel)),
  );
  n.push(
    ided('engine-stairs-wall-e', box(497.75, 135.6, 497.85, 141.25, -1, deck - 0.3, col.steel)),
  );

  // ---------------------------------------------------------------- the superstructure
  // Mess on the deck, the stairwell open to it along the quay side.
  n.push(
    ...roomWalls({
      rooms: [{ r: [SS.x0, SS.z0, SS.x1, SS.z1], yb: L0, yt: L1 - SLAB }],
      openings: [
        {
          axis: 'x',
          c: SS.z0,
          at: 482,
          w: 1.2,
          y: L0,
          h: 2.1,
          door: { color: col.steel, name: 'Mess' },
        },
        { axis: 'x', c: SS.z0, at: 488, w: 2.4, y: L0 + 1, h: 1.1, glass: col.glass },
        {
          axis: 'z',
          c: SS.x0,
          at: 141,
          w: 1.2,
          y: L0,
          h: 2.1,
          door: { color: col.steel, name: 'Mess west' },
        },
        {
          axis: 'z',
          c: SS.x1,
          at: 146.5,
          w: 1.2,
          y: L0,
          h: 2.1,
          door: { color: col.steel, name: 'Mess east' },
        },
      ],
      inside: col.inside,
      outside: col.house,
    }),
  );
  n.push(flight('ss-stairs-1', LANE_W, 141, 135.9, L0, L1 - L0, col.steel));
  // The stairwell's walls along the flight to the cabins, deck to cabin floor.
  n.push(ided('ss-stairs-1-wall-w', box(494.15, 135.9, 494.25, 141, L0, L1 - SLAB, col.house)));
  n.push(ided('ss-stairs-1-wall-e', box(495.95, 135.9, 496.05, 141, L0, L1 - SLAB, col.house)));
  n.push(ided('mess-hole-rail-s', box(496.05, 141.25, LANE_E[1], 141.35, L0, L0 + 1.1, col.rail)));
  n.push(
    ided(
      'mess-hole-rail-e',
      box(LANE_E[1], 136.6, LANE_E[1] + 0.1, 141.35, L0, L0 + 1.1, col.rail),
    ),
  );
  n.push(ided('mess-table-1', box(481, 140, 483, 146, L0, L0 + 0.75, col.engine)));
  n.push(ided('mess-table-2', box(486, 140, 488, 146, L0, L0 + 0.75, col.engine)));
  n.push(ided('mess-counter', box(478.2, 147.6, 486, 149.8, L0, L0 + 0.95, col.steel)));
  // Cabins: a hall across the front, two cabins aft, the stairwell along the quay side.
  const holeL1 = [LANE_W[0], 135.9, LANE_W[1], 141];
  n.push(
    ...union([[SS.x0, SS.z0, SS.x1, SS.z1]], [holeL1], L1 - SLAB, L1, col.deck).map((b, k) =>
      ided(`cabin-floor-${k + 1}`, b),
    ),
  );
  n.push(
    ...roomWalls({
      rooms: [
        { r: [SS.x0, SS.z0, SS.x1, 137], yb: L1, yt: L2 - SLAB },
        { r: [494, 137, SS.x1, SS.z1], yb: L1, yt: L2 - SLAB },
        { r: [SS.x0, 137, 486, SS.z1], yb: L1, yt: L2 - SLAB },
        { r: [486, 137, 494, SS.z1], yb: L1, yt: L2 - SLAB },
      ],
      openings: [
        // the full wall's height over the flight to the bridge, which climbs through it
        { axis: 'x', c: 137, at: 496, w: 3.4, y: L1, h: L2 - SLAB - L1 },
        {
          axis: 'x',
          c: 137,
          at: 482,
          w: 1.0,
          y: L1,
          h: 2.1,
          door: { color: col.steel, name: 'Cabin 1' },
        },
        {
          axis: 'x',
          c: 137,
          at: 490,
          w: 1.0,
          y: L1,
          h: 2.1,
          door: { color: col.steel, name: 'Cabin 2' },
        },
        { axis: 'x', c: SS.z0, at: 486, w: 6, y: L1 + 1, h: 1.1, glass: col.glass },
        { axis: 'z', c: SS.x0, at: 144, w: 2, y: L1 + 1, h: 1.0, glass: col.glass },
      ],
      inside: col.inside,
      outside: col.house,
    }),
  );
  for (const [k, cx] of [
    [1, 480],
    [2, 488],
  ]) {
    n.push(
      ided(`cabin-${k}-bunk`, box(cx - 1.6, 146.8, cx + 0.4, 149.8, L1, L1 + 0.6, col.engine)),
    );
    n.push(prefab('locker-bank', cx + 3.5, 149.5, { id: `cabin-${k}-locker`, yaw: 180 }, L1));
  }
  n.push(flight('ss-stairs-2', LANE_E, 136, 141.1, L1, L2 - L1, col.steel));
  // The stairwell's wall along the flight to the bridge, over the opening below.
  n.push(ided('ss-stairs-2-wall-w', box(496.0, 136, 496.1, 141.1, L1, L2 - SLAB, col.house)));
  // The bridge: glazed all round, doors out to the wings.
  const holeL2 = [LANE_E[0], 136, LANE_E[1], 141.2];
  n.push(
    ...union([[SS.x0, SS.z0, SS.x1, SS.z1]], [holeL2], L2 - SLAB, L2, col.deck).map((b, k) =>
      ided(`bridge-floor-${k + 1}`, b),
    ),
  );
  n.push(
    ...roomWalls({
      rooms: [{ r: [SS.x0, SS.z0, SS.x1, SS.z1], yb: L2, yt: ROOF }],
      openings: [
        { axis: 'x', c: SS.z0, at: 483, w: 7, y: L2 + 1, h: 1.5, glass: col.glass },
        { axis: 'x', c: SS.z0, at: 492.5, w: 7, y: L2 + 1, h: 1.5, glass: col.glass },
        { axis: 'x', c: SS.z1, at: 485, w: 8, y: L2 + 1, h: 1.5, glass: col.glass },
        {
          axis: 'z',
          c: SS.x0,
          at: 140,
          w: 1.1,
          y: L2,
          h: 2.1,
          door: { color: col.steel, name: 'Bridge wing west' },
        },
        { axis: 'z', c: SS.x0, at: 146, w: 4, y: L2 + 1, h: 1.5, glass: col.glass },
        {
          axis: 'z',
          c: SS.x1,
          at: 145.5,
          w: 1.1,
          y: L2,
          h: 2.1,
          door: { color: col.steel, name: 'Bridge wing east' },
        },
        { axis: 'z', c: SS.x1, at: 135.5, w: 2.5, y: L2 + 1, h: 1.5, glass: col.glass },
      ],
      inside: col.inside,
      outside: col.house,
    }),
  );
  n.push(ided('bridge-console', box(480, 133.6, 492, 134.6, L2, L2 + 1.0, col.engine)));
  n.push(ided('bridge-chart-table', box(480, 143, 483, 145, L2, L2 + 0.95, col.engine)));
  // The wings out over the water and the quay, railed (a 6 m fall to the deck).
  for (const [side, xa, xb] of [
    ['west', 472, SS.x0],
    ['east', SS.x1, 504],
  ]) {
    const zc = side === 'west' ? 140 : 145.5;
    n.push(ided(`wing-${side}`, box(xa, zc - 2.5, xb, zc + 2.5, L2 - 0.3, L2, col.deck)));
    const outer = side === 'west' ? xa : xb;
    n.push(
      ided(
        `wing-${side}-rail-end`,
        box(
          Math.min(outer, outer + (side === 'west' ? 0.1 : -0.1)),
          zc - 2.5,
          Math.max(outer, outer + (side === 'west' ? 0.1 : -0.1)),
          zc + 2.5,
          L2,
          L2 + 1.1,
          col.rail,
        ),
      ),
    );
    n.push(ided(`wing-${side}-rail-n`, box(xa, zc - 2.5, xb, zc - 2.4, L2, L2 + 1.1, col.rail)));
    n.push(ided(`wing-${side}-rail-s`, box(xa, zc + 2.4, xb, zc + 2.5, L2, L2 + 1.1, col.rail)));
  }
  n.push(
    ided(
      'bridge-roof',
      box(SS.x0 - 0.3, SS.z0 - 0.3, SS.x1 + 0.3, SS.z1 + 0.3, ROOF, ROOF + 0.25, col.house, {
        landmark: true,
      }),
    ),
  );
  n.push({
    type: 'cylinder',
    id: 'ship-funnel',
    pos: [488, ROOF + 0.25, 147],
    radius: 2.2,
    height: 5,
    color: '#2b2b2b',
  });
  n.push(ided('ship-mast', drawn(487.8, 136.8, 488.2, 137.2, ROOF + 0.25, ROOF + 6, col.steel)));

  // ---------------------------------------------------------------- the gangways
  const sx = SHIP_QUAY_X + 2.75;
  for (const g of GANGWAYS) {
    n.push(flight(`${g.id}-stairs`, [sx - 1.25, sx + 1.25], g.z - 9.6, g.z, 0, deck, col.steel));
    n.push(
      ided(`${g.id}-bridge`, box(ix1, g.z, sx + 1.25, g.z + 2.5, deck - 0.3, deck, col.steel)),
    );
    n.push(
      slopeRail(`${g.id}-rail-w`, [sx - 1.31, 0, g.z - 9.6], [sx - 1.31, deck, g.z], col.steel),
    );
    n.push(
      slopeRail(`${g.id}-rail-e`, [sx + 1.31, 0, g.z - 9.6], [sx + 1.31, deck, g.z], col.steel),
    );
    n.push(ided(`${g.id}-rail-n`, box(x1, g.z - 0.1, sx - 1.25, g.z, deck, deck + 1.1, col.steel)));
    n.push(
      ided(`${g.id}-rail-s`, box(x1, g.z + 2.5, sx + 1.25, g.z + 2.6, deck, deck + 1.1, col.steel)),
    );
    n.push(
      ided(
        `${g.id}-rail-end`,
        box(sx + 1.25, g.z, sx + 1.35, g.z + 2.6, deck, deck + 1.1, col.steel),
      ),
    );
  }
  return n;
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
