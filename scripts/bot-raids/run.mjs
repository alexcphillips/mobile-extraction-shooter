// Bot raids, seeded PvP raids per map played headless by scripted players, reported as one
// table per map with a heat map of the fights (roadmap TL-3). Every player is a bot
// (bot.ts) in a full lobby with the map's AI, and the table says what happened:
// first contact, survival and extraction by spawn, loot brought out, deaths by cause, AI
// kills and deaths by type, spawns that saw each other early, and where fights happened
// (a heat map PNG over the map's plan). How a session judges an AI or map change it can't
// play (level-design.md → Checking a layout's fairness).
//
//   node scripts/bot-raids/run.mjs [--maps calder] [--raids 8] [--seed 1] [--jobs 3]
//        [--players n] [--compare <git ref>] [--add-spawn x,z[,yaw]] [--early 30]
//        [--out <dir>] [--json] [--raw <file>] [--replay]
//
// --compare <ref>  runs the same seeds on that ref's sim and content too (the bot is this
//                  tree's), and shows each figure as before → now
// --add-spawn      puts one more player spawn in for the run (named added-spawn), to see
//                  what an unfair one does to the numbers; the map file isn't touched
// --early          seconds within which two spawns seeing each other counts as early
// --out            where the heat maps go (default node_modules/.cache/bot-raids)
// --players 0 runs the raid its full time with the AI alone, to watch it.
// --raw            writes every raid's own report (deaths with time and place, players'
//                  leave times) to a JSON file, for questions the table doesn't answer
// --replay         records each raid (shared net/recording.ts) and runs the recording again,
//                  then says per raid whether the replay matched, its ticks and its size,
//                  and whether it carried on the same from a snapshot (the viewer's jumps);
//                  exits 1 if any drifted (docs/features/replays.md)
// --jobs           raids at once, each in its own process (default 3: memory is shared)
//
// Takes a heavy-work slot first (scripts/heavy-slot.mjs), so it may wait for one.
//
// Seeded: the same seeds play the same raids on the same code, so a difference under
// --compare is the change's. Few raids are noisy: judge small differences with more.
import { execFileSync, fork } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { cellOf, planOf as planOfMap, planPng } from '../mapkit/plan-map.mjs';
import { seedRandom } from '../raid-bench/common.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const CACHE = resolve(ROOT, 'node_modules/.cache/bot-raids');
const BOT = resolve(import.meta.dirname, 'bot.ts');

// ------------------------------------------------------------------------------ main

async function main() {
  const { values: o } = parseArgs({
    options: {
      maps: { type: 'string', default: 'calder' },
      raids: { type: 'string', default: '8' },
      seed: { type: 'string', default: '1' },
      // Three: a heavy-work slot is one of two the whole Mac shares (scripts/heavy-slot.mjs).
      jobs: { type: 'string', default: String(Math.min(3, Math.max(1, cpus().length - 2))) },
      players: { type: 'string' },
      compare: { type: 'string' },
      'add-spawn': { type: 'string' },
      early: { type: 'string', default: '30' },
      out: { type: 'string', default: CACHE },
      json: { type: 'boolean', default: false },
      raw: { type: 'string' },
      replay: { type: 'boolean', default: false },
    },
  });
  // A recording replays on the map it was made on, which an added spawn isn't.
  if (o.replay && o['add-spawn']) throw new Error('--replay and --add-spawn do not go together');
  await (await import('../heavy-slot.mjs')).heavySlot('bot-raids');
  const maps = o.maps.split(',');
  const raids = Number(o.raids);
  const seed0 = Number(o.seed);
  const early = Number(o.early);
  let addSpawn;
  if (o['add-spawn']) {
    const [x, z, yaw] = o['add-spawn'].split(',').map(Number);
    addSpawn = { x, z, ...(yaw !== undefined ? { yaw } : {}) };
  }
  mkdirSync(CACHE, { recursive: true });
  const t0 = performance.now();
  const sides = [{ name: 'now', root: ROOT }];
  if (o.compare)
    sides.unshift({
      name: /^[0-9a-f]{40}$/.test(o.compare) ? o.compare.slice(0, 12) : o.compare,
      root: checkout(o.compare),
    });
  for (const side of sides) side.dir = await prepare(side, maps);

  const jobs = [];
  for (const side of sides)
    for (const map of maps)
      for (let k = 0; k < raids; k++)
        jobs.push({
          side: side.name,
          dir: side.dir,
          map,
          seed: seed0 + k,
          ...(o.players !== undefined ? { players: Number(o.players) } : {}),
          ...(addSpawn ? { addSpawn } : {}),
          ...(o.replay ? { replay: true } : {}),
        });
  const reports = await pool(jobs, Number(o.jobs));
  if (o.raw) writeFileSync(o.raw, JSON.stringify(reports.map((r) => ({ ...r.job, ...r.report }))));
  const out = {};
  for (const map of maps) {
    out[map] = {};
    for (const side of sides) {
      const rs = reports.filter((r) => r.job.side === side.name && r.job.map === map);
      out[map][side.name] = sum(
        rs.map((r) => r.report),
        early,
      );
      const meta = JSON.parse(readFileSync(resolve(side.dir, `${map}-plan.json`), 'utf8'));
      const name =
        sides.length > 1 && side.name !== 'now' ? `${map}-fights-before` : `${map}-fights`;
      await heatMap(
        meta,
        rs.map((r) => r.report),
        resolve(o.out, `${name}.png`),
        addSpawn,
      );
    }
  }
  const secs = (performance.now() - t0) / 1000;
  if (o.replay) {
    let drifted = 0;
    for (const { job, report } of reports.sort((a, b) => a.job.seed - b.job.seed)) {
      const r = report.replay;
      if (r.drift !== null || r.resumed === false) drifted++;
      console.log(
        `replay ${job.map} seed ${job.seed} (${job.side}): ` +
          (r.drift === null ? 'matched' : `DRIFTED at tick ${r.drift}`) +
          `, ${r.ticks} ticks, ${r.inputs} inputs, ${(r.bytes / 1024).toFixed(0)} KB` +
          ` (${(r.gzip / 1024).toFixed(0)} KB gzipped); a checkpoint ${(r.checkpoint / 1024).toFixed(0)} KB gzipped`,
      );
      console.log(
        `  snapshots: ${r.snaps} at ${r.snapMs.toFixed(1)} ms each; carried on from one: ` +
          (r.resumed === null ? 'none to try' : r.resumed ? 'matched' : 'DRIFTED'),
      );
    }
    if (drifted) process.exitCode = 1;
  }
  if (o.json) console.log(JSON.stringify(out, null, 1));
  else print(out, sides, maps, raids, early, o.out, secs);
}

/** A git ref's shared package and content, unpacked once under the cache. */
function checkout(ref) {
  const sha = execFileSync('git', ['rev-parse', ref], { cwd: ROOT, encoding: 'utf8' }).trim();
  const dir = resolve(CACHE, `ref-${sha.slice(0, 12)}`);
  if (!existsSync(resolve(dir, 'done'))) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const tar = execFileSync('git', ['archive', sha, 'packages/shared', 'content'], {
      cwd: ROOT,
      maxBuffer: 1 << 30,
    });
    execFileSync('tar', ['-x', '-C', dir], { input: tar, maxBuffer: 1 << 30 });
    writeFileSync(resolve(dir, 'done'), sha);
  }
  return dir;
}

/**
 * The bot bundled with a side's shared package, and that side's content and maps prepared
 * as the raid server has them (bench.mjs's way): written under the cache for the workers.
 */
async function prepare(side, maps) {
  // Each run its own, so two runs at once don't share files.
  const dir = resolve(CACHE, `run-${process.pid}`, `side-${side.name.replace(/[^\w.-]/g, '_')}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const shared = resolve(side.root, 'packages/shared/src');
  const result = await build({
    stdin: {
      contents: `export * from ${JSON.stringify(resolve(shared, 'index.ts'))};\nexport * from ${JSON.stringify(BOT)};`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    logLevel: 'silent',
    nodePaths: [resolve(ROOT, 'node_modules')],
    plugins: [
      {
        name: 'shared-of-side',
        setup(b) {
          b.onResolve({ filter: /^@mes\/shared$/ }, () => ({ path: resolve(shared, 'index.ts') }));
        },
      },
    ],
  });
  const lib = resolve(dir, 'lib.mjs');
  writeFileSync(lib, result.outputFiles[0].text);
  const L = await import(pathToFileURL(lib).href);
  const readDir = (d) => {
    const files = {};
    for (const f of readdirSync(resolve(side.root, 'content', d)))
      if (f.endsWith('.json'))
        files[`content/${d}/${f}`] = JSON.parse(
          readFileSync(resolve(side.root, 'content', d, f), 'utf8'),
        );
    return files;
  };
  const content = {};
  for (const [key, format, d] of [
    ['items', L.ITEM_FORMAT, 'items'],
    ['enemies', L.ENEMY_FORMAT, 'enemies'],
    ['loadouts', L.LOADOUT_FORMAT, 'loadouts'],
    ['lootTables', L.LOOT_TABLE_FORMAT, 'loot-tables'],
    ['lootContainers', L.LOOT_CONTAINER_FORMAT, 'loot-containers'],
  ])
    content[key] = [...L.loadById(format, readDir(d))];
  // Loot blends, where the side has them (a Map either way, as RaidContent wants).
  content.lootBlends = existsSync(resolve(side.root, 'content/loot-blends'))
    ? [...L.loadById(L.LOOT_BLEND_FORMAT, readDir('loot-blends'))]
    : [];
  writeFileSync(resolve(dir, 'content.json'), JSON.stringify(content));
  const prefabs = L.loadById(L.PREFAB_FORMAT, readDir('prefabs'));
  const raidDefs = Object.values(readDir('raids'));
  for (const id of maps) {
    const file = resolve(side.root, 'content/maps', `${id}.json`);
    const map = L.loadById(L.MAP_FORMAT, {
      [`content/maps/${id}.json`]: JSON.parse(readFileSync(file, 'utf8')),
    }).get(id);
    const { sim, nav } = L.prepMap(map, prefabs);
    writeFileSync(
      resolve(dir, `${id}-map.json`),
      JSON.stringify(sim, (_k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)),
    );
    writeFileSync(resolve(dir, `${id}-nav.bin`), Buffer.from(nav));
    const seconds = raidDefs.find((r) => r.map === id)?.duration ?? 1500;
    writeFileSync(resolve(dir, `${id}-plan.json`), JSON.stringify(planOf(sim, seconds)));
  }
  return dir;
}

/** What the heat map draws: the ground's extent, the solids from above, spawns and extracts. */
function planOf(map, seconds) {
  return { seconds, ...planOfMap(map) };
}

const shortId = (id) => String(id).split('/').pop();

/** Runs the jobs on `n` worker processes, each keeping its loaded sides between raids. */
function pool(jobs, n) {
  return new Promise((done, fail) => {
    const out = [];
    let next = 0;
    let busy = 0;
    const start = () => {
      const p = fork(import.meta.filename, ['--worker'], {
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      });
      const give = () => {
        if (next >= jobs.length) {
          p.kill();
          if (--busy === 0) done(out);
          return;
        }
        const job = jobs[next++];
        p.send(job);
        p.once('message', (m) => {
          if (m.error) {
            p.kill();
            fail(new Error(`${job.map} seed ${job.seed} (${job.side}): ${m.error}`));
            return;
          }
          out.push({ job, report: m.report });
          process.stderr.write(`\r${out.length}/${jobs.length} raids`);
          give();
        });
      };
      busy++;
      give();
    };
    for (let i = 0; i < Math.min(n, jobs.length); i++) start();
  }).finally(() => process.stderr.write('\r'));
}

// ---------------------------------------------------------------------------- worker

function worker() {
  const libs = new Map();
  const loaded = new Map();
  process.on('message', async (job) => {
    try {
      if (!libs.has(job.dir))
        libs.set(job.dir, await import(pathToFileURL(resolve(job.dir, 'lib.mjs')).href));
      const L = libs.get(job.dir);
      const key = `${job.dir}|${job.map}`;
      if (!loaded.has(key)) {
        const c = JSON.parse(readFileSync(resolve(job.dir, 'content.json'), 'utf8'));
        const content = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, new Map(v)]));
        const map = JSON.parse(readFileSync(resolve(job.dir, `${job.map}-map.json`), 'utf8'));
        const nav = new Uint8Array(readFileSync(resolve(job.dir, `${job.map}-nav.bin`)));
        const plan = JSON.parse(readFileSync(resolve(job.dir, `${job.map}-plan.json`), 'utf8'));
        loaded.set(key, { content, map, nav, seconds: plan.seconds });
      }
      const { content, map, nav, seconds } = loaded.get(key);
      // The sim draws on Math.random in places (new armor's seed): seeded per raid.
      seedRandom(job.seed);
      const record = job.replay
        ? new L.Recorder({ how: 'begin', seed: job.seed, seconds })
        : undefined;
      const report = L.botRaid(content, map, nav, {
        seed: job.seed,
        seconds,
        ...(job.players !== undefined ? { players: job.players } : {}),
        ...(job.addSpawn ? { addSpawn: job.addSpawn } : {}),
        ...(record ? { record } : {}),
      });
      if (record) {
        const rec = { v: L.RECORDING_VERSION, build: 'tree', map: map.id, start: record.start };
        rec.ops = record.take();
        const text = JSON.stringify(rec);
        // Another Math.random than the raid had: a sim that draws on it drifts here.
        seedRandom(job.seed + 0x9e3779b1);
        // Through JSON, as a stored recording comes back.
        const stored = JSON.parse(text);
        const again = new L.Replay(content, map, nav, stored);
        // A snapshot each half minute, as the viewer keeps them to jump (Replay.snapshot).
        const snaps = [];
        let snapMs = 0;
        while (again.next())
          if (again.loop.sim.tick % 900 === 0) {
            const t = performance.now();
            snaps.push(again.snapshot());
            snapMs += performance.now() - t;
          }
        const end = JSON.stringify(again.loop.checkpoint());
        // Carried on from the middle one and the last, after the world and nav have been
        // left at the raid's end: each must reach that same end, every hash matching.
        let resumed = null;
        for (const snap of new Set([snaps[snaps.length >> 1], snaps.at(-1)])) {
          if (!snap) continue;
          const on = new L.Replay(content, map, nav, stored, snap);
          while (on.next());
          resumed = on.drift === null && JSON.stringify(on.loop.checkpoint()) === end;
          if (!resumed) break;
        }
        report.replay = {
          resumed,
          snaps: snaps.length,
          snapMs: snaps.length ? snapMs / snaps.length : 0,
          drift: again.drift,
          ticks: again.loop.sim.tick,
          inputs: rec.ops.filter((op) => op !== 0 && op[0] === 'i').length,
          bytes: text.length,
          gzip: gzipSync(text).length,
          // What a recording that starts from a checkpoint carries as its start.
          checkpoint: gzipSync(JSON.stringify(again.loop.checkpoint())).length,
        };
      }
      process.send({ report });
    } catch (e) {
      process.send({ error: e?.stack ?? String(e) });
    }
  });
}

// --------------------------------------------------------------------------- figures

const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor((s.length - 1) / 2)];
};
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

/** One side's raids of one map, summed. */
function sum(reports, early) {
  const players = reports.flatMap((r) => r.players);
  const bySpawn = {};
  for (const p of players) {
    const s = (bySpawn[shortId(p.spawn)] ??= {
      n: 0,
      extracted: 0,
      killed: 0,
      mia: 0,
      value: 0,
      pvp: 0,
    });
    s.n++;
    if (p.how === 'extracted') s.extracted++;
    else if (p.how === 'killed') s.killed++;
    else s.mia++;
    s.value += p.value;
    if (p.cause === 'player') s.pvp++;
  }
  const causes = {};
  for (const p of players) if (p.cause) causes[p.cause] = (causes[p.cause] ?? 0) + 1;
  const ai = {};
  for (const r of reports)
    for (const [type, row] of Object.entries(r.ai)) {
      const a = (ai[type] ??= { in: 0, kills: 0, deaths: 0, byPlayers: 0 });
      for (const k in a) a[k] += row[k];
    }
  const bags = {};
  for (const r of reports)
    for (const [type, row] of Object.entries(r.bags ?? {})) {
      const a = (bags[type] ??= { n: 0, start: 0, end: 0, full: 0 });
      for (const k in a) a[k] += row[k];
    }
  // Spawn pairs that saw each other within `early` s, in how many raids, and how soon.
  const pairs = {};
  for (const r of reports)
    for (const [key, t] of Object.entries(r.pvpSight)) {
      const [a, b] = key.split('|').map(shortId);
      const k = a === b ? `${a} (same)` : `${a} ↔ ${b}`;
      const row = (pairs[k] ??= { raids: 0, early: 0, times: [] });
      row.raids++;
      if (t <= early) row.early++;
      row.times.push(t);
    }
  const firsts = (key) => reports.map((r) => r[key]).filter((x) => x !== null);
  return {
    raids: reports.length,
    players: players.length,
    firstSight: median(firsts('firstSight')),
    firstHit: median(firsts('firstHit')),
    extractRate: players.filter((p) => p.how === 'extracted').length / players.length,
    deathsPerRaid: players.filter((p) => p.how === 'killed').length / reports.length,
    valuePerExtract: mean(players.filter((p) => p.how === 'extracted').map((p) => p.value)),
    raidSeconds: mean(reports.map((r) => r.ticks / 30)),
    bySpawn,
    causes,
    ai,
    bags,
    pairs: Object.fromEntries(
      Object.entries(pairs).map(([k, v]) => [
        k,
        { raids: v.raids, early: v.early, first: Math.min(...v.times) },
      ]),
    ),
  };
}

// ----------------------------------------------------------------------------- print

function print(out, sides, maps, raids, early, dir, secs) {
  const two = sides.length > 1;
  const [before, now] = two ? [sides[0].name, 'now'] : [null, 'now'];
  const cell = (f, fmt) => {
    const b = two ? f(before) : null;
    const n = f(now);
    const show = (v) => (v === null || v === undefined || Number.isNaN(v) ? '–' : fmt(v));
    return two ? `${show(b)} → ${show(n)}` : show(n);
  };
  const pct = (v) => `${Math.round(v * 100)}%`;
  const s0 = (v) => `${Math.round(v)} s`;
  const k = (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)));
  const n1 = (v) => (Math.round(v * 10) / 10).toString();
  for (const map of maps) {
    const S = out[map];
    const g = (name) => S[name];
    console.log(
      `\n${map}: ${raids} raids${two ? ` (${before} → now)` : ''}, ${g(now).players / raids} players each`,
    );
    table(
      ['', ''],
      [
        ['First sighting (median)', cell((x) => g(x).firstSight, s0)],
        ['First hit (median)', cell((x) => g(x).firstHit, s0)],
        ['Extracted', cell((x) => g(x).extractRate, pct)],
        ['Player deaths per raid', cell((x) => g(x).deathsPerRaid, n1)],
        ['Loot out per extract', cell((x) => g(x).valuePerExtract, k)],
        ['Raid ran (mean)', cell((x) => g(x).raidSeconds, s0)],
      ],
    );
    const spawnIds = [...new Set(sides.flatMap((s) => Object.keys(g(s.name).bySpawn)))].sort();
    table(
      ['Spawn', 'Players', 'Extracted', 'Killed', 'By players', 'Loot out (mean)'],
      spawnIds.map((id) => {
        const f = (x, fn) => {
          const r = g(x).bySpawn[id];
          return r ? fn(r) : null;
        };
        return [
          id,
          cell((x) => f(x, (r) => r.n), String),
          cell((x) => f(x, (r) => r.extracted / r.n), pct),
          cell((x) => f(x, (r) => r.killed / r.n), pct),
          cell((x) => f(x, (r) => r.pvp / r.n), pct),
          cell((x) => f(x, (r) => (r.extracted ? r.value / r.extracted : 0)), k),
        ];
      }),
    );
    const causes = [...new Set(sides.flatMap((s) => Object.keys(g(s.name).causes)))].sort();
    if (causes.length)
      table(
        ['Players killed by', 'Per raid'],
        causes.map((c) => [c, cell((x) => (g(x).causes[c] ?? 0) / raids, n1)]),
      );
    const types = [...new Set(sides.flatMap((s) => Object.keys(g(s.name).ai)))].sort();
    if (types.length)
      table(
        ['AI type', 'In per raid', 'Players killed', 'Died', 'To players'],
        types.map((t) => {
          const f = (x, key) => (g(x).ai[t]?.[key] ?? 0) / raids;
          return [
            t,
            cell((x) => f(x, 'in'), n1),
            cell((x) => f(x, 'kills'), n1),
            cell((x) => f(x, 'deaths'), n1),
            cell((x) => f(x, 'byPlayers'), n1),
          ];
        }),
      );
    const bagTypes = [...new Set(sides.flatMap((s) => Object.keys(g(s.name).bags ?? {})))].sort();
    if (bagTypes.length)
      table(
        ['AI bags (rig + backpack)', 'Full at spawn', 'Full at death or end', 'Ended >90% full'],
        bagTypes.map((t) => {
          const f = (x, key) => {
            const b = g(x).bags?.[t];
            return b?.n ? b[key] / b.n : null;
          };
          return [
            t,
            cell((x) => f(x, 'start'), pct),
            cell((x) => f(x, 'end'), pct),
            cell((x) => f(x, 'full'), pct),
          ];
        }),
      );
    const pairKeys = [...new Set(sides.flatMap((s) => Object.keys(g(s.name).pairs)))]
      .filter((p) => sides.some((s) => g(s.name).pairs[p]?.early))
      .sort();
    if (pairKeys.length)
      table(
        [`Spawns that saw each other within ${early} s`, 'Raids', 'Soonest'],
        pairKeys.map((p) => [
          p,
          cell((x) => g(x).pairs[p]?.early ?? 0, String),
          cell((x) => g(x).pairs[p]?.first ?? null, s0),
        ]),
      );
    else console.log(`No spawns saw each other within ${early} s.`);
    console.log(
      `Fights: ${resolve(dir, `${map}-fights.png`)}${two ? ` (and ${map}-fights-before.png)` : ''}`,
    );
  }
  console.log(`\n${Math.round(secs)} s`);
}

function table(head, rows) {
  const all = [head, ...rows];
  const w = head.map((_, i) => Math.max(...all.map((r) => String(r[i]).length)));
  const line = (r) => `| ${r.map((c, i) => String(c).padEnd(w[i])).join(' | ')} |`;
  console.log(line(head));
  console.log(`|${w.map((x) => '-'.repeat(x + 2)).join('|')}|`);
  for (const r of rows) console.log(line(r));
}

// -------------------------------------------------------------------------- heat map

/** Where the players fought, in 5 m cells over the map's plan from above, as a PNG. */
async function heatMap(plan, reports, file, addSpawn) {
  const CELL = 5;
  const cells = new Map();
  for (const r of reports)
    for (const [x, z] of r.fights) {
      const k = cellOf(plan, CELL, x, z);
      cells.set(k, (cells.get(k) ?? 0) + 1);
    }
  await planPng(plan, { cell: CELL, cells }, file, {
    title: `Fights over ${reports.length} raids (5 m cells; darker red = more hits given or taken by players). Blue: spawns. Green: extracts.`,
    spawns: addSpawn ? [['added-spawn', addSpawn.x, addSpawn.z]] : [],
  });
}

// Last, so everything above is defined first.
if (process.argv[2] === '--worker') worker();
else
  try {
    await main();
  } finally {
    rmSync(resolve(CACHE, `run-${process.pid}`), { recursive: true, force: true });
  }
