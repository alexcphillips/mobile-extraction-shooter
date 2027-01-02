// The client's download against the phone budgets (PF-3): a production build (vite build,
// into node_modules/.cache, so packages/client/dist is left alone) gzipped file by file, and
// each map's JSON gzipped, against scripts/perf-budgets.json. The download is what a player
// fetches before a raid on the heaviest map: the app (every file but the maps' own) and that
// one map's JSON script and light and nav bakes, which are fetched when the map is first
// needed (no service worker precaches them). check.mjs runs it when the client, the shared code, content or
// the dependencies change; exits 1 when over, listing the largest files.
//
//   node scripts/download-budget.mjs
//
// The light bakes in packages/client/public/light count as they are on disk: a map changed
// since its bake has a stale one there (scripts/light-bake.mjs). perf-report.mjs prints the same
// numbers beside the browser's.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(import.meta.dirname, '..');
const budgets = JSON.parse(readFileSync(resolve(ROOT, 'scripts/perf-budgets.json'), 'utf8'));
const OUT = resolve(ROOT, 'node_modules/.cache/download-budget');
const gz = (buf) => gzipSync(buf, { level: 9 }).length;
const MB = 1048576;

rmSync(OUT, { recursive: true, force: true });
try {
  execFileSync('npx', ['vite', 'build', '--outDir', OUT, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: resolve(ROOT, 'packages/client'),
    stdio: ['ignore', 'ignore', 'pipe'],
  });
} catch (e) {
  console.log(
    `the build failed: ${String(e.stderr ?? e.message)
      .trim()
      .split('\n')
      .slice(-3)
      .join(' ')}`,
  );
  process.exit(1);
}
const files = [];
const walk = (d) => {
  for (const f of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, f.name);
    if (f.isDirectory()) walk(p);
    else {
      const buf = readFileSync(p);
      // already gzipped (the light bakes) as it is
      const packed = buf[0] === 0x1f && buf[1] === 0x8b ? buf.length : gz(buf);
      files.push({ file: p.slice(OUT.length + 1), gz: packed });
    }
  }
};
walk(OUT);
rmSync(OUT, { recursive: true, force: true });
files.sort((a, b) => b.gz - a.gz);
/** A map's own files: fetched by its raid, not with the app. */
const mapOf = (f) =>
  f.file.match(/^(?:light|nav)\/([^/]+)\.bin$/)?.[1] ??
  // the map's JSON, a script named for it (packages/client/vite.config.ts)
  f.file.match(/^assets\/map-(.+)-[\w-]{8}\.js$/)?.[1] ??
  // its pictures on the deploy screen, one a floor (packages/client/map-index.mjs)
  f.file.match(/^assets\/overview-(.+?)(?:-\d+)?-[0-9a-f]{8}\.png$/)?.[1] ??
  null;
const app = files.filter((f) => !mapOf(f)).reduce((n, f) => n + f.gz, 0) / MB;
const byMap = new Map();
for (const f of files) if (mapOf(f)) byMap.set(mapOf(f), (byMap.get(mapOf(f)) ?? 0) + f.gz / MB);
const [heavy, raid] = [...byMap].sort((a, b) => b[1] - a[1])[0] ?? ['none', 0];
const total = app + raid;
const script = files.find((f) => f.file.endsWith('.js'));
const maps = readdirSync(resolve(ROOT, 'content/maps'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({
    id: f.slice(0, -5),
    kb: gz(readFileSync(resolve(ROOT, 'content/maps', f))) / 1024,
  }))
  .sort((a, b) => b.kb - a.kb);

const rows = [
  [
    'download, MB gz',
    total,
    budgets.downloadGzMB,
    `${total.toFixed(2)} (app ${app.toFixed(2)}, ${heavy}'s map and bakes ${raid.toFixed(2)})`,
  ],
  [
    'largest script, MB gz',
    script.gz / MB,
    budgets.largestScriptGzMB,
    `${(script.gz / MB).toFixed(2)} (${script.file})`,
  ],
  ...maps.map((m) => [`map ${m.id} JSON, KB gz`, m.kb, budgets.mapJsonGzKB, m.kb.toFixed(0)]),
];
let over = false;
for (const [name, v, max, shown] of rows) {
  over ||= v > max;
  console.log(`${name.padEnd(26)} ${shown} / ${max} ${v > max ? 'OVER' : 'ok'}`);
}
if (over)
  console.log(
    `largest files: ${files
      .slice(0, 5)
      .map((f) => `${f.file} ${(f.gz / 1024).toFixed(0)} KB`)
      .join('; ')}`,
  );
process.exit(over ? 1 : 0);
