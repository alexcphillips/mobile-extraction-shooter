// Replay kits (docs/features/replays.md → Analytics): what it takes to run a recorded raid
// again on the build that made it, kept on this machine per deploy of the raid server: the
// shared game code bundled into one module, and the raid server's assets (compiled maps,
// nav bakes, content), with each map as it was drawn, which the server's copy leaves out.
// A recording replays exactly only on its own build, and the tree
// moves on; scripts/raid-facts.mjs reads each stored raid with the kit of its build.
//
//   node scripts/replay-kit.mjs            lists the kits kept
//   node scripts/replay-kit.mjs --save     keeps one of the tree as it is now (the raid
//                                          package's postdeploy: what was just deployed)
//   node scripts/replay-kit.mjs --draw <commit>  gives kits without their drawn maps those
//                                          of a commit, where it is the very map they hold
//
// Kits live in .replay-kits/ (not in git); one older than the recordings are kept is dropped.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { importTs, SHARED } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const KITS = resolve(ROOT, '.replay-kits');
const ASSETS = resolve(ROOT, 'packages/raid/assets');
/** Days a kit is kept: a little longer than recordings are (server recordings.ts). */
const KEEP_DAYS = 40;

/** The kits kept, oldest first. @returns {{dir: string, build: string, at: number}[]} */
export function kits() {
  if (!existsSync(KITS)) return [];
  return readdirSync(KITS)
    .map((name) => resolve(KITS, name))
    .filter((dir) => existsSync(resolve(dir, 'kit.json')))
    .map((dir) => ({ dir, ...JSON.parse(readFileSync(resolve(dir, 'kit.json'), 'utf8')) }))
    .sort((a, b) => a.at - b.at);
}

/** Every JSON file in a content folder, keyed by its path as the loaders expect. */
const contentIn = (root, kind) =>
  Object.fromEntries(
    readdirSync(resolve(root, 'content', kind))
      .filter((f) => f.endsWith('.json'))
      .map((f) => [
        `content/${kind}/${f}`,
        JSON.parse(readFileSync(resolve(root, 'content', kind, f), 'utf8')),
      ]),
  );

/**
 * Adds to kits the maps as drawn (`<map>-drawn.dat`), compiled from the content under `root`:
 * the raid server's own copy holds only what the sim reads. Only a map whose sim part is the
 * kit's to the letter is taken: another would draw walls the raid never had.
 */
async function addDrawn(dirs, root) {
  const lib = await importTs([SHARED]);
  const files = contentIn(root, 'maps');
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, contentIn(root, 'prefabs'));
  const compiled = new Map();
  for (const dir of dirs)
    for (const name of readdirSync(resolve(dir, 'assets'))) {
      const id = /^(.+)-map\.dat$/.exec(name)?.[1];
      const path = `content/maps/${id}.json`;
      if (!id || !files[path] || existsSync(resolve(dir, 'assets', `${id}-drawn.dat`))) continue;
      if (!compiled.has(id)) {
        const map = lib.loadById(lib.MAP_FORMAT, { [path]: files[path] }).get(id);
        // Typed arrays go as plain arrays, as in the raid server's copy.
        const text = JSON.stringify(lib.compileMap(map, prefabs), (_k, v) =>
          ArrayBuffer.isView(v) ? Array.from(v) : v,
        );
        compiled.set(id, { map: JSON.parse(text), gz: gzipSync(text) });
      }
      const { map, gz } = compiled.get(id);
      const sim = JSON.parse(gunzipSync(readFileSync(resolve(dir, 'assets', name))).toString());
      if (Object.keys(sim).some((k) => JSON.stringify(sim[k]) !== JSON.stringify(map[k])))
        console.warn(`${id} here is not the map in ${dir}: kept without its drawing`);
      else writeFileSync(resolve(dir, 'assets', `${id}-drawn.dat`), gz);
    }
}

/** Keeps a kit of the tree as it stands; drops the ones too old to be wanted. */
export async function saveKit() {
  const id = readFileSync(resolve(ASSETS, 'build.txt'), 'utf8').trim();
  const at = Date.now();
  const dir = resolve(KITS, `${new Date(at).toISOString().replace(/[:.]/g, '-')}-${id}`);
  mkdirSync(dir, { recursive: true });
  await build({
    stdin: {
      contents: `export * from ${JSON.stringify(resolve(ROOT, SHARED))};`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    logLevel: 'silent',
    outfile: resolve(dir, 'sim.mjs'),
  });
  cpSync(ASSETS, resolve(dir, 'assets'), { recursive: true });
  await addDrawn([dir], ROOT);
  writeFileSync(resolve(dir, 'kit.json'), JSON.stringify({ build: id, at }));
  for (const k of kits())
    if (at - k.at > KEEP_DAYS * 86_400_000) rmSync(k.dir, { recursive: true, force: true });
  return dir;
}

/** What a kit holds, loaded: the game code, the content, and a reader of its assets. */
async function load(lib, assets, id) {
  const asset = (name) => gunzipSync(readFileSync(resolve(assets, name)));
  const content = Object.fromEntries(
    Object.entries(JSON.parse(asset('content.dat').toString('utf8'))).map(([k, v]) => [
      k,
      new Map(v),
    ]),
  );
  return {
    build: id,
    lib,
    content,
    map: (map) => JSON.parse(asset(`${map}-map.dat`).toString('utf8')),
    nav: (map) => new Uint8Array(asset(`${map}-nav.dat`)),
  };
}

const loaded = new Map();

/** The kept kit a recording made by build `id` at `at` (ms) ran on: that build's last before it. */
export function keptKit(id, at) {
  const mine = kits().filter((k) => k.build === id);
  return mine.filter((k) => k.at <= at).at(-1) ?? mine[0] ?? null;
}

/**
 * The kit to run a recording made by `build` at `at` (ms): the one of that build deployed
 * last before it, or the tree itself while it is still that build. Null if there's none.
 */
export async function kitFor(id, at) {
  const kit = keptKit(id, at);
  const key = kit?.dir ?? 'tree';
  if (loaded.has(key)) return loaded.get(key);
  let got = null;
  if (kit)
    got = await load(
      await import(pathToFileURL(resolve(kit.dir, 'sim.mjs')).href),
      resolve(kit.dir, 'assets'),
      id,
    );
  else if (readFileSync(resolve(ASSETS, 'build.txt'), 'utf8').trim() === id)
    got = await load(await importTs([SHARED]), ASSETS, id);
  else return null;
  loaded.set(key, got);
  return got;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const draw = process.argv.indexOf('--draw');
  if (process.argv.includes('--save')) console.log(`kept ${await saveKit()}`);
  else if (draw > 0) {
    const dir = mkdtempSync(resolve(tmpdir(), 'replay-kit-'));
    try {
      const tar = execFileSync(
        'git',
        ['archive', process.argv[draw + 1], 'content/maps', 'content/prefabs'],
        { cwd: ROOT, maxBuffer: 1 << 30 },
      );
      execFileSync('tar', ['-x', '-C', dir], { input: tar });
      await addDrawn(
        kits().map((k) => k.dir),
        dir,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  } else {
    for (const k of kits()) console.log(`${new Date(k.at).toISOString()}  ${k.build}  ${k.dir}`);
    if (!kits().length)
      console.log('no kits kept: one is saved with each deploy of the raid server');
  }
}
