// Replay kits (docs/features/replays.md → Analytics): what it takes to run a recorded raid
// again on the build that made it, kept on this machine per deploy of the raid server: the
// shared game code bundled into one module, and the raid server's assets (compiled maps,
// nav bakes, content). A recording replays exactly only on its own build, and the tree
// moves on; scripts/raid-facts.mjs reads each stored raid with the kit of its build.
//
//   node scripts/replay-kit.mjs            lists the kits kept
//   node scripts/replay-kit.mjs --save     keeps one of the tree as it is now (the raid
//                                          package's postdeploy: what was just deployed)
//
// Kits live in .replay-kits/ (not in git); one older than the recordings are kept is dropped.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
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

/**
 * The kit to run a recording made by `build` at `at` (ms): the one of that build deployed
 * last before it, or the tree itself while it is still that build. Null if there's none.
 */
export async function kitFor(id, at) {
  const mine = kits().filter((k) => k.build === id);
  const kit = mine.filter((k) => k.at <= at).at(-1) ?? mine[0];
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
  if (process.argv.includes('--save')) console.log(`kept ${await saveKit()}`);
  else {
    for (const k of kits()) console.log(`${new Date(k.at).toISOString()}  ${k.build}  ${k.dir}`);
    if (!kits().length)
      console.log('no kits kept: one is saved with each deploy of the raid server');
  }
}
