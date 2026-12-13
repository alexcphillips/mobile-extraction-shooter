// What the raid benchmark (bench.mjs) and its tick profiler (tick-profile.mjs) share: the
// prepared maps and content, and the raid's script, so both play the very same raid.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs, SHARED } from '../mapkit/import-ts.mjs';

export const ROOT = resolve(import.meta.dirname, '../..');
/** Where bench.mjs writes the prepared maps and content. */
export const CACHE = resolve(ROOT, 'node_modules/.cache/raid-bench');
export const RAID = 'scripts/raid-bench/raid.ts';
/** The players roam this long, then hunt the AI. */
export const ROAM_S = 10;
/** Every queued wave slot is due by then, so a short run reaches a full map's load. */
export const FULL_S = 12;

/**
 * Math.random seeded, so a run repeats exactly and a slow tick can be replayed. The sim
 * draws from it for new armor's seed (create-item.ts).
 */
export function seedRandom(seed = 1) {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The raid of a map with this many players, from bench.mjs's prepared files, and its code. */
export async function loadRaid(map, players) {
  seedRandom();
  const lib = await importTs([SHARED, RAID]);
  const c = JSON.parse(readFileSync(resolve(CACHE, 'content.json'), 'utf8'));
  const content = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, new Map(v)]));
  const m = JSON.parse(readFileSync(resolve(CACHE, `${map}-map.json`), 'utf8'));
  const nav = new Uint8Array(readFileSync(resolve(CACHE, `${map}-nav.bin`)));
  return { lib, r: lib.setupRaid(content, m, nav, players, FULL_S * 30) };
}

/** The players' inputs for tick i. */
export function inputsAt(lib, r, i) {
  const inputs = {};
  for (const p of r.players) inputs[p.id] = lib.botInput(r, p, i >= ROAM_S * 30);
  return inputs;
}
