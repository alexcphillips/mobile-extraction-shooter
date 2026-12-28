// The container depot's grounds (HB-2; docs/exteriors.md → Grounds): the container yard across the
// shelf road, the docks' aprons and the lorry park. Map coordinates, y 0 the ground. Used by
// gen-blackwater.mjs. Where things stand comes from the plan (blackwater-depot-plan.mjs: STACKS, YARD,
// GANTRY, FENCE) or a line shared with it; nothing is placed one by one (level-design.md → Laid
// out as the real place works).
//
// - The container yard: five lettered double rows, a color each, open to the road at the lanes'
//   mouths and fenced on its other three sides. The fence's ways in never line up with a lane.
// - The gantry over the middle row, its next truck in the lane.
// - The aprons: guide lines out from every dock, staff cars in a row, empty pallets along the wall.
import { DOCKS, FENCE, GANTRY, HALL, laneZ, QUEUE, ROW_Z, STACKS, YARD } from './blackwater-depot-plan.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';

const PAVE = 0.12;
const TIER = 2.8;
const C = { line: '#c9b26a', post: '#4b5553', board: '#3e5a50', letter: '#e6e1d2' };
/** Each row's paint and its shade: one shipping line a row. */
const LINES = [['#7a4034', '#5c3027'], ['#40596b', '#304350'], ['#7d6a43', '#5e5032'], ['#4f6353', '#3b4a3e'], ['#6f7275', '#535658']];

function stacks() {
  return STACKS.flatMap(({ rect: [x0, z0, x1, z1], row, high, open }, k) => {
    const [x, z] = [r2((x0 + x1) / 2), r2((z0 + z1) / 2)];
    const [main, shade] = LINES[row];
    const id = `depot-stack-${k + 1}`;
    if (open) return [prefab('shipping-container-open-no-doors', x, z, { id, yaw: 90, colors: { 'shipping-container-red-dark': main, 'shipping-container-red-shade': shade } }, PAVE)];
    const yaw = k % 2 ? 90 : -90;
    // sealed, not -closed-doors, whose doors open onto a find of its own: only the plan's open ones are searched
    return [
      prefab('shipping-container-sealed', x, z, { id, yaw, colors: { 'shipping-container-red-dark': main, 'shipping-container-red-shade': shade } }, PAVE),
      ...(high > 1 ? [prefab('shipping-container-stacked', x, z, { id: `${id}-up`, yaw, colors: { paint: main, 'paint-dark': shade } }, r2(PAVE + TIER))] : []),
    ];
  });
}

/** What the plan parks in the yard: [prefab, yaw, how far its origin sits off its middle along x] by its name. */
const PARKED = { 'loaded trailer': ['timber-trailer', 90], 'container truck': ['container-truck', 90, -2.04], 'container truck, next': ['container-truck', -90, 2.04], 'container truck, waiting': ['container-truck', 90, -2.04], 'parked trailer': ['box-trailer', -90], generator: ['container-genset', 90] };
const parked = () => YARD.filter((t) => PARKED[t.name]).map(({ name, rect: [x0, z0, x1, z1] }, k) => {
  const [id, yaw, off = 0] = PARKED[name];
  return prefab(id, r2((x0 + x1) / 2 + off), r2((z0 + z1) / 2), { id: `depot-yard-${k + 1}-${id}`, yaw }, PAVE);
});

/** The queue for the gate office, on the road: they also close the view from the yard's lanes along the docks. */
const queued = () => QUEUE.flatMap(([x, z, yaw], k) => {
  const a = (yaw * Math.PI) / 180, at = [r2(x - 2.04 * Math.sin(a)), r2(z - 2.04 * Math.cos(a))], [main, shade] = LINES[k ? 0 : 3];
  // each brings a container in, on its deck
  return [prefab('container-truck', ...at, { id: `depot-queue-${k + 1}`, yaw }), prefab('shipping-container-sealed', ...at, { id: `depot-queue-${k + 1}-load`, yaw, colors: { 'shipping-container-red-dark': main, 'shipping-container-red-shade': shade } }, 1.3)];
});

/** The fence: 3 m concrete panels, a way in on each side. */
function fence() {
  const [x0, z0, x1, z1] = FENCE;
  const n = [];
  const side = (name, count, at, yaw, gap, fallen) => {
    for (let i = 0; i < count; i++) {
      if (i === gap) {
        if (fallen) n.push(prefab('concrete-panel-fence-down', ...at(i), { id: `depot-fence-${name}-down`, yaw }, PAVE));
        continue;
      }
      n.push(prefab('concrete-panel-fence', ...at(i), { id: `depot-fence-${name}-${i + 1}`, ...(yaw && { yaw }) }, PAVE));
    }
  };
  side('n', 12, (i) => [r2(x0 + 1.5 + i * 3), z0], 0, 7);
  side('s', 12, (i) => [r2(x0 + 1.5 + i * 3), z1], 0, 3);
  side('e', 22, (i) => [r2(x1 + 0.1), r2(z0 + 1.5 + i * 3)], 90, 14, true);
  return n;
}

/** A lettered board at the road end of each row, a flood light at the far end of each lane. */
function rowEnds() {
  const x = 217.7;
  return [
    ...ROW_Z.flatMap((z, r) => [
      { id: `depot-row-${r + 1}-post`, ...box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 3.2, C.post) },
      { id: `depot-row-${r + 1}-board`, ...drawn(x - 0.1, z - 0.5, x - 0.06, z + 0.5, 2.1, 3.2, C.board) },
      ...paint('ABCDE'[r], { at: [x - 0.1, 2.25, z], out: [-1, 0], cell: 0.16, color: C.letter }).map((b, i) => ({ id: `depot-row-${r + 1}-letter-${i + 1}`, ...b })),
    ]),
    ...[0, 1, 2, 3].map((r) => prefab('flood-light', 253.6, laneZ(r), { id: `depot-yard-light-${r + 1}`, yaw: 90 }, PAVE)),
  ];
}

/** Yellow guide lines a trailer backs in along, either side of every dock. */
const guides = () => DOCKS.flatMap(([x, z], k) => [-1, 1].map((s) => {
  const out = x === HALL[0] ? -1 : 1;
  const [a, b] = [x + out * 0.3, x + out * 14.2].sort((p, q) => p - q);
  const m = z + s * 1.95;
  return { id: `depot-guide-${k + 1}-${s < 0 ? 'a' : 'b'}`, ...drawn(a, m - 0.06, b, m + 0.06, PAVE + 0.012, PAVE + 0.02, C.line) };
}));

/** [prefab, x, z, yaw]: rows along the building's own lines. */
const PLACED = [
  // staff cars in a row by the staff door
  ['car', 139.8, 209, 0], ['car-hatchback', 142.6, 209, 0], ['car-wagon', 145.4, 209, 0],
  // empty pallets back against the wall between the west docks, the baler's skip past the returns door
  ...[235, 236.3, 237.6, 238.9].map((z) => ['pallet-stack-empty', 149, z, 90]),
  ['skip-bin', 148.7, 265.4, 90],
  // the gate's arm across the shelf road, beside its office
  ['barrier-arm', 207.6, 219.4, 90],
];

export function depotGrounds() {
  return [
    ...stacks(), ...parked(), ...queued(), prefab('yard-gantry', ...GANTRY, { id: 'depot-gantry' }, PAVE), ...fence(), ...rowEnds(), ...guides(),
    ...PLACED.map(([name, x, z, yaw], k) => prefab(name, x, z, { id: `depot-grounds-${k + 1}-${name}`, ...(yaw && { yaw }) }, PAVE)),
  ];
}
