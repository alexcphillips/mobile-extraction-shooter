// The Port's Container Yard (roadmap PT-12c), used by gen-port.mjs. Map coordinates: x east,
// z south. Purpose and rules: docs/features/maps/port.md → Container Yard.
//
// Close-quarters ground with height you choose to climb, laid out by hand (no random
// stacks). Five parts, each in its own frame:
// - The stacks (the image's main block): 9 × 5 containers, 1 to 3 high, 2 m alleys between
//   bays and a lane down the middle broken by stock. Two roof networks, each reached by
//   leaning flat racks (ramps) and alley jumps. The Voltex container sits at the block's
//   heart, its open end on a dead-end slot overlooked from both networks.
// - The crane block (north): a rubber-tired gantry crane over a 4 × 4 block, a container
//   hanging over the empty slot it's loading. The crane has no way up.
// - The reefer rack (west): reefers three high, screening the fuel depot and the north
//   road, with a steel rack along their ends (decks at the first and second tiers, stairs:
//   the AI's way up) whose decks step onto the tops of the block east of it.
// - The container offices (north middle): two containers wide, two high, an outside stair
//   and a walkway to the upper floor.
// - The customs inspection bay (north-east): a scanner portal over the truck lane, a truck
//   in it, the inspectors' shed, a container opened and its cargo pulled out.
// Round them, low cover you see past or under: tank containers, flat racks with cargo,
// gensets, a chassis, lashing cages.
//
// Ramps are placed by intent; the user fits each one by hand afterwards.
import { box, drawn, group, prefab, r2 } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { OFFICES_LOOK, officesOutside } from './port-container-offices-exterior.mjs';
import { railing } from './mapkit/railing.mjs';

const ided = (id, node) => ({ id, ...node });
const LEN = 8; // a container's length
const WID = 3; // its width
const TIER = 2.8;
// Between neighbors: the stacked container's rails stand 2 cm proud all round, so set flush
// they cut into each other and their faces tear (coplanar-faces.mjs).
const GAP = 0.05;

/** A color's darker shade, for a stacked container's trim. */
export function darker(hex, f = 0.75) {
  const v = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((sh) => Math.round(((v >> sh) & 255) * f));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** A stacked container at (x, z), tier l (0 at the ground), its length along x. */
function stacked(C, id, x, z, l, k, yaw = 90, lift = 0) {
  const paint = C.container[k % C.container.length];
  return prefab(
    'shipping-container-stacked',
    r2(x),
    r2(z),
    { id, yaw, colors: { paint, 'paint-dark': darker(paint) } },
    r2(l * TIER + lift),
  );
}

/**
 * A block of containers in its own frame (origin at its middle, x along its length), from a
 * plan: one string per row (z), one character per column (x): '.' empty, '1' to '3' the
 * stack's height; spaces and '|' are only for reading. Bays of `bay` columns with alleys
 * `alley` m wide between them, a lane `lane` m wide before row `laneAfter` (0-based).
 * `skip` lists 'col,row,tier' (1-based) left out, for something set in their place.
 * Returns the nodes and `cell(i, j)` (1-based): the cell's middle [x, z].
 */
export function containerBlock({
  id,
  C,
  plan,
  bay = 2,
  alley = 2,
  laneAfter,
  lane = 2.4,
  skip = [],
}) {
  const rowsOf = plan.map((r) => r.replace(/[ |]/g, ''));
  const cols = rowsOf[0].length;
  const xs = [];
  let x = 0;
  for (let i = 0; i < cols; i++) {
    if (i && i % bay === 0) x += alley;
    xs.push(x + LEN / 2);
    x += LEN + GAP;
  }
  const zs = [];
  let z = 0;
  rowsOf.forEach((_, j) => {
    if (laneAfter !== undefined && j === laneAfter) z += lane;
    zs.push(z + WID / 2);
    z += WID + GAP;
  });
  const [ox, oz] = [(x - GAP) / 2, (z - GAP) / 2];
  const cell = (i, j) => [r2(xs[i - 1] - ox), r2(zs[j - 1] - oz)];
  const nodes = [];
  rowsOf.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      const tiers = ch === '.' ? 0 : Number(ch);
      for (let l = 0; l < tiers; l++) {
        if (skip.includes(`${i + 1},${j + 1},${l + 1}`)) continue;
        const [cx, cz] = cell(i + 1, j + 1);
        // paint and which way the doors face by position, so neighbors differ
        const k = i * 3 + j * 5 + l * 4;
        nodes.push(
          stacked(C, `${id}-${i + 1}-${j + 1}-${l + 1}`, cx, cz, l, k, (i + j + l) % 2 ? 90 : -90),
        );
      }
    }),
  );
  return { nodes, cell, half: [ox, oz] };
}

/**
 * A flat rack leaned as a ramp, rising along `dir` ([1, 0], [-1, 0], [0, 1] or [0, -1]) from
 * `fromY` to rest its high end's underside on the edge `edge` ([x, z]) at `toY`. Its low edge
 * is 0.37 m over `fromY`, within a step. Placed by intent: the user fits each one.
 */
export function flatRamp(id, edge, dir, fromY, toY, paint = '#2f5f8a') {
  const s = (toY - fromY) / LEN;
  const c = Math.sqrt(1 - s * s);
  const pitch = r2((Math.asin(s) * 180) / Math.PI);
  // the rack's low end is its +z: local +z points against `dir`
  const yaw = r2((Math.atan2(-dir[0], -dir[1]) * 180) / Math.PI);
  return prefab(
    'flat-rack-container',
    r2(edge[0] - dir[0] * (LEN / 2) * c),
    r2(edge[1] - dir[1] * (LEN / 2) * c),
    { id, yaw, pitch, colors: { paint, 'paint-dark': darker(paint) } },
    r2(fromY + (LEN / 2) * s),
  );
}

// ---------------------------------------------------------------- the stacks

/**
 * The main block (the image's big one). Rows 1–2 north of the lane, 3–5 south; columns in
 * bays of two. West roof network: ramp onto 1,2, ramp on 1,1 up to 2,1, then the second
 * tier east by alley jumps to 5,1–5,2, down to 6,2 and over the lane to 6,3, over the slot.
 * East network: ramp onto 9,4, jump to 8,4, ramp up to the 7,3–7,5 terrace over the alley.
 * The Voltex container is 5,4's ground tier, open east onto the empty slot 6,4, which opens
 * only onto the alley between columns 6 and 7.
 */
function mainBlock(C) {
  const plan = [
    '1 2 | 2 2 | 2 3 | 2 3 | 1',
    '1 1 | 2 . | 2 1 | . 2 | 2',
    '2 2 | 3 2 | 3 1 | 2 1 | .',
    '1 2 | 2 2 | 2 . | 2 1 | 1',
    '3 3 | 2 2 | 3 3 | 2 2 | 2',
  ];
  const b = containerBlock({ id: 'yc-main', C, plan, laneAfter: 2, skip: ['5,4,1', '5,4,2'] });
  const { cell } = b;
  const n = [...b.nodes];
  const H = LEN / 2;
  // ramps
  const [x12, z12] = cell(1, 2);
  n.push(flatRamp('yc-main-ramp-w', [x12 - H, z12], [1, 0], 0, TIER));
  const [x11, z11] = cell(1, 1);
  n.push(flatRamp('yc-main-ramp-w-up', [x11 + H, z11], [1, 0], TIER, 2 * TIER, '#8a6d2f'));
  const [x94, z94] = cell(9, 4);
  n.push(flatRamp('yc-main-ramp-e', [x94 + H, z94], [-1, 0], 0, TIER, '#3f6b45'));
  const [x84, z84] = cell(8, 4);
  n.push(flatRamp('yc-main-ramp-e-up', [x84 - H, z84], [-1, 0], TIER, 2 * TIER, '#7a3b2e'));

  // the lane's stock, from each side in turn, so no line runs its length
  const laneN = cell(1, 2)[1] + WID / 2 + 0.55;
  const laneS = cell(1, 3)[1] - WID / 2 - 0.55;
  for (const [k, i, side] of [
    [1, 2, laneS],
    [2, 4, laneN],
    [3, 6, laneS],
    [4, 8, laneN],
  ])
    n.push(
      prefab('crate-pallet', r2(cell(i, 1)[0] + 1.5), r2(side), {
        id: `yc-main-lane-${k}`,
        yaw: 90,
      }),
    );
  n.push(
    prefab('lashing-cage', r2(cell(3, 1)[0] - 1), r2(laneN + 0.12), {
      id: 'yc-main-lane-cage',
      yaw: 0,
    }),
  );

  // the Voltex container and its slot
  n.push(...voltex(cell));
  // the container over it, lifted off the Voltex's roof (its trim would lie in that face)
  n.push(stacked(C, 'yc-main-5-4-2', ...cell(5, 4), 1, 4 * 3 + 3 * 5 + 4, 90, 0.02));
  return n;
}

/**
 * The Voltex container in the main block's 5,4, open east onto the slot 6,4: the yard's
 * high-risk, high-reward spot. Two servers along its north wall at the back (the name on
 * the end wall left clear), a gaming computer by its south wall, cartons by the opening;
 * loose electronics. The slot is overlooked from 6,3 (first tier, north) and the 7,3–7,5
 * terrace (second tier, east, across the alley).
 */
function voltex(cell) {
  const [vx, vz] = cell(5, 4);
  const n = [];
  n.push(prefab('shipping-container-voltex', vx, vz, { id: 'yc-voltex', yaw: 90 }));
  // inside, in the block's frame: the back wall at vx − 3.8, side walls at vz ± 1.28,
  // the floor at 0.2
  const F = 0.2;
  n.push(
    prefab(
      'loot-server',
      r2(vx - 3.1),
      r2(vz - 0.93),
      {
        id: 'yc-voltex-server-1',
        yaw: 0,
        loot: {
          container: 'server',
          mix: {
            tables: {
              'pc-parts': 0.5,
              'legendary-electronics': 0.3,
              electronics: 0.12,
            },
          },
        },
      },
      F,
    ),
    prefab(
      'loot-server',
      r2(vx - 2.3),
      r2(vz - 0.93),
      {
        id: 'yc-voltex-server-2',
        yaw: 0,
        loot: {
          container: 'server',
          mix: {
            tables: { 'pc-parts': 0.6, 'legendary-electronics': 0.25 },
            empty: 0.1,
          },
        },
      },
      F,
    ),
    // a gaming computer on the floor (its model's built-in turn is 30)
    prefab('gaming-pc', r2(vx - 0.6), r2(vz + 0.85), { id: 'yc-voltex-pc', yaw: 150 }, F),
    prefab('stock-cartons', r2(vx + 2.6), r2(vz - 0.7), { id: 'yc-voltex-cartons', yaw: 90 }, F),
  );
  const spot = (id, x, y, z, lootTable, chance) => ({
    type: 'lootSpawn',
    id,
    pos: [r2(x), r2(y), r2(z)],
    lootTable,
    chance,
  });
  n.push(
    spot('yc-voltex-bench-1', vx - 1.3, F + 0.02, vz + 0.85, 'mythic-electronics', 0.3),
    spot('yc-voltex-bench-2', vx + 0.1, F + 0.02, vz + 0.85, 'legendary-electronics', 0.5),
    spot('yc-voltex-floor', vx - 3.2, F + 0.02, vz + 0.3, 'pc-parts', 0.8),
    spot('yc-voltex-cartons-top', vx + 2.6, F + 1.32, vz - 0.7, 'electronics', 0.7),
  );
  // the slot: a pallet jack with stock half pulled out, low cover in the way
  const [sx, sz] = cell(6, 4);
  n.push(prefab('pallet-jack', r2(sx - 1.5), r2(sz + 0.6), { id: 'yc-voltex-slot-jack', yaw: 90 }));
  n.push(
    prefab('stock-cartons', r2(sx + 1.6), r2(sz - 0.7), { id: 'yc-voltex-slot-cartons', yaw: 90 }),
  );
  return n;
}

/**
 * The crane block (north): a gantry crane straddling it, loading the empty slot 2,2–2,3
 * (a container hangs over it, out of reach). The 3,2–4,2 first tier, reached by a ramp from
 * the east, overlooks the slot across the alley.
 */
function craneBlock(C) {
  const plan = [
    '2 1 | 3 1', // 2,1 and 2,4 one high: the hanging container reaches over them
    '1 . | 1 1',
    '2 . | 1 2',
    '3 1 | 2 1',
  ];
  const b = containerBlock({ id: 'yc-crane', C, plan });
  const n = [...b.nodes];
  const [x2] = b.cell(2, 1);
  n.push(prefab('gantry-crane', x2, 0, { id: 'yc-crane-rtg', yaw: 90 }));
  const [x42, z42] = b.cell(4, 2);
  n.push(flatRamp('yc-crane-ramp', [x42 + LEN / 2, z42], [-1, 0], 0, TIER, '#6b6f73'));
  return n;
}

// ---------------------------------------------------------------- the reefer rack

/**
 * The reefer rack (west strip, map axes): reefers 3 high along z (x 294.5–302.5), the rack
 * along their east ends (x 302.6–305.4) with decks at 2.8 and 5.6, stairs at its south end
 * and from the lower deck up at its north end, and a block east of it whose tops the decks
 * step onto, empty rows giving ways through from the corridor under the rack.
 */
function reeferRack(C) {
  const n = [];
  const Z0 = 44;
  const ROWS = 12;
  const rowZ = (j) => Z0 + WID / 2 + j * (WID + GAP);
  const Z1 = Z0 + ROWS * (WID + GAP) - GAP;
  const reefer = '#d9d6cc';
  for (let j = 0; j < ROWS; j++)
    for (let l = 0; l < 3; l++)
      n.push(
        prefab(
          'shipping-container-stacked',
          298.5,
          r2(rowZ(j)),
          {
            id: `yc-reefer-${j + 1}-${l + 1}`,
            yaw: -90,
            colors: { paint: reefer, 'paint-dark': darker(reefer, 0.82) },
          },
          l * TIER,
        ),
      );
  // the rack
  const [RX0, RX1] = [302.6, 305.4];
  const steel = C.fence;
  // The lower flight lands at the south end; the upper flight rises north from beside its
  // landing, on the lower deck's east side, leaving a way past it on the west to the deck's
  // north part. The upper deck runs north from its top, stopping short of the reefers' end.
  const SW = 1.5; // the upper flight's width
  const [FZ0, FZ1] = [Z1 - 6.4, Z1 - 1.4]; // the upper flight, its top at FZ0
  const [UN, US] = [Z0 + 2, FZ0]; // the upper deck
  n.push(ided('yc-rack-deck-1', box(RX0, Z0, RX1, Z1, TIER - 0.2, TIER, steel)));
  n.push(ided('yc-rack-deck-2', box(RX0, UN, RX1, US, 2 * TIER - 0.2, 2 * TIER, steel)));
  for (let k = 0; k <= 6; k++) {
    const z = Z0 + 0.15 + (k * (Z1 - Z0 - 0.3)) / 6;
    for (const [s, x] of [
      ['w', RX0 + 0.12],
      ['e', RX1 - 0.12],
    ]) {
      n.push(
        ided(
          `yc-rack-post-${s}-${k + 1}-1`,
          box(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0, TIER - 0.2, C.crane),
        ),
      );
      if (z > UN && z < US)
        n.push(
          ided(
            `yc-rack-post-${s}-${k + 1}-2`,
            box(x - 0.1, z - 0.1, x + 0.1, z + 0.1, TIER, 2 * TIER - 0.2, C.crane),
          ),
        );
    }
  }
  n.push({
    type: 'stairs',
    id: 'yc-rack-stairs-1',
    color: steel,
    pos: [(RX0 + RX1) / 2, 0, r2(Z1 + 2.5)],
    yaw: 180,
    size: [RX1 - RX0, TIER, 5],
  });
  n.push({
    type: 'stairs',
    id: 'yc-rack-stairs-2',
    color: steel,
    pos: [r2(RX1 - 0.05 - SW / 2), TIER, r2((FZ0 + FZ1) / 2)],
    yaw: 180,
    size: [SW, TIER, FZ1 - FZ0],
  });
  // the block east of the rack: its tops meet the decks where they're 1 or 2 high
  const east = [3, 2, 1, 0, 2, 2, 1, 0, 1, 2, 2, 0];
  east.forEach((h, j) => {
    for (let l = 0; l < h; l++)
      n.push(stacked(C, `yc-rack-east-${j + 1}-${l + 1}`, 309.5, rowZ(j), l, j * 3 + l * 4));
  });
  // rails on the decks' east edge where nothing meets them, and round the upper deck's ends
  east.forEach((h, j) => {
    const [za, zb] = [rowZ(j) - WID / 2, rowZ(j) + WID / 2];
    const lo = Math.max(za, FZ1 + 0.1);
    if (h === 0 && zb - lo > 0.5)
      n.push(
        ...railing(`yc-rack-rail-1-${j + 1}`, [RX1 - 0.05, lo], [RX1 - 0.05, zb], TIER, C.crane),
      );
    const [ua, ub] = [Math.max(za, UN), Math.min(zb, US)];
    if (h < 2 && ub - ua > 0.5)
      n.push(
        ...railing(
          `yc-rack-rail-2-${j + 1}`,
          [RX1 - 0.05, ua],
          [RX1 - 0.05, ub],
          2 * TIER,
          C.crane,
        ),
      );
  });
  n.push(
    ...railing(
      'yc-rack-rail-2-n',
      [RX0 + 0.1, UN + 0.05],
      [RX1 - 0.1, UN + 0.05],
      2 * TIER,
      C.crane,
    ),
  );
  n.push(
    ...railing(
      'yc-rack-rail-2-s',
      [RX0 + 0.1, US - 0.05],
      [RX1 - SW - 0.2, US - 0.05],
      2 * TIER,
      C.crane,
    ),
  );
  // gensets at the reefers' south end, cabling drawn
  n.push(prefab('container-genset', 298.5, r2(Z1 + 2), { id: 'yc-reefer-genset' }));
  return n;
}

// ---------------------------------------------------------------- the container offices

/** Two containers wide and two high, in their own frame (x ±4, z ±3.05), walkway on +z. */
function containerOffices(C) {
  const n = [];
  const paint = OFFICES_LOOK.wall;
  const P = [-4, -3.05, 4, 3.05];
  const glass = C['ship-glass'];
  const steel = C.fence;
  const door = (name) => ({ color: steel, name });
  const rooms = [
    { r: [P[0], P[1], P[2], 0], yb: 0, yt: TIER - 0.2 },
    { r: [P[0], 0, P[2], P[3]], yb: 0, yt: TIER - 0.2 },
    { r: [P[0], P[1], P[2], 0], yb: TIER, yt: 2 * TIER - 0.2 },
    { r: [P[0], 0, P[2], P[3]], yb: TIER, yt: 2 * TIER - 0.2 },
  ];
  n.push(
    ...roomWalls({
      floor: '#8f8a7e',
      rooms,
      openings: [
        { axis: 'x', c: P[3], at: 2, w: 1, y: 0, h: 2.1, door: door('Site office') },
        { axis: 'x', c: P[1], at: -2, w: 1, y: 0, h: 2.1, door: door('Site office') },
        { axis: 'x', c: 0, at: -2.6, w: 0.9, y: 0, h: 2.1 },
        { axis: 'x', c: P[3], at: -1.8, w: 1.4, y: 1, h: 1, glass },
        { axis: 'z', c: P[2], at: -1.5, w: 1.2, y: 1, h: 1, glass },
        { axis: 'x', c: P[3], at: 0.6, w: 1, y: TIER, h: 2.1, door: door('Site office upstairs') },
        { axis: 'x', c: 0, at: 2.6, w: 0.9, y: TIER, h: 2.1 },
        { axis: 'x', c: P[1], at: -1, w: 2, y: TIER + 1, h: 1, glass },
        { axis: 'z', c: P[0], at: 1.5, w: 1.2, y: TIER + 1, h: 1, glass },
        { axis: 'z', c: P[2], at: -1.5, w: 1.2, y: TIER + 1, h: 1, glass },
      ],
      inside: '#d8d3c4',
      outside: paint,
    }),
  );
  n.push(
    ided(
      'yc-offices-floor-2',
      box(P[0] - 0.1, P[1] - 0.1, P[2] + 0.1, P[3] + 0.1, TIER - 0.2, TIER, darker(paint)),
    ),
  );
  n.push(
    ided(
      'yc-offices-roof',
      box(P[0] - 0.1, P[1] - 0.1, P[2] + 0.1, P[3] + 0.1, 2 * TIER - 0.2, 2 * TIER, darker(paint)),
    ),
  );
  // the walkway along +z and its stair up from the east
  const WZ = [P[3] + 0.1, P[3] + 1.6];
  n.push(ided('yc-offices-walkway', box(P[0], WZ[0], P[2], WZ[1], TIER - 0.2, TIER, steel)));
  n.push(
    ...railing('yc-offices-rail-s', [P[0], WZ[1] - 0.05], [P[2], WZ[1] - 0.05], TIER, C.crane),
  );
  n.push(
    ...railing(
      'yc-offices-rail-w',
      [P[0] + 0.05, WZ[0]],
      [P[0] + 0.05, WZ[1] - 0.1],
      TIER,
      C.crane,
    ),
  );
  n.push({
    type: 'stairs',
    id: 'yc-offices-stairs',
    color: steel,
    pos: [r2(P[2] + 2.5), 0, r2((WZ[0] + WZ[1]) / 2)],
    yaw: -90,
    size: [WZ[1] - WZ[0], TIER, 5],
    thickness: 0.2,
  });
  for (const [k, z] of [WZ[0] + 0.05, WZ[1] - 0.05].entries())
    n.push(
      ...railing(
        `yc-offices-stairs-rail-${k + 1}`,
        [P[2] + 4.9, z],
        [P[2] + 0.1, z],
        0,
        C.crane,
        TIER,
      ),
    );
  n.push(...officesOutside({ nodes: n, rooms, P, tier: TIER }));
  // furniture: the foreman's desk and files below, the planners' desks above
  n.push(prefab('metal-desk', 1.8, 1.2, { id: 'yc-offices-desk-1', yaw: 180 }));
  n.push(prefab('filing-cabinet', 3.5, 2.6, { id: 'yc-offices-files-1', yaw: -90 }));
  n.push(prefab('metal-desk', -1.2, -1.9, { id: 'yc-offices-desk-2' }));
  n.push(prefab('metal-desk', -1.4, 1.2, { id: 'yc-offices-desk-3', yaw: 180 }, TIER));
  n.push(
    prefab('office-computer', -1.4, 1.05, { id: 'yc-offices-computer', yaw: 180 }, TIER + 0.76),
  );
  return n;
}

// ---------------------------------------------------------------- the customs bay

/** The customs inspection bay, map axes: portal over the truck lane (x 387–394). */
function customsBay(C) {
  const n = [];
  const steel = C.fence;
  // the scanner portal: two towers and a beam out of reach, a truck stopped in it
  for (const [k, x0, x1] of [
    [1, 385.8, 387.2],
    [2, 393.8, 395.2],
  ])
    n.push(ided(`yc-scanner-tower-${k}`, box(x0, 44, x1, 48, 0, 5.2, C.offices)));
  n.push(ided('yc-scanner-beam', drawn(385.8, 44.4, 395.2, 47.6, 5.2, 6, C.offices)));
  n.push(ided('yc-scanner-stripe', drawn(385.79, 44, 387.21, 48, 2.2, 2.4, C.crane)));
  n.push(ided('yc-scanner-stripe-2', drawn(393.79, 44, 395.21, 48, 2.2, 2.4, C.crane)));
  n.push(prefab('container-truck', 390.5, 50.5, { id: 'yc-scanner-truck', yaw: 180 }));
  // the inspectors' shed: one room, its door on the lane, a window on the portal
  const S = [375, 39.6, 381.4, 45];
  n.push(
    ...roomWalls({
      floor: '#8f8a7e',
      rooms: [{ r: S, yb: 0, yt: 3 }],
      openings: [
        {
          axis: 'z',
          c: S[2],
          at: 43.4,
          w: 1,
          y: 0,
          h: 2.1,
          door: { color: steel, name: 'Customs shed' },
        },
        { axis: 'z', c: S[2], at: 41, w: 1.4, y: 1, h: 1.1, glass: C['ship-glass'] },
        { axis: 'x', c: S[3], at: 377.5, w: 2, y: 1, h: 1.1, glass: C['ship-glass'] },
      ],
      inside: '#d8d3c4',
      outside: C.offices,
    }),
  );
  n.push(
    ided(
      'yc-customs-shed-roof',
      box(S[0] - 0.2, S[1] - 0.2, S[2] + 0.2, S[3] + 0.2, 3, 3.25, C.offices),
    ),
  );
  n.push(prefab('metal-desk', 378, 41, { id: 'yc-customs-desk' }));
  n.push(prefab('filing-cabinet', 375.6, 44.2, { id: 'yc-customs-files', yaw: 90 }));
  // a container opened for search, its cargo pulled out beside it
  n.push(prefab('shipping-container-open-no-doors', 378, 54, { id: 'yc-customs-container' }));
  for (const [k, p, x, z, yaw] of [
    [1, 'crate-pallet', 381.6, 51.4, 0],
    [2, 'stock-cartons', 381.8, 54.2, 15],
    [3, 'wood-pallet-boxes', 381.4, 56.6, 0],
    [4, 'crate-pallet', 377.6, 59.4, 90],
  ])
    n.push(prefab(p, x, z, { id: `yc-customs-cargo-${k}`, yaw }));
  n.push(prefab('forklift', 384.2, 59.6, { id: 'yc-customs-forklift', yaw: -110 }));
  // a held container waiting its turn, by the docks road
  n.push(prefab('shipping-container-closed-doors', 400, 60, { id: 'yc-customs-held' }));
  n.push(prefab('flood-light', 397.6, 46, { id: 'yc-customs-light' }));
  return n;
}

// ---------------------------------------------------------------- low cover

/** Tank containers, flat racks with cargo, gensets, a chassis: cover you see past. */
function lowCover(C) {
  const n = [];
  const tank = (id, x, z, yaw, y = 0, frame = '#3d4f6b') =>
    prefab('tank-container', x, z, { id, yaw, colors: { frame } }, y);
  // the tank stack north of the junction (the image's small block)
  n.push(tank('yc-tank-1', 388, 79, 90));
  n.push(tank('yc-tank-2', 388, 75.95, 90, 0, '#8a6d2f'));
  n.push(tank('yc-tank-3', 388, 79, 90, TIER, '#3f6b45'));
  // west strip, south of the rack: a tank pair and a walk-through container
  n.push(tank('yc-tank-4', 299, 95, 0));
  n.push(tank('yc-tank-5', 299, 95, 0, TIER, '#7a3b2e'));
  n.push(prefab('shipping-container-open-no-doors', 301, 107, { id: 'yc-walk-in-west', yaw: 90 }));
  // the strip by the yard road, east of the rack's block
  n.push(prefab('flatbed-trailer', 318.5, 66, { id: 'yc-chassis' }));
  n.push(prefab('container-genset', 318.5, 50, { id: 'yc-genset-road', yaw: 90 }));
  n.push(prefab('lashing-cage', 317.4, 80, { id: 'yc-cage-road', yaw: 90 }));
  n.push(prefab('flood-light', 321.4, 58, { id: 'yc-light-road' }));
  // flat racks with cargo: cable drums by the junction, plate by the crane block
  n.push(prefab('flat-rack-container', 396, 97, { id: 'yc-flat-drums', yaw: 90 }));
  n.push(prefab('cable-drum', 394, 97, { id: 'yc-flat-drum-1', yaw: 90 }, 0.4));
  n.push(prefab('cable-drum', 396.4, 97, { id: 'yc-flat-drum-2', yaw: 90 }, 0.4));
  n.push(prefab('lashing-cage', 402.6, 104, { id: 'yc-cage-junction' }));
  n.push(
    prefab('flat-rack-container', 362, 77, {
      id: 'yc-flat-north',
      yaw: 80,
      colors: { paint: '#8a4f2f', 'paint-dark': darker('#8a4f2f') },
    }),
  );
  n.push(prefab('crate-pallet', 360.2, 77.3, { id: 'yc-flat-north-crate-1', yaw: 80 }, 0.4));
  n.push(prefab('crate-pallet', 364, 76.6, { id: 'yc-flat-north-crate-2', yaw: 80 }, 0.4));
  // across the long lines: a truck parked on the yard road's north verge (between the
  // offices and the road), a two-high pair end-on and a tank along the dock street's verge
  n.push(prefab('container-truck', 361, 82.3, { id: 'yc-verge-truck', yaw: 90 }));
  n.push(stacked(C, 'yc-verge-pair-1', 345, 41.8, 0, 2, 0));
  n.push(stacked(C, 'yc-verge-pair-2', 345, 41.8, 1, 5, 0));
  // north of the crane block, across the band along the dock street
  n.push(stacked(C, 'yc-north-pair-1', 360, 46, 0, 3, 0));
  n.push(stacked(C, 'yc-north-pair-2', 360, 46, 1, 0, 0));
  // between the crane block and the offices' row, across its east-west line
  n.push(prefab('container-genset', 366, 71, { id: 'yc-genset-crane' }));
  // across the diagonal from the docks road's corner to the junction
  n.push(stacked(C, 'yc-customs-pair-1', 381.5, 66.5, 0, 6, 0));
  n.push(stacked(C, 'yc-customs-pair-2', 381.5, 66.5, 1, 1, 0));
  n.push(tank('yc-tank-verge', 372, 41.5, 0, 0, '#6b6f73'));
  // the walk-through container east of the offices (kept)
  n.push(
    prefab('shipping-container-open-no-doors', 372.75, 78.75, { id: 'yc-walk-in-2', yaw: 90 }),
  );
  return n;
}

/** The whole yard, map coordinates. */
export function containerYard({ C }) {
  return [
    group('Containers yc-main', mainBlock(C), { pos: [354.2, 0, 106.1], yaw: -12 }),
    group('Containers yc-crane', craneBlock(C), { pos: [352.45, 0, 59.5], yaw: -10 }),
    group('Reefer rack', reeferRack(C)),
    group('Container offices', containerOffices(C), { pos: [342.3, 0, 75.6], yaw: -10 }),
    group('Customs inspection', customsBay(C)),
    group('Yard cover', lowCover(C)),
  ];
}
