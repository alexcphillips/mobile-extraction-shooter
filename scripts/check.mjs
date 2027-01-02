#!/usr/bin/env node
// One check before handing work back: works out from the changed files which gates apply,
// runs them side by side and prints one pass/fail table with the first lines of each
// failure. Exits 1 if any gate fails.
//
//   node scripts/check.mjs [--all] [--base <git ref>] [--files <path>…] [--plan]
//
// The changed files are the working tree against HEAD, plus untracked files (--base: against
// that ref instead, for work already committed). --files names them instead: use it when the
// tree holds other uncommitted work than the session's own. --all runs every gate on
// everything. --plan prints the gates it would run and stops.
//
// Which gates, from which files:
//   index      always: scripts/INDEX.md up to date and every script has a header (index.mjs)
//   docs       anything changed: docs-check, which checks the docs against code and content
//   spelling   anything changed: american-spelling --dry; fails only on the changed files'
//              strays (all of them with --all)
//   overlaps   per map touched: content/maps/<map>.json, a <map>-*.mjs or gen-<map>.mjs
//              script, or a prefab the map places (nested prefabs followed); every map when
//              the overlap check itself changes
//   stairs     per map touched, as overlaps, and every map when the walk itself changes: a body
//              hugging each side of every stair goes down it (stair-walk.mjs)
//   fake-cover per map touched, as overlaps: a report, never a failure (docs/map-work.md)
//   rooms      per map touched, as fake-cover: built rooms against the room rule
//              (map-rooms.mjs), a report, never a failure
//   flicker    the changed prefabs (content/prefabs/<id>.json)
//   coplanar   the changed prefabs built from hulls (prefab-flicker cannot see hull faces)
//   detached   the changed prefabs: parts hanging in the air, joined to nothing
//              (prefab-detached.mjs; kept ones in mapkit/detached-keep.json)
//   draws      per map touched, as overlaps, and every map when the renderer's map code or
//              the budgets change: its worst view's triangles and draw calls against the
//              phone budgets (scripts/draw-budget.mjs, in Node)
//   download   the client, shared code, content or dependencies changed: a production build's
//              download, largest script and map JSON against the budgets (download-budget.mjs)
//   typecheck  per package touched; packages/shared touches them all; scripts/ typechecks
//              shared, whose TypeScript the scripts run; e2e/ when it's touched (its tests
//              are run by hand: npm run e2e)
//   lint       the changed TypeScript under packages/ and e2e/ (every package when eslint.config.js
//              changes): eslint, which alone keeps rendering and UI out of packages/shared,
//              randomness and the clock out of the sim, and unawaited promises out of the
//              server and the raid server. scripts/ isn't linted yet (its errors aren't cleared)
//   vitest     quiet run of the touched test projects (packages with tests, scripts/mapkit,
//              scripts/uikit); packages/shared touches every package's tests
//   rules      anything in content/ or scripts/: the user's standing rules as tests (RULES:
//              no churches or schools, lootable all or nothing, two filing cabinets a room,
//              every safe approved and one to a room,
//              a planned shop's closed-off floor solid,
//              prefabs written only through the guarded writer) and the content tests that
//              validate every item, gun and prefab. Left out when vitest runs them anyway.
//   loot       items, loot tables, blends, container kinds, maps, prefabs, enemies or the loot
//              scripts: scripts/loot-check.mjs, failing on its errors (its warnings are a report)
//   quests     quests, vendors, Calder's quest spots or the climb's scripts:
//              scripts/quest-climb.mjs --strict
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const all = args.includes('--all');
const planOnly = args.includes('--plan');
const baseAt = args.indexOf('--base');
const base = baseAt >= 0 ? args[baseAt + 1] : 'HEAD';
const filesAt = args.indexOf('--files');
const named = filesAt >= 0 ? args.slice(filesAt + 1).filter((a) => !a.startsWith('--')) : null;
const known = new Set(['--all', '--plan', '--base', '--files']);
const bad = args.filter(
  (a, i) =>
    !known.has(a) &&
    !(i === baseAt + 1 && baseAt >= 0) &&
    !(named && i > filesAt && !a.startsWith('--')),
);
if (bad.length || (baseAt >= 0 && !args[baseAt + 1]) || (named && !named.length)) {
  console.log(
    'usage: node scripts/check.mjs [--all] [--base <git ref>] [--files <path>…] [--plan]',
  );
  process.exit(1);
}

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });
const lines = (s) => s.split('\n').filter(Boolean);
const MAPS = readdirSync(resolve(ROOT, 'content/maps'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5));
const PACKAGES = readdirSync(resolve(ROOT, 'packages')).filter((p) =>
  existsSync(resolve(ROOT, 'packages', p, 'tsconfig.json')),
);
const TESTED = new Set(
  PACKAGES.filter((p) => existsSync(resolve(ROOT, 'packages', p, 'vitest.config.ts'))),
);

const changed = all
  ? []
  : named
    ? named.map((f) => f.replace(/^\.\//, ''))
    : [
        ...new Set([
          ...lines(git('diff', '--name-only', base)),
          ...lines(git('ls-files', '--others', '--exclude-standard')),
        ]),
      ];
const exists = (f) => existsSync(resolve(ROOT, f));

// ---- What the changes touch.
const maps = new Set();
const fakeMaps = new Set();
/** Maps whose worst view is drawn again against the budgets (draw-budget.mjs). */
const drawMaps = new Set();
/** Maps whose stairs are walked again (stair-walk.mjs). */
const stairMaps = new Set();
/** The client's build changed: its download is measured again (download-budget.mjs). */
let download = false;
const DOWNLOAD =
  /^packages\/(client|shared)\/|^content\/|^package(-lock)?\.json$|^scripts\/(perf-budgets\.json|download-budget\.mjs)$/;
/** What decides how a map is drawn: a change to one measures every map again. */
const DRAW_CHECK = [
  'scripts/draw-budget.mjs',
  'scripts/perf-budgets.json',
  'packages/client/src/render/map.ts',
  'packages/client/src/render/geometry.ts',
  'packages/client/src/render/face-cull.ts',
  'packages/client/src/render/light-bake.ts',
  'packages/client/src/render/prop-cull.ts',
];
const prefabs = new Set();
const typecheck = new Set();
const tests = new Set();

/** Prefab id → ids of the prefabs that place it, so a nested change reaches its maps. */
function prefabParents() {
  const dir = resolve(ROOT, 'content/prefabs');
  const parents = new Map();
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    const id = f.slice(0, -5);
    for (const m of readFileSync(resolve(dir, f), 'utf8').matchAll(/"prefab"\s*:\s*"([^"]+)"/g)) {
      if (!parents.has(m[1])) parents.set(m[1], new Set());
      parents.get(m[1]).add(id);
    }
  }
  return parents;
}

function mapsPlacing(ids) {
  const parents = prefabParents();
  const seen = new Set(ids);
  const todo = [...ids];
  while (todo.length)
    for (const p of parents.get(todo.pop()) ?? [])
      if (!seen.has(p)) {
        seen.add(p);
        todo.push(p);
      }
  const out = [];
  for (const m of MAPS) {
    const text = readFileSync(resolve(ROOT, 'content/maps', `${m}.json`), 'utf8');
    for (const hit of text.matchAll(/"prefab"\s*:\s*"([^"]+)"/g))
      if (seen.has(hit[1])) {
        out.push(m);
        break;
      }
  }
  return out;
}

/** The standing-rule tests in scripts/mapkit, and the shared content tests, as vitest filters. */
const RULES = ['standing-rules', 'loot-rules', 'filing-cabinets', 'safes', 'shop-plans'];
const CONTENT_TESTS = 'src/content/';
let rules = false;
/** Loot content or its scripts changed: loot-check's errors fail the run (its warnings don't). */
let loot = false;
const LOOT =
  /^content\/(items|loot-tables|loot-blends|loot-containers|maps|prefabs|enemies|vendors)\/|^scripts\/(loot-check|.*-loot\.mjs$|mapkit\/loot-)/;

/** What the quests' climb is judged from; loot changes are left to loot-check. */
const QUESTS =
  /^content\/(quests|vendors)\/|^scripts\/(quest-climb|calder-quests|mapkit\/quest-climb)\.mjs$/;

const OVERLAP_CHECK = [
  'scripts/map-overlaps.mjs',
  'scripts/mapkit/joins.mjs',
  'scripts/mapkit/placement.mjs',
  'scripts/mapkit/placement-keep.json',
  'packages/client/src/editor/overlap.ts',
];
const FAKE_CHECK = ['scripts/map-fake-cover.mjs', 'scripts/mapkit/fake-cover-keep.json'];
const ROOMS_CHECK = ['scripts/map-rooms.mjs', 'scripts/mapkit/rooms-keep.json'];

if (all) {
  MAPS.forEach((m) => (maps.add(m), fakeMaps.add(m)));
  PACKAGES.forEach((p) => typecheck.add(p));
  [...TESTED, 'mapkit', 'uikit'].forEach((p) => tests.add(p));
  loot = true;
  download = true;
} else {
  for (const f of changed) {
    const name = f.split('/').pop();
    let m;
    if ((m = f.match(/^content\/maps\/([^/]+)\.json$/))) {
      // a deleted map has nothing left to check (its gates would fail loading it)
      if (exists(f)) maps.add(m[1]);
    } else if ((m = f.match(/^content\/prefabs\/([^/]+)\.json$/)) && exists(f)) prefabs.add(m[1]);
    if (OVERLAP_CHECK.includes(f)) MAPS.forEach((x) => maps.add(x));
    if (FAKE_CHECK.includes(f) || ROOMS_CHECK.includes(f)) MAPS.forEach((x) => fakeMaps.add(x));
    if (f === 'scripts/stair-walk.mjs') MAPS.forEach((x) => stairMaps.add(x));
    if (DRAW_CHECK.includes(f)) MAPS.forEach((x) => drawMaps.add(x));
    if (DOWNLOAD.test(f)) download = true;
    if (f.startsWith('scripts/') && !f.includes('/', 'scripts/'.length)) {
      const map = MAPS.find((x) => name.startsWith(`${x}-`) || name === `gen-${x}.mjs`);
      if (map) maps.add(map);
    }
    if ((m = f.match(/^packages\/([^/]+)\//)) && PACKAGES.includes(m[1])) {
      const pkgs = m[1] === 'shared' ? PACKAGES : [m[1]];
      for (const p of pkgs) {
        typecheck.add(p);
        if (TESTED.has(p)) tests.add(p);
      }
    }
    if (f.startsWith('scripts/')) typecheck.add('shared');
    if (f.startsWith('content/') || f.startsWith('scripts/')) rules = true;
    if (LOOT.test(f)) loot = true;
    if (f.startsWith('scripts/mapkit/')) tests.add('mapkit');
    if (f.startsWith('scripts/uikit/')) tests.add('uikit');
    if (/^scripts\/tasks(-board)?\.mjs$/.test(f)) tests.add('tasks');
  }
  if (prefabs.size) mapsPlacing([...prefabs]).forEach((m) => maps.add(m));
  maps.forEach((m) => fakeMaps.add(m));
}
maps.forEach((m) => (drawMaps.add(m), stairMaps.add(m)));

// ---- The gates.
const node = process.execPath;
/** First lines worth showing from a failure: the ones matching `want`, else the tail. */
const pick = (want) => (out) => {
  const ls = lines(out).map((l) => l.trimEnd());
  const hit = want ? ls.filter((l) => want.test(l)) : [];
  return (hit.length ? hit : ls.slice(-5)).slice(0, 5);
};
const gates = [];
const gate = (name, target, cmd, cmdArgs, more = {}) =>
  gates.push({ name, target, cmd, args: cmdArgs, judge: null, show: pick(null), ...more });

gate('index', 'scripts/INDEX.md', node, ['scripts/index.mjs', '--check']);
if (all || changed.length) {
  gate('docs', 'docs-check', node, ['scripts/docs-check.mjs', '--quiet'], { show: pick(/^ERR/) });
  const scope = new Set(changed);
  gate(
    'spelling',
    all ? 'every file' : 'changed files',
    node,
    ['scripts/american-spelling.mjs', '--dry'],
    {
      judge: (code, out) => {
        const hits = lines(out)
          .map((l) => l.match(/^would change (.+)$|^rename (.+) →/))
          .filter(Boolean)
          .map((m) => m[1] ?? m[2])
          .filter((f) => !f.startsWith('spellings') && !/^\d/.test(f) && (all || scope.has(f)));
        return {
          ok: code === 0 && !hits.length,
          detail: hits.slice(0, 5).map((f) => `British spelling in ${f}`),
        };
      },
    },
  );
}
for (const m of [...maps].sort())
  gate('overlaps', m, node, ['scripts/map-overlaps.mjs', m, '--limit', '5']);
for (const m of [...stairMaps].sort())
  gate('stairs', m, node, ['scripts/stair-walk.mjs', m], { show: pick(/on air|Error/) });
for (const m of [...fakeMaps].sort())
  gate('fake-cover', m, node, ['scripts/map-fake-cover.mjs', m], {
    judge: (code, out) => {
      const sum = lines(out).find((l) => l.startsWith(`${m}:`)) ?? lines(out).at(-1) ?? '';
      return { ok: code === 0, note: !/no fake cover/.test(sum), detail: [sum] };
    },
  });
for (const m of [...fakeMaps].sort())
  gate('rooms', m, node, ['scripts/map-rooms.mjs', m], {
    judge: (code, out) => {
      const sum = lines(out).find((l) => l.startsWith(`${m}:`)) ?? lines(out).at(-1) ?? '';
      return { ok: code === 0, note: !/no room breaks/.test(sum), detail: [sum] };
    },
  });
for (const m of [...drawMaps].sort())
  gate('draws', m, node, ['scripts/draw-budget.mjs', m], {
    show: pick(/OVER|heaviest|Error/),
    // measured without its bake (stale after a change), which undercounts: bake, then check
    judge: (code, out) => {
      const stale = /no current bake/.test(out);
      return {
        ok: code === 0,
        note: stale,
        // a failure shows the report's own lines (show)
        detail:
          code !== 0
            ? undefined
            : stale
              ? [`no current bake: node scripts/light-bake.mjs ${m}`]
              : [],
      };
    },
  });
if (download)
  gate('download', 'client build', node, ['scripts/download-budget.mjs'], {
    show: pick(/OVER|largest files|failed/),
  });
if (prefabs.size)
  gate('flicker', [...prefabs].sort().join(' '), node, [
    'scripts/prefab-flicker.mjs',
    ...[...prefabs].sort(),
  ]);
// prefab-flicker meets only boxes and cylinders; a prefab built from hulls (the woods kit)
// gets the coplanar check, which meets every hull face
const hulled = [...prefabs]
  .filter((id) =>
    /"type"\s*:\s*"hull"/.test(
      readFileSync(resolve(ROOT, 'content/prefabs', `${id}.json`), 'utf8'),
    ),
  )
  .sort();
if (hulled.length)
  gate('coplanar', hulled.join(' '), node, [
    'scripts/coplanar-faces.mjs',
    ...hulled.flatMap((id) => ['--prefab', id]),
  ]);
if (prefabs.size)
  gate('detached', [...prefabs].sort().join(' '), node, [
    'scripts/prefab-detached.mjs',
    ...[...prefabs].sort(),
  ]);
const TSC = resolve(ROOT, 'node_modules/.bin/tsc');
for (const p of PACKAGES.filter((x) => typecheck.has(x)))
  gate('typecheck', p, TSC, ['-p', `packages/${p}`, '--pretty', 'false'], {
    show: pick(/error TS/),
  });
if (all || changed.some((f) => f.startsWith('e2e/')))
  gate('typecheck', 'e2e', TSC, ['-p', 'e2e', '--pretty', 'false'], { show: pick(/error TS/) });
{
  const linted = changed.filter((f) => /^(packages|e2e)\/.+\.tsx?$/.test(f) && exists(f));
  const every = all || changed.includes('eslint.config.js');
  if (every || linted.length)
    gate(
      'lint',
      every ? 'packages' : `${linted.length} files`,
      resolve(ROOT, 'node_modules/.bin/eslint'),
      ['--no-warn-ignored', ...(every ? ['packages'] : linted)],
      { show: pick(/ error /) },
    );
}
if (tests.size) {
  const projects = [...tests].sort();
  gate(
    'vitest',
    projects.join(' '),
    resolve(ROOT, 'node_modules/.bin/vitest'),
    ['run', ...projects.flatMap((p) => ['--project', p]), '--reporter=dot'],
    { show: pick(/FAIL|Error:/) },
  );
}

if (rules && !(tests.has('mapkit') && tests.has('shared')))
  gate(
    'rules',
    'standing rules, content',
    resolve(ROOT, 'node_modules/.bin/vitest'),
    [
      'run',
      '--project',
      'mapkit',
      '--project',
      'shared',
      ...RULES,
      CONTENT_TESTS,
      '--reporter=dot',
    ],
    { show: pick(/FAIL|Error:|AssertionError|^\s+[-+] /) },
  );

if (loot)
  gate('loot', 'loot-check', node, ['scripts/loot-check.mjs'], {
    show: pick(/^errors|^ {2}\S|^ {4}\S/),
  });

if (all || changed.some((f) => QUESTS.test(f)))
  gate('quests', 'quest-climb', node, ['scripts/quest-climb.mjs', '--strict'], {
    show: pick(/TOO LONG|^shape|takes \d|used from outside|^ {2}\S+: /),
  });

if (planOnly) {
  console.log(all ? 'every gate (--all)' : `${changed.length} changed files`);
  for (const g of gates) console.log(`  ${g.name.padEnd(10)} ${g.target}`);
  process.exit(0);
}

// ---- Run them, the slow ones first, a few at a time.
const SLOW = { typecheck: 3, vitest: 3, overlaps: 2, draws: 2, lint: 1 };
const queue = [...gates].sort((a, b) => (SLOW[b.name] ?? 0) - (SLOW[a.name] ?? 0));
// Two at a time: several sessions run checks at once on an 8 GB Mac, and more filled memory.
const width = Math.min(2, availableParallelism());
// One of the Mac's shared heavy-work slots for the whole check; the gates inherit it.
await (await import('./heavy-slot.mjs')).heavySlot('check');
console.log(
  `check: ${all ? 'everything' : `${changed.length} changed files`}, ${gates.length} gates…`,
);

function run(g) {
  return new Promise((done) => {
    const t0 = Date.now();
    let out = '';
    const child = spawn(g.cmd, g.args, {
      cwd: ROOT,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    });
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('error', (e) => (out += String(e)));
    child.on('close', (code) => {
      const r = g.judge ? g.judge(code ?? 1, out) : { ok: code === 0 };
      g.ok = r.ok;
      g.note = r.note;
      g.detail = r.ok && !r.note ? [] : (r.detail ?? g.show(out));
      g.secs = (Date.now() - t0) / 1000;
      done();
    });
  });
}
await Promise.all(
  Array.from({ length: width }, async () => {
    while (queue.length) await run(queue.shift());
  }),
);

// ---- One table.
const cell = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s.padEnd(n));
const tw = Math.min(28, Math.max(6, ...gates.map((g) => g.target.length)));
console.log(`\n${'gate'.padEnd(10)}  ${'target'.padEnd(tw)}  result  time`);
for (const g of gates) {
  const result = !g.ok ? 'FAIL' : g.note ? 'note' : 'pass';
  console.log(
    `${g.name.padEnd(10)}  ${cell(g.target, tw)}  ${result.padEnd(6)}  ${g.secs.toFixed(0).padStart(3)}s`,
  );
  for (const d of g.detail) console.log(`${' '.repeat(12)}${d.slice(0, 140)}`);
}
const failed = gates.filter((g) => !g.ok);
console.log(
  failed.length
    ? `\n${failed.length} of ${gates.length} gates failed`
    : `\nall ${gates.length} gates passed`,
);
process.exit(failed.length ? 1 : 0);
