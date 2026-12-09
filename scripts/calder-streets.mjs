// Calder's streets and the court beside the offices (CA-7), used by gen-calder.mjs: what keeps
// the open ground from being a run with nothing in it (docs/features/maps/calder.md → Streets).
//
// - The evacuation's traffic, stalled where it stopped: on the wide roads (avenues, the band)
//   a queue standing in the lanes, changing lane as it goes, with the middle left walkable.
// - Cars parked at the curbs, in rows with gaps, the sides taking turns.
// - The army's motor pool in the paved court between the offices and the Service Alley.
// Everything keeps clear of junctions, spawns, gates, extracts and the line breakers.
// A few cars near each spawn have a glove box to search.
import { drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { W, D, ROADS, BREAKERS, EXTRACTS, GATES } from './calder-plan.mjs';

/** Muted paints, in turn. */
const PAINTS = [
  '#7f8c8d',
  '#4f5b66',
  '#8b3f3a',
  '#b9b2a2',
  '#3f5a4a',
  '#5a4b3c',
  '#2f3c50',
  '#c0a15a',
];
/** What stands in the queue, in turn: mostly cars, a van now and then. Lengths in KINDS. */
const QUEUE = [
  'car',
  'car',
  'box-van',
  'car',
  'car',
  'car',
  'armored-van',
  'car',
  'car',
  'box-van',
  'car',
];
const PARKED = ['car', 'car', 'covered-car', 'car', 'car', 'box-van', 'car'];
/** [length, half width] of each kind. */
const KINDS = {
  car: [4.2, 1],
  'covered-car': [4.3, 1],
  'box-van': [7.3, 1.1],
  'armored-van': [6, 1.2],
};

const vertical = ({ r }) => r[3] - r[1] > r[2] - r[0];
const inside = ([x, z], [x0, z0, x1, z1], m) =>
  x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
const near = ([x, z], [a, b], d) => Math.hypot(x - a, z - b) < d;

/** Whether a vehicle of `len` on `road` at (x, z) stands clear of what must stay open. */
function clear(road, x, z, len) {
  const half = len / 2;
  const ends = vertical(road)
    ? [
        [x, z - half],
        [x, z],
        [x, z + half],
      ]
    : [
        [x - half, z],
        [x, z],
        [x + half, z],
      ];
  return ends.every(
    (p) =>
      p[0] > 4 &&
      p[0] < W - 4 &&
      p[1] > 4 &&
      p[1] < D - 4 &&
      // junctions: crosswalks and corners
      ROADS.every((o) => o === road || !inside(p, o.r, 5)) &&
      BREAKERS.every(([bx, bz]) => !near(p, [bx, bz], 9)) &&
      EXTRACTS.every((e) => e.under || !inside(p, e.r, 3)) &&
      GATES.every((g) => !near(p, g.spawn, 23) && !near(p, g.at, 15)),
  );
}

/** The streets' stalled and parked vehicles. */
export function streetTraffic() {
  const nodes = [];
  const rnd = (k, n) => (k * 7 + ((k * k) % 5)) % n;
  let paintN = 0;
  const put = (road, kind, off, t, tag, yawExtra = 0) => {
    const v = vertical(road);
    const [x0, z0, x1, z1] = road.r;
    const mid = v ? (x0 + x1) / 2 : (z0 + z1) / 2;
    const [x, z] = v ? [mid + off, t] : [t, mid + off];
    const [len, half] = KINDS[kind];
    if (!clear(road, x, z, len)) return;
    // the other vehicles already down this road
    if (
      nodes.some(
        (n) =>
          near([x, z], [n.pos[0], n.pos[2]], (len + n.len) / 2 + 0.8) &&
          Math.abs(v ? n.pos[0] - x : n.pos[2] - z) < half + n.half + 0.4,
      )
    )
      return;
    const base = v ? (off < 0 ? 0 : 180) : off < 0 ? 90 : -90;
    const n = prefab(kind, r2(x), r2(z), {
      id: `street-${tag}-${road.id}-${Math.round(t)}`,
      yaw: base + yawExtra,
      ...(kind === 'car' ? { colors: { paint: PAINTS[paintN++ % PAINTS.length] } } : {}),
    });
    nodes.push(Object.assign(n, { len, half }));
  };
  ROADS.filter((r) => r.kind !== 'alley').forEach((road, ri) => {
    const v = vertical(road);
    const [x0, z0, x1, z1] = road.r;
    const width = v ? x1 - x0 : z1 - z0;
    const [lo, hi] = v ? [z0, z1] : [x0, x1];
    // the lanes' queue, on the wide roads
    if (width >= 14)
      for (let t = lo + 9 + ri, k = ri; t < hi; t += 10 + rnd(k, 4), k++)
        put(
          road,
          QUEUE[k % QUEUE.length],
          (k % 2 ? 1 : -1) * (3.1 + (k % 3) * 0.3),
          t,
          'queue',
          rnd(k, 7) - 3,
        );
    // rows at the curbs, the sides in turn; the band's inner curb only
    const curb = width / 2 - 1.1;
    const inner = { 'band-n': 1, 'band-s': -1, 'band-w': 1, 'band-e': -1 }[road.id];
    for (let t = lo + 7, row = ri; t < hi; row++) {
      const side = inner ?? (row % 2 ? 1 : -1);
      const count = 2 + (rnd(row, 3) % 2);
      for (let i = 0; i < count; i++) {
        const kind = PARKED[(row * 3 + i) % PARKED.length];
        put(road, kind, side * curb, t + KINDS[kind][0] / 2, 'parked');
        t += KINDS[kind][0] + 1.3;
      }
      t += inner ? 10 : 2;
    }
  });
  // a few near each spawn have a glove box to search
  for (const g of GATES)
    nodes
      .filter((n) => n.prefab === 'car')
      .map((n) => ({ n, d: Math.hypot(n.pos[0] - g.spawn[0], n.pos[2] - g.spawn[1]) }))
      .filter(({ d }) => d > 24)
      .sort((a, b) => a.d - b.d)
      .filter((_, k) => k % 2 === 0)
      .slice(0, 3)
      .forEach(({ n }) => {
        n.loot = { container: 'glove-box' };
      });
  return nodes.map(({ len: _l, half: _h, ...n }) => n);
}

/** The army's paint on the motor pool's trucks. */
const OLIVE = { cab: '#59634a', trailer: '#4d5640', 'trailer-dark': '#3d4533' };
const OLIVE_VAN = { paint: '#59634a', box: '#656e54', stripe: '#3d4533' };
/** The motor pool: trucks in bays, the generator, drums and pallets between them. */
export function motorPool(street) {
  const pieces = [
    ['container-truck', 189, 207, 4, OLIVE],
    ['container-truck', 196, 218, 176, OLIVE],
    ['armored-van', 206.5, 203.5, 80],
    ['container-genset', 208.4, 214.5, 90],
    ['spill-pallet-drums', 204.4, 221.5, 12],
    ['spill-pallet-drums', 202.6, 224, 95],
    ['box-van', 188.4, 225.5, 88, OLIVE_VAN],
    ['box-van', 210.4, 228, 2, OLIVE_VAN],
    ['crate-pallet', 198.4, 200.4],
    ['crate-pallet', 200.2, 200.6, 8],
    ['crate-pallet', 197.6, 231.4, 90],
    ['crate-pallet', 199.4, 231.2, 4],
    ['tire-stack', 193.4, 211.4],
    ['tire-stack', 194.3, 211.7],
    ['army-tent', 203, 210],
    ['jersey-barrier', 186, 197.4, 90],
    ['jersey-barrier', 192, 197.6],
    ['jersey-barrier', 208, 197.4],
    ['flood-light', 186, 202.5],
    ['sandbag-wall', 190, 232, 0],
  ];
  return [
    drawn(182, 197, 214, 235, street, street + 0.01, '#4a4c4e', { id: 'motorpool-surface' }),
    ...pieces.map(([name, x, z, yaw, colors], k) =>
      prefab(
        name,
        x,
        z,
        { id: `motorpool-${k + 1}-${name}`, ...(yaw ? { yaw } : {}), ...(colors && { colors }) },
        street + 0.01,
      ),
    ),
  ];
}

/**
 * The gaps round the blocks, each dressed as what it is: [name, x, z, yaw?]. Roadway pieces
 * stand at 0, the rest on the blocks.
 */
const GAPS = {
  // a truck jackknifed across West Avenue's junction with North Street
  junction: [['container-truck', 90, 75, 40]],
  // the pharmacy's delivery yard
  'pharmacy-yard': [
    ['box-van', 44, 89.5, 86],
    ['dumpster', 30, 92.5],
    ['crate-pallet', 56, 92.5, 90],
    ['skip-bin', 66, 87.5],
  ],
  // the pocket square in front of the bank's north side
  'pocket-square': [
    ['ad-shelter', 108, 88, 180],
    ['tree-planter', 112, 99],
    ['service-hutch', 104.5, 107, 90],
    ['picnic-bench', 113, 110],
    ['ad-column', 108, 118],
    ['tree-planter', 105, 98],
    ['tree-planter', 119, 92],
    ['mall-bench', 108.6, 99, 90],
    ['picnic-bench', 116, 104, 70],
    ['mailbox', 101.6, 112],
  ],
  // bus shelters and shut stalls on West Avenue's wide pavement
  'west-pavement': [
    ['ad-shelter', 75.4, 104, 90],
    ['service-hutch', 77, 126, 90],
    ['ad-shelter', 75.4, 150, 90],
    ['service-hutch', 77, 181, 90],
    ['ad-shelter', 75.4, 214, 90],
  ],
  // the lane between the garage and the annex
  'garage-lane': [
    ['dumpster', 141, 238, 90],
    ['crate-pallet', 147, 246],
    ['dumpster', 141.5, 255, 88],
  ],
  // the lane from the Service Alley to Delmar Street
  'alley-lane': [
    ['dumpster', 218.2, 206, 90],
    ['box-van', 221.6, 219, 3],
    ['skip-bin', 218, 237, 90],
    ['dumpster', 222.6, 252, 90],
  ],
  // the bus lot: the evacuees' queue on the street side, the lane's end, what got left
  'bus-queue': [
    ['army-tent', 158, 281.5],
    ['folding-table-set', 170, 281],
    ['jersey-barrier', 182, 281, 90],
    ['crate-pallet', 190, 281.6, 8],
    ['jersey-barrier', 203, 281, 90],
    ['luggage-cart', 169, 298, 30],
    ['crate-pallet', 183, 298.4],
    ['jersey-barrier', 160, 314, 90],
    ['box-van', 176, 313.6, 88],
    ['crate-pallet', 192, 313.4],
    ['jersey-barrier', 206, 313, 90],
    ['box-van', 224, 311, 92],
    ['car', 242, 310, 80],
  ],
  // the car park behind the phone repair shop
  'east-lot': [
    ['car', 318, 168, 3],
    ['car', 324, 168.4, -2],
    ['covered-car', 333, 170, 180],
    ['car', 318, 184, 90],
    ['box-van', 328, 181, -86],
    ['car', 322, 191.4, 178],
    ['car', 334, 189, 92],
    ['dumpster', 310.6, 176, 90],
  ],
  // barriers pulled across West Avenue either side of the garage ramp
  ramp: [
    ['jersey-barrier', 90, 229],
    ['jersey-barrier', 93.6, 229.4, 10],
    ['jersey-barrier', 90, 257],
    ['jersey-barrier', 93.6, 256.6, -8],
  ],
};

export function streetGaps(street) {
  return Object.entries(GAPS).flatMap(([place, list]) =>
    list.map(([name, x, z, yaw], k) => {
      const onRoad = ROADS.some((r) => inside([x, z], r.r, 0)) || place === 'alley-lane';
      const y = onRoad ? 0 : place === 'bus-queue' ? street + 0.01 : street;
      return prefab(name, x, z, { id: `gap-${place}-${k + 1}`, ...(yaw ? { yaw } : {}) }, y);
    }),
  );
}
