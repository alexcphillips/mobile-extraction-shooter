// The Storage Sheds' insides (the user's call: their own identity, not a fourth rack hall), used
// by gen-port.mjs. Each shed is built in its own frame (x along its length, z across it, the
// road side −z, origin at its middle on the ground) and turned to the image's angle. Their
// outsides are scripts/port-sheds-exterior.mjs, read off these walls and the ids kept here.
//
// Shed 2 is the port's bonded transit shed: ships' cargo held under bond until it's cleared.
// - The floor is cargo block-stacked in marked bays, not racks: crates two high (eye cover),
//   single crates, sacks and bales (waist cover), drums, a car under a tarp. The bays stand in
//   staggered rows, so no aisle runs the hall's length or width; the doors' lanes stay clear.
//   One stack is stepped (a crate beside the two-high block): a player's perch over the floor,
//   in the tally office's view.
// - The tally office is up on a steel gallery along the road side, glazed over the floor, up
//   an open stair the AI follows; the gallery is railed but for a drop gap. Under it, by the
//   road door, the examination benches and the scale where cargo is opened and weighed.
// - The bonded cage, in the far corner, is steel bars on two sides: the valuable goods held in
//   bond on its shelves, seen through the bars, one gate.
//
// Shed 1 is the ship chandler's: the stores ships take on.
// - The shop is the road end, entered off the road: wall shelves and displays, the trade
//   counter across the store with a flap through it, the chandler's office glazed onto both.
// - Behind the counter, the stock floor: provisions block-stacked, water, rope, a liferaft
//   rack, the spare anchor; the rope loft above its west side, up an open stair, railed but
//   for a drop gap. The big door to the yard and the opening into the bay.
// - The open bay is where a ship's stores are staged for loading: loads in a staggered line,
//   so no line runs its length.
//
// No loot: loot is the user's to place. Loot-bearing pieces (crates with loot, cabinets) stay
// out of the cargo and the stock; the cage, the office and the shop are the places for it.
import { along, box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const STEEL = '#5d6266';
const RAIL = '#3d4148';
const LINE = '#d8b13a'; // the bays' floor markings
const FLOOR = '#8f8c84';
const LIFT = 0.045; // over the floor's top (0.04)

/** A stair's open side: a solid sloped rail 1 m over its steps (props.md → Mall finishes). */
function stairRail(id, [x0, z0], [x1, z1], top) {
  const a = Math.atan2(top, Math.hypot(x1 - x0, z1 - z0));
  return ided(
    id,
    along([x0, 1, z0], [x1, top + 1, z1], 0.2, r2(Math.cos(a)), RAIL, { collide: true }),
  );
}

/** A rectangle painted on the floor: long sides a step under the short, so they never meet level. */
function bayLines(id, [x0, z0, x1, z1]) {
  const t = 0.08;
  return [
    ided(`${id}-n`, drawn(x0, z0, x1, z0 + t, LIFT, LIFT + 0.006, LINE)),
    ided(`${id}-s`, drawn(x0, z1 - t, x1, z1, LIFT, LIFT + 0.006, LINE)),
    ided(`${id}-w`, drawn(x0, z0 - 0.02, x0 + t, z1 + 0.02, LIFT + 0.012, LIFT + 0.018, LINE)),
    ided(`${id}-e`, drawn(x1 - t, z0 - 0.02, x1, z1 + 0.02, LIFT + 0.012, LIFT + 0.018, LINE)),
  ];
}

/**
 * A bay's goods, block-stacked from its west-north corner: each kind's footprint, its prefab
 * and how many high (the second laid on the first's top).
 */
const GOODS = {
  high: { w: 1.22, d: 1.02, pf: 'pallet-stack-double', tiers: [0] },
  low: { w: 1.22, d: 0.98, pf: 'stock-crate', tiers: [0] },
  sacks: { w: 1.22, d: 1.02, pf: 'sack-pallet', tiers: [0] },
  sacks2: { w: 1.22, d: 1.02, pf: 'sack-pallet', tiers: [0, 1.075] },
  bales: { w: 1.12, d: 0.82, pf: 'cardboard-bale', tiers: [0, 0.86] },
  drums: { w: 2.02, d: 2.02, pf: 'steel-barrel-pallet-1', tiers: [0], at: [-0.03, -0.5] },
  water: { w: 1.22, d: 1.05, pf: 'ibc-tote', tiers: [0] },
  rope: { w: 1.22, d: 1.02, pf: 'rope-coil-pallet', tiers: [0] },
  cartons: { w: 1.22, d: 1.0, pf: 'stock-cartons', tiers: [0] },
};
function stack(id, [x0, z0, x1, z1], kind, { lines = true, turn = 0 } = {}) {
  const g = GOODS[kind];
  const out = lines ? bayLines(`${id}-line`, [x0 - 0.25, z0 - 0.25, x1 + 0.25, z1 + 0.25]) : [];
  const nx = Math.max(1, Math.floor((x1 - x0 + 0.01) / g.w));
  const nz = Math.max(1, Math.floor((z1 - z0 + 0.01) / g.d));
  let k = 0;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      for (const y of g.tiers) {
        const x = x0 + g.w * (i + 0.5) + (g.at?.[0] ?? 0);
        const z = z0 + g.d * (j + 0.5) + (g.at?.[1] ?? 0);
        // a few degrees off square, each its own: stacked by hand, not printed
        const yaw = turn + (((i * 7 + j * 13 + k) % 5) - 2) * 0.8;
        out.push(prefab(g.pf, x, z, { id: `${id}-${++k}`, yaw: r2(yaw) }, y));
      }
  return out;
}

/** Storage shed 1: the ship chandler's (its store), beside the open bay where stores are staged. */
export function storageShedOne({ C, L, D, h = 6 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const WX = -2; // the store's east wall, the bay's west
  const MZ = 2.8; // the rope loft's floor
  const glass = C['ship-glass'];
  const OFF = [-7, -hz, WX, -13]; // the chandler's office
  n.push(
    ...roomWalls({
      rooms: [
        { r: [-hx, -hz, WX, hz], yb: 0, yt: h },
        { r: OFF, yb: 0, yt: 2.8 },
      ],
      openings: [
        { axis: 'x', c: hz, at: -10, w: 5, y: 0, h: 4.5 },
        { axis: 'x', c: -hz, at: -12, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Chandlery') },
        { axis: 'z', c: WX, at: 4, w: 3, y: 0, h: 3 },
        // the office: its door and a window onto the shop, a window onto the stock floor
        { axis: 'z', c: OFF[0], at: -15, w: 1, y: 0, h: 2.1, door: doorOf(C, "Chandler's office") },
        { axis: 'z', c: OFF[0], at: -17.4, w: 1.2, y: 1, h: 1.1, glass },
        { axis: 'x', c: OFF[3], at: -4.5, w: 2, y: 1, h: 1.1, glass },
      ],
      inside: C['ship-inside'],
      outside: C['shed-dark'],
      floor: FLOOR,
    }),
  );
  n.push(
    ided(
      's1-office-ceiling',
      box(OFF[0] + 0.1, OFF[1] + 0.1, OFF[2] - 0.1, OFF[3] - 0.1, 2.8, 2.95, C['ship-inside']),
    ),
  );
  n.push(
    ided('s1-store-roof', box(-hx - 0.3, -hz - 0.3, WX, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );
  n.push(ided('s1-bay-roof', box(WX, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.shed)));
  for (const z of [-hz + 0.3, -hz / 3, hz / 3, hz - 0.3])
    n.push(
      ided(
        `s1-column-${Math.round(z + 50)}`,
        box(hx - 0.5, z - 0.2, hx - 0.1, z + 0.2, 0, h, C.fence),
      ),
    );
  bayFloor(n, 's1-bay-floor', [WX + 0.12, -hz, hx, hz]);

  const put = (name, x, z, id, yaw = 0, y = 0) => n.push(prefab(name, x, z, { id, yaw }, y));
  // ---------------------------------------------------------------- the shop
  // the trade counter across the store, a flap through it by the office
  put('shop-counter', -18.85, -10, 's1-counter-1', 180);
  put('shop-counter', -15.75, -10, 's1-counter-2', 180);
  put('shop-counter', -10.3, -10, 's1-counter-3', 180);
  // a shelf unit closing the counter's end at the office wall: the flap is the way through
  put('store-shelf', -7.95, -9.6, 's1-counter-end', 90);
  for (const [k, z] of [-16.6, -13.5].entries())
    put('retail-wall-shelf', -20.33, z, `s1-wall-shelf-${k + 1}`, 90);
  put('store-shelf-low', -16, -15.4, 's1-island', 90);
  put('carton-display', -15.4, -17.6, 's1-display-1', 10);
  put('rope-coil-pallet', -9.2, -16.9, 's1-shop-rope', 15);
  put('liferaft-rack', -9.4, -12.4, 's1-shop-liferafts', 180);
  // the office
  put('metal-desk', -4.5, -13.6, 's1-office-desk', 180);
  put('filing-cabinet', -2.45, -16.5, 's1-office-files', -90);
  put('office-safe', -2.6, -17.9, 's1-office-safe', -90);

  // ---------------------------------------------------------------- the stock floor
  // provisions block-stacked in the middle, water, rope, cartons along the bay wall
  n.push(...stack('s1-provisions', [-14.6, -6.8, -12.1, -3.6], 'sacks2'));
  n.push(...stack('s1-cartons', [-10.4, -7.2, -7.9, -5.1], 'high'));
  n.push(...stack('s1-water', [-5.0, -1.0, -2.6, 1.1], 'water'));
  n.push(...stack('s1-rope', [-10.6, 2.4, -8.2, 4.5], 'rope'));
  // stores stacked inside the bay's opening, to its side: no line runs in from the bay
  n.push(...stack('s1-stores-2', [-6.2, 6.2, -3.7, 8.3], 'high'));
  n.push(...stack('s1-stores', [-14.8, 7.0, -12.3, 9.2], 'high'));
  // provisions under the loft, so no line runs its length along the wall
  n.push(...stack('s1-under-loft', [-19.9, 1.4, -17.4, 3.5], 'sacks2'));
  put('liferaft-rack', -5.0, 11.0, 's1-liferafts', 90);
  put('ship-anchor', -5.2, 14.2, 's1-anchor', 200);
  for (const [k, z] of [-6.4, -5.1, -1.2, 0.1].entries())
    put('metal-shelving', -20.35, z, `s1-paint-shelf-${k + 1}`, 90);
  put('store-shelf', -2.55, -9.0, 's1-tins', -90);

  // ---------------------------------------------------------------- the rope loft
  const LX = -16; // its east edge
  const LZ = [-8, 12];
  n.push(ided('s1-loft', box(-hx + 0.1, LZ[0], LX, LZ[1], MZ - 0.2, MZ, STEEL)));
  for (const z of [-7.85, -2, 3.5, 8.5, 11.85])
    n.push(
      ided(
        `s1-loft-col-${Math.round(z + 20)}`,
        box(LX - 0.3, z - 0.125, LX - 0.05, z + 0.125, 0, MZ - 0.2, RAIL),
      ),
    );
  // railed but for the stair's top and a drop gap
  for (const [k, [z0, z1]] of [
    [LZ[0], -1.2],
    [0.4, 10],
  ].entries())
    n.push(ided(`s1-loft-rail-e${k + 1}`, box(LX - 0.1, z0, LX, z1, MZ, MZ + 1.05, RAIL)));
  n.push(ided('s1-loft-rail-n', box(-hx + 0.1, LZ[0], LX, LZ[0] + 0.1, MZ, MZ + 1.05, RAIL)));
  n.push(ided('s1-loft-rail-s', box(-hx + 0.1, LZ[1] - 0.1, LX - 0.1, LZ[1], MZ, MZ + 1.05, RAIL)));
  // an open steel stair up its east side, rising west onto it (open under: no solid wedge)
  n.push({
    type: 'stairs',
    id: 's1-loft-stairs',
    color: STEEL,
    pos: [-13.5, 0, 10.7],
    yaw: -90,
    size: [1.4, MZ, 5],
    thickness: 0.22,
  });
  n.push(stairRail('s1-loft-stairs-rail-n', [-11, 9.88], [-16, 9.88], MZ));
  n.push(stairRail('s1-loft-stairs-rail-s', [-11, 11.52], [-16, 11.52], MZ));
  // on the loft: rope, sails, lifejackets
  for (const [k, z] of [-6.5, -5.2, 5.0].entries())
    put('rope-coil-pallet', -19.7, z, `s1-loft-rope-${k + 1}`, k * 25, MZ);
  put('stock-wrapped', -18.6, 2.2, 's1-loft-sails', 8, MZ);
  put('stock-cartons', -19.6, 8.5, 's1-loft-lifejackets', 90, MZ);

  // ---------------------------------------------------------------- the bay
  // a ship's stores staged for loading, in a staggered line down the bay
  n.push(...stack('s1-bay-1', [2.0, -14.6, 4.5, -12.5], 'sacks2'));
  n.push(...stack('s1-bay-2', [9.5, -7.0, 12.0, -4.9], 'high'));
  n.push(...stack('s1-bay-3', [3.5, 6.6, 6.0, 8.7], 'high'));
  n.push(...stack('s1-bay-4', [13.0, 9.5, 15.5, 11.6], 'sacks2'));
  n.push(...stack('s1-bay-5', [15.5, -14.0, 18.0, -11.0], 'water'));
  put('forklift', 8.5, 13.5, 's1-forklift', 60);
  put('rope-coil-pallet', 7.2, -1.2, 's1-bay-rope', 30);
  return n;
}

/** A building's own floor over its bay (the open bay isn't a room roomWalls floors). */
function bayFloor(n, id, [x0, z0, x1, z1]) {
  n.push(ided(id, drawn(x0, z0, x1, z1, 0, 0.04, FLOOR)));
}

/** Storage shed 2: the bonded transit shed. */
export function storageShedTwo({ C, L, D, h = 7 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const MZ = 3.2; // the tally gallery's floor: a drop under 3.3 m
  const glass = C['ship-glass'];
  const OF = [-hx, -hz, -18, -11]; // the tally office, on the gallery
  n.push(
    ...roomWalls({
      rooms: [
        { r: [-hx, -hz, hx, hz], yb: 0, yt: h },
        { r: OF, yb: MZ, yt: MZ + 2.9 },
      ],
      openings: [
        { axis: 'x', c: hz, at: -14, w: 5, y: 0, h: 4.6 },
        { axis: 'x', c: hz, at: 4, w: 5, y: 0, h: 4.6 },
        // the loft door off the checkers' platform out in the yard (port-storage-yard.mjs): a
        // drop into the hall, a player's way in
        { axis: 'x', c: hz, at: -5, w: 2, y: MZ, h: 2.2 },
        { axis: 'x', c: -hz, at: -4, w: 5, y: 0, h: 4.6 },
        { axis: 'z', c: -hx, at: 6, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed hall west') },
        { axis: 'z', c: hx, at: 11, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed hall east') },
        // the tally office: its door onto the gallery, glass over the floor
        { axis: 'z', c: OF[2], at: -13.6, w: 1, y: MZ, h: 2.1, door: doorOf(C, 'Tally office') },
        { axis: 'x', c: OF[3], at: -24.3, w: 2.8, y: MZ + 0.9, h: 1.3, glass },
        { axis: 'x', c: OF[3], at: -20.4, w: 2.6, y: MZ + 0.9, h: 1.3, glass },
      ],
      inside: C['ship-inside'],
      outside: C['shed-dark'],
      floor: FLOOR,
    }),
  );
  n.push(
    ided(
      's2-office-ceiling',
      box(
        OF[0] + 0.1,
        OF[1] + 0.1,
        OF[2] - 0.1,
        OF[3] - 0.1,
        MZ + 2.9,
        MZ + 3.05,
        C['ship-inside'],
      ),
    ),
  );
  n.push(
    ided('s2-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );

  // ---------------------------------------------------------------- the tally gallery
  const GX = -8.5; // its east edge
  n.push(ided('s2-gallery', box(-hx + 0.1, -hz + 0.1, GX, OF[3], MZ - 0.2, MZ, STEEL)));
  for (const x of [-22, -14.6, GX + 0.25])
    n.push(
      ided(
        `s2-gallery-col-${Math.round(-x)}`,
        box(x - 0.125, OF[3] + 0.05, x + 0.125, OF[3] + 0.3, 0, MZ - 0.2, RAIL),
      ),
    );
  // railed but for the stair's top and a drop gap over the benches
  const STX = [-12.9, -11.5]; // the stair's width
  for (const [k, [x0, x1]] of [
    [OF[2] + 0.1, STX[0]],
    [STX[1], -10.7],
    [-9.4, GX],
  ].entries())
    n.push(
      ided(
        `s2-gallery-rail-s${k + 1}`,
        box(x0, OF[3] - 0.05, x1, OF[3] + 0.05, MZ, MZ + 1.05, RAIL),
      ),
    );
  n.push(
    ided('s2-gallery-rail-e', box(GX - 0.1, -hz + 0.1, GX, OF[3] - 0.05, MZ, MZ + 1.05, RAIL)),
  );
  // the open steel stair down into the hall (open under: no solid wedge)
  n.push({
    type: 'stairs',
    id: 's2-gallery-stairs',
    color: STEEL,
    pos: [(STX[0] + STX[1]) / 2, 0, OF[3] + 2.6],
    yaw: 180,
    size: [1.4, MZ, 5.2],
    thickness: 0.22,
  });
  for (const [k, x] of [STX[0] - 0.1, STX[1] + 0.1].entries())
    n.push(stairRail(`s2-gallery-stairs-rail-${k + 1}`, [x, OF[3] + 5.2], [x, OF[3] + 0.06], MZ));

  const put = (name, x, z, id, yaw = 0, y = 0) => n.push(prefab(name, x, z, { id, yaw }, y));
  // the tally office
  put('metal-desk', -24.3, -11.65, 's2-office-desk-1', 180, MZ);
  put('metal-desk', -20.4, -11.65, 's2-office-desk-2', 180, MZ);
  put('filing-cabinet', -26.5, -15.6, 's2-office-files-1', 90, MZ);
  put('office-safe', -19, -16.05, 's2-office-safe', 0, MZ);
  // under the gallery: the examination benches and the scale, by the road door
  put('fab-table', -24, -13.6, 's2-bench-1', 0);
  put('fab-table', -19.8, -14.2, 's2-bench-2', 8);
  put('platform-scale', -15.6, -13.8, 's2-scale', 0);
  put('stock-crate', -23.2, -15.7, 's2-opened-1', 12);
  put('cardboard-bale', -18.3, -16.0, 's2-opened-2', -6);

  // ---------------------------------------------------------------- the bonded cage
  // bars on its two open sides (steel-bar-fence, 3.1 m a panel), the gate in the south side
  const CG = [14.9, -hz, hx, -7.5];
  for (const [k, x] of [16.45, 21.15, 24.25].entries())
    put('steel-bar-fence', x, CG[3], `s2-cage-s${k + 1}`);
  for (const [k, z] of [-14.95, -11.85, -9.05].entries())
    put('steel-bar-fence', CG[0], z, `s2-cage-w${k + 1}`, 90);
  // the gate between the first two panels, and a short run of bars by the east wall
  n.push({
    type: 'door',
    id: 's2-cage-gate',
    pos: [18.8, 0, CG[3]],
    yaw: 0,
    size: [1.4, 2.2],
    thickness: 0.06,
    color: C.fence,
    name: 'Bonded cage',
  });
  for (let x = 25.95; x < hx - 0.15; x += 0.16)
    n.push(
      ided(
        `s2-cage-bar-${Math.round(x * 10)}`,
        box(x - 0.015, CG[3] - 0.015, x + 0.015, CG[3] + 0.015, 0, 2.46, '#6f777b'),
      ),
    );
  n.push(
    ided('s2-cage-rail', box(25.85, CG[3] - 0.04, hx - 0.1, CG[3] + 0.04, 2.3, 2.4, '#4e5558')),
  );
  // on its shelves and floor, the goods held in bond
  for (const [k, z] of [-14.9, -11.9].entries())
    put('store-shelf', hx - 0.5, z, `s2-cage-shelf-e${k + 1}`, -90);
  for (const [k, x] of [17.4, 20.5, 23.6].entries())
    put('store-shelf', x, -hz + 0.5, `s2-cage-shelf-n${k + 1}`, 180);
  put('stock-cartons', 19.8, -11.4, 's2-cage-cartons-1', 5);
  put('stock-cartons', 21.3, -11.6, 's2-cage-cartons-2', -4);
  put('carton-display', 23.6, -10.2, 's2-cage-display', 0);

  // ---------------------------------------------------------------- the cargo floor
  // bays in staggered rows; the doors' lanes kept clear (north door x −6.5..−1.5, south doors
  // x −16.5..−11.5 and 1.5..6.5, west door z 5.3..6.7, east door z 10.3..11.7)
  const bays = [
    ['a1', [-25.6, -9.2, -21.9, -5.1], 'high'],
    ['a2', [-18.6, -8.6, -14.1, -3.0], 'bales'],
    ['a3', [-0.6, -10.6, 4.2, -6.7], 'low'],
    ['a4', [7.0, -12.6, 11.0, -8.6], 'drums'],
    ['a5', [9.2, -6.4, 12.9, -3.8], 'high'],
    ['b1', [-24.0, -1.2, -19.2, 2.9], 'sacks'],
    ['b2', [-9.6, -2.6, -5.94, 1.5], 'high'],
    ['b3', [4.4, -1.4, 7.0, 2.6], 'low'],
    ['b4', [15.6, -4.6, 21.2, -1.4], 'bales'],
    ['c1', [-25.5, 8.4, -21.8, 12.5], 'high'],
    ['c2', [-9.0, 6.8, -5.0, 10.8], 'drums'],
    ['c3', [9.0, 7.4, 13.8, 11.4], 'sacks2'],
    ['c4', [17.4, 3.4, 21.0, 7.4], 'high'],
    ['c5', [-19.4, 4.2, -17.0, 6.2], 'low'],
    ['c6', [-6.8, 3.9, -4.3, 5.95], 'sacks2'],
    // against the south wall, between the doors' lanes: the back aisle breaks up
    ['d1', [-25.4, 13.4, -22.9, 15.9], 'low'],
    ['d2', [-9.6, 13.0, -6.0, 15.9], 'high'],
    ['d3', [9.2, 13.8, 12.9, 15.9], 'sacks'],
    ['d4', [16.2, 12.8, 18.7, 15.9], 'high'],
    ['d5', [23.2, 13.6, 26.4, 15.9], 'drums'],
  ];
  for (const [id, r, kind] of bays) n.push(...stack(`s2-bay-${id}`, r, kind));
  // the stepped stack: a crate at the two-high block's side, a way onto its top (players only)
  put('stock-crate', -5.31, -1.07, 's2-bay-b2-step', 0);
  // an import held in bond, under its tarp, in a bay of its own
  n.push(...bayLines('s2-bay-car-line', [-3.4, -0.6, -0.6, 4.6]));
  put('covered-car', -2.0, 2.0, 's2-bay-car', 3);
  put('forklift', 14.6, 1.6, 's2-forklift', -70);
  return n;
}
