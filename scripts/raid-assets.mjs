// Builds the raid server's assets (packages/raid, docs/coop.md C14): for each raid that runs
// on the server, its map cut down to what the sim reads and its nav bake, and the validated
// content the raid rolls from. All gzipped, so the Durable Object only unzips and parses.
// A map is rebuilt only when it, the prefabs or the nav bake's version changed.
// Usage: node scripts/raid-assets.mjs   [--deploy]   (run by the raid package's dev and deploy)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { draftMapIds } from '../packages/client/draft-maps.mjs';
import { importTs, SHARED } from './mapkit/import-ts.mjs';
import { sharedBuild } from './shared-build.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'packages/raid/assets');
mkdirSync(OUT, { recursive: true });
// The rebuild stamps stay here: Cloudflare reads the ignore list from inside the assets folder.
writeFileSync(resolve(OUT, '.assetsignore'), '*.stamp\n');

/** Every JSON file in a content folder, keyed by its path as the loaders expect. */
function readDir(dir) {
  const files = {};
  for (const f of readdirSync(resolve(ROOT, 'content', dir)).sort())
    if (f.endsWith('.json'))
      files[`content/${dir}/${f}`] = JSON.parse(
        readFileSync(resolve(ROOT, 'content', dir, f), 'utf8'),
      );
  return files;
}

const hash = (...parts) => {
  const h = createHash('sha256');
  for (const p of parts) h.update(typeof p === 'string' ? p : JSON.stringify(p));
  return h.digest('hex').slice(0, 16);
};

function write(name, text) {
  const gz = gzipSync(Buffer.from(text), { level: 9 });
  writeFileSync(resolve(OUT, name), gz);
  return `${name} ${(gz.length / 1e6).toFixed(2)} MB`;
}

const lib = await importTs([SHARED]);
const raids = lib.loadById(lib.RAID_FORMAT, readDir('raids'));
// A deploy leaves out the draft maps, as the client's build does; dev has them.
const drafts = process.argv.includes('--deploy') ? draftMapIds() : new Set();
const maps = [
  ...new Set([...raids.values()].filter((r) => !r.offline && !drafts.has(r.map)).map((r) => r.map)),
];
// What an earlier run left of a map no longer wanted isn't uploaded.
for (const f of readdirSync(OUT)) {
  const id = /^(.+?)(?:-map\.dat|-nav\.dat|\.stamp)$/.exec(f)?.[1];
  if (id && id !== 'content' && !maps.includes(id)) rmSync(resolve(OUT, f));
}
const prefabFiles = readDir('prefabs');
const prefabs = lib.loadById(lib.PREFAB_FORMAT, prefabFiles);
const done = [];

for (const id of maps) {
  const path = `content/maps/${id}.json`;
  const file = JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));
  const stamp = hash(file, prefabFiles, String(lib.NAV_BAKE_VERSION), lib.SIM_KEYS);
  const stampFile = resolve(OUT, `${id}.stamp`);
  if (existsSync(stampFile) && readFileSync(stampFile, 'utf8') === stamp) continue;
  const t0 = performance.now();
  const map = lib.loadById(lib.MAP_FORMAT, { [path]: file }).get(id);
  const { sim, nav } = lib.prepMap(map, prefabs);
  // Typed arrays go as plain arrays: the world takes either.
  const json = JSON.stringify(sim, (_k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v));
  done.push(write(`${id}-map.dat`, json));
  writeFileSync(resolve(OUT, `${id}-nav.dat`), gzipSync(Buffer.from(nav), { level: 9 }));
  writeFileSync(stampFile, stamp);
  done.push(`${id} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

// The content, validated here so the server never meets a bad file: [id, def] entries.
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
lib.checkItems(new Map(content.items));
lib.checkLootBlends(new Map(content.lootBlends), new Map(content.lootTables));
const text = JSON.stringify(content);
const contentStamp = resolve(OUT, 'content.stamp');
if (!existsSync(contentStamp) || readFileSync(contentStamp, 'utf8') !== hash(text)) {
  done.push(write('content.dat', text));
  writeFileSync(contentStamp, hash(text));
}
// The shared code this Worker is built from, for telling an older client to reload (C30).
writeFileSync(resolve(OUT, 'build.txt'), sharedBuild());
console.log(`[raid assets] ${done.length ? done.join(', ') : 'up to date'}`);
