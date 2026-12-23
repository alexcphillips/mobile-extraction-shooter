// Calder's patrol boss route (CA-11), drawn as a sheet over the compiled map for review:
// the loop round the center, the major places' doors it passes and those it leaves free, the
// boss's start points, and the player spawns. Rules: docs/features/maps/calder.md → Enemies.
//
//   node scripts/calder-boss-plan.mjs [out.png]   (default node_modules/.cache/calder-boss-plan.png)
//
// Prints a table per option: loop length, a lap at the slow pace, each start's distance to
// the nearest player spawn, and each major place's doors as passed or free. Checks every leg
// for walls and cover in the way. No dev server.
import { resolve } from 'node:path';
import { heavySlot } from './heavy-slot.mjs';
import { PLACES } from './calder-plan.mjs';
import { loadLoot } from './mapkit/loot-math.mjs';
import { planOf, planPng, planScale } from './mapkit/plan-map.mjs';

/** The proposed slow pace, m/s (a normal walk is MOVEMENT.walkSpeed, 2.8). */
export const PACE = 1.4;
/** A door within this of the loop counts as passed. */
const PASSES = 12;

/** The plaza ring: the shared part of both options, clockwise from the plaza's northwest. */
const RING = [
  [146, 133],
  [162, 126],
  [168, 126], // hotel ballroom doors
  [186, 126], // hotel court
  [207, 131],
  [207, 160],
  [207, 189],
  [182, 192],
  [161, 192], // office lobby
  [144, 190],
  [134, 178],
  [136, 166], // bank staff door
  [137, 150],
];

/** The options, each a loop of points; B swings out to the supermarket's front and back. */
export const OPTIONS = [
  { id: 'A', name: 'Plaza ring', points: RING, color: '#b2182b' },
  {
    id: 'B',
    name: 'Plaza ring + supermarket front',
    color: '#e66101',
    // after the ring's northeast corner, out along the lane south of the supermarket, up
    // East Avenue past its front and side door, and back the same way
    points: [
      ...RING.slice(0, 5),
      [214, 134],
      [226, 132],
      [244, 132],
      [264, 132],
      [264, 98],
      [264, 132],
      [244, 132],
      [226, 132],
      [214, 134],
      ...RING.slice(4),
    ],
  },
];

/** Where he starts, one picked each raid (`oneOf`): on the ring, so in both options. */
export const STARTS = [
  [176, 126],
  [207, 175],
  [136, 172],
];

const MAJOR = PLACES.filter((p) => p.kind === 'major');

/** A place's ways in as points on its outline. */
function doors(p) {
  const [x0, z0, x1, z1] = p.r;
  return (p.ways ?? []).map(([side, at, name]) => {
    const pt =
      side === 'n' ? [x0 + at, z0] : side === 's' ? [x0 + at, z1] : side === 'w' ? [x0, z0 + at] : [x1, z0 + at];
    return { name, side, pt, upper: /deck 2/.test(name) };
  });
}

const segDist = ([px, pz], [ax, az], [bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
};
const legs = (pts) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
const toLoop = (pt, pts) => Math.min(...legs(pts).map(([a, b]) => segDist(pt, a, b)));
const length = (pts) => legs(pts).reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);

/**
 * Walls and tall shapes (from planOf) a leg runs into, keeping 0.6 m clear. Low cover is left
 * out: between points the AI paths round it, so points only need to keep off walls.
 */
function blocked(plan, a, b) {
  const hits = [];
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
  for (const [x, z, hx, hz, yaw, tall] of plan.boxes) {
    if (!tall) continue;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let i = 0; i <= n; i++) {
      const px = a[0] + ((b[0] - a[0]) * i) / n - x;
      const pz = a[1] + ((b[1] - a[1]) * i) / n - z;
      const lx = px * c - pz * s;
      const lz = px * s + pz * c;
      if (Math.abs(lx) < hx + 0.6 && Math.abs(lz) < hz + 0.6) {
        hits.push([+x.toFixed(1), +z.toFixed(1)]);
        break;
      }
    }
  }
  return hits;
}

const ROOT = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(ROOT, 'node_modules/.cache/calder-boss-plan.png'));

await heavySlot('calder-boss-plan');
const ctx = await loadLoot();
const plan = planOf(ctx.compile('calder'));
const spawns = plan.spawns;
const { px, pz, scale } = planScale(plan);

const marks = [];
for (const p of MAJOR) {
  const [x0, z0, x1, z1] = p.r;
  marks.push(
    `<rect x="${px(x0)}" y="${pz(z0)}" width="${((x1 - x0) * scale).toFixed(1)}" height="${((z1 - z0) * scale).toFixed(1)}" fill="none" stroke="#333" stroke-width="2" stroke-dasharray="6 3"/>`,
    `<text x="${(+px(x0) + 4).toFixed(1)}" y="${(+pz(z0) + 15).toFixed(1)}" font-size="14" font-weight="bold" fill="#222" stroke="#fff" stroke-width="3" paint-order="stroke">${p.id}</text>`,
  );
}
{
  const [a, b] = OPTIONS;
  const spur = b.points.slice(4, 10);
  marks.push(
    `<polyline points="${spur.map(([x, z]) => `${px(x)},${pz(z)}`).join(' ')}" fill="none" stroke="${b.color}" stroke-width="4" stroke-dasharray="9 5" stroke-linejoin="round"/>`,
    `<polygon points="${a.points.map(([x, z]) => `${px(x)},${pz(z)}`).join(' ')}" fill="none" stroke="${a.color}" stroke-width="5" stroke-linejoin="round" opacity="0.9"/>`,
  );
}
// doors: red where option A passes, orange where only B does, green where both leave free
for (const p of MAJOR)
  for (const d of doors(p)) {
    const a = !d.upper && toLoop(d.pt, OPTIONS[0].points) <= PASSES;
    const b = !d.upper && toLoop(d.pt, OPTIONS[1].points) <= PASSES;
    const fill = a ? '#b2182b' : b ? '#e66101' : '#1a9850';
    marks.push(
      `<rect x="${(+px(d.pt[0]) - 6).toFixed(1)}" y="${(+pz(d.pt[1]) - 6).toFixed(1)}" width="12" height="12" fill="${fill}" stroke="#fff" stroke-width="1.5"/>`,
    );
  }
STARTS.forEach(([x, z], i) =>
  marks.push(
    `<circle cx="${px(x)}" cy="${pz(z)}" r="11" fill="#fee08b" stroke="#222" stroke-width="2"/>`,
    `<text x="${px(x)}" y="${(+pz(z) + 5).toFixed(1)}" font-size="13" font-weight="bold" text-anchor="middle">${i + 1}</text>`,
  ),
);
// legend, in the edge band's top left
const L = [
  ['line', '#b2182b', 'A: plaza ring (solid)'],
  ['line', '#e66101', 'B: ring + supermarket front (dashed)'],
  ['box', '#b2182b', 'door the ring passes'],
  ['box', '#e66101', 'door only B passes'],
  ['box', '#1a9850', 'door left free'],
  ['dot', '#fee08b', 'boss start (one a raid)'],
  ['dot', '#2166ac', 'player spawn'],
];
marks.push(`<rect x="8" y="30" width="300" height="${L.length * 20 + 12}" fill="#fff" fill-opacity="0.9" stroke="#888"/>`);
L.forEach(([k, c, t], i) => {
  const y = 50 + i * 20;
  marks.push(
    k === 'line'
      ? `<line x1="16" y1="${y - 4}" x2="40" y2="${y - 4}" stroke="${c}" stroke-width="4" stroke-dasharray="${i ? '7 4' : ''}"/>`
      : k === 'box'
        ? `<rect x="22" y="${y - 10}" width="12" height="12" fill="${c}"/>`
        : `<circle cx="28" cy="${y - 4}" r="6" fill="${c}" stroke="#222"/>`,
    `<text x="48" y="${y}" font-size="13">${t}</text>`,
  );
});
await planPng(plan, { cell: 5, cells: new Map() }, out, {
  title: `Calder patrol boss route (CA-11): two options, slow pace ${PACE} m/s`,
  marks,
});

for (const o of OPTIONS) {
  const len = length(o.points);
  console.log(`\n${o.id}. ${o.name}: ${Math.round(len)} m a lap, ${(len / PACE / 60).toFixed(1)} min at ${PACE} m/s`);
  for (const [a, b] of legs(o.points)) {
    const h = blocked(plan, a, b);
    if (h.length) console.log(`  leg ${a} → ${b} runs into ${h.length}: ${h.slice(0, 4).join(' ')}`);
  }
  for (const p of MAJOR) {
    const ds = doors(p).map((d) => {
      const on = !d.upper && toLoop(d.pt, o.points) <= PASSES;
      return `${on ? 'PASSED' : 'free'} ${d.name}`;
    });
    console.log(`  ${p.id}: ${ds.join('; ')}`);
  }
}
console.log('\nStarts, to the nearest player spawn:');
STARTS.forEach(([x, z], i) => {
  const near = spawns
    .map(([id, sx, sz]) => [id, Math.hypot(sx - x, sz - z)])
    .sort((a, b) => a[1] - b[1])[0];
  console.log(`  ${i + 1} (${x}, ${z}): ${Math.round(near[1])} m to ${near[0]}`);
});
console.log(`\nPassing the loop, nearest player spawn: ${spawns
  .map(([id, sx, sz]) => `${id} ${Math.round(Math.min(...OPTIONS.map((o) => toLoop([sx, sz], o.points))))} m`)
  .join(', ')}`);
console.log(`\nWrote ${out}`);
