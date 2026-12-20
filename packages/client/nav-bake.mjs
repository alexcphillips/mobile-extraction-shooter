// Nav bakes (PT-17): each map's nav grid built ahead of the raid, so a phone doesn't spend
// seconds on it at load. The build writes `nav/<map>.bin` (gzipped) for every map in
// content/maps, from the code it ships with. In dev, GET /nav/<map>.bin bakes the map as it
// is on disk with the current code, kept in memory until either changes. The client checks
// the world's fingerprint and builds live if the bake isn't for its world
// (src/nav-load.ts), so a missing or stale bake only costs time.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { importTs, SHARED } from '../../scripts/mapkit/import-ts.mjs';
import { draftMapIds } from './draft-maps.mjs';

const CONTENT = resolve(dirname(fileURLToPath(import.meta.url)), '../../content');
const ID = /^[a-z0-9-]+$/;

const readDir = (dir) => {
  const files = {};
  for (const f of readdirSync(resolve(CONTENT, dir)))
    if (f.endsWith('.json'))
      files[`content/${dir}/${f}`] = JSON.parse(readFileSync(resolve(CONTENT, dir, f), 'utf8'));
  return files;
};

/** Every map's (or one map's) bake, gzipped, made with the shared code as it is now. */
async function bake(only) {
  const lib = await importTs([SHARED]);
  const maps = lib.loadById(lib.MAP_FORMAT, readDir('maps'));
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, readDir('prefabs'));
  const out = new Map();
  for (const [id, map] of maps) {
    if (only && id !== only) continue;
    const compiled = lib.compileMap(map, prefabs);
    const nav = new lib.NavGrid(new lib.CollisionWorld(compiled.world));
    const bytes = lib.bakeNav(nav, lib.worldFingerprint(compiled.world));
    out.set(id, gzipSync(bytes, { level: 9 }));
  }
  return { lib, out };
}

export function navBake() {
  /** Dev: the last bake of each map, by the code module and the map's and prefabs' files. */
  const cache = new Map();
  return {
    name: 'mes-nav-bake',
    configureServer(server) {
      server.middlewares.use('/nav', (req, res, next) => {
        const m = /^\/([^/?]+)\.bin(?:\?.*)?$/.exec(req.url ?? '');
        if (!m || !ID.test(m[1])) return next();
        const id = m[1];
        const key = `${id}:${stamp(id)}`;
        let job = cache.get(key);
        if (!job) {
          const t = performance.now();
          job = bake(id).then(({ out }) => {
            const gz = out.get(id);
            if (gz)
              server.config.logger.info(
                `nav bake ${id}: ${(performance.now() - t).toFixed(0)} ms, ${gz.length >> 10} KB`,
              );
            return gz;
          });
          for (const k of cache.keys()) if (k.startsWith(`${id}:`)) cache.delete(k);
          cache.set(key, job);
        }
        job.then(
          (gz) => {
            if (!gz) {
              res.statusCode = 404;
              return res.end();
            }
            res.setHeader('Content-Type', 'application/octet-stream');
            res.setHeader('Cache-Control', 'no-store');
            res.end(gz);
          },
          (err) => {
            cache.delete(key);
            server.config.logger.error(`nav bake ${id} failed: ${err}`);
            res.statusCode = 500;
            res.end();
          },
        );
      });
    },
    async generateBundle() {
      const t = performance.now();
      const { out } = await bake();
      // draft maps aren't in the build (draft-maps.mjs), so neither are their bakes
      const drafts = draftMapIds();
      for (const [id, gz] of out)
        if (!drafts.has(id)) this.emitFile({ type: 'asset', fileName: `nav/${id}.bin`, source: gz });
      this.info?.(`nav bakes: ${out.size} maps in ${(performance.now() - t).toFixed(0)} ms`);
    },
  };
}

/**
 * What a dev bake depends on: the map's file, the prefabs, and the shared code, by their
 * latest modification time. The fingerprint check in the client catches anything this misses.
 */
function stamp(id) {
  let latest = 0;
  const add = (p) => {
    const st = statSync(p, { throwIfNoEntry: false });
    if (!st) return;
    if (!st.isDirectory()) latest = Math.max(latest, st.mtimeMs);
    else for (const f of readdirSync(p, { recursive: true })) add(resolve(p, String(f)));
  };
  add(resolve(CONTENT, `maps/${id}.json`));
  add(resolve(CONTENT, 'prefabs'));
  add(resolve(CONTENT, '../packages/shared/src'));
  return latest;
}
