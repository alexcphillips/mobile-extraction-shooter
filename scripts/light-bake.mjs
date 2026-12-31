#!/usr/bin/env node
// Bakes each map's shadows and occlusion (LT-2, docs/features/lighting.md): rays against the
// map's collision world from every vertex of its merged chunks, each instanced prop and each
// searched look, one byte each (big faces whose light varies across them split into a grid
// first, listed in the file), and the faces no one outdoors can see (PF-6: drawn only from
// inside; check with scripts/sealed-leaks.mjs), gzipped to packages/client/public/light/
// <map>.bin (not in git: `npm run build` bakes first). A map whose file already has the
// current key is skipped; otherwise only chunks whose own key changed (an edit near them)
// are baked again, the rest kept from node_modules/.cache/light-bake.
//
//   node scripts/light-bake.mjs [<map>…] [--force] [--workers <n>]
//
// --force bakes every chunk afresh. No maps: every map in content/maps but those in SKIPPED
// (none now; a map still being built goes there and is baked when named). --workers splits a
// map's chunks over n threads (default 3: each compiles the map, so memory grows with n).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { deserialize, serialize } from 'node:v8';
import { gunzipSync, gzipSync } from 'node:zlib';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
/**
 * Maps baked only when named: one whose buildings don't all stand yet. Blackwater came off it on
 * the user's word that its buildings are finished.
 */
const SKIPPED = new Set([]);
const OUT = resolve(ROOT, 'packages/client/public/light');
// Each chunk's last bake by its own key, so an edit rebakes only the chunks near it.
const CACHE = resolve(ROOT, 'node_modules/.cache/light-bake');

/** A map's cached chunk bakes, or none if the cache can't be read (an older format). */
function readCache(path) {
  try {
    return deserialize(gunzipSync(readFileSync(path)));
  } catch {
    return [];
  }
}

const lib = await importTs([
  SHARED,
  'packages/client/src/render/map.ts',
  'packages/client/src/render/light-bake.ts',
]);

let prefabs;
function compile(id) {
  if (!prefabs) {
    const files = {};
    for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
      if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
    prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
  }
  const raw = readContent(`maps/${id}.json`);
  if (!raw) throw new Error(`no map content/maps/${id}.json`);
  const map = lib.loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: raw }).get(id);
  const compiled = lib.compileMap(map, prefabs);
  const view = lib.buildMap(compiled);
  return { map: compiled, parts: lib.bakeParts(view) };
}

if (!isMainThread) {
  // A worker: its share of the chunks to bake (todo), and (part 0) the props and looks.
  const { id, part, of, todo } = workerData;
  const { map, parts } = compile(id);
  const baker = new lib.Baker(
    new lib.CollisionWorld(map.world),
    map.environment.light,
    lib.indoorLight(map),
  );
  // The sealed faces' test (PF-6): every door open.
  const seal = new lib.Sealer(new lib.CollisionWorld(map.world));
  const out = [];
  for (let i = part; i < todo.length; i += of) {
    const k = todo[i];
    out.push([k, baker.chunk(parts.chunks[k], seal)]);
  }
  const things = part === 0 ? lib.bakeThings(baker, parts) : null;
  parentPort.postMessage({ chunks: out, things });
} else {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const wAt = args.indexOf('--workers');
  const workers = wAt >= 0 ? Math.max(1, Number(args[wAt + 1])) : 3;
  const ids = args.filter((a, i) => !a.startsWith('--') && !(wAt >= 0 && i === wAt + 1));
  const maps = ids.length
    ? ids
    : readdirSync(resolve(ROOT, 'content/maps'))
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.slice(0, -5))
        .filter((id) => !SKIPPED.has(id));

  await (await import('./heavy-slot.mjs')).heavySlot('light-bake');
  mkdirSync(OUT, { recursive: true });
  const rows = [];
  const over = [];
  for (const id of maps) {
    const t0 = performance.now();
    const { map, parts } = compile(id);
    const key = lib.bakeKey(map, parts);
    const path = resolve(OUT, `${id}.bin`);
    if (!force && existsSync(path) && lib.bakeFileKey(gunzipSync(readFileSync(path))) === key) {
      rows.push([id, 'current', '', '', '', '']);
      continue;
    }
    // Chunks whose own key is unchanged keep their last bake (PF-6): a map edit rebakes the
    // chunks near it, not the map.
    const index = new lib.BakeKeys(map, parts);
    const keys = parts.chunks.map((_, i) => index.chunk(i));
    const cachePath = resolve(CACHE, `${id}.bin`);
    const cached = !force && existsSync(cachePath) ? readCache(cachePath) : [];
    const chunks = [];
    const todo = [];
    // ...and nothing changed in its sealed groups' boxes, which can reach further.
    keys.forEach((k, i) => {
      const c = cached[i];
      if (c?.key === k && c.area === index.area(c.bake.sealed)) chunks[i] = c.bake;
      else todo.push(i);
    });
    // Each worker compiles the map, so a few chunks don't need them all.
    const of = Math.max(1, Math.min(workers, Math.ceil(todo.length / 8)));
    const results = await Promise.all(
      Array.from(
        { length: of },
        (_, part) =>
          new Promise((done, fail) => {
            const w = new Worker(new URL(import.meta.url), {
              workerData: { id, part, of, todo },
            });
            w.once('message', done);
            w.once('error', fail);
          }),
      ),
    );
    let things;
    for (const r of results) {
      for (const [k, c] of r.chunks) chunks[k] = c;
      if (r.things) things = r.things;
    }
    const file = gzipSync(lib.encodeBake(key, chunks, things), { level: 9 });
    writeFileSync(path, file);
    mkdirSync(CACHE, { recursive: true });
    const entries = chunks.map((bake, i) => ({ key: keys[i], area: index.area(bake.sealed), bake }));
    writeFileSync(cachePath, gzipSync(serialize(entries)));
    let verts = 0;
    let dark = 0;
    let split = 0;
    let before = 0;
    let sealed = 0;
    let groups = 0;
    for (const [k, c] of chunks.entries()) {
      groups += c.sealed.length;
      for (const g of c.sealed) for (let i = 1; i < g.runs.length; i += 2) sealed += g.runs[i];
      verts += c.values.length;
      for (const v of c.values) if (lib.byteLight(v) < 200 / 255) dark++;
      split += c.splits.length / 2;
      before += parts.chunks[k].getAttribute('position').count / 3;
    }
    const added = verts / 3 - before;
    if (added > lib.SPLIT_BUDGET) {
      over.push(`${id}: splits add ${Math.round(added / 1000)}k triangles, over the ${lib.SPLIT_BUDGET / 1000}k budget (SPLIT_BUDGET, light-bake.ts)`);
    }
    rows.push([
      id,
      `${((performance.now() - t0) / 1000).toFixed(1)} s, ${todo.length} of ${keys.length} chunks`,
      `${(file.length / 1e6).toFixed(2)} MB`,
      `${Math.round((100 * dark) / Math.max(1, verts))}% shaded`,
      `${split} split, +${Math.round(added / 1000)}k (+${((100 * added) / before).toFixed(1)}%)`,
      `${Math.round(sealed / 1000)}k (${((100 * sealed) / before).toFixed(1)}%) in ${groups} groups`,
    ]);
  }
  console.log(
    '| Map | Baked | File | Vertices | Faces split, triangles added | Sealed faces (PF-6) |\n|---|---|---|---|---|---|',
  );
  for (const r of rows) console.log(`| ${r.join(' | ')} |`);
  // Written anyway, so the map still has its shadows while the splits are looked at.
  for (const o of over) console.error(`light-bake: ${o}`);
  if (over.length) process.exitCode = 1;
}
