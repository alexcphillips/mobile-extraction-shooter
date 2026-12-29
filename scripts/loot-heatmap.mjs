// Where a map's loot is, as a heat map, and warnings on how it's spread: the value a raid
// rolls in each 10 m cell over the map's plan from above (the exact per-raid math the game
// and loot-report use), with the ground too far from any loot in purple. A report, not
// a gate: weigh the warnings, measured against Calder, the quality bar. Locked rooms count in
// no value but their own line.
//
//   node scripts/loot-heatmap.mjs <map> [--compare <map>] [--radius <m>] [--out <png>]
//
// The warnings and their limits: mapkit/loot-spread.mjs (the generators print them too).
// --compare defaults to calder (none when the map is calder). The PNG goes to
// node_modules/.cache/loot-heatmap/<map>.png unless --out names one.
import { resolve } from 'node:path';
import { heavySlot } from './heavy-slot.mjs';
import { loadLoot } from './mapkit/loot-math.mjs';
import {
  CELL,
  compareTo,
  kilo as k,
  measureSpread,
  pct,
  placeClaims,
  spreadWarnings,
  TOP_CELLS,
} from './mapkit/loot-spread.mjs';
import { cellOf, planPng, planScale } from './mapkit/plan-map.mjs';

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const mapId = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!mapId)
  throw new Error('usage: loot-heatmap.mjs <map> [--compare <map>] [--radius <m>] [--out <png>]');
const other = opt('--compare') ?? compareTo(mapId);
const radius = opt('--radius') && Number(opt('--radius'));

await heavySlot('loot-heatmap');
const ctx = await loadLoot();
const measure = (id) => measureSpread(ctx, id, { radius });

const here = measure(mapId);
if (!here) throw new Error(`${mapId}: no loot to draw`);
const there = other ? measure(other) : null;

// the heat map, the biggest gaps ringed
const out =
  opt('--out') ??
  resolve(import.meta.dirname, '../node_modules/.cache/loot-heatmap', `${mapId}.png`);
const { scale, px, pz } = planScale(here.plan);
// the gaps' ground, in 2 m squares
const GAP_CELL = 2;
const gapCells = new Map();
for (const g of here.gaps)
  for (let q = 0; q < g.spots.length; q += 2)
    gapCells.set(cellOf(here.plan, GAP_CELL, g.spots[q], g.spots[q + 1]), g.kind);
const gapCols = Math.ceil((here.plan.maxX - here.plan.minX) / GAP_CELL);
const side = (GAP_CELL * scale).toFixed(1);
const marks = [...gapCells].map(([key, kind]) => {
  const x = here.plan.minX + (key % gapCols) * GAP_CELL;
  const z = here.plan.minZ + Math.floor(key / gapCols) * GAP_CELL;
  return `<rect x="${px(x)}" y="${pz(z)}" width="${side}" height="${side}" fill="${kind === 'in' ? '#542788' : '#8073ac'}" fill-opacity="0.45"/>`;
});
await planPng(here.plan, { cell: CELL, cells: here.cells }, out, {
  title: `${mapId}: loot value a raid rolls, ${CELL} m cells (darker red = richer). Purple: ground far from loot (darker indoors). Blue: spawns. Green: extracts.`,
  marks,
});

// the table
const rows = [
  ['Value a raid, unlocked', (m) => k(m.total)],
  ['Behind a key (in no other number)', (m) => k(m.locked)],
  ['Value per 1,000 m² walkable', (m) => k((1000 * m.total) / m.walkable)],
  [`Top ${TOP_CELLS} cells' share`, (m) => pct(m.hot)],
  ['Dead ground indoors', (m) => pct(m.dead.in / m.walkable)],
  ['Dead ground outdoors', (m) => pct(m.dead.out / m.walkable)],
  [
    'Spawns: farthest first loot',
    (m) => `${Math.round(Math.max(...m.spawns.map((s) => s.first)))} m`,
  ],
  [
    'Spawns: poorest/richest in reach',
    (m) =>
      pct(
        Math.min(...m.spawns.map((s) => s.near)) / (Math.max(...m.spawns.map((s) => s.near)) || 1),
      ),
  ],
];
const maps = [here, ...(there ? [there] : [])];
const w0 = Math.max(...rows.map((r) => r[0].length));
console.log(`| ${'Measure'.padEnd(w0)} | ${maps.map((m) => m.id.padEnd(8)).join(' | ')} |`);
console.log(`|${'-'.repeat(w0 + 2)}|${maps.map(() => '-'.repeat(10)).join('|')}|`);
for (const [name, f] of rows)
  console.log(`| ${name.padEnd(w0)} | ${maps.map((m) => f(m).padEnd(8)).join(' | ')} |`);
// each spawn's places: the ones it reaches first, and its lead on the next spawn there
const claims = placeClaims(here.spawns, here.places);
const firstTo = (s) =>
  claims
    .filter((c) => c.first.includes(s))
    .map((c) => {
      const next = c.order.find((o) => !c.first.includes(o));
      return `${c.id}${c.first.length > 1 ? ' (shared)' : next ? ` +${Math.round(next.to[c.id] - s.to[c.id])} m` : ''}`;
    })
    .join(', ') || 'none';
console.log(
  `\n| Spawn | First loot | Value within ${here.radius} m | First to (lead on the next spawn) |`,
);
console.log('|-------|------------|------------------|-----------------------------------|');
for (const s of here.spawns)
  console.log(
    `| ${s.id} | ${s.first === Infinity ? 'none' : `${Math.round(s.first)} m`} | ${k(s.near)} | ${firstTo(s)} |`,
  );

// the warnings
const warn = spreadWarnings(here, there);
const big = here.gaps.slice(0, 3);
console.log(`\nwarnings: ${warn.length}`);
for (const w of warn) console.log(`  ${w}`);
if (big.length)
  console.log(
    `biggest gaps: ${big.map((g) => `${g.kind} ${Math.round(g.area)} m² near ${Math.round(g.near[0])},${Math.round(g.near[2])}`).join('; ')}`,
  );
console.log(`heat map: ${out}`);
