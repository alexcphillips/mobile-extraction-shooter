// The map index, made at build time: what the menu shows of every map without fetching one.
// The client used to work these out from every raid's map in the menu, which meant fetching
// and compiling them all; maps are fetched one at a time now (src/content.ts → ensureMap), so
// the index comes as a small script of its own, `virtual:map-index`, made here from the same
// code and content the build ships:
// - hotspots: where each item is found, by map (the item details' Source panel;
//   shared/content/item-hotspots.ts);
// - rates: the items a raid on each map rolls (the deploy screen's loot; shared/loot-rates.ts);
// - overviews: each map from above, for the deploy screen: its zones, floors and squads, and a
//   picture of each floor (overview-picture.mjs), a file of its own fetched when it's shown.
// In dev it's made on the first ask, and again after a content or shared-code change.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importTs, SHARED } from '../../scripts/mapkit/import-ts.mjs';
import { draftMapIds } from './draft-maps.mjs';
import { overviewPicture } from './overview-picture.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CONTENT = resolve(ROOT, 'content');
const ID = 'virtual:map-index';
const LAYERS = 'packages/client/src/ui/map-layers.ts';

const readDir = (dir) => {
  const files = {};
  for (const f of readdirSync(resolve(CONTENT, dir)))
    if (f.endsWith('.json'))
      files[`content/${dir}/${f}`] = JSON.parse(readFileSync(resolve(CONTENT, dir, f), 'utf8'));
  return files;
};

/**
 * The index over every raid a player can pick, as the menu lists them. The overviews have the
 * dev raids' maps too (the menu lists those for an admin), but not the draft ones' in a build.
 * `drawings` are the overviews' floors, ready to be drawn, by the picture's name.
 */
export async function mapIndexData({ drafts = true } = {}) {
  const lib = await importTs([SHARED, LAYERS]);
  const maps = lib.loadById(lib.MAP_FORMAT, readDir('maps'));
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, readDir('prefabs'));
  const items = lib.loadById(lib.ITEM_FORMAT, readDir('items'));
  const lootTables = lib.loadById(lib.LOOT_TABLE_FORMAT, readDir('loot-tables'));
  const lootContainers = lib.loadById(lib.LOOT_CONTAINER_FORMAT, readDir('loot-containers'));
  const lootBlends = lib.loadById(lib.LOOT_BLEND_FORMAT, readDir('loot-blends'));
  const online = [...lib.loadById(lib.RAID_FORMAT, readDir('raids')).values()].filter(
    (r) => !r.offline,
  );
  const raids = online.filter((r) => !r.dev);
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
  const overviews = [];
  const drawings = new Map();
  const left = new Set(drafts ? [] : draftMapIds());
  for (const id of new Set(online.map((r) => r.map))) {
    if (left.has(id)) continue;
    let map = compiled.get(id);
    if (!map)
      try {
        map = lib.compileMap(maps.get(id), prefabs);
      } catch (err) {
        // a dev raid's map, half built: the players' maps don't wait for it
        console.warn(`map index: no overview of "${id}": ${err.message}`);
        continue;
      }
    // without floors it's seen from above, which mapLayers calls floor -1
    const floors = map.floors?.length ? [...map.floors.keys()] : [-1];
    const layers = floors.map((i) => lib.mapLayers(map, i));
    const pictures = floors.map((i) => `${id}${i < 0 ? '' : `-${i}`}`);
    pictures.forEach((name, i) => drawings.set(name, layers[i]));
    const { minX: x, minZ: z, w, h, base } = layers[0];
    overviews.push([
      id,
      {
        name: map.name,
        squads: map.pmcs?.squads ?? null,
        ...(map.floors && { floors: map.floors }),
        zones: map.zones,
        frame: { x, z, w, h },
        ground: base.ground,
        pictures,
      },
    ]);
  }
  return { index: { hotspots: [...hotspots], rates, overviews }, drawings };
}

export function mapIndex() {
  let building = false;
  /** Dev: the floors the index last made names, each drawn when it's first asked for. */
  let drawings = new Map();
  return {
    name: 'mes-map-index',
    configResolved(config) {
      building = config.command === 'build';
    },
    resolveId(id) {
      return id === ID ? `\0${ID}` : null;
    },
    async load(id) {
      if (id !== `\0${ID}`) return null;
      const made = await mapIndexData({ drafts: !building });
      if (!building) {
        drawings = made.drawings;
        for (const [, o] of made.index.overviews)
          o.pictures = o.pictures.map((name) => `overview/${name}.png`);
      } else {
        // named by what they hold, as the build's other files are
        for (const [, o] of made.index.overviews)
          o.pictures = o.pictures.map((name) => {
            const source = overviewPicture(made.drawings.get(name));
            const hash = createHash('sha256').update(source).digest('hex').slice(0, 8);
            const fileName = `assets/overview-${name}-${hash}.png`;
            this.emitFile({ type: 'asset', fileName, source });
            return fileName;
          });
      }
      return `export default ${JSON.stringify(made.index)};`;
    },
    configureServer(server) {
      server.middlewares.use('/overview', (req, res, next) => {
        const name = /^\/([a-z0-9-]+)\.png(?:\?.*)?$/.exec(req.url ?? '')?.[1];
        const drawn = name && drawings.get(name);
        if (!drawn) return next();
        // kept once drawn: a picture takes a second
        if (!Buffer.isBuffer(drawn)) drawings.set(name, overviewPicture(drawn));
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'no-store');
        res.end(drawings.get(name));
      });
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
