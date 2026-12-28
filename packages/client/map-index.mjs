// The map index, made at build time: what the menu shows of every map without fetching one.
// The client used to work these out from every raid's map in the menu, which meant fetching
// and compiling them all; maps are fetched one at a time now (src/content.ts → ensureMap), so
// the index comes as a small script of its own, `virtual:map-index`, made here from the same
// code and content the build ships:
// - hotspots: where each item is found, by map (the item details' Source panel;
//   shared/content/item-hotspots.ts);
// - rates: the items a raid on each map rolls (the deploy screen's loot; shared/loot-rates.ts).
// In dev it's made on the first ask, and again after a content or shared-code change.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importTs, SHARED } from '../../scripts/mapkit/import-ts.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CONTENT = resolve(ROOT, 'content');
const ID = 'virtual:map-index';

const readDir = (dir) => {
  const files = {};
  for (const f of readdirSync(resolve(CONTENT, dir)))
    if (f.endsWith('.json'))
      files[`content/${dir}/${f}`] = JSON.parse(readFileSync(resolve(CONTENT, dir, f), 'utf8'));
  return files;
};

/** The index over every raid a player can pick, as the menu lists them. */
export async function mapIndexData() {
  const lib = await importTs([SHARED]);
  const maps = lib.loadById(lib.MAP_FORMAT, readDir('maps'));
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, readDir('prefabs'));
  const items = lib.loadById(lib.ITEM_FORMAT, readDir('items'));
  const lootTables = lib.loadById(lib.LOOT_TABLE_FORMAT, readDir('loot-tables'));
  const lootContainers = lib.loadById(lib.LOOT_CONTAINER_FORMAT, readDir('loot-containers'));
  const lootBlends = lib.loadById(lib.LOOT_BLEND_FORMAT, readDir('loot-blends'));
  const raids = [...lib.loadById(lib.RAID_FORMAT, readDir('raids')).values()].filter(
    (r) => !r.offline && !r.dev,
  );
  const compiled = new Map();
  for (const r of raids)
    if (!compiled.has(r.map)) compiled.set(r.map, lib.compileMap(maps.get(r.map), prefabs));
  const hotspots = lib.hotspotIndex({
    items,
    lootTables,
    lootContainers,
    lootBlends,
    maps: raids.map((r) => {
      const { markers, lootGroups } = compiled.get(r.map);
      return { id: r.map, name: r.name, markers, lootGroups };
    }),
  });
  const rates = [...compiled].map(([id, map]) => [
    id,
    [...lib.mapItemRates(map, items, lootContainers, lootBlends, lootTables)],
  ]);
  return { hotspots: [...hotspots], rates };
}

export function mapIndex() {
  return {
    name: 'mes-map-index',
    resolveId(id) {
      return id === ID ? `\0${ID}` : null;
    },
    async load(id) {
      if (id !== `\0${ID}`) return null;
      return `export default ${JSON.stringify(await mapIndexData())};`;
    },
    // Dev: made again after a change to what it's made from.
    handleHotUpdate({ file, server }) {
      if (!file.startsWith(CONTENT) && !file.startsWith(resolve(ROOT, 'packages/shared/src')))
        return;
      const mod = server.moduleGraph.getModuleById(`\0${ID}`);
      if (mod) server.moduleGraph.invalidateModule(mod);
    },
  };
}
