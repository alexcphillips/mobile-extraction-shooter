// The fingerprint of the shared game code (packages/shared/src, tests left out): what a
// client and the raid server must agree on to play together (docs/coop.md C30). The client
// is built with it (packages/client/vite.config.ts) and the raid server carries it among
// its assets (raid-assets.mjs writes build.txt); a client whose fingerprint differs from
// the raid server's is told to reload. So after a change to shared code, deploy both.
// Usage: node scripts/shared-build.mjs   (prints it)
//        node scripts/shared-build.mjs --deployed   (the raid package's postdeploy: notes
//        the fingerprint just deployed, packages/raid/.deployed-build, which prod-check
//        holds the next client build to)
import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SRC = resolve(import.meta.dirname, '../packages/shared/src');

/** Every source file under a folder, tests and test fixtures left out, in a fixed order. */
function files(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : 1,
  )) {
    const path = resolve(dir, e.name);
    if (e.isDirectory()) files(path, out);
    else if (
      e.name.endsWith('.ts') &&
      !e.name.endsWith('.test.ts') &&
      !/^(test-|checkpoint-(fixtures|scenario))/.test(e.name)
    )
      out.push(path);
  }
  return out;
}

/** @returns {string} twelve hex digits */
export function sharedBuild() {
  const h = createHash('sha256');
  for (const f of files(SRC)) {
    h.update(f.slice(SRC.length));
    h.update('\0');
    h.update(readFileSync(f));
    h.update('\0');
  }
  return h.digest('hex').slice(0, 12);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--deployed')) {
    // What was uploaded, not what the tree holds now.
    const raid = resolve(import.meta.dirname, '../packages/raid');
    copyFileSync(resolve(raid, 'assets/build.txt'), resolve(raid, '.deployed-build'));
    console.log(
      `raid server deployed from shared code ${readFileSync(resolve(raid, '.deployed-build'), 'utf8')}`,
    );
  } else console.log(sharedBuild());
}
