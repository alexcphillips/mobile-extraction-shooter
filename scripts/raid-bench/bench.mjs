// The raid benchmark (docs/coop.md C10): can a raid fit a Durable Object's one thread?
// Runs each map headless with its AI and 2, 6 and 10 scripted players, times the sim step,
// the tick's changes (found once for every player) and the send per player, and fails over
// the budget below, or if a player's copy of the state went wrong.
//
//   node scripts/raid-bench/bench.mjs [--maps port,calder] [--players 2,6,10] [--secs 40] [--repeat 2] [--json]
//
// Each map and player count runs in its own process, so heaps don't mix. The first 10 s the
// players roam; then they hunt the AI. Every queued wave slot is due at 12 s, so the run
// reaches a full map's load (C12) without playing a whole raid. Exits 1 over budget.
import { fork } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs, SHARED } from '../mapkit/import-ts.mjs';
import { CACHE, RAID, ROOT, inputsAt, loadRaid } from './common.mjs';

const TICK_MS = 1000 / 30;

/**
 * The budget. Cloudflare's CPU ran the spike's raid about 3× slower than an M1 Mac (coop.md
 * → Durable Object spike), so a tick on the object costs SLOWDOWN times what it costs here.
 * Its one thread also takes the sockets, input parsing, GC and checkpoints, so a raid gets:
 * - mean: half of a tick's time;
 * - p99: three quarters of it;
 * - worst: two ticks (the players' cushion holds a few, so a lone late tick is absorbed);
 * - heap after a GC: half of the object's 128 MB, the rest for the runtime and messages.
 * One budget for every map and player count: the thread is the same; the bench says which
 * player counts fit each map. Measured on an M1; on a faster Mac it passes too easily.
 */
const SLOWDOWN = 3;
const BUDGET = {
  mean: (TICK_MS * 0.5) / SLOWDOWN,
  p99: (TICK_MS * 0.75) / SLOWDOWN,
  worst: (TICK_MS * 2) / SLOWDOWN,
  heapMB: 64,
};
/** Ticks at the start left out of the figures: the first runs of everything (JIT). */
const WARMUP = 60;

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? def : process.argv[i + 1];
};

async function main() {
  const maps = arg('maps', 'port,calder').split(',');
  const counts = arg('players', '2,6,10').split(',').map(Number);
  const secs = Number(arg('secs', 40));
  const json = process.argv.includes('--json');
  const repeat = Number(arg('repeat', 2));
  mkdirSync(CACHE, { recursive: true });
  const t0 = performance.now();
  const lib = await importTs([SHARED, RAID]);
  const readDir = (dir) => {
    const files = {};
    for (const f of readdirSync(resolve(ROOT, 'content', dir)))
      if (f.endsWith('.json'))
        files[`content/${dir}/${f}`] = JSON.parse(
          readFileSync(resolve(ROOT, 'content', dir, f), 'utf8'),
        );
    return files;
  };
  const content = {};
  for (const [key, format, dir] of [
    ['items', lib.ITEM_FORMAT, 'items'],
    ['enemies', lib.ENEMY_FORMAT, 'enemies'],
    ['loadouts', lib.LOADOUT_FORMAT, 'loadouts'],
    ['lootTables', lib.LOOT_TABLE_FORMAT, 'loot-tables'],
    ['lootContainers', lib.LOOT_CONTAINER_FORMAT, 'loot-containers'],
    ['lootBlends', lib.LOOT_BLEND_FORMAT, 'loot-blends'],
  ])
    content[key] = [...lib.loadById(format, readDir(dir))];
  writeFileSync(resolve(CACHE, 'content.json'), JSON.stringify(content));
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, readDir('prefabs'));
  for (const id of maps) {
    const file = resolve(ROOT, 'content/maps', `${id}.json`);
    const map = lib
      .loadById(lib.MAP_FORMAT, {
        [`content/maps/${id}.json`]: JSON.parse(readFileSync(file, 'utf8')),
      })
      .get(id);
    const { sim, nav } = lib.prepMap(map, prefabs);
    writeFileSync(
      resolve(CACHE, `${id}-map.json`),
      JSON.stringify(sim, (_k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)),
    );
    writeFileSync(resolve(CACHE, `${id}-nav.bin`), Buffer.from(nav));
  }
  const prepS = (performance.now() - t0) / 1000;

  const rows = [];
  for (const map of maps)
    for (const players of counts) rows.push(await measure({ map, players, secs }, repeat));
  const failed = rows.filter((r) => r.over.length);
  if (json) console.log(JSON.stringify({ budget: BUDGET, rows }, null, 1));
  else report(rows, prepS, (performance.now() - t0) / 1000, repeat);
  process.exit(failed.length ? 1 : 0);
}

/**
 * One map and player count, run `repeat` times. The raid is the same every run (seeded), so
 * each tick's time is its least over the runs: what the tick's own work costs, without the
 * Mac's other work landing on it. GC pauses are kept apart, as the most any run saw.
 */
async function measure(job, repeat) {
  const runs = [];
  for (let k = 0; k < repeat; k++) runs.push(await run({ ...job, k }));
  const n = job.secs * 30;
  const cols = {};
  for (const key of ['step', 'diff', 'send']) {
    cols[key] = new Float64Array(n).fill(Infinity);
    for (const r of runs)
      for (let i = 0; i < n; i++) cols[key][i] = Math.min(cols[key][i], r.cols[key][i]);
  }
  cols.total = cols.step.map((x, i) => x + cols.diff[i] + cols.send[i]);
  const gc = new Float64Array(n);
  for (const r of runs) for (let i = 0; i < n; i++) gc[i] = Math.max(gc[i], r.cols.gc[i]);
  const stats = (a) => {
    const s = Array.from(a.subarray(WARMUP)).sort((x, y) => x - y);
    return {
      mean: s.reduce((x, y) => x + y, 0) / s.length,
      p99: s[Math.floor(0.99 * (s.length - 1))],
      worst: s.at(-1),
    };
  };
  const worstTicks = Array.from(cols.total.subarray(WARMUP), (ms, i) => ({
    ms,
    tick: i + WARMUP,
    step: cols.step[i + WARMUP],
  }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 3);
  const { cols: _c, ...first } = runs[0];
  const out = {
    ...first,
    runs: repeat,
    step: stats(cols.step),
    diff: stats(cols.diff),
    send: stats(cols.send),
    total: stats(cols.total),
    gcWorst: Math.max(...gc),
    gcTicks: gc.filter((x) => x > 0).length,
    heapMB: Math.max(...runs.map((r) => r.heapMB)),
    missed: runs.flatMap((r) => r.missed),
    exact: runs.every((r) => r.exact),
    worstTicks,
  };
  out.over = overBudget(out);
  return out;
}

function run(job) {
  return new Promise((ok, fail) => {
    let out = '';
    const p = fork(import.meta.filename, ['--child', JSON.stringify(job)], {
      execArgv: ['--expose-gc'],
      stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
    });
    p.stdout.on('data', (d) => (out += d));
    p.on('exit', (code) => {
      if (code) return fail(new Error(`${job.map} with ${job.players} players: exit ${code}`));
      const r = JSON.parse(out);
      const raw = readFileSync(r.file);
      const all = new Float64Array(raw.buffer, raw.byteOffset, raw.byteLength / 8);
      const n = job.secs * 30;
      r.cols = Object.fromEntries(
        ['step', 'diff', 'send', 'gc'].map((k, c) => [k, all.subarray(c * n, (c + 1) * n)]),
      );
      delete r.file;
      ok(r);
    });
  });
}

function overBudget(r) {
  const over = [];
  if (r.total.mean > BUDGET.mean) over.push('mean');
  if (r.total.p99 > BUDGET.p99) over.push('p99');
  if (r.total.worst > BUDGET.worst) over.push('worst');
  if (r.gcWorst > BUDGET.worst) over.push('GC pause');
  if (r.heapMB > BUDGET.heapMB) over.push('heap');
  // Not a budget, but as bad: players' copies wrong (sim/touched.ts).
  if (r.missed.length) over.push(`missed touches (${r.missed.slice(0, 3).join(' ')})`);
  if (!r.exact) over.push('copy not exact');
  return over;
}

const f1 = (n) => n.toFixed(1);
function report(rows, prepS, allS, repeat) {
  const b = BUDGET;
  console.log(
    `raid bench: ms per tick on this Mac, each tick's least of ${repeat} runs (budget = Cloudflare's thread / ${SLOWDOWN}): mean ≤ ${f1(b.mean)}, p99 ≤ ${f1(b.p99)}, worst and GC pause ≤ ${f1(b.worst)}; heap ≤ ${b.heapMB} MB`,
  );
  const head = [
    'map',
    'pl',
    'AI start+waves/max',
    'step mean/p99/worst',
    'diff mean/p99/worst',
    'send mean/p99/worst',
    'total mean/p99/worst',
    'GC worst',
    'kB/pl',
    'heap',
    'verdict',
  ];
  const lines = rows.map((r) =>
    [
      r.map,
      r.players,
      `${r.enemies}+${r.waveSlots}/${r.aiMax}`,
      ...['step', 'diff', 'send', 'total'].map(
        (k) => `${f1(r[k].mean)} / ${f1(r[k].p99)} / ${f1(r[k].worst)}`,
      ),
      f1(r.gcWorst),
      f1(r.kB),
      `${Math.round(r.heapMB)} MB`,
      r.over.length ? `over: ${r.over.join(', ')}` : 'fits',
    ].map(String),
  );
  const w = head.map((h, i) => Math.max(h.length, ...lines.map((l) => l[i].length)));
  for (const l of [head, ...lines]) console.log(l.map((c, i) => c.padEnd(w[i])).join('  '));
  const worst = rows.flatMap((r) =>
    r.worstTicks.map((t) => `${r.map}/${r.players} #${t.tick}: ${f1(t.ms)} (step ${f1(t.step)})`),
  );
  console.log(`worst ticks: ${worst.join('; ')}`);
  console.log(`prep ${f1(prepS)} s, all ${f1(allS)} s`);
}

async function child({ map, players, secs, k }) {
  const { lib, r } = await loadRaid(map, players);
  const n = secs * 30;
  const cols = {
    step: new Float64Array(n),
    diff: new Float64Array(n),
    send: new Float64Array(n),
  };
  const cost = { step: 0, diff: 0, send: 0, bytes: 0 };
  let bytes = 0;
  let heap = 0;
  let aiMax = 0;
  const sampleHeap = () => {
    global.gc();
    heap = Math.max(heap, process.memoryUsage().heapUsed / 1e6);
  };
  sampleHeap();
  // GC pauses, to tell a tick slowed by the collector from one slowed by its own work.
  const pauses = [];
  const gcSeen = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) pauses.push([e.startTime, e.duration]);
  });
  gcSeen.observe({ entryTypes: ['gc'] });
  const starts = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    starts[i] = performance.now();
    lib.tick(r, inputsAt(lib, r, i), cost);
    cols.step[i] = cost.step;
    cols.diff[i] = cost.diff;
    cols.send[i] = cost.send;
    if (i >= WARMUP) bytes += cost.bytes;
    if (i % 30 === 0) aiMax = Math.max(aiMax, lib.aliveAi(r));
    if (i % 300 === 299) sampleHeap();
  }
  starts[n] = performance.now();
  await new Promise((ok) => setTimeout(ok, 50));
  gcSeen.disconnect();
  // Each tick's GC time: the pauses that fell inside it (a forced GC falls between ticks).
  const gc = new Float64Array(n);
  let t = 0;
  for (const [at, ms] of pauses.sort((a, b) => a[0] - b[0])) {
    while (t < n && starts[t + 1] <= at) t++;
    if (t < n && at >= starts[t]) gc[t] += Math.min(ms, starts[t + 1] - at);
  }
  const file = resolve(CACHE, `run-${map}-${players}-${k}.bin`);
  writeFileSync(
    file,
    Buffer.concat([cols.step, cols.diff, cols.send, gc].map((a) => Buffer.from(a.buffer))),
  );
  const out = {
    map,
    players,
    secs,
    enemies: r.enemies,
    waveSlots: r.slots,
    aiMax,
    kB: bytes / (n - WARMUP) / 1e3,
    heapMB: heap,
    missed: r.sync.missed,
    exact: lib.syncExact(r),
    file,
  };
  process.stdout.write(JSON.stringify(out));
}

if (process.argv[2] === '--child') await child(JSON.parse(process.argv[3]));
else await main();
