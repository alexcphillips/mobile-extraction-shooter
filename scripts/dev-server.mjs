// Runs the command it's given (wrangler dev) and, whenever content/ changes, rebuilds the
// server's content bundle and the raid server's assets (scripts/raid-assets.mjs: each raid's
// map, its nav bake and the content it rolls from), so neither checks raids against stale
// items or a stale map. Wrangler reloads when the bundle changes; a raid started after the
// assets are rebuilt runs on the new map.
import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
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

const [command, ...args] = process.argv.slice(2);
const child = spawn(command, args, { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 1));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
