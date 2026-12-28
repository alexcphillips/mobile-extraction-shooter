// The rail depot's yard (HB-2; docs/exteriors.md → Grounds), from its plan (blackwater-rail-plan.mjs):
// nothing is placed here that the plan doesn't draw. Map coordinates, y 0 the ground. Used by
// gen-blackwater.mjs, which lays the line as far as the switches.
//
// - The switches: one bed of ballast that widens as the line splits in three, long ties under all
//   the rails, then a track each; the road crosses them on a concrete crossing under the tower.
// - The coaling tower astride them (the landmark), its coal in walled bays by the road.
// - The siding: three wagons, the middle one open, a buffer stop, ballast bins it unloads into.
// - The track yard: old wagon bodies along the bank, sleepers in rows under a timber roof, track
//   panels in a row by the lane.
import { APRON } from './blackwater-rail.mjs';
import { BAYS, branch, COAL, FORK, LANE, LINE, ROADS, SIDING, STOCK, TIMBER, TOWER, WAGONS, YARD } from './blackwater-rail-plan.mjs';
import { along, box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';

const C = { ballast: '#6a6560', tie: '#4f4033', rail: '#5a5552', concrete: '#94918a', wall: '#a09b8f', coal: '#2b2b2c', stone: '#807a70', timber: '#6d5a43', tin: '#77706a' };
const START = 482; // where the generator's track ends
const BED = 0.25;
const CROSS = [498.1, 501.9]; // the road's crossing
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const mid = ([a, b, c, d]) => [r2((a + c) / 2), r2((b + d) / 2)];

/** A branch's center line, cut where the shed's apron takes over. */
function center(z) {
  const pts = branch(z).pts;
  const k = pts.findIndex(([x]) => x >= APRON);
  if (z === SIDING || k < 0) return pts;
  const [[x0, z0], [x1, z1]] = [pts[k - 1], pts[k]];
  return [...pts.slice(0, k), [APRON, z0 + ((z1 - z0) * (APRON - x0)) / (x1 - x0)]];
}
const at = (pts, x) => {
  const k = Math.max(1, pts.findIndex(([q]) => q >= x));
  const [[x0, z0], [x1, z1]] = [pts[k - 1], pts[k]];
  return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0);
};

function switches() {
  const lines = [[[START, LINE], [APRON, LINE]], [[START, LINE], ...center(ROADS[0])], [[START, LINE], ...center(SIDING)]];
  const n = [];
  // the bed, its edges a track's half width outside the outer rails
  const outline = [[START, 148.4], [FORK, 148.4], [510.5, 142.3], [APRON, 141.4], [APRON, 159], [512, 158], [FORK, 151.6], [START, 151.6]];
  const [cx, cz] = [(START + APRON) / 2, LINE];
  n.push({ type: 'hull', id: 'rail-yard-bed', pos: [cx, -0.2, cz], points: outline.flatMap(([x, z]) => [[r3(x - cx), 0, r3(z - cz)], [r3(x - cx), BED + 0.2, r3(z - cz)]]), color: C.ballast });
  const end = branch(SIDING).end;
  n.push({ id: 'rail-yard-bed-siding', ...box(APRON, SIDING - 1.6, r2(end), SIDING + 1.6, -0.2, BED, C.ballast) });
  // ties: one long one under every track while they run close, then one each
  for (let x = START + 0.375, k = 0; x < end; x += 0.75, k++) {
    if (x > CROSS[0] - 0.3 && x < CROSS[1] + 0.3) continue;
    const spans = lines.filter((l) => x < l.at(-1)[0]).map((l) => at(l, x)).sort((a, b) => a - b).map((z) => [z - 1.25, z + 1.25]);
    const merged = [];
    for (const s of spans) if (merged.length && s[0] < merged.at(-1)[1] + 0.3) merged.at(-1)[1] = s[1]; else merged.push([...s]);
    merged.forEach(([a, b], i) => n.push({ id: `rail-yard-tie-${k + 1}-${i + 1}`, ...drawn(r3(x - 0.11), a, r3(x + 0.11), b, 0.2, 0.32, C.tie) }));
  }
  // rails, each track's a hair higher than the last so none lie level where they cross
  lines.forEach((l, t) => {
    const pts = t ? l.slice(1) : l;
    for (const o of [-0.72, 0.72]) {
      const side = pts.map(([x, z], k) => {
        const [p, q] = [pts[Math.max(0, k - 1)], pts[Math.min(pts.length - 1, k + 1)]];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return [x - ((q[1] - p[1]) / len) * o, z + ((q[0] - p[0]) / len) * o];
      });
      side.slice(1).forEach((b, k) => {
        const a = side[k], h = 0.4 + t * 0.008 + (k % 2) * 0.004;
        n.push({ id: `rail-yard-rail-${t + 1}-${o < 0 ? 'n' : 's'}-${k + 1}`, ...along([a[0], h, a[1]], [b[0], h, b[1]], 0.08, 0.1, C.rail) });
      });
    }
  });
  // the crossing: a slab with the rails let in, a ramp each side
  const [a, b] = CROSS, z = [144.2, 155.8], top = 0.35;
  n.push({ id: 'rail-yard-crossing', ...box(a, z[0], b, z[1], BED, top, C.concrete) });
  for (const [k, [m, yaw]] of [[z[0] - 0.8, 0], [z[1] + 0.8, 180]].entries()) n.push({ type: 'ramp', id: `rail-yard-crossing-ramp-${k + 1}`, color: C.concrete, pos: [500, 0, m], yaw, size: [r2(b - a), top, 1.6] });
  return n;
}

function siding() {
  const from = r2(branch(SIDING).end), n = 7;
  return [
    ...Array.from({ length: n }, (_, i) => prefab('track', from + 3 + i * 6, SIDING, { id: `rail-siding-track-${i + 1}` })),
    prefab('buffer-stop', from + n * 6 + 0.55, SIDING, { id: 'rail-siding-buffer' }),
    ...WAGONS.map((w, k) => prefab(w.open ? 'boxcar-open' : 'boxcar', ...mid(w.rect), { id: `rail-siding-wagon-${k + 1}` })),
    prefab('coal-wagon', r2(COAL.x), r2(COAL.z), { id: 'rail-siding-coal-wagon', yaw: r2(COAL.yaw) }),
    // timber steps up into the open one
    ...WAGONS.filter((w) => w.open).map((w) => ({ type: 'stairs', id: 'rail-siding-steps', color: C.timber, pos: [mid(w.rect)[0], 0, r2(w.rect[3] + 1.05)], yaw: 180, size: [1.8, 1.3, 2] })),
  ];
}

/** Walled bays of loose material, open on one side: a back wall, a divider each side of every bay, a heap against the back. */
function bays([name, [x0, z0, x1, z1], count, open]) {
  const id = `rail-${name.replace(/ /g, '-')}`, H = 2.6, t = 0.3;
  const color = name.startsWith('coal') ? C.coal : C.stone;
  const heap = (a, b, c, d) => {
    const [cx, cz] = [(a + c) / 2, (b + d) / 2];
    // low at the open side, high at the back
    const crest = open === 'w' ? [[c, b + 0.5], [c, d - 0.5], [cx + 0.3, cz]] : [[a + 0.5, d], [c - 0.5, d], [cx, cz + 0.3]];
    const pts = [[a, b, 0], [c, b, 0], [a, d, 0], [c, d, 0], ...crest.map(([x, z], k) => [x, z, k === 2 ? 1.5 : 1.7])];
    return { type: 'hull', pos: [r3(cx), 0, r3(cz)], points: pts.map(([x, z, y]) => [r3(x - cx), y, r3(z - cz)]), color };
  };
  // a heap is a hull, drawn only: solid from a third of the way up it, so nobody lies down inside (a shot stops in its thick)
  const solid = (a, b, c, d) => (open === 'w' ? [[a + 0.8, b, c, d, 1.75, 0], [a + 1.3, b, c, d, 1.2, 1]] : [[a, b + 0.8, c, d, 1.75, 0], [a, b + 1.3, c, d, 1.2, 1]]).flatMap(([p, q, r, s, y, shots]) => (shots ? around(q, s) : [[q, s]]).map(([z0, z1]) => box(p, z0, r, z1, 0, y, color, { invisible: true, ...(shots && { stopsShots: true }) })));
  // what stands in the coal: the conveyor's foot and its trestle
  const around = (q, s) => (open === 'w' ? [[135.05, 135.85], [140.35, 140.65]] : []).reduce((left, [u, v]) => left.flatMap(([a, b]) => (v <= a || u >= b ? [[a, b]] : [[a, u], [v, b]].filter(([m, k]) => k - m > 0.05))), [[q, s]]);
  const n = [];
  if (open === 'w') {
    n.push(box(x1 - t, z0, x1, z1, 0, H, C.wall));
    const p = (z1 - z0 - t) / count;
    for (let i = 0; i <= count; i++) n.push(box(x0, z0 + i * p, x1 - t, z0 + i * p + t, 0, H, C.wall));
    for (let i = 0; i < count; i++) n.push(...[heap, solid].flatMap((f) => f(x0 + 0.9, z0 + i * p + t, x1 - t, z0 + (i + 1) * p)));
    n.push(box(x0, z1, x0 + 0.8, z1 + 0.5, 0, H, C.wall)); // on to the tower's leg: no slit to watch the crossing through
  } else {
    n.push(box(x0, z1 - t, x1, z1, 0, H, C.wall));
    const p = (x1 - x0 - t) / count;
    for (let i = 0; i <= count; i++) n.push(box(x0 + i * p, i ? z0 : 159.3, x0 + i * p + t, z1 - t, 0, H, C.wall)); // the first runs on to the wagons
    for (let i = 0; i < count; i++) n.push(...[heap, solid].flatMap((f) => f(x0 + i * p + t, z0 + 0.9, x0 + (i + 1) * p, z1 - t)));
  }
  return ided(id, n);
}

/** The timber shed: posts in the gaps between stacks, a tin roof sloping to the bank. */
function timberShed() {
  const { rect: [x0, z0, x1, z1], low, high } = TIMBER;
  const posts = Array.from({ length: 9 }, (_, i) => 505.6 + i * 5.2).concat(552.8).filter((x, i, l) => !i || x - l[i - 1] > 1);
  const cx = (x0 + x1) / 2;
  const sheet = (y) => [[z0, low + y], [z1, high + y]];
  const y = (z) => low + ((high - low) * (z - z0)) / (z1 - z0);
  return ided('rail-timber-shed', [
    { type: 'hull', pos: [r3(cx), 0, r3(z0)], points: [x0, x1].flatMap((x) => [...sheet(0), ...sheet(0.12)].map(([z, h]) => [r3(x - cx), r3(h), r3(z - z0)])), color: C.tin },
    ...posts.flatMap((x) => [111, 116].map((z) => box(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0, r2(y(z) - 0.2), C.timber))),
    ...[111, 116].map((z) => box(x0 + 0.2, z - 0.09, x1 - 0.2, z + 0.09, r2(y(z) - 0.2), r2(y(z) - 0.03), C.timber)),
  ]);
}

const STACKED = { 'wagon body': (r) => (r.open ? 'wagon-body-open' : 'wagon-body'), sleepers: () => 'sleeper-stack', 'track panels': () => 'track-panel-stack' };
const stock = () => STOCK.map((r, k) => prefab(STACKED[r.name](r), ...mid(r.rect), { id: `rail-stock-${k + 1}-${STACKED[r.name](r)}` }));

/** Plan names to prefabs; each lies the long way of its rectangle unless its own way is given. */
const PARKED = { 'fuel tank': ['oil-tank-horizontal'], 'sleeper trailer': ['timber-trailer', 90], 'engine hood': ['loco-hood'], 'engine hood, blue': ['loco-hood', undefined, { body: '#3f5870', dark: '#2f4256' }], boiler: ['loco-boiler'], bogies: ['bogie-stack'] };
const parked = () => YARD.filter((t) => PARKED[t.name]).map(({ name, rect, on = 0 }, k) => {
  const [id, own, colors] = PARKED[name], yaw = own ?? (rect[2] - rect[0] > rect[3] - rect[1] ? 0 : 90);
  return prefab(id, ...mid(rect), { id: `rail-yard-${k + 1}-${id}`, ...(yaw && { yaw }), ...(colors && { colors }) }, on);
});

export function railGrounds() {
  return [
    ...switches(), prefab('coaling-tower', ...mid(TOWER), { id: 'rail-coaling-tower' }), ...siding(), ...BAYS.flatMap(bays), ...stock(), ...timberShed(), ...parked(),
    // the lane along the workshops, clear of the road's shoulder
    { id: 'rail-yard-lane', ...box(...LANE.rect, -0.2, LANE.top, C.concrete) },
    // the line's signal where it comes into the yard, lights down the track yard and along the siding
    prefab('rail-signal', 494, 146.9, { id: 'rail-yard-signal', yaw: -90 }),
    ...[513, 534, 552.6].map((x, k) => prefab('flood-light', x, 117.9, { id: `rail-yard-light-${k + 1}` })),
  ];
}
