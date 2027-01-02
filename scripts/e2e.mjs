// End-to-end tests: real browsers playing the real game (client, API Worker, raid server,
// database) on servers of their own, so a running `npm run dev` and its data are never touched
// (docs/features/end-to-end-tests.md).
// Usage: npm run e2e [-- <playwright args>]   e.g. npm run e2e -- raid-round-trip --headed
// Each run gets free ports and an empty database in .wrangler/e2e/<pid>, deleted when it ends.
// A failed test leaves a trace, a video and a screenshot in e2e/.results.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { heavySlot } from './heavy-slot.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const RUNS = resolve(ROOT, '.wrangler/e2e');
const SERVER = resolve(ROOT, 'packages/server');
const WRANGLER = resolve(ROOT, 'node_modules/wrangler/bin/wrangler.js');

const freePort = () =>
  new Promise((done, fail) => {
    const s = createServer();
    s.once('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => done(port));
    });
  });

/** Runs node on a script; its output is shown only if it fails, unless `show`. */
const run = (args, { cwd = ROOT, env = process.env, show = false } = {}) =>
  new Promise((done, fail) => {
    const child = spawn(process.execPath, args, { cwd, env, stdio: show ? 'inherit' : 'pipe' });
    let out = '';
    child.stdout?.on('data', (d) => (out += d));
    child.stderr?.on('data', (d) => (out += d));
    child.on('error', fail);
    child.on('exit', (code) =>
      show || code === 0 ? done(code ?? 1) : fail(new Error(`${args[0]} failed:\n${out}`)),
    );
  });

/** Folders left by runs that were killed before they could tidy up. */
function clearDeadRuns() {
  if (!existsSync(RUNS)) return;
  for (const name of readdirSync(RUNS)) {
    if (!/^\d+$/.test(name)) continue;
    try {
      process.kill(Number(name), 0);
    } catch (err) {
      if (err.code === 'ESRCH') rmSync(resolve(RUNS, name), { recursive: true, force: true });
    }
  }
}

await heavySlot('e2e');
clearDeadRuns();
const dir = resolve(RUNS, String(process.pid));
mkdirSync(dir, { recursive: true });
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
// The Worker won't start without the folder it serves the built client from.
mkdirSync(resolve(ROOT, 'packages/client/dist'), { recursive: true });

const [web, api, inspector] = await Promise.all([freePort(), freePort(), freePort()]);
const env = {
  ...process.env,
  E2E_DIR: dir,
  E2E_WEB_PORT: String(web),
  E2E_API_PORT: String(api),
  E2E_INSPECTOR_PORT: String(inspector),
  // Wrangler's list of running Workers: its own, or `npm run dev`'s, which have the same
  // names, could be found in its place.
  WRANGLER_REGISTRY_PATH: resolve(dir, 'registry'),
  WRANGLER_SEND_METRICS: 'false',
};
await Promise.all([
  run(['scripts/bundle-content.mjs']),
  run(['scripts/raid-assets.mjs']),
  run([WRANGLER, 'd1', 'migrations', 'apply', 'mes', '--local', '--persist-to', dir], {
    cwd: SERVER,
    env: { ...env, CI: '1' },
  }),
]);
process.exitCode = await run(
  ['node_modules/playwright/cli.js', 'test', '-c', 'e2e', ...process.argv.slice(2)],
  { env, show: true },
);
