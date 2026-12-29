// Runs the command it's given (wrangler dev) and, whenever content/ changes, rebuilds the
// server's content bundle and the raid server's assets (scripts/raid-assets.mjs: each raid's
// map, its nav bake and the content it rolls from), so neither checks raids against stale
// items or a stale map. Wrangler reloads when the bundle changes; a raid started after the
// assets are rebuilt runs on the new map.
import { spawn } from 'node:child_process';
import { readdirSync, statSync, utimesSync, watch } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import bundleContent from './bundle-content.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const content = join(here, '../content');
const SETTLE_MS = 200;
/** A generator writes a map, then its raid and notes: wait for it to finish. */
const ASSETS_SETTLE_MS = 1500;

// A save can fire several events, and can catch a file half written. A bad file keeps the
// last good bundle until the next save.
let timer;
let assetsTimer;
watch(content, { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      bundleContent();
      console.log('[content] rebundled');
    } catch (error) {
      console.error(`[content] kept the last bundle: ${error.message}`);
    }
  }, SETTLE_MS);
  clearTimeout(assetsTimer);
  assetsTimer = setTimeout(rebuildAssets, ASSETS_SETTLE_MS);
});

// One build at a time: a change during a build runs one more after it. raid-assets rebuilds
// only the maps whose files changed, and a failed build leaves the last assets in place.
let building = false;
let again = false;
function rebuildAssets() {
  if (building) {
    again = true;
    return;
  }
  building = true;
  const run = spawn(process.execPath, [join(here, 'raid-assets.mjs')], { stdio: 'inherit' });
  run.on('exit', (code) => {
    if (code !== 0) console.error(`[raid assets] build failed (${code}): kept the last assets`);
    building = false;
    if (again) {
      again = false;
      rebuildAssets();
    }
  });
}

// Any other wrangler command run in these packages (a deploy) deletes build folders over a day
// old, this server's among them: every rebuild then fails and it goes on serving old code and
// content. So the folders made since this server started are kept looking new.
const started = Date.now();
const KEEP_FRESH_MS = 60 * 60 * 1000;
function keepBuildFolders() {
  for (const pkg of ['server', 'raid']) {
    const tmp = join(here, '../packages', pkg, '.wrangler/tmp');
    try {
      for (const name of readdirSync(tmp)) {
        const dir = join(tmp, name);
        if (statSync(dir).birthtimeMs >= started) utimesSync(dir, new Date(), new Date());
      }
    } catch {
      // No folder yet, or one removed as we looked: the next pass gets the rest.
    }
  }
}
setInterval(keepBuildFolders, KEEP_FRESH_MS).unref();

const [command, ...args] = process.argv.slice(2);
const child = spawn(command, args, { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 1));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
