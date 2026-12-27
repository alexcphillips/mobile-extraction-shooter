// Spike prep: everything the Durable Object needs to run a raid, made ahead of time in Node
// so the DO only parses JSON. Writes public/<map>.map.json.gz, public/<map>.nav.bin.gz and
// public/content.json.gz (already validated: maps as [id, def] entries).
// Usage: node prep.mjs [map]   (run from the repo root's node 22)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { importTs, SHARED } from '../mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(import.meta.dirname, 'public');
const mapId = process.argv[2] ?? 'calder';
mkdirSync(OUT, { recursive: true });

const readDir = (dir) => {
  const files = {};
  for (const f of readdirSync(resolve(ROOT, 'content', dir)))
    if (f.endsWith('.json'))
      files[`content/${dir}/${f}`] = JSON.parse(
        readFileSync(resolve(ROOT, 'content', dir, f), 'utf8'),
      );
  return files;
};

const lib = await importTs([SHARED]);
const t0 = performance.now();
const prefabs = lib.loadById(lib.PREFAB_FORMAT, readDir('prefabs'));
const maps = lib.loadById(lib.MAP_FORMAT, {
  [`content/maps/${mapId}.json`]: JSON.parse(
    readFileSync(resolve(ROOT, 'content/maps', `${mapId}.json`), 'utf8'),
  ),
});
const compiled = lib.compileMap(maps.get(mapId), prefabs);
const t1 = performance.now();
const world = new lib.CollisionWorld(compiled.world);
const nav = new lib.NavGrid(world);
const t2 = performance.now();
const bake = lib.bakeNav(nav, lib.worldFingerprint(compiled.world));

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

const write = (name, data) => {
  const gz = gzipSync(data, { level: 9 });
  writeFileSync(resolve(OUT, name), gz);
  return `${name} ${(data.length / 1e6).toFixed(1)} MB raw, ${(gz.length / 1e6).toFixed(2)} MB gz`;
};
console.log(
  `compile ${(t1 - t0).toFixed(0)} ms, live nav build ${(t2 - t1).toFixed(0)} ms (${nav.nodeCount} nodes)`,
);
// Only what the sim reads (grep of map.* in shared/sim and nav): no shapes or looks.
const SIM_KEYS = [
  'id',
  'world',
  'markers',
  'zones',
  'movers',
  'doors',
  'glass',
  'patrols',
  'pmcs',
  'rotatingExtractions',
  'scavStartShare',
  'scavPerSlot',
  'lootGroups',
  'hearingScale',
  'enemyClearance',
];
const simMap = Object.fromEntries(
  SIM_KEYS.filter((k) => k in compiled).map((k) => [k, compiled[k]]),
);
console.log(
  write(
    `${mapId}-map.dat`,
    Buffer.from(JSON.stringify(simMap, (_k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v))),
  ),
);
console.log(write(`${mapId}-nav.dat`, Buffer.from(bake)));
console.log(write('content.dat', Buffer.from(JSON.stringify(content))));
